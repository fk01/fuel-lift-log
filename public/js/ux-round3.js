/* UX round 3 (mock tab 49): tab-bar toggle, delete-set row, how-to button, change-exercise cards. ES2019 only, no lookbehind. */
var rt3=function(k){try{return t(k)}catch(e){return k}};
(()=>{const R=document.documentElement;
try{Object.assign(EN,{"ลบเซ็ต":"Remove set","แสดงแท็บบาร์":"Show tab bar"})}catch(e){}
const h=document.createElement("button");h.id="bar-handle";h.type="button";h.setAttribute("aria-label",rt3("แสดงแท็บบาร์"));h.setAttribute("data-layout-ignore","");h.textContent="▲";var nav=document.querySelector("nav.tabbar");function setOff(on){R.classList.toggle("bar-off",on);if(nav){if(on){nav.setAttribute("inert","");nav.setAttribute("aria-hidden","true")}else{nav.removeAttribute("inert");nav.removeAttribute("aria-hidden")}}if(on)h.focus()}
h.onclick=()=>setOff(false);document.body.appendChild(h);
window.addEventListener("hashchange",()=>setOff(false));
document.querySelectorAll(".tabbar .tab").forEach(b=>b.addEventListener("click",()=>{if(b.getAttribute("aria-selected")==="true"||b.dataset.pre==="1"){setOff(true)}b.dataset.pre=""},true));
document.querySelectorAll(".tabbar .tab").forEach(b=>{b.addEventListener("pointerdown",()=>{b.dataset.pre=b.getAttribute("aria-selected")==="true"?"1":""},true);["pointercancel","pointerleave"].forEach(ev=>b.addEventListener(ev,()=>{b.dataset.pre=""},true))});
})();
/* 7: "− ลบเซ็ต" next to "+ เพิ่มเซ็ต" (same row, equal tiles). Click = real last-row delete (with the app's own confirm) */
(()=>{const box=document.getElementById("exs");if(!box)return;
function wire(){box.querySelectorAll(".ex").forEach(c=>{const add=c.querySelector(".ls-add");if(!add)return;
 let bar=add.parentElement;if(!bar.classList.contains("ls-bar")){bar=document.createElement("div");bar.className="ls-bar";bar.setAttribute("data-layout-ignore","");add.before(bar);bar.appendChild(add);
  const rm=document.createElement("button");rm.type="button";rm.className="ls-rm";rm.innerHTML="<span>"+rt3("ลบเซ็ต")+"</span>";rm.addEventListener("click",()=>{const d=[...c.querySelectorAll(".ls-del")].pop();d&&d.click()});bar.appendChild(rm)}
 const rm=bar.querySelector(".ls-rm");rm.disabled=c.querySelectorAll(".ls-del").length<2})}
const mo7=new MutationObserver(()=>{mo7.disconnect();wire();mo7.observe(box,{childList:true,subtree:true})});mo7.observe(box,{childList:true,subtree:true});wire();})();
/* 8b: replace-exercise sheet shows the same image cards as the add-exercise picker */
(()=>{function fix(l){if(!l||l.dataset.cards)return;const os=l.querySelectorAll(".rp-opt[data-rp]");if(!os.length)return;l.dataset.cards="1";l.classList.add("lib-grid");
 os.forEach(o=>{const x=EXLIB.find(z=>z.id===o.dataset.rp)||(typeof CAT!=="undefined"&&CAT||[]).find(z=>z.id===o.dataset.rp);if(!x)return;o.classList.add("prog","lib-row");o.innerHTML=libCard(x,0)})}
const gs=document.getElementById("gen-sheet");if(!gs)return;new MutationObserver(()=>{document.querySelectorAll(".rp-list").forEach(l=>{if(l.querySelector(".rp-opt[data-rp]")&&!l.querySelector(".rp-opt.lib-row"))delete l.dataset.cards;fix(l)})}).observe(gs,{childList:true,subtree:true});})();
/* 10: how-to (▶) button back on the set page header (the old one sits in a hidden .row-head) */
(()=>{const box=document.getElementById("exs");if(!box)return;
function wire(){box.querySelectorAll(".ex").forEach(c=>{const hd=c.querySelector(".mk-h");if(!hd||hd.querySelector(".mk-how"))return;
 const src=c.querySelector(".row-head .how-btn[data-how]");if(!src)return;
 const b=src.cloneNode(true);b.classList.add("mk-how");b.insertAdjacentHTML("beforeend","<span>"+rt3("วิธีเล่น")+"</span>");b.setAttribute("data-layout-ignore","");
 const before=hd.querySelector(".wl-rep")||hd.querySelector(".mk-more");before?before.before(b):hd.appendChild(b)})}
const mo=new MutationObserver(()=>{mo.disconnect();wire();mo.observe(box,{childList:true,subtree:true})});mo.observe(box,{childList:true,subtree:true});wire();})();
