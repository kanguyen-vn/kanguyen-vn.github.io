// Enable all the coupled scroll effects together or leave the entire document
// in normal flow. A touch viewport must not depend on transform updates.
gsap.registerPlugin(ScrollTrigger,ScrollSmoother);
ScrollTrigger.config({ignoreMobileResize:true});
const pageScroll=(()=>{
  const desktop = '(min-width:901px) and (min-height:521px) and (hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)';
  const layout = matchMedia(desktop);
  const syncMode = () => document.documentElement.classList.toggle('native-scroll',!layout.matches);
  syncMode();
  layout.addEventListener('change',syncMode);
  let smoother;
  const media=gsap.matchMedia();
  media.add(desktop,()=>{
    smoother=ScrollSmoother.create({
      wrapper:'#smooth-wrapper',content:'#top',smooth:.52,
      onFocusIn:(_,event)=>{
        // Section links position their own destinations. Keep native keyboard
        // focus scrolling for other controls, including below the fold.
        if(event.target.matches('[tabindex="-1"],dialog *')) return false;
      }
    });
    return ()=>{smoother?.kill();smoother=null;};
  });
  function to(top,smooth=false) {
    if(smoother) smoother.scrollTo(top,smooth);
    else window.scrollTo({top,behavior:smooth && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 'smooth' : 'instant'});
    if(!smooth) ScrollTrigger.update();
  }
  // The wrapper scrolls by transforms, so sticky CSS alone cannot hold a
  // sheet. Counter its travel only between two untransformed layout markers.
  function hold(sheet,start,end) {
    gsap.fromTo(sheet,{y:0},{y:()=>end()-start(),ease:'none',
      scrollTrigger:{start,end,scrub:true,invalidateOnRefresh:true}});
  }
  return {desktop,get native(){return !layout.matches;},to,hold,
    position:()=>smoother?smoother.scrollTop():scrollY};
})();

// IntersectionObserver reports a crossing asynchronously. Give offscreen
// artwork its starting pose before that first visible frame can be painted.
function observeEntrances(targets) {
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, boundingClientRect} of entries) {
      const classes = target.classList;
      if (isIntersecting) {
        classes.replace('before-entry', 'entering');
      } else if (boundingClientRect.bottom <= 0) {
        // Coming back up the page should show the finished layout.
        classes.remove('before-entry', 'entering');
      } else {
        // Re-arm only after leaving below the viewport or to either side.
        classes.remove('entering');
        classes.add('before-entry');
      }
    }
  }, {rootMargin:'0px 0px 12px'});

  // Batch layout reads. A restored page or a change of input mode can
  // already have visible photos. Never pull those back into the deck.
  const staged = Array.from(targets).filter(el => {
    const box = el.getBoundingClientRect();
    return box.top >= innerHeight || box.left >= innerWidth || box.right <= 0;
  });
  for (const el of staged) el.classList.add('before-entry');
  for (const el of targets) observer.observe(el);
  return () => {
    observer.disconnect();
    for (const el of targets) el.classList.remove('before-entry', 'entering');
  };
}

// Follow fractional progress directly. Only the displayed artwork settles,
// never the scrollbar. Further input interrupts the settle immediately.
function sectionGlide(render) {
  let raw=0, tween;
  const state={offset:0};
  const update=()=>render(raw+state.offset);
  function settle() {
    const offset=Math.round(raw)-raw;
    if(Math.abs(offset-state.offset)<.0001) return;
    tween=gsap.to(state,{offset,duration:.36+.52*Math.abs(offset-state.offset),
      ease:'sine.inOut',onUpdate:update});
  }
  const idle=gsap.delayedCall(.18,settle).pause();
  function stop() {
    idle.pause();
    tween?.kill();
    tween=null;
  }
  function set(value) {
    stop();
    raw=value;
    state.offset=0;
    update();
  }
  function follow(value) {
    if (value===raw) return;
    stop();
    // Ease out any previous centering correction over the next bit of
    // travel. Small wheel steps still accumulate, even across long pauses.
    const release=Math.abs(value-raw)*.65;
    const offset=state.offset;
    state.offset=Math.sign(offset)*Math.max(0,Math.abs(offset)-release);
    raw=value;
    if(Number.isInteger(raw)) state.offset=0;
    update();
    if(!Number.isInteger(raw)) idle.restart(true);
  }
  function resume(){ idle.restart(true); }
  function release(from) {
    state.offset=from-raw;
    update();
    settle();
  }
  return {set,follow,stop,resume,release};
}
