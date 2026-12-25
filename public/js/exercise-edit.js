// exercise-edit.js — edit a program's exercise list (exercises themselves come from exercise-library.js)
// Classic script: shares globals with the other files in /js (load order is set in index.html).
/* ---------- unit + edit exercises ---------- */
function updUnitBtn(){document.getElementById("edit-mode").textContent=editing?t("เสร็จแล้ว"):t("แก้ไขท่า")}
document.getElementById("edit-mode").addEventListener("click",()=>{if(editing){txLeave();return}editing=true;updUnitBtn();renderGym()});
const gymTx=()=>txBegin("gymedit",{onEnd:()=>{editing=false;editId=null;updUnitBtn();renderGym()}});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function saveProgs(){save("progs",PROGS)}
function safeUrl(u){if(!u)return "";try{const x=new URL(u.trim());return /^https?:$/.test(x.protocol)?x.href:""}catch(e){return ""}}
// main lifts of Push/Pull programs are locked: they cannot be swapped, removed or un-marked (sets/reps can still change)
const isLocked=()=>false;   /* main lifts no longer locked (user choice) — delete/swap always ask to confirm */
function editCard(box,e,i){
  const lock=isLocked(cur,e);if(e.kept&&draft.extra?.includes(e))delete e.kept;gymTx();   // edited: from now on an added exercise like any other
  const sessionList=!editing&&(draft.extra?.includes(e)?draft.extra:draft.historyExercises);
  const list=sessionList||PROGS[cur].ex;
  if(sessionList)i=list.indexOf(e);else if(!editing)i=list.findIndex(q=>q===e||swapMap()[q.id]===e);   // the place on screen is not always the place in the program
  const saveList=()=>sessionList?save("gymdraft",draft):saveProgs();
  const historyRows=draft.fromHist&&sessionList&&draft.ex?.[e.id];
  const setCount=historyRows&&!txTop().beforeSave?.has(e)?historyRows.length:e.s;
  {
    const c=document.createElement("div");c.className="ex";
    c.innerHTML=`<div class="row-head" style="align-items:center"><span class="ex-name">${esc(e.z||"")} ${esc(e.n)}${isMyo(e)?` <i class="myo-tag">MYO</i>`:""}</span>${lock?`<span class="macro">🔒 ${t("ท่าหลัก")}</span>`:""}<button class="btn sm" data-mus-ed>💪 ${t("กล้ามที่โดน")}</button><button class="btn sm" data-swap ${lock?"hidden":""}>⇄ ${t("เปลี่ยนท่า")}</button></div>
      <div class="sets" style="grid-template-columns:1fr 1fr"><span class="h">${t("เซ็ต")}</span><span class="h">${t("ช่วงครั้ง")}</span>
      <input type="number" readonly inputmode="none" data-pad="sets" id="es-${esc(e.id)}" value="${esc(setCount)}"${isMyo(e)&&!historyRows?" disabled":""} aria-label="${t("เซ็ต")}">
      <input id="er-${esc(e.id)}" readonly inputmode="none" data-pad="rng" value="${esc(e.r)}" aria-label="${t("ช่วงครั้ง")}" style="min-width:0;box-sizing:border-box;border:1px solid var(--line);background:var(--bg);color:var(--fg);border-radius:var(--r-sm);padding:7px 6px;font-family:var(--f-num);text-align:center"></div>
      ${editing?`<label class="zone" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="em-${esc(e.id)}" ${e.main?"checked":""} ${lock?"disabled":""} style="accent-color:var(--accent)"> ${t("ท่าหลัก")}</label>`:""}
      <div class="actions">${editing?`<button class="btn sm" data-up ${i===0?"disabled":""} aria-label="${t("เล่นก่อน")}">↑</button><button class="btn sm" data-down ${i===list.length-1?"disabled":""} aria-label="${t("เล่นทีหลัง")}">↓</button>`:""}<button class="btn sm ghost" data-del ${lock?"hidden":""}>${t("ลบท่า")}</button><button class="btn sm primary" data-done>✓ ${t("เสร็จแก้ท่า").replace(/แก้ท่า$/,"")}</button></div>`;
    const on=(sel,ev,fn)=>c.querySelector(sel).addEventListener(ev,fn);
    on(`#es-${CSS.escape(e.id)}`,"change",ev=>{
      e.s=Math.max(1,Math.min(10,+ev.target.value||1));
      if(historyRows){
        // Apply the final count on editor Save. Cancel and intermediate count
        // choices leave the recorded rows (and their source indices) intact.
        const tx=txTop();
        (tx.beforeSave??=new Map()).set(e,()=>{
          historyRows.splice(e.s);
          const kg=historyRows.at(-1)?.kg??"";
          while(historyRows.length<e.s)historyRows.push({kg,reps:"",ok:false});
        });
        txTouch("gymdraft");
      }else{if(draft.ex)delete draft.ex[e.id];saveList()}
    });
    on(`#er-${CSS.escape(e.id)}`,"change",ev=>{e.r=ev.target.value.trim()||e.r;saveList()});
    on("[data-mus-ed]","click",()=>openMusPick(e.id,e.n));
    on("[data-swap]","click",()=>!lock&&openLib({skip:new Set((sessionList?sessEx():list).map(q=>q.id)),like:e,onPick:x=>{
      if(draft.ex)delete draft.ex[e.id];const n={...libPick(x),...planOf(e)};if(e.main)n.main=1;list[i]=n;if(editId===e.id)editId=x.id;
      if(!sessionList)saveProgs();save("gymdraft",draft);renderEx()}}));
    c.querySelector(`#em-${CSS.escape(e.id)}`)?.addEventListener("change",ev=>{if(lock){ev.target.checked=true;return}e.main=ev.target.checked?1:0;saveProgs()});
    on("[data-done]","click",()=>{if(editing){editId=null;renderGym()}else txSave()});
    c.querySelector("[data-up]")?.addEventListener("click",()=>{list.splice(i-1,0,list.splice(i,1)[0]);saveProgs();renderEx()});
    c.querySelector("[data-down]")?.addEventListener("click",()=>{list.splice(i+1,0,list.splice(i,1)[0]);saveProgs();renderEx()});
    on("[data-del]","click",async ev=>{if(lock)return;if(!await cfm(`${t("เอาท่านี้ออก?")}<br>${esc(e.n)}`,t("เซ็ตที่บันทึกในท่านี้จะหายด้วย"),t("เอาออก_cf").replace(/_cf$/,""),1))return;
      list.splice(i,1);if(draft.ex)delete draft.ex[e.id];if(!sessionList)saveProgs();save("gymdraft",draft);renderEx();toast(t("ลบท่าแล้ว"))});
    box.appendChild(c);
  }
}
function renderEdit(box){
  const list=PROGS[cur].ex;list.forEach((e,i)=>editCard(box,e,i));
  const a=document.createElement("div");a.className="actions";
  a.innerHTML=`<button class="btn primary" id="add-ex">+ ${t("เพิ่มท่า")}</button><button class="btn ghost" id="reset-ex">${t("คืนค่าเริ่มต้น")}</button>`;
  a.querySelector("#add-ex").addEventListener("click",()=>openLib({skip:new Set(list.map(q=>q.id)),onPick:async x=>{if(!await cfm(`${t("เพิ่มท่านี้?")}<br>${esc(x.n)}`,"5 "+t("เซ็ต")+" × 5","+ "+t("เพิ่มท่า_cf").replace(/_cf$/,"")))return;list.push({...libPick(x),s:5,r:"5"});saveProgs();renderEx()}}));
  a.querySelector("#reset-ex").addEventListener("click",ev=>{const b=ev.target;if(!b.dataset.sure){b.dataset.sure=1;b.textContent=t("กดอีกครั้งเพื่อยืนยัน");return}
    PROGS[cur]=JSON.parse(JSON.stringify(DEFAULT_PROGS[cur]));draft.ex={};saveProgs();save("gymdraft",draft);renderEx()});
  box.appendChild(a);
}

Object.assign(EN,{"เสร็จแก้ท่า":"Done"});

Object.assign(EN,{"เล่นก่อน":"Move earlier","เล่นทีหลัง":"Move later"});
