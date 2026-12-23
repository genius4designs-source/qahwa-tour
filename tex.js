/* tex.js — procedural colour + normal + roughness maps (no image files) */
const TEX = (function(){
  const T = {};
  function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function rnd(seed){let s=seed||1;return function(){s=(s*16807)%2147483647;return (s-1)/2147483646;};}

  /* height canvas -> tangent-space normal map */
  function normalFrom(hc, strength){
    const S = hc.width;
    const src = hc.getContext('2d').getImageData(0,0,S,S).data;
    const out = cv(S,S), octx = out.getContext('2d');
    const img = octx.createImageData(S,S), d = img.data;
    const H = (x,y)=>{ x = (x+S)%S; y = (y+S)%S; return src[(y*S+x)*4]/255; };
    for(let y=0;y<S;y++){
      for(let x=0;x<S;x++){
        const dx = (H(x+1,y)-H(x-1,y))*strength;
        const dy = (H(x,y+1)-H(x,y-1))*strength;
        let nx=-dx, ny=-dy, nz=1;
        const l = Math.hypot(nx,ny,nz)||1;
        const i = (y*S+x)*4;
        d[i]   = Math.round((nx/l*0.5+0.5)*255);
        d[i+1] = Math.round((ny/l*0.5+0.5)*255);
        d[i+2] = Math.round((nz/l*0.5+0.5)*255);
        d[i+3] = 255;
      }
    }
    octx.putImageData(img,0,0);
    const t = new THREE.CanvasTexture(out);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function tex(c, rep){
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    if(rep) t.repeat.set(rep[0], rep[1]);
    t.anisotropy = 4;
    return t;
  }
  function lin(c){                        // non-colour data (rough/metal)
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  /* ---------- old grey interlock ---------- */
  T.interlock = function(){
    const S=512, col=cv(S,S), x=col.getContext('2d'), r=rnd(7);
    const H=256, hc=cv(H,H), hx=hc.getContext('2d');
    x.fillStyle='#6b6963'; x.fillRect(0,0,S,S);
    hx.fillStyle='#3a3a3a'; hx.fillRect(0,0,H,H);
    const pw=S/8, ph=S/16;
    for(let row=0; row<16; row++){
      const off = (row%2)? pw/2 : 0;
      for(let c2=-1; c2<9; c2++){
        const px=c2*pw+off, py=row*ph;
        const g = 92+r()*26, tint=r()*8;
        x.fillStyle='rgb('+Math.round(g+tint)+','+Math.round(g+tint*.92)+','+Math.round(g-3)+')';
        x.fillRect(px+1.6, py+1.6, pw-3.2, ph-3.2);
        x.fillStyle='rgba(0,0,0,.055)';
        for(let k=0;k<7;k++) x.fillRect(px+r()*pw, py+r()*ph, 1.7, 1.7);
        x.fillStyle='rgba(255,255,255,.05)';
        for(let k=0;k<4;k++) x.fillRect(px+r()*pw, py+r()*ph, 1.3, 1.3);
        const hpx=px/2, hpy=py/2, hpw=pw/2, hph=ph/2;
        hx.fillStyle='rgb('+(168+r()*30)+','+(168+r()*30)+','+(168+r()*30)+')';
        hx.fillRect(hpx+1, hpy+1, hpw-2, hph-2);
      }
    }
    return {map:tex(col), normal:normalFrom(hc, 1.6), rough:lin((function(){
      const rc=cv(64,64), rx=rc.getContext('2d'); rx.fillStyle='#e0e0e0'; rx.fillRect(0,0,64,64);
      for(let k=0;k<400;k++){ rx.fillStyle='rgba(0,0,0,'+(Math.random()*.25)+')'; rx.fillRect(Math.random()*64,Math.random()*64,2,2); }
      return rc;})())};
  };

  /* ---------- cream ceramic 60x60 ---------- */
  T.ceramic = function(){
    const S=512, col=cv(S,S), x=col.getContext('2d'), r=rnd(21);
    const H=256, hc=cv(H,H), hx=hc.getContext('2d');
    x.fillStyle='#b8a487'; x.fillRect(0,0,S,S);
    hx.fillStyle='#202020'; hx.fillRect(0,0,H,H);
    const t4=S/4, h4=H/4;
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const v=226+r()*12;
      x.fillStyle='rgb('+Math.round(v)+','+Math.round(v-9)+','+Math.round(v-28)+')';
      x.fillRect(i*t4+2,j*t4+2,t4-4,t4-4);
      x.fillStyle='rgba(255,255,255,.3)';
      for(let k=0;k<10;k++) x.fillRect(i*t4+r()*t4, j*t4+r()*t4, 1, 1);
      x.fillStyle='rgba(120,95,70,.05)';
      for(let k=0;k<4;k++) x.fillRect(i*t4+r()*t4, j*t4+r()*t4, 6, 2);
      // bevel: bright inner edge
      const g2=hx.createLinearGradient(i*h4,j*h4,i*h4+h4,j*h4+h4);
      g2.addColorStop(0,'#dcdcdc'); g2.addColorStop(.5,'#f2f2f2'); g2.addColorStop(1,'#d2d2d2');
      hx.fillStyle=g2; hx.fillRect(i*h4+1,j*h4+1,h4-2,h4-2);
    }
    return {map:tex(col), normal:normalFrom(hc, 2.6), rough:(function(){
      const rc=cv(128,128), rx=rc.getContext('2d');
      rx.fillStyle='#7a7a7a'; rx.fillRect(0,0,128,128);
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        rx.fillStyle='rgba(30,30,30,'+(0.5+Math.random()*0.25)+')';
        rx.fillRect(i*32+1,j*32+1,30,30);
      }
      return lin(rc);})()};
  };

  /* ---------- timber boards ---------- */
  T.wood = function(base, dark, seed){
    base = base||'#7b563c'; dark = dark||'#3a2618';
    const S=512, col=cv(S,S), x=col.getContext('2d'), r=rnd(seed||3);
    const H=256, hc=cv(H,H), hx=hc.getContext('2d');
    x.fillStyle=base; x.fillRect(0,0,S,S);
    hx.fillStyle='#8c8c8c'; hx.fillRect(0,0,H,H);
    const bw=S/6, hb=H/6;
    for(let i=0;i<6;i++){
      x.fillStyle='rgba(0,0,0,'+(0.02+r()*0.07)+')';
      x.fillRect(i*bw,0,bw,S);
      for(let k=0;k<30;k++){
        x.strokeStyle='rgba('+(r()>.5?'96,64,42':'28,16,10')+','+(0.05+r()*0.13)+')';
        x.lineWidth=0.8+r()*2.0;
        x.beginPath();
        const x0=i*bw+r()*bw;
        x.moveTo(x0,0);
        for(let y=0;y<=S;y+=48) x.lineTo(x0+Math.sin((y/S)*6+i)*2.6+r()*2-1, y);
        x.stroke();
        hx.strokeStyle='rgba(0,0,0,'+(0.05+r()*0.12)+')';
        hx.lineWidth=0.6+r()*1.2;
        hx.beginPath();
        const hx0=i*hb+r()*hb;
        hx.moveTo(hx0,0);
        for(let y=0;y<=H;y+=24) hx.lineTo(hx0+Math.sin((y/H)*6+i)*1.3+r(), y);
        hx.stroke();
      }
      x.fillStyle=dark; x.fillRect(i*bw-0.8,0,1.6,S);
      hx.fillStyle='#1e1e1e'; hx.fillRect(i*hb-1,0,2,H);
    }
    return {map:tex(col), normal:normalFrom(hc, 1.1), rough:(function(){
      const rc=cv(128,128), rx=rc.getContext('2d'), rr=rnd((seed||3)+9);
      rx.fillStyle='#8a8a8a'; rx.fillRect(0,0,128,128);
      for(let k=0;k<120;k++){
        rx.fillStyle='rgba('+(rr()>.5?'255,255,255':'0,0,0')+','+(rr()*0.12)+')';
        rx.fillRect(rr()*128, 0, 2+rr()*3, 128);
      }
      return lin(rc);})()};
  };

  /* ---------- matte plaster ---------- */
  T.plaster = function(base){
    const S=256, col=cv(S,S), x=col.getContext('2d'), r=rnd(11);
    const H=128, hc=cv(H,H), hx=hc.getContext('2d');
    x.fillStyle=base||'#54392b'; x.fillRect(0,0,S,S);
    hx.fillStyle='#808080'; hx.fillRect(0,0,H,H);
    for(let k=0;k<900;k++){
      x.fillStyle='rgba(255,235,215,'+(r()*0.035)+')';
      x.fillRect(r()*S, r()*S, 1+r()*2, 1+r()*2);
    }
    for(let k=0;k<44;k++){
      x.fillStyle='rgba(0,0,0,'+(r()*0.05)+')';
      x.beginPath(); x.ellipse(r()*S,r()*S,10+r()*40,6+r()*26,r()*3,0,7); x.fill();
    }
    for(let k=0;k<300;k++){
      const v=120+r()*40;
      hx.fillStyle='rgba('+v+','+v+','+v+',.5)';
      hx.beginPath(); hx.ellipse(r()*H,r()*H,1+r()*7,1+r()*5,r()*3,0,7); hx.fill();
    }
    return {map:tex(col), normal:normalFrom(hc, 0.7), rough:null};
  };

  /* ---------- zellige / small glossy tiles ---------- */
  T.zellige = function(){
    const S=256, col=cv(S,S), x=col.getContext('2d'), r=rnd(5);
    const H=256, hc=cv(H,H), hx=hc.getContext('2d');
    x.fillStyle='#b09madjust'; x.fillStyle='#ab9376'; x.fillRect(0,0,S,S);
    hx.fillStyle='#303030'; hx.fillRect(0,0,H,H);
    const n=8, s=S/n, hs=H/n;
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const v=224+r()*22;
      x.fillStyle='rgb('+Math.round(v)+','+Math.round(v-14)+','+Math.round(v-42)+')';
      x.fillRect(i*s+0.9,j*s+0.9,s-1.8,s-1.8);
      const gr=x.createLinearGradient(i*s,j*s,i*s+s,j*s+s);
      gr.addColorStop(0,'rgba(255,255,255,.3)'); gr.addColorStop(.6,'rgba(255,255,255,0)');
      x.fillStyle=gr; x.fillRect(i*s+0.9,j*s+0.9,s-1.8,s-1.8);
      const gh=hx.createRadialGradient(i*hs+hs/2,j*hs+hs/2,1,i*hs+hs/2,j*hs+hs/2,hs*0.75);
      gh.addColorStop(0,'#f4f4f4'); gh.addColorStop(.75,'#d8d8d8'); gh.addColorStop(1,'#909090');
      hx.fillStyle=gh; hx.fillRect(i*hs+1,j*hs+1,hs-2,hs-2);
    }
    return {map:tex(col), normal:normalFrom(hc, 3.0), rough:(function(){
      const rc=cv(128,128), rx=rc.getContext('2d');
      rx.fillStyle='#2e2e2e'; rx.fillRect(0,0,128,128);
      for(let i=0;i<8;i++)for(let j=0;j<8;j++){
        rx.fillStyle='rgba(255,255,255,'+(0.05+Math.random()*0.12)+')';
        rx.fillRect(i*16+1,j*16+1,14,14);
      }
      return lin(rc);})()};
  };

  /* ---------- woven fabric for the sofas ---------- */
  T.fabric = function(){
    const S=256, col=cv(S,S), x=col.getContext('2d');
    const H=128, hc=cv(H,H), hx=hc.getContext('2d');
    x.fillStyle='#5c3a2a'; x.fillRect(0,0,S,S);
    hx.fillStyle='#808080'; hx.fillRect(0,0,H,H);
    for(let i=0;i<64;i++){
      x.fillStyle='rgba(0,0,0,.10)'; x.fillRect(0,i*4,S,1.4);
      x.fillStyle='rgba(255,220,190,.045)'; x.fillRect(0,i*4+2,S,1);
      hx.fillStyle=i%2?'#a8a8a8':'#585858'; hx.fillRect(0,i*2,H,1);
    }
    for(let i=0;i<64;i++){
      x.fillStyle='rgba(0,0,0,.07)'; x.fillRect(i*4,0,1.4,S);
      hx.fillStyle=i%2?'#9a9a9a':'#666666'; hx.fillRect(i*2,0,1,H);
    }
    return {map:tex(col), normal:normalFrom(hc, 1.4), rough:null};
  };

  /* ---------- brushed brass ---------- */
  T.brass = function(){
    const S=256, col=cv(S,S), x=col.getContext('2d'), r=rnd(17);
    x.fillStyle='#c08a4a'; x.fillRect(0,0,S,S);
    for(let k=0;k<420;k++){
      const v=r();
      x.fillStyle='rgba('+(v>.5?'255,225,180':'120,80,40')+','+(r()*0.10)+')';
      x.fillRect(0, r()*S, S, 0.6+r()*1.4);
    }
    const H=128, hc=cv(H,H), hx=hc.getContext('2d');
    hx.fillStyle='#808080'; hx.fillRect(0,0,H,H);
    for(let k=0;k<160;k++){ hx.fillStyle='rgba('+(r()>.5?255:0)+','+(r()>.5?255:0)+',0,.10)'; hx.fillRect(0,r()*H,H,1); }
    return {map:tex(col), normal:normalFrom(hc, 0.5), rough:(function(){
      const rc=cv(64,64), rx=rc.getContext('2d'), rr=rnd(23);
      rx.fillStyle='#5a5a5a'; rx.fillRect(0,0,64,64);
      for(let k=0;k<90;k++){ rx.fillStyle='rgba('+(rr()>.5?'255,255,255':'0,0,0')+','+(rr()*0.18)+')'; rx.fillRect(0,rr()*64,64,1+rr()*2); }
      return lin(rc);})()};
  };

  /* ---------- misc ---------- */
  T.shadow = function(){
    const S=128, c=cv(S,S), x=c.getContext('2d');
    const g=x.createRadialGradient(S/2,S/2,2,S/2,S/2,S/2);
    g.addColorStop(0,'rgba(0,0,0,.6)'); g.addColorStop(.5,'rgba(0,0,0,.26)'); g.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=g; x.fillRect(0,0,S,S);
    return new THREE.CanvasTexture(c);
  };
  T.screen = function(){
    const W=1024,H=576, c=cv(W,H), x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#2a1a12'); g.addColorStop(1,'#120b08');
    x.fillStyle=g; x.fillRect(0,0,W,H);
    const rg=x.createRadialGradient(W/2,H/2,10,W/2,H/2,W*0.62);
    rg.addColorStop(0,'rgba(226,178,116,.30)'); rg.addColorStop(1,'rgba(226,178,116,0)');
    x.fillStyle=rg; x.fillRect(0,0,W,H);
    x.textAlign='center'; x.textBaseline='middle';
    x.fillStyle='#f0d8b4'; x.font='700 150px "Aref Ruqaa", serif';
    x.fillText('قهوة زمان', W/2, H/2+10);
    x.strokeStyle='rgba(240,216,180,.55)'; x.lineWidth=3;
    x.strokeRect(W/2-250, H/2-120, 500, 240);
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
  };
  T.logo = function(){
    const W=1024,H=512, c=cv(W,H), x=c.getContext('2d');
    x.textAlign='center'; x.textBaseline='middle';
    x.fillStyle='#e9cfa6'; x.font='700 150px "Aref Ruqaa", serif';
    x.fillText('قهوة زمان', W/2, H/2);
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
  };
  T.asphalt = function(){
    const S=256, c=cv(S,S), x=c.getContext('2d'), r=rnd(31);
    x.fillStyle='#241d19'; x.fillRect(0,0,S,S);
    for(let k=0;k<2600;k++){
      const v=20+r()*34;
      x.fillStyle='rgba('+v+','+(v-3)+','+(v-6)+',.7)';
      x.fillRect(r()*S,r()*S,1+r()*2,1+r()*2);
    }
    return tex(c);
  };
  /* small equirect for image based lighting (128 px, cheap on any device) */
  T.env = function(){
    const W=128,H=64, c=cv(W,H), x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#2a1e16'); g.addColorStop(.42,'#7a5638');
    g.addColorStop(.52,'#a3764c'); g.addColorStop(.78,'#2c1f17'); g.addColorStop(1,'#150e0a');
    x.fillStyle=g; x.fillRect(0,0,W,H);
    x.fillStyle='rgba(255,228,185,.95)';
    for(let i=0;i<6;i++){ x.beginPath(); x.arc(10+i*21, 22+((i%2)*6), 4.5, 0, 7); x.fill(); }
    x.fillStyle='rgba(255,214,160,.35)';
    x.fillRect(0, 34, W, 2);
    const t=new THREE.CanvasTexture(c);
    t.mapping=THREE.EquirectangularReflectionMapping; t.colorSpace=THREE.SRGBColorSpace;
    return t;
  };
  /* ---------- menu board / screen content ---------- */
  T.menu = function(){
    const W=1024,H=576, c=cv(W,H), x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#241610'); g.addColorStop(1,'#160e09');
    x.fillStyle=g; x.fillRect(0,0,W,H);
    x.strokeStyle='rgba(214,168,104,.75)'; x.lineWidth=6; x.strokeRect(22,22,W-44,H-44);
    x.strokeStyle='rgba(214,168,104,.35)'; x.lineWidth=2; x.strokeRect(38,38,W-76,H-76);
    x.textAlign='center'; x.textBaseline='middle';
    x.fillStyle='#efd5ab'; x.font='700 78px "Aref Ruqaa", serif';
    x.fillText('قهوة زمان', W/2, 116);
    x.strokeStyle='rgba(214,168,104,.45)'; x.lineWidth=2;
    x.beginPath(); x.moveTo(250,168); x.lineTo(W-250,168); x.stroke();
    const rows=[['قهوة تركي','٢٥'],['إسبريسو','٣٠'],['شاي بالنعناع','١٥'],['شيشة','٤٠'],['كرواسون','٣٥']];
    x.font='400 46px "IBM Plex Sans Arabic", sans-serif';
    rows.forEach((r,i)=>{
      const y=232+i*62;
      x.textAlign='right'; x.fillStyle='#e8d3b0'; x.fillText(r[0], W/2+140, y);
      x.textAlign='left';  x.fillStyle='#d6a868'; x.fillText(r[1], W/2-140, y);
      x.strokeStyle='rgba(232,211,176,.13)'; x.lineWidth=1;
      x.beginPath(); x.moveTo(W/2-160,y+28); x.lineTo(W/2+180,y+28); x.stroke();
    });
    const tt=new THREE.CanvasTexture(c); tt.colorSpace=THREE.SRGBColorSpace; return tt;
  };

  /* ---------- night street seen through the glass ---------- */
  T.street = function(){
    const W=1024,H=512, c=cv(W,H), x=c.getContext('2d'), r=rnd(97);
    const g=x.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#0d0a10'); g.addColorStop(.35,'#1a1418');
    g.addColorStop(.66,'#2e2018'); g.addColorStop(1,'#0c0806');
    x.fillStyle=g; x.fillRect(0,0,W,H);
    // far buildings
    for(let i=0;i<16;i++){
      const bw=40+r()*90, bh=90+r()*190, bx=i*66-20, by=H*0.62-bh;
      x.fillStyle='rgba(22,17,16,'+(0.75+r()*0.2)+')';
      x.fillRect(bx,by,bw,bh);
      for(let wy=by+12; wy<by+bh-10; wy+=18){
        for(let wx=bx+8; wx<bx+bw-10; wx+=16){
          if(r()<0.34){
            x.fillStyle='rgba('+(230+r()*25)+','+(180+r()*40)+','+(110+r()*50)+','+(0.35+r()*0.5)+')';
            x.fillRect(wx,wy,7,9);
          }
        }
      }
    }
    // near wall + lit shop window
    x.fillStyle='rgba(30,23,20,.95)'; x.fillRect(0,H*0.66,W,H*0.34);
    x.fillStyle='rgba(255,196,124,.30)'; x.fillRect(W*0.08,H*0.68,W*0.26,H*0.20);
    x.fillStyle='rgba(255,206,140,.55)'; x.fillRect(W*0.70,H*0.70,W*0.18,H*0.14);
    // street lamps
    for(let i=0;i<4;i++){
      const lx=120+i*250, ly=H*0.58;
      const rg2=x.createRadialGradient(lx,ly,4,lx,ly,120);
      rg2.addColorStop(0,'rgba(255,214,150,.85)'); rg2.addColorStop(.4,'rgba(255,186,110,.28)'); rg2.addColorStop(1,'rgba(255,180,100,0)');
      x.fillStyle=rg2; x.beginPath(); x.arc(lx,ly,120,0,7); x.fill();
      x.fillStyle='rgba(255,236,200,.95)'; x.beginPath(); x.arc(lx,ly,7,0,7); x.fill();
    }
    // wet road reflections
    for(let i=0;i<60;i++){
      const rx=r()*W, ry=H*0.82+r()*H*0.16;
      x.fillStyle='rgba(255,190,120,'+(0.04+r()*0.10)+')';
      x.fillRect(rx,ry,20+r()*90,2+r()*4);
    }
    const tt=new THREE.CanvasTexture(c); tt.colorSpace=THREE.SRGBColorSpace; return tt;
  };
  return T;
})();
