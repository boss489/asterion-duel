import { Vector3 } from 'three';

export class Sound {
  context?:AudioContext; master?:GainNode; ambience?:GainNode; noise?:AudioBuffer;
  async start(){
    if(this.context){await this.context.resume();return;}
    const c=this.context=new AudioContext();this.master=c.createGain();this.master.gain.value=.38;this.master.connect(c.destination);
    this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    this.ambience=c.createGain();this.ambience.gain.value=.045;this.ambience.connect(this.master);
    for(const hz of [48,72,109]){const o=c.createOscillator();o.type='sine';o.frequency.value=hz;o.connect(this.ambience);o.start();}
    this.play('ignite',new Vector3());
  }
  pause(){void this.context?.suspend();}
  listener(position:Vector3,forward:Vector3){
    const c=this.context;if(!c)return;const l=c.listener,t=c.currentTime;
    l.positionX.setValueAtTime(position.x,t);l.positionY.setValueAtTime(position.y,t);l.positionZ.setValueAtTime(position.z,t);
    l.forwardX.setValueAtTime(forward.x,t);l.forwardY.setValueAtTime(forward.y,t);l.forwardZ.setValueAtTime(forward.z,t);l.upX.value=0;l.upY.value=1;l.upZ.value=0;
  }
  play(kind:'swing'|'hit'|'clash'|'parry'|'step'|'dodge'|'ignite'|'land'|'force',p:Vector3,strength=1){
    const c=this.context;if(!c||c.state!=='running'||!this.master)return;
    const t=c.currentTime,pan=c.createPanner();pan.panningModel='HRTF';pan.distanceModel='inverse';pan.refDistance=3;pan.maxDistance=40;pan.rolloffFactor=.65;
    pan.positionX.value=p.x;pan.positionY.value=p.y;pan.positionZ.value=p.z;pan.connect(this.master);
    const duration=kind==='force'?.38:kind==='parry'?.42:kind==='ignite'?.65:kind==='swing'?.22:kind==='step'?.07:.20;
    const gain=c.createGain();gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime((kind==='step'?.12:kind==='parry'?.5:.3)*Math.max(.25,strength),t+.006);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);gain.connect(pan);
    const noise=c.createBufferSource();noise.buffer=this.noise!;const filter=c.createBiquadFilter();filter.type='bandpass';filter.frequency.value=kind==='step'?800:kind==='swing'?1000+strength*600:3400;filter.Q.value=kind==='clash'?6:.65;noise.connect(filter);filter.connect(gain);noise.start(t);noise.stop(t+duration);
    const o=c.createOscillator();o.type=kind==='swing'?'sine':'triangle';const base=kind==='force'?220:kind==='parry'?1450:kind==='clash'?480:kind==='step'?95:kind==='ignite'?65:kind==='hit'?110:180;
    o.frequency.setValueAtTime(base,t);o.frequency.exponentialRampToValueAtTime(kind==='force'?880:kind==='ignite'?240:base*.3,t+duration);const og=c.createGain();og.gain.value=kind==='step'?.2:.4;o.connect(og);og.connect(gain);o.start(t);o.stop(t+duration);
    // One damped reflection gives metal impacts room scale without a long wash of reverb.
    if(kind==='parry'||kind==='clash'||kind==='hit'){const delay=c.createDelay(.3),feedback=c.createGain();delay.delayTime.value=.11;feedback.gain.value=.18;gain.connect(delay);delay.connect(feedback);feedback.connect(pan);setTimeout(()=>{delay.disconnect();feedback.disconnect();},800);}
    o.onended=()=>{o.disconnect();og.disconnect();noise.disconnect();filter.disconnect();setTimeout(()=>{gain.disconnect();pan.disconnect();},200);};
  }
}
