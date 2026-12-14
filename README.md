# Job Daily Manager (OKJ)

Web App รายงานประจำวันผู้จัดการร้าน — ไฟล์เดียว `index.html` เปิดด้วย Chrome / Edge ได้ทันที ใช้งานออฟไลน์ได้

**ลิงก์ใช้งาน:** https://job-daily-manager.web.app (Firebase Hosting) · สำรอง: https://anuchasingdeeokj-cloud.github.io/job-daily-manager/

## ติดตั้งเป็นแอป (PWA)
- Android / คอม (Chrome, Edge): กดปุ่ม **📲 ติดตั้งแอปบนเครื่องนี้** ที่เมนูซ้าย
- iPhone / iPad: เปิดด้วย Safari → ปุ่มแชร์ → **เพิ่มไปยังหน้าจอโฮม**
- เปิดได้แม้ไม่มีอินเทอร์เน็ต (`sw.js` เก็บหน้าแอปไว้ในเครื่อง) · ไอคอนอยู่ใน `icons/` สร้างใหม่ด้วย `node tools/render-icons.js`

## หน้าในแอป
- รายงานประจำวัน — ยอดขาย, บิล, Per bill/Per head, Void, Complain, Man power, %ค่าแรง, %COG, KDS, การซ่อม ฯลฯ
- บันทึกของเสีย (FM-OPK-05)
- ประวัติรายงาน + ส่งออก Excel (CSV)
- Dashboard ผู้บริหาร (ภาพรวมทุกสาขา + แจ้งเตือน)
- สรุปค่าใช้จ่าย AI
- ประวัติการแก้ไข (ใคร แก้อะไร เมื่อไร)
- ถังขยะ (เก็บ 30 วัน กู้คืนได้)
- ตั้งค่า / สำรอง-กู้คืนข้อมูล (.json)

## หมายเหตุ
- ข้อมูลเก็บใน localStorage ของเบราว์เซอร์แต่ละเครื่อง — ไม่ได้อยู่ใน repo นี้ ควรกด “ดาวน์โหลดไฟล์สำรอง” เป็นประจำ
- โหมดมืด/สว่าง: เริ่มต้นตามการตั้งค่าเครื่อง และจำค่าที่เลือก
- เมื่อปล่อยเวอร์ชันใหม่ ให้แก้ `APP_VERSION` และเพิ่มรายการใน `CHANGELOG` ใน `index.html` — ผู้ใช้จะเห็น popup แจ้งอัปเดต

## ฐานข้อมูลกลาง (Firebase)
- โปรเจกต์ Firebase: `job-daily-manager` — Firestore (คอลเลกชัน `records`) + Authentication (อีเมล/รหัสผ่าน, ปิดการสมัครเอง) + Hosting
- แต่ละสาขาเข้าสู่ระบบที่หน้า "ตั้งค่า / สำรองข้อมูล → ฐานข้อมูลกลาง" ระบบไม่เก็บรหัสผ่านไว้ในเครื่อง
- ใช้งานออฟไลน์ได้ ข้อมูลเก็บในเครื่องก่อน แล้วซิงก์อัตโนมัติ (บันทึก/แก้/ลบ, ทุก 2 นาที, เมื่อกลับมาออนไลน์)
- กฎความปลอดภัยอยู่ใน [firestore.rules](firestore.rules): ต้องล็อกอิน, อีเมลผู้แก้ปลอมไม่ได้, ข้อมูลเก่าทับข้อมูลใหม่ไม่ได้, ห้ามลบเอกสารจริง

### เพิ่มบัญชีสาขา
Firebase Console → Authentication → Users → **Add user** → ใส่อีเมล (เช่น `s01@ohkajhu.com`) และรหัสผ่าน แล้วแจ้งให้สาขานั้น

### Deploy หลังแก้โค้ด
```
firebase deploy --only hosting,firestore:rules
```
(push ขึ้น GitHub ด้วย — GitHub Pages อัปเดตเอง)

### ทดสอบในเครื่องด้วย Emulator
```
firebase emulators:start --only auth,firestore --project demo-okj
node test/seed-emulator.js
node test/serve.js 8811
```

