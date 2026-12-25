// 從讀到的字裡找出：總額、日期、時間、店名、類別、用什麼付
const pad=n=>String(n).padStart(2,'0');
// 常認錯的字（0/o、1/l/i）先折成同一個，比對標籤才不會漏；規則也用同樣的方法折
const fold=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/0/g,'o').replace(/[1i|!]/g,'l').replace(/[^a-z\u4e00-\u9fff]/g,'');
const F=s=>new RegExp(s.replace(/i/g,'l'));
const SHOP=[['tgvcin|tgvs|oftgv','TGV Cinemas','娛樂'],['goldenscreen|gsccin','GSC','娛樂'],['mr[do]iy','MR DIY','日用品'],['ecoshop','Eco-Shop','日用品'],
['shell(?!fish)','Shell','交通'],['petronas','Petronas','交通'],['petron(?!as)','Petron','交通'],['caltex','Caltex','交通'],['bhpetrol','BHPetrol','交通'],['parkir|parking|letakkereta','停車','交通'],['ktmb','KTM','交通'],
['mcdonald|gerbangalaf|goldenarches','McDonald\'s','吃飯'],['kfc|qsrstores','KFC','吃飯'],['pizzahut','Pizza Hut','吃飯'],['domino','Domino\'s','吃飯'],['subway','Subway','吃飯'],['marrybrown','Marrybrown','吃飯'],['texaschicken','Texas Chicken','吃飯'],['secretrecipe','Secret Recipe','吃飯'],['sushiking','Sushi King','吃飯'],['oldtown','OldTown','吃飯'],
['tealive','Tealive','飲料零食'],['zuscoffee','ZUS Coffee','飲料零食'],['starbucks','Starbucks','飲料零食'],['coffeebean','Coffee Bean','飲料零食'],['chagee','CHAGEE','飲料零食'],['mixue','MIXUE','飲料零食'],['baskinrob','Baskin Robbins','飲料零食'],['familymart','FamilyMart','飲料零食'],['seveneleven|7eleven','7-Eleven','飲料零食'],
['speed?mart','99 Speedmart','日用品'],['kksupermart|kkmart','KK Mart','日用品'],['mydin','Mydin','日用品'],['econsave','Econsave','日用品'],['lotuss','Lotus\'s','日用品'],['aeonco|aeonbig','AEON','日用品'],['watsons','Watsons','日用品'],['guardianhealth','Guardian','日用品'],['popularbook','Popular','學校']].map(([a,b,c])=>[F(a),b,c]);
const FOOD=F('restoran|restaurant|kopitiam|cafe|kafe|bistro|bakery|makan|nasi|ayam|dining|dinein|takeaway|foodcourt|seafood|kitchen|餐|茶|飯|饭|面|麵');

// 把同一橫排的字接起來；照片歪了也跟著斜
export function rows(L){
  const H=L.map(l=>l.h).sort((a,b)=>a-b)[L.length>>1]||20,wide=L.filter(l=>l.w>l.h*4);
  const tilt=y=>{let a=0,b=1e-9;for(const l of wide){const k=l.w*Math.exp(-Math.abs(l.y-y)/(H*8));a+=k*Math.tan(l.a);b+=k}return a/b};
  const R=[];
  for(const l of[...L].sort((a,b)=>a.x-b.x)){
    let best=null,bd=1e9;for(const r of R){const q=r[r.length-1],d=Math.abs(q.y+tilt(q.y)*(l.x-q.x)-l.y);if(d<bd&&l.x-l.w/2>q.x+q.w/2-H){bd=d;best=r}}
    if(best&&bd<.55*Math.max(H,Math.min(l.h,best[best.length-1].h)))best.push(l);else R.push([l]);
  }
  return R.map(r=>({y:r[0].y-tilt(r[0].y)*r[0].x,h:Math.max(...r.map(l=>l.h)),t:r.map(l=>l.t).join('  '),L:r})).sort((a,b)=>a.y-b.y).map(r=>({...r,k:fold(r.t)}));
}
// 一行裡的金額（分），負數不算
const cents=t=>[...t.replace(/[oO](?=[.,]?\d)|(?<=\d[.,]?)[oO]/g,'0').matchAll(/(?<![\d][.,/:-]?)(-?)\s*(\d{1,3}(?:,\d{3})+|\d{1,6})[.,]\s?(\d{2})(?![\d%]|[.,/:-]\d)/g)].filter(m=>!m[1]).map(m=>+m[2].replace(/,/g,'')*100+ +m[3]);
const near5=c=>Math.round(c/5)*5;
// 小數點沒讀到：Total 4150 其實是 41.50；.20 其實是 0.20（只在有標籤的行用）
const loose=t=>{let m=t.match(/(?<![\d.,])[.,](\d{2})\D*$/);if(m)return[+m[1]];m=t.match(/(?<![\d.,/:-])(\d{3,6})(?![\d.,/:%-])\D*$/);return m?[+m[1]]:[]};
// 只有一個數字不同（認錯一個字）
const slip=(a,b)=>{a=String(a);b=String(b);return a.length===b.length&&[...a].filter((c,i)=>c!==b[i]).length===1};

