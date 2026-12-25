// telegram.js — Telegram: More › Telegram sheet (link, training-reminder days + time, test, unlink; mock tab 79)
// and the Mini App mode when WeightGram is opened from inside Telegram.
// Classic script: loads after account.js / push.js / refresh.js and before app.js (index.html).
/* ---------- Mini App: only when launched from Telegram (the launch data arrives in the URL hash) ---------- */
const TG_LAUNCH=/[#&]tgWebAppData=/.test(location.hash);
let TGWA=TG_LAUNCH;try{if(TG_LAUNCH)sessionStorage.setItem("tgwa","1");else TGWA=sessionStorage.getItem("tgwa")==="1"}catch(e){}
// the SDK must read the hash before app.js does: load it right here, synchronously, then clean the URL
if(TGWA)document.write('<script src="https://telegram.org/js/telegram-web-app.js"><\/script><script>tgStart()<\/script>');
function tgApp(){return TGWA&&window.Telegram&&Telegram.WebApp&&tgInit()?Telegram.WebApp:null}
function tgInit(){const w=window.Telegram&&Telegram.WebApp;if(TGWA&&w&&w.initData)return w.initData;try{return TGWA&&sessionStorage.getItem("tginit")||""}catch(e){return ""}}
function tgStart(){
  const w=window.Telegram&&Telegram.WebApp;
  // deep link from a bot button (?go=food|gym) → that tab; Telegram's own #tgWebAppData… never reaches the app's hash routing
  const go=new URLSearchParams(location.search).get("go"),tab=["home","food","gym","more"].includes(go)?go:"";
  if(TG_LAUNCH||go)history.replaceState(null,"",location.pathname+(tab?"#"+tab:""));
  // after a reload inside Telegram the launch data may only be in this tab's storage
  let saved="";try{saved=TG_LAUNCH?"":sessionStorage.getItem("tginit")||""}catch(e){}
  if(!w||!(w.initData||saved)){TGWA=false;try{sessionStorage.removeItem("tgwa")}catch(e){}return}   // opened some other way: plain web mode
  if(w.initData)try{sessionStorage.setItem("tginit",w.initData)}catch(e){}
  const h=document.documentElement;h.classList.add("tg");
  const v=x=>w.isVersionAtLeast&&w.isVersionAtLeast(x);
  try{w.ready();w.expand()}catch(e){}
  if(v("7.7"))try{w.disableVerticalSwipes()}catch(e){}   // our pull-to-refresh, not Telegram's swipe-to-minimise
  // height: Telegram's stable viewport (does not jump while the sheet is dragged); app.js fit() leaves --app-h alone in Telegram
  const fit=()=>{const sh=w.viewportStableHeight||innerHeight;h.style.setProperty("--app-h",Math.round(sh)+"px")};
  fit();try{w.onEvent("viewportChanged",e=>{if(!e||e.isStateStable!==false)fit()})}catch(e){}
  // Back: close the open sheet first, then go back a tab
  if(v("6.1")){const B=w.BackButton,shown=()=>[...document.querySelectorAll(".modal:not(.pad)")].filter(m=>!m.hidden&&!["login","onb","claim"].includes(m.id));
    let vis=null;const upd=()=>{const want=!!(shown().length||(location.hash.slice(1)||"home")!=="home");if(want===vis)return;vis=want;try{want?B.show():B.hide()}catch(e){}};
    B.onClick(()=>{const open=shown();if(open.length){const m=open[open.length-1],x=m.querySelector(".sh-x,[data-gen-close],.rest-x,[aria-label='ปิด'],[aria-label='Close']");
        if(x)x.click();else document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));setTimeout(upd,50);return}
      const at=location.hash;history.back();setTimeout(()=>{if(location.hash===at&&at&&at!=="#home")location.hash="home"},300)});
    addEventListener("hashchange",upd);new MutationObserver(upd).observe(document.body,{subtree:true,attributes:true,attributeFilter:["hidden"]});upd()}
  // a workout in progress: ask before Telegram closes the app
  if(v("6.2")){let on=null;setInterval(()=>{const busy=typeof picked!=="undefined"&&!!picked;if(busy!==on){on=busy;try{busy?w.enableClosingConfirmation():w.disableClosingConfirmation()}catch(e){}}},1000)}
}
// sign-in inside Telegram: a linked Telegram account signs straight in; an unlinked one signs in normally, then gets linked
if(typeof acctBoot==="function"){const boot0=acctBoot;
  acctBoot=async function(){const init=tgInit(),lu0=localUid();
    if(TGWA&&init){let tried=false;try{tried=sessionStorage.getItem("tgauth")==="1"}catch(e){}
      if(!tried)try{const r=await post("/api/tg/auth",{initData:init}),j=await r.json().catch(()=>({}));
        if(r.ok||r.status===401)sessionStorage.setItem("tgauth","1");if(r.ok&&j.linked===false)sessionStorage.setItem("tglink","1")}catch(e){}}   // 401 = stale launch data: retrying won't help until Telegram reopens the app
    await boot0.apply(this,arguments);
    // link only on a page that booted as this account (a first sign-in on the device wipes and reloads first); keep the flag until the server answers
    if(ME&&TGWA&&init&&lu0===ME.id){let want=false;try{want=sessionStorage.getItem("tglink")==="1"}catch(e){}
      if(want)try{const r=await post("/api/tg/link",{initData:init});
        if(r.ok||r.status===409||r.status===401){sessionStorage.removeItem("tglink");toast(t(r.ok?"เชื่อม Telegram แล้ว":r.status===409?"Telegram ถูกเชื่อมกับบัญชีอื่นอยู่":"เชื่อมไม่ได้ตอนนี้ ลองใหม่อีกครั้ง"))}}catch(e){}}
    if(ME)tgRefresh()}}

