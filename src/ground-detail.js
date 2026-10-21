import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Finish upgrade only. The approved drive, crescent gardens and all pedestrian
// routes stay exactly where model.js places them. In particular this adds no
// second road skin, water channel, pier or overlapping paving plane.
const DRIVE=[[-3,-83],[-46,-83],[-69,-75],[-76,-61],[-76,32],[-70,51],[-54,58],[0,58],[54,58],[70,51],[76,32],[76,-61],[69,-75],[46,-83],[3,-83]];

function metreUVs(mesh){
  const geometry=mesh.geometry;
  if(!geometry?.attributes.position)return;
  const position=geometry.attributes.position,normal=geometry.attributes.normal;
  const values=new Float32Array(position.count*2);
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const nx=Math.abs(normal?normal.getX(i):0),ny=Math.abs(normal?normal.getY(i):1),nz=Math.abs(normal?normal.getZ(i):0);
    // Baked, non-indexed architecture has hard face normals. Select the face's
    // dominant projection, avoiding the previous stretched ribbon / slab UVs.
    if(ny>=nx&&ny>=nz){values[i*2]=x;values[i*2+1]=-z;}
    else if(nx>nz){values[i*2]=z;values[i*2+1]=y;}
    else{values[i*2]=x;values[i*2+1]=y;}
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(values,2));
}

function makeStone(renderer){
  const size=1024,canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const context=canvas.getContext('2d'),pixels=context.createImageData(size,size);
  let seed=270411;
  const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const tint=[-.018,.012,.02,-.01];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const index=(y*size+x)*4,tile=(x>=512?1:0)+(y>=512?2:0);
    const joint=x%512<3||y%512<3;
    const grain=(rnd()-.5)*8+Math.sin(x*.045+y*.016)*.8+tint[tile]*255;
    pixels.data[index]=joint?154:219+grain;
    pixels.data[index+1]=joint?151:214+grain;
    pixels.data[index+2]=joint?141:199+grain;
    pixels.data[index+3]=255;
  }
  context.putImageData(pixels,0,0);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(.42,.42);
  texture.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());
  texture.name='Ground detail · finely honed warm limestone, 1.19 m slabs';
  return texture;
}

async function textureSet(loader,name,tileMetres,anisotropy){
  const maps=await Promise.all(['color','normal','roughness'].map(async channel=>{
    const texture=await loader.loadAsync(`/textures/ground-${name}-${channel}.webp`);
    texture.name=`Ground detail · ${name} ${channel}`;texture.userData.mimeType='image/jpeg';
    texture.colorSpace=channel==='color'?THREE.SRGBColorSpace:THREE.NoColorSpace;
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(1/tileMetres,1/tileMetres);texture.anisotropy=anisotropy;
    return texture;
  }));
  return {map:maps[0],normalMap:maps[1],roughnessMap:maps[2]};
}

function applyMaterial(material,maps,{normal=.3,roughness=.95,color=0xffffff}={}){
  if(!material)return;
  Object.assign(material,maps);material.color.setHex(color);
  material.normalScale.set(normal,normal);material.roughness=roughness;
  material.metalness=0;material.needsUpdate=true;
}

function frontDriveFinish(mesh,material){
  // Use existing triangles, not a duplicate mesh or decal. In the source the
  // lake frontage is warm stone, while the public road remains grey asphalt.
  const geometry=mesh.geometry,position=geometry.attributes.position;
  geometry.clearGroups();let previous=-1,start=0;
  for(let i=0;i<position.count;i+=3){
    const z=(position.getZ(i)+position.getZ(i+1)+position.getZ(i+2))/3;
    const index=z>43?1:0;
    if(previous!==index){if(previous!==-1)geometry.addGroup(start,i-start,previous);start=i;previous=index;}
  }
  geometry.addGroup(start,position.count-start,previous);
  mesh.material=[mesh.material,material];
  mesh.userData.finishNote='Existing south drive faces: warm stone pavers; north road and side approaches: asphalt.';
}

