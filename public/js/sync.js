// sync.js — keeps this phone and the server the same without losing anything.
// Classic script: shares globals with the other files in /js (load order is set in index.html; needs sync-merge.js before it).
// For every document (a food day f-…, a workout g-…, body, settings) this phone notes the copy the server last confirmed, with its
// version ("base", kept in localStorage as sb:<id>). Waiting to be sent = "what is here differs from its base", so it survives closing
// the app. The server refuses a save made from an older version; then, and on every load, the three copies are merged (sync-merge.js).
// Order matters when something comes in: first the data is stored on the phone, then its base. Never the other way round.
/* ---------- state ---------- */
const logId=l=>`g-${l.date}-${l.prog}`;
let base={},gone={},traces={},waiting=new Set(),checkKinds=new Set(),asks=new Map(),refused=new Map(),sent={};
let syncReady=false,loaded=false,syncT=null,retryT=null,fails=0,netFail=false,needLogin=false,lastLoad=0,lane=Promise.resolve(),wasWaiting=false,lineOn=false;
const KIND_OF={mealcheck:"food",gymlog:"log",body:"body"};
// whose data this page holds: fixed when it starts. Another account signing in, or a page about to reload, stops everything here
let pageUid=null;
const mayRun=()=>!leaving&&!!pageUid&&!(ME&&ME.id!==pageUid);
// the cookie belongs to somebody else: start over once; if that did not help, wait like without a network
function otherAccount(){try{if(!sessionStorage.getItem("sbother")){sessionStorage.setItem("sbother","1");leaving=true;location.reload();return}}catch(e){}netDown()}
const lsPut=(k,v)=>{if(leaving)return false;try{localStorage.setItem(k,v);return true}catch(e){return false}},lsDel=k=>{try{localStorage.removeItem(k)}catch(e){}};
const inLane=f=>{const r=lane.then(f,f);lane=r.catch(()=>{});return r};   // one load or send at a time
const nowMs=()=>performance.now();

/* ---------- this phone's documents ---------- */
// today's workout, put aside while another day is on screen, is still the running one: it is what the server and the other phone get
// while it is aside, whatever else is open (another day, a history edit) stays on this phone and is counted as not finished
const asideNow=()=>{const s=dayStash[TODAY];return s&&s.draft&&draftWork(s.draft)?s:null};
const openDraft=()=>{const s=asideNow();return s?s.draft:draft};
// the language is only sent (reminders use it), never taken over; what counts is a change made here since the last send
function langOut(){let seen=null;try{seen=localStorage.getItem("sblang")}catch(e){}const b=baseVal("settings");return seen===lang&&b&&b.lang?b.lang:lang}
function localSettings(){let P=PROGS,X=EXLIB,M=MP;if(TXS.length)try{const s=TXS[0].snap;P=JSON.parse(s[0]);X=JSON.parse(s[1]);M=JSON.parse(s[3])}catch(e){}   // an editor is open: send what was saved, not what is half done
  if(Object.values(P).some(p=>p&&p.gone))P=Object.fromEntries(Object.entries(P).filter(([,p])=>!(p&&p.gone)));   // deleted, only here until the workout on it is over (home.js)
  return{restCfg,draft:openDraft(),progs:P,locs:LOCS,lib:X,progsRev,unit,scheme:SCHEME,lang:langOut(),...(M?{mealplan:M}:{}),rech:REC_USER,...(PROFILE?{profile:PROFILE}:{}),sched:SCHED||{active:"",plans:[]}}}
function localDocs(kind){const o={};
  if(kind==="food")Object.keys(food).forEach(d=>{const id="f-"+d;if(base[id]||sent[id]||SM.canon(food[d],true))o[id]={date:d,...food[d]}});
  else if(kind==="log")logs.forEach(l=>o[logId(l)]=l);
  else if(kind==="body"){if(BODY.length||base.body||sent.body)o.body={list:BODY}}
  else o.settings=localSettings();
  return o}
function localVal(id){const k=SM.kind(id);if(k==="food"){const d=id.slice(2);return food[d]&&(base[id]||sent[id]||SM.canon(food[d],true))?{date:d,...food[d]}:undefined}
  return k==="log"?logs.slice().reverse().find(l=>logId(l)===id):localDocs(k)[id]}