/* ---------- More › Telegram ---------- */
Object.assign(EN,{"ยังไม่เชื่อม":"Not linked","เชื่อม":"Link","เชื่อมแล้ว":"Linked","ส่งทาง Telegram แทน":"Sent via Telegram instead","เตือนเทรน":"Training reminder",
  "แจ้งเตือนมื้อและวิตามินส่งทาง Telegram":"Meal and vitamin reminders go to Telegram","เลิกเชื่อม":"Unlink","เชื่อม Telegram":"Link Telegram",
  "รับแจ้งเตือนมื้อ วิตามิน และวันเทรนในแชท Telegram และเปิด WeightGram จากในแชทได้":"Get meal, vitamin and training reminders in a Telegram chat, and open WeightGram right from the chat",
  "กด เชื่อม Telegram":"Tap Link Telegram","Telegram เปิด bot ของ WeightGram → กด Start":"Telegram opens the WeightGram bot → tap Start","เสร็จ · กลับมาตั้งวันเตือนเทรนที่นี่":"Done · come back here to pick training days",
  "เชื่อมแล้ว แจ้งเตือนย้ายไป Telegram ไม่เด้งซ้ำที่เครื่องนี้":"Once linked, reminders move to Telegram and never also pop up on this phone",
  "ยังไม่เลือกวัน = ไม่เตือนเทรน":"No days picked = no training reminder","ส่งโปรแกรมถัดไปในคิว · วันที่เทรนแล้วไม่ส่ง":"next program in your plan · skipped if you already trained",
  "กำลังเตรียมลิงก์…":"Preparing the link…","เชื่อมไม่ได้ตอนนี้ ลองใหม่อีกครั้ง":"Can't link right now. Try again",
  "ส่งข้อความทดสอบไป Telegram แล้ว":"Test message sent to Telegram","ส่งไม่สำเร็จ ลองใหม่อีกครั้ง":"Couldn't send. Try again","Telegram บล็อก bot อยู่ เลยเลิกเชื่อมให้แล้ว":"The bot is blocked in Telegram, so it was unlinked",
  "เลิกเชื่อม Telegram?":"Unlink Telegram?","แจ้งเตือนจะกลับมาที่เครื่องนี้ (ถ้าเปิดไว้)":"Reminders come back to this phone (if turned on)","เลิกเชื่อมแล้ว":"Unlinked","เชื่อม Telegram แล้ว":"Telegram linked",
  "ทุก":"Every","เวลา_a":"at","Telegram ถูกเชื่อมกับบัญชีอื่นอยู่":"This Telegram is linked to another account"});
let TG={ready:false,linked:false,push:false,username:"",days:[],time:"18:00"},tgPoll=null;
const tgEsc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function tgRefresh(){try{const r=await fetch("/api/tg?lang="+(typeof lang!=="undefined"&&lang==="en"?"en":"th"),{credentials:"same-origin"});if(r.ok)TG=await r.json()}catch(e){}tgRow();return TG}
function tgRow(){const r=document.querySelector('#v-more [data-act="tg"]');if(!r)return;r.style.display=TG.ready?"":"none";
  const st=document.getElementById("tg-state"),mc=document.getElementById("tg-mc");
  if(st)st.textContent=TG.off?t(PAUSED):TG.linked?t("เชื่อมแล้ว")+" · @"+TG.username:t("ยังไม่เชื่อม");
  if(mc)mc.innerHTML=TG.linked?"›":TG.off?"":`<span class="mc-btn">${t("เชื่อม")}</span>`;
  tgPushVia();try{gsRemind()}catch(e){}}
