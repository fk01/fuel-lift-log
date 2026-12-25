// home.js — "วันนี้": one screen answering the three morning questions; each card leads to its tab.
// Classic script: shares globals with the other files in /js (load order is set in index.html).
// "Details" on the body card shows/hides the muscle map; remembered per device
// chosen place per program name when the same program is planned at several places
const homePick={};
let homeSeg="plan";   // Today: "today's plan" | "this week"
let mealsOpen=false,planOpen=false;   // Today shows the next + ticked meals; the rest fold behind "+N"
function renderHome(){const box=document.getElementById("v-home");if(!box)return;
  const R=recPct(),st=m=>recState(R[m]),ready=REC_ORDER.filter(m=>[0,3,4].includes(st(m))),fresh=REC_ORDER.filter(m=>st(m)===1);
  const bw=(typeof BODY!=="undefined"&&BODY.length)?BODY.slice().sort((a,b)=>a.d.localeCompare(b.d)).slice(-1)[0]:null;
  const meals=mealList(),d=food[DAY]||{done:{}},x=logSum(DAY);let k=x.k,p=x.p;meals.forEach(m=>{if((d.done||{})[m.id]){k+=m.k;p+=m.p}});
  const nx=meals.find(m=>!(d.done||{})[m.id]&&m.k>0);   // 0-kcal items (vitamins) never block "all done"
  const ks=planList(),[dn,n]=planStat(),plc=q=>{const P=PROGS[q],L=locById(locOf(P)==="*"?P.lastLoc:locOf(P));return L?` · ${t(L.name)}`:""};
  let sug=null;try{sug=recSuggest()}catch(e){}
  const hasHist=REC_ORDER.some(m=>R[m]);
  const restDay=dayMode()==="rest";
  const uks=ks.slice();   // one row per plan item, same as the Train tab (Push B @Gym and Push B @Condo are two rows)
  // one weights session a day: once any lift is logged, other planned lifts are skipped (a taken swap counts); cardio counts on its own
  const wDone=ks.some(q=>!isCardio(PROGS[q])&&planItemDone(q)),doneQ=q=>!!planItemDone(q);   /* each plan item counts on its own, same as Train */
  const udn=uks.filter(q=>doneQ(q)).length,un=uks.length;
  const sib=q=>q&&PROGS[q]?[q]:[],pick=q=>{if(!q||!PROGS[q])return q;const c=sib(q),w=homePick[PROGS[q].name];return c.includes(w)?w:q};   // q may be undefined: empty plan / rest day
  const tiredOf=q=>{try{return [...new Set(PROGS[q].ex.flatMap(e=>musOf(exOf(e.id))[0]))].filter(m=>st(m)===1)}catch(e){return []}};   /* the planned lift with the fewest recovering muscles leads */
  const allDone=un>0&&udn===un,pk=pick(ks.filter(q=>!doneQ(q)&&!isCardio(PROGS[q])).sort((a,b)=>tiredOf(a).length-tiredOf(b).length)[0]||ks.find(q=>!doneQ(q))||ks[0]),more=uks.length-1;
  const locOfK=q=>{const P=PROGS[q];return locById(locOf(P)==="*"?P.lastLoc:locOf(P))};
  const fitMs=q=>{try{return [...new Set(PROGS[q].ex.flatMap(e=>musOf(exOf(e.id))[0]))].filter(m=>[0,3,4].includes(st(m))).slice(0,2)}catch(e){return []}};
  // where: one inline place tag per item; a picker only when the same program is planned at places that really differ
  const placeKeys=q=>{if(!q||!PROGS[q]||isCardio(PROGS[q]))return [];const c=ks.includes(q)?sib(q):[q],seen=new Set();return c.filter(z=>{const L=locOfK(z),id=L?L.id:"";if(seen.has(id))return false;seen.add(id);return true})};
  const multiLoc=q=>placeKeys(q).length>1;
  const where=q=>{const c=placeKeys(q);if(!c.length)return "";
    if(c.length>1){const cur=pick(q);return `<span class="hq-locs" role="group" aria-label="${t("ที่ไหน")}">${c.map(z=>{const L=locOfK(z),on=z===cur||(!c.includes(cur)&&z===c[0]);return `<button class="hq-loc${on?" on":""}" data-pick="${esc(z)}" aria-pressed="${on}">${esc((L&&L.icon)||"📍")} ${esc(L?t(L.name):t("ที่ไหนก็ได้"))}</button>`}).join("")}</span>`}
    const L=locOfK(c[0]);return L?` <span class="loc-chip loc-tag">${esc(L.icon||"📍")} ${esc(t(L.name||""))}</span>`:""};
  // planned program hits muscles still recovering? say so, and offer the rested pick
  let tired=[];try{if(pk&&!restDay&&!udn&&!isCardio(PROGS[pk]))tired=[...new Set(PROGS[pk].ex.flatMap(e=>musOf(exOf(e.id))[0]))].filter(m=>st(m)===1)}catch(e){}
  const swap=tired.length&&sug&&sug[0]!==pk&&PROGS[sug[0]]&&!ks.some(z=>PROGS[z].name===PROGS[sug[0]].name)?sug[0]:null;   /* never suggest something already in today's plan */
  const isOver=(v,g,ok)=>!ok&&g&&(feat("safe")&&g===K_GOAL?kOver(v,DAY):v>g*1.1),bar=(v,g,ok)=>(isOver(v,g,ok)?` <b class="hq-over">${t("เกินเป้า")}</b>`:"")+`<span class="hq-bar"><i${isOver(v,g,ok)?' class="over"':""} style="width:${g?Math.min(100,Math.round(v/g*100)):0}%"></i></span>`;
  const nm=q=>esc(PROGS[q].name);
  // beginner preview: how many exercises + main muscles
  const pv=q=>{try{const P=PROGS[q];if(isCardio(P))return "";const ms=[...new Set(P.ex.flatMap(e=>musOf(exOf(e.id))[0]))].slice(0,3).map(m=>t(MUS_NAME[m]));return `${P.ex.length} ${t("ท่า")} · ~${estMin(P)} ${t("นาที")}`}catch(e){return ""}};
  const gymAns=restDay?t("พักวันนี้"):(!allDone&&uks.length>=1)?(uks.length>1?`${uks.length} ${t("รายการวันนี้_")}`.replace("_",""):""):allDone?`✓ ${DAY===TODAY?t("เสร็จแล้ววันนี้"):t("เสร็จแล้ว_วัน").replace(/_วัน$/,"")} <small class="hq-more">${uks.filter(q=>planItemDone(q)).map(nm).join(", ")}</small>`:swap?`${nm(swap)} <small class="hq-more">${t("แนะนำแทน")} ${nm(pk)}</small>`:pk?nm(pk)+(uks.some(q=>PROGS[q].name!==PROGS[pk].name&&!doneQ(q))?` <small class="hq-more">+ ${uks.filter(q=>q!==pk&&!doneQ(q)).map(nm).join(", ")}</small>`:""):sug?`${t("แนะนำ")}: ${esc(PROGS[sug[0]].name)}`:t("ยังไม่ได้วางแผน");
  const gymSub=restDay?t("ให้ร่างกายฟื้นตัว"):allDone?(!teen()&&p<P_TARGET?`${t("ต่อไป")}: ${t("โปรตีนเหลือ")} <span class="hq-num">${P_TARGET-p}</span> g`:""):udn?`${t("ทำเสร็จ")} <span class="hq-num">${udn-uks.filter(q=>!planItemDone(q)&&doneQ(q)).length}</span> ${t("จาก")} <span class="hq-num">${un}</span> ${t("รายการวันนี้")}${uks.filter(q=>!planItemDone(q)&&doneQ(q)).length?` · ${t("ข้าม_").replace(/_$/,"")} ${uks.filter(q=>!planItemDone(q)&&doneQ(q)).length}`:""}${bar(udn,un)}`:pk?"":hasHist?t("เลือกโปรแกรมที่กล้ามพร้อม"):t("ยังไม่ได้เล่น — เริ่มโปรแกรมแรก");
  const multi=!restDay&&!allDone&&uks.length>=1;
  const rowOf=q=>{const done=doneQ(q),isPk=q===pk,sw=isPk&&swap;
    const P0=PROGS[sw?swap:q],card=isCardio(P0);let thumb="";try{if(!card){const [pp,ss]=musUnion(P0.ex.map(e=>exOf(e.id)));thumb=bodySVG([...pp],[...ss],52)}}catch(e){}
    return `<div class="hq-pi${done?" done":""}${isPk?" lead":""}"><span class="hq-th" aria-hidden="true">${card?licon("run"):thumb}</span><span class="hq-pt"><span class="hq-chip">${card?t("คาร์ดิโอ"):t("เวท")}</span><b class="hq-pn">${done?"✓ ":""}${sw?nm(swap):nm(q)}${multiLoc(sw?swap:q)?"":where(sw?swap:q)}${sw?` <small class="hq-more">${t("แทน_s")} ${nm(q)}</small>`:""}</b><small class="hq-s">${pv(sw?swap:q)?`<span class="hq-pvt">${pv(sw?swap:q)}</span><button class="hq-pvb pl-det" data-prev="${esc(sw?swap:q)}">${t("ดูรายละเอียด")} ›</button>`:(isCardio(PROGS[q])?t("คาร์ดิโอ"):"")}</small>${multiLoc(sw?swap:q)&&!done?where(sw?swap:q):""}</span>`+
      (done?"":(typeof inProg==="function"&&inProg(q))?`<button class="btn primary sm hq-ps" data-resume>${t("กลับไปเล่น")}</button>`:isPk&&!(typeof inProg==="function"&&uks.some(inProg))?`<button class="btn primary sm hq-ps" data-start="${esc(sw?swap:pick(q))}">${t("เริ่ม")}</button>`:`<button class="hq-pgo" data-prev="${esc(q)}" aria-label="${t("ดู")} ${esc(PROGS[q].name)}">›</button>`)+`</div>`};
  const gymBtn=restDay?"":pk?`${t("เริ่ม")} ${esc(PROGS[pk].name)}`:sug&&PROGS[sug[0]]?`${t("เริ่ม")} ${esc(PROGS[sug[0]].name)}`:t("วางแผนวันนี้");
  const late=nx&&DAY===TODAY&&(()=>{const [h,mi]=String(nx.time).split(":").map(Number);const n0=new Date();return n0.getHours()*60+n0.getMinutes()-(h*60+(mi||0))>120})();
  const foodAns=DAY!==TODAY?`${t("ติ๊กแล้ว")} ${meals.filter(m=>(d.done||{})[m.id]).length}/${meals.length} ${t("มื้อ_n").replace(/_n$/,"")}`:nx?`${late?t("ยังไม่ติ๊ก"):t("มื้อถัดไป")} ${esc(t(nx.time))} ${esc(t(nx.name))}`:t("ครบทุกมื้อแล้ว");
  // body weight: latest, change vs ~a week ago, one-tap weigh-in when today has none
  const BL=bodyRows().slice().sort((x,y)=>x.d.localeCompare(y.d)),bwL=BODY.filter(x=>x.kg>0).sort((x,y)=>x.d.localeCompare(y.d)).slice(-1)[0];
  const stat=(k,lbl,u)=>{const L=BL.filter(x=>x[k]>0),z=L.slice(-1)[0];if(!z)return `<span class="hq-st"><small>${t(lbl)}</small><b>–</b></span>`;
    const w=L.filter(x=>(ds2d(z.d)-ds2d(x.d))/864e5>=6).slice(-1)[0],dl=w?Math.round((z[k]-w[k])*10)/10:null;
    return `<span class="hq-st"><small>${t(lbl)}</small><b><span class="hq-num">${z[k]}</span> ${u}</b>${dl!==null?`<i>${dl>0?"+":""}${dl} ${k==="fat"?t("จุด"):u} · 7 ${t("วัน")}</i>`:""}</span>`};
  const bwRow=!BL.length?`<button class="hq-l hq-first" data-weigh>${t("ยังไม่ได้บันทึก — ชั่งครั้งแรกเพื่อดูความเปลี่ยนแปลง")} ›</button>`:`<span class="hq-bw">${stat("kg","น้ำหนักตัว","kg")}${stat("mm","มวลกล้ามเนื้อ","kg")}${stat("fat","ไขมัน","%")}${(()=>{const h=+((typeof PROFILE!=="undefined"&&PROFILE&&PROFILE.h)||0),z=BL.filter(x=>x.kg>0).slice(-1)[0];if(!h||!z)return `<span class="hq-st"><small>BMI</small><b>–</b></span>`;const b=bmiOf(z.kg,h),q=bmiZ(b);return `<span class="hq-st"><small>BMI</small><b><span class="hq-num" style="color:${q[3]}">${b.toFixed(1)}</span></b><i style="color:${q[3]}">${t(q[2])}</i></span>`})()}</span>`;
  const recSum=!hasHist?t("ยังไม่มีประวัติ — เล่นครั้งแรกแล้วจะเห็นว่ากล้ามส่วนไหนพร้อม")
    :[[REC_ORDER.filter(m=>[0,3,4].includes(st(m))).length,"พร้อมเล่น",1],[REC_ORDER.filter(m=>[1,2].includes(st(m))).length,"กำลังฟื้น"]].filter(x=>x[0]).map(([c,l])=>`<b class="hq-num">${c}</b> ${t(l).replace(/_$/,"")}`).join(" · ")+(()=>{const nm0=REC_ORDER.filter(m=>[1,2].includes(st(m))&&R[m].ready>Date.now()).sort((x,y)=>R[x].ready-R[y].ready)[0];return nm0?` · ${t(MUS_NAME[nm0])} ${t("พร้อมใน")} ~${Math.max(1,Math.round((R[nm0].ready-Date.now())/36e5))} ${t("ชม.")}`:""})();
  {const rw=document.getElementById("rec-wrap");if(rw&&box.contains(rw))document.body.appendChild(rw);const rc=document.getElementById("rec-cfg");if(rc&&box.contains(rc)&&rw)rw.appendChild(rc)}   // park it: innerHTML below would destroy it
  box.innerHTML=`<div class="date">${thDate(DAY,{weekday:"long",day:"numeric",month:"short"})}</div><div class="card hq-calc" id="home-cal"></div>
    <section class="hq-card hq-main"><span class="hq-h"><span class="hq-q">${licon("dumbbell")} ${t("วันนี้ออกกำลังยังไง")}</span><button class="hq-l" data-go="gym">${t("ดูแผน_ฝึก").replace(/_ฝึก$/,"")} ›</button></span>
      ${gymAns?`<b class="hq-a">${gymAns}</b>`:""}${!restDay&&!allDone&&!uks.length&&(swap||pk)&&pv(swap||pk)?`<small class="hq-s hq-pv"><button class="hq-pvb" data-prev="${esc(swap||pk)}">${pv(swap||pk)} ›</button>${multiLoc(swap||pk)?"":where(swap||pk)}</small>${multiLoc(swap||pk)?where(swap||pk):""}`:""}${gymSub&&!tired.length?`<small class="hq-s">${gymSub}</small>`:""}
      ${(()=>{if(!hasHist||restDay||allDone||!(swap||pk)||isCardio(PROGS[swap||pk]))return "";const ok=fitMs(swap||pk),ti=tired.slice(0,2).map(m=>t(MUS_NAME[m])).join(", ");
        const msg=swap?`${ti} ${t("ยังฟื้น_s")} — ${t("วันนี้ลอง")} ${nm(swap)} ${t("แทน_e").replace(/_e$/,"")}`:ok.length?`${ok.map(m=>t(MUS_NAME[m])).join(", ")} ${t("พักพอแล้ว เล่นได้เลย")}`:"";
        return msg?`<small class="hq-ready">${licon(swap?"moon":"checkc")}<span>${msg}</span></small>`:""})()}
      ${multi?`<div class="hq-plist">${(()=>{const L=[...uks].sort((a,b)=>(a===pk?-1:b===pk?1:0)||(doneQ(a)-doneQ(b))),sh=L;return sh.map(rowOf).join("")+(false?`<button class="hq-mc hq-more-m hq-morep" data-moreplan aria-expanded="${planOpen}">${planOpen?t("ย่อ"):`+${L.length-3} ${t("รายการ_p")}`}</button>`:"")})()}</div>${swap?`<button class="hq-l hq-alt" data-start="${esc(pk)}">${t("เล่น_d").replace(/_d$/,"")} ${nm(pk)} ${t("อยู่ดี")}</button>`:""}`:allDone?`<button class="hq-l hq-alt" data-go="gym">${DAY===TODAY?t("ดูบันทึกวันนี้"):t("ดูบันทึก_วัน").replace(/_วัน$/,"")} ›</button>`:swap?`<button class="btn primary hq-go" data-start="${esc(swap)}">${t("เริ่ม")} ${esc(PROGS[swap].name)} ›</button><button class="hq-l hq-alt" data-start="${esc(pk)}">${t("เล่น_d").replace(/_d$/,"")} ${nm(pk)} ${t("อยู่ดี")}</button>`
        :gymBtn?`<button class="btn primary hq-go" ${pk?`data-start="${esc(pk)}"`:sug&&PROGS[sug[0]]?`data-start="${esc(sug[0])}"`:'data-go="gym"'}>${gymBtn} ›</button>`
        :restDay?`<button class="btn hq-swap" data-anyway>${t("ออกกำลังอยู่ดี")}</button>`:""}</section>
    <section class="hq-card"><span class="hq-h"><span class="hq-q">${licon("bowl")} ${t("วันนี้กินอะไร")}</span><button class="hq-l" data-go="food">${t("ดูมื้ออาหาร")} ›</button></span>
      <b class="hq-a">${foodAns}</b>${teen()?"":`<span class="hq-prog"><small class="hq-s"><span class="hq-num">${k.toLocaleString()}</span> / ${K_GOAL.toLocaleString()} kcal${bar(k,K_GOAL)}</small><small class="hq-s">${t("โปรตีน")} <span class="hq-num">${p}</span> / ${P_TARGET} g${bar(p,P_TARGET,1)}</small>${(()=>{const dn=(d.done||{}),ms=mealList(),sum=(k,all)=>(all?mealList(true):ms).filter(m=>all||dn[m.id]).reduce((a,m)=>a+(+m[k]||0),0),ct=+(MP&&MP.c)||sum("c",1),ft=+(MP&&MP.f)||sum("f",1),c=sum("c"),f=sum("f");return `<small class="hq-s">${t("คาร์บ")} <span class="hq-num">${c}</span> / ${ct} g${bar(c,ct,1)}</small><small class="hq-s">${t("ไขมัน")} <span class="hq-num">${f}</span> / ${ft} g${bar(f,ft,1)}</small>`})()}</span>`}
      <span class="hq-meals" role="group" aria-label="${t("ติ๊กมื้อที่กินแล้ว")}">${meals.filter(m=>mealsOpen||(d.done||{})[m.id]||(nx&&m.id===nx.id)).map(m=>{const on=!!(d.done||{})[m.id];return `<button class="hq-mc${on?" on":""}${nx&&m.id===nx.id?" next":""}${m.k>0?"":" mini"}" data-meal="${esc(m.id)}" aria-pressed="${on}" aria-label="${esc(t(m.name))}">${on?licon("checkc"):""}<span class="hq-mt"><small>${esc(t(m.time))}</small>${esc(t(m.name).split(/[(/]/)[0].trim())}</span></button>`}).join("")}${(()=>{const hid=meals.filter(m=>!((d.done||{})[m.id]||(nx&&m.id===nx.id))).length;return hid?`<button class="hq-mc hq-more-m" data-moremeals aria-expanded="${mealsOpen}">${mealsOpen?t("ย่อ"):`+${hid} ${t("มื้ออื่น")}`}</button>`:""})()}</span><button class="hq-l hq-other" data-other>+ ${t("กินอย่างอื่น")}</button></section>
    <section class="hq-card hq-body"><span class="hq-h"><span class="hq-q">${licon("body")} ${t("ร่างกายฉันเป็นยังไง")}</span></span>
      <small class="hq-s">${recSum}</small>${bwRow}
      <div class="hq-rec" id="hq-rec"><span class="hq-acts"><button class="btn hq-weigh" data-weigh>+ ${bwL&&bwL.d===DAY?t("แก้บันทึกวันนี้"):t("บันทึกร่างกาย")}</button><span class="hq-cfg-slot"></span></span></div></section>`;
  // looking at another day: say which day, show what happened instead of what to do next
  const past=DAY!==TODAY;
  document.body.classList.toggle("on-home",!box.hidden);
  if(past){const dl=logs.filter(l=>l.date===DAY),cx=ks.filter(q=>isCardio(PROGS[q])&&planItemDone(q)),done=[...new Set(dl.map(l=>PROGS[l.prog]?logName(l):l.prog).concat(cx.map(q=>PROGS[q].name)))];
    const mc=box.querySelector(".hq-main");if(mc)mc.innerHTML=`<span class="hq-h"><span class="hq-q">${licon("dumbbell")} ${t("วันนั้นออกกำลังอะไร")}</span><button class="hq-l" data-go="gym">${t("ดูบันทึก_วัน").replace(/_วัน$/,"")} ›</button></span>
      <b class="hq-a">${done.length?"✓ "+done.map(esc).join(", "):t("ไม่ได้ออกกำลัง")}</b>${!done.length&&ks.length?`<small class="hq-s">${t("แผนวันนั้น")}: ${uks.map(nm).join(", ")}</small>`:""}`;
    const fq=box.querySelectorAll(".hq-card .hq-q")[1];if(fq)fq.innerHTML=`${licon("bowl")} ${t("วันนั้นกินอะไร")}`}
  /* today's plan all done: a celebratory card instead of a plain line */
  if(!past&&allDone&&planList().every(q=>planItemDone(q))){const mc=box.querySelector(".hq-main"),dl=logs.filter(l=>l.date===DAY),sets=dl.reduce((a,l)=>a+Object.values(l.ex||{}).flat().filter(x=>x.ok!==false).length,0),vol=Math.round(dl.reduce((a,l)=>a+Object.values(l.ex||{}).flat().reduce((b,x)=>b+setVol(x),0),0)),
     mins=dl.reduce((a,l)=>a+(l.dur?Math.round(l.dur/60):0),0),names=[...new Set(dl.map(logName).concat(ks.filter(q=>isCardio(PROGS[q])&&planItemDone(q)).map(q=>PROGS[q].name)))];let wk=0;try{wk=weekStreak()}catch(e){}
   if(mc){mc.classList.add("hq-win");mc.innerHTML=`<div class="win-top"><span class="win-badge" aria-hidden="true"><svg viewBox="0 0 48 48" width="34" height="34"><path d="M14 25l7 7 14-15" fill="none" stroke="#2B2D31" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
     <span class="win-t"><small>${t("วันนี้ออกกำลังเสร็จแล้ว")}</small><b>${t("เยี่ยมมาก! ครบตามแผน")}</b><em>${names.map(esc).join(" · ")}</em></span></div>
     <div class="win-stats">${sets?`<span><b>${sets}</b><small>${t("เซ็ต")}</small></span>`:""}${vol?`<span><b>${vol.toLocaleString()}</b><small>kg</small></span>`:""}${mins?`<span><b>${mins}</b><small>${t("นาที")}</small></span>`:""}<span><b>${wk}</b><small>${t("สัปดาห์ติดกัน")}</small></span></div>
     <div class="win-acts"><button class="btn sm" data-go="gym">${t("ดูบันทึกวันนี้")} ›</button></div>`}}
  box.querySelectorAll("[data-weigh]").forEach(w=>w.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();try{renderBody();openBodyLog&&openBodyLog(DAY,true);window._sheetFrom=e.currentTarget;setTimeout(()=>(document.querySelector("#gen-sheet input:not([type=date])")||document.querySelector("#gen-sheet .bst"))?.focus(),50)}catch(err){console.error(err);toast(t("เปิดไม่สำเร็จ"))}}));
  box.querySelectorAll("[data-start]").forEach(b=>b.addEventListener("click",()=>{location.hash="gym";try{startPlanItem(b.dataset.start,true)}catch(e){console.error(e);toast(t("เปิดโปรแกรมไม่สำเร็จ — เลือกจากแท็บออกกำลัง"))}}));
  box.querySelector("[data-anyway]")?.addEventListener("click",()=>{try{setDayMode("train")}catch(e){}location.hash="gym"});
  box.querySelectorAll("[data-pick]").forEach(b=>b.addEventListener("click",()=>{homePick[PROGS[b.dataset.pick].name]=b.dataset.pick;renderHome();box.querySelector(`[data-pick="${b.dataset.pick}"]`)?.focus()}));
  box.querySelector("[data-moreplan]")?.addEventListener("click",()=>{planOpen=!planOpen;renderHome();box.querySelector("[data-moreplan]")?.focus()});
  box.querySelector("[data-moremeals]")?.addEventListener("click",()=>{mealsOpen=!mealsOpen;renderHome();box.querySelector("[data-moremeals]")?.focus()});
  box.querySelector("[data-other]")?.addEventListener("click",()=>{location.hash="food";setTimeout(()=>{try{openFoodLog(null)}catch(e){}},80)});
  box.querySelectorAll("[data-prev]").forEach(b=>b.addEventListener("click",()=>{const P=PROGS[b.dataset.prev];if(!P)return;
    openGen(esc(P.name),`<div class="tl">${P.ex.map((e,i)=>{const x=exOf(e.id),ms=musOf(x)[0].slice(0,2).map(m=>t(MUS_NAME[m])).join(", ");return `<div class="tl-r"><span class="tl-n">${i+1}</span><span class="tl-t"><b>${esc(x.n||e.id)}</b><small>${esc(planTxt(e))}${ms?" · "+ms:""}</small></span></div>`}).join("")}</div>
      <div class="actions sheet-act"><button class="btn" data-gen-close>${t("ปิด")}</button><button class="btn primary" data-pstart style="flex:1">${t("เริ่ม")} ${esc(P.name)} ›</button></div>`,g=>{g.querySelector("[data-pstart]").addEventListener("click",()=>{closeGen();location.hash="gym";try{startPlanItem(b.dataset.prev,true)}catch(e){}})})}));
  box.querySelectorAll(".hq-plist .hq-pi").forEach(r=>r.addEventListener("click",e=>{if(e.target.closest("button"))return;location.hash="gym"}));
  box.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>{location.hash=b.dataset.go}));
  box.querySelectorAll("[data-meal]").forEach(b=>b.addEventListener("click",()=>{if(!food[DAY])food[DAY]={done:{},tags:{}};const dn=food[DAY].done=food[DAY].done||{},id=b.dataset.meal;if(!dn[id]&&window.mealAsk&&window.mealAsk([id]))return;if(dn[id])delete dn[id];else dn[id]=true;save("mealcheck",food);renderHome()}));
  // same week calendar as Eat/Train: picking a day moves every tab to it
  const hc=box.querySelector("#home-cal");
  const wk=(()=>{const a=new Date(DAY+"T12:00:00"),off=(a.getDay()+6)%7;return [...Array(7)].map((_,i)=>{const d=new Date(a);d.setDate(a.getDate()-off+i);return dkey(d)}).filter(ds=>ds<=TODAY)})();
  const trained=wk.filter(ds=>logs.some(l=>l.date===ds)||(typeof cxAny==="function"&&cxAny(ds))).length,fed=wk.filter(dayHit).length;
  let lv="";try{const xp=heroXP(),L=lvOf(xp);lv=` · <b>Lv ${L}</b> ${(lang==="th"?["มือใหม่","สายฟิต","ตัวท็อป","ตำนาน"]:["Rookie","Fit","Beast","Legend"])[tierOf(L)]}`}catch(e){}
  // greeting + round week strip (reference: "Hi, Scott" + ✓ ✕ ◔ day dots) — tap a day = same DAY link as Eat/Train
  const full=(()=>{const a=new Date(DAY+"T12:00:00"),off=(a.getDay()+6)%7;return [...Array(7)].map((_,i)=>{const d=new Date(a);d.setDate(a.getDate()-off+i);return dkey(d)})})();
  const dayState=ds=>{if(ds>TODAY)return "fut";if(logs.some(l=>l.date===ds)||(typeof cxAny==="function"&&cxAny(ds)))return "ok";if(ds<TODAY&&(food[ds]&&Object.keys((food[ds]||{}).done||{}).length))return "part";return ds<TODAY?"miss":"now"};
  const ring=ds=>{const st=dayState(ds),ms=mealList().filter(m=>m.k>0),dn=ms.filter(m=>((food[ds]||{}).done||{})[m.id]).length,pc=ms.length?dn/ms.length:0;
    return st==="ok"?licon("checkc"):st==="miss"?`<span class="hq-rest" aria-hidden="true"></span>`:`${ds===TODAY?`<b class="hq-pc">${Math.round(pc*100)}</b>`:""}<svg viewBox="0 0 36 36" class="hq-arc"><circle cx="18" cy="18" r="15"/><circle cx="18" cy="18" r="15" class="on" style="stroke-dasharray:${Math.round(pc*94)} 94"/></svg>`};
  const nar=ds=>new Date(ds+"T12:00:00").toLocaleDateString(LOC(),{weekday:"narrow"});
  const nameOf=(typeof PROFILE!=="undefined"&&PROFILE&&PROFILE.name)||(typeof ME!=="undefined"&&ME&&ME.name)||"";
  if(hc){const fn=(nameOf||"").trim().split(/\s+/)[0];let wkN=0;try{wkN=weekStreak()}catch(e){}
    hc.innerHTML=`<div class="hq-hello hq-hello2"><span class="hq-hi"><small>${DAY!==TODAY?thDate(DAY,{weekday:"long",day:"numeric",month:"long"}):`${t("สวัสดี")}${fn?" "+esc(fn):""} 👋`}</small><b>${DAY!==TODAY?t("ย้อนดูวันนั้น"):`${t("สร้าง_h")} <i>${t("นิสัยที่ดีขึ้น")}</i>`}</b></span>${DAY!==TODAY?`<button class="btn sm hq-back" data-backtoday>${t("กลับวันนี้")}</button>`:`<button class="hq-flame" data-go="stats" aria-label="${t("สัปดาห์ติดกัน")} ${wkN}"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>${wkN?`<i>${wkN}</i>`:""}</button><span class="hq-av" aria-hidden="true">${esc((nameOf||"W").trim().charAt(0).toUpperCase())}</span>`}</div>
    <div class="hq-mon">${new Date(DAY+"T12:00:00").toLocaleDateString(LOC(),{month:"long",year:"numeric"})}</div>
    <div class="hq-week"><button class="hq-wnav" data-wk="-7" aria-label="${t("สัปดาห์ก่อน")}">‹</button>${full.map(ds=>`<button class="hq-day ${dayState(ds)}${ds===DAY?" sel":""}${ds===TODAY?" today":""}" data-cd="${ds}" ${ds>TODAY?"disabled":""} aria-label="${thDate(ds,{weekday:"long",day:"numeric",month:"short"})}"><small>${new Date(ds+"T12:00:00").getDate()}</small><span class="hq-dot">${ds>TODAY?"":ring(ds)}</span><small>${nar(ds)}</small></button>`).join("")}<button class="hq-wnav" data-wk="7" aria-label="${t("สัปดาห์ถัดไป")}" ${full[6]>=TODAY?"disabled":""}>›</button></div>
    ${DAY===TODAY?(()=>{const wkd=full.filter(ds=>ds<=TODAY&&(logs.some(l=>l.date===ds)||(typeof cxAny==="function"&&cxAny(ds)))).length,goal=(typeof schedGoal==="function"&&schedGoal())||Math.max(1,full.filter(ds=>{try{return planKeys(ds).length>0}catch(e){return false}}).length||4);return `<button class="hq-chal" data-seg="${homeSeg==="week"?"plan":"week"}" aria-pressed="${homeSeg==="week"}"><span class="hc-i"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M7 4h10v4a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="hc-t"><b>${t(homeSeg==="week"?"แผนวันนี้_seg":"ความท้าทายสัปดาห์นี้").replace(/_seg$/,"")}</b><small><span>${t("เล่น_c").replace(/_c$/,"")} ${goal}×/${t("สัปดาห์_c")}</span><span>${wkd}/${goal}</span></small><i class="hc-bar"><i style="width:${Math.min(100,Math.round(wkd/goal*100))}%"></i></i></span><span class="hc-go">${homeSeg==="week"?"‹":"↗"}</span></button>`})():""}`;
    hc.querySelectorAll("[data-cd]").forEach(b=>b.addEventListener("click",()=>{const ds=b.dataset.cd;if(ds===DAY)return;DAY=ds;food[DAY]=food[DAY]||{done:{},tags:{}};dayDraft();renderAll()}));
    hc.querySelectorAll("[data-wk]").forEach(b=>b.addEventListener("click",()=>{const d=new Date(DAY+"T12:00:00");d.setDate(d.getDate()+ +b.dataset.wk);let k=dkey(d);if(k>TODAY)k=TODAY;DAY=k;food[DAY]=food[DAY]||{done:{},tags:{}};dayDraft();renderAll()}));
    hc.querySelectorAll("[data-seg]").forEach(b=>b.addEventListener("click",()=>{homeSeg=b.dataset.seg;renderHome();box.querySelector(`[data-seg="${homeSeg}"]`)?.focus()}));}
  // weekly stats segment
  if(homeSeg==="week"){let L=1,tr=0;try{L=lvOf(heroXP());tr=tierOf(L)}catch(e){}
    const tile=(ic,v,lbl)=>`<div class="hq-tile">${licon(ic)}<b class="hq-num">${v}</b><small>${lbl}</small></div>`;
    const kg=BL.filter(x=>x.kg>0),kz=kg.slice(-1)[0],kw=kz&&kg.filter(x=>(ds2d(kz.d)-ds2d(x.d))/864e5>=6).slice(-1)[0];
    box.querySelectorAll(".hq-card").forEach(c=>c.hidden=true);
    const wkc=document.createElement("section");wkc.className="hq-card hq-weekc";
    wkc.innerHTML=`<div class="hq-tiles">${tile("dumbbell",trained,t("วันที่เล่น"))}${tile("bowl",`${fed}/${wk.length}`,t("วันกินถึงเป้า"))}${tile("body",kw?`${(kz.kg-kw.kg>0?"+":"")+Math.round((kz.kg-kw.kg)*10)/10} kg`:"–",kw?t("น้ำหนักใน 7 วัน"):t("ชั่งน้ำหนักเพื่อดูแนวโน้ม"))}${tile("trophy",`Lv ${L}`,(lang==="th"?["มือใหม่","สายฟิต","ตัวท็อป","ตำนาน"]:["Rookie","Fit","Beast","Legend"])[tr])}</div>
      ${teen()?"":wk.some(ds=>typeof dayKcal==="function"&&dayKcal(ds)>0)?`<div class="hq-kbars">${wk.map(ds=>{const k=typeof dayKcal==="function"?dayKcal(ds):0,h=K_GOAL?Math.min(100,Math.round(k/K_GOAL*100)):0;return `<span class="${kHit(k,ds)?"ok":kOver(k,ds)?"over":""}" title="${k}"><i style="height:${h}%"></i><small>${nar(ds)}</small></span>`}).join("")}</div><small class="hq-s">${t("kcal ต่อวันเทียบเป้า")}</small>`:`<small class="hq-s hq-nokcal">${t("ติ๊กมื้อที่กินแล้ว แล้วกราฟ kcal รายวันจะขึ้นที่นี่")}</small>`}`;
    hc.after(wkc)}
  // full recovery map sits inside the collapsed "How's my body?" row (moved node keeps its handlers)
  const rw=document.getElementById("rec-wrap"),slot=box.querySelector(".hq-rec");{const rc=document.getElementById("rec-cfg"),cs=box.querySelector(".hq-cfg-slot");if(rc&&cs)cs.replaceWith(rc)}if(rw&&slot){slot.appendChild(rw);rw.hidden=false;box.querySelectorAll("[data-i]").forEach(e=>e.textContent=t(e.dataset.i));try{renderRecovery(document.getElementById("rec-body"))}catch(e){console.error(e)}}
  if(slot){let bm=slot.querySelector(".hq-bmi");if(!bm){bm=document.createElement("div");bm.className="hq-bmi"}slot.appendChild(bm);try{bm.innerHTML=bmiHTML()}catch(e){console.error(e);bm.innerHTML=""}}}
