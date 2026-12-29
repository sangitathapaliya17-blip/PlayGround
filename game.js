import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const ui = {
  canvas: $('game-canvas'), hud: $('hud'), start: $('start-screen'), caught: $('caught-screen'), pause: $('pause-screen'),
  distance: $('distance'), runCoins: $('run-coins'), coins: $('coin-count'), keys: $('key-count'), mission: $('mission-text'),
  missionProgress: $('mission-progress'), power: $('power-indicator'), powerTime: $('power-time'), drawer: $('drawer'), drawerContent: $('drawer-content'), toast: $('toast')
};
const SAVE_KEY = 'track-runner-save-v1';
const defaults = { coins: 0, keys: 0, best: 0, character: 0, board: false, boardIndex: 0, ownedCharacters: [0], ownedBoards: [], sound: true, runs: 0, totalCoins: 0, dailyClaim: '' };
let save = { ...defaults };
try { save = { ...defaults, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') }; } catch {}
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} };
ui.coins.textContent = save.coins.toLocaleString();

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
ui.canvas.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#83cef2');
scene.fog = new THREE.FogExp2('#a7dcf2', 0.0065);
const camera = new THREE.PerspectiveCamera(48, innerWidth / innerHeight, 0.1, 180);
camera.position.set(0, 7.2, 15);
camera.lookAt(0, 1.25, -10);
scene.add(new THREE.HemisphereLight(0xe9f8ff, 0x78624b, 2.8));
const sun = new THREE.DirectionalLight(0xffe8be, 3.4);
sun.position.set(-7, 13, 7); sun.castShadow = true; sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-14; sun.shadow.camera.right=14; sun.shadow.camera.top=18; sun.shadow.camera.bottom=-10; scene.add(sun);
const fill = new THREE.DirectionalLight(0x91d5e3, 1.15); fill.position.set(8,7,-8); scene.add(fill);

const mat = (color, roughness=.68, metalness=0) => new THREE.MeshStandardMaterial({color, roughness, metalness});
const mats = {
  asphalt:mat('#8b8a79'), concrete:mat('#d8b184'), sleeper:mat('#875743'), steel:mat('#7b8583',.38,.72), rail:mat('#d9e3dc',.24,.72),
  yellow:mat('#f3c95d'), dark:mat('#52656a'), brick:mat('#b87958'), glass:mat('#88c9df',.3,.08), red:mat('#d95a45'), green:mat('#8bab68'), leaf:mat('#61a75f'),
  white:mat('#f6f1df'), black:mat('#34383a'), skin:mat('#b97851'), shoe:mat('#e65f41'), coin:mat('#ffce49',.24,.72), blue:mat('#56b5d0'), neon:mat('#d4ff54',.3,.25),
  trainBlue:mat('#287b9a',.32,.2), trainTrim:mat('#f0d59c',.3,.28), window:mat('#31536b',.18,.15),
};
const box = (w,h,d,material,x=0,y=0,z=0,parent=scene) => { const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m; };
const sphere = (r,material,x=0,y=0,z=0,parent=scene,seg=12) => {const m=new THREE.Mesh(new THREE.SphereGeometry(r,seg,Math.max(8,seg-2)),material);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;};
const cyl=(rt,rb,h,material,x=0,y=0,z=0,parent=scene,seg=12)=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),material);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;};
const lanes=[-2.25,0,2.25];

// The three-track corridor is built from repeatable, low-cost geometry.
const track = new THREE.Group(); scene.add(track);
box(15,.35,150,mats.asphalt,0,-.48,-57,track);
for(const x of [-2.35,0,2.35]){
  box(2.0,.11,150,mats.concrete,x,-.27,-57,track);
  for(const side of [-.57,.57]) box(.11,.16,150,mats.rail,x+side,-.13,-57,track);
  for(let z=-130;z<5;z+=2.4) box(1.72,.12,.25,mats.sleeper,x,-.18,z,track);
  for(const side of [-.78,.78]) box(.035,.012,150,mats.yellow,x+side,-.19,-57,track);
}
// platforms and safety markings
for(const side of [-1,1]){
  box(2.2,.48,150,mats.concrete,side*8.6,-.28,-57,track);
  box(2.8,.09,150,mats.dark,side*10.9,-.44,-57,track);
  for(let z=-128;z<5;z+=5) box(.34,.02,1.4,mats.yellow,side*7.64,-.02,z,track);
}