// a linked Telegram replaces web push for this account
function tgPushVia(){const row=document.querySelector('#v-more [data-act="push"]'),st=document.getElementById("push-state");if(!row)return;
  const via=!!(TG.ready&&TG.linked&&!TG.off),was=row.classList.contains("tg-via");row.classList.toggle("tg-via",via);if(via&&st)st.textContent=t("ส่งทาง Telegram แทน");else if(was&&!via)try{pushState()}catch(e){}}
if(typeof pushState==="function"){const ps0=pushState;pushState=async function(){const r=await ps0.apply(this,arguments);try{tgPushVia()}catch(e){}return r}}
const tgDaysLine=()=>{const d=TG.days.slice().sort((a,b)=>((a+6)%7)-((b+6)%7));if(!d.length)return t("ยังไม่เลือกวัน = ไม่เตือนเทรน");
  return `${t("ทุก")} ${d.map(x=>lang==="th"?WD[x]:WD_EN[x]).join(" ")} ${t("เวลา_a")} ${TG.time} · ${t("ส่งโปรแกรมถัดไปในคิว · วันที่เทรนแล้วไม่ส่ง")}`};
const PLANE='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 4 3 11l6 2.5M21 4l-4 16-8-6.5M21 4 9 13.5V19l3-3"/></svg>';
function tgStopPoll(){clearInterval(tgPoll);tgPoll=null;removeEventListener("visibilitychange",tgVis)}
async function tgVis(){if(document.visibilityState==="visible")await tgCheckLinked()}
async function tgCheckLinked(){const sh=document.getElementById("gen-sheet");if(sh.hidden||!sh.querySelector(".tg-sh")){tgStopPoll();return}
  await tgRefresh();if(TG.linked){tgStopPoll();openTg();toast(t("เชื่อม Telegram แล้ว"))}}
