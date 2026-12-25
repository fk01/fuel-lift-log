// core.js — storage helpers, dates, language strings, toast
// Classic script: shares globals with the other files in /js (load order is set in index.html).
/* ---------- storage ---------- */
// a set's reps as text: rest-pause rounds spelled out ("8+4+3+2") instead of the bare total
function repTxt(r){return r&&Array.isArray(r.mini)&&r.mini.length>1&&r.mini.reduce((a,b)=>a+(+b||0),0)===+r.reps?r.mini.join("+"):String(r&&r.reps!=null?r.reps:"")}
// rest-pause rounds with their own weights (drop-set style): miniKg = [kg per round], valid only next to a valid mini and with round 1 = the set's kg
function miniKgOk(s){const m=s&&s.mini,w=s&&s.miniKg;return Array.isArray(m)&&m.length>1&&Array.isArray(w)&&w.length===m.length&&m.reduce((a,b)=>a+(+b||0),0)===+s.reps&&+w[0]===+s.kg}
// a set's volume (kg × reps); a set with weights per round sums each round
function setVol(s){return !s?0:miniKgOk(s)?s.mini.reduce((a,r,k)=>a+(+s.miniKg[k]||0)*(+r||0),0):(+s.kg||0)*(+s.reps||0)}
// a logged set as text in unit u: "80×6", "80×8+4+3+2" (rest-pause rounds) or "80×5+75×3" (rounds with their own weight)
function setTxt(s,u){return miniKgOk(s)&&s.miniKg.some(w=>+w!==+s.miniKg[0])?s.mini.map((r,k)=>`${toDisp(s.miniKg[k],u)}×${r}`).join("+"):`${toDisp(s.kg,u)}×${repTxt(s)}`}
// Training method of a program exercise. No `method` (every program made before Myo-Reps) = straight sets.
// Myo-Reps: {method:"myo_reps", s:1, r:"9-12", myo:{first,reps,max,rest}} = one activation set of r reps, `first` s rest, then up to `max` mini-sets of `reps` reps with `rest` s between them.
const MYO_DEF={first:40,reps:3,max:5,rest:20};
const isMyo=e=>!!e&&e.method==="myo_reps";
function myoCfg(e){const m=(e&&e.myo)||{},n=(k,lo,hi)=>{const v=Math.round(+m[k]);return v>=lo&&v<=hi?v:MYO_DEF[k]};return{first:n("first",5,300),reps:n("reps",1,20),max:n("max",1,10),rest:n("rest",5,300)}}
// reps for an estimated 1RM: a Myo-Reps set counts its first set only (12+3+3+3 is not a 21-rep set)
const rmReps=s=>s&&s.myo&&Array.isArray(s.mini)&&s.mini.length>1?+s.mini[0]||0:+(s&&s.reps)||0;
// sets, reps and method to carry over when an exercise is copied or swapped
const planOf=e=>({s:e.s,r:e.r,...(isMyo(e)?{method:"myo_reps",myo:myoCfg(e)}:{})});
// an exercise's weight unit: only ever kg or lb, whatever an imported exercise says (it is written into the page in many places)
const unitOf=e=>e&&e.u==="lb"?"lb":"kg";
// the reps part of "3×8-12"; Myo-Reps reads "9-12 + 3×5"
function repsTxt(e){const r=String((e&&e.r)||"8-12");if(!isMyo(e))return r;const c=myoCfg(e);return `${r.replace("-","–")} + ${c.reps}×${c.max}`}
const planTxt=e=>isMyo(e)?`MYO ${repsTxt(e)}`:`${+e.s||3}×${repsTxt(e)}`;
// Myo-Reps from imported data: {method:"myo_reps", reps:"9-12", rest_sec, myo_config} or the text form reps:"MYO 9-12 + 3x5" (text after it is ignored). null = straight sets
function readMyo(x){const txt=String((x&&x.reps)??"").trim(),pre=/^myo(?:[\s-]*reps?)?(?=[\s\d+]|$)\s*/i,by=/^myo/i.test(String((x&&x.method)||""));
  if(!by&&!pre.test(txt))return null;
  const c=(x&&x.myo_config)||{},b=txt.replace(pre,""),m=/\+\s*(\d+)\s*[x×]\s*(\d+)/i.exec(b),r=/^(\d+)(?:\s*[-–]\s*(\d+))?/.exec(b),n=v=>Math.max(1,Math.min(99,+v||1)),lh=r?[n(r[1]),n(r[2]||r[1])].sort((p,q)=>p-q):[9,12];
  return{r:lh[0]===lh[1]?String(lh[0]):lh.join("-"),myo:myoCfg({myo:{first:x.rest_sec,reps:c.mini_set_reps??(m&&m[1]),max:c.max_mini_sets??(m&&m[2]),rest:c.mini_rest_sec}})}}