/* ---------- base ---------- */
const baseVal=id=>base[id]?JSON.parse(base[id].j):undefined;
function setBase(id,u,v,keep=true){const j=JSON.stringify(v);base[id]={u,j,k:SM.key(id,JSON.parse(j))};if(!keep||!lsPut("sb:"+id,JSON.stringify({u,j})))lsDel("sb:"+id)}   // not kept → the next start compares again, which is safe
// what was sent and not answered yet, so that a save whose answer got lost is recognised later, also after closing the app. Each save carries
// a random number of its own (_s); the mark is that number and the content: the same tick made on another phone is not ours, nor is our copy changed by Telegram
const mark=s=>{let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}a=Math.imul(a^a>>>16,2246822507)^Math.imul(b^b>>>13,3266489909);b=Math.imul(b^b>>>16,2246822507)^Math.imul(a^a>>>13,3266489909);return(4294967296*(2097151&b)+(a>>>0)).toString(36)};
const keepSent=()=>lsPut("sbsent",JSON.stringify(sent));
function noteSent(id,k){const m=mark(k),l=sent[id]||[],same=l.find(x=>x.endsWith(":"+m));if(same)return same.split(":")[0];const n=Math.random().toString(36).slice(2,12);sent[id]=l.length<60?[...l,n+":"+m]:[...l.slice(0,30),...l.slice(-29),n+":"+m];keepSent();return n}
const isOurs=(id,n,v)=>!!n&&!!sent[id]&&sent[id].includes(n+":"+mark(SM.key(id,v)));
function clearSent(id){if(sent[id]){delete sent[id];keepSent()}}
function dropBase(id){delete base[id];lsDel("sb:"+id)}
const keepGone=()=>lsPut("sbdel",JSON.stringify(gone));
// workouts still open on this phone, with sets, that would be saved as `id`
const openOf=id=>[draft,...Object.values(dayStash).map(s=>s&&s.draft)].filter(d=>d&&!d.fromHist&&SM.work(d)&&logId({date:d.day,prog:d.prog})===id);
// the person deleted this workout. Only this makes a delete: a workout that is merely missing here is never read as one
function logGone(l){const id=typeof l==="string"?l:logId(l);gone[id]=1;keepGone();
  // the other phone may still show it as running: noted as thrown away, like a cancelled one
  // (never while that same workout is open on this phone too: only its saved copy was deleted)
  const k=l.t0&&SM.offKey({prog:l.prog,day:l.date,t0:l.t0});
  if(k&&l.date>=dkey(new Date(Date.now()-864e5*2))&&!openOf(id).some(d=>SM.offKey(d)===k)){const d=openDraft();Object.assign(d,offOf(d,{off:[k]}));if(d===draft)save("gymdraft",draft);else{stashKeep();markDirty("gymdraft")}}
  const a=asks.get(id);if(a&&!a.stash){asks.delete(id);setBase(id,a.u,a.v)}}   // an open question about it is answered by this
function recheck(kinds){if(!syncReady)return;(kinds||["food","log","body","settings"]).forEach(k=>{
    [...waiting].forEach(id=>{if(SM.kind(id)===k)waiting.delete(id)});
    Object.entries(localDocs(k)).forEach(([id,v])=>{if(gone[id]){if(gone[id]===2)dropBase(id);delete gone[id];keepGone()}if(!base[id]||sent[id]||base[id].k!==SM.key(id,v))waiting.add(id)})});
  if(loaded)Object.keys(gone).forEach(id=>{if(!base[id]&&!sent[id]){delete gone[id];keepGone()}})}
// called once, at the end of app.js: from here on every change counts
function syncInit(){try{Object.keys(localStorage).filter(k=>k.startsWith("sb:")).forEach(k=>{try{const {u,j}=JSON.parse(localStorage.getItem(k));base[k.slice(3)]={u,j,k:SM.key(k.slice(3),JSON.parse(j))}}catch(e){}})}catch(e){}
  gone=load("sbdel",{})||{};sent=load("sbsent",{})||{};pageUid=localUid();syncReady=true;
  if(!load("sbv",0)){["food","log","body","settings"].forEach(k=>Object.entries(localDocs(k)).forEach(([id,v])=>{if(!base[id])setBase(id,null,v)}));lsPut("sbv","1")}   // first start with this file: u null = "not known what the server has"
  recheck();if(!navigator.onLine)netFail=true;netUI()}
/* ---------- what is waiting ---------- */
const syncPending=()=>[...waiting,...Object.keys(gone).filter(id=>!waiting.has(id))];
// how many, in the person's words: sets when it is only sets, else items
// all = before something is wiped: also what lives on this phone only, and maybe = "never heard from the server, cannot tell"
function pendCount(all){let s=0,i=0;if(all)recheckNow();syncPending().forEach(id=>{if(gone[id]&&!waiting.has(id)){i++;return}const c=SM.count(id,baseVal(id),localVal(id));s+=c.sets;i+=c.items});
  if(all)s+=asideSets();const maybe=!!all&&Object.values(base).some(b=>b.u===null);
  return{n:s+i,maybe,any:s+i>0||maybe||syncPending().length>0,txt:nU(Math.max(1,s+i),s&&!i?"เซ็ต":"รายการ")}}
// a workout put aside for another day (or a history edit half done over today's) lives on this phone only
const doneSets=d=>Object.values((d&&d.ex)||{}).reduce((a,r)=>a+SM.okRows(r).length,0);
const asideSets=()=>{const now=asideNow();return Object.values(dayStash).reduce((a,x)=>a+(x===now?0:doneSets(x.draft)),0)+(now?doneSets(draft):0)};
let dirtyT=null;
function markDirty(k){if(!syncReady||leaving)return;checkKinds.add(KIND_OF[k]||"settings");clearTimeout(syncT);syncT=setTimeout(flush,800);
  if(!dirtyT)dirtyT=setTimeout(()=>{dirtyT=null;recheckNow();netUI()},0)}   // at once: until it is sent nothing may say "all sent"
function recheckNow(){if(!checkKinds.size)return;const k=[...checkKinds];checkKinds.clear();recheck(k)}

/* ---------- may the data on screen be replaced now? ---------- */
let fingerDown=false,fingerAt=-1e9,typedAt=-1e9;
["pointerdown","touchstart"].forEach(e=>window.addEventListener(e,()=>{fingerDown=true;fingerAt=nowMs()},{capture:true,passive:true}));
["pointerup","pointercancel","touchend","touchcancel"].forEach(e=>window.addEventListener(e,()=>{fingerDown=false;fingerAt=nowMs()},{capture:true,passive:true}));
window.addEventListener("input",()=>typedAt=nowMs(),true);
const fingerIdle=()=>(!fingerDown||nowMs()-fingerAt>5000)&&nowMs()-fingerAt>500;
// a sheet, an editor or a field being typed in holds the old objects: swapping the data under it would lose what is done there
const calm=()=>!TXS.length&&!(fingerDown&&nowMs()-fingerAt<5000)&&!document.querySelector(".modal:not([hidden]):not(#login),#tx-ask:not([hidden])")&&!(nowMs()-typedAt<4000&&/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||""));
const untilCalm=async()=>{while(!calm())await new Promise(r=>setTimeout(r,300))};

