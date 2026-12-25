// auth.js — server API client
// Classic script: shares globals with the other files in /js (load order is set in index.html).
/* ---------- server API (Cloudflare Worker + D1) ---------- */
// uid = whose data this page holds (the server refuses another account's); base = the version a change was made from, 0 = new
const API={
  async call(u,o,uid){const c=new AbortController(),tm=setTimeout(()=>c.abort(),45000);   // a weak signal can leave a request hanging for minutes
    try{const r=await fetch(u,{credentials:"same-origin",signal:c.signal,...o,headers:{...(uid?{"x-uid":uid}:{}),...(o&&o.headers)}});return{status:r.status,j:await r.json().catch(()=>null)}}finally{clearTimeout(tm)}},
  async list(uid){const r=await API.call("/api/docs",{},uid);const other=r.status===403&&r.j&&r.j.error==="other account";if(r.status===401||other){const e=new Error("auth");e.code=other?"other":"auth";throw e}if(r.status!==200||!Array.isArray(r.j))throw new Error(r.status);return r.j},
  async put(id,body,base,uid){const r=await API.call("/api/docs/"+encodeURIComponent(id),{method:body===null?"DELETE":"PUT",headers:{"content-type":"application/json","x-base":String(base)},...(body===null?{}:{body})},uid);
    if((r.status===200||r.status===409)&&!r.j)throw new Error("no answer");return{status:r.status,j:r.j||{}}}
};
function downloadBlob(blob,name){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}
async function shareFile(blob,name){try{const f=new File([blob],name,{type:blob.type||"image/png"});if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f]});return true}}catch(e){if(e&&e.name==="AbortError")return true}return false}
const post=(u,b)=>fetch(u,{method:"POST",credentials:"same-origin",headers:{"content-type":"application/json"},body:JSON.stringify(b||{})});
// sign-in screen, account menu and first-run claim live in account.js; deleting an account in account-delete.js
