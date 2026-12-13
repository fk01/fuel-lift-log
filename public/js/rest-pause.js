// rest-pause.js — rest-pause / myo-reps set: several mini-rounds (8+4+3+2) with a short rest count as ONE set.
// Classic script: shares globals with the other files in /js (load order is set in index.html).
// Row keeps `reps` = total (so volume, PR, history keep working) and `mini` = [8,4,3,2].
Object.assign(EN,{"ทำต่อจนได้ไม่ถึง 5 ครั้ง = จบเซ็ต ทั้งหมดนับเป็น 1 เซ็ต":"Keep going; a round under 5 reps ends the set. All of it counts as 1 set","ไม่ถึง 5 ครั้ง · จบเซ็ต":"Under 5 reps · end set","รอบ":"Round","รวมรอบ":"total","นับเป็น 1 เซ็ต":"counts as 1 set","จบรอบ":"Round done","หลายรอบ พักสั้น นับเป็น 1 เซ็ต":"Short rounds, short rests, counts as 1 set","วินาที":"sec","เตรียมรอบ":"get ready for round","ทำได้กี่ครั้ง":"how many reps?","พร้อมแล้ว · ทำรอบ":"Ready · round","ทำเสร็จ · พัก":"Done · rest","ทำให้ได้จำนวนครั้งที่ตั้งไว้":"Do your target reps","ทำต่อจนยกไม่ไหว ทั้งหมดนับเป็น 1 เซ็ต":"Keep going until you cannot lift; all of it counts as 1 set","พัก":"Rest","ข้ามพัก":"Skip rest","หมดแรง · จบเซ็ต":"Failure · finish set","ย้อนรอบล่าสุด":"Undo last round","ใส่จำนวนครั้ง":"Enter reps","เซ็ตนี้ Rest-pause":"Rest-pause set","พร้อม · ทำรอบต่อไป":"Ready · next round","ไม่พบเซ็ตนี้ ลองใหม่":"Set not found, try again","ทำรอบแรก":"Do the first round"});
(()=>{
const box=document.getElementById("exs");if(!box)return;
const REST_KEY="rprest",REST_OPTS=[10,15,20,30],MIN_REPS=5;   // a round under 5 reps = out of gas: the set ends there
const restSecs=()=>{let v=0;try{v=+localStorage.getItem(REST_KEY)}catch(_){}return REST_OPTS.includes(v)?v:10};
const bolt='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="currentColor"/></svg>';
let st=null,iv=null;const kept={};   // kept[exId:i] = rounds of a sheet dismissed mid-set, so a stray swipe loses nothing   // st = {card,e,i,rounds[],phase,end,rest}

function cardEx(card){const k=[...box.querySelectorAll(":scope>.ex")].indexOf(card);return sessEx()[k]}
function rowsOf(e){return (draft.ex||{})[e.id]||[]}

/* ---- row buttons + captions ---- */
function wire(){box.querySelectorAll(":scope>.ex").forEach(card=>{
  const e=cardEx(card);if(!e)return;
  card.querySelectorAll(".rps-cap").forEach(x=>x.remove());
  rowsOf(e).forEach((r,i)=>{if(!Array.isArray(r.mini)||r.mini.length<2||r.mini.reduce((x,y)=>x+y,0)!==+r.reps)return;
    const del=card.querySelector(`.ls-del[aria-label$=" ${i+1}"]`)||[...card.querySelectorAll(".ls-del")][i];if(!del)return;
    const c=document.createElement("button");c.type="button";c.className="rps-cap";c.setAttribute("data-layout-ignore","");
    c.innerHTML=`${bolt}<span>Rest-pause · ${r.mini.join("+")}</span>`;c.addEventListener("click",()=>open(card,e,i,r.mini));del.after(c)})})}
const mo=new MutationObserver(()=>{mo.disconnect();try{wire()}finally{mo.observe(box,{childList:true,subtree:true})}});
mo.observe(box,{childList:true,subtree:true});wire();
box.addEventListener("input",()=>{mo.disconnect();try{wire()}finally{mo.observe(box,{childList:true,subtree:true})}});   // typing a new total hides a stale caption

/* ---- sheet ---- */
function total(){return st.rounds.reduce((a,b)=>a+b,0)}
const clampN=v=>Math.max(0,Math.min(999,Math.floor(+v||0)));
function defaultRound(){const l=st.rounds[st.rounds.length-1];return l?Math.max(1,l-1):(parseInt(st.e.r,10)||8)}   // first round = the program's target, then one less than last round
function render(){const body=document.getElementById("gen-body");if(!body||!st)return;
  const e=st.e,r=rowsOf(e)[st.i]||{},u=e.u||"kg",kg=+r.kg>0?`${toDisp(r.kg,u)} ${u}`:"",resting=st.phase==="rest",n=st.rounds.length+1,keep=st.cur;
  if(st.cur==null||!resting&&st.curFor!==n){st.cur=defaultRound();st.curFor=n}
  const chips=st.rounds.map((x,k)=>`<span class="rps-chip"><small>${t("รอบ")} ${k+1}</small><b>${x}</b></span>`).join('<i aria-hidden="true">+</i>');
  const how=[[t("ทำให้ได้จำนวนครั้งที่ตั้งไว้"),"1"],[`${t("พัก")} ${st.rest} ${t("วินาที")}`,"2"],[t("ทำต่อจนได้ไม่ถึง 5 ครั้ง = จบเซ็ต ทั้งหมดนับเป็น 1 เซ็ต"),"3"]].map(([x,k])=>`<li><b>${k}</b><span>${x}</span></li>`).join("");
  body.querySelector(".rps")?.remove();
  body.insertAdjacentHTML("beforeend",`<div class="rps">
    <p class="rps-sub"><b>${esc(e.n)}</b><span>${t("เซ็ต")} ${st.i+1}${kg?" · "+esc(kg):""}</span></p>
    ${st.rounds.length?`<div class="rps-sum"><div class="rps-rounds">${chips}</div><p class="rps-tot"><b>${total()}</b> ${t("ครั้ง")} ${t("รวมรอบ")} · ${t("นับเป็น 1 เซ็ต")}</p></div>`:`<ol class="rps-how">${how}</ol>`}
    ${resting?`<div class="rps-stage resting"><span class="rps-lab">${t("พัก")} · ${t("เตรียมรอบ")} ${n}</span><b id="rps-t" class="rps-big">0:${String(st.rest).padStart(2,"0")}</b><div class="rps-bar"><i id="rps-f"></i></div></div>`
    :`<div class="rps-stage"><span class="rps-lab">${t("รอบ")} ${n} · ${t("ทำได้กี่ครั้ง")}</span><div class="rps-step"><button type="button" class="rps-pm" data-d="-1" aria-label="−1">−</button><input type="number" readonly inputmode="none" data-pad="reps" id="rps-in" class="rps-in" value="${st.cur}" aria-label="${t("รอบ")} ${n}"><button type="button" class="rps-pm" data-d="1" aria-label="+1">+</button></div></div>`}
    <div class="rps-act">
      ${resting?`<button class="btn primary" id="rps-skip" type="button">${t("พร้อมแล้ว · ทำรอบ")} ${n}</button><button class="btn" id="rps-end" type="button">${t("หมดแรง · จบเซ็ต")} · ${t("รวมรอบ")} ${total()}</button>`
      :`<button class="btn primary" id="rps-log" type="button">${t("ทำเสร็จ · พัก")} ${st.rest} ${t("วินาที")}</button><button class="btn" id="rps-end" type="button">${t("หมดแรง · จบเซ็ต")} · ${t("รวมรอบ")} <span id="rps-sumnow">${total()+st.cur}</span></button>`}
    </div>
    <div class="rps-foot"><button type="button" id="rps-undo" ${st.rounds.length&&!resting?"":"hidden"}>${t("ย้อนรอบล่าสุด")}</button>${rowsOf(e)[st.i]?.ok?`<button type="button" id="rps-clear">${t("ยกเลิกเซ็ตนี้")}</button>`:""}<button type="button" id="rps-rest" aria-label="${t("พัก")}">${t("พัก")} ${st.rest}s ✎</button></div>
  </div>`);
  const inp=body.querySelector("#rps-in"),now=body.querySelector("#rps-sumnow"),sync=()=>{st.cur=clampN(inp.value);if(now)now.textContent=total()+st.cur;const l=body.querySelector("#rps-log");if(l){l.disabled=!(st.cur>0);l.textContent=st.cur<MIN_REPS?`${t("ไม่ถึง 5 ครั้ง · จบเซ็ต").replace("5",MIN_REPS)} · ${t("รวมรอบ")} ${total()+st.cur}`:`${t("ทำเสร็จ · พัก")} ${st.rest} ${t("วินาที")}`}};
  body.querySelectorAll(".rps-pm").forEach(b=>b.addEventListener("click",()=>{inp.value=Math.max(0,clampN(inp.value)+(+b.dataset.d));sync()}));
  inp?.addEventListener("input",sync);if(inp)sync();
  body.querySelector("#rps-log")?.addEventListener("click",()=>{const x=clampN(inp.value);if(!(x>0))return;st.rounds.push(x);if(x<MIN_REPS)commit();else startRest()});
  body.querySelector("#rps-skip")?.addEventListener("click",()=>endRest(true));
  body.querySelector("#rps-end").addEventListener("click",()=>{const x=body.querySelector("#rps-in")?clampN(body.querySelector("#rps-in").value):0;if(x>0)st.rounds.push(x);if(st.rounds.length)commit()});
  body.querySelector("#rps-clear")?.addEventListener("click",()=>{const {card,e,i}=st,ok=card.isConnected?card.querySelector(`#ok-${CSS.escape(e.id)}-${i}`):null;clearInterval(iv);st=null;delete kept[e.id+":"+i];closeGen();const row=rowsOf(e)[i];if(row)delete row.mini;if(ok&&ok.checked)ok.click()});
  body.querySelector("#rps-undo")?.addEventListener("click",()=>{st.rounds.pop();st.curFor=null;render()});
  body.querySelector("#rps-rest").addEventListener("click",()=>{const k=REST_OPTS.indexOf(st.rest);st.rest=REST_OPTS[(k+1)%REST_OPTS.length];try{localStorage.setItem(REST_KEY,st.rest)}catch(_){}render()})}
function startRest(){st.phase="rest";st.end=Date.now()+st.rest*1000;render();clearInterval(iv);iv=setInterval(tickRp,200);tickRp()}
function tickRp(){if(!st||st.phase!=="rest"||document.getElementById("gen-sheet").hidden||!document.getElementById("rps-t")){clearInterval(iv);if(st&&st.phase==="rest"){if(st.rounds.length)kept[st.e.id+":"+st.i]=st.rounds.slice();st=null}return}const left=Math.max(0,(st.end-Date.now())/1000),el=document.getElementById("rps-t"),f=document.getElementById("rps-f");
  if(el)el.textContent="0:"+String(Math.ceil(left)).padStart(2,"0");if(f)f.style.width=(1-left/st.rest)*100+"%";if(left<=0)endRest(false)}
function endRest(skip){clearInterval(iv);if(!st)return;if(!skip){try{beep()}catch(_){}}st.phase="input";render()}
function commit(){const {e,i,rounds}=st,id=CSS.escape(e.id),sum=total();clearInterval(iv);
  const card=[...box.querySelectorAll(":scope>.ex")][sessEx().indexOf(e)];   // re-query: the card may have been re-rendered while the sheet was open
  const rp=card?.querySelector(`#rp-${id}-${i}`),ok=card?.querySelector(`#ok-${id}-${i}`),row=rowsOf(e)[i];st=null;delete kept[e.id+":"+i];closeGen();
  if(!rp||!ok||!row){toast(t("ไม่พบเซ็ตนี้ ลองใหม่"));return}
  const was=ok.checked;rp.value=String(sum);rp.dispatchEvent(new Event("input",{bubbles:true}));
  if(rounds.length>1)row.mini=rounds.slice();   // after the input event: a typed total clears mini
  if(!was)ok.click();   // the app's own tick → rest timer, fold, hero
  else{save("gymdraft",draft);renderEx();try{updWoBar();renderHero()}catch(_){}}
  save("gymdraft",draft)}
// A set needs a weight before it can be ticked (same rule as the tick). Fill it the way the tick does: previous set, else the greyed suggestion; none → ask for it instead of opening the sheet.
function ensureKg(card,e,i){const rows=rowsOf(e),r=rows[i];if(allowsBlankWorkoutWeight(e)||!isBlankWorkoutWeight(r.kg))return true;
  const kb=card.querySelector(`#kg-${CSS.escape(e.id)}-${i}`);if(!kb)return true;
  if(draft.fromHist){toast(t("ใส่น้ำหนักก่อนติ๊ก"));openPad(kb);return false}   // history edit: the tick would refuse a blank weight after the sheet closed
  const prev=rows.slice(0,i).reverse().find(q=>+q.kg>0),ph=+kb.placeholder,v=prev?toDisp(prev.kg,e.u||"kg"):ph>0?ph:null;
  if(v==null){toast(t("ใส่น้ำหนักก่อนติ๊ก"));openPad(kb);return false}
  kb.value=String(v);kb.dispatchEvent(new Event("input",{bubbles:true}));return true}
function open(card,e,i,prefill){const r=rowsOf(e)[i];if(!r)return;
  if(!ensureKg(card,e,i))return;
  if(st&&st.rounds.length)kept[st.e.id+":"+st.i]=st.rounds.slice();   // previous sheet dismissed in the input phase
  st={card,e,i,rounds:prefill?prefill.slice():(kept[e.id+":"+i]||[]),phase:"input",rest:restSecs(),end:0};
  openGen(`Rest-pause`,"",()=>render())}
window.openRestPause=open;
})();