/* ---------- something came in ---------- */
// every set of a running workout is already in the saved one of that day
function draftInLog(d){const l=d&&logs.find(x=>x.date===d.day&&x.prog===d.prog);if(!l)return false;const kr=a=>a.map(r=>({kg:+(r.kg??0)||0,reps:+r.reps||0}));
  return Object.entries(d.ex||{}).every(([id,r])=>SM.within(kr(SM.okRows(r)),kr((l.ex||{})[id]||[])))}
// programs from before scheme 4 are rebuilt from the defaults, as they always were
function upScheme(v){if(!v||!v.progs||(v.scheme||1)>=SCHEME)return v;const keep=PROGS;PROGS=JSON.parse(JSON.stringify(v.progs));to5x5();const p=PROGS;PROGS=keep;return{...v,progs:p,scheme:SCHEME}}
const LS_OF={food:()=>[["mealcheck",food]],log:()=>[["gymlog",logs]],body:()=>[["body",BODY]],
  settings:()=>[["restcfg",restCfg],["gymdraft",draft],["progs",PROGS],["locs",LOCS],["exlib",EXLIB],["unit",unit],["mealplan",MP],["rech",REC_USER],["profile",PROFILE],["sched",SCHED],["progsrev",progsRev]]};
function keepKinds(kinds){let ok=true;kinds.forEach(k=>LS_OF[k]().forEach(([key,v])=>{if(v==null)lsDel(key);else if(lsPut(key,JSON.stringify(v)))storeFail.delete(key);else{storeFail.add(key);ok=false}}));return ok}
// put a document into the app's own variables; true = something changed
function take(id,v){const k=SM.kind(id),now=localVal(id);if(now!==undefined&&SM.key(id,now)===SM.key(id,v))return false;v=JSON.parse(JSON.stringify(v));
  if(k==="food"){const {date,...rest}=v;food[id.slice(2)]={done:{},tags:{},...rest}}
  else if(k==="log"){const i=logs.findIndex(l=>logId(l)===id);if(i>=0)logs[i]=v;else logs.push(v);logs.sort((a,b)=>a.date.localeCompare(b.date))}
  else if(k==="body")BODY=Array.isArray(v.list)?v.list:[];
  else{const L=now,diff=p=>v[p]!==undefined&&!SM.same(v[p],L[p]);
    if(diff("restCfg"))restCfg=v.restCfg||{};
    if(v.progs&&(diff("progs")||SM.key(id,{progs:v.progs})!==SM.key(id,{progs:L.progs}))){const old=PROGS;PROGS=v.progs;Object.keys(old).forEach(k=>{if(!PROGS[k]&&(k==="free"?draft.prog===k:standsOn(k)))PROGS[k]=k==="free"?old[k]:{...old[k],gone:1}})}
    if(diff("lib")&&Array.isArray(v.lib))EXLIB=v.lib;if(diff("locs")&&Array.isArray(v.locs)&&v.locs.length)LOCS=v.locs;if(diff("progsRev"))setProgsRev(+v.progsRev||0);
    if(diff("unit"))unit=v.unit;if(diff("profile"))PROFILE=v.profile;if(diff("rech"))REC_USER=v.rech||{};if(diff("mealplan")){MP=v.mealplan;mpApply()}
    if(diff("sched"))SCHED=v.sched&&Array.isArray(v.sched.plans)&&v.sched.plans.length?v.sched:null;
    if(diff("draft")&&asideNow()){const a=asideNow(),d=v.draft||{},today=draftWork(d)&&(d.day||TODAY)===TODAY;if(today){a.draft=d;a.cur=d.prog}else{delete dayStash[TODAY];if(!draft.fromHist&&!draftWork(draft)){draft=d;draftNew=true}else Object.assign(draft,offOf(draft,d))}stashKeep()}
    else if(diff("draft")){draftNew=true;const was=draft;draft=v.draft||{};if(picked&&(draft.prog!==was.prog||draft.day!==was.day||!SM.work(draft)&&SM.work(was))){picked=false;editing=false;editId=null}}}
  return true}
// one document from the server. in = {kinds, bases}: stored together afterwards, data first
function comeIn(id,raw,u,into){const b=base[id],{_s,...v}=raw;
  let l=localVal(id);if(b&&b.u===u&&u!=null&&(l!==undefined||gone[id]))return;   // nothing new there
  if(isOurs(id,_s,v)){into.bases.push([id,u,v]);asks.delete(id);return}   // our own save, its answer was lost on the way: what was done here since is a change to it
  if(gone[id]&&l===undefined){delete gone[id];keepGone();say(t("อีกเครื่องแก้ workout นี้ไว้ เลยยังไม่ลบ"))}   // deleted here, changed there: kept
  const put=x=>{if(take(id,x))into.kinds.add(SM.kind(id))},sv=id==="settings"?upScheme(v):v;
  if(l===undefined){put(sv);into.bases.push([id,u,v]);return}
  l=JSON.parse(JSON.stringify(l));
  const m=b&&b.u===null?SM.first(id,baseVal(id),l,sv,draftInLog):SM.doc(id,baseVal(id),l,sv,draftInLog);
  put(m.v);if(id==="settings")toldDraft(l.draft,sv.draft,(baseVal(id)||{}).draft);
  if(m.clash.length)asks.set(id,{u,v:sv,ids:m.clash});else{asks.delete(id);into.bases.push([id,u,v])}}
