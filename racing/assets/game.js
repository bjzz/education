
import * as THREE from 'three';
const carTypes=[{name:'赤焰 GT',color:0xc9272d,max:285,handling:1.06},{name:'银隼 R',color:0xd6e0e7,max:305,handling:.94},{name:'黄标 X',color:0xffc326,max:295,handling:1.14}];
const exhaustTypes=[{name:'蓝焰',color:0x61dfff},{name:'金焰',color:0xffc560},{name:'紫焰',color:0xbb89ff}];
const finishDistance=4500,roadHalf=8.3,keys={left:false,right:false,drift:false,brake:false};
const overlay=document.querySelector('#overlay'),messageEl=document.querySelector('#message');
let selectedCar=2,selectedExhaust=0,playing=false,progress=0,speed=0,offset=0,lateral=0,driftAngle=0,nitro=0,nitroTime=0,place=4,lastTime=0,noticeTime=0;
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
for(let i=0;i<90;i++){let s=i*64;let p=roadPoint(s,(i%2?1:-1)*(95+i%5*24));let mountain=new THREE.Mesh(new THREE.ConeGeometry(27+i%4*13,80+i%5*27,5),mat(i%2?0x718a7b:0x647b70));mountain.position.set(p.x,25,p.z);scene.add(mountain)}
function box(parent,w,h,d,material,x,y,z){let mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh}
function makeCar(color){let group=new THREE.Group(),paint=mat(color,.3,.55),glass=mat(0x203f52,.15,.2),rubber=mat(0x171c1f),metal=mat(0xa9bbc2,.25,.8),light=mat(0xffecc9,.2),tail=mat(0xd51f18,.25);
 box(group,2.2,.6,4.5,paint,0,.85,0);box(group,2.05,.22,1.3,paint,0,1.2,-1.4);box(group,1.8,.68,1.9,glass,0,1.43,.05);box(group,2.05,.15,.35,paint,0,1.82,.72);box(group,2.65,.12,.38,metal,0,1.35,2.15);box(group,.18,.55,.17,metal,-.88,1.15,1.98);box(group,.18,.55,.17,metal,.88,1.15,1.98);
 for(let z of [-1.45,1.4])for(let x of [-1.22,1.22]){let wheel=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.32,16),rubber);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.55,z);wheel.castShadow=true;group.add(wheel);let hub=new THREE.Mesh(new THREE.CylinderGeometry(.27,.27,.34,12),metal);hub.rotation.z=Math.PI/2;hub.position.copy(wheel.position);group.add(hub)}
 for(let x of [-.78,.78]){box(group,.42,.17,.07,light,x,1.03,-2.28);box(group,.48,.15,.07,tail,x,.88,2.28)}
 const exhaust=new THREE.Mesh(new THREE.ConeGeometry(.23,.9,8),new THREE.MeshBasicMaterial({color:exhaustTypes[selectedExhaust].color,transparent:true,opacity:.9}));exhaust.rotation.x=Math.PI/2;exhaust.position.set(0,.58,2.7);group.add(exhaust);return {group,exhaust}}
