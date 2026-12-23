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
  let posterMode=false, posterIdx=-1, posterLayer=0, firstFrame=false, glVerified=false, verifyTries=0, watchdog=null;
  const POSTERS = ['posters/s1.jpg','posters/s2.jpg','posters/s3.jpg','posters/s4.jpg',
                   'posters/s5.jpg','posters/s6.jpg','posters/s7.jpg','posters/s8.jpg'];
  const forceNoGL = qs.has('nowebgl');
  const forceGL = qs.has('forcegl');
  const bare = qs.has('bare');

  /* ---------------- poses ---------------- */
  const PI = Math.PI;
  const STOP_POSES = [
    {id:'entry',  pos:[15.30,1.60,11.15], tgt:[10.40,1.35,12.00], fov:60},
    {id:'buffet', pos:[10.15,1.55,18.15], tgt:[8.85,1.15,20.70], fov:72},
    {id:'wc',     pos:[10.85,1.58,17.45], tgt:[10.90,1.15,20.30], fov:72},
    {id:'kiosk',  pos:[9.55,1.66,18.15],  tgt:[7.20,1.05,18.65], fov:70},
    {id:'hall',   pos:[4.95,1.68,17.40],  tgt:[2.90,1.05,9.00],  fov:58},
    {id:'screen', pos:[4.60,1.62,4.60],   tgt:[3.40,1.85,0.30],  fov:55},
    {id:'bar',    pos:[4.55,1.62,16.05],  tgt:[6.90,1.30,18.30], fov:66},
    {id:'back',   pos:[3.40,1.62,16.20],  tgt:[5.90,1.20,20.80], fov:62}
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

  const camQ = qs.get('cam');
  const DBG = (function(){ if(!camQ) return null; const v=camQ.split(',').map(Number);
    if(v.length<6) return null; return {pos:[v[0],v[1],v[2]], tgt:[v[3],v[4],v[5]], fov:v[6]||60, p:0}; })();
  function samplePose(pr){
    if(DBG) return DBG;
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
    updateModeLabel();
    if(watchdog) { clearTimeout(watchdog); watchdog=null; }
    $('#posters').classList.add('on');
    $('#fallback').classList.remove('on');
    glCanvas.style.display='none';
    try{ if(SCENE.renderer) SCENE.renderer.dispose(); }catch(e){}
    if(reason){ console.warn('poster fallback:', reason); try{ diag('POSTERS: '+reason); }catch(e){} }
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

  function updateModeLabel(){
    const b = $('#mode'); if(!b) return;
    b.textContent = posterMode ? (lang==='ar'?'المشهد':'Scene') : (lang==='ar'?'الصور':'Images');
  }

  /* ---- diagnostics: everything goes to the console and to window.__qz ---- */
  const DIAG = [];
  function diag(s){
    DIAG.push(s); if(DIAG.length>40) DIAG.shift();
    try{ window.__qz = DIAG.join(' | '); }catch(e){}
    try{ console.log('[qz] '+s); }catch(e){}
    if(qs.has('diag')){ try{ document.title = 'QZ: ' + DIAG.slice(-3).join(' | '); }catch(e){} }
  }
  /* ---- one-shot probe: does the renderer really draw geometry? ---- */
  function sampleFrame(gl){
    if(qs.has('faultblank')) return 0;                 // test hook: pretend the GPU drew nothing
    const W2 = gl.drawingBufferWidth, H2 = gl.drawingBufferHeight;
    if(!W2 || !H2) return 0;
    const bw = Math.min(64,W2), bh = Math.min(64,H2), buf = new Uint8Array(bw*bh*4);
    let mx = 0;
    for(const [fx,fy] of [[0.5,0.5],[0.35,0.45],[0.65,0.45],[0.5,0.62],[0.45,0.35],[0.6,0.55]]){
      const x = Math.max(0, Math.min(W2-bw, Math.floor(W2*fx-bw/2)));
      const y = Math.max(0, Math.min(H2-bh, Math.floor(H2*fy-bh/2)));
      gl.readPixels(x, y, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      for(let i=0;i<buf.length;i+=4) mx = Math.max(mx, buf[i]+buf[i+1]+buf[i+2]);
      if(mx > 60) break;
    }
    return mx;
  }
  let probeTries = 0;
  function verifyShown(){
    let ok = false, maxv = 0;
    try{
      const cam = SCENE.camera, gl = SCENE.renderer.getContext();
      const sp = cam.position.clone(), sq = cam.quaternion.clone(), sf = cam.fov;
      // render one interior frame the scene must be able to draw, then put the camera back
      cam.position.set(4.95,1.68,17.40); cam.lookAt(2.90,1.05,9.00);
      cam.fov = 58; cam.updateProjectionMatrix();
      SCENE.renderer.render(SCENE.scene, cam);
      maxv = sampleFrame(gl);
      cam.position.copy(sp); cam.quaternion.copy(sq); cam.fov = sf; cam.updateProjectionMatrix();
      ok = maxv > 45;
    }catch(e){ diag('probe-error: ' + (e&&e.message)); ok = false; }
    probeTries++;
    diag('probe#'+probeTries+' maxv='+maxv+' ok='+ok);
    if(ok){
      glVerified = true;
      if(watchdog){ clearTimeout(watchdog); watchdog=null; }
      if(!posterMode) $('#posters').classList.remove('on');
    } else if(probeTries < 4){
      setTimeout(()=>{ if(!posterMode) requestAnimationFrame(()=>verifyShown()); }, 400);
    } else {
      usePosters('blank-frame (renderer drew nothing)');
    }
  }

  function checkFrame(){
    try{
      const gl = SCENE.renderer.getContext();
      const W2 = gl.drawingBufferWidth, H2 = gl.drawingBufferHeight;
      if(!W2 || !H2) return;
      const bw = Math.min(48, W2), bh = Math.min(48, H2);
      const buf = new Uint8Array(bw*bh*4);
      const pts = [[0.5,0.5],[0.3,0.4],[0.7,0.4],[0.5,0.7],[0.2,0.6],[0.8,0.6]];
      let maxv = 0;
      for(const [fx,fy] of pts){
        const x = Math.max(0, Math.min(W2-bw, Math.floor(W2*fx - bw/2)));
        const y = Math.max(0, Math.min(H2-bh, Math.floor(H2*fy - bh/2)));
        gl.readPixels(x, y, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
        for(let i=0;i<buf.length;i+=4) maxv = Math.max(maxv, buf[i]+buf[i+1]+buf[i+2]);
        if(maxv > 30) break;
      }
      verifyTries++;
      if(maxv > 30){
        glVerified = true; firstFrame = true;
        if(watchdog){ clearTimeout(watchdog); watchdog=null; }
      } else if(verifyTries > 40){
        usePosters('blank-frame');
      }
    }catch(e){
      verifyTries++;
      if(verifyTries > 40) usePosters('verify-error');
    }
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

  window.addEventListener('error', (ev)=>{
    const msg = (ev && ev.message) || 'unknown';
    diag('js-error: ' + msg);
    try{ usePosters('js-error: ' + msg); }catch(e){}
  });
  window.addEventListener('unhandledrejection', (ev)=>{
    const msg = (ev && ev.reason && (ev.reason.message||ev.reason)) || 'unknown';
    diag('promise-error: ' + msg);
    try{ usePosters('promise-error: ' + msg); }catch(e){}
  });

  function glProbe(){
    try{
      const c=document.createElement('canvas');
      const gl=c.getContext('webgl2')||c.getContext('webgl');
      if(!gl) return {ok:false, name:''};
      let name='';
      try{
        const ext=gl.getExtension('WEBGL_debug_renderer_info');
        if(ext) name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)||'');
      }catch(e){}
      const lose = gl.getExtension('WEBGL_lose_context'); if(lose) lose.loseContext();
      return {ok:true, name:name};
    }catch(e){ return {ok:false, name:''}; }
  }
  const SOFT = /swiftshader|llvmpipe|software|basic render|mesa offscreen/i;
  function isSoftware(name){ return SOFT.test(name||''); }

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
    measureScroll();
    drawSheet();
    updatePlanPose();
    lastLang = lang;
  }

  function drawSheet(){
    sheetBox = SHEET.draw(sctx, W, H, lang, DPR);
  }

  /* ---------------- scroll ---------------- */
  let maxScroll = 1, lastDraw = -1, dtPrev = 0, frameMsAvg = 0, frameMsMax = 0;
  function measureScroll(){ maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight); }
  function scrollProgress(){ return Math.max(0, Math.min(1, scrollY/maxScroll)); }

  /* ---------------- loop ---------------- */
  function tick(){
    POSTERS.slice(0,3).forEach(src=>{ const im=new Image(); im.src=src; });
    requestAnimationFrame(tick);
    const now = performance.now();
    const dt = Math.min(0.05, (now - dtPrev)/1000) || 0.016; dtPrev = now;
    pTarget = forced!==null ? forced : scrollProgress();
    const k = 1 - Math.exp(-dt * 8.5);
    p += (pTarget - p) * (forced!==null ? 1 : k);
    if(Math.abs(pTarget-p) < 0.0006) p = pTarget;

    // sheet / gl crossfade
    const so = glVerified ? (p<0.02?1 : Math.max(0, 1-(p-0.02)/0.055)) : 1;
    sheetCanvas.style.opacity = posterMode ? '0' : so.toFixed(3);
    glCanvas.style.opacity = glVerified ? '1' : '0';
    $('#glow').style.opacity = (glVerified && p>0.06) ? '1':'0';

    if(posterMode || !glVerified){ showPoster(activePosterIndex()); }
    if(glOK && !posterMode){
      try{
        const pose = samplePose(p);
        const cam = SCENE.camera;
        const okPose = pose && pose.pos.every(Number.isFinite) && pose.tgt.every(Number.isFinite) && Number.isFinite(pose.fov);
        if(!okPose){ diag('bad-pose: '+JSON.stringify(pose)); usePosters('bad-pose'); }
        else {
          cam.position.set(pose.pos[0],pose.pos[1],pose.pos[2]);
          cam.lookAt(pose.tgt[0],pose.tgt[1],pose.tgt[2]);
          if(Math.abs(cam.fov-pose.fov)>0.01){ cam.fov = pose.fov; cam.updateProjectionMatrix(); }
          const a = Math.max(0, Math.min(1, (p-0.165)/0.055));
          SCENE.setCut(a);
          SCENE.renderer.render(SCENE.scene, cam);
          if(!firstFrame){ firstFrame = true; requestAnimationFrame(()=> verifyShown()); }
        }
      }catch(err){
        diag('render-error: ' + (err && err.message));
        usePosters('render-error: ' + (err && err.message));
      }
    }

    // cards
    for(let i=0;i<cards.length;i++){
      const d = Math.abs(p - stopP[i]);
      const on = d < 0.030;
      if(cards[i].classList.contains('on')!==on) cards[i].classList.toggle('on', on);
    }
    // hint / end
    $('#hint').classList.toggle('off', p>0.018);
    document.getElementById('minimap').classList.toggle('off', p<0.055 || p>0.94);
    $('#endcard').classList.toggle('on', p>0.945);

    if(Math.abs(p-lastDraw) > 0.0008 || qs.has('stats')){ drawRuler(); lastDraw = p; }
    drawMinimap();
    frame++;
    const fms = dt*1000;
    frameMsAvg = frameMsAvg? frameMsAvg*0.92 + fms*0.08 : fms;
    if(fms > frameMsMax) frameMsMax = fms;
    if(qs.has('stats') && frame%20===0){
      document.title = 'fps=' + (1000/frameMsAvg).toFixed(1) + ' avg=' + frameMsAvg.toFixed(1) + 'ms max=' + frameMsMax.toFixed(1) + ' p=' + p.toFixed(3);
    }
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
    let txt = idx>=0 ? (TEXT[lang].rulerStop+' '+SHEET.num(idx+1,lang)) : TEXT[lang].planLabel;
    if(qs.has('stats')) txt = 'fps ' + (1000/(frameMsAvg||16)).toFixed(1) + ' · ' + (frameMsAvg||16).toFixed(1) + 'ms · max ' + frameMsMax.toFixed(0) + 'ms';
    if(label.textContent!==txt) label.textContent = txt;
  }

  /* ---------------- minimap ---------------- */
  let mmCtx = null;
  function drawMinimap(){
    const cv = document.getElementById('mmcv');
    if(!cv) return;
    if(!mmCtx) mmCtx = cv.getContext('2d');
    const w = cv.clientWidth, h = cv.clientHeight;
    if(!w || !h) return;
    if(cv.width !== Math.round(w*DPR) || cv.height !== Math.round(h*DPR)){
      cv.width = Math.round(w*DPR); cv.height = Math.round(h*DPR);
    }
    const x = mmCtx;
    x.setTransform(DPR,0,0,DPR,0,0);
    x.clearRect(0,0,w,h);
    const s = Math.min((w-6)/13.46, (h-6)/21);
    const ox = (w - 13.46*s)/2, oy = (h - 21*s)/2;
    const PX = v=> ox + v*s, PZ = v=> oy + v*s;
    x.fillStyle = 'rgba(247,243,234,.10)';
    x.fillRect(PX(0), PZ(0), 7*s, 21*s);
    x.fillRect(PX(7), PZ(9), 6.46*s, 12*s);
    x.strokeStyle = 'rgba(232,213,186,.5)'; x.lineWidth = 1;
    x.strokeRect(PX(0), PZ(0), 7*s, 21*s);
    x.strokeRect(PX(7), PZ(9), 6.46*s, 12*s);
    const pose = samplePose(p);
    const cx = PX(pose.pos[0]), cz = PZ(pose.pos[2]);
    const ang = Math.atan2(pose.tgt[0]-pose.pos[0], pose.tgt[2]-pose.pos[2]);
    x.strokeStyle = 'rgba(217,165,102,.9)'; x.lineWidth = 1.4;
    x.beginPath(); x.moveTo(cx,cz); x.lineTo(cx+Math.sin(ang)*10, cz+Math.cos(ang)*10); x.stroke();
    x.beginPath(); x.arc(cx,cz,2.6,0,7); x.fillStyle = '#f6e3c6'; x.fill();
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
    updateModeLabel();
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
    measureScroll();
    applyLang(lang);
    updatePlanPose();
    $('#loading').classList.add('off');
    const l0=$('#loading'); if(l0) setTimeout(()=>l0.remove(), 700);

    const probe = forceGL ? {ok:true,name:''} : glProbe();
    $('#posters').classList.add('on'); showPoster(0, true);
    const saved = (function(){ try{ return localStorage.getItem('qz-mode'); }catch(e){ return null; } })();
    const wantPosters = saved==='posters';
    const wantScene = saved==='scene';
    if(wantPosters || forceNoGL){ usePosters(forceNoGL? 'forced' : 'user-choice'); }
    else if(!probe.ok){ usePosters('no-webgl'); }
    else if(isSoftware(probe.name) && !wantScene){ usePosters('software:'+probe.name); }
    else {
      // build after the first paint so the sheet is on screen immediately
      requestAnimationFrame(()=> setTimeout(()=>{
        try{
          SCENE.init(glCanvas);
          glOK = true;
          try{
            const g2 = SCENE.renderer.getContext();
            const dbg = g2.getExtension('WEBGL_debug_renderer_info');
            diag('gl ' + g2.getParameter(g2.VERSION) + ' | ' + (dbg? g2.getParameter(dbg.UNMASKED_RENDERER_WEBGL):'?') +
                 ' | viewport ' + innerWidth + 'x' + innerHeight + ' dpr ' + (devicePixelRatio||1) +
                 ' | buffer ' + g2.drawingBufferWidth + 'x' + g2.drawingBufferHeight);
          }catch(e){ diag('gl-info-error: '+(e&&e.message)); }
          SCENE.resize(W,H);
          glCanvas.addEventListener('webglcontextlost', ()=>{ usePosters('context-lost'); }, false);
        }catch(e){ glOK=false; document.title='ERR '+(e&&e.message)+' @ '+(e&&e.stack||'').split('\n')[1]; usePosters('init: '+(e&&e.message)); }
        watchdog = setTimeout(()=>{ if(!firstFrame && !qs.has('nowatch')) usePosters('timeout'); }, 4000);
      }, 60));
    }
    $('#loading').classList.add('off');
    setTimeout(()=>{ const l=$('#loading'); if(l&&l.parentNode) l.parentNode.removeChild(l); }, 800);

    addEventListener('resize', ()=>{ layout(); }, {passive:true});
    addEventListener('orientationchange', ()=> setTimeout(layout, 220));
    $('#lang').addEventListener('click', ()=> applyLang(lang==='ar'?'en':'ar'));
    $('#mode').addEventListener('click', ()=>{
      try{ localStorage.setItem('qz-mode', posterMode? 'scene':'posters'); }catch(e){}
      if(posterMode){ location.reload(); }
      else { usePosters('user-choice'); }
      updateModeLabel();
    });
    updateModeLabel();
    $('#back').addEventListener('click', ()=> scrollTo({top:0, behavior:'smooth'}));
    const rcv = $('#rulercv');
    rcv.style.pointerEvents = 'auto'; rcv.style.cursor = 'pointer';
    rcv.addEventListener('click', (ev)=>{
      const r = rcv.getBoundingClientRect();
      const fx = (ev.clientX - r.left) / r.width;
      let best = 0, bd = 9;
      stopP.forEach((pp,i)=>{ const d = Math.abs(pp-fx); if(d<bd){bd=d;best=i;} });
      scrollTo({top: stopP[best]*maxScroll, behavior:'smooth'});
    });

    if(forced!==null){ p = forced; pTarget = forced; }
    POSTERS.slice(0,3).forEach(src=>{ const im=new Image(); im.src=src; });
    requestAnimationFrame(tick);
  }

  if(document.readyState==='loading') addEventListener('DOMContentLoaded', boot);
  else boot();
})();
