# Spec: ใส่เซ็ตย้อนหลัง
## หน้าจอ / พฤติกรรม
- Sheet โปรแกรม (ยังไม่เล่น): ใต้ตาราง LAST มีปุ่ม `✎ ใส่ย้อนหลัง / Log a missed workout`. แตะตารางท่าไหนก็เปิด editor เลื่อนไปท่านั้น.
- ท่าไม่ติ๊ก = พับเหลือชื่อ (แตะชื่อ/ช่องติ๊กเพื่อเปิด) — sheet ไม่ยาวเกิน.
- Editor (sheet เดิม): หัว "Push B · ใส่ย้อนหลัง", บรรทัดอธิบาย, เลือกวัน: chip วันนี้ / เมื่อวาน + date input (max = วันนี้, default เมื่อวาน).
- ทุกท่า: ปุ่มติ๊ก (เล่น / ไม่ได้เล่น) + ชื่อ + target, แถวเซ็ต `n  [kg]  ×  [reps]`, `+ เซ็ต` `− เซ็ต`.
  - มี LAST → เติมเลขนั้น, ติ๊กไว้. ไม่มี → ไม่ติ๊ก (พับ), ช่องว่าง, reps target เป็น hint (placeholder) — แถวไม่ใส่ reps ไม่บันทึก.
- ปุ่มล่าง: ยกเลิก (กลับ sheet) | ✓ บันทึก. ไม่มีท่าไหนติ๊ก → toast.
- หลังบันทึก: toast "บันทึก Push B · 28 พ.ย.", render ใหม่. ถ้าวันอื่นที่ไม่ใช่วันนี้ และวันนี้ยังไม่ได้เล่น weights → rotation คำนวณใหม่ (ต่อไปเลื่อนตาม).
## ข้อมูล (localStorage / D1 / sync)
- `gymlog` record เดิม: `{date, prog, ex:{id:[{kg,reps}]}, names, loc, pn, back:1}` (`at` ถ้าวันนี้). sync เดิม (id `g-date-prog`).
- มีบันทึก (date, prog) อยู่แล้ว → แทนเฉพาะท่าที่ติ๊ก, ท่าอื่นคงไว้.
- kg เก็บหน่วย kg (`fromDisp` ตาม unit ของท่า).
## ข้อความ (TH / EN)
- ใส่ย้อนหลัง / Log a missed workout · ลืมจด? ใส่เซ็ตที่เล่นไปแล้ว — เลขเริ่มจากครั้งก่อน / Forgot to log? Enter what you did — numbers start from last time
- วันนี้ / Today · เมื่อวาน / Yesterday · เซ็ต / Set · บันทึก / Save · ยกเลิก / Cancel
- มีบันทึกวันนั้นแล้ว — จะอัปเดตท่าที่ติ๊ก / Already logged that day — ticked exercises get updated
## กรณีพิเศษ
- BW ท่า (kg ว่าง/0) → บันทึก kg 0. แถว reps ว่าง → ข้าม.
- วันอนาคต → ไม่ได้ (max).
## ภาพ mockup
- `mockup.jpg` (ถ่ายจาก build จริง)
