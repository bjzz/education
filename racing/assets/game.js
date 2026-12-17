
import * as THREE from 'three';
const carTypes=[{name:'赤焰 GT',color:0xc9272d,max:285,handling:1.06},{name:'银隼 R',color:0xd6e0e7,max:305,handling:.94},{name:'黄标 X',color:0xffc326,max:295,handling:1.14}];
const exhaustTypes=[{name:'蓝焰',color:0x61dfff},{name:'金焰',color:0xffc560},{name:'紫焰',color:0xbb89ff}];
const finishDistance=4500,roadHalf=8.3,keys={left:false,right:false,drift:false,brake:false};
const overlay=document.querySelector('#overlay'),messageEl=document.querySelector('#message');
let selectedCar=2,selectedExhaust=0,playing=false,progress=0,speed=0,offset=0,lateral=0,driftAngle=0,nitro=0,nitroTime=0,place=4,lastTime=0,noticeTime=0;
let yawError=0, slip=0, handbrakeQueued=false;
let rivals=[],engineAudio,engineTone,engineGain;
function startAudio(){try{engineAudio=engineAudio||new AudioContext();engineAudio.resume();engineTone?.stop();engineTone=engineAudio.createOscillator();engineGain=engineAudio.createGain();engineTone.type='sawtooth';engineGain.gain.value=.012;engineTone.connect(engineGain).connect(engineAudio.destination);engineTone.start()}catch{}}
function stopAudio(){try{engineTone?.stop();engineTone=null}catch{}}
const scene=new THREE.Scene();scene.background=new THREE.Color(0xa9c7d6);scene.fog=new THREE.Fog(0xa9c7d6,160,750);
const camera=new THREE.PerspectiveCamera(67,innerWidth/innerHeight,.1,1050);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;document.querySelector('#view').append(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe9f6ff,0x506c45,2.1));const sun=new THREE.DirectionalLight(0xffedd2,2.2);sun.position.set(-90,180,-150);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-45;sun.shadow.camera.right=45;sun.shadow.camera.top=55;sun.shadow.camera.bottom=-55;sun.shadow.normalBias=.025;scene.add(sun);
const mat=(color,roughness=.75,metalness=.05)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
function texture(base,range,repeatX,repeatY){let canvas=document.createElement('canvas');canvas.width=canvas.height=128;let context=canvas.getContext('2d'),pixels=context.createImageData(128,128);for(let i=0;i<pixels.data.length;i+=4){let grain=(Math.random()-.5)*range;for(let channel=0;channel<3;channel++)pixels.data[i+channel]=base[channel]+grain;pixels.data[i+3]=255}context.putImageData(pixels,0,0);let result=new THREE.CanvasTexture(canvas);result.wrapS=result.wrapT=THREE.RepeatWrapping;result.repeat.set(repeatX,repeatY);result.colorSpace=THREE.SRGBColorSpace;return result}
const asphalt=new THREE.MeshStandardMaterial({map:texture([53,58,59],24,1,1),roughness:1});
const grass=new THREE.MeshStandardMaterial({map:texture([84,115,69],47,55,250),roughness:1});
const curbRed=mat(0xc7423c),curbWhite=mat(0xe4dfcd),lineMat=mat(0xecebdc),trunkMat=mat(0x493629),leafMat=mat(0x28573a);
function roadX(s){return 52*Math.sin(s/440)+30*Math.sin(s/170)+15*Math.sin(s/85)}
function roadYaw(s){return -Math.atan2((roadX(s+2)-roadX(s-2))/4,1)}
function roadPoint(s,side=0){let yaw=roadYaw(s);return new THREE.Vector3(roadX(s)+Math.cos(yaw)*side,0,-s-Math.sin(yaw)*side)}
function strip(sideA,sideB,material,y=.015,step=12){let vertices=[],uv=[],indices=[];for(let s=-120;s<=finishDistance+250;s+=step){let a=roadPoint(s,sideA),b=roadPoint(s,sideB);vertices.push(a.x,y,a.z,b.x,y,b.z);uv.push(0,s/25,1,s/25)}for(let i=0;i<vertices.length/3-2;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2);let geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();let mesh=new THREE.Mesh(geometry,material);mesh.receiveShadow=true;scene.add(mesh);return mesh}
const terrain=new THREE.Mesh(new THREE.PlaneGeometry(2400,11000),grass);terrain.rotation.x=-Math.PI/2;terrain.position.set(0,-.08,-2200);terrain.receiveShadow=true;scene.add(terrain);
strip(-roadHalf-1.1,roadHalf+1.1,curbWhite,.005);strip(-roadHalf-.65,roadHalf+.65,curbRed,.011);strip(-roadHalf,roadHalf,asphalt,.025);strip(-roadHalf+.3,-roadHalf+.43,lineMat,.033);strip(roadHalf-.43,roadHalf-.3,lineMat,.033);
for(let row=0;row<2;row++)for(let column=0;column<12;column++){
 let square=new THREE.Mesh(new THREE.PlaneGeometry(roadHalf*2/12,1.3),mat((row+column)%2?0x182027:0xf4f0df));
 square.rotation.x=-Math.PI/2;let point=roadPoint(finishDistance+row*1.3,-roadHalf+(column+.5)*roadHalf*2/12);
 square.position.set(point.x,.06,point.z);square.rotation.z=roadYaw(finishDistance);scene.add(square)
}
for(let s=0;s<finishDistance+100;s+=25){if(s%100>=50)continue;for(let side of [-roadHalf/3,roadHalf/3]){let p=roadPoint(s,side);let dash=new THREE.Mesh(new THREE.PlaneGeometry(.13,11),lineMat);dash.rotation.x=-Math.PI/2;dash.position.set(p.x,.045,p.z);dash.rotation.z=roadYaw(s);scene.add(dash)}}
const treeTrunk=new THREE.CylinderGeometry(.3,.5,4,6),treeCrown=new THREE.ConeGeometry(3.1,11,7);
for(let s=25;s<finishDistance+300;s+=36){for(let side of [-1,1]){let p=roadPoint(s,side*(18+(s*13%20)));let trunk=new THREE.Mesh(treeTrunk,trunkMat);trunk.position.set(p.x,2,p.z);scene.add(trunk);let crown=new THREE.Mesh(treeCrown,leafMat);crown.position.set(p.x,8,p.z);crown.castShadow=true;scene.add(crown)}}
const ridgeMaterials=[mat(0x687d70),mat(0x7a8a7b),mat(0x596d63)];
function mountainGeometry(seed) {
 const geometry=new THREE.PlaneGeometry(2,2,16,16);
 geometry.rotateX(-Math.PI/2);
 const position=geometry.attributes.position;
 for(let i=0;i<position.count;i++) {
  const x=position.getX(i), z=position.getZ(i);
  const edge=Math.max(0,1-Math.max(Math.abs(x),Math.abs(z)));
  const ridges=.59+.19*Math.sin(x*8+seed)+.14*Math.cos(z*11-seed)+.08*Math.cos((x+z)*21);
  position.setY(i,Math.pow(edge,.78)*ridges);
 }
 geometry.computeVertexNormals();
 return geometry;
}
const ridges=Array.from({length:6},(_,i)=>mountainGeometry(i*2.31));
for(let i=0;i<62;i++){
 const distance=i*89;
 const point=roadPoint(distance,(i%2?1:-1)*(147+i%5*27));
 const mountain=new THREE.Mesh(ridges[i%6],ridgeMaterials[i%3]);
 mountain.scale.set(107+i%4*13,95+i%5*26,125+i%4*16);
 mountain.position.set(point.x,-.12,point.z);
 scene.add(mountain);
}
function box(parent,w,h,d,material,x,y,z){let mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh}
// Sweep smooth cross sections along the car's length.
function bodyShell(parent, sections, material) {
 const rails = Array.from({length: 8}, (_, edge) => new THREE.CatmullRomCurve3(
  sections.map(([z, width, bottom, shoulder, crown]) => {
   const profile = [
    [-.81, bottom], [-1, shoulder], [-.79, crown], [-.38, crown+.035],
    [.38, crown+.035], [.79, crown], [1, shoulder], [.81, bottom]
   ];
   return new THREE.Vector3(profile[edge][0]*width, profile[edge][1], z);
  })
 ));
 const positions = [], indices = [];
 const rows = 48;
 for (let row=0; row<=rows; row++) {
  const ring = new THREE.CatmullRomCurve3(rails.map(rail=>rail.getPoint(row/rows)), true);
  for (let edge=0; edge<32; edge++) positions.push(...ring.getPoint(edge/32).toArray());
 }
 for (let row=0; row<rows; row++) for (let edge=0; edge<32; edge++) {
  const a=row*32+edge, b=row*32+(edge+1)%32;
  indices.push(a,a+32,b,b,a+32,b+32);
 }
 for (let edge=1; edge<31; edge++) indices.push(0,edge,edge+1,rows*32,rows*32+edge+1,rows*32+edge);
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setIndex(indices);
 geometry.computeVertexNormals();
 const mesh=new THREE.Mesh(geometry,material);
 mesh.castShadow=true;
 parent.add(mesh);
 return mesh;
}

