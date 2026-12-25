// account.js — sign in (Google, email + password, Face ID), first-run claim of the old single-user data, account menu, sign out.
// Classic script: shares globals with the other files in /js (load order is set in index.html; must load before app.js).
// Local data belongs to one account: localStorage "uid" remembers whose it is; another account on this device starts clean.
const ACCT_KEEP=["lang","recpal","libView","sttab","hasPasskey","testSite","feats"];
let ME=null,acctMode="login";
async function acctStatus(){const r=await API.call("/api/auth/status");if(r.status!==200||!r.j)throw new Error(r.status);return r.j}
function wipeLocal(uid){leaving=true;const keep={};ACCT_KEEP.forEach(k=>{try{const v=localStorage.getItem(k);if(v!=null)keep[k]=v}catch(e){}});
  try{localStorage.clear();Object.entries(keep).forEach(([k,v])=>localStorage.setItem(k,v));if(uid)localStorage.setItem("uid",uid)}catch(e){}}
const localUid=()=>{try{return localStorage.getItem("uid")}catch(e){return null}};
// "เว็บทดสอบ" strip: only when the server says this is the test site. Its last answer is remembered, so the strip also shows when the server cannot be reached
let stripOn=false;
function testStrip(on){try{if(on===undefined)on=localStorage.getItem("testSite")==="1";else if(on)localStorage.setItem("testSite","1");else localStorage.removeItem("testSite")}catch(e){}
  if(on&&!stripOn){stripOn=true;const s=document.createElement("script");s.src="/js/test-strip.js?v=1";document.head.appendChild(s)}}