Object.assign(EN,{"วัน":"days","ร่างกายฉันเป็นยังไง":"How's my body?","วันนี้กินอะไร":"What do I eat today?","วันนี้ออกกำลังยังไง":"How do I train today?","ส่วน":"areas","กล้ามพร้อมทุกส่วน":"All muscles ready","น้ำหนัก":"Weight","มื้อถัดไป":"Next","ดูแผน":"View meals","ดู":"View","เริ่ม":"Start","วางแผน":"Plan","วางแผนวันนี้":"Plan today","ทำเสร็จ":"Done","พร้อมเล่น":"ready","ดูแผน_ฝึก":"View plan","ยังฟื้น_s":"still recovering","วันนี้ลอง":"try","แทน_s":"instead of","แทน_e":"instead","พักพอแล้ว เล่นได้เลย":"are rested — good to go","อยู่ดี":"anyway","เล่น_d":"Do","ดูมื้ออาหาร":"View meals","รายการ_p":"more","ยังฟื้น":"recovering","พร้อม_r":"ready","น้ำหนักใน 7 วัน":"weight in 7 days","ชั่งน้ำหนักเพื่อดูแนวโน้ม":"log weight to see the trend","ติ๊กมื้อที่กินแล้ว แล้วกราฟ kcal รายวันจะขึ้นที่นี่":"Tick meals and your daily kcal chart shows up here","สัปดาห์ก่อน":"Previous week","สัปดาห์ถัดไป":"Next week","สวัสดี":"Hi","ย้อนดูวันนั้น":"Looking back","แผนวันนี้_seg":"Today's plan","สัปดาห์นี้_seg":"This week","วันที่เล่น":"days trained","วันกินถึงเป้า":"days fed to goal","น้ำหนัก 7 วัน (kg)":"weight, 7 days (kg)","kcal ต่อวันเทียบเป้า":"kcal per day vs goal","เวท":"Weights","วันนั้นออกกำลังอะไร":"Training that day","วันนั้นกินอะไร":"Eating that day","ไม่ได้ออกกำลัง":"No training","แผนวันนั้น":"Planned","กลับวันนี้":"Back to today","สัปดาห์นี้เล่น":"Trained this week","วัน_s":"days","กินถึงเป้า":"ate to goal","ติ๊กแล้ว":"Ticked","มื้อ_n":"meals","มื้ออื่น":"more meals","ย่อ":"Less","กินอย่างอื่น":"Ate something else","เสร็จแล้ว_วัน":"Done","ดูบันทึก_วัน":"See log","พักพอแล้ว":"rested","เหมาะกับวันนี้":"good for today","ต่อไป":"Next","โปรตีนเหลือ":"protein left","ที่ไหนก็ได้":"Anywhere","รายการวันนี้_":"things today","คาร์ดิโอ":"Cardio","ดูรายละเอียด":"View details","ซ่อนรายละเอียด":"Hide details","ข้าม_":"skipped","ยังไม่ติ๊ก":"Not ticked yet","พร้อมใน":"ready in","จุด":"pts","แนะนำแทน":"instead of","ดูบันทึกวันนี้":"See today's log","เปิดไม่สำเร็จ":"Couldn't open","ยังไม่เคยเล่น_":"never trained","ยังไม่ได้บันทึก — ชั่งครั้งแรกเพื่อดูความเปลี่ยนแปลง":"Nothing logged yet — log once to start tracking change","เปิดโปรแกรมไม่สำเร็จ — เลือกจากแท็บออกกำลัง":"Couldn't open the program — pick it in Train","100% = กล้ามพักพอ เล่นหนักได้อีกครั้ง":"100% = rested, ready to train hard again","เกินเป้า":"over target","ดูแผนที่กล้าม":"Muscle map","จาก":"of","รายการวันนี้":"today","กลุ่มกล้าม":"muscle groups","ติ๊กมื้อที่กินแล้ว":"Tick meals eaten","แก้บันทึกวันนี้":"Edit today","บันทึกร่างกาย":"Log body","แนะนำวันนี้":"suggested today","ใน 7 วัน":"in 7 days","ยังไม่ได้บันทึกน้ำหนัก":"No weight logged yet","ชั่งวันนี้":"Weigh in","เล่นตามแผน":"Stick to plan","ออกกำลังอยู่ดี":"Train anyway","ยังฟื้นไม่เต็มที่":"still recovering","แทน":"instead","กินมื้อนี้แล้ว":"Ate this meal","กำลังฟื้น":"recovering","เลือกโปรแกรมที่กล้ามพร้อม":"Pick a program for rested muscles","ยังไม่ได้เล่น — เริ่มโปรแกรมแรก":"No workouts yet — start your first program","ยังไม่มีประวัติ — เล่นครั้งแรกแล้วจะเห็นว่ากล้ามส่วนไหนพร้อม":"No history yet — after your first workout you will see which muscles are ready","ครบทุกมื้อแล้ว":"All meals done","ยังไม่ได้วางแผน":"Nothing planned yet","เสร็จแล้ว":"done","ให้ร่างกายฟื้นตัว":"Let your body recover","กิน":"Eat","ออกกำลัง":"Train","ร่างกาย":"Body","สถิติการฝึก":"Training stats","สถิติสัปดาห์นี้":"This week's stats","โปรแกรม · คลังท่า · สถานที่":"Programs · library · places"});
// bottom of the training tab: weekly stats + setup shortcuts
// #rec-cfg sits after the scripts in index.html — delegate so the button works whenever it exists
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("#rec-cfg");if(!b)return;openRecCfg();window._sheetFrom=b;setTimeout(()=>document.querySelector("#gen-sheet [data-rh], #gen-sheet button")?.focus(),50)});

