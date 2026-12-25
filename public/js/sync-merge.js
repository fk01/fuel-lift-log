// sync-merge.js — how two copies of the same data are put together: pure functions, no page, no storage (tests/sync-merge.cjs).
// Classic script: shares globals with the other files in /js (must load before sync.js).
// b = the copy both sides started from (undefined = never seen), l = this phone, s = the server.
// Rule everywhere: only one side changed → that side. Both changed → the smallest part that can be told apart, never a whole document.
const SM=(()=>{
  // one text per meaning: key order, null, {} and [] make no difference (looking at a screen adds empty lists); off = "not ticked" is the same as absent
  function canon(v,off){const f=x=>{if(x===undefined||x===null||off&&x===false)return undefined;if(typeof x!=="object")return x;
      if(Array.isArray(x))return x.length?x.map(y=>{const z=f(y);return z===undefined?null:z}):undefined;
      const o={};let n=0;Object.keys(x).sort().forEach(k=>{const z=f(x[k]);if(z!==undefined){o[k]=z;n++}});return n?o:undefined};
    const r=f(v);return r===undefined?"":JSON.stringify(r)}
  const same=(a,b,off)=>a===b||canon(a,off)===canon(b,off);
  const obj=x=>x&&typeof x==="object"&&!Array.isArray(x)?x:{},arr=x=>Array.isArray(x)?x:[];
  const mine=(b,l)=>l;   // the last one to arrive wins
  function m3(b,l,s,both,off){return same(l,s,off)?l:same(l,b,off)?s:same(s,b,off)?l:both(b,l,s)}
  // order of keys: this phone's when it moved something, else the server's; what only one side has goes last
  function order(b,l,s){const com=(x,y)=>x.filter(k=>y.includes(k)).join("\n"),first=com(l,b)!==com(b,l)?l:s,other=first===l?s:l;return[...first,...other.filter(k=>!first.includes(k))]}
  function mapM(b,l,s,both=mine,off){b=obj(b);l=obj(l);s=obj(s);const o={};
    order(Object.keys(b),Object.keys(l),Object.keys(s)).forEach(k=>{const v=m3(b[k],l[k],s[k],both,off);if(v!==undefined)o[k]=v});return o}
  // a list of things that carry an id (or a date)
  function listM(b,l,s,key,both=mine){const m=x=>Object.fromEntries(arr(x).filter(y=>y&&y[key]!=null).map(y=>["k"+y[key],y]));return Object.values(mapM(m(b),m(l),m(s),both))}
  const setKey=r=>canon(r);
  // every set of `few` is also in `many`
  function within(few,many){const m=arr(many).map(setKey);return arr(few).every(r=>{const i=m.indexOf(setKey(r));if(i<0)return false;m.splice(i,1);return true})}
  const text=(b,l,s)=>!l?s:!s?l:String(l).includes(s)?l:String(s).includes(l)?s:`${s} / ${l}`;   // two notes: keep both

  /* a food day: meal by meal, entry by entry. A meal ticked on either side counts as eaten */
  function food(b,l,s){const B=obj(b),L=obj(l),S=obj(s),o={};
    new Set([...Object.keys(S),...Object.keys(L)]).forEach(k=>{
      const v=k==="done"?mapM(B.done,L.done,S.done,(b,l,s)=>l||s,true)
        :k==="tgDone"?mapM(B.tgDone,L.tgDone,S.tgDone,(b,l,s)=>Math.max(+l||0,+s||0))
        :k==="items"?mapM(B.items,L.items,S.items,(b,l,s)=>[...new Set([...arr(s),...arr(l)])])
        :k==="swap"?mapM(B.swap,L.swap,S.swap)
        :k==="log"?listM(B.log,L.log,S.log,"id")
        :k==="tags"?mapM(B.tags,L.tags,S.tags,(b,l,s)=>l&&s&&typeof l==="object"&&typeof s==="object"?mapM(b,l,s):l,true)
        :m3(B[k],L[k],S[k],mine);
      if(v!==undefined)o[k]=v});return o}

  /* a workout: exercise by exercise. clash = exercises both sides wrote differently: only the person can tell which is right (l's sets stay in v until then) */
  function log(b,l,s){const B=obj(b),clash=[],o={},skip=["ex","names","memo","note"];
    new Set([...Object.keys(obj(s)),...Object.keys(obj(l))]).forEach(k=>{if(skip.includes(k))return;const v=m3(B[k],l[k],s[k],mine);if(v!==undefined)o[k]=v});
    const bx=obj(B.ex),lx=obj(l.ex),sx=obj(s.ex);o.ex={};
    order(Object.keys(bx),Object.keys(lx),Object.keys(sx)).forEach(id=>{
      const v=m3(bx[id],lx[id],sx[id],(b,l,s)=>{if(!arr(l).length)return s;if(!arr(s).length)return l;
        if(!arr(b).length){if(within(l,s))return s;if(within(s,l))return l}   // written on two phones, one of them has everything the other has
        clash.push(id);return l});
      if(arr(v).length)o.ex[id]=v});
    const names=mapM(B.names,l.names,s.names),memo=mapM(B.memo,l.memo,s.memo,text),note=m3(B.note,l.note,s.note,text);
    if(Object.keys(names).length||l.names||s.names)o.names=names;if(Object.keys(memo).length)o.memo=memo;if(note)o.note=note;
    return{v:o,clash}}

  /* the running workout. has(d) = the saved workouts already hold every set of d (it was finished on the other phone) */
  const okRows=r=>arr(r).filter(x=>x&&(x.ok||x.live&&x.live.R&&x.live.R.length));
  const work=d=>Object.values(obj(obj(d).ex)).some(r=>okRows(r).length>0);
  const which=d=>[d.prog,d.day,d.fromHist?1:0,d.historyVersion||""].join("|");
  const offKey=d=>[d.prog,d.day,d.t0||d.started||0].join("|");   // which workout was thrown away ("off" in the drafts that come after it: the last few)
  const rec=d=>{const {idx,...r}=obj(d);return r};
  // what the person recorded: ticked sets, memos and the note. Showing a workout adds empty rows: not something recorded
  const said=x=>String(x??"").trim()||undefined;
  const done=d=>{d=obj(d);return{ex:Object.fromEntries(Object.entries(obj(d.ex)).map(([k,r])=>[k,okRows(r)])),memo:Object.fromEntries(Object.entries(obj(d.memo)).map(([k,v])=>[k,said(v)])),note:said(d.note)}}
  // what either phone threw away stays known (never the workout that is kept itself: that one was brought back by an undo)
  function draft(b,l,s,has){const m=running(b,l,s,has),d=obj(m.v),was=arr(d.off),S=obj(s),on=work(S)&&!arr(S.off).includes(offKey(S))&&!same(done(S),done(b))?offKey(S):"",   // the other phone went on with it after it was thrown away here: no longer thrown away
      off=[...new Set([...arr(S.off),...arr(obj(l).off)])].filter(k=>k!==on&&!(work(d)&&k===offKey(d))).slice(-10);
    return was.length===off.length&&off.every(k=>was.includes(k))?m:{...m,v:{...d,off}}}
  function running(b,l,s,has=()=>false){l=obj(l);s=obj(s);const none={v:l,clash:[]};
    // nothing recorded since the last look, there (→ this phone's) or here (idle): which exercise is on screen does not count
    if(same(l,s)||same(rec(s),rec(b)))return none;
    const idle=same(rec(l),rec(b)),still=same(done(l),done(b));
    if(still&&work(l)&&arr(s.off).includes(offKey(l)))return{v:s,clash:[]};   // thrown away there, whatever was started instead
    if(!work(s)){if(!work(l))return{v:same(l,b)||!l.prog?s:l,clash:[]};
      // sets here, none there. "None" also comes from a phone that only looked at another day, so work goes only when it is saved, was thrown away there (off), or its sets were unticked one by one
      const undone=which(l)===which(s)&&Object.keys(obj(s.ex)).length>0;return{v:has(l)||still&&undone?s:l,clash:[]}}
    if(has(s)&&!same(l,b))return none;
    if(!work(l))return{v:has(s)?l:s,clash:[]};
    if(which(l)!==which(s))return{v:has(l)?s:l,clash:[]};   // two different workouts: this phone goes on with its own, the other phone has the other one
    if(idle)return{v:s,clash:[]};
    const clash=[],ex=mapM(obj(b).ex,l.ex,s.ex,(b,l,s)=>{return within(okRows(s),okRows(l))?l:within(okRows(l),okRows(s))?s:(clash.push(1),l)});
    const ids=clash.length?Object.keys(ex).filter(id=>{const L=okRows(obj(l.ex)[id]),S=okRows(obj(s.ex)[id]);return !same(obj(l.ex)[id],obj(b&&b.ex)[id])&&!same(obj(s.ex)[id],obj(b&&b.ex)[id])&&!within(L,S)&&!within(S,L)}):[];
    b=obj(b);const o={...mapM(b,l,s),ex},memo=mapM(b.memo,l.memo,s.memo,text),L=obj(l.swap),S=obj(s.swap);
    // added and replaced exercises: one by one like the sets, or Finish would not find the other phone's
    if(l.extra||s.extra)o.extra=listM(b.extra,l.extra,s.extra,"id");if(l.memo||s.memo)o.memo=memo;if(L.prog&&L.prog===S.prog)o.swap={...L,map:mapM(obj(b.swap).map,L.map,S.map)};if(l.did||s.did)o.did={...obj(s.did),...obj(l.did)};
    return{v:o,clash:ids}}

  /* settings: part by part. A part one side does not send means "nothing to say about it", not "deleted" */
  function settings(b,l,s,has){b=obj(b);const L={...obj(l)},S={...obj(s)};
    ["restCfg","draft","progs","locs","lib","progsRev","unit","scheme","lang","mealplan","rech","profile","sched"].forEach(k=>{if(S[k]==null)S[k]=b[k];if(L[k]==null)L[k]=b[k]===undefined?S[k]:b[k]});
    const lNew=(+L.progsRev||0)>=(+S.progsRev||0),newer=(b,l,s)=>lNew?(l===undefined?s:l):(s===undefined?l:s);   // same program on both: the one edited last, as before; deleted on one and edited on the other: kept
    const plans=(k,key)=>(b,l,s)=>!l||!s||typeof l!=="object"||typeof s!=="object"?l:{...l,[k]:listM(obj(b)[k],l[k],s[k],key)};
    const d=draft(b.draft,L.draft,S.draft,has),o={
      restCfg:mapM(b.restCfg,L.restCfg,S.restCfg),draft:d.v,progs:mapM(b.progs,L.progs,S.progs,newer),locs:listM(b.locs,L.locs,S.locs,"id",newer),lib:listM(b.lib,L.lib,S.lib,"id",newer),
      progsRev:Math.max(+L.progsRev||0,+S.progsRev||0),unit:m3(b.unit,L.unit,S.unit,mine),scheme:Math.max(+L.scheme||0,+S.scheme||0),lang:m3(b.lang,L.lang,S.lang,mine),
      mealplan:m3(b.mealplan,L.mealplan,S.mealplan,plans("saved","id")),rech:mapM(b.rech,L.rech,S.rech),profile:m3(b.profile,L.profile,S.profile,mine),sched:m3(b.sched,L.sched,S.sched,plans("plans","id"))};
    Object.keys(o).forEach(k=>{if(o[k]===undefined)delete o[k]});return{v:o,clash:d.clash}}

  const kind=id=>id==="settings"||id==="body"?id:id.startsWith("f-")?"food":"log";
  // the document `id` out of three copies → {v, clash}
  function doc(id,b,l,s,has){const k=kind(id);if(k==="settings")return settings(b,l,s,has);if(k==="log")return log(b,l,s);
    if(k==="body")return{v:{list:listM(obj(b).list,obj(l).list,obj(s).list,"d",(b,l,s)=>!l?s:!s?l:mapM(b,l,s))},clash:[]};return{v:food(b,l,s),clash:[]}}
  // first start after this file came: nobody noted what the server had. `was` = this phone's copy at that moment: the server's wins as it always did,
  // plus what only this phone has; what was done since then is a change like any other
  function first(id,was,l,s,has){const k=kind(id);if(k==="settings")return settings({...obj(was),draft:undefined},l,s,has);   // the running workout may never have reached the server: nothing is known about it
    const u=was===undefined?s:k==="log"?(m=>{m.clash.forEach(x=>m.v.ex[x]=s.ex[x]);return{...m.v,...Object.fromEntries(Object.entries(s).filter(([q])=>!["ex","names","memo"].includes(q)))}})(log(undefined,was,s))
      :k==="body"?{list:listM([],was.list,s.list,"d",(b,l,s)=>s)}:{...was,...s,done:{...obj(was.done),...obj(s.done)},...(was.swap||s.swap?{swap:{...obj(was.swap),...obj(s.swap)}}:{}),log:listM([],was.log,s.log,"id",(b,l,s)=>s)};
    return was===undefined?doc(id,undefined,l,s,has):doc(id,was,l,u,has)}
  // same document? (a program list also has an order that means something)
  const key=(id,v)=>v===undefined?"":v&&v._s!==undefined?key(id,(({_s,...r})=>r)(v)):   // _s = which save it was (sync.js), not content
    canon(v,kind(id)==="food")+(id==="settings"?"\n"+Object.keys(obj(v.progs)).join():"");
  // how much of l the server does not have: {sets, items}, for "2 sets waiting"
  function count(id,b,l){const k=kind(id),miss=(few,many)=>{const m=arr(many).map(setKey);return arr(few).filter(r=>{const i=m.indexOf(setKey(r));if(i<0)return true;m.splice(i,1);return false}).length};
    const byEx=(B,L)=>{let n=0;new Set([...Object.keys(obj(B)),...Object.keys(obj(L))]).forEach(id=>{const a=miss(obj(L)[id],obj(B)[id]);n+=a||miss(obj(B)[id],obj(L)[id])});return n};
    const keys=(B,L,off)=>[...new Set([...Object.keys(obj(B)),...Object.keys(obj(L))])].filter(q=>!same(obj(B)[q],obj(L)[q],off)).length;
    if(key(id,b)===key(id,l))return{sets:0,items:0};
    if(k==="log"){const n=byEx(obj(b).ex,obj(l).ex);return n?{sets:n,items:0}:{sets:0,items:1}}
    if(k==="body"){const m=x=>Object.fromEntries(arr(obj(x).list).map(r=>["k"+r.d,r]));return{sets:0,items:keys(m(b),m(l))||1}}
    if(k==="food"){const B=obj(b),L=obj(l),g=x=>Object.fromEntries(arr(x.log).map(r=>["k"+r.id,r]));return{sets:0,items:keys(B.done,L.done,true)+keys(B.tags,L.tags,true)+keys(g(B),g(L))||1}}
    const B=obj(b),L=obj(l),rows=d=>Object.fromEntries(Object.entries(obj(obj(d).ex)).map(([q,r])=>[q,okRows(r)])),lr=rows(L.draft),br=rows(B.draft);
    let sets=0;new Set([...Object.keys(lr),...(which(obj(L.draft))===which(obj(B.draft))?Object.keys(br):[])]).forEach(q=>{sets+=miss(lr[q],br[q])||miss(br[q],lr[q])});
    const parts=["restCfg","progs","locs","lib","unit","lang","mealplan","rech","profile","sched"].filter(q=>L[q]!==undefined&&!same(B[q],L[q])||q==="progs"&&Object.keys(obj(B.progs)).join()!==Object.keys(obj(L.progs)).join());
    const items=(parts.some(q=>["progs","locs","lib"].includes(q))?1:0)+parts.filter(q=>!["progs","locs","lib"].includes(q)).length;
    return{sets,items}}   // 0 + 0 = only the open workout's typing changed: sent like the rest, nothing worth a number
  return{canon,same,doc,first,key,count,kind,within,work,okRows,offKey,done}})();
if(typeof module!=="undefined"&&module.exports)module.exports=SM;
