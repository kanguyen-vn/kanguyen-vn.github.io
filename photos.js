(() => {
  const section = document.querySelector('.profile');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // Coordinate systems match the original portrait and the six 480×600
  // photo crops. Starting at the upper right keeps the label tethered
  // throughout the interpolation. Each string traces one side clockwise.
  const photos = {
    kiet: {
      view: [303.55,0,672.9,853], box: [492,62,788,421], start:[725,109],
      shape: document.querySelector('#hero').facePath
    },
    scholar: {
      box:[82,31,403,430], start:[318,196],
      sides: [
        'L326 214 336 215 Q372 250 392 282 L384 407',
        'Q378 406 372 396 Q348 360 317 329 Q270 415 232 422',
        'Q213 420 185 380 L133 309 89 237 Q121 194 151 172 L169 68',
        'Q252 120 312 189 Q288 111 230 50 Q287 98 316 182 L272 31 322 182 361 91 330 196 371 101 326 201 314 147 318 196'
      ]
    },
    git: {
      box:[28,158,456,472], start:[412,175],
      sides: [
        'L414 394 448 451 Q451 462 443 463',
        'L42 463 Q34 462 36 453',
        'L73 394 73 176 Q73 167 82 167',
        'L403 166 Q412 166 412 175'
      ]
    },
    linkedin: {
      box:[74,211,387,499], start:[312,231],
      sides: [
        'L379 417 Q384 432 368 438',
        'L155 491 Q137 495 131 478',
        'L81 285 Q77 269 92 265',
        'L290 219 Q306 215 312 231'
      ]
    },
    singing: {
      box:[145,74,340,599], start:[290,99],
      sides: [
        'L295 106 298 112 294 117 302 122 299 130 306 133 304 142 312 147 309 154 316 159 314 166 321 172 319 180 325 186 323 193 330 199 328 205 Q346 240 293 265 L302 289 Q305 311 292 318 L292 326 303 328 294 446 285 455 290 497 296 502 295 529 286 530 282 569 Q307 568 288 600',
        'L189 600',
        'Q190 585 204 581 L208 548 204 548 Q202 497 210 429 Q219 359 247 311 L224 277 Q184 267 187 246 L182 236 184 231 178 223 179 218 174 211 175 205 170 198 171 193 166 186 167 179 161 172 163 166 157 160 158 154 153 146 Q147 131 168 112',
        'C209 75 276 71 290 99'
      ],
      holes:'M221 568 L223 548 228 546 235 520 238 520 233 557 238 557 237 568 Z'
    },
    baking: {
      box:[116,177,341,514], start:[277,214],
      sides: [
        'Q285 216 286 224 L298 222 Q313 232 300 239 L286 239 277 246 271 247 272 250 284 249 284 293 275 294 275 312 264 313 265 319 Q336 318 333 324 L329 330 Q327 407 282 447 L279 455 Q320 465 316 488',
        'C312 510 150 511 145 489',
        'Q140 472 187 460 L187 453 Q166 437 161 413 L165 412 166 403 173 401 172 394 154 389 Q141 360 144 325 L140 321 146 319 147 290 Q141 284 138 273 L128 269 Q115 226 146 201',
        'Q242 164 277 214'
      ],
      holes:'M214 305 L229 305 230 312 257 313 257 318 214 318Z'
    },
    cv: {
      box:[22,245,460,489], start:[291,253],
      sides: [
        'L350 281 359 281 353 283 452 328 451 340',
        'L180 481',
        'L32 366 30 359',
        'L126 319 148 315 291 253'
      ]
    }
  };

  const ns = 'http://www.w3.org/2000/svg';
  const photoSource = key => key === 'kiet'
    ? '<image href="assets/kiet.jpg" width="1280" height="853"/>'
    : '<image href="assets/about/'+key+'.jpg" width="480" height="600"/>';

  const gallery = [];
  let showAll = false;
  const switchMode = section.querySelector('.mask-switch');
  const hint = switchMode.querySelector('span');
  const compact = matchMedia('(hover: none), (pointer: coarse), (max-width:700px)');
  function updateHint() {
    hint.textContent = showAll ? 'Show boxes' : (compact.matches ? 'Show masks' : 'Show all masks');
    switchMode.setAttribute('aria-pressed',String(showAll));
  }
  updateHint();
  compact.addEventListener('change',updateHint);
  switchMode.addEventListener('click', () => {
    showAll = !showAll;
    updateHint();
    for(const print of gallery) print.update();
  });

  for (const button of document.querySelectorAll('[data-photo]')) {
    const key = button.dataset.photo, data = photos[key];
    const view = data.view || [0,0,480,600];
    const [x,y,w,h] = view;
    const [,top,right] = data.box;
    const holder = button.querySelector('.negative');
    const title = button.querySelector('.detection');
    const shape = data.shape || annotations.stencil(data);
    // Extend the veil past the crop so a rotated print has no hairline seam.
    const paper = 'M'+(x-10)+' '+(y-10)+'h'+(w+20)+'v'+(h+20)+'h-'+(w+20)+'Z';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox',view.join(' '));
    svg.setAttribute('preserveAspectRatio','none');
    svg.setAttribute('aria-hidden','true');
    svg.innerHTML = photoSource(key) +
      '<path class="veil" fill-rule="evenodd" fill="white"/>'+
      '<path class="boundary" fill-rule="evenodd" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'+
      '<path class="thread" fill="none" vector-effect="non-scaling-stroke"/>';
    holder.insertBefore(svg,title);
    const veil = svg.querySelector('.veil'), outline = svg.querySelector('.boundary'), thread = svg.querySelector('.thread');
    title.style.right = ((x+w-right)*100/w)+'%';
    title.style.bottom = ((y+h-top)*100/h)+'%';
    const control = {amount:0};
    let lastPaint = -1;
    const paint = () => {
      const t = control.amount;
      if(t === lastPaint) return;
      lastPaint = t;
      const trace = shape(t) + (data.holes && t>.92 ? data.holes : '');
      outline.setAttribute('d',trace);
      outline.style.fillOpacity = .27 * t;
      veil.setAttribute('d',paper + trace);
      veil.style.opacity = .28;
      thread.setAttribute('d','M'+right+' '+top+'L'+(right+(data.start[0]-right)*t)+' '+(top+(data.start[1]-top)*t));
    };
    let hover = false, focus = false, tapped = false;
    function update() {
      const selected = tapped || hover || focus;
      button.classList.toggle('inspecting',selected);
      const amount = +(selected || (showAll && section.contains(button)));
      gsap.killTweensOf(control,'amount');
      if(reduce.matches) {control.amount=amount;paint();return;}
      gsap.to(control,{amount,duration:amount ? .60 : .42,ease:'power2.inOut',onUpdate:paint});
    }
    const events = {update,button,reset:()=>{
      hover=focus=tapped=false;
      gsap.killTweensOf(control);
      button.classList.remove('inspecting');
      control.amount=0;
      paint();
    },clear:()=>{if(tapped){tapped=false;update();}}};
    gallery.push(events);
    button.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){hover=true;update();}});
    button.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'){hover=false;tapped=false;update();}});
    button.addEventListener('focus',()=>{focus=button.matches(':focus-visible'); update();});
    button.addEventListener('blur',()=>{focus=false;tapped=false;update();});
    if(button.tagName==='BUTTON') {
      button.addEventListener('click',()=>{
        tapped=!tapped;
        if(!tapped) focus=false;
        update();
      });
    }
    paint();
  }
  // The sign-off has its own ordered captions, independent of the hero shuffle
  // and the gallery's hover, focus and touch previews.
  const farewell = document.querySelector('.farewell-photo');
  const tag = farewell.querySelector('.detection');
  const status = document.getElementById('farewell-caption');
  const captions = [tag.textContent, 'ready to work', 'leaving so soon?', 'extremely hirable'];
  let captionIndex = 0;
  status.textContent = captions[0];
  farewell.addEventListener('click', () => {
    captionIndex = (captionIndex + 1) % captions.length;
    tag.textContent = status.textContent = captions[captionIndex];
    if (!reduce.matches) {
      gsap.fromTo(tag, {scale:.82}, {scale:1, duration:.3, ease:'back.out(1.8)', overwrite:true});
    }
  });

  // When About leaves the screen, discard any touch previews before re-entry.
  section.resetMasks = () => {
    showAll = false;
    updateHint();
    for (const p of gallery) if (section.contains(p.button)) p.reset();
  };
  document.addEventListener('pointerdown',e=>gallery.forEach(p=>{if(!p.button.contains(e.target))p.clear();}),{passive:true});
  reduce.addEventListener('change',()=>gallery.forEach(p=>p.update()));
})();
