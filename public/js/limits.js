// limits.js — the switches of new features, the limits on what the app recommends (kcal, under 18), and when a lift is ready for more weight.
// Classic script: shares globals with the other files in /js (load order is set in index.html; loads right after core.js).

/* ---------- switches: the server says which new features are open (Worker variable FEATURES, src/features.js) ---------- */
// "step" = more weight by each move's own rep range · "safe" = kcal limits, under 18, rest day advice · "easy" = the first three workouts · "food" = log food without typing kcal (food-log.js) · "offline" = the app opens without a connection (offline.js).
// The last answer is kept on this phone, so the app looks the same without a connection. Never answered = all off = the app as it was.
let FEATS=(()=>{try{return new Set((localStorage.getItem("feats")||"").split(",").filter(Boolean))}catch(e){return new Set()}})();
const feat=k=>FEATS.has(k);
function featSet(list){const v=(Array.isArray(list)?list:[]).filter(x=>typeof x==="string").sort().join(","),was=[...FEATS].sort().join(",");
  if(v===was)return;FEATS=new Set(v.split(",").filter(Boolean));try{if(v)localStorage.setItem("feats",v);else localStorage.removeItem("feats")}catch(e){}
  try{renderAll()}catch(e){console.error(e)}}

/* ---------- limits (switch "safe") ---------- */
const kcalMin=p=>p&&p.sex==="m"?1500:1200;   // adults; below this only with a doctor (AHA/ACC/TOS 2013)
const isTeen=p=>feat("safe")&&!!p&&+p.age>0&&+p.age<18;
const teen=()=>typeof PROFILE!=="undefined"&&isTeen(PROFILE);   // under 18: no kcal or protein target anywhere, meals are only ticked
// what the body uses in a day: Mifflin-St Jeor × activity
function tdeeOf(p){const w=+p.w||70,h=+p.h||170,a=+p.age||30;return(10*w+6.25*h-5*a+(p.sex==="f"?-161:5))*({low:1.35,mid:1.55,high:1.75}[p.act]||1.55)}
// why "lose fat" is not set as a target: "bmi" = already under the healthy weight, "tdee" = the body uses no more than the minimum. "" = it can be
function noCut(p){if(!feat("safe")||p.goal!=="cut")return "";const w=+p.w||70,h=(+p.h||170)/100;return w/(h*h)<18.5?"bmi":tdeeOf(p)<=kcalMin(p)?"tdee":""}
const goalOf=p=>isTeen(p)||noCut(p)?"keep":p.goal;
// a daily target somebody typed, pasted or took over: never under the minimum. Only where a person sets one, never on load or sync: an older plan stays as it was until it is changed
const clampKcal=(v,p)=>feat("safe")&&!isTeen(p)&&!(+v>=kcalMin(p))?kcalMin(p):+v;
// age 170 and height 16: the two boxes got each other's number
const swappedBody=p=>feat("safe")&&+p.age>100&&+p.h>=10&&+p.h<=100;
// the day's target is a range, 10% either side; run / badminton extras of that day may come on top
const to10=v=>Math.round(v/10)*10;
function rangeOf(ds){const g=(food[ds]||{}).tags||{},x=(g.run?+EXTRAS.run.k||0:0)+(g.bad?+EXTRAS.bad.k||0:0);
  return[Math.max(to10(K_GOAL*.9),Math.min(K_GOAL,kcalMin(typeof PROFILE!=="undefined"?PROFILE:null))),to10(K_GOAL*1.1)+x]}
const kHit=(k,ds)=>{if(!feat("safe"))return k>=K_GOAL;const[lo,hi]=rangeOf(ds);return k>=lo&&k<=hi};
const kOver=(k,ds)=>feat("safe")&&k>rangeOf(ds)[1];
const rangeTxt=ds=>rangeOf(ds).map(v=>v.toLocaleString()).join("–");

/* ---------- when a lift is ready for more weight (switch "step") ---------- */
// the reps every recorded set must reach: the top of the move's own range (6–8 → 8, 10–12 → 12, 5 → 5); no number in it → UP_REPS
const upTop=e=>{if(!feat("step"))return UP_REPS;const m=String((e&&e.r)||"").match(/\d+/g),n=m?Math.max(...m.map(Number)):0;return n>0?n:UP_REPS};
const isDbEx=e=>{try{return eqOf(e).includes("db")||/dumbbell/i.test(e.n||"")}catch(_){return false}};
// how much more to try, in the unit shown: dumbbells lighter than 10 kg go up by 1 kg (2.5 lb), everything else by 2.5 kg / 5 lb
const upStep=(e,u,kg)=>{const lb=u==="lb";return feat("step")&&+kg<10&&isDbEx(e)?(lb?2.5:1):lb?5:2.5};

/* ---------- how a day of eating did, one answer for every screen ---------- */
// under 18 a day counts by the meals ticked, never by kcal
const mealsDone=ds=>{const ms=dayMeals(ds).filter(m=>!m.vit),d=(food[ds]||{}).done||{};return[ms.filter(m=>d[m.id]).length,ms.length]};
const dayAte=ds=>teen()?mealsDone(ds)[0]>0||logOf(ds).length>0:dayKcal(ds)>0;
const dayHit=ds=>{if(!teen())return K_GOAL>0&&kHit(dayKcal(ds),ds);const[n,all]=mealsDone(ds);return n>0&&n===all};
const dayPct=ds=>{if(!teen())return K_GOAL?Math.min(1,dayKcal(ds)/K_GOAL):0;const[n,all]=mealsDone(ds);return all?n/all:0};
// what counts as a meal: one with kcal; under 18 no kcal is asked for, so everything that is not a vitamin
const realMeal=m=>teen()?!m.vit:+m.k>0;
// the page knows too: css/easy-start.css hides the boxes that hold nothing but kcal numbers
const teenUi=()=>document.body.classList.toggle("no-kcal",teen());
Object.assign(EN,{"อยู่ในช่วง":"In range","เกินช่วง":"Over","ติ๊กมื้อที่กินแล้ว ไม่นับแคลอรี่":"Tick the meals you've eaten, no calorie counting"});
