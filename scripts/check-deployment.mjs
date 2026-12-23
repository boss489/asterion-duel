// Exercise the production bundle without development-only simulation hooks.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const url=process.env.GAME_URL||'http://127.0.0.1:4177/asterion-duel/';
const output='artifacts/deployment';mkdirSync(output,{recursive:true});
const report={url,date:new Date().toISOString(),status:'running',errors:[],failedAssets:[],assets:[],checks:{}};
const browser=await chromium.launch({headless:true,channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  page.on('pageerror',error=>report.errors.push(String(error)));
  page.on('response',response=>{if(response.url().includes('/assets/')){report.assets.push(response.url());if(response.status()>=400)report.failedAssets.push({url:response.url(),status:response.status()});}});
  const response=await page.goto(url);assert.equal(response.status(),200);
  await page.waitForFunction(()=>!document.querySelector('#start').disabled,null,{timeout:60000});
  assert.equal(await page.evaluate(()=>typeof window.__asterion),'undefined');report.checks.productionBundle=true;
  for(const asset of ['roster.glb','hangar.hdr','metal-diff.jpg','metal-normal.jpg','metal-arm.jpg'])assert.ok(report.assets.includes(new URL('assets/'+asset,url).href),asset);
  report.checks.assetBase=true;
  for(const [id,hp] of [['asterion',100],['nyx',85],['bastion',140],['iris',90]]){
    await page.selectOption('#character',id);
    assert.equal(await page.locator('#hp-text').textContent(),`${hp} / ${hp}`);
  }
  await page.selectOption('#character','bastion');await page.selectOption('#rival','iris');await page.selectOption('#encounter','3');
  assert.equal(await page.locator('#enemy-count').textContent(),'남은 적 3 / 3');report.checks.rosterAndEncounter=true;
  await page.click('#start');await page.waitForFunction(()=>document.body.classList.contains('playing'));
  await page.keyboard.press('KeyF');await page.waitForFunction(()=>document.querySelector('#force-text').textContent==='55');
  await page.waitForTimeout(300);assert.match(await page.locator('#force-status').textContent(),/연참/);report.checks.forceInput=true;
  await page.screenshot({path:`${output}/deployed-game.jpg`,type:'jpeg',quality:90});
  await page.keyboard.press('Escape');await page.waitForFunction(()=>document.body.classList.contains('menu'));
  const force=await page.locator('#force-text').textContent();await page.waitForTimeout(200);assert.equal(await page.locator('#force-text').textContent(),force);
  await page.click('#start');await page.waitForFunction(()=>document.body.classList.contains('playing'));report.checks.pauseResume=true;
  await page.keyboard.press('KeyR');await page.waitForFunction(()=>document.querySelector('#force-text').textContent==='100');report.checks.restart=true;
  assert.equal(report.errors.length,0);assert.equal(report.failedAssets.length,0);report.status='passed';
}catch(error){report.status='failed';report.error=String(error);process.exitCode=1;}
finally{await browser.close();writeFileSync(`${output}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));}
