// Email + password sign-in: on the test site only, which has no Google sign-in. account.js loads this file when the server says
// testSite, and the server itself has these two addresses only there (src/routes/session.js), so the real site never has them.
Object.assign(EN,{"เว็บทดสอบเข้าด้วย Google ไม่ได้ ใช้อีเมลทดสอบด้านล่าง":"No Google on the test site. Use the test email below","สมัคร":"Sign up","เข้าสู่ระบบ":"Sign in","มีบัญชีแล้ว?":"Have an account?","ยังไม่มีบัญชี?":"No account yet?","อีเมล":"Email","รหัสผ่าน":"Password","ชื่อ":"Name",
  "อีเมลนี้มีบัญชีแล้ว — กด เข้าสู่ระบบ แทน":"This email already has an account — tap Sign in instead","อีเมลหรือรหัสผ่านไม่ถูก — ลองพิมพ์ใหม่ หรือกดรูปตาเพื่อดูรหัส":"Email or password is wrong — retype it, or tap the eye to check","รหัสผ่านต้องมีอย่างน้อย 8 ตัว":"Password needs at least 8 characters","รูปแบบอีเมลไม่ถูก เช่น name@gmail.com":"That email doesn't look right, e.g. name@gmail.com","แสดงรหัสผ่าน":"Show password","ซ่อนรหัสผ่าน":"Hide password"});
let acctMode="login";
$a("acct-hint").insertAdjacentHTML("afterend",`<form id="login-form" novalidate class="stack" style="gap:8px">
  <label class="le-lb" id="lb-name" for="acct-name" hidden></label><input class="le-in" id="acct-name" name="name" autocomplete="name" hidden>
  <label class="le-lb" id="lb-email" for="acct-email"></label><input class="le-in" id="acct-email" name="email" type="email" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="username email" required>
  <p class="field-err" id="err-email" hidden></p>
  <label class="le-lb" id="lb-pw" for="acct-pw"></label>
  <div class="pw-wrap"><input class="le-in" id="acct-pw" name="password" type="password" autocomplete="current-password" required minlength="8"><button type="button" class="pw-eye" id="pw-eye" aria-label="${t("แสดงรหัสผ่าน")}" aria-pressed="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="eye-off" d="M4 4l16 16"/></svg></button></div>
  <p class="field-err" id="err-pw" hidden></p>
  <button class="btn primary" type="submit" id="acct-go"></button></form>
  <p class="note acct-sw"><span id="acct-sw-t"></span> <button class="linkb" type="button" id="acct-sw"></button></p>`);
function acctClearErr(){$a("login-err").hidden=true;["email","pw"].forEach(f=>{$a("acct-"+f).removeAttribute("aria-invalid");$a("err-"+f).hidden=true})}
function acctErr(f,m){const i=$a("acct-"+f),p=$a("err-"+f);i.setAttribute("aria-invalid","true");i.setAttribute("aria-describedby","err-"+f);p.textContent=t(m);p.hidden=false;i.focus()}
function acctSetMode(m){acctMode=m;const su=m==="signup";acctClearErr();
  [["name","ชื่อ"],["email","อีเมล"],["pw","รหัสผ่าน"]].forEach(([i,p])=>{$a("acct-"+i).placeholder=t(p);$a("lb-"+i).textContent=t(p)});$a("lb-name").hidden=$a("acct-name").hidden=!su;
  $a("acct-pw").autocomplete=su?"new-password":"current-password";$a("acct-go").textContent=t(su?"สมัคร":"เข้าสู่ระบบ");$a("acct-sw-t").textContent=t(su?"มีบัญชีแล้ว?":"ยังไม่มีบัญชี?");$a("acct-sw").textContent=t(su?"เข้าสู่ระบบ":"สมัคร")}
["acct-email","acct-pw"].forEach(id=>$a(id).addEventListener("input",acctClearErr));
$a("pw-eye").addEventListener("click",ev=>{const i=$a("acct-pw"),b=ev.currentTarget,on=i.type==="password";i.type=on?"text":"password";b.setAttribute("aria-pressed",on);b.setAttribute("aria-label",t(on?"ซ่อนรหัสผ่าน":"แสดงรหัสผ่าน"));i.focus()});
$a("acct-sw").addEventListener("click",()=>acctSetMode(acctMode==="login"?"signup":"login"));
$a("login-form").addEventListener("submit",async ev=>{ev.preventDefault();const email=$a("acct-email").value.trim(),password=$a("acct-pw").value,go=$a("acct-go");acctClearErr();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return acctErr("email","รูปแบบอีเมลไม่ถูก เช่น name@gmail.com");if(password.length<8)return acctErr("pw","รหัสผ่านต้องมีอย่างน้อย 8 ตัว");
  go.disabled=true;go.classList.add("busy");const why=await acctPost("/api/auth/"+acctMode,{email,password,name:$a("acct-name").value.trim()});if(why===true)return;
  go.disabled=false;go.classList.remove("busy");$a("g-wrap").classList.add("wait");
  if(why==="email taken")acctErr("email","อีเมลนี้มีบัญชีแล้ว — กด เข้าสู่ระบบ แทน");else if(why==="wrong email or password")acctErr("pw","อีเมลหรือรหัสผ่านไม่ถูก — ลองพิมพ์ใหม่ หรือกดรูปตาเพื่อดูรหัส");else if(why==="bad email")acctErr("email","รูปแบบอีเมลไม่ถูก เช่น name@gmail.com");
  else acctFail(why==="network"?"ต่อเน็ตไม่ได้ เช็กเน็ตแล้วลองใหม่":why==="too many attempts"?"ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่":why==="signups closed"?NOSIGNUP:"เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง")});
acctHint("เว็บทดสอบเข้าด้วย Google ไม่ได้ ใช้อีเมลทดสอบด้านล่าง");acctSetMode("login");