// any bottom sheet: Escape or a tap on the dimmed backdrop closes it
document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;const g=document.getElementById("gen-sheet");if(g&&!g.hidden)closeGen()});
document.getElementById("gen-sheet")?.addEventListener("click",e=>{if(e.target.id==="gen-sheet")closeGen()});
// return focus to whatever opened a sheet from Today
(()=>{const g=document.getElementById("gen-sheet");if(!g)return;new MutationObserver(()=>{if(g.hidden&&window._sheetFrom){const f=window._sheetFrom;window._sheetFrom=null;if(document.contains(f))f.focus();else document.querySelector("[data-weigh]")?.focus()}}).observe(g,{attributes:true,attributeFilter:["hidden"]})})();
// A running workout belongs to its own day (draft.day). Leaving that day (another day, a history edit) puts it aside; coming
// back to that day brings it back with its sets. Kept on this device too, in case the app is closed in between.
let dayStash=(()=>{const s=load("draftstash",{});return s&&typeof s==="object"&&!Array.isArray(s)?s:{}})();
const stashKeep=()=>{if(Object.keys(dayStash).length)keepLocal("draftstash",dayStash);else{try{localStorage.removeItem("draftstash")}catch(e){}storeFail.delete("draftstash")}};
function stashDraft(){if(!picked||draft.fromHist||!draft.prog||!draft.ex)return false;dayStash[draft.day||TODAY]={draft,cur};stashKeep();draft={prog:cur,...offOf(draft)};picked=false;save("gymdraft",draft);return true}   // one stored copy only: two would come back twice
// the program a workout stands on is there as long as the workout runs: the empty workout's is made here, and one that was deleted meanwhile (on the other phone, or
// here while the workout was put aside) stays on this phone, marked gone: never sent (localSettings), dropped when the workout is over (dropGone). The delete itself stands.
const standsOn=k=>[draft,...Object.values(dayStash).map(s=>s&&s.draft)].find(d=>d&&d.prog===k&&(draftWork(d)||d===draft&&picked));
const stashProg=k=>{if(k==="free"&&!PROGS.free)PROGS.free={name:t("ออกแบบอิสระ"),sub:"",ex:[]};
  if(k&&!PROGS[k]){const d=standsOn(k);if(d)PROGS[k]={name:d.pn||progName(k),sub:"",ex:[],loc:d.loc||curLoc,gone:1}}return !!PROGS[k]};
