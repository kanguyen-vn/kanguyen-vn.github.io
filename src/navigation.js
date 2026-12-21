(() => {
  const one=s=>document.querySelector(s);
  const opener=one('body > .menu-control');
  const dialog=one('#site-menu');
  const page=dialog.querySelector('.menu-page');
  const words=opener.querySelector('.menu-words');
  const lines=opener.querySelector('path');
  const bars=lines.getAttribute('d');
  const cross='M5 3Q15 10 23 21M5 21Q12 12 23 3';
  const links=[...dialog.querySelectorAll('nav a')];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const reel=one('#publication-reel');
  // Use the section markers for pinned content, as the sticky elements move.
  const pages={
    '#top': [one('#top')],
    '#about': [one('#about'),one('.profile')],
    '#research': [one('#research'),reel],
    '#education': [one('.education-chapter'),one('#education')],
    '#contact': [one('#contact')]
  };
  // The project spacer has zero height on mobile and stays in the document
  // flow even when Contact is covering the sticky Education panel.
  const schoolStart=one('.paper-scroll');
  const position=hash=>hash==='#education' && pageScroll.native ?
    schoolStart.offsetTop : pages[hash][0].offsetTop;
  function currentSection() {
    const marker=pageScroll.position()+innerHeight*.46;
    return links.filter(a=>position(a.hash)<=marker).pop();
  }
  // Count each section once per visit to the page, skipping those scrolled past.
  if (window.gtag) {
    const viewed=new Set();
    function recordSection() {
      const section=currentSection()?.hash.slice(1);
      if (!section || viewed.has(section) || document.hidden) return;
      viewed.add(section);
      window.gtag('event','section_view',{section_name:section});
    }
    window.addEventListener('load',()=>requestAnimationFrame(recordSection),{once:true});
    document.addEventListener('visibilitychange',recordSection);
    ScrollTrigger.addEventListener('scrollEnd',recordSection);
  }
  const logo=one('body > .signature');
  // Theme the fixed signature at the same position as its ink on screen.
  const inkCenter=()=>logo.offsetTop+logo.offsetHeight*.41;
  const darkHeader=ScrollTrigger.create({
    start:()=>pages['#research'][0].offsetTop-inkCenter(),
    end:()=>position('#education')-inkCenter(),
    toggleClass:{targets:logo,className:'on-dark'}
  });
  const greenHeader=ScrollTrigger.create({
    trigger:'#contact',start:'top 7%',
    toggleClass:{targets:[logo,opener],className:'on-green'}
  });
  // Wrapping author lists and larger text can change the next section's
  // offset. Refresh only these two color boundaries when the layout changes.
  const watchSections=new ResizeObserver(()=>{
    if (!pageScroll.native) return;
    darkHeader.refresh();
    greenHeader.refresh();
  });
  for (const el of [one('.opening'),reel,one('.education-chapter')]) watchSections.observe(el);
  function visit(hash,fromMenu=false) {
    if (location.hash!==hash) history.pushState(null,'',hash);
    const [anchor,focus=anchor]=pages[hash];
    const top=position(hash);
    focus.focus({preventScroll:true});
    const smooth=!fromMenu && !reduce.matches && Math.abs(top-pageScroll.position())<3.2*innerHeight;
    pageScroll.to(top,smooth);
  }
  function internal(e) {
    if (e.defaultPrevented || e.button || e.altKey || e.ctrlKey || e.shiftKey || e.metaKey) return;
    const a=e.target.closest('a[href^="#"]');
    if (!a || !pages[a.hash]) return;
    e.preventDefault();
    if (dialog.open) dismiss(a.hash);
    else visit(a.hash);
  }
  // Hash navigation needs layout offsets because the content is transformed.
  function restoreAnchor() {
    const hash=location.hash;
    if (pages[hash]) pageScroll.to(position(hash));
  }
  window.addEventListener('hashchange',restoreAnchor);
  window.addEventListener('load',()=>{
    if (location.hash && !scrollY) restoreAnchor();
  },{once:true});
  one('#top').addEventListener('click',internal);
  dialog.addEventListener('click',internal);

  const svg='http://www.w3.org/2000/svg';
  for (const link of links) {
    const circle=document.createElementNS(svg,'svg');
    circle.setAttribute('class','menu-circle');
    circle.setAttribute('aria-hidden','true');
    circle.setAttribute('viewBox','0 0 470 120');
    circle.setAttribute('preserveAspectRatio','none');
    const path=document.createElementNS(svg,'path');
    path.setAttribute('pathLength',1);
    path.setAttribute('d','M365 9C267 -4 82 1 29 26C-8 43 -4 85 39 99C106 123 361 122 436 96C472 83 478 43 439 26C401 9 310 0 221 7');
    circle.append(path);
    link.append(circle);
  }
  const sketches=dialog.querySelectorAll('.margin-sketch path');
  sketches.forEach(path=>path.setAttribute('pathLength',1));
  // Move the same button into the modal top layer. Its strokes and lettering
  // remain visible through both directions of the circular wipe.
  const folded='circle(0% at 96% 3%)',open='circle(150% at 96% 3%)';
  let animation,closing=false;
  function toggleButton(expanded) {
    opener.setAttribute('aria-expanded',String(expanded));
    opener.setAttribute('aria-label',expanded?'Close':'Menu');
    const duration=reduce.matches ? 0 : expanded ? .44 : .32;
    gsap.to(lines,{duration,attr:{d:expanded?cross:bars},ease:'power3.inOut',overwrite:true});
    gsap.to(words.children,{duration:duration*.85,yPercent:expanded?-100:0,
      ease:'power3.inOut',overwrite:true});
  }
  function show() {
    if (dialog.open) return;
    const current=currentSection();
    for (const a of links) {
      if (a===current) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
    dialog.prepend(opener);
    dialog.showModal();
    opener.focus({preventScroll:true});
    toggleButton(true);
    if (reduce.matches) return;
    if (pageScroll.native) {
      animation=gsap.fromTo(page,{opacity:0,y:-12},
        {opacity:1,y:0,duration:.23,ease:'power2.out',clearProps:'opacity,transform'});
      return;
    }
    animation=gsap.timeline()
      .fromTo(page,{clipPath:folded},{clipPath:open,duration:.52,ease:'power3.inOut'},0)
      .fromTo(links,{yPercent:36,autoAlpha:0,rotation:3},{yPercent:0,autoAlpha:1,rotation:0,
        stagger:.042,duration:.43,ease:'power3.out'},.18)
      .fromTo(sketches,{strokeDasharray:1,strokeDashoffset:1},{strokeDashoffset:0,stagger:.055,
        duration:.57,ease:'power2.inOut'},.25);
  }
  function dismiss(hash) {
    if (!dialog.open || closing) return;
    closing=true;
    animation?.kill();
    toggleButton(false);
    function finish() {
      dialog.close();
      dialog.before(opener);
      closing=false;
      gsap.set([page,...links,...sketches],{clearProps:'clipPath,transform,opacity,visibility,strokeDasharray,strokeDashoffset'});
      if (hash) visit(hash,true);
      else opener.focus({preventScroll:true});
    }
    if(reduce.matches) return finish();
    if(pageScroll.native) {
      // The modal locks document scrolling. Jump once, after it closes.
      animation=gsap.to(page,{opacity:0,y:-8,duration:.16,onComplete:finish});
      return;
    }
    if (hash) pageScroll.to(position(hash));
    animation=gsap.timeline({onComplete:finish})
      .to(page,{clipPath:folded,duration:.38,ease:'power3.inOut'},0)
      .to(links,{duration:.18,autoAlpha:0,yPercent:-12,ease:'power2.in'},0);
  }
  opener.addEventListener('click',()=>dialog.open?dismiss():show());
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss();});
})();
