// account.js — sign in (Google), first-run claim of the old single-user data, account menu, sign out.
// Classic script: shares globals with the other files in /js (load order is set in index.html; must load before app.js).
// Local data belongs to one account: localStorage "uid" remembers whose it is; another account on this device starts clean.
const ACCT_KEEP=["lang","recpal","libView","sttab","testSite","feats"];
let ME=null,SVC_OFF=new Set();const svcOff=k=>SVC_OFF.has(k);   // "push", "telegram", "signup": src/switches.js
// was = whose data this phone holds: the server says gone when that account was deleted (account-delete.js)
async function acctStatus(){const lu=localUid(),r=await API.call("/api/auth/status"+(lu?"?was="+encodeURIComponent(lu):""));if(r.status!==200||!r.j)throw new Error(r.status);return r.j}
function wipeLocal(uid){leaving=true;offlineWipe();const keep={};ACCT_KEEP.forEach(k=>{try{const v=localStorage.getItem(k);if(v!=null)keep[k]=v}catch(e){}});
  try{localStorage.clear();Object.entries(keep).forEach(([k,v])=>localStorage.setItem(k,v));if(uid)localStorage.setItem("uid",uid)}catch(e){}}
const localUid=()=>{try{return localStorage.getItem("uid")}catch(e){return null}};
// "เว็บทดสอบ" strip: only when the server says this is the test site. Its last answer is remembered, so the strip also shows when the server cannot be reached
let stripOn=false;
function testStrip(on){try{if(on===undefined)on=localStorage.getItem("testSite")==="1";else if(on)localStorage.setItem("testSite","1");else localStorage.removeItem("testSite")}catch(e){}
  if(on&&!stripOn){stripOn=true;const s=document.createElement("script");s.src="/js/test-strip.js?v=1";document.head.appendChild(s)}}
// startup gate: nothing is synced until we know who is signed in and the local data is theirs
async function acctBoot(){let st;try{st=await acctStatus()}catch(e){testStrip();if(offlineOut())return;return cloudLoad()}   // offline → keep working locally; sync.js asks again later
  testStrip(!!st.testSite);featSet(st.features);SVC_OFF=new Set(st.off||[]);if(SVC_OFF.has("push"))pushState().catch(()=>{});   // which new features are open (limits.js), and what the owner switched off for everybody
  ME=st.me;offlineKeep();window.GOOGLE_CLIENT_ID=st.googleClientId;
  if(st.gone)return acctGone();
  if(!ME){showLogin();return}
  const lu=localUid();
  if(st.legacy&&!lu){showClaim(st);return}
  if(lu!==ME.id){if(lu||!st.legacy){
    if(lu&&pendCount(true).any&&!await askDrop(unsentTitle(),t("เป็นของบัญชีก่อนหน้าในเครื่องนี้ ใช้บัญชีใหม่ต่อแล้วจะหาย"),t("กลับไปบัญชีเดิม"),t("ใช้บัญชีใหม่"))){try{await post("/api/logout")}catch(e){}leaving=true;location.reload();return}
    wipeLocal(ME.id);location.reload();return}}
  renderAcct();
  // a new person (not the owner who claimed the old data) builds their own plan once. Only when their data did load: no answer does not mean no plan
  if(await cloudLoad()&&!PROFILE&&!ME.owner)openOnboarding()}
