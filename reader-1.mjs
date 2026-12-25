// 在手機裡認字：找出每一行字，再逐行讀。照片不會離開手機，也不會存起來。
// 認字模型：PP-OCRv6 tiny（PaddleOCR，Apache-2.0）；執行：ONNX Runtime Web（MIT）
import{parse}from'./parse-1.mjs';
const BASE=new URL('./ocr1/',import.meta.url).href;
let ort,det,rec,dict,ready;
const say=(step,p,id)=>postMessage({step,p,id});
const get=async(u,base,part)=>{const r=await fetch(u);if(!r.ok)throw Error(u);const n=+r.headers.get('content-length')||0,rd=r.body.getReader(),a=[];let k=0;for(;;){const{done,value}=await rd.read();if(done)break;a.push(value);k+=value.length;if(n)say('load',base+part*Math.min(1,k/n))}const o=new Uint8Array(k);let i=0;for(const x of a){o.set(x,i);i+=x.length}return o};
async function init(){
  ort=await import(BASE+'ort.wasm.min.mjs');
  ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=BASE;ort.env.logLevel='error';
  const z=await get(BASE+'ort.wasm.gz',0,.38);
  ort.env.wasm.wasmBinary=new Uint8Array(await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const d=await get(BASE+'det.ort',.38,.18),r=await get(BASE+'rec.ort',.56,.43);
  dict=new TextDecoder().decode(await get(BASE+'dict.txt',.99,.01)).replace(/\r/g,'').split('\n');
  const o={executionProviders:['wasm'],graphOptimizationLevel:'disabled'};
  det=await ort.InferenceSession.create(d,o);rec=await ort.InferenceSession.create(r,o);
}
// 失敗過（例如沒有網路）下次可以重來
const boot=()=>ready??=init().catch(e=>{ready=null;throw e});
const canvas=(w,h)=>{const c=new OffscreenCanvas(w,h),x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';return[c,x]};
// 最小外框（可以是斜的）
function box(P){
  P.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const x=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),h=[];
  for(const p of P){while(h.length>1&&x(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p)}
  const n=h.length+1;for(let i=P.length-2;i>=0;i--){const p=P[i];while(h.length>=n&&x(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p)}
  h.pop();let best=null;
  for(let i=0;i<h.length;i++){const a=h[i],b=h[(i+1)%h.length],t=Math.atan2(b[1]-a[1],b[0]-a[0]),c=Math.cos(t),s=Math.sin(t);let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(const p of h){const u=p[0]*c+p[1]*s,v=-p[0]*s+p[1]*c;u<u0&&(u0=u);u>u1&&(u1=u);v<v0&&(v0=v);v>v1&&(v1=v)}
    const A=(u1-u0)*(v1-v0);if(!best||A<best.A){const u=(u0+u1)/2,v=(v0+v1)/2;best={A,x:u*c-v*s,y:u*s+v*c,w:u1-u0,h:v1-v0,t}}}
  if(!best)return null;let{x:cx,y:cy,w,h:hh,t}=best;
  while(t>Math.PI/4+1e-6){t-=Math.PI/2;[w,hh]=[hh,w]}while(t<-Math.PI/4-1e-6){t+=Math.PI/2;[w,hh]=[hh,w]}
  return{x:cx,y:cy,w,h:hh,t};
}
async function detect(src,W,H,side){
  const k=Math.min(1,side/Math.max(W,H)),w=Math.max(32,Math.round(W*k/32)*32),h=Math.max(32,Math.round(H*k/32)*32),[c,x]=canvas(w,h);
  x.drawImage(src,0,0,w,h);const d=x.getImageData(0,0,w,h).data,N=w*h,f=new Float32Array(3*N),M=[.485,.456,.406],S=[.229,.224,.225];
  for(let i=0;i<N;i++)for(let j=0;j<3;j++)f[j*N+i]=(d[i*4+2-j]/255-M[j])/S[j];
  const r=await det.run({[det.inputNames[0]]:new ort.Tensor('float32',f,[1,3,h,w])}),p=r[det.outputNames[0]].data,seen=new Uint8Array(N),st=new Int32Array(N),out=[];
  for(let i=0;i<N;i++){if(seen[i]||p[i]<=.3)continue;let n=0,q=0,sum=0;st[n++]=i;seen[i]=1;const lo={},hi={};
    while(q<n){const a=st[q++],ax=a%w,ay=(a/w)|0;sum+=p[a];if(!(ay in lo)||ax<lo[ay])lo[ay]=ax;if(!(ay in hi)||ax>hi[ay])hi[ay]=ax;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=ax+dx,ny=ay+dy;if(nx<0||ny<0||nx>=w||ny>=h)continue;const b=ny*w+nx;if(!seen[b]&&p[b]>.3){seen[b]=1;st[n++]=b}}}
    if(n<12||sum/n<.5)continue;const P=[];for(const y in lo){P.push([lo[y],+y],[hi[y]+1,+y],[lo[y],+y+1],[hi[y]+1,+y+1])}
    const b=box(P);if(!b||b.w<4||b.h<3)continue;const e=b.w*b.h*1.6/(2*(b.w+b.h));b.w+=2*e;b.h+=2*e;
    // 換回原圖的座標
    const sx=W/w,sy=H/h;out.push({x:b.x*sx,y:b.y*sy,w:b.w*sx,h:b.h*sy,t:b.t,s:sum/n})}
  return out;
}
// 把寫總額的那一行剪下來：字放大、中間的空白縮短，方便對照
async function strip(src,L){
  const H=54,P=9,G=26,q=L.map(b=>({b,w:Math.max(20,Math.round(H*b.w/b.h))})),W=q.reduce((a,p)=>a+p.w+G,2*P-G),[c,x]=canvas(Math.min(1600,W),H+2*P);x.fillStyle='#fff';x.fillRect(0,0,W,H+2*P);let u=P;
  for(const{b,w}of q){const co=Math.cos(b.t),si=Math.sin(b.t),k=w/b.w,A=k*co,C=k*si;x.save();x.beginPath();x.rect(u,0,w,H+2*P);x.clip();x.transform(A,-C,C,A,u+w/2-(A*b.x+C*b.y),P+H/2-(A*b.y-C*b.x));x.drawImage(src,0,0);x.restore();u+=w+G}
  return c.convertToBlob({type:'image/jpeg',quality:.86});
}
async function read(src,b){
  if(b.h>b.w*1.6)return['',0];
  const w=Math.max(8,Math.min(1600,Math.round(48*b.w/b.h))),W=Math.max(320,Math.ceil(w/8)*8),[c,x]=canvas(w,48),co=Math.cos(b.t),si=Math.sin(b.t),sx=w/b.w,sy=48/b.h,A=sx*co,C=sx*si,B=-sy*si,D=sy*co;
  x.fillStyle='#808080';x.fillRect(0,0,w,48);x.setTransform(A,B,C,D,w/2-(A*b.x+C*b.y),24-(B*b.x+D*b.y));x.drawImage(src,0,0);
  const d=x.getImageData(0,0,w,48).data,N=W*48,f=new Float32Array(3*N);
  for(let y=0;y<48;y++)for(let i=0;i<w;i++){const a=(y*w+i)*4,o=y*W+i;f[o]=d[a+2]/127.5-1;f[N+o]=d[a+1]/127.5-1;f[2*N+o]=d[a]/127.5-1}
  const r=await rec.run({[rec.inputNames[0]]:new ort.Tensor('float32',f,[1,3,48,W])}),q=r[rec.outputNames[0]],[,T,K]=q.dims,v=q.data;
  if(dict.K!==K){while(dict.length>K)dict.pop();while(dict.length<K)dict.push(' ');dict.K=K}
  let s='',last=0,sc=0,n=0;for(let t=0;t<T;t++){let m=0,mv=-1;for(let j=0;j<K;j++){const z=v[t*K+j];if(z>mv){mv=z;m=j}}if(m&&m!==last){s+=dict[m]??'';sc+=mv;n++}last=m}
  return[s,n?sc/n:0];
}
onmessage=async e=>{
  const{id,blob,today,now}=e.data;
  try{
    await boot();if(!blob)return;
    say('read',0,id);
    const bm=await createImageBitmap(blob),k=Math.min(1,2600/Math.max(bm.width,bm.height)),W=Math.round(bm.width*k),H=Math.round(bm.height*k),[c,x]=canvas(W,H);x.drawImage(bm,0,0,W,H);bm.close();
    const B=await detect(c,W,H,1280),L=[];let i=0;
    for(const b of B){const[t,s]=await read(c,b);if(t.trim()&&s>.4)L.push({x:b.x,y:b.y,w:b.w,h:b.h,a:b.t,t:t.trim(),s});say('read',++i/B.length,id)}
    const{debug,at,...r}=parse(L,{today,now}),pics=[];for(const l of(r.amount&&at||[]).slice(0,2))pics.push(await strip(c,l));postMessage({id,r,pics,n:L.length});
  }catch(err){postMessage({id,error:String(err&&err.message||err)})}
};
