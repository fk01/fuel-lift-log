// Feature switches: on / off for everyone, set by the owner on the admin page (src/routes/admin.js), enforced here on the server.
// A new feature adds one line to SWITCHES (def: false, or feature: 1 when it is named in src/features.js) and asks `await isOn(env, "key")` where it does its work; the admin page
// lists it by itself. Kept in `config` as SW_<key> = {"on":bool,"at":ms}; no row = def. Always read fresh, never through conf(),
// which is remembered for as long as the Worker lives: a switch has to work within minutes without a new deploy.

import { FEATURE_KEYS, features } from "./features.js";

export const SWITCHES = {
  signup: { def: true, name: "รับสมัครคนใหม่", about: "คนที่มีบัญชีแล้วเข้าได้ตามเดิม", off: "คนใหม่จะสมัครไม่ได้ และเห็นข้อความว่ายังไม่เปิดรับ คนที่มีบัญชีแล้วใช้ได้ตามเดิม" },
  push: { def: true, name: "แจ้งเตือนมื้ออาหารบนเครื่อง", about: "ส่งตามเวลามื้อที่ยังไม่ติ๊ก", off: "จะไม่มีใครได้แจ้งเตือนมื้อบนเครื่อง จนกว่าจะเปิดใหม่" },
  telegram: { def: true, name: "แจ้งเตือนทาง Telegram", about: "มื้ออาหารและวันเทรน", off: "บอทจะหยุดส่งแจ้งเตือนทุกคน คนที่เปิดแจ้งเตือนบนเครื่องไว้จะได้ทางนั้นแทน" },
  delete: { def: false, name: "ลบบัญชีเอง", about: "คนในแอปลบบัญชีและข้อมูลของตัวเองได้", off: "ปุ่มลบบัญชีจะใช้ไม่ได้ จนกว่าจะเปิดใหม่ บัญชีที่ลบไปแล้วไม่กลับมา" },   // src/account.js
  // new features: as the Worker variable FEATURES says (src/features.js) until the owner has pressed the switch once
  easy: { feature: 1, name: "3 ครั้งแรกแบบเบา", about: "คนใหม่เริ่มด้วยท่าน้อยและน้ำหนักเบา", off: "คนใหม่จะเจอโปรแกรมเต็มตั้งแต่ครั้งแรก ข้อมูลที่จดไว้อยู่ครบ" },
  safe: { feature: 1, name: "คำแนะนำที่ปลอดภัย", about: "ขั้นต่ำ kcal คนอายุต่ำกว่า 18 และวันพัก", off: "แอปจะไม่กันเป้า kcal ที่ต่ำเกินไป และแสดงตัวเลข kcal กับคนอายุต่ำกว่า 18" },
  step: { feature: 1, name: "เพิ่มน้ำหนักตามช่วงครั้งของท่า", about: "แต่ละท่าใช้ช่วงครั้งของตัวเอง", off: "แอปจะกลับไปใช้เกณฑ์เพิ่มน้ำหนักแบบเดิมทุกท่า" },
  food: { feature: 1, name: "จดอาหารโดยไม่ต้องรู้ kcal", about: "เลือกจากรายการ หรือกะขนาดจาน", off: "ปุ่มจดอาหารจะกลับไปเป็นแบบพิมพ์ kcal เอง อาหารที่จดไว้อยู่ครบ" },
  offline: { feature: 1, name: "เปิดแอปได้ตอนไม่มีเน็ต", about: "เก็บตัวแอปไว้ในมือถือของแต่ละคน", off: "แอปจะเปิดไม่ได้ตอนไม่มีเน็ต ข้อมูลที่จดไว้อยู่ครบ และแจ้งเตือนยังมาตามเดิม" },
};
const def = (env, key) => (SWITCHES[key].feature ? features(env).includes(key) : SWITCHES[key].def);
const read = (env, key, v) => { try { const x = JSON.parse(v); if (x && typeof x.on === "boolean") return { on: x.on, at: +x.at || null }; } catch (e) {} return { on: def(env, key), at: null }; };

// { signup: { on, at }, … }: one read, also when several are asked for
export async function allSwitches(env) {
  const { results } = await env.DB.prepare("SELECT k, v FROM config WHERE k LIKE 'SW\\_%' ESCAPE '\\'").all();
  return Object.fromEntries(Object.keys(SWITCHES).map((key) => [key, read(env, key, (results.find((r) => r.k === "SW_" + key) || {}).v)]));
}
export async function isOn(env, key) {
  const r = await env.DB.prepare("SELECT v FROM config WHERE k = ?1").bind("SW_" + key).first();
  return read(env, key, r && r.v).on;
}
export async function setSwitch(env, key, on) {
  await env.DB.prepare("INSERT INTO config (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2").bind("SW_" + key, JSON.stringify({ on, at: Date.now() })).run();
}
// for the app: which new features are open, and which of the ones that start on are off
export const forApp = (all) => ({ off: Object.keys(all).filter((k) => SWITCHES[k].def && !all[k].on), features: FEATURE_KEYS.filter((k) => all[k].on) });
// for the admin page, in the order above
export const switchList = async (env) => { const all = await allSwitches(env); return Object.entries(SWITCHES).map(([key, { name, about, off }]) => ({ key, name, about, off, ...all[key] })); };
