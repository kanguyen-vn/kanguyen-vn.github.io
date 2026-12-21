import assert from 'node:assert/strict';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {test} from 'node:test';
import {Script, runInNewContext} from 'node:vm';
import {parse} from 'parse5';

const text = name => readFileSync(name,'utf8');
const html = text('dist/index.html');
const code = text('dist/site.min.js');
const css = text('dist/site.min.css');
const files = readdirSync('dist', {recursive:true})
  .filter(path => statSync('dist/' + path).isFile()).map(p => p.replaceAll('\\', '/'));
const source = text('src/index.html');
const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);

test('Only bundled code, linked assets and Pages settings ship', () => {
  assert.deepEqual(files.filter(f => !f.startsWith('assets/')).sort(),
    ['.nojekyll','CNAME','index.html','site.min.css','site.min.js','vendor.min.js']);
  assert.equal(text('dist/CNAME').trim(),'kiet.here');
  assert.equal(inline.length,2);
  for (const script of [...inline, code, text('dist/vendor.min.js')]) new Script(script);
  assert.doesNotMatch(html + code + css + text('dist/vendor.min.js'), /sourceMappingURL|sourcesContent|<!--/);
  assert.doesNotMatch(code + css, /\x2f\*|\bsectionGlide\b|\bphotoSource\b/);
  const assets = files.filter(f=>f.startsWith('assets/'));
  for (const f of assets) {
    assert.match(f,/\.(?:jpg|webp|png|svg|pdf|woff2|-?txt)$/);
    assert.deepEqual(readFileSync('dist/'+f),readFileSync('src/'+f), f);
    if (!f.endsWith('-LICENSE.txt')) assert.ok((html+css+code).includes(f.split('/').pop()), f);
  }
  for (const ref of ['assets/Kiet-Nguyen-CV.pdf','assets/instrument-serif-LICENSE.txt','assets/inter-tight-LICENSE.txt']) {
    assert.ok(assets.includes(ref),ref);
  }
  for (const [,ref] of (html+css).matchAll(/(?:["'(]|https:\/\/kiet\.here\/)(assets\/[\w./-]+)/g)) {
    assert.ok(assets.includes(ref), ref);
  }
});

test('Document structure, SEO, links, attributes, inline spacing and SVG templates match', () => {
  function structure(input) {
    const result = [];
    function visit(n) {
      if (n.tagName === 'script' || n.nodeName === '#comment' ||
          n.attrs?.some(a=>a.name==='rel' && a.value==='stylesheet')) return;
      if (n.nodeName === '#text') {
        const text = n.value.replace(/[ \t\r\n\f]+/g,' ');
        if (text !== ' ') result.push(text);
        return;
      }
      result.push([n.nodeName,n.attrs?.map(a=>[a.name,a.value])]);
      (n.content || n).childNodes?.forEach(visit);
      result.push('/'+n.nodeName);
    }
    visit(parse(input));
    return result;
  }
  assert.deepEqual(structure(html),structure(source));
  const links = s => [...s.matchAll(/<script [^>]*src="([^"]+)"/g)].map(m=>m[1].split('?')[0]);
  assert.deepEqual(links(html),['vendor.min.js','site.min.js']);
  const vendor = text('dist/vendor.min.js');
  for (const f of links(source).filter(f=>f.startsWith('vendor/'))) assert.ok(vendor.includes(text('src/'+f)), f);
  assert.match(css,/prefers-reduced-motion/);
});

test('All publications retain their slugs, resources and thumbnails', () => {
  const papers = runInNewContext(text('src/publications.js') + '\npublications');
  assert.ok(papers.length >= 14);
  assert.equal(new Set(papers.map(p=>p.slug)).size,papers.length);
  for (const p of papers) {
    assert.ok(files.includes('assets/work/'+p.image),p.image);
    for (const value of [p.slug,p.name,p.image,p.arxiv,p.paper,p.project,p.code].filter(Boolean)) {
      assert.ok(code.includes(value),value);
    }
  }
  assert.ok(code.includes('#research/'));
  for (const event of ['paper_click','project_open','project_link_click','section_view']) assert.ok(code.includes(event));
});

// Execute the actual compacted bootstrap without making network requests.
function visit(path, storage = new Map(), host = 'kiet.here') {
  const events = {}, scripts = [], label = {};
  const on = (type,fn) => { events[type] = fn; };
  const location = new URL('https://' + host + path);
  const page = {
    location, URL, addEventListener:on, setTimeout(){},
    history:{state:null, replaceState(state,title,path){location.href = path;}},
    localStorage:{
      getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k)
    },
    document:{
      addEventListener:on, createElement:()=>({}), head:{appendChild:s=>scripts.push(s)},
      getElementById:()=>({querySelector:()=>label})
    }
  };
  page.window = page;
  runInNewContext(inline[0],page);
  events.DOMContentLoaded?.();
  return {page,events,scripts,label};
}
test('Opt-out precedes the first hit, persists and preserves shared links', () => {
  const prefs = new Map();
  const first = visit('/?analytics=off&utm_source=paper#research/weave',prefs);
  assert.equal(first.scripts.length,0);
  assert.equal(first.page.location.href,'https://kiet.here/?utm_source=paper#research/weave');
  assert.match(first.label.textContent,/won’t count/);
  assert.equal(visit('/',prefs).page.gtag,undefined);
  assert.equal(visit('/?analytics=on',prefs).scripts.length,1);
  assert.equal(visit('/',prefs).scripts.length,1);
  assert.equal(visit('/',null).scripts.length,0);
  assert.equal(visit('/',prefs,'localhost').scripts.length,0);
});
test('One tag, contact events and cross-tab opt-out', () => {
  const {scripts,page,events} = visit('/');
  assert.equal(scripts.length,1);
  assert.equal(scripts[0].src,'https://www.googletagmanager.com/gtm.js?id=G-8XSMFB94WN');
  for (const [,track] of html.matchAll(/data-track="([^"]+)"/g)) {
    events.click({target:{closest:()=>({dataset:{track}})}});
    assert.deepEqual([...page.dataLayer.at(-1)],['event',track]);
  }
  const n = page.dataLayer.length;
  events.storage({key:'kiet.here:analytics',newValue:'off'});
  page.gtag('event','project_open');
  assert.equal(page.dataLayer.length,n);
});

test('Touch screens, small windows and reduced motion use native scrolling', () => {
  const source=text('src/glide.js')+'\npageScroll';
  function setup(width,height,touch=false,reduced=false) {
    const calls=[];
    let native;
    const matchMedia=query=>{
      const fits=dimension=>Number(query.match(new RegExp('min-'+dimension+':(\\d+)px'))?.[1]||0);
      return {matches:query==='(prefers-reduced-motion:reduce)' ? reduced :
        width>=fits('width') && height>=fits('height') &&
        !(touch && query.includes('pointer:fine')) &&
        !(reduced && query.includes('prefers-reduced-motion:no-preference')),
        addEventListener(){}};
    };
    const scroll=runInNewContext(source,{
      matchMedia,scrollY:42,
      document:{documentElement:{classList:{toggle(name,value){if(name==='native-scroll') native=value;}}}},
      window:{scrollTo:({top,behavior})=>calls.push([top,behavior])},
      gsap:{registerPlugin(){},matchMedia:()=>({add(query,init){if(matchMedia(query).matches) init();}})},
      ScrollTrigger:{config(){},update(){}},
      ScrollSmoother:{create(){
        calls.push('smoother');
        return {scrollTo:(top,smooth)=>calls.push([top,smooth]),scrollTop:()=>17};
      }}
    });
    assert.equal(scroll.native,native);
    scroll.to(730,true);
    return [scroll.position(),...calls];
  }
  const normal=[42,[730,'smooth']];
  assert.deepEqual(setup(390,844,true),normal);
  assert.deepEqual(setup(844,390),normal);
  assert.deepEqual(setup(1024,768,true),normal);
  assert.deepEqual(setup(900,920),normal);
  assert.deepEqual(setup(1280,480),normal);
  assert.deepEqual(setup(1280,800,false,true),[42,[730,'instant']]);
  assert.deepEqual(setup(1280,800),[17,'smoother',[730,true]]);
});

test('Mobile photos are staged before observation and never rewind in view', () => {
  let notify, disconnected=false;
  const observed=[];
  class Observer {
    constructor(callback) { notify=callback; }
    observe(el) { observed.push([...el.classList]); }
    disconnect() { disconnected=true; }
  }
  function frame(top,left=10) {
    const classList=new Set();
    classList.remove=(...names)=>names.forEach(name=>classList.delete(name));
    classList.replace=(from,to)=>classList.delete(from) && classList.add(to);
    return {classList,getBoundingClientRect:()=>({top,left,right:left+80,bottom:top+120})};
  }
  const observe=runInNewContext(text('src/glide.js')+'\nobserveEntrances',{
    gsap:{registerPlugin(){},matchMedia:()=>({add(){}})},
    ScrollTrigger:{config(){}}, ScrollSmoother:{},
    matchMedia:()=>({matches:false,addEventListener(){}}),
    document:{documentElement:{classList:{toggle(){}}}},
    innerWidth:390,innerHeight:844,IntersectionObserver:Observer
  });
  const photo=frame(950),school=frame(200,440),visible=frame(100);
  const stop=observe([photo,school,visible]);
  assert.deepEqual(observed,[['before-entry'],['before-entry'],[]]);
  const cross=(target,isIntersecting,bottom)=>notify([{target,isIntersecting,boundingClientRect:{bottom}}]);
  cross(visible,true,220);
  assert.equal(visible.classList.size,0);
  for (const target of [photo,school]) {
    cross(target,true,910);
    cross(target,true,420);
    assert.deepEqual([...target.classList],['entering']);
    cross(target,false,-5);
    cross(target,true,25);
    assert.equal(target.classList.size,0);
    cross(target,false,1000);
    assert.deepEqual([...target.classList],['before-entry']);
  }
  stop();
  assert.ok(disconnected);
  assert.equal(photo.classList.size+school.classList.size,0);
});
