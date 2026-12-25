// exercise-library.js — exercise library: the one place exercises are created and edited; programs pick from it
// Classic script: shares globals with the other files in /js (load order is set in index.html).
/* ---------- exercise library ---------- */
Object.assign(EN,{"คลังท่า":"Exercise library","เลือกท่า":"Choose exercise","สร้างท่าใหม่":"Create exercise","เปลี่ยนท่า":"Change exercise",
  "ใช้ใน":"Used in","ยังไม่ได้ใช้ในโปรแกรม":"Not in any program","ใส่ชื่อท่าก่อน":"Enter a name first","มีท่าชื่อนี้อยู่แล้ว":"An exercise with this name already exists",
  "ยังใช้อยู่ในโปรแกรม ลบออกจากโปรแกรมก่อน":"Still used in a program — remove it there first","ไม่มีท่าอื่นให้เลือก สร้างท่าใหม่ได้เลย":"No other exercises to choose — create one",
  "กล้ามเนื้อ":"Muscle group","ทั้งหมด":"All","อก":"Chest","หลัง":"Back","ไหล่":"Shoulders","แขน":"Arms","ขา":"Legs","แกนกลาง":"Core","อื่นๆ":"Other","ไม่มีท่าในหมวดนี้":"No exercises in this group",
  "แตะท่าเพื่อแก้ไข":"Tap an exercise to edit","แตะท่าเพื่อเลือก":"Tap an exercise to pick it","ปิด":"Close"});
