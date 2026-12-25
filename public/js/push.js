// push.js — push notification settings
// Classic script: shares globals with the other files in /js (load order is set in index.html).
/* ---------- push notifications ---------- */
const b64uToU8=s=>{s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return Uint8Array.from(atob(s),c=>c.charCodeAt(0))};
const PAUSED="ปิดชั่วคราว ตอนนี้ยังไม่ส่งแจ้งเตือน";
async function pushState(){const el=document.getElementById("push-state"),btn=document.getElementById("push-on"),test=document.getElementById("push-test");
  if(!("serviceWorker" in navigator)||!("PushManager" in window)){el.textContent=t("เครื่องนี้ยังไม่รองรับการแจ้งเตือน (iPhone: เพิ่มลงหน้าโฮมก่อน)");btn.hidden=true;test.hidden=true;return}
  const paused=()=>{btn.hidden=svcOff("push");if(btn.hidden){el.textContent=t(PAUSED);test.hidden=true}return btn.hidden};   // switched off by the owner; what this phone had set stays
  if(paused())return;
  const reg=await navigator.serviceWorker.ready;const sub=await reg.pushManager.getSubscription();if(paused())return;   // the server may have answered meanwhile
  el.textContent=sub?t("เปิดแจ้งเตือนมื้ออาหารแล้ว 🔔"):t("ยังไม่เปิดแจ้งเตือน");btn.textContent=sub?t("ปิดแจ้งเตือน"):t("เปิดแจ้งเตือน");test.hidden=!sub}
// can this browser get pushes at all? (iPhone Safari: only after "Add to Home Screen")
const pushCan=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
// ask, subscribe this device and tell the server; true when it is on (also used by the Getting started list)
async function pushEnable(){if(svcOff("push")){toast(t(PAUSED));return false}const reg=await navigator.serviceWorker.ready;
  if(await Notification.requestPermission()!=="granted"){toast(t("ไม่ได้รับอนุญาตแจ้งเตือน"));return false}
  const {key}=await (await fetch("/api/push/key",{credentials:"same-origin"})).json();if(!key){toast("VAPID key missing");return false}
  const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64uToU8(key)});
  const r=await fetch("/api/push/subscribe",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify(sub)});
  if(!r.ok){await sub.unsubscribe();toast(t("บันทึกไม่สำเร็จ"));return false}
  toast(t("เปิดแจ้งเตือนแล้ว 🔔"));markDirty("profile");tgRefresh();pushState();return true}   // settings carry the language the reminders use
document.getElementById("push-on").addEventListener("click",async()=>{try{
  const reg=await navigator.serviceWorker.ready;const cur=await reg.pushManager.getSubscription();
  if(cur){await fetch("/api/push/unsubscribe",{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({endpoint:cur.endpoint})});await cur.unsubscribe();tgRefresh();return pushState()}
  await pushEnable()}catch(e){toast(String(e.message||e))}});
document.getElementById("push-test").addEventListener("click",async()=>{const r=await fetch("/api/push/test",{method:"POST",credentials:"same-origin"});const j=await r.json();toast(j.sent?t("ส่งทดสอบแล้ว"):t("ไม่มีเครื่องที่รับแจ้งเตือน"))});
