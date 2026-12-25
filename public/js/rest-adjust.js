// rest-adjust.js — mock tab 75: the rest screen after a set is where you fix the weight when that set felt too light or too heavy, so the card needs no − / + of its own.
// Panel: the set just done ("77.5 kg × 6") + − / + weight for the sets of this exercise not done yet (step 2.5 kg / 5 lb).
// Under the target reps (the coach's "reduce" line) → one step lighter is offered as a "Use 75 kg" button. No "reps left" question (cut by the user).
// Bodyweight moves and cardio get no panel; the last set of an exercise gets one only to say "next time: lighter" after a miss.
// Classic script: loads after rest-timer.js, rest-ui.js and review5.js, shares their globals and wraps startRest() once more.
Object.assign(EN,{"ทำไม่ถึงเป้า → ลดน้ำหนัก":"Missed the target → go lighter","ครั้งหน้า":"Next time","ใช้_u":"Use","เซ็ตเมื่อกี้":"That set"});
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
// under the target reps (low end of "8-10"); a rest-pause set is judged by its first round (the total would hide a miss)
function missed(){const {e,i,rows}=S,r=rows[i]||{},first=Array.isArray(r.mini)&&r.mini.length>1?+r.mini[0]:+r.reps,lo=parseInt(String(e.r||""),10)||0;return lo>0&&first>0&&first<lo}
function cardOf(e){return [...document.querySelectorAll("#exs>.ex")][sessEx().indexOf(e)]}
// write the weight into every set left (through the card's own kg box when it is there: same path as typing it)
function setKg(v){const {e,rows,u}=S,card=cardOf(e),id=CSS.escape(e.id);v=Math.max(0,num(v));
  left().forEach(j=>{const kb=card&&card.querySelector(`#kg-${id}-${j}`);
    if(kb){kb.value=String(v);kb.dispatchEvent(new Event("input",{bubbles:true}))}else rows[j].kg=fromDisp(String(v),u)});
  save("gymdraft",draft);nextLine();render()}
// the rest screen's own "Next · Set 2 · 77.5 kg" lines (rest-ui.js / rest-timer.js) were written before the change: refresh their weight
function nextLine(){const {e,i,rows,u}=S,j=i+1,nr=rows[j];if(!nr)return;
  const w=disp(nr.kg,u),load=w!==""?` · ${w} ${u}${nr.reps?" × "+nr.reps:""}`:"";
  const up=document.getElementById("rv-up");if(up&&up.lastElementChild)up.lastElementChild.textContent=`${t(easyName(e))} · ${t("เซ็ต")} ${j+1}${load}`;
  const rn=document.getElementById("rest-next");if(rn)rn.innerHTML=`<b>${esc(e.n)}</b> ${t("เซ็ต")} ${j+1}/${rows.length}${w!==""?` · ${w} ${esc(u)}`:""}`}
function render(){if(!S)return;const {i,rows,u}=S,r=rows[i]||{},L=left(),s=step(u),miss=missed();
  const base=disp(r.kg,u),reps=r.reps!==""&&r.reps!=null?r.reps:"–";
  const now=L.length?(disp(rows[L[0]].kg,u)!==""?+disp(rows[L[0]].kg,u):+base||0):0;
  const sug=miss&&base!==""?Math.max(0,num(+base-s)):null;
  const use=L.length&&sug!=null&&sug!==now?` <button type="button" class="ra-use" id="ra-use" data-v="${sug}">${t("ใช้_u")} ${sug} ${esc(u)}</button>`:"";
  const sets=L.length?`${t("เซ็ต")} ${L[0]+1}${L.length>1?`–${L[L.length-1]+1}`:""}`:"";
  box.innerHTML=`<p class="ra-h">${t("เซ็ตเมื่อกี้")} <b>${base!==""?esc(String(base))+" "+esc(u):"–"} × ${esc(String(reps))}</b></p>
    ${miss?`<p class="ra-v dn">${L.length?"":t("ครั้งหน้า")+": "}${t("ทำไม่ถึงเป้า → ลดน้ำหนัก")}${use}</p>`:""}
    ${L.length?`<div class="ra-kg"><span class="ra-l">${t("น้ำหนัก_r")}<small>${sets}</small></span><div class="ra-st"><button type="button" class="ra-pm" id="ra-m" aria-label="${t("ลดน้ำหนัก_r")}">−</button><b id="ra-kgv">${now}</b><span class="ra-u">${esc(u)}</span><button type="button" class="ra-pm" id="ra-p" aria-label="${t("เพิ่มน้ำหนัก_r")}">+</button></div></div>`:""}`;
  box.querySelector("#ra-use")?.addEventListener("click",ev=>setKg(+ev.currentTarget.dataset.v));
  box.querySelector("#ra-m")?.addEventListener("click",()=>setKg(now-s));
  box.querySelector("#ra-p")?.addEventListener("click",()=>setKg(now+s));fit()}
function open(e,i,rows){S=null;box.hidden=true;R.classList.remove("ra-on","ra-nogif");
  if(!e||!rows||!rows[i])return;
  try{if(allowsBlankWorkoutWeight(e)||isCardio(PROGS[cur]))return}catch(_){}
  S={e,i,rows,u:unitOf(e)};
  if(!left().length&&!missed()){S=null;return}   // last set of the exercise and nothing to say: the plain rest screen
  box.hidden=false;R.classList.add("ra-on");render()}
// leave the demo image only the room above the panel; hide it when that room is too small to show anything
function fit(){if(box.hidden)return;R.style.setProperty("--ra-h",(box.offsetHeight+16)+"px");
  const g=document.getElementById("rest-gif");R.classList.remove("ra-nogif");if(g&&R.classList.contains("rv-b")&&g.getBoundingClientRect().height<120)R.classList.add("ra-nogif")}
addEventListener("resize",()=>{try{fit()}catch(_){}});
const o=window.startRest;
window.startRest=function(e,i,rows){const r=o.apply(this,arguments);try{open(e,i,rows)}catch(x){console.error(x)}return r};
})();
