/* app.js — scroll timeline, camera path, UI */
(function(){
  const $ = s=>document.querySelector(s);
  const qs = new URLSearchParams(location.search);
  let lang = qs.get('lang')==='en' ? 'en' : 'ar';
  const forced = qs.has('p') ? Math.max(0, Math.min(1, parseFloat(qs.get('p')))) : null;

  const glCanvas = $('#gl'), sheetCanvas = $('#sheet'), rulerCanvas = $('#rulercv');
  const sctx = sheetCanvas.getContext('2d');
  const rctx = rulerCanvas.getContext('2d');
  let W=0,H=0,DPR=1, glOK=false;
  let p = 0, pTarget = 0;
  let sheetBox = {s:1, ox:0, oy:0};
  let lastLang = null;
  let cards = [];
  let frame=0, fpsAcc=0, fpsN=0, lowDone=false;
  let lastT=performance.now();
  let posterMode=false, posterIdx=-1, posterLayer=0, firstFrame=false, watchdog=null;
  const POSTERS = ['posters/s1.jpg','posters/s2.jpg','posters/s3.jpg','posters/s4.jpg',
                   'posters/s5.jpg','posters/s6.jpg','posters/s7.jpg','posters/s8.jpg'];
  const forceNoGL = qs.has('nowebgl');
  const bare = qs.has('bare');

  /* ---------------- poses ---------------- */
  const PI = Math.PI;
  const STOP_POSES = [
    {id:'entry',  pos:[15.30,1.60,11.15], tgt:[10.40,1.35,12.00], fov:60},
    {id:'buffet', pos:[10.40,1.62,15.60], tgt:[9.50,1.05,20.00], fov:62},
    {id:'wc',     pos:[10.85,1.58,17.45], tgt:[10.90,1.15,20.30], fov:72},
    {id:'kiosk',  pos:[9.55,1.66,18.15],  tgt:[7.20,1.05,18.65], fov:70},
    {id:'hall',   pos:[4.95,1.68,17.40],  tgt:[2.90,1.05,9.00],  fov:58},
    {id:'screen', pos:[4.60,1.62,4.60],   tgt:[3.40,1.85,0.30],  fov:55},
    {id:'bar',    pos:[4.55,1.62,16.05],  tgt:[6.90,1.30,18.30], fov:66},
    {id:'back',   pos:[4.60,1.62,18.20],  tgt:[5.75,1.25,20.90], fov:58}
  ];
  const K = [];
  const key = (pose, w)=> K.push({pos:pose.pos, tgt:pose.tgt, fov:pose.fov||52, w:w, id:pose.id||null});

  /* plan pose is computed from the sheet transform at resize time */
  const planPose = {pos:[6.73,120,10.5], tgt:[6.73,0,10.5], fov:11, id:'plan'};

  key(planPose, 0.085);
  key({pos:[6.73,64,11.2], tgt:[6.73,0,10.4], fov:13}, 0.035);                 // push in
  key({pos:[13.2,26,11.6], tgt:[11.0,0.6,12.6], fov:34}, 0.045);              // tilt
  key({pos:[17.6,6.2,11.6], tgt:[12.2,1.4,11.9], fov:52}, 0.05);              // outside the front door
  STOP_POSES.forEach((s,i)=>{
    key(s, 0.038);                                                            // hold
    if(i<STOP_POSES.length-1){
      const nx = STOP_POSES[i+1];
      const mid = {pos:[(s.pos[0]+nx.pos[0])/2, 1.64, (s.pos[2]+nx.pos[2])/2],
                   tgt:[(s.tgt[0]+nx.tgt[0])/2, 1.25, (s.tgt[2]+nx.tgt[2])/2],
                   fov:((s.fov||52)+(nx.fov||52))/2};
      key(mid, 0.026);
    }
  });
  key({pos:[7.0,3.2,23.5], tgt:[5.4,1.0,17.0], fov:52}, 0.05);
  key({pos:[12.0,8.5,28.0], tgt:[5.6,0.6,13.0], fov:46}, 0.06);

  /* normalise weights to progress values */
  (function(){
    const total = K.reduce((a,k)=>a+k.w,0);
    let c=0;
    K.forEach(k=>{ c += k.w; k.p = c/total; });
    K[0].p = 0;
  })();
  const stopP = STOP_POSES.map(s=> K.find(k=>k.id===s.id).p);

  function smooth(t){ return t<=0?0 : t>=1?1 : t*t*(3-2*t); }
  function lerp(a,b,t){ return a+(b-a)*t; }

  function samplePose(pr){
    if(pr<=K[0].p) return K[0];
    for(let i=0;i<K.length-1;i++){
      const a=K[i], b=K[i+1];
      if(pr>=a.p && pr<=b.p){
        const t = smooth((pr-a.p)/Math.max(1e-6,(b.p-a.p)));
        return {
          pos:[lerp(a.pos[0],b.pos[0],t), lerp(a.pos[1],b.pos[1],t), lerp(a.pos[2],b.pos[2],t)],
          tgt:[lerp(a.tgt[0],b.tgt[0],t), lerp(a.tgt[1],b.tgt[1],t), lerp(a.tgt[2],b.tgt[2],t)],
          fov:lerp(a.fov,b.fov,t)
        };
      }
    }
    return K[K.length-1];
  }

  /* ---------------- plan pose from the sheet rect ---------------- */
  function updatePlanPose(){
    const s = sheetBox.s||1, ox = sheetBox.ox||0, oy = sheetBox.oy||0;
    const cx = 6.73, cz = 10.5;              // plan centre in metres
    const fov = 11;
    const tf = Math.tan(fov*PI/360);
    // screen px per metre along z and x
    const dz = 21*s/H, dx = 13.46*s/W;
    const hZ = 21/(2*dz*tf), hX = 13.46/(2*dx*tf*cameraAspect());
    const h = Math.max(hZ,hX)*1.0;
    // shift so the plan centre lands on the sheet's plan centre
    const px = (ox + cx*s) - W/2, pz = (oy + cz*s) - H/2;
    const offX = -px/s, offZ = -pz/s;
    planPose.pos = [cx+offX, h, cz+offZ + h*0.004];
    planPose.tgt = [cx+offX, 0, cz+offZ];
    planPose.fov = fov;
    K[0].pos = planPose.pos; K[0].tgt = planPose.tgt;
    if(K[1]) { K[1].pos = [planPose.pos[0], h*0.52, planPose.pos[2]+0.4]; K[1].tgt = [planPose.tgt[0],0,planPose.tgt[2]]; }
  }
  function cameraAspect(){ return W/Math.max(1,H); }

  /* ---------------- poster fallback ---------------- */
  function usePosters(reason){
    if(posterMode) return;
    posterMode = true;
    if(watchdog) { clearTimeout(watchdog); watchdog=null; }
    $('#posters').classList.add('on');
    $('#fallback').classList.remove('on');
    glCanvas.style.display='none';
    try{ if(SCENE.renderer) SCENE.renderer.dispose(); }catch(e){}
    if(reason) console.warn('poster fallback:', reason);
    showPoster(0, true);
  }
  function showPoster(i, instant){
    if(i===posterIdx && !instant) return;
    posterIdx = i;
    const next = posterLayer===0 ? $('#pb') : $('#pa');
    const cur  = posterLayer===0 ? $('#pa') : $('#pb');
    const img = new Image();
    img.onload = ()=>{
      next.src = POSTERS[i];
      next.classList.add('show');
      cur.classList.remove('show');
      posterLayer = 1-posterLayer;
    };
    img.onerror = ()=>{ next.src = POSTERS[i]; next.classList.add('show'); cur.classList.remove('show'); posterLayer = 1-posterLayer; };
    img.src = POSTERS[i];
    if(instant){ next.classList.add('show'); }
  }
  function activePosterIndex(){
    let best=0, bd=9;
    for(let i=0;i<stopP.length;i++){ const d=Math.abs(p-stopP[i]); if(d<bd){bd=d;best=i;} }
    if(p < stopP[0]*0.55) best = 0;
    return best;
  }

  /* ---------------- cards ---------------- */
  function buildCards(){
    const host = $('#cards');
    host.innerHTML='';
    cards = [];
    TEXT[lang].stops.forEach((s,i)=>{
      const el = document.createElement('article');
      el.className='card';
      el.innerHTML =
        '<span class="num">'+SHEET.num(i+1,lang)+' / '+SHEET.num(8,lang)+'</span>'+
        '<h2>'+s.name+'</h2>'+
        '<ul class="meta">'+
          '<li><span class="dot"></span><b>'+s.size+'</b></li>'+
          '<li><span class="dot"></span>'+s.mat+'</li>'+
        '</ul>'+
        '<p>'+s.body+'</p>';
      host.appendChild(el);
      cards.push(el);
    });
  }

  function hasWebGL(){
    try{
      const c=document.createElement('canvas');
      const gl=c.getContext('webgl2')||c.getContext('webgl');
      if(!gl) return false;
      const lose = gl.getExtension('WEBGL_lose_context'); if(lose) lose.loseContext();
      return true;
    }catch(e){ return false; }
  }

  /* ---------------- layout ---------------- */
  function layout(){
    DPR = Math.min(devicePixelRatio||1, 2);
    W = innerWidth; H = innerHeight;
    [glCanvas, sheetCanvas].forEach(c=>{
      c.width = Math.round(W*DPR); c.height = Math.round(H*DPR);
      c.style.width = W+'px'; c.style.height = H+'px';
    });
    const rw = rulerCanvas.parentElement.clientWidth||W-32;
    rulerCanvas.width = Math.round(rw*DPR); rulerCanvas.height = Math.round(44*DPR);
    rulerCanvas.style.width = rw+'px'; rulerCanvas.style.height='44px';
    if(glOK && !posterMode) SCENE.resize(W,H);
    drawSheet();
    updatePlanPose();
    lastLang = lang;
  }

  function drawSheet(){
    sheetBox = SHEET.draw(sctx, W, H, lang, DPR);
  }

  /* ---------------- scroll ---------------- */
  function scrollProgress(){
    const max = document.documentElement.scrollHeight - innerHeight;
    return max>0 ? Math.max(0, Math.min(1, scrollY/max)) : 0;
  }

  /* ---------------- loop ---------------- */
  function tick(){
    requestAnimationFrame(tick);
    pTarget = forced!==null ? forced : scrollProgress();
    p += (pTarget - p) * (forced!==null ? 1 : 0.14);
    if(Math.abs(pTarget-p) < 0.0004) p = pTarget;

    // sheet / gl crossfade
    const so = p<0.02?1 : Math.max(0, 1-(p-0.02)/0.055);
    sheetCanvas.style.opacity = so.toFixed(3);
    glCanvas.style.opacity = (1-so).toFixed(3);
    $('#glow').style.opacity = p>0.06? '1':'0';

    if(posterMode){
      showPoster(activePosterIndex());
    }
    if(glOK && !posterMode){
      const pose = samplePose(p);
      const cam = SCENE.camera;
      cam.position.set(pose.pos[0],pose.pos[1],pose.pos[2]);
      cam.lookAt(pose.tgt[0],pose.tgt[1],pose.tgt[2]);
      if(Math.abs(cam.fov-pose.fov)>0.01){ cam.fov = pose.fov; cam.updateProjectionMatrix(); }
      const a = Math.max(0, Math.min(1, (p-0.165)/0.055));
      SCENE.setCut(a);
      SCENE.renderer.render(SCENE.scene, cam);
      if(!firstFrame){ firstFrame = true; if(watchdog){ clearTimeout(watchdog); watchdog=null; } }
    }

    // cards
    for(let i=0;i<cards.length;i++){
      const d = Math.abs(p - stopP[i]);
      const on = d < 0.030;
      if(cards[i].classList.contains('on')!==on) cards[i].classList.toggle('on', on);
    }
    // hint / end
    $('#hint').classList.toggle('off', p>0.018);
    $('#endcard').classList.toggle('on', p>0.945);

    // ruler
    drawRuler();
    frame++;
    if(frame>30 && !lowDone && glOK && !posterMode){
      fpsAcc += 1; fpsN += 1;
      if(frame%30===0){
        const fps = 30*1000/(performance.now()-lastT); lastT=performance.now();
        if(fps<34){ SCENE.setQuality(0); lowDone=true; }
        if(fpsN>4) lowDone=true;
      }
    }
  }

  let lastStopIdx = -1;
  function drawRuler(){
    const w = rulerCanvas.clientWidth, h = 44;
    SHEET.ruler(rctx, w, h, p, stopP.map((pp,i)=>({p:pp, i})), lang, DPR);
    const idx = stopP.findIndex(pp=>Math.abs(p-pp)<0.030);
    const label = $('#rlabel');
    const txt = idx>=0 ? (TEXT[lang].rulerStop+' '+SHEET.num(idx+1,lang)) : TEXT[lang].planLabel;
    if(label.textContent!==txt) label.textContent = txt;
  }

  /* ---------------- language ---------------- */
  function applyLang(next){
    lang = next;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang==='ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(el=>{
      const k = el.getAttribute('data-i18n');
      if(TEXT[lang][k]) el.textContent = TEXT[lang][k];
    });
    $('#lang').textContent = lang==='ar' ? 'EN' : 'ع';
    buildCards();
    drawSheet();
  }

  /* ---------------- boot ---------------- */
  function boot(){
    const go = ()=>{ init(); };
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(go).catch(go);
    else go();
  }
  function init(){
    if(bare) document.documentElement.classList.add('bare');
    layout();
    applyLang(lang);
    updatePlanPose();
    $('#loading').classList.add('off');
    const l0=$('#loading'); if(l0) setTimeout(()=>l0.remove(), 700);

    if(forceNoGL || !hasWebGL()){ usePosters(forceNoGL? 'forced' : 'no-webgl'); }
    else {
      // build after the first paint so the sheet is on screen immediately
      requestAnimationFrame(()=> setTimeout(()=>{
        try{
          SCENE.init(glCanvas);
          glOK = true;
          SCENE.resize(W,H);
          glCanvas.addEventListener('webglcontextlost', ()=>{ usePosters('context-lost'); }, false);
        }catch(e){ glOK=false; usePosters('init: '+(e&&e.message)); }
        watchdog = setTimeout(()=>{ if(!firstFrame) usePosters('timeout'); }, 3000);
      }, 60));
    }
    $('#loading').classList.add('off');
    setTimeout(()=>{ const l=$('#loading'); if(l&&l.parentNode) l.parentNode.removeChild(l); }, 800);

    addEventListener('resize', ()=>{ layout(); }, {passive:true});
    addEventListener('orientationchange', ()=> setTimeout(layout, 220));
    $('#lang').addEventListener('click', ()=> applyLang(lang==='ar'?'en':'ar'));
    $('#back').addEventListener('click', ()=> scrollTo({top:0, behavior:'smooth'}));

    if(forced!==null){ p = forced; pTarget = forced; }
    requestAnimationFrame(tick);
  }

  if(document.readyState==='loading') addEventListener('DOMContentLoaded', boot);
  else boot();
})();