function addCivilDetail(model,pavingMaps){
  const group=new THREE.Group();group.name='Ground detail · kerbs, drainage and access covers';model.site.add(group);
  const kerb=new THREE.MeshStandardMaterial({name:'Ground detail · precast limestone kerb blocks',color:0xccc8b7,map:pavingMaps.map,roughness:.93});
  const iron=new THREE.MeshStandardMaterial({name:'Ground detail · graphite cast-iron drains',color:0x4b514f,metalness:.65,roughness:.8});
  const recess=new THREE.MeshStandardMaterial({name:'Ground detail · drain recesses',color:0x191e1c,roughness:1});
  const porcelain=new THREE.MeshStandardMaterial({name:'Ground detail · road edge reflector',color:0xe8dfb9,roughness:.32,metalness:.08});
  const buckets=new Map(),counts={kerbBlocks:0,drainInlets:0,roadReflectors:0,accessCovers:0};
  const add=(geometry,material,x,y,z,angle=0)=>{
    const g=geometry.index?geometry.toNonIndexed():geometry;
    if(g!==geometry)geometry.dispose();
    g.rotateY(angle);g.translate(x,y,z);
    if(!buckets.has(material))buckets.set(material,[]);buckets.get(material).push(g);
  };
  const box=(w,h,d,x,y,z,material,angle=0)=>add(new THREE.BoxGeometry(w,h,d),material,x,y,z,angle);
  const drive=model.drivePath||DRIVE;
  const curve=new THREE.CatmullRomCurve3(drive.map(([x,z])=>new THREE.Vector3(x,0,z)),false,'centripetal');
  curve.arcLengthDivisions=1200;curve.updateArcLengths();const length=curve.getLength();
  const at=distance=>{const u=THREE.MathUtils.clamp(distance/length,0,1),point=curve.getPointAt(u),tangent=curve.getTangentAt(u);return {point,tangent,normal:new THREE.Vector3(-tangent.z,0,tangent.x),angle:Math.atan2(-tangent.z,tangent.x)};};
  // Each kerb is genuinely three-dimensional and its top is 16 cm above the
  // road. Deliberate 3 cm joints read properly without coplanar line overlays.
  for(let distance=.6;distance<length-.6;distance+=1.02){
    const {point,normal,angle}=at(distance);
    // Leave the two central pedestrian/vehicle connections fully open.
    if((Math.abs(point.x)<4.8&&point.z>49)||(Math.abs(point.x)<22&&point.z< -77))continue;
    for(const side of[-1,1]){const p=point.clone().addScaledVector(normal,side*4.13);box(.985,.17,.49,p.x,.875,p.z,kerb,angle);counts.kerbBlocks++;}
  }
  for(let distance=13;distance<length-10;distance+=23){
    const {point,normal,tangent,angle}=at(distance);
    if(Math.abs(point.x)<8&&point.z>48)continue;
    for(const side of[-1,1]){
      const p=point.clone().addScaledVector(normal,side*3.31);
      box(.93,.035,.42,p.x,.845,p.z,recess,angle);
      for(const offset of[-.43,.43]){const q=p.clone().addScaledVector(tangent,offset);box(.045,.035,.48,q.x,.89,q.z,iron,angle);}
      for(const offset of[-.21,.21]){const q=p.clone().addScaledVector(normal,offset);box(.88,.035,.038,q.x,.89,q.z,iron,angle);}
      for(let offset=-.34;offset<=.34;offset+=.085){const q=p.clone().addScaledVector(tangent,offset);box(.038,.03,.38,q.x,.888,q.z,iron,angle);}
      counts.drainInlets++;
    }
  }
  for(let distance=19;distance<length-12;distance+=18){
    const {point,normal,angle}=at(distance);
    if((Math.abs(point.x)<9&&point.z>47)||(Math.abs(point.x)<24&&point.z< -77))continue;
    for(const side of[-1,1]){const p=point.clone().addScaledVector(normal,side*2.94);box(.12,.035,.09,p.x,.853,p.z,porcelain,angle);counts.roadReflectors++;}
  }
  for(const fraction of[.09,.28,.56,.79]){
    const {point:{x,z}}=at(length*fraction);
    add(new THREE.CylinderGeometry(.37,.37,.045,32),iron,x,.848,z);
    add(new THREE.TorusGeometry(.337,.012,5,36).rotateX(Math.PI/2),porcelain,x,.88,z);
    for(let i=-2;i<=2;i++)box(.43,.02,.017,x,.884,z+i*.078,recess);
    counts.accessCovers++;
  }
  for(const [material,geometries]of buckets){
    const geometry=mergeGeometries(geometries,false),mesh=new THREE.Mesh(geometry,material);
    mesh.name=material.name;mesh.castShadow=false;mesh.receiveShadow=false;
    if(material===kerb)metreUVs(mesh);
    group.add(mesh);geometries.forEach(g=>g.dispose());
  }
  return {group,counts};
}

