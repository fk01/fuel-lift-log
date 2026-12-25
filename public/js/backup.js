// backup.js — the backup file: what goes into it, reading one back, and putting it together with what is on this phone.
// Pure functions, no page, no storage (tests/backup.cjs). Classic script: shares globals with the other files in /js (needs sync-merge.js before it).
// A file can come from anywhere, so read() never trusts it: saved values are written into pages in many places.
const BK=(()=>{
  const V=2,BAD=/^(__proto__|constructor|prototype)$/,DAY=/^\d{4}-\d\d-\d\d$/,PROG=/^[\w.\-]{1,60}$/;
  const obj=x=>x&&typeof x==="object"&&!Array.isArray(x)?x:{},isObj=x=>!!x&&typeof x==="object"&&!Array.isArray(x),arr=x=>Array.isArray(x)?x:[];
  /* ---------- cleaning ---------- */
  // text stays text: no control characters, and nothing in it can start a tag ("kg<max" comes back as "kg< max"); 2000 characters is more than any field here takes
  const str=(x,n=2000)=>String(x).slice(0,n).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/<(?=[a-z!/?])/gi,"< ");
  const num=x=>{const n=typeof x==="number"?x:typeof x==="string"&&x.trim()?+x:NaN;return Number.isFinite(n)&&Math.abs(n)<1e15?n:undefined};
  const day=x=>{if(typeof x!=="string"||!DAY.test(x))return false;const d=new Date(x+"T12:00:00Z");return !isNaN(d)&&d.toISOString().slice(0,10)===x};
  // any value: what a later version adds comes through too, only never as something that can hurt
  function deep(x,k=0){if(x===null||typeof x==="boolean")return x;if(typeof x==="number")return Number.isFinite(x)?x:undefined;if(typeof x==="string")return str(x);if(typeof x!=="object"||k>10)return undefined;
    if(Array.isArray(x))return x.slice(0,3000).map(y=>deep(y,k+1)).filter(y=>y!==undefined);
    const o={};Object.keys(x).slice(0,5000).forEach(q=>{if(BAD.test(q)||q.length>200||/[<>"]/.test(q))return;const v=deep(x[q],k+1);if(v!==undefined)o[q]=v});return o}
  // o[k] must be a number where it is written as one
  const nums=(o,ks)=>{ks.forEach(k=>{if(!(k in o)||o[k]===null)return;const n=num(o[k]);if(n===undefined)delete o[k];else o[k]=n});return o};
  const only=(o,k,re)=>{if(k in o&&!(typeof o[k]==="string"&&re.test(o[k])))delete o[k]};
  const mapNum=x=>{const o={};Object.entries(deep(obj(x))).forEach(([k,v])=>{const n=typeof v==="boolean"?v:num(v);if(n!==undefined)o[k]=n});return o};
  const food1=x=>nums(x,["k","p","c","f","q"]);
  function meal(m){m=food1(deep(m));if(m.items!==undefined)m.items=arr(m.items).filter(y=>typeof y==="string");if(m.time!==undefined)m.time=str(m.time,20);if(m.name!==undefined)m.name=str(m.name,200);return m}
  // a meal of a plan: the food page needs all of these, and one without them would stop the app at every start
  function planMeals(l,ids=new Set()){return arr(l).filter(isObj).map((x,i)=>{const m=meal(x);let id=typeof m.id==="string"&&PROG.test(m.id)&&!BAD.test(m.id)?m.id:"b"+i;while(ids.has(id))id+="_";ids.add(id);return{...m,id,name:m.name??"",time:m.time??"",items:m.items||[],k:m.k||0,p:m.p||0}})}
  function planParts(o){o.meals=planMeals(o.meals);["run","bad"].forEach(k=>{if(k in o){if(isObj(o[k])){const m=planMeals([o[k]])[0];o[k]={...m,id:m.id.startsWith("x")?m.id:"x-"+k}}else delete o[k]}});return o}
  function cardio(v){return isObj(v)?nums(v,["km","sec","at"]):!!v}
  function foodDay(v){const o=deep(obj(v));delete o._s;const map=(k,f)=>{if(!(k in o))return;const r={};Object.entries(obj(o[k])).forEach(([q,y])=>{const z=f(y);if(z!==undefined)r[q]=z});o[k]=r};
    map("done",y=>!!y);map("tgDone",num);map("items",y=>arr(y).map(num).filter(n=>n!==undefined));map("swap",y=>typeof y==="string"?y:isObj(y)?meal(y):undefined);
    if("log" in o)o.log=arr(o.log).filter(y=>isObj(y)&&y.id!=null).map(y=>({...food1(y),id:typeof y.id==="number"?y.id:str(y.id,60),n:str(y.n??"",200)}));
    if("tags" in o){const t=o.tags=obj(o.tags);if("runData" in t)t.runData=cardio(t.runData);if("cx" in t){const c={};Object.entries(obj(t.cx)).forEach(([k,y])=>c[k]=cardio(y));t.cx=c}}
    if(!o.done)o.done={};if(!o.tags)o.tags={};delete o.date;return o}
  function setRow(s){if(!isObj(s))return;s=nums(s,["kg","reps","rir"]);if(!(s.reps>=0))return;if(s.kg===undefined)s.kg=null;
    ["mini","miniKg"].forEach(k=>{if(k in s){s[k]=arr(s[k]).map(num);if(s[k].some(n=>n===undefined))delete s[k]}});if("myo" in s)s.myo=mapNum(s.myo);return s}
  function log(l){if(!isObj(l)||!day(l.date)||typeof l.prog!=="string"||!PROG.test(l.prog)||BAD.test(l.prog)||!isObj(l.ex))return;const o=nums(deep(l),["at","dur","back"]),ex={};delete o._s;
    Object.entries(o.ex).forEach(([id,r])=>{const s=arr(r).map(setRow).filter(Boolean);if(s.length)ex[id]=s});if(!Object.keys(ex).length)return;o.ex=ex;
    ["names","memo"].forEach(k=>{if(k in o){const m={};Object.entries(obj(o[k])).forEach(([q,v])=>{if(typeof v==="string")m[q]=v});o[k]=m}});["pn","note"].forEach(k=>{if(k in o)o[k]=str(o[k])});only(o,"loc",PROG);return o}
  function exercise(e,lib){if(!isObj(e)||typeof e.id!=="string"||!e.id||BAD.test(e.id)||/[<>"'&\s]/.test(e.id)||e.id.length>80)return;const o=deep(e);o.n=str(o.n??o.id,200);if(!lib){o.s=Math.max(1,Math.min(20,Math.round(num(o.s)||3)));o.r=str(o.r??"8-12",20)}
    if("u" in o&&o.u!=="lb")delete o.u;only(o,"gif",/^\/?[\w\-/]+(\.[\w\-]+)?\.(gif|webp|png|jpe?g)$/i);only(o,"link",/^https?:\/\//i);if("myo" in o)o.myo=mapNum(o.myo);
    ["mp","ms","eq","sub"].forEach(k=>{if(k in o)o[k]=arr(o[k]).filter(y=>typeof y==="string"&&PROG.test(y))});return o}
  function program(p){if(!isObj(p)||p.gone)return;const o=nums(deep(p),["goal"]);o.name=str(o.name??"",120);o.ex=arr(o.ex).map(e=>exercise(e)).filter(Boolean);if("days" in o)o.days=[...new Set(arr(o.days).map(num).filter(n=>Number.isInteger(n)&&n>=0&&n<7))];
    ["loc","lastLoc"].forEach(k=>only(o,k,/^(\*|[\w.\-]{1,60})$/));["slot","tag","track","kind","tod"].forEach(k=>only(o,k,PROG));if("icon" in o)o.icon=str(o.icon,12);return o}
  const byId=(l,f)=>{const seen=new Set();return arr(l).map(f).filter(x=>x&&!seen.has(x.id)&&seen.add(x.id))};
  function place(l){if(!isObj(l)||typeof l.id!=="string"||!PROG.test(l.id)||BAD.test(l.id))return;const o=nums(deep(l),["dbMax"]);o.name=str(o.name??o.id,120);if("icon" in o)o.icon=str(o.icon,12);["eq","act","types"].forEach(k=>{if(k in o)o[k]=arr(o[k]).filter(y=>typeof y==="string"&&PROG.test(y))});if(!o.eq)o.eq=["body"];if(o.dbMax==null)delete o.dbMax;return o}
  function bodyRow(r){if(!isObj(r)||!day(r.d))return;const o=mapNum(r);delete o.d;return Object.keys(o).length?{d:r.d,...o}:undefined}
  function mealPlan(m){if(!isObj(m)||!Array.isArray(m.meals)&&!isObj(m.run)&&!arr(m.saved).length)return null;const o=planParts(nums(deep(m),["k","p"]));["name","cur"].forEach(k=>{if(k in o)o[k]=str(o[k]??"",120)});
    if("saved" in o)o.saved=byId(o.saved,s=>{if(!isObj(s)||s.id==null)return;const q=nums(s,["k","p"]);planParts(q);q.id=str(q.id,60);q.name=str(q.name??"",120);return q});return o}
  function profile(p){if(!isObj(p)||num(p.w)===undefined&&num(p.h)===undefined)return null;const o=nums(deep(p),["age","h","w","at"]);["sex","goal","act"].forEach(k=>only(o,k,PROG));return o}
  function schedule(s){if(!isObj(s))return null;const plans=byId(s.plans,q=>{if(!isObj(q)||q.id==null)return;const o=nums(deep(q),["n"]);o.id=str(o.id,60);o.name=str(o.name??"",120);if("slots" in o)o.slots=arr(o.slots).filter(y=>y===null||typeof y==="string");return o});return plans.length?{...deep(s),active:str(s.active??"",60),plans}:null}
  // the text of a file → what it holds, cleaned; a part the file does not have is null. null = not a backup of this app
  function read(text){let d;if(typeof text!=="string"||text.length>4e7)return null;try{d=JSON.parse(text)}catch(e){return null}
    if(!isObj(d)||!(d.app==="weightgram"||typeof d.exportedAt==="string"&&(isObj(d.food)||Array.isArray(d.gymLogs)||isObj(d.programs))))return null;
    const f={at:typeof d.exportedAt==="string"&&!isNaN(new Date(d.exportedAt))?new Date(d.exportedAt).toISOString():null,food:{},logs:[],skipped:0},has=k=>d[k]!==undefined&&d[k]!==null;
    Object.keys(obj(d.food)).forEach(k=>{if(day(k)&&isObj(d.food[k]))f.food[k]=foodDay(d.food[k]);else f.skipped++});
    const L=new Map();arr(d.gymLogs).forEach(l=>{const o=log(l);if(o)L.set(o.date+" "+o.prog,o);else f.skipped++});f.logs=[...L.values()].sort((a,b)=>a.date.localeCompare(b.date));
    f.body=Array.isArray(d.body)?[...new Map(d.body.map(bodyRow).filter(Boolean).map(r=>[r.d,r])).values()]:null;
    f.progs=null;if(isObj(d.programs)){const o={};Object.entries(d.programs).forEach(([k,p])=>{if(k==="free"||!PROG.test(k)||BAD.test(k))return;const q=program(p);if(q)o[k]=q;else f.skipped++});if(Object.keys(o).length)f.progs=o}
    f.lib=has("exerciseLibrary")&&Array.isArray(d.exerciseLibrary)&&d.exerciseLibrary.length?byId(d.exerciseLibrary,e=>exercise(e,true)):null;
    f.restCfg=isObj(d.restSettings)?mapNum(d.restSettings):null;f.unit=d.displayUnit==="lb"||d.displayUnit==="kg"?d.displayUnit:null;
    f.locs=Array.isArray(d.places)?byId(d.places,place):null;if(f.locs&&!f.locs.length)f.locs=null;
    f.profile=profile(d.profile);f.mealplan=mealPlan(d.mealPlan);f.sched=schedule(d.schedule);f.rech=isObj(d.recovery)?mapNum(d.recovery):null;return f}

  /* ---------- the file ---------- */
  const eaten=v=>{const {date,...r}=obj(v);return SM.canon(r,true)!==""};   // looking at a day makes an empty one
  // s = {food,logs,body,progs,lib,locs,restCfg,unit,profile,mealplan,sched,rech}. The names of the first version stay, so older pages can read the file
  function make(s,at){const P=Object.fromEntries(Object.entries(obj(s.progs)).filter(([k,p])=>p&&!p.gone&&k!=="free"));
    return JSON.stringify({app:"weightgram",version:V,exportedAt:at||new Date().toISOString(),weightUnitStored:"kg",displayUnit:s.unit||"kg",food:Object.fromEntries(Object.entries(obj(s.food)).filter(([,v])=>eaten(v))),gymLogs:arr(s.logs),body:arr(s.body),
      programs:P,exerciseLibrary:arr(s.lib),places:arr(s.locs),restSettings:obj(s.restCfg),profile:s.profile||null,mealPlan:s.mealplan||null,schedule:s.sched||null,recovery:obj(s.rech)},null,1)}
  const count=s=>({logs:arr(s.logs).length,food:Object.values(obj(s.food)).filter(eaten).length,body:arr(s.body).length,progs:Object.entries(obj(s.progs)).filter(([k,p])=>p&&!p.gone&&k!=="free").length});

  /* ---------- putting it back ---------- */
  const lk=l=>l.date+" "+l.prog,bare=({loc,lastLoc,days,...r})=>SM.canon(r),untouched=(p,d)=>!!d&&bare(p)===bare(d)&&(!p.days||!d.days||SM.same(p.days,d.days));   // as the app made it: only its place, which the app gives, may differ
  // a program's place must exist, or no screen shows it
  const placed=(p,locs)=>{const L=arr(locs);const at=p.loc??"gym";return !L.length||at==="*"||L.some(l=>l.id===at)?p:{...p,loc:L[0].id}};
  // only what is missing here comes in; nothing that is here changes. defaults = the programs every new account starts with: one nobody touched counts as missing
  function fill(now,f,defaults={}){const out={},n={logs:0,food:0,body:0,progs:0,other:0};
    const has=new Set(arr(now.logs).map(lk)),add=f.logs.filter(l=>!has.has(lk(l)));if(add.length){n.logs=add.length;out.logs=[...arr(now.logs),...add].sort((a,b)=>a.date.localeCompare(b.date))}
    const days=Object.keys(f.food).filter(d=>eaten(f.food[d])&&!eaten(obj(now.food)[d]));if(days.length){n.food=days.length;out.food={...now.food};days.forEach(d=>out.food[d]=f.food[d])}
    if(f.body){const had=new Set(arr(now.body).map(r=>r.d)),b=f.body.filter(r=>!had.has(r.d));if(b.length){n.body=b.length;out.body=[...arr(now.body),...b]}}
    const listIn=(k,l)=>{if(!l)return;const had=new Set(arr(now[k]).map(x=>x.id)),a=l.filter(x=>!had.has(x.id));if(a.length)out[k]=[...arr(now[k]),...a];return a.length};
    if(listIn("locs",f.locs))n.other++;listIn("lib",f.lib);
    if(f.progs){const P={...obj(now.progs)};Object.entries(f.progs).forEach(([k,p])=>{const h=P[k],own=h&&!h.gone&&(!untouched(h,defaults[k])||bare(p)===bare(h));if(own)return;P[k]=placed(p,out.locs||now.locs);n.progs++});if(n.progs)out.progs=P}
    if(f.restCfg){const a=Object.keys(f.restCfg).filter(k=>obj(now.restCfg)[k]===undefined);if(a.length)out.restCfg={...f.restCfg,...now.restCfg}}
    ["profile","mealplan","sched"].forEach(k=>{if(f[k]&&!now[k]){out[k]=f[k];n.other++}});if(f.rech&&!Object.keys(obj(now.rech)).length&&Object.keys(f.rech).length)out.rech=f.rech;
    return{out,n,any:Object.keys(out).length>0}}
  // this phone becomes as in the file; a part the file does not have stays. lose = what is here and not in the file; changed = in both, but not the same
  function same(now,f){const N=read(make(now)),inF=new Set(f.logs.map(lk)),gone=arr(now.logs).filter(l=>!inF.has(lk(l))),days=Object.keys(obj(now.food)).filter(d=>eaten(now.food[d])&&!eaten(f.food[d])),out={logs:f.logs,food:{...f.food}};
    Object.keys(obj(now.food)).forEach(d=>{if(!(d in out.food))out.food[d]={done:{},tags:{}}});   // an emptied day reaches the other phones, a missing one does not
    ["body","progs","lib","locs","restCfg","profile","mealplan","sched","rech"].forEach(k=>{if(f[k])out[k]=f[k]});if(f.unit)out.unit=f.unit;
    if(out.progs)out.progs=Object.fromEntries(Object.entries(out.progs).map(([k,p])=>[k,placed(p,out.locs||now.locs)]));
    // N = what is here, read back like a file: only what differs for the person counts, not how it was written down
    const by=(l,k)=>Object.fromEntries(arr(l).map(x=>[k(x),x])),live=P=>Object.fromEntries(Object.entries(obj(P)).filter(([k,p])=>p&&!p.gone&&k!=="free")),lost=(a,b)=>Object.keys(a).filter(k=>!(k in b)).length,diff=(a,b,eq=SM.same)=>Object.keys(a).filter(k=>k in b&&!eq(a[k],b[k])).length;
    const id=x=>x.id,P=live(N.progs),part=(k,key)=>f[k]?[by(N[k],key),by(out[k],key)]:[{},{}],B=part("body",r=>r.d),X=part("locs",id),E=part("lib",id),pl=f.sched?[by(obj(N.sched).plans,id),by(f.sched.plans,id)]:[{},{}],O=f.progs?live(out.progs):P;
    const fed=Object.fromEntries(Object.entries(N.food).filter(([d,v])=>eaten(v)&&eaten(f.food[d]))),one=k=>f[k]&&N[k]&&!SM.same(N[k],out[k])?1:0,sameDay=(a,b)=>SM.canon({...a,date:0},true)===SM.canon({...b,date:0},true);
    const changed=diff(by(N.logs,lk),by(f.logs,lk),(a,b)=>SM.key("g-",a)===SM.key("g-",b))+diff(fed,f.food,sameDay)+diff(...B)+diff(P,O)+diff(...X)+diff(...E)+diff(...pl)+["profile","mealplan","restCfg","rech"].reduce((a,k)=>a+one(k),0)+(f.unit&&f.unit!==N.unit?1:0)+(f.sched&&N.sched&&f.sched.active!==N.sched.active?1:0);
    return{out,gone,changed,lose:{logs:gone.length,food:days.length,body:lost(...B),progs:lost(P,O),locs:lost(...X),plans:lost(...pl),lib:lost(...E)},kept:["body","profile","mealplan","locs","sched"].filter(k=>!f[k])}}
  return{make,read,count,fill,same,eaten}})();
if(typeof module!=="undefined"&&module.exports)module.exports=BK;
