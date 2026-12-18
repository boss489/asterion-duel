import {Vector3} from 'three';
import RAPIER from '@dimforge/rapier3d-compat';

export function constrainCamera(world:RAPIER.World,target:Vector3,position:Vector3){
  const direction=position.clone().sub(target),distance=direction.length();
  if(distance<.001)return false;
  direction.normalize();
  const hit=world.castShape(target,{x:0,y:0,z:0,w:1},direction,new RAPIER.Ball(.23),0,distance,true,RAPIER.QueryFilterFlags.ONLY_FIXED);
  if(hit){position.copy(target).addScaledVector(direction,Math.max(0,hit.time_of_impact-.08));return true;}
  return false;
}