// the workout running here was thrown away, or finished and deleted, on the other phone: say it once, also when it stays because it was changed here
function toldDraft(d,there,had){const k=SM.offKey(d||{}),off=x=>Array.isArray((x||{}).off)&&x.off.includes(k);if(!draftWork(d)||!off(there)||off(had))return;
  if(draftWork(openDraft())&&SM.offKey(openDraft())===k)say(t("อีกเครื่องลบ workout นี้ แต่เครื่องนี้แก้ไว้ เลยเก็บไว้"));else sayGone(logName(d),d.day||TODAY)}
const sayGone=(nm,day)=>say(lang==="th"?`ลบ ${nm} ${sameDay(day)}แล้ว ตามอีกเครื่อง`:`Deleted: ${nm}, ${sameDay(day)}, as on your other phone`);
function settle(into){const ok=keepKinds(into.kinds);if(ok)(into.out||[]).forEach(id=>{dropBase(id);clearSent(id)});into.bases.forEach(([id,u,v])=>{setBase(id,u,v,ok);clearSent(id)})}
let sayEnd=0;const say=m=>{toast(m,4000);sayEnd=nowMs()+4000};   // about the person's own data: "all sent" does not take its place
let draftNew=false;   // the running workout itself was replaced
function syncRender(all){try{if(all||draftNew||!PROGS[cur])cur=draft.prog&&stashProg(draft.prog)?draft.prog:nextProg();draftNew=false;updUnitBtn();renderFood();renderGym();const w=appScroll(),y=w.scrollTop;if(curView!=="gym"&&curView!=="food"){show(curView);w.scrollTop=y;scrollReset=false}}catch(e){console.error(e)}}

// d = the running workout that was just saved as rec because its day is over. Until the server was asked, it may have ended on the other phone long ago
let needLoad=false;
// done = what was recorded in it, taken before saving: that ticks a Myo-Reps set left half way
function autoNote(d,rec,done){if(!d.t0)return;const a=load("autolog",{})||{},id=logId(rec);a[id]={k:SM.offKey(d),key:SM.key(id,JSON.parse(JSON.stringify(rec))),done,...(d.keep?{keep:1}:{})};lsPut("autolog",JSON.stringify(a));needLoad=true}
// was it thrown away, or finished and deleted, on the other phone meanwhile? Then it goes when nothing was recorded here since the server last had it.
// Before anything comes in: the same program done again there has the same id, and must not be mixed with this one
function autoGone(list,into){into.auto=[];into.kept=false;const val=id=>(list.find(d=>d.id===id)||{}).value||{},D=val("settings").draft||{},off=Array.isArray(D.off)?D.off:[],bs=base.settings,B=(baseVal("settings")||{}).draft;
  Object.entries(load("autolog",{})||{}).forEach(([id,a])=>{const l=localVal(id),i=a.k.lastIndexOf("|")+1;
    if(!l||base[id]||sent[id]||SM.work(D)&&SM.offKey(D)===a.k||val(id).t0===+a.k.slice(i))return;   // still running there, or saved there
    // its mark (logGone), or only a trace: left after this phone last heard of it as running, and not by another workout of that day (which has a mark of its own, or was deleted while this one was open: keep)
    if(!off.includes(a.k)&&(a.keep||!bs||bs.u===null||!(traces[id]>bs.u)||off.some(k=>String(k).startsWith(a.k.slice(0,i)))))return;
    if(a.key===SM.key(id,l)&&B&&SM.offKey(B)===a.k&&a.done===SM.canon(SM.done(B))){logs=logs.filter(x=>x!==l);into.kinds.add("log");into.auto.push(l)}else into.kept=true});
  lsDel("autolog");needLoad=false}
// workouts deleted on another phone (docs.js keeps a trace of each): taken away here too, but only a copy that is exactly what the server last had.
// Changed here since, being edited, or not known what the server had → kept, and sent again
function goneThere(list,seen,into){const out=into.out=[];let kept=into.kept;
  Object.keys(traces).forEach(id=>{const b=base[id],l=localVal(id);if(seen.has(id)||gone[id]||l===undefined||!b||b.u===null||traces[id]<=b.u)return;
    if(b.k===SM.key(id,l)&&!sent[id]&&!asks.has(id)&&!(draft.fromHist&&draft.day===l.date&&draft.prog===l.prog))out.push(id);
    else{kept=true;dropBase(id);clearSent(id)}});
  const L=logs.filter(l=>out.includes(logId(l)));if(out.length){logs=logs.filter(l=>!L.includes(l));into.kinds.add("log")}
  const bare=({_s,date,...r})=>SM.canon(r);   // moved to another day: not something to tell
  const told=[...into.auto.filter(l=>!seen.has(logId(l))),...L].filter(l=>!list.some(d=>d.id.startsWith("g-")&&d.value&&!base[d.id]&&bare(d.value)===bare(l)));
  if(kept)say(t("อีกเครื่องลบ workout นี้ แต่เครื่องนี้แก้ไว้ เลยเก็บไว้"));
  else if(told.length>1)say(lang==="th"?`ลบ workout ${told.length} ครั้งแล้ว ตามอีกเครื่อง`:`Deleted ${told.length} workouts, as on your other phone`);else if(told.length)sayGone(told[0].pn||progName(told[0].prog),told[0].date)}

// data from elsewhere (the server, a backup file) may be older than this app's own rules
function tidyIn(){if(ensureLocs()){addSubsToLib(Object.values(PROGS).flatMap(p=>p.ex));save("exlib",EXLIB);saveProgs()}if(ensureV3())saveProgs();if(ensureV4())saveProgs();if(!locById(curLoc))curLoc=LOCS[0].id;
  if(ensureLib())save("exlib",EXLIB);}
