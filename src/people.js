import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createPublicPeople } from './people-public.js';

/** Contact-fit helper: returns y of the paving directly under a point (falls back to p.y). */
function buildSupportFit(model) {
  const support=[];
  for(const group of [model.site,model.building])group?.traverse(o=>{
    if(!o.isMesh)return;
    const materials=Array.isArray(o.material)?o.material:[o.material];
    if(materials.some(m=>/Promenade pavers|Warm terrace stone|Honed limestone|Oiled timber|Light slab edges/.test(m.name)))support.push(o);
  });
  model.root?.updateMatrixWorld(true);
  const ray=new THREE.Raycaster();ray.ray.direction.set(0,-1,0);ray.near=0;ray.far=1.25;
  return p=>{
    if(!support.length)return p.y;
    ray.ray.origin.set(p.x,p.y+.5,p.z);
    const hit=ray.intersectObjects(support,false).find(h=>h.face?.normal.y>.65&&Math.abs(h.point.y-p.y)<.65);
    return hit?hit.point.y:p.y;
  };
}

/**
 * People for the scene. Default (public hosting): licence-clean procedural animated
 * people from people-public.js. `options.privateScans === true` keeps the original
 * Renderpeople photogrammetry path, which is only allowed in private local builds.
 * Returns stats plus `group`, `placements` and (public path) `system` whose
 * `update(dt, camera)` must be called every frame.
 */
export async function addRealisticPeople(model, renderer, options = {}) {
  const supportHeight = buildSupportFit(model);
  if (options.privateScans !== true) return addPublicPeople(model, renderer, supportHeight);
  const root = new THREE.Group();
  root.name = 'Photogrammetry people — private local rendering only';
  root.userData = { excludeFromExport: true, license: 'Renderpeople free models: local realtime use only; not for model redistribution', source: 'https://renderpeople.com/free-3d-people/' };
  model.landscape.add(root);
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const assets = await Promise.all([0,1,2].flatMap(type => ['high','low'].map(lod => loader.loadAsync(`/models/human-local/human-${type}-${lod}.glb`))));
  // LODs use the exact same photographic atlas. Share GPU texture allocations.
  const atlases=Array.from({length:3},(_,type)=>{let atlas;assets[type*2].scene.traverse(o=>{if(o.isMesh&&!atlas)atlas={map:o.material.map,normalMap:o.material.normalMap};});return atlas;});
  const source = model.peoplePlacements || [];
  // The old marker people used a generic Y and visibly hovered over curved
  // paving. Contact-fit scanned soles to the actual underlying hardscape.
  // Keep original design's pedestrian locations. Alternate individual/couple
  // orientations rather than presenting a rigid row of cloned mannequins.
  const placements=source.map((p,i)=>({ ...p, y:supportHeight(p), type:i%9===7?2:i%2, high:p.y<5&&i%3===0, rotation:Math.sin(i*2.39)*2.4+(p.z>60?Math.PI:0), height:(i%9===7?1.75:i%2?1.78:1.66)*(0.975+(i*17%11)*.005) }));
  let triangles=0,drawCalls=0;
  const dummy=new THREE.Object3D();
  for(let type=0;type<3;type++)for(let level=0;level<2;level++){
    const selected=placements.filter(p=>p.type===type&&(p.high?0:1)===level);
    if(!selected.length)continue;
    const template=assets[type*2+level].scene;template.updateMatrixWorld(true);
    template.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      const material=mesh.material.clone();material.map=atlases[type].map;material.normalMap=atlases[type].normalMap;material.roughness=.87;material.metalness=0;material.envMapIntensity=.5;
      material.normalScale.set(.45,.45);
      for(const key of ['map','normalMap'])if(material[key])material[key].anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
      const instance=new THREE.InstancedMesh(geometry,material,selected.length);
      instance.name=`Scanned ${['office visitor','business visitor','parent and child'][type]} · ${level===0?'30k/60k':'optimized'} local only`;
      instance.userData.excludeFromExport=true;instance.castShadow=true;instance.receiveShadow=true;
      selected.forEach((p,index)=>{
        // Soles sit slightly above the paving rather than intersecting it.
        dummy.position.set(p.x,p.y+.014,p.z);dummy.rotation.set(0,p.rotation,0);dummy.scale.setScalar(p.height);dummy.updateMatrix();instance.setMatrixAt(index,dummy.matrix);
        // Neutral per-instance tint preserves the photographed skin and cloth.
        instance.setColorAt(index,new THREE.Color().setRGB(1-(index%3)*.012,1-(index%4)*.009,1-(index%2)*.018));
      });
      instance.instanceMatrix.needsUpdate=true;if(instance.instanceColor)instance.instanceColor.needsUpdate=true;
      instance.computeBoundingSphere();root.add(instance);drawCalls++;
      triangles+=(geometry.index?.count||geometry.attributes.position.count)/3*selected.length;
    });
  }
  const stats={people:placements.length+placements.filter(p=>p.type===2).length,placements:placements.length,scannedCivilianTypes:3,triangles:Math.round(triangles),drawCalls,contactAligned:placements.filter((p,i)=>Math.abs(p.y-source[i].y)>.001).length,animated:false,localOnly:true};
  root.userData.stats=stats;
  return {...stats,group:root};
}