// City props: mid-rise façades, platform lamps, signals and living trees.
const props=[];
function building(x,z,w,h,seed){
  const group=new THREE.Group(); group.position.set(x,0,z);scene.add(group);props.push({group,speed:.85,wrap:142});
  const colors=['#df9a69','#e9c48b','#91b9bd','#e37c5d','#a6b78a','#f0d59d'];
  const body=mat(colors[seed%colors.length],.93); box(w,h,w*.48,body,0,h/2,-1,group);
  box(w*1.07,.22,w*.53,mats.dark,0,h+.11,-1,group);
  const rows=Math.max(2,Math.floor(h/1.7));const cols=Math.max(2,Math.floor(w/1.15));
  for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){
    const wx=(c-(cols-1)/2)*(w/(cols+.3));const wy=1+r*(h-1)/rows;
    box(.48,.62,.055,(r+c+seed)%4===0?mats.yellow:mats.glass,wx,wy,-.73,group);
    if(seed%3===0) box(.55,.07,.11,mats.white,wx,wy-.4,-.68,group);
  }
  if(seed%4===0){box(w*.28,.5,.08,mats.red,0,h*.69,-.69,group);}
}
for(let i=0;i<13;i++){
 building(-10.1,-i*10-8,4.6+((i*7)%3),8+((i*13)%13),i);
 building(10.2,-i*10-13,4.3+((i*5)%3),9+((i*11)%12),i+2);
}
function lamp(x,z){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);props.push({group:g,speed:1,wrap:142});cyl(.08,.12,4,mats.dark,0,2,0,g);box(.8,.09,.12,mats.dark,x>0?-.34:.34,3.9,0,g);const glow=new THREE.Mesh(new THREE.BoxGeometry(.47,.07,.18),new THREE.MeshBasicMaterial({color:0xffe6a6}));glow.position.set(x>0?-.65:.65,3.83,0);g.add(glow);}
for(let i=0;i<12;i++){lamp(-7.4,-i*12-4);lamp(7.4,-i*12-10)}
function tree(x,z){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);props.push({group:g,speed:.75,wrap:142});cyl(.22,.33,2.1,mats.brick,0,1,0,g);for(let j=0;j<3;j++)sphere(1.05-j*.17,mat(j===1?'#79b956':'#58a64b'),0,2.1+j*.58,0,g,10);}
for(let i=0;i<14;i++){tree(-6.7,-i*10-3);tree(6.7,-i*11-7)}

// Distant overhead cable and animated commuter aircraft, visible beyond the stations.
for(let i=0;i<3;i++){const wire=cyl(.018,.018,46,mats.steel,0,8.3,-40-i*14,scene,6);wire.rotation.z=Math.PI/2;}
const aircraft=new THREE.Group();scene.add(aircraft);aircraft.position.set(20,15,-44);
const planeBody=cyl(.22,.33,5,mats.white,0,0,0,aircraft,12);planeBody.rotation.x=Math.PI/2;
const wing=box(5,.09,.85,mats.white,0,.02,.15,aircraft);wing.rotation.y=.02;
const tail=box(1.2,.07,.7,mats.white,0,.05,-2,aircraft);tail.rotation.y=.1;
for(const x of [-1.7,1.7]){const engine=cyl(.28,.32,1.1,mats.trainBlue,x,-.18,.55,aircraft,12);engine.rotation.x=Math.PI/2;}

// Runner and inspector are articulated with real joints, swing and squash animation.
function makeCharacter({shirt='#e96746',pants='#243847',hair='#272a2a',cap=false}={}){
 const root=new THREE.Group();const rig=new THREE.Group();root.add(rig);scene.add(root);
 const shirtMat=mat(shirt,.54),pantsMat=mat(pants,.78),hairMat=mat(hair,.9);
 cyl(.33,.31,.83,shirtMat,0,1.48,0,rig,14);
 const neck=cyl(.12,.13,.2,mats.skin,0,1.97,0,rig,12);sphere(.25,mats.skin,0,2.18,0,rig,14);
 sphere(.265,hairMat,0,2.34,-.025,rig,12);
 if(cap){const cp=cyl(.265,.265,.08,mat('#263c45'),0,2.47,0,rig,14);box(.34,.035,.3,mat('#263c45'),0,2.44,.17,rig);}
 box(.11,.045,.025,mats.dark,-.1,2.18,.236,rig);box(.11,.045,.025,mats.dark,.1,2.18,.236,rig);
 const limbs={};
 for(const side of [-1,1]){
  const arm=new THREE.Group();arm.position.set(side*.36,1.77,0);rig.add(arm);cyl(.115,.13,.52,shirtMat,0,-.21,0,arm,10);cyl(.105,.09,.38,mats.skin,0,-.64,.01,arm,10);sphere(.11,mats.skin,0,-.84,.03,arm,10);limbs[side<0?'la':'ra']=arm;
  const leg=new THREE.Group();leg.position.set(side*.17,1.12,0);rig.add(leg);cyl(.16,.19,.58,pantsMat,0,-.25,0,leg,10);cyl(.11,.14,.48,mats.skin,0,-.72,.015,leg,10);box(.27,.16,.46,mat('#f0e8d5'),0,-.98,.08,leg);box(.28,.06,.48,mats.shoe,0,-1.07,.08,leg);limbs[side<0?'ll':'rl']=leg;
 }
 const bag=box(.36,.43,.2,mat('#344c4e'),-.3,1.49,-.2,rig);bag.rotation.z=-.12;
 return {root,rig,limbs,shirtMat,pantsMat,hairMat};
}
const runner=makeCharacter({shirt:'#278bbd',pants:'#263b47',hair:'#282624'});runner.root.position.set(0,0,0);runner.root.rotation.y=Math.PI;
const inspector=makeCharacter({shirt:'#d94d37',pants:'#34393a',hair:'#3b342b',cap:true});inspector.root.position.set(0,0,3.05);inspector.root.rotation.y=Math.PI;inspector.root.scale.setScalar(.91);
// Chaser baton, separate from player to ensure the runner never carries a weapon.
const baton=cyl(.055,.055,.8,mat('#563c29'),.4,1.14,.12,inspector.rig,8);baton.rotation.z=-.45;inspector.limbs.ra.rotation.x=-1.5;inspector.limbs.ra.rotation.z=-.15;
// Board is a compact, textured skateboard-like deck with wheels, not held in hand.
const boardGroup=new THREE.Group();runner.root.add(boardGroup);boardGroup.position.set(0,.16,.14);boardGroup.visible=false;
const deck=box(.72,.1,1.35,mat('#ff9b4b',.3,.12),0,0,0,boardGroup);deck.rotation.x=-.04;
box(.54,.035,.86,mat('#222d33'),0,.065,0,boardGroup);
for(const x of [-.25,.25])for(const z of [-.42,.42]){cyl(.11,.11,.08,mat('#d9dfd3',.4,.5),x,-.13,z,boardGroup,12).rotation.z=Math.PI/2;sphere(.095,mat('#47a4bc',.3),x,-.18,z,boardGroup,10);}