const unsentTitle=()=>{const p=pendCount(true);if(p.maybe&&!p.n)return t("อาจมีรายการที่ยังไม่ได้ส่ง");return lang==="th"?`ยังไม่ได้ส่ง ${p.txt}`:`${p.txt} not sent yet`};
/* ---- sign in: Google only (the test site adds its own form, test-login.js) ---- */
const $a=id=>document.getElementById(id);
// Google refuses to open inside the browser of another app: those get the way out instead of a button that cannot work
const UA=navigator.userAgent,IN_TG=()=>typeof TGWA!=="undefined"&&TGWA;
const inApp=()=>IN_TG()?"tg":/\bLine\//i.test(UA)?"line":/FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|Bytedance|; wv\)/i.test(UA)?"app":"";
// LINE opens the phone's own browser for an address with this parameter. Still in LINE afterwards = it did not → the copy-the-link way
const lineTried=new URLSearchParams(location.search).has("openExternalBrowser");
if(lineTried)history.replaceState(null,"",location.pathname+location.hash);
function acctTop(b,txt,btn,f){const e=document.createElement("div");e.innerHTML=`<p class="acct-note"><b>${esc(t(b))}</b>${esc(t(txt))}</p>${btn?`<button type="button" class="acct-out">${esc(t(btn))}</button>`:""}`;$a("acct-top").append(...e.children);$a("acct-top").hidden=false;if(btn)$a("acct-top").querySelector("button").addEventListener("click",f)}
const acctHint=s=>{$a("acct-hint").textContent=s?t(s):"";$a("acct-hint").hidden=!s};
async function copyLink(){const url=location.origin+"/";try{await navigator.clipboard.writeText(url);acctHint("คัดลอกลิงก์แล้ว เปิด Safari หรือ Chrome แล้ววาง")}catch(e){$a("acct-hint").textContent=url;$a("acct-hint").hidden=false}}
function showLogin(){$a("login").hidden=false;$a("login-err").hidden=true;$a("acct-top").innerHTML="";$a("acct-top").hidden=true;
  let bye=false;try{bye=sessionStorage.getItem("acctgone")==="1";sessionStorage.removeItem("acctgone")}catch(e){}
  if(bye)acctTop("ลบบัญชีแล้ว","ข้อมูลทั้งหมดถูกลบออกแล้ว");
  const app=inApp();
  if(app==="line"&&!lineTried){acctTop("เข้าจากในแอป LINE ไม่ได้","Google ให้เข้าผ่านเบราว์เซอร์เท่านั้น","เปิดในเบราว์เซอร์",()=>location.assign("/?openExternalBrowser=1"));return}
  if(app==="line"||app==="app"){acctTop("เข้าจากในแอปนี้ไม่ได้","กด ⋯ ที่มุมจอ แล้วเลือกเปิดในเบราว์เซอร์","คัดลอกลิงก์",copyLink);return}
  if(app==="tg")acctTop("เข้าครั้งแรกในเบราว์เซอร์","แล้วเชื่อมที่ เพิ่มเติม › Telegram ครั้งต่อไปเข้าจากที่นี่ได้เลย","เปิดในเบราว์เซอร์",()=>{
    try{sessionStorage.removeItem("tgauth");Telegram.WebApp.openLink(location.origin+"/")}catch(e){window.open(location.origin+"/","_blank")}
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)location.reload()})});   // back from there, linked: straight in
  googleBtn()}
// our own yellow face is drawn at once; the real Google button lies on top of it, invisible, once Google's script is here
async function googleBtn(){const w=$a("g-wrap"),box=$a("g-btn");if(box.dataset.on)return;box.dataset.on="1";w.hidden=false;w.classList.add("wait");w.classList.toggle("alt",inApp()==="tg");$a("login-err").hidden=true;acctHint("เข้าครั้งแรกหรือเคยใช้แล้ว กดปุ่มเดียวกัน");
  const no=()=>{delete box.dataset.on;w.hidden=true;acctHint("");acctFail("เปิดปุ่ม Google ไม่ได้ เช็กเน็ตแล้วลองใหม่",googleBtn)};
  if(window.GOOGLE_CLIENT_ID===undefined)try{const st=await acctStatus();testStrip(!!st.testSite);window.GOOGLE_CLIENT_ID=st.googleClientId}catch(e){return no()}   // the first answer never came
  if(stripOn){const s=document.createElement("script");s.src="/js/test-login.js?v=2";document.head.appendChild(s);return}
  const gid=window.GOOGLE_CLIENT_ID;if(!gid)return no();
  const s=document.createElement("script");let done=false;const end=f=>{if(!done){done=true;clearTimeout(tm);f()}},tm=setTimeout(()=>end(no),15000);
  s.src="https://accounts.google.com/gsi/client";s.async=true;s.onerror=()=>end(no);
  s.onload=()=>end(()=>{try{google.accounts.id.initialize({client_id:gid,callback:r=>acctPost("/api/auth/google",{credential:r.credential})});box.innerHTML="";
      google.accounts.id.renderButton(box,{theme:"filled_black",size:"large",shape:"pill",width:400,text:"continue_with",locale:lang==="th"?"th":"en"});w.classList.remove("wait")}catch(e){no()}});
  document.head.appendChild(s)}
