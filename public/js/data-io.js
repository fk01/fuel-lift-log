// data-io.js — JSON import and export
// Classic script: shares globals with the other files in /js (load order is set in index.html).
/* ---------- import JSON ---------- */
document.getElementById("import").addEventListener("click",()=>document.getElementById("import-file").click());
document.getElementById("import-file").addEventListener("change",async ev=>{const f=ev.target.files[0];if(!f)return;
  try{const data=JSON.parse(await f.text());recheckNow();if(syncPending().length&&!await flush()){toast(t("ยังมีรายการที่ยังไม่ได้ส่ง ส่งให้ครบก่อนแล้วค่อยนำเข้า"));return}
  const r=await fetch("/api/import",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify(data)});
  const j=await r.json();if(!r.ok)throw new Error(j.error||r.status);try{["mealcheck","gymlog","progs","exlib","gymdraft","draftstash","restcfg","scheme","progsrev","sbv","sbdel","sbsent",...Object.keys(localStorage).filter(k=>k.startsWith("sb:"))].forEach(k=>localStorage.removeItem(k))}catch(e){}toast(`${t("นำเข้าแล้ว")} ${j.imported}`);setTimeout(()=>location.reload(),800)}catch(e){toast(t("นำเข้าไม่สำเร็จ")+": "+(e.message||e))}});

Object.assign(EN,{"ยังมีรายการที่ยังไม่ได้ส่ง ส่งให้ครบก่อนแล้วค่อยนำเข้า":"Some items are not sent yet. Send them first, then import"});

/* ---------- export ---------- */
document.getElementById("export").addEventListener("click",async()=>{
  const data=JSON.stringify({exportedAt:new Date().toISOString(),weightUnitStored:"kg",displayUnit:unit,food,gymLogs:logs,programs:PROGS,exerciseLibrary:EXLIB,restSettings:restCfg},null,2);
  const name=`fitness-log-${TODAY}.json`;
  downloadBlob(new Blob([data],{type:"application/json"}),name);toast(t("ส่งไฟล์แล้ว"));return;
  const box=document.getElementById("export-box");box.hidden=false;box.value=data;box.select();
  try{await navigator.clipboard.writeText(data);toast(t("คัดลอก JSON แล้ว"))}catch(e){toast("Copy from the box")}
});

/* UI theme extras */
(() => {
  const files = [
    ["/css/comic-page-bg.css?v=7", "data-comic-page-bg"],
    ["/css/modal-theme.css?v=8", "data-modal-theme"],
    ["/css/clean-controls.css?v=9", "data-clean-controls"],
    ["/css/glass-cards.css?v=158", "data-glass-cards"],
    ["/css/ux-fixes.css?v=4", "data-ux-fixes"],
    ["/css/apple-flat.css?v=2", "data-apple-flat"],
    ["/css/spotify-dark.css?v=2", "data-spotify-dark"],
    ["/css/ux-round3.css?v=4", "data-ux-round3"],
    ["/css/ux-round4.css?v=2", "data-ux-round4"],
    ["/css/ux-round5.css?v=1", "data-ux-round5"],
    ["/css/ux-round6.css?v=1", "data-ux-round6"],
    ["/css/ux-round7.css?v=3", "data-ux-round7"],
    ["/css/rest-pause.css?v=6", "data-rest-pause"],
    ["/css/tick-left.css?v=2", "data-tick-left"],
    ["/css/plan-pick.css?v=1", "data-plan-pick"],
    ["/css/review1.css?v=3", "data-review1"],
    ["/css/review2.css?v=2", "data-review2"],
    ["/css/review3.css?v=1", "data-review3"],
    ["/css/review4.css?v=1", "data-review4"],
    ["/css/review5.css?v=1", "data-review5"],
    ["/css/rest-adjust.css?v=1", "data-rest-adjust"],
    ["/css/pm-sheet.css?v=2", "data-pm-sheet"],
    ["/css/number-keys.css?v=1", "data-number-keys"],
    ["/css/telegram.css?v=2", "data-telegram"],
    ["/css/review6.css?v=1", "data-review6"],
    ["/css/myo.css?v=1", "data-myo"],
    ["/css/swap-ui.css?v=1", "data-swap-ui"],
    ["/css/net-line.css?v=1", "data-net-line"],
    ["/css/food-log.css?v=1", "data-food-log"]
  ];
  files.forEach(([href, attr]) => {
    if (document.querySelector(`link[${attr}]`)) return;
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    l.setAttribute(attr, "1");
    document.head.appendChild(l);
  });
})();
