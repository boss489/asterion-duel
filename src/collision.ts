import {Vector3} from 'three';
export interface Segment {a:Vector3;b:Vector3}
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const d1=new Vector3(),d2=new Vector3(),r=new Vector3(),x=new Vector3(),y=new Vector3(),point=new Vector3();
const blade={a:new Vector3(),b:new Vector3()},body={a:new Vector3(),b:new Vector3()};
function distance(p:Segment,q:Segment){
  d1.subVectors(p.b,p.a);d2.subVectors(q.b,q.a);r.subVectors(p.a,q.a);
  const a=d1.dot(d1),e=d2.dot(d2),f=d2.dot(r);let s=0,t=0;
  if(a<1e-10&&e<1e-10){point.copy(p.a).add(q.a).multiplyScalar(.5);return p.a.distanceTo(q.a);}
  if(a<1e-10)t=clamp(f/e);else{
    const c=d1.dot(r);if(e<1e-10)s=clamp(-c/a);else{
      const b=d1.dot(d2),denom=a*e-b*b;s=denom>1e-10?clamp((b*f-c*e)/denom):0;t=(b*s+f)/e;
      if(t<0){t=0;s=clamp(-c/a);}else if(t>1){t=1;s=clamp((b-c)/a);}
    }
  }
  x.copy(p.a).addScaledVector(d1,s);y.copy(q.a).addScaledVector(d2,t);point.copy(x).add(y).multiplyScalar(.5);return x.distanceTo(y);
}
export function closestSegments(p:Segment,q:Segment){const value=distance(p,q);return {distance:value,point:point.clone()};}
export function sweptContact(previous:Segment,current:Segment,targetPrevious:Segment,target:Segment,radius:number):Vector3|null {
  const travel=Math.max(previous.a.distanceTo(current.a),previous.b.distanceTo(current.b))+Math.max(targetPrevious.a.distanceTo(target.a),targetPrevious.b.distanceTo(target.b));
  const steps=Math.max(1,Math.ceil(travel/Math.max(.01,radius*.45)));
  for(let i=0;i<=steps;i++){
    const t=i/steps;blade.a.lerpVectors(previous.a,current.a,t);blade.b.lerpVectors(previous.b,current.b,t);body.a.lerpVectors(targetPrevious.a,target.a,t);body.b.lerpVectors(targetPrevious.b,target.b,t);
    if(distance(blade,body)<=radius)return point.clone();
  }
  return null;
}
export {ATTACKS,activeAttack,attackDuration} from './moves.ts';
