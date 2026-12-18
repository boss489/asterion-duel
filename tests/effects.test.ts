import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Scene,Vector3} from 'three';
import {Effects} from '../src/effects.ts';
test('spark bursts reuse their pool and expire without unbounded history',()=>{
 const fx=new Effects(new Scene()),pool=fx.particles.slice();for(let i=0;i<200;i++)fx.burst(new Vector3(0,1,0),'parry',new Vector3(1,0,0));
 assert.equal(fx.particles.length,800);for(let i=0;i<800;i++)assert.equal(fx.particles[i],pool[i]);
 for(let i=0;i<100;i++)fx.update(1/60,[]);assert.equal(fx.geometry.drawRange.count,0);assert.ok(fx.positions.every(Number.isFinite));fx.clear();assert.equal(fx.flash.intensity,0);
});
