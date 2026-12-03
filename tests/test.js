const C=require('./core.js');
const B=C.buildB({});
const x=C.computeCurve(B,{});
for(const k of [1,4,13,16,25,28,37,40,49,52,61,64,73,76,85,88])console.log(C.keyName(k),B[k].toExponential(2),x[k].toFixed(1));
// synthetic tone
function tone(k,offC,sr,N,Bv,noise){const f1=C.etFreq(k,440)*Math.pow(2,offC/1200);const s=new Float32Array(N);
 for(let n=1;n<=20;n++){const f=f1*C.partialRatio(Bv,n);if(f>sr*0.45)break;const amp=(k<20&&n==1)?0.05:1/n;const ph=Math.random()*6.28;
  for(let i=0;i<N;i++)s[i]+=amp*Math.sin(2*Math.PI*f*i/sr+ph)*Math.exp(-i/sr*1.5);}
 for(let i=0;i<N;i++)s[i]+=noise*(Math.random()-0.5);return s;}
const sr=48000;
let errs=[];
for(const k of [1,5,13,20,28,37,49,52,61,70,76,82,85,88]){
 const off=(Math.random()-0.5)*40, Bv=B[k]*1.3;
 const N=k<20?32768:k<45?16384:8192;
 const sig=tone(k,off,sr,32768,Bv,0.01);
 let t=Date.now();const S=C.spectrum(sig,N,sr,4);const tf=Date.now()-t;
 const f1t=C.etFreq(k,440);
 const m=C.measureNote(S,f1t,Bv);
 const mb=C.measureB(S,f1t,B[k]);
 const S2=C.spectrum(sig,16384,sr,2);
 const tF=[];for(let j=1;j<=88;j++)tF[j]=C.etFreq(j,440);
 const d=C.detectKey(S2,tF,B,0);
 console.log(C.keyName(k),'off',off.toFixed(2),'meas',m&&m.cents.toFixed(2),'parts',m&&m.partials.length,'B',Bv.toExponential(2),'Bm',mb&&mb.B.toExponential(2),mb&&mb.found.length,'det',d&&C.keyName(d.k),d&&d.margin.toFixed(0),'fft ms',tf);
}
