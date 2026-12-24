// rest-timer.js — rest countdown between sets
// Classic script: shares globals with the other files in /js (load order is set in index.html).
/* ---------- rest timer ---------- */
let rt={end:0,total:0,iv:null,beeped:false};let actx=null;
function beep(){try{navigator.vibrate&&navigator.vibrate([80,60,80])}catch(_){}try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();[0,.25,.5].forEach(t=>{const o=actx.createOscillator(),g=actx.createGain();o.frequency.value=880;g.gain.value=.15;o.connect(g);g.connect(actx.destination);o.start(actx.currentTime+t);o.stop(actx.currentTime+t+.15)})}catch(e){}try{navigator.vibrate&&navigator.vibrate([200,100,200])}catch(e){}}
function startRest(e,i,rows){
  try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();actx.resume()}catch(_){}
  const secs=restFor(e);
  const ex=sessEx();const k=ex.indexOf(e);
  let next;
  if(i+1<rows.length)next=`<b>${esc(e.n)}</b> ${t("เซ็ต")} ${i+2}/${rows.length}${rows[i+1].kg!==""?` · ${toDisp(rows[i+1].kg,e.u)} ${unitOf(e)}`:""}`;
  else if(ex[k+1]){next=`${t("ท่าถัดไป")} <b>${esc(ex[k+1].n)}</b>`;if(typeof goEx==="function"&&woIdx===k)setTimeout(()=>goEx(k+1),400)}
  else next=`<b>${t("ครบทุกท่าแล้ว")}</b>`;
  document.getElementById("rest-next").innerHTML=next;
  {const nx=i+1<rows.length?{n:`${e.n} · ${t("เซ็ต")} ${i+2}`}:ex[k+1];let c=document.getElementById("rest-up");if(!c){c=document.createElement("div");c.id="rest-up";document.querySelector("#rest .actions").after(c)}c.hidden=!nx;if(nx)c.innerHTML=`<span><small>${t("ถัดไป_n")}</small><b>${esc(nx.n)}</b></span><span class="ru-go"><svg viewBox="0 0 24 24" width="20" height="20"><path d="M9 6.5v11a1 1 0 0 0 1.5.86l8.6-5.5a1 1 0 0 0 0-1.72l-8.6-5.5A1 1 0 0 0 9 6.5z" fill="currentColor"/></svg></span>`}
  {const up=i+1<rows.length?e:(ex[k+1]||e),g=document.getElementById("rest-gif");let src="";try{src=gifOf(EXLIB.find(q=>q.id===up.id)||up)}catch(_){}
   document.getElementById("rest").classList.toggle("photo",!src);
   if(g){g.hidden=false;const im=g.querySelector("img");let sv=g.querySelector(".rest-anim");
     if(src){im.hidden=false;im.src=src;if(sv)sv.remove();g.querySelector("figcaption").textContent=up.n}
     else{im.hidden=true;im.removeAttribute("src");if(!sv){g.insertAdjacentHTML("afterbegin",REST_SVG)}g.querySelector("figcaption").textContent=t("หายใจลึกๆ ดื่มน้ำ")+" · "+up.n}}}
  rt={end:Date.now()+secs*1000,total:secs,iv:rt.iv,beeped:false};
  document.getElementById("rest").hidden=false;document.querySelector(".wrap").classList.add("has-rest");
  clearInterval(rt.iv);rt.iv=setInterval(tick,250);tick();
}
function tick(){const left=(rt.end-Date.now())/1000;const el=document.getElementById("rest-time");
  el.textContent=left>0?fmt(left):t("ไปต่อ!");el.classList.toggle("done",left<=0);
  const f=Math.max(0,Math.min(1,left/rt.total));document.getElementById("rest-fill").style.width=(1-f)*100+"%";const rg=document.getElementById("rest-ring");if(rg)rg.style.strokeDashoffset=String(565*(1-f));
  if(left<=0&&!rt.beeped){rt.beeped=true;beep();setTimeout(()=>{if(!document.getElementById("rest").hidden){stopRest();readyVideo()}},900)}
  if(left<-20)stopRest()}
function stopRest(){clearInterval(rt.iv);document.getElementById("rest").hidden=true;document.querySelector(".wrap").classList.remove("has-rest")}
document.getElementById("rest-minus").addEventListener("click",()=>{rt.end-=15000;rt.total=Math.max(15,rt.total-15);tick()});
document.getElementById("rest-plus").addEventListener("click",()=>{rt.end+=15000;rt.total+=15;rt.beeped=false;tick()});
document.getElementById("rest-skip").addEventListener("click",()=>{stopRest();readyVideo()});
/* Ready → short full-screen clip (muted, inline), tap to skip */
function readyVideo(){if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  let o=document.getElementById("ready-vid");if(!o){o=document.createElement("div");o.id="ready-vid";o.innerHTML='<video muted playsinline webkit-playsinline preload="auto" poster="/img/ready-poster.jpg" src="/img/ready.mp4"></video>';document.body.appendChild(o);
    const v=o.querySelector("video"),end=()=>{o.classList.remove("on");v.pause()};v.addEventListener("ended",end);o.addEventListener("click",end)}
  const v=o.querySelector("video");v.currentTime=0;o.classList.add("on");v.play().catch(()=>o.classList.remove("on"))}
// neon dial: the countdown sits inside the ring
(()=>{const ring=document.querySelector("#rest .rest-ring"),tm=document.getElementById("rest-time");if(!ring||!tm)return;const d=document.createElement("div");d.className="rest-dial";ring.before(d);d.appendChild(ring);d.appendChild(tm)})();

document.getElementById("rest-x")?.addEventListener("click",()=>document.getElementById("rest-skip").click());

