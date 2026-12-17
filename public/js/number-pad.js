// number-pad.js — tap-only number picker
// Classic script: shares globals with the other files in /js (load order is set in index.html).
/* ---------- tap-only number picker (no keyboard) ---------- */
const seq=n=>Array.from({length:n},(_,i)=>i+1);
const PAD={
  kg:{steps:[1,2.5,5,10],sib:1},
  reps:{chips:seq(20),cols:5,steps:[1]},
  sets:{chips:seq(10),cols:5},
  rng:{chips:["5","6","8","10","12","15","5-8","6-10","8-12","10-15","12-15","15-20"],cols:4,text:1},
  km:{steps:[.01,.1,1],chips:[3,5,10,21.1],cols:4,def:10,fix:2},
  time:{steps:[1,10,60,600],lab:["1s","10s","1m","10m"],def:3600,time:1}
};
let pad=null,padTab=false;
/* 0–9 keypad (mock tab 77): user picked "plain number keys" over preset chips / ± steps.
   Extra key per field: "." where decimals make sense (kg, km, body weight …), "–" for a rep range (8-12), none for sets/reps.
   Time is typed like a microwave: digits fill from the right (5830 → 58:30, 10230 → 1:02:30). First key replaces the old value. */
const padDp=c=>c.text||c.time?0:c.fix!=null?c.fix:(c.steps||[]).some(x=>x%1)?2:0;   // decimals allowed
const padX=c=>c.text?"-":padDp(c)?".":"";                                              // the key left of 0
function padTimeOf(d){d=d.replace(/^0+/,"");const n=d.padStart(6,"0"),h=+n.slice(0,-4),m=+n.slice(-4,-2),sec=+n.slice(-2);return h*3600+m*60+sec}
function padFmt(){const c=pad.c,v=pad.v;if(v===null||v==="")return "";return c.text?String(v):c.time?fmtDur(v):c.fix?(+v).toFixed(c.fix):String(v)}
function padDisp(){const c=pad.c;if(c.time)return pad.s===""?"":fmtDur(padTimeOf(pad.s));return c.text?pad.s.replace("-","–"):pad.s}
function padShow(){document.getElementById("pad-v").textContent=padDisp()||"–"}
function padCommit(){if(!pad||!pad.dirty)return;pad.dirty=false;const el=pad.el;el.value=padFmt();
  el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}))}
function padClose(){padCommit();pad=null;document.getElementById("pad").hidden=true}
function padKey(k){if(!pad)return;const c=pad.c,dp=padDp(c);let s=pad.fresh&&k!=="del"?"":pad.s;   // pad.fresh is cleared only once a key is accepted (a refused "-" / "." must not eat "first key replaces")
  if(k==="del")s=s.slice(0,-1);
  else if(k==="."){if(!dp||s.includes("."))return;s=(s||"0")+"."}
  else if(k==="-"){if(!c.text||!s||s.includes("-"))return;s+="-"}
  else{const max=c.time?6:c.text?5:7;if(s.replace(/\D/g,"").length>=max)return;
    const dot=s.indexOf(".");if(dot>=0&&s.length-dot>dp)return;
    s=(s==="0"?"":s.endsWith("-0")?s.slice(0,-1):s)+k}
  pad.fresh=false;pad.s=s;pad.v=s===""?null:c.time?padTimeOf(s):c.text?s.replace(/-$/,""):+s;if(c.text&&pad.v==="")pad.v=null;if(!c.text&&pad.v!==null&&!isFinite(pad.v))pad.v=null;
  pad.dirty=true;padShow()}
