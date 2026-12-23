// "เว็บทดสอบ" strip + "[ทดสอบ]" tab title (docs/WORKFLOW-RELEASE.md). account.js loads this file only when the server
// says testSite (TEST_SITE in the `previews` config), so the real site never runs it.
(() => {
  if (document.getElementById("test-strip")) return;
  const st = document.createElement("style");
  // <body> becomes the frame that every fixed bar, window and sheet is placed in (transform does that), 24px lower than usual.
  // The strip sits on <html>, outside that frame, so nothing in the app can cover it. With a notch it also fills the safe
  // area, which the app's own top padding already leaves free.
  st.textContent = `
#test-strip{position:fixed;top:0;left:0;right:0;z-index:1;box-sizing:border-box;height:calc(24px + env(safe-area-inset-top,0px));padding-top:env(safe-area-inset-top,0px);background:#F5B301;color:#1D1D1F;font:600 12px/24px "IBM Plex Sans Thai",system-ui,sans-serif;text-align:center}
html body{position:fixed;inset:24px 0 0;height:auto;transform:translateZ(0);--app-h:calc(100dvh - 24px)}
html body .gs-tips{top:-24px}
html:root body #pm-modal#pm-modal#pm-modal>.modal-in{max-height:calc(100dvh - 24px - max(40px, env(safe-area-inset-top,0px) + 8px))!important}`;
  // .gs-tips: the first-workout tips are placed in screen coordinates. #pm-modal: pm-sheet.css sizes it from the whole screen
  document.head.appendChild(st);
  const bar = document.createElement("div");
  bar.id = "test-strip"; bar.lang = "th"; bar.textContent = "เว็บทดสอบ";
  document.documentElement.insertBefore(bar, document.body);
  document.title = "[ทดสอบ] " + document.title;
})();
