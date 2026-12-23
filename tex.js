/* tex.js — every texture is drawn procedurally at runtime (no image files) */
const TEX = (function(){
  const T = {};
  function cv(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
  function rnd(seed){let s=seed||1;return function(){s=(s*16807)%2147483647;return (s-1)/2147483646;};}

  /* old grey interlock, 512px = 2.4 m */
  T.interlock = function(){
    const S=512, c=cv(S,S), x=c.getContext('2d'), r=rnd(7);
    x.fillStyle='#6e6c67'; x.fillRect(0,0,S,S);
    const pw=S/8, ph=S/16;                     // 0.30 × 0.15 m pavers
    for(let row=0; row<16; row++){
      const off = (row%2)? pw/2 : 0;
      for(let col=-1; col<9; col++){
        const px = col*pw+off, py=row*ph;
        const g = 96 + r()*22, tint = r()*8;
        x.fillStyle='rgb('+Math.round(g+tint)+','+Math.round(g+tint*.9)+','+Math.round(g-2)+')';
        x.fillRect(px+1.2, py+1.2, pw-2.4, ph-2.4);
        // speckle
        x.fillStyle='rgba(0,0,0,.05)';
        for(let k=0;k<6;k++) x.fillRect(px+r()*pw, py+r()*ph, 1.6, 1.6);
      }
    }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.colorSpace=THREE.SRGBColorSpace; return t;
  };

  /* cream ceramic 60×60, 512px = 2.4 m */
  T.ceramic = function(){
    const S=512, c=cv(S,S), x=c.getContext('2d'), r=rnd(21);
    x.fillStyle='#cbb79c'; x.fillRect(0,0,S,S);
    const t4=S/4;
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const v=222+r()*14;
      x.fillStyle='rgb('+Math.round(v)+','+Math.round(v-10)+','+Math.round(v-30)+')';
      x.fillRect(i*t4+1.5,j*t4+1.5,t4-3,t4-3);
      x.fillStyle='rgba(255,255,255,.35)';
      for(let k=0;k<14;k++) x.fillRect(i*t4+r()*t4, j*t4+r()*t4, 1, 1);
      x.fillStyle='rgba(120,95,70,.06)';
      for(let k=0;k<5;k++) x.fillRect(i*t4+r()*t4, j*t4+r()*t4, 5, 2);
    }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.colorSpace=THREE.SRGBColorSpace; return t;
  };

  /* timber boards, vertical grain. 512 = 1.2 m */
  T.wood = function(base, dark){
    base = base||'#6b4a33'; dark = dark||'#4a3222';
    const S=512, c=cv(S,S), x=c.getContext('2d'), r=rnd(3);
    x.fillStyle=base; x.fillRect(0,0,S,S);
    const bw=S/6;
    for(let i=0;i<6;i++){
      x.fillStyle='rgba(0,0,0,'+(0.03+r()*0.07)+')';
      x.fillRect(i*bw,0,bw,S);
      for(let k=0;k<26;k++){
        x.strokeStyle='rgba('+(r()>.5?'90,60,40':'30,18,12')+','+(0.05+r()*0.12)+')';
        x.lineWidth=0.8+r()*1.8;
        x.beginPath();
        const x0=i*bw+r()*bw;
        x.moveTo(x0,0);
        for(let y=0;y<=S;y+=64) x.lineTo(x0+Math.sin((y/S)*6+i)*2.5+r()*2-1, y);
        x.stroke();
      }
      x.fillStyle=dark; x.fillRect(i*bw-0.6,0,1.2,S);
    }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.colorSpace=THREE.SRGBColorSpace; return t;
  };

  /* matte plaster with a faint hand trowel */
  T.plaster = function(base){
    const S=256, c=cv(S,S), x=c.getContext('2d'), r=rnd(11);
    x.fillStyle=base||'#3b2a21'; x.fillRect(0,0,S,S);
    for(let k=0;k<900;k++){
      x.fillStyle='rgba(255,235,215,'+(r()*0.035)+')';
      x.fillRect(r()*S, r()*S, 1+r()*2, 1+r()*2);
    }
    for(let k=0;k<40;k++){
      x.fillStyle='rgba(0,0,0,'+(r()*0.05)+')';
      x.beginPath(); x.ellipse(r()*S,r()*S,10+r()*40,6+r()*26,r()*3,0,7); x.fill();
    }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.colorSpace=THREE.SRGBColorSpace; return t;
  };

  /* zellige: small glossy cream tiles for the bar front */
  T.zellige = function(){
    const S=256, c=cv(S,S), x=c.getContext('2d'), r=rnd(5);
    x.fillStyle='#b9a184'; x.fillRect(0,0,S,S);
    const n=8, s=S/n;
    for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const v=226+r()*20;
      x.fillStyle='rgb('+Math.round(v)+','+Math.round(v-14)+','+Math.round(v-40)+')';
      x.fillRect(i*s+0.8,j*s+0.8,s-1.6,s-1.6);
      const gr=x.createLinearGradient(i*s,j*s,i*s+s,j*s+s);
      gr.addColorStop(0,'rgba(255,255,255,.28)'); gr.addColorStop(.6,'rgba(255,255,255,0)');
      x.fillStyle=gr; x.fillRect(i*s+0.8,j*s+0.8,s-1.6,s-1.6);
    }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.colorSpace=THREE.SRGBColorSpace; return t;
  };

  /* soft round contact shadow */
  T.shadow = function(){
    const S=128, c=cv(S,S), x=c.getContext('2d');
    const g=x.createRadialGradient(S/2,S/2,2,S/2,S/2,S/2);
    g.addColorStop(0,'rgba(0,0,0,.55)'); g.addColorStop(.55,'rgba(0,0,0,.22)'); g.addColorStop(1,'rgba(0,0,0,0)');
    x.fillStyle=g; x.fillRect(0,0,S,S);
    const t=new THREE.CanvasTexture(c); return t;
  };

  /* the screen: warm wordmark on dark glass */
  T.screen = function(){
    const W=1024,H=576, c=cv(W,H), x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#2a1a12'); g.addColorStop(1,'#120b08');
    x.fillStyle=g; x.fillRect(0,0,W,H);
    const rg=x.createRadialGradient(W/2,H/2,10,W/2,H/2,W*0.62);
    rg.addColorStop(0,'rgba(226,178,116,.30)'); rg.addColorStop(1,'rgba(226,178,116,0)');
    x.fillStyle=rg; x.fillRect(0,0,W,H);
    x.textAlign='center'; x.textBaseline='middle';
    x.fillStyle='#f0d8b4';
    x.font='700 150px "Aref Ruqaa", serif';
    x.fillText('قهوة زمان', W/2, H/2+10);
    x.strokeStyle='rgba(240,216,180,.55)'; x.lineWidth=3;
    x.strokeRect(W/2-250, H/2-120, 500, 240);
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
  };

  /* the café wordmark as a wall decal (transparent) */
  T.logo = function(){
    const W=1024,H=512, c=cv(W,H), x=c.getContext('2d');
    x.clearRect(0,0,W,H);
    x.textAlign='center'; x.textBaseline='middle';
    x.fillStyle='#e9cfa6';
    x.font='700 150px "Aref Ruqaa", serif';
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
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.colorSpace=THREE.SRGBColorSpace; return t;
  };

  /* small equirect for image-based lighting */
  T.env = function(){
    const W=256,H=128, c=cv(W,H), x=c.getContext('2d');
    const g=x.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#3a2a1f'); g.addColorStop(.45,'#6a4c34');
    g.addColorStop(.52,'#8a6544'); g.addColorStop(.75,'#2a1d16'); g.addColorStop(1,'#160f0b');
    x.fillStyle=g; x.fillRect(0,0,W,H);
    x.fillStyle='rgba(255,226,180,.85)';
    for(let i=0;i<5;i++){ x.beginPath(); x.arc(30+i*50, 40+((i%2)*8), 9, 0, 7); x.fill(); }
    const t=new THREE.CanvasTexture(c);
    t.mapping=THREE.EquirectangularReflectionMapping; t.colorSpace=THREE.SRGBColorSpace;
    return t;
  };

  return T;
})();