// a set row with something on it: ticked, or a Myo-Reps set left half way (`live`, myo.js)
const hasWork=r=>!!r&&(!!r.ok||!!(r.live&&r.live.R&&r.live.R.length));
const draftWork=d=>Object.values((d&&d.ex)||{}).flat().some(hasWork);
// draft.off = the last workouts thrown away (SM.offKey), carried into every draft that takes the place of another: the other phone may still hold one of them and must not bring it back
const offOf=(...ds)=>{const l=[...new Set(ds.flatMap(d=>d&&Array.isArray(d.off)?d.off:[]))].slice(-10);return l.length?{off:l}:{}};
function load(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch(e){return d}}
// progsRev: when programs / exercise library were last edited on this device; the server keeps whichever copy is newer
let progsRev=(()=>{try{return +localStorage.getItem("progsrev")||0}catch(e){return 0}})();
const storeFail=new Set();   // keys the phone had no room for: sync.js says so instead of "kept on this phone"
let leaving=false;   // this page is about to be replaced (sign out, other account): nothing may be stored, loaded or sent any more
function keepLocal(k,v){if(leaving)return;try{localStorage.setItem(k,JSON.stringify(v));storeFail.delete(k)}catch(e){storeFail.add(k)}}
function setProgsRev(r){progsRev=r;if(!leaving)try{localStorage.setItem("progsrev",String(r))}catch(e){}}
function save(k,v){if(typeof txOn==="function"&&txOn(k)){txTouch(k);if(k==="gymdraft"){/* sets typed while an editor is open must survive refresh */keepLocal(k,v);if(typeof markDirty==="function")markDirty(k)}return}if(typeof undoNote==="function"){let prev=null;try{prev=localStorage.getItem(k)}catch(e){}undoNote(k,prev)}if(k==="progs"||k==="exlib")setProgsRev(Math.max(Date.now(),progsRev+1));if(k==="gymdraft"&&v&&v.ex&&Object.keys(v.ex).length&&typeof DAY!=="undefined"){if(!v.fromHist&&!v.day)v.day=DAY;v.prog=v.prog||cur;noteDid(v)}keepLocal(k,v);if(typeof markDirty==="function")markDirty(k)}
const now=new Date();
const dkey=d=>{const t=new Date(d.getTime()-d.getTimezoneOffset()*60000);return t.toISOString().slice(0,10)};
let TODAY=dkey(now);
const devLang=()=>{try{return /^th\b/i.test(navigator.language||"")?"th":"en"}catch(e){return "en"}};   // first run: the phone's language (Thai phone → Thai)
let lang=(()=>{try{let v=localStorage.getItem("lang");if(!v){v=["profile","gymlog","progs","mealcheck"].some(k=>localStorage.getItem(k)!=null)?"en":devLang();localStorage.setItem("lang",v)}return v}catch(e){return devLang()}})();   /* worked out once, then saved: someone already using the app keeps the old default (English); a new phone gets its own language */
const LOC=()=>lang==="th"?"th-TH":"en-GB";
const EN={"มือใหม่":"Beginner","ชม.":"h","เล่น":"Finished","บันทึกไม่สำเร็จ":"Couldn't save","ซ่อน":"Hide","ลองใหม่":"Retry","เปิดรูปไม่ได้":"Could not open photo","สร้างการ์ดไม่สำเร็จ":"Could not create card","เลือกรูปพื้นหลัง":"Background photo","เซฟ":"Save","เวทเทรนนิ่ง":"Weight training","คาร์ดิโอ":"Cardio","ใส่ระยะ / เวลา":"Add distance / time","บันทึกการวิ่ง":"Log run","ระยะ (km)":"Distance (km)","เวลา (ชม:นาที:วิ)":"Time (h:mm:ss)","แชร์การ์ด":"Share card","แบบพื้นใส":"Transparent","ระยะทาง":"Distance","เวลา":"Time","ใส่ระยะและเวลาก่อน":"Enter distance and time first","ลบ":"Delete","บันทึกแล้ว":"Saved","แตะเพื่อบันทึก":"Tap to log","ยกเลิกแล้ว":"Removed","อาหาร":"Food","เวท":"Workout","แคลอรี":"Calories","โปรตีน":"Protein","วันนี้":"Today","วิ่ง":"Run","ตีแบด":"Badminton","เวทค่ำ":"Late workout","โปรตีน 7 วัน":"Protein · 7 days","ล้างวันนี้":"Clear today","โปรแกรม":"Program","บันทึก":"Save workout","ล้าง":"Clear","ประวัติ":"History","ข้อมูล":"Data","พัก":"Rest","พร้อม":"Ready",
"วันนี้กินครบหรือยัง":"Meals","เวทวันนี้":"Workout",
"เช้า":"Breakfast","กลางวัน":"Lunch","บ่าย":"Afternoon","วิตามินหลังมื้อเช้า":"Vitamins after breakfast","วิตามินหลังมื้อเย็น":"Vitamins after dinner","วิตามินชุดเช้า":"Morning vitamins","วิตามินชุดเย็น":"Evening vitamins","เย็น (มื้อสุดท้าย)":"Dinner (last meal)","หลังเวท / ก่อนนอน":"Post-workout / bedtime","หลังวิ่ง":"Post-run","เติมหลังวิ่ง":"Run refuel","เพิ่มวันแบด":"Badminton extra",
"Iso Soy 2 สกู๊ป + Mass 2 สกู๊ป ชงน้ำ":"Iso Soy 2 scoops + Mass 2 scoops, water","กล้วย 2 ลูก":"2 bananas","ข้าวกล้อง 150 g":"Brown rice 150 g","เนื้อวัว 90% 100 g":"Lean beef 90% 100 g","ไข่ต้ม 1 + ผัก 1-2 ถ้วย":"1 boiled egg + 1-2 cups veg","อัลมอนด์ / ถั่วอบ 1 กำมือ (~25 g)":"Almonds / nuts, 1 handful (~25 g)","ปลาหรืออกไก่ 100 g":"Fish or chicken breast 100 g","Iso Soy 2 สกู๊ป ชงน้ำ":"Iso Soy 2 scoops, water","Mass 2 สกู๊ป ชงน้ำ":"Mass 2 scoops, water","กล้วย 1 ลูก (กินพร้อมมื้อเย็น)":"1 banana (with dinner)",
"อก · ไหล่ข้าง · หลังแขน":"Chest · side delts · triceps","หลัง · หลังไหล่ · หน้าแขน":"Back · rear delts · biceps","ขา · แกนกลาง":"Legs · core","อ. · อก ไหล่ + ต้นขา":"Tue · chest, delts + thighs","พ. · หลัง แขน + ขาหลัง":"Wed · back, arms + hamstrings","ส. · Squat + อก ไหล่ น่อง":"Sat · squat + chest, delts, calves","อา. · หลัง แขน + ขาใน แกนกลาง":"Sun · back, arms + adductors, core","อา. · หลัง แขน + ขาใน ขานอก แกนกลาง":"Sun · back, arms + inner / outer thigh, core","พ. · หลัง แขน + Squat ขาหลัง":"Wed · back, arms + squat, hamstrings","ส. · อก ไหล่ + น่อง":"Sat · chest, delts + calves","อา. · หลัง แขน + Deadlift ขาใน ขานอก แกนกลาง":"Sun · back, arms + deadlift, inner / outer thigh, core",
"เซ็ตที่ติ๊กยังไม่ได้ใส่น้ำหนัก":"Logged sets have no weight yet","บันทึกการแก้ไขแล้ว":"Changes saved","ทิ้งการแก้ไข?":"Discard changes?","สิ่งที่แก้ยังไม่ได้บันทึกจะหายไป":"Your unsaved changes will be lost","แก้ต่อ":"Keep editing","ทิ้ง":"Discard","ยังไม่บันทึก":"Unsaved","ครบทุกมื้อแล้ว ✅":"All meals done ✅","ย่อ/ขยาย":"Collapse/expand","การฝึก":"Training","ร่างกาย":"Body","โภชนาการ":"Nutrition","หรือดึงหน้าจอลง":"or pull down on any screen","ยังไม่ได้ติ๊กเซ็ตไหนเลย":"No sets logged yet","จบวันนี้เลยไหม?":"Finish now?","ท่าที่ยังไม่ได้เล่นจะไม่ถูกบันทึก":"These exercises weren't done and won't be saved:","เล่นต่อ":"Keep going","บันทึกเท่าที่เล่น":"Save what I did","โน้ตวันนี้…":"Today's note…","เมโม…":"Memo…","เอาท่าออก":"Remove","ออกแบบอิสระ":"Empty workout","เพิ่มท่าเองระหว่างเล่น":"add exercises as you go","นาที":"min","ใช้ค่าครั้งก่อน":"Load last","ติ๊กทั้งหมด":"Tick all","จบ":"Finish","โปรแกรม":"Programs","กำลังเล่น":"in progress","ภาพรวม":"Overview","ปฏิทิน":"Calendar","ความก้าวหน้า":"Progress","เปิดในเวท":"Open in Workout","สิ่งที่ทำวันนั้น":"What you did","ตามตาราง":"Planned","ยังไม่มีบันทึก":"Nothing logged","บันทึกตีแบดของ":"Log badminton for","ลบบันทึกตีแบดของ":"Remove badminton from","ภาษา":"Language","ซิงก์ข้อมูล":"Sync now","ข้อมูล · Face ID · แจ้งเตือน":"Data · Face ID · Reminders","ยกเลิก":"Cancel","จบและบันทึก":"Finish & save","แตะอีกครั้งเพื่อทิ้ง":"Tap again to discard","ยกเลิกการออกแล้ว":"Workout discarded","และอื่นๆ":"and more","สถิติ":"Stats","เพิ่มเติม":"More","สร้าง แก้ไข ดูวิธีเล่น":"Create, edit, how-to","ท่าในแต่ละโปรแกรม · JSON":"Exercises per program · JSON","อ. · อก ไหล่ + ต้นขาหน้า ขาหลัง":"Tue · chest, delts + quads, hamstrings","พ. · หลัง แขน + Squat แกนกลาง":"Wed · back, arms + squat, core","ส. · อก ไหล่ + น่อง ขาใน ขานอก":"Sat · chest, delts + calves, inner / outer thigh","อา. · หลัง แขน + Deadlift แกนกลาง":"Sun · back, arms + deadlift, core","เริ่มออก":"Start workout","แก้โปรแกรม":"Edit workout","คิวถัดไป":"Up next","ล่าสุด":"Last","ยังไม่เคยเล่น":"Not yet","ยังไม่มีประวัติ":"No history","ลอง":"Try","ดูวิธีเล่น":"How-to","แก้ไข":"Edit","วอม":"Warm-up","เซ็ต":"Set","ครั้ง":"Reps","ท่า":"exercises","วอลุ่ม":"Volume","สูงสุด":"Max","ลบรายการนี้":"Delete","กดอีกครั้งเพื่อยืนยัน":"Tap again to confirm","ลบแล้ว":"Deleted","ยังไม่ได้กรอกน้ำหนักและจำนวนครั้ง":"Enter weight and reps first","บันทึกแล้ว ✅":"Saved ✅","เสร็จแล้ว":"Done","แก้ไขท่า":"Edit exercises","ชื่อท่า":"Exercise name","อุปกรณ์":"Equipment","ช่วงครั้ง":"Rep range","เครื่อง":"Machine","ดัมเบล/บาร์":"Dumbbell/bar","เคเบิล":"Cable","ลิงก์วิธีเล่น (YouTube / TikTok)":"How-to link (YouTube / TikTok)","หน่วย":"Unit","ท่าหลัก":"Main lift","ลบท่า":"Delete","เสร็จ":"Done","ลิงก์ต้องขึ้นต้นด้วย https://":"Link must start with https://","ลบท่าแล้ว":"Exercise deleted","เพิ่มท่า":"Add exercise","คืนค่าเริ่มต้น":"Reset to default","ท่าใหม่":"New exercise","ท่าถัดไป":"Next","ครบทุกท่าแล้ว":"All done","ไปต่อ!":"Go!","ซิงก์แล้ว ✓":"Synced ✓","ซิงก์ไม่สำเร็จ":"Sync failed","ออฟไลน์ · เก็บในเครื่องนี้":"Offline · saved on this device","ส่งไฟล์แล้ว":"File sent","คัดลอก JSON แล้ว":"JSON copied","ย้ายวัน":"Change date","ย้ายวันแล้ว":"Date changed","แก้เซ็ต":"Edit sets","แก้แล้วกด Save":"Edit, then tap Save","บันทึกเวทเมื่อวานให้แล้ว":"Auto-saved your last workout","นำเข้า JSON":"Import JSON","เพิ่งอัปเดตไป รออีกสักครู่":"Just updated, try again in a moment","อัปเดตแล้ว":"Updated","ตั้งค่า Face ID":"Set up Face ID","ตั้งค่าแล้ว":"Ready","ยังไม่ได้ตั้งค่า":"Not set up","ตั้งค่า Face ID แล้ว":"Face ID is set up","แจ้งเตือน":"Reminders","เปิดแจ้งเตือน":"Turn on reminders","ปิดแจ้งเตือน":"Turn off reminders","ส่งทดสอบ":"Send test","เปิดแจ้งเตือนมื้ออาหารแล้ว 🔔":"Meal reminders are on 🔔","ยังไม่เปิดแจ้งเตือน":"Reminders are off","เครื่องนี้ยังไม่รองรับการแจ้งเตือน (iPhone: เพิ่มลงหน้าโฮมก่อน)":"Not supported here. On iPhone, add to Home Screen first.","ไม่ได้รับอนุญาตแจ้งเตือน":"Notifications not allowed","เปิดแจ้งเตือนแล้ว 🔔":"Reminders on 🔔","ส่งทดสอบแล้ว":"Test sent","ไม่มีเครื่องที่รับแจ้งเตือน":"No subscribed device","นำเข้าแล้ว":"Imported","นำเข้าไม่สำเร็จ":"Import failed","เลือกวัน":"Pick a date","ผลงาน":"Achievements","บันทึกแล้ว เปิด IG เพื่อลง Story":"Saved. Open Instagram to post the Story","วันนี้ไม่มีบันทึกเวท":"No workout saved on this date","แชร์ล่าสุด":"Share latest","แชร์":"Share","บันทึกรูป":"Save image","ปิด":"Close","วันที่เล่น":"Workout days","สัปดาห์ติดกัน":"Week streak","เดือนนี้":"This month","ยังไม่มีบันทึก":"Nothing to share yet","รูปถูกส่งแล้ว":"Image saved","กดค้างที่รูปเพื่อบันทึก":"Long-press the image to save","ครั้งแรก":"First workout","ครั้ง":"Reps","สัปดาห์":"weeks","ยกรวม":"lifted","เลือกโปรแกรม":"Pick a program","กรอกน้ำหนัก":"Log your sets","เลือกโปรแกรมด้านบนก่อน":"Pick a program above to start","เลือกประเภทวัน":"Day type","ติ๊กมื้อที่กินแล้ว":"Tick meals eaten","ขาดโปรตีน":"Protein left","ถัดไป":"Next","ถึงเป้าแล้ว":"Target reached","เหลือ":"left"};
// count + unit with English plural (1 exercise / 2 exercises); Thai unchanged
const PL={"ท่า":["exercise","exercises"],"เซ็ต":["set","sets"],"ครั้งที่บันทึก":["session","sessions"],"วันก่อน":["day ago","days ago"]};
const nU=(n,k)=>lang==="th"||!PL[k]?`${n} ${t(k)}`:`${n} ${PL[k][n===1?0:1]}`;
// empty state: line icon + title + hint
const ICON={bar:'<path d="M2 12h20M5 8v8M8 6v12M16 6v12M19 8v8"/>',bowl:'<path d="M3 11h18a9 9 0 0 1-18 0zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>',scale:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9a4 4 0 0 1 8 0z"/>',chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'};
const emptyBox=(ic,title,hint)=>`<div class="empty"><svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICON[ic]||ICON.chart}</svg><b>${t(title)}</b>${hint?`<small>${t(hint)}</small>`:""}</div>`;
Object.assign(EN,{"ยังไม่มีประวัติเวท":"No workouts yet","เริ่มจากการ์ดวันนี้ในหน้าเวท":"Start from the Today card on Workout","ยังไม่มีบันทึกอาหาร":"No meals logged yet","ติ๊กมื้อในหน้าอาหาร":"Tick meals on the Meals tab","ยังไม่มีบันทึกร่างกาย":"No body logs yet","กด + บันทึกร่างกาย เพื่อเริ่ม":"Tap + Log body to start","ยังไม่มีข้อมูลการฝึก":"No training data yet"});
// TH: Thai display text for keys that only exist to be unique (e.g. the tab "Today" vs the word "today")
const TH={"แท็บวันนี้":"วันนี้","ใส่น้ำหนักก่อนติ๊ก":"ใส่น้ำหนักก่อน","ยังไม่ได้ติ๊กเซ็ตไหนเลย":"ยังไม่ได้บันทึกเซ็ตไหนเลย","เซ็ตที่ติ๊กยังไม่ได้ใส่น้ำหนัก":"เซ็ตที่บันทึกยังไม่ได้ใส่น้ำหนัก","เซ็ตที่ยังไม่ติ๊กจะไม่ถูกบันทึก":"เซ็ตที่ยังไม่ได้ทำจะไม่ถูกบันทึก","ยังไม่มีเซ็ตที่ติ๊ก":"ยังไม่มีเซ็ตที่บันทึก","ล้างน้ำหนักและยกเลิกติ๊กเซ็ตนี้แล้ว":"ล้างน้ำหนักและยกเลิกเซ็ตนี้แล้ว"};   // sets are finished by tapping the set number now, not a tick
// Thai: a "_x" suffix after a Thai word only keeps keys unique for EN (e.g. "สร้าง_h"), never shown
const t=k=>lang==="th"?(TH[k]??k.replace(/([\u0E00-\u0E7F])_[a-z]$/,"$1")):(EN[k]??k);
const thDate=(s,o)=>new Date(s+"T12:00:00").toLocaleDateString(LOC(),o);
function applyStatic(){document.documentElement.lang=lang;document.querySelectorAll("[data-i]").forEach(el=>el.textContent=(el.dataset.pre||"")+t(el.dataset.i))}
// the app scrolls inside .wrap (not the window)
const appScroll=()=>document.querySelector(".wrap");
let scrollReset=false;   // set when code deliberately scrolls to top, so closing a sheet does not undo it
// smooth scrolling only for people who have not asked the OS to reduce motion
const smoothB=()=>matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth";
function scrollAppTop(smooth){if(smooth&&smoothB()==="auto")smooth=false;scrollReset=true;setTimeout(()=>scrollReset=false,200);const w=appScroll();if(w)w.scrollTo({top:0,behavior:smooth?"smooth":"auto"})}
function toast(m){
  const el=document.getElementById("toast");
  let workoutOffset=0;
  for(const bar of document.querySelectorAll("#v-gym:not([hidden]) :is(.wo-bar,#wo-add)")){
    const {position}=getComputedStyle(bar);
    if(position!=="fixed"&&position!=="sticky")continue;
    const {top,height}=bar.getBoundingClientRect();
    if(height&&top>=0)workoutOffset=Math.max(workoutOffset,innerHeight-top);
  }
  el.style.setProperty("--toast-workout-offset",workoutOffset+"px");
  el.textContent=m;el.hidden=false;clearTimeout(el._t);el._t=setTimeout(()=>el.hidden=true,1800)
}

// line icons (app-defined things use these; user-chosen emoji stay emoji)
const LI={dumbbell:'<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>',moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',bowl:'<path d="M3 11h18a9 9 0 0 1-18 0zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>',
  pill:'<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-35 12 12)"/><path d="M9.5 7.5l5 7"/>',run:'<circle cx="14" cy="4.5" r="1.8"/><path d="M8 21l3-6 3 2v5M6 12l3-4 4 1 3 4h3M11 15l-2-3"/>',
  pin:'<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',coffee:'<path d="M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2"/>'};
const licon=(k,cls)=>`<svg class="licon ${cls||""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LI[k]||LI.dumbbell}</svg>`;
// ---- no emoji: every pictographic emoji in the UI is swapped for a line icon ----
Object.assign(LI,{
  user:'<circle cx="12" cy="8" r="3"/><path d="M5 21a7 7 0 0 1 14 0"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',flag:'<path d="M5 21V4m0 0c4-3 7 3 14 0v10c-7 3-10-3-14 0"/>',swap:'<path d="M4 7h13M14 4l3 3-3 3M20 17H7m3-3-3 3 3 3"/>',tree:'<path d="M12 21V11M7 21h10M12 3 7 12h3l-3 5h10l-3-5h3z"/>',party:'<path d="m4 20 4-10 6 6zM8 10l-2-2M14 7l1-3M18 11l3-1"/>',user:'<circle cx="12" cy="8" r="3"/><path d="M5 21a7 7 0 0 1 14 0"/>',
  machine:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  racket:'<ellipse cx="14" cy="9" rx="6" ry="6.5" transform="rotate(35 14 9)"/><path d="M9.5 13.5L3 20M11 6l6 6M9 9l6 6M14 4l5 5"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>',checkc:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',clip:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',spark:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
  building:'<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M11 21v-3h2v3"/>',home:'<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5"/>',
  trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',star:'<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  calc:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M16 11v6M8 15h2M12 15h2"/>',gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  camera:'<path d="M3 8h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13" r="4"/>',swim:'<circle cx="16" cy="6" r="2"/><path d="M3 18c2 0 2-1.5 4.5-1.5S10 18 12 18s2.5-1.5 4.5-1.5S19 18 21 18M7 14l4-4 3 2 2-3"/>',
  bike:'<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-8h5l3 8M10 8l4 8"/>',body:'<circle cx="12" cy="4.5" r="2"/><path d="M5 9l7-2 7 2M12 7v7M8 22l4-8 4 8"/>',
  medal:'<circle cx="12" cy="15" r="5"/><path d="M8.5 10.5L6 3h4l2 5 2-5h4l-2.5 7.5"/>',fire:'<path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-1 3-3 4-4 6-1-1-1.5-2-1.5-3C7 10 5 12 5 15a7 7 0 0 0 7 7z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',dot:'<circle cx="12" cy="12" r="4"/>',warn:'<path d="M12 3l10 18H2zM12 10v5M12 18v.5"/>'});
const EMO={"🏋️":"dumbbell","🏋":"dumbbell","💪":"dumbbell","🔩":"machine","🔗":"link","🏃":"run","🤸":"body","📍":"pin","🏸":"racket","🔔":"bell","✅":"checkc","🔒":"lock","📅":"cal","🏆":"trophy","😴":"moon","🌙":"moon",
  "📋":"clip","📈":"chart","🎉":"spark","🏢":"building","🏠":"home","💊":"pill","🍽️":"bowl","🍽":"bowl","🗑":"trash","🗑️":"trash","🥇":"medal","🏅":"medal","👑":"star","💎":"star","⚡":"fire","🔥":"fire","☀️":"sun","☀":"sun",
  "🌋":"fire","🧱":"star","🏔️":"star","🏔":"star","🚀":"spark","🧮":"calc","⚙":"gear","⚙️":"gear","📷":"camera","🏊":"swim","🚴":"bike","🙂":"dot","☕":"coffee","⚠":"warn","⚠️":"warn","👤":"user","🔍":"search","🔖":"bookmark","⚑":"flag","🌳":"tree","🎉":"party"};
const EMO_RE=/(\p{Extended_Pictographic}(?:️)?(?:‍\p{Extended_Pictographic}️?)*)/u;
const KEEP=/^[✓✕✎☰↗★▶◀⏱]/;   // text symbols, not emoji
const hasEmo=v=>{const g=new RegExp(EMO_RE.source,"gu");let m;while((m=g.exec(v)))if(!KEEP.test(m[0]))return true;return false};
function deEmoji(root){if(!root)return;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>{const p=n.parentNode;if(!p||/^(SCRIPT|STYLE|TEXTAREA|INPUT|OPTION|TITLE)$/.test(p.nodeName)||p.closest&&p.closest("svg"))return NodeFilter.FILTER_REJECT;return hasEmo(n.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_SKIP}});
  const hits=[];while(w.nextNode())hits.push(w.currentNode);
  hits.forEach(n=>{const f=document.createDocumentFragment();n.nodeValue.split(EMO_RE).forEach((part,i)=>{if(i%2){const k=EMO[part]||EMO[part.replace(/️/g,"")];if(KEEP.test(part)){f.appendChild(document.createTextNode(part));return}
      const s=document.createElement("span");s.className="emo";s.innerHTML=licon(k||"dot");f.appendChild(s)}else if(part)f.appendChild(document.createTextNode(part))});n.replaceWith(f)})}