// startup gate: nothing is synced until we know who is signed in and the local data is theirs
async function acctBoot(){let st;try{st=await acctStatus()}catch(e){testStrip();return cloudLoad()}   // offline → keep working locally; sync.js asks again later
  testStrip(!!st.testSite);featSet(st.features);   // which new features are open (limits.js)
  ME=st.me;window.GOOGLE_CLIENT_ID=st.googleClientId;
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
/* ---- sign in ---- */
function showLogin(){const m=document.getElementById("login");m.hidden=false;acctSetMode("login");
  
  const gid=window.GOOGLE_CLIENT_ID;if(gid&&!document.getElementById("g-btn").dataset.on){
    const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;s.onload=()=>{try{
      google.accounts.id.initialize({client_id:gid,callback:r=>acctPost("/api/auth/google",{credential:r.credential})});
      google.accounts.id.renderButton(document.getElementById("g-btn"),{theme:"filled_black",size:"large",shape:"pill",width:400,text:"continue_with",locale:lang==="th"?"th":"en"});
      document.getElementById("g-btn").dataset.on=1;document.getElementById("g-wrap").hidden=false}catch(e){}};document.head.appendChild(s)}}
function acctSetMode(m){acctMode=m;const su=m==="signup";document.getElementById("acct-pw").setAttribute("autocomplete",su?"new-password":"current-password");try{acctClearErr()}catch(e){}[["acct-name","ชื่อ"],["acct-email","อีเมล"],["acct-pw","รหัสผ่าน"]].forEach(([i,p])=>document.getElementById(i).placeholder=t(p));[["lb-name","ชื่อ"],["lb-email","อีเมล"],["lb-pw","รหัสผ่าน"]].forEach(([i,p])=>document.getElementById(i).textContent=t(p));document.getElementById("lb-name").hidden=!su;document.getElementById("acct-name").hidden=!su;
  document.getElementById("acct-pw").autocomplete=su?"new-password":"current-password";
  document.getElementById("acct-go").textContent=t(su?"สมัคร":"เข้าสู่ระบบ");document.getElementById("acct-sw-t").textContent=t(su?"มีบัญชีแล้ว?":"ยังไม่มีบัญชี?");
  document.getElementById("acct-sw").textContent=t(su?"เข้าสู่ระบบ":"สมัคร");document.getElementById("login-err").hidden=true}
async function acctPost(u,b){const e=document.getElementById("login-err"),go=document.getElementById("acct-go");acctClearErr();
  go.disabled=true;go.classList.add("busy");go.setAttribute("aria-busy","true");
  let r;try{r=await post(u,b)}catch(x){r={ok:false,json:async()=>({error:"network"})}}
  if(r.ok){location.reload();return}
  go.disabled=false;go.classList.remove("busy");go.removeAttribute("aria-busy");
  const j=await r.json().catch(()=>({}));const map={"email taken":["email","อีเมลนี้มีบัญชีแล้ว — กด เข้าสู่ระบบ แทน"],"wrong email or password":["pw","อีเมลหรือรหัสผ่านไม่ถูก — ลองพิมพ์ใหม่ หรือกดรูปตาเพื่อดูรหัส"],"password too short":["pw","รหัสผ่านต้องมีอย่างน้อย 8 ตัว"],"bad email":["email","รูปแบบอีเมลไม่ถูก เช่น name@gmail.com"],"too many attempts":["","ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่"],"network":["","ต่อเน็ตไม่ได้ — เช็คอินเทอร์เน็ตแล้วลองใหม่"]};
  const [f,m]=map[j.error]||["","เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง"];if(f)acctErr(f,t(m));else{e.textContent=t(m);e.hidden=false}}
function acctErr(f,m){const i=document.getElementById(f==="email"?"acct-email":"acct-pw"),p=document.getElementById("err-"+f);i.setAttribute("aria-invalid","true");i.setAttribute("aria-describedby","err-"+f);p.textContent=m;p.hidden=false;i.focus()}
function acctClearErr(){document.getElementById("login-err").hidden=true;["email","pw"].forEach(f=>{const i=document.getElementById(f==="email"?"acct-email":"acct-pw");i.removeAttribute("aria-invalid");document.getElementById("err-"+f).hidden=true})}
["acct-email","acct-pw"].forEach(id=>document.getElementById(id).addEventListener("input",acctClearErr));
document.getElementById("pw-eye").addEventListener("click",ev=>{const i=document.getElementById("acct-pw"),b=ev.currentTarget,on=i.type==="password";i.type=on?"text":"password";b.setAttribute("aria-pressed",on);b.setAttribute("aria-label",t(on?"ซ่อนรหัสผ่าน":"แสดงรหัสผ่าน"));i.focus()});
Object.assign(EN,{"อีเมลนี้มีบัญชีแล้ว — กด เข้าสู่ระบบ แทน":"This email already has an account — tap Sign in instead","อีเมลหรือรหัสผ่านไม่ถูก — ลองพิมพ์ใหม่ หรือกดรูปตาเพื่อดูรหัส":"Email or password is wrong — retype it, or tap the eye to check","รหัสผ่านต้องมีอย่างน้อย 8 ตัว":"Password needs at least 8 characters","รูปแบบอีเมลไม่ถูก เช่น name@gmail.com":"That email doesn't look right, e.g. name@gmail.com","ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่":"Too many tries — wait a moment and try again","ต่อเน็ตไม่ได้ — เช็คอินเทอร์เน็ตแล้วลองใหม่":"Can't connect — check your internet and try again","เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง":"Couldn't sign in — please try again","แสดงรหัสผ่าน":"Show password","ซ่อนรหัสผ่าน":"Hide password"});
document.getElementById("acct-sw").addEventListener("click",()=>acctSetMode(acctMode==="login"?"signup":"login"));
document.getElementById("login-form").addEventListener("submit",ev=>{ev.preventDefault();const em=document.getElementById("acct-email").value.trim(),pw=document.getElementById("acct-pw").value;acctClearErr();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)){acctErr("email",t("รูปแบบอีเมลไม่ถูก เช่น name@gmail.com"));return}if(pw.length<8){acctErr("pw",t("รหัสผ่านต้องมีอย่างน้อย 8 ตัว"));return}
  if(acctMode==="signup")acctPost("/api/auth/signup",{email:em,password:pw,name:document.getElementById("acct-name").value.trim()});else acctPost("/api/auth/login",{email:em,password:pw})});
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
  box.innerHTML=`<div class="menu-row" style="cursor:default"><span class="mi">${licon("user")||"👤"}</span><span class="mt"><b>${esc(ME.name||ME.email||"")}</b><small>${esc(ME.email||"")}${how?" · "+esc(how):""}</small></span></div>
    <button class="menu-row" data-profile><span class="mi">${licon("dumbbell")}</span><span class="mt"><b>${t("โปรไฟล์")}</b><small>${PROFILE?esc(`${PROFILE.est?"":`${PROFILE.w} kg · `}${t({cut:"ลดไขมัน",bulk:"เพิ่มกล้าม",keep:"รักษาหุ่น"}[PROFILE.goal]||"")}`):t("ตั้งค่าเป้าหมาย")}</small></span><span class="mc">›</span></button>
    ${ME.admin?`<button class="menu-row" data-mod><span class="mi">⚑</span><span class="mt"><b>${t("ดูแลชุมชน")}</b><small>${t("รายงานที่รอตรวจ")}</small></span><span class="mc">›</span></button>`:""}
    <button class="menu-row warn" data-logout><span class="mi">↩</span><span class="mt"><b>${t("ออกจากระบบ")}</b><small>${t("ล้างข้อมูลในเครื่องนี้")}</small></span></button>`;
  box.querySelector("[data-profile]").addEventListener("click",openProfile);box.querySelector("[data-mod]")?.addEventListener("click",openModeration);
  box.querySelector("[data-logout]").addEventListener("click",async ev=>{const b=ev.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.querySelector("b").textContent=t("แตะอีกครั้งเพื่อออก");return}
    if(b.dataset.busy)return;b.dataset.busy=1;const back=()=>{delete b.dataset.busy;delete b.dataset.sure;b.querySelector("b").textContent=t("ออกจากระบบ")};
    try{await Promise.race([flush(),new Promise(r=>setTimeout(r,6000))])}catch(e){}
    if(pendCount(true).any&&!await askDrop(unsentTitle(),t("ออกตอนนี้ รายการที่ยังไม่ได้ส่งจะหาย ต่อเน็ตก่อนแล้วค่อยออก"),t("ยังไม่ออก"),t("ออกเลย"))){back();return}
    const n=pendCount(true).n;let out=false;try{out=(await post("/api/logout")).ok}catch(e){}
    if(!out){back();toast(t("ออกไม่ได้ตอนนี้ ต่อเน็ตแล้วลองใหม่"));return}   // still signed in: clearing the phone would lose things for nothing
    if(pendCount(true).n>n){leaving=true;location.reload();return}   // something was ticked while signing out: it stays on the phone for this account and is sent at the next sign-in
    wipeLocal(null);try{localStorage.removeItem("uid")}catch(e){}location.reload()})}
