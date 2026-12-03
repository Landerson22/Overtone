// Steady reference tones (like Overtone's Play tone) through a small speaker in a room:
// no deep bass, some reverb, background noise. Writes speaker.wav and prints the truth table.
const C=require('../src/core.js');const fs=require('fs');const sr=48000;
C.setPianoSize('console');const B=C.buildB({},[24]);const cur=C.computeCurve(B,{});
const seq=[49,52,40,61,28,45,57,33];const offs=[60,-70,30,-45,75,-55,48,-62];const dur=3.0,gap=0.4;
const total=Math.round(sr*(dur+gap)*seq.length);let s=new Float64Array(total);
seq.forEach((k,j)=>{const f1=C.etFreq(k,440)*Math.pow(2,(cur[k]+offs[j])/1200);const o=Math.round(j*(dur+gap)*sr);
  for(let n=1;n<=6;n++){const f=f1*C.partialRatio(B[k],n);if(f>sr*0.45)break;const a=0.18/n;
    for(let i=0;i<sr*dur;i++){const env=Math.min(1,i/(0.03*sr))*Math.min(1,(sr*dur-i)/(0.03*sr));s[o+i]+=a*env*Math.sin(2*Math.PI*f*i/sr);}}});
// small speaker: 2nd-order high-pass at 180 Hz, gentle low-pass at 9 kHz
function biquad(x,b0,b1,b2,a1,a2){const y=new Float64Array(x.length);let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const v=b0*x[i]+b1*x1+b2*x2-a1*y1-a2*y2;x2=x1;x1=x[i];y2=y1;y1=v;y[i]=v;}return y;}
function hp(x,fc){const w=2*Math.PI*fc/sr,al=Math.sin(w)/(2*0.707),c=Math.cos(w),a0=1+al;return biquad(x,(1+c)/2/a0,-(1+c)/a0,(1+c)/2/a0,-2*c/a0,(1-al)/a0);}
function lp(x,fc){const w=2*Math.PI*fc/sr,al=Math.sin(w)/(2*0.707),c=Math.cos(w),a0=1+al;return biquad(x,(1-c)/2/a0,(1-c)/a0,(1-c)/2/a0,-2*c/a0,(1-al)/a0);}
s=lp(hp(hp(s,180),180),9000);
// room: a few early reflections + decaying tail
const out=new Float64Array(total);const taps=[[0,1],[0.011,0.35],[0.023,0.25],[0.037,0.2],[0.061,0.12]];
for(const [d,g] of taps){const o=Math.round(d*sr);for(let i=o;i<total;i++)out[i]+=g*s[i-o];}
for(let i=Math.round(0.08*sr);i<total;i++)out[i]+=0.45*out[i-Math.round(0.08*sr)]*0.5;
for(let i=0;i<total;i++)out[i]+=0.003*(Math.random()-0.5);
const N=total,b=Buffer.alloc(44+N*2);b.write('RIFF',0);b.writeUInt32LE(36+N*2,4);b.write('WAVE',8);b.write('fmt ',12);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(N*2,40);
let pk=0;for(const v of out)pk=Math.max(pk,Math.abs(v));for(let i=0;i<N;i++)b.writeInt16LE(Math.round(out[i]/pk*0.6*32767),44+i*2);
fs.writeFileSync(__dirname+'/../speaker_off.wav',b);
console.log(JSON.stringify(seq.map((k,j)=>C.keyName(k)+(offs[j]>0?"+":"")+offs[j])));
