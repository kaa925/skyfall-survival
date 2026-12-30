import * as THREE from "three";
import { buildWorld } from "./world.js";
import { menu, setupMenu, track, resetSurvival } from "./menu.js";
import { cam, setupCamera } from "./camera.js";
import { setupWeapons } from "./weapons.js";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fc7d5);
scene.fog = new THREE.Fog(0x8fc7d5, 55, 125);
const camera = new THREE.PerspectiveCamera(65, innerWidth/innerHeight, .1, 250);
const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xd9f6ff,0x42606c,2));
const sun = new THREE.DirectionalLight(0xffffff,2.2);
sun.position.set(-20,35,15); sun.castShadow=true; scene.add(sun);

buildWorld(scene,renderer,sun);
const zoneMat=new THREE.MeshBasicMaterial({color:0x42e6db,transparent:true,opacity:.10,side:THREE.DoubleSide});
const zone=new THREE.Mesh(new THREE.CircleGeometry(1,96),zoneMat);zone.rotation.x=-Math.PI/2;zone.position.y=.08;scene.add(zone);
const ring=new THREE.Mesh(new THREE.RingGeometry(.985,1,96),new THREE.MeshBasicMaterial({color:0x43fff0,side:THREE.DoubleSide}));
ring.rotation.x=-Math.PI/2;ring.position.y=.12;scene.add(ring);

// A simple original humanoid made from Three.js shapes (no external model download).
function makeCharacter(color=0x20cbb7, variant="scout"){
 const root=new THREE.Group();
 const suit=new THREE.MeshStandardMaterial({color,roughness:.72});
 const dark=new THREE.MeshStandardMaterial({color:0x263748,roughness:.85});
 const skin=new THREE.MeshStandardMaterial({color:0xffc99f,roughness:.8});
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.38,.72,5,10),suit);
 torso.position.y=1.35; torso.castShadow=true;root.add(torso);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.29,18,14),skin);
 head.position.y=2.08;head.castShadow=true;root.add(head);
 const hair=new THREE.Mesh(new THREE.SphereGeometry(.295,16,10,0,Math.PI*2,0,Math.PI*.55),dark);
 hair.position.y=2.16;root.add(hair);
 const backpack=new THREE.Mesh(new THREE.BoxGeometry(.48,.62,.22),dark);
 backpack.position.set(0,1.4,-.34);root.add(backpack);
 // Small visual accessories make each selectable character distinct.
 if(variant==="ranger"){
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.33,16,10),new THREE.MeshStandardMaterial({color:0x344f3e}));
  helmet.scale.y=.62;helmet.position.y=2.31;root.add(helmet);
  const brim=new THREE.Mesh(new THREE.BoxGeometry(.72,.07,.48),new THREE.MeshStandardMaterial({color:0x263b30}));
  brim.position.set(0,2.22,.03);root.add(brim);
 } else if(variant==="tech"){
  const visor=new THREE.Mesh(new THREE.BoxGeometry(.48,.14,.12),new THREE.MeshStandardMaterial({color:0x4debd8,metalness:.35,roughness:.25,emissive:0x124b48}));
  visor.position.set(0,2.08,.26);root.add(visor);
  const antenna=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.28,6),new THREE.MeshStandardMaterial({color:0xb9e7ef}));
  antenna.position.set(.22,2.42,-.03);root.add(antenna);
  const tip=new THREE.Mesh(new THREE.SphereGeometry(.06,8,8),new THREE.MeshStandardMaterial({color:0x4debd8,emissive:0x1a665e}));
  tip.position.set(.22,2.57,-.03);root.add(tip);
 } else {
  const cap=new THREE.Mesh(new THREE.SphereGeometry(.31,16,10,0,Math.PI*2,0,Math.PI*.48),new THREE.MeshStandardMaterial({color:0x176b55}));
  cap.position.y=2.27;root.add(cap);
 }
 const limbs=[];
 function limb(x,y,len,mat){
  const pivot=new THREE.Group();pivot.position.set(x,y,0);
  const mesh=new THREE.Mesh(new THREE.CapsuleGeometry(.13,len-.18,4,8),mat);
  mesh.position.y=-len/2;mesh.castShadow=true;pivot.add(mesh);root.add(pivot);limbs.push(pivot);return pivot;
 }
 limb(-.48,1.68,.72,suit); limb(.48,1.68,.72,suit);
 limb(-.2,.88,.88,dark); limb(.2,.88,.88,dark);
 root.userData.limbs=limbs;
 return root;
}
const characterStyles={
 scout:{color:0x20cbb7,variant:"scout"},
 ranger:{color:0xc18b45,variant:"ranger"},
 tech:{color:0x586ee8,variant:"tech"}
};
let selectedCharacter="scout";
const meGroup=makeCharacter(characterStyles[selectedCharacter].color,selectedCharacter);scene.add(meGroup);
const remote=new Map();
const orbMeshes=[];
const orbGeo=new THREE.OctahedronGeometry(.5);
const orbMat=new THREE.MeshStandardMaterial({color:0xffe45c,emissive:0x8a6a00});
let dead=false;
function makeRemote(p){
 const cfg=characterStyles[p.char]||characterStyles.scout;
 const group=makeCharacter(cfg.color,cfg.variant);scene.add(group);
 remote.set(p.id,{group,name:p.name,char:p.char});
}