Object.assign(EN,{"อาจมีรายการที่ยังไม่ได้ส่ง":"Some items may not be sent yet","เป็นของบัญชีก่อนหน้าในเครื่องนี้ ใช้บัญชีใหม่ต่อแล้วจะหาย":"They belong to the account used on this phone before. Going on with the new one loses them","กลับไปบัญชีเดิม":"Back to the old account","ใช้บัญชีใหม่":"Use the new account","ออกตอนนี้ รายการที่ยังไม่ได้ส่งจะหาย ต่อเน็ตก่อนแล้วค่อยออก":"Signing out now loses what was not sent. Go online first","ยังไม่ออก":"Stay","ออกเลย":"Sign out anyway","ออกไม่ได้ตอนนี้ ต่อเน็ตแล้วลองใหม่":"Can't sign out now. Go online and try again"});
Object.assign(EN,{"คนที่ติดตามเห็นอะไรบ้าง":"What followers can see","รายงานที่รอตรวจ":"Reports to review","PIN เดิม":"Old PIN","บัญชี":"Account","หรือ":"or","สมัคร":"Sign up","เข้าสู่ระบบ":"Sign in","มีบัญชีแล้ว?":"Have an account?","ยังไม่มีบัญชี?":"No account yet?","อีเมลนี้มีบัญชีแล้ว — เข้าสู่ระบบแทน":"This email already has an account — sign in instead","อีเมลหรือรหัสผ่านไม่ถูกต้อง":"Wrong email or password","รหัสผ่านอย่างน้อย 8 ตัว":"Password needs at least 8 characters","อีเมลไม่ถูกต้อง":"Invalid email","ลองบ่อยเกินไป รอสักครู่":"Too many tries — wait a moment","เข้าสู่ระบบด้วย Google ไม่สำเร็จ":"Google sign-in failed","เข้าสู่ระบบไม่สำเร็จ":"Sign-in failed","ย้ายข้อมูลเดิมเข้าบัญชี":"Move your old data into this account","แอปนี้มีข้อมูลเดิม (ล็อกด้วย PIN) อยู่":"This app has older data (PIN-locked)","รายการ":"items","ใส่ PIN เดิมเพื่อย้ายทั้งหมดเข้าบัญชี":"enter the old PIN to move it all into","PIN ไม่ถูกต้อง":"Wrong PIN","ย้ายไม่สำเร็จ":"Couldn't move the data","ย้ายข้อมูลเข้าบัญชีนี้":"Move into this account","ไม่ใช่ข้อมูลของฉัน — ข้าม":"Not my data — skip","อีเมล + รหัสผ่าน":"email + password","ออกจากระบบ":"Sign out","ล้างข้อมูลในเครื่องนี้":"Clears data on this device","แตะอีกครั้งเพื่อออก":"Tap again to sign out","ร่างกาย · กิน · ออกกำลัง — วันนี้":"Body · Eat · Train — today","ชื่อ":"Name","อีเมล":"Email","รหัสผ่าน":"Password"});

Object.assign(EN,{"ดำเนินการต่อด้วย Google":"Continue with Google"});
