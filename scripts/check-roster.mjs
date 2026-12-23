// Headless coverage of the actual menu, controller, Rapier simulation and renderer.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const output='artifacts/roster';mkdirSync(output,{recursive:true});
const report={date:new Date().toISOString(),status:'starting',errors:[],checks:{}};let browser;
try{
  browser=await chromium.launch({headless:true,...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:{channel:'chrome'})});
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  page.on('pageerror',e=>report.errors.push(String(e)));
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:5177');await page.waitForFunction(()=>window.__asterion,null,{timeout:60000});
  await page.screenshot({path:`${output}/menu.png`});
  for(const id of ['asterion','nyx','bastion','iris']){
    await page.selectOption('#character',id,{force:true});
    const info=await page.evaluate(()=>{const g=window.__asterion,meshes=[];g.player.model.traverseVisible(o=>{if(o.isSkinnedMesh)meshes.push({character:o.userData.character,vertices:o.geometry.attributes.position.count});});return {id:g.player.character.id,hp:g.player.hp,max:g.player.maxHp,length:g.player.blade.a.distanceTo(g.player.blade.b),meshes};});
    assert.equal(info.id,id);assert.equal(info.hp,info.max);assert.ok(info.meshes.length>0&&info.meshes.every(m=>m.character===id));report.checks[id]=info;
    await page.evaluate(()=>{const g=window.__asterion;g.debug.seek(g.player.character.id==='iris'?12:g.player.character.id==='nyx'?17:g.player.character.id==='bastion'?14:0,.3,'front');});
    await page.screenshot({path:`${output}/${id}.png`});
  }
  await page.selectOption('#character','asterion',{force:true});
  for(const count of [1,2,3]){
    await page.selectOption('#encounter',String(count));
    assert.deepEqual(await page.evaluate(()=>window.__asterion.enemies.map(f=>f.enabled)),[true,count>1,count>2]);
    assert.deepEqual(await page.evaluate(()=>window.__asterion.bodies.slice(1).map(b=>b.body.isEnabled())),[true,count>1,count>2]);
  }
  await page.selectOption('#character','bastion');await page.selectOption('#rival','iris');
  await page.click('#start');await page.waitForFunction(()=>window.__asterion.playing);
  await page.evaluate(()=>window.__asterion.setAI(false));
  const original=await page.evaluate(()=>window.__asterion.player.pos.toArray());
  await page.keyboard.down('KeyW');
  await page.waitForFunction(origin=>{const p=window.__asterion.player.pos;return Math.hypot(p.x-origin[0],p.z-origin[2])>.3;},original,{timeout:5000});
  await page.keyboard.up('KeyW');
  const moved=await page.evaluate(()=>window.__asterion.player.pos.toArray());assert.ok(Math.hypot(moved[0]-original[0],moved[2]-original[2])>.3);report.checks.keyboardMovement=true;
  await page.keyboard.press('KeyT');assert.equal(await page.evaluate(()=>window.__asterion.enemies.indexOf(window.__asterion.target)),1);
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>window.__asterion.locked),false);
  await page.keyboard.press('KeyT');assert.equal(await page.evaluate(()=>window.__asterion.locked),true);report.checks.targetCycling=true;
  await page.keyboard.press('KeyF');await page.waitForFunction(()=>window.__asterion.player.force===55);report.checks.forceInput=true;
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__asterion.playing);
  const paused=await page.evaluate(()=>window.__asterion.stats.steps);await page.waitForTimeout(150);assert.equal(await page.evaluate(()=>window.__asterion.stats.steps),paused);
  await page.click('#start');await page.waitForFunction(()=>window.__asterion.playing);report.checks.pauseResume=true;
  await page.keyboard.press('KeyR');await page.waitForFunction(()=>window.__asterion.player.hp===140&&window.__asterion.player.force===100);
  assert.equal(await page.evaluate(()=>window.__asterion.enemies.filter(f=>f.enabled).length),3);report.checks.restart=true;
  await page.evaluate(()=>{const g=window.__asterion;g.debug.paused=true;g.setAI(false);g.enemy.hp=0;g.enemy.die();for(let i=0;i<190;i++)g.step(1/120);});
  assert.equal(await page.evaluate(()=>window.__asterion.playing),true);
  assert.notEqual(await page.evaluate(()=>window.__asterion.target.state),'dead');
  await page.keyboard.press('KeyT');assert.notEqual(await page.evaluate(()=>window.__asterion.target.state),'dead');
  await page.evaluate(()=>{const g=window.__asterion;for(const f of g.enemies){f.hp=0;f.die();}for(let i=0;i<190;i++)g.step(1/120);});
  assert.equal(await page.evaluate(()=>window.__asterion.playing),false);assert.match(await page.locator('.subtitle').textContent(),/전원 제압/);report.checks.allEnemiesRequired=true;
  await page.selectOption('#character','nyx');await page.selectOption('#character','bastion');await page.click('#start');await page.waitForFunction(()=>window.__asterion.playing);
  report.checks.squadSimulation=await page.evaluate(()=>{
    const g=window.__asterion;g.debug.paused=true;g.setAI(true);let maxAttackers=0,minSpacing=100;
    for(let i=0;i<3600;i++){
      g.player.hp=10000;g.step(1/120);maxAttackers=Math.max(maxAttackers,g.enemies.filter(f=>f.state==='attack').length);
      for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)minSpacing=Math.min(minSpacing,g.enemies[a].pos.distanceTo(g.enemies[b].pos));
    }
    g.player.hp=g.player.maxHp;
    return {maxAttackers,minSpacing,attacks:g.enemies.map(f=>f.attackSerial),hp:g.enemies.map(f=>f.hp),maxHp:g.enemies.map(f=>f.maxHp),finite:g.fighters.every(f=>f.pos.toArray().every(Number.isFinite)),stats:{...g.stats}};
  });
  const sim=report.checks.squadSimulation;assert.ok(sim.maxAttackers<=2);assert.ok(sim.attacks.every(n=>n>0));assert.deepEqual(sim.hp,sim.maxHp);assert.ok(sim.minSpacing>.55);assert.ok(sim.finite);assert.ok(sim.stats.enemyHits>0);
  await page.waitForTimeout(300);await page.screenshot({path:`${output}/one-vs-three.png`});
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!window.__asterion.playing);
  await page.setViewportSize({width:960,height:720});await page.screenshot({path:`${output}/menu-960.png`});
  const bounds=await page.locator('#start').boundingBox();assert.ok(bounds&&bounds.y>=0&&bounds.y+bounds.height<=720);
  assert.equal(report.errors.length,0);report.status='passed';
}catch(error){report.status=browser?'failed':'blocked';report.error=String(error);process.exitCode=1;}
finally{await browser?.close();writeFileSync(`${output}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
