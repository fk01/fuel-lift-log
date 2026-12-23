// rest-pause.js — the set sheet: tap a set number → enter the reps (a plain set, one round). Rest-pause / myo-reps = several mini-rounds (8+4+3+2) with a short rest, ONE set: add rounds or take last time's. Entered once, after the set (no timer).
// Classic script: shares globals with the other files in /js (load order is set in index.html).
// Row keeps `reps` = total (so volume, PR, history keep working) and `mini` = [8,4,3,2].
// Each round is a pair [weight × reps] (mock tab 75): `kg` = round 1's weight; `miniKg` = [kg per round] only when the rounds' weights differ (drop-set style). setVol() in core.js sums it.
Object.assign(EN,{"รอบ":"Round","ครั้ง_r":"reps","นับเป็น 1 เซ็ต":"counts as 1 set","เป้า_r":"target","ลด_r":"Less, round","เพิ่ม_r":"More, round","ลบ_r":"Remove round","เพิ่มรอบ":"Add round","ใช้แบบครั้งก่อน":"Same as last time","บันทึกเซ็ต":"Save","ใส่จำนวนครั้ง":"Enter reps","เล่นต่อเนื่อง พักสั้นๆ นับในใจ จนรอบไหนได้ไม่ถึง 5 ครั้งก็หยุด แล้วค่อยมากรอกทีเดียว":"Keep going with short rests, count in your head, stop when a round is under 5 reps, then enter it all at once","ไม่พบเซ็ตนี้ ลองใหม่":"Set not found, try again","เวลาตอนนี้":"Time now","น้ำหนัก_r":"Weight","ลดน้ำหนัก_r":"Less weight","เพิ่มน้ำหนัก_r":"More weight","บันทึกเซ็ต_t":"Log set","ครั้ง_d":"Reps","ลดครั้ง_r":"Fewer reps","เพิ่มครั้ง_r":"More reps","เพิ่มรอบ · Rest-pause":"Add round · Rest-pause","Rest-pause = เล่นจนเกือบหมดแรง พักสั้นๆ 10–15 วิ แล้วเล่นต่อ นับรวมเป็นเซ็ตเดียว":"Rest-pause = go close to failure, rest 10–15 s, keep going; it all counts as one set"});
(()=>{
const box=document.getElementById("exs");if(!box)return;
const MIN_REPS=5,MAX_ROUNDS=8;   // a round under 5 reps = out of gas: stop there (a hint only; rounds are entered after the set)
const bolt='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="currentColor"/></svg>';
let st=null;   // st = {card,e,i,R:[rounds],L:[last session rounds]|null}

function cardEx(card){const k=[...box.querySelectorAll(":scope>.ex")].indexOf(card);return sessEx()[k]}
function rowsOf(e){return (draft.ex||{})[e.id]||[]}

/* ---- row buttons + captions ---- */
function wire(){box.querySelectorAll(":scope>.ex").forEach(card=>{
  const e=cardEx(card);if(!e)return;
  card.querySelectorAll(".rps-cap").forEach(x=>x.remove());
  rowsOf(e).forEach((r,i)=>{if(!Array.isArray(r.mini)||r.mini.length<2||r.mini.reduce((x,y)=>x+y,0)!==+r.reps)return;
    const del=card.querySelector(`.ls-del[aria-label$=" ${i+1}"]`)||[...card.querySelectorAll(".ls-del")][i];if(!del)return;
    const c=document.createElement("button");c.type="button";c.className="rps-cap";c.setAttribute("data-layout-ignore","");
    const w=miniKgOk(r)?r.miniKg:null,u=e.u||"kg";
    c.innerHTML=`${bolt}<span>${r.myo?"Myo-Reps":"Rest-pause"} · ${w?esc(r.mini.map((x,k)=>`${toDisp(w[k],u)}×${x}`).join(" + ")):r.mini.join("+")}</span>`;c.addEventListener("click",()=>r.myo&&typeof window.openMyo==="function"?window.openMyo(card,e,i):open(card,e,i,r.mini));del.after(c)})})}
const mo=new MutationObserver(()=>{mo.disconnect();try{wire()}finally{mo.observe(box,{childList:true,subtree:true})}});
mo.observe(box,{childList:true,subtree:true});wire();
box.addEventListener("input",()=>{mo.disconnect();try{wire()}finally{mo.observe(box,{childList:true,subtree:true})}});   // typing a new total hides a stale caption

/* ---- sheet (mock tab 66 C): do every round first, then enter them all at once: one row per round with − / + ---- */
const sum=a=>a.reduce((x,y)=>x+y,0);
const clampN=v=>Math.max(0,Math.min(999,Math.floor(+v||0)));
// Rounds of this set in the last session before this workout's day (same exercise, same set number; else its last set): mini if it was a rest-pause set, else the plain reps.
function lastRounds(e,i){const before=draft.day||DAY;let l=null;for(const x of logs)if(x&&x.ex&&x.date<before&&Array.isArray(x.ex[e.id])&&x.ex[e.id].length&&(!l||x.date>=l.date))l=x;if(!l)return null;
  const s=l.ex[e.id],r=s[i]||s[s.length-1];if(!r)return null;return Array.isArray(r.mini)&&r.mini.length>1?r.mini.map(clampN):+r.reps>0?[clampN(r.reps)]:null}
// the weights of those rounds (display units), when that set had different weights per round
function lastKg(e,i){const before=draft.day||DAY;let l=null;for(const x of logs)if(x&&x.ex&&x.date<before&&Array.isArray(x.ex[e.id])&&x.ex[e.id].length&&(!l||x.date>=l.date))l=x;if(!l)return null;
  const s=l.ex[e.id],r=s[i]||s[s.length-1];return r&&miniKgOk(r)?r.miniKg.map(v=>toDisp(v,e.u||"kg")):null}
// Live wall clock hh:mm:ss on the sheet so the lifter can count the ~10s rests between rounds (one tick per second, only while the sheet is open).
const p2=n=>String(n).padStart(2,"0");
function clockHtml(){const d=new Date();return `<span class="rps-hm">${p2(d.getHours())}:${p2(d.getMinutes())}:</span><b class="rps-ss">${p2(d.getSeconds())}</b>`}
let clk=0;
function tick(){const c=document.getElementById("rps-clock"),sh=document.getElementById("gen-sheet");
  if(!st||!c||!sh||sh.hidden){clearTimeout(clk);clk=0;return}
  c.innerHTML=clockHtml();clk=setTimeout(tick,1000-Date.now()%1000+5)}
function startClock(){clearTimeout(clk);clk=setTimeout(tick,1000-Date.now()%1000+5)}
function render(){const body=document.getElementById("gen-body");if(!body||!st)return;
  const {e,i,R,L}=st,r=rowsOf(e)[i]||{},u=e.u||"kg",good=R.filter(x=>x>0),tot=sum(good);
  const one=R.length===1;   // one round = a plain set: a single "reps" row; rest-pause rounds are added on demand
  const K=st.K,kgv=k=>K[k]===""||K[k]==null?"":K[k];
  const repStep=(x,k)=>`<div class="rps-step"><button type="button" class="rps-pm" data-m="${k}" aria-label="${one?t("ลดครั้ง_r"):`${t("ลด_r")} ${k+1}`}">−</button><input type="number" readonly inputmode="none" data-pad="reps" class="rps-in" id="rps-in-${k}" data-k="${k}" value="${x}" aria-label="${one?t("ครั้ง_d"):`${t("รอบ")} ${k+1}`}"><button type="button" class="rps-pm" data-p="${k}" aria-label="${one?t("เพิ่มครั้ง_r"):`${t("เพิ่ม_r")} ${k+1}`}">+</button></div>`;
  // two rounds or more: each round is a pair [− kg +] × [− reps +]; round 1's weight is the set's weight (#rps-kg)
  const kgStepH=k=>`<div class="rps-step rps-ks"><button type="button" class="rps-pm" ${k?`data-km="${k}"`:'id="rps-kg-m"'} aria-label="${t("ลดน้ำหนัก_r")} ${t("รอบ")} ${k+1}">−</button><input type="number" readonly inputmode="none" data-pad="kg" class="rps-in rps-kgv" ${k?`id="rps-kg-${k}" data-kk="${k}"`:'id="rps-kg"'} value="${kgv(k)}" placeholder="0" aria-label="${t("น้ำหนัก_r")} ${t("รอบ")} ${k+1} (${u})"><button type="button" class="rps-pm" ${k?`data-kp="${k}"`:'id="rps-kg-p"'} aria-label="${t("เพิ่มน้ำหนัก_r")} ${t("รอบ")} ${k+1}">+</button></div>`;
  const rows=one?"":R.map((x,k)=>`<li class="rps-li2"><div class="rps-lh"><span class="rps-rl">${t("รอบ")} ${k+1}</span><button type="button" class="rps-x" data-x="${k}" aria-label="${t("ลบ_r")} ${k+1}">✕</button></div><div class="rps-pair">${kgStepH(k)}<span class="rps-xx">${esc(u)} ×</span>${repStep(x,k)}</div></li>`).join("");
  const row1=R.map((x,k)=>`<li><span class="rps-rl">${one?t("ครั้ง_d"):`${t("รอบ")} ${k+1}`}</span><div class="rps-step"><button type="button" class="rps-pm" data-m="${k}" aria-label="${one?t("ลดครั้ง_r"):`${t("ลด_r")} ${k+1}`}">−</button><input type="number" readonly inputmode="none" data-pad="reps" class="rps-in" id="rps-in-${k}" data-k="${k}" value="${x}" aria-label="${one?t("ครั้ง_d"):`${t("รอบ")} ${k+1}`}"><button type="button" class="rps-pm" data-p="${k}" aria-label="${one?t("เพิ่มครั้ง_r"):`${t("เพิ่ม_r")} ${k+1}`}">+</button></div>${R.length>1?`<button type="button" class="rps-x" data-x="${k}" aria-label="${t("ลบ_r")} ${k+1}">✕</button>`:'<span class="rps-x" aria-hidden="true"></span>'}</li>`).join("");
  const LK=st.LK,lastTxt=L?L.map((x,k)=>LK?`${LK[k]}×${x}`:x).join(" + "):"",sameLast=L&&L.join("+")===R.join("+")&&(!LK||LK.join("+")===K.join("+"));
  const last=L&&L.length>1&&!sameLast?`<button type="button" class="rps-last" id="rps-last">${t("ใช้แบบครั้งก่อน")} <b>${esc(lastTxt)}</b></button>`:"";
  body.querySelector(".rps")?.remove();
  body.insertAdjacentHTML("beforeend",`<div class="rps">
    <p class="rps-clock" id="rps-clock" role="timer" aria-label="${t("เวลาตอนนี้")}">${clockHtml()}</p>
    <p class="rps-sub"><b>${esc(e.n)}</b><span>${t("เซ็ต")} ${i+1}${e.r?` · ${t("เป้า_r")} ${esc(e.r)} ${t("ครั้ง_r")}`:""}</span></p>
    ${one?`<div class="rps-kg"><span class="rps-rl">${t("น้ำหนัก_r")}</span><div class="rps-step"><button type="button" class="rps-pm" id="rps-kg-m" aria-label="${t("ลดน้ำหนัก_r")}">−</button><input type="number" readonly inputmode="none" data-pad="kg" class="rps-in rps-kgv" id="rps-kg" value="${st.kg}" placeholder="0" aria-label="${t("น้ำหนัก_r")} (${u})"><button type="button" class="rps-pm" id="rps-kg-p" aria-label="${t("เพิ่มน้ำหนัก_r")}">+</button></div><span class="rps-u">${esc(u)}</span></div>`:""}
    ${last}<ol class="rps-rows">${one?row1:rows}</ol>
    ${R.length<MAX_ROUNDS?`<button type="button" class="rps-add" id="rps-add">+ ${t(one?"เพิ่มรอบ · Rest-pause":"เพิ่มรอบ")}</button>`:""}${one?`<p class="rps-what">${t("Rest-pause = เล่นจนเกือบหมดแรง พักสั้นๆ 10–15 วิ แล้วเล่นต่อ นับรวมเป็นเซ็ตเดียว")}</p>`:""}
    ${one?"":`<p class="rps-tot"><b id="rps-sum">${tot}</b> ${t("ครั้ง_r")} · <span id="rps-n">${good.length}</span> ${typeof lang!=="undefined"&&lang!=="th"?"rounds":"รอบ"} · ${t("นับเป็น 1 เซ็ต")}</p>`}
    <div class="actions sheet-act rps-act"><button type="button" class="btn" data-gen-close>${t("ยกเลิก")}</button><button class="btn primary" id="rps-save" type="button">✓ <span id="rps-save-t"></span></button></div>
    ${r.ok?`<div class="rps-foot"><button type="button" id="rps-clear">${t("ยกเลิกเซ็ตนี้")}</button></div>`:""}
    ${one?"":`<p class="rps-hint">${bolt}<span>${t("เล่นต่อเนื่อง พักสั้นๆ นับในใจ จนรอบไหนได้ไม่ถึง 5 ครั้งก็หยุด แล้วค่อยมากรอกทีเดียว").replace("5",MIN_REPS)}</span></p>`}
  </div>`);
  const sv=body.querySelector("#rps-save"),sync=()=>{const g=st.R.filter(x=>x>0),n=sum(g),sE=body.querySelector("#rps-sum"),nE=body.querySelector("#rps-n");if(sE)sE.textContent=n;if(nE)nE.textContent=g.length;
    sv.disabled=!(n>0);sv.querySelector("#rps-save-t").textContent=n>0?`${t("บันทึกเซ็ต")} · ${g.length>1?g.join("+")+" = ":""}${n} ${t("ครั้ง_r")}`:t("ใส่จำนวนครั้ง");if(typeof r5Sheet==="function")r5Sheet(body,st)};sync();
  const kgStep=u==="lb"?5:2.5,kgIn=body.querySelector("#rps-kg"),kgSet=v=>{st.kg=v===""?"":Math.max(0,Math.round(v*100)/100);st.K[0]=st.kg;kgIn.value=st.kg;sync()};
  const rkSet=(k,v)=>{st.K[k]=v===""?"":Math.max(0,Math.round(v*100)/100);const x=body.querySelector(`#rps-kg-${k}`);if(x)x.value=st.K[k];sync()};
  body.querySelectorAll("[data-kk]").forEach(x=>x.addEventListener("input",()=>rkSet(+x.dataset.kk,x.value===""?"":+x.value||0)));
  body.querySelectorAll("[data-km]").forEach(b=>b.addEventListener("click",()=>{const k=+b.dataset.km;rkSet(k,Math.max(0,(+st.K[k]||0)-kgStep))}));
  body.querySelectorAll("[data-kp]").forEach(b=>b.addEventListener("click",()=>{const k=+b.dataset.kp;rkSet(k,(+st.K[k]||0)+kgStep)}));
  kgIn.addEventListener("input",()=>kgSet(kgIn.value===""?"":+kgIn.value||0));
  body.querySelector("#rps-kg-m").addEventListener("click",()=>kgSet(Math.max(0,(+st.kg||0)-kgStep)));
  body.querySelector("#rps-kg-p").addEventListener("click",()=>kgSet((+st.kg||0)+kgStep));
  body.querySelectorAll(".rps-in:not(.rps-kgv)").forEach(inp=>inp.addEventListener("input",()=>{st.R[+inp.dataset.k]=clampN(inp.value);sync()}));
  body.querySelectorAll("[data-m]").forEach(b=>b.addEventListener("click",()=>{const k=+b.dataset.m;st.R[k]=Math.max(1,st.R[k]-1);render()}));
  body.querySelectorAll("[data-p]").forEach(b=>b.addEventListener("click",()=>{const k=+b.dataset.p;st.R[k]=Math.min(999,st.R[k]+1);render()}));
  body.querySelectorAll("[data-x]").forEach(b=>b.addEventListener("click",()=>{const k=+b.dataset.x;st.R.splice(k,1);st.K.splice(k,1);if(!st.K.length)st.K=[st.kg];st.kg=st.K[0];render()}));
  body.querySelector("#rps-add")?.addEventListener("click",()=>{const l=st.R[st.R.length-1]||parseInt(e.r,10)||8;st.R.push(Math.max(1,Math.round(l/2)));st.K.push(st.K[st.K.length-1]??st.kg);render()});   // a new round takes the weight of the round before it
  body.querySelector("#rps-last")?.addEventListener("click",()=>{st.R=L.slice();st.K=LK?LK.slice():L.map(()=>st.kg);st.kg=st.K[0];render()});
  sv.addEventListener("click",()=>{const ix=st.R.map((x,k)=>x>0?k:-1).filter(k=>k>=0),g=ix.map(k=>st.R[k]);if(!(sum(g)>0))return;
    if(isBlankWorkoutWeight(st.kg)&&(st.askKg||String(st.kg)!==String(st.kg0)&&(draft.fromHist||!allowsBlankWorkoutWeight(e)))){toast(t("ใส่น้ำหนักก่อนติ๊ก"));openPad(kgIn);return}   // weight cleared ON the sheet: same rule as the tick, ask here instead of after the sheet closed (an untouched blank keeps the tick's own rule, e.g. imported History rows)
    commit(g,ix.map(k=>st.K[k]===""||st.K[k]==null?st.kg:st.K[k]))});
  body.querySelector("#rps-clear")?.addEventListener("click",()=>{clearTimeout(clk);clk=0;const {card,e,i}=st,ok=card.isConnected?card.querySelector(`#ok-${CSS.escape(e.id)}-${i}`):null;st=null;closeGen();const row=rowsOf(e)[i];if(row){delete row.mini;delete row.miniKg;delete row.myo;delete row.rir}if(ok&&ok.checked)ok.click()})}
// returns true once the set is ticked. When its row is not on screen any more the sheet stays open, so nothing entered is lost.
// When the tick itself is refused (no weight) the sheet has already closed: returns false, and a Myo-Reps set in progress keeps its `live` on the row, so the card can resume it
function commit(rounds,kgs,myo){const {e,i,rir}=st,kgv=kgs&&kgs.length?kgs[0]:st.kg,u=e.u||"kg",id=CSS.escape(e.id),tot=sum(rounds);
  const card=[...box.querySelectorAll(":scope>.ex")][sessEx().findIndex(x=>x.id===e.id)];   // re-query by id: a sync or an undo replaces the program objects while the sheet is open
  const rp=card?.querySelector(`#rp-${id}-${i}`),ok=card?.querySelector(`#ok-${id}-${i}`),row=rowsOf(e)[i];
  if(!rp||!ok||!row){toast(t("ไม่พบเซ็ตนี้ ลองใหม่"));return false}
  clearTimeout(clk);clk=0;st=null;closeGen();
  const kb=card.querySelector(`#kg-${id}-${i}`);if(kb&&kgv!==undefined&&String(kgv)!==kb.value){kb.value=String(kgv);kb.dispatchEvent(new Event("input",{bubbles:true}))}   // weight changed on the sheet → the row's own kg box (same path as typing it)
  const was=ok.checked;rp.value=String(tot);rp.dispatchEvent(new Event("input",{bubbles:true}));
  if(rounds.length>1)row.mini=rounds.slice();else delete row.mini;   // after the input event: a typed total clears mini
  if(rounds.length>1&&kgs&&kgs.some(v=>String(v)!==String(kgs[0])))row.miniKg=kgs.map(v=>String(v===""?kgs[0]:v)===String(kgs[0])?+row.kg:fromDisp(String(v),u));else delete row.miniKg;   // weights per round only when they differ; round-1 weight = row.kg itself (a lb box keeps the stored kg, so miniKgOk holds)
  if(myo)row.myo=myo;else delete row.myo;   // Myo-Reps result: targets + why it ended (myo.js)
  if(typeof r5Commit==="function")r5Commit(e,i,row,rir);   // optional RIR + "new best" note (review5.js)
  if(!was)ok.click();   // the app's own tick → rest timer, fold, hero
  else{save("gymdraft",draft);renderEx();try{updWoBar();renderHero()}catch(_){}}
  save("gymdraft",draft);return !!row.ok}
// A set needs a weight before it can be ticked (same rule as the tick). Fill it the way the tick does: previous set, else the greyed suggestion; none → "ask": Save waits for a weight (tapping it with none shows the keypad).
function ensureKg(card,e,i){const rows=rowsOf(e),r=rows[i];
  if(draft.fromHist&&r.kg==="")return "ask";   // History edit: a cleared ("") weight is refused by the tick even for bodyweight (workout.js needsWeight) → ask on the sheet
  if(allowsBlankWorkoutWeight(e)||!isBlankWorkoutWeight(r.kg))return true;
  const kb=card.querySelector(`#kg-${CSS.escape(e.id)}-${i}`);if(!kb)return true;
  if(draft.fromHist)return "ask";   // history edit: the tick would refuse a blank weight after the sheet closed → ask for it on the sheet
  const prev=rows.slice(0,i).reverse().find(q=>+q.kg>0),ph=+kb.placeholder,v=prev?toDisp(prev.kg,e.u||"kg"):ph>0?ph:null;
  if(v==null)return "ask";   // no weight to fill: open the sheet and ask for it there (the card has no weight box to type in any more, mock tab 75)
  kb.value=String(v);kb.dispatchEvent(new Event("input",{bubbles:true}));return true}
// the reps the row suggests (its greyed placeholder = the target, else the program reps)
function suggest(card,e,i){const rp=card.querySelector(`#rp-${CSS.escape(e.id)}-${i}`),ph=clampN(rp&&rp.placeholder);return ph>0?ph:parseInt(e.r,10)||8}
function open(card,e,i,prefill){const r=rowsOf(e)[i];if(!r)return;
  const ask=ensureKg(card,e,i)==="ask";
  const L=lastRounds(e,i),typed=clampN(r.reps);
  const kb=card.querySelector(`#kg-${CSS.escape(e.id)}-${i}`);
  const kg0=kb?kb.value:toDisp(r.kg,e.u||"kg");
  const RR=prefill&&prefill.length?prefill.map(clampN):typed>0?[typed]:[suggest(card,e,i)];
  st={card,e,i,L,LK:L&&L.length>1?lastKg(e,i):null,K:prefill&&prefill.length>1&&miniKgOk(r)&&r.miniKg.length===RR.length?r.miniKg.map(v=>toDisp(v,e.u||"kg")):RR.map(()=>kg0),kg:kg0,kg0,rir:r.rir!=null&&r.rir!==""?+r.rir:null,R:RR};   // prefill: this set's rounds (editing) > reps typed > the row's suggestion as ONE round (a plain set; last session's rounds stay one tap away)
  st.askKg=ask;
  openGen(t("บันทึกเซ็ต_t"),"",()=>{render();startClock()})}   // no keypad on open (user 2026-12-17: it popped up before they could see the sheet); a blank weight is asked for when Save is tapped
window.openRestPause=open;
// myo.js runs its own sheet but starts from the same weight rule and saves through the same path (tick, rest timer, new best)
window.rpsStartKg=(card,e,i)=>{const ask=ensureKg(card,e,i)==="ask",kb=card.querySelector(`#kg-${CSS.escape(e.id)}-${i}`);return{ask,kg:kb?kb.value:toDisp(rowsOf(e)[i].kg,e.u||"kg")}};
window.rpsCommit=(e,i,rounds,kg,myo)=>{const r=rowsOf(e)[i]||{};st={e,i,kg,rir:r.rir!=null&&r.rir!==""?+r.rir:null};const ok=commit(rounds,rounds.map(()=>kg),myo);if(!ok)st=null;return ok};
})();