function openPad(el){const c=PAD[el.dataset.pad];if(!c)return;el.blur();padTab=false;
  const raw=el.value.trim();let v=raw===""?null:c.text?raw:c.time?parseDur(raw):+raw;if(!c.text&&v!==null&&(!isFinite(v)||v<0))v=null;
  pad={el,c,v,dirty:false,fresh:true};if(v===null&&c.def!=null){pad.v=c.def;pad.dirty=true}if(v===null&&el.dataset.pad==="kg"&&+el.placeholder>0){pad.v=+el.placeholder;pad.dirty=true}
  pad.s=pad.v===null?"":c.time?(()=>{const t=Math.round(pad.v),h=Math.floor(t/3600),m=Math.floor(t%3600/60),q=t%60;return String(h?h:"")+(h?String(m).padStart(2,"0"):m?String(m):"")+(h||m?String(q).padStart(2,"0"):String(q))})():c.fix&&!c.text?(+pad.v).toFixed(c.fix).replace(/\.?0+$/,""):String(pad.v);
  const lab=el.closest("label");document.getElementById("pad-t").textContent=el.getAttribute("aria-label")||(lab&&lab.querySelector("span")?lab.querySelector("span").textContent:"");
  document.getElementById("pad-chips").hidden=true;document.getElementById("pad-steps").hidden=true;
  let kb=document.getElementById("pad-keys");if(!kb){kb=document.createElement("div");kb.id="pad-keys";kb.className="pad-keys";kb.setAttribute("role","group");document.getElementById("pad-steps").after(kb);
    kb.addEventListener("click",ev=>{const b=ev.target.closest("button[data-k]");if(b)padKey(b.dataset.k)})}
  const x=padX(c),L=typeof lang!=="undefined"&&lang==="th";kb.setAttribute("aria-label",L?"แป้นตัวเลข":"Number keys");
  kb.innerHTML=["1","2","3","4","5","6","7","8","9"].map(d=>`<button type="button" data-k="${d}">${d}</button>`).join("")
    +(x?`<button type="button" data-k="${x}" aria-label="${x==="."?(L?"จุดทศนิยม":"Decimal point"):(L?"ถึง (ช่วง)":"to (range)")}">${x==="-"?"–":x}</button>`:`<span aria-hidden="true"></span>`)
    +`<button type="button" data-k="0">0</button><button type="button" data-k="del" class="pad-del" aria-label="${L?"ลบตัวท้าย":"Delete last digit"}"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12z"/><path d="M17 9l-5 6M12 9l5 6"/></svg></button>`;
  padShow();document.getElementById("pad").hidden=false}
document.addEventListener("click",ev=>{const el=ev.target.closest&&ev.target.closest("input[data-pad]");if(el){ev.preventDefault();openPad(el)}});
document.addEventListener("keydown",ev=>{if(!pad||document.getElementById("pad").hidden||ev.ctrlKey||ev.metaKey||ev.altKey)return;const k=ev.key,m=!ev.shiftKey&&!/^[0-9]$/.test(k)?/^(?:Digit|Numpad)([0-9])$/.exec(ev.code||""):null;   // Thai layout: the number row sends Thai letters, use the key position
  if(k==="Tab"){padTab=true;return}
  if((k==="Enter"||k===" ")&&padTab&&ev.target.closest&&ev.target.closest("#pad button"))return;   // a pad button reached with Tab does its own action (after a tap/click, Enter = Done)
  if(/^[0-9]$/.test(k)||m)padKey(m?m[1]:k);else if(k==="Backspace")padKey("del");else if(k==="."||k===",")padKey(".");else if(k==="-"&&(!ev.code||/^(?:Minus|NumpadSubtract)$/.test(ev.code)))padKey("-");else if(k==="Enter")padClose();
  else if(k==="Escape"){padClose();ev.stopImmediatePropagation()}else return;ev.preventDefault();ev.stopPropagation()},true);   // capture: Escape closes the pad before the sheet under it
document.getElementById("pad-clear").addEventListener("click",()=>{if(!pad)return;pad.v=null;pad.dirty=true;padClose()});
document.getElementById("pad-done").addEventListener("click",padClose);
document.getElementById("pad").addEventListener("click",ev=>{if(ev.target.id==="pad")padClose()});
document.getElementById("pad").addEventListener("pointerdown",()=>{padTab=false});

// Done label: set directly (the "เสร็จ" i18n key is overridden elsewhere)
{const d=document.getElementById("pad-done");if(d)d.textContent=typeof lang!=="undefined"&&lang==="th"?"เสร็จ":"Done"}
