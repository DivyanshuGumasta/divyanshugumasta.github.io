/* The Grey Archive: a place to explore, not a page to scroll through. */
(function () {
  "use strict";

  const World = {
    scene: null, camera: null, renderer: null, clock: null,
    ready: false, mode: "world", travel: 0,
    lookTarget: null, focusPosition: null,
    pointer: null, raycaster: null, manualFocus: false,
    hovered: null, drag: null, yaw: 0, pitch: 0, projectWheelAccum: 0,
    watch: null, painting: null, returnStone: null,
    astrolabe: null, astrolabeRings: [],
    mirror: null, mirrorSurface: null, mirrorMaterial: null, mirrorPortalMaterial: null,
    mirrorReflectCamera: null, mirrorRenderTarget: null, mirrorTextureMatrix: null, portalCore: null,
    mirrorAboutScreen: null, mirrorContactNodes: [], mirrorPortalOpen: false, mirrorLastUpdate: 0,
    tableGroup: null, tableBaseX: 0, watchTableShift: 0,
    timelineDial: null, minuteHand: null,
    projection: null, projectModels: [],
    fogPlanes: [], floaters: [], dust: null,
    onInteract: null, timelineSlot: 12,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    cameraPath: [
      // 0 — opening view: far enough back that approaching the archive feels like travel.
      { position: [-2.6, 11.2, 23.5], target: [1.4, 3.2, -1] },
      // 1 — face the painting on its central pillar.
      { position: [-1.8, 8.25, -15.2], target: [-1.8, 5.9, -24.5] },
      // 2 — pass the neighbouring pillar beside the painting.
      { position: [5.1, 7.6, -17.4], target: [7.0, 5.6, -27.0] },
      // 3 — travel through the distant arch.
      { position: [15.6, 7.4, -38.8], target: [16.0, 5.7, -49.0] },
      // 4 — arrive at the floating platform and the astrolabe.
      { position: [19.1, 8.5, -49.8], target: [19.0, 6.25, -58.0] },
      // 5 — finish below the arch on its normal axis, looking directly into the tilted mirror.
      { position: [24.31, 6.57, -63.46], target: [19.0, 16.0, -86.0] }
    ]
  };

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const vec = (v) => new THREE.Vector3(v[0], v[1], v[2]);
  const event = (name, detail) => window.dispatchEvent(new CustomEvent("archive:" + name, { detail }));

  function mat(color, roughness = .9, metalness = .02, extra = {}) {
    return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  }

  function mesh(parent, geometry, material, position, rotation, scale) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(position[0], position[1], position[2]);
    if (rotation) object.rotation.set(rotation[0], rotation[1], rotation[2]);
    if (scale) object.scale.set(scale[0], scale[1], scale[2]);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }

  function addInteractable(group, action, radius) {
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 14, 12),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001, depthWrite: false })
    );
    hit.userData.interaction = action;
    hit.userData.isHitTarget = true;
    group.add(hit);
    return hit;
  }

  function stoneTexture() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const c = canvas.getContext("2d");
    c.fillStyle = "#77756d";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 19000; i++) {
      const value = Math.floor(rand(60, 190));
      const alpha = rand(.025, .2);
      c.fillStyle = "rgba(" + value + "," + value + "," + (value - 4) + "," + alpha + ")";
      const s = rand(.4, 3.2);
      c.fillRect(rand(0,512), rand(0,512), s * rand(1,4), s);
    }
    for (let i = 0; i < 140; i++) {
      c.strokeStyle = "rgba(24,25,24," + rand(.04,.2) + ")";
      c.lineWidth = rand(.4, 1.4);
      c.beginPath();
      let x = rand(0,512), y = rand(0,512);
      c.moveTo(x,y);
      for (let n=0;n<4;n++) { x += rand(-32,32); y += rand(-18,18); c.lineTo(x,y); }
      c.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 2);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function makeStarfield() {
    const count = window.innerWidth < 650 ? 1250 : 3000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i=0;i<count;i++) {
      const theta=rand(0,Math.PI*2), phi=Math.acos(rand(-1,1)), r=rand(95,230);
      positions[i*3]=r*Math.sin(phi)*Math.cos(theta);
      positions[i*3+1]=r*Math.cos(phi)*.78;
      positions[i*3+2]=r*Math.sin(phi)*Math.sin(theta)-58;
      const tint=rand(.65,1);
      colors[i*3]=tint; colors[i*3+1]=tint*rand(.94,1); colors[i*3+2]=tint*rand(.88,.98);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
    geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
    const stars=new THREE.Points(geometry,new THREE.PointsMaterial({
      size:.26, vertexColors:true, transparent:true, opacity:.78, sizeAttenuation:true, depthWrite:false
    }));
    World.scene.add(stars);
  }

  function fogMap() {
    const canvas=document.createElement("canvas"); canvas.width=512; canvas.height=256;
    const c=canvas.getContext("2d");
    c.clearRect(0,0,512,256);
    for(let i=0;i<62;i++){
      const x=rand(-40,552),y=rand(-20,276),r=rand(24,108);
      const g=c.createRadialGradient(x,y,2,x,y,r);
      g.addColorStop(0,"rgba(207,211,207,"+rand(.045,.15)+")");
      g.addColorStop(.48,"rgba(190,195,192,"+rand(.025,.07)+")");
      g.addColorStop(1,"rgba(171,178,178,0)");
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    }
    const texture=new THREE.CanvasTexture(canvas);
    texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
  }

  function makeFog() {
    World.scene.fog=new THREE.FogExp2(0x111417,.0085);
    const texture=fogMap();
    const layers=[
      [-24,3,-19,65,16,.46], [18,7,-29,76,20,.39], [-5,3,-39,86,22,.37],
      [28,8,-53,88,21,.34], [-28,9,-68,90,24,.3], [1,2,-80,105,26,.29],
      [-2,5,0,46,9,.12]
    ];
    layers.forEach(([x,y,z,w,h,opacity],i)=>{
      const material=new THREE.MeshBasicMaterial({
        map:texture,color:0xc2c5c1,transparent:true,opacity,depthWrite:false,side:THREE.DoubleSide
      });
      const plane=mesh(World.scene,new THREE.PlaneGeometry(w,h),material,[x,y,z],[0,rand(-.08,.08),0]);
      World.fogPlanes.push({plane,x,speed:rand(.035,.075),phase:rand(0,6),index:i});
    });
    // A broad, low fog bank hides the lower foundations as they recede.
    const bank=mesh(World.scene,new THREE.PlaneGeometry(180,65),
      new THREE.MeshBasicMaterial({color:0x7e8685,transparent:true,opacity:.055,depthWrite:false,side:THREE.DoubleSide}),
      [0,-3,-50],[-Math.PI/2.45,0,0]);
    World.fogPlanes.push({plane:bank,x:0,speed:.015,phase:0,index:9});
  }

  function column(parent,x,y,z,height,radius,material,tilt=0) {
    const g=new THREE.Group();g.position.set(x,y,z);g.rotation.z=tilt;parent.add(g);
    mesh(g,new THREE.CylinderGeometry(radius*1.25,radius*1.42,.48,10),material,[0,.24,0]);
    mesh(g,new THREE.CylinderGeometry(radius,radius*1.13,height-.65,12),material,[0,height/2,0]);
    mesh(g,new THREE.CylinderGeometry(radius*1.32,radius*1.15,.38,10),material,[0,height-.15,0]);
    for(let i=0;i<3;i++){
      const chip=mesh(g,new THREE.DodecahedronGeometry(radius*rand(.28,.55),0),material,
        [rand(-radius,radius),rand(.04,.28),rand(-radius,radius)],[rand(0,2),rand(0,2),rand(0,2)]);
      chip.scale.y=.52;
    }
    return g;
  }

  function arch(parent,x,y,z,scale,material,broken=false) {
    const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(scale);parent.add(g);
    const width=3.1;
    column(g,-width,0,0,7.4,.55,material);
    column(g,width,0,0,7.4,.55,material);
    const arc=mesh(g,new THREE.TorusGeometry(width,.5,9,44,broken?Math.PI*1.38:Math.PI),
      material,[0,7.45,0]);
    mesh(g,new THREE.BoxGeometry(7.5,.4,1.1),material,[0,7.1,0]);
    if(broken){
      for(let i=0;i<4;i++){
        mesh(g,new THREE.BoxGeometry(rand(.65,1.2),rand(.4,.85),1),
          material,[rand(-2.7,2.7),rand(9,10.6),rand(-.15,.15)],[0,0,rand(-.22,.22)]);
      }
    } else {
      mesh(g,new THREE.BoxGeometry(1.15,.7,1.2),material,[0,10.65,0]);
    }
    return g;
  }

  function bridge(parent,x,y,z,length,material,angle) {
    const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=angle;parent.add(g);
    const n=Math.floor(length/2.1);
    for(let i=0;i<n;i++){
      const b=mesh(g,new THREE.BoxGeometry(rand(1.75,2.3),.55,3.15),material,
        [i*2.05-length/2,rand(-.12,.12),rand(-.12,.12)],[rand(-.035,.035),rand(-.02,.02),rand(-.04,.04)]);
      b.scale.y=rand(.8,1.2);
    }
    mesh(g,new THREE.BoxGeometry(length*.78,.9,.45),material,[0,-.74,1.22],[0,0,.035]);
    return g;
  }

  function floatingIsland(parent,x,y,z,size,material,amplitude=.18) {
    const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);
    mesh(g,new THREE.IcosahedronGeometry(size,1),material,[0,0,0],[rand(0,2),rand(0,2),rand(0,2)],[1.35,.62,1]);
    mesh(g,new THREE.BoxGeometry(size*1.8,.55,size*1.5),material,[0,size*.42,0],[0,rand(-.2,.2),0]);
    for(let i=0;i<4;i++){
      mesh(g,new THREE.DodecahedronGeometry(rand(.35,.85),0),material,
        [rand(-size,size),-size*.55-rand(0,.5),rand(-size,size)],[rand(0,2),rand(0,2),rand(0,2)],[.8,1.6,.8]);
    }
    World.floaters.push({object:g,y,amplitude,phase:rand(0,6),spin:rand(-.002,.002)});
    return g;
  }

  function makeArchitecture() {
    const stone=mat(0x363a3b,.96,.025);
    const shadow=mat(0x242a2d,.98,.015);
    const worn=mat(0x4b4c46,.94,.035);
    const pale=mat(0x55564f,.96,.025);
    // An immense, offset gate frames the sightline without making a centred doorway.
    const gate=arch(World.scene,-13,-1,-35,1.7,stone,true);gate.rotation.y=-.16;
    const distantGate=arch(World.scene,16,0,-49,1.15,shadow,false);distantGate.rotation.y=.21;
    // An irregular procession of columns at different elevations and depths.
    [
      [-25,-1,-22,18,.95,shadow,-.025],[-19,-1,-30,14,.72,stone,.02],
      [-3,-2,-31,22,.72,pale,-.018],[7,-1,-27,12,.6,shadow,.03],
      [24,-2,-28,17,1.0,stone,-.03],[28,-2,-46,13,.68,shadow,.025],
      [-29,-1,-50,15,.75,pale,-.02],[-13,-2,-62,18,.8,stone,.018],
      [8,-2,-66,16,.9,shadow,-.02],[29,-1,-74,20,.85,pale,.025],
      [-37,-2,-83,24,.92,shadow,.01],[13,-2,-92,18,.7,stone,-.03]
    ].forEach(c=>column(World.scene,c[0],c[1],c[2],c[3],c[4],c[5],c[6]));
    bridge(World.scene,-12,5,-45,18,shadow,-.3);
    bridge(World.scene,19,4,-58,14,stone,.27);
    bridge(World.scene,-1,-1,-80,23,shadow,.14);
    // Broken stair terraces and fallen lintels create silhouettes at mid distance.
    for(let i=0;i<6;i++){
      const x=-23+i*8.2,z=-48-rand(-4,5);
      const step=mesh(World.scene,new THREE.BoxGeometry(rand(5,8),.65,rand(3,5)),i%2?stone:shadow,
        [x,rand(-.2,2),z],[rand(-.02,.02),rand(-.15,.15),rand(-.04,.04)]);
      step.scale.y=rand(.8,1.8);
    }
    const ring=mesh(World.scene,new THREE.TorusGeometry(11,.52,12,96),worn,[19,16,-86],[.42,.16,.17]);
    ring.rotation.z=.18;
    // Broken ring segments, visually interrupted by drifting fog.
    for(let i=0;i<4;i++){
      const a=.25+i*1.6;
      const seg=mesh(World.scene,new THREE.TorusGeometry(11,.28,8,20,.8),pale,
        [19,16,-86],[.42,.16,a]);
      seg.rotation.z=.18;
    }
    floatingIsland(World.scene,-28,15,-30,3.8,shadow,.22);
    floatingIsland(World.scene,20,19,-42,4.1,stone,.17);
    floatingIsland(World.scene,-5,24,-63,3.25,pale,.13);
    floatingIsland(World.scene,33,12,-56,2.8,shadow,.11);
    floatingIsland(World.scene,-33,9,-88,4.5,stone,.12);
    // An enormous, almost eclipsed moon/structure beyond the furthest ruins.
    const moon=mesh(World.scene,new THREE.SphereGeometry(15,48,36),
      new THREE.MeshStandardMaterial({color:0x303638,roughness:1,emissive:0x101719,emissiveIntensity:.28}),
      [-2,20,-120],[0,0,0],[1,1,.28]);
    const halo=mesh(World.scene,new THREE.TorusGeometry(17,.075,6,110),
      new THREE.MeshBasicMaterial({color:0x9aa09a,transparent:true,opacity:.2}),
      [-2,20,-118],[.5,.1,.22]);
    // Small, non-uniform floating debris is clustered around architecture.
    for(let i=0;i<38;i++){
      const s=rand(.18,.72);
      const shard=mesh(World.scene,new THREE.DodecahedronGeometry(s,0),i%3?shadow:stone,
        [rand(-38,38),rand(-3,23),rand(-99,-19)],[rand(0,3),rand(0,3),rand(0,3)],[1.2,.55,.9]);
      if(i%3===0)World.floaters.push({object:shard,y:shard.position.y,amplitude:.08,phase:rand(0,6),spin:rand(-.001,.001)});
    }
  }

  function makeStoneTable() {
    const group=new THREE.Group();group.position.set(0,0,7.2);World.scene.add(group);
    World.tableGroup=group;World.tableBaseX=group.position.x;
    const texture=stoneTexture();
    const stone=new THREE.MeshStandardMaterial({map:texture,color:0xaaa69b,roughness:.98,metalness:.01});
    const dark=mat(0x292b2b,.98,.015);
    const edge=mat(0x41413b,.96,.02);
    // An irregular, bevelled slab instead of a primitive rectangular table top.
    const shape=new THREE.Shape();
    shape.moveTo(-5.75,-2.65);shape.lineTo(-5.3,-2.9);shape.lineTo(5.35,-2.83);
    shape.lineTo(5.8,-2.43);shape.lineTo(5.68,2.48);shape.lineTo(5.15,2.82);
    shape.lineTo(-5.3,2.76);shape.lineTo(-5.72,2.41);shape.closePath();
    const geometry=new THREE.ExtrudeGeometry(shape,{depth:.65,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.13,bevelThickness:.1,curveSegments:4});
    const slab=mesh(group,geometry,stone,[0,2.45,0],[-Math.PI/2,0,0]);
    slab.geometry.computeVertexNormals();
    // The top plane is at y=3.20 after the extrusion and bevel.
    const topY=3.2;
    // Heavy supports with chipped feet and recessed stone bands.
    for(const x of [-4.55,4.55]){
      for(const z of [-1.85,1.85]){
        mesh(group,new THREE.BoxGeometry(1.15,2.3,1.15),stone,[x,1.15,z],[rand(-.02,.02),rand(-.035,.035),rand(-.025,.025)]);
        mesh(group,new THREE.BoxGeometry(1.48,.27,1.48),dark,[x,.15,z]);
        mesh(group,new THREE.BoxGeometry(1.25,.18,1.25),edge,[x,2.34,z]);
      }
    }
    // Fine worn fractures and chips on the surface.
    const crackMat=mat(0x272926,1,0);
    const crack=(x,z,len,ang)=>{
      const pts=[new THREE.Vector3(0,0,0)];
      let px=0,pz=0;
      for(let i=0;i<5;i++){px+=len/5;pz+=rand(-.1,.1);pts.push(new THREE.Vector3(px,0,pz));}
      const path=new THREE.CatmullRomCurve3(pts);
      const line=new THREE.Mesh(new THREE.TubeGeometry(path,18,.014,4,false),crackMat);
      line.position.set(x,topY+.015,z);line.rotation.y=ang;group.add(line);
    };
    crack(-3.8,-1.9,2.3,.25);crack(1.2,.4,1.8,-.45);crack(-.6,2.1,1.5,.3);
    for(let i=0;i<25;i++){
      const s=rand(.045,.18);
      mesh(group,new THREE.DodecahedronGeometry(s,0),i%2?dark:edge,
        [rand(-5.45,5.45),topY+.02,rand(-2.55,2.55)],[rand(0,3),rand(0,3),rand(0,3)],[1.4,.3,.9]);
    }
    const brass=mat(0xa58b5f,.36,.72);
    const watch=makeWatch(group,[-1.85,topY+.09,-.05],brass,dark);
    const back=makeReturnStone(group,[4.75,topY+.1,1.45],stone,brass);
    World.watch=watch;World.returnStone=back;
    World.tableTopY=topY;World.tablePosition=group.position.clone();
  }

  function makeWatch(parent,position,brass,dark) {
    const root=new THREE.Group();root.position.set(...position);root.rotation.x=-Math.PI/2;
    root.rotation.z=-.08;parent.add(root);
    const bodyGeo=new THREE.CylinderGeometry(.88,.88,.22,64);bodyGeo.rotateX(Math.PI/2);
    mesh(root,bodyGeo,dark,[0,0,-.01]);
    const bottom=new THREE.CylinderGeometry(.9,.9,.045,64);bottom.rotateX(Math.PI/2);
    mesh(root,bottom,brass,[0,0,-.13]);
    const bezel=mesh(root,new THREE.TorusGeometry(.84,.075,12,64),brass,[0,0,.105]);
    const face=mesh(root,new THREE.CircleGeometry(.79,64),new THREE.MeshStandardMaterial({color:0x262725,roughness:.42,metalness:.22}),[0,0,.12]);
    // Inner chapter ring and minute hash marks rotate as a single assembly.
    const dial=new THREE.Group();dial.position.z=.132;root.add(dial);
    const ring=mesh(dial,new THREE.TorusGeometry(.72,.009,4,64),mat(0xb99c6b,.45,.45),[0,0,0]);
    for(let i=0;i<60;i++){
      const a=i*Math.PI/30;
      const major=i%5===0;
      const r=major?.66:.69;
      const tick=mesh(dial,new THREE.BoxGeometry(major?.025:.012,major?.09:.045,.008),
        mat(major?0xc4ac7b:0x82765f,.65,.25),
        [Math.sin(a)*r,Math.cos(a)*r, .004],[0,0,-a]);
    }
    const roman=["XII","I","II","III","IV","V","VI","VII","VIII","IX","X","XI"];
    const canvas=document.createElement("canvas");canvas.width=canvas.height=512;
    const c=canvas.getContext("2d");c.clearRect(0,0,512,512);
    c.textAlign="center";c.textBaseline="middle";c.fillStyle="#c7b38a";c.font="26px Georgia";
    roman.forEach((n,i)=>{const a=i*Math.PI/6; c.fillText(n,256+Math.sin(a)*177,256-Math.cos(a)*177);});
    const numerals=new THREE.CanvasTexture(canvas);numerals.colorSpace=THREE.SRGBColorSpace;
    const numbers=mesh(dial,new THREE.PlaneGeometry(1.42,1.42),
      new THREE.MeshBasicMaterial({map:numerals,transparent:true,depthWrite:false}),[0,0,.008]);
    // The hour hand is part of the rotating dial.
    const hourPivot=new THREE.Group();dial.add(hourPivot);
    mesh(hourPivot,new THREE.BoxGeometry(.045,.34,.018),mat(0xc9b58b,.3,.65),[0,.16,.02]);
    mesh(hourPivot,new THREE.ConeGeometry(.055,.12,8),brass,[0,.39,.02],[0,0,0]);
    // The minute hand is independent: the dial rotates beneath it.
    const minutePivot=new THREE.Group();root.add(minutePivot);
    // Keep the fixed minute hand aimed to the right (3 o'clock).
    minutePivot.rotation.z=-Math.PI/2;
    mesh(minutePivot,new THREE.BoxGeometry(.025,.56,.018),mat(0xe4d7b5,.28,.75),[0,.28,.155]);
    mesh(minutePivot,new THREE.SphereGeometry(.055,12,12),brass,[0,0,.17]);
    mesh(root,new THREE.CylinderGeometry(.1,.1,.18,24),brass,[0,0,.19]);
    const crown=mesh(root,new THREE.CylinderGeometry(.14,.14,.24,16),brass,[0,.99,0],[Math.PI/2,0,0]);
    mesh(root,new THREE.TorusGeometry(.18,.035,8,24),brass,[0,1.12,0],[Math.PI/2,0,0]);
    // A short chain curls beside the crown.
    const chainCurve=new THREE.CatmullRomCurve3([
      new THREE.Vector3(0,1.12,.05),new THREE.Vector3(.3,1.25,.1),new THREE.Vector3(.55,1.12,.1),new THREE.Vector3(.63,.82,.08)
    ]);
    root.add(new THREE.Mesh(new THREE.TubeGeometry(chainCurve,28,.024,6,false),brass));
    addInteractable(root,"watch",1.15);
    root.userData.interaction="watch";
    World.timelineDial=dial;World.minuteHand=minutePivot;
    return root;
  }

  function paintingTexture() {
    const canvas=document.createElement("canvas");canvas.width=768;canvas.height=512;
    const c=canvas.getContext("2d");
    const sky=c.createLinearGradient(0,0,0,512);
    sky.addColorStop(0,"#252b2d");sky.addColorStop(.52,"#59615e");sky.addColorStop(1,"#262b29");
    c.fillStyle=sky;c.fillRect(0,0,768,512);
    const haze=c.createRadialGradient(390,245,10,390,245,330);
    haze.addColorStop(0,"rgba(202,193,164,.42)");haze.addColorStop(1,"rgba(202,193,164,0)");
    c.fillStyle=haze;c.fillRect(0,0,768,512);
    for(let i=0;i<34;i++){const x=rand(-60,820),y=rand(35,220),rx=rand(35,125),ry=rand(14,43);c.fillStyle="rgba(28,33,34,"+rand(.035,.13)+")";c.beginPath();c.ellipse(x,y,rx,ry,rand(-.2,.2),0,Math.PI*2);c.fill();}
    c.fillStyle="rgba(21,26,27,.66)";c.beginPath();c.moveTo(0,360);c.lineTo(70,315);c.lineTo(115,332);c.lineTo(178,275);c.lineTo(222,319);c.lineTo(290,294);c.lineTo(344,337);c.lineTo(420,286);c.lineTo(488,327);c.lineTo(556,280);c.lineTo(620,323);c.lineTo(690,290);c.lineTo(768,345);c.lineTo(768,512);c.lineTo(0,512);c.closePath();c.fill();
    c.strokeStyle="rgba(183,174,146,.28)";c.lineWidth=5;c.beginPath();c.moveTo(0,392);c.quadraticCurveTo(360,338,768,387);c.stroke();
    c.strokeStyle="rgba(205,190,151,.42)";c.lineWidth=3;c.beginPath();c.moveTo(372,326);c.lineTo(372,185);c.lineTo(400,154);c.lineTo(430,185);c.lineTo(430,323);c.stroke();c.beginPath();c.moveTo(355,205);c.quadraticCurveTo(400,120,448,205);c.stroke();
    for(let i=0;i<95;i++){c.strokeStyle="rgba(218,211,190,"+rand(.025,.12)+")";c.lineWidth=rand(1,3);c.beginPath();const x=rand(0,768),y=rand(130,500);c.moveTo(x,y);c.lineTo(x+rand(-22,22),y+rand(5,32));c.stroke();}
    const vignette=c.createRadialGradient(384,256,145,384,256,460);vignette.addColorStop(0,"rgba(0,0,0,0)");vignette.addColorStop(1,"rgba(0,0,0,.48)");c.fillStyle=vignette;c.fillRect(0,0,768,512);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;return texture;
  }

  function makePaintingPillar() {
    const root=new THREE.Group();root.position.set(-1.8,0,-24.5);World.scene.add(root);
    const stone=mat(0x494a45,.98,.015),dark=mat(0x252827,.92,.04),brass=mat(0xa68e65,.5,.48);
    mesh(root,new THREE.BoxGeometry(5.55,11.8,1.7),stone,[0,5.9,0]);
    mesh(root,new THREE.BoxGeometry(6.05,.62,2.15),dark,[0,.32,0]);
    mesh(root,new THREE.BoxGeometry(5.8,.22,1.98),brass,[0,.68,0]);
    mesh(root,new THREE.BoxGeometry(5.9,.48,2.08),dark,[0,11.62,0]);
    mesh(root,new THREE.BoxGeometry(6.25,.22,2.28),stone,[0,11.94,0]);
    const faceZ=.91;
    mesh(root,new THREE.BoxGeometry(4.35,3.38,.24),dark,[0,5.9,faceZ]);
    mesh(root,new THREE.BoxGeometry(4.12,3.16,.10),brass,[0,5.9,faceZ+.16]);
    mesh(root,new THREE.PlaneGeometry(3.82,2.88),new THREE.MeshBasicMaterial({map:paintingTexture(),side:THREE.DoubleSide}),[0,5.9,faceZ+.225]);
    for(const x of [-1.99,1.99])mesh(root,new THREE.BoxGeometry(.055,2.98,.07),brass,[x,5.9,faceZ+.29]);
    for(const y of [4.42,7.38])mesh(root,new THREE.BoxGeometry(4.02,.055,.07),brass,[0,y,faceZ+.29]);
    // The information tab is a physical plaque attached beneath the painting.
    mesh(root,new THREE.BoxGeometry(3.55,.72,.16),dark,[0,3.72,faceZ]);
    mesh(root,new THREE.BoxGeometry(3.38,.55,.055),brass,[0,3.72,faceZ+.11]);
    const label=document.createElement("canvas");label.width=768;label.height=128;const ctx=label.getContext("2d");
    ctx.fillStyle="#bda982";ctx.font="500 29px Georgia";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("THE PROJECT ARCHIVE",384,43);
    ctx.fillStyle="#77766b";ctx.font="18px monospace";ctx.fillText("SELECT THE PAINTING TO EXPLORE",384,91);
    const labelTexture=new THREE.CanvasTexture(label);labelTexture.colorSpace=THREE.SRGBColorSpace;
    mesh(root,new THREE.PlaneGeometry(3.18,.52),new THREE.MeshBasicMaterial({map:labelTexture,transparent:true,side:THREE.DoubleSide}),[0,3.72,faceZ+.15]);
    const hit=addInteractable(root,"painting",2.05);hit.position.set(0,5.9,faceZ+.35);
    World.painting=root;return root;
  }

  function makeAstrolabeTable() {
    // The instrument table rests on the floating stone span to the right/back of the painting pillar.
    // This is the platform highlighted in the layout reference.
    const group=new THREE.Group();
    group.position.set(19,4.34,-58);
    group.rotation.y=.27;
    World.scene.add(group);
    World.astrolabe=group;

    const stone=mat(0x41423e,.97,.025);
    const dark=mat(0x202526,.91,.12);
    const brass=mat(0xb49a6b,.38,.78);
    const pale=mat(0xd0bd91,.32,.68);

    mesh(group,new THREE.CylinderGeometry(1.02,1.2,.34,12),stone,[0,.2,0]);
    mesh(group,new THREE.CylinderGeometry(.68,.82,1.12,12),stone,[0,.92,0]);
    mesh(group,new THREE.CylinderGeometry(.91,.86,.2,16),dark,[0,1.51,0]);
    mesh(group,new THREE.CylinderGeometry(1.96,1.82,.34,20),stone,[0,1.76,0]);
    mesh(group,new THREE.CylinderGeometry(1.78,1.78,.025,48),dark,[0,1.943,0]);
    mesh(group,new THREE.TorusGeometry(1.87,.035,8,64),brass,[0,1.94,0],[Math.PI/2,0,0]);

    // Three tapered supports make the round stone top read as a real table.
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3;
      const x=Math.sin(a)*1.2,z=Math.cos(a)*1.2;
      mesh(group,new THREE.CylinderGeometry(.12,.18,1.12,8),stone,
        [x,.78,z],[Math.cos(a)*.14,0,-Math.sin(a)*.14]);
      mesh(group,new THREE.CylinderGeometry(.22,.24,.13,8),dark,[x,.16,z]);
    }

    // Engraved degree marks around the astrolabe's outer scale.
    for(let i=0;i<36;i++){
      const a=i*Math.PI*2/36,major=i%3===0;
      const r=major?1.57:1.63;
      mesh(group,new THREE.BoxGeometry(major?.035:.018,.018,major?.16:.09),brass,
        [Math.sin(a)*r,1.965,Math.cos(a)*r],[0,a,0]);
    }

    const centreY=2.58;
    const ringA=new THREE.Group();ringA.position.set(0,centreY,0);group.add(ringA);
    mesh(ringA,new THREE.TorusGeometry(.91,.045,10,64),brass,[0,0,0]);
    ringA.rotation.z=.22;
    const ringB=new THREE.Group();ringB.position.set(0,centreY,0);group.add(ringB);
    mesh(ringB,new THREE.TorusGeometry(.76,.035,9,64),pale,[0,0,0]);
    ringB.rotation.set(.16,Math.PI/2,.48);
    const ringC=new THREE.Group();ringC.position.set(0,centreY,0);group.add(ringC);
    mesh(ringC,new THREE.TorusGeometry(.58,.03,8,56),brass,[0,0,0]);
    ringC.rotation.set(Math.PI/2,.18,-.28);
    World.astrolabeRings=[ringA,ringB,ringC];

    mesh(group,new THREE.SphereGeometry(.2,20,16),pale,[0,centreY,.04]);
    mesh(group,new THREE.ConeGeometry(.105,.42,8),brass,[0,centreY+.37,.02]);
    mesh(group,new THREE.TorusGeometry(.28,.018,6,32),pale,[0,centreY,0],[Math.PI/2,0,0]);

    const plaque=document.createElement("canvas");plaque.width=512;plaque.height=128;
    const ctx=plaque.getContext("2d");
    ctx.fillStyle="#d0bd91";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="500 30px Georgia";ctx.fillText("THE CELESTIAL INDEX",256,43);
    ctx.fillStyle="#8d8879";ctx.font="18px monospace";ctx.fillText("SKILLS / TOOLS / SYSTEMS",256,91);
    const texture=new THREE.CanvasTexture(plaque);texture.colorSpace=THREE.SRGBColorSpace;
    mesh(group,new THREE.PlaneGeometry(2.5,.48),
      new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide}),
      [0,1.3,1.05]);

    const hit=addInteractable(group,"astrolabe",2.15);
    hit.position.set(0,2.42,0);
  }

  function portalTexture() {
    const canvas=document.createElement("canvas");canvas.width=canvas.height=1024;
    const c=canvas.getContext("2d");
    const bg=c.createRadialGradient(512,512,20,512,512,560);
    bg.addColorStop(0,"rgba(189,198,180,.88)");
    bg.addColorStop(.28,"rgba(95,137,132,.72)");
    bg.addColorStop(.62,"rgba(33,57,62,.92)");
    bg.addColorStop(1,"rgba(5,11,16,1)");
    c.fillStyle=bg;c.fillRect(0,0,1024,1024);
    const core=c.createRadialGradient(512,512,8,512,512,430);
    core.addColorStop(0,"rgba(232,218,180,.22)");
    core.addColorStop(.42,"rgba(126,164,153,.12)");
    core.addColorStop(1,"rgba(126,164,153,0)");
    c.fillStyle=core;c.fillRect(0,0,1024,1024);
    for(let i=0;i<48;i++){
      const radius=rand(90,485);
      c.beginPath();
      c.ellipse(512,512,radius,rand(95,390),rand(-.2,.2),rand(0,Math.PI),rand(Math.PI,Math.PI*2));
      c.strokeStyle="rgba(207,215,192,"+rand(.025,.1)+")";
      c.lineWidth=rand(1,4);c.stroke();
    }
    for(let i=0;i<180;i++){
      c.beginPath();c.arc(rand(40,984),rand(40,984),rand(.7,2.8),0,Math.PI*2);
      c.fillStyle="rgba(235,224,191,"+rand(.12,.62)+")";c.fill();
    }
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
  }

  function makeAboutScreenTexture() {
    const canvas=document.createElement("canvas");canvas.width=768;canvas.height=1024;
    const c=canvas.getContext("2d");
    // Pre-flip the artwork: the mirror's physical left/right reversal then makes it readable.
    c.translate(canvas.width,0);
    c.scale(-1,1);
    const bg=c.createLinearGradient(0,0,768,1024);
    bg.addColorStop(0,"#192123");bg.addColorStop(.55,"#101719");bg.addColorStop(1,"#090e11");
    c.fillStyle=bg;c.fillRect(0,0,768,1024);
    const glow=c.createRadialGradient(600,250,20,600,250,550);
    glow.addColorStop(0,"rgba(157,171,151,.15)");glow.addColorStop(1,"rgba(157,171,151,0)");
    c.fillStyle=glow;c.fillRect(0,0,768,1024);
    c.strokeStyle="rgba(196,170,119,.62)";c.lineWidth=3;c.strokeRect(28,28,712,968);
    c.strokeStyle="rgba(196,170,119,.2)";c.lineWidth=1;c.strokeRect(43,43,682,938);
    c.textAlign="left";c.textBaseline="alphabetic";
    c.fillStyle="#b99d6d";c.font="500 21px monospace";c.fillText("THE GREY ARCHIVE  /  A RECORD",72,112);
    c.fillStyle="#e7e1d4";c.font="500 57px Georgia";c.fillText("Divyanshu",72,225);
    c.fillText("Gumasta",72,294);
    c.fillStyle="#c6b184";c.font="22px monospace";c.fillText("SOFTWARE DEVELOPER  ·  AI / ML",72,355);
    c.strokeStyle="rgba(196,170,119,.46)";c.beginPath();c.moveTo(72,398);c.lineTo(696,398);c.stroke();

    const identity=window.ARCHIVE_DATA.identity;
    const paragraphs=identity.about||[
      "Computer Science & Technology student exploring software development and applied AI / ML.",
      "I learn by building practical tools, testing ideas, and turning working prototypes into useful software."
    ];
    const wrap=(text,x,y,maxWidth,lineHeight)=>{
      const words=text.split(/\s+/);let line="";
      for(const word of words){
        const test=line?line+" "+word:word;
        if(c.measureText(test).width>maxWidth&&line){c.fillText(line,x,y);line=word;y+=lineHeight;}
        else line=test;
      }
      if(line)c.fillText(line,x,y);
      return y+lineHeight*1.6;
    };
    c.fillStyle="#d7d5cb";c.font="24px Georgia";
    let y=470;
    paragraphs.forEach(paragraph=>{y=wrap(paragraph,72,y,616,39);});
    y+=18;
    c.fillStyle="#b99d6d";c.font="19px monospace";c.fillText("BUILT BY MAKING. REFINED BY TESTING.",72,y);
    c.fillStyle="rgba(222,216,203,.48)";c.font="17px monospace";
    c.fillText("NO BODY. JUST A RECORD OF THE ONE WHO MADE IT.",72,925);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
  }

  function makeContactLabel(label) {
    const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;
    const c=canvas.getContext("2d");
    c.clearRect(0,0,512,128);
    c.fillStyle="#e0d3b6";c.font="500 37px monospace";c.textAlign="center";c.textBaseline="middle";
    c.fillText(label,256,64);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
  }

  function makeMirrorPortal() {
    // The large floating ring in the right/back ruins is the mirror's frame.
    const group=new THREE.Group();
    group.position.set(19,16,-86);
    group.rotation.set(.42,.16,.17);
    World.scene.add(group);
    World.mirror=group;

    const frameMat=mat(0x6f7168,.38,.72,{emissive:0x252921,emissiveIntensity:.18});

    // A planar reflection preserves geometry and text perspective; a cube map does not.
    const resolution=window.innerWidth<700?768:1280;
    const target=new THREE.WebGLRenderTarget(resolution,resolution,{
      minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,
      format:THREE.RGBAFormat,depthBuffer:true,stencilBuffer:false
    });
    target.texture.generateMipmaps=false;
    World.mirrorRenderTarget=target;

    const reflectCamera=new THREE.PerspectiveCamera(47,1,.1,280);
    World.mirrorReflectCamera=reflectCamera;
    const textureMatrix=new THREE.Matrix4();
    World.mirrorTextureMatrix=textureMatrix;

    const mirrorMaterial=new THREE.ShaderMaterial({
      uniforms:{
        tDiffuse:{value:target.texture},
        textureMatrix:{value:textureMatrix},
        tint:{value:new THREE.Color(0x9ca9a2)}
      },
      vertexShader:`
        uniform mat4 textureMatrix;
        varying vec4 vMirrorUv;
        void main() {
          vMirrorUv = textureMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader:`
        uniform sampler2D tDiffuse;
        uniform vec3 tint;
        varying vec4 vMirrorUv;
        void main() {
          vec4 reflected = texture2DProj(tDiffuse, vMirrorUv);
          vec3 colour = mix(reflected.rgb, tint, 0.055);
          gl_FragColor = vec4(colour, 1.0);
        }
      `,
      side:THREE.DoubleSide,
      depthWrite:true,
      depthTest:true,
      toneMapped:false
    });
    World.mirrorMaterial=mirrorMaterial;

    const mirror=mesh(group,new THREE.CircleGeometry(10.35,128),mirrorMaterial,[0,0,.055]);
    mirror.userData.interaction="mirror";
    World.mirrorSurface=mirror;

    World.mirrorPortalMaterial=new THREE.MeshBasicMaterial({
      map:portalTexture(),transparent:true,opacity:.94,side:THREE.DoubleSide,
      depthWrite:false,blending:THREE.AdditiveBlending
    });
    const portalCore=mesh(group,new THREE.TorusGeometry(7.4,.045,8,112),
      new THREE.MeshBasicMaterial({color:0xb8c7b6,transparent:true,opacity:.72}),
      [0,0,.16]);
    portalCore.visible=false;
    World.portalCore=portalCore;

    // Contact destinations appear inside the mirror only after the surface is clicked.
    const destinations=[
      {key:"github",label:"GITHUB",x:-4.15,color:0xaebdb5},
      {key:"linkedin",label:"LINKEDIN",x:0,color:0xc6ad7e},
      {key:"email",label:"EMAIL",x:4.15,color:0xb2b9ad}
    ];
    World.mirrorContactNodes=[];
    destinations.forEach(destination=>{
      const node=new THREE.Group();
      node.position.set(destination.x,-6.25,.34);
      group.add(node);
      node.userData.interaction="contact-"+destination.key;
      const nodeMat=new THREE.MeshBasicMaterial({color:destination.color,transparent:true,opacity:.9});
      mesh(node,new THREE.TorusGeometry(.68,.055,8,48),nodeMat,[0,0,0]);
      mesh(node,new THREE.SphereGeometry(.27,20,16),
        new THREE.MeshBasicMaterial({color:destination.color,transparent:true,opacity:.82}),
        [0,0,.035]);
      mesh(node,new THREE.PlaneGeometry(2.55,.62),
        new THREE.MeshBasicMaterial({map:makeContactLabel(destination.label),transparent:true,
          depthWrite:false,side:THREE.DoubleSide}),[0,-1.02,.05]);
      const hit=addInteractable(node,"contact-"+destination.key,.98);
      hit.position.set(0,0,.02);
      node.visible=false;
      World.mirrorContactNodes.push(node);
    });

    // The About display is the first-person traveller: it stays behind the camera,
    // invisible to the visitor directly, and can only be seen in the mirror.
    const screen=new THREE.Group();
    const screenStone=mat(0x353b38,.82,.16);
    mesh(screen,new THREE.BoxGeometry(5.35,7.65,.34),screenStone,[0,0,0]);
    mesh(screen,new THREE.BoxGeometry(5.55,7.85,.16),frameMat,[0,0,-.1]);
    mesh(screen,new THREE.PlaneGeometry(5.05,7.35),
      new THREE.MeshBasicMaterial({map:makeAboutScreenTexture(),side:THREE.FrontSide}),[0,0,.19]);
    for(const x of [-2.75,2.75]){
      mesh(screen,new THREE.BoxGeometry(.09,8.05,.22),frameMat,[x,0,.12]);
      mesh(screen,new THREE.SphereGeometry(.11,12,10),mat(0xb79a68,.35,.75),[x,3.95,.12]);
      mesh(screen,new THREE.SphereGeometry(.11,12,10),mat(0xb79a68,.35,.75),[x,-3.95,.12]);
    }
    mesh(screen,new THREE.BoxGeometry(5.7,.1,.24),frameMat,[0,4.02,.1]);
    mesh(screen,new THREE.BoxGeometry(5.7,.1,.24),frameMat,[0,-4.02,.1]);
    screen.scale.setScalar(3.98);
    World.scene.add(screen);
    World.mirrorAboutScreen=screen;
    World.mirrorPortalOpen=false;
  }

  function setMirrorPortal(open) {
    if(!World.mirrorSurface)return;
    World.mirrorPortalOpen=open;
    World.mirrorSurface.material=open?World.mirrorPortalMaterial:World.mirrorMaterial;
    World.mirrorSurface.material.needsUpdate=true;
    if(World.portalCore)World.portalCore.visible=open;
    World.mirrorContactNodes.forEach(node=>{node.visible=open;});
    event("mirror-portal",{open});
  }

  function makeReturnStone(parent,position,stone,brass) {
    const group=new THREE.Group();group.position.set(...position);parent.add(group);
    mesh(group,new THREE.CylinderGeometry(.48,.56,.18,8),stone,[0,0,0]);
    mesh(group,new THREE.TorusGeometry(.32,.024,6,28),brass,[0,.11,0]);
    // An engraved chevron resembling a physical return mark.
    const pts=[new THREE.Vector3(.13,.13,.18),new THREE.Vector3(-.08,.13,0),new THREE.Vector3(.13,.13,-.18)];
    const arrow=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),16,.025,5,false),brass);
    group.add(arrow);
    addInteractable(group,"return",.62);
    return group;
  }

  function makeDust() {
    const count=window.innerWidth<650?430:850;
    const positions=new Float32Array(count*3);
    for(let i=0;i<count;i++){
      positions[i*3]=rand(-32,32);positions[i*3+1]=rand(-2,22);positions[i*3+2]=rand(-108,19);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
    World.dust=new THREE.Points(geometry,new THREE.PointsMaterial({
      color:0xc3b89e,size:.075,transparent:true,opacity:.48,sizeAttenuation:true,depthWrite:false
    }));
    World.scene.add(World.dust);
  }

  function dioramaMaterial(color,opacity=.78) {
    return new THREE.MeshStandardMaterial({color,roughness:.65,metalness:.18,transparent:opacity<1,opacity,emissive:color,emissiveIntensity:.12,wireframe:false});
  }

  function addCylinderModel(parent,x,y,z,color=0xb7b6ad) {
    const m=dioramaMaterial(color,.9);
    mesh(parent,new THREE.CylinderGeometry(.16,.2,.78,16),m,[x,y+.42,z]);
    mesh(parent,new THREE.SphereGeometry(.17,16,12),m,[x,y+.82,z],[0,0,0],[1,.48,1]);
    mesh(parent,new THREE.CylinderGeometry(.065,.065,.12,12),m,[x,y+.99,z]);
    mesh(parent,new THREE.TorusGeometry(.17,.018,5,16),dioramaMaterial(0x8d8c84),[x,y+.15,z],[Math.PI/2,0,0]);
  }

  function makeHologramStage() {
    // The project miniature is revealed inside the painting, like a moving relief.
    const root=new THREE.Group();root.position.set(0,4.72,1.82);root.scale.setScalar(.56);root.visible=false;
    World.painting.add(root);World.projection=root;
    const baseMat=dioramaMaterial(0x657a7b,.52);
    mesh(root,new THREE.CylinderGeometry(2.15,2.28,.08,64),baseMat,[0,0,0]);
    mesh(root,new THREE.TorusGeometry(2.18,.025,6,64),dioramaMaterial(0xb9a47a,.78),[0,.06,0]);
    const core=mesh(root,new THREE.TorusGeometry(1.78,.012,5,80),dioramaMaterial(0x99a5a1,.42),[0,.11,0]);core.rotation.x=Math.PI/2;
    World.projectBase=root;setDiorama("rain");
  }

  function clearDiorama() {
    World.projectModels.forEach(obj=>{
      World.projection.remove(obj);
      obj.traverse(child=>{
        if(child.geometry)child.geometry.dispose();
        if(child.material){
          const materials=Array.isArray(child.material)?child.material:[child.material];
          materials.forEach(m=>{if(m.map)m.map.dispose();m.dispose();});
        }
      });
    });
    World.projectModels=[];
  }

  function addProjectGroup() {
    const g=new THREE.Group();World.projection.add(g);World.projectModels.push(g);return g;
  }

  function setDiorama(kind) {
    if(!World.projection)return;
    clearDiorama();
    const island=addProjectGroup();
    const soil=dioramaMaterial(0x565a51,.9);
    const pale=dioramaMaterial(0xb7b7a7,.8);
    const metal=dioramaMaterial(0x879293,.78);
    const gold=dioramaMaterial(0xb69b69,.86);
    const accent=dioramaMaterial(0x7d9997,.63);
    // A low-poly floating island supports each miniature landscape.
    mesh(island,new THREE.CylinderGeometry(1.55,1.23,.25,9),soil,[0,.15,0],[0,.15,0]);
    if(kind==="rain"){
      const hill=mesh(island,new THREE.SphereGeometry(1,16,12),dioramaMaterial(0x697468,.86),[0,.48,0],[0,0,0],[1.35,.35,1]);
      for(let row=0;row<6;row++){
        for(let col=0;col<7;col++){
          mesh(island,new THREE.BoxGeometry(.045,.025,.25),dioramaMaterial(0x9b9c83,.75),
            [-.92+col*.29,.43,-.72+row*.26],[0,rand(-.08,.08),0]);
        }
      }
      const cloud=dioramaMaterial(0xaeb8b5,.74);
      for(let i=0;i<6;i++)mesh(island,new THREE.SphereGeometry(.24,12,10),cloud,
        [rand(-.55,.55),1.35+rand(-.08,.12),rand(-.35,.35)],[0,0,0],[1.25,.58,.82]);
      const rainMat=new THREE.MeshBasicMaterial({color:0x9caeae,transparent:true,opacity:.48});
      for(let i=0;i<20;i++)mesh(island,new THREE.CylinderGeometry(.009,.009,rand(.18,.38),5),rainMat,
        [rand(-1.1,1.1),rand(.75,1.23),rand(-.9,.9)],[.12,0,-.1]);
      for(let i=0;i<3;i++)mesh(island,new THREE.TorusGeometry(.38+i*.22,.012,4,40),accent,[0,.3,0],[Math.PI/2,0,0]);
    }else if(kind==="warehouse"){
      const frame=gold;
      for(let row=0;row<2;row++)for(let col=0;col<4;col++){
        const x=-.9+col*.6,z=-.45+row*.8;
        addCylinderModel(island,x,.31,z,col%2?0xc0b8a6:0x9ba5a3);
        mesh(island,new THREE.BoxGeometry(.09,.09,.09),frame,[x,.83,z]);
      }
      for(let z of [-.9,.9]){
        mesh(island,new THREE.BoxGeometry(2.4,.07,.07),metal,[0,.48,z]);
        for(let x of [-1,1])mesh(island,new THREE.BoxGeometry(.07,.95,.07),metal,[x,.78,z]);
      }
      mesh(island,new THREE.BoxGeometry(1.95,.08,1.8),metal,[0,1.05,0]);
      mesh(island,new THREE.TorusGeometry(.24,.035,6,28),gold,[0,1.15,.85],[Math.PI/2,0,0]);
    }else if(kind==="library"){
      const paper=dioramaMaterial(0xc4b99c,.92);
      for(let i=0;i<4;i++){
        const page=mesh(island,new THREE.BoxGeometry(1.05,.045,1.25),paper,[-.3+i*.18,.45-i*.025,-.05],[0,0,rand(-.08,.08)]);
        mesh(island,new THREE.BoxGeometry(.66,.01,.018),gold,[page.position.x,.49-i*.025,-.22],[0,0,0]);
        for(let j=0;j<4;j++)mesh(island,new THREE.BoxGeometry(.68,.008,.012),metal,[page.position.x,.49-i*.025,-.05+j*.18]);
      }
      for(let i=0;i<3;i++)mesh(island,new THREE.BoxGeometry(.7,.11,.85),dioramaMaterial(i%2?0x655849:0x4c4a42,.95),
        [.95,.49,-.45+i*.45],[0,0,.1]);
      mesh(island,new THREE.TorusGeometry(.38,.018,6,36),gold,[0,1.06,0]);
    }else if(kind==="village"){
      const field=dioramaMaterial(0x79816d,.88);
      for(let i=0;i<5;i++){
        mesh(island,new THREE.BoxGeometry(.42,.018,2.2),field,[-.86+i*.42,.38,0],[0,0,0]);
      }
      const road=mesh(island,new THREE.BoxGeometry(.23,.035,2.55),dioramaMaterial(0xb3aa94,.82),[.18,.4,0],[0,0,.1]);
      for(let i=0;i<5;i++){
        const x=rand(-.9,.9),z=rand(-.85,.85);
        mesh(island,new THREE.BoxGeometry(.24,.24,.2),pale,[x,.58,z]);
        mesh(island,new THREE.ConeGeometry(.2,.22,4),gold,[x,.81,z],[0,Math.PI/4,0]);
      }
      mesh(island,new THREE.TorusGeometry(.22,.025,6,28),accent,[.7,.52,.6]);
      mesh(island,new THREE.ConeGeometry(.12,.3,12),gold,[.7,.77,.6]);
    }else if(kind==="gesture"){
      const sensor=dioramaMaterial(0xb7a17a,.75);
      mesh(island,new THREE.TorusGeometry(.82,.035,8,48),sensor,[0,.43,0],[Math.PI/2,0,0]);
      mesh(island,new THREE.SphereGeometry(.28,16,12),accent,[0,.7,0]);
      // A stylised upright hand: palm and five separated fingers.
      mesh(island,new THREE.BoxGeometry(.48,.7,.16),pale,[0,.94,0],[0,0,.02]);
      const fingers=[[-.19,1.62,.21],[-.09,1.75,.23],[.02,1.79,.24],[.13,1.67,.22],[.3,1.27,.15]];
      fingers.forEach(([x,y,h],i)=>{
        mesh(island,new THREE.CapsuleGeometry(.045,h*.48,4,8),pale,[x,y,0],[0,0,i===4?.55:0]);
      });
      mesh(island,new THREE.TorusGeometry(.34,.02,5,32),accent,[0,1.1,.15],[0,0,0]);
    }
    // A slowly rotating halo makes the miniature read as a projection, not a toy.
    const halo=mesh(island,new THREE.TorusGeometry(1.85,.013,4,72),accent,[0,.12,0],[Math.PI/2,0,0]);
    World.currentDiorama=kind;
  }

  function poseAt(progress) {
    const path=World.cameraPath;
    const scaled=clamp(progress,0,1)*(path.length-1);
    const i=Math.min(path.length-2,Math.floor(scaled));
    const t=smooth(0,1,scaled-i);
    const p=vec(path[i].position).lerp(vec(path[i+1].position),t);
    const target=vec(path[i].target).lerp(vec(path[i+1].target),t);
    return {p,target};
  }

  function updateAboutTraveller(time) {
    const screen=World.mirrorAboutScreen;
    if(!screen || !World.camera)return;

    // The About display is the first-person traveller's "body": only a short distance
    // behind the camera, never far back near the astrolabe or ahead in the visitor's view.
    const forward=World.camera.getWorldDirection(new THREE.Vector3()).normalize();
    const cameraRight= new THREE.Vector3(1,0,0)
      .applyQuaternion(World.camera.quaternion).normalize();
    screen.position.copy(World.camera.position)
      .addScaledVector(forward,-1.8)
      .addScaledVector(cameraRight,-.45);
    screen.position.y+=Math.sin(time*.42)*.025;

    // Follow the camera's full 3D pitch, not only its horizontal heading.
    // At the mirror the camera looks upward, so the About panel tilts upward too,
    // with its readable face aimed toward the mirror.
    screen.lookAt(screen.position.clone().add(forward));
  }

  function tweenFocus(position,target,duration=1.35) {
    const p=vec(position),t=vec(target);
    World.manualFocus = true;
    if(window.gsap){
      window.gsap.killTweensOf(World.camera.position);
      window.gsap.killTweensOf(World.lookTarget);
      window.gsap.to(World.camera.position,{x:p.x,y:p.y,z:p.z,duration,ease:"power3.inOut"});
      window.gsap.to(World.lookTarget,{x:t.x,y:t.y,z:t.z,duration,ease:"power3.inOut",onComplete:()=>{World.manualFocus=false;}});
    }else{
      World.camera.position.copy(p);World.lookTarget.copy(t);World.manualFocus=false;
    }
  }

  function moveTableForWatch(shifted,duration=1.35) {
    if(!World.tableGroup)return;
    const offset=shifted?World.watchTableShift:0;
    const tableX=World.tableBaseX+offset;
    if(window.gsap){
      window.gsap.killTweensOf(World.tableGroup.position);
      // The watch remains fixed to the tabletop; move the table as one solid object.
      window.gsap.to(World.tableGroup.position,{x:tableX,duration,ease:"power3.inOut"});
    }else{
      World.tableGroup.position.x=tableX;
    }
  }

  function enterWatch() {
    if(World.mode!=="world")return;
    World.mode="watch";World.yaw=0;World.pitch=0;
    const p=World.watch.getWorldPosition(new THREE.Vector3());
    // Centre the tabletop in this view without moving the watch on screen.
    const targetX=p.x+3.5;
    const tableCenter=World.tableGroup.getWorldPosition(new THREE.Vector3());
    World.watchTableShift=targetX-tableCenter.x;
    moveTableForWatch(true,1.45);
    World.camera.up.set(0,0,-1);
    tweenFocus([targetX,p.y+9.4,p.z],[targetX,p.y,p.z],1.45);
    event("mode",{mode:"watch"});
    event("timeline",{slot:World.timelineSlot});
  }

  function enterAstrolabe() {
    if(World.mode!=="world" || World.travel<.68)return;
    World.mode="astrolabe";World.yaw=0;World.pitch=0;
    World.camera.up.set(0,1,0);
    const p=World.astrolabe.getWorldPosition(new THREE.Vector3());
    const targetX=p.x+2.5;
    tweenFocus([targetX,p.y+7.0,p.z+7.8],[targetX,p.y+2.35,p.z],1.45);
    event("mode",{mode:"astrolabe"});
  }

  function enterMirror() {
    if(World.mode!=="world" || World.travel<.88)return;
    World.travel=1;
    World.mode="mirror";World.yaw=0;World.pitch=0;
    setMirrorPortal(false);
    World.camera.up.set(0,1,0);
    const centre=World.mirror.getWorldPosition(new THREE.Vector3());
    const mirrorRotation=new THREE.Matrix4().extractRotation(World.mirror.matrixWorld);
    const mirrorNormal=new THREE.Vector3(0,0,1).applyMatrix4(mirrorRotation).normalize();
    // Stand beneath the tilted arch and face directly along the mirror's normal.
    const cameraPosition=centre.clone().addScaledVector(mirrorNormal,25);
    tweenFocus(cameraPosition.toArray(),centre.toArray(),1.55);
    event("mode",{mode:"mirror"});
  }

  function openMirrorContact(action) {
    const identity=window.ARCHIVE_DATA.identity;
    const destinations={
      "contact-github":identity.github,
      "contact-linkedin":identity.linkedin
    };
    if(action==="contact-email"){
      window.location.href="mailto:"+identity.email;
      return;
    }
    const url=destinations[action];
    if(url)window.open(url,"_blank","noopener,noreferrer");
  }

  function enterPainting() {
    if(World.mode!=="world" || World.travel<.08)return;
    World.mode="painting";World.yaw=0;World.pitch=0;
    World.camera.up.set(0,1,0);
    const p=World.painting.localToWorld(new THREE.Vector3(0,5.9,.95));
    // Lower the viewpoint and aim slightly below the painting's centre so the artwork
    // sits higher in the viewport, clear of the fixed project information card.
    tweenFocus([p.x,p.y-.45,p.z+6.2],[p.x,p.y-.85,p.z],1.45);
    if(World.projection)World.projection.visible=true;
    event("mode",{mode:"painting"});event("project",{index:0});
  }

  function leaveInspection() {
    if(World.mode==="world")return;
    const previous=World.mode;
    World.mode="world";
    if(previous==="mirror")setMirrorPortal(false);
    if(previous==="watch")moveTableForWatch(false,1.3);
    if(previous==="watch" && window.gsap){
      // Keep the top-down basis valid while pulling back, then ease toward world-up.
      window.gsap.killTweensOf(World.camera.up);
      window.gsap.to(World.camera.up,{x:0,y:1,z:0,duration:1.3,ease:"power3.inOut"});
    }else{
      World.camera.up.set(0,1,0);
    }
    if(World.projection)World.projection.visible=false;
    const pose=poseAt(World.travel);
    tweenFocus(pose.p.toArray(),pose.target.toArray(),1.3);
    event("mode",{mode:"world",previous});
  }

  function interact(action) {
    if(action==="watch")enterWatch();
    else if(action==="painting")enterPainting();
    else if(action==="astrolabe")enterAstrolabe();
    else if(action==="mirror"){
      if(World.mode==="world")enterMirror();
      else if(World.mode==="mirror"&&!World.mirrorPortalOpen)setMirrorPortal(true);
    }
    else if(action.startsWith("contact-")&&World.mode==="mirror"&&World.mirrorPortalOpen){
      openMirrorContact(action);
    }
    else if(action==="return") {
      if(World.mode!=="world")leaveInspection();
      else {World.travel=0;const pose=poseAt(0);tweenFocus(pose.p.toArray(),pose.target.toArray(),1.1);}
    }
  }

  function projectStep(delta) {
    event("project-step",{delta});
  }

  function updateAstrolabe(deltaY) {
    if(!World.astrolabeRings.length)return;
    const turn=clamp(deltaY,-140,140)*.0025;
    World.astrolabeRings.forEach((ring,i)=>{
      ring.rotation.y+=(i===1?-1:1)*turn;
      ring.rotation.z+=(i===2?.3:-.12)*turn;
    });
  }

  function updateWatch(deltaY) {
    if(!World.timelineDial)return;
    World.timelineDial.rotation.z += deltaY*.0044;
    // The fixed hand is at 3 o'clock, so slot 3 is the dial's zero angle.
    const index=((Math.round(World.timelineDial.rotation.z/(Math.PI/6))+3)%12+12)%12;
    const slot=index===0?12:index;
    if(slot!==World.timelineSlot){
      World.timelineSlot=slot;
      event("timeline",{slot});
    }
  }

  function setTravel(value) {
    World.travel=clamp(value,0,1);
    const intro=document.getElementById("intro-mark");if(intro)intro.classList.toggle("is-dimmed",World.travel>.035);
    const marker=document.getElementById("travel-marker");if(marker)marker.style.transform="translateX("+Math.round(World.travel*60)+"px)";
    const depth=document.getElementById("world-depth");if(depth)depth.textContent="DEPTH "+(World.travel*100).toFixed(1).padStart(4,"0");
  }

  function onWheel(e) {
    e.preventDefault();
    if(World.mode==="watch"){
      updateWatch(e.deltaY);
    }else if(World.mode==="painting"){
      World.projectWheelAccum += e.deltaY;
      if(Math.abs(World.projectWheelAccum)>85){projectStep(World.projectWheelAccum>0?1:-1);World.projectWheelAccum=0;}
    }else if(World.mode==="astrolabe"){
      updateAstrolabe(e.deltaY);
    }else if(World.mode==="mirror"){
      return;
    }else{
      setTravel(World.travel+e.deltaY*.00072);
    }
  }

  function getActionFromHit(hit) {
    let node=hit.object;
    while(node){
      if(node.userData && node.userData.interaction)return node.userData.interaction;
      node=node.parent;
    }
    return null;
  }

  function raycast(clientX,clientY) {
    const rect=World.renderer.domElement.getBoundingClientRect();
    World.pointer.x=((clientX-rect.left)/rect.width)*2-1;
    World.pointer.y=-((clientY-rect.top)/rect.height)*2+1;
    World.raycaster.setFromCamera(World.pointer,World.camera);
    const intersections=World.raycaster.intersectObjects(World.scene.children,true);
    for(const hit of intersections){
      const action=getActionFromHit(hit);
      if(action)return {action,point:hit.point};
    }
    return null;
  }

  function setHovered(action) {
    World.hovered=action;
    const prompt=document.getElementById("object-prompt");
    const promptText=document.getElementById("prompt-text");
    const crosshair=document.getElementById("crosshair");
    if(prompt){
      if(action){
        const labels={
          watch:"OPEN THE POCKET WATCH",
          painting:World.travel<.08?"PRESS ↓ TO APPROACH":"VIEW THE PROJECTS",
          astrolabe:World.travel<.68?"FOLLOW THE ARCH TO APPROACH":"READ THE ASTROLABE",
          mirror:World.mode==="mirror"?(World.mirrorPortalOpen?"PORTAL OPEN · SELECT A DESTINATION":"CLICK THE MIRROR TO OPEN IT"):(World.travel<.88?"FOLLOW THE PATH TO THE MIRROR":"APPROACH THE MIRROR"),
          "contact-github":"STEP THROUGH · GITHUB",
          "contact-linkedin":"STEP THROUGH · LINKEDIN",
          "contact-email":"STEP THROUGH · EMAIL",
          return:"RETURN TO THE BEGINNING"
        };
        if(promptText)promptText.textContent=labels[action]||"INSPECT";
        prompt.classList.add("visible");
      }else prompt.classList.remove("visible");
    }
    if(crosshair)crosshair.classList.toggle("is-hot",!!action);
    if(World.renderer)World.renderer.domElement.style.cursor=action?"pointer":"grab";
  }

  function handlePointerMove(e) {
    if(World.drag){
      const dx=e.clientX-World.drag.x,dy=e.clientY-World.drag.y;
      World.drag.x=e.clientX;World.drag.y=e.clientY;
      if(e.pointerType==="touch" && World.mode==="world"){
        if(Math.abs(dy)>Math.abs(dx))World.travel=clamp(World.travel-dy*.0012,0,1);
        else {World.yaw=clamp(World.yaw-dx*.003,-.8,.8);}
      }else if(e.pointerType==="touch" && World.mode==="watch"){
        updateWatch(-dy*2.2);
      }else if(e.pointerType==="touch" && World.mode==="painting"){
        World.drag.stepAccum=(World.drag.stepAccum||0)+dy;
        if(World.drag.stepAccum < -58){projectStep(1);World.drag.stepAccum=0;}
        else if(World.drag.stepAccum > 58){projectStep(-1);World.drag.stepAccum=0;}
      }else if(e.pointerType==="touch" && World.mode==="astrolabe"){
        updateAstrolabe(-dy*2.2);
      }else if(World.mode==="world"){
        World.yaw=clamp(World.yaw-dx*.0025,-.8,.8);
        World.pitch=clamp(World.pitch+dy*.0017,-.45,.45);
      }
      return;
    }
    if(World.mode!=="world"&&World.mode!=="mirror")return;
    const hit=raycast(e.clientX,e.clientY);
    setHovered(hit?hit.action:null);
  }

  function handlePointerDown(e) {
    if(e.button!==0 && e.pointerType!=="touch")return;
    if(e.target.closest && e.target.closest("button,a"))return;
    World.drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,pointerId:e.pointerId,stepAccum:0};
  }

  function handlePointerUp(e) {
    if(!World.drag)return;
    const dx=e.clientX-World.drag.startX,dy=e.clientY-World.drag.startY;
    const moved=Math.hypot(dx,dy)>7;
    World.drag=null;
    if(!moved&&(World.mode==="world"||World.mode==="mirror")){
      const hit=raycast(e.clientX,e.clientY);
      if(hit)interact(hit.action);
    }
  }

  function resize() {
    if(!World.camera||!World.renderer)return;
    World.camera.aspect=window.innerWidth/window.innerHeight;
    World.camera.updateProjectionMatrix();
    World.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,window.innerWidth<650?1.15:1.5));
    World.renderer.setSize(window.innerWidth,window.innerHeight);
  }

  function updatePlanarMirror() {
    if(!World.mirrorSurface||!World.mirrorReflectCamera||!World.mirrorRenderTarget||
       !World.camera||!World.renderer||World.mirrorPortalOpen)return;

    const renderer=World.renderer;
    const mirror=World.mirrorSurface;
    const camera=World.camera;
    mirror.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);

    const mirrorPosition=new THREE.Vector3().setFromMatrixPosition(mirror.matrixWorld);
    const cameraPosition=new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const mirrorRotation=new THREE.Matrix4().extractRotation(mirror.matrixWorld);
    const mirrorNormal=new THREE.Vector3(0,0,1).applyMatrix4(mirrorRotation).normalize();

    // Only render the reflective face when the visitor is on its front side.
    const viewToMirror=mirrorPosition.clone().sub(cameraPosition);
    if(viewToMirror.dot(mirrorNormal)>0)return;

    const reflectedPosition=cameraPosition.clone().sub(mirrorPosition)
      .reflect(mirrorNormal).add(mirrorPosition);
    const reflectedDirection=camera.getWorldDirection(new THREE.Vector3()).reflect(mirrorNormal);
    const reflectedTarget=reflectedPosition.clone().add(reflectedDirection);
    const reflectedUp=camera.up.clone().reflect(mirrorNormal);

    const virtualCamera=World.mirrorReflectCamera;
    virtualCamera.position.copy(reflectedPosition);
    virtualCamera.up.copy(reflectedUp);
    virtualCamera.fov=camera.fov;
    virtualCamera.aspect=camera.aspect;
    virtualCamera.near=camera.near;
    virtualCamera.far=camera.far;
    virtualCamera.lookAt(reflectedTarget);
    virtualCamera.updateProjectionMatrix();
    virtualCamera.updateMatrixWorld(true);

    // Oblique near-plane clipping prevents geometry behind the mirror leaking into it.
    const clip=new THREE.Plane().setFromNormalAndCoplanarPoint(mirrorNormal,mirrorPosition);
    clip.applyMatrix4(virtualCamera.matrixWorldInverse);
    const clipVector=new THREE.Vector4(clip.normal.x,clip.normal.y,clip.normal.z,clip.constant);
    const projection=virtualCamera.projectionMatrix;
    const pe=projection.elements;
    const q=new THREE.Vector4(
      (Math.sign(clipVector.x)+pe[8])/pe[0],
      (Math.sign(clipVector.y)+pe[9])/pe[5],
      -1,
      (1+pe[10])/pe[14]
    );
    const denominator=clipVector.dot(q);
    if(Math.abs(denominator)>.000001){
      clipVector.multiplyScalar(2/denominator);
      pe[2]=clipVector.x;
      pe[6]=clipVector.y;
      pe[10]=clipVector.z+1-.002;
      pe[14]=clipVector.w;
    }

    // Projective texture coordinates map the reflected camera image onto the mirror plane.
    const bias=new THREE.Matrix4().set(
      .5,0,0,.5,
      0,.5,0,.5,
      0,0,.5,.5,
      0,0,0,1
    );
    World.mirrorTextureMatrix.copy(bias)
      .multiply(virtualCamera.projectionMatrix)
      .multiply(virtualCamera.matrixWorldInverse)
      .multiply(mirror.matrixWorld);

    const previousTarget=renderer.getRenderTarget();
    const previousXr=renderer.xr.enabled;
    mirror.visible=false;
    renderer.xr.enabled=false;
    try{
      renderer.setRenderTarget(World.mirrorRenderTarget);
      renderer.clear();
      renderer.render(World.scene,virtualCamera);
    }finally{
      renderer.setRenderTarget(previousTarget);
      renderer.xr.enabled=previousXr;
      mirror.visible=true;
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    if(!World.ready)return;
    const time=World.clock.getElapsedTime();
    if(!World.reducedMotion){
      World.floaters.forEach(o=>{
        o.object.position.y=o.y+Math.sin(time*.24+o.phase)*o.amplitude;
        o.object.rotation.y+=o.spin;
      });
      World.fogPlanes.forEach(f=>{
        f.plane.position.x=f.x+Math.sin(time*f.speed+f.phase)*1.3;
      });
      if(World.dust)World.dust.rotation.y=Math.sin(time*.035)*.018;
      if(World.projection)World.projection.rotation.y=Math.sin(time*.14)*.025;
      World.astrolabeRings.forEach((ring,i)=>{ring.rotation.y+=(i%2?-.00055:.0007);});
      if(World.portalCore&&World.mirrorPortalOpen)World.portalCore.rotation.z+=.0018;
    }
    if(World.mode==="world" && !World.manualFocus){
      const pose=poseAt(World.travel);
      const target=pose.target.clone();
      target.x+=World.yaw*8;
      target.y-=World.pitch*5;
      World.camera.position.lerp(pose.p,.055);
      World.lookTarget.lerp(target,.055);
    }
    World.camera.lookAt(World.lookTarget);
    updateAboutTraveller(time);
    // Render a sharp planar reflection as the visitor reaches the mirror.
    if((World.mode==="mirror" || (World.mode==="world"&&World.travel>.76)) &&
       time-World.mirrorLastUpdate>.055){
      updatePlanarMirror();
      World.mirrorLastUpdate=time;
    }
    World.renderer.render(World.scene,World.camera);
  }

  function init() {
    const host=document.getElementById("world");
    if(!host||typeof THREE==="undefined")return false;
    try{
      const renderer=new THREE.WebGLRenderer({antialias:window.innerWidth>650,alpha:false,powerPreference:"high-performance"});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,window.innerWidth<650?1.15:1.5));
      renderer.setSize(window.innerWidth,window.innerHeight);
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      renderer.toneMapping=THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.12;
      renderer.setClearColor(0x080a0d,1);
      host.appendChild(renderer.domElement);World.renderer=renderer;

      World.pointer=new THREE.Vector2();
      World.raycaster=new THREE.Raycaster();
      const scene=new THREE.Scene();World.scene=scene;
      const camera=new THREE.PerspectiveCamera(47,window.innerWidth/window.innerHeight,.1,280);
      World.camera=camera;
      World.lookTarget=new THREE.Vector3(0,3.5,-13);
      const hemi=new THREE.HemisphereLight(0xa9afb0,0x17191a,1.12);scene.add(hemi);
      const key=new THREE.DirectionalLight(0xd0d0c6,1.55);key.position.set(-10,23,12);scene.add(key);
      const rim=new THREE.DirectionalLight(0x788685,.62);rim.position.set(16,8,-38);scene.add(rim);
      const tableLight=new THREE.PointLight(0xb89c6e,1.15,24,2);tableLight.position.set(-2,8,12);scene.add(tableLight);
      const distant=new THREE.PointLight(0x7f8b89,.55,95,2);distant.position.set(0,18,-72);scene.add(distant);

      makeStarfield();
      makeArchitecture();
      makeStoneTable();
      makePaintingPillar();
      makeAstrolabeTable();
      makeMirrorPortal();
      makeFog();
      makeDust();
      makeHologramStage();

      World.clock=new THREE.Clock();World.ready=true;
      const initial=poseAt(0);
      World.camera.position.copy(initial.p);World.lookTarget.copy(initial.target);
      window.addEventListener("resize",resize,{passive:true});
      const gameRoot=document.getElementById("game");
      gameRoot.addEventListener("pointerdown",handlePointerDown);
      gameRoot.addEventListener("pointermove",handlePointerMove);
      gameRoot.addEventListener("pointerup",handlePointerUp);
      gameRoot.addEventListener("pointercancel",()=>{World.drag=null;});
      gameRoot.addEventListener("pointerleave",()=>{if(!World.drag)setHovered(null);});
      window.addEventListener("wheel",onWheel,{passive:false});
      window.addEventListener("keydown",e=>{
        if(e.key==="Escape" && World.mode!=="world")leaveInspection();
        else if(World.mode==="world" && (e.key==="ArrowDown"||e.key==="PageDown")){e.preventDefault();setTravel(World.travel<.08?.25:World.travel+.16);}
        else if(World.mode==="world" && (e.key==="ArrowUp"||e.key==="PageUp")){e.preventDefault();setTravel(World.travel<=.25?0:World.travel-.16);}
      });
      const sigil=document.getElementById("home-sigil");
      if(sigil)sigil.addEventListener("click",e=>{e.preventDefault();World.travel=0;World.yaw=0;World.pitch=0;leaveInspection();});
      animate();
      return true;
    }catch(error){
      console.error("The archive could not be created:",error);
      const fallback=document.getElementById("webgl-fallback");
      if(fallback)fallback.hidden=false;
      return false;
    }
  }

  World.init=init;
  World.interact=interact;
  World.leaveInspection=leaveInspection;
  World.showProject=projectIndex=>{
    const data=window.ARCHIVE_DATA.projects[projectIndex];
    if(data)setDiorama(data.diorama);
  };
  World.stepProject=projectStep;
  World.setTimelineSlot=slot=>{
    const index=slot===12?0:slot;
    World.timelineSlot=slot;
    World.timelineDial.rotation.z=(index-3)*(Math.PI/6);
    event("timeline",{slot});
  };
  window.ArchiveWorld=World;
})();