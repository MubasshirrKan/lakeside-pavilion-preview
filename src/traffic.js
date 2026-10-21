import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function createTraffic(model){
 const root=new THREE.Group();root.name='Moving civilian traffic';model.landscape.add(root);
 const tyres=new THREE.MeshStandardMaterial({color:0x171b1c,roughness:.93});
 const chrome=new THREE.MeshStandardMaterial({color:0xc3c7c5,metalness:.88,roughness:.22});
 const black=new THREE.MeshStandardMaterial({color:0x182429,roughness:.46,metalness:.5});
 const windows=new THREE.MeshPhysicalMaterial({color:0x344951,metalness:.3,roughness:.12,clearcoat:1});
 const headlights=new THREE.MeshStandardMaterial({color:0xfff4df,emissive:0xffeac7,emissiveIntensity:.5});
 const rearLights=new THREE.MeshStandardMaterial({color:0x911c17,emissive:0xe22112,emissiveIntensity:.45});
 const paints=[0xdddcd4,0x34454c,0x8c999d,0x355e69,0x796c5a,0xd1c5b3].map(color=>new THREE.MeshPhysicalMaterial({color,metalness:.66,roughness:.23,clearcoat:1,clearcoatRoughness:.2}));
 const templates=paints.map(paint=>makeCar(paint));
 const moving=[];
 function addCar(colour){const car=templates[colour%templates.length].clone();root.add(car);return car;}
 for(const direction of[-1,1])for(let i=0;i<7;i++)moving.push({car:addCar(i+(direction===1?0:2)),type:'road',direction,phase:i/7+(direction===1?.06:0)});
 const drive=new THREE.CatmullRomCurve3(model.drivePath.map(([x,z])=>new THREE.Vector3(x,.87,z)),true,'centripetal');
 const length=drive.getLength();
 for(let i=0;i<4;i++)moving.push({car:addCar(i+1),type:'drive',direction:i%2?1:-1,phase:i/4+.1});
 for(const [x,z,angle,col]of[[-3,-65,0,0],[38,-96,0,2],[-41,-96,0,4]]){const car=addCar(col);car.position.set(x,.87,z);car.rotation.y=angle;}
 function update(dt,enabled=true){for(const item of moving){if(enabled)item.phase=(item.phase+dt*(item.type==='road'?11/640:2.6/length))%1;
   if(item.type==='road'){const x=item.direction*(-320+item.phase*640);item.car.position.set(x,.8,item.direction===1?-119.5:-128.5);item.car.rotation.y=item.direction*Math.PI/2;item.car.visible=Math.abs(x)<300;}
   else{const t=item.direction===1?item.phase:1-item.phase;const point=drive.getPointAt(t),tangent=drive.getTangentAt(t).multiplyScalar(item.direction),normal=new THREE.Vector3(-tangent.z,0,tangent.x).multiplyScalar(1.45);item.car.position.copy(point).add(normal);item.car.rotation.y=Math.atan2(tangent.x,tangent.z);}
 }}
 update(0);return{root,update,setEvening:evening=>{headlights.emissiveIntensity=evening?2.8:.7;rearLights.emissiveIntensity=evening?1.8:.5;},count:root.children.length};

 function makeCar(paint){
   const group=new THREE.Group();group.name='Detailed sedan';const batches=new Map();
   function add(geometry,material,x,y,z,rotation){if(geometry.index)geometry=geometry.toNonIndexed();if(rotation)geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)));geometry.translate(x,y,z);if(!batches.has(material))batches.set(material,[]);batches.get(material).push(geometry);}
   const box=(w,h,d,x,y,z,m=paint,rot)=>add(new THREE.BoxGeometry(w,h,d),m,x,y,z,rot);
   add(new RoundedBoxGeometry(1.82,.51,4.44,3,.12),paint,0,.73,0);
   add(new RoundedBoxGeometry(1.71,.27,1.26,3,.08),paint,0,1.02,1.46);
   add(new RoundedBoxGeometry(1.74,.21,.85,3,.08),paint,0,1.01,-1.65);
   // Glazed cabin with raked windscreen and rear window, rather than a cube.
   const v=[[-.81,1,-1.3],[.81,1,-1.3],[-.66,1.63,-.65],[.66,1.63,-.65],[-.64,1.63,.6],[.64,1.63,.6],[-.79,1,1.2],[.79,1,1.2]];
   const indices=[0,1,3,0,3,2,2,3,5,2,5,4,4,5,7,4,7,6,0,2,4,0,4,6,1,7,5,1,5,3];
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(indices.flatMap(i=>v[i]),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(indices.flatMap((_,i)=>[i%2,Math.floor(i/3)%2]),2));g.computeVertexNormals();add(g,windows,0,0,0);
   add(new RoundedBoxGeometry(1.36,.11,1.36,2,.05),paint,0,1.66,-.015);
   for(const side of[-1,1]){
    box(.075,.62,.1,side*.724,1.31,-.07,black);
    box(.075,.07,2.65,side*.857,1.005,-.04,chrome);
    box(.065,.14,.24,side*.958,1.1,.81,paint);
    for(const z of[-.52,.56]){box(.03,.04,.18,side*.932,.99,z,chrome);box(.018,.4,.016,side*.923,.8,z-.46,black);}
    for(const z of[-1.39,1.36]){
      add(new THREE.CylinderGeometry(.345,.345,.21,24),tyres,side*.9,.38,z,[0,0,Math.PI/2]);
      add(new THREE.CylinderGeometry(.247,.247,.225,20),chrome,side*.91,.38,z,[0,0,Math.PI/2]);
      add(new THREE.CylinderGeometry(.19,.19,.235,20),black,side*.917,.38,z,[0,0,Math.PI/2]);
      for(let k=0;k<7;k++){const a=k/7*Math.PI*2;box(.245,.035,.39,side*.922,.38,z,chrome,[a,0,0]);}
    }
    box(.43,.095,.055,side*.61,.92,2.225,headlights);box(.4,.12,.055,side*.62,.88,-2.225,rearLights);
   }
   box(1.05,.17,.055,0,.69,2.232,black);for(let i=-4;i<=4;i++)box(.035,.17,.025,i*.11,.69,2.268,chrome);
   box(.43,.11,.03,0,.61,-2.255,chrome);box(.43,.11,.025,0,.49,2.27,chrome);
   for(const [material,geometries]of batches){const mesh=new THREE.Mesh(mergeGeometries(geometries),material);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);geometries.forEach(g=>g.dispose());}
   return group;
 }
}