async function openTg(){tgStopPoll();
  if(TG.off&&!TG.linked){toast(t(PAUSED));return}   // linked: the sheet still opens, to unlink
  if(!TG.linked){
    openGen("Telegram",`<div class="tg-sh"><p class="tg-lead">${t("รับแจ้งเตือนมื้อ วิตามิน และวันเทรนในแชท Telegram และเปิด WeightGram จากในแชทได้")}</p>
      <ol class="tg-steps"><li>${t("กด เชื่อม Telegram")}</li><li>${t("Telegram เปิด bot ของ WeightGram → กด Start")}</li><li>${t("เสร็จ · กลับมาตั้งวันเตือนเทรนที่นี่")}</li></ol>
      <a class="btn primary tg-go" id="tg-link" role="button" aria-disabled="true" aria-busy="true" target="_blank" rel="noopener">${t("กำลังเตรียมลิงก์…")}</a>
      <p class="tg-note" id="tg-note">${t("เชื่อมแล้ว แจ้งเตือนย้ายไป Telegram ไม่เด้งซ้ำที่เครื่องนี้")}</p></div>`,async b=>{
      const a=b.querySelector("#tg-link");
      const prep=async()=>{a.setAttribute("aria-busy","true");a.setAttribute("aria-disabled","true");a.removeAttribute("href");a.textContent=t("กำลังเตรียมลิงก์…");
        let url="";try{const r=await post("/api/tg/code",{});if(r.ok)url=(await r.json()).url||""}catch(e){}
        a.removeAttribute("aria-busy");
        if(!url){a.textContent=t("ลองใหม่");a.removeAttribute("aria-disabled");a.dataset.retry="1";const n=b.querySelector("#tg-note");if(n)n.textContent=t("เชื่อมไม่ได้ตอนนี้ ลองใหม่อีกครั้ง");return}
        delete a.dataset.retry;a.href=url;a.textContent=t("เชื่อม Telegram");a.removeAttribute("aria-disabled")};
      // a real link (iOS blocks pop-ups opened after an await); inside Telegram open it with Telegram's own call
      a.addEventListener("click",ev=>{if(a.getAttribute("aria-disabled")==="true"){ev.preventDefault();return}
        if(a.dataset.retry){ev.preventDefault();prep();return}
        const w=tgApp();if(w&&w.openTelegramLink){ev.preventDefault();try{w.openTelegramLink(a.href)}catch(e){location.href=a.href}}
        if(!tgPoll){tgPoll=setInterval(tgCheckLinked,3000);addEventListener("visibilitychange",tgVis)}});
      prep()});
    return}
  openGen("Telegram",`<div class="tg-sh"><div class="tg-st"><span class="tg-ok" aria-hidden="true">${PLANE}</span><span><b>${t("เชื่อมแล้ว")} · @${tgEsc(TG.username)}</b><small>${t(TG.off?PAUSED:"แจ้งเตือนมื้อและวิตามินส่งทาง Telegram")}</small></span></div>
    <div class="pa-step" id="tg-days-h">${t("เตือนเทรน")}</div>
    ${dayChips(TG.days)}
    <label class="tg-time"><span>${t("เวลา")}</span><input type="time" id="tg-time" step="900" value="${tgEsc(TG.time)}"></label>
    <p class="tg-note" id="tg-line" aria-live="polite">${tgDaysLine()}</p>
    <div class="tg-act"><button type="button" class="btn tg-test" id="tg-test"${TG.off?" disabled":""}>${t("ส่งทดสอบ")}</button><button type="button" class="linkb tg-off" id="tg-off">${t("เลิกเชื่อม")}</button></div></div>`,b=>{
    const days=b.querySelector("[data-days]");if(days){days.setAttribute("role","group");days.setAttribute("aria-labelledby","tg-days-h")}
    let svT=null;const save=()=>{clearTimeout(svT);svT=setTimeout(async()=>{try{const r=await fetch("/api/tg/prefs",{method:"PUT",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify({days:TG.days,time:TG.time,lang})});toast(t(r.ok?"บันทึกแล้ว":"บันทึกไม่สำเร็จ"))}catch(e){toast(t("บันทึกไม่สำเร็จ"))}},500)};
    b.querySelectorAll("[data-days] .chip").forEach(c=>c.addEventListener("click",()=>{const d=+c.dataset.d,i=TG.days.indexOf(d);if(i>=0)TG.days.splice(i,1);else TG.days.push(d);
      c.setAttribute("aria-pressed",String(i<0));b.querySelector("#tg-line").textContent=tgDaysLine();save()}));
    b.querySelector("#tg-time").addEventListener("change",e=>{const m=/^(\d\d):(\d\d)$/.exec(e.target.value);if(!m)return;
      const q=Math.round((+m[1]*60+ +m[2])/15)*15%1440;TG.time=`${String(Math.floor(q/60)).padStart(2,"0")}:${String(q%60).padStart(2,"0")}`;e.target.value=TG.time;   // reminders run every 15 minutes
      b.querySelector("#tg-line").textContent=tgDaysLine();save()});
    const tb=b.querySelector("#tg-test");tb.addEventListener("click",async()=>{if(tb.disabled)return;tb.disabled=true;tb.setAttribute("aria-busy","true");
      try{const r=await post("/api/tg/test",{});if(r.status===410){await tgRefresh();closeGen();toast(t("Telegram บล็อก bot อยู่ เลยเลิกเชื่อมให้แล้ว"));try{pushState()}catch(e){}tb.disabled=false;tb.removeAttribute("aria-busy");return}
        toast(t(r.ok?"ส่งข้อความทดสอบไป Telegram แล้ว":"ส่งไม่สำเร็จ ลองใหม่อีกครั้ง"))}catch(e){toast(t("ส่งไม่สำเร็จ ลองใหม่อีกครั้ง"))}
      tb.disabled=false;tb.removeAttribute("aria-busy")});
    b.querySelector("#tg-off").addEventListener("click",async()=>{if(!await cfm(t("เลิกเชื่อม Telegram?"),t("แจ้งเตือนจะกลับมาที่เครื่องนี้ (ถ้าเปิดไว้)"),t("เลิกเชื่อม"),1))return;
      try{const r=await fetch("/api/tg",{method:"DELETE",credentials:"same-origin"});if(!r.ok)throw 0;TG.linked=false;tgRow();closeGen();toast(t("เลิกเชื่อมแล้ว"));try{pushState()}catch(e){}}catch(e){toast(t("บันทึกไม่สำเร็จ"))}})})}
document.querySelector('#v-more [data-act="tg"]')?.addEventListener("click",ev=>{ev.stopPropagation();openTg()});
// while Telegram carries the reminders, the Notifications row opens the Telegram sheet instead of switching web push
document.querySelector('#v-more [data-act="push"]')?.addEventListener("click",ev=>{if(!ev.currentTarget.classList.contains("tg-via"))return;ev.stopPropagation();openTg()});
// language switch redraws the Telegram texts (renderAll lives in app.js, which loads after this file)
addEventListener("DOMContentLoaded",()=>{const vm=document.getElementById("v-more");if(vm)vm.addEventListener("click",e=>{if(e.target.closest('[data-act="lang"]')&&TG.linked)setTimeout(tgRefresh,0)});if(typeof renderAll!=="function")return;const ra0=renderAll;renderAll=function(){const r=ra0.apply(this,arguments);try{tgRow()}catch(e){}return r}});
