import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Visual proportions now prioritize the supplied site-plan image. Its printed
// dimensions contradict the illustration; do not treat the site as a survey.
export const DIMENSIONS = { width:128.016, depth:104, podiumFloor:4.572, podiumFloors:5, towerFloors:16, towerFloor:3.55, roof:22.86, towerRoof:79.66 };
let seed=4126;
const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};

export function roundedShape(w,d,r){
  const s=new THREE.Shape(),x=-w/2,y=-d/2;
  s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
  s.lineTo(x+w,y+d-r);s.quadraticCurveTo(x+w,y+d,x+w-r,y+d);
  s.lineTo(x+r,y+d);s.quadraticCurveTo(x,y+d,x,y+d-r);
  s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
}
function slabGeometry(w,d,r,h){const g=new THREE.ExtrudeGeometry(roundedShape(w,d,r),{depth:h,bevelEnabled:false,curveSegments:12});g.rotateX(-Math.PI/2);return g;}
function ringGeometry(w,d,r,h,t){const s=roundedShape(w,d,r);const hole=roundedShape(w-t*2,d-t*2,Math.max(.1,r-t));s.holes.push(new THREE.Path(hole.getPoints(16).reverse()));const g=new THREE.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:12});g.rotateX(-Math.PI/2);return g;}
function textureCanvas(w,h,paint){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;}

