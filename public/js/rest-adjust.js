// rest-adjust.js — mock tab 75: the rest screen after a set is where you say how the set felt and fix the weight, so the card needs no − / + of its own.
// "Reps left in the tank" 0…5+ (stored on the set as rir) → the coach's rule → a suggested weight for the sets left of this exercise, plus − / + for them.
// Rule (the user's coach table, one step at a time): under the target reps, or 0 left → one step lighter; 1 left → fairly heavy, keep; 2–4 → right, keep; 5+ → one step heavier.
// Step 2.5 kg / 5 lb. A weight changed here goes to every set of this exercise not done yet. Bodyweight moves and cardio get no panel.
// Classic script: loads after rest-timer.js, rest-ui.js and review5.js, shares their globals and wraps startRest() once more.
Object.assign(EN,{"ทำไม่ถึงเป้า → ลดน้ำหนัก":"Missed the target → go lighter","หมดแรงพอดี หนักเกินเป้า → ลดน้ำหนัก":"Nothing left, heavier than the target → go lighter",
  "ค่อนข้างหนัก → ใช้น้ำหนักเดิม":"Fairly heavy → keep the weight","พอดี → ใช้น้ำหนักเดิม":"Just right → keep the weight","เบาไป → เพิ่มน้ำหนัก":"Too light → add weight",
  "ครั้งหน้า":"Next time","ใช้_u":"Use","เซ็ตเมื่อกี้":"That set"});