function makeCar(color) {
 const group=new THREE.Group();
 const paint=new THREE.MeshPhysicalMaterial({color,roughness:.25,metalness:.28,clearcoat:1,clearcoatRoughness:.14});
 const glass=new THREE.MeshPhysicalMaterial({color:0x172b3a,roughness:.17,metalness:.3,clearcoat:1});
 const rubber=mat(0x141618,.92), carbon=mat(0x171c22,.52), alloy=mat(0xa9bbc2,.31,.68);
 const tail=new THREE.MeshStandardMaterial({color:0xf81024,emissive:0xe60022,emissiveIntensity:.85});
 const lamp=new THREE.MeshStandardMaterial({color:0xffeed3,emissive:0xffedd8,emissiveIntensity:.6});
 bodyShell(group,[
  [-2.28,.83,.49,.64,.76],[-2.13,.99,.47,.79,.95],[-1.43,1.08,.44,.86,1.04],
  [-.72,.99,.40,.81,1.05],[.16,.99,.39,.83,1.04],[1.28,1.14,.46,.93,1.13],
  [1.99,1.10,.48,.94,1.07],[2.20,.93,.53,.84,.91]
 ],paint);
 bodyShell(group,[
  [-.94,.79,.99,1.04,1.07],[-.48,.78,1.01,1.28,1.52],
  [.22,.75,1.04,1.31,1.59],[.67,.72,1.05,1.25,1.48],[1.47,.77,1.06,1.09,1.13]
 ],glass);
 bodyShell(group,[[-.53,.62,1.45,1.49,1.49],[-.2,.64,1.52,1.55,1.56],[.33,.63,1.53,1.56,1.57],[.63,.60,1.42,1.46,1.46]],paint);
 bodyShell(group,[[1.92,1.01,1.44,1.47,1.48],[2.08,1.18,1.46,1.49,1.52],[2.32,1.15,1.48,1.53,1.54]],carbon);
 box(group,1.62,.15,.22,carbon,0,.53,2.12);
 box(group,1.32,.24,.07,carbon,0,.76,2.18);
 for (const side of [-1,1]) {
  box(group,.09,.40,.14,carbon,side*.69,1.28,2.04).rotation.x=.24;
  box(group,.50,.065,.055,tail,side*.64,.88,2.185).rotation.y=side*.16;
  box(group,.36,.065,.08,lamp,side*.67,.76,-2.23).rotation.y=-side*.19;
  box(group,.27,.12,.21,paint,side*.92,1.29,-.49);
  const tip=new THREE.Mesh(new THREE.TorusGeometry(.079,.023,10,24),alloy);
  tip.position.set(side*.67,.57,2.25);group.add(tip);
  const bore=new THREE.Mesh(new THREE.CircleGeometry(.075,24),carbon);
  bore.position.copy(tip.position);group.add(bore);
 }
 for(const z of [-1.42,1.34]) for(const side of [-1,1]) {
  const wheel=new THREE.Group();
  wheel.position.set(side*.99,.405,z);
  wheel.rotation.z=side*-Math.PI/2;
  const tire=new THREE.Mesh(new THREE.CylinderGeometry(.41,.41,.31,32),rubber);
  tire.castShadow=true;wheel.add(tire);
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(.274,.274,.045,32),carbon);
  rim.position.y=.168;wheel.add(rim);
  for(let spoke=0;spoke<5;spoke++){
   const arm=new THREE.Group();
   arm.rotation.y=spoke*Math.PI*2/5;
   box(arm,.047,.026,.215,alloy,0,.195,.126);wheel.add(arm);
  }
  group.add(wheel);
 }
 const exhaust=new THREE.Mesh(new THREE.ConeGeometry(.14,.75,12),new THREE.MeshBasicMaterial({color:exhaustTypes[selectedExhaust].color,transparent:true,opacity:.85}));
 exhaust.rotation.x=Math.PI/2;
 exhaust.position.set(.67,.57,2.55);
 exhaust.visible=false;
 group.add(exhaust);
 return {group,exhaust};
}
let player=makeCar(carTypes[selectedCar].color);scene.add(player.group);
function setCar(){scene.remove(player.group);player=makeCar(carTypes[selectedCar].color);scene.add(player.group)}
function garage(){document.querySelector('#cars').innerHTML=carTypes.map((c,i)=>`<button data-index="${i}" class="${i===selectedCar?'selected':''}">${c.name}</button>`).join('');document.querySelector('#exhausts').innerHTML=exhaustTypes.map((e,i)=>`<button data-index="${i}" class="${i===selectedExhaust?'selected':''}">${e.name}</button>`).join('');document.querySelectorAll('#cars button').forEach(button=>button.onclick=()=>{selectedCar=+button.dataset.index;setCar();garage()});document.querySelectorAll('#exhausts button').forEach(button=>button.onclick=()=>{selectedExhaust=+button.dataset.index;setCar();garage()})}
function alertText(text){messageEl.textContent=text;messageEl.classList.add('visible');noticeTime=1.4}
function start(){progress=0;speed=100;offset=0;lateral=0;driftAngle=0;yawError=0;slip=0;handbrakeQueued=false;nitro=0;nitroTime=0;place=4;playing=true;lastTime=performance.now();overlay.hidden=true;startAudio();rivals.forEach(r=>scene.remove(r.group));rivals=[];for(let i=0;i<3;i++){let model=makeCar([0x2b83bc,0xe4bc42,0x498153][i]);scene.add(model.group);rivals.push({group:model.group,distance:15+i*12,offset:(i-1)*3.7,speed:96, topSpeed:209+i*17})}requestAnimationFrame(frame)}
function boost(){if(!playing||nitro<100)return;nitro=0;nitroTime=2.5;speed+=60;alertText('氮气加速！')}
function placeCar(group,s,side,yawOffset=0){let p=roadPoint(s,side);group.position.set(p.x,.03,p.z);group.rotation.y=roadYaw(s)+yawOffset}
const clamp=THREE.MathUtils.clamp;
const approach=THREE.MathUtils.damp;

