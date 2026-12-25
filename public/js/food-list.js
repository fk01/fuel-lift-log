/* food-list.js — common Thai dishes with a rounded typical serving, so logging a meal never needs a typed number.
   [Thai, English, kcal, protein g, portion, kind, other names people type]. kind: am breakfast, meal one plate, side eaten with rice,
   add added to a plate, snack, fruit, drink. Every number is an estimate for one ordinary portion and is shown with "~".
   A dish that is also in meal-ideas.js must carry the same numbers there. */
const FOOD_LIST = [
  // breakfast
  ["โจ๊กหมูใส่ไข่", "Rice porridge, pork & egg", 380, 19, "ชาม", "am", ""],
  ["ข้าวต้มปลา", "Rice soup with fish", 300, 20, "ชาม", "am", ""],
  ["ข้าวต้มหมู", "Rice soup with pork", 300, 16, "ชาม", "am", "ข้าวต้มหมูสับ"],
  ["ข้าวเหนียว + หมูปิ้ง 3 ไม้", "Sticky rice + 3 grilled pork skewers", 550, 22, "ชุด", "am", "ข้าวเหนียวหมูปิ้ง"],
  ["ไข่กระทะ", "Pan eggs with sausage", 350, 20, "กระทะ", "am", ""],
  ["ไข่ต้ม 2 ฟอง + ขนมปังโฮลวีต 2 แผ่น", "2 boiled eggs + 2 wholewheat toast", 310, 20, "ชุด", "am", ""],
  ["ปาท่องโก๋", "Fried dough sticks", 260, 4, "2 คู่", "am", "ปาท่องโก๋ ปลาท่องโก๋"],
  ["ต้มเลือดหมู", "Pork blood soup, no rice", 180, 20, "ชาม", "am", "เกาเหลาเลือดหมู"],
  ["แซนด์วิชแฮมชีส", "Ham & cheese sandwich", 320, 14, "ชิ้น", "am", "แซนวิชอบร้อน"],
  // one plate
  ["ข้าวกะเพราไก่ไข่ดาว", "Basil chicken rice + fried egg", 630, 36, "จาน", "meal", "ผัดกะเพรา"],
  ["ข้าวกะเพราไก่ (ไม่ใส่ไข่ดาว)", "Basil chicken rice, no egg", 520, 32, "จาน", "meal", "ผัดกะเพรา"],
  ["ข้าวกะเพราหมูสับไข่ดาว", "Basil minced pork rice + fried egg", 680, 30, "จาน", "meal", "ผัดกะเพรา"],
  ["ข้าวกะเพราหมูกรอบ", "Basil crispy pork rice", 750, 22, "จาน", "meal", "ผัดกะเพรา"],
  ["ข้าวกะเพราเนื้อ", "Basil beef rice", 560, 30, "จาน", "meal", "ผัดกะเพรา"],
  ["ข้าวกะเพราทะเล", "Basil seafood rice", 480, 26, "จาน", "meal", "ผัดกะเพรากุ้ง ผัดกะเพราหมึก"],
  ["ข้าวมันไก่", "Hainanese chicken rice", 610, 36, "จาน", "meal", "ข้าวมันไก่ต้ม"],
  ["ข้าวมันไก่ทอด", "Fried chicken rice", 700, 28, "จาน", "meal", ""],
  ["ข้าวขาหมู", "Pork leg rice", 690, 26, "จาน", "meal", ""],
  ["ข้าวหมูแดง", "Red pork rice", 540, 24, "จาน", "meal", ""],
  ["ข้าวหมูกรอบ", "Crispy pork rice", 660, 20, "จาน", "meal", ""],
  ["ข้าวหมูทอดกระเทียม", "Garlic pork rice", 580, 26, "จาน", "meal", "ข้าวหมูกระเทียม"],
  ["ข้าวหน้าเป็ด", "Roast duck rice", 600, 24, "จาน", "meal", "ข้าวเป็ดย่าง"],
  ["ข้าวผัดหมู", "Fried rice with pork", 580, 20, "จาน", "meal", "ข้าวผัดไก่"],
  ["ข้าวผัดกุ้ง", "Fried rice with shrimp", 550, 20, "จาน", "meal", "ข้าวผัดปู"],
  ["ข้าว + ไข่เจียว", "Omelette on rice", 450, 14, "จาน", "meal", "ข้าวไข่เจียว"],
  ["ข้าวไข่เจียวหมูสับ", "Minced pork omelette on rice", 550, 22, "จาน", "meal", ""],
  ["ข้าวคลุกกะปิ", "Shrimp paste rice", 610, 20, "จาน", "meal", ""],
  ["ข้าวหมกไก่", "Chicken biryani", 600, 28, "จาน", "meal", ""],
  ["ข้าวราดแกง 1 อย่าง", "Rice with one curry", 500, 18, "จาน", "meal", "ข้าวแกง"],
  ["ข้าวราดแกง 2 อย่าง", "Rice with two dishes", 650, 26, "จาน", "meal", "ข้าวแกง"],
  ["ข้าว + อกไก่ย่าง + ผัก", "Rice, grilled chicken breast & greens", 450, 38, "จาน", "meal", "ข้าวอกไก่ อาหารคลีน"],
  ["ข้าว + ปลาย่าง + ผักต้ม", "Rice, grilled fish & greens", 450, 32, "จาน", "meal", "ข้าวปลาย่าง ข้าวปลาทู"],
  ["ส้มตำ + ไก่ย่าง + ข้าวเหนียว", "Papaya salad, grilled chicken & sticky rice", 550, 38, "ชุด", "meal", ""],
  ["ก๋วยเตี๋ยวเส้นเล็กน้ำใส", "Clear noodle soup", 350, 18, "ชาม", "meal", "ก๋วยเตี๋ยวหมู ก๋วยเตี๋ยวน้ำใส"],
  ["ก๋วยเตี๋ยวต้มยำ", "Tom yum noodles", 420, 18, "ชาม", "meal", ""],
  ["ก๋วยเตี๋ยวเรือ", "Boat noodles", 380, 20, "ชาม", "meal", ""],
  ["ก๋วยเตี๋ยวไก่", "Chicken noodle soup", 400, 24, "ชาม", "meal", "ก๋วยเตี๋ยวไก่มะระ ก๋วยเตี๋ยวไก่ตุ๋น"],
  ["บะหมี่หมูแดง", "Egg noodles with red pork", 420, 20, "ชาม", "meal", "บะหมี่เกี๊ยว"],
  ["เย็นตาโฟ", "Pink noodle soup", 380, 16, "ชาม", "meal", ""],
  ["ก๋วยจั๊บ", "Rolled noodle soup", 420, 22, "ชาม", "meal", ""],
  ["ผัดไทยกุ้งสด", "Pad thai with shrimp", 580, 20, "จาน", "meal", "ผัดไท"],
  ["ผัดซีอิ๊ว", "Stir-fried noodles, soy sauce", 650, 22, "จาน", "meal", "เส้นใหญ่ผัดซีอิ๊ว"],
  ["ราดหน้าหมู", "Noodles in gravy with pork", 450, 20, "จาน", "meal", ""],
  ["ก๋วยเตี๋ยวคั่วไก่", "Stir-fried noodles with chicken", 580, 22, "จาน", "meal", "คั่วไก่"],
  ["มาม่าต้มใส่ไข่", "Instant noodles + egg", 400, 14, "ชาม", "meal", "บะหมี่กึ่งสำเร็จรูป"],
  ["มาม่าผัด", "Stir-fried instant noodles", 520, 14, "จาน", "meal", "ผัดมาม่า"],
  ["สุกี้น้ำไก่", "Chicken sukiyaki soup", 350, 25, "ชาม", "meal", "สุกี้น้ำหมู"],
  ["สุกี้แห้งไก่", "Dry chicken sukiyaki", 420, 26, "จาน", "meal", "สุกี้แห้งหมู"],
  ["ขนมจีนน้ำยา", "Rice noodles, fish curry", 420, 14, "จาน", "meal", "ขนมจีนน้ำยากะทิ"],
  ["ข้าวซอยไก่", "Khao soi with chicken", 580, 26, "ชาม", "meal", ""],
  ["หอยทอด", "Crispy mussel pancake", 620, 18, "จาน", "meal", "ออส่วน"],
  ["สลัดอกไก่", "Chicken breast salad", 300, 32, "จาน", "meal", ""],
  ["หมูกระทะ", "Thai barbecue buffet", 1200, 70, "มื้อ", "meal", "บุฟเฟต์ ชาบู ปิ้งย่าง"],
  ["เบอร์เกอร์", "Burger", 500, 25, "ชิ้น", "meal", "แฮมเบอร์เกอร์"],
  ["พิซซ่า 2 ชิ้น", "Pizza, 2 slices", 540, 24, "2 ชิ้น", "meal", ""],
  ["สปาเกตตีคาโบนารา", "Spaghetti carbonara", 650, 22, "จาน", "meal", "สปาเก็ตตี้คาโบนาร่า พาสต้า"],
  // with rice
  ["แกงเขียวหวานไก่", "Green curry with chicken", 300, 18, "ถ้วย", "side", ""],
  ["พะแนงหมู", "Panang curry with pork", 320, 20, "ถ้วย", "side", "แพนง"],
  ["ต้มยำกุ้งน้ำข้น", "Creamy tom yum shrimp", 180, 18, "ถ้วย", "side", "ต้มยำ"],
  ["ต้มข่าไก่", "Chicken coconut soup", 260, 16, "ถ้วย", "side", ""],
  ["แกงส้ม", "Sour curry", 130, 14, "ถ้วย", "side", "แกงส้มชะอมกุ้ง"],
  ["แกงจืดเต้าหู้หมูสับ", "Clear soup, tofu & pork", 150, 14, "ถ้วย", "side", "ต้มจืด"],
  ["ส้มตำไทย", "Papaya salad", 130, 5, "จาน", "side", "ตำไทย ส้มตำปู ตำปูปลาร้า"],
  ["ลาบหมู", "Minced pork salad", 230, 24, "จาน", "side", "ลาบไก่"],
  ["น้ำตกหมู", "Grilled pork salad", 260, 26, "จาน", "side", "คอหมูย่าง"],
  ["ยำวุ้นเส้น", "Glass noodle salad", 250, 16, "จาน", "side", ""],
  ["ผัดผักบุ้งไฟแดง", "Stir-fried morning glory", 180, 4, "จาน", "side", ""],
  ["ผัดผักรวม", "Stir-fried vegetables", 160, 5, "จาน", "side", "ผัดผัก"],
  ["คะน้าหมูกรอบ", "Kale with crispy pork", 420, 16, "จาน", "side", ""],
  ["ไก่ย่าง", "Grilled chicken quarter", 300, 34, "1 น่อง + สะโพก", "side", ""],
  ["ไก่ทอด", "Fried chicken", 290, 20, "ชิ้น", "side", "ไก่ทอดหาดใหญ่ ปีกไก่ทอด"],
  ["ปลานิลเผา", "Grilled tilapia", 200, 34, "ครึ่งตัว", "side", "ปลาเผา"],
  // extras on a plate
  ["ข้าวสวย", "Steamed rice", 240, 4, "จาน", "add", "ข้าวเปล่า ข้าวขาว"],
  ["ข้าวกล้อง", "Brown rice", 230, 5, "จาน", "add", ""],
  ["ข้าวเหนียว", "Sticky rice", 230, 4, "ห่อเล็ก", "add", ""],
  ["ไข่ดาว", "Fried egg", 110, 7, "ฟอง", "add", ""],
  ["ไข่ต้ม", "Boiled egg", 75, 7, "ฟอง", "add", "ไข่ลวก"],
  ["ไข่เจียว", "Omelette", 220, 13, "2 ฟอง", "add", ""],
  ["อกไก่", "Chicken breast", 165, 31, "100 g", "add", "อกไก่ต้ม อกไก่ย่าง"],
  // snacks
  ["หมูปิ้ง", "Grilled pork skewer", 110, 6, "ไม้", "snack", ""],
  ["ลูกชิ้นปิ้ง", "Grilled meatballs", 120, 9, "ไม้", "snack", "ลูกชิ้นทอด"],
  ["ไส้กรอกอีสาน", "Isan sausage", 280, 9, "ไม้", "snack", ""],
  ["ขนมจีบ", "Shumai", 180, 9, "4 ลูก", "snack", "ติ่มซำ"],
  ["ซาลาเปาหมูสับ", "Steamed pork bun", 220, 8, "ลูก", "snack", ""],
  ["แซนด์วิชทูน่า", "Tuna sandwich", 330, 20, "ชิ้น", "snack", ""],
  ["โยเกิร์ต", "Yogurt", 110, 5, "ถ้วย", "snack", ""],
  ["มันหวาน", "Sweet potato", 130, 2, "หัวเล็ก", "snack", "มันม่วง มันเผา"],
  ["มันฝรั่งทอด", "French fries", 320, 4, "กลาง", "snack", "เฟรนช์ฟรายส์"],
  ["ข้าวเหนียวมะม่วง", "Mango sticky rice", 500, 7, "จาน", "snack", ""],
  ["กล้วยทอด", "Fried banana", 260, 2, "3 ชิ้น", "snack", "กล้วยแขก"],
  ["โรตีใส่ไข่", "Roti with egg", 420, 10, "แผ่น", "snack", ""],
  ["ไอศกรีม", "Ice cream", 140, 2, "สกู๊ป", "snack", "ไอติม"],
  ["ขนมปังปิ้งเนยนม", "Buttered toast with milk", 250, 5, "แผ่นหนา", "snack", ""],
  ["ถั่วอบ", "Roasted nuts", 170, 6, "กำมือ", "snack", "อัลมอนด์"],
  // fruit
  ["กล้วยหอม", "Banana", 110, 1, "ลูก", "fruit", ""],
  ["ฝรั่ง", "Guava", 120, 4, "ลูก", "fruit", ""],
  ["แตงโม", "Watermelon", 60, 1, "2 ชิ้น", "fruit", ""],
  ["มะม่วงสุก", "Ripe mango", 150, 1, "ลูก", "fruit", ""],
  ["แอปเปิล", "Apple", 90, 0, "ลูก", "fruit", ""],
  ["ทุเรียน", "Durian", 160, 3, "พูกลาง", "fruit", ""],
  // drinks
  ["ชาเย็น", "Thai iced tea", 300, 3, "แก้ว", "drink", "ชาไทย ชาเย็นนม"],
  ["ชานมไข่มุก", "Bubble milk tea", 380, 3, "แก้ว", "drink", ""],
  ["กาแฟเย็น", "Iced coffee with milk", 240, 3, "แก้ว", "drink", "เอสเย็น คาปูเย็น"],
  ["ลาเต้ไม่หวาน", "Latte, no sugar", 130, 7, "แก้ว", "drink", ""],
  ["อเมริกาโน่", "Americano", 10, 0, "แก้ว", "drink", "กาแฟดำ"],
  ["น้ำอัดลม", "Soft drink", 140, 0, "กระป๋อง", "drink", "โค้ก เป๊ปซี่ สไปรท์"],
  ["น้ำเต้าหู้", "Soy milk", 130, 6, "แก้ว", "drink", "นมถั่วเหลือง"],
  ["นมจืด", "Milk", 130, 7, "กล่อง", "drink", "นมสด"],
  ["เวย์โปรตีน", "Whey protein", 120, 24, "สกู๊ป", "drink", "whey"],
  ["เบียร์", "Beer", 140, 1, "กระป๋อง", "drink", ""],
];
/* a dish that is not in the list: three plate sizes, close to the small, middle and big plates above */
const FOOD_SIZE = { meal: [["จานเล็ก", "Small", 350, 15], ["จานปกติ", "Normal", 550, 22], ["จานใหญ่ หรือของทอด", "Big or fried", 750, 28]],
  snack: [["นิดหน่อย", "A little", 100, 2], ["ปกติ", "Normal", 200, 5], ["เยอะ หรือหวานมัน", "A lot or rich", 350, 7]] };
