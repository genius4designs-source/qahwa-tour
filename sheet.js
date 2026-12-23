/* sheet.js — the architectural plan sheet + the ruler HUD */
const SHEET = (function(){
  const AR_D = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
  function num(v, lang){
    const s = String(v);
    return lang==='ar' ? s.replace(/[0-9]/g, d=>AR_D[+d]) : s;
  }
  function fmt(v, lang, dec){
    const s = (dec===undefined? v.toFixed(2) : v.toFixed(dec));
    return num(s, lang);
  }

  function draw(ctx, W, H, lang, dpr){
    const T = TEXT[lang];
    const P = PLAN;
    ctx.save();
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,W,H);

    // sheet paper
    const wide = W > 820;
    const margin = Math.max(10, Math.min(W,H)*0.028);
    const paperW = wide ? Math.min(W*0.90, H*0.80) : W - margin*2;
    const paperH = wide ? H - margin*2 : H - margin*2;
    const px0 = (W - paperW)/2, py0 = margin;

    ctx.fillStyle = '#0e0a08'; ctx.fillRect(0,0,W,H);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 40;
    ctx.fillStyle = '#f7f3ea';
    ctx.fillRect(px0, py0, paperW, paperH);
    ctx.restore();

    // plan area inside the paper
    const padX = paperW * (wide? .11 : .13);
    const padTop = paperH * .175, padBot = paperH * .145;
    const planW = paperW - padX*2;
    const planH = paperH - padTop - padBot;
    const mw = P.inner.x1, mh = P.hall.z1;
    const s = Math.min(planW/mw, planH/mh);
    const ox = px0 + padX + (planW - mw*s)/2;
    const oy = py0 + padTop + (planH - mh*s)/2;
    const X = x=> ox + x*s, Z = z=> oy + z*s;

    const ink = '#2b221c', ink2 = '#6b5a4a', thin = Math.max(1, s*0.055);

    // floor fills
    ctx.fillStyle = '#efe7d8';
    ctx.fillRect(X(0), Z(0), (P.hall.x1-P.hall.x0)*s, (P.hall.z1-P.hall.z0)*s);
    ctx.fillStyle = '#f3ece0';
    ctx.fillRect(X(P.inner.x0), Z(P.inner.z0), (P.inner.x1-P.inner.x0)*s, (P.inner.z1-P.inner.z0)*s);
    // faint interlock rhythm in the hall
    ctx.strokeStyle = 'rgba(150,130,110,.20)'; ctx.lineWidth = 0.6;
    for(let z=0.6; z<P.hall.z1; z+=0.6){ ctx.beginPath(); ctx.moveTo(X(0),Z(z)); ctx.lineTo(X(P.hall.x1),Z(z)); ctx.stroke(); }
    for(let x=0.6; x<P.hall.x1; x+=0.6){ ctx.beginPath(); ctx.moveTo(X(x),Z(0)); ctx.lineTo(X(x),Z(P.hall.z1)); ctx.stroke(); }
    // two red lines
    ctx.fillStyle = '#b4523f';
    [1.5, 4.0].forEach(x=> ctx.fillRect(X(x)-0.06*s, Z(0), 0.12*s, P.hall.z1*s));

    // furniture
    ctx.strokeStyle = ink2; ctx.lineWidth = Math.max(1, s*0.035); ctx.fillStyle = '#dcc9a8';
    P.groups.forEach(g=>{
      if(g.kind==='left'||g.kind==='right'){
        const dir = g.kind==='left'? 1 : -1, x0 = g.kind==='left'? 0 : 7;
        ctx.fillStyle = '#d9c3a0';
        ctx.fillRect(X(x0 + (dir>0?0.05:-1.05)), Z(g.z-0.9), 1.0*s, 1.8*s);
        ctx.strokeRect(X(x0 + (dir>0?0.05:-1.05)), Z(g.z-0.9), 1.0*s, 1.8*s);
        [[g.z-0.5],[g.z+0.5]].forEach(([tz])=>{
          ctx.strokeRect(X(x0+dir*1.0), Z(tz-0.25), 0.45*s, 0.5*s);
        });
        [[1.35,-0.3],[1.35,0.3],[1.0,-0.92],[1.0,0.92]].forEach(([dx,dz])=>{
          ctx.fillStyle='#fffdf8';
          ctx.fillRect(X(x0+dir*dx-0.21), Z(g.z+dz-0.21), 0.42*s, 0.42*s);
          ctx.strokeRect(X(x0+dir*dx-0.21), Z(g.z+dz-0.21), 0.42*s, 0.42*s);
        });
      } else {
        ctx.fillStyle='#fffdf8';
        for(const dz of [-0.85,0,0.85]) for(const dx of [-0.32,0.32]){
          ctx.fillRect(X(g.x+dx-0.21), Z(g.z+dz-0.21), 0.42*s, 0.42*s);
          ctx.strokeRect(X(g.x+dx-0.21), Z(g.z+dz-0.21), 0.42*s, 0.42*s);
        }
        ctx.strokeRect(X(g.x-0.24), Z(g.z-0.66), 0.48*s, 0.48*s);
        ctx.strokeRect(X(g.x-0.24), Z(g.z+0.18), 0.48*s, 0.48*s);
      }
    });

    // screen on the north wall
    ctx.fillStyle='#3a2d24';
    ctx.fillRect(X(1.9), Z(0)+3, 3.2*s, Math.max(4,0.16*s));

    // walls
    ctx.lineCap = 'butt';
    P.walls.forEach(w=>{
      const [ax,az] = w.a, [bx,bz] = w.b;
      const L = Math.hypot(bx-ax, bz-az), ux=(bx-ax)/L, uz=(bz-az)/L;
      const th = Math.max(2.5, w.t*s*1.05);
      const base = Math.abs(bz-az)>Math.abs(bx-ax) ? az : ax;
      const opens = (w.open||[]).map(([o0,o1])=>[o0-base,o1-base]).sort((p,q)=>p[0]-q[0]);
      let t = 0; const segs=[];
      for(const [o0,o1] of opens){ if(o0>t) segs.push([t,o0]); t=Math.max(t,o1); }
      if(t<L) segs.push([t,L]);
      ctx.strokeStyle = ink; ctx.lineWidth = th;
      segs.forEach(([a,b])=>{
        ctx.beginPath();
        ctx.moveTo(X(ax+ux*a), Z(az+uz*a));
        ctx.lineTo(X(ax+ux*b), Z(az+uz*b));
        ctx.stroke();
      });
      // door swing arcs
      opens.forEach(([o0,o1])=>{
        const wdt = (o1-o0)*s;
        ctx.strokeStyle = 'rgba(90,72,58,.55)'; ctx.lineWidth = 1;
        ctx.beginPath();
        const cx = X(ax+ux*o0), cz = Z(az+uz*o0);
        const a0 = Math.atan2(uz, ux);
        ctx.arc(cx, cz, wdt, a0, a0 + Math.PI/2);
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx, cz); ctx.lineTo(cx+Math.cos(a0+Math.PI/2)*wdt, cz+Math.sin(a0+Math.PI/2)*wdt); ctx.stroke();
      });
    });

    // section labels
    const LBL = [
      ['الصالة الخارجية', 3.4, 8.2, 15],
      ['شاشة', 3.5, 1.2, 12],
      ['مخزن', 7.45, 12.0, 11, 'v'],
      ['الصالة الداخلية', 10.4, 13.2, 15],
      ['بوفيه', 9.3, 19.3, 12],
      ['حمام', 10.85, 19.9, 10],
      ['كشك الشيشة', 7.45, 19.4, 10, 'v'],
      ['بار', 6.62, 17.0, 11],
      ['ديكور', 6.62, 15.4, 10],
      ['مدخل أمامي', 12.2, 11.2, 10],
      ['مدخل جانبي', 12.2, 15.7, 10],
      ['مدخل خلفي', 5.6, 20.2, 10]
    ];
    ctx.textAlign='center'; ctx.textBaseline='middle';
    LBL.forEach(([txt,x,z,size,rot])=>{
      const en = { 'الصالة الخارجية':'Outer hall','شاشة':'Screen','مخزن':'Store','الصالة الداخلية':'Inner hall',
        'بوفيه':'Buffet','حمام':'WC','كشك الشيشة':'Shisha kiosk','بار':'Bar','ديكور':'Décor',
        'مدخل أمامي':'Front entry','مدخل جانبي':'Side entry','مدخل خلفي':'Back entry' }[txt];
      ctx.save();
      ctx.translate(X(x), Z(z));
      if(rot==='v') ctx.rotate(-Math.PI/2);
      ctx.fillStyle = '#5a4a3c';
      ctx.font = '500 ' + Math.max(8, Math.min(size, s*0.62)) + 'px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(lang==='ar'? txt : en, 0, 0);
      ctx.restore();
    });

    // dimension lines
    function dim(x1,z1,x2,z2,txt,off,side){
      ctx.strokeStyle = 'rgba(90,72,58,.75)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X(x1),Z(z1)); ctx.lineTo(X(x2),Z(z2)); ctx.stroke();
      const vertical = Math.abs(z2-z1) > Math.abs(x2-x1);
      // ticks
      [[x1,z1],[x2,z2]].forEach(([x,z])=>{
        ctx.beginPath();
        if(vertical){ ctx.moveTo(X(x)-4,Z(z)); ctx.lineTo(X(x)+4,Z(z)); }
        else { ctx.moveTo(X(x),Z(z)-4); ctx.lineTo(X(x),Z(z)+4); }
        ctx.stroke();
      });
      ctx.save();
      ctx.translate(X((x1+x2)/2), Z((z1+z2)/2));
      if(vertical) ctx.rotate(-Math.PI/2);
      ctx.fillStyle='#4a3b2f'; ctx.textAlign='center'; ctx.textBaseline='bottom';
      ctx.font='600 11px "IBM Plex Sans Arabic", sans-serif';
      ctx.fillText(txt, vertical? 6 : 0, vertical? -4 : -6);
      ctx.restore();
    }
    const yTop = Z(0), yBot = Z(21), xL = X(0), xR = X(7);
    dim(0, 0, 0, 21, fmt(21,lang)+' '+ (lang==='ar'?'متر':'m'), 0);
    dim(0, 0, 7, 0, fmt(7,lang)+' '+ (lang==='ar'?'متر':'m'), 0);
    dim(P.inner.x0, P.inner.z0, P.inner.x1, P.inner.z0, fmt(6.46,lang)+' '+ (lang==='ar'?'متر':'m'), 0);
    // side dimension for the inner hall (12.00)
    ctx.save();
    ctx.translate(X(13.46)+26, Z(15));
    ctx.rotate(-Math.PI/2);
    ctx.fillStyle='#4a3b2f'; ctx.textAlign='center';
    ctx.font='600 11px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(fmt(12,lang)+' '+(lang==='ar'?'متر':'m'), 0, 0);
    ctx.restore();
    ctx.strokeStyle='rgba(90,72,58,.75)';
    ctx.beginPath(); ctx.moveTo(X(13.46)+18, Z(9)); ctx.lineTo(X(13.46)+18, Z(21)); ctx.stroke();

    // title block
    ctx.textAlign = lang==='ar' ? 'right' : 'left';
    const tbX = lang==='ar' ? px0+paperW-16 : px0+16;
    ctx.fillStyle = '#2b221c';
    ctx.font = '700 ' + Math.max(14, Math.min(20, paperW*0.045)) + 'px "Aref Ruqaa", serif';
    ctx.textBaseline='alphabetic';
    ctx.fillText(lang==='ar'? T.sheetTitle : 'Qahwa Zaman', tbX, py0+ (wide? 40 : 34));
    ctx.font = '500 10.5px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillStyle = '#7a6757';
    ctx.fillText(T.sheetSub, tbX, py0+ (wide? 56 : 50));

    // legend
    const lgW = Math.min(paperW*0.46, 226), lgH = 104;
    const lgX = lang==='ar' ? px0+14 : px0+paperW-14-lgW;
    const lgY = py0+14;
    ctx.strokeStyle='rgba(90,72,58,.45)'; ctx.lineWidth=1;
    ctx.strokeRect(lgX, lgY, lgW, lgH);
    ctx.fillStyle='#6b5a4a';
    ctx.textAlign = lang==='ar'?'right':'left';
    ctx.font='600 10px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(T.legend, lang==='ar'? lgX+lgW-9 : lgX+9, lgY+15);
    const rows = lang==='ar'
      ? ['٢٢ قعدة = ١٣٢ مقعد','المقعدة ١.٨٠ × ١.٠٠ م','طاولة ١.٠٠ × ٠.٧٠ م','كرسي ٠.٤٥ × ٠.٤٥ م','الممر بين الصفوف ١.١٥ م']
      : ['22 groups = 132 seats','Sofa 1.80 × 1.00 m','Table 1.00 × 0.70 m','Chair 0.45 × 0.45 m','Aisle 1.15 m'];
    ctx.font='400 9.5px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillStyle='#5a4a3c';
    rows.forEach((r,i)=> ctx.fillText(r, lang==='ar'? lgX+lgW-9 : lgX+9, lgY+33+i*14));

    // north arrow
    ctx.save();
    ctx.translate(lang==='ar'? px0+paperW-30 : px0+30, py0+paperH-34);
    ctx.strokeStyle='#7a6757'; ctx.beginPath(); ctx.arc(0,0,10,0,7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0,-13); ctx.lineTo(4,-2); ctx.lineTo(-4,-2); ctx.closePath(); ctx.fillStyle='#7a6757'; ctx.fill();
    ctx.restore();

    ctx.restore();
    return {s, ox, oy};
  }

  /* ---------- ruler ---------- */
  function ruler(ctx, W, H, p, stops, lang, dpr){
    ctx.save();
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,W,H);
    const padL = 18, padR = 18, y = H*0.62;
    const w = W - padL - padR;
    const x0 = padL;
    ctx.strokeStyle='rgba(217,165,102,.35)'; ctx.lineWidth=1;
    ctx.beginPath(); ctx.moveTo(x0,y); ctx.lineTo(x0+w,y); ctx.stroke();
    // ticks
    const N = 84;
    for(let i=0;i<=N;i++){
      const x = x0 + w*i/N;
      const big = i%6===0;
      ctx.strokeStyle = big? 'rgba(217,165,102,.55)':'rgba(217,165,102,.22)';
      ctx.beginPath(); ctx.moveTo(x, y-(big?7:3.5)); ctx.lineTo(x, y+(big?3:1.5)); ctx.stroke();
    }
    // stops
    stops.forEach((st,i)=>{
      const x = x0 + w*st.p;
      const on = Math.abs(p-st.p) < 0.035;
      ctx.beginPath(); ctx.arc(x, y, on?3.4:2.2, 0, 7);
      ctx.fillStyle = on? '#f2d7ae' : 'rgba(217,165,102,.55)';
      ctx.fill();
    });
    // playhead
    const px = x0 + w*p;
    ctx.strokeStyle='#f6e3c6'; ctx.lineWidth=1.6;
    ctx.beginPath(); ctx.moveTo(px, y-11); ctx.lineTo(px, y+4); ctx.stroke();
    ctx.beginPath(); ctx.arc(px, y-12, 3, 0, 7); ctx.fillStyle='#f6e3c6'; ctx.fill();
    ctx.restore();
  }

  return {draw, ruler, fmt, num};
})();
