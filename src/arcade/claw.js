import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { bin, chute, rest, guardPanels, guardHeight, fingerPath, fingerRadius, toyParts, toySpec, total } from './claw-shapes.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function create(canvas,state){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setClearColor(0x101e29,0);
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.93;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(39,1,.1,90);
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment();
  scene.environment=pmrem.fromScene(room,.025).texture;
  room.dispose();pmrem.dispose();
  scene.environmentIntensity=.55;
  scene.add(new T.HemisphereLight(0xfff4e4,0x536c82,1.15));
  const key=new T.DirectionalLight(0xffe8d1,2.0);key.position.set(-5,11,8);scene.add(key);
  const rim=new T.DirectionalLight(0xa9eeff,1.35);rim.position.set(7,7,-6);scene.add(rim);
  const fill=new T.DirectionalLight(0xffc3b1,.72);fill.position.set(-7,3,-6);scene.add(fill);
  const materials=new Map();
  const standard=(color,roughness=.46,metalness=0)=>{
    const k=color+':'+roughness+':'+metalness;
    if(!materials.has(k))materials.set(k,new T.MeshStandardMaterial({color,roughness,metalness}));
    return materials.get(k);
  };
  const metal=new T.MeshStandardMaterial({color:0xbecdd3,metalness:1,roughness:.20,envMapIntensity:1.5});
  const darkMetal=standard('#253a46',.30,.66);
  const cream=standard('#f5e4cc',.39,.10);
  const green=standard('#2b7775',.30,.28);
  const coral=standard('#ed836e',.38,.13);
  const dark=standard('#152832',.64,.04);
  const light=new T.MeshStandardMaterial({color:'#affff0',emissive:'#73f4ec',emissiveIntensity:1.6,roughness:.24});
  const warmLight=new T.MeshStandardMaterial({color:'#fff2d2',emissive:'#ffdc9c',emissiveIntensity:1.2});
  const glass=new T.MeshPhysicalMaterial({color:0xa9d6dd,metalness:.05,roughness:.14,
    transparent:true,opacity:.045,depthWrite:false,side:T.DoubleSide});
  function mesh(parent,geo,mat,x=0,y=0,z=0){
    const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
  }
  function group(parent,x=0,y=0,z=0){
    const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
  }
  // Batch each static mesh group by material. This retains independent rigid
  // poses while cutting hundreds of mobile GPU draw calls.
  function batch(parent){
    parent.updateMatrixWorld(true);
    const inverse=parent.matrixWorld.clone().invert(),buckets=new Map();
    for(const child of [...parent.children]){
      if(!child.isMesh||child.material.transparent)continue;
      let geo=child.geometry.clone();
      if(geo.index){const flat=geo.toNonIndexed();geo.dispose();geo=flat;}
      geo.applyMatrix4(inverse.clone().multiply(child.matrixWorld));
      const list=buckets.get(child.material)||[];list.push(geo);buckets.set(child.material,list);
      parent.remove(child);
    }
    for(const [mat,list] of buckets){
      const merged=mergeGeometries(list);
      if(merged)mesh(parent,merged,mat);else for(const geo of list)mesh(parent,geo.clone(),mat);
      for(const geo of list)geo.dispose();
    }
  }
  const sphere=new T.SphereGeometry(1,24,18);
  function ell(parent,mat,x,y,z,w,h=w,d=w){
    const m=mesh(parent,sphere,mat,x,y,z);m.scale.set(w,h,d);return m;
  }
  function box(parent,mat,x,y,z,w,h,d,r=.045){
    return mesh(parent,new RoundedBoxGeometry(w,h,d,2,Math.min(r,w*.45,h*.45,d*.45)),mat,x,y,z);
  }
  function panel(parent,mat,x,y,z,w,h,d){
    return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z);
  }
  function pipe(parent,mat,x,y,z,r,h){
    return mesh(parent,new T.CylinderGeometry(r,r,h,28),mat,x,y,z);
  }
  function line(parent,mat,points,r){
    const curve=new T.CurvePath();
    for(let i=1;i<points.length;i++)curve.add(new T.LineCurve3(new T.Vector3(...points[i-1]),new T.Vector3(...points[i])));
    return mesh(parent,new T.TubeGeometry(curve,Math.max(16,points.length*5),r,10,false),mat);
  }
  function texture(w,h,paint){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    paint(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
  }
  let grainSeed=734;
  const rand=()=>((grainSeed=(Math.imul(grainSeed,1664525)+1013904223)>>>0)/4294967296);
  const bump=texture(256,256,(ctx,w,h)=>{
    const im=ctx.createImageData(w,h);
    for(let i=0;i<im.data.length;i+=4){const v=95+Math.floor(rand()*130);im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;}
    ctx.putImageData(im,0,0);
  });
  bump.colorSpace=T.NoColorSpace;bump.wrapS=bump.wrapT=T.RepeatWrapping;bump.repeat.set(3,3);
  const weave=texture(256,256,(ctx,w,h)=>{
    const im=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=(y*w+x)*4,v=215+Math.floor(rand()*33)+Math.floor(5*Math.sin(x*2.2+y*.8));
      im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;
    }ctx.putImageData(im,0,0);
  });
  weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(2,2);
  const fabrics=new Map();
  function fabric(color){
    if(!fabrics.has(color)){
      const m=new T.MeshPhysicalMaterial({color,roughness:.98,map:weave,bumpMap:bump,bumpScale:.052,
        sheen:.55,sheenColor:new T.Color(color).lerp(new T.Color('#ffffff'),.26),sheenRoughness:.88});
      fabrics.set(color,m);
    }return fabrics.get(color);
  }
  const ink=standard('#30242b',.55),eye=new T.MeshPhysicalMaterial({color:'#171c22',roughness:.18,clearcoat:1});
  function plush(spec){
    const g=group(scene),body=group(g);
    const {kind,scale,color}=spec,panda=kind==='panda',bunny=kind==='bunny',cat=kind==='kitten';
    const primary=fabric(panda?'#f9eedc':color),limb=fabric(panda?'#3c4147':color),
      ivory=fabric('#fff2d8'),inner=fabric('#df9294'),paw=fabric('#e9aaa2');
    for(const p of toyParts(kind)){
      const mat=p.name==='head'||p.name==='body'?primary:limb;
      ell(body,mat,p.x,p.y,p.z,p.r);
      if(p.name==='ear'&&p.y>.7&&!panda){
        ell(body,inner,p.x,p.y,p.z+p.r*.84,p.r*.58,p.r*.62,p.r*.17);
      }
      if(p.name.startsWith('foot')){
        ell(body,paw,p.x,p.y-.01,p.z+p.r*.85,.108,.09,.035);
        for(let i=-1;i<=1;i++)ell(body,paw,p.x+i*.048,p.y+.08,p.z+p.r*.84,.023,.024,.018);
      }
    }
    // Overlapping decorative fabric panels follow the actual sphere contour.
    ell(body,ivory,0,-.18,.39,.25,.28,.065);
    const cy=.38,hz=.025;
    for(const side of [-1,1]){
      if(panda){const m=ell(body,limb,side*.225,cy+.035,hz+.465,.143,.183,.059);m.rotation.z=side*-.28;}
      ell(body,eye,side*.205,cy+.055,hz+.484,.047,.059,.036);
      ell(body,standard('#fff8e9',.35),side*.205-.013,cy+.075,hz+.514,.013);
      ell(body,fabric('#e59b93'),side*.32,cy-.079,hz+.419,.072,.040,.027);
      ell(body,ivory,side*.062,cy-.105,hz+.48,.10,.084,.055);
      if(cat)for(let j=0;j<2;j++)line(body,ink,[[side*.31,cy-.04-j*.066,hz+.42],[side*.425,cy-.015-j*.075,hz+.33]],.008);
    }
    ell(body,ink,0,cy-.074,hz+.54,.057,.036,.027);
    line(body,ink,[[0,cy-.106,hz+.54],[0,cy-.147,hz+.527],[-.05,cy-.17,hz+.515]],.008);
    line(body,ink,[[0,cy-.147,hz+.527],[.05,cy-.17,hz+.515]],.008);
    const bow=fabric(bunny?'#508d8b':cat?'#a95369':'#bf665b');
    ell(body,bow,0,.095,.38,.067,.060,.047);
    for(const side of [-1,1]){
      const m=ell(body,bow,side*.105,.095,.367,.096,.063,.035);m.rotation.z=side*.32;
    }
    // Stitch arcs across the back and a small woven label.
    const seam=fabric(panda?'#d4c6b8':new T.Color(color).multiplyScalar(.75).getStyle());
    const stitches=[];
    for(let j=0;j<=24;j++){const a=Math.PI*.20+j*Math.PI*.60/24;stitches.push([.0,cy+.535*Math.cos(a),hz-.535*Math.sin(a)]);}
    line(body,seam,stitches,.007);
    box(body,ivory,.36,-.28,-.22,.13,.18,.035,.009).rotation.z=-.25;
    batch(body);
    body.scale.setScalar(scale);
    return {root:g,body};
  }
  const cabinet=group(scene);
  const W=bin.x*2+.42,D=bin.z*2+.42, H=bin.height, extra=H-5.35, railHeight=5+extra;
  // Cabinet plinth, coin-free prize door, kickplate and four feet.
  const holeL=chute.x-chute.width/2,holeR=chute.x+chute.width/2,
    holeB=chute.z-chute.depth/2,holeF=chute.z+chute.depth/2;
  for(const [xa,xb,za,zb] of [[-W/2,holeL,-D/2,D/2],[holeR,W/2,-D/2,D/2],
    [holeL,holeR,-D/2,holeB],[holeL,holeR,holeF,D/2]])
    box(cabinet,green,(xa+xb)/2,-1.16,(za+zb)/2,xb-xa,2.28,zb-za,.08);
  box(cabinet,darkMetal,0,-2.17,0,W-.13,.28,D-.13,.10);
  for(const x of [-W/2,W/2])box(cabinet,cream,x,-.19,0,.14,.32,D+.08,.055);
  for(const z of [-D/2,D/2])box(cabinet,cream,0,-.19,z,W+.08,.32,.14,.055);
  for(const x of [-2.8,2.8])for(const z of [-2.15,2.15])box(cabinet,darkMetal,x,-2.34,z,.63,.22,.62,.08);
  const front=D/2;
  box(cabinet,darkMetal,chute.x,-1.24,front+.02,1.87,1.10,.14,.12);
  box(cabinet,cream,chute.x,-1.22,front+.105,1.60,.84,.10,.08);
  box(cabinet,dark,chute.x,-1.23,front+.17,1.40,.65,.08,.06);
  const label=texture(512,192,(c,w,h)=>{
    c.clearRect(0,0,w,h);c.fillStyle='#c9f4e7';c.font='bold 54px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText('PRIZE',w/2,h/2-10);
    c.strokeStyle='#f1a893';c.lineWidth=7;c.beginPath();c.moveTo(w/2-20,h-44);c.lineTo(w/2,h-28);c.lineTo(w/2+20,h-44);c.stroke();
  });
  mesh(cabinet,new T.PlaneGeometry(1.30,.49),new T.MeshBasicMaterial({map:label,transparent:true}),chute.x,-1.22,front+.22);
  // A sculpted inset front panel and a clean illuminated brand plate.
  box(cabinet,cream,.91,-1.15,front+.015,3.65,1.32,.12,.12);
  box(cabinet,darkMetal,.91,-1.15,front+.085,3.44,1.12,.06,.08);
  const badge=texture(1024,300,(c,w,h)=>{
    c.fillStyle='#183b46';c.fillRect(0,0,w,h);
    c.strokeStyle='#6ca7a4';c.lineWidth=5;c.strokeRect(15,15,w-30,h-30);
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f9e8cb';c.font='bold 112px system-ui';c.fillText('PLUSH CLAW',w/2,h/2-16);
    c.font='500 34px system-ui';c.fillStyle='#8fd9ce';c.fillText('A R C A D E',w/2,h/2+78);
  });
  mesh(cabinet,new T.PlaneGeometry(3.31,.99),new T.MeshBasicMaterial({map:badge}),.91,-1.15,front+.124);
  // Real visible opening and four tray sections, matching physical floor.
  const l=-bin.x,r=bin.x,b=-bin.z,f=bin.z,x0=chute.x-chute.width/2,x1=chute.x+chute.width/2,
    z0=chute.z-chute.depth/2,z1=chute.z+chute.depth/2;
  const matTray=new T.MeshStandardMaterial({color:'#a3c9bd',roughness:.85,bumpMap:bump,bumpScale:.012});
  for(const [xa,xb,za,zb] of [[l,x0,b,f],[x1,r,b,f],[x0,x1,b,z0],[x0,x1,z1,f]]){
    panel(cabinet,matTray,(xa+xb)/2,-.055,(za+zb)/2,xb-xa,.11,zb-za);
  }
  // The visible cabinet base has a physical-looking dark chute well, not a flat painted circle.
  panel(cabinet,dark,chute.x,-1.9,chute.z,chute.width,.009,chute.depth);
  for(const x of [x0,x1]){
    box(cabinet,metal,x,.01,chute.z,.065,.075,chute.depth+.055,.024);
    panel(cabinet,dark,x,-.19,chute.z,.045,.25,chute.depth);
  }
  for(const z of [z0,z1]){
    box(cabinet,metal,chute.x,.01,z,chute.width+.055,.075,.065,.024);
    panel(cabinet,dark,chute.x,-.19,z,chute.width,.25,.045);
  }
  // Transparent, collision-matched chute panels with an illuminated top edge.
  const guardGlass=new T.MeshPhysicalMaterial({color:'#b5e6e8',transparent:true,opacity:.26,roughness:.12,depthWrite:false,side:T.DoubleSide});
  for(const g of guardPanels){
    panel(cabinet,guardGlass,g.x,guardHeight/2,g.z,g.w,guardHeight,g.d);
    panel(cabinet,metal,g.x,guardHeight-.025,g.z,g.w,.05,g.d);
  }
  // Four transparent sides, not an opaque back wall: the scene can be orbited 360°.
  for(const x of [-bin.x-.11,bin.x+.11]){
    for(const z of [-bin.z-.11,bin.z+.11]){
      box(cabinet,green,x,(2.67+extra/2),z,.22,(5.39+extra),.22,.055);
      box(cabinet,metal,x-Math.sign(x)*.115,(2.65+extra/2),z,.055,(5.2+extra),.072,.012);
      box(cabinet,light,x-Math.sign(x)*.15,(2.63+extra/2),z-Math.sign(z)*.13,.035,(5.08+extra),.036,.012);
      for(const y of [.14,(5.12+extra)])ell(cabinet,metal,x,y,z+Math.sign(z)*.12,.042);
    }
    panel(cabinet,glass,x,(2.64+extra/2),0,.025,(5.2+extra),5.12);
    for(const y of [.085,(5.27+extra)])box(cabinet,cream,x,y,0,.18,.17,5.32,.045);
  }
  for(const z of [-bin.z-.11,bin.z+.11]){
    panel(cabinet,glass,0,(2.64+extra/2),z,6.72,(5.2+extra),.025);
    for(const y of [.085,(5.27+extra)])box(cabinet,cream,0,y,z,6.91,.17,.19,.045);
  }
  // Compact crown, translucent roof, warm LED tracks and steel support rails.
  for(const x of [-W/2+.10,W/2-.10])box(cabinet,green,x,(5.50+extra),0,.24,.33,D,.08);
  for(const z of [-D/2+.10,D/2-.10])box(cabinet,green,0,(5.50+extra),z,W,.33,.25,.08);
  panel(cabinet,glass,0,(5.30+extra),0,6.62,.035,5.16);
  for(const x of [-3.09,3.09]){
    box(cabinet,warmLight,x,(5.14+extra),0,.055,.045,4.9,.012);
    box(cabinet,metal,x,(5.03+extra),0,.13,.12,4.98,.025);
  }
  for(const z of [-2.36,2.36])box(cabinet,warmLight,0,(5.12+extra),z,6.18,.05,.052,.012);
  const logo=texture(1024,128,(c,w,h)=>{
    c.fillStyle='#285e61';c.fillRect(0,0,w,h);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff2d8';
    c.font='bold 65px system-ui';c.fillText('P L U S H   C L A W',w/2,h/2);
  });
  mesh(cabinet,new T.PlaneGeometry(6.65,.26),new T.MeshBasicMaterial({map:logo}),0,(5.5+extra),front+.045);
  // Discrete reflections on glass edges, not opaque glare.
  const highlight=new T.MeshBasicMaterial({color:'#e0fcff',transparent:true,opacity:.12,depthWrite:false});
  for(const z of [-bin.z-.127,bin.z+.127]){
    const reflection=panel(cabinet,highlight,-2.88,(2.78+extra/2),z,.052,(4.45+extra),.001);reflection.rotation.z=-.075;
  }
  batch(cabinet);
  const rail=group(scene,0,railHeight);
  box(rail,metal,0,0,0,6.54,.14,.20,.03);
  box(rail,darkMetal,0,.085,0,6.46,.065,.14,.02);
  for(const x of [-3.04,3.04])box(rail,green,x,0,0,.24,.27,.40,.06);
  const slide=group(rail);
  box(slide,cream,0,0,0,.63,.32,.54,.08);
  box(slide,coral,0,-.15,0,.43,.065,.41,.025);
  const cable=pipe(scene,darkMetal,0,0,0,.027,1);
  const palm=group(scene);
  pipe(palm,metal,0,.16,0,.22,.27);
  pipe(palm,coral,0,.11,0,.247,.16);
  ell(palm,metal,0,.04,0,.29,.18,.29);
  const cap=pipe(palm,darkMetal,0,.31,0,.105,.12);
  const fingerMeshes=[];
  for(let i=0;i<3;i++){
    const f=group(scene);
    // Each prong is a single swept steel bar with rounded ends, no knuckles.
    const curve=new T.CatmullRomCurve3(fingerPath.map(p=>new T.Vector3(...p)));
    mesh(f,new T.TubeGeometry(curve,40,fingerRadius*.92,12,false),metal);
    ell(f,metal,...fingerPath[0],fingerRadius*.92);
    ell(f,metal,...fingerPath.at(-1),fingerRadius*.92);
    batch(f);
    fingerMeshes.push(f);
  }
  const dolls=Array.from({length:total},(_,id)=>plush(toySpec(id)));
  const shadowTex=texture(128,128,(c,w,h)=>{
    const rad=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    rad.addColorStop(0,'rgba(19,38,41,.55)');rad.addColorStop(1,'rgba(19,38,41,0)');
    c.fillStyle=rad;c.fillRect(0,0,w,h);
  });
  const shadows=dolls.map(()=>{
    const m=mesh(scene,new T.PlaneGeometry(1.8,1.8),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}),0,.006,0);
    m.rotation.x=-Math.PI/2;return m;
  });
  const ground=mesh(scene,new T.PlaneGeometry(17,17),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,opacity:.88}),0,-2.45,0);
  ground.rotation.x=-Math.PI/2;
  const size=new T.Vector2(),corner=new T.Vector3();
  const bounds=[];
  for(const x of [-3.63,3.63])for(const y of [-2.47,5.72+extra])for(const z of [-2.86,2.86])bounds.push(new T.Vector3(x,y,z));
  let fitKey='',fitDistance=16;
  let quality=Math.min(devicePixelRatio,1.5),slowFrames=0,lastRender=0;
  return (s,view={yaw:.36,pitch:.37})=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const now=performance.now(),gap=lastRender?now-lastRender:0;lastRender=now;
    // Software GPUs and lower-power phones retain the same physics, but draw
    // fewer pixels if several consecutive frames miss the target interval.
    if(gap>60&&gap<1000)slowFrames++;
    else slowFrames=Math.max(0,slowFrames-1);
    if(slowFrames>7&&quality>.73){
      quality=Math.max(.70,quality*.83);slowFrames=0;renderer.setPixelRatio(quality);
      renderer.setSize(w,h,false);
    }
    renderer.getSize(size);
    if(size.x!==w||size.y!==h){
      renderer.setPixelRatio(quality);renderer.setSize(w,h,false);
      camera.aspect=w/h;camera.updateProjectionMatrix();
    }
    const yaw=view.yaw,pitch=clamp(view.pitch,.13,.92),target=1.45+extra/2;
    function position(distance){
      camera.position.set(Math.sin(yaw)*Math.cos(pitch)*distance,target+Math.sin(pitch)*distance,Math.cos(yaw)*Math.cos(pitch)*distance);
      camera.lookAt(0,target,0);camera.updateMatrixWorld();
    }
    // Fit the actual eight cabinet corners for each angle and aspect ratio,
    // leaving a small breathing margin even on narrow devices. Explicit zoom
    // may crop the shell, but the normal camera never does.
    const nextKey=[yaw,pitch,w,h].join(':');
    if(nextKey!==fitKey){
      fitDistance=Math.max(15.5,13.2/(Math.min(1,w/h)*.95+.05));
      for(let i=0;i<4;i++){
        position(fitDistance);let extent=0;
        for(const p of bounds){
          corner.copy(p).project(camera);
          extent=Math.max(extent,Math.abs(corner.x)/.94,Math.abs(corner.y)/.94);
        }
        fitDistance*=clamp(extent,.86,1.30);
      }
      fitKey=nextKey;
    }
    position(fitDistance/clamp(view.zoom||1,.85,1.65));
    dolls.forEach(({root})=>root.visible=false);shadows.forEach(m=>m.visible=false);
    for(const t of s.toys){
      const {root,body}=dolls[t.id];root.visible=true;
      root.position.set(t.x,t.y,t.z);root.quaternion.set(...t.quaternion);
      // Surface compression is intentionally inward. Collision bodies remain
      // conservative so the visible plush cannot grow through metal fingers.
      body.scale.setScalar(t.scale*(1-Math.min(.045,t.squeeze*.38)));
      const sh=shadows[t.id];sh.visible=t.y>0;sh.position.set(t.x,.006,t.z);
      sh.material.opacity=.7/(1+Math.max(0,t.y-.42)*2);
    }
    rail.position.z=s.z;slide.position.x=s.x;
    palm.position.set(s.x,s.y,s.z);
    cable.position.set(s.x,(s.y+railHeight)/2,s.z);cable.scale.y=Math.max(.05,railHeight-s.y);
    for(let i=0;i<3;i++){
      const body=s.fingers[i].body,m=fingerMeshes[i];
      m.position.set(body.position.x,body.position.y,body.position.z);
      m.quaternion.set(body.quaternion.x,body.quaternion.y,body.quaternion.z,body.quaternion.w);
    }
    renderer.render(scene,camera);
  };
}
