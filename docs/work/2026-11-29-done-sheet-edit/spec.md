# Spec
## หน้าจอ / พฤติกรรม
- Sheet วันที่เล่นแล้ว: หัว "Push A · 29 Nov" + สรุป, tabs `Logged | Exercises` (เปิดที่ Logged ทุกครั้ง).
- Logged: ตาราง SET·KG·REPS, Undo this entry, Edit sets | ↗ Share image (เดิม).
- Exercises: บรรทัดอธิบาย "Edits the program for next time — what you logged stays as it is", รายการท่าแบบ C (▶, กาง − sets + / − reps +, Change, Move, Remove), + Add exercise, Full editor ›; ปุ่มล่าง Close (ไม่มี Start).
## ข้อมูล (localStorage / D1 / sync)
- แก้ `PROGS[k].ex` เท่านั้น. บันทึก (`gymlog`) ไม่เปลี่ยนเซ็ต — ก่อนลบ/เปลี่ยนท่า ใส่ `names[id]` ให้บันทึกเก่าที่ยังไม่มีชื่อท่านั้น (เพิ่มชื่ออย่างเดียว) เพื่อให้ยังโชว์ชื่อเดิม.
- Edit sets ของบันทึกใช้ท่าจากบันทึกเอง (`historyDraft`) — ไม่ขึ้นกับโปรแกรม.
## ข้อความ (TH / EN)
- ที่เล่นแล้ว / Logged · ท่า / Exercises · แก้ท่าของโปรแกรม — มีผลครั้งถัดไป, ที่เล่นไปแล้วไม่เปลี่ยน / Edits the program for next time — what you logged stays as it is
## ภาพ mockup
- `mockup-logged.jpg`, `mockup-exercises.jpg`