// the dish names join the dictionary only while the switch "food" is open; closed, nothing in the app changes
function foodWords() { if (feat("food")) FOOD_LIST.forEach(([a, b]) => { if (!EN[a]) EN[a] = b; }); }
foodWords();
// spelling people really type: no tone marks, no silent letters, กระเพรา = กะเพรา
const foodKey = s => String(s || "").toLowerCase().replace(/[ก-ฮ][ิุ]?์/g, "").replace(/[็-๎]/g, "").replace(/กระเพรา|กระเพา|กะเพา(?!ะ)/g, "กะเพรา").replace(/[\s+()]/g, "");
// every word typed must be in the name; names that start with it come first
function findFood(q, mine) {
  const w = String(q || "").trim().split(/\s+/).map(foodKey).filter(Boolean); if (!w.length) return [];
  const hit = (n, more) => { const a = foodKey(n), b = a + "|" + more.split(" ").map(foodKey).join("|") + "|" + more.toLowerCase(); if (!w.every(x => b.includes(x))) return -1; const s = a.replace(/^ข้าว/, ""); return a.startsWith(w[0]) || s.startsWith(w[0]) ? 0 : a.includes(w[0]) ? 1 : 2; };
  const seen = new Set(), out = [];
  (mine || []).forEach(x => { const s = hit(x.n, String(EN[x.n] || "")); if (s >= 0) { seen.add(foodKey(x.n)); out.push({ n: x.n, k: x.k, p: x.p, s: s - 1 }); } });
  FOOD_LIST.forEach(([n, en, k, p, u, , more]) => { if (seen.has(foodKey(n))) return; const s = hit(n, en + " " + more); if (s >= 0) out.push({ n, k, p, u, s }); });
  return out.sort((a, b) => a.s - b.s);
}