let EXLIB=load("exlib",[]);            // [{id,n,z,u?,link?}] — name, equipment, unit and how-to link live here
// muscle groups used to sort and filter the library; an exercise without an explicit group gets one from the muscle map
const GROUPS=[["chest","อก"],["back","หลัง"],["shoulder","ไหล่"],["arms","แขน"],["legs","ขา"],["core","แกนกลาง"],["other","อื่นๆ"]];
const MUS_GROUP={chest:"chest",lats:"back",traps:"back",delt:"shoulder",rear:"shoulder",bi:"arms",tri:"arms",fore:"arms",quad:"legs",ham:"legs",glute:"legs",calf:"legs",abd:"legs",add:"legs",abs:"core",obl:"core"};
const GROUP_MUS={chest:["chest"],back:["lats"],shoulder:["delt"],arms:["bi","tri"],legs:["quad","ham"],core:["abs"]};
const groupOf=x=>x.g||MUS_GROUP[musOf({id:x.id,n:x.n})[0][0]]||"other";
const groupName=g=>t((GROUPS.find(q=>q[0]===g)||GROUPS[6])[1]);
const libPick=e=>{const o={id:e.id,n:e.n,z:e.z||"🔩"};if(e.g)o.g=e.g;if(e.mp)o.mp=e.mp;if(e.ms)o.ms=e.ms;if(e.u)o.u=e.u;if(e.link)o.link=e.link;if(e.gif)o.gif=e.gif;return o};
// ex101 catalog (public/data/ex101.json, built by scripts/import-ex101.mjs): read-only, merged into the library view;
// an entry is copied into EXLIB only when picked or edited, so synced settings stay small.
Object.assign(EN,{"กล้ามที่โดน":"Muscles worked","แตะ 1 ครั้ง = หลัก, 2 = รอง, 3 = ไม่โดน":"tap: primary → secondary → off","ทุกอุปกรณ์":"All equipment","ค้นหาท่า":"Search exercises","กำลังโหลดท่า…":"Loading exercises…","แสดง":"Showing","พิมพ์เพื่อค้นหาเพิ่ม":"type to narrow down","วิธีเล่น":"How to"});
let CAT=null,catLoading=false,libQ="",libF={b:"",e:"",t:""},libFOpen=false;
Object.assign(EN,{"ตัวกรอง":"Filters","หมวด":"Category","อุปกรณ์":"Equipment","กล้ามเป้าหมาย":"Target muscle","ล้างตัวกรอง":"Clear filters","ในโปรแกรม":"in program","เลือกรูปท่า":"Pick demo","หมวดเดียวกัน ชื่อใกล้เคียงขึ้นก่อน":"same muscle group, closest names first","ใช้แผนที่กล้ามแทน":"Use the muscle map instead","แตะค้างการ์ดเพื่อเปลี่ยนรูป":"long-press a card to change its picture","prompt ให้ AI":"AI prompt"});
const capW=s=>String(s).replace(/(^|[\s(\-/])([a-z])/g,(m,a,b)=>a+b.toUpperCase());
const fval=(x,k)=>x[k]||(catOf(x)||{})[k]||"";
const lc=s=>(s||"").trim().toLowerCase();
const catOf=x=>CAT&&CAT.find(c=>c.id===x.id||(c.as&&lc(c.as)===lc(x.n)));   // own entry, or one attached to this exercise by name
function loadCat(){if(CAT||catLoading)return;catLoading=true;
  fetch("/data/ex101.json").then(r=>r.ok?r.json():[]).catch(()=>[]).then(d=>{CAT=Array.isArray(d)?d:[];catLoading=false;
    if(!document.getElementById("lib-modal").hidden)renderLib();else try{renderGym()}catch(_){}})}
// collapsible "How to" block (GIF + steps) for an exercise; "" when it has no demo
let CAT_BYN=null;const catByName=n=>{if(!CAT)return null;if(!CAT_BYN||CAT_BYN.src!==CAT){CAT_BYN=new Map();CAT_BYN.src=CAT;CAT.forEach(c=>{if(c.gif&&!CAT_BYN.has(lc(c.n)))CAT_BYN.set(lc(c.n),c)})}return CAT_BYN.get(lc(n))||null};
const gifOf=x=>x.gif||(x.nogif?"":((catOf(x)||{}).gif)||((catByName(x.n)||{}).gif))||"";   // own exercise named like a catalog one borrows its demo
// demos: lazy GIF thumbnails in the library gallery only; everywhere else a ▶ How-to button opens them in a sheet
const hasHow=x=>!!(gifOf(x)||safeUrl(x.link)||draft.easy&&howSteps(x,catOf(x)));   // easy first workouts: steps alone are enough
function howBtn(x,label){return hasHow(x)?`<span class="how-btn${label?" lbl":""}" role="button" tabindex="0" data-how="${esc(x.id)}" data-hown="${esc(x.n||"")}" aria-label="${t("วิธีเล่น")} ${esc(x.n||"")}"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>${label?` ${t("วิธีเล่น")}`:""}</span>`:""}
Object.assign(EN,{"ยังไม่มีวิธีเล่นของท่านี้":"No steps for this exercise yet"});
function howTo(x){return howBtn(x,true)}
function openHowTo(id,name){const x=EXLIB.find(q=>q.id===id)||(CAT||[]).find(q=>q.id===id)||{id,n:name},cat=catOf(x),gif=gifOf(x),link=safeUrl(x.link),own=typeof howSteps==="function"?howSteps(x,cat):null,steps=own||(cat&&cat.s)||[];   // Thai steps for the default exercises (how-to-th.js), the catalog's English ones for the rest
  openGen(esc(x.n||name),`${(()=>{const th=lang==="th";let ms="";try{ms=musOf(x)[0].slice(0,2).map(m=>t(MUS_NAME[m])).join(", ")}catch(_){}const eqs=eqOf(x).map(q=>t((EQ.find(e=>e[0]===q)||[0,q])[1])).join(", ");return th?(ms?`<small class="note">${esc(ms)}${eqs?` · ${esc(eqs)}`:""}</small>`:""):cat?`<small class="note">${esc(cat.t)} · ${esc(cat.e)}</small>`:""})()}${gif?`<img class="how-gif" src="${esc(gif)}" alt="">`:""}
    ${steps.length?`<ol class="how-steps">${steps.map(s=>{const m=String(s).match(/^(.{3,40}?)([,.:;]\s|\s(?:so|until|with|and|then|to|while)\s)/i);return `<li><span>${m?`<b>${esc(m[1])}</b>${esc(s.slice(m[1].length))}`:esc(s)}</span></li>`}).join("")}</ol>`:`<small class="note">${t("ยังไม่มีวิธีเล่นของท่านี้")}</small>`}
    ${link?`<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">▶ YouTube / TikTok</a>`:""}<button class="btn primary sticky-b" data-gen-close>${t("เข้าใจแล้ว")}</button>`)}
document.addEventListener("click",ev=>{const b=ev.target.closest&&ev.target.closest("[data-how]");if(!b)return;ev.preventDefault();ev.stopPropagation();openHowTo(b.dataset.how,b.dataset.hown);if(!document.getElementById("lib-modal").hidden)document.getElementById("gen-sheet").classList.add("over-lib")},true);
setTimeout(loadCat,0);
function adoptCat(c){let x=EXLIB.find(q=>q.id===c.id);if(!x){x=libPick(c);EXLIB.push(x);save("exlib",EXLIB)}return x}
function ensureLib(){let ch=false;const have=new Set(EXLIB.map(x=>x.id));
  [PROGS,DEFAULT_PROGS].forEach(P=>Object.values(P).forEach(p=>p.ex.forEach(e=>{if(!have.has(e.id)){have.add(e.id);EXLIB.push(libPick(e));ch=true}})));return ch}
if(ensureLib())try{localStorage.setItem("exlib",JSON.stringify(EXLIB))}catch(e){}
const libUsed=id=>Object.values(PROGS).filter(p=>p.ex.some(e=>e.id===id)).map(p=>p.name);
function libUpdate(id,patch){const x=EXLIB.find(q=>q.id===id);if(x)Object.assign(x,patch);
  Object.values(PROGS).forEach(p=>p.ex.forEach(e=>{if(e.id===id)Object.assign(e,patch)}));saveProgs();save("exlib",EXLIB)}

let libMode=null,libEdit=null,libGroup="all",libEq="all";         // libMode: null = manage, {skip:Set,onPick:fn} = pick for a program
const libNamed=x=>!!(x.n&&x.n.trim());
function openLib(mode){libMode=mode||null;document.getElementById("lib-modal").classList.toggle("adding",!!(mode&&mode.add||mode&&mode.onPick));try{document.getElementById("lib-title").textContent=mode&&mode.onPick?t("เลือกท่าที่จะเพิ่ม"):t("คลังท่า")}catch(e){}libEdit=null;libGroup=mode&&mode.like?groupOf(mode.like):"all";libQ="";libF={b:"",e:"",t:""};libFOpen=false;libEq="all";const q=document.getElementById("lib-q");if(q){q.value="";q.placeholder=t("ค้นหาท่า")}loadCat();renderLib();document.getElementById("lib-modal").hidden=false;libTabScroll()}
function closeLib(){const n=EXLIB.length;EXLIB=EXLIB.filter(libNamed);if(EXLIB.length!==n)save("exlib",EXLIB);
  libEdit=null;libMode=null;document.getElementById("lib-modal").hidden=true;renderGym()}
function libDone(x){
  if(!libNamed(x)){toast(t("ใส่ชื่อท่าก่อน"));return}
  if(EXLIB.some(q=>q!==x&&q.n.trim().toLowerCase()===x.n.trim().toLowerCase())){toast(t("มีท่าชื่อนี้อยู่แล้ว"));return}
  txSave();if(libMode){const m=libMode;closeLib();m.onPick(x)}}
function libForm(x){
  const c=document.createElement("div");c.className="ex";const used=libUsed(x.id);txBegin("lib",{onEnd:()=>{libEdit=null;renderLib()}});if(txTop().id==="lib")txTop().save=()=>libDone(x);
  const fld="width:100%;box-sizing:border-box;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:var(--r-xs);padding:8px;font:inherit";
  const sel="background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:var(--r-sm);padding:7px;font:inherit;min-width:0";
  c.innerHTML=howTo(x)+`<div class="lib-gp"><span class="lib-img${gifOf(x)||simGif(x)?"":" nog"}">${gifOf(x)?`<img src="${esc(gifOf(x))}" alt="">`:simGif(x)?`<img src="${esc(simGif(x).gif)}" alt=""><span class="lib-sim">≈</span>`:libMap(x)}</span><button type="button" class="btn sm" data-gpick>${t("เลือกรูปท่า")}</button></div><input data-f="n" value="${esc(x.n)}" placeholder="${t("ชื่อท่า")}" aria-label="${t("ชื่อท่า")}" style="${fld}">
    <div class="sets" style="grid-template-columns:1fr 1fr 4.5em"><span class="h">${t("กล้ามเนื้อ")}</span><span class="h">${t("อุปกรณ์")}</span><span class="h">${t("หน่วย")}</span>
      <select data-f="g" aria-label="${t("กล้ามเนื้อ")}" style="${sel}">${GROUPS.map(([v,l])=>`<option value="${v}" ${groupOf(x)===v?"selected":""}>${t(l)}</option>`).join("")}</select>
      <select data-f="z" aria-label="${t("อุปกรณ์")}" style="${sel}">${[["🔩","🔩 "+t("เครื่อง")],["🏋️","🏋️ "+t("ดัมเบล/บาร์")],["🔗","🔗 "+t("เคเบิล")]].map(([v,l])=>`<option value="${v}" ${x.z===v?"selected":""}>${l}</option>`).join("")}</select>
      <select data-f="u" aria-label="${t("หน่วย")}" style="${sel}"><option value="kg" ${(x.u||"kg")==="kg"?"selected":""}>kg</option><option value="lb" ${x.u==="lb"?"selected":""}>lb</option></select></div>
    <div class="mus-pick"><small>${t("กล้ามที่โดน")} · ${t("แตะ 1 ครั้ง = หลัก, 2 = รอง, 3 = ไม่โดน")}</small>
      <div class="mus-fig">${bodySVG(...musOf(x),150)}</div>
      <div class="chips">${MUS_KEYS.map(m=>{const [p,s]=musOf(x),st=p.includes(m)?"p":s.includes(m)?"s":"";return `<button class="chip mchip ${st}" data-mus="${m}">${t(MUS_NAME[m])}</button>`}).join("")}</div></div>
    <input data-f="link" ${gifOf(x)&&!x.link?"hidden":""} type="url" inputmode="url" value="${esc(x.link||"")}" placeholder="${t("ลิงก์วิธีเล่น (YouTube / TikTok)")}" aria-label="link" style="${fld};font-size:var(--t-sm)">
    <div class="zone">${used.length?t("ใช้ใน")+": "+used.map(esc).join(", "):t("ยังไม่ได้ใช้ในโปรแกรม")}</div>
    <div class="actions"><button class="btn sm ghost" data-del>${t("ลบท่า")}</button></div>`;
  const on=(s,ev,fn)=>c.querySelector(s).addEventListener(ev,fn);
  on('[data-f="n"]',"input",ev=>{const v=ev.target.value.trim();if(v||!libUsed(x.id).length)libUpdate(x.id,{n:v})});
  on("[data-gpick]","click",()=>{loadCat();if(!CAT){toast(t("กำลังโหลดท่า…"));return}openGifPick(x,()=>{const keep=libEdit;renderLib();libEdit=keep})});
  on('[data-f="g"]',"change",ev=>libUpdate(x.id,{g:ev.target.value}));
  on('[data-f="z"]',"change",ev=>libUpdate(x.id,{z:ev.target.value}));
  on('[data-f="u"]',"change",ev=>libUpdate(x.id,{u:ev.target.value}));
  on('[data-f="link"]',"change",ev=>{const v=ev.target.value.trim();if(v&&!safeUrl(v)){toast(t("ลิงก์ต้องขึ้นต้นด้วย https://"));return}libUpdate(x.id,{link:v})});
  c.querySelectorAll("[data-mus]").forEach(b=>b.addEventListener("click",()=>{const [p0,s0]=musOf(x),m=b.dataset.mus;let p=p0.filter(q=>q!==m),s=s0.filter(q=>q!==m);
    if(p0.includes(m))s.push(m);else if(!s0.includes(m))p.push(m);
    libUpdate(x.id,{mp:p,ms:s});const keep=libEdit;renderLib();libEdit=keep}));
  on("[data-del]","click",ev=>{const b=ev.target;
    if(libUsed(x.id).length){toast(t("ยังใช้อยู่ในโปรแกรม ลบออกจากโปรแกรมก่อน"));return}
    if(libNamed(x)&&!b.dataset.sure){b.dataset.sure=1;b.textContent=t("กดอีกครั้งเพื่อยืนยัน");return}
    EXLIB=EXLIB.filter(q=>q!==x);save("exlib",EXLIB);txSave();if(libNamed(x))toast(t("ลบท่าแล้ว"))});
  return c}
/* Gallery (2026-12-05, option D): 2-col cards, lazy GIF on top, ▶ how-to in the image corner */
const libEqTxt=x=>{const c=x.cat?x:catOf(x);if(c&&c.e)return capW(c.e);return eqOf(x).map(q=>t((EQ.find(e=>e[0]===q)||[0,q])[1])).join(", ")};
/* No-demo cards (2026-12-05, option D): ≈ closest catalog GIF when confident (same muscle group, idf-weighted name match ≥ 60%),
   else a big muscle map; long-press a card or "Pick demo" in the edit form → choose one (saved as x.gif) or keep the map (x.nogif) */
const gifNorm=s=>lc(s).replace(/machines?|leverage/g,"lever").replace(/dumbbells/g,"dumbbell").replace(/barbells/g,"barbell").split(/[^a-z]+/).filter(w=>w.length>2);
let GIF_IX=null;
function gifIx(){if(!CAT)return null;if(!GIF_IX||GIF_IX.src!==CAT){const df=new Map(),G=new Map();
  CAT.forEach(c=>{new Set(gifNorm(c.n)).forEach(w=>df.set(w,(df.get(w)||0)+1));if(c.gif){const g=groupOf(c);if(!G.has(g))G.set(g,[]);G.get(g).push(c)}});GIF_IX={src:CAT,df,G,N:CAT.length,memo:new Map()}}return GIF_IX}
function gifCands(x){const I=gifIx();if(!I)return [];const idf=w=>Math.log((I.N+1)/((I.df.get(w)||0)+1)),a=new Set(gifNorm(x.n));
  return (I.G.get(groupOf(x))||[]).map(c=>{const b=new Set(gifNorm(c.n));let i=0,u=0;new Set([...a,...b]).forEach(w=>{const k=idf(w);u+=k;if(a.has(w)&&b.has(w))i+=k});return {c,s:u?i/u:0}}).sort((p,q)=>q.s-p.s)}
function simGif(x){if(x.cat||x.nogif||!x.n||gifOf(x))return null;const I=gifIx();if(!I)return null;const k=x.n+"|"+groupOf(x);
  if(!I.memo.has(k)){const b=gifCands(x)[0];I.memo.set(k,b&&b.s>=.6?b.c:null)}return I.memo.get(k)}
function libMap(x){const [p,s]=musOf(x),nm=p.concat(s).slice(0,3).map(m=>t(MUS_NAME[m]||m)).join(" · ");
  return `<span class="lib-mm">${bodySVG(p,s,120,m=>p.includes(m)?"#FFC93C":s.includes(m)?"#D9DADC":null)}</span>${nm?`<span class="lib-mt">${esc(nm)}</span>`:""}`}
function libCard(x,used){const g=gifOf(x),sg=!g&&simGif(x);
  const img=g?`<img src="${esc(g)}" loading="lazy" decoding="async" alt="">`:sg?`<img src="${esc(sg.gif)}" loading="lazy" decoding="async" alt=""><span class="lib-sim" title="${esc(sg.n)}">≈</span>`:libMap(x);
  return `<span class="lib-img${g||sg?"":" nog"}">${img}${howBtn(x)}</span><b>${esc(x.n)}</b><small>${esc(libEqTxt(x)||groupName(groupOf(x)))}${used?`<span class="lib-used">${t("ในโปรแกรม")}</span>`:""}</small>`}
function openGifPick(x,done){const C=gifCands(x).slice(0,9),cur=gifOf(x)||((simGif(x)||{}).gif)||"";
  openGen(esc(x.n),`<small class="note">${t("เลือกรูปท่า")} · ${t("หมวดเดียวกัน ชื่อใกล้เคียงขึ้นก่อน")}</small><div class="gp-g">${C.map((o,i)=>`<button type="button" class="gp-i${o.c.gif===cur?" on":""}" data-gp="${i}"><span><img src="${esc(o.c.gif)}" loading="lazy" decoding="async" alt=""></span><small>${esc(o.c.n)}</small></button>`).join("")}</div>
    <button type="button" class="btn sm ghost gp-map${!cur?" on":""}" data-gpmap>${t("ใช้แผนที่กล้ามแทน")}</button>`,body=>{
    const fin=patch=>{libUpdate(x.id,patch);genBack();if(done)done()};
    body.querySelectorAll("[data-gp]").forEach(b=>b.addEventListener("click",()=>fin({gif:C[+b.dataset.gp].c.gif,nogif:0})));
    body.querySelector("[data-gpmap]").addEventListener("click",()=>fin({gif:"",nogif:1}))});
  if(!document.getElementById("lib-modal").hidden)document.getElementById("gen-sheet").classList.add("over-lib")}
// long-press a card (own exercises) → pick its demo; the click that ends the press is swallowed
function libHold(b,x){let tm=0;const stop=()=>clearTimeout(tm);
  b.addEventListener("pointerdown",ev=>{if(ev.target.closest("[data-how]"))return;stop();tm=setTimeout(()=>{b.dataset.held=1;try{navigator.vibrate&&navigator.vibrate(10)}catch(_){}openGifPick(x,()=>renderLib())},500)});
  ["pointerup","pointerleave","pointercancel","pointermove"].forEach(e=>b.addEventListener(e,ev=>{if(e!=="pointermove"||Math.abs(ev.movementX)+Math.abs(ev.movementY)>6)stop()}));
  b.addEventListener("contextmenu",ev=>ev.preventDefault());
  b.addEventListener("click",ev=>{if(b.dataset.held){delete b.dataset.held;ev.stopImmediatePropagation();ev.preventDefault()}},true)}
function libTabScroll(){const c=document.getElementById("lib-groups"),b=c&&c.querySelector('[aria-pressed="true"]');if(b&&c.clientWidth)c.scrollLeft=Math.max(0,b.offsetLeft-c.offsetLeft-(c.clientWidth-b.offsetWidth)/2)}
// search used by the library and the workout's ⇄ sheet. English: every typed word starts a word ("row" ≠ "Throw"); Thai has no spaces → contains
function exHit(x,q){const TH=/[\u0E00-\u0E7F]/,sp=/[^a-z0-9\u0E00-\u0E7F]+/,f=[x.n,t(x.n||""),x.t,x.e].filter(Boolean).map(s=>s.toLowerCase());
  return q.toLowerCase().split(sp).filter(Boolean).every(w=>f.some(s=>TH.test(w)?s.includes(w):s.split(sp).some(p=>p.startsWith(w))))}
function renderLib(){
  document.getElementById("lib-list").classList.add("lib-grid");
  document.getElementById("lib-title").textContent=t(libMode&&libMode.like?"เปลี่ยนท่า":libMode?"เลือกท่า":"คลังท่า");
  const box=document.getElementById("lib-list");box.innerHTML="";
  const mine=EXLIB.filter(x=>x.id===libEdit||!libMode||!libMode.skip.has(x.id));
  const haveId=new Set(EXLIB.map(x=>x.id)),haveN=new Set(EXLIB.map(x=>(x.n||"").trim().toLowerCase()));
  const extra=(CAT||[]).filter(c=>!c.as&&!haveId.has(c.id)&&!haveN.has(c.n.toLowerCase())).map(c=>Object.assign({cat:1},c));
  const q=libQ.trim().toLowerCase(),hit=x=>!q||x.id===libEdit||exHit(x,q);
  const all=mine.concat(extra).filter(hit).filter(x=>Object.keys(libF).every(k=>!libF[k]||(k==="t"?(musOf(x)[0]||[]).includes(libF.t):fval(x,k)===libF[k]))).filter(x=>libEq==="all"||(libEq==="here"?canDo(x):(x.z||"🔩")===libEq));
  const count={};all.forEach(x=>{const g=groupOf(x);count[g]=(count[g]||0)+1});
  const chips=document.getElementById("lib-groups");chips.innerHTML="";
  [["all","ทั้งหมด"],...GROUPS].forEach(([g,l])=>{if(g!=="all"&&!count[g])return;const b=document.createElement("button");b.className="chip";b.setAttribute("aria-pressed",libGroup===g);
    b.innerHTML=`${esc(t(l))} <small>${g==="all"?all.length:count[g]}</small>`;b.addEventListener("click",()=>{libGroup=g;renderLib()});chips.appendChild(b)});
  const qi=document.getElementById("lib-q");if(qi)qi.placeholder=lang==="th"?`ค้นหา ${(mine.length+extra.length).toLocaleString()} ท่า`:`Search ${(mine.length+extra.length).toLocaleString()} exercises`;libTabScroll();
  const eq=document.getElementById("lib-eq");if(eq){eq.innerHTML="";[...(hereLoc().eq.length<EQ_ALL.length?[["here",`${hereLoc().icon||"📍"} ${t(hereLoc().name)}`]]:[]),["all","ทุกอุปกรณ์"],["🔩","🔩 "+t("เครื่อง")],["🏋️","🏋️ "+t("ดัมเบล/บาร์")],["🔗","🔗 "+t("เคเบิล")]].forEach(([k,l])=>{const b=document.createElement("button");b.className="chip";b.setAttribute("aria-pressed",libEq===k);b.textContent=t(l);b.addEventListener("click",()=>{libEq=k;renderLib()});eq.appendChild(b)})}
  renderFilt();
  const order=g=>GROUPS.findIndex(q=>q[0]===g);
  const pm=x=>(musOf(x)[0]||[])[0],like=libMode&&libMode.like?pm(libMode.like):null,L0=libMode&&libMode.like,lw=(L0?(L0.n||"").toLowerCase().split(/[^a-z]+/).filter(w=>w.length>2):[]).map(w=>[w,Math.log((all.length+1)/(all.filter(x=>(x.n||"").toLowerCase().includes(w)).length+1))]),le=L0?libEqTxt(L0):"",RK=new Map(),
    rk=x=>{if(!like)return 0;let v=RK.get(x);if(v!==undefined)return v;const n=(x.n||"").toLowerCase();   // swap: same primary muscle, then shared name words + same equipment, stretches last
      v=(pm(x)===like?0:100)+(/stretch/.test(n)?50:0)-lw.reduce((a,[w,k])=>a+(n.includes(w)?k*3:0),0)-(le&&libEqTxt(x)===le?2:0);RK.set(x,v);return v};
  const items=window.__libAll=all.filter(x=>x.id===libEdit||libGroup==="all"||groupOf(x)===libGroup).sort((a,b)=>order(groupOf(a))-order(groupOf(b))||rk(a)-rk(b)||(a.n||"").localeCompare(b.n||""));
  const hint=document.createElement("p");hint.className="note";
  const MAX=80,shown=items.filter(x=>!x.cat).concat(items.filter(x=>x.cat)).sort((a,b)=>rk(a)-rk(b)).slice(0,MAX).sort((a,b)=>order(groupOf(a))-order(groupOf(b))||rk(a)-rk(b)||(a.cat||0)-(b.cat||0)||(a.n||"").localeCompare(b.n||""));
  hint.textContent=t(!all.length?"ไม่มีท่าอื่นให้เลือก สร้างท่าใหม่ได้เลย":!items.length?"ไม่มีท่าในหมวดนี้":libMode?"แตะท่าเพื่อเลือก":"แตะท่าเพื่อแก้ไข")+(shown.some(x=>!x.cat&&!gifOf(x))?" · "+t("แตะค้างการ์ดเพื่อเปลี่ยนรูป"):"")+(like&&libMode.like.n?(lang==="th"?` · ท่าคล้าย ${libMode.like.n} ขึ้นก่อน`:` · similar to ${libMode.like.n} first`):"")
    +(items.length>MAX?` · ${t("แสดง")} ${MAX}/${items.length} — ${t("พิมพ์เพื่อค้นหาเพิ่ม")}`:"")+(catLoading?" · "+t("กำลังโหลดท่า…"):"");box.appendChild(hint);
  let lastG=null;
  shown.forEach(x=>{
    if(x.cat){const g=groupOf(x);if(libGroup==="all"&&g!==lastG){lastG=g;const h=document.createElement("div");h.className="pick-h";h.textContent=groupName(g);box.appendChild(h)}
      const b=document.createElement("button");b.className="prog lib-row";
      b.innerHTML=libCard(x,0);
      b.addEventListener("click",()=>{const y=adoptCat(x);if(libMode){const m=libMode;closeLib();m.onPick(y)}else{libEdit=y.id;renderLib()}});box.appendChild(b);return}const g=groupOf(x);if(libGroup==="all"&&g!==lastG){lastG=g;const h=document.createElement("div");h.className="pick-h";h.textContent=groupName(g);box.appendChild(h)}
    if(x.id===libEdit){box.appendChild(libForm(x));return}
    const used=libUsed(x.id);const b=document.createElement("button");b.className="prog lib-row";
    b.innerHTML=libCard(x,used.length);if(CAT)libHold(b,x);
    b.addEventListener("click",()=>{if(libMode){const m=libMode;closeLib();m.onPick(x)}else{libEdit=x.id;renderLib()}});box.appendChild(b)})}
document.getElementById("lib-new").addEventListener("click",()=>{
  EXLIB=EXLIB.filter(libNamed);const x={id:"c"+Date.now().toString(36),n:"",z:"🔩"};if(libGroup!=="all")x.g=libGroup;EXLIB.push(x);libEdit=x.id;renderLib();
  const inp=document.querySelector('#lib-list [data-f="n"]');if(inp){inp.scrollIntoView({block:"center"});inp.focus()}});
document.getElementById("lib-close").addEventListener("click",()=>txLeave(closeLib));
function renderFilt(){const tog=document.getElementById("lib-ftog"),box=document.getElementById("lib-filt");if(!tog)return;
  const n=Object.values(libF).filter(Boolean).length;tog.innerHTML=`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>${n?`<i>${n}</i>`:""}`;tog.setAttribute("aria-label",t("ตัวกรอง"));tog.setAttribute("aria-expanded",libFOpen);tog.setAttribute("aria-pressed",!!n);
  box.hidden=!libFOpen;if(!libFOpen)return;box.innerHTML="";
  [["b","หมวด"],["e","อุปกรณ์"],["t","กล้ามเป้าหมาย"]].forEach(([k,l])=>{const vals=k==="t"?MUS_KEYS.slice():[...new Set((CAT||[]).map(c=>c[k]).filter(Boolean))].sort();if(!vals.length)return;
    const sec=document.createElement("div");sec.innerHTML=`<h4>${t(l)}</h4><div class="chips"></div>`;const row=sec.lastChild;
    vals.forEach(v=>{const b=document.createElement("button");b.className="chip";b.setAttribute("aria-pressed",libF[k]===v);b.textContent=k==="t"?t(MUS_NAME[v]):capW(v);
      b.addEventListener("click",()=>{libF[k]=libF[k]===v?"":v;renderLib()});row.appendChild(b)});box.appendChild(sec)});
  if(n){const c=document.createElement("button");c.className="btn sm ghost";c.textContent=t("ล้างตัวกรอง");c.addEventListener("click",()=>{libF={b:"",e:"",t:""};renderLib()});box.appendChild(c)}}
document.getElementById("lib-ftog").addEventListener("click",()=>{libFOpen=!libFOpen;renderLib()});
document.getElementById("lib-q").addEventListener("input",ev=>{libQ=ev.target.value;renderLib()});
document.getElementById("lib-open").addEventListener("click",()=>openLib());

/* ---------- muscle picker for one exercise (opened from the exercise editors) ---------- */
function openMusPick(id,name,after){const x=EXLIB.find(q=>q.id===id)||{id,n:name};
  const draw=b=>{const [p,s]=musOf(x);b.querySelector(".mus-fig").innerHTML=bodySVG(p,s,170);
    b.querySelectorAll("[data-mus]").forEach(c=>{const m=c.dataset.mus;c.className="chip mchip "+(p.includes(m)?"p":s.includes(m)?"s":"")})};
  openGen("💪 "+esc(name),`<small class="note">${t("แตะ 1 ครั้ง = หลัก, 2 = รอง, 3 = ไม่โดน")}</small><div class="mus-fig"></div>
    <div class="chips">${MUS_KEYS.map(m=>`<button class="chip mchip" data-mus="${m}">${t(MUS_NAME[m])}</button>`).join("")}</div>
`,b=>{txBegin("gen",{onEnd:()=>{genBack();if(after)after()}});draw(b);
    b.querySelectorAll("[data-mus]").forEach(c=>c.addEventListener("click",()=>{const [p0,s0]=musOf(x),m=c.dataset.mus;let p=p0.filter(q=>q!==m),s=s0.filter(q=>q!==m);
      if(p0.includes(m))s.push(m);else if(!s0.includes(m))p.push(m);
      if(!EXLIB.some(q=>q.id===id)){EXLIB.push({...x});}libUpdate(id,{mp:p,ms:s});x.mp=p;x.ms=s;draw(b);if(after)after()}))})}

/* "Copy prompt for AI": the exercises in the current filter, grouped by target muscle, + the programs JSON format */
function libAIPrompt(){const L=(window.__libAll||[]),by={};L.forEach(x=>{const tg=((musOf(x)[0]||[])[0]&&(EN[MUS_NAME[musOf(x)[0][0]]]||MUS_NAME[musOf(x)[0][0]]))||"other";(by[tg]=by[tg]||[]).push(x.n+(x.e?` (${x.e})`:""))});
  const parts=Object.keys(by).sort().map(k=>`### ${k} (${by[k].length})\n`+by[k].slice(0,40).map(n=>"- "+n).join("\n"));
  let base="";try{base=aiPrompt("prog").split("## Task")[0]}catch(e){}
  return [base,"## Exercises I can use (grouped by target muscle)","Pick exercises ONLY from this list and keep the names exactly as written.","",...parts,"","## Task: build my weekly workout programs","Balance the target muscles across the week, respect recovery, and use the places above.","","### Reply format (required)","Explain briefly, then put the plan in ONE ```json code block matching exactly:","```json",AI_PROG_SCHEMA.replace("one of: PLACES","one of my place ids").replace(/\s*\/\/.*$/gm,""),"```"].join("\n")}
document.addEventListener("click",async e=>{if(!(e.target.closest&&e.target.closest("[data-libai]")))return;const txt=libAIPrompt();let ok=false;try{await navigator.clipboard.writeText(txt);ok=true}catch(_){}
  if(ok)toast("✓ "+t("คัดลอกแล้ว — วางในแชทบอท แล้วเอาคำตอบไปวางที่ Ask AI ใน Train"));else{const ta=document.createElement("textarea");ta.className="ai-md";ta.value=txt;document.getElementById("lib-filt").after(ta);ta.select()}});
Object.assign(EN,{"คัดลอก prompt ให้ AI จัดโปรแกรม":"Copy prompt: AI builds programs","จากท่าที่กรองไว้ แยกตามกล้ามเป้าหมาย":"From the filtered exercises, grouped by target muscle","คัดลอกแล้ว — วางในแชทบอท แล้วเอาคำตอบไปวางที่ Ask AI ใน Train":"Copied — paste into a chatbot, then paste its reply into Ask AI on Train"});
