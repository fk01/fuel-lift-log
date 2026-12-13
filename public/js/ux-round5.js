/* every modal/sheet gets the same ✕ (top-right, 44px). Modals that already have one are left alone. Click = tap on the backdrop (each modal's own close path). */
(()=>{const SKIP=new Set(["login","onb","claim","rest"]);
const HAS="#pm-close,#chart-close,#lib-close,#run-close,.sh-x";
function add(m){if(SKIP.has(m.id))return;
 if(m.querySelector(HAS)){const o=m.querySelector(".m-x");o&&o.remove();return}
 if(m.querySelector(".m-x"))return;
 const inn=m.querySelector(".sheet-in,.modal-in,.pad-in");if(!inn)return;
 const b=document.createElement("button");b.type="button";b.className="m-x";b.setAttribute("aria-label","ปิด");b.setAttribute("data-layout-ignore","");b.textContent="✕";
 b.addEventListener("click",e=>{e.stopPropagation();const c=m.querySelector("#share-close");if(c){c.click();return}m.dispatchEvent(new MouseEvent("click",{bubbles:true}))});
 inn.prepend(b)}
const run=()=>document.querySelectorAll(".modal").forEach(add);
run();new MutationObserver(run).observe(document.body,{childList:true,subtree:true});
})();