const T='[tlf][ou][tlf][ao]l';
const STRONG=F(`grand${T}|net+${T}|net+am(oun)?t|${T}(after|round(ed)?|payab|due|bill|rm|myr|am(oun)?t|sales?|incl|icl|lcl)|am(oun)?t(due|payab)|payable|bill${T}|balancedue|jumlah(besar|bayar|perlu|keseluruhan)|总计|合计|总额|總計|合計|總額|应付|應付|实付|實付`);
const TOTAL=F(`^${T}|^jumlah|^due`),ANY=F(`${T}|jumlah|^due`),SUB=F(`sub.?${T}|subt|jumlahkecil|subjum`);
const EXCL=F('excl|exci|exclu|before|b4'),INCL=F('incl|icl|clus'),TAX=F(`^(${T})?(include[ds])?(gst|sst|servicetax|salestax|tax|cukai|vat)`);
const OTHER=F('servic|servis|charge|discount|diskaun|saving|saved|jimat|point|duty|member|qty|quantity|item|includes|balance(?!due)|deposit|unit|harga|price|su?p+[lt]');
const ROUND=F('[ou]{2}nd|bundar|adjus'),CASH=F('^[cul]ash(?!back|less|ier)|^tunai|tunal|tender|^pay$|cashpaid|paidcash|paidam|am(oun)?tpaid|totalpaid|received|diterima'),CHANGE=F('[cuo]han[gbq]e|baki|kembali');
const PAY=F('wallet|visa|master|debit|credit|card|duitnow|tng|touchngo|grabpay|boost|shopeepay|paywave|qrpay|maybank|cimb|payment|paidby|paidvia');
const SECT=F('(gst|sst|tax)(sum|ana|code|rate)|sum.{0,3}mary|taxable');

