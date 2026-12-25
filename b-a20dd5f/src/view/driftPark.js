// Shared skid pad at twilight. The painted circles meet for figure-eight runs.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js';
import { furniture, randomStream } from './props.js';

function paint(size, draw) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  draw(cv.getContext('2d'));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function asphalt(map, aniso) {
  const rand = randomStream(78);
  const t = paint(2048, g => {
    const scale = 1024 / map.fence;
    g.fillStyle='#4e505d';
    g.fillRect(0,0,2048,2048);
    g.translate(1024,1024);
    g.scale(scale,scale);
    g.strokeStyle='#272438';
    g.lineWidth=.08;
    for(let i=-72;i<=72;i+=12) {
      g.strokeRect(-78,i,156,12);
      g.strokeRect(i,-78,12,156);
    }
    const ring = (x,r,color,w) => {
      g.lineWidth=w;
      g.strokeStyle=color;
      g.beginPath(); g.arc(x,0,r,0,Math.PI*2); g.stroke();
    };
    map.pads.forEach((x,i) => {
      const accent = i ? '#ff466f' : '#00e2e9';
      ring(x,9,accent,1.15);
      ring(x,10.2,'#f2ede2',.17);
      ring(x,map.radius+6,accent,.34);
      g.setLineDash([2.5,1.4]);
      ring(x,map.radius,'#f6f2d6',.34);
      g.setLineDash([]);
      g.font='italic bold 6px sans-serif';
      g.fillStyle='#eae6d9';
      g.textAlign='center';
      g.fillText('0'+(i+1),x,2);
      for(let j=0;j<48;j++) {
        const a = rand()*Math.PI*2, r=12+rand()*15;
        for(const side of [-.8,.8]) {
          g.beginPath(); g.arc(x+2*Math.sin(a),3*Math.cos(a),r+side,a,a+rand()*4);
          g.lineWidth=.29; g.strokeStyle='rgba(12,10,19,0.22)'; g.stroke();
        }
      }
    });
    g.strokeStyle='#ffb143'; g.lineWidth=.34; g.strokeRect(-72,-72,144,144);
    g.fillStyle='#ffe59e';
    for (const x of [-5,5]) g.fillRect(x-.14,20,.28,46);
    for (let y=0;y<3;y++) for (let x=-6;x<6;x++) {
      g.fillStyle=(x+y)%2 ? '#e6e2cf' : '#242633';
      g.fillRect(x,42+y,1,1);
    }
    for(let i=0;i<5;i++){
      g.beginPath();g.moveTo(-2,14+i*5);g.lineTo(0,12+i*5);g.lineTo(2,14+i*5);
      g.lineWidth=.68;g.strokeStyle='#fff1c4';g.stroke();
    }
    // Pools of light from the perimeter masts, baked once.
    for (const side of [-1,1]) for (let i=-60;i<=60;i+=30) {
      const x = side*66;
      const grad=g.createRadialGradient(x,i,0,x,i,29);
      grad.addColorStop(0,side>0?'#ff79ab66':'#76deff66');grad.addColorStop(1,'#fff0');
      g.fillStyle=grad;g.fillRect(x-29,i-29,58,58);
    }
    const data=g.getImageData(0,0,2048,2048);
    for(let i=0;i<data.data.length;i+=4){
      const noise=(rand()-.5)*24;
      for(let j=0;j<3;j++) data.data[i+j]+=noise;
    }
    g.putImageData(data,0,0);
  });
  t.anisotropy=aniso;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(map.fence*2,map.fence*2),
    new THREE.MeshStandardMaterial({map:t,roughness:.78}));
  road.rotation.x=-Math.PI/2;
  road.receiveShadow=true;
  return road;
}