let lastScore=0;
let socket, myId=null, started=false, zoneRadius=42, hp=100;
const statusEl=document.querySelector("#status"),hpEl=document.querySelector("#hp"),playersEl=document.querySelector("#players"),feed=document.querySelector("#feed");
function connect(){
 const proto=location.protocol==="https:"?"wss":"ws";
 socket=new WebSocket(`${proto}://${location.host}`);
 socket.onopen=()=>{statusEl.textContent="ONLINE";socket.send(JSON.stringify({type:"char",char:selectedCharacter}));};
 socket.onclose=()=>{statusEl.textContent="TERPUTUS · refresh untuk coba lagi";};
 socket.onmessage=e=>{
  const m=JSON.parse(e.data);
  if(m.type==="welcome"){myId=m.id;feed.textContent="Kamu masuk arena. Semangat!";}
  if(m.type==="notice")feed.textContent=m.text;
  if(m.type==="state")updateState(m);
  if(m.type==="spawn"){meGroup.position.set(m.x,0,m.z);verticalVelocity=0;dead=false;meGroup.visible=true;gameover.hidden=true;}
 };
}
function updateState(s){
 zoneRadius=s.zoneRadius;zone.scale.set(zoneRadius,zoneRadius,1);
 const list=s.players;playersEl.textContent="PEMAIN "+list.length;
 for(const p of list){
  if(p.id===myId){
   if(Number(p.score)>lastScore)track("crystal",p.score-lastScore);
   lastScore=p.score;
   hp=p.hp;hpEl.textContent="ENERGI "+Math.ceil(hp);scoreEl.textContent="SKOR "+p.score;
   if(!p.alive&&!dead){dead=true;resetSurvival();meGroup.visible=false;resetJoy();finalEl.textContent="Skor kamu: "+p.score;gameover.hidden=false;}
   continue;
  }
  if(remote.has(p.id)&&remote.get(p.id).char!==p.char){scene.remove(remote.get(p.id).group);remote.delete(p.id);}
  if(!remote.has(p.id))makeRemote(p);
  const r=remote.get(p.id);r.group.position.set(p.x,0,p.z);r.group.rotation.y=p.yaw;r.group.visible=p.alive;
 }
 s.orbs.forEach((o,i)=>{
  if(!orbMeshes[i]){orbMeshes[i]=new THREE.Mesh(orbGeo,orbMat);scene.add(orbMeshes[i]);}
  orbMeshes[i].position.set(o.x,1,o.z);
 });
 for(const [id,r] of remote)if(!list.some(p=>p.id===id)){scene.remove(r.group);remote.delete(id);}
}

const keys={};addEventListener("keydown",e=>{keys[e.key.toLowerCase()]=true;if([" ","arrowup","arrowdown","arrowleft","arrowright"].includes(e.key.toLowerCase()))e.preventDefault();});
addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
let joy={x:0,y:0},drag=false;
const joystick=document.querySelector("#joystick"),stick=document.querySelector("#stick");
function joyMove(e){
 const rect=joystick.getBoundingClientRect(),cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
 let dx=e.clientX-cx,dy=e.clientY-cy,len=Math.hypot(dx,dy),max=38;
 if(len>max){dx=dx/len*max;dy=dy/len*max;}
 joy.x=dx/max;joy.y=dy/max;stick.style.transform=`translate(${dx}px,${dy}px)`;
}
joystick.addEventListener("pointerdown",e=>{drag=true;joystick.setPointerCapture(e.pointerId);joyMove(e);});
joystick.addEventListener("pointermove",e=>{if(drag)joyMove(e);});
function resetJoy(){drag=false;joy={x:0,y:0};stick.style.transform="";}
joystick.addEventListener("pointerup",resetJoy);joystick.addEventListener("pointercancel",resetJoy);