function dropGone(){Object.keys(PROGS).forEach(k=>{if(PROGS[k]&&PROGS[k].gone&&!standsOn(k))delete PROGS[k]});if(!PROGS[cur]&&!standsOn(cur)&&!TXS.length)cur=nextProg()}
// bring back the workout of the day on screen, unless another one is open or that program is already saved for the day
function restoreDraft(){const s=dayStash[DAY];if(!s||picked||draft.fromHist||!stashProg(s.cur))return;
  // right after opening the app the stored draft is not "picked" yet: it is still the open workout, never write over it
  if(draft.started&&(draft.day||DAY)===DAY)return;
  if(logs.some(l=>l.date===DAY&&l.prog===s.draft.prog)){if(!stashSafe(DAY))return;delete dayStash[DAY];stashKeep();toast(lang==="th"?"โปรแกรมนี้บันทึกของวันนั้นไว้แล้ว":"This program is already saved for that day");return}
  if(draftWork(draft)){if(!draft.day||draft.day===DAY||dayStash[draft.day])return;dayStash[draft.day]={draft,cur:draft.prog}}
  draft={...s.draft,...offOf(draft,s.draft)};cur=s.cur;picked=true;woIdx=draft.idx||0;if(draft.loc&&locById(draft.loc))curLoc=draft.loc;save("gymdraft",draft);delete dayStash[DAY];stashKeep()}
