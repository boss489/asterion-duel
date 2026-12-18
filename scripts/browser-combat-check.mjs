// Run against Vite. All windows are headless; never opens or focuses a desktop browser.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const output='artifacts/combat-v2/browser';mkdirSync(output,{recursive:true});
const report={date:new Date().toISOString(),status:'starting',errors:[],requests:[],checks:{},screenshots:[],performance:null};let browser;
try{
 const modulePath=process.env.PLAYWRIGHT_MODULE;const {chromium}=await import(modulePath?pathToFileURL(modulePath).href:'playwright');
 browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{channel:'chrome'})});
 const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 page.on('pageerror',e=>report.errors.push(String(e)));page.on('requestfailed',r=>report.requests.push({url:r.url(),error:r.failure()}));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5177');await page.waitForFunction(()=>window.__asterion,null,{timeout:60000});await page.click('#start');await page.waitForFunction(()=>window.__asterion.playing);
 report.checks.loaded=true;const origin=await page.evaluate(()=>window.__asterion.player.pos.toArray());await page.keyboard.down('KeyW');await page.waitForTimeout(500);await page.keyboard.up('KeyW');
 const moved=await page.evaluate(()=>window.__asterion.player.pos.toArray());assert.ok(Math.hypot(moved[0]-origin[0],moved[2]-origin[2])>.4);report.checks.keyboardMovement=true;
 await page.keyboard.press('KeyC');assert.equal(await page.evaluate(()=>window.__asterion.player.style),'POWER');report.checks.styleInput=true;
 await page.keyboard.press('Space');await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.__asterion.player.grounded),false);report.checks.jump=true;
 await page.keyboard.press('KeyE');await page.screenshot({path:`${output}/live-opening.jpg`,type:'jpeg',quality:90});report.screenshots.push('live-opening.jpg');
 await page.evaluate(()=>{const g=window.__asterion;g.reset();g.setGuard(true);});
 report.performance=await page.evaluate(()=>new Promise(resolve=>{const g=window.__asterion,samples=[],start=performance.now();let last=start;function sample(now){samples.push(now-last);last=now;if(now-start<15000&&g.playing)requestAnimationFrame(sample);else{samples.sort((a,b)=>a-b);const gl=g.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');resolve({durationSeconds:(now-start)/1000,frames:samples.length,averageFps:samples.length/((now-start)/1000),p99FrameMs:samples[Math.floor(samples.length*.99)],renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',stats:{...g.stats},ended:g.player.hp===0||g.enemy.hp===0});}}requestAnimationFrame(sample);}));
 await page.screenshot({path:`${output}/live-duel.jpg`,type:'jpeg',quality:90});report.screenshots.push('live-duel.jpg');
 await page.setViewportSize({width:960,height:720});
 const attacks=await page.evaluate(()=>window.__asterion.attacks.map(a=>({id:a.id,phases:a.phases,windup:a.windup,active:a.active,style:a.style})));
 for(let index=0;index<attacks.length;index++){
  const a=attacks[index],duration=a.phases.reduce((s,v)=>s+v,0),times=[0,a.phases[0]*.8,a.windup-a.phases[2],a.windup,a.windup+a.active*.55,a.windup+a.active,a.windup+a.active+a.phases[4],duration-.01];
  for(const view of ['front','side','rear'])for(let frame=0;frame<8;frame++){
   const snapshot=await page.evaluate(({index,time,view,style})=>{const g=window.__asterion;g.player.setStyle(style);return g.debug.seek(index,time/g.player.attackRate,view);},{index,time:times[frame],view,style:a.style});
   assert.ok(snapshot.blade.flat().every(Number.isFinite));const file=`${String(index+1).padStart(2,'0')}-${a.id}-${view}-${frame}.jpg`;await page.screenshot({path:`${output}/${file}`,type:'jpeg',quality:82});report.screenshots.push(file);
  }
 }
 for(let guard=0;guard<10;guard++)for(const view of ['front','side','rear']){await page.evaluate(({guard,view})=>{const d=window.__asterion.debug;d.playGuard(guard);d.paused=true;d.advance(.5);d.view(view);window.__asterion.render();},{guard,view});const file=`guard-${guard}-${view}.jpg`;await page.screenshot({path:`${output}/${file}`,type:'jpeg',quality:85});report.screenshots.push(file);}
 assert.equal(report.errors.length,0);assert.equal(report.screenshots.length,608);report.status='passed';
}catch(error){report.status=browser?'failed':'blocked';report.error=String(error);process.exitCode=1;}
finally{if(browser)await browser.close();writeFileSync(`${output}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,error:report.error?.slice(-700),screenshots:report.screenshots.length,performance:report.performance},null,2));}
