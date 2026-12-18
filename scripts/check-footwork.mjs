// Headless renders of the live physics/controller, at fixed 24 fps for motion review.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(process.env.PLAYWRIGHT_MODULE).href:'playwright');
const output='artifacts/footwork-fix';mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,channel:'chrome'});
const report={errors:[],scenes:[],captureFps:24};
let encoder;
try{
  const page=await browser.newPage({viewport:{width:960,height:720},deviceScaleFactor:1});
  page.on('pageerror',error=>report.errors.push(String(error)));
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:5177');await page.waitForFunction(()=>window.__asterion,null,{timeout:60000});
  encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','24','-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',`${output}/motion-review.mp4`],{stdio:['pipe','ignore','inherit']});
  const encoded=once(encoder,'close');
  const scenarios=[
    {name:'forward',key:'KeyS',frames:48,view:'side'},
    {name:'backward',key:'KeyW',frames:48,view:'side'},
    {name:'strafe',key:'KeyD',frames:48,view:'front'},
    {name:'sprint',key:'KeyS',sprint:true,frames:48,view:'side'},
    {name:'diagonal-front',attack:0,frames:24,view:'front'},
    {name:'diagonal-side',attack:0,frames:24,view:'side'},
    {name:'diagonal-rear',attack:0,frames:24,view:'rear'},
    {name:'heavy',attack:14,frames:42,view:'side'},
    {name:'heavy-moving',attack:14,key:'KeyS',frames:42,view:'side'},
    {name:'dash-moving',attack:9,key:'KeyS',frames:30,view:'side'},
    {name:'combo',attack:0,combo:true,frames:60,view:'rear'},
  ];
  for(const scenario of scenarios){
    await page.evaluate(s=>{
      const g=window.__asterion;g.debug.playAttack(0);g.debug.paused=true;g.debug.preview=false;g.setAI(false);
      g.player.reset(0,0,0);g.teleport(0,0,0);g.teleport(1,0,12);g.enemy.root.visible=false;g.player.opponent=g.enemy;
      if(s.key)g.keys.add(s.key);if(s.sprint)g.keys.add('ShiftLeft');
      if(s.attack!==undefined){g.player.setStyle(s.attack===14?'POWER':'BALANCED');g.player.beginAttack(s.attack);}
      document.querySelector('#message').style.display='none';
    },scenario);
    let previousSerial=0,maxFootError=0;const samples=[];
    for(let frame=0;frame<scenario.frames;frame++){
      const sample=await page.evaluate(({scenario,frame})=>{
        const g=window.__asterion;
        for(let i=0;i<5;i++){if(scenario.combo&&g.player.state==='attack'&&g.player.time>.15&&g.player.combo<2)g.player.attack();g.step(1/120);}
        g.debug.view(scenario.view);const p=g.player.pos;
        if(scenario.view==='side')g.camera.position.set(p.x+3.4,p.y+1.65,p.z+.55);
        else g.camera.position.set(p.x+.3,p.y+1.7,p.z+(scenario.view==='rear'?-3.6:3.6));
        g.camera.lookAt(p.x,p.y+1,p.z);g.render();
        return {frame,feet:['Left','Right'].map(side=>g.player.bonePos(side+'Foot').toArray()),locked:[...g.player.footLocked],footError:[...g.player.footError],serial:g.player.attackSerial,combo:g.player.combo,phase:g.player.phase};
      },{scenario,frame});
      const image=await page.screenshot({type:'jpeg',quality:88});if(!encoder.stdin.write(image))await once(encoder.stdin,'drain');
      if(frame%Math.floor(scenario.frames/8)===0){const file=`${scenario.name}-${String(frame).padStart(3,'0')}.jpg`;writeFileSync(`${output}/${file}`,image);samples.push({...sample,file});}
      previousSerial=Math.max(previousSerial,sample.serial);
      maxFootError=Math.max(maxFootError,...sample.footError);
    }
    if(scenario.combo)assert.equal(previousSerial,3);
    report.scenes.push({name:scenario.name,maxFootError,samples});assert.ok(maxFootError<.005,`${scenario.name}: ankle error ${maxFootError}`);console.log(`Captured ${scenario.name}`);
  }
  encoder.stdin.end();assert.equal((await encoded)[0],0);assert.equal(report.errors.length,0);
}finally{encoder?.stdin.destroy();encoder?.kill();await browser.close();writeFileSync(`${output}/browser-motion.json`,JSON.stringify(report,null,2));}
