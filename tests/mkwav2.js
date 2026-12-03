const C=require('./core.js');const fs=require('fs');const sr=48000;
const B=C.buildB({});const cur=C.computeCurve(B,{});
const segs=[{k:49,offs:[2],dur:5},{k:49,offs:[2,4],dur:5},{k:76,offs:[3],dur:4,strike:0.8},{k:28,offs:[-4],dur:4}];
const tot=segs.reduce((a,s)=>a+s.dur,0);const s=new Float32Array(sr*tot);let p0=0;
for(const g of segs){const f1=C.etFreq(g.k,440)*Math.pow(2,cur[g.k]/1200);const Bv=B[g.k]*1.15;
 const iv=g.strike||g.dur;
 for(let t0=0;t0<g.dur-0.01;t0+=iv){const L=Math.round(sr*Math.min(iv,g.dur-t0));
  for(const off of g.offs)for(let n=1;n<=12;n++){const f=f1*Math.pow(2,off/1200)*C.partialRatio(Bv,n);if(f>9000)break;const a=0.2/n;const ph=Math.random()*6;
   for(let i=0;i<L;i++)s[p0+Math.round(t0*sr)+i]+=a*Math.sin(2*Math.PI*f*i/sr+ph)*Math.exp(-i/sr*(g.k>70?3:0.6));}}
 p0+=g.dur*sr;}
for(let i=0;i<s.length;i++)s[i]+=0.002*(Math.random()-.5);
const N=s.length,b=Buffer.alloc(44+N*2);b.write('RIFF',0);b.writeUInt32LE(36+N*2,4);b.write('WAVE',8);b.write('fmt ',12);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(N*2,40);
for(let i=0;i<N;i++)b.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(s[i]*32767))),44+i*2);fs.writeFileSync('test2.wav',b);
// expected beat at P3 of A4 unison 2c apart
const f3=C.etFreq(49,440)*C.partialRatio(B[49]*1.15,3);console.log('expected beats P2',(f3*2/3*(Math.pow(2,2/1200)-1)).toFixed(2),'P3',(f3*(Math.pow(2,2/1200)-1)).toFixed(2));
