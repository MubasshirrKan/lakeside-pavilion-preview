import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';

await fs.mkdir('renders',{recursive:true});await fs.mkdir('exports',{recursive:true});
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']});
const page=await browser.newPage({viewport:{width:1600,height:1000},deviceScaleFactor:1});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
const results={checkedAt:new Date().toISOString(),checks:[]};
function pass(name,detail){results.checks.push({name,passed:true,detail});console.log('PASS:',name,detail??'');}
try{
 await page.goto(process.env.PAVILION_URL||'http://127.0.0.1:4173/',{waitUntil:'networkidle',timeout:90000});
 await page.waitForFunction(()=>window.__pavilion?.ready,null,{timeout:90000});
 pass('3D scene loaded',await page.evaluate(()=>window.__pavilion.getState()));
 await page.waitForTimeout(1200);
 await page.screenshot({path:'renders/overview-ui.png'});
 for(const view of['plaza','shops','front','pool','bridge','plan','rear']){
   await page.locator(`[data-view="${view}"]`).click();await page.waitForTimeout(1900);
   assert.equal(await page.evaluate(()=>window.__pavilion.getState().view),view);
   await page.screenshot({path:`renders/${view}-ui.png`});pass('Camera preset: '+view);
 }
 await page.locator('[data-view="hero"]').click();await page.waitForTimeout(1800);
 for(const space of['gym','restaurant','lobby','guestroom']){
   await page.locator('#space').selectOption(space);await page.waitForTimeout(4700);
   assert.equal(await page.evaluate(()=>window.__pavilion.getState().view),space);
   assert.equal(await page.evaluate(()=>window.__pavilion.model.building.visible),false);
   await page.screenshot({path:`renders/interior-${space}.png`});pass('Furnished interior: '+space);
 }
 await page.locator('#space').selectOption('exterior');await page.waitForTimeout(1800);
 assert.equal(await page.evaluate(()=>window.__pavilion.model.root.visible),true);
 await page.locator('#floor-lights').uncheck();assert.equal(await page.evaluate(()=>window.__pavilion.model.materials['Warm interiors'].emissiveIntensity),0);await page.locator('#floor-lights').check();pass('Floor lighting on/off');
 const carsBefore=await page.evaluate(()=>window.__pavilion.traffic.root.children.map(c=>c.position.toArray()));await page.waitForTimeout(500);const carsAfter=await page.evaluate(()=>window.__pavilion.traffic.root.children.map(c=>c.position.toArray()));assert.notDeepEqual(carsAfter,carsBefore);pass('Traffic moves between frames');
 await page.locator('#moving-traffic').uncheck();const paused=await page.evaluate(()=>window.__pavilion.traffic.root.children.map(c=>c.position.toArray()));await page.waitForTimeout(400);assert.deepEqual(await page.evaluate(()=>window.__pavilion.traffic.root.children.map(c=>c.position.toArray())),paused);await page.locator('#moving-traffic').check();pass('Traffic pause');
 const before=await page.evaluate(()=>window.__pavilion.camera.position.toArray());
 await page.mouse.move(760,500);await page.mouse.down();await page.mouse.move(930,570,{steps:10});await page.mouse.up();await page.waitForTimeout(800);
 const after=await page.evaluate(()=>window.__pavilion.camera.position.toArray());assert.notDeepEqual(after,before);pass('Mouse orbit changes camera');
 const radius1=await page.evaluate(()=>window.__pavilion.camera.position.distanceTo(window.__pavilion.controls.target));await page.mouse.wheel(0,-280);await page.waitForTimeout(700);
 const radius2=await page.evaluate(()=>window.__pavilion.camera.position.distanceTo(window.__pavilion.controls.target));assert(radius2<radius1);pass('Scroll wheel zoom');
 const target1=await page.evaluate(()=>window.__pavilion.controls.target.toArray());await page.mouse.move(760,500);await page.mouse.down({button:'right'});await page.mouse.move(800,540,{steps:5});await page.mouse.up({button:'right'});await page.waitForTimeout(500);assert.notDeepEqual(await page.evaluate(()=>window.__pavilion.controls.target.toArray()),target1);pass('Right-drag pan');
 await page.locator('#reset').click();await page.waitForTimeout(1800);
 await page.locator('#labels').check();await page.waitForTimeout(600);assert.equal(await page.locator('.annotation:visible').count()>0,true);await page.locator('#labels').uncheck();pass('Architectural annotations');
 await page.locator('#landscape').uncheck();assert.equal(await page.evaluate(()=>window.__pavilion.model.landscape.visible),false);await page.locator('#landscape').check();pass('Landscape toggle');
 await page.locator('#clay').check();assert.equal(await page.evaluate(()=>window.__pavilion.getState().clay),true);await page.screenshot({path:'renders/clay-ui.png'});await page.locator('#clay').uncheck();pass('White study material mode');
 for(const mode of['day','blue','golden']){await page.locator(`[data-light="${mode}"]`).click();await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>window.__pavilion.getState().atmosphere),mode);await page.screenshot({path:`renders/${mode}-ui.png`});pass('Lighting: '+mode);}
 await page.locator('#quality').selectOption('ultra');assert.equal(await page.evaluate(()=>window.__pavilion.renderer.domElement.width),3840);await page.locator('#quality').selectOption('high');pass('Ultra render resolution');
 const imageDownload=page.waitForEvent('download',{timeout:90000});await page.locator('#capture').click();const png=await imageDownload;await png.saveAs('exports/Lakeside-Pavilion-Overview-4K.png');
 const meta=await sharp('exports/Lakeside-Pavilion-Overview-4K.png').metadata();assert.equal(meta.width,3840);assert.equal(meta.height,2160);pass('4K PNG download',{width:meta.width,height:meta.height});
 await sharp('exports/Lakeside-Pavilion-Overview-4K.png').resize(1600).toFile('renders/overview-render.jpg');
 const glbDownload=page.waitForEvent('download',{timeout:180000});await page.locator('#export-model').click();const glb=await glbDownload;await glb.saveAs('exports/Lakeside-Pavilion-Concept.glb');
 const binary=await fs.readFile('exports/Lakeside-Pavilion-Concept.glb');assert.equal(binary.toString('utf8',0,4),'glTF');assert.equal(binary.readUInt32LE(4),2);assert.equal(binary.readUInt32LE(8),binary.length);const jsonLength=binary.readUInt32LE(12);const gltf=JSON.parse(binary.toString('utf8',20,20+jsonLength));assert(gltf.meshes.length>30);pass('GLB export validates',{bytes:binary.length,meshes:gltf.meshes.length,materials:gltf.materials.length});
 assert(!gltf.nodes.some(n=>n.extras?.excludeFromExport));assert(!gltf.materials.some(m=>/Renderpeople|Claudia|Clara|Mei|Dennis|Nathan/i.test(m.name||'')));pass('Restricted scanned humans excluded from downloadable model');
 await page.locator('#about-button').click();assert(await page.locator('#about-dialog').isVisible());await page.keyboard.press('Escape');assert(!(await page.locator('#about-dialog').isVisible()));pass('Project notes modal and Escape');
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>window.__pavilion.flyTo('hero',true));await page.locator('#settings-toggle').click();await page.waitForTimeout(600);await page.screenshot({path:'renders/mobile-ui.png'});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));pass('Mobile layout without horizontal page overflow');
 await page.setViewportSize({width:844,height:390});await page.waitForTimeout(400);await page.screenshot({path:'renders/mobile-landscape-ui.png'});pass('Landscape mobile layout');
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload({waitUntil:'networkidle'});await page.waitForFunction(()=>window.__pavilion?.ready,null,{timeout:90000});assert.equal(await page.evaluate(()=>window.__pavilion.controls.autoRotate),false);pass('Reduced-motion default');
 assert.deepEqual(errors,[]);pass('No browser runtime or console errors');
 results.passed=true;
}catch(e){results.passed=false;results.error=e.stack;console.error(e);await page.screenshot({path:'renders/test-failure.png'}).catch(()=>{});process.exitCode=1;}
finally{results.browserErrors=errors;await fs.writeFile('verification.json',JSON.stringify(results,null,2));await browser.close();}
