// Headless keyboard, live Rapier combat, HUD and three-view motion verification.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const output='artifacts/force';mkdirSync(output,{recursive:true});
const report={date:new Date().toISOString(),status:'running',errors:[],checks:{},motion:[],performance:null};
const browser=await chromium.launch({headless:true,channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  page.on('pageerror',error=>report.errors.push(String(error)));
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:5177');await page.waitForFunction(()=>window.__asterion,null,{timeout:60000});
  await page.click('#start');await page.waitForFunction(()=>window.__asterion.playing);
  async function setup(distance=10){
    await page.evaluate(distance=>{
      const g=window.__asterion;g.debug.paused=true;g.debug.preview=true;g.reset();g.setAI(false);
      g.player.reset(0,0,0);g.enemy.reset(0,distance,Math.PI);g.teleport(0,0,0);g.teleport(1,0,distance);
      g.enemy.root.visible=distance<3;g.debug.view('side');for(let i=0;i<5;i++)g.step(1/120);
    },distance);
  }
  async function advance(seconds){await page.evaluate(seconds=>{const g=window.__asterion;for(let i=0;i<Math.round(seconds*120);i++)g.step(1/120);},seconds);}
  async function state(){return page.evaluate(()=>{const g=window.__asterion,p=g.player;return {force:p.force,state:p.state,active:p.forceActive,serial:p.attackSerial,combo:p.combo,stamina:p.stamina,stats:{...g.stats},enemyHp:g.enemy.hp};});}
  await setup();await page.keyboard.press('KeyF');assert.equal((await state()).force,55);assert.ok((await state()).active);
  await page.keyboard.press('KeyF');assert.equal((await state()).force,55);
  await advance(1.6);assert.equal((await state()).serial,3);assert.equal((await state()).state,'idle');assert.equal((await state()).force,55);
  await page.keyboard.press('KeyF');assert.equal((await state()).force,10);await advance(1.6);
  await page.keyboard.press('KeyF');assert.equal((await state()).serial,6);assert.equal((await state()).force,10);
  await page.waitForTimeout(100);assert.equal(await page.locator('#force-text').textContent(),'10');assert.match(await page.locator('#message').textContent(),/포스 부족/);
  await page.screenshot({path:`${output}/force-empty.jpg`,type:'jpeg',quality:90});
  await advance(1);assert.equal((await state()).force,10);await advance(2);assert.ok((await state()).force>22);
  await page.waitForTimeout(100);assert.equal(await page.locator('#force-status').textContent(),'회복 중');
  await page.screenshot({path:`${output}/force-recovering.jpg`,type:'jpeg',quality:90});
  const paused=(await state()).force;await page.keyboard.press('Escape');await page.waitForTimeout(250);assert.equal((await state()).force,paused);
  await page.click('#start');await advance(10);assert.equal((await state()).force,100);
  report.checks.resourceInput=true;report.checks.pauseFreezesResource=true;
  await setup(1.65);await page.keyboard.press('KeyF');await advance(1.7);report.checks.liveCombat=await state();
  assert.equal(report.checks.liveCombat.stats.hits,3);assert.equal(report.checks.liveCombat.stats.forceUses,1);
  await page.screenshot({path:`${output}/force-combat.jpg`,type:'jpeg',quality:90});
  await page.setViewportSize({width:960,height:720});
  await page.evaluate(()=>window.__asterion.debug.effects=false);
  for(const view of ['front','side','rear']){
    await setup();await page.evaluate(view=>window.__asterion.debug.view(view),view);await page.keyboard.press('KeyF');
    const frames=[];
    for(let frame=0;frame<12;frame++){
      await advance(.125);
      const snapshot=await page.evaluate(()=>window.__asterion.debug.snapshot());
      assert.ok(snapshot.gripError<.002);assert.ok(Math.max(...snapshot.footError)<.005);
      const file=`force-${view}-${String(frame).padStart(2,'0')}.jpg`;await page.screenshot({path:`${output}/${file}`,type:'jpeg',quality:88});frames.push({...snapshot,file});
    }
    report.motion.push({view,frames});
  }
  await setup();await page.evaluate(()=>{const g=window.__asterion;g.debug.effects=true;g.debug.paused=g.debug.preview=false;});
  await page.keyboard.press('KeyF');await page.waitForTimeout(310);
  await page.screenshot({path:`${output}/live-force.jpg`,type:'jpeg',quality:90});
  await page.setViewportSize({width:1440,height:900});await setup(1.65);
  await page.evaluate(()=>{const g=window.__asterion;g.debug.paused=g.debug.preview=g.debug.freeCamera=false;g.enemy.root.visible=true;g.setAI(true);});
  await page.keyboard.press('KeyF');
  report.performance=await page.evaluate(()=>new Promise(resolve=>{
    const g=window.__asterion,start=performance.now(),samples=[];let previous=start;
    function sample(now){samples.push(now-previous);previous=now;if(now-start<8000&&g.playing)requestAnimationFrame(sample);else{samples.sort((a,b)=>a-b);resolve({seconds:(now-start)/1000,frames:samples.length,fps:samples.length*1000/(now-start),p99FrameMs:samples[Math.floor(samples.length*.99)],stats:{...g.stats}});}}requestAnimationFrame(sample);
  }));
  await page.screenshot({path:`${output}/live-duel.jpg`,type:'jpeg',quality:90});
  assert.equal(report.errors.length,0);report.status='passed';
}catch(error){report.status='failed';report.error=String(error);process.exitCode=1;}
finally{await browser.close();writeFileSync(`${output}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,error:report.error,checks:report.checks,performance:report.performance},null,2));}