function total(R){
  const C=new Map(),y1=Math.max(1,...R.map(r=>r.y)),mh=R.map(r=>r.h).sort((a,b)=>a-b)[R.length>>1];
  const get=v=>C.get(v)||(C.set(v,{v,s:-9,n:0,y:0,e:new Set()}),C.get(v));
  let paidAt=[],tax=false,round=[],cash=[],change=[],pairs=[],nets=[],sub=[],add=[],excl=[],gst=[];
  R.forEach((r,i)=>{
    let a=cents(r.t);const zero=/(?<!\d)0[.,]00(?!\d)/.test(r.t);if(SECT.test(r.k))tax=true;
    // 金額印在下一行的話，標籤看上一行
    const seg=r.t.split('  ').map(fold).map(x=>x.replace(/^rm|rm$/g,'')).filter(x=>x.length>2).pop()||'';
    let k=r.k.replace(/^rm|rm$/g,'');
    // 一行有兩個標籤時，看最靠近金額的那個
    if(seg!==k&&(ANY.test(seg)||CASH.test(seg)||CHANGE.test(seg)||ROUND.test(seg)||TAX.test(seg)))k=seg;
    if(!a.length&&(ANY.test(k)||CASH.test(k)||CHANGE.test(k)||ROUND.test(k)||TAX.test(k))&&!/qty|quantlty|ltem|no$/.test(k))a=loose(r.t);
    if(!k&&a.length&&R[i-1]&&!cents(R[i-1].t).length)k=R[i-1].k.replace(/^rm|rm$/g,'');
    const isC=CHANGE.test(k),isT=!isC&&CASH.test(k),isR=ROUND.test(k)&&!STRONG.test(k);
    if(isC&&(a.length||zero)){paidAt[1]=r;change.push(a.length?a[a.length-1]:0);for(const v of a)get(v).s=Math.max(get(v).s,-5);return}
    if(isR){const m=r.t.match(/(\d?)[.,](\d{2})\D*$/);if(m)round.push(+m[1]*100+ +m[2]);return}
    if(!a.length&&isT){const m=r.t.match(/-\s*(\d{1,5})[.,](\d{2})\D*$/);if(m)cash.push(+m[1]*100+ +m[2])} // Cash -40.10
    if(!a.length)return;
    const v=a[a.length-1],x=a[a.length-2];
    if(x>v&&v>0&&[.04,.05,.06,.08,.1].some(q=>Math.abs(v-x*q)<=1.6)&&(tax||TAX.test(k)||ANY.test(k)||/%|sr/i.test(r.t))){pairs.push([x,v]);for(const q of[x,v]){get(q).s=Math.max(get(q).s,-3);get(q).part=1}return}
    if(tax&&zero&&a.length===1)nets.push(v);
    let s=0;
    if(SUB.test(k))s=2.5;
    else if(EXCL.test(k))s=.5;
    else if(isT)s=ANY.test(k)?5:-1;
    else if(TAX.test(k))s=-6;
    else if(OTHER.test(k)&&!(INCL.test(k)&&ANY.test(k))&&!/am(oun)?t(due|payab)/.test(k))s=ANY.test(k)?-1:-3;
    else if(STRONG.test(k))s=7;else if(TOTAL.test(k))s=6;else if(ANY.test(k))s=3;else if(/^net/.test(k))s=2;
    if(EXCL.test(k)&&ANY.test(k))excl.push(v);if(TAX.test(k)&&!tax)gst.push(v);
    if(SUB.test(k))sub.push(v);else if(!tax&&(TAX.test(k)||F('servic|servis|charge|chg').test(k))&&add.length<4)add.push(v);
    if(tax&&s>0&&!/grand|net|after|round|payab|due/.test(k))s=-2;
    for(const q of a.slice(0,-1)){const c=get(q);c.n++;c.s=Math.max(c.s,Math.min(s,0))}
    const c=get(v);c.n++;if(!c.r||s>c.s)c.r=r;c.s=Math.max(c.s,s);c.y=Math.max(c.y,r.y/y1);
    if(isT){cash.push(v);paidAt[0]=r}else if(PAY.test(k))c.e.add('pay');if(r.h>mh*1.35)c.big=1;
  });
  // 互相印證：付的錢減找零、稅前加稅、四捨五入
  const mark=(v,tag,tol=0,make=false)=>{let hit=null;for(const c of C.values())if(Math.abs(c.v-v)<=tol&&(!hit||Math.abs(c.v-v)<Math.abs(hit.v-v)))hit=c;if(!hit&&make){hit=get(v);hit.s=make;hit.made=1}if(hit)hit.e.add(tag);return hit};
  const ch=change.length?Math.max(...change):null;
  for(const t of cash){if(ch>0&&t>ch){const h=mark(t-ch,'cash',0,1);if(h&&h.v!==t)get(t).paid=1}else mark(t,'pay')}
  if(ch>0)for(const c of[...C.values()])if(!c.paid&&!c.made&&c.v>ch){const u=C.get(c.v-ch);if(u&&u.s>=2&&u!==c){c.paid=1;u.e.add('cash')}}
  for(const[x,v]of pairs)mark(x+v,'tax',4,1);
  if(pairs.length>1)mark(pairs.reduce((s,[x,v])=>s+x+v,0),'tax',4);
  for(const x of nets)mark(x,'net',2);
  for(const x of excl)for(const g of gst.slice(-1))if(g<x)mark(x+g,'tax',2,1);
  if(add.length)for(const x of sub.slice(-1))for(let m=1;m<1<<add.length;m++)mark(add.reduce((t,v,i)=>t+(m>>i&1?v:0),x),'sum',2);
  for(const q of round)if(q>0&&q<5)for(const c of[...C.values()])if(c.s>=2.5&&!c.made)for(const u of[c.v+q,c.v-q])if(u%5===0)mark(u,'round',0,c.s-.5);
  const live=[...C.values()].filter(c=>c.v>0),top=Math.max(0,...live.filter(c=>!c.paid&&c.s>-3).map(c=>c.v));
  for(const c of live)c.p=c.s+(c.e.has('cash')?(c.made?5:8):0)+(c.e.has('pay')?2.5:0)+(c.e.has('tax')?3:0)+(c.e.has('round')?3:0)+(c.e.has('sum')?3:0)+(c.e.has('net')?.8:0)+Math.min(2,Math.max(0,c.n-1))*.7+(c.v===top?1.2:0)+(c.big?.6:0)+(c.v%5===0?.5:0)+c.y*.6-(c.paid?9:0)-(c.part?3:0);
  live.sort((a,b)=>b.p-a.p);let b=live[0];if(!b||b.p<=0)return{live};
  // 「RM」認成數字，黏在金額前面：4367.10 其實是 367.10
  const cut=live.find(c=>c!==b&&c.v>=100&&String(b.v).endsWith(String(c.v))&&!b.e.size&&(c.s>=2||c.n>1)&&c.v<b.v);if(cut)b=cut;
  // 標籤寫總額的數字，跟算出來的只差一個字：多半是認錯，用算出來的
  const calc=live.filter(c=>c!==b&&(c.e.has('cash')||c.e.has('tax')||c.e.has('sum'))&&Math.abs(c.v-b.v)>4);
  const fix=!b.e.size&&b.n<2&&calc.find(c=>slip(c.v,b.v));if(fix)b=fix;
  const clash=!fix&&calc.some(c=>c.e.has('cash')||c.s>0&&c.e.has('tax'));
  // 四捨五入到 5 仙：收據印了調整後的金額，或印了調整多少，才跟著改
  let v=b.v;if(v%5){const u=near5(v),c=C.get(u);if(c&&!c.part&&(c.e.size||c.s>=3)||round.some(q=>q>0&&q<5&&(v+q===u||v-q===u))){if(c)for(const x of b.e)c.e.add(x);v=u}}
  const n=(b.s>=5?1:0)+b.e.size+(b.n>1?1:0)+(b.big&&b.s>=5?1:0),next=live.find(c=>c!==b&&near5(c.v)!==near5(b.v));
  // 總額印在哪一行；算出來的（付的錢減找零）就給那兩行
  const at=C.get(v)?.r||b.r;
  return{v:v/100,at:at?[at]:paidAt.filter(Boolean),sure:!clash&&!fix&&n>=2&&b.p>=6&&b.p-(next?.p??-9)>1.5,live};
}