/* ---------- load ---------- */
// → true (loaded), false (could not), "busy" (a sheet was opened meanwhile: nothing touched)
async function loadOnce(){let list;if(leaving)return false;if(ME&&ME.id!==pageUid){netDown();return false}
  try{list=await API.list(pageUid)}catch(e){if(leaving)return false;
    if(e&&e.code==="auth"){needLogin=true;showLogin();netUI();acctLost();return false}
    if(e&&e.code==="other"){otherAccount();return false}
    netDown();return false}
  if(!mayRun()){if(!leaving)netDown();return false}   // without knowing whose this phone's copy is: wait for the account answer
  try{sessionStorage.removeItem("sbother")}catch(e){}
  if(!calm())return"busy";
  recheckNow();const firstLoad=!loaded,into={kinds:new Set(),bases:[]},seen=new Set(),rank={log:0,food:1,body:2,settings:3};
  list.sort((a,b)=>rank[SM.kind(a.id)]-rank[SM.kind(b.id)]);   // workouts before settings: they tell whether the running workout was finished elsewhere
  traces=Object.fromEntries(list.filter(d=>/^x-g-/.test(d.id)).map(d=>[d.id.slice(2),+d.updated||0]));
  autoGone(list,into);
  list.forEach(d=>{if(!/^(f-|g-|body$|settings$)/.test(d.id)||!d.value||typeof d.value!=="object")return;seen.add(d.id);try{comeIn(d.id,d.value,d.updated,into)}catch(e){console.error(e)}});
  goneThere(list,seen,into);
  // not on the server and not deleted on another phone: never deletes anything here. Sent (again), as the app always did when it opens
  Object.keys(base).forEach(id=>{if(!seen.has(id)&&!into.out.includes(id)&&(firstLoad||base[id].u===null||gone[id])){dropBase(id);clearSent(id);if(gone[id]){delete gone[id];keepGone()}}});
  Object.keys(gone).forEach(id=>{if(!seen.has(id)&&!base[id]){delete gone[id];clearSent(id);keepGone()}});
  settle(into);food[TODAY]=food[TODAY]||{done:{},tags:{}};loaded=true;needLogin=false;lastLoad=Date.now();netUp();
  tidyIn();
  {const sb=baseVal("settings");if(sb&&sb.lang===lang)lsPut("sblang",lang)}
  recheck();checkKinds.clear();
  if(firstLoad){autoCommitOld();recheckNow()}
  if(firstLoad||into.kinds.size)syncRender(firstLoad);
  await sendAll(true);return true}
async function cloudLoad(){for(;;){await untilCalm();const r=await inLane(()=>loadOnce());if(r!=="busy")return r}}

/* ---------- send ---------- */
// → true = everything is on the server
async function sendAll(fresh){recheckNow();if(needLogin){netUI();return false}   // the sign-in screen is open; signing in reloads the page, what waits is still here
  if(!loaded||needLoad&&!fresh){const r=await loadOnce();if(r==="busy")tryAgain();return r===true&&!syncPending().length}
  if(!mayRun()||localUid()!==pageUid){netUI();return false}   // another tab signed in as somebody else: that reloads this page
  let failed=false,busy=false;
  for(let round=0;round<4;round++){let again=false;
    for(const id of syncPending()){if(asks.has(id))continue;
      const del=gone[id]&&!waiting.has(id),b=base[id];if(del&&!b&&!sent[id]){delete gone[id];keepGone();continue}
      const v=del?null:localVal(id);if(!del&&v===undefined){waiting.delete(id);continue}
      const j=del?"":JSON.stringify(v);if(refused.get(id)===j)continue;
      if(del){const o=openOf(id).filter(d=>!d.keep);if(o.length){o.forEach(d=>d.keep=1);keepKinds(["settings"]);stashKeep();markDirty("gymdraft")}}   // the trace this delete leaves is not about a workout that is still open here (autoGone)
      if(del&&gone[id]!==2){gone[id]=2;keepGone()}   // asked for: from now on it may be gone there, whatever answer arrives. Brought back here (undo) → sent as new
      let r;try{const _s=del?"":noteSent(id,SM.key(id,JSON.parse(j)));r=await API.put(id,del?null:JSON.stringify({...v,_s}),b&&b.u!=null?b.u:0,pageUid)}catch(e){failed=true;break}
      if(!mayRun())return false;
      if(r.status===200){refused.delete(id);clearSent(id);if(del){delete gone[id];keepGone();dropBase(id)}else{const lg=JSON.parse(j).lang;setBase(id,r.j.updated,JSON.parse(j),!storeFail.size);if(id==="settings"&&lg===lang)lsPut("sblang",lang);recheck([SM.kind(id)])}}
      else if(r.status===409){if(!calm()){busy=true;continue}
        if(id==="settings"&&!fresh&&draftWork(openDraft())){const q=await loadOnce();if(q==="busy")tryAgain();return q===true&&!syncPending().length}   // the running workout may have been finished there: that is told by the workouts, so fetch them too
        const into={kinds:new Set(),bases:[]};
        if(r.j.gone){dropBase(id);if(SM.kind(id)==="log")say(t("อีกเครื่องลบ workout นี้ แต่เครื่องนี้แก้ไว้ เลยเก็บไว้"))}else comeIn(id,r.j.value,r.j.updated,into);   // deleted there, changed here: kept, sent as new
        settle(into);if(into.kinds.size)syncRender();recheck([SM.kind(id)]);again=true}
      else if(r.status===401){needLogin=true;netUI();acctLost();return false}
      else if(r.status===429){clearTimeout(retryT);retryT=setTimeout(syncAgain,16000);netUI();return false}   // many at once (an import): the server takes 120 a minute, the rest wait their turn
      else if(r.status===403&&r.j.error==="other account"){otherAccount();return false}
      else if(r.status===400||r.status===413)refused.set(id,j);   // this one cannot be stored; the others still go
      else failed=true}
    if(failed||!again)break}
  if(failed)netDown();else netUp();
  if(busy||!failed&&syncPending().some(id=>!asks.has(id)&&!refused.has(id)))tryAgain();   // still being changed by the other phone: again in a moment
  if(asks.size)askSoon();
  return !failed&&!syncPending().length}
