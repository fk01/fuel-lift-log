// Lists every file the app needs to open without a connection → public/set.json {id, files: {path: sha256}} and public/set.txt (the id alone).
// Wrangler runs this before each deploy, preview and dev ("build" in wrangler.jsonc and wrangler.test.jsonc); the two files are never committed.
// public/sw.js compares set.txt with the set on the phone: same id = the same app. No set.txt = the app opens from the network only, as it did before.
// Exercise clips (public/ex, 126 MB) are not in it: sw.js keeps those of the person's own programs. Nor is the admin page (public/admin): the server gives it to the owner only, and one file a phone cannot fetch would stop the whole set. Run by hand: node scripts/offline-set.mjs [folder]
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = process.argv[2] ? path.resolve(process.argv[2]) : fileURLToPath(new URL("../public", import.meta.url));
const skip = new Set(["ex", "admin", "sw.js", "set.json", "set.txt"]), sha = (x) => createHash("sha256").update(x).digest("hex"), files = {};
const walk = (dir, at) => readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).forEach((f) => {
  if (/^[._]/.test(f.name) || (at === "/" && skip.has(f.name))) return;
  const p = at + f.name;
  if (f.isDirectory()) walk(path.join(dir, f.name), p + "/"); else files[p === "/index.html" ? "/" : p] = sha(readFileSync(path.join(dir, f.name)));
});
walk(root, "/");
const id = sha(JSON.stringify(files)).slice(0, 16);
writeFileSync(path.join(root, "set.json"), JSON.stringify({ id, files }));
writeFileSync(path.join(root, "set.txt"), id);
console.log(`offline set ${id}: ${Object.keys(files).length} files`);