const MON={jan:1,feb:2,mac:3,mar:3,apr:4,mei:5,may:5,jun:6,jum:6,jul:7,ogo:8,aug:8,sep:9,okt:10,oct:10,nov:11,dis:12,dec:12,dee:12,oec:12};
function date(R,today){
  const D=[],now=Date.parse(today),Y=+today.slice(0,4);
  const add=(y,m,d,s,r,m0)=>{y=+y;m=+m;d=+d;if(y<100)y+=2000;if(m>12&&d<=12)[m,d]=[d,m];if(m<1||m>12||d<1||d>31)return;
    const put=(y,s)=>{const t=`${y}-${pad(m)}-${pad(d)}`,n=(now-Date.parse(t))/864e5;if(n>=0&&n<=400){D.push({t,s:s+(/date|tarlkh|日期/.test(r.k)?2:0)-n/200,r,m0,n});return true}};
    // 年份認錯（2013 其實是 2018）：收據通常是最近的，用今年或去年試
    const old=(now-Date.parse(`${y}-${pad(m)}-${pad(d)}`))/864e5>120;
    if(!put(y,old?s-2:s)||old)for(const q of[Y,Y-1])if(q!==y){const n=(now-Date.parse(`${q}-${pad(m)}-${pad(d)}`))/864e5;if(n>=0&&n<=60){put(q,s-1);break}}};
  const each=(t,re,f)=>{re.lastIndex=0;let m;while(m=re.exec(t)){f(m);re.lastIndex=m.index+1}};
  for(const r of R){const t=r.t.replace(/[~–—]/g,'-');
    each(t,/(?<!\d)(\d{2})(\d{2})[/.-](20\d{2})/g,m=>add(m[3],m[2],m[1],.6,r,m[0]));
    each(t,/(?<!\d)(\d{1,2})\s?([/.-])\s?(\d{1,2})\s?\2\s?(20\d{2}|\d{2})/g,m=>add(m[4],m[3],m[1],m[4].length>2?3:2,r,m[0]));
    each(t,/(?<=\d)(\d{2})([/.-])(\d{2})\2(20\d{2}|\d{2})/g,m=>add(m[4],m[3],m[1],1,r,m[0]));
    each(t,/(20\d{2})([/.-])(\d{1,2})\2(\d{1,2})/g,m=>add(m[1],m[3],m[4],3.2,r,m[0]));
    const u=t.replace(/0(?=ct|kt|go)/gi,'O').replace(/(?<=n)0(?=v)/gi,'O');
    each(u,/(?<!\d)(\d{1,2})[\s.,/'-]*(jan|feb|mac|mar|apr|mei|may|jun|jum|jul|ogo|aug|sep|okt|oct|nov|dis|dec|dee|oec)[a-z]*[\s.,/'-]*(20\d{2}|\d{2})/gi,m=>add(m[3],MON[m[2].toLowerCase()],m[1],3,r,m[0]));
    each(u,/(jan|feb|mac|mar|apr|mei|may|jun|jul|ogo|aug|sep|okt|oct|nov|dis|dec)[a-z]*[\s.]*(\d{1,2})[\s,.]+(20\d{2})/gi,m=>add(m[3],MON[m[1].toLowerCase()],m[2],3,r,m[0]));
    each(t,/(?<!\d)(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])(20\d{2})(?!\d)/g,m=>add(m[3],m[2],m[1],.5,r,m[0]));
    each(t,/(?<!\d)(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/g,m=>add(m[1],m[2],m[3],0,r,m[0]));
  }
  for(const d of D)d.s+=.4*D.filter(x=>x.t===d.t).length;D.sort((a,b)=>b.s-a.s);return D[0];
}
const clock=t=>{const m=t.match(/(?<!\d)(\d{1,2})[:.](\d{2})(?:[:.]\d{2})?\s*([ap]\.?m)?/i)||t.match(/(?<!\d)(\d{1,2})(\d{2})\s*([ap]m)/i);if(!m)return'';let h=+m[1];const p=(m[3]||'')[0]?.toLowerCase();if(p==='p'&&h<12)h+=12;if(p==='a'&&h===12)h=0;return h<24&&+m[2]<60?pad(h)+':'+m[2]:''};