// what went wrong, under the button; again = also a button that tries once more
function acctFail(m,again){const e=$a("login-err");e.textContent=t(m);if(again){const b=document.createElement("button");b.type="button";b.className="acct-out";b.textContent=t("ลองใหม่");b.addEventListener("click",()=>again());e.appendChild(b)}e.hidden=false}
const NOSIGNUP="ตอนนี้ยังไม่เปิดรับสมัคร คนที่มีบัญชีแล้วเข้าได้ตามเดิม";
Object.assign(EN,{[NOSIGNUP]:"Not taking new people right now. If you have an account, sign in as usual","ปิดชั่วคราว ตอนนี้ยังไม่ส่งแจ้งเตือน":"Paused for now. No reminders are sent"});
// → true when signed in (the page starts again), else the server's reason
async function acctPost(u,b){$a("login-err").hidden=true;const w=$a("g-wrap");w.classList.add("wait");w.setAttribute("aria-busy","true");
  let r;try{r=await post(u,b)}catch(x){r=null}
  if(r&&r.ok){location.reload();return true}
  w.classList.remove("wait");w.removeAttribute("aria-busy");const why=r?((await r.json().catch(()=>null))||{}).error||"":"network";
  if(u==="/api/auth/google")acctFail(why==="network"?"ต่อเน็ตไม่ได้ เช็กเน็ตแล้วลองใหม่":why==="too many attempts"?"ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่":why==="signups closed"?NOSIGNUP:"เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง");
  return why}
Object.assign(EN,{"เข้าครั้งแรกหรือเคยใช้แล้ว กดปุ่มเดียวกัน":"First time or coming back, same button","เข้าจากในแอป LINE ไม่ได้":"You can't sign in inside LINE","Google ให้เข้าผ่านเบราว์เซอร์เท่านั้น":"Google only allows it in a browser","เปิดในเบราว์เซอร์":"Open in browser","เข้าจากในแอปนี้ไม่ได้":"You can't sign in inside this app","กด ⋯ ที่มุมจอ แล้วเลือกเปิดในเบราว์เซอร์":"Tap ⋯ in the corner and choose Open in browser","คัดลอกลิงก์":"Copy link","คัดลอกลิงก์แล้ว เปิด Safari หรือ Chrome แล้ววาง":"Link copied. Open Safari or Chrome and paste it",
  "เข้าครั้งแรกในเบราว์เซอร์":"First time? Sign in in your browser","แล้วเชื่อมที่ เพิ่มเติม › Telegram ครั้งต่อไปเข้าจากที่นี่ได้เลย":"Then link it at More › Telegram. Next time you go straight in from here","เปิดปุ่ม Google ไม่ได้ เช็กเน็ตแล้วลองใหม่":"Can't load the Google button. Check your internet and try again","ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่":"Too many tries. Wait a moment and try again","ต่อเน็ตไม่ได้ เช็กเน็ตแล้วลองใหม่":"Can't connect. Check your internet and try again","เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง":"Couldn't sign in. Please try again"});
/* ---- first run: move the old PIN data into this account ---- */
function showClaim(st){const m=document.getElementById("claim");m.hidden=false;document.getElementById("claim-pin").placeholder=t("PIN เดิม");document.getElementById("lb-pin").textContent=t("PIN เดิม");
  document.getElementById("claim-sum").textContent=t("แอปนี้มีข้อมูลเดิม (ล็อกด้วย PIN) อยู่")+` · ${st.docs} ${t("รายการ")} — `+t("ใส่ PIN เดิมเพื่อย้ายทั้งหมดเข้าบัญชี")+` ${ME.email||ME.name}`;
  document.getElementById("claim-go").onclick=async()=>{const e=document.getElementById("claim-err");e.hidden=true;
    const r=await post("/api/auth/claim",{pin:document.getElementById("claim-pin").value});
    if(r.ok){wipeLocal(ME.id);location.reload();return}   // the server copy is the truth: start from it so stale local data is not uploaded again
    const j=await r.json().catch(()=>({}));e.textContent=t(j.error==="wrong pin"?"PIN ไม่ถูกต้อง":j.error==="too many attempts"?"ลองบ่อยเกินไป รอสักครู่":"ย้ายไม่สำเร็จ");e.hidden=false};
  document.getElementById("claim-skip").onclick=()=>{wipeLocal(ME.id);location.reload()}}