(()=>{
const R=document.getElementById("rest");if(!R||typeof startRest!=="function")return;
const host=R.querySelector(".rv")||R.querySelector(".rest-in");if(!host)return;
const box=document.createElement("div");box.className="ra";box.id="ra";box.hidden=true;box.setAttribute("data-layout-ignore","");
const ctl=host.querySelector(".rv-ctl");if(ctl)ctl.before(box);else host.appendChild(box);
let S=null;   // {e,i,rows,u}
const step=u=>u==="lb"?5:2.5;
const num=v=>Math.round(v*100)/100;
const disp=(kg,u)=>kg===""||kg==null?"":toDisp(kg,u);
const left=()=>S.rows.map((r,j)=>j>S.i&&!r.ok?j:-1).filter(j=>j>=0);
function verdict(){const {e,i,rows}=S,r=rows[i]||{},first=Array.isArray(r.mini)&&r.mini.length>1?+r.mini[0]:+r.reps,lo=parseInt(String(e.r||""),10)||0,rir=r.rir!=null&&r.rir!==""&&isFinite(+r.rir)?+r.rir:null;
  if(lo&&first>0&&first<lo)return {d:-1,txt:"ทำไม่ถึงเป้า → ลดน้ำหนัก"};   // the first round is the set's real effort (a rest-pause total would hide a miss)
  if(rir==null)return null;
  if(rir<=0)return {d:-1,txt:"หมดแรงพอดี หนักเกินเป้า → ลดน้ำหนัก"};
  if(rir===1)return {d:0,txt:"ค่อนข้างหนัก → ใช้น้ำหนักเดิม"};
  if(rir<=4)return {d:0,txt:"พอดี → ใช้น้ำหนักเดิม"};
  return {d:1,txt:"เบาไป → เพิ่มน้ำหนัก"}}
function cardOf(e){return [...document.querySelectorAll("#exs>.ex")][sessEx().indexOf(e)]}
// write the weight into every set left (through the card's own kg box when it is there: same path as typing it)
function setKg(v){const {e,rows,u}=S,card=cardOf(e),id=CSS.escape(e.id);v=Math.max(0,num(v));
  left().forEach(j=>{const kb=card&&card.querySelector(`#kg-${id}-${j}`);
    if(kb){kb.value=String(v);kb.dispatchEvent(new Event("input",{bubbles:true}))}else rows[j].kg=fromDisp(String(v),u)});
  save("gymdraft",draft);render()}
function render(){if(!S)return;const {e,i,rows,u}=S,r=rows[i]||{},L=left(),s=step(u);
  const base=disp(r.kg,u),reps=r.reps!==""&&r.reps!=null?r.reps:"–",v=verdict();
  const cur=L.length?(disp(rows[L[0]].kg,u)!==""?+disp(rows[L[0]].kg,u):+base||0):0;
  const sug=v&&base!==""?Math.max(0,num(+base+v.d*s)):null;
  const chips=(window.R5_RIR||[[0,"0"],[1,"1"],[2,"2"],[3,"3"],[4,"4"],[5,"5+"]]).map(([k,l])=>`<button type="button" data-ra-rir="${k}" aria-pressed="${r.rir!=null&&r.rir!==""&&+r.rir===k}">${l}</button>`).join("");
  const use=L.length&&v&&v.d&&sug!=null&&sug!==cur?` <button type="button" class="ra-use" id="ra-use" data-v="${sug}">${t("ใช้_u")} ${sug} ${esc(u)}</button>`:"";
  const sets=L.length?`${t("เซ็ต")} ${L[0]+1}${L.length>1?`–${L[L.length-1]+1}`:""}`:"";
  box.innerHTML=`<p class="ra-h"><span>${t("เซ็ตเมื่อกี้")} <b>${base!==""?esc(String(base))+" "+esc(u):"–"} × ${esc(String(reps))}</b></span><small>${t("เหลือแรงอีกกี่ครั้ง")}</small></p>
    <div class="ra-c" role="group" aria-label="${t("เหลือแรงอีกกี่ครั้ง")}">${chips}</div>
    ${v?`<p class="ra-v${v.d>0?" up":v.d<0?" dn":""}">${L.length?"":t("ครั้งหน้า")+": "}${t(v.txt)}${use}</p>`:""}
    ${L.length?`<div class="ra-kg"><span class="ra-l">${t("น้ำหนัก_r")}<small>${sets}</small></span><div class="ra-st"><button type="button" class="ra-pm" id="ra-m" aria-label="${t("ลดน้ำหนัก_r")}">−</button><b id="ra-kgv">${cur}</b><span class="ra-u">${esc(u)}</span><button type="button" class="ra-pm" id="ra-p" aria-label="${t("เพิ่มน้ำหนัก_r")}">+</button></div></div>`:""}`;
  box.querySelectorAll("[data-ra-rir]").forEach(c=>c.addEventListener("click",()=>{const k=+c.dataset.raRir,row=S.rows[S.i];if(!row)return;
    if(row.rir!=null&&row.rir!==""&&+row.rir===k)delete row.rir;else row.rir=k;save("gymdraft",draft);render()}));
  box.querySelector("#ra-use")?.addEventListener("click",ev=>setKg(+ev.currentTarget.dataset.v));
  box.querySelector("#ra-m")?.addEventListener("click",()=>setKg(cur-s));
  box.querySelector("#ra-p")?.addEventListener("click",()=>setKg(cur+s));fit()}
function open(e,i,rows){S=null;box.hidden=true;R.classList.remove("ra-on","ra-k","ra-nogif");
  if(!e||!rows||!rows[i])return;
  try{if(allowsBlankWorkoutWeight(e)||isCardio(PROGS[cur]))return}catch(_){}
  S={e,i,rows,u:e.u||"kg"};render();box.hidden=false;R.classList.add("ra-on");R.classList.toggle("ra-k",left().length>0);fit()}
// leave the demo image only the room above the panel; hide it when that room is too small to show anything
function fit(){if(box.hidden)return;R.style.setProperty("--ra-h",(box.offsetHeight+16)+"px");
  const g=document.getElementById("rest-gif");R.classList.remove("ra-nogif");if(g&&R.classList.contains("rv-b")&&g.getBoundingClientRect().height<120)R.classList.add("ra-nogif")}
addEventListener("resize",()=>{try{fit()}catch(_){}});
const o=window.startRest;
window.startRest=function(e,i,rows){const r=o.apply(this,arguments);try{open(e,i,rows)}catch(x){console.error(x)}return r};
})();
