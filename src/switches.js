// Feature switches: on / off for everyone, set by the owner on the admin page (src/routes/admin.js), enforced here on the server.
// A new feature adds one line to SWITCHES with def: false and asks `await isOn(env, "key")` where it does its work; the admin page
// lists it by itself. Kept in `config` as SW_<key> = {"on":bool,"at":ms}; no row = def. Always read fresh, never through conf(),
// which is remembered for as long as the Worker lives: a switch has to work within minutes without a new deploy.

export const SWITCHES = {
  signup: { def: true, name: "รับสมัครคนใหม่", about: "คนที่มีบัญชีแล้วเข้าได้ตามเดิม", off: "คนใหม่จะสมัครไม่ได้ และเห็นข้อความว่ายังไม่เปิดรับ คนที่มีบัญชีแล้วใช้ได้ตามเดิม" },
  push: { def: true, name: "แจ้งเตือนมื้ออาหารบนเครื่อง", about: "ส่งตามเวลามื้อที่ยังไม่ติ๊ก", off: "จะไม่มีใครได้แจ้งเตือนมื้อบนเครื่อง จนกว่าจะเปิดใหม่" },
  telegram: { def: true, name: "แจ้งเตือนทาง Telegram", about: "มื้ออาหารและวันเทรน", off: "บอทจะหยุดส่งแจ้งเตือนทุกคน คนที่เปิดแจ้งเตือนบนเครื่องไว้จะได้ทางนั้นแทน" },
};
const read = (key, v) => { try { const x = JSON.parse(v); if (x && typeof x.on === "boolean") return { on: x.on, at: +x.at || null }; } catch (e) {} return { on: SWITCHES[key].def, at: null }; };

// { signup: { on, at }, … }: one read, also when several are asked for
export async function allSwitches(env) {
  const { results } = await env.DB.prepare("SELECT k, v FROM config WHERE k LIKE 'SW\\_%' ESCAPE '\\'").all();
  return Object.fromEntries(Object.keys(SWITCHES).map((key) => [key, read(key, (results.find((r) => r.k === "SW_" + key) || {}).v)]));
}
export async function isOn(env, key) {
  const r = await env.DB.prepare("SELECT v FROM config WHERE k = ?1").bind("SW_" + key).first();
  return read(key, r && r.v).on;
}
export async function setSwitch(env, key, on) {
  await env.DB.prepare("INSERT INTO config (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2").bind("SW_" + key, JSON.stringify({ on, at: Date.now() })).run();
}
// for the admin page, in the order above
export const switchList = async (env) => { const all = await allSwitches(env); return Object.entries(SWITCHES).map(([key, { name, about, off }]) => ({ key, name, about, off, ...all[key] })); };
