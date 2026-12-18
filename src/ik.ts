import {Bone,Quaternion,Vector3} from 'three';

// Scratch belongs to each solver: no temporary vectors in the 120 Hz limb pass.
export class TwoBoneIK {
  private shoulder=new Vector3();private elbow=new Vector3();private wrist=new Vector3();
  private direction=new Vector3();private pole=new Vector3();private solved=new Vector3();private goal=new Vector3();private from=new Vector3();private to=new Vector3();
  private delta=new Quaternion();private world=new Quaternion();private parent=new Quaternion();
  rotate(bone:Bone,from:Vector3,to:Vector3){
    if(from.lengthSq()<1e-10||to.lengthSq()<1e-10)return;
    this.delta.setFromUnitVectors(from.normalize(),to.normalize());bone.getWorldQuaternion(this.world);bone.parent!.getWorldQuaternion(this.parent).invert();
    bone.quaternion.copy(this.parent.multiply(this.delta.multiply(this.world)));bone.updateWorldMatrix(false,true);
  }
  solve(upper:Bone,lower:Bone,end:Bone,target:Vector3,pole:Vector3){
    upper.getWorldPosition(this.shoulder);lower.getWorldPosition(this.elbow);end.getWorldPosition(this.wrist);
    const a=this.shoulder.distanceTo(this.elbow),b=this.elbow.distanceTo(this.wrist);
    this.direction.subVectors(target,this.shoulder);const length=Math.max(Math.abs(a-b)+.0001,Math.min(a+b-.0001,this.direction.length()));this.direction.normalize();
    this.goal.copy(this.shoulder).addScaledVector(this.direction,length);
    this.pole.subVectors(pole,this.shoulder).addScaledVector(this.direction,-this.pole.dot(this.direction));
    if(this.pole.lengthSq()<1e-8)this.pole.set(0,0,1).addScaledVector(this.direction,-this.direction.z);this.pole.normalize();
    const along=(a*a-b*b+length*length)/(2*length),height=Math.sqrt(Math.max(0,a*a-along*along));
    this.solved.copy(this.shoulder).addScaledVector(this.direction,along).addScaledVector(this.pole,height);
    this.rotate(upper,this.from.subVectors(this.elbow,this.shoulder),this.to.subVectors(this.solved,this.shoulder));
    lower.getWorldPosition(this.elbow);end.getWorldPosition(this.wrist);
    this.rotate(lower,this.from.subVectors(this.wrist,this.elbow),this.to.subVectors(this.goal,this.elbow));
  }
}