// Detailed metro car used in the opening escape and the caught sequence.
const train=new THREE.Group();scene.add(train);train.position.set(0,0,-18);
box(7.2,3.15,22,mats.trainBlue,0,2.15,0,train);box(7.24,.24,22,mats.trainTrim,0,.72,0,train);box(7.24,.16,22,mats.red,0,3.62,0,train);
for(const side of [-1,1]){
 for(let z=-9;z<=9;z+=3.25){box(.055,1.05,2.15,mats.window,side*3.63,2.57,z,train);box(.065,.08,2.2,mats.trainTrim,side*3.67,3.12,z,train);}
 for(const z of [-7.4,-2.45,2.45,7.4])box(.08,2.05,.12,mats.trainTrim,side*3.68,1.9,z,train);
}
box(7.25,.18,21,mats.dark,0,3.78,0,train);
for(let z=-8.8;z<=8.8;z+=4.4){for(const x of [-2.4,2.4]){cyl(.43,.43,.28,mats.dark,x,.42,z,train,14).rotation.z=Math.PI/2;cyl(.24,.24,.3,mats.steel,x,.42,z,train,12).rotation.z=Math.PI/2;}}
// Front headlamps and destination panel, kept visible at the end of each loop.
box(5.7,.46,.16,mat('#263b42'),0,3.24,11.08,train);box(1.6,.36,.12,mat('#c4d496'),0,3.25,11.18,train);
for(const x of [-2.5,2.5])sphere(.17,mat('#fff0b2',.25,.1),x,1.08,11.18,train,12);
train.visible=false;