function tryAgain(){clearTimeout(syncT);syncT=setTimeout(async()=>{await untilCalm();flush()},600)}   // a sheet is open: once it is closed
function flush(){clearTimeout(syncT);return inLane(()=>sendAll())}
function netDown(){netFail=true;clearTimeout(retryT);retryT=setTimeout(syncAgain,Math.min(120,4*2**Math.min(fails++,5))*1000);netUI()}
function netUp(){netFail=false;fails=0;clearTimeout(retryT);netUI()}
const signIn=()=>needLogin||!document.getElementById("login").hidden;   // the sign-in screen is open: signing in starts the page again
function syncAgain(){if(document.hidden||leaving||signIn())return;if(!ME)return acctBoot();return loaded?flush():cloudLoad()}
// back in the app: fetch what other phones and Telegram did meanwhile, at most once in 20 s
let hiddenAt=0;
function syncBack(force){if(!syncReady||leaving||signIn())return;fails=0;if(!ME)return acctBoot();if(force||!loaded||Date.now()-Math.max(lastLoad,hiddenAt?hiddenAt:0)>20000)return cloudLoad();if(syncPending().length||netFail)return flush()}
document.addEventListener("visibilitychange",()=>{if(document.hidden){hiddenAt=Date.now();recheckNow();if(syncPending().length)flush()}else syncBack()});
window.addEventListener("online",()=>{netUI();syncBack()});window.addEventListener("offline",netDown);
window.addEventListener("pageshow",e=>{if(e.persisted)syncBack(true)});

/* ---------- another tab of this browser ---------- */
// both tabs write the same storage: take the other tab's change into this one (old → new against what is here), never the other way round
const TAB=[];const TAB_KEYS={mealcheck:"food",gymlog:"log",body:"body",restcfg:"restCfg",gymdraft:"draft",progs:"progs",locs:"locs",exlib:"lib",unit:"unit",mealplan:"mealplan",rech:"rech",profile:"profile",sched:"sched"};
window.addEventListener("storage",e=>{if(e.storageArea!==localStorage||!syncReady)return;if(e.key===null||e.key==="uid"){leaving=true;setTimeout(()=>location.reload(),300);return}
  if(e.key.startsWith("sb:")||e.key==="sbdel"||e.key in TAB_KEYS){TAB.push(e);tabIn()}});
async function tabIn(){if(tabIn.on)return;tabIn.on=true;await untilCalm();tabIn.on=false;if(leaving)return;const kinds=new Set(),P=s=>{try{return JSON.parse(s)??undefined}catch(e){return undefined}};let ch=false;
  TAB.splice(0).forEach(e=>{const o=P(e.oldValue),n=P(e.newValue);
    if(e.key==="sbdel"){gone={...gone,...(n||{})};Object.keys(o||{}).forEach(k=>{if(!(n||{})[k])delete gone[k]});return}
    if(e.key.startsWith("sb:")){const id=e.key.slice(3);if(n&&(!base[id]||(n.u||0)>(base[id].u||0)))base[id]={u:n.u,j:n.j,k:SM.key(id,JSON.parse(n.j))};return}
    const k=TAB_KEYS[e.key],three=(id,b,l,s)=>{if(SM.key(id,s)===SM.key(id,l))return;if(take(id,SM.doc(id,b,l,s,draftInLog).v)){ch=true;kinds.add(SM.kind(id))}};
    if(k==="food")new Set([...Object.keys(n||{}),...Object.keys(o||{})]).forEach(d=>{if(n&&n[d]||food[d])three("f-"+d,{date:d,...(o||{})[d]},{date:d,...(food[d]||{})},{date:d,...(n||{})[d]})});
    else if(k==="log"){const m=x=>Object.fromEntries((Array.isArray(x)?x:[]).map(l=>[logId(l),l])),O=m(o),N=m(n),L=m(logs);
      Object.keys(N).forEach(id=>{if(!L[id]){if(!O[id]||SM.key(id,O[id])!==SM.key(id,N[id])){take(id,N[id]);ch=true;kinds.add("log")}}else three(id,O[id],L[id],N[id])});
      Object.keys(O).forEach(id=>{if(!N[id]&&L[id]&&SM.key(id,L[id])===SM.key(id,O[id])){logs=logs.filter(l=>logId(l)!==id);ch=true;kinds.add("log")}})}
    else if(k==="body")three("body",{list:o||[]},{list:BODY},{list:n||[]});
    else{const l=localSettings();three("settings",{...l,[k]:o},l,{...l,[k]:n})}});
  if(ch){keepKinds(kinds);syncRender()}recheck();netUI()}