function sign(group,x,z,yaw) {
  const texture = paint(512,g=>{
    g.fillStyle='#121522'; g.fillRect(0,0,512,512);
    g.scale(1,5);
    g.font='italic 900 62px sans-serif';
    g.fillStyle='#f6faff';g.fillText('TAEES',32,75);
    g.fillStyle='#ff557f';g.fillText('DRIFT',265,75);
    g.fillStyle='#75ffff';g.fillRect(0,0,512,4);
    g.fillStyle='#ff557f';g.fillRect(0,98,512,5);
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(32,6.4),
    new THREE.MeshBasicMaterial({ map:texture, toneMapped:false }));
  panel.position.set(x,7,z);panel.rotation.y=yaw;
  group.add(panel);
}

export function driftPark(grid,map,aniso) {
  const group=new THREE.Group(), rand=randomStream(991);
  group.add(asphalt(map,aniso));
  const {box,put,finish}=furniture(group);
  const cone = new THREE.CylinderGeometry(.045,.32,1,12);
  const stripe = new THREE.CylinderGeometry(.138,.18,1,12);
  for (const x of map.pads) for(let i=0;i<12;i++){
    const theta=i*Math.PI/6, a=x+Math.cos(theta)*9,b=Math.sin(theta)*9;
    box('#252432',a,.06,b,.76,.12,.76);
    put(cone,'#ff5714',a,.59,b,1,1,1);
    put(stripe,'+#ffffff',a,.68,b,1,.16,1);
  }
  const r=map.fence;
  const halos = [];
  for(const side of [-1,1]){
    const accent = side>0 ? '+#ff387a' : '+#41edff';
    for(let i=-r+3;i<r;i+=6){
      const paint = i%4===1 || i%4===-3 ? '#cf2449' : '#f0ebdf';
      box(paint,side*r,.65,i,1,1.3,5.98);
      box(paint,i,.65,side*r,5.98,1.3,1);
    }
    box(accent,side*r,1.36,0,1.1,.14,2*r);
    box(accent,0,1.36,side*r,2*r,.14,1.1);
    for(let j=-60;j<=60;j+=30){
      const x=side*(r+1);
      box('#292c38',x,8,j,.32,16,.32);
      box('#292c38',x,16,j,.66,2.5,5.8);
      for(const height of [15.5,16.5]) for(let k=-2;k<=2;k++)
        box('+#f4ffff',x-side*.36,height,j+k,.2,.78,.8);
      halos.push(x-side,16,j);
    }
    // Grandstands behind the side walls, with striped seating and lit awnings.
    for(let i=0;i<10;i++) box(i%3 ? '#33384f' : '#93425f',side*(r+6+i),1+i*.56,0,1.2,.7,94);
    for(let i=-45;i<=45;i+=15) box('#202439',side*(r+15),5,i,.4,11,.4);
    box('#333445',side*(r+9),10,0,16,.56,98);
    box(accent,side*(r+1),10,0,.32,.36,98);
    for(const x of [-14,14]) box('#24283e',x,5,side*(r+1),1.1,10,1);
    sign(group,0,side*r,side<0?0:Math.PI);
    for(let i=-69;i<70;i+=5){
      if(Math.abs(i)<19) continue;
      for(const up of [-1,1]) box(accent,i,3.6+up*.55,side*r,2.1,.55,.2).rotation.z=up*Math.sign(i)*.62;
    }
    // Silhouettes and lit windows beyond the safety wall.
    for(let i=0;i<35;i++){
      const x=i*8-136, z=side*(112+rand()*58), h=9+rand()**2*38;
      box('#2a263e',x,h/2,z,7,h,8);
      if(i%4===0) box(accent,x,h,z,7.1,.28,8.1);
      for(let y=7;y<h;y+=2) if(rand()>.35)
        box(rand()>.5?'+#ffca91':'+#b4cbff',x,y,z-side*4.1,rand()*4+2,.42,.1);
    }
  }
  const glow=paint(64,g=>{
    const fade=g.createRadialGradient(32,32,1,32,32,32);
    fade.addColorStop(0,'#fff');fade.addColorStop(.25,'#a8d9ff80');fade.addColorStop(1,'#88ccff00');
    g.fillStyle=fade;g.fillRect(0,0,64,64);
  });
  const stars=new THREE.BufferGeometry();
  stars.setAttribute('position',new THREE.Float32BufferAttribute(halos,3));
  group.add(new THREE.Points(stars,new THREE.PointsMaterial({size:22,map:glow,transparent:true,
    depthWrite:false,blending:THREE.AdditiveBlending})));
  finish();
  return { group, follow() {} };
}
