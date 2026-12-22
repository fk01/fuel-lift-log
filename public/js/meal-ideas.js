/* meal-ideas.js — example Thai dishes per meal slot (review round 2, A5): a new plan's meals only carry a kcal / protein
   target, so Eat shows what a plate of about that size looks like, and "Change" offers them for one tap.
   Numbers are rounded typical servings, always shown with "~"; they are examples, never logged unless picked. */
const MEAL_IDEAS = {
  am: [["โจ๊กหมูใส่ไข่", "Rice porridge, pork & egg", 380, 19], ["ข้าวต้มปลา", "Rice soup with fish", 300, 20], ["ไข่ต้ม 2 ฟอง + ขนมปังโฮลวีต 2 แผ่น", "2 boiled eggs + 2 wholewheat toast", 310, 20], ["ข้าว + ไข่เจียว", "Omelette on rice", 450, 14], ["ข้าว + อกไก่ย่าง + ผัก", "Rice, grilled chicken breast & greens", 450, 38]],
  meal: [["ข้าวกะเพราไก่ไข่ดาว", "Basil chicken rice + fried egg", 630, 36], ["ข้าวมันไก่", "Hainanese chicken rice", 610, 36], ["ข้าวกะเพราไก่ (ไม่ใส่ไข่ดาว)", "Basil chicken rice, no egg", 520, 32], ["ส้มตำ + ไก่ย่าง + ข้าวเหนียว", "Papaya salad, grilled chicken & sticky rice", 550, 38], ["ข้าว + ปลาย่าง + ผักต้ม", "Rice, grilled fish & greens", 450, 32], ["สุกี้น้ำไก่", "Chicken sukiyaki soup", 350, 25], ["ก๋วยเตี๋ยวเส้นเล็กน้ำใส", "Clear noodle soup", 350, 18]],
  snack: [["นมจืด 1 กล่อง + ไข่ต้ม 1 ฟอง", "Milk + 1 boiled egg", 210, 14], ["กล้วย 1 ลูก + เวย์ 1 สกู๊ป", "Banana + 1 scoop whey", 220, 25], ["โยเกิร์ต + กล้วย", "Yogurt + banana", 200, 8], ["ไข่ต้ม 2 ฟอง", "2 boiled eggs", 150, 13], ["แซนด์วิชทูน่า", "Tuna sandwich", 330, 20]],
};
// slot of a meal: a small one between meals is a snack, before 11:00 breakfast, anything else a main meal
function mealSlot(m) { const h = +String(m.time || "").split(":")[0], k = +m.k || 0; if (/ว่าง|ก่อนนอน|snack|bed/i.test(m.name || "")) return "snack"; return h && h < 11 ? "am" : k && k < 300 ? "snack" : "meal"; }
// the n dishes closest to this meal's kcal target
function mealIdeas(m, n) { const k = +m.k || 0, th = typeof lang !== "undefined" && lang === "th";
  return MEAL_IDEAS[mealSlot(m)].map(([a, b, kc, p]) => ({ n: th ? a : b, key: a, k: kc, p })).sort((x, y) => Math.abs(x.k - k) - Math.abs(y.k - k)).slice(0, n || 3); }
// a meal's foods as one dish name: "ข้าวกล้อง + เนื้อวัว + ไข่ต้ม" (amounts dropped), instead of only its first ingredient
function dishName(m) { const its = (m.items || []).map(x => String(typeof t === "function" ? t(x) : x)); if (!its.length) return "";
  if (its.length === 1) return its[0];
  const cut = s => s.split(/\s*[/+(]\s*/)[0].replace(/\s*~?\d+([.,–-]\d+)?\s*(%|g|กรัม|ถ้วย|ลูก|ฟอง|สกู๊ป|กำมือ|ชิ้น|แผ่น|ช้อน|ml|cups?|scoops?|pcs?)?(?=\s|$)/gi, "").replace(/\s+/g, " ").trim() || s;
  return [...new Set(its.map(cut))].slice(0, 3).join(" + "); }
// picked dishes are stored by their Thai name, like the default foods, so they follow the language
if (typeof EN !== "undefined") Object.values(MEAL_IDEAS).flat().forEach(([a, b]) => { if (!EN[a]) EN[a] = b; });