/* ---------- two phones wrote the same exercise differently: the person picks ---------- */
const sameDay=d=>d===TODAY?t("วันนี้"):thDate(d,{day:"numeric",month:"short"});
function setsLine(ss,u){ss=ss.filter(Boolean);const one=ss.every(q=>q.kg===ss[0].kg&&q.reps===ss[0].reps&&!q.mini);return ss.length?(one?`${toDisp(ss[0].kg,u)} ${u} × ${ss[0].reps}`:ss.map(q=>setTxt(q,u)).join(" · ")+" "+u)+" · "+nU(ss.length,"เซ็ต"):"–"}
function askSoon(){if(askSoon.t)return;askSoon.t=setTimeout(async()=>{await untilCalm();askSoon.t=null;const id=[...asks.keys()].find(k=>!asks.get(k).shown);if(id){asks.get(id).shown=true;askPick(id)}},400)}
function askPick(id,got={}){const a=asks.get(id);if(!a)return;const ex=a.ids.find(x=>!(x in got));if(ex===undefined)return answer(id,a,got);
  const run=id==="settings",L=a.stash?a.mine:run?openDraft():logs.find(l=>logId(l)===id),S=run?a.v.draft:a.v;if(!L){asks.delete(id);netUI();return}
  const mine=run?SM.okRows((L.ex||{})[ex]):(L.ex||{})[ex]||[],other=run?SM.okRows((S.ex||{})[ex]):(S.ex||{})[ex]||[],u=uOf(ex),nm=exName(ex,L.names?L:S),left=a.ids.filter(x=>!(x in got)).length;
  const opt=(v,ti,s,on)=>`<button type="button" role="radio" data-pick="${v}" aria-checked="${on}"><span>${esc(setsLine(s,u))}<small>${ti}</small></span></button>`,o1=other.length>=mine.length;
  openGen(t("สองเครื่องจดไม่เหมือนกัน"),`<p class="pick-note">${esc(L.pn||progName(L.prog))} ${esc(sameDay(L.date||L.day||TODAY))} · ${left>1?`${t("ท่าอื่นรวมให้แล้ว เหลือ")} ${nU(left,"ท่า")} · ${esc(nm)}`:`${t("ท่าอื่นรวมให้แล้ว เหลือ")} ${esc(nm)} ${t("ท่าเดียว")}`}</p>
    <div class="pick-sets" role="radiogroup" aria-label="${esc(nm)}">${opt("other",t(a.stash?"ที่บันทึกไว้แล้ว":"อีกเครื่อง"),other,o1)}${opt("mine",t(a.stash?"ที่ค้างในเครื่องนี้":"เครื่องนี้"),mine,!o1)}</div><div class="actions sheet-act"><button class="btn primary" data-use style="flex:1">${t("ใช้ชุดนี้")}</button></div>`,
    g=>{let v=o1?"other":"mine";g.querySelectorAll("[data-pick]").forEach(x=>x.addEventListener("click",()=>{v=x.dataset.pick;g.querySelectorAll("[data-pick]").forEach(y=>y.setAttribute("aria-checked",String(y===x)))}));
      g.querySelector("[data-use]").addEventListener("click",()=>{closeGen();askPick(id,{...got,[ex]:v})})})}
async function answer(id,a,got){if(a.stash){asks.delete(id);a.done(got);return}
  const seen=a.v,exOf=v=>((id==="settings"?v.draft:v)||{}).ex||{};
  // when no request is under way and nothing is open that holds the old numbers
  const put=()=>{if(leaving)return;if(!calm())return"busy";const l=localVal(id),a=asks.get(id),into={kinds:new Set(),bases:[]};if(!a)return;if(l===undefined){asks.delete(id);return}
    const m=SM.doc(id,baseVal(id),JSON.parse(JSON.stringify(l)),a.v,draftInLog),open=m.clash.filter(x=>!(x in got)||!SM.same(exOf(seen)[x],exOf(a.v)[x]));
    if(open.length){asks.set(id,{...a,ids:open,shown:false});askSoon();return}   // changed again meanwhile: ask about that one too
    asks.delete(id);const X=id==="settings"?m.v.draft:m.v,O=id==="settings"?a.v.draft:a.v;X.ex=X.ex||{};m.clash.forEach(x=>{if(got[x]==="other")X.ex[x]=(O.ex||{})[x]});
    if(take(id,m.v))into.kinds.add(SM.kind(id));into.bases.push([id,a.u,a.v]);settle(into);recheck([SM.kind(id)]);syncRender();toast(t("รวมแล้ว ✓"))};
  for(;;){await untilCalm();if(await inLane(put)!=="busy")break}flush()}
// a workout put aside on this phone for a day that already has that program saved: put its sets in, ask when they disagree. true = nothing is left only here
function stashIntoLog(d,rec){const i=logs.findIndex(l=>l.date===rec.date&&l.prog===rec.prog);if(i<0)return false;const id=logId(rec),m=SM.doc(id,undefined,JSON.parse(JSON.stringify(rec)),logs[i]);
  const put=v=>{const j=logs.findIndex(l=>logId(l)===id);if(j<0)return;if(SM.key(id,logs[j])!==SM.key(id,v)){logs[j]={...v,at:logs[j].at,dur:logs[j].dur};save("gymlog",logs)}};
  if(!m.clash.length){put(m.v);return true}
  const held=()=>{const s=dayStash[d];return s?SM.offKey(s.draft)+SM.canon(s.draft.ex):""},was=held();   // by the time of the answer the slot can hold another workout, or more sets
  if(!asks.has("stash:"+d)){asks.set("stash:"+d,{stash:true,ids:m.clash,mine:rec,v:logs[i],done:got=>{const c=logs.find(l=>logId(l)===id);if(!c)return;const n=SM.doc(id,undefined,JSON.parse(JSON.stringify(rec)),c);n.clash.forEach(x=>{if(got[x]!=="mine")n.v.ex[x]=c.ex[x]});put(n.v);if(held()===was){delete dayStash[d];stashKeep()}renderAll();toast(t("รวมแล้ว ✓"))}});askSoon()}
  return false}

