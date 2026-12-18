import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Vector3 as V} from 'three';
import {closestSegments,sweptContact,activeAttack,ATTACKS,attackDuration} from '../src/collision.ts';
const segment=(a:number[],b:number[])=>({a:new V(...a),b:new V(...b)});
test('a fast blade crosses a body even when both endpoint frames miss',()=>{
  const before=segment([-2,1,0],[-2,1,1]),after=segment([2,1,0],[2,1,1]);
  const body=segment([0,.5,.5],[0,1.5,.5]);
  assert.ok(closestSegments(before,body).distance>1);
  assert.ok(closestSegments(after,body).distance>1);
  assert.ok(sweptContact(before,after,body,body,.2));
});
test('a moving defender crosses a stationary blade',()=>{
  const blade=segment([0,1,0],[0,1,1]);
  assert.ok(sweptContact(blade,blade,segment([-2,.5,.5],[-2,1.5,.5]),segment([2,.5,.5],[2,1.5,.5]),.2));
});
test('nearby targets outside the actual blade path are not hit',()=>{
  const before=segment([-1,1,0],[-1,1,1]),after=segment([1,1,0],[1,1,1]),body=segment([0,.5,2],[0,1.5,2]);
  assert.equal(sweptContact(before,after,body,body,.25),null);
});
test('blade-to-blade intersections and parallel noncontacts',()=>{
  assert.equal(closestSegments(segment([-1,1,0],[1,1,0]),segment([0,0,0],[0,2,0])).distance,0);
  assert.equal(closestSegments(segment([-1,1,0],[1,1,0]),segment([-1,2,0],[1,2,0])).distance,1);
});
test('zero length segments remain finite',()=>{
  assert.equal(closestSegments(segment([0,0,0],[0,0,0]),segment([1,0,0],[1,0,0])).distance,1);
  assert.equal(closestSegments(segment([0,0,0],[0,0,0]),segment([-1,0,0],[1,0,0])).distance,0);
});
test('windup and recovery cannot damage, all 24 attacks have active windows',()=>{
  ATTACKS.forEach((a,i)=>{assert.equal(activeAttack(a.windup-.001,i),false);assert.equal(activeAttack(a.windup+a.active/2,i),true);assert.equal(activeAttack(a.windup+a.active+.001,i),false);assert.ok(attackDuration(i)>a.windup+a.active);});
});