document.addEventListener("DOMContentLoaded",()=>{deEmoji(document.body);new MutationObserver(ms=>ms.forEach(m=>{m.addedNodes.forEach(n=>{if(n.nodeType===1)deEmoji(n);else if(n.nodeType===3&&n.parentNode)deEmoji(n.parentNode)});if(m.type==="characterData"&&m.target.parentNode)deEmoji(m.target.parentNode)})).observe(document.body,{childList:true,subtree:true,characterData:true})});
// ---- shared calendar card (Eat + Train): a week of boxed days; tap the title for the whole month ----
// o: {key, sel, cell(ds)->{sub,mark,cls}, pick(ds), redraw(), extra(days)->html, foot}
const CALST={};
function calCard(box,o){const st=CALST[o.key]=CALST[o.key]||{open:false,anchor:null},a=new Date((st.anchor||o.sel)+"T12:00:00");let days,title,canNext;
  if(st.open){const y=a.getFullYear(),m=a.getMonth(),lead=(new Date(y,m,1).getDay()+6)%7,n=new Date(y,m+1,0).getDate();
    days=Array(lead).fill(null).concat([...Array(n)].map((_,i)=>dkey(new Date(y,m,i+1))));
    title=new Date(y,m,1).toLocaleDateString(LOC(),{month:"long",year:"numeric"});canNext=dkey(new Date(y,m+1,1))<=TODAY}
  else{const off=(a.getDay()+6)%7;days=[...Array(7)].map((_,i)=>{const d=new Date(a);d.setDate(a.getDate()-off+i);return dkey(d)});
    title=`${thDate(days[0],{day:"numeric",month:"short"})} – ${thDate(days[6],{day:"numeric",month:"short"})}`;canNext=days[6]<TODAY}
  const nar=i=>new Date(2024,0,1+i).toLocaleDateString(LOC(),{weekday:"narrow"});
  box.innerHTML=`<div class="ec-h"><button class="btn sm" data-cm="-1" aria-label="prev">‹</button><button class="ec-t" data-ct aria-expanded="${st.open}">${esc(title)} <i>${st.open?"▴":"▾"}</i></button>${o.extra?o.extra(days.filter(Boolean)):"<span></span>"}<button class="btn sm" data-cm="1" ${canNext?"":"disabled"} aria-label="next">›</button></div>
    ${st.open?`<div class="ec-dow">${[0,1,2,3,4,5,6].map(i=>`<small>${nar(i)}</small>`).join("")}</div>`:""}
    <div class="ec-days${st.open?" month":""}">${days.map(ds=>{if(!ds)return"<span></span>";const fut=ds>TODAY,c=fut?{}:(o.cell(ds)||{});
      return `<button class="ec-d ${fut?"fut":c.cls||"none"}${ds===o.sel?" on":""}${ds===TODAY?" today":""}" data-cd="${ds}" ${fut?"disabled":""}>${st.open?"":`<small>${nar((new Date(ds+"T12:00:00").getDay()+6)%7)}</small>`}<b>${+ds.slice(8)}</b>${st.open?"":`<span>${fut?"":esc(c.sub||"")}</span>`}<i>${fut?"":c.mark||""}</i></button>`}).join("")}</div>${o.foot||""}`;
  box.querySelectorAll("[data-cm]").forEach(b=>b.addEventListener("click",()=>{const d=new Date(a),s=+b.dataset.cm;if(st.open)d.setMonth(d.getMonth()+s,1);else d.setDate(d.getDate()+7*s);let k=dkey(d);if(k>TODAY)k=TODAY;st.anchor=k;o.redraw()}));
  box.querySelector("[data-ct]").addEventListener("click",()=>{st.open=!st.open;o.redraw()});
  box.querySelectorAll("[data-cd]").forEach(b=>b.addEventListener("click",()=>{st.open=false;st.anchor=null;o.pick(b.dataset.cd)}))}