/* fallback when the exercise has no gif: a figure sitting on a bench, breathing, sipping water */
const REST_SVG=`<svg class="rest-anim" viewBox="0 0 240 170" role="img" aria-label="rest">
<defs><linearGradient id="ra-g" x1="0" x2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d1d5db"/></linearGradient></defs>
<ellipse cx="120" cy="158" rx="90" ry="6" fill="#000" opacity=".35"/>
<g stroke="#5b6b82" stroke-width="6" stroke-linecap="round"><path d="M50 128h140"/><path d="M62 128v28M178 128v28"/></g>
<g class="ra-body" fill="none" stroke="#e8eef7" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
 <path d="M118 124 L112 82"/>
 <path d="M118 124 L146 126 L150 154"/><path d="M118 124 L136 132 L132 156"/>
 <g class="ra-arm"><path d="M113 92 L132 104 L140 88"/><g class="ra-bottle"><rect x="134" y="66" width="12" height="22" rx="3" fill="url(#ra-g)" stroke="none"/><rect x="137" y="61" width="6" height="6" rx="1" fill="#9fb3c8" stroke="none"/></g></g>
 <path d="M113 92 L98 110 L104 124"/>
</g>
<circle class="ra-head" cx="110" cy="68" r="13" fill="#e8eef7"/>
<path class="ra-towel" d="M100 84 q12 8 24 0" fill="none" stroke="url(#ra-g)" stroke-width="5" stroke-linecap="round"/>
<g class="ra-breath" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"><path d="M84 66 q-8 -4 -14 0"/><path d="M82 74 q-10 -2 -18 2"/></g>
<circle class="ra-drop" cx="124" cy="60" r="2.6" fill="#ffffff"/>
</svg>`;
Object.assign(EN,{"หายใจลึกๆ ดื่มน้ำ":"Breathe, sip water"});
/* tap the rest gif to pause/play: freeze = draw the current frame onto a canvas over it */
(()=>{const g=document.getElementById("rest-gif");if(!g)return;g.insertAdjacentHTML("beforeend",`<span class="gif-pp" aria-hidden="true"><svg class="pp-pause" viewBox="0 0 24 24" width="18" height="18"><rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg><svg class="pp-play" viewBox="0 0 24 24" width="18" height="18"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" fill="currentColor"/></svg></span>`);
  g.setAttribute("role","button");g.setAttribute("aria-label",t("แตะเพื่อหยุด/เล่นภาพ"));
  g.addEventListener("click",()=>{const im=g.querySelector("img");if(!im||im.hidden||!im.src)return;let cv=g.querySelector("canvas.gif-frz");
    if(cv){cv.remove();g.classList.remove("paused");return}
    cv=document.createElement("canvas");cv.className="gif-frz";cv.width=im.naturalWidth||im.width;cv.height=im.naturalHeight||im.height;
    try{cv.getContext("2d").drawImage(im,0,0,cv.width,cv.height)}catch(e){return}im.after(cv);g.classList.add("paused")});
  const o=window.startRest;if(typeof o==="function")window.startRest=function(){g.querySelector("canvas.gif-frz")?.remove();g.classList.remove("paused");return o.apply(this,arguments)}})();
Object.assign(EN,{"แตะเพื่อหยุด/เล่นภาพ":"Tap to pause / play"});
/* player-style rest: title "Exercise · Set N", time on the bar */
{const o=window.startRest;window.startRest=function(e,i,rows){const r=o.apply(this,arguments);try{const R=document.getElementById("rest");R.classList.add("player");let h=document.getElementById("rest-ttl");if(!h){h=document.createElement("div");h.id="rest-ttl";R.querySelector(".rest-in").prepend(h)}
  const up=i+1<rows.length?e:(sessEx()[sessEx().indexOf(e)+1]||e),sn=i+1<rows.length?i+2:1;h.innerHTML=`<b>${esc(up.n)}</b><small>${t("เซ็ต")} ${sn}</small>`;
  let lb=document.getElementById("rest-lbl");if(!lb){lb=document.createElement("div");lb.id="rest-lbl";R.querySelector(".track").before(lb)}lb.innerHTML=`<span>${t("พัก")}</span><span id="rest-left"></span>`}catch(x){}return r}}
setInterval(()=>{const R=document.getElementById("rest");if(!R||R.hidden)return;const tm=document.getElementById("rest-time"),l=document.getElementById("rest-left");if(tm&&l)l.textContent=tm.textContent},250);
document.getElementById("rest-up")?.addEventListener?.("click",()=>document.getElementById("rest-skip").click());
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("#rest-up"))document.getElementById("rest-skip").click()});
/* no clip after rest (user request) */
readyVideo=function(){};

/* centre button = pause / resume (not skip); Next card ends the rest */
document.getElementById("rest-skip").addEventListener("click",ev=>{const R=document.getElementById("rest");if(!R.classList.contains("player"))return;ev.stopImmediatePropagation();ev.preventDefault();
  const b=ev.currentTarget;if(rt.paused){rt.end=Date.now()+rt.paused;rt.paused=0;clearInterval(rt.iv);rt.iv=setInterval(tick,250);tick();b.classList.remove("paused")}
  else{rt.paused=Math.max(0,rt.end-Date.now());clearInterval(rt.iv);b.classList.add("paused")}},true);
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("#rest-up")){e.stopImmediatePropagation();rt.paused=0;document.getElementById("rest-skip").classList.remove("paused");stopRest()}},true);
{const o=window.startRest;window.startRest=function(){rt.paused=0;document.getElementById("rest-skip")?.classList.remove("paused");return o.apply(this,arguments)}}
