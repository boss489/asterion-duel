import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import ts from 'typescript';
import {Scene} from 'three';
import {Fighter} from '../src/fighter.ts';
import {loadRig} from './rig-fixture.ts';
const rig=await loadRig();
// Execute the real entry point's mouse bindings without WebGL or a DOM emulator.
const source=readFileSync(new URL('../src/main.ts',import.meta.url),'utf8'),ast=ts.createSourceFile('main.ts',source,ts.ScriptTarget.Latest,true);
const registrations:string[]=[];
function visit(node:ts.Node){if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&node.expression.name.text==='addEventListener'&&ts.isStringLiteral(node.arguments[0])&&['mousedown','mouseup'].includes(node.arguments[0].text))registrations.push(node.getText(ast));ts.forEachChild(node,visit);}visit(ast);
function controls(player:Fighter){return new Function('player',`
 const listeners={},stats={swings:0};let playing=true,mouseGuard=false,mouseAttack=false,debug;
 const addEventListener=(name,fn)=>listeners[name]=fn;const canvas={addEventListener,requestPointerLock:()=>Promise.resolve()},window={addEventListener},document={pointerLockElement:canvas};
 const attackInput=()=>({});const action=()=>player.attack();
 ${registrations.join(';')};
 return {down:button=>listeners.mousedown({button}),up:button=>listeners.mouseup({button}),stats,guard:()=>mouseGuard};
`)(player);}
test('actual LMB handlers release quick and charged attacks and queue combo presses',()=>{
 const f=new Fighter(rig,false,new Scene());f.reset(0,0,0);const c=controls(f);c.down(0);assert.equal(f.state,'charge');f.tick(.05);c.up(0);assert.equal(f.state,'attack');assert.equal(f.attackIndex,0);assert.equal(c.stats.swings,1);
 c.down(0);assert.equal(f.queued,true);c.up(0);f.reset(0,0,0);c.down(0);f.tick(.6);c.up(0);assert.equal(f.attackIndex,15);
});
test('RMB release ends held guard without consuming an unrelated left release',()=>{
 const f=new Fighter(rig,false,new Scene());f.reset(0,0,0);const c=controls(f);c.down(2);f.guard(c.guard());assert.equal(f.state,'guard');c.up(2);assert.equal(f.state,'idle');assert.equal(c.guard(),false);
});
test('LMB press starts a parry counter while RMB stays held, and release does not attack twice',()=>{
 const f=new Fighter(rig,false,new Scene());f.reset(0,0,0);const c=controls(f);
 c.down(2);f.guard(c.guard());f.riposte=.75;c.down(0);
 assert.equal(f.state,'attack');assert.equal(f.spec.id,'riposte');const serial=f.attackSerial;
 for(let i=0;i<12;i++){f.tick(1/120);f.guard(c.guard());}
 assert.equal(f.state,'attack');assert.equal(c.guard(),true);c.up(0);
 assert.equal(f.attackSerial,serial);assert.equal(f.queued,false);
 c.up(2);f.reset(0,0,0);f.riposte=.01;f.tick(.02);c.down(0);
 assert.equal(f.state,'charge','expired counter window must retain ordinary click/hold charging');
});
