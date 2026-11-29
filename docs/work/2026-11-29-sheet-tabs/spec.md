# Spec: sheet tabs
## หน้าจอ / พฤติกรรม
- Sheet (ยังไม่เล่น): หัว + สรุป, segmented tabs `Exercises | History` (เส้นเหลืองใต้ tab ที่เลือก), ปุ่มล่าง Close | ▶ Start เหมือนเดิม.
- Exercises: การ์ดต่อท่า — `n  ชื่อ` / `[sets] × [reps]  ↑ ↓ ⇄ 🗑`. sets 1–10, reps ข้อความ (เช่น 8-12). ⇄ = เลือกจากคลังท่า (sets/reps เดิม). 🗑 ถามยืนยัน, เหลือท่าเดียวลบไม่ได้.
  ใต้รายการ: `+ เพิ่มท่า` (sets/reps ตามท่าสุดท้าย) · `แก้โปรแกรมเต็ม ›` (program editor, ปิดแล้วกลับ sheet).
- History: ตาราง LAST ต่อท่า (เดิม) + `✎ ใส่ย้อนหลัง`.
- Tab ที่เลือกจำใน localStorage `tw-tab` (default Exercises).
## ข้อมูล (localStorage / D1 / sync)
- แก้ `PROGS[k].ex` แล้ว `saveProgs()` (progs → D1 settings เหมือนเดิม). workout ของโปรแกรมนี้ที่กำลังเล่น: ท่าที่เปลี่ยน/ลบ/แก้ sets ล้าง draft ของท่านั้น.
## ข้อความ (TH / EN)
- ท่า / Exercises · ประวัติ / History · เพิ่มท่า / Add exercise · แก้โปรแกรมเต็ม / Full editor · โปรแกรมต้องมีอย่างน้อย 1 ท่า / A program needs at least 1 exercise
## กรณีพิเศษ
- ท่า locked (ถ้าเปิดใช้) → 🔒 ไม่มี ⇄ 🗑.
## ภาพ mockup
- `mockup.jpg`