function addGroundcover(model,renderer){
  const group=new THREE.Group();group.name='Ground detail · continuous living shrub ribbons';model.landscape.add(group);
  let seed=398713;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');ctx.clearRect(0,0,256,256);
  // A small spray of individually veined, shaded evergreen leaves. Alpha test
  // gives genuinely cut-out leaves, not see-through billboards or blob spheres.
  ctx.strokeStyle='#796849';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(130,245);ctx.quadraticCurveTo(125,145,135,19);ctx.stroke();
  for(let i=0;i<8;i++){
    const side=i%2?-1:1,y=39+Math.floor(i/2)*47,x=128+side*32;
    ctx.save();ctx.translate(x,y);ctx.rotate(side*.83);
    const gradient=ctx.createLinearGradient(-23,0,24,0);gradient.addColorStop(0,'#243d20');gradient.addColorStop(.48,i%3?'#537541':'#688b47');gradient.addColorStop(1,'#385329');
    ctx.fillStyle=gradient;ctx.beginPath();ctx.moveTo(0,-35);ctx.bezierCurveTo(32,-10,29,18,0,34);ctx.bezierCurveTo(-29,12,-23,-10,0,-35);ctx.fill();
    ctx.strokeStyle='#94a873';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(0,-31);ctx.lineTo(0,29);ctx.stroke();
    ctx.strokeStyle='#728b53';ctx.lineWidth=.65;for(let v=-16;v<20;v+=9){ctx.beginPath();ctx.moveTo(0,v+5);ctx.lineTo(17,v-5);ctx.moveTo(0,v+5);ctx.lineTo(-15,v-6);ctx.stroke();}
    ctx.restore();
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());texture.name='Ground detail · evergreen shrub leaf sprays';
  const material=new THREE.MeshStandardMaterial({name:'Ground detail · dense evergreen groundcover',map:texture,color:0xe7edc9,roughness:.94,alphaTest:.48,side:THREE.DoubleSide});
  const placements=[];let entranceShrubs=0,waterfrontShrubs=0;
  const clump=(x,y,z,r=.54,height=.75)=>{
    for(let i=0;i<22;i++){
      const a=rnd()*Math.PI*2,rr=Math.sqrt(rnd())*r,top=Math.sqrt(Math.max(0,1-rr*rr/(r*r)));
      placements.push({x:x+Math.cos(a)*rr,y:y+height*(.2+top*.57)+rnd()*.12,z:z+Math.sin(a)*rr,rx:-.6-rnd()*1.3,ry:rnd()*Math.PI*2,rz:(rnd()-.5)*1.3,s:.34+rnd()*.24});
    }
  };
  // The actual elongated median footprint is 8.3 x 44.3 m, with rounded ends.
  // Five overlapping rows make a connected low hedge beneath the tree crowns.
  for(const side of[-1,1])for(let z=-97.6;z<=-56.4;z+=.86)for(let dx=-2.6;dx<=2.61;dx+=1.04){
    const end=Math.max(0,Math.abs(z+77)-17.4);
    if(dx*dx+end*end>3.3*3.3&&end>0)continue;
    clump(side*15+dx+(rnd()-.5)*.13,1.23,z+(rnd()-.5)*.12,.67,.65+rnd()*.2);entranceShrubs++;
  }
  // Fill only the already-modelled planted islands, not the surrounding paired
  // paths. The central axis and café/seating crescents remain unobstructed.
  const beds=[[18,66,9,5],[39,67,12,4],[61,65,11,4],[83,64,10,5],[19,78,10,4],[43,75,15,4],[68,72.5,12,3]];
  for(const side of[-1,1])for(const [cx,cz,w,d]of beds)for(let dx=-w*.4;dx<=w*.4;dx+=.9)for(let dz=-d*.36;dz<=d*.36;dz+=.72){
    if((dx/(w*.43))**2+(dz/(d*.39))**2>.94)continue;
    clump(side*cx+dx,1.08,cz+dz,.59,.46+rnd()*.22);waterfrontShrubs++;
  }
  // Continuous planting sits on the existing narrow grass strip between the
  // frontage kerb and the upper promenade, not on either pedestrian path.
  for(const side of[-1,1]){
    for(let x=13.5;x<93;x+=.75){clump(side*x,.79,62.9+Math.sin(x*.09)*.12,.52,.46);waterfrontShrubs++;}
  }
  // The source reads as connected green islands dividing paired pale paths.
  // Introduce actual raised, edged planting on the wide promenade's LANDWARD
  // portion. Its lakeward 2.7 m lane (people at centreline +1.7…2.1 m) stays clear.
  // Soil and edging are extruded 24 cm above the paving, never coplanar decals.
  const promenade=new THREE.CatmullRomCurve3([[-96,68],[-75,67],[-52,69],[-28,69],[0,66],[28,69],[52,69],[75,67],[96,68]].map(([x,z])=>new THREE.Vector3(x,0,z)),false,'centripetal');
  const ribbonEdges=new THREE.MeshStandardMaterial({name:'Ground detail · raised ribbon limestone edging',color:0xc1c0aa,roughness:.94});
  const ribbonSoil=new THREE.MeshStandardMaterial({name:'Ground detail · raised ribbon soil',color:0x303c24,roughness:1});
  let plantedRibbonMetres=0,raisedRibbonShrubs=0;
  const outline=(samples,halfWidth)=>{
    const points=[];
    for(const p of samples)points.push(new THREE.Vector2(p.x+p.nx*halfWidth,-p.z-p.nz*halfWidth));
    for(const p of [...samples].reverse())points.push(new THREE.Vector2(p.x-p.nx*halfWidth,-p.z+p.nz*halfWidth));
    return points;
  };
  for(const side of[-1,1]){
    const samples=[];
    for(let i=0;i<=420;i++){
      const t=i/420,p=promenade.getPoint(t),tangent=promenade.getTangent(t);
      if(p.x*side<11.8||p.x*side>90)continue;
      const nx=-tangent.z,nz=tangent.x;
      samples.push({x:p.x-nx*.8,z:p.z-nz*.8,nx,nz});
    }
    if(samples.length<2)continue;
    const outer=outline(samples,.8),inner=outline(samples,.67);
    const shape=new THREE.Shape(outer);shape.holes.push(new THREE.Path(inner.reverse()));
    const wallGeometry=new THREE.ExtrudeGeometry(shape,{depth:.25,bevelEnabled:false});wallGeometry.rotateX(-Math.PI/2);wallGeometry.translate(0,.9,0);
    const walls=new THREE.Mesh(wallGeometry,ribbonEdges);walls.name='Ground detail · waterfront raised planting border';group.add(walls);
    const soilGeometry=new THREE.ExtrudeGeometry(new THREE.Shape(outline(samples,.67)),{depth:.2,bevelEnabled:false});soilGeometry.rotateX(-Math.PI/2);soilGeometry.translate(0,.91,0);
    const soil=new THREE.Mesh(soilGeometry,ribbonSoil);soil.name='Ground detail · waterfront raised planting soil';group.add(soil);
    let spacing=0;
    for(let i=1;i<samples.length;i++){
      const p=samples[i],previous=samples[i-1],distance=Math.hypot(p.x-previous.x,p.z-previous.z);plantedRibbonMetres+=distance;spacing+=distance;
      if(spacing<.58)continue;spacing=0;
      for(const offset of[-.36,.36]){clump(p.x+p.nx*offset,1.13,p.z+p.nz*offset,.43,.39+rnd()*.12);waterfrontShrubs++;raisedRibbonShrubs++;}
    }
  }
  const geometry=new THREE.PlaneGeometry(1,1),mesh=new THREE.InstancedMesh(geometry,material,placements.length),dummy=new THREE.Object3D(),color=new THREE.Color();
  mesh.name='Ground detail · connected shrub leaf sprays';
  placements.forEach((p,i)=>{dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.rx,p.ry,p.rz);dummy.scale.set(p.s,p.s*1.1,p.s);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);color.setHSL(.245+rnd()*.045,.17+rnd()*.12,.72+rnd()*.19);mesh.setColorAt(i,color);});
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.castShadow=false;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
  return {entranceShrubs,waterfrontShrubs,groundcoverLeafSprays:placements.length,raisedPlantingRibbons:2,raisedRibbonShrubs,plantedRibbonMetres:Math.round(plantedRibbonMetres),clearLakewardWalkwayMetres:2.7};
}