const pickups=[];const obstacles=[];const effects=[];
function addPickup(kind,lane,z){
 const g=new THREE.Group();scene.add(g);g.position.set(lanes[lane],1,z);let mesh;
 if(kind==='coin'){mesh=new THREE.Mesh(new THREE.TorusGeometry(.31,.105,8,16),mats.coin);mesh.rotation.y=Math.PI/2;mesh.rotation.x=Math.PI/2;g.add(mesh);cyl(.075,.075,.08,mats.coin,0,0,0,g,10).rotation.z=Math.PI/2;}
 else if(kind==='key'){mesh=new THREE.Group();g.add(mesh);cyl(.09,.09,.35,mats.yellow,0,.02,0,mesh,10);cyl(.16,.16,.08,mats.yellow,0,.18,0,mesh,10);box(.11,.12,.07,mats.dark,0,.19,.04,mesh);}
 else if(kind==='box'){box(.62,.62,.62,mat('#d57845',.32,.22),0,0,0,g);box(.66,.12,.68,mats.yellow,0,0,0,g);box(.11,.69,.69,mats.yellow,0,0,0,g);}
 else if(kind==='shield'){mesh=new THREE.Mesh(new THREE.OctahedronGeometry(.46),mat('#75d5e3',.22,.38));g.add(mesh);}
 else if(kind==='magnet'){mesh=new THREE.Mesh(new THREE.TorusGeometry(.31,.11,8,15,Math.PI),mat('#f48451',.28,.2));mesh.rotation.z=Math.PI/2;g.add(mesh);}
 else if(kind==='letter'){const letter=['M','E','T','R','O'][Math.min(letterProgress,4)];const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle='#d4ff54';ctx.beginPath();ctx.roundRect(14,14,100,100,18);ctx.fill();ctx.fillStyle='#18251c';ctx.font='bold 82px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(letter,64,68);const texture=new THREE.CanvasTexture(canvas);mesh=new THREE.Mesh(new THREE.PlaneGeometry(.75,.75),new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide}));g.add(mesh);}
 pickups.push({group:g,kind,lane,z,phase:Math.random()*6});return g;
}
function addObstacle(type,lane,z){
 const g=new THREE.Group();scene.add(g);g.position.set(lanes[lane],0,z);
 if(type==='barrier'){
  box(1.65,.23,.25,mats.red,0,1.03,0,g);box(.18,1.2,.22,mats.yellow,-.66,.53,0,g);box(.18,1.2,.22,mats.yellow,.66,.53,0,g);box(1.7,.12,.25,mats.white,0,.75,.02,g);
 }else if(type==='crate'){
  box(1.5,1.32,1.1,mat('#a86d48'),0,.67,0,g);for(const x of [-.53,.53])box(.08,1.28,.07,mats.yellow,x,.67,.57,g);box(1.45,.09,.08,mats.yellow,0,.68,.58,g);
 }else if(type==='sign'){
  box(1.7,.18,.22,mats.red,0,1.8,0,g);cyl(.075,.09,1.8,mats.dark,-.7,.9,0,g,8);cyl(.075,.09,1.8,mats.dark,.7,.9,0,g,8);
 }else if(type==='train'){
  box(1.9,2.8,2.1,mats.trainBlue,0,1.4,0,g);box(1.82,.9,.05,mats.window,0,2.04,1.06,g);box(2,.16,2.2,mats.trainTrim,0,.6,0,g);for(const x of [-.65,.65])cyl(.25,.25,.2,mats.dark,x,.32,.35,g,10).rotation.z=Math.PI/2;
 }
 obstacles.push({group:g,type,lane,z,hit:false});return g;
}
function puff(x,y,z,color='#d4ff54'){
 const m=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8}));m.position.set(x,y,z);scene.add(m);effects.push({mesh:m,life:.5});
}
const names=['Nova','Rivet','Sol','Mika','Juno','Ace','Kite','Echo','Taro','Lux','Pax','Indie','Cruz','Skye','Rory','Zed','Cleo','Ash','Rio','Nix','Sage','Milo','Vega','Luca','Tess','Iris','Orion','Maya','Finn','Zuri','Arlo','Rey','Koda','Remy','Lena','Dax','Ari','Lio','Nora','Eden','Jett','Uma','Kai','Noa','Moss','Mara','Tavi','Eli','Yuki','Rae'];
const palette=['#278bbd','#e95d48','#8d67b2','#e2a84b','#4283b5','#df5378','#77a451','#556d91','#cc704b','#4f8d92'];
const missions=[{label:'Collect 20 coins',goal:20,type:'coin'},{label:'Run 500 metres',goal:500,type:'distance'},{label:'Collect 2 keys',goal:2,type:'key'}];
let missionIndex=0, missionProgress=0;
let mode='menu', lane=1, speed=17, distance=0, runCoins=0, runKeys=0, elapsed=0, spawnClock=0, coinClock=0, powerType='', powerLeft=0, jumpLeft=0, slideLeft=0, introLeft=0, endingTrain=0, letterProgress=0;
let introAnim=false, toastTimer=0, raf=0, lastTime=performance.now(), lastLaneInput=0;
function saveNow(){save.coins=Math.max(0,Math.floor(save.coins));persist();ui.coins.textContent=save.coins.toLocaleString();}
function toast(message){ui.toast.textContent=message;ui.toast.classList.add('show');toastTimer=2.1;}
function sound(frequency=600,duration=.08,type='sine',volume=.05){if(!save.sound)return;try{const ctx=window.audioContext||(window.audioContext=new AudioContext());if(ctx.state==='suspended')ctx.resume();const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=type;osc.frequency.value=frequency;gain.gain.setValueAtTime(volume,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration);}catch{}}
function updateHUD(){ui.distance.textContent=String(Math.floor(distance)).padStart(3,'0');ui.runCoins.textContent=runCoins;ui.keys.textContent=save.keys+runKeys;ui.mission.textContent=missions[missionIndex].label;ui.missionProgress.style.width=`${Math.min(100,missionProgress/missions[missionIndex].goal*100)}%`;ui.power.classList.toggle('show',!!powerType);ui.power.firstChild.textContent=powerType?`✦ ${powerType.toUpperCase()} `:'✦';ui.powerTime.textContent=powerLeft.toFixed(1);}
function setMissionProgress(type,amount=1){const m=missions[missionIndex];if(m.type!==type)return;missionProgress+=amount;if(missionProgress>=m.goal){save.coins+=150;saveNow();toast('MISSION COMPLETE  +150 ✦');missionIndex=(missionIndex+1)%missions.length;missionProgress=0;}}
function setupRun(){for(const o of obstacles)scene.remove(o.group);for(const p of pickups)scene.remove(p.group);obstacles.length=0;pickups.length=0;lane=1;speed=17;distance=0;runCoins=0;runKeys=0;elapsed=0;spawnClock=.9;coinClock=.7;powerLeft=0;powerType='';jumpLeft=0;slideLeft=0;endingTrain=0;inspector.root.position.set(lanes[lane],0,3.05);runner.root.position.set(0,0,0);runner.root.rotation.set(0,Math.PI,0);train.position.set(0,0,-18);train.visible=true;boardGroup.visible=save.board;ui.hud.hidden=false;ui.start.hidden=true;ui.caught.hidden=true;ui.pause.hidden=true;mode='intro';introLeft=1.65;introAnim=true;updateHUD();}
function begin(){if(mode==='menu'||mode==='caught')setupRun();}
function moveLane(direction){if(mode!=='running'&&mode!=='intro')return;lane=Math.max(0,Math.min(2,lane+direction));lastLaneInput=performance.now();sound(270,.055,'triangle',.025);}
function jump(){if(mode!=='running'&&mode!=='intro')return;if(slideLeft>0)return;jumpLeft=.72;sound(420,.09,'triangle',.035);}
function slide(){if(mode!=='running'&&mode!=='intro')return;if(jumpLeft>0)return;slideLeft=.7;sound(180,.08,'sawtooth',.018);}
function startPower(kind){powerType=kind;powerLeft=kind==='shield'?10:kind==='magnet'?8:7;toast(kind==='shield'?'SHIELD ONLINE':'MAGNET ONLINE');sound(760,.18,'sine',.035);}
function collect(p){const k=p.kind;scene.remove(p.group);p.got=true;
 if(k==='coin'){runCoins++;save.totalCoins++;sound(800+Math.min(runCoins,8)*30,.05,'sine',.04);setMissionProgress('coin');}
 else if(k==='key'){runKeys++;sound(940,.12,'triangle',.05);setMissionProgress('key');toast('RAIL KEY FOUND');}
 else if(k==='letter'){letterProgress++;sound(720+letterProgress*50,.09,'triangle',.04);if(letterProgress>=5){letterProgress=0;save.coins+=250;runCoins+=250;saveNow();toast('METRO COMPLETE  +250 ✦');}else toast(`CITY LETTER  ${letterProgress}/5`);}
 else if(k==='box'){const award=40+Math.floor(Math.random()*91);save.coins+=award;save.keys+=Math.random()<.28?1:0;runCoins+=award;toast(`MYSTERY BOX  +${award} ✦`);sound(660,.2,'triangle',.05);}
 else startPower(k);
}
function spawnWave(){
 const lanePick=Math.floor(Math.random()*3), types=['barrier','crate','sign','train'];const type=types[Math.floor(Math.random()*types.length)];
 addObstacle(type,lanePick,-70);
 const open=[0,1,2].filter(l=>l!==lanePick)[Math.floor(Math.random()*2)];
 // Reward a readable line through the open lane, with a short jump/slide lesson early.
 for(let i=0;i<6;i++)addPickup('coin',open,-59-i*2.2);
 if(Math.random()<.24)addPickup(Math.random()<.5?'key':'box',open,-76);
 if(Math.random()<.14)addPickup('letter',open,-83);
 if(Math.random()<.15)addPickup(Math.random()<.5?'shield':'magnet',Math.floor(Math.random()*3),-91);
 if(Math.random()<.36){const second=(lanePick+1+Math.floor(Math.random()*2))%3;addObstacle(Math.random()<.5?'crate':'barrier',second,-99);}
}
function caught(){if(mode!=='running'&&mode!=='intro')return;mode='caught';ui.hud.hidden=true;ui.caught.hidden=false;save.runs++;save.coins+=runCoins;save.keys+=runKeys;save.best=Math.max(save.best,Math.floor(distance));saveNow();$('final-distance').innerHTML=`${Math.floor(distance)} <small>m</small>`;$('final-coins').textContent=`✦ ${runCoins}`;$('best-distance').innerHTML=`${save.best} <small>m</small>`;train.visible=true;train.position.set(-15,0,-8);endingTrain=1.8;inspector.root.position.set(lanes[lane],0,2.4);sound(110,.4,'sawtooth',.045);}
function handleCollision(o){
 if(o.hit)return;o.hit=true;
 if(powerType==='shield'||save.board){
  if(powerType==='shield'){powerLeft=0;powerType='';}else{save.board=false;boardGroup.visible=false;persist();}
  puff(lanes[lane],1,0,'#8ceaff');toast('CLEAN GETAWAY  •  SHIELD USED');sound(220,.24,'triangle',.04);return;
 }
 if(jumpLeft>0&&o.type!=='train')return;
 if(slideLeft>0&&o.type==='barrier')return;
 caught();
}
function updateWorld(dt){
 const active=mode==='running'||mode==='intro';const moveSpeed=active?speed:(mode==='caught'?Math.max(0,12*endingTrain):2.5);
 track.position.z=(track.position.z+moveSpeed*dt)%2.4;
 for(const p of props){p.group.position.z+=moveSpeed*dt*p.speed;if(p.group.position.z>8)p.group.position.z-=p.wrap;}
 aircraft.position.x-=dt*2.1;if(aircraft.position.x<-24)aircraft.position.x=24;aircraft.position.y=14.8+Math.sin(elapsed*.35)*.35;aircraft.rotation.z=Math.sin(elapsed*.25)*.025;
 if(mode==='menu'){train.position.x=Math.sin(elapsed*.15)*.2;train.position.z=-18+Math.sin(elapsed*.28)*.2;return;}
 if(mode==='caught'){if(endingTrain>0){endingTrain=Math.max(0,endingTrain-dt);train.position.x=Math.min(0,train.position.x+dt*9);train.position.z=-8+Math.min(3,1.8-endingTrain)*1.7;}return;}
 if(!active)return;
 if(mode==='intro'){
  introLeft-=dt;const kickPhase=Math.max(0,1-introLeft/1.65);
  runner.limbs.rl.rotation.x=-Math.sin(kickPhase*Math.PI)*1.55;runner.limbs.ra.rotation.x=-.8*Math.sin(kickPhase*Math.PI);inspector.root.position.z=3.05+Math.sin(kickPhase*Math.PI)*.7;
  train.position.z-=dt*28;if(train.position.z<-65)train.visible=false;
  if(introLeft<=0){mode='running';introAnim=false;runner.limbs.rl.rotation.x=0;runner.limbs.ra.rotation.x=0;}
 }
 speed=Math.min(29,speed+dt*.13);distance+=moveSpeed*dt*1.7;setMissionProgress('distance',moveSpeed*dt*1.7);
 spawnClock-=dt;if(spawnClock<=0){spawnWave();spawnClock=Math.max(1.05,1.7-(speed-17)*.045)+Math.random()*.3;}
 for(const p of pickups){if(p.got)continue;p.group.position.z+=moveSpeed*dt;p.group.rotation.y+=dt*2.4;p.group.position.y=1+Math.sin(elapsed*3+p.phase)*.09;
  if(powerType==='magnet'&&p.kind==='coin'&&p.group.position.z>-15){p.lane=lane;p.group.position.x=THREE.MathUtils.damp(p.group.position.x,lanes[lane],5,dt);}
  if(Math.abs(p.group.position.z)<.95&&p.lane===lane)collect(p);
  if(p.group.position.z>8){scene.remove(p.group);p.got=true;}
 }
 for(const o of obstacles){if(o.hit)continue;o.group.position.z+=moveSpeed*dt;
  if(o.group.position.z>-.85&&o.group.position.z<.85&&o.lane===lane){
   if(o.type==='sign'&&slideLeft>0){o.hit=true;puff(lanes[lane],1.6,0,'#e9cd78');}
   else handleCollision(o);
  }
  if(o.group.position.z>9)o.hit=true;
 }
 if(powerLeft>0){powerLeft-=dt;if(powerLeft<=0){powerLeft=0;powerType='';}}
 if(jumpLeft>0)jumpLeft-=dt;if(slideLeft>0)slideLeft-=dt;
 inspector.root.position.x=THREE.MathUtils.damp(inspector.root.position.x,lanes[lane],1.2,dt);inspector.root.position.z=THREE.MathUtils.damp(inspector.root.position.z,mode==='running'?3.05:2.4,.7,dt);
 inspector.limbs.ll.rotation.x=Math.sin(elapsed*11)*.42;inspector.limbs.rl.rotation.x=-Math.sin(elapsed*11)*.42;inspector.limbs.la.rotation.x=Math.sin(elapsed*11+Math.PI)*.38;inspector.limbs.ra.rotation.x=-1.25+Math.sin(elapsed*11)*.24;
}
function updateCharacter(dt){
 const running=mode==='running'||mode==='intro';const bob=running?Math.abs(Math.sin(elapsed*11))*.075:Math.sin(elapsed*2)*.025;
 runner.root.position.x=THREE.MathUtils.damp(runner.root.position.x,lanes[lane],12,dt);
 runner.root.position.y=jumpLeft>0?Math.sin((.72-jumpLeft)/.72*Math.PI)*1.65: (slideLeft>0?-.28:0)+bob;
 runner.root.rotation.z=THREE.MathUtils.damp(runner.root.rotation.z,(lanes[lane]-runner.root.position.x)*-.16,8,dt);
 runner.rig.rotation.x=slideLeft>0?.78:0;
 if(running&&mode==='running'){
  const swing=Math.sin(elapsed*12.5);runner.limbs.ll.rotation.x=swing*.8;runner.limbs.rl.rotation.x=-swing*.8;runner.limbs.la.rotation.x=-swing*.6-.1;runner.limbs.ra.rotation.x=swing*.6-.1;
 }else if(mode==='menu'||mode==='caught'){
  runner.limbs.ll.rotation.x=0;runner.limbs.rl.rotation.x=0;runner.limbs.la.rotation.x=Math.sin(elapsed*2)*.08;runner.limbs.ra.rotation.x=0;
 }
 boardGroup.visible=save.board&&mode!=='caught';boardGroup.position.y=.14+Math.sin(elapsed*8)*.03;
}
function updateCamera(dt){const targetX=mode==='running'||mode==='intro'?runner.root.position.x*.19:0;camera.position.x=THREE.MathUtils.damp(camera.position.x,targetX,1.7,dt);camera.position.y=THREE.MathUtils.damp(camera.position.y,7.2,1.5,dt);camera.lookAt(targetX*.35,1.25,-10);}
function animate(now){raf=requestAnimationFrame(animate);const dt=Math.min(.04,(now-lastTime)/1000||0);lastTime=now;elapsed+=dt;if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)ui.toast.classList.remove('show');}updateWorld(dt);updateCharacter(dt);updateCamera(dt);for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.life-=dt;e.mesh.scale.multiplyScalar(1+dt*3);e.mesh.material.opacity=Math.max(0,e.life*1.7);if(e.life<=0){scene.remove(e.mesh);effects.splice(i,1);}}if(mode==='running'||mode==='intro')updateHUD();renderer.render(scene,camera);}