export function createModel(){
  const root=new THREE.Group();root.name='Lakeside Pavilion — concept reconstruction';
  const building=new THREE.Group();building.name='Architecture';root.add(building);
  const landscape=new THREE.Group();landscape.name='Landscape and furniture';root.add(landscape);
  const site=new THREE.Group();site.name='Site and promenade';root.add(site);
  const treePlacements=[],peoplePlacements=[],carPlacements=[];
  const buckets=new Map(),materials={};
  const mat=(name,color,opts={})=>{const m=new THREE.MeshStandardMaterial({color,roughness:.72,...opts});m.name=name;materials[name]=m;return m;};
  const ivory=mat('Honed limestone',0xe4e1d4,{roughness:.76});
  const edge=mat('Light slab edges',0xf0eee4,{roughness:.4});
  const stone=mat('Warm terrace stone',0xc6bca4,{roughness:.86});
  const bronze=mat('Champagne bronze',0x907451,{metalness:.68,roughness:.32});
  const dark=mat('Dark mullions',0x263e43,{metalness:.65,roughness:.29});
  const glass=mat('Blue low-e glazing',0x315b72,{metalness:.42,roughness:.17,envMapIntensity:1.35});
  const glass2=mat('Glazing variation',0x4a7186,{metalness:.48,roughness:.21,envMapIntensity:1.5});
  const railing=mat('Blue balcony glass',0x93bdc3,{metalness:.24,roughness:.2,transparent:true,opacity:.37,depthWrite:false,side:THREE.DoubleSide});
  const warm=mat('Warm interiors',0xead8ba,{emissive:0xffce91,emissiveIntensity:.4,roughness:.55});
  const soft=mat('Linen curtains',0xc2bcb0,{roughness:1});
  const wood=mat('Oiled timber',0x76604a,{roughness:.78});
  const earth=mat('Planting soil',0x454332,{roughness:1});
  const grass=mat('Meadow',0xd7dfbc,{roughness:1});
  const foliage=[mat('Foliage olive',0x344d24),mat('Foliage deep',0x243d25),mat('Foliage light',0x516332),mat('Foliage sage',0x4c6038)];
  const bark=mat('Tree bark',0x70604b);
  const asphalt=mat('Road asphalt',0x505958,{roughness:.95});
  const lines=mat('Road markings',0xc7c8b8,{roughness:1});
  asphalt.polygonOffset=true;asphalt.polygonOffsetFactor=-2;asphalt.polygonOffsetUnits=-2;
  lines.polygonOffset=true;lines.polygonOffsetFactor=-4;lines.polygonOffsetUnits=-4;
  const poolMat=mat('Turquoise pool basin',0x249fa8,{roughness:.26,metalness:.25});
  const poolTile=mat('Pool mosaics',0x39858b,{roughness:.5});
  const light=mat('Architectural lighting',0xffdc9c,{emissive:0xffc37b,emissiveIntensity:1.7,roughness:.3});
  const fabric=mat('Outdoor linen',0xf1e9d7,{roughness:1});
  const interiorFloor=mat('Interior floor plates',0xd9d4c8,{roughness:.7});
  const interiorCeiling=mat('Interior ceilings',0x3b332c,{roughness:.92,emissive:0x4a3522,emissiveIntensity:.18});
  const core=mat('Lift and service core',0x5e5a54,{roughness:.9});
  const lampPost=mat('Lamp posts',0x2c3133,{metalness:.7,roughness:.4});
  const leafTexture=textureCanvas(128,128,(c,w,h)=>{c.clearRect(0,0,w,h);c.strokeStyle='#4e6529';c.lineWidth=3;c.beginPath();c.moveTo(62,126);c.lineTo(67,8);c.stroke();for(let i=0;i<7;i++){const y=18+i*14;for(const side of[-1,1]){c.save();c.translate(64+side*12,y+5);c.rotate(side*-.75);c.fillStyle=['#879349','#687d39','#a5a662'][i%3];c.beginPath();c.ellipse(0,0,8,18,0,0,Math.PI*2);c.fill();c.restore();}}});
  const leaves=mat('Fine leaf clusters',0x627341,{map:leafTexture,alphaTest:.45,side:THREE.DoubleSide,roughness:.95});
  const paving=textureCanvas(1024,1024,(c,w,h)=>{c.fillStyle='#c8c5b9';c.fillRect(0,0,w,h);for(let i=0;i<120000;i++){const v=Math.floor(random()*40);c.fillStyle=`rgba(${120+v},${118+v},${109+v},.12)`;c.fillRect(random()*w,random()*h,2,2);}c.strokeStyle='#a6a89e';c.lineWidth=2;for(let i=0;i<=w;i+=256){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.stroke();c.beginPath();c.moveTo(0,i);c.lineTo(w,i);c.stroke();}});paving.repeat.set(18,12);
  const pave=mat('Promenade pavers',0xffffff,{map:paving,roughness:.9});
  const grassTex=textureCanvas(512,512,(c,w,h)=>{c.fillStyle='#8e976d';c.fillRect(0,0,w,h);for(let i=0;i<100000;i++){c.fillStyle=['#4d683a33','#a3a37455','#63733c44'][i%3];c.fillRect(random()*w,random()*h,1,3);}});grassTex.repeat.set(30,30);grass.map=grassTex;
  const woodTex=textureCanvas(512,512,(c,w,h)=>{c.fillStyle='#bca487';c.fillRect(0,0,w,h);for(let i=0;i<4500;i++){c.fillStyle=`rgba(65,43,25,${random()*.16})`;c.fillRect(random()*w,random()*h,random()*110+10,.8);}c.fillStyle='#514b3e';for(let j=0;j<512;j+=64)c.fillRect(0,j,512,2);});woodTex.repeat.set(6,6);wood.map=woodTex;
  function add(g,m,x=0,y=0,z=0,group=building,rotation){
    if(g.index)g=g.toNonIndexed();
    if(!g.getAttribute('uv'))g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    if(rotation)g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)));
    g.translate(x,y,z);const key=group.uuid+m.uuid;if(!buckets.has(key))buckets.set(key,{group,material:m,geometries:[]});buckets.get(key).geometries.push(g);return g;
  }
  function box(w,h,d,x,y,z,m=ivory,g=building,rot){return add(new THREE.BoxGeometry(w,h,d),m,x,y,z,g,rot);}
  function slab(w,d,r,h,x,y,z,m=ivory,g=building){return add(slabGeometry(w,d,r,h),m,x,y,z,g);}
  function ring(w,d,r,h,t,x,y,z,m=edge,g=building){return add(ringGeometry(w,d,r,h,t),m,x,y,z,g);}
  function cylinder(r1,r2,h,x,y,z,m=bronze,g=building){return add(new THREE.CylinderGeometry(r1,r2,h,10),m,x,y,z,g);}
  function beam(a,b,r,m=bronze,g=building,r2=r){const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),v=vb.clone().sub(va);const geom=new THREE.CylinderGeometry(r,r2,v.length(),8);geom.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize()));return add(geom,m,...va.add(vb).multiplyScalar(.5).toArray(),g);}
  function ribbon(points,width,y,m,group=site){const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,y,z)),false,'centripetal');const positions=[],uv=[];const count=Math.max(40,points.length*18);for(let i=0;i<count;i++){const quad=[];for(const t of[i/count,(i+1)/count]){const p=curve.getPoint(t),v=curve.getTangent(t);const n=new THREE.Vector3(-v.z,0,v.x).multiplyScalar(width/2);quad.push(p.clone().add(n),p.clone().sub(n));}for(const j of[0,2,1,1,2,3]){positions.push(...quad[j].toArray());uv.push(j%2,i/count*10);}}const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geom.computeVertexNormals();add(geom,m,0,0,0,group);return curve;}
  function shaped(points,y,h,m,group=site){const shape=new THREE.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();const geo=new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false});geo.rotateX(-Math.PI/2);add(geo,m,0,y,0,group);}
  function hedge(x,y,z,w=5,d=1.1){slab(w+.3,d+.3,.3,.42,x,y,z,stone,landscape);box(w,.12,d,x,y+.45,z,earth,landscape);for(let j=0;j<Math.max(3,w*1.5);j++){const geom=new THREE.SphereGeometry(.65,7,5);geom.scale(1,.65,.8);add(geom,foliage[j%3],x-w/2+random()*w,y+.75,z+(random()-.5)*d*.6,landscape);}}
  function tree(x,y,z,s=1){
    treePlacements.push({x,y,z,height:7*s,rotation:random()*Math.PI*2,type:random()>.6?1:0});
    return;
    cylinder(.2*s,.32*s,4.2*s,x,y+2.1*s,z,bark,landscape);
    for(let j=0;j<5;j++){const a=j*2.4;beam([x,y+2.5*s,z],[x+Math.cos(a)*1.3*s,y+4.2*s,z+Math.sin(a)*1.3*s],.08*s,bark,landscape);}
    for(let j=0;j<7;j++){const a=j*2.4,rr=Math.sqrt(random())*1.7*s,cx=x+Math.cos(a)*rr,cy=y+(4.3+random()*1.9)*s,cz=z+Math.sin(a)*rr;const geom=new THREE.IcosahedronGeometry(.85*s,1);geom.scale(1,.85,1);add(geom,foliage[j%4],cx,cy,cz,landscape);for(let k=0;k<32;k++){const theta=random()*Math.PI*2,phi=Math.acos(2*random()-1),rr=(.65+random()*.75)*s;add(new THREE.PlaneGeometry(.85*s,1.1*s),leaves,cx+Math.sin(phi)*Math.cos(theta)*rr,cy+Math.cos(phi)*rr*.85,cz+Math.sin(phi)*Math.sin(theta)*rr,landscape,[random()*Math.PI,random()*Math.PI,random()*Math.PI]);}}
  }
  // Palms are rendered by vegetation.js with textured fronds; the model only
  // records the approved positions and sizes.
  const palmPlacements=[];
  function palm(x,y,z,s=1){palmPlacements.push({x,y,z,scale:s,rotation:random()*Math.PI*2});}
  foliage.forEach(m=>m.side=THREE.DoubleSide);
  function lounger(x,y,z,angle=0){const g=new THREE.Group();const ca=Math.cos(angle),sa=Math.sin(angle);const local=(dx,dy,dz,w,h,d,m,rx=0)=>box(w,h,d,x+dx*ca+dz*sa,y+dy,z-dx*sa+dz*ca,m,landscape,[rx,angle,0]);local(0,.36,0,.76,.13,1.9,wood);local(0,.47,.22,.7,.15,1.37,fabric);local(0,.73,-.7,.7,.14,.78,fabric,-.58);for(const dx of[-.29,.29])for(const dz of[-.72,.72])local(dx,.19,dz,.06,.32,.06,dark);}
  function umbrella(x,y,z){cylinder(.045,.045,2.8,x,y+1.4,z,wood,landscape);const geo=new THREE.ConeGeometry(1.7,.65,8,1,true);add(geo,fabric,x,y+2.9,z,landscape);cylinder(.28,.36,.12,x,y+.06,z,stone,landscape);}
  function planterTree(x,y,z,s=.8){cylinder(1.6,1.45,.6,x,y+.3,z,stone,landscape);cylinder(1.47,1.47,.06,x,y+.61,z,earth,landscape);tree(x,y+.63,z,s);}
  const pools=[];
  function pool(w,d,x,y,z){slab(w+1.5,d+1.5,1.3,.3,x,y-.1,z,edge,building);slab(w,d,.8,.13,x,y+.17,z,poolTile,building);box(w-.4,.08,d-.4,x,y+.27,z,poolMat,building);box(w-.6,.18,1.4,x,y+.2,z+d/2-.9,poolTile,building);box(w-.6,.1,.7,x,y+.26,z+d/2-1.6,poolTile,building);pools.push({w:w-.35,d:d-.35,x,y:y+.32,z});for(let i=-w/2+2;i<w/2;i+=3.4)box(.04,.012,d-1,x+i,y+.32,z,edge);}
  // SITE PLAN: separate 60 ft public road, central gate/drop-off and rounded
  // horseshoe drive. This intentionally replaces the original generic road ring.
  slab(198,191,9,1.0,0,-.5,-23,stone,site);
  slab(196,189,8,.16,0,.5,-23,grass,site);
  slab(137,112,8,.18,0,.67,0,pave,site);
  box(310,.16,18.288,0,.68,-124,asphalt,site);
  box(310,.09,3.8,0,.65,-136,stone,site);box(310,.09,3.8,0,.65,-112.8,stone,site);
  const roadYellow=mat('Road centre yellow',0xc5b370,{roughness:1});
  for(const z of[-123.75,-124.25])box(310,.022,.15,0,.8,z,roadYellow,site);
  for(const x of[-82,82]){box(140,.18,.7,x,.85,-124,stone,site);box(140,.025,.18,x,.96,-124,roadYellow,site);}
  for(const z of[-119.4,-128.6])for(let x=-151;x<151;x+=10)box(5,.025,.13,x,.8,z,lines,site);
  for(const z of[-115.2,-132.8])box(310,.022,.12,0,.8,z,lines,site);
  const drive=[[-3,-103],[-46,-103],[-69,-95],[-76,-81],[-76,32],[-70,51],[-54,58],[0,58],[54,58],[70,51],[76,32],[76,-81],[69,-95],[46,-103],[3,-103]];
  ribbon(drive,9.2,.79,stone);ribbon(drive,7.4,.81,asphalt);
  box(14,.14,57,0,.82,-85,asphalt,site);
  shaped([[-23,-110],[23,-110],[11,-95],[8,-57],[-8,-57],[-11,-95]],.8,.12,asphalt);
  // Tall planted medians flank the inward arrival stem, as in markers 1 and 2.
  for(const s of[-1,1]){slab(9,45,4,.2,s*15,.87,-77,stone,site);slab(8.3,44.3,3.7,.15,s*15,1.07,-77,grass,landscape);for(const z of[-95,-83,-70,-57])tree(s*15,1.22,z,.83);}
  for(let z=-108;z<-58;z+=7)box(.14,.03,3,0,1.02,z,lines,site);
  // Road arrows, pedestrian crossings, drain channels and parking bays.
  for(const x of[-46,46]){box(4,.022,.18,x,.94,-103,lines,site);for(const s of[-1,1])box(1.2,.022,.16,x+2,.95,-103+s*.38,lines,site,[0,s*.7,0]);}
  for(const z of[-114,-55])for(let x=-6;x<=6;x+=1.3)box(.65,.03,3.2,x,1.01,z,lines,site);
  for(const s of[-1,1])for(let x=29;x<=55;x+=3){box(.09,.02,5,s*x,.86,-96,lines,site);}
  // Paired furnished arrival pockets, visible behind the towers in the source plan.
  // Keep them outside the central drop-off and both vehicle lanes.
  for(const s of[-1,1]){
    const x=s*44,z=-80;
    slab(19,13,2,.18,x,.79,z,stone,site);slab(18.3,12.3,1.7,.09,x,.99,z,pave,site);
    ribbon([[x,-87],[x,-92],[x,-96]],2.2,1.105,pave,site);
    for(const dx of[-5,0,5]){lounger(x+dx,1.1,z+2.3,Math.PI);cylinder(.48,.48,.08,x+dx,1.74,z-.2,stone,landscape);cylinder(.065,.065,.6,x+dx,1.4,z-.2,bronze,landscape);}
    for(const dx of[-6.5,6.5])planterTree(x+dx,1.06,z-3.8,.56);
    hedge(x,1.02,z-5.5,7.5,1.05);
    for(const dx of[-3.8,3.8])for(const dz of[-2,2])box(.13,2.7,.13,x+dx,2.45,z-1+dz,bronze,landscape);
    for(let dx=-4;dx<=4;dx+=.48)box(.18,.13,4.7,x+dx,3.88,z-1,wood,landscape);
  }
  for(const x of[-80.7,80.7])ribbon([[x,-85],[x,-30],[x,22],[x*.91,48]],.23,.87,dark);
  // Ground steps: shallow, continuous and deliberately level with the plaza.
  for(let i=0;i<3;i++)slab(130+i*1.5,105+i*1.5,7,.17,0,.66+i*.17,0,stone,building);
  // Five stepped podium storeys; per-level mullions, slab bands and balcony rails.
  for(let floor=0;floor<5;floor++){
    const y=.95+floor*DIMENSIONS.podiumFloor,w=128-floor*1.2,d=104-floor*.9,r=7;
    slab(w,d,r,.45,0,y,0,ivory);slab(w-.16,d-.16,r-.1,.1,0,y+.43,0,edge);
    slab(w-4.4,d-4.4,5,3.91,0,y+.48,0,glass);
    slab(w-5.4,d-5.4,4.6,.24,0,y+.5,0,interiorFloor);slab(w-5.4,d-5.4,4.6,.14,0,y+4.12,0,interiorCeiling);
    box(w*.38,3.7,d*.26,0,y+2.3,0,core);for(const sx of[-1,1])box(6,3.7,5,sx*(w*.33),y+2.3,-d*.28,core);
    ring(w-.6,d-.6,r-.3,.08,.09,0,y+1.65,0,bronze);
    if(floor>0)ring(w-.6,d-.6,r-.3,1.05,.045,0,y+.6,0,railing);
    for(let x=-w/2+8;x<=w/2-8;x+=4.1){
      for(const z of[-(d-4.4)/2-.02,(d-4.4)/2+.02]){
        box(.16,3.85,.23,x,y+2.4,z,bronze);
        if(random()>.39)box(2.3,2.95,.04,x+1.7,y+2.4,z+(z>0?.15:-.15),random()>.65?warm:glass2);
      }
    }
    for(let z=-d/2+7;z<=d/2-7;z+=4.1)for(const x of[-(w-4.4)/2,(w-4.4)/2])box(.25,3.85,.16,x,y+2.4,z,bronze);
    for(let x=-w/2+9;x<w/2-6;x+=10){if(Math.abs(x)>20||floor>2)hedge(x,y+.58,d/2-1.25,5.5,.95);hedge(x,y+.58,-d/2+1.25,5.5,.95);}
    ring(w-.3,d-.3,r-.15,.055,.07,0,y+.17,0,light);
  }
  // User's retail-front reference supersedes the separate diagonal-braced
  // elevation: white portal frames, coloured retail interiors and planting.
  const retailColours=[mat('Retail interior ochre',0xb69543,{emissive:0xb9892d,emissiveIntensity:.16}),mat('Retail interior sage',0x6e8e70),mat('Retail interior teal',0x4a8089)];
  for(let level=0;level<5;level++){
    const y=1.4+level*4.572,z=51.1-level*.45;
    for(let x=-26,index=0;x<=26;x+=10.4,index++){
      box(9.6,3.65,.12,x,y+1.8,z,glass2);box(1.0,4.1,1.0,x-5.15,y+1.9,z+.3,ivory);
      box(3.2,2.5,.08,x-2,y+1.6,z+.11,retailColours[(index+level)%3]);box(1.3,1.3,.12,x+2,y+1.1,z+.15,stone);
      box(.12,3.65,.17,x,y+1.8,z+.26,bronze);box(10.3,.52,1.1,x,y+3.84,z+.32,edge);
      // Shop displays behind the glass: a shelf wall, two display plinths and a mannequin-like figure.
      box(8.6,2.6,.3,x,y+1.45,z-2.6,retailColours[(index+level+1)%3]);for(let k=0;k<4;k++)box(8.2,.05,.4,x,y+.55+k*.6,z-2.45,edge);
      for(const dx of[-2.6,2.6]){box(1.2,.7,1.2,x+dx,y+.5,z-1.1,stone);box(.9,.9,.9,x+dx,y+1.3,z-1.1,retailColours[(index+level+2)%3]);}
      box(.45,1.72,.3,x+.3,y+1.0,z-1.0,soft);cylinder(.12,.12,.22,x+.3,y+1.98,z-1.0,stone);
    }
    // Continuous layered white band with a planting trough on each retail level.
    slab(84,2.4,1.1,.34,0,y+3.86,z+.95,edge);box(80,.3,1.2,0,y+4.17,z+1.0,earth);
    for(const side of[-1,1])for(const x of[37,48,57])hedge(side*x,y+.15,z+1.1,7.5,1.15);
  }
  slab(39,5,1,.38,0,4.7,52.3,bronze);slab(38.8,4.9,1,.13,0,4.55,52.3,light);
  for(const x of[-16,16])cylinder(.19,.23,4.2,x,2.45,54,bronze);
  for(let x=-12;x<=12;x+=3){box(2.9,3.4,.16,x,2.65,51.3,glass2);box(.09,3.4,.23,x-1.5,2.65,51.3,bronze);}
  const signTexture=textureCanvas(2048,256,(c,w,h)=>{c.clearRect(0,0,w,h);c.font='500 102px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillStyle='#eee8ce';c.fillText('L A K E S I D E   P A V I L I O N',w/2,h/2);});
  const signMat=new THREE.MeshBasicMaterial({map:signTexture,transparent:true,depthWrite:false});signMat.name='Pavilion entrance lettering';add(new THREE.PlaneGeometry(23,2.875),signMat,0,6.15,52.25);
  // Podium roof / resort deck.
  const ry=DIMENSIONS.roof+.95;
  slab(123,100,6,.44,0,ry,0,stone);ring(121,98,5.4,1.15,.08,0,ry+.45,0,railing);ring(121,98,5.4,.075,.08,0,ry+1.6,0,bronze);
  slab(35,57,2,.11,0,ry+.46,-1,stone);
  // #6: pool garden between the towers, with bridge-like stepping paths.
  // #6: an organic water garden pool with planted islands, as drawn in the site plan.
  function organicPool(cx,cz,y,control){
    const curve=new THREE.CatmullRomCurve3(control.map(([x,z])=>new THREE.Vector3(x,0,z)),true,'centripetal');
    const outline=curve.getSpacedPoints(64).slice(0,64).map(p=>[cx+p.x,cz+p.z]);
    const scaled=k=>outline.map(([x,z])=>[cx+(x-cx)*k,cz+(z-cz)*k]);
    shaped(scaled(1.07),y-.1,.3,edge,building);shaped(outline,y+.17,.13,poolTile,building);shaped(scaled(.985),y+.27,.08,poolMat,building);
    pools.push({outline:scaled(.995),x:cx,z:cz,y:y+.32,w:0,d:0});
  }
  organicPool(0,-13,ry+.56,[[-16,-12],[-12,-15],[-4,-14.5],[5,-13],[13,-12],[17,-6],[16,3],[11,10],[3,13],[-6,12.5],[-13,11],[-17.5,3],[-18,-5]]);
  for(const x of[-7,7])for(const z of[-20,-10]){slab(5,5,1,.28,x,ry+.85,z,grass,landscape);planterTree(x,ry+1.05,z,.43);}
  box(2.2,.2,27,0,ry+1.05,-12,stone);box(25,.2,1.8,0,ry+1.05,-12,stone);
  // User-marked dense grove along the RIGHT of the upper pool (#6).
  const grove=[[5,-26],[16.8,-26],[16.8,-1],[12,-3],[10,-8],[5,-10],[8,-16],[4,-20]];
  shaped(grove,ry+.82,.25,stone,landscape);shaped(grove.map(([x,z])=>[11+(x-11)*.93,-14+(z+14)*.96]),ry+1.07,.12,grass,landscape);
  ribbon([[16,-25],[11,-21],[12,-15],[8,-10],[13,-4]],1.05,ry+1.23,pave,landscape);
  ribbon([[6,-20],[11,-18],[16,-16]],1.0,ry+1.24,pave,landscape);
  for(const [x,z,s]of[[14,-24,1.03],[8,-24,.87],[15,-18,1.15],[8,-15,.82],[14,-11,.95],[13,-5,.83]])tree(x,ry+1.2,z,s);
  // The user's marked reference shows TWO central pools with a middle walkway.
  // Keep this bridge open, rather than blocking the axis with a glass volume.
  slab(35,7.5,1,.3,0,ry+.7,5,stone);box(3,.15,14,0,ry+1.13,4,wood);
  for(const x of[-12.5,12.5]){slab(8,9,.7,.16,x,ry+.7,4,wood);umbrella(x,ry+.88,3);for(const dx of[-2,2])lounger(x+dx,ry+.9,5,0);}
  for(const x of[-17.5,17.5])planterTree(x,ry+.7,4,.6);
  pool(33,15,0,ry+.56,18);
  for(const x of[-18.6,18.6])for(let z=12;z<=25;z+=3.1)lounger(x,ry+.58,z,x>0?Math.PI/2:-Math.PI/2);
  for(const x of[-20,20])for(const z of[14,23])umbrella(x,ry+.57,z);
  // Poolside cabanas with fabric roofs, flanking the main pool.
  for(const sx of[-1,1]){const x=sx*27,z=19;for(const dx of[-1.9,1.9])for(const dz of[-1.6,1.6])box(.14,2.6,.14,x+dx,ry+1.9,z+dz,bronze);box(4.4,.08,3.8,x,ry+3.2,z,fabric);for(const dz of[-1.9,1.9])box(4.5,.3,.05,x,ry+3.05,z+dz,fabric);box(3.6,.42,1.9,x,ry+.8,z,fabric,landscape);box(3.7,.1,2,x,ry+.62,z,wood,landscape);box(.6,.5,.6,x+2.6,ry+.85,z,wood,landscape);}
  // Façade uplights along the podium base and the retail front.
  for(let x=-60;x<=60;x+=8.5)cylinder(.14,.18,.1,x,.9,53.4,light,site);
  for(const sx of[-1,1])for(let z=-45;z<=45;z+=9)cylinder(.14,.18,.1,sx*66.5,.9,z,light,site);
  // Street lamps on the 60 ft road divider, twin heads.
  for(let x=-150;x<=150;x+=24){cylinder(.09,.13,9.2,x,5.4,-124,lampPost,site);for(const sx of[-1,1]){box(1.3,.08,.1,x+sx*.75,9.9,-124,lampPost,site);box(.55,.12,.26,x+sx*1.45,9.9,-124,light,site);}}
  // Lamp posts along the outside of the drive.
  for(let i=0;i<drive.length-1;i+=2){const [x,z]=drive[i];const outward=Math.sign(x)||1;if(Math.abs(z)>100)continue;cylinder(.07,.1,5.2,x+outward*6.1,3.4,z,lampPost,site);box(.9,.07,.1,x+outward*5.7,6.0,z,lampPost,site);box(.4,.1,.22,x+outward*5.3,6.0,z,light,site);}
  // Feather palms from the pool perspective; keep the marked broadleaf grove.
  for(const [x,z,s]of[[-22,27,.9],[22,27,.92],[-17.8,-29,.9],[17.8,-29,.86],[-54,12,.95],[54,12,.92]])palm(x,ry+.56,z,s);
  for(const x of[-55,55])for(const z of[-30,-12,7,24])planterTree(x,ry+.47,z,.65);
  for(const x of[-35,35]){pool(27,7,x,ry+.55,-43);for(const dx of[-12,12])planterTree(x+dx,ry+.5,-44,.55);}
  // Landscaped pockets soften the broad rear deck without adding tower-roof pools.
  for(const s of[-1,1]){
    slab(7,13,2,.22,s*10.3,ry+.5,-41,stone,landscape);slab(6.5,12.5,1.8,.12,s*10.3,ry+.73,-41,grass,landscape);
    for(const z of[-45,-37])tree(s*10.3,ry+.88,z,.59);
    hedge(s*10.3,ry+.83,-41,5.5,1.7);
    for(const x of[26,35,44])lounger(s*x,ry+.57,-36.7,Math.PI/2);
  }
  // #3: a distinct, full-width retail roof terrace along the front of the podium.
  slab(116,21,3,.28,0,ry+.5,37.5,edge);slab(113,18.5,2,.12,0,ry+.78,37.5,pave);
  ring(115,20,2.7,.85,.2,0,ry+.77,37.5,ivory);
  for(const x of[-45,45]){slab(19,16,1,.16,x,ry+.93,37.5,grass,landscape);for(const dx of[-6,6])planterTree(x+dx,ry+1.07,33,.5);for(const dx of[-4,4]){lounger(x+dx,ry+1.08,40,Math.PI);}}
  box(.3,.32,18.3,-33,ry+1.1,37.5,bronze);box(.3,.32,18.3,33,ry+1.1,37.5,bronze);
  for(let x=-25;x<=25;x+=8.3)for(const z of[33,42]){box(2.1,.14,1.1,x,ry+1.75,z,wood,landscape);for(const dx of[-.7,.7])for(const dz of[-.95,.95]){box(.65,.13,.6,x+dx,ry+1.38,z+dz,fabric,landscape);box(.65,.55,.08,x+dx,ry+1.72,z+dz+Math.sign(dz)*.25,wood,landscape);}if(z===33)umbrella(x,ry+.94,z);}
  for(let x=-55;x<=55;x+=10)hedge(x,ry+.91,47,6.5,.8);
  // Poolside pergolas and dining terraces.
  for(const sx of[-1,1]){
    const x=sx*38,z=22;for(const dx of[-8,8])for(const dz of[-3,3])box(.2,3.3,.2,x+dx,ry+2.1,z+dz,bronze);
    for(let i=-8;i<=8;i+=.7)box(.24,.22,7,x+i,ry+3.8,z,wood);
    for(let i=-5;i<=5;i+=5){cylinder(1,1,.15,x+i,ry+1.2,z,wood,landscape);cylinder(.1,.1,.8,x+i,ry+.8,z,bronze,landscape);for(const dz of[-1.5,1.5]){box(.85,.13,.8,x+i,ry+.95,z+dz,fabric,landscape);box(.85,.7,.12,x+i,ry+1.3,z+dz+Math.sign(dz)*.35,fabric,landscape);}}
  }
  // Rounded twin towers: 16 repeated, true three-dimensional storeys per tower.
  for(const side of[-1,1]){
    const cx=side*35,cz=-9,w=31,d=48,r=10.5;
    for(let floor=0;floor<16;floor++){
      const y=ry+.55+floor*DIMENSIONS.towerFloor;
      const bend=Math.sin(floor/15*Math.PI),fw=w+2.2*bend,fd=d+1.1*bend,fr=r+.9*bend,tx=cx-side*.7*bend;
      slab(fw,fd,fr,3.38,tx,y,cz,glass);
      slab(fw-1.5,fd-1.5,fr-.7,.22,tx,y+.02,cz,interiorFloor);slab(fw-1.5,fd-1.5,fr-.7,.12,tx,y+3.2,cz,interiorCeiling);
      box(fw*.36,3.3,fd*.28,tx,y+1.7,cz,core);
      // Sculpted inner edge: a stack of deep curved balconies facing the pool court (user image 13).
      {const bx=tx-side*(fw/2-1.2),bz=cz+fd/2-9;add(new THREE.CylinderGeometry(3.4,3.4,.26,28),edge,bx,y+.12,bz);add(new THREE.CylinderGeometry(3.42,3.42,1.02,28,1,true),railing,bx,y+.78,bz);add(new THREE.TorusGeometry(3.42,.045,6,36).rotateX(Math.PI/2),bronze,bx,y+1.3,bz);}
      slab(fw+3.1,fd+3.1,fr+1.45,.26,tx,y,cz,edge);
      slab(fw+2.75,fd+2.75,fr+1.3,.085,tx,y+.25,cz,stone);
      ring(fw+2.9,fd+2.9,fr+1.35,1.03,.045,tx,y+.35,cz,railing);
      ring(fw+2.9,fd+2.9,fr+1.35,.052,.065,tx,y+1.38,cz,bronze);
      ring(fw+2.35,fd+2.35,fr+1.1,.04,.065,tx,y+.075,cz,light);
      // Glass subdivisions and alternating occupied-room light, on every side.
      const shape=roundedShape(fw+.03,fd+.03,fr),pts=shape.getSpacedPoints(90);
      for(let k=0;k<pts.length-1;k++){
        const p=pts[k];box(.075,3.35,.075,tx+p.x,y+1.87,cz-p.y,dark);
        if(k%2===0&&k<pts.length-2){const q=pts[k+1],mid=p.clone().lerp(q,.5),len=p.distanceTo(q);const angle=Math.atan2(-(q.y-p.y),q.x-p.x);box(len*.85,2.65,.022,tx+mid.x*1.001,y+1.88,cz-mid.y*1.001,random()>.88?warm:random()>.45?glass2:glass,building,[0,-angle,0]);}
      }
      for(const facade of[-1,1]){
        for(const dx of[-8.6,-3.1,3.1,8.6]){
          const curveInset=Math.max(0,Math.abs(dx)-(fw/2-fr)),frontZ=fd/2-fr+Math.sqrt(fr*fr-curveInset*curveInset);
          box(.22,3.5,.44,tx+dx,y+1.77,cz+facade*(frontZ+.15),bronze);
          if(random()>.5)box(.7,2.25,.08,tx+dx+.3,y+1.95,cz+facade*(frontZ+.03),soft);
        }
        // A warm vertical slot gives depth and the illuminated spine of the source image.
        box(1.25,3.0,.08,tx+side*2.1,y+1.8,cz+facade*(fd/2+.2),warm);
        box(.17,3.5,.62,tx+side*2.9,y+1.8,cz+facade*(fd/2+.26),ivory);
      }
      if(floor%3===0){for(const dz of[-12,8])hedge(cx+side*15.6,y+.34,cz+dz,1.2,1.3);}
    }
    const ty=ry+.55+16*DIMENSIONS.towerFloor;
    slab(w+3.8,d+3.8,12,.5,cx,ty,cz,ivory);slab(w+2.8,d+2.8,11.6,.14,cx,ty+.5,cz,pave);
    ring(w+3.3,d+3.3,11.7,1.18,.06,cx,ty+.58,cz,railing);ring(w+3.3,d+3.3,11.7,.09,.1,cx,ty+1.76,cz,bronze);
    for(let z=-17;z<=17;z+=5.5)lounger(cx-side*10.5,ty+.65,cz+z,side*Math.PI/2);
    for(const dx of[-11.5,11.5])for(const dz of[-19,19])planterTree(cx+dx,ty+.6,cz+dz,.47);
    // Continuous planted U-shaped end beds from the user's marked roof plan.
    const roofBed=[[-13,12],[-13,18],[-10,22],[0,23],[10,22],[13,18],[13,12]].map(([x,z])=>[cx+x,cz+z]);
    ribbon(roofBed,3.3,ty+.72,stone,landscape);ribbon(roofBed,2.9,ty+.86,grass,landscape);
    for(const [dx,dz,s]of[[-12,15,.48],[-10,20,.54],[-5,22,.46],[1,22,.51],[7,22,.48],[12,17,.52]])tree(cx+dx,ty+.9,cz+dz,s);
    for(const sideEnd of[-1,1]){ribbon([[cx+sideEnd*12,cz-15],[cx+sideEnd*12,cz-20],[cx+sideEnd*8,cz-22]],2.7,ty+.82,grass,landscape);tree(cx+sideEnd*10,ty+.9,cz-21,.58);}
    for(let dx=-10;dx<=10;dx+=4)hedge(cx+dx,ty+.84,cz+23,3,1.5);
    for(const z of[-12,0,12])box(20,.04,.045,cx,ty+.66,cz+z,bronze);
    // Floating white crown: an open ring, held above the planted roof by slender posts.
    ring(w+3,d+3,11,0.32,1.85,cx,ty+4.15,cz,edge);
    for(const dx of[-12,12])for(const dz of[-20,20])box(.18,3.7,.18,cx+dx,ty+2.45,cz+dz,bronze);
    ring(w+2.4,d+2.4,11,.08,.08,cx,ty+4.05,cz,light);
  }
  // High-level planted bridge, connected directly to both hotel tower envelopes.
  const by=ry+.55+14.65*DIMENSIONS.towerFloor;
  slab(38,7.6,1.5,.75,0,by,-7,ivory);slab(38,7.2,1.3,.12,0,by+.75,-7,wood);
  for(const z of[-10.65,-3.35]){box(38,1.15,.06,0,by+1.38,z,railing);box(38,.07,.09,0,by+2,z,bronze);for(let x=-18;x<=18;x+=3)box(.055,1.18,.065,x,by+1.4,z,bronze);}
  for(let x=-13;x<=13;x+=5.2){hedge(x,by+.85,-9,3.5,1.1);if(Math.abs(x)<8)planterTree(x,by+.86,-7,.38);}
  box(32,.1,.12,0,by+.18,-3.1,light);
  // HIGH-DETAIL PRIORITY ZONE: the user's red-outlined waterfront frontage.
  // A front access drive, shopfront footway, plaza, curving garden paths,
  // narrow water garden and scalloped shore are separate, legible elements.
  const shore=x=>Math.abs(x)<57?75+13*Math.sqrt(Math.max(0,1-x*x/(57*57))):75+1.2*Math.sin(x*.08);
  const front=[];for(let x=98;x>=-98;x-=2)front.push([x,shore(x)]);
  shaped([[-98,62],[98,62],...front],-.44,1.12,stone);
  shaped([[-97,62],[97,62],...front.map(([x,z])=>[x*.99,z-.3])],.68,.09,grass);
  const promenade=[[-96,68],[-75,67],[-52,69],[-28,69],[0,66],[28,69],[52,69],[75,67],[96,68]];
  ribbon(promenade,6.8,.83,edge);const promenadeCurve=ribbon(promenade,5.8,.87,pave);
  const canal=[];for(let x=-96;x<=96;x+=12)canal.push([x,Math.abs(x)<55?68+7*Math.cos(x/55*Math.PI/2):70+1.8*Math.sin(x*.11)]);
  // These are pale curving pedestrian paths in the reference, not a moat.
  ribbon(canal,4.2,.9,ivory);ribbon(canal,3.3,.935,pave);
  // A fan-shaped lower promenade hugs the water; not the former straight jetty.
  const shorePath=[];for(let x=-96;x<=96;x+=8)shorePath.push([x,shore(x)-.95]);
  ribbon(shorePath,1.7,.85,pave);
  // Circular lake-view plaza #5, with radial inlays and a central footbridge.
  cylinder(10,10,.16,0,.94,66,pave,site);
  for(const radius of[3.6,7.8,9.4]){const geo=new THREE.TorusGeometry(radius,.065,5,96);add(geo,bronze,0,1.03,66,site,[Math.PI/2,0,0]);}
  for(let i=0;i<16;i++){const a=i*Math.PI/8;beam([Math.cos(a)*3.8,1.034,66+Math.sin(a)*3.8],[Math.cos(a)*9.3,1.034,66+Math.sin(a)*9.3],.023,bronze,site);}
  ribbon([[0,51],[0,58],[0,66],[0,76],[0,87]],4.3,1.17,stone);
  for(const s of[-1,1])ribbon([[s*9,66],[s*20,73],[s*28,shore(s*28)-.7]],2.6,.94,pave);
  slab(4.5,8,.3,.26,0,1.02,80,edge);
  for(const x of[-2.08,2.08]){box(.045,.045,8,x,2.1,80,bronze,site);for(const z of[76.5,78.5,80.5,82.5])cylinder(.03,.03,.9,x,1.65,z,bronze,site);}
  // Crosswalk over the low-speed frontage drive, gutters and tactile paving.
  for(let x=-3;x<=3;x+=.85)box(.48,.018,6.6,x,1.115,58,lines,site);
  for(const z of[54,62])for(let x=-3;x<=3;x+=.28)for(let dz=0;dz<.7;dz+=.22)cylinder(.055,.055,.025,x,1.135,z+dz,stone,site);
  const pathClay=mat('Terracotta garden paths',0xbca17b,{roughness:.88});
  // Pair of broad crescent-shaped lawns / seating gardens at the water edge.
  for(const s of[-1,1]){
    const shape=new THREE.Shape();shape.moveTo(s*3,-85.6);shape.bezierCurveTo(s*18,-87,s*41,-81,s*55,-75.4);shape.bezierCurveTo(s*39,-73.4,s*18,-79.5,s*3,-78.1);shape.closePath();
    const geo=new THREE.ExtrudeGeometry(shape,{depth:.11,bevelEnabled:false,curveSegments:24});geo.rotateX(-Math.PI/2);add(geo,pathClay,0,.94,0,site);
    ribbon([[s*3,78.1],[s*17,79],[s*35,75.5],[s*55,75.4]],1.2,1.07,edge);
    for(const [x,z]of[[14,82],[29,80],[43,77]]){cylinder(.64,.64,.16,s*x,1.56,z,stone,landscape);cylinder(.14,.17,.46,s*x,1.26,z,bronze,landscape);for(const dx of[-1.15,1.15])cylinder(.35,.35,.48,s*x+dx,1.27,z+.2,ivory,landscape);}
  }
  const flowerM=[mat('White flowering border',0xd8d6ac),mat('Lavender border',0x846d9c),mat('Golden border',0xbc9b45)];
  function gardenBed(cx,cz,w,d){
    const outline=[];for(let k=0;k<32;k++){const a=k/32*Math.PI*2;outline.push([cx+Math.cos(a)*w/2,cz+Math.sin(a)*d/2*(1+.16*Math.cos(a*3))]);}
    shaped(outline,.8,.16,stone,landscape);shaped(outline.map(([x,z])=>[cx+(x-cx)*.94,cz+(z-cz)*.9]),.96,.1,earth,landscape);
    for(let i=0;i<30;i++){const a=random()*Math.PI*2,rr=Math.sqrt(random()),x=cx+Math.cos(a)*w*.42*rr,z=cz+Math.sin(a)*d*.38*rr;const geo=new THREE.IcosahedronGeometry(.3+random()*.17,1);geo.scale(1,.65,1);add(geo,foliage[i%4],x,1.2,z,landscape);if(i%3===0)add(new THREE.SphereGeometry(.11,5,4),flowerM[i%3],x,1.55,z,landscape);}
  }
  for(const s of[-1,1])for(const [x,z,w,d]of[[18,66,9,5],[39,67,12,4],[61,65,11,4],[83,64,10,5],[19,78,10,4],[43,75,15,4],[68,72.5,12,3]])gardenBed(s*x,z,w,d);
  for(const s of[-1,1])ribbon([[s*11,73],[s*24,78],[s*38,75],[s*48,73]],1.5,1.01,pathClay);
  for(const s of[-1,1])for(const [x,z]of[[17,65],[39,66],[61,64],[83,64],[33,73],[69,72]])tree(s*x,1.05,z,.88+random()*.35);
  function bench(x,z,angle=0){const c=Math.cos(angle),s=Math.sin(angle);const part=(dx,y,dz,w,h,d,m)=>box(w,h,d,x+dx*c+dz*s,y,z-dx*s+dz*c,m,landscape,[0,angle,0]);for(let j=0;j<5;j++){part(0,1.52,-.32+j*.15,2.6,.065,.11,wood);part(0,1.75+j*.12,.38,2.6,.085,.065,wood);}for(const dx of[-.93,.93]){part(dx,1.22,0,.1,.6,.65,dark);part(dx,1.76,0,.06,.06,.75,bronze);} }
  for(const x of[-79,-55,-30,30,55,79]){bench(x,70.4,Math.PI);cylinder(.27,.27,.85,x+2,1.29,69.7,dark,landscape);cylinder(.29,.29,.08,x+2,1.74,69.7,bronze,landscape);}
  for(const s of[-1,1])bench(s*7.8,64,s*Math.PI/2);
  // Fine-grained shoreline balustrade, kerb blocks and lit walking route.
  for(let x=-94;x<94;x+=3.2){const z=shore(x)-.1,nextX=Math.min(x+3.2,96),nextZ=shore(nextX)-.1;cylinder(.032,.042,1.1,x,1.36,z,bronze,site);beam([x,1.92,z],[nextX,1.92,nextZ],.035,bronze,site);beam([x,1.43,z],[nextX,1.43,nextZ],.016,bronze,site);}
  for(const x of[-88,-70,-49,-26,26,49,70,88]){
    const z=67.5;cylinder(.06,.12,4.2,x,2.94,z,dark,landscape);box(.1,.1,1,x,5.04,z+.35,bronze,landscape);box(.25,.09,.72,x,4.98,z+.35,light,landscape);
    cylinder(.09,.14,.65,x+1,1.19,z+3,dark,landscape);cylinder(.1,.1,.12,x+1,1.56,z+3,light,landscape);
  }
  // Shopfront details, individual awnings, door handles, cafe furniture.
  const shopAtlas=textureCanvas(2048,256,(c,w,h)=>{c.fillStyle='#20363a';c.fillRect(0,0,w,h);c.fillStyle='#f3dfb5';c.font='46px Georgia';c.textAlign='center';c.textBaseline='middle';['CAFÉ','BOUTIQUE','GALLERY','LAKESIDE DINING'].forEach((t,i)=>c.fillText(t,256+i*512,128));});
  const shopSign=mat('Retail signs',0xffffff,{map:shopAtlas,roughness:.7,emissive:0xffffff,emissiveMap:shopAtlas,emissiveIntensity:.3});
  for(let x=-55,i=0;x<=55;x+=10,i++){
    if(Math.abs(x)<20)continue;box(8.5,3.15,.09,x,2.55,50.9,glass2);box(.12,3.3,.15,x,2.6,51.02,bronze);for(const dx of[-2.1,2.1])box(.07,.5,.08,x+dx,2.3,51.15,bronze);
    box(8.5,.12,1.8,x,4.18,51.5,stone);box(8.4,.7,.1,x,3.65,51.09,shopSign);
    for(const dx of[-2.4,2.4]){cylinder(.55,.55,.1,x+dx,1.64,53,wood,landscape);cylinder(.06,.1,.68,x+dx,1.27,53,bronze,landscape);for(const dz of[-.8,.8])box(.52,.12,.52,x+dx,1.38,53+dz,fabric,landscape);}
  }
  // Roadside landscape follows the road, leaving the road itself free of trees.
  for(const x of[-87,87])for(let z=-101;z<=49;z+=9)tree(x,.7,z,1.05+random()*.35);
  for(const x of[-96,96])for(let z=-102;z<=58;z+=13)tree(x,.7,z,1.1+random()*.35);
  for(let x=-135;x<=135;x+=11){tree(x,.7,-140,1+random()*.4);if(Math.abs(x)>27)tree(x,.7,-109,1+random()*.2);}
  for(const s of[-1,1])for(const z of[-68,-55,-40,-25,-10,5,20,35])hedge(s*68.5,.86,z,3,7);
  // Arrival portico and vehicles are now aligned to the new central approach.
  slab(22,5,1,.4,0,4.9,-52.5,bronze);slab(21.7,4.7,1,.09,0,4.8,-52.5,light);
  for(const x of[-9,9])cylinder(.16,.2,4.1,x,2.6,-53,bronze);
  const carColors=[mat('Vehicle pearl',0xe3e1d7,{metalness:.6,roughness:.25}),mat('Vehicle graphite',0x2c3e44,{metalness:.6,roughness:.22}),mat('Vehicle silver',0x829398,{metalness:.7,roughness:.22})];
  function car(x,z,a,ci){carPlacements.push({x,z,angle:a,colour:ci});}
  car(-3,-65,0,1);car(3,-77,Math.PI,0);car(-76,5,0,2);car(76,-30,Math.PI,1);car(44,-83,Math.PI/2,0);car(-27,58,Math.PI/2,1);car(45,58,Math.PI/2,2);
  for(let x=-125,i=0;x<130;x+=38,i++){car(x,-100,Math.PI/2,i%3);car(x+17,-109,-Math.PI/2,(i+1)%3);}
  const personM=[mat('Clothing teal',0x416966),mat('Clothing sand',0xb4a287),mat('Clothing slate',0x405664)];const skin=mat('Human skin',0xb4896c);
  function person(x,y,z,i){peoplePlacements.push({x,y,z,index:i});}
  for(let i=0;i<38;i++){const p=promenadeCurve.getPoint(.045+random()*.91);person(p.x,.9,p.z+1.7+random()*.4,i);}
  for(let i=0;i<10;i++)person(-55+random()*110,1.02,53+random()*.8,i);
  for(let i=0;i<9;i++)person(-17+random()*34,ry+.58,26+random()*4,i);
  // Promenade bollards, with small emissive lenses rather than dozens of costly lights.
  for(let x=-65;x<=65;x+=9)for(const z of[54,63]){cylinder(.09,.13,.7,x,1.28,z,dark,landscape);cylinder(.1,.1,.13,x,1.69,z,light,landscape);}
  for(const {group,material,geometries}of buckets.values()){
    const geo=mergeGeometries(geometries,false);const mesh=new THREE.Mesh(geo,material);mesh.name=`${group.name} · ${material.name}`;mesh.castShadow=!material.transparent&&group!==site;mesh.receiveShadow=material!==lines&&material!==asphalt;group.add(mesh);geometries.forEach(g=>g.dispose());
  }
  const anchors=[{number:1,text:'Main entrance',position:[0,1.8,-106]},{number:2,text:'Drop-off / driveway',position:[0,1.8,-76]},{number:3,text:'Shopping complex',position:[0,ry+1.9,37]},{number:4,text:'Hotel arrival & pool terrace',position:[0,ry+1.8,18]},{number:5,text:'Lake view plaza',position:[0,1.9,66]},{number:6,text:'Central swimming pool',position:[0,ry+1.9,-17]},{number:7,text:'Tower 1 · Hotel',position:[-35,84,-9]},{number:8,text:'Tower 2 · Hotel',position:[35,84,-9]}];
  return{root,building,landscape,site,materials,pools,anchors,treePlacements,palmPlacements,peoplePlacements,carPlacements,drivePath:drive};
}
