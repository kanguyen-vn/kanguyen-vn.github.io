(() => {
  gsap.registerPlugin(ScrollTrigger);
  const root = document.querySelector('#publication-reel');
  const find = selector => root.querySelector(selector);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = document.querySelector('.paper-scroll');
  const list = document.querySelector('#publication-list');
  const detail = document.querySelector('#paper-detail');
  const track = find('.track'), stage = find('.work-stage');
  const deck = document.createElement('div');
  track.append(deck);
  const citation = find('.citation'), title = find('.read-project');
  const filter = find('.first-only'), select = find('select');
  const previous = find('.previous'), next = find('.next');
  const clamp = gsap.utils.clamp;
  let papers = publications, current = -1, travel, locked = false;
  let drag, suppressClick = false, changing = false;
  let width, height, horizontal;
  let position=0, target=0;
  const el = (tag, name, text) => {
    const node = document.createElement(tag);
    if (name) node.className = name;
    if (text) node.textContent = text;
    return node;
  };

  function byline(node,p) {
    node.replaceChildren(el('span','venue',p.venue));
    if (p.first) node.append(el('span','authorship','First author'));
  }
  function authors(node,p) {
    node.replaceChildren();
    for (const [i,name] of p.authors.entries()) {
      if (i) node.append(', ');
      node.append(el(name==='Kiet A. Nguyen'?'strong':'span','',name));
    }
  }
  function resources(node,p) {
    const pdf = p.paper || (p.arxiv && 'https://arxiv.org/pdf/'+p.arxiv);
    const items = [['Paper',pdf],['arXiv',p.arxiv && 'https://arxiv.org/abs/'+p.arxiv],
                   ['Project page',p.project],['Code',p.code]];
    node.replaceChildren();
    for (const [label,url] of items) {
      if (!url) continue;
      const a = el('a','',label);
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label',p.name+' '+label);
      const action = label === 'Paper' || label === 'arXiv' ? 'paper_click' : 'project_link_click';
      a.addEventListener('click', () => {
        window.gtag?.('event', action, {project_slug:p.slug, resource_type:label});
      });
      node.append(a);
    }
    node.hidden = !node.childElementCount;
  }
  // Native dialogs retain the scroll position of the list or menu behind them.
  const credits=document.querySelector('#photo-credits');
  const windows=[list,detail,credits];
  const transitions=new WeakMap();
  function openWindow(dialog,from) {
    if (dialog.open) return;
    glide.stop();
    from.focus({preventScroll:true});
    dialog.showModal();
    const bar=dialog.querySelector('.window-bar');
    dialog.scrollTop=from.hasAttribute('data-campus')
      ? dialog.querySelector('#campuses').offsetTop - bar.offsetHeight - 20 : 0;
    if (reduce.matches) return;
    if (pageScroll.native) {
      transitions.set(dialog,gsap.fromTo(dialog,{opacity:0,y:14},
        {opacity:1,y:0,duration:.22,ease:'power2.out',clearProps:'transform,opacity'}));
      return;
    }
    const trigger=from.getBoundingClientRect();
    // The opening grows from the button, then the visible rows settle in.
    const box=dialog.getBoundingClientRect();
    const x=clamp(5,95,100*(trigger.left+trigger.width/2-box.left)/box.width);
    const y=clamp(5,95,100*(trigger.top+trigger.height/2-box.top)/box.height);
    const circle=r=>'circle('+r+'% at '+x+'% '+y+'%)';
    const rows=[...dialog.querySelectorAll('.list-intro,.citations > li,.paper-content > *,:scope > ul > li,:scope > h3,:scope > p')]
      .filter(node=>{
        const rect=node.getBoundingClientRect();
        return rect.top<box.bottom && rect.bottom>box.top+bar.offsetHeight;
      }).slice(0,9);
    const timeline=gsap.timeline()
      .fromTo(dialog,{clipPath:circle(0),rotation:x>50 ? 3.5 : -3.5,scale:.92,y:16},
        {clipPath:circle(148),rotation:0,scale:1,y:0,duration:.52,ease:'power3.inOut',
          clearProps:'clipPath,transform'},0)
      .fromTo(bar.firstElementChild,{y:14,opacity:0,rotation:-2},
        {y:0,opacity:1,rotation:0,duration:.37,ease:'power3.out',clearProps:'transform,opacity'},.18);
    timeline.fromTo(bar.querySelector('.bar-ink path'),{strokeDashoffset:1},
      {strokeDashoffset:0,duration:.42,ease:'power2.inOut'},.27);
    if (rows.length) timeline.fromTo(rows,{opacity:0,y:24,rotation:i=>i%2 ? 1.2 : -1.2},
      {opacity:1,y:0,rotation:0,ease:'power3.out',duration:.4,stagger:.036,
        clearProps:'opacity,transform'},.19);
    transitions.set(dialog,timeline);
  }
  function closeWindow(dialog, fromHistory=false) {
    if (!dialog.open || dialog.classList.contains('closing')) return;
    if (dialog===detail && !fromHistory) {
      // Only unwind history entries created in this document. A shared link
      // or a reload should leave the reader on this paper in the reel.
      if (history.state?.paperVisit===visit) {
        history.back();
        return;
      }
      history.replaceState(null,'','#research');
    }
    if (dialog===detail) {
      document.title=pageTitle;
      reading=null;
      clearFeedback();
    }
    dialog.classList.add('closing');
    transitions.get(dialog)?.kill();
    function finish() {
      dialog.close();
      dialog.classList.remove('closing');
      gsap.set(dialog,{clearProps:'transform,clipPath,opacity'});
      gsap.set(dialog.querySelector('.bar-ink path'),{clearProps:'strokeDashoffset'});
      gsap.set(dialog.querySelectorAll('.window-bar > :first-child,.list-intro,li,.paper-content > *,:scope > h3,:scope > p'),
        {clearProps:'transform,opacity'});
      transitions.delete(dialog);
    }
    if (reduce.matches) return finish();
    gsap.to(dialog,{scale:pageScroll.native?1:.955,rotation:pageScroll.native?0:1.5,
      y:18,opacity:0,duration:pageScroll.native ? .16 : .22,ease:'power2.in',onComplete:finish});
  }
  for (const opener of document.querySelectorAll('[aria-controls="photo-credits"]')) {
    opener.addEventListener('click',()=>openWindow(credits,opener));
  }
  const visit=performance.timeOrigin;
  const pageTitle=document.title;
  const paperHash=p=>'#research/'+p.slug;
  const copy=detail.querySelector('.copy-link');
  const copyStatus=detail.querySelector('.copy-status');
  const manual=detail.querySelector('.manual-link');
  let feedback, reading, returnURL;
  function clearFeedback() {
    clearTimeout(feedback);
    manual.hidden=true;
    copy.classList.remove('copied');
    copy.querySelector('span').textContent='Copy link';
    copyStatus.textContent='';
  }
  copy.addEventListener('click',async()=>{
    if (!reading) return;
    const paper=reading;
    const url=new URL(location.pathname+paperHash(paper),location.origin).href;
    clearFeedback();
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      if (paper!==reading || !detail.open) return;
      // Embedded browsers can block clipboard access. Leave a selectable URL.
      const input=manual.querySelector('input');
      manual.hidden=false;
      input.value=url;
      input.focus({preventScroll:true});
      input.select();
      return;
    }
    if (paper!==reading || !detail.open) return;
    copy.classList.add('copied');
    copy.querySelector('span').textContent='Copied!';
    copyStatus.textContent='Link copied!';
    feedback=setTimeout(clearFeedback,2200);
  });
  function read(p,from) {
    const isNew = !detail.open || reading !== p;
    if (location.hash!==paperHash(p)) {
      returnURL=location.href;
      history.pushState({paperVisit:visit},'',paperHash(p));
    }
    reading=p;
    document.title=p.name+' — '+pageTitle;
    clearFeedback();
    const get = s => detail.querySelector(s);
    byline(get('.byline'),p);
    get('.close-window b').textContent = list.open ? 'Back to list' : 'Close';
    get('h2').textContent = p.title;
    authors(get('.authors'),p);
    resources(get('nav'),p);
    get('img').src = 'assets/work/'+p.image;
    get('img').alt = p.alt;
    get('figcaption').textContent = p.figure ? p.name+' · Fig. '+p.figure : p.name;
    get('.abstract p').textContent = p.abstract;
    const keywords=p.keywords || [];
    get('.keywords').hidden=!keywords.length;
    get('.keywords ul').replaceChildren(...keywords.map(k=>el('li','',k)));
    if (detail.open) detail.scrollTop=0;
    else openWindow(detail,from);
    if (isNew) window.gtag?.('event','project_open',{project_slug:p.slug});
  }
  // Keep the overview in place when opening a paper. Modified clicks
  // still follow the same shareable URL in a separate tab.
  for (const link of root.querySelectorAll('.paper-link')) {
    const paper=publications.find(p=>paperHash(p)===link.hash);
    if (!paper) continue;
    link.addEventListener('click',event=>{
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      read(paper,link);
    });
  }
  for (const dialog of windows) {
    dialog.querySelector('.window-bar').insertAdjacentHTML('beforeend',
      '<svg class="bar-ink" viewBox="0 0 240 14" preserveAspectRatio="none" aria-hidden="true">'+
      '<path pathLength="1" stroke-dasharray="1" d="M2 10Q97 -1 235 5Q101 6 51 12"/></svg>');
    dialog.addEventListener('cancel',e=>{e.preventDefault();closeWindow(dialog);});
    dialog.querySelector('.close-window').addEventListener('click',()=>closeWindow(dialog));
    dialog.addEventListener('click',event=>{
      if (event.target!==dialog) return;
      const box=dialog.getBoundingClientRect();
      if (event.clientX<box.left || event.clientX>box.right || event.clientY<box.top || event.clientY>box.bottom) closeWindow(dialog);
    });
    dialog.addEventListener('close',()=>{ if (!windows.some(d=>d.open)) glide.resume(); });
  }
  function buildList() {
    list.querySelector('.list-intro span').textContent='All '+publications.length+' works';
    const rows = publications.map(p=>{
      const row=el('li'), meta=el('div','byline');
      byline(meta,p);
      meta.prepend(el('strong','work-name',p.name));
      const body=el('div'), heading=el('h3'), authorLine=el('p','authors');
      const link=el('button','',p.title);
      link.dataset.paper=p.slug;
      link.type='button';
      link.setAttribute('aria-haspopup','dialog');
      link.addEventListener('click',()=>read(p,link));
      heading.append(link);
      authors(authorLine,p);
      const nav=el('nav','resources');
      nav.setAttribute('aria-label',p.name+' resources');
      resources(nav,p);
      body.append(heading,authorLine,nav);
      row.append(meta,body);
      return row;
    });
    list.querySelector('ol').replaceChildren(...rows);
  }
  find('.list-view').addEventListener('click',e=>{
    if (!list.querySelector('li')) buildList();
    openWindow(list,e.currentTarget);
  });
  title.addEventListener('click',e=>{
    if (!changing && !(suppressClick && e.detail)) read(papers[current],title);
  });

  // Keep the placement tied to the paper as the order and filters change.
  const accents = {
    WEAVE:  ['rays','upper-right'],
    CoUPLe: ['star','title-right'],
    VOLT:   ['sound','lower-left'],
    PRIMA:  ['loop','title-right'],
    SILSA:  ['rays','upper-left'],
    GraphVid: ['star','title-left'],
    UniDFlow: ['loop','upper-right'],
    PyraTok: ['rays','title-right'],
    'Part²GS': ['star','lower-left'],
    HalluSegBench: ['sound','upper-left'],
    CALICO: ['rays','title-left'],
    'M³D': ['star','upper-left'],
    EditVid: ['sound','title-right'],
    UniFlux: ['loop','lower-left']
  };
  const marks = new Map(publications.map(p => {
    const [motif,place] = accents[p.name] || ['rays','upper-right'];
    const ink = document.querySelector(motif==='rays' ? '.research-top svg' : '.sketch-'+motif).cloneNode(true);
    ink.setAttribute('class','project-ink '+place);
    ink.querySelectorAll('path').forEach(path=>path.setAttribute('pathLength','1'));
    return [p,{ink,byTitle:place.startsWith('title')}];
  }));
  const demos = new Map();
  annotations.bind(stage,title);
  function makeCard(p) {
    const card=el('button','sample');
    const img=new Image();
    img.alt=p.alt;
    card.dataset.slug=p.slug;
    img.draggable=false;
    img.decoding='async';
    if (pageScroll.native) img.loading='lazy';
    img.fetchPriority='low';
    img.src='assets/work/'+p.image;
    card.type='button';
    card.append(img);
    demos.set(p,annotations.mount(card,title,img,p.name));
    const {ink,byTitle}=marks.get(p);
    if (!byTitle) card.append(ink);
    card.append(el('span','open-print'));
    card.addEventListener('click',event=>{
      if (changing || (suppressClick && event.detail)) return;
      if (p===papers[current]) read(p,card);
      else go(papers.indexOf(p));
    });
    return card;
  }
  const prints = new Map(publications.map(p=>[p,makeCard(p)]));
  let cards=[];
  function build() {
    cards=papers.map(p=>prints.get(p));
    select.replaceChildren(...papers.map((p,i)=>new Option(p.name+' · '+p.venue,i)));
    deck.replaceChildren(...cards);
    scene.style.setProperty('--steps',papers.length-1);
  }
  function show(i,animate=true) {
    if (current===i) return;
    const dir=Math.sign(i-current);
    const p=papers[i];
    const focused=cards.includes(document.activeElement);
    current=i;
    select.selectedIndex=i;
    const pad=n=>String(n).padStart(2,'0');
    find('.counter').textContent=pad(i+1)+' / '+pad(papers.length);
    previous.setAttribute("aria-label",i===0?"Return to research overview":"Previous publication");
    next.disabled=i===papers.length-1;
    byline(find('.byline'),p);
    const name=find('.project-name');
    name.textContent=p.name;
    const {ink,byTitle}=marks.get(p);
    if (byTitle) name.append(ink);
    name.style.setProperty('--length',Math.max(6,p.name.length));
    find('.publication-title').textContent=p.title;
    authors(find('.authors'),p);
    for (const [n,card] of cards.entries()) {
      const active = n===i;
      card.classList.toggle('current',active);
      card.tabIndex=active?0:-1;
      card.setAttribute('aria-hidden',String(!active));
      card.setAttribute('aria-label',active?'Read about '+p.name:'Show '+papers[n].name);
      if (active) card.setAttribute('aria-haspopup','dialog');
      else card.removeAttribute('aria-haspopup');
    }
    if (focused) cards[i].focus({preventScroll:true});
    annotations.select(demos.get(p));
    if (animate && !reduce.matches && !changing) {
      gsap.fromTo(citation,{y:dir*15,opacity:.26},
        {y:0,opacity:1,duration:.29,ease:'power2.out',overwrite:true,clearProps:'transform,opacity'});
    }
  }

  function draw() {

    for (const [i,card] of cards.entries()) {
      const offset=i-position, d=Math.abs(offset);
      const visible=d<1.51;
      if (visible && card.hidden) card.hidden=false;
      if (!visible && !card.hidden) card.hidden=true;
      if (!visible) continue;
      const style=card.style;
      const x=horizontal ? offset*width*.65 : -width*.205*d*d;
      const y=horizontal ? d*d*height*.06 : height*.424*offset;
      const angle=-4+offset*(horizontal?14:-19);
      const scale=1-Math.min(1.45,d)*(horizontal ? .25 : .31);
      style.transform='translate(-50%,-50%) translate3d('+x+'px,'+y+'px,0) rotate('+angle+'deg) scale('+scale+')';
      style.opacity=clamp(0,1,Math.min(1-d*d*.44,(1.51-d)*1.12));
      style.zIndex=100-Math.round(d*50);
      style.pointerEvents=d>1.1?'none':'';
    }
  }
  function measure() {
    width=root.clientWidth;
    height=projectView.offsetHeight;
    horizontal=getComputedStyle(root).getPropertyValue('--stack').trim()==='row';
    draw();
  }
  const projectView=find('.project-view');
  const start=find('.start-projects');
  const intro=document.querySelector('#research');
  const projectTop=()=>projectView.getBoundingClientRect().top + scrollY;
  function paint(value) {
    position=clamp(0,papers.length-1,value);
    draw();
    show(Math.round(position),!locked);
  }
  const glide=sectionGlide(paint);
  let slide;
  function sync(st) {
    if (locked || drag?.active || detail.open || list.open) return;
    target=st.progress*(papers.length-1);
    glide.follow(target);
  }
  function go(index,animate=true) {
    const i=clamp(0,papers.length-1,index);
    if (index<0) {
      start.focus({preventScroll:true});
      pageScroll.to(intro.offsetTop,animate);
      return;
    }
    target=i;
    if (!travel) {
      slide?.kill();
      if (!animate || reduce.matches || Math.abs(i-position)>1.5 || position===i) {
        glide.set(i);
        return;
      }
      // Commit the selected paper once. Only its artwork eases into place,
      // so a second swipe never restores the previous title or scroll offset.
      const card={x:position};
      show(i);
      slide=gsap.to(card,{x:i,duration:.26,ease:'power3.out',
        onUpdate:()=>{position=card.x;draw();},
        onComplete:()=>glide.set(i)});
      return;
    }
    const y=travel.start+(travel.end-travel.start)*i/(papers.length-1);
    // Buttons use the same scroll path as a wheel gesture. Distant choices
    // from the select control should skip the intervening publications.
    const smooth=animate && Math.abs(position-i)<1.6;
    glide.stop();
    pageScroll.to(y,smooth);
    if(!smooth) glide.set(i);
    else glide.resume();
  }
  // When Tab enters the pinned gallery, bring the whole panel into view.
  // Centering a bottom control individually would scroll to the next paper.
  projectView.addEventListener('focusin',event=>{
    if (!travel || event.target===projectView || !event.target.matches(':focus-visible')) return;
    const y=pageScroll.position();
    if (y<travel.start-1 || y>travel.end+1) go(current,false);
  });
  start.addEventListener('click',()=>{
    projectView.focus({preventScroll:true});
    if (travel) go(0);
    else pageScroll.to(projectTop(),!reduce.matches);
  });
  function filterTo(first) {
    const paper=papers[current];
    papers=first?publications.filter(p=>p.first):publications;
    // Stay on the same work when possible, otherwise choose the closest match.
    const nearest=papers.reduce((best,p)=>Math.abs(publications.indexOf(p)-publications.indexOf(paper)) <
      Math.abs(publications.indexOf(best)-publications.indexOf(paper)) ? p : best);
    build();
    current=-1;
    if (travel) ScrollTrigger.refresh();
    go(papers.indexOf(nearest),false);
  }
  filter.addEventListener('click',()=>{
    if (changing) return;
    const first=filter.getAttribute('aria-pressed')!=='true';
    filter.setAttribute('aria-pressed',String(first));
    glide.stop();
    changing=locked=true;
    const done=()=>{changing=locked=false;};
    if (reduce.matches) { filterTo(first);done();return; }
    const parts=[deck,citation,find('.counter')];
    const direction=first?-1:1;
    gsap.timeline().to(parts,{autoAlpha:0,y:direction*16,duration:.14,ease:'power1.in',overwrite:true})
      .call(()=>filterTo(first))
      .fromTo(parts,{y:-direction*22},{y:0,autoAlpha:1,duration:.32,ease:'power3.out',clearProps:'opacity,visibility,transform'})
      .call(()=>{done();if(travel) sync(travel);});
  });
  select.addEventListener('change',()=>{if (!changing) go(select.selectedIndex);});
  previous.addEventListener('click',()=>{if(!changing)go(Math.round(target)-1);});
  next.addEventListener('click',()=>{if(!changing)go(Math.round(target)+1);});
  root.addEventListener('keydown',e=>{
    if (changing || e.altKey || e.metaKey || e.ctrlKey || e.target===select) return;
    const delta={ArrowLeft:-1,ArrowRight:1}[e.key];
    if (!delta) return;
    e.preventDefault();
    go(Math.round(target)+delta);
  });

  stage.addEventListener('pointerdown',e=>{
    suppressClick=false;
    if (!e.isPrimary || e.button!==0 || changing) return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:position,index:current,delta:0,active:false};
  });
  stage.addEventListener('pointermove',e=>{
    if (!drag || e.pointerId!==drag.id) return;
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
    if (!drag.active) {
      if (Math.hypot(dx,dy)<9) return;
      if (Math.abs(dy)>Math.abs(dx)) {drag=null;return;}
      slide?.kill();
      drag.start=position;
      stage.setPointerCapture(e.pointerId);
      root.classList.add('dragging');
      drag.active=suppressClick=true;
    }
    drag.delta=clamp(-1,1,dx/Math.min(width*.58,355));
    if (!reduce.matches) {
      glide.stop();
      position=clamp(0,papers.length-1,drag.start+drag.delta);

      draw();
    }
  });
  function endDrag(e) {
    if (!drag || e.pointerId!==drag.id) return;
    if (e.type==='lostpointercapture' && e.target!==stage && stage.hasPointerCapture(e.pointerId)) return;
    const {active,index,delta}=drag;
    drag=null;
    root.classList.remove('dragging');
    if (active) {
      const i=clamp(0,papers.length-1,index+(e.type==='pointerup' && Math.abs(delta)>.16?Math.sign(delta):0));
      if (!travel) return go(i);
      const from=position;
      go(i,false);
      if(!reduce.matches) glide.release(from);
    }
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type,endDrag);

  build();measure();glide.set(0);
  new ResizeObserver(measure).observe(root);
  start.querySelector('span').textContent='View projects';
  const help=find('#work-help');
  help.textContent='Swipe left or right to browse projects';
  gsap.matchMedia().add(pageScroll.desktop,()=>{
    slide?.kill();
    help.textContent='Scroll to browse';
    start.querySelector('span').textContent='Scroll for projects';
    scene.classList.add('browsing');
    const begin=()=>intro.offsetTop+projectView.offsetTop;
    // The introduction and WEAVE are consecutive elements in the document.
    // Hold the reel only once WEAVE has physically reached its reading position.
    gsap.fromTo(projectView,{
      yPercent:()=>Number(getComputedStyle(projectView).getPropertyValue('--approach'))
    },{
      yPercent:0,ease:'none',
      scrollTrigger:{start:()=>intro.offsetTop,end:begin,scrub:true,invalidateOnRefresh:true}
    });
    pageScroll.hold('.reel-actions',()=>intro.offsetTop,begin);
    pageScroll.hold('.research-chapter',begin,()=>scene.offsetTop+scene.offsetHeight);
    travel=ScrollTrigger.create({start:begin,end:()=>begin()+scene.offsetHeight,onUpdate:sync,onRefresh:sync});
    return ()=>{
      help.textContent='Swipe left or right to browse projects';
      start.querySelector('span').textContent='View projects';
      travel=null;
      scene.classList.remove('browsing');
      target=current;
      glide.set(current);
    };
  });

  // These routes use stable slugs, so filters and changes in publication
  // order never change a shared link. Wait for the pinned layout on entry.
  function followPaper(event) {
    if (!location.hash.startsWith('#research/')) {
      if (detail.open) {
        // Preserve the position behind a modal on Back, even when the URL
        // still names a section the reader has already scrolled past.
        if (returnURL && event?.newURL===returnURL) event.stopImmediatePropagation();
        closeWindow(detail,true);
      }
      return;
    }
    const p=publications.find(p=>paperHash(p)===location.hash.toLowerCase());
    if (!p) {
      history.replaceState(null,'','#research');
      if (detail.open) closeWindow(detail,true);
      pageScroll.to(intro.offsetTop);
      return;
    }
    if (location.hash!==paperHash(p)) history.replaceState(history.state,'',paperHash(p));
    if (detail.classList.contains('closing')) {
      detail.addEventListener('close',followPaper,{once:true});
      return;
    }
    if (list.open) {
      read(p,list.querySelector('[data-paper="'+p.slug+'"]'));
      return;
    }
    if (!papers.includes(p)) {
      filter.setAttribute('aria-pressed','false');
      filterTo(false);
    }
    go(papers.indexOf(p),false);
    if (!travel) pageScroll.to(projectTop());
    read(p,title);
  }
  window.addEventListener('hashchange',followPaper);
  window.addEventListener('load',async()=>{
    if (!location.hash.startsWith('#research/')) return;
    await document.fonts.ready;
    requestAnimationFrame(()=>{
      ScrollTrigger.refresh();
      followPaper();
    });
  },{once:true});
})();