export async function improveGrounds(model,renderer){
  if(model.root.userData.groundDetail)return model.root.userData.groundDetail;
  const loader=new THREE.TextureLoader(),anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());
  const [asphalt,paving,grass,terracotta]=await Promise.all([
    textureSet(loader,'asphalt',3,anisotropy),textureSet(loader,'paving',3,anisotropy),
    textureSet(loader,'grass',3.6,anisotropy),textureSet(loader,'terracotta',2.4,anisotropy),
  ]);
  const materials=model.materials;
  applyMaterial(materials['Road asphalt'],asphalt,{normal:.18,roughness:.95,color:0xc5c8c8});
  applyMaterial(materials['Promenade pavers'],paving,{normal:.23,roughness:.96});
  applyMaterial(materials.Meadow,grass,{normal:.55,roughness:1,color:0xd4edb3});
  applyMaterial(materials['Terracotta garden paths'],terracotta,{normal:.28,roughness:.98,color:0xdabdb0});
  // Light tower roofs and the central pool walk stay light, never brown timber.
  const stone=materials['Warm terrace stone'];
  if(stone){stone.map=makeStone(renderer);stone.bumpMap=stone.map;stone.bumpScale=.012;stone.color.setHex(0xffffff);stone.roughness=.88;stone.needsUpdate=true;}
  const targetNames=new Set(['Road asphalt','Promenade pavers','Meadow','Warm terrace stone','Terracotta garden paths']);
  const remapped=[];
  model.root.traverse(mesh=>{if(mesh.isMesh&&!Array.isArray(mesh.material)&&targetNames.has(mesh.material.name)){metreUVs(mesh);remapped.push(mesh.name);}});
  const frontMaterial=materials['Road asphalt'].clone();frontMaterial.name='Ground detail · warm lakeside drive pavers';
  applyMaterial(frontMaterial,terracotta,{normal:.19,roughness:.95,color:0xcfb7a6});
  frontMaterial.polygonOffset=true;frontMaterial.polygonOffsetFactor=-2;frontMaterial.polygonOffsetUnits=-2;
  materials[frontMaterial.name]=frontMaterial;
  model.site.traverse(mesh=>{if(mesh.isMesh&&mesh.material===materials['Road asphalt'])frontDriveFinish(mesh,frontMaterial);});
  if(materials['Road markings']){materials['Road markings'].color.setHex(0xe2e0d4);materials['Road markings'].roughness=.92;}
  const {counts}=addCivilDetail(model,paving);
  const planting=addGroundcover(model,renderer);
  const stats={photoMaterialSets:4,localTextureMaps:12,metreScaledMeshes:remapped.length,...counts,...planting,routeChanged:false,newGroundPlanes:0};
  model.root.userData.groundDetail=stats;
  return stats;
}