const vel={x:0,z:0};
let lastSend=0, verticalVelocity=0, onGround=true, walkTime=0;
const weapons=setupWeapons({scene,camera,canvas:renderer.domElement,player:meGroup,canShoot:()=>started&&!dead});
let lastFrame=0;
setupCamera(renderer.domElement);
function animate(t){
 requestAnimationFrame(animate);
 const seconds=Math.min((t-lastFrame)/1000,.1);
 const dt=Math.min((t-lastFrame)/16.67,3);lastFrame=t;
 if(started&&myId&&!dead&&!menu.paused)track("survive",seconds);
 weapons.update(dt);
 if(started && myId && !dead){
  let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joy.x;
  let dz=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+joy.y;
  if(menu.paused){dx=0;dz=0;}
  const len=Math.hypot(dx,dz);if(len>1){dx/=len;dz/=len;}
  const moving=len>.08;
  const c=Math.cos(cam.yaw),s=Math.sin(cam.yaw);[dx,dz]=[dx*c+dz*s,dz*c-dx*s];
  vel.x+=(dx*.14-vel.x)*.18;vel.z+=(dz*.14-vel.z)*.18;
  meGroup.position.x+=vel.x;meGroup.position.z+=vel.z;
  meGroup.position.x=THREE.MathUtils.clamp(meGroup.position.x,-45,45);
  meGroup.position.z=THREE.MathUtils.clamp(meGroup.position.z,-45,45);
  if(moving){const want=Math.atan2(dx,dz),diff=Math.atan2(Math.sin(want-meGroup.rotation.y),Math.cos(want-meGroup.rotation.y));meGroup.rotation.y+=diff*.22;}
  if(!menu.paused&&(keys[" "]||keys["space"])&&onGround){verticalVelocity=.22;onGround=false;}
  verticalVelocity-=.012;
  meGroup.position.y+=verticalVelocity;
  if(meGroup.position.y<=0){meGroup.position.y=0;verticalVelocity=0;onGround=true;}
  if(moving){walkTime+=.16;const swing=Math.sin(walkTime)*.65;meGroup.userData.limbs[0].rotation.x=swing;meGroup.userData.limbs[1].rotation.x=-swing;meGroup.userData.limbs[2].rotation.x=-swing;meGroup.userData.limbs[3].rotation.x=swing;}
  else meGroup.userData.limbs.forEach(l=>l.rotation.x*=.75);
  if(t-lastSend>80 && socket?.readyState===1){
   socket.send(JSON.stringify({type:"move",x:meGroup.position.x,z:meGroup.position.z,yaw:meGroup.rotation.y}));lastSend=t;
  }
 }
 // Fixed-direction follow camera, so W is always up and D is always right.
 orbMeshes.forEach(o=>o.rotation.y=t*.002);
 const target=new THREE.Vector3(meGroup.position.x,1.2+meGroup.position.y,meGroup.position.z);
 const camPos=target.clone().add(new THREE.Vector3(Math.sin(cam.yaw)*Math.cos(cam.pitch),Math.sin(cam.pitch),Math.cos(cam.yaw)*Math.cos(cam.pitch)).multiplyScalar(cam.dist));
 camera.position.lerp(camPos,.3);camera.lookAt(target);
 renderer.render(scene,camera);
}
requestAnimationFrame(animate);
const scoreEl=document.querySelector("#score"),gameover=document.querySelector("#gameover"),finalEl=document.querySelector("#final");
document.querySelector("#again").onclick=()=>{if(socket?.readyState===1)socket.send(JSON.stringify({type:"respawn"}));};
document.querySelectorAll(".pick").forEach(button=>{
 button.addEventListener("click",()=>{
  selectedCharacter=button.dataset.char;
  document.querySelectorAll(".pick").forEach(b=>b.classList.toggle("selected",b===button));
  const cfg=characterStyles[selectedCharacter];
  const replacement=makeCharacter(cfg.color,cfg.variant);
  meGroup.clear();
  replacement.children.slice().forEach(child=>meGroup.add(child));
  meGroup.userData.limbs=replacement.userData.limbs;
 });
});
const menuUi=setupMenu(()=>started);
document.querySelector("#play").onclick=e=>{
 e.currentTarget.blur();menuUi.close();
 if(!started){started=true;connect();}
 else if(socket?.readyState===1)socket.send(JSON.stringify({type:"char",char:selectedCharacter}));
};
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