/* ---- More › account ---- */
function renderAcct(){const box=document.getElementById("acct-menu");if(!box||!ME)return;
  const how=[ME.google?"Google":"",ME.password?t("อีเมล + รหัสผ่าน"):""].filter(Boolean).join(" · ");
  box.innerHTML=`<div class="menu-row" style="cursor:default"><span class="mi">${licon("user")||"👤"}</span><span class="mt"><b>${esc(ME.name||ME.email||"")}</b><small>${esc([ME.email,how].filter(Boolean).join(" · "))}</small></span></div>
    <button class="menu-row" data-profile><span class="mi">${licon("dumbbell")}</span><span class="mt"><b>${t("โปรไฟล์")}</b><small>${PROFILE?esc(`${PROFILE.est?"":`${PROFILE.w} kg · `}${t({cut:"ลดไขมัน",bulk:"เพิ่มกล้าม",keep:"รักษาหุ่น"}[PROFILE.goal]||"")}`):t("ตั้งค่าเป้าหมาย")}</small></span><span class="mc">›</span></button>
    ${ME.admin?`<button class="menu-row" data-admin><span class="mi">${licon("chart")}</span><span class="mt"><b>${t("หน้าแอดมิน")}</b><small>${t("คนใหม่ ข้อมูล เปิดปิดฟีเจอร์")}</small></span><span class="mc">›</span></button>`:""}
    <button class="menu-row warn" data-logout><span class="mi">↩</span><span class="mt"><b>${t("ออกจากระบบ")}</b><small>${t("ล้างข้อมูลในเครื่องนี้")}</small></span></button>${delRow()}`;
  box.querySelector("[data-profile]").addEventListener("click",openProfile);box.querySelector("[data-admin]")?.addEventListener("click",()=>location.assign("/admin"));box.querySelector("[data-acct-del]")?.addEventListener("click",openDelAcct);
  box.querySelector("[data-logout]").addEventListener("click",async ev=>{const b=ev.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.querySelector("b").textContent=t("แตะอีกครั้งเพื่อออก");return}
    if(b.dataset.busy)return;b.dataset.busy=1;const back=()=>{delete b.dataset.busy;delete b.dataset.sure;b.querySelector("b").textContent=t("ออกจากระบบ")};
    try{await Promise.race([flush(),new Promise(r=>setTimeout(r,6000))])}catch(e){}
    if(pendCount(true).any&&!await askDrop(unsentTitle(),t("ออกตอนนี้ รายการที่ยังไม่ได้ส่งจะหาย ต่อเน็ตก่อนแล้วค่อยออก"),t("ยังไม่ออก"),t("ออกเลย"))){back();return}
    const n=pendCount(true).n;let out=false;try{out=(await post("/api/logout")).ok}catch(e){}
    if(!out){back();toast(t("ออกไม่ได้ตอนนี้ ต่อเน็ตแล้วลองใหม่"));return}   // still signed in: clearing the phone would lose things for nothing
    if(pendCount(true).n>n){leaving=true;location.reload();return}   // something was ticked while signing out: it stays on the phone for this account and is sent at the next sign-in
    wipeLocal(null);try{localStorage.removeItem("uid")}catch(e){}location.reload()})}
Object.assign(EN,{"อาจมีรายการที่ยังไม่ได้ส่ง":"Some items may not be sent yet","เป็นของบัญชีก่อนหน้าในเครื่องนี้ ใช้บัญชีใหม่ต่อแล้วจะหาย":"They belong to the account used on this phone before. Going on with the new one loses them","กลับไปบัญชีเดิม":"Back to the old account","ใช้บัญชีใหม่":"Use the new account","ออกตอนนี้ รายการที่ยังไม่ได้ส่งจะหาย ต่อเน็ตก่อนแล้วค่อยออก":"Signing out now loses what was not sent. Go online first","ยังไม่ออก":"Stay","ออกเลย":"Sign out anyway","ออกไม่ได้ตอนนี้ ต่อเน็ตแล้วลองใหม่":"Can't sign out now. Go online and try again"});
Object.assign(EN,{"หน้าแอดมิน":"Admin page","คนใหม่ ข้อมูล เปิดปิดฟีเจอร์":"New people, data, feature switches","PIN เดิม":"Old PIN","บัญชี":"Account","ลองบ่อยเกินไป รอสักครู่":"Too many tries — wait a moment","ย้ายข้อมูลเดิมเข้าบัญชี":"Move your old data into this account","แอปนี้มีข้อมูลเดิม (ล็อกด้วย PIN) อยู่":"This app has older data (PIN-locked)","รายการ":"items","ใส่ PIN เดิมเพื่อย้ายทั้งหมดเข้าบัญชี":"enter the old PIN to move it all into","PIN ไม่ถูกต้อง":"Wrong PIN","ย้ายไม่สำเร็จ":"Couldn't move the data","ย้ายข้อมูลเข้าบัญชีนี้":"Move into this account","ไม่ใช่ข้อมูลของฉัน — ข้าม":"Not my data — skip","อีเมล + รหัสผ่าน":"email + password","ออกจากระบบ":"Sign out","ล้างข้อมูลในเครื่องนี้":"Clears data on this device","แตะอีกครั้งเพื่อออก":"Tap again to sign out","ร่างกาย · กิน · ออกกำลัง — วันนี้":"Body · Eat · Train — today","ชื่อ":"Name"});

Object.assign(EN,{"ดำเนินการต่อด้วย Google":"Continue with Google"});
