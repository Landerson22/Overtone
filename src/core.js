// ===== Overtone core: DSP, inharmonicity, tuning curve =====
const NOTE_NAMES = ['A','A♯','B','C','C♯','D','D♯','E','F','F♯','G','G♯'];
const PC_NAMES = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
function keyName(k){const i=(k-1)%12;const oct=Math.floor((k+8)/12);return NOTE_NAMES[i]+oct;}
function keyPc(k){return (k+8)%12;} // 0=C
function etFreq(k,a4){return a4*Math.pow(2,(k-49)/12);}
const log2=Math.log2;
function cents(f,ref){return 1200*log2(f/ref);}

// ---- FFT (radix-2, in place) ----
const _fftCache={};
function fftTables(n){
  if(_fftCache[n])return _fftCache[n];
  const rev=new Uint32Array(n);let bits=Math.round(log2(n));
  for(let i=0;i<n;i++){let r=0,x=i;for(let b=0;b<bits;b++){r=(r<<1)|(x&1);x>>=1;}rev[i]=r;}
  const cos=new Float64Array(n/2),sin=new Float64Array(n/2);
  for(let i=0;i<n/2;i++){cos[i]=Math.cos(2*Math.PI*i/n);sin[i]=-Math.sin(2*Math.PI*i/n);}
  return _fftCache[n]={rev,cos,sin};
}
function fft(re,im){
  const n=re.length,{rev,cos,sin}=fftTables(n);
  for(let i=0;i<n;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
  for(let size=2;size<=n;size<<=1){
    const half=size>>1,step=n/size;
    for(let i=0;i<n;i+=size){
      for(let j=0,k=0;j<half;j++,k+=step){
        const a=i+j,b=a+half;
        const tr=re[b]*cos[k]-im[b]*sin[k],ti=re[b]*sin[k]+im[b]*cos[k];
        re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti;
      }
    }
  }
}
const _bufs={};
// Returns {db: Float32Array (M/2), binHz, floor, max}
function spectrum(samples,N,sr,pad){
  pad=pad||4;const M=N*pad;
  if(!_bufs[M])_bufs[M]={re:new Float64Array(M),im:new Float64Array(M)};
  const {re,im}=_bufs[M];re.fill(0);im.fill(0);
  const off=samples.length-N;
  let mean=0;for(let i=0;i<N;i++)mean+=samples[off+i];mean/=N;
  for(let i=0;i<N;i++){const w=0.5-0.5*Math.cos(2*Math.PI*i/(N-1));re[i]=(samples[off+i]-mean)*w;}
  fft(re,im);
  const H=M/2,db=new Float32Array(H);let max=-300;
  const norm=4/(N*N);
  for(let i=0;i<H;i++){const p=(re[i]*re[i]+im[i]*im[i])*norm;const d=10*Math.log10(p+1e-20);db[i]=d;if(i>2&&d>max)max=d;}
  const binHz=sr/M;
  // noise floor: median of bins between 30 Hz and 6 kHz (sampled)
  const lo=Math.max(1,Math.floor(30/binHz)),hi=Math.min(H-1,Math.floor(6000/binHz));
  const stride=Math.max(1,Math.floor((hi-lo)/3000));const arr=[];
  for(let i=lo;i<hi;i+=stride)arr.push(db[i]);arr.sort((a,b)=>a-b);
  const floor=arr.length?arr[Math.floor(arr.length*0.5)]:-120;
  return {db,binHz,floor,max,sr,N};
}
// parabolic-interpolated peak in [fLo,fHi]; must be a true local max
function findPeak(S,fLo,fHi){
  const {db,binHz}=S;let a=Math.max(2,Math.ceil(fLo/binHz)),b=Math.min(db.length-3,Math.floor(fHi/binHz));
  if(b<=a)return null;let j=-1,m=-1e9;
  for(let i=a;i<=b;i++){if(db[i]>m&&db[i]>=db[i-1]&&db[i]>=db[i+1]){m=db[i];j=i;}}
  if(j<0)return null;
  const y0=db[j-1],y1=db[j],y2=db[j+1];const den=y0-2*y1+y2;const p=den<0?0.5*(y0-y2)/den:0;
  return {f:(j+p)*binHz,db:y1-0.25*(y0-y2)*p};
}
function maxIn(S,fLo,fHi){const {db,binHz}=S;let a=Math.max(1,Math.ceil(fLo/binHz)),b=Math.min(db.length-1,Math.floor(fHi/binHz));let m=-300;for(let i=a;i<=b;i++)if(db[i]>m)m=db[i];return m;}

// ---- inharmonicity model ----
// Typical inharmonicity by piano size (log10 B at A0, the tenor minimum, A4 and C8).
// Smaller pianos have shorter, stiffer strings, so B is higher, most of all in the bass.
const PIANO_SIZES={
  spinet:{name:'Spinet (under 40")',a0:-2.7,min:-3.5,mk:22,a4:-2.8,c8:-1.5,brk:22,plain:25,struts:[64],grand:false},
  console:{name:'Console (40–44")',a0:-2.95,min:-3.7,mk:23,a4:-2.95,c8:-1.6,brk:24,plain:27,struts:[64],grand:false},
  studio:{name:'Studio upright (45–48")',a0:-3.1,min:-3.85,mk:25,a4:-3.05,c8:-1.7,brk:26,plain:29,struts:[64],grand:false},
  upright:{name:'Full upright (49" +)',a0:-3.25,min:-3.95,mk:26,a4:-3.15,c8:-1.75,brk:28,plain:30,struts:[64],grand:false},
  babygrand:{name:'Baby grand (under 5\'6")',a0:-3.1,min:-3.9,mk:24,a4:-3.1,c8:-1.7,brk:23,plain:26,struts:[47,62,74],grand:true},
  grand:{name:'Grand (5\'6"–7\')',a0:-3.3,min:-4.1,mk:27,a4:-3.3,c8:-1.8,brk:27,plain:30,struts:[47,62,74],grand:true},
  concert:{name:'Concert grand (over 7\')',a0:-3.4,min:-4.3,mk:30,a4:-3.4,c8:-1.8,brk:30,plain:33,struts:[47,62,74],grand:true},
};
let _size='console';
function setPianoSize(s){if(PIANO_SIZES[s])_size=s;}
function defaultLogB(k,size){
  const p=PIANO_SIZES[size||_size]||PIANO_SIZES.console;
  if(k<=p.mk)return p.a0+(p.min-p.a0)*(k-1)/(p.mk-1);
  if(k<=49)return p.min+(p.a4-p.min)*(k-p.mk)/(49-p.mk);
  return p.a4+(p.c8-p.a4)*(k-49)/39;
}
// breaks: keys where a new string section starts (bass-bridge break, wound→plain). B is not
// interpolated across a break: each section uses only its own measurements when it has any.
function interpCorr(keys,c,k){
  if(!keys.length)return 0;
  if(k<=keys[0])return c(keys[0]);if(k>=keys[keys.length-1])return c(keys[keys.length-1]);
  for(let i=0;i<keys.length-1;i++){const a=keys[i],b=keys[i+1];if(k>=a&&k<=b){const t=(k-a)/(b-a);return c(a)*(1-t)+c(b)*t;}}
  return 0;
}
// A reading is only believable within ~5x of what a piano this size can have (physically).
function plausibleB(k,B){if(!(B>0))return false;const d=Math.log10(B)-defaultLogB(k);return d>-0.7&&d<0.7;}
// Robust straight-line fit of (key, correction) with one round of outlier removal.
function robustLine(pts){
  const fit=P=>{const n=P.length;if(n===1)return {a:P[0][1],b:0};let sx=0,sy=0,sxx=0,sxy=0;for(const [x,y] of P){sx+=x;sy+=y;sxx+=x*x;sxy+=x*y;}
    const d=n*sxx-sx*sx;if(Math.abs(d)<1e-9)return {a:sy/n,b:0};const b=(n*sxy-sx*sy)/d;return {a:(sy-b*sx)/n,b};};
  let f=fit(pts);
  if(pts.length>=4){const keep=pts.filter(([x,y])=>Math.abs(y-(f.a+f.b*x))<0.25);if(keep.length>=2&&keep.length<pts.length)f=fit(keep);}
  return f;
}
// Stiffness for all 88 keys: the size's typical profile, corrected by a smooth line through the
// believable measurements of each string section. Never blended across a break, never jagged.
function buildB(measured,breaks){
  const all=Object.keys(measured||{}).map(Number).filter(k=>plausibleB(k,measured[k])).sort((a,b)=>a-b);
  const pt=k=>[k,Math.log10(measured[k])-defaultLogB(k)];
  const br=[1,...(breaks||[]).filter(b=>b>1&&b<=88).sort((a,b)=>a-b),89];
  const ys=all.map(k=>pt(k)[1]).sort((a,b)=>a-b),gmed=ys.length?ys[Math.floor(ys.length/2)]:0; // typical correction across the piano
  const B=new Float64Array(89);
  for(let s=0;s<br.length-1;s++){
    const inSec=all.filter(x=>x>=br[s]&&x<br[s+1]);let f=inSec.length?robustLine(inSec.map(pt)):null;
    // trust grows with the number of agreeing measurements; a lone or noisy reading only nudges the curve
    if(f){const n=inSec.length,res=inSec.map(pt).map(([x,y])=>y-(f.a+f.b*x));const sd=Math.sqrt(res.reduce((s2,v)=>s2+v*v,0)/n);
      const w=n/(n+1.5)*(sd>0.2?0.4:1);f={a:f.a*w,b:Math.max(-0.02,Math.min(0.02,f.b))*w};}
    for(let k=br[s];k<br[s+1]&&k<=88;k++){
      let corr=0;
      if(f){const lo=inSec[0],hi=inSec[inSec.length-1];const kk=Math.max(lo-6,Math.min(hi+6,k));corr=f.a+f.b*kk;} // don't extrapolate a slope far
      // no data in this section: keep the typical profile for this size (wound bass and plain treble strings differ too much to borrow)
      corr=Math.max(-0.45,Math.min(0.45,corr));
      B[k]=Math.pow(10,defaultLogB(k)+corr);
    }
  }
  return B;
}
// measured keys whose value disagrees with their section neighbours (likely a bad reading)
function outliers(measured,breaks){
  const keys=Object.keys(measured).map(Number).sort((a,b)=>a-b),out=keys.filter(k=>!plausibleB(k,measured[k]));
  const br=[1,...(breaks||[]).sort((a,b)=>a-b),89];const sec=k=>{let s=0;while(k>=br[s+1])s++;return s;};
  const cr=k=>Math.log10(measured[k])-defaultLogB(k);
  for(const k of keys){if(out.includes(k))continue;
    let nb=keys.filter(x=>x!==k&&sec(x)===sec(k)&&!out.includes(x));if(nb.length<2)continue;
    nb=nb.sort((a,b)=>Math.abs(a-k)-Math.abs(b-k)).slice(0,4).map(cr).sort((a,b)=>a-b);
    const med=nb.length%2?nb[(nb.length-1)/2]:(nb[nb.length/2-1]+nb[nb.length/2])/2;
    if(Math.abs(cr(k)-med)>0.3)out.push(k);
  }
  return out;
}
function inh(B,n){return 600*log2((1+B*n*n)/(1+B));} // cents of partial n above n*f1
function partialRatio(B,n){return n*Math.sqrt((1+B*n*n)/(1+B));}


// ---- unison beat analysis ----
// samples: Float32Array (most recent last); f: partial frequency to watch.
// Returns {beat (Hz), depth (dB), env:[dB...], rate (env points per s)} or null
function beatAnalysis(samples,sr,f,maxSec){
  const n=Math.min(samples.length,Math.floor(sr*(maxSec||2.7)));if(n<sr*0.9)return null;
  const off=samples.length-n,L=Math.round(sr*0.04),hop=Math.round(sr*0.01);
  const w=2*Math.cos(2*Math.PI*f/sr),env=[];
  const win=new Float32Array(L);for(let i=0;i<L;i++)win[i]=0.5-0.5*Math.cos(2*Math.PI*i/(L-1));
  for(let s=off;s+L<=samples.length;s+=hop){let q1=0,q2=0;for(let i=0;i<L;i++){const q0=w*q1-q2+samples[s+i]*win[i];q2=q1;q1=q0;}
    const p=q1*q1+q2*q2-w*q1*q2;env.push(10*Math.log10(p+1e-20));}
  const m=env.length;if(m<80)return null;
  // detrend (decay) with a quadratic fit
  let S=[0,0,0,0,0],T=[0,0,0];for(let i=0;i<m;i++){const x=i/m;S[0]++;S[1]+=x;S[2]+=x*x;S[3]+=x*x*x;S[4]+=x*x*x*x;T[0]+=env[i];T[1]+=x*env[i];T[2]+=x*x*env[i];}
  const A=[[S[0],S[1],S[2]],[S[1],S[2],S[3]],[S[2],S[3],S[4]]];const co=solve(A,T);
  const d=env.map((v,i)=>{const x=i/m;return v-(co[0]+co[1]*x+co[2]*x*x);});
  let v0=0;for(const v of d)v0+=v*v;v0/=m;const depth=Math.sqrt(v0)*2.83; // ~peak-to-peak
  const rate=sr/hop;let best=0,bl=0;
  const lmin=Math.round(rate/8),lmax=Math.min(Math.floor(m*0.5),Math.round(rate*2.5));
  const r=l=>{let s=0;for(let i=0;i+l<m;i++)s+=d[i]*d[i+l];return s/((m-l)*v0+1e-9);};
  let prev=r(lmin-1),curr=r(lmin);
  for(let l=lmin;l<=lmax;l++){const next=r(l+1);if(curr>prev&&curr>=next&&curr>0.5){
      // parabolic refine
      const den=prev-2*curr+next,p=den<0?0.5*(prev-next)/den:0;best=curr;bl=l+p;break;}
    prev=curr;curr=next;}
  return {beat:bl?rate/bl:0,corr:best,depth,env:d,rate};
}

// ---- tuning curve optimisation ----
const INTERVALS=[
  {id:'oct21',g:'oct',s:12,a:2,b:1,w:1.0},{id:'oct42',g:'oct',s:12,a:4,b:2,w:1.0},{id:'oct63',g:'oct',s:12,a:6,b:3,w:0.5},
  {id:'dbl41',g:'dbl',s:24,a:4,b:1,w:0.6},{id:'trp81',g:'dbl',s:36,a:8,b:1,w:0.2},
  {id:'tw31',g:'tw',s:19,a:3,b:1,w:0.7},{id:'ni61',g:'tw',s:31,a:6,b:1,w:0.3},
  {id:'fi32',g:'fi',s:7,a:3,b:2,w:0.5},{id:'fo43',g:'fi',s:5,a:4,b:3,w:0.3},{id:'el83',g:'fi',s:17,a:8,b:3,w:0.15},
];
const DEFAULT_WEIGHTS={oct:1,dbl:1,tw:1,fi:1,beat:0.5};
function computeCurve(B,opts){
  opts=opts||{};const W=Object.assign({},DEFAULT_WEIGHTS,opts.weights||{});
  const a4=opts.a4||440,n=88;
  const A=[];for(let i=0;i<n;i++)A.push(new Float64Array(n));const r=new Float64Array(n);
  const add=(L,U,w,c)=>{ // minimise w*(x_L - x_U + c)^2
    const i=L-1,j=U-1;A[i][i]+=w;A[j][j]+=w;A[i][j]-=w;A[j][i]-=w;r[i]-=w*c;r[j]+=w*c;};
  for(const iv of INTERVALS){
    const gw=W[iv.g];if(!gw)continue;
    for(let L=1;L+iv.s<=88;L++){
      const U=L+iv.s,fc=iv.a*etFreq(L,a4);if(fc>6000)continue;
      const taper=fc<2500?1:Math.pow(1-(fc-2500)/3500,2);
      const w=iv.w*gw*Math.pow(fc/440,W.beat)*taper;
      add(L,U,w,inh(B[L],iv.a)-inh(B[U],iv.b));
    }
  }
  const lam=0.3; // smoothness
  for(let k=2;k<88;k++){const idx=[k-2,k-1,k],co=[1,-2,1];for(let p=0;p<3;p++)for(let q=0;q<3;q++)A[idx[p]][idx[q]]+=lam*co[p]*co[q];}
  A[48][48]+=1e7; // pin A4
  const x=solve(A,r);
  const out=new Float64Array(89);
  const xs=opts.extraTreble||0,xb=opts.extraBass||0;
  for(let k=1;k<=88;k++){
    let v=x[k-1];
    if(k>61)v+=xs*Math.pow((k-61)/27,2);
    if(k<28)v+=xb*Math.pow((28-k)/27,2);
    out[k]=v;
  }
  return out;
}
function solve(A,b){ // Gaussian elimination with partial pivoting
  const n=b.length,M=A.map(r=>Float64Array.from(r)),x=Float64Array.from(b);
  for(let c=0;c<n;c++){
    let p=c;for(let i=c+1;i<n;i++)if(Math.abs(M[i][c])>Math.abs(M[p][c]))p=i;
    if(p!==c){[M[p],M[c]]=[M[c],M[p]];[x[p],x[c]]=[x[c],x[p]];}
    const d=M[c][c];if(Math.abs(d)<1e-12)continue;
    for(let i=c+1;i<n;i++){const f=M[i][c]/d;if(!f)continue;for(let j=c;j<n;j++)M[i][j]-=f*M[c][j];x[i]-=f*x[c];}
  }
  for(let i=n-1;i>=0;i--){let s=x[i];for(let j=i+1;j<n;j++)s-=M[i][j]*x[j];x[i]=Math.abs(M[i][i])<1e-12?0:s/M[i][i];}
  return x;
}

// ---- how each interval will sound with the given targets ----
const DEV_TYPES=[{id:'oct42',name:'Octaves 4:2',s:12,a:4,b:2},{id:'oct21',name:'Octaves 2:1',s:12,a:2,b:1},{id:'oct63',name:'Octaves 6:3',s:12,a:6,b:3},
  {id:'tw31',name:'Twelfths 3:1',s:19,a:3,b:1},{id:'dbl41',name:'Double octaves 4:1',s:24,a:4,b:1},{id:'fi32',name:'Fifths 3:2',s:7,a:3,b:2},{id:'fo43',name:'Fourths 4:3',s:5,a:4,b:3}];
function deviations(tF1,B){ // returns {id:[{k,beats,cents}]} keyed by lower note
  const out={};
  for(const t of DEV_TYPES){const arr=[];
    for(let L=1;L+t.s<=88;L++){const U=L+t.s,fl=tF1[L]*partialRatio(B[L],t.a),fu=tF1[U]*partialRatio(B[U],t.b);
      if(fl>4500)break;arr.push({k:L,beats:fu-fl,cents:1200*log2(fu/fl)});}
    out[t.id]=arr;}
  return out;
}
// overpull profile: fraction of flatness to overpull, by section of the piano
// cfg: {type:'upright'|'grand', brk, struts:[keys], mid (percent)}
function overpullPct(k,cfg){
  const mid=cfg.mid,brk=cfg.brk||28,struts=(cfg.struts||[]).filter(s=>s>brk).sort((a,b)=>a-b);
  let p;
  if(k<brk)p=mid*0.6;                        // bass bridge
  else if(k<brk+5)p=mid*1.2;                 // low tenor: short, low-tension strings
  else p=mid;
  if(cfg.type==='grand'||(PIANO_SIZES[cfg.type]&&PIANO_SIZES[cfg.type].grand)){ // closer to linear across the treble
    if(k>=brk+5)p=mid*(0.95+0.35*Math.min(1,(k-brk-5)/40));
    for(const s of struts)if(k>=s)p+=mid*0.05;
  }else{ // uprights jump above the strut
    if(struts.length&&k>=struts[0])p=mid*1.3;
    for(const s of struts.slice(1))if(k>=s)p+=mid*0.05;
  }
  if(k>76)p*=1-0.35*(k-76)/12;               // taper the top octave
  return p;
}
// ---- temperaments (cents of each pitch class C..B above C) ----
function chain(fifth,from){ // chain of fifths starting at 'from' steps below C
  const pos=new Array(12);for(let s=-from;s<12-from;s++){const pc=((s*7)%12+12)%12;let c=s*fifth;c=((c%1200)+1200)%1200;pos[pc]=c;}return pos;}
const TEMPERAMENTS={
  equal:{name:'Equal temperament',c:[0,100,200,300,400,500,600,700,800,900,1000,1100]},
  werck3:{name:'Werckmeister III',c:[0,90.225,192.18,294.135,390.225,498.045,588.27,696.09,792.18,888.27,996.09,1092.18]},
  kirn3:{name:'Kirnberger III',c:[0,90.225,193.157,294.135,386.314,498.045,590.224,696.578,792.18,889.735,996.09,1088.269]},
  vallotti:{name:'Vallotti',c:[0,94.135,196.09,298.045,392.18,501.955,592.18,698.045,796.09,894.135,1000,1090.225]},
  young2:{name:'Young II',c:[0,93.9,196.1,298.0,392.2,500.0,591.9,698.0,794.1,894.1,998.0,1090.2]},
  mean4:{name:'¼-comma meantone',c:chain(696.578,3)},
  mean6:{name:'⅙-comma meantone',c:chain(698.371,3)},
  pyth:{name:'Pythagorean',c:chain(701.955,3)},
  custom:{name:'Custom offsets',c:null},
};
// offsets (cents from ET) per pitch class, rotated to root, normalised so A = 0
function temperamentOffsets(id,root,custom){
  let off=new Array(12).fill(0);
  if(id==='custom'){off=(custom||[]).map(v=>+v||0);while(off.length<12)off.push(0);}
  else{const t=TEMPERAMENTS[id]||TEMPERAMENTS.equal;off=t.c.map((c,i)=>c-100*i);}
  const rot=new Array(12);for(let pc=0;pc<12;pc++)rot[pc]=off[((pc-(root||0))%12+12)%12];
  const a=rot[9];return rot.map(v=>v-a);
}

// ---- measuring a note against its target ----
function partialsFor(f1,sr){
  let ns;if(f1<60)ns=[2,3,4,5,6,7,8,9,10];else if(f1<130)ns=[1,2,3,4,5,6,7,8];else if(f1<350)ns=[1,2,3,4,5,6];
  else if(f1<900)ns=[1,2,3,4];else if(f1<1800)ns=[1,2,3];else ns=[1,2];
  return ns.filter(n=>n*f1<Math.min(7000,sr*0.45));
}
// target: f1 target freq; B: inharmonicity. Returns {cents, partials:[{n,f,cents,db,target}]} or null
function measureNote(S,f1,B,snr,searchC,excl){
  snr=snr||16;searchC=searchC||100;
  let ns=partialsFor(f1,S.sr);if(excl&&excl.length){const f=ns.filter(n=>!excl.includes(n));if(f.length)ns=f;}const thr=Math.max(S.floor+snr,S.max-50);
  let best=null;
  for(const n of ns.slice(0,5)){
    const t=f1*partialRatio(B,n);const sw=Math.min(searchC,0.42*1200*log2((n+1)/n));
    const p=findPeak(S,t*Math.pow(2,-sw/1200),t*Math.pow(2,sw/1200));
    if(p&&p.db>thr&&(!best||p.db>best.db))best={n,c:cents(p.f,t),db:p.db};
  }
  if(!best)return null;
  const parts=[];
  for(const n of ns){
    const t=f1*partialRatio(B,n),c0=t*Math.pow(2,best.c/1200),sw=Math.max(18,Math.min(30,0.3*1200*log2((n+1)/n)));
    const p=findPeak(S,c0*Math.pow(2,-sw/1200),c0*Math.pow(2,sw/1200));
    if(p&&p.db>thr)parts.push({n,f:p.f,cents:cents(p.f,t),db:p.db,target:t});
  }
  if(!parts.length)return null;
  const med=parts.map(p=>p.cents).sort((a,b)=>a-b)[Math.floor(parts.length/2)];
  let sw=0,sc=0;for(const p of parts){p.ok=Math.abs(p.cents-med)<8;if(!p.ok)continue;const w=Math.pow(10,(p.db-S.floor)/40);sw+=w;sc+=w*p.cents;}
  return {cents:sc/sw,partials:parts,level:Math.max(...parts.map(p=>p.db))-S.floor};
}
// inharmonicity estimate of note with approx partial-1 frequency f1e
function measureB(S,f1e,Bguess,snr){
  snr=snr||16;const thr=Math.max(S.floor+snr,S.max-55);
  const nmax=f1e<100?16:f1e<400?12:f1e<1000?8:4;
  let f1=f1e,B=Bguess;const found=[];
  for(let n=1;n<=nmax;n++){
    const t=f1*partialRatio(B,n);if(t>Math.min(8000,S.sr*0.45))break;
    const sw=found.length===0?Math.min(80,0.4*1200*log2((n+1)/n)):found.length<3?25:12;
    const p=findPeak(S,t*Math.pow(2,-sw/1200),t*Math.pow(2,sw/1200));
    if(!p||p.db<thr)continue;
    found.push({n,f:p.f,db:p.db});
    if(found.length===1){f1=p.f/partialRatio(B,n);}
    else{
      // weighted LS: (f/n)^2 = F^2 + F^2*B*n^2
      let sw0=0,sx=0,sy=0,sxx=0,sxy=0;
      for(const q of found){const w=1;const x=q.n*q.n,y=Math.pow(q.f/q.n,2);sw0+=w;sx+=w*x;sy+=w*y;sxx+=w*x*x;sxy+=w*x*y;}
      const den=sw0*sxx-sx*sx;
      if(den>0){const slope=(sw0*sxy-sx*sy)/den,icp=(sy-slope*sx)/sw0;const Bn=slope/icp;
        if(icp>0&&Bn>1e-6&&Bn<0.05){B=Bn;f1=Math.sqrt(icp)*Math.sqrt(1+B);}
        else f1=found[0].f/partialRatio(B,found[0].n);}
    }
  }
  const need=f1e>800?2:3;
  if(found.length<need)return null;
  let rr=0;for(const q of found){const e=1200*log2(q.f/(f1*partialRatio(B,q.n)));rr+=e*e;}
  return {B,f1,found,resid:Math.sqrt(rr/found.length)}; // resid: how well the partials fit a real string (cents)
}
// note detection: returns best key or 0
function detectKey(S,targetF1,Bs,prev){
  let best=0,bs=-1e9,second=-1e9;const fl=S.floor;
  const h=(f,w)=>{const v=maxIn(S,f*Math.pow(2,-w/1200),f*Math.pow(2,w/1200))-fl;return v<0?0:v>40?40:v;};
  for(let k=1;k<=88;k++){
    const f1=targetF1[k];let s=0,cnt=0;
    for(let n=1;n<=8;n++){const f=f1*partialRatio(Bs[k],n);if(f>Math.min(7000,S.sr*0.45))break;
      if(f<25)continue;
      const v=h(f,45);s+=v;cnt++;
      if(n>=1){const fh=f1*(n-0.5);if(fh>25&&n>1)s-=0.8*h(fh,45);}
    }
    if(f1>250&&h(f1,45)<6)s-=30;
    if(f1>500&&cnt<=2)s+=0.5*h(f1,45);
    if(k===prev)s+=6;
    if(s>bs){second=bs;bs=s;best=k;}else if(s>second)second=s;
  }
  return bs>25?{k:best,score:bs,margin:bs-second}:null;
}
if(typeof module!=='undefined')module.exports={plausibleB,setPianoSize,PIANO_SIZES,beatAnalysis,partialsFor,outliers,deviations,overpullPct,DEV_TYPES,keyName,keyPc,etFreq,spectrum,findPeak,buildB,computeCurve,temperamentOffsets,TEMPERAMENTS,measureNote,measureB,detectKey,partialRatio,defaultLogB,inh,cents,PC_NAMES};