// the day already has this program saved (finished on another phone, say): the sets put aside here go into it before they are dropped. false = a question is open, keep them
function stashSafe(d){const s=dayStash[d];if(!s||!draftWork(s.draft)||draftInLog({...s.draft,day:d}))return true;const mine=draft;let rec=null;draft=s.draft;try{rec=stashProg(s.draft.prog)?newWorkoutRecord(d,s.draft.prog):null}finally{draft=mine}
  return !rec||!Object.keys(rec.ex).length?false:stashIntoLog(d,rec)}
// the stored workout that is not open on screen yet (it just came in from the other phone, say) is put aside too, never emptied
function openAside(){const d=draft.day||TODAY;if(picked||draft.fromHist||!draftWork(draft)||dayStash[d]||!stashProg(draft.prog))return false;dayStash[d]={draft,cur:draft.prog};stashKeep();draft={prog:cur,...offOf(draft)};save("gymdraft",draft);return true}
// call after the user changed DAY
function dayDraft(){if(picked&&!draft.fromHist&&(draft.day||TODAY)===DAY)return;if(!stashDraft()&&!openAside()){draft=draft.fromHist?{prog:cur,...offOf(draft)}:{...draft,ex:{}};picked=false}restoreDraft()}
// a day that is over: what was ticked is saved, like the open draft (autoCommitOld)
function commitStash(){let n=0;Object.keys(dayStash).filter(d=>d<TODAY).forEach(d=>{const s=dayStash[d],own=!draft.fromHist&&draft.day===d&&draft.prog===s.draft.prog?{prog:cur,...offOf(draft)}:draft;if(!stashProg(s.draft.prog))return;draft=s.draft;const did=SM.canon(SM.done(draft)),ok=commitDraft(d,draft.prog);if(ok){n++;autoNote(s.draft,ok,did)}
    const twice=!ok&&logs.some(l=>l.date===d&&l.prog===s.draft.prog);if(twice)toast(lang==="th"?"โปรแกรมนี้บันทึกของวันนั้นไว้แล้ว":"This program is already saved for that day");
    if(ok||twice&&stashSafe(d)||!draftWork(s.draft))delete dayStash[d];draft=own;save("gymdraft",draft)});stashKeep();return n}