export function parse(L,{today,now='23:59'}){
  const R=rows(L),all=R.map(r=>r.k).join(' ');if(!R.length)return{};
  const m=total(R),day=date(R,today);
  let time='';if(day){time=clock(day.r.t.replace(day.m0,' '));if(!time){const r=R.find(r=>/^(tlme|masa)/.test(r.k));if(r)time=clock(r.t)}if(day.t===today&&time>now)time=''}
  let note='',cat='';for(const[x,n,c]of SHOP)if(x.test(all)){note=n;cat=c;break}
  if(!note){const T=R.slice(0,9).filter(r=>r.k.length>3&&!F('invoice|receipt|resit|welcome|selamat|^tel|www|jalan|jln|persiaran|^lot|level|floor|lorong|taman|sstid|gstid|current').test(r.k)),m=T.find(r=>F('s[du]nb|bhd|enterprise|restoran|restaurant|cafe|kopitiam|bakery|trading|kedai|mart|perniagaan').test(r.k))||T[0];
    if(m)note=m.t.replace(/\(.*$/,'').replace(/s[du]n\.?\s*b[hn][do].*$/i,'').replace(/[^\p{L}\p{N}&'’. -]/gu,' ').replace(/\s+/g,' ').trim().slice(0,40)}
  if(!cat)cat=FOOD.test(all)?'吃飯':'';
  const has=s=>F(s).test(all),cash=R.some(r=>CASH.test(r.k.replace(/^rm/,''))&&!/total/.test(r.k));
  const pay=has('tng|touch.?n.?go')?'tng':has('grabpay')?'grab':has('boost')?'boost':has('shopeepay|spay')?'shopee':has('mydebit|visa|master|debit|creditcard|paywave|cardtype|cardno')&&!R.some(r=>CHANGE.test(r.k)&&cents(r.t).some(v=>v>0))?'card':cash?'cash':has('duitnow|qrpay')?'qr':'';
  return{amount:m.v??null,at:(m.at||[]).map(x=>x.L.map(({x,y,w,h,a})=>({x,y,w,h,t:a}))),sure:!!m.sure,date:day?.t||null,time,note,cat,pay,debug:(m.live||[]).slice(0,4).map(c=>({v:c.v/100,p:c.p,e:[...c.e].join('+'),s:c.s}))};
}
