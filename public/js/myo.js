// myo.js — Myo-Reps set: one activation set, then mini-sets with short timed rests until a mini-set misses its reps or the last one is done. All of it = ONE set.
// Steps: weight + first set → rest 40 s → mini-set (one tap: all reps / fewer) → rest 20 s → … → result (table, advice for next time) → save.
// While it runs, the state lives on the set's row (`live`), so closing the sheet or reloading keeps the place and the clock.
// Saved like a rest-pause set: reps = total, mini = [12,3,3,3,2]; plus myo = {lo,hi,t,m,end}: the targets of that day and why it ended (full | miss | form | pain).
// Classic script: loads after rest-pause.js (weight rule + save path) and before tick-left.js, shares globals with the other files in /js.
(()=>{
const box=document.getElementById("exs");if(!box)return;
const L=(th,en)=>typeof lang!=="undefined"&&lang==="th"?th:en;
const sum=a=>a.reduce((x,y)=>x+y,0),clampN=v=>Math.max(0,Math.min(99,Math.floor(+v||0)));
const range=r=>{const m=String(r||"").match(/\d+/g)||[9,12];return{lo:+m[0],hi:+(m[1]||m[0])}};
const isDb=e=>{try{return eqOf(e).includes("db")||/dumbbell/i.test(e.n||"")}catch(_){return false}};
const stepKg=(e,u)=>u==="lb"?(isDb(e)?2.5:5):isDb(e)?1:2.5;   // smallest usual jump: dumbbells 1 kg, machines and cables 2.5 kg
let S=null,iv=0;   // S = {sid,e,i,u,c,lo,hi,kg,ask,R:[first set, mini…],ph,end,tot,stop,why}; sid marks the row this sheet started, so a cancelled workout never gets an old set written into it

/* ---------- rules ---------- */
// why the set ended, from the reps and the reason picked
function endOf(R,c,stop){if(stop)return stop;return R.length-1>=c.max&&R.slice(1).every(x=>x>=c.reps)?"full":"miss"}
const fullMinis=(R,t)=>R.slice(1).filter(x=>x>=t).length;
// next time: pain / form first, then the first set, then the mini-sets
function advise(e,u,kg,R,q){const w=+kg||0,s=stepKg(e,u),up=Math.round((w+s)*100)/100,dn=Math.max(0,Math.round((w-s)*100)/100);
  if(q.end==="pain"||q.end==="form")return{k:"stop",kg:w,h:q.end==="pain"?L("เจ็บ: หยุดท่านี้ก่อน","Pain: stop this exercise"):L("ฟอร์มเสีย: พอแค่นี้","Form broke: stop here"),p:L("ครั้งหน้าอย่าเพิ่มน้ำหนัก เช็กการฟื้นตัวก่อนเล่น","Don't add weight next time; check your recovery first")};
  if(!w)return{k:"same",kg:0,h:R[0]<q.lo?L("ครั้งหน้าลดครั้งหรือใช้ท่าที่ง่ายกว่า","Next time: fewer reps or an easier version"):q.end==="full"&&R[0]>=q.hi?L("ครั้งหน้าเพิ่มครั้งหรือถือน้ำหนัก","Next time: more reps or hold a weight"):L("ครั้งหน้าเล่นเท่าเดิม","Next time: the same again"),p:L(`เซ็ตแรกได้ ${R[0]} เป้า ${q.lo}–${q.hi}`,`First set ${R[0]}, target ${q.lo}–${q.hi}`)};   // no weight on it
  if(R[0]<q.lo)return{k:"down",kg:dn,h:L(`ครั้งหน้าลดเหลือ ${dn} ${u}`,`Next time: ${dn} ${u}`),p:L(`เซ็ตแรกได้ ${R[0]} ต่ำกว่าเป้า ${q.lo}`,`First set was ${R[0]}, under the ${q.lo} target`)};
  if(q.end==="full"&&R[0]>=q.hi)return{k:"up",kg:up,h:L(`ครั้งหน้าเพิ่มเป็น ${up} ${u}`,`Next time: ${up} ${u}`),p:L(`ครบ ${q.hi} + ${q.t}×${q.m} แล้ว`,`You hit ${q.hi} + ${q.t}×${q.m}`)};
  return{k:"same",kg:w,h:L(`ครั้งหน้าใช้ ${w} ${u} เท่าเดิม`,`Next time: stay at ${w} ${u}`),p:q.end==="full"?L(`เพิ่มเมื่อเซ็ตแรกถึง ${q.hi} ครั้ง`,`Go up once the first set reaches ${q.hi}`):L(`เพิ่มเมื่อได้ ${q.hi} + ${q.t}×${q.m} ครบ`,`Go up once you hit ${q.hi} + ${q.t}×${q.m}`)}}
const roundsOf=s=>Array.isArray(s&&s.mini)&&s.mini.length>1?s.mini.map(clampN):[clampN(s&&s.reps)];
const lastMyo=(e,last)=>{const s=last&&last.sets&&last.sets.find(x=>x&&x.myo);return s?{s,R:roundsOf(s)}:null};
// card line: what last time's result says about today's weight
window.myoCard=function(e,last,u){const l=lastMyo(e,last);if(!l||!(+l.s.kg>0))return"";
  const a=advise(e,u,toDisp(l.s.kg,u),l.R,l.s.myo),rows=(draft.ex||{})[e.id]||[],left=rows.filter(r=>!hasWork(r));if(!left.length)return"";
  if(a.k==="stop")return `<span class="r5-e1">${l.s.myo.end==="pain"?L("ครั้งก่อนเจ็บ เช็กก่อนเล่น","Pain last time: check first"):L("ครั้งก่อนฟอร์มเสีย อย่าเพิ่มน้ำหนัก","Form broke last time: don't add weight")}</span>`;
  if(a.k==="same"||left.every(r=>+toDisp(r.kg,u)===a.kg))return `<span class="r5-up on">✓ ${L("วันนี้","Today")} ${a.kg} ${esc(u)}</span>`;
  return `<button type="button" class="r5-up" data-r5up="${a.kg}" aria-label="${L("ใช้","Use")} ${a.kg} ${esc(u)}">${a.k==="up"?"↑":"↓"} ${L("ลอง","Try")} ${a.kg} ${esc(u)}</button>`};

/* ---------- state ---------- */
const rowOf=()=>S&&((draft.ex||{})[S.e.id]||[])[S.i];
const mine=()=>{const r=rowOf();return !!r&&!r.ok&&!!r.live&&r.live.sid===S.sid};
const shown=()=>{const sh=document.getElementById("gen-sheet");return !!sh&&!sh.hidden&&!!document.querySelector("#gen-body .myo")};
function keep(first){const r=rowOf();if(!r||r.ok||!first&&!mine())return;r.live={sid:S.sid,man:S.manual?1:0,ask:S.ask?1:0,q:{lo:S.lo,hi:S.hi,t:S.c.reps,m:S.c.max},u:S.u,kg:S.kg,R:S.R.slice(),ph:S.ph,end:S.end||0,tot:S.tot||0,stop:S.stop||""};save("gymdraft",draft)}
// the workout is being saved with a set left half way: the rounds done so far are the set. Returns {blank: one of them still needs its weight, undo: puts the rows back when the save is refused}
window.myoSettle=function(d){const old=[];let blank=false;Object.values((d&&d.ex)||{}).flat().forEach(r=>{const v=r&&!r.ok&&r.live;if(!v||!v.R||!v.R.length)return;old.push([r,{...r}]);const none=v.kg==="",was=r.kg;if(none&&(v.ask||d.fromHist&&was!=null))blank=true;   // a history edit refuses every cleared weight, bodyweight too; an imported row that never had one keeps its null
  const R=v.R.filter((x,k)=>!k||x>0),q=v.q||{lo:9,hi:12,t:MYO_DEF.reps,m:MYO_DEF.max};r.kg=none?was==null?was:"":fromDisp(String(v.kg),v.u);r.reps=sum(R);if(R.length>1)r.mini=R;else delete r.mini;delete r.miniKg;
  r.myo={lo:q.lo,hi:q.hi,t:q.t,m:q.m,end:endOf(v.R,{reps:q.t,max:q.m},v.stop)};r.ok=true;delete r.live});
  return{blank,undo:()=>old.forEach(([r,o])=>{Object.keys(r).forEach(k=>delete r[k]);Object.assign(r,o)})}};
function rest(sec,first){S.ph="rest";S.tot=sec;S.end=Date.now()+sec*1000;keep(first);clock()}
function clock(){clearInterval(iv);iv=setInterval(()=>{if(!S||S.ph!=="rest"){clearInterval(iv);return}
  if(!mine()){clearInterval(iv);if(shown())closeGen();S=null;return}   // the workout was cancelled or replaced while this ran
  const left=(S.end-Date.now())/1000;
  if(left<=0){clearInterval(iv);S.ph="mini";keep();try{beep()}catch(_){}if(shown())render();else wire();return}   // closed, or another sheet is open: only the beep and the card line
  if(shown())paint(left)},200)}
function paint(left){const c=document.getElementById("myo-cd"),f=document.getElementById("myo-fill");if(c){const v=String(Math.ceil(left));if(c.textContent!==v)c.textContent=v}if(f)f.style.transform=`scaleX(${Math.max(0,Math.min(1,left/S.tot))})`}
const sound=()=>{try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();actx.resume()}catch(_){}};   // iOS: sound must be unlocked by a tap before the timer needs it
function log(n){const c=S.c;S.R.push(n);S.why=false;if(n<c.reps||S.R.length-1>=c.max){S.ph="done";keep();render()}else{rest(c.rest);render()}}

/* ---------- views ---------- */
function track(){const {R,c,ph}=S,k=R.length;   // where am I: first set + one cell per mini-set
  const cell=(n,lab,v,cls)=>`<li class="${cls}"><small>${lab}</small><b>${v}</b></li>`;
  return `<ol class="myo-track" data-layout-ignore style="--n:${c.max}">${cell(0,L("เซ็ตแรก","First"),R.length?R[0]:"·",R.length?R[0]<S.lo?"low":"ok":"now")}${Array.from({length:c.max},(_,j)=>{const x=R[j+1],now=ph!=="act"&&ph!=="done"&&j+1===k;return cell(j+1,j+1,x==null?"·":x,x==null?now?"now":"":x>=c.reps?"ok":"low")}).join("")}</ol>`}
const stepper=(id,lab,val,unit,pad)=>`<div class="rps-kg"><span class="rps-rl">${lab}</span><div class="rps-step"><button type="button" class="rps-pm" data-dec="${id}" aria-label="− ${lab}">−</button><input type="number" readonly inputmode="none" data-pad="${pad}" class="rps-in${pad==="kg"?" rps-kgv":""}" id="${id}" value="${val}" placeholder="0" aria-label="${lab}${unit?` (${unit})`:""}"><button type="button" class="rps-pm" data-inc="${id}" aria-label="+ ${lab}">+</button></div><span class="rps-u">${unit}</span></div>`;
function vAct(){const {c,u}=S;return `${stepper("myo-kg",L("น้ำหนัก","Weight"),S.kg,esc(u),"kg")}${stepper("myo-a",L("ทำได้","Reps done"),S.a,L("ครั้ง","reps"),"reps")}
  <p class="myo-note">${L(`ยกให้ได้ ${S.lo}–${S.hi} ครั้ง จนเกือบหมดแรง แล้วพัก ${c.first} วิ`,`Aim for ${S.lo}–${S.hi} reps, close to failure, then rest ${c.first} s`)}</p>
  <button type="button" class="btn primary myo-go" id="myo-start">${L("จบเซ็ตแรก เริ่มพัก","Done, start rest")} ${c.first} ${L("วิ","s")}</button>
  <button type="button" class="myo-lnk" id="myo-all">${L("เล่นจบแล้ว กรอกทีเดียว","Already finished? Enter it all at once")}</button>`}
function vRest(){const n=S.R.length;return `<div class="myo-cd"><small>${L("พัก","Rest")}</small><b id="myo-cd" role="timer">${Math.max(0,Math.ceil((S.end-Date.now())/1000))}</b><div class="myo-bar"><i id="myo-fill"></i></div></div>
  <p class="myo-next">${L("ต่อไป","Next")} <b>Mini ${n}</b> · ${S.c.reps} ${L("ครั้ง","reps")} · ${esc(String(S.kg))} ${esc(S.u)}</p>
  <button type="button" class="btn myo-go" id="myo-skip">${L("พร้อมแล้ว เริ่มเลย","Ready, start now")}</button>${foot()}`}
function vMini(){const n=S.R.length,c=S.c;return `<div class="myo-cd"><small>Mini ${n} ${L("จาก","of")} ${c.max}</small><b>${c.reps}</b><span>${L("ครั้ง","reps")} · ${esc(String(S.kg))} ${esc(S.u)}</span></div>
  <button type="button" class="btn primary myo-go myo-big" data-n="${c.reps}">✓ ${L("ครบ","Got all")} ${c.reps} ${L("ครั้ง","")}</button>
  <div class="myo-less" style="--n:${Math.min(c.reps,5)}"><span>${L("ไม่ครบ ได้แค่","Fewer: got")}</span>${Array.from({length:c.reps},(_,k)=>c.reps-1-k).slice(0,5).map(k=>`<button type="button" data-n="${k}" aria-label="${L("ได้","Got")} ${k} ${L("ครั้ง จบท่านี้","reps, end set")}">${k}</button>`).join("")}</div>${foot()}`}
// stop early (form / pain) and undo the last tap: both reachable while resting and lifting
function foot(){return S.why?`<div class="myo-why" role="group" aria-label="${L("หยุดเพราะ","Stop because")}"><button type="button" data-stop="form">${L("ฟอร์มเสีย","Form broke")}</button><button type="button" data-stop="pain">${L("เจ็บ","Pain")}</button><button type="button" data-nostop>${L("เล่นต่อ","Keep going")}</button></div>`
  :`<div class="myo-foot"><button type="button" id="myo-undo">${L("แก้ที่กดล่าสุด","Undo last tap")}</button><button type="button" id="myo-stop">${L("หยุดก่อน","Stop early")}</button></div>`}
// result: rows can be corrected; a mini-set opens only after the one before it was complete
function vDone(){const {R,c,u,e}=S,q=resOf(),a=advise(e,u,S.kg,R,q),tot=sum(R),vol=Math.round((+S.kg||0)*tot*10)/10,ended=R.length>1&&R[R.length-1]<c.reps?R.length-1:0;
  const row=(k,lab,tg)=>{const has=k<R.length,open=has||k===R.length&&!S.stop&&(k===1||R[k-1]>=c.reps),v=has?R[k]:null;
    const stt=!has?(open?"":`<span class="mut">${L("ข้าม","skipped")}</span>`):k===0?(v>=S.lo?ok:`<span class="low">${L("ต่ำกว่าเป้า","under")}</span>`):v>=c.reps?ok:`<span class="low">${L("จบ","end")}</span>`;
    return `<tr class="${open?"":"off"}"><th scope="row">${lab}</th><td class="tg">${tg}</td><td class="ac"><span class="myo-st">${open?`<button type="button" data-rd="${k}" aria-label="− ${lab}"${has?"":" disabled"}>−</button><b>${has?v:"–"}</b><button type="button" data-ru="${k}" aria-label="+ ${lab}">+</button>`:"<b>–</b>"}</span></td><td class="myo-sx">${stt}</td></tr>`};
  const ok=`<svg viewBox="0 0 24 24" width="20" height="20" role="img" aria-label="${L("ครบ","done")}"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const r=rowOf()||{};
  return `${S.manual?stepper("myo-kg",L("น้ำหนัก","Weight"),S.kg,esc(u),"kg"):""}<table class="myo-tb"><thead><tr><th scope="col">${L("เซ็ต","Set")}</th><th scope="col">${L("เป้า","Target")}</th><th scope="col">${L("ทำได้","Actual")}</th><th scope="col"><span class="myo-vh">${L("สถานะ","Status")}</span></th></tr></thead><tbody>${row(0,L("เซ็ตแรก","First set"),`${S.lo}–${S.hi}`)}${Array.from({length:c.max},(_,j)=>row(j+1,`Mini ${j+1}`,c.reps)).join("")}</tbody></table>
  <div class="myo-sum"><span><b>${tot}</b><small>${L("ครั้งรวม","total reps")}</small></span><span><b>${vol.toLocaleString()}</b><small>${esc(u)}${isDb(e)?L(" ต่อข้าง"," per side"):""}</small></span><span><b>${fullMinis(R,c.reps)}/${c.max}</b><small>${L("Mini ครบ","full minis")}</small></span></div>
  <div class="myo-adv ${a.k}"><b>${a.k==="up"?"↑ ":a.k==="down"?"↓ ":""}${esc(a.h)}</b><span>${esc(a.p)}</span></div>
  <div class="actions sheet-act rps-act"><button type="button" class="btn" data-gen-close>${t("ยกเลิก")}</button><button type="button" class="btn primary" id="myo-save"${tot>0?"":" disabled"}>✓ ${L("บันทึก","Save")} ${tot} ${L("ครั้ง","reps")}</button></div>
  ${r.ok?`<div class="rps-foot"><button type="button" id="myo-clear">${t("ยกเลิกเซ็ตนี้")}</button></div>`:`<div class="rps-foot"><button type="button" id="myo-undo">${S.manual?L("กลับไปใช้ตัวจับเวลา","Back to the timer"):L("กดผิด กลับไปเล่นต่อ","Tapped wrong? Go back")}</button></div>`}`}
function resOf(){const {R,c}=S;return{lo:S.lo,hi:S.hi,t:c.reps,m:c.max,end:endOf(R,c,S.stop)}}
function render(){const body=document.getElementById("gen-body");if(!body||!S)return;const {e}=S;
  body.querySelector(".myo")?.remove();
  body.insertAdjacentHTML("beforeend",`<div class="rps myo" data-ph="${S.ph}"><p class="rps-sub"><span><i class="myo-tag">MYO</i> ${S.lo}${S.hi>S.lo?`–${S.hi}`:""} + ${S.c.reps}×${S.c.max} · ${L("นับเป็น 1 เซ็ต","counts as 1 set")}</span></p>${S.ph==="done"?"":track()}${S.ph==="act"?vAct():S.ph==="rest"?vRest():S.ph==="mini"?vMini():vDone()}</div>`);
  const m=body.querySelector(".myo"),q=s=>m.querySelector(s),all=(s,f)=>m.querySelectorAll(s).forEach(x=>x.addEventListener("click",()=>{sound();f(x)}));
  const setV=(id,v)=>{if(id==="myo-kg")S.kg=v===""?"":Math.max(0,Math.round(v*100)/100);else S.a=clampN(v);if(S.ph==="done"){keep(S.manual);render()}else q("#"+id).value=id==="myo-kg"?S.kg:S.a};
  const by=id=>id==="myo-kg"?stepKg(e,S.u):1,val=id=>id==="myo-kg"?+S.kg||0:S.a;
  all("[data-dec]",x=>setV(x.dataset.dec,val(x.dataset.dec)-by(x.dataset.dec)));all("[data-inc]",x=>setV(x.dataset.inc,val(x.dataset.inc)+by(x.dataset.inc)));
  ["myo-kg","myo-a"].forEach(id=>q("#"+id)?.addEventListener("change",ev=>setV(id,ev.target.value===""?"":+ev.target.value)));
  const need=()=>{if(isBlankWorkoutWeight(S.kg)&&(S.ask||String(S.kg)!==String(S.kg0)&&(draft.fromHist||!allowsBlankWorkoutWeight(e)))){toast(t("ใส่น้ำหนักก่อนติ๊ก"));openPad(q("#myo-kg"));return true}return false};
  all("#myo-start",()=>{if(need())return;if(!(S.a>0)){toast(L("ใส่จำนวนครั้ง","Enter reps"));return}S.R=[S.a];rest(S.c.first,true);render()});
  all("#myo-all",()=>{if(!(S.a>0)){toast(L("ใส่จำนวนครั้ง","Enter reps"));return}S.R=[S.a];S.manual=true;S.ph="done";render()});
  all("#myo-skip",()=>{S.ph="mini";keep();render()});
  all("[data-n]",x=>log(+x.dataset.n));
  all("#myo-undo",()=>{S.stop="";S.why=false;if(S.manual){S.manual=false;S.a=S.R[0]||S.a;S.R=[];S.ph="act"}else if(S.R.length<=1){S.a=S.R[0]||S.a;S.R=[];S.ph="act"}else if(S.ph==="done"&&S.stopped){S.ph="mini"}else{S.R.pop();S.ph="mini"}S.stopped=false;keep();render()});
  all("#myo-stop",()=>{S.why=true;render()});all("[data-nostop]",()=>{S.why=false;render()});
  all("[data-stop]",x=>{S.stop=x.dataset.stop;S.stopped=true;S.why=false;S.ph="done";keep();render()});
  all("[data-ru]",x=>{const k=+x.dataset.ru;if(k===S.R.length)S.R.push(S.c.reps);else S.R[k]=k?Math.min(S.c.reps,S.R[k]+1):Math.min(99,S.R[k]+1);keep(S.manual);render()});   // a new mini-set starts at its target: one tap
  all("[data-rd]",x=>{const k=+x.dataset.rd;if(k&&S.R[k]===0)S.R.length=k;else{S.R[k]=Math.max(k?0:1,S.R[k]-1);if(k)S.R.length=k+1}keep(S.manual);render()});   // a missed mini-set ends the set: nothing after it
  all(".rps-act [data-gen-close]",()=>{const r=rowOf();if(S.manual&&r&&!r.ok&&r.live){delete r.live;save("gymdraft",draft)}});   // "all at once" is kept from its first correction on; Cancel drops it (✕ keeps it)
  all("#myo-save",()=>{if(need())return;const {e,i,kg}=S,res=resOf(),R=S.R.filter((x,k)=>!k||x>0),r=rowOf();if(!rpsCommit(e,i,R,kg,res))return;   // not saved: the sheet stays, or it closed and `live` stays on the row (rest-pause.js commit)
    clearInterval(iv);S=null;if(r)delete r.live;save("gymdraft",draft)});
  all("#myo-clear",()=>{const {e,i}=S,r=rowOf(),card=[...box.querySelectorAll(":scope>.ex")][sessEx().findIndex(x=>x.id===e.id)],okb=card&&card.querySelector(`#ok-${CSS.escape(e.id)}-${i}`);S=null;closeGen();if(r){delete r.mini;delete r.miniKg;delete r.myo;delete r.live}if(okb&&okb.checked)okb.click()});
  if(S.ph==="rest"){paint((S.end-Date.now())/1000);clock()}}
function open(card,e,i){const r=((draft.ex||{})[e.id]||[])[i];if(!r)return;const q=r.ok&&r.myo,now=range(e.r),lo=q?+q.lo||now.lo:now.lo,hi=q?+q.hi||now.hi:now.hi,c={...myoCfg(e),...(q?{reps:+q.t||MYO_DEF.reps,max:+q.m||MYO_DEF.max}:{})},u=unitOf(e),g=rpsStartKg(card,e,i),live=!r.ok&&r.live&&r.live.R.length?r.live:null;   // a saved set keeps the targets of its own day
  const l=lastMyo(e,lastFor(e.id));
  S={sid:live?live.sid:Date.now(),e,i,u,c,lo,hi,kg:g.kg,kg0:g.kg,ask:g.ask,R:[],a:l?l.R[0]:hi,ph:"act",stop:"",was:!!r.ok};
  if(live)Object.assign(S,{kg:live.kg===""||!live.u||live.u===u?live.kg:toDisp(fromDisp(String(live.kg),live.u),u),R:live.R.slice(),ph:live.ph,end:live.end,tot:live.tot,stop:live.stop,stopped:!!live.stop,manual:!!live.man});
  if(live&&S.ph==="rest"&&S.end<=Date.now())S.ph="mini";
  if(r.ok){S.R=roundsOf(r);S.ph="done";S.manual=true;if(q){S.stop=q.end==="form"||q.end==="pain"?q.end:"";if(q.end==="miss"&&S.R.length-1<c.max&&S.R[S.R.length-1]>=c.reps)S.R.push(0)}}   // a 0-rep mini-set is not stored: put it back for the table
  openGen(esc(e.n),"",render)}
window.openMyo=open;
/* a Myo-Reps set left half way: the card says so */
function wire(){box.querySelectorAll(":scope>.ex").forEach((card,k)=>{const e=sessEx()[k];card.classList.toggle("myo-card",isMyo(e));const r=e&&isMyo(e)&&((draft.ex||{})[e.id]||[]).find(x=>!x.ok&&x.live&&x.live.R.length),old=card.querySelector(".myo-live");
  if(!r){old?.remove();return}const tx=`${L("ทำค้างไว้ที่","Paused at")} ${r.live.ph==="done"?L("สรุปผล","the result"):"Mini "+r.live.R.length} · ${L("แตะเพื่อเล่นต่อ","tap to resume")}`;if(old){if(old.textContent!==tx)old.textContent=tx;return}
  const b=document.createElement("button");b.type="button";b.className="myo-live";b.textContent=tx;b.addEventListener("click",()=>open(card,e,((draft.ex||{})[e.id]||[]).indexOf(r)));card.querySelector(".sets")?.after(b)})}
document.getElementById("gen-sheet").addEventListener("click",()=>setTimeout(()=>{const m=S&&shown()&&document.querySelector("#gen-body .myo");if(m&&m.dataset.ph!==S.ph)render();wire()},0));   // back from a sheet opened on top: the rest may have ended meanwhile
{const o=renderEx;renderEx=function(){const r=o.apply(this,arguments);try{wire()}catch(x){console.error(x)}return r}}
})();
