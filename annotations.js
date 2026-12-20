const annotations = (() => {
  const ns = 'http://www.w3.org/2000/svg';
  // For both portraits and research figures, each edge of the box maps to
  // one clockwise segment of the subject outline, starting at the upper right.
  function stencil(data) {
    const [left,top,right,bottom] = data.box;
    const corners = [[right,top],[right,bottom],[left,bottom],[left,top],[right,top]];
    const path = document.createElementNS(ns,'path');
    const samples = [];
    let [x,y] = data.start;
    data.sides.forEach((d,i) => {
      path.setAttribute('d','M'+x+' '+y+' '+d);
      const length = path.getTotalLength();
      const count = Math.max(8,Math.ceil(length/3));
      const [u,v] = corners[i], [a,b] = corners[i+1];
      for(let j=0;j<count;j++) {
        const f = j/count, p = path.getPointAtLength(length*f);
        const sx = u+(a-u)*f, sy = v+(b-v)*f;
        samples.push([sx,sy,p.x-sx,p.y-sy]);
      }
      ({x,y}=path.getPointAtLength(length));
    });
    return amount => {
      if(amount === 0) return 'M'+left+' '+top+'H'+right+'V'+bottom+'H'+left+'Z';
      if(amount === 1) return 'M'+data.start.join(' ')+data.sides.join(' ')+'Z';
      return 'M'+samples.map(([a,b,dx,dy])=>(a+dx*amount).toFixed(1)+' '+(b+dy*amount).toFixed(1)).join('L')+'Z';
    };
  }

  // These are interaction guides traced in each thumbnail's native coordinates.
  // The original paper figures stay untouched in the detail dialog.
  const guides = {
    WEAVE: {
      size:[512,512], box:[71,136,452,346], before:'weave-masked.jpg', y:66,
      reveal:true, start:[355,199],
      sides:[
        'L361 241 364 267 378 278 380 272 386 280 394 286 397 283 400 258 405 235 410 260 413 287 416 274 421 234 425 254 431 305 431 380 434 426 431 449',
        'L395 449 392 448 331 448 271 451 243 451 208 448 163 449 85 448',
        'L86 309 91 270 94 241 100 279 106 236 111 279 115 237 120 298 122 309 133 305 150 277 153 275 155 245 159 219 163 198',
        'L168 241 169 267 175 255 182 259 190 247 200 239 204 224 211 159 218 220 222 195 228 158 233 216 242 206 254 195 259 191 272 202 283 217 290 158 298 221 306 158 314 237 325 252 332 255 342 269 349 276 350 243 355 199'
      ]
    },
    CoUPLe: {
      size:[480,360], box:[249,105,363,291], start:[312,108],
      sides:[
        'v24h12v24h12v12H324v12h12v12h12v12H336v12h12v12h12v12',
        'H312v48H300v-48H252',
        'v-12h12v-12h12V204h-12V192h12V180h12V168h-12V156h12V132H300V108',
        'H312'
      ]
    },
    VOLT: {
      // Follow the existing green outline without obscuring the other markings.
      size:[461,461], box:[333,265,388,335], start:[381,271],
      sides:['Q384 297 364 321','Q355 331 339 328','Q336 311 356 285','Q361 276 381 271']
    },
    PRIMA: {
      size:[600,450], x:68, box:[98,64,545,361], start:[447,89],
      sides:[
        'Q458 96 446 101L435 103 420 121 406 120 395 138 418 203C507 171 582 271 518 333',
        'C455 405 325 299 409 215L400 193 333 222 311 259Q323 277 314 299L326 309 322 319 307 308Q280 332 251 306Q223 377 139 346',
        'Q145 311 105 278Q107 188 216 213L231 179 225 162 213 175 205 146 213 140 198 96Q160 91 161 71Q167 65 186 73',
        'L237 71Q246 86 209 96L226 133 231 156 240 166 268 234 308 217 308 212 385 182 371 148 353 153 352 143 367 138 359 106 366 99 400 92 409 86 447 89'
      ],
      holes:'M219 219L235 194 251 228 238 237Q229 226 219 219Z M241 243L254 235 262 250 251 261Z M272 245L320 229 305 254Q295 246 276 249Z M424 109L393 131 382 108 402 102 409 113Z M255 282A27 27 0 0 0 302 300L282 285 286 281 309 296A28 28 0 1 0 255 282Z'
    },
    SILSA: {
      size:[602,602], fit:true, box:[330,387,494,553], start:[465,413],
      sides:['C495 443 497 494 454 531','Q407 570 354 513','Q313 456 373 407','Q417 377 465 413'],
      stroke:'#008f50'
    },
    GraphVid: {
      // Outline the high five between the two skaters.
      size:[832,464], box:[333,74,462,193], start:[398,88],
      sides:['L403 106 409 135 431 166 450 164 458 184',
             'L428 188Q416 188 410 174L395 139Q380 189 371 185L337 175',
             'L340 152 362 164Q379 139 382 117L388 91 392 78',
             'Q397 77 398 88']
    },
    UniDFlow: {
      size:[283,281], box:[122,109,205,203], start:[168,118],
      sides:['L174 150Q195 160 201 197','L179 199 149 198 138 194 126 194',
             'L132 184 134 171 139 166 134 151 138 114','L148 124 158 126 168 118']
    },
    PyraTok: {
      size:[512,512], box:[106,72,199,307], start:[170,93],
      sides:['L169 117 178 132 193 171 184 220 178 281 172 297',
             'Q160 301 139 275L122 277',
             'Q108 257 124 202L122 155 135 129 145 123 148 91',
             'Q156 62 170 93']
    },
    'Part²GS': {
      size:[353,317], fit:true, box:[114,111,244,273], start:[240,118],
      sides:['L235 268','L122 264','L117 116','L240 118']
    },
    HalluSegBench: {
      size:[397,255], box:[85,36,220,203], start:[211,49],
      sides:['Q221 58 213 63L213 141 217 149 214 169',
             'L209 167 203 162Q158 169 107 163L94 199 90 199',
             'L92 157Q85 151 94 138L94 63Q85 53 94 46',
             'L134 46Q146 36 158 46L197 46Q208 46 211 49']
    },
    CALICO: {
      size:[288,219], fit:true, box:[15,16,275,183], start:[179,46],
      sides:[
        'L197 64 236 78 270 96Q271 111 257 126Q233 132 212 127L169 118 207 149 221 151 219 159 222 167 217 175',
        'Q203 186 176 167L130 145 115 152 67 166',
        'L42 113 19 52 20 44 55 20',
        'L91 24Q131 18 145 28L179 46'
      ],
      parts:[
        ['#16be67','M19 52L20 44 55 20 91 24 109 34 Q104 82 72 108L43 113Z'],
        ['#c8ff83','M168 118L211 127Q244 132 257 126Q271 110 270 96L236 78 197 64Q171 70 168 118Z'],
        ['#009e6a','M248 85L270 96Q271 110 260 120L250 109Z'],
        ['#52ff9e','M147 119L169 118 207 149 221 151 219 159 222 167 217 175 Q203 186 176 167L160 159Q135 131 147 119Z']
      ]
    },
    'M³D': {
      size:[768,350], x:18, box:[203,294,357,350], start:[344,297],
      sides:['L351 329','L221 350','L210 317','L344 297']
    },
    EditVid: {
      size:[864,480], x:38, box:[236,89,549,423], start:[519,118],
      sides:[
        'Q528 126 532 155L542 170 538 195Q547 221 532 280L530 350Q525 373 502 363L498 352 502 346 514 346Q505 298 504 245Q504 236 488 234L468 303 487 374',
        'L466 379 420 384 429 311 409 292 362 309 344 302 329 310Q328 370 349 399L309 406 302 340 290 381 295 410Q269 422 246 411',
        'Q238 406 252 368L268 274Q220 176 297 132',
        'Q356 86 408 98L465 115Q501 103 519 118'
      ],
      before:'editvid-a.jpg'
    },
    UniFlux: {
      size:[480,320], x:76, box:[313,74,368,117], start:[355,87],
      sides:['Q366 97 356 107','L325 111','L320 94 327 85','L337 80 350 82 355 87']
    }
  };

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const touch = matchMedia('(hover: none)');
  let visible = false;
  let active;
  function update() {
    if (!active) return;
    const focus = active.card.matches(':focus-visible') || active.title.matches(':focus-visible');
    const hover = active.card.matches(':hover') || active.title.matches(':hover');
    const autoplay = touch.matches && visible && !focus;
    active.set(focus || autoplay || (!touch.matches && hover), autoplay);
  }

  // Play a single preview on touch screens once the project is actually in
  // view. Reading the paper is always one tap, even during the transition.
  function bind(stage, title) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= .55;
      update();
    }, {threshold:.55}).observe(stage);
    for (const event of ['pointerenter','pointerleave','focus','blur']) title.addEventListener(event,update);
    for (const query of [touch,reduce]) query.addEventListener('change',update);
  }
  function select(demo) {
    if (active !== demo) active?.set(false, false, true);
    active = demo;
    update();
  }
  function mount(card, title, image, name) {
    const data = guides[name];
    if (!data) return;
    const [w,h] = data.size;
    const [x,y,x2,y2] = data.box;
    const frame = document.createElement('span');
    const space = document.createElement('span');
    frame.className = 'art-frame';
    space.className = 'art-space' + (data.fit ? ' contain' : '');
    space.style.setProperty('--ratio',w/h);
    space.style.setProperty('--cx',(data.x ?? 50)+'%');
    space.style.setProperty('--cy',(data.y ?? 50)+'%');
    card.append(frame);
    frame.append(space);
    space.append(image);
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    svg.setAttribute('aria-hidden','true');
    svg.classList.add('guide');
    space.append(svg);
    function add(tag, attrs) {
      const node = document.createElementNS(ns,tag);
      for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,v);
      svg.append(node);
      return node;
    }
    const box='M'+x+' '+y+'H'+x2+'V'+y2+'H'+x+'Z';
    const outline = 'M'+data.start.join(' ')+data.sides.join(' ')+'Z';
    const canvas = 'M-1 -1H'+(w+1)+'V'+(h+1)+'H-1Z';
    let trace, cover, edit, hint;
    if (data.before) {
      cover=add('image',{href:'assets/work/'+data.before,width:w,height:h});
      if (data.reveal) {
        cover.classList.add('missing-area');
        hint=add('text',{x:(x2+x)/2,y:(y2+y)/2,'text-anchor':'middle',
          'dominant-baseline':'middle',class:'fill-hint'});
        hint.textContent='Hover to fill';
      } else {
        const clip=add('clipPath',{id:'edited-subject'});
        clip.append(add('path',{d:outline}));
        edit=add('image',{href:image.getAttribute('src'),width:w,height:h,'clip-path':'url(#edited-subject)'});
      }
    }
    const veil=add('path',{'fill-rule':'evenodd',fill:'white',class:'surround'});
    const boundary=add('path',{'fill-rule':'evenodd','stroke-linejoin':'round',class:'subject',
      'vector-effect':'non-scaling-stroke',stroke:data.stroke || '#64ff88',fill:'#64ff88'});
    let parts;
    if (data.parts) {
      const clip=add('clipPath',{id:'calico-head'});
      clip.append(add('path',{d:outline}));
      parts=add('g',{'clip-path':'url(#calico-head)'});
      data.parts.forEach(([fill,d])=>parts.append(add('path',{d,fill})));
    }
    const state={amount:0};
    function draw() {
      const t=state.amount;
      if (data.reveal) {
        const uncovered=Math.min(1,t*1.6);
        const inset=100-(y2-(y2-y)*uncovered)*100/h;
        cover.style.clipPath='inset('+y*100/h+'% '+(w-x2)*100/w+'% '+inset+'% '+x*100/w+'%)';
        hint.style.opacity=Math.max(0,1-uncovered*4);
      }
      if (edit) edit.style.opacity=t;
      const mask=data.reveal ? Math.max(0,(t-.5)*2) : t;
      let path=box;
      if (mask) {
        trace ||= stencil(data);
        path=trace(mask)+(data.holes && mask>.94 ? data.holes : '');
      }
      // The foreground and its complement share one moving edge. Keep the
      // same strength across photos, heat maps, and recolored video frames.
      boundary.setAttribute('d',path);
      veil.setAttribute('d',canvas+path);
      svg.style.setProperty('--mask-amount',mask);
      if (parts) parts.style.opacity=Math.max(0, (mask-.6)*1.2);
    }
    draw();
    for (const event of ['pointerenter','pointerleave','focus','blur']) card.addEventListener(event,update);
    function set(show, autoplay, reset=false) {
      gsap.killTweensOf(state);
      const amount=+show;
      if (amount===state.amount) return;
      if (reset || reduce.matches) { state.amount=amount;draw();return; }
      gsap.to(state,{amount,delay:autoplay ? .65 : 0,duration:show ? .56 : .36,
        ease:'power2.inOut',onUpdate:draw});
    }
    return {card,title,set};
  }
  return {stencil,bind,mount,select};
})();