// ----------------------------------------------------------------------------
// Public-hosting path: procedural animated people (authored for this project).
// ----------------------------------------------------------------------------
function seeded(seed){let a=seed|0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
/** Out-and-back loop: forward points, U-turn arc, the same line returned at +offset in z, U-turn arc. */
function outAndBack(points,offset,fit){
  const arc=(end,dir)=>{const c=[end[0],end[1],end[2]+offset/2],r=offset/2,out=[];for(let k=1;k<4;k++){const a=k/4*Math.PI;out.push([c[0]+dir*Math.sin(a)*r,end[1],c[2]-Math.cos(a)*r]);}return out;};
  const last=points[points.length-1],first=points[0];
  const loop=[...points,...arc(last,1),...points.slice().reverse().map(p=>[p[0],p[1],p[2]+offset]),...arc(first,-1).reverse()];
  return loop.map(p=>[p[0],fit({x:p[0],y:p[1],z:p[2]}),p[2]]);
}
function addPublicPeople(model, renderer, supportHeight) {
  const system = createPublicPeople({ renderer });
  const root = system.root;
  (model.landscape || model.root)?.add(root);
  const rng = seeded(20251019);
  const fit = (x, y, z) => supportHeight({ x, y, z });
  let n = 0;
  const spawn = spec => { system.spawn(spec); n += spec.pose === 'stroll-pair' ? 2 : 1; };
  // --- Lakefront promenade: walkers and stroll pairs on an out-and-back loop.
  const promenade = outAndBack([[-90,0.9,69.9],[-75,0.9,68.9],[-52,0.9,70.9],[-28,0.9,70.9],[0,0.9,67.9],[28,0.9,70.9],[52,0.9,70.9],[75,0.9,68.9],[90,0.9,69.9]], 0.9, supportHeight);
  for (let i = 0; i < 20; i++) spawn({ pose: 'walk', path: promenade, phase: (i + 0.5 + (rng() - .5) * .4) / 20, speed: 0.9 + rng() * 0.4, seed: 5000 + i });
  for (let i = 0; i < 5; i++) spawn({ pose: 'stroll-pair', path: promenade, phase: (i + 0.25) / 5 + (rng() - .5) * .05, speed: 0.95 + rng() * 0.2, seed: 5100 + i * 7 });
  // --- Standing / phone people from the design's contact-fitted placements.
  const source = model.peoplePlacements || [];
  let lakeside = source.filter(p => p.z > 60), shopfront = source.filter(p => p.z > 52 && p.z < 56);
  if (!lakeside.length) lakeside = Array.from({ length: 14 }, (_, i) => ({ x: -80 + i * 12.3, y: 0.9, z: 72.2 + rng() * 0.6 }));
  if (!shopfront.length) shopfront = Array.from({ length: 6 }, (_, i) => ({ x: -50 + i * 20, y: 1.02, z: 53.2 + rng() * 0.8 }));
  const every = (arr, count) => { if (arr.length <= count) return arr; const out = []; for (let i = 0; i < count; i++) out.push(arr[Math.floor(i * arr.length / count)]); return out; };
  every(lakeside, 14).forEach((p, i) => spawn({ x: p.x, y: supportHeight(p), z: p.z, pose: i % 3 === 1 ? 'phone' : 'idle', rotation: (p.z > 68 ? 0 : Math.PI) + (rng() - .5) * 1.6, seed: 5200 + i }));
  every(shopfront, 6).forEach((p, i) => spawn({ x: p.x, y: supportHeight(p), z: p.z, pose: i % 3 === 2 ? 'phone' : 'idle', rotation: rng() * Math.PI * 2, seed: 5300 + i }));
  // --- Pool deck on the podium roof (water surface 24.69, deck floor 24.37).
  const water = 24.69, deck = 24.37;
  const inPool = (cx, cz, w, h, count, seed) => { const pts = []; for (let i = 0; i < count; i++) { const u = (i + 0.5) / count; pts.push([cx - (w / 2 - 1.5) + u * (w - 3), cz + (rng() - .5) * (h - 3)]); } pts.forEach(([x, z], i) => spawn({ x, y: water, z, pose: 'swim', rotation: rng() * Math.PI * 2, phase: rng(), seed: seed + i })); };
  inPool(0, -13, 32, 26, 6, 5400); inPool(0, 18, 33, 15, 4, 5450);
  for (const x of [-18.6, 18.6]) for (const z of [12, 15.1, 18.2, 21.3]) spawn({ x, y: deck, z, pose: 'lounge', seat: 0.38, rotation: x < 0 ? Math.PI / 2 : -Math.PI / 2, seed: 5500 + Math.round(z * 10) + (x < 0 ? 0 : 1) });
  const deckLoop = outAndBack([[-12, deck, 27.2], [0, deck, 27.0], [12, deck, 27.2]], 1.2, supportHeight);
  for (let i = 0; i < 2; i++) spawn({ pose: 'walk', path: deckLoop, phase: i / 2 + 0.1, speed: 0.85 + i * 0.1, seed: 5600 + i });
  for (let i = 0; i < 4; i++) spawn({ x: -12 + i * 8 + (rng() - .5) * 3, y: fit(-12 + i * 8, deck, 28.5), z: 28 + rng() * 1.6, pose: i === 1 ? 'phone' : 'idle', rotation: Math.PI + (rng() - .5) * 1.5, seed: 5650 + i });
  // --- Arrival portico.
  for (const [i, [x, z]] of [[-4, -50], [4, -50], [-9, -55], [9, -55]].entries()) spawn({ x, y: fit(x, 1.0, z), z, pose: i === 2 ? 'phone' : 'idle', rotation: (x < 0 ? 1 : -1) * (Math.PI / 2 + (rng() - .5)), seed: 5700 + i });
  const arrivalLoop = outAndBack([[-20, 1.0, -58], [0, 1.0, -58], [20, 1.0, -58]], 0.9, supportHeight);
  for (let i = 0; i < 3; i++) spawn({ pose: 'walk', path: arrivalLoop, phase: (i + 0.3) / 3, speed: 1.0 + i * 0.12, seed: 5800 + i });
  root.userData.stats = system.stats;
  return { ...system.stats, group: root, system, placements: n };
}
