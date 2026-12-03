const C=require('./core.js');const sr=48000;
for(const [k,dc] of [[49,0.5],[49,1.5],[49,3],[40,2],[61,1],[49,0]]){
 const f1=C.etFreq(k,440),B=0.0008,N=sr*3,s=new Float32Array(N);
 for(const off of [0,dc])for(let n=1;n<=8;n++){const f=f1*Math.pow(2,off/1200)*C.partialRatio(B,n);const ph=Math.random()*6;for(let i=0;i<N;i++)s[i]+=0.3/n*Math.sin(2*Math.PI*f*i/sr+ph)*Math.exp(-i/sr*0.7);}
 for(let i=0;i<N;i++)s[i]+=0.003*(Math.random()-.5);
 for(const n of [2,3]){const f=f1*C.partialRatio(B,n);const t=Date.now();const r=C.beatAnalysis(s,sr,f);
 const exp=f*(Math.pow(2,dc/1200)-1);console.log(C.keyName(k),'dc',dc,'P'+n,'expected',exp.toFixed(2),'got',r&&r.beat.toFixed(2),'depth',r&&r.depth.toFixed(1),'corr',r&&r.corr.toFixed(2),Date.now()-t,'ms');}
}
