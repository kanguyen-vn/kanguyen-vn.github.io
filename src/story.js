(() => {
  const g = window.gsap;
  if (!g || !window.ScrollTrigger) return;
  g.registerPlugin(ScrollTrigger);
  const one = s => document.querySelector(s);
  const main = one('#top');
  const hero = one('#hero');
  const profile = one('.profile');
  const frame = one('.portrait');
  const marker = one('#about');
  const chapter = one('#research');
  const research = one('#publication-reel');
  const education = one('.education-chapter');
  const icons = [...profile.querySelectorAll('.satellite')];

  // Travel exactly one message per loop, with enough copies to cover the
  // viewport even when the typeface finishes loading or the device rotates.
  const ribbon = one('.ribbon');
  const line = one('.ribbon-line');
  const message = one('#parting-message');
  let unitWidth = 0;
  const fillRibbon = new ResizeObserver(() => {
    unitWidth = message.getBoundingClientRect().width;
    if (!unitWidth) return;
    const copies = 1 + Math.ceil(ribbon.clientWidth / unitWidth);
    if (line.childElementCount === copies) return;
    while (line.childElementCount > copies) line.lastElementChild.remove();
    while (line.childElementCount < copies) {
      const repeat = message.cloneNode(true);
      repeat.removeAttribute('id');
      repeat.setAttribute('aria-hidden','true');
      line.append(repeat);
    }
  });
  fillRibbon.observe(ribbon);
  fillRibbon.observe(message);

  // Keep the profile's normal tab order, even though the natural scroll target
  // comes just after the sticky sheet.
  marker.addEventListener('focus', () => profile.focus({preventScroll:true}));
  main.addEventListener('focusin', e => {
    if (!main.classList.contains('play-story')) return;
    if (e.target !== profile && profile.contains(e.target) && !profile.classList.contains('arrived')) {
      pageScroll.to(marker.offsetTop);
    } else if (hero.contains(e.target) && hero.classList.contains('leaving')) {
      pageScroll.to(0);
    }
  });

  // Draw each school's mark once, when that part of the strip comes into view.
  const ink = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.intersectionRatio < .75) continue;
      entry.target.classList.add('inked');
      ink.unobserve(entry.target);
    }
  },{threshold:.75});
  education.querySelectorAll('.school-ink').forEach(mark => ink.observe(mark));

  // The pictures stay still under the pointer. Only the paper inside lifts.
  let shown = null;
  function reveal(photo) {
    if (shown === photo) return;
    shown?.setAttribute('aria-expanded','false');
    shown = photo;
    shown?.setAttribute('aria-expanded','true');
  }
  for (const photo of education.querySelectorAll('.campus-photo')) {
    photo.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'touch') reveal(photo);
    });
    photo.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'touch' && shown === photo) reveal(null);
    });
    photo.addEventListener('focus', () => {
      if (photo.matches(':focus-visible')) reveal(photo);
    });
    photo.addEventListener('blur', () => { if (shown === photo) reveal(null); });
    photo.addEventListener('click', e => {
      // Touch and keyboard toggle the note. Keep it up while a mouse hovers.
      const mouse = e.pointerType === 'mouse' && photo.matches(':hover');
      reveal(shown === photo && !mouse ? null : photo);
    });
  }
  document.addEventListener('pointerdown', e => {
    if (shown && !shown.contains(e.target)) reveal(null);
  },{passive:true});
  document.addEventListener('keydown', e => { if (e.key === 'Escape') reveal(null); });

  // Put the same pen drawing inside both horizontal gesture areas. The
  // projects carousel already has its own accessible description.
  const doodle = one('#swipe-doodle').content.firstElementChild;
  const projectCue = doodle.cloneNode(true);
  projectCue.setAttribute('aria-hidden','true');
  one('.work-stage').prepend(projectCue);
  one('.school-window').prepend(doodle.cloneNode(true));

  const media = g.matchMedia();
  media.add({desktop:pageScroll.desktop, motion:'(prefers-reduced-motion:no-preference)'}, ({conditions}) => {
    if (conditions.desktop || !conditions.motion) return;
    // Only the visible part of a tall school should stick behind Contact.
    // Measure on layout changes, never on scroll or address-bar movement.
    const schoolSize=new ResizeObserver(([entry])=>{
      education.style.setProperty('--school-height',entry.contentRect.height+'px');
    });
    schoolSize.observe(education);
    const contact=one('#contact');
    function uncoverFocus(event) {
      const el=event.target;
      if (!el.matches('a:focus-visible,button:focus-visible')) return;
      const edge=contact.getBoundingClientRect().top;
      if (edge<innerHeight && el.getBoundingClientRect().bottom+6>edge) {
        pageScroll.to(Math.max(one('.paper-scroll').offsetTop,contact.offsetTop-innerHeight));
      }
    }
    education.addEventListener('focusin',uncoverFocus);

    // Observe the stationary wrappers. Animate their children once per
    // entrance, with no scrub, catch-up tween or hidden resting state.
    const targets=main.querySelectorAll([
      '.profile h2','.portrait','.satellite','.bio','.research-chapter',
      '.interest-lead','.swipe-cue','.tracks','.education-chapter',
      '.campus','.parting-heading','.signoff-copy','.invitation'
    ].join(','));
    const entrances=new IntersectionObserver(entries=>{
      for (const entry of entries) {
        if (!entry.isIntersecting) entry.target.classList.remove('entering');
        else if (entry.boundingClientRect.top>=-1 &&
            (entry.intersectionRatio>=.08 || entry.target.matches('.research-chapter,.education-chapter')))
          entry.target.classList.add('entering');
      }
    },{threshold:[0,.08]});
    for (const target of targets) entrances.observe(target);
    return ()=>{
      entrances.disconnect();
      schoolSize.disconnect();
      education.removeEventListener('focusin',uncoverFocus);
      education.style.removeProperty('--school-height');
      for (const target of targets) target.classList.remove('entering');
    };
  });
  media.add('(prefers-reduced-motion: no-preference)', () => {
    // Ease the velocity through zero without restarting the moving line.
    let phase = 0;
    const motion = {speed:1};
    function advance(_,ms) {
      phase = (phase + ms * motion.speed / 12000 + 1) % 1;
      line.style.transform = 'translate3d(' + (-phase * unitWidth) + 'px,0,0)';
    }
    function steer(event) {
      if (event.pointerType === 'touch') return;
      g.to(motion,{speed:event.type==='pointerenter' ? -1 : 1, duration:.38, ease:'sine.inOut', overwrite:true});
    }
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) g.ticker.add(advance);
      else g.ticker.remove(advance);
    });
    visibility.observe(ribbon);
    ribbon.addEventListener('pointerenter',steer);
    ribbon.addEventListener('pointerleave',steer);
    return () => {
      visibility.disconnect();
      g.ticker.remove(advance);
      g.killTweensOf(motion);
      ribbon.removeEventListener('pointerenter',steer);
      ribbon.removeEventListener('pointerleave',steer);
      line.style.removeProperty('transform');
    };
  });
  media.add(pageScroll.desktop, () => {
    main.classList.add('play-story');
    const pose = {progress:0, x:0,y:0,width:0};
    function layout() {
      pose.x = frame.offsetLeft;
      pose.y = frame.offsetTop;
      pose.width = frame.offsetWidth;
      hero.centerPrint(pose);
    }
    layout();
    const resize = new ResizeObserver(layout);
    [hero,frame].forEach(el => resize.observe(el));
    pageScroll.hold('.opening',()=>0,()=>chapter.offsetTop);
    g.set(icons,{opacity:0,xPercent:-50,yPercent:-50,x:0,y:0});
    const updateScene = st => {
      if (!st.progress && hero.classList.contains('leaving')) hero.refreshLayout();
      if (st.progress < .41 && profile.classList.contains('arrived')) profile.resetMasks();
      hero.classList.toggle('leaving',st.progress>.045);
      profile.classList.toggle('arrived',st.progress>=.41);
      profile.classList.toggle('settled',st.progress>.78);
      hero.centerPrint(pose);
    };
    // Match the final photo precisely before handing off from cursor tracking.
    const opening = g.timeline({defaults:{ease:'power2.out'}});
    opening.to('#hero header, .guidance',{y:(i)=>i?55:-55, opacity:0, duration:.18},0)
      .to('.identity',{'--exit-x':'-28%','--exit-y':'-80%',opacity:0,duration:.25},0)
      .to('.interests',{'--exit-x':'32%','--exit-y':'10%',opacity:0,duration:.26},.018)
      .to('.field',{'--exit-x':'-22%','--exit-y':'90%',opacity:0,duration:.25},.03)
      .to('#hero .rays, #hero .face-layer .box, .contour, .leader',{opacity:0,duration:.18},.025)
      .fromTo(pose, {progress:0}, {progress:1,duration:.39,ease:'power2.inOut'}, .025)
      .to('.has-face-layer .crop img',{opacity:1,duration:.16},.12)
      .to('.face-layer .print',{opacity:0,duration:.12},.265)
      .fromTo(frame,{opacity:0},{opacity:1,duration:.065,ease:'none'},.407)
      .to('.has-face-layer .print',{opacity:0,duration:.04,ease:'none'},.46)
      .fromTo('.flourish',{scale:0,opacity:0},{opacity:1,scale:1,duration:.16,ease:'back.out(1.6)'},.52)
      .fromTo('.profile h2',{opacity:0,y:-24},{opacity:1,y:0,duration:.25},.6)
      .fromTo(icons,{immediateRender:false,
        x: (i) => (i%2?1:-1)*innerWidth*(i<4?.39:.22),
        y: (i) => innerHeight*[-.27,-.32,.27,.24,-.15,.16][i],
        opacity:0, rotation: i => [34,-47,-35,38,55,-68][i],scale:.55
      },{x:0,y:0,opacity:1,rotation:0,scale:1,duration:.3,stagger:.025,ease:'power3.out'},.55)
      .fromTo('.bio,.profile-nav',{opacity:0, y:36},{opacity:1,y:0,duration:.25},.72)
      .to({}, {duration:.025},.975);
    ScrollTrigger.create({trigger:main,start:'top top',end:()=>'+='+marker.offsetTop,
      scrub:true, animation:opening,invalidateOnRefresh:true,onUpdate:updateScene,onRefresh:updateScene});

    // Attach to the bottom of the spacer instead of the pinned element.
    // Research first appears as a tilted print which opens to full bleed.

    const work = g.timeline({defaults:{ease:'power2.out'}});
    work.fromTo('.profile',{scale:1,yPercent:0},{scale:.84,yPercent:-10,duration:.78,ease:'sine.in'},0)
      .fromTo('.satellites',{scale:1,rotation:0},{scale:1.48,rotation:10,duration:.74,ease:'sine.in'},0)
      .fromTo(research,{clipPath:'inset(0% 24% 0% 24% round 5%)',rotation:-5,yPercent:4,transformOrigin:'50% 20%'},
        {clipPath:'inset(0% 0% 0% 0% round 0%)',rotation:0,yPercent:0,duration:.79,ease:'sine.inOut'},0)
      .fromTo('.research-top h2',{yPercent:85,scale:.72,opacity:0},
        {yPercent:0,scale:1,opacity:1,duration:.4},.07)
      .fromTo('.overview-copy',{y:40,opacity:0},{y:0,opacity:1,duration:.39},.26)
      .fromTo('.start-projects, .list-view',{y:36,opacity:0},{y:0,opacity:1,duration:.26},.6);
    ScrollTrigger.create({trigger:marker,start:'bottom bottom',end:'bottom top',scrub:true,
      animation:work,invalidateOnRefresh:true,onLeave:()=>profile.resetMasks()});

    const schools = g.timeline({defaults:{ease:'power2.out'}});
    schools.fromTo('.tracks',{scale:1},{scale:1.58,duration:.65,ease:'power1.in'},0)
      .fromTo('#education',{clipPath:'polygon(0% 24%,100% 0%,100% 100%,0% 100%)'},
        {clipPath:'polygon(0% 0%,100% 0%,100% 100%,0% 100%)',duration:.71,ease:'sine.inOut'},0)
      .fromTo('#education h2',{xPercent:-52,rotation:-7,opacity:0},
        {xPercent:0,rotation:0,opacity:1,duration:.44},.08)
      .fromTo('.school-window',{xPercent:15,opacity:0},{xPercent:0,opacity:1,duration:.56},.25)
      .fromTo('.years,.school-footer',{y:28,opacity:0},{y:0,opacity:1,duration:.28},.56);
    ScrollTrigger.create({trigger:education, start:'top bottom',end:'top 3%',scrub:true,
      animation:schools,invalidateOnRefresh:true});

    const footer = one('#contact');
    // The last school stops moving as the ribbon reaches the bottom edge.
    // Keep the outer sheet still while the inner horizontal reel finishes.
    pageScroll.hold(education,()=>footer.offsetTop-innerHeight,()=>footer.offsetTop);
    g.from('.signoff, .end-links', {
      y:32, stagger:.12, ease:'power2.out',
      scrollTrigger:{trigger:footer, start:'top bottom', end:'top top', scrub:true}
    });

    return () => {
      resize.disconnect();
      hero.classList.remove('leaving');
      profile.classList.remove('arrived','settled');
      main.classList.remove('play-story');
      hero.centerPrint(null);
      profile.resetMasks();
    };
  });
  // On phones, the browser scrolls the schools left and right. The vertical
  // page can move independently, even during a fast horizontal flick.
  media.add({desktop:pageScroll.desktop, reduced:'(prefers-reduced-motion:reduce)', always:'all'}, ({conditions}) => {
    if (conditions.reduced) return;
    const {desktop}=conditions;
    const slides = [...education.querySelectorAll('.school')];
    const stops = [...education.querySelectorAll('.years button')];
    const rail = one('.year-track span');
    const strip = one('.school-strip');
    const viewport = one('.school-window');
    const last = slides.length - 1;
    const mode=desktop?'travelling':'swipe-schools';
    education.classList.add(mode);

    let active = -1;
    function select(index) {
      if (index === active) return;
      active = index;
      reveal(null);
      stops.forEach((button, i) => {
        if (i === index) button.setAttribute('aria-current','step');
        else button.removeAttribute('aria-current');
        button.classList.toggle('past',i<index);
        if (desktop) slides[i].inert = i!==index;
      });
      if (!desktop) rail.style.transform='scaleX(' + index/last + ')';
    }
    function syncYear() {
      if (!viewport.clientWidth) return;
      select(g.utils.clamp(0,last,Math.round(viewport.scrollLeft/viewport.clientWidth)));
    }
    let glide,trigger;
    if (desktop) {
      select(0);
      const start=()=>education.offsetTop;
      const end=()=>start()+education.offsetHeight-one('#education').offsetHeight;
      pageScroll.hold('#education',start,end);
      const moveStrip=g.quickSetter(strip,'xPercent');
      const moveRail=g.quickSetter(rail,'scaleX');
      glide=sectionGlide(value=>{
        const x=g.utils.clamp(0,last,value);
        moveStrip(-100*x);
        moveRail(x/last);
        select(Math.round(x));
      });
      trigger=ScrollTrigger.create({
        start,end,
        onUpdate:st=>glide.follow(st.progress*last),
        onRefresh:st=>glide.follow(st.progress*last)
      });
    } else {
      syncYear();
      viewport.addEventListener('scroll',syncYear,{passive:true});
    }
    function choose(i) {
      if (!desktop) {
        viewport.scrollTo({left:viewport.clientWidth*i,behavior:'smooth'});
        return;
      }
      glide.stop();
      pageScroll.to(trigger.start+(trigger.end-trigger.start)*i/last,true);
    }
    function follow(e) {
      const index = stops.indexOf(e.target.closest('button'));
      if (index<0) return;
      if (e.type==='click') return choose(index);
      const next = {ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:last}[e.key];
      if (next===undefined) return;
      e.preventDefault();
      const target = Math.min(last,Math.max(0,next));
      stops[target].focus({preventScroll:true});
      choose(target);
    }
    const years = one('.years');
    years.addEventListener('click',follow);
    years.addEventListener('keydown',follow);
    return () => {
      glide?.stop();
      viewport.removeEventListener('scroll',syncYear);
      viewport.scrollLeft=0;
      g.set([strip,rail],{clearProps:'transform'});
      years.removeEventListener('click',follow);
      years.removeEventListener('keydown',follow);
      slides.forEach(s=>s.inert=false);
      education.classList.remove(mode);
    };
  });
  document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