// "Back to today" lives in the calendar header, drawn after the cards — delegate
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("[data-resume]")){e.stopPropagation();location.hash="gym";try{setDayMode("train")}catch(x){}renderGym();setTimeout(()=>document.getElementById("step3")?.scrollIntoView({block:"start"}),80);return}if(!(e.target.closest&&e.target.closest("[data-backtoday]")))return;DAY=TODAY;dayDraft();renderAll()});
// app.js (loaded after this file) defines show(): wrap it once everything is loaded
window.addEventListener("DOMContentLoaded",()=>{if(typeof show!=="function")return;const _show=show;show=function(v){document.body.classList.toggle("on-home",v==="home"||!v);document.body.classList.toggle("on-food",v==="food");document.body.classList.toggle("on-gym",v==="gym");return _show.apply(this,arguments)}});

// the Ask AI card closes the Eat and Train pages: today's meals / workout come first (hidden while a workout runs, css/review6.css)
function aiSlot(view,html){const v=document.getElementById(view);if(!v)return;let s=v.querySelector(":scope>.ai-slot");if(!s){s=document.createElement("div");s.className="ai-slot"}s.innerHTML=html;if(v.lastElementChild!==s)v.append(s)}
// Eat uses the same round week strip as Today (same DAY link)
renderEatCal=function(){const box=document.getElementById("eat-cal");if(!box)return;
  const a=new Date(DAY+"T12:00:00"),off=(a.getDay()+6)%7,full=[...Array(7)].map((_,i)=>{const d=new Date(a);d.setDate(a.getDate()-off+i);return dkey(d)});
  const ms=mealList().filter(realMeal),pc=dayPct;
  const ring=ds=>{if(dayHit(ds))return licon("checkc");if(ds<TODAY&&!dayAte(ds))return `<span class="hq-rest" aria-hidden="true"></span>`;
    return `${ds===TODAY?`<b class="hq-pc">${Math.round(pc(ds)*100)}</b>`:""}<svg viewBox="0 0 36 36" class="hq-arc"><circle cx="18" cy="18" r="15"/><circle cx="18" cy="18" r="15" class="on" style="stroke-dasharray:${Math.round(pc(ds)*94)} 94"/></svg>`};
  const st=ds=>ds>TODAY?"fut":dayHit(ds)?"ok":ds<TODAY&&!dayAte(ds)?"miss":!teen()&&kOver(dayKcal(ds),ds)?"now over":"now";
  const past=full.filter(ds=>ds<TODAY||ds===TODAY&&dayAte(ds)),hit=past.filter(dayHit).length;
  const nar=ds=>new Date(ds+"T12:00:00").toLocaleDateString(LOC(),{weekday:"narrow"});
  const nameOf=(typeof PROFILE!=="undefined"&&PROFILE&&PROFILE.name)||(typeof ME!=="undefined"&&ME&&ME.name)||"";
  box.innerHTML=`<div class="hq-hello hq-hello2"><span class="hq-hi"><small>${thDate(DAY,{weekday:"long",day:"numeric",month:"long"})}</small><b>${DAY!==TODAY?t("ย้อนดูวันนั้น"):`${t("วันนี้_e")} <i>${t("กินอะไรดี")}</i>`}</b></span>${DAY!==TODAY?"":hqRight()}${DAY!==TODAY?`<button class="btn sm hq-back" data-backtoday>${t("กลับวันนี้")}</button>`:""}</div><div class="hq-mon">${new Date(DAY+"T12:00:00").toLocaleDateString(LOC(),{month:"long",year:"numeric"})}</div><div class="hq-week"><button class="hq-wnav" data-wk="-7" aria-label="${t("สัปดาห์ก่อน")}">‹</button>${full.map(ds=>`<button class="hq-day ${st(ds)}${ds===DAY?" sel":""}${ds===TODAY?" today":""}" data-cd="${ds}" ${ds>TODAY?"disabled":""} aria-label="${thDate(ds,{weekday:"long",day:"numeric",month:"short"})}${dayKcal(ds)&&!teen()?" · "+dayKcal(ds)+" kcal":""}"><small>${new Date(ds+"T12:00:00").getDate()}</small><span class="hq-dot">${ds>TODAY?"":ring(ds)}</span><small>${nar(ds)}</small></button>`).join("")}<button class="hq-wnav" data-wk="7" aria-label="${t("สัปดาห์ถัดไป")}" ${full[6]>=TODAY?"disabled":""}>›</button></div>
    <small class="hq-streak">${teen()?t("ติ๊กมื้อที่กินแล้ว ไม่นับแคลอรี่"):`${t(feat("safe")?"อยู่ในช่วง":"ถึงเป้า")} <b class="hq-num">${hit}/${past.length}</b> ${t("วัน_s").replace(/_s$/,"")} · ${t("เป้า")} ${feat("safe")?`${rangeTxt(DAY)} kcal`:`${K_GOAL.toLocaleString()} kcal ${t("ต่อวัน")}`}`}</small>`;aiSlot("v-food",teen()?"":`<button class="btn st-ai" data-aikind="meal"><span aria-hidden="true">✦</span> ${t("ให้ AI จัดตารางอาหาร")}<small>${t("ถาม AI ของคุณ แล้ววาง JSON ที่ได้กลับมา")}</small></button>`);
  box.querySelectorAll("[data-cd]").forEach(b=>b.addEventListener("click",()=>{const ds=b.dataset.cd;if(ds===DAY)return;DAY=ds;food[DAY]=food[DAY]||{done:{},tags:{}};dayDraft();renderAll()}));
  box.querySelectorAll("[data-wk]").forEach(b=>b.addEventListener("click",()=>{const d=new Date(DAY+"T12:00:00");d.setDate(d.getDate()+ +b.dataset.wk);let k=dkey(d);if(k>TODAY)k=TODAY;DAY=k;food[DAY]=food[DAY]||{done:{},tags:{}};dayDraft();renderAll()}))};

