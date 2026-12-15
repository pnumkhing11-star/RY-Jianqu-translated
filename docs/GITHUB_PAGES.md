# เปิดใช้งาน GitHub Pages สำหรับทดสอบบน iPhone

เว็บไซต์นี้เป็น static site ไม่มี backend และไม่มีขั้นตอน build

## เปิด Pages ครั้งแรก

1. เปิด repository: https://github.com/pnumkhing11-star/RY-Jianqu-translated
2. เข้า Settings
3. เลือก Pages ในเมนู Code and automation
4. ในส่วน Build and deployment เลือก Deploy from a branch
5. เลือก Branch: main และ Folder: /(root)
6. กด Save แล้วรอ GitHub สร้างเว็บไซต์

เมื่อเผยแพร่สำเร็จ URL จะเป็น:
https://pnumkhing11-star.github.io/RY-Jianqu-translated/

## ทดสอบจาก iPhone

1. เปิด URL ข้างต้นด้วย Safari
2. กดปุ่มเลือกไฟล์ แล้วเลือกภาพโน้ตจาก Photos หรือ Files
3. ทดลอง OMR และแก้ไขตำแหน่ง/ระดับเสียงที่ตรวจผิด
4. กดสร้างภาพพร้อม Jianpu แล้วดาวน์โหลด PNG
5. เปิดไฟล์ PNG ที่บันทึกไว้ใน Photos เพื่อตรวจตำแหน่งและรูปแบบ

## ความเป็นส่วนตัว

- Repository และหน้าเว็บที่เผยแพร่ผ่าน GitHub Pages เป็นสาธารณะ ทุกคนที่มี URL สามารถเปิดหน้าเว็บและดู source code ได้
- การเผยแพร่หน้าเว็บไม่ได้หมายความว่าไฟล์โน้ตที่เลือกจะถูกส่งไป GitHub: ตัวแปลง OMR ทำงานในเบราว์เซอร์
- อย่าใส่ไฟล์โน้ตส่วนตัวที่ไม่ต้องการให้ผู้อื่นเห็นลงใน repository
- อย่าเพิ่ม analytics, backend, external conversion API หรือการอัปโหลดไฟล์โดยไม่ได้ตัดสินใจใหม่
- การประมวลผลในเบราว์เซอร์ยังอาจมีข้อจำกัดด้านหน่วยความจำและความเร็วบน iPhone

## ค่าใช้จ่าย

GitHub Pages สำหรับ repository สาธารณะบน GitHub Free ใช้ได้โดยไม่มีค่า hosting เพิ่มเติม ภายใต้ข้อกำหนดและขีดจำกัดของ GitHub