const boardNames=['Metro Glide','Sunset Deck','Skyline Cruiser','Midnight Comet','Coastal Carve'];
function openPanel(panel){
 ui.drawer.hidden=false;document.querySelectorAll('.rail-btn').forEach(b=>b.classList.toggle('active',b.dataset.panel===panel));
 let html='';
 if(panel==='missions'){
  html=`<span class="kicker"><i></i> RUN SMARTER</span><h3>DAILY MISSIONS</h3><p class="sub">Stack rewards while you own the rails.</p>`+missions.map((m,i)=>`<div class="mission-row"><div><strong>${m.label}</strong><small>${i===missionIndex?`${Math.floor(missionProgress)} / ${m.goal} progress`:'Ready for your next run'}</small></div><span class="reward">+150 ✦</span></div>`).join('')+`<div class="mission-row"><div><strong>Personal best</strong><small>${save.best} metres · ${save.runs} runs</small></div><span class="reward">🏆</span></div>`;
 }else if(panel==='shop'){
  html=`<span class="kicker"><i></i> FIND YOUR STYLE</span><h3>RUNNER ROSTER</h3><p class="sub">50 unique runners. Pick a look, own the run.</p><div class="roster-list">`+names.map((name,i)=>{const owned=save.ownedCharacters.includes(i),selected=save.character===i,price=1500;return `<div class="item-row"><span class="item-emoji" style="color:${palette[i%palette.length]}">●</span><div style="flex:1"><strong>${name}${selected?' · SELECTED':''}</strong><small>Runner ${String(i+1).padStart(2,'0')} · ${owned?'Unlocked':'Street-ready'}</small></div>${owned?`<button class="mini-btn" data-select-character="${i}" ${selected?'disabled':''}>${selected?'EQUIPPED':'SELECT'}</button>`:`<button class="mini-btn" data-buy-character="${i}">✦ ${price}</button>`}</div>`;}).join('')+`</div>`;
 }else if(panel==='boards'){
  html=`<span class="kicker"><i></i> RIDE THE ESCAPE</span><h3>SURFER BOARDS</h3><p class="sub">A board turns one collision into a smooth save. Each deck costs 1,500 ✦.</p>`+boardNames.map((name,i)=>{const owned=save.ownedBoards.includes(i),selected=save.board&&save.boardIndex===i;return `<div class="item-row"><span class="item-emoji">🛹</span><div style="flex:1"><strong>${name}${selected?' · EQUIPPED':''}</strong><small>${owned?'One-hit hover shield':'Premium deck · 1,500 ✦'}</small></div>${owned?`<button class="mini-btn" data-equip-board="${i}">${selected?'ON BOARD':'EQUIP'}</button>`:`<button class="mini-btn" data-buy-board="${i}">✦ 1,500</button>`}</div>`;}).join('');
 }else{
  const today=new Date().toISOString().slice(0,10),claimed=save.dailyClaim===today;
  html=`<span class="kicker"><i></i> YOUR MILESTONES</span><h3>REWARDS LOCKER</h3><p class="sub">A little something for showing up.</p><div class="mission-row"><div><strong>Daily mystery drop</strong><small>${claimed?'Come back tomorrow':'Claim 120 coins + 1 key'}</small></div><button class="mini-btn" id="daily-claim" ${claimed?'disabled':''}>${claimed?'CLAIMED':'CLAIM'}</button></div><div class="mission-row"><div><strong>First getaway</strong><small>${save.runs>0?'Earned':'Complete one run'}</small></div><span class="reward">${save.runs>0?'✓':'🔒'}</span></div><div class="mission-row"><div><strong>Coin collector</strong><small>${save.totalCoins} coins collected overall</small></div><span class="reward">${save.totalCoins>=100?'🏆':'✦'}</span></div><div class="mission-row"><div><strong>Metro letters</strong><small>Gather M · E · T · R · O on a run</small></div><span class="reward">+250 ✦</span></div>`;
 }
 ui.drawerContent.innerHTML=html;
}
function buyCharacter(index){const price=1500;if(save.ownedCharacters.includes(index)){save.character=index;toast(`${names[index]} SELECTED`);}else if(save.coins>=price){save.coins-=price;save.ownedCharacters.push(index);save.character=index;toast(`${names[index]} UNLOCKED`);sound(700,.2,'triangle',.04);}else toast(`NEED ${price-save.coins} MORE ✦`);applyCharacter();saveNow();openPanel('shop');}
function applyCharacter(){const index=save.character||0;runner.shirtMat.color.set(palette[index%palette.length]);runner.pantsMat.color.set(palette[(index+3)%palette.length]);}
function onDrawerClick(event){const t=event.target.closest('button');if(!t)return;
 if(t.dataset.buyCharacter!==undefined){buyCharacter(Number(t.dataset.buyCharacter));return;}
 if(t.dataset.selectCharacter!==undefined){buyCharacter(Number(t.dataset.selectCharacter));return;}
 if(t.dataset.buyBoard!==undefined){const i=Number(t.dataset.buyBoard);if(save.coins>=1500){save.coins-=1500;save.ownedBoards.push(i);save.boardIndex=i;save.board=true;toast(`${boardNames[i]} UNLOCKED  •  SHIELD READY`);sound(680,.2,'triangle',.04);}else toast('A BOARD COSTS 1,500 ✦');saveNow();openPanel('boards');return;}
 if(t.dataset.equipBoard!==undefined){save.boardIndex=Number(t.dataset.equipBoard);save.board=true;toast(`${boardNames[save.boardIndex]} EQUIPPED`);saveNow();openPanel('boards');return;}
 if(t.id==='daily-claim'){const today=new Date().toISOString().slice(0,10);if(save.dailyClaim!==today){save.dailyClaim=today;save.coins+=120;save.keys+=1;saveNow();toast('DAILY DROP  +120 ✦  +1 KEY');openPanel('rewards');}}
}
$('start-btn').addEventListener('click',()=>{if(window.audioContext?.state==='suspended')window.audioContext.resume();begin();});
$('restart-btn').addEventListener('click',begin);
$('pause-btn').addEventListener('click',()=>{if(mode==='running'||mode==='intro'){mode='paused';ui.pause.hidden=false;}});
$('resume-btn').addEventListener('click',()=>{mode='running';ui.pause.hidden=true;lastTime=performance.now();});
$('quit-btn').addEventListener('click',()=>{mode='caught';ui.pause.hidden=true;ui.hud.hidden=true;ui.caught.hidden=false;save.best=Math.max(save.best,Math.floor(distance));saveNow();$('final-distance').innerHTML=`${Math.floor(distance)} <small>m</small>`;$('final-coins').textContent=`✦ ${runCoins}`;$('best-distance').innerHTML=`${save.best} <small>m</small>`;});
$('sound-toggle').addEventListener('click',e=>{save.sound=!save.sound;e.currentTarget.textContent=save.sound?'♫':'♪';e.currentTarget.style.color=save.sound?'':'#ff704b';saveNow();if(save.sound)sound(500,.07);});
$('drawer-close').addEventListener('click',()=>{ui.drawer.hidden=true;document.querySelectorAll('.rail-btn').forEach(b=>b.classList.remove('active'));});
ui.drawerContent.addEventListener('click',onDrawerClick);
document.querySelectorAll('.rail-btn').forEach(b=>b.addEventListener('click',()=>{const opening=ui.drawer.hidden||!b.classList.contains('active');if(!opening){ui.drawer.hidden=true;b.classList.remove('active');return;}openPanel(b.dataset.panel);}));
window.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft'||e.key.toLowerCase()==='a')moveLane(-1);if(e.key==='ArrowRight'||e.key.toLowerCase()==='d')moveLane(1);if(e.key==='ArrowUp'||e.key===' ')jump();if(e.key==='ArrowDown'||e.key.toLowerCase()==='s')slide();if(e.key==='Escape'&&mode==='running')$('pause-btn').click();if(e.key==='Enter'&&(mode==='menu'||mode==='caught'))begin();});
let pointerStart=null;renderer.domElement.addEventListener('pointerdown',e=>{pointerStart={x:e.clientX,y:e.clientY,time:performance.now()};});renderer.domElement.addEventListener('pointerup',e=>{if(!pointerStart)return;const dx=e.clientX-pointerStart.x,dy=e.clientY-pointerStart.y;pointerStart=null;if(mode==='menu'||mode==='caught')return;if(Math.max(Math.abs(dx),Math.abs(dy))<26)return;if(Math.abs(dx)>Math.abs(dy))moveLane(dx<0?-1:1);else if(dy<0)jump();else slide();});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));});
applyCharacter();if(!save.sound){$('sound-toggle').textContent='♪';$('sound-toggle').style.color='#ff704b';}updateHUD();requestAnimationFrame(animate);
