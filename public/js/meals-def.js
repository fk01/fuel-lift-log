/* meals-def.js — the default daily menu, for an account with no meal plan of its own. Shared by the app (food.js)
   and the Worker (src/meal-plan.js: reminders). Plain script: sets globalThis.MEALS_DEF. Loads before food.js. */
globalThis.MEALS_DEF=[
 {id:"m1",time:"08:00",name:"เช้า",k:560,p:45,c:78,f:7,items:["Iso Soy 2 สกู๊ป + Mass 2 สกู๊ป ชงน้ำ","กล้วย 2 ลูก"]},
 {id:"v1",time:"08:15",name:"วิตามินหลังมื้อเช้า",k:0,p:0,vit:1,items:["วิตามินชุดเช้า"]},
 {id:"m2",time:"12:30",name:"กลางวัน",k:444,p:31,c:50,f:13,items:["ข้าวกล้อง 150 g","เนื้อวัว 90% 100 g","ไข่ต้ม 1 + ผัก 1-2 ถ้วย"]},
 {id:"m3",time:"15:00",name:"บ่าย",k:500,p:48,c:38,f:17,items:["Iso Soy 2 สกู๊ป + Mass 2 สกู๊ป ชงน้ำ","อัลมอนด์ / ถั่วอบ 1 กำมือ (~25 g)"]},
 {id:"m4",time:"19:00",name:"เย็น (มื้อสุดท้าย)",k:388,p:34,c:48,f:6,items:["ข้าวกล้อง 150 g","ปลาหรืออกไก่ 100 g","ไข่ต้ม 1 + ผัก 1-2 ถ้วย"]},
 {id:"v2",time:"19:15",name:"วิตามินหลังมื้อเย็น",k:0,p:0,vit:1,items:["วิตามินชุดเย็น"]},
 {id:"m5",time:"21:00",name:"หลังเวท / ก่อนนอน",k:140,p:30,c:2,f:2,items:["Iso Soy 2 สกู๊ป ชงน้ำ"]},
];