// Train uses the same greeting + round week strip as Today/Eat (same DAY link)
// app.js (loaded later) declares renderWeek — swap it in once everything has loaded
const trainWeek=function(){const box=document.getElementById("week");if(!box)return;box.classList.add("eat-cal");box.hidden=false;const hc=document.getElementById("hdr-cal");if(hc)hc.hidden=true;
  const a=new Date(DAY+"T12:00:00"),off=(a.getDay()+6)%7,full=[...Array(7)].map((_,i)=>{const d=new Date(a);d.setDate(a.getDate()-off+i);return dkey(d)});
  const did=ds=>logs.some(l=>l.date===ds)||(typeof cxAny==="function"&&cxAny(ds));
  const st=ds=>ds>TODAY?"fut":did(ds)?"ok":ds<TODAY?"miss":"now";
  const ring=ds=>did(ds)?licon("checkc"):ds<TODAY?`<span class="hq-rest" aria-hidden="true"></span>`:"";
  const nar=ds=>new Date(ds+"T12:00:00").toLocaleDateString(LOC(),{weekday:"narrow"});
  const nameOf=(typeof PROFILE!=="undefined"&&PROFILE&&PROFILE.name)||(typeof ME!=="undefined"&&ME&&ME.name)||"";
  const n=full.filter(ds=>ds<=TODAY&&did(ds)).length;
  box.innerHTML=`<div class="hq-hello hq-hello2"><span class="hq-hi"><small>${thDate(DAY,{weekday:"long",day:"numeric",month:"long"})}</small><b>${DAY!==TODAY?t("ย้อนดูวันนั้น"):`${t("วันนี้_t")} <i>${t("ออกกำลังอะไรดี")}</i>`}</b></span>${DAY!==TODAY?"":hqRight()}${DAY!==TODAY?`<button class="btn sm hq-back" data-backtoday>${t("กลับวันนี้")}</button>`:""}</div><div class="hq-mon">${new Date(DAY+"T12:00:00").toLocaleDateString(LOC(),{month:"long",year:"numeric"})}</div><div class="hq-week"><button class="hq-wnav" data-wk="-7" aria-label="${t("สัปดาห์ก่อน")}">‹</button>${full.map(ds=>`<button class="hq-day ${st(ds)}${ds===DAY?" sel":""}${ds===TODAY?" today":""}" data-cd="${ds}" ${ds>TODAY?"disabled":""} aria-label="${thDate(ds,{weekday:"long",day:"numeric",month:"short"})}"><small>${new Date(ds+"T12:00:00").getDate()}</small><span class="hq-dot">${ds>TODAY?"":ring(ds)}</span><small>${nar(ds)}</small></button>`).join("")}<button class="hq-wnav" data-wk="7" aria-label="${t("สัปดาห์ถัดไป")}" ${full[6]>=TODAY?"disabled":""}>›</button></div>
    <small class="hq-streak">${t("สัปดาห์นี้เล่น")} <b class="hq-num">${n}</b> ${t("วัน_s").replace(/_s$/,"")}</small>`;aiSlot("v-gym",`<button class="btn st-ai pl-ai" data-aikind="prog"><span aria-hidden="true">✦</span> ${t("ให้ AI จัดโปรแกรมท่า")}<small>${t("ถาม AI ของคุณ แล้ววาง JSON ที่ได้กลับมา")}</small></button>`);
  box.querySelectorAll("[data-cd]").forEach(b=>b.addEventListener("click",()=>{const ds=b.dataset.cd;if(ds===DAY){return}DAY=ds;dayDraft();renderAll()}));
  box.querySelectorAll("[data-wk]").forEach(b=>b.addEventListener("click",()=>{const d=new Date(DAY+"T12:00:00");d.setDate(d.getDate()+ +b.dataset.wk);let k=dkey(d);if(k>TODAY)k=TODAY;DAY=k;dayDraft();renderAll()}))};
