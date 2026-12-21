(() => {
  const g = window.gsap;
  const stage = document.querySelector('#hero');
  const mount = stage.querySelector('.print-position');
  const signature = document.querySelector('body > .signature');
  const title = stage.querySelector('.title-block');
  const topics = [...stage.querySelectorAll('.topic')];
  const rays = stage.querySelectorAll('.rays path');
  const welcome = document.getElementById('welcome');
  const ink = welcome.querySelector('.welcome-ink');
  const sparks = welcome.querySelector('.welcome-rays');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const hint = stage.querySelector('.cycle');
  const labels = [
    'Kiet', 'Kiet A. Nguyen', 'Vietnamese', 'Ph.D. candidate', 'likes baking',
    'Nguyễn Anh Kiệt', 'sings a lot', 'writes music', 'codes', 'likes to dress up', 'trains models'
  ];
  let selected = labels[0];
  let remaining = labels.slice(1);
  // Both layers use the same image and transforms. The upper one only paints the
  // face and the annotation, so the letters can still cross the rest of the photo.
  const face = mount.cloneNode(true);
  face.classList.add('face-layer');
  face.setAttribute('aria-hidden','true');
  face.inert = true;
  mount.classList.add('has-face-layer');
  face.querySelector('.box').removeAttribute('aria-live');
  mount.after(face);
  const mounts = [mount,face];
  const prints = mounts.map(el => el.querySelector('.print'));
  const tag = face.querySelector('.tag');

  // Each side pairs a straight box edge with a hand-traced portion of the
  // head, in the original portrait's coordinates. Start above the right temple.
  const corners = [[788,62], [788,421], [492,421], [492,62], [788,62]];
  const head = [
    [ // Right hairline, ear, earring and jaw.
      [746,119, 761,140, 767,166],
      [776,192, 771,222, 764,252],
      [772,255, 769,284, 760,294],
      [755,303, 749,308, 747,321],
      [756,334, 749,343, 742,342],
      [738,355, 728,364, 717,376]
    ], [ // Chin.
      [698,395, 669,408, 644,410],
      [616,413, 592,403, 574,390],
      [568,386, 562,381, 556,374]
    ], [ // Left ear and hairline.
      [546,365, 540,350, 535,337],
      [525,341, 520,330, 525,320],
      [521,313, 517,302, 513,297],
      [503,285, 501,248, 513,248],
      [510,215, 515,181, 522,155],
      [528,140, 539,128, 550,116]
    ], [ // Hair.
      [570,99, 593,86, 614,82],
      [629,79, 638,79, 648,76],
      [661,79, 668,76, 677,83],
      [693,86, 710,97, 725,109]
    ]
  ];
  // Use the same set of cubic segments on both shapes, with the box's
  // control points distributed by chord length to preserve sharp corners.
  const outline = [725,109], rectangle = [...corners[0]];
  head.forEach((side,i) => {
    const [x,y] = corners[i], [x2,y2] = corners[i+1];
    let previous = outline.slice(-2);
    const lengths = side.map(curve => {
      const distance = Math.hypot(curve[4]-previous[0],curve[5]-previous[1]);
      previous = curve.slice(-2);
      return distance;
    });
    const total = lengths.reduce((a,b) => a+b,0);
    let position = 0;
    side.forEach((curve,j) => {
      outline.push(...curve);
      for (let k=1; k<=3; k++) {
        const t = (position + lengths[j]*k/3)/total;
        rectangle.push(x + t*(x2-x), y + t*(y2-y));
      }
      position += lengths[j];
    });
  });
  face.querySelector('img').replaceWith(document.querySelector('#face-art').content.cloneNode(true));
  const clippingPath = face.querySelector('clipPath path');
  const contour = face.querySelector('.contour');
  const leader = face.querySelector('.leader');
  const morph = {amount: 0};
  let masked = false;

  // Both portraits use the same box and contour in the photo's own coordinates.
  stage.facePath = t => {
    const points = rectangle.map((n,i) => (n + (outline[i]-n)*t).toFixed(2));
    return 'M' + points[0] + ' ' + points[1] + 'C' + points.slice(2).join(' ') + 'Z';
  };
  function renderShape() {
    const t = morph.amount;
    const d = stage.facePath(t);
    clippingPath.setAttribute('d',d);
    contour.setAttribute('d',d);
    contour.style.fillOpacity = .27*t;
    // Keep the tag tethered to the right temple as the corner retracts.
    leader.setAttribute('d','M788 62 L788 ' + (62+12*t) + ' L' + (788-63*t) + ' ' + (62+47*t));
  }
  renderShape();

  function changeShape() {
    masked = !masked;
    hint.classList.toggle("masked", masked);
    mount.querySelector('.mode').textContent = masked ? ', face segmentation mask' : ', face bounding box';
    g.killTweensOf(morph);
    if (reduce.matches) {
      morph.amount = Number(masked);
      renderShape();
      return;
    }
    g.to(morph, {amount: Number(masked), duration: .64, ease: 'power2.inOut', onUpdate: renderShape});
  }

  function cycle() {
    changeShape();
    // Random without replacement, including a guard across shuffle boundaries.
    if (!remaining.length) remaining = [...labels];
    const choices = remaining.filter(label => label !== selected);
    selected = choices[Math.floor(Math.random() * choices.length)];
    remaining.splice(remaining.indexOf(selected), 1);
    for (const el of mounts) el.querySelector('.tag').textContent = selected;
    if (g && !reduce.matches) {
      g.fromTo(tag, {scale: .65, opacity: .35}, {scale: 1, opacity: 1,
        duration: .32, delay: .05, ease: 'back.out(1.8)', overwrite: true});
      g.fromTo(hint.querySelector('svg'), {rotation: -18}, {rotation: 0, duration: .35, overwrite: true});
    }
  }

  let active = null, linger;
  let pointer = null, overControl = false;
  function updateContrast() {
    const reading = !!active || overControl;
    stage.classList.toggle('soft', reading);
    target.bend = reading || reduce.matches || !pointer ? 0 : 1;
    if (pointer) wake();
  }
  function setTopic(topic) {
    clearTimeout(linger);
    if (active === topic) return;
    active = topic;
    for (const t of topics) t.classList.toggle('active', t === active);
    title.classList.toggle('reading', !!topic);
    title.classList.toggle('push-down', !!topic?.closest('.interests'));
    updateContrast();
  }
  for (const topic of topics) {
    topic.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'touch') setTopic(topic);
    });
    topic.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'touch' && active === topic) {
        linger = setTimeout(() => setTopic(null), 110);
      }
    });
    topic.addEventListener('focus', () => {
      if (topic.matches(':focus-visible')) setTopic(topic);
    });
    topic.addEventListener('blur', () => { if (active === topic) setTopic(null); });
    // Touch links navigate on the first tap. No intermediate hover state.
    topic.addEventListener('click', () => setTopic(null));
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && active) setTopic(null);
  });
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('.topic')) setTopic(null);
  }, {passive:true});

  let intro, letters, bounds;
  const origin = {x: 0, y: 0, angle: 9, zoom: 1, bend: 0};
  const state = {...origin}, target = {...origin};
  const setX = g.quickSetter(mounts, 'x', 'px');
  const setY = g.quickSetter(mounts, 'y', 'px');
  let running = false, lastTick = 0;
  let glyphs = [];
  // Cache the centers once per layout, independent of the visible glyph offsets.
  // Only the inner glyphs move. Anchors and their hover areas stay where they are.
  function measure() {
    const frame = stage.getBoundingClientRect();
    bounds = {x: mount.offsetLeft, y: mount.offsetTop, w: mount.offsetWidth, h: mount.offsetHeight,
      width: stage.clientWidth, height: stage.clientHeight, em: parseFloat(getComputedStyle(title.querySelector('h1')).fontSize)};
    g.set(mounts, {xPercent: -50, yPercent: -50, x: state.x, y: state.y});
    glyphs = pageScroll.native ? [] : [...title.querySelectorAll('.glyph')].map(el => {
      const rect = el.getBoundingClientRect();
      const row = el.closest('.line');
      const offset = parseFloat(getComputedStyle(row).translate) || 0;
      return {el, cx: rect.x + rect.width/2 - frame.x, cy: rect.y + rect.height/2 - frame.y - offset,
        last: null};
    });
    if (pointer) aim();
    paint();
  }
  function bendType() {
    const {x, y, em, h, w} = bounds;
    const angle = state.angle * Math.PI / 180;
    const offset = h * .203 * state.zoom;
    const px = x + state.x + Math.sin(angle) * offset;
    const py = y + state.y - Math.cos(angle) * offset;
    const amount = state.bend * (1 - (destination?.progress || 0));
    for (const glyph of glyphs) {
      const dx = glyph.cx - px, dy = glyph.cy - py;
      const horizontal = Math.max(0, 1 - Math.abs(dx)/(em * 2.75));
      const vertical = Math.max(0, 1 - Math.abs(dy)/(em*.88 + h*.21));
      const force = amount * horizontal * vertical;
      let move = '';
      if (force > .001 && !(active && glyph.el.closest('.topic'))) {
        const side = Math.tanh(dx/(em*.135));
        const lift = Math.tanh(dy/(em*.22));
        // Compress each side by the same amount that its neighbors come closer.
        const stretch = Math.min(w*.31,em*.55);
        const tx = side * force * stretch;
        const sx = 1 - (stretch/(em * 2.75) + .035) * vertical * amount;
        const ty = lift * force * em*.108;
        move = 'translate(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px) rotate(' + (force * side * 2.8).toFixed(1) + 'deg) scaleX(' + sx.toFixed(3) + ')';
      }
      if (move !== glyph.last) {
        glyph.el.firstElementChild.style.transform = move;
        glyph.last = move;
      }
    }
  }
  // ScrollTrigger blends the live pointer pose into the drawing’s exact frame.
  // Both photo layers stay registered, including during a direction change.
  let destination = null;
  stage.refreshLayout = measure;
  stage.centerPrint = frame => {
    if (frame?.progress && intro?.isActive()) intro.progress(1);
    destination = frame;
    paint();
  };
  function paint() {
    const t = destination?.progress || 0;
    setX(state.x * (1-t) + (t ? (destination.x - bounds.x)*t : 0));
    setY(state.y * (1-t) + (t ? (destination.y - bounds.y)*t : 0));
    const zoom = state.zoom * (1-t) + (t ? destination.width / bounds.w*t : 0);
    const transform = "rotate(" + state.angle*(1-t) + "deg) scale(" + zoom + ")";
    for (const print of prints) print.style.transform = transform;
    bendType();
  }
  function stop() {
    g.ticker.remove(tick);
    running = false;
  }
  function tick() {
    const now = performance.now();
    const dt = Math.min(55, now-lastTick);
    lastTick = now;
    const glide = 1 - Math.exp(-dt/84);
    const dx = target.x - state.x, dy = target.y - state.y;
    state.x += dx * glide;
    state.y += dy * glide;
    const lean = g.utils.clamp(-18,18,dx*.088 - dy*.018);
    state.angle += (target.angle + lean - state.angle) * (1 - Math.exp(-dt/98));
    state.zoom += (target.zoom - state.zoom) * (1 - Math.exp(-dt/100));
    state.bend += (target.bend - state.bend) * (1 - Math.exp(-dt/76));
    if (Math.abs(dx)+Math.abs(dy) < .15 && Math.abs(target.angle-state.angle) < .03 &&
        Math.abs(state.zoom-target.zoom) < .001 && Math.abs(state.bend-target.bend) < .002) {
      Object.assign(state,target);
      stop();
    }
    paint();
  }
  function wake() {
    if (reduce.matches) {
      if (running) stop();
      Object.assign(state, target);
      paint();
      return;
    }
    if (running) return;
    lastTick = performance.now();
    running = true;
    g.ticker.add(tick);
  }
  // Nothing except a new pointer position or a layout change moves the target.
  // The initial CSS position is used up to the first pointer event only.
  function aim() {
    const {x, y, w, h, width, height} = bounds;
    const mx = pointer.x * width, my = pointer.y * height;
    const edge = w * .59;
    target.x = g.utils.clamp(edge, width-edge, mx) - x;
    target.y = g.utils.clamp(h*.57, height-h*.57, my - h*.02) - y;
    target.angle = reduce.matches ? 0 : 14*(pointer.x-.5) + 2;
    target.zoom = .96;
    updateContrast();
  }
  function track(clientX, clientY, element) {
    if (destination?.progress) return;
    const rect = stage.getBoundingClientRect();
    pointer = {
      x: g.utils.clamp(0, 1, (clientX - rect.left) / rect.width),
      y: g.utils.clamp(0, 1, (clientY - rect.top) / rect.height),
      clientX, clientY
    };
    overControl = !!element.closest('header, .topic');
    stage.classList.add('tracking');
    aim();
  }
  function follow(e) {
    // Let vertical swipes pass over the portrait without starting the ticker.
    if (pageScroll.native || e.pointerType==='touch') return;
    if (e.isPrimary && !stage.classList.contains("leaving")) track(e.clientX, e.clientY, e.target);
  }

  async function enterHero() {
    setTopic(null);
    if (reduce.matches) {
      welcome.hidden = true;
      return;
    }
    intro?.progress(1);
    welcome.hidden = false;
    const input = new AbortController();
    function uncover() {
      clearTimeout(welcome.fallback);
      input.abort();
      welcome.hidden = true;
      g.set([welcome,ink,sparks],{clearProps:'transform,backgroundColor,opacity'});
    }
    function skip() {
      if (intro?.isActive()) intro.progress(1);
      if (!input.signal.aborted) uncover();
    }
    for (const event of ['wheel','touchstart','pointerdown','keydown','hashchange','pagehide']) {
      window.addEventListener(event,skip,{passive:true,signal:input.signal});
    }
    reduce.addEventListener('change',skip,{signal:input.signal});
    // Only the hero's own assets gate its entrance. Bound the wait on slow connections.
    const strokes = welcome.getAnimations({subtree:true}).map(animation=>animation.finished);
    const ready = Promise.allSettled([...strokes,document.fonts.ready,mount.querySelector('img').decode()]);
    await Promise.race([ready,new Promise(resolve=>setTimeout(resolve,1800))]);
    if (input.signal.aborted) return;
    if (welcome.hidden || scrollY>0 || destination?.progress) return uncover();
    // From this point the reveal owns the cover, even on a slow first render.
    clearTimeout(welcome.fallback);
    measure();
    const from=ink.getBoundingClientRect(), to=signature.getBoundingClientRect();
    intro = g.timeline({defaults: {ease: 'power4.out'}});
    intro.to(sparks,{opacity:0,duration:.15},.03)
      .to(ink,{x:to.left+to.width/2-from.left-from.width/2,
          y:to.top+to.height/2-from.top-from.height/2,scale:signature.offsetWidth/ink.offsetWidth,
          rotation:-4,duration:.58,ease:'power3.inOut'},.06)
      .to(welcome,{backgroundColor:'rgba(244,244,244,0)',duration:.32,ease:'sine.inOut'},.32)
      .call(uncover,[],.64)
      .fromTo(pageScroll.native ? title : letters.chars, {opacity: 0, yPercent: pageScroll.native ? 0 : 58, rotation: pageScroll.native ? 0 : 5},
          {opacity: 1, yPercent: 0, rotation: 0, stagger: .009, duration: pageScroll.native ? .32 : .56}, .33)
      .fromTo(mounts, {opacity: 0, scale: .55, rotation: -24},
          {opacity: 1, scale: 1, rotation: 0, duration: .62, ease: 'back.out(1.5)'}, .50)
      .fromTo(rays, {strokeDasharray: 1, strokeDashoffset: 1},
          {strokeDashoffset: 0, duration: .23, stagger: .055}, .93)
      .eventCallback('onComplete', measure);
  }

  g.registerPlugin(SplitText);
  // Keep the periods attached to the degree through the entrance and pointer motion.
  letters = SplitText.create('.word',{
    type:'chars', charsClass:'glyph', tag:'span', aria:'auto', specialChars:/Ph\.D\./gu
  });
  // Separating the inner span from its parent keeps entrance, wrapping and pointer motion independent.
  for (const el of letters.chars) {
    const inner = document.createElement('span');
    inner.style.display = 'inline-block';
    inner.textContent = el.textContent;
    if (el.textContent === 'Ph.D.') el.classList.add('hero-degree');
    el.replaceChildren(inner);
  }
  measure();
  if (!welcome.hidden) enterHero();
  document.fonts.ready.then(() => {
    if (!intro?.isActive()) measure();
  });
  // Keep each copy independent of the cover and the rest of the page.
  for (const button of document.querySelectorAll('.signature')) {
    const drawing = welcome.querySelector('#autograph').cloneNode(true);
    drawing.removeAttribute('id');
    button.replaceChildren(drawing);
    button.addEventListener('click', () => {
      if (reduce.matches) return;
      button.classList.remove('writing');
      void button.offsetWidth;
      button.classList.add('writing');
    });
    button.addEventListener('animationend', event => {
      if (event.target === drawing.querySelector('path:last-child')) button.classList.remove('writing');
    });
  }
  let press = null, moved = false;
  stage.addEventListener('pointerenter', e => {
    if (pointer && e.pointerType !== 'touch') follow(e);
  }, {passive: true});
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    follow(e);
    press = {x: e.clientX, y: e.clientY};
    moved = false;
  }, {passive: true});
  stage.addEventListener('pointermove', e => {
    if (!e.isPrimary) return;
    if (press && Math.hypot(e.clientX-press.x, e.clientY-press.y) > 7) moved = true;
    follow(e);
  }, {passive: true});
  stage.addEventListener('pointerup', e => {
    if (e.isPrimary) press = null;
  });
  stage.addEventListener('click', e => {
    if (e.target.closest('a,.signature')) return;
    if (!moved || e.target.closest('.cycle')) cycle();
    moved = false;
  });
  function cancel() {
    press = null;
    moved = false;
    if (active && !active.matches(':focus-visible')) setTopic(null);
  }
  stage.addEventListener('pointercancel', cancel);
  window.addEventListener('blur', cancel);
  matchMedia(pageScroll.desktop).addEventListener('change', () => {
    stop();
    pointer = null;
    overControl = false;
    Object.assign(target, origin);
    Object.assign(state, origin);
    stage.classList.remove('tracking');
    updateContrast();
    for (const {el} of glyphs) el.firstElementChild.style.removeProperty('transform');
    measure();
  });
  // The observer handles actual layout changes. Phone browser chrome can
  // fire many window resizes during a single swipe without resizing the hero.
  window.addEventListener('resize', () => { if (!pageScroll.native) measure(); });
  new ResizeObserver(measure).observe(stage);
  window.addEventListener('scroll', () => {
    if (active && !active.matches(':focus-visible')) setTopic(null);
    if (!pointer || stage.classList.contains('leaving') || window.scrollY >= bounds.height) return;
    // Keep a stationary mouse aligned when the page scrolls beneath it.
    const {clientX, clientY} = pointer;
    const el = document.elementFromPoint(clientX, clientY);
    if (stage.contains(el)) track(clientX, clientY, el);
  }, {passive:true});
  reduce.addEventListener('change', () => {
    intro?.progress(1);
    if (reduce.matches) {
      g.killTweensOf(morph);
      morph.amount = Number(masked);
      renderShape();
    }
    if (pointer) aim();
  });
})();
