// edit-tx.js — editors work on a draft: nothing in progs/exlib/gymdraft is stored until the user taps Save.
// Classic script: shares globals with the other files in /js (load order is set in index.html).
// TXS is a stack so a nested editor (e.g. muscle picker opened from the program editor) has its own Save/Cancel;
// an inner Save only folds into the outer draft — the outermost Save writes to storage.
const TXS=[];
const TX_KEYS=["progs","exlib","gymdraft","mealplan"];
const txOn=k=>TXS.length>0&&TX_KEYS.includes(k);
const txTop=()=>TXS[TXS.length-1];
function txBegin(id,o){o=o||{};if(TXS.some(x=>x.id===id))return;
  TXS.push({id,snap:[JSON.stringify(PROGS),JSON.stringify(EXLIB),JSON.stringify(draft),JSON.stringify(MP)],keys:new Set(),onEnd:o.onEnd,label:o.label||""});txBar()}
function txTouch(k){const x=txTop();if(x){x.keys.add(k);txBar()}}
const txDirty=()=>{const x=txTop();return !!x&&x.keys.size>0};
function txEnd(x){TXS.pop();txBar();if(x.onEnd)x.onEnd()}
function txSave(){const x=txTop();if(!x)return;
  x.beforeSave?.forEach(apply=>apply());
  if(TXS.length>1){const o=TXS[TXS.length-2];x.keys.forEach(k=>o.keys.add(k))}
  else{const v={progs:PROGS,exlib:EXLIB,gymdraft:draft,mealplan:MP};TXS.length=0;x.keys.forEach(k=>save(k,v[k]));TXS.push(x);if(x.keys.size)toast("✓ "+t("บันทึกการแก้ไขแล้ว"))}
  txEnd(x)}
function txCancel(){const x=txTop();if(!x)return;PROGS=JSON.parse(x.snap[0]);EXLIB=JSON.parse(x.snap[1]);{const keep=(draft&&draft.ex)||{};draft=JSON.parse(x.snap[2]);draft.ex={...(draft.ex||{}),...keep};try{localStorage.setItem("gymdraft",JSON.stringify(draft))}catch(e){}}MP=JSON.parse(x.snap[3]);mpApply();txEnd(x)}
// ask before throwing away unsaved edits; then = what to do after the editor ends
function txLeave(then){if(!TXS.length){if(then)then();return}
  if(!txDirty()){txCancel();if(then)then();return}
  askDrop(t("ทิ้งการแก้ไข?"),t("สิ่งที่แก้ยังไม่ได้บันทึกจะหายไป"),t("แก้ต่อ"),t("ทิ้ง"),ok=>{if(ok){txCancel();if(then)then()}})}
// one question before something is lost for good → true when the person chose to lose it
function askDrop(title,sub,keep,drop,then){return new Promise(res=>{let d=document.getElementById("tx-ask");
  if(!d){d=document.createElement("div");d.id="tx-ask";d.className="tx-ask";d.hidden=true;document.body.appendChild(d)}
  d.innerHTML=`<div class="tx-ask-in" role="alertdialog" aria-modal="true" aria-label="${esc(title)}"><b>${esc(title)}</b><small>${esc(sub)}</small><div class="tx-btns"><button class="btn" data-keep>${esc(keep)}</button><button class="btn warn" data-drop>${esc(drop)}</button></div></div>`;
  const end=v=>{d.hidden=true;if(then)then(v);res(v)};d.querySelector("[data-keep]").onclick=()=>end(false);d.querySelector("[data-drop]").onclick=()=>end(true);d.hidden=false;d.querySelector("[data-keep]").focus({preventScroll:true})})}
function txBar(){let b=document.getElementById("tx-bar");
  if(!b){b=document.createElement("div");b.id="tx-bar";b.className="tx-bar";
    b.innerHTML=`<span class="tx-dot"></span><div class="tx-btns"><button class="btn" data-tx-cancel></button><button class="btn primary" data-tx-save></button></div>`;
    b.querySelector("[data-tx-cancel]").addEventListener("click",()=>txLeave());
    b.querySelector("[data-tx-save]").addEventListener("click",()=>{const x=txTop();if(x&&x.save)x.save();else txSave()});document.body.appendChild(b)}
  const on=TXS.length>0;b.hidden=!on;document.body.classList.toggle("tx-open",on);document.body.classList.toggle("tx-gen",on&&txTop().id==="gen");if(!on)return;
  b.querySelector("[data-tx-cancel]").textContent=t("ยกเลิก");
  const s=b.querySelector("[data-tx-save]");s.textContent="✓ "+t("บันทึก");s.disabled=!txDirty();
  b.querySelector(".tx-dot").textContent=txDirty()?"● "+t("ยังไม่บันทึก"):""}
// the generic sheet's ✕ / backdrop must go through txLeave while an editor inside it is open
document.getElementById("gen-sheet").addEventListener("click",ev=>{const x=txTop();if(!x||x.id!=="gen")return;
  if(ev.target.id==="gen-sheet"||ev.target.closest("[data-gen-close]")){ev.stopImmediatePropagation();txLeave()}},true);