let player=makeCar(carTypes[selectedCar].color);scene.add(player.group);
function setCar(){scene.remove(player.group);player=makeCar(carTypes[selectedCar].color);scene.add(player.group)}
function garage(){document.querySelector('#cars').innerHTML=carTypes.map((c,i)=>`<button data-index="${i}" class="${i===selectedCar?'selected':''}">${c.name}</button>`).join('');document.querySelector('#exhausts').innerHTML=exhaustTypes.map((e,i)=>`<button data-index="${i}" class="${i===selectedExhaust?'selected':''}">${e.name}</button>`).join('');document.querySelectorAll('#cars button').forEach(button=>button.onclick=()=>{selectedCar=+button.dataset.index;setCar();garage()});document.querySelectorAll('#exhausts button').forEach(button=>button.onclick=()=>{selectedExhaust=+button.dataset.index;setCar();garage()})}
function alertText(text){messageEl.textContent=text;messageEl.classList.add('visible');noticeTime=1.4}
function start(){progress=0;speed=100;offset=0;lateral=0;driftAngle=0;nitro=0;nitroTime=0;place=4;playing=true;lastTime=performance.now();overlay.hidden=true;startAudio();rivals.forEach(r=>scene.remove(r.group));rivals=[];for(let i=0;i<3;i++){let model=makeCar([0x2b83bc,0xe4bc42,0x498153][i]);scene.add(model.group);rivals.push({group:model.group,distance:200+i*170,offset:(i-1)*3.7,speed:175+i*18})}requestAnimationFrame(frame)}
function boost(){if(!playing||nitro<100)return;nitro=0;nitroTime=2.5;speed+=60;alertText('氮气加速！')}
function placeCar(group,s,side,yawOffset=0){let p=roadPoint(s,side);group.position.set(p.x,.03,p.z);group.rotation.y=roadYaw(s)+yawOffset}
function update(dt){let car=carTypes[selectedCar],steer=(keys.right?1:0)-(keys.left?1:0),drifting=keys.drift&&steer!==0&&speed>90;
 speed=Math.min(car.max+(nitroTime>0?120:0),speed+(keys.brake?-190:nitroTime>0?90:50)*dt);speed=Math.max(45,speed-(drifting?20:0)*dt);nitroTime=Math.max(0,nitroTime-dt);
 if(engineTone){engineTone.frequency.value=55+speed*.73;engineGain.gain.value=drifting?.018:.012}
 lateral+=(steer*car.handling*(drifting?24:17)-lateral*(drifting?1.7:5.5)-(roadYaw(progress+20)-roadYaw(progress-20))*speed*.03)*dt;offset+=lateral*dt;offset=Math.max(-roadHalf-5,Math.min(roadHalf+5,offset));
 driftAngle+=(Math.max(-.34,Math.min(.34,-lateral/27+(drifting?-steer*.16:0)))-driftAngle)*Math.min(1,dt*6);
 if(drifting)nitro=Math.min(100,nitro+dt*19);if(Math.abs(offset)>roadHalf-1)speed=Math.max(55,speed-125*dt);
 progress+=speed/3.6*dt;placeCar(player.group,progress,offset,driftAngle);player.exhaust.visible=nitroTime>0||drifting;player.exhaust.material.color.setHex(exhaustTypes[selectedExhaust].color);player.exhaust.scale.y=nitroTime>0?1.5+Math.random():.6+Math.random()*.2;
 for(let rival of rivals){rival.distance+=rival.speed/3.6*dt;placeCar(rival.group,rival.distance,rival.offset);if(Math.abs(rival.distance-progress)<4&&Math.abs(rival.offset-offset)<2.5){speed=Math.max(60,speed-90);rival.distance+=7;alertText('注意前车！')}}
 place=1+rivals.filter(r=>r.distance>progress).length;document.querySelector('#speed').textContent=Math.round(speed);document.querySelector('#position').textContent=`第 ${place} 名`;document.querySelector('#distance').textContent=`剩余 ${Math.max(0,(finishDistance-progress)/1000).toFixed(1)} km`;let button=document.querySelector('#nitro');button.textContent=`氮气 ${Math.floor(nitro)}%`;button.disabled=nitro<100;
 noticeTime-=dt;if(noticeTime<=0)messageEl.classList.remove('visible');
 if(progress>=finishDistance){playing=false;stopAudio();document.querySelector('#panel').innerHTML=`<h1>冲过终点！</h1><p class="sub">山海公路赛完成，获得第 ${place} 名。</p><button id="start">再跑一次</button>`;overlay.hidden=false;document.querySelector('#start').onclick=start}
}
function frame(time){if(!playing)return;let dt=Math.min((time-lastTime)/1000,.045);lastTime=time;update(dt);let base=player.group.position.clone(),yaw=roadYaw(progress);let behind=new THREE.Vector3(Math.sin(yaw)*9,4.3,Math.cos(yaw)*9);let wanted=base.clone().add(behind);camera.position.lerp(wanted,Math.min(1,dt*5));let look=roadPoint(progress+25,offset*.5);look.y=1.2;camera.lookAt(look);sun.position.set(base.x-80,150,base.z-120);sun.target.position.copy(base);sun.target.updateMatrixWorld();renderer.render(scene,camera);if(playing)requestAnimationFrame(frame)}
function hold(id,key){let button=document.querySelector('#'+id);button.addEventListener('pointerdown',e=>{e.preventDefault();keys[key]=true;button.classList.add('held');button.setPointerCapture(e.pointerId)});for(let name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,()=>{keys[key]=false;button.classList.remove('held')})}
for(let id of ['left','right','drift','brake'])hold(id,id);document.querySelector('#nitro').onclick=boost;
addEventListener('keydown',e=>{let key={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ShiftLeft:'drift',ShiftRight:'drift',ArrowDown:'brake',KeyS:'brake'}[e.code];if(key){keys[key]=true;e.preventDefault()}if(e.code==='Space'){boost();e.preventDefault()}});addEventListener('keyup',e=>{let key={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ShiftLeft:'drift',ShiftRight:'drift',ArrowDown:'brake',KeyS:'brake'}[e.code];if(key)keys[key]=false});addEventListener('blur',()=>{for(let key in keys)keys[key]=false});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
garage();document.querySelector('#start').onclick=start;placeCar(player.group,0,0);camera.position.set(0,5,12);camera.lookAt(roadPoint(25));renderer.render(scene,camera);