window.addEventListener("DOMContentLoaded",()=>{renderWeek=trainWeek;try{renderWeek()}catch(e){}});
Object.assign(EN,{"วันนี้ออกกำลังอะไร":"What do I train today?"});

/* BMI — Asian cut-offs (WHO Asia-Pacific, used in Thailand) + trend chart */
const BMI_Z=[[0,18.5,"ต่ำกว่าเกณฑ์_b","rgba(217,218,220,.55)"],[18.5,23,"ปกติ","#FFC93C"],[23,25,"เกินนิด","#D9DADC"],[25,30,"เกิน_b","rgba(217,218,220,.4)"],[30,99,"เกินมาก","rgba(217,218,220,.25)"]];
const bmiOf=(kg,h)=>kg>0&&h>0?kg/((h/100)**2):0,bmiZ=b=>BMI_Z.find(z=>b>=z[0]&&b<z[1])||BMI_Z[0];
function bmiHTML(){const h=+((typeof PROFILE!=="undefined"&&PROFILE&&PROFILE.h)||0);
  const L=bodyRows().filter(x=>x.kg>0).sort((a,b)=>a.d.localeCompare(b.d));
  if(!h)return `<b class="hq-bmi-h">BMI</b><small class="hq-s">${t("ใส่ส่วนสูงในโปรไฟล์เพื่อคำนวณ BMI")}</small><button class="btn sm" data-bmih>${t("ใส่ส่วนสูง")}</button>`;
  if(!L.length)return `<b class="hq-bmi-h">BMI</b><small class="hq-s">${t("ชั่งน้ำหนักเพื่อคำนวณ BMI")}</small>`;
  const last=L[L.length-1],b=bmiOf(last.kg,h),z=bmiZ(b),lo=18.5*(h/100)**2,hi=22.9*(h/100)**2;
  const pts=L.slice(-30),first=pts[0],db=pts.length>1?b-bmiOf(first.kg,h):0;
  /* gauge 15–35 */
  const gx=v=>Math.max(0,Math.min(100,(v-15)/20*100));
  const gauge=`<div class="bmi-g" aria-hidden="true">${BMI_Z.map(q=>`<i style="left:${gx(q[0])}%;width:${gx(Math.min(q[1],35))-gx(q[0])}%;background:${q[3]}"></i>`).join("")}<b style="left:${gx(b)}%"></b></div><div class="bmi-gl"><span>18.5</span><span>23</span><span>25</span><span>30</span></div>`;
  /* chart */
  let chart="";if(pts.length>1){const W=320,H=120,P=6,bs=pts.map(p=>bmiOf(p.kg,h)),mn=Math.min(...bs,18.5)-.5,mx=Math.max(...bs,23)+.5,
    X=i=>P+i*(W-2*P)/(pts.length-1),Y=v=>H-P-(v-mn)/(mx-mn)*(H-2*P);
    const bands=BMI_Z.map(q=>{const y1=Y(Math.min(q[1],mx)),y2=Y(Math.max(q[0],mn));return y2>y1?`<rect x="0" y="${y1.toFixed(1)}" width="${W}" height="${(y2-y1).toFixed(1)}" fill="${q[3]}" opacity=".10"/>`:""}).join("");
    const line=bs.map((v,i)=>`${i?"L":"M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(" ");
    chart=`<svg class="bmi-c" viewBox="0 0 ${W} ${H}" role="img" aria-label="BMI ${t("ย้อนหลัง")} ${pts.length} ${t("ครั้ง_bmi").replace(/_bmi$/,"")}">${bands}${[18.5,23,25,30].filter(v=>v>mn&&v<mx).map(v=>`<line x1="0" x2="${W}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="#fff" stroke-opacity=".12" stroke-dasharray="3 3"/><text x="${W-4}" y="${(Y(v)-3).toFixed(1)}" text-anchor="end" font-size="9" fill="rgba(217,218,220,.6)">${v}</text>`).join("")}<path d="${line}" fill="none" stroke="var(--cyan)" stroke-width="2" stroke-linejoin="round"/>${bs.map((v,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="${i===bs.length-1?3.5:2}" fill="var(--cyan)"/>`).join("")}</svg>
    <div class="bmi-cx"><small>${thDate(first.d,{day:"numeric",month:"short"})}</small><small>${thDate(last.d,{day:"numeric",month:"short"})}</small></div>`}
  else chart=`<small class="hq-s">${t("ชั่งอีกครั้งเพื่อดูกราฟ BMI")}</small>`;
  return `<span class="hq-bmi-top"><b class="hq-bmi-h">BMI</b><b class="bmi-v" style="color:${z[3]}">${b.toFixed(1)}</b><span class="bmi-z" style="color:${z[3]}">${t(z[2])}</span>${pts.length>1?`<small class="hq-s">${db>0?"+":""}${db.toFixed(1)} ${t("ใน_bmi").replace(/_bmi$/,"")} ${pts.length} ${t("ครั้ง_bmi").replace(/_bmi$/,"")}</small>`:""}</span>
    ${gauge}<small class="hq-s">${t("น้ำหนักปกติสำหรับส่วนสูง")} ${h} cm: <b>${lo.toFixed(1)}–${hi.toFixed(1)} kg</b> · ${t("ล่าสุด")} ${last.kg} kg</small>${chart}
    <small class="hq-s bmi-note">${t("เกณฑ์เอเชีย (WHO) · คนกล้ามเยอะ BMI อาจสูงเกินจริง")}</small>`}
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("[data-bmih]")){try{openProfile()}catch(x){}}});
Object.assign(EN,{"ต่ำกว่าเกณฑ์_b":"Under range","เกินนิด":"A little over","เกิน_b":"Over range","เกินมาก":"Well over","ใน_bmi":"over","ผอม":"Underweight","ปกติ":"Normal","ท้วม":"Overweight","อ้วน":"Obese I","อ้วนมาก":"Obese II","ใส่ส่วนสูงในโปรไฟล์เพื่อคำนวณ BMI":"Add your height in Profile to get BMI","ใส่ส่วนสูง":"Add height","ชั่งน้ำหนักเพื่อคำนวณ BMI":"Log your weight to get BMI","ชั่งอีกครั้งเพื่อดูกราฟ BMI":"Weigh in again to see the BMI chart","น้ำหนักปกติสำหรับส่วนสูง":"Healthy weight for","ครั้ง_bmi":"weigh-ins","ย้อนหลัง":"history","เกณฑ์เอเชีย (WHO) · คนกล้ามเยอะ BMI อาจสูงเกินจริง":"Asian cut-offs (WHO) · muscular people can read high"});

Object.assign(EN,{"วันนี้ออกกำลังเสร็จแล้ว":"Workout complete","เยี่ยมมาก! ครบตามแผน":"Nice work — plan done!"});

Object.assign(EN,{"สร้าง_h":"Build","นิสัยที่ดีขึ้น":"Better Habits","ความท้าทายสัปดาห์นี้":"Ongoing challenge","สัปดาห์_c":"week","เล่น_c":"Train"});

Object.assign(EN,{"วันนี้_e":"What do I","กินอะไรดี":"eat today?"});

const hqRight=()=>{let w=0;try{w=weekStreak()}catch(e){}const nm=(typeof PROFILE!=="undefined"&&PROFILE&&PROFILE.name)||(typeof ME!=="undefined"&&ME&&ME.name)||"W";return `<button class="hq-flame" data-go="stats" aria-label="${t("สัปดาห์ติดกัน")} ${w}"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>${w?`<i>${w}</i>`:""}</button><span class="hq-av" aria-hidden="true">${esc(nm.trim().charAt(0).toUpperCase())}</span>`};
Object.assign(EN,{"วันนี้_t":"What do I","ออกกำลังอะไรดี":"train today?"});
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest(".hq-flame[data-go]");if(b)location.hash=b.dataset.go});