/* ---------- the line at the top, and More › sync ---------- */
function netUI(){if(!syncReady)return;const p=pendCount(),off=netFail&&!navigator.onLine,row=document.getElementById("sync"),lost=storeFail.size>0,login=signIn(),held=[...refused.keys()].some(id=>waiting.has(id)),aside=asideSets();
  let m="",act="";
  if(login)m="";
  else if(!pageUid&&(netFail||p.any))m=`${t("ยังไม่ได้เข้าสู่ระบบ")} · ${t("ที่จดตอนนี้ยังไม่ถูกเก็บ")}`;   // whose it is, is not known: signing in starts clean
  else if(lost&&(p.any||off||storeFail.has("draftstash")&&aside))m=`${t("เครื่องเต็ม เก็บไม่ได้")} · ${p.any||aside?t("ยังไม่ได้ส่ง")+" "+(p.any?p.txt:nU(aside,"เซ็ต")):t("ลบของในเครื่องก่อน")}`;
  else if(asks.size&&!netFail){m=`${t("สองเครื่องจดไม่เหมือนกัน")} · ${t("แตะเพื่อเลือก")}`;act="ask"}
  else if(netFail||held){const h=t(off?"ไม่มีเน็ต":"ส่งยังไม่ได้");m=p.n?`${h} · ${t("เก็บในเครื่องแล้ว รอส่ง")} ${p.txt}`:`${off?h:t("ต่อเซิร์ฟเวอร์ไม่ได้")} · ${t("ใช้ต่อได้")}`}
  if(p.any&&(netFail||held||asks.size))wasWaiting=true;
  if(row)row.textContent=p.any?`${t("รอส่ง")} ${p.txt}`:off?t("ไม่มีเน็ต"):!loaded?t(netFail?"ต่อเซิร์ฟเวอร์ไม่ได้":"กำลังซิงก์"):netFail?t("ต่อเซิร์ฟเวอร์ไม่ได้"):aside?`${t("ยังไม่ได้กดจบ")} ${nU(aside,"เซ็ต")}`:t("ส่งครบแล้ว");   // sets put aside for another day are on this phone only
  if(wasWaiting&&!p.any&&loaded&&!netFail){wasWaiting=false;if(nowMs()>sayEnd)toast(t("ส่งครบแล้ว")+" ✓")}
  lineOn=!!m;drawLine(m,act)}
// it sits in the page above every screen, so showing it moves what is below: never under a finger, and a scrolled page stays where it is
let lineNext=null,lineT=null;
function drawLine(m,act){lineNext={m,act};if(lineT)return;const go=()=>{lineT=null;let e=document.getElementById("net-line");const {m,act}=lineNext,shown=!!e&&!e.hidden;
    if(shown!==!!m&&!fingerIdle()){lineT=setTimeout(go,150);return}
    if(!e){if(!m)return;e=document.createElement("div");e.id="net-line";e.className="net-line";e.hidden=true;e.setAttribute("role","status");document.getElementById("v-home").before(e);e.addEventListener("click",()=>{const id=[...asks.keys()][0];if(e.dataset.act==="ask"&&id)askPick(id)})}
    if(e.dataset.m===m&&shown===!!m)return;e.dataset.m=m;e.dataset.act=act;e.innerHTML=m?(act?`<button type="button"><i aria-hidden="true"></i>${esc(m)}</button>`:`<span><i aria-hidden="true"></i>${esc(m)}</span>`):"";
    if(shown!==!!m){const w=appScroll(),y=w.scrollTop,h=w.scrollHeight;e.hidden=!m;if(y>0)w.scrollTop=y+(w.scrollHeight-h)}};go()}
Object.assign(PL,{"รายการ":["item","items"]});
Object.assign(EN,{"อีกเครื่องแก้ workout นี้ไว้ เลยยังไม่ลบ":"Kept: this workout was changed on your other phone","อีกเครื่องลบ workout นี้ แต่เครื่องนี้แก้ไว้ เลยเก็บไว้":"Deleted on your other phone, but changed on this one: kept","สองเครื่องจดไม่เหมือนกัน":"Your two phones differ","แตะเพื่อเลือก":"tap to choose","ท่าอื่นรวมให้แล้ว เหลือ":"The rest is combined. Left:","ท่าเดียว":"only","อีกเครื่อง":"Other phone","เครื่องนี้":"This phone","ที่บันทึกไว้แล้ว":"Already saved","ที่ค้างในเครื่องนี้":"Unfinished on this phone","ใช้ชุดนี้":"Use this one","รวมแล้ว ✓":"Combined ✓",
  "เครื่องเต็ม เก็บไม่ได้":"Phone storage is full, not kept","ยังไม่ได้ส่ง":"Not sent:","ลบของในเครื่องก่อน":"free some space first","ไม่มีเน็ต":"No internet","ส่งยังไม่ได้":"Not sent yet","เก็บในเครื่องแล้ว รอส่ง":"saved here, to send:","ต่อเซิร์ฟเวอร์ไม่ได้":"Can't reach the server","ใช้ต่อได้":"you can keep going","รอส่ง":"Waiting to send:","กำลังซิงก์":"Syncing","ยังไม่ได้เข้าสู่ระบบ":"Not signed in","ที่จดตอนนี้ยังไม่ถูกเก็บ":"what you log now is not kept","ยังไม่ได้กดจบ":"Not finished yet:","ส่งครบแล้ว":"All sent"});