function update(dt) {
 const car=carTypes[selectedCar];
 const steering=Number(keys.right)-Number(keys.left);
 const velocity=speed/3.6;
 const curvature=(roadYaw(progress+10)-roadYaw(progress-10))/20;
 const cornerLoad=velocity*velocity*Math.abs(curvature);
 const steeringLoad=Math.abs(steering)*velocity*.32;
 const slipDemand=clamp((cornerLoad+steeringLoad-10)/15,0,1);
 const handbrake=keys.drift||handbrakeQueued;
 handbrakeQueued=false;
 const slideDirection=steering||-Math.sign(curvature)||Math.sign(yawError)||1;
 if(handbrake&&speed>55&&Math.abs(slip)<.20)slip=slideDirection*.28;
 const targetSlip=speed>65?slideDirection*slipDemand*.54:0;
 slip=approach(slip,targetSlip,handbrake?2:4,dt);
 const drifting=Math.abs(slip)>.13;
 const turnResponse=car.handling*(drifting?.19:.25);
 const turnAssist=steering===0?clamp(-offset*.018,-.18,.18):0;
 yawError=approach(yawError,steering*turnResponse+turnAssist+slip*.30,drifting?3.5:6,dt);
 lateral=approach(lateral,velocity*Math.sin(yawError-slip*.64),drifting?3:8,dt);
 offset=clamp(offset+lateral*dt,-roadHalf-5,roadHalf+5);
 driftAngle=-yawError;

 const offRoad=Math.abs(offset)>roadHalf-1;
 const topSpeed=offRoad?75:car.max+(nitroTime>0?120:0);
 const drive=keys.brake?-165:nitroTime>0?78:38;
 speed=clamp(speed+(drive-Math.abs(slip)*35-(handbrake?35:0))*dt,0,425);
 if(speed>topSpeed)speed=Math.max(topSpeed,speed-(offRoad?110:55)*dt);
 nitroTime=Math.max(0,nitroTime-dt);
 if(drifting&&!offRoad)nitro=Math.min(100,nitro+dt*(12+Math.abs(slip)*28));
 if(engineTone){engineTone.frequency.value=55+speed*.73;engineGain.gain.value=drifting?.018:.012}

 progress+=speed/3.6*Math.cos(yawError-slip*.64)*dt;
 placeCar(player.group,progress,offset,driftAngle);
 player.exhaust.visible=nitroTime>0||drifting;
 player.exhaust.material.color.setHex(exhaustTypes[selectedExhaust].color);
 player.exhaust.scale.y=nitroTime>0?1.5+Math.random():.6+Math.random()*.2;
 for(const rival of rivals){
  const bend=Math.abs(roadYaw(rival.distance+15)-roadYaw(rival.distance-15));
  rival.speed=approach(rival.speed,rival.topSpeed-clamp(bend*420,0,75),1.2,dt);
  rival.distance+=rival.speed/3.6*dt;
  placeCar(rival.group,rival.distance,rival.offset);
  if(Math.abs(rival.distance-progress)<4&&Math.abs(rival.offset-offset)<2.5){
   speed=Math.min(speed,rival.speed*.90);
   offset=clamp(offset+(offset>=rival.offset?.28:-.28),-roadHalf-5,roadHalf+5);
   alertText('注意前车！');
  }
 }
 place=1+rivals.filter(r=>r.distance>progress).length;document.querySelector('#speed').textContent=Math.round(speed);document.querySelector('#position').textContent=`第 ${place} 名`;document.querySelector('#distance').textContent=`剩余 ${Math.max(0,(finishDistance-progress)/1000).toFixed(1)} km`;let button=document.querySelector('#nitro');button.textContent=`氮气 ${Math.floor(nitro)}%`;button.disabled=nitro<100;
 noticeTime-=dt;if(noticeTime<=0)messageEl.classList.remove('visible');
 if(progress>=finishDistance){playing=false;stopAudio();document.querySelector('#panel').innerHTML=`<h1>冲过终点！</h1><p class="sub">山海公路赛完成，获得第 ${place} 名。</p><button id="start">再跑一次</button>`;overlay.hidden=false;document.querySelector('#start').onclick=start}
}
function frame(time){if(!playing)return;let dt=Math.min((time-lastTime)/1000,.045);lastTime=time;update(dt);let base=player.group.position.clone(),yaw=roadYaw(progress);let behind=new THREE.Vector3(Math.sin(yaw)*6.8,3.2,Math.cos(yaw)*6.8);let wanted=base.clone().add(behind);camera.position.lerp(wanted,Math.min(1,dt*5));let look=roadPoint(progress+25,offset*.5);look.y=1.2;camera.lookAt(look);sun.position.set(base.x-80,150,base.z-120);sun.target.position.copy(base);sun.target.updateMatrixWorld();renderer.render(scene,camera);if(playing)requestAnimationFrame(frame)}
function hold(id,key){let button=document.querySelector('#'+id);button.addEventListener('pointerdown',e=>{e.preventDefault();keys[key]=true;if(key==='drift')handbrakeQueued=true;button.classList.add('held');button.setPointerCapture(e.pointerId)});for(let name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,()=>{keys[key]=false;button.classList.remove('held')})}
for(let id of ['left','right','drift','brake'])hold(id,id);document.querySelector('#nitro').onclick=boost;
addEventListener('keydown',e=>{let key={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ShiftLeft:'drift',ShiftRight:'drift',ArrowDown:'brake',KeyS:'brake'}[e.code];if(key){keys[key]=true;if(key==='drift'&&!e.repeat)handbrakeQueued=true;e.preventDefault()}if(e.code==='Space'&&playing){boost();e.preventDefault()}});addEventListener('keyup',e=>{let key={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ShiftLeft:'drift',ShiftRight:'drift',ArrowDown:'brake',KeyS:'brake'}[e.code];if(key)keys[key]=false});addEventListener('blur',()=>{for(let key in keys)keys[key]=false});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
garage();document.querySelector('#start').onclick=start;placeCar(player.group,0,0);camera.position.set(0,5,12);camera.lookAt(roadPoint(25));renderer.render(scene,camera);
