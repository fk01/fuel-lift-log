// Tiny static server for public/ (no backend). /api/* is mocked per test with page.route; if a call
// slips through it gets 401 so the app behaves as logged-out instead of hanging.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../public");
const types = { js: "text/javascript", css: "text/css", png: "image/png", jpg: "image/jpeg", gif: "image/gif", json: "application/json", webmanifest: "application/manifest+json", svg: "image/svg+xml", html: "text/html" };
const port = Number(process.env.E2E_PORT || 4173);

http.createServer((q, r) => {
  if (q.url.startsWith("/api")) { r.writeHead(401, { "content-type": "application/json" }); return r.end("{}"); }
  let rel;
  try { rel = q.url === "/" ? "index.html" : decodeURIComponent(q.url.split("?")[0]); } catch { r.writeHead(400); return r.end(); }
  const f = path.join(root, rel);
  if (!f.startsWith(root + path.sep)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "content-type": types[f.split(".").pop()] || "application/octet-stream" });
    r.end(d);
  });
}).listen(port, "127.0.0.1", () => console.log(`e2e static server on http://127.0.0.1:${port}`));
