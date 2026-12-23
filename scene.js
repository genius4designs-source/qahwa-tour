/* scene.js — builds the Qahwa Zaman model procedurally */
const SCENE = (function(){
  const HALL = PLAN.hall, INNER = PLAN.inner;
  let renderer, scene, camera, root;
  let cutGroup, cutMats = [], mats = {};
  let ready = false;

  const M = (o)=> new THREE.MeshStandardMaterial(o);

  function setRep(set, rx, ry){
    if(set.map) set.map.repeat.set(rx,ry);
    if(set.normal) set.normal.repeat.set(rx,ry);
    if(set.rough) set.rough.repeat.set(rx,ry);
    return set;
  }
  function mapMat(o, set){
    const m = M(o);
    if(set){
      if(set.map){ m.map = set.map; }
      if(set.normal){ m.normalMap = set.normal; m.normalScale = new THREE.Vector2(o.ns||1, o.ns||1); }
      if(set.rough){ m.roughnessMap = set.rough; }
    }
    return m;
  }
  function scaleUV(mesh, su, sv){
    const g = mesh.geometry, uv = g.attributes.uv;
    if(!uv) return mesh;
    for(let i=0;i<uv.count;i++){ uv.setXY(i, uv.getX(i)*su, uv.getY(i)*sv); }
    uv.needsUpdate = true;
    return mesh;
  }

  /* real CC0 texture sets (ambientCG 1K) loaded progressively */
  const TL = new THREE.TextureLoader();
  const TCACHE = {};
  function T(name, kind, srgb){
    const key = name+'_'+kind;
    if(TCACHE[key]) return TCACHE[key];
    const t = TL.load('tex/'+key+'.jpg');
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if(srgb) t.colorSpace = THREE.SRGBColorSpace;
    TCACHE[key] = t;
    return t;
  }
  function pbr(name, o){
    o = o||{};
    const m = new THREE.MeshStandardMaterial({
      map: T(name,'d',true),
      normalMap: T(name,'n'),
      roughnessMap: T(name,'r'),
      roughness: 1, metalness: o.metal||0, color: o.color||0xffffff
    });
    m.normalScale = new THREE.Vector2(o.ns||1, o.ns||1);
    if(o.env!==undefined) m.envMapIntensity = o.env;
    return m;
  }
  function buildMaterials(){
    const inter = pbr('paving', {ns:1.0});
    inter.map.repeat.set(HALL.x1/2.4, HALL.z1/2.4);
    inter.normalMap.repeat.copy(inter.map.repeat);
    inter.roughnessMap.repeat.copy(inter.map.repeat);

    const cer = pbr('plaster', {ns:0.45, color:0xe8dcc6});
    cer.map.repeat.set(6,11);
    cer.normalMap.repeat.copy(cer.map.repeat);
    cer.roughnessMap.repeat.copy(cer.map.repeat);

    inter.color.setHex(0x9aa2a8);
    mats.floorHall  = inter;
    mats.floorInner = cer;
    mats.wood       = pbr('wood', {ns:1.0, color:0xa28b74});
    mats.woodDark   = pbr('wood', {ns:1.0, color:0x8a7562});
    mats.woodFurn   = pbr('wood', {ns:1.0, color:0xa08a72});
    mats.woodFurn.map.repeat.set(2,2);
    mats.woodFurn.normalMap.repeat.set(2,2);
    mats.woodFurn.roughnessMap.repeat.set(2,2);
    mats.plaster    = pbr('plaster', {ns:1.0, color:0xd3bfa4});
    mats.plasterLt  = pbr('plaster', {ns:1.0, color:0xe3d3bd});
    mats.zellige    = pbr('plaster', {ns:0.6, color:0xe2d3ba});
    mats.brass      = pbr('metal', {metal:1, ns:0.6, color:0xd9a35e, env:2.0});
    mats.sofa       = pbr('fabric', {ns:1.0, color:0x6f5340});
    mats.sofa.map.repeat.set(3,3);
    mats.sofa.normalMap.repeat.set(3,3);
    mats.sofa.roughnessMap.repeat.set(3,3);
    mats.steel      = M({color:0x1b1b1b, metalness:.75, roughness:.42});
    mats.fabric     = M({color:0x7a563c, roughness:.9});
    mats.cream      = M({color:0xe6d6bd, roughness:.55});
    mats.barTile    = pbr('plaster', {ns:0.8, color:0xe9dcc4});
    mats.barTile.map.repeat.set(8,3);
    mats.barTile.normalMap.repeat.set(8,3);
    mats.barTile.roughnessMap.repeat.set(8,3);
    mats.glass      = M({color:0xcfd8d6, metalness:.12, roughness:.06, transparent:true, opacity:.10, side:THREE.DoubleSide, envMapIntensity:0.9});
    mats.poly       = M({color:0xf6f1e4, roughness:.35, transparent:true, opacity:.5, emissive:0xffe9c8, emissiveIntensity:.2, side:THREE.DoubleSide});
    mats.warm       = M({color:0xffd9a0, emissive:0xffb96a, emissiveIntensity:2.6, roughness:.4});
    mats.warmSoft   = M({color:0xffe6c4, emissive:0xffcf9a, emissiveIntensity:.7, roughness:.5});
    mats.dark       = M({color:0x120d0a, roughness:.9});
    /* --- material polish: no tiling seams, stronger bump, varied roughness --- */
    const mirrorSet = (m)=>{ [m.map,m.normalMap,m.roughnessMap].forEach(t=>{
      if(t){ t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; } }); };
    [mats.plaster, mats.plasterLt, mats.zellige, mats.barTile, mats.floorInner].forEach(mirrorSet);
    [mats.wood, mats.woodDark, mats.woodFurn].forEach(m=>{
      m.normalScale.set(1.7,1.7); m.envMapIntensity = 1.15; m.roughness = 0.92;
    });
    mats.brass.normalScale.set(1.6,1.6); mats.brass.envMapIntensity = 2.8; mats.brass.roughness = 0.55;
    mats.steel.normalScale = new THREE.Vector2(1.2,1.2);
    mats.plaster.normalScale.set(0.42,0.42);
    mats.plasterLt.normalScale.set(0.5,0.5);
    mats.barTile.normalScale.set(0.6,0.6);
    mats.sofa.normalScale.set(1.5,1.5);
    const menuT = TEX.menu(); menuT.colorSpace = THREE.SRGBColorSpace;
    mats.menu       = new THREE.MeshBasicMaterial({map:menuT});
    mats.street     = new THREE.MeshBasicMaterial({map:TEX.street(), fog:false});
    mats.street.map.colorSpace = THREE.SRGBColorSpace;
    mats.asphalt    = pbr('paving', {ns:1.0, color:0x4a4642});
    mats.asphalt.map.repeat.set(20,20);
    mats.asphalt.normalMap.repeat.set(20,20);
    mats.asphalt.roughnessMap.repeat.set(20,20);
    mats.shadow     = new THREE.MeshBasicMaterial({map:TEX.shadow(), transparent:true, opacity:.45, depthWrite:false});
    const scrT = TEX.screen();
    mats.screen     = M({map:scrT, emissive:0xffffff, emissiveMap:scrT, emissiveIntensity:.95, roughness:.35, color:0x000000});
    mats.logo       = new THREE.MeshBasicMaterial({map:TEX.logo(), transparent:true, opacity:.9, depthWrite:false});
  }

  function cutMat(base){
    for(const c of cutMats) if(c.userData.base===base) return c;
    const c = base.clone(); c.transparent=true; c.opacity=0; c.userData.base=base; c.depthWrite=false;
    cutMats.push(c); return c;
  }

  function addCut(mesh){
    mesh.material = cutMat(mesh.material);
    cutGroup.add(mesh);
    return mesh;
  }

  function box(w,h,d,mat,x,y,z,ry,cut){
    const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), mat);
    m.position.set(x,y,z); if(ry) m.rotation.y = ry;
    m.castShadow = true; m.receiveShadow = true;
    (cut?addCut(m):root.add(m));
    return m;
  }

  /* ---------- walls ---------- */
  const CUT_Y = 2.35;
  function wall(w){
    const [ax,az] = w.a, [bx,bz] = w.b;
    const dx = bx-ax, dz = bz-az, L = Math.hypot(dx,dz);
    const ang = Math.atan2(dx,dz);            // rotation about Y so that box depth runs along the wall
    const ux = dx/L, uz = dz/L;
    const base = Math.abs(dz)>Math.abs(dx) ? az : ax;
    const opens = (w.open||[]).map(([o0,o1])=>[o0-base,o1-base]).sort((p,q)=>p[0]-q[0]);
    const mat = w.m==='wood'? mats.wood : w.m==='woodDark'? mats.woodDark : w.m==='glass'? mats.glass : mats.plaster;
    const segs = [];
    let t = 0;
    for(const [o0,o1] of opens){ if(o0>t) segs.push([t,o0]); t=Math.max(t,o1); }
    if(t<L) segs.push([t,L]);

    const put = (t0,t1,y0,y1)=>{
      const len = t1-t0; if(len<=0.001 || y1-y0<=0.001) return;
      const cx = ax+ux*(t0+len/2), cz = az+uz*(t0+len/2), cy=(y0+y1)/2;
      const isUp = y0 >= CUT_Y-0.001;
      const m = box(w.t, y1-y0, len, mat, cx, cy, cz, ang, isUp);
      scaleUV(m, len/2.4, (y1-y0)/2.4);
      if(!isUp && y1 > CUT_Y && y0 < CUT_Y){   // split a wall that crosses the cut line
        m.scale.y = 1; m.geometry.dispose();
        m.geometry = new THREE.BoxGeometry(w.t, CUT_Y-y0, len);
        m.position.y = (y0+CUT_Y)/2;
        const up = box(w.t, y1-CUT_Y, len, mat, cx, (CUT_Y+y1)/2, cz, ang, true);
        scaleUV(up, len/2.4, (y1-CUT_Y)/2.4);
        const uvU = up.geometry.attributes.uv;                 // continue the texture across the cut line
        for(let i=0;i<uvU.count;i++) uvU.setY(i, uvU.getY(i) + (CUT_Y-y0)/2.4);
        uvU.needsUpdate = true;
        return;
      }
    };
    for(const [s0,s1] of segs) put(s0,s1,0,w.h);
    for(const [o0,o1] of opens){                       // lintel over each opening
      const dh = 2.32;
      if(w.h>dh) put(o0,o1,dh,w.h);
      if(w.m==='glass'){                              // frame around the glass doors
        box(0.09,2.32,0.09, mats.brass, ax+ux*o0, 1.16, az+uz*o0, 0);
        box(0.09,2.32,0.09, mats.brass, ax+ux*o1, 1.16, az+uz*o1, 0);
        box(0.09,0.09,o1-o0, mats.brass, ax+ux*(o0+o1)/2, 2.28, az+uz*(o0+o1)/2, 0);
      }
    }
    // glass mullions
    if(w.m==='glass'){
      const n = Math.round(L/0.85);
      for(let i=0;i<=n;i++){
        const t2 = i*L/n;
        box(0.045,2.32,0.045, mats.brass, ax+ux*t2, 1.16, az+uz*t2, 0);
      }
      box(0.05,0.05,L, mats.brass, ax+ux*L/2, 2.3, az+uz*L/2, ang);
      box(0.06,0.04,L, mats.brass, ax+ux*L/2, 0.02, az+uz*L/2, ang);
    }
  }

  /* ---------- furniture geometries (merged, then instanced) ---------- */
  function mergeGeos(list){
    let pos=[], nor=[], uv=[];
    for(const g of list){
      const ng = g.index? g.toNonIndexed() : g;
      pos.push(...ng.attributes.position.array);
      nor.push(...ng.attributes.normal.array);
      const u = ng.attributes.uv; if(u) uv.push(...u.array);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor,3));
    if(uv.length) out.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
    return out;
  }
  function bg(w,h,d,x,y,z){ const g=new THREE.BoxGeometry(w,h,d); g.translate(x,y,z); return g; }

  const CHAIR = ()=> mergeGeos([
    bg(.44,.045,.44, 0,.45,0),                       // seat
    bg(.44,.07,.42, 0,.405,0),                       // apron under the seat
    bg(.045,.50,.045, -.19,.70,-.195),               // back posts
    bg(.045,.50,.045, .19,.70,-.195),
    bg(.415,.055,.05, 0,.925,-.195),                 // top rail
    bg(.395,.042,.045, 0,.80,-.195),                 // slats
    bg(.395,.042,.045, 0,.69,-.195),
    bg(.395,.042,.045, 0,.58,-.195),
    bg(.045,.45,.045, -.185,.225,-.185), bg(.045,.45,.045, .185,.225,-.185),
    bg(.045,.45,.045, -.185,.225,.185), bg(.045,.45,.045, .185,.225,.185),
    bg(.36,.03,.03, 0,.16,-.185), bg(.36,.03,.03, 0,.16,.185)
  ]);
  const TABLE = ()=> mergeGeos([
    bg(.5,.05,.5, 0,.73,0), bg(.42,.09,.42, 0,.655,0),
    bg(.055,.66,.055, -.19,.33,-.19), bg(.055,.66,.055, .19,.33,-.19),
    bg(.055,.66,.055, -.19,.33,.19), bg(.055,.66,.055, .19,.33,.19),
    bg(.34,.035,.34, 0,.02,0)
  ]);
  const SOFA = ()=> mergeGeos([
    bg(1.0,.4,1.8, 0,.2,0), bg(.2,.52,1.8, -.4,.6,0),
    bg(.92,.22,.17, 0,.51,-.815), bg(.92,.22,.17, 0,.51,.815),
    bg(.78,.11,1.44, .06,.45,0), bg(.2,.12,1.44, -.3,.47,0)
  ]);
  const STOOL = ()=> mergeGeos([
    bg(.36,.05,.36, 0,.62,0), bg(.045,.6,.045, -.13,.3,-.13), bg(.045,.6,.045, .13,.3,-.13),
    bg(.045,.6,.045, -.13,.3,.13), bg(.045,.6,.045, .13,.3,.13),
    bg(.26,.03,.03, 0,.22,0), bg(.03,.03,.26, 0,.22,0)
  ]);

  function instanced(geo, mat, list){
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const d = new THREE.Object3D();
    list.forEach((it,i)=>{
      d.position.set(it.x, it.y||0, it.z);
      d.rotation.set(0, it.r||0, 0);
      d.updateMatrix(); im.setMatrixAt(i, d.matrix);
    });
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = true; im.receiveShadow = true;
    root.add(im);
    return im;
  }

  /* ---------- the room ---------- */
  function build(){
    root = new THREE.Group();
    cutGroup = new THREE.Group();
    scene.add(root); scene.add(cutGroup);

    // grounds
    const asph = new THREE.Mesh(new THREE.PlaneGeometry(90,90), mats.asphalt);
    asph.rotation.x = -Math.PI/2; asph.position.set(6, -0.04, 10); root.add(asph);

    // night street seen through the glass (unlit, so it always reads)
    const stE = new THREE.Mesh(new THREE.PlaneGeometry(52,10), mats.street);
    stE.rotation.y = -Math.PI/2; stE.position.set(17.0, 3.4, 11.0); root.add(stE);
    const stW = new THREE.Mesh(new THREE.PlaneGeometry(52,10), mats.street);
    stW.rotation.y = Math.PI/2; stW.position.set(-11.0, 3.4, 11.0); root.add(stW);
    const stN = new THREE.Mesh(new THREE.PlaneGeometry(44,10), mats.street);
    stN.position.set(3.5, 3.4, -11.0); root.add(stN);

    // hall floor
    const fh = new THREE.Mesh(new THREE.PlaneGeometry(HALL.x1-HALL.x0, HALL.z1-HALL.z0), mats.floorHall);
    fh.rotation.x = -Math.PI/2; fh.position.set((HALL.x0+HALL.x1)/2, 0, (HALL.z0+HALL.z1)/2); fh.receiveShadow = true; root.add(fh);
    // two red lines on the interlock
    [1.55, 4.05].forEach(x=>{
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, HALL.z1-0.3), new THREE.MeshStandardMaterial({color:0x585049, roughness:.9}));
      l.rotation.x = -Math.PI/2; l.position.set(x, 0.012, HALL.z1/2); root.add(l);
    });
    // inner floor
    const fi = new THREE.Mesh(new THREE.PlaneGeometry(INNER.x1-INNER.x0, INNER.z1-INNER.z0), mats.floorInner);
    fi.rotation.x = -Math.PI/2; fi.position.set((INNER.x0+INNER.x1)/2, 0.005, (INNER.z0+INNER.z1)/2); fi.receiveShadow = true; root.add(fi);

    // walls
    PLAN.walls.forEach(wall);

    // solid timber fascia above the glass façade
    box(0.26, 1.02, 12.1, mats.wood, 13.46, 3.12, 15.0);
    box(0.30, 0.10, 12.2, mats.woodDark, 13.46, 2.63, 15.0);

    // west wall polycarbonate band (the open part)
    const poly = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 1.6), mats.poly);
    poly.rotation.y = Math.PI/2; poly.position.set(0.14, 3.15, 8.6); root.add(poly);

    // roof + trusses (fade in when we are inside)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(7.4,.12,21.4), mats.woodDark);
    roof.position.set(3.5, 4.06, 10.5); addCut(roof);
    for(let i=0;i<7;i++){
      const z = 1.4 + i*3.0;
      addCut(new THREE.Mesh(new THREE.BoxGeometry(7.0,.08,.08), mats.steel)).position.set(3.5,3.45,z);
      addCut(new THREE.Mesh(new THREE.BoxGeometry(7.0,.08,.08), mats.steel)).position.set(3.5,3.95,z);
      for(let k=0;k<7;k++){
        const x = 0.35+k*1.05;
        const v = addCut(new THREE.Mesh(new THREE.BoxGeometry(.05,.5,.05), mats.steel));
        v.position.set(x,3.7,z);
      }
      const led = addCut(new THREE.Mesh(new THREE.BoxGeometry(6.6,.05,.07), mats.warm));
      led.position.set(3.5,3.36,z);
    }
    // inner hall ceiling
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(6.6,.1,12.2), mats.plaster);
    ceil.position.set(10.23,3.62,15.0); addCut(ceil);

    // closed timber door in the back opening: casing, leaf, brass lever
    box(1.32,0.10,0.16, mats.wood, 5.675, 2.37, 20.90);            // head casing
    box(0.09,2.34,0.16, mats.wood, 5.045, 1.17, 20.90);            // jamb
    box(0.09,2.34,0.16, mats.wood, 6.305, 1.17, 20.90);            // jamb
    box(1.18,2.30,0.06, mats.woodFurn, 5.675, 1.15, 20.955);       // leaf
    box(0.95,0.52,0.02, mats.woodDark, 5.675, 1.62, 20.925);       // upper panel
    box(0.95,0.52,0.02, mats.woodDark, 5.675, 0.72, 20.925);       // lower panel
    box(0.10,0.10,0.09, mats.brass, 6.13, 1.06, 20.90);            // rose
    const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.022,0.022,0.14,10), mats.brass);
    lever.rotation.z = Math.PI/2; lever.position.set(6.06,1.06,20.86); lever.castShadow=true; root.add(lever);
    box(0.03,0.10,0.03, mats.brass, 5.16, 1.06, 20.90);            // hinge side plate

    // screen on the north wall
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.8), mats.screen);
    scr.position.set(3.5, 2.05, 0.16); root.add(scr);
    box(3.34,1.94,0.06, mats.steel, 3.5, 2.05, 0.11);

    // wall sconces (40) — instanced
    const sc=[];
    for(let i=0;i<10;i++){ sc.push({x:0.16,z:1.6+i*2.0,y:2.3}); sc.push({x:6.84,z:1.6+i*2.0,y:2.3}); }
    for(let i=0;i<4;i++){ sc.push({x:1.6+i*1.5,z:0.16,y:2.4}); sc.push({x:1.6+i*1.5,z:20.84,y:2.4}); }
    instanced(mergeGeos([bg(.12,.22,.09,0,0,0)]), mats.warmSoft, sc);

    // ---------- seating ----------
    const chairs=[], tables=[], sofas=[];
    const PI = Math.PI;
    PLAN.groups.forEach(g=>{
      if(g.kind==='left' || g.kind==='right'){
        const dir = g.kind==='left'? 1 : -1;       // +1: faces +X
        const x0 = g.kind==='left'? 0 : 7;
        const r = g.kind==='left'? 0 : PI;         // sofa faces the aisle
        sofas.push({x:x0+dir*0.5, z:g.z, r:r});
        tables.push({x:x0+dir*1.22, z:g.z-0.5});
        tables.push({x:x0+dir*1.22, z:g.z+0.5});
        chairs.push({x:x0+dir*1.6, z:g.z-0.3, r:g.kind==='left'? -PI/2 : PI/2});
        chairs.push({x:x0+dir*1.6, z:g.z+0.3, r:g.kind==='left'? -PI/2 : PI/2});
        chairs.push({x:x0+dir*1.22, z:g.z-0.92, r:g.kind==='left'? 0 : PI});
        chairs.push({x:x0+dir*1.22, z:g.z+0.92, r:g.kind==='left'? PI : 0});
      } else {
        for(const dz of [-0.85,0,0.85]) for(const dx of [-0.32,0.32]) chairs.push({x:g.x+dx, z:g.z+dz, r:PI});
        tables.push({x:g.x, z:g.z-0.43}); tables.push({x:g.x, z:g.z+0.43});
      }
    });
    instanced(SOFA(), mats.sofa, sofas);
    instanced(TABLE(), mats.woodFurn, tables);
    instanced(CHAIR(), mats.woodFurn, chairs);
    // contact shadows under groups
    const sh=[];
    sofas.forEach(s=>sh.push({x:s.x+(s.x<3.5?0.45:-0.45), z:s.z, y:0.015}));
    // soft contact shadow under every table so nothing floats
    const tshGeo = new THREE.PlaneGeometry(1.45,1.45);
    const tsh = new THREE.InstancedMesh(tshGeo, mats.shadow, tables.length);
    const d3t = new THREE.Object3D();
    tables.forEach((t2,i)=>{ d3t.position.set(t2.x,0.011,t2.z); d3t.rotation.set(-PI/2,0,0); d3t.updateMatrix(); tsh.setMatrixAt(i,d3t.matrix); });
    tsh.instanceMatrix.needsUpdate=true; root.add(tsh);
    const shGeo = new THREE.PlaneGeometry(2.1,2.2);
    const shm = new THREE.InstancedMesh(shGeo, mats.shadow, sh.length);
    const d3 = new THREE.Object3D();
    sh.forEach((s,i)=>{ d3.position.set(s.x,s.y,s.z); d3.rotation.set(-PI/2,0,0); d3.updateMatrix(); shm.setMatrixAt(i,d3.matrix); });
    shm.instanceMatrix.needsUpdate=true; root.add(shm);

    // ---------- bar & décor (east wall, south end) ----------
    box(0.75,1.0,3.2, mats.woodFurn, 6.62, 0.5, 18.0);
    const bf = new THREE.Mesh(new THREE.PlaneGeometry(3.2,0.98), mats.barTile);
    bf.rotation.y = -Math.PI/2; bf.position.set(6.243, 0.5, 18.0);
    bf.receiveShadow = true; root.add(bf);
    box(0.85,0.07,3.3, mats.woodDark, 6.6, 1.03, 18.0);
    for(let i=0;i<3;i++){
      const z = 17.0+i*1.0;
      box(0.06,2.4,0.06, mats.brass, 6.9, 2.0, z);
      const lamp = new THREE.Mesh(new THREE.ConeGeometry(0.16,0.2,16,1,true), mats.brass);
      lamp.position.set(6.9,2.35,z); root.add(lamp);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055,10,8), mats.warm);
      bulb.position.set(6.9,2.26,z); root.add(bulb);
    }
    // back shelf with bottles
    box(0.24,0.05,3.0, mats.woodDark, 6.85, 1.85, 18.0);
    for(let i=0;i<9;i++){
      const h = 0.22+Math.random()*0.12;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.045,h,8), mats.brass);
      b.position.set(6.85, 1.88+h/2, 16.7+i*0.33); root.add(b);
    }
    // contact shadow under the bar
    const bs = new THREE.Mesh(new THREE.PlaneGeometry(1.5,3.9), mats.shadow);
    bs.rotation.x = -Math.PI/2; bs.position.set(6.6,0.014,18.0); root.add(bs);

    // décor: antiques on a small console + display shisha
    box(0.5,0.85,1.1, mats.woodDark, 6.7, 0.42, 15.6);
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.13,0.34,12), mats.brass);
    vase.position.set(6.7,1.03,15.4); root.add(vase);
    for(let i=0;i<2;i++){
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.13,0.5,12), mats.brass);
      s.position.set(6.6+i*0.25, 0.25, 16.1+i*0.35); root.add(s);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.05,0.1,10), mats.cream);
      bowl.position.set(6.6+i*0.25, 0.55, 16.1+i*0.35); root.add(bowl);
    }

    // ---------- inner hall ----------
    // buffet counter on the south wall
    box(3.3,1.0,0.7, mats.woodFurn, 9.55, 0.5, 20.4);
    const bf2 = new THREE.Mesh(new THREE.PlaneGeometry(3.3,0.98), mats.barTile);
    bf2.position.set(9.55, 0.5, 20.045); bf2.rotation.y = Math.PI;
    bf2.receiveShadow = true; root.add(bf2);
    box(3.4,0.07,0.8, mats.woodDark, 9.55, 1.03, 20.4);
    // buffet counter props: display case, coffee machine, plates, trays, cups, menu board
    box(0.95,0.05,0.62, mats.steel, 9.85, 1.64, 20.38);
    box(0.90,0.55,0.58, mats.glass, 9.85, 1.36, 20.38);
    for(const [px,py,pz] of [[9.62,1.20,20.38],[10.08,1.20,20.38]]){
      for(let i=0;i<4;i++){
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.11,0.028,14), mats.cream);
        p.position.set(px, py+i*0.035, pz); p.castShadow=true; root.add(p);
      }
    }
    box(0.52,0.44,0.42, mats.steel, 10.72, 1.27, 20.42);
    box(0.52,0.06,0.06, mats.brass, 10.72, 1.52, 20.42);
    box(0.72,0.035,0.44, mats.brass, 8.75, 1.07, 20.36);
    for(let i=0;i<5;i++){
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.038,0.032,0.085,10), mats.cream);
      c.position.set(8.55+i*0.09, 1.11, 20.36); c.castShadow=true; root.add(c);
    }
    box(0.86,0.60,0.04, mats.woodDark, 9.30, 2.30, 20.85);          // menu frame
    const mn = new THREE.Mesh(new THREE.PlaneGeometry(0.78,0.52), mats.menu);
    mn.rotation.y = Math.PI; mn.position.set(9.30, 2.30, 20.82); root.add(mn);
    // shelves with stock behind the counter
    for(const sy of [1.52, 1.92]){
      box(1.45,0.035,0.24, mats.woodDark, 8.45, sy, 20.86);
      for(let i=0;i<6;i++){
        const h = 0.10+Math.random()*0.13;
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.042,0.046,h,9), i%2? mats.brass : mats.cream);
        jar.position.set(7.92+i*0.22, sy+0.02+h/2, 20.86); jar.castShadow=true; root.add(jar);
      }
    }
    box(1.45,0.035,0.24, mats.woodDark, 8.45, 1.52, 20.86);
    box(0.35,1.5,3.0, mats.woodDark, 11.15, 0.75, 19.6);   // shelving
    // WC fixtures
    box(0.36,0.42,0.6, mats.cream, 11.2, 0.21, 20.4);
    box(0.5,0.12,0.4, mats.cream, 10.55, 0.85, 20.6);
    box(0.4,0.85,0.05, mats.plasterLt, 10.55, 0.45, 20.75);
    // kiosk counter + shisha rack
    box(0.45,1.0,3.3, mats.woodDark, 7.3, 0.5, 19.2);
    box(0.5,0.06,3.4, mats.brass, 7.3, 1.03, 19.2);
    for(let i=0;i<5;i++){
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.085,0.11,0.42,10), mats.brass);
      s.position.set(7.3, 1.27, 17.9+i*0.6); root.add(s);
    }
    // storage shelving
    for(let k=0;k<3;k++) box(0.5,0.05,6.0, mats.woodDark, 7.45, 0.6+k*0.55, 12.2);
    const fs = new THREE.Mesh(new THREE.PlaneGeometry(3.9,1.5), mats.shadow);
    fs.rotation.x = -Math.PI/2; fs.position.set(9.55,0.014,20.2); root.add(fs);
    // inner hall wall logo
    const lg = new THREE.Mesh(new THREE.PlaneGeometry(2.2,1.1), mats.logo);
    lg.position.set(10.4, 2.2, 9.15); root.add(lg);
    // a couple of high tables in the inner hall
    for(let i=0;i<2;i++){
      const x = 9.6, z = 11.0+i*2.6;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.05,20), mats.woodDark);
      t.position.set(x,1.06,z); root.add(t);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.09,1.06,10), mats.steel);
      leg.position.set(x,0.53,z); root.add(leg);
      const st=[{x:x-0.75,z:z,r:0},{x:x+0.75,z:z,r:0}];
      instanced(STOOL(), mats.woodFurn, st);
    }

    // ---------- lights ----------
    scene.add(new THREE.AmbientLight(0x8a6a52, 0.62));
    scene.add(new THREE.HemisphereLight(0xffe8cc, 0x3a2a20, 1.15));
    const dir = new THREE.DirectionalLight(0xffd3a2, 0.85);
    dir.position.set(9,13,4); dir.castShadow = true;
    const lowEnd = (innerWidth<760) || /mali|adreno 5|powervr/i.test('');
    dir.shadow.mapSize.set(lowEnd?512:1024, lowEnd?512:1024);
    dir.shadow.camera.left=-16; dir.shadow.camera.right=16;
    dir.shadow.camera.top=26; dir.shadow.camera.bottom=-26;
    dir.shadow.camera.near=1; dir.shadow.camera.far=48;
    dir.shadow.bias = -0.0004; dir.shadow.normalBias = 0.03;
    scene.add(dir); scene.add(dir.target);
    dir.target.position.set(6,0,11);
    const pl = (x,y,z,i,dist,col)=>{
      const p = new THREE.PointLight(col||0xffcda2, i, dist, 1.6);
      p.position.set(x,y,z); scene.add(p);
    };
    pl(3.5,3.35,5.0, 26, 26); pl(3.5,3.35,14.0, 26, 26);
    pl(10.2,3.15,14.5, 20, 22);
    pl(6.6,2.4,18.0, 7, 9, 0xffc79a);
  }

  function init(canvas){
    const dpr = Math.min(devicePixelRatio||1, innerWidth<760 ? 1.3 : 1.6);
    renderer = new THREE.WebGLRenderer({canvas:canvas, antialias:dpr<=1.2, alpha:false, powerPreference:'high-performance'});
    renderer.setPixelRatio(dpr);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.32;
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1310);
    scene.fog = new THREE.Fog(0x1a1310, 26, 62);
    renderer.setClearColor(0x1a1310, 1);
    camera = new THREE.PerspectiveCamera(55, 1, 0.05, 260);
    camera.position.set(3.5, 70, 10.5);

    buildMaterials();
    try{
      const pmrem = new THREE.PMREMGenerator(renderer);
      const eq = TL.load('tex/env.jpg');
      eq.mapping = THREE.EquirectangularReflectionMapping;
      eq.colorSpace = THREE.SRGBColorSpace;
      scene.environment = pmrem.fromEquirectangular(eq).texture;
      scene.environmentIntensity = 0.9;
    }catch(e){ /* lighting works without IBL */ }
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    build();

    // measure
    const b = new THREE.Box3().setFromObject(root);
    SCENE.bounds = b;
    ready = true;
    return {scene, camera, renderer};
  }

  function resize(w,h){
    if(!renderer) return;
    renderer.setSize(w,h,false);
    camera.aspect = w/h; camera.updateProjectionMatrix();
  }

  function setCut(alpha){
    const vis = alpha > 0.012;
    cutGroup.visible = vis;
    if(!vis) return;
    for(const m of cutMats){
      m.opacity = alpha;
      m.transparent = alpha < 0.995;
      m.depthWrite = alpha > 0.995;
    }
  }

  function setQuality(level){ // 0 low, 1 high
    if(!renderer) return;
    renderer.setPixelRatio(level? Math.min(devicePixelRatio||1,1.6) : 1);
    if(level===0){ scene.environmentIntensity = 0.3; }
  }

  return {
    init, resize, setCut, setQuality,
    get camera(){return camera}, get scene(){return scene}, get renderer(){return renderer},
    get ready(){return ready}
  };
})();
