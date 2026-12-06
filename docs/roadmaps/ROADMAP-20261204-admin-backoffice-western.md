# ROADMAP — ปรับหลังบ้านตามแบบ thewestern

| ฟิลด์ | ค่า |
|--------|-----|
| Brief | `BRIEF-20261204-admin-backoffice-western` |
| สถานะ | **Approved 2026-12-04** (Owner อนุมัติแผนใน Plan Mode) |
| กำหนดส่ง | — |
| ฐานโค้ด | `feat/admin-backoffice-western` จาก origin/main `aa92bc5` |

## Context
ลูกค้า (ผ่าน Owner) ขอ: "หน้าจัดการหลังบ้าน, จัดการสินค้า, จัดการออเดอร์, จัดการผู้ใช้, จัดการสิทธิ์เข้าถึงสำหรับทีมงาน, ประวัติการซื้อ, ประวัติการชำระเงิน อยากได้ประมาณนี้ (thewestern.rdcw.xyz)"
สำรวจเว็บอ้างอิงแล้ว (`/manager`): แถบหลังบ้านมี 3 ดรอปดาวน์ (หน้าแรก/สถิติ · จัดการ/แก้ไข แบบ mega-menu 2 คอลัมน์มีคำอธิบาย · ประวัติ/บันทึก), หน้ารายการแบบเดียวกันทุกหน้า (eyebrow อังกฤษ + หัวข้อไทย · ค้นหาเร็ว · ชิปตัวกรอง · แสดงคอลัมน์ · จำนวนต่อหน้า · หัวคอลัมน์ "Name / ชื่อ" · ปุ่มแถว · "หน้าที่ 1 • ทั้งหมด N รายการ" · ส่งออก), และ **สิทธิ์การเข้าถึงแบบกำหนดเอง** (บทบาท + เมทริกซ์ เข้าถึง/สร้าง/อ่าน/แก้ไข/ลบ ต่อโมดูล)
ของเราตอนนี้: แถบแนวนอน 9 แท็บ (`MerchantHeader` ใน `src/Stores.tsx`) · รายการไม่มียอดรวม/เลขหน้า/ซ่อนคอลัมน์ · สิทธิ์มีแค่ ADMIN/STAFF ตายตัว (`server/auth-policy.mjs`) · ไม่มีหน้าประวัติการซื้อรายชิ้น
หลักออกแบบ: **ใช้โครง/พฤติกรรมของเขา แต่สไตล์ของเรา** (สีน้ำเงิน `--brand #1534ff`, ฟอนต์/การ์ดเดิมใน `src/admin-shell.css`) · ไม่ลบหน้าที่มีอยู่ · route เดิม `/admin/...` ใช้ได้ต่อ (เทส e2e เดิมต้องผ่าน) · หลังบ้านไทยอย่างเดียว · ไม่คัดลอกข้อมูลลูกค้าจากเว็บอ้างอิง

## Phase 1 — โครงหลังบ้าน + ชุดตารางกลาง
**M1.1 แถบเมนูใหม่** (`src/Stores.tsx` MerchantHeader, `src/admin-shell.css`)
- แทนแถบ 9 แท็บด้วย 3 กลุ่มดรอปดาวน์ + ลิงก์ แชท ตรง:
  - หน้าแรก/สถิติ → ภาพรวม · รายงาน
  - จัดการ/แก้ไข (mega-menu ชื่อ+คำอธิบาย) → สินค้า · หมวดหมู่ · คูปอง · ออเดอร์ · ผู้ใช้(ลูกค้า) · ทีมงาน · สิทธิ์การเข้าถึง · การเงิน · ตั้งค่า
  - ประวัติ/บันทึก → ประวัติการซื้อสินค้า · ประวัติการชำระเงิน · ประวัติการแก้ไขหลังบ้าน (audit)
- คีย์บอร์ด (Esc/Tab), คลิกนอกปิด, มือถือ = เมนูเต็มจอแบบ accordion · รายการเมนูกรองตามสิทธิ์ (Phase 3)
**M1.2 ชุดตารางกลาง** `src/AdminTable.tsx` (ใหม่) ต่อยอด `useCursorList`/`FilterBar`/`MoreRow`/`downloadCsv` ใน `src/AdminLists.tsx`
- หัวหน้า (eyebrow + title + ปุ่มขวา) · ค้นหาเร็ว · ชิปตัวกรอง (popover) · "แสดงคอลัมน์" (จำใน localStorage) · จำนวนต่อหน้า 10/25/50 · เลื่อนหน้าก่อน/ถัดไปด้วย cursor stack + "หน้าที่ N • ทั้งหมด X รายการ" · checkbox + แถบ bulk · โหมดการ์ดบนมือถือ (`data-label` เดิม)
- Server: เพิ่ม `total` (COUNT ด้วยเงื่อนไขเดียวกัน, หน้าแรกเท่านั้น) ใน list API ที่ใช้: products · orders · customers · audit · history ใหม่ — ไม่เปลี่ยนรูปแบบเดิม (เพิ่มฟิลด์อย่างเดียว)
- Prove: unit `total` ถูกตามตัวกรอง · e2e เปิดเมนู/คลิกไปทุกหน้า desktop+390

## Phase 2 — หน้าจัดการ สินค้า / ออเดอร์ / ผู้ใช้
ย้าย AdminProducts (:1937) · AdminOrders (:321) · AdminCustomers (:1230) ไปใช้ AdminTable — **คงฟังก์ชันเดิมทั้งหมด** (bulk, เติมสต็อก, ตัวกรอง, CSV, ลิงก์รายละเอียด)
- สินค้า: Name/ชื่อ (รูป+ชื่อ+หมวด) · ราคา · สถานะ · ประเภท(พร้อมส่ง/พรีออเดอร์) · สต็อก · ขายแล้ว · แก้ไขเมื่อ · ปุ่ม แก้ไข/ทำสำเนา(ถ้ามี API)/เติมสต็อก/เปิด
- ออเดอร์: สินค้า · ผู้ใช้ · สถานะ · หมายเหตุ · ยอด · สร้างเมื่อ · ชิป สถานะ/หมวด/ประเภท + "แสดงออเดอร์ที่เสร็จสิ้น" · รีเฟรช · ส่งออก
- ผู้ใช้: ชื่อ · อีเมล · บทบาท/ตำแหน่ง · ยอดเงิน (ADMIN เท่านั้น — กติกาเดิม `seesMoney`) · สมัครเมื่อ · หน้าแก้ไขเดิม + ช่องเลือกสิทธิ์ทีมงาน
- Prove: e2e `admin-lists.spec.mjs` เดิมผ่าน (ปรับ selector เท่าที่จำเป็น) + เคสคอลัมน์/เลขหน้า

## Phase 3 — สิทธิ์การเข้าถึงสำหรับทีมงาน (ส่วนเสี่ยงสูงสุด)
**M3.1 Schema** — `ensureStaffRoles` (แบบ `ensure*` ที่โปรเจกต์ใช้กับตารางใหม่ล่าสุด) เรียกใน `server/commerce.mjs` และ `cloud/worker.mjs` คู่กัน:
`staff_roles(id, name, description, permissions TEXT JSON, built_in, created_at, updated_at)` + `users.staff_role_id` · seed บทบาทระบบ "พนักงาน" = สิทธิ์ STAFF ปัจจุบันทุกประการ (ไม่มีอะไรเปลี่ยนสำหรับทีมงานที่มีอยู่)
**M3.2 บังคับสิทธิ์ฝั่ง server** — `server/permissions.mjs` (ใหม่)
- ตารางโมดูล: dashboard · reports · products · categories · stock · coupons · orders · customers · reviews · chat · history.purchases · history.payments · history.audit — แต่ละโมดูลมี access/create/read/update/delete
- ตาราง route→(module, action) จาก method + prefix ใช้ที่จุดเดียวใน `api-handler.mjs` (ก่อน sub-router ~บรรทัด 380) · **ADMIN ผ่านเสมอ** · STAFF: ไม่มีสิทธิ์ → 403 · มีสิทธิ์ → ยก gate เฉพาะ request ที่ route ตรง map
- **ไม่ให้มอบได้** (ADMIN เท่านั้นเสมอ): การเงิน/ถอนเงิน · ตั้งค่าร้าน · ทีมงาน+สิทธิ์ · backup/integrations · route ที่ไม่อยู่ใน map = กติกาเดิม (default-deny ต่อการยกสิทธิ์)
- รหัส/ไอดีที่ส่งแล้ว: เปิดดูต้องมีสิทธิ์ orders.read + audit เดิมยังทำงาน
- `/api/me` คืน `permissions` ที่ server คำนวณ (client ใช้ซ่อนเมนูเท่านั้น ไม่ใช่ความจริง)
**M3.3 API + UI** — `GET/POST /api/admin/staff-roles`, `PATCH/DELETE /:id` (ADMIN, audit `STAFF_ROLE_*`, ห้ามลบบทบาทระบบ/บทบาทที่ยังมีคนใช้ → 409) · `PATCH /api/admin/team/:id/role` รับ `staffRoleId` · หน้า "สิทธิ์การเข้าถึง" รายการ + หน้าแก้ไข (ชื่อ · คำอธิบาย · เมทริกซ์ติ๊ก แยกกลุ่ม · ติ๊กทั้งกลุ่ม · กลับไปค่าเดิม)
- Prove: unit เชิงลบครบ (401 · 403 STAFF ไม่มีสิทธิ์ · STAFF มีสิทธิ์ผ่านเฉพาะโมดูลนั้น · มอบการเงินไม่ได้ · client ส่ง permissions ถูกทิ้ง · ลบบทบาทระบบ 409) · mutation ไม่กี่ mutant ที่ตัวตัดสินสิทธิ์ · Miniflare + `wrangler dev --local` smoke (ตารางใหม่บน DO)

## Phase 4 — หน้าประวัติ
- **ประวัติการซื้อสินค้า** `GET /api/admin/history/purchases` (ใหม่): 1 แถว/ชิ้นที่ส่งแล้ว (`inventory` join `ORDER_UNION` ใน `server/admin-list-apis.mjs`) — สินค้า+ตัวเลือก · ผู้ใช้ · เลขคำสั่งซื้อ · วันที่ซื้อ · ปุ่ม "ดูข้อมูล" → หน้าออเดอร์เดิม · **ไม่ส่งรหัส/ไอดีในรายการหรือ CSV** · ตัวกรอง ช่วงวัน/สินค้า/ลูกค้า + ค้นหา + total + CSV
- **ประวัติการชำระเงิน**: ใช้ `GET /api/admin/transactions` เดิม (ตัวกรอง kind/status/direction/customer/วัน + CSV มีครบ) ทำหน้าแบบใหม่: ผู้ใช้ · ประเภท(เติมเงิน/ชำระออเดอร์/คืนเงิน) · ช่องทาง · ยอด · สถานะ · เวลา — ยังเป็นสิทธิ์ ADMIN (การเงิน)
- **ประวัติการแก้ไขหลังบ้าน**: ใช้ `GET /api/admin/audit` เดิม (scope=staff) หน้าแบบใหม่ + ตัวกรองประเภท
- Prove: unit purchases (ขอบเขต/ไม่รั่วรหัส/ตัวกรอง/CSV) · e2e 3 หน้า

## Phase 5 — ปิดงาน
- Prove กระชับ: `npm test` 1 รอบ · `npm run build` · `npm run test:e2e` 1 รอบ · local จริง desktop + 390 ทุกหน้าที่เปลี่ยน (ภาพเก็บ `docs/database/evidence-admin-backoffice-western/`) · wrangler local smoke (เพราะแตะ DO schema) — ทั้งหมดผ่าน `scripts/prove.py`
- รายงาน Mark: `MARK_REPORT_ADMIN_BACKOFFICE_WESTERN.md` (ทุกไฟล์/API/สคีมาที่เปลี่ยน · สิ่งที่ยังไม่ได้พิสูจน์ · เกณฑ์ที่ต้องคนเทส) + รายงานแยก `MARK_REPORT_STALE_QC_BRANCH.md` (branch `qc/nott-round2-ladder`: แนะนำ cherry-pick เฉพาะ `83476e9` แก้ CRLF 1 บรรทัดใน `tests/order-list.spec.mjs`; อีก 4 commit เป็น merge ที่ Mark รวมแล้ว) ให้ Mark ตัดสิน
- อัปเดต CURRENT.md · changelog · brief · ลบข้อมูลที่ crawl เว็บอ้างอิง (`scratchpad/ref/` รวม chrome-profile ที่มี cookie)

## Git
branch `feat/admin-backoffice-western` จาก origin/main · commit แยกต่อ Phase (โค้ด/เทส แยกจาก docs) · ไม่ push/ไม่เปิด PR จนกว่า Owner สั่ง · ไม่ deploy
(ถ้า Mark อยากรีวิวทีละก้อน แตกเป็น 2 PR ได้ภายหลัง: UI shell+lists+history / permissions)

## ความเสี่ยงและการตัดสินใจ
- สิทธิ์: gate กระจาย ~300 จุด → ไม่ไล่แก้ทุกจุด ใช้ map ที่ router + ยกสิทธิ์เฉพาะ route ใน map (ย้อนกลับได้ ทดสอบได้) · การเงิน/ตั้งค่า/ทีมงาน ล็อก ADMIN
- schema ใช้ `ensure*` (ตามแบบงานใหม่ล่าสุด) แทน migration 012 — ไม่แตะไฟล์ migration เก่า
- e2e เดิมพึ่ง selector แถบนำทาง → ปรับเท่าที่จำเป็น ห้ามลบเคส
- ไม่ทำ: สินค้าสุ่ม/วงล้อ · การแจ้งเตือน · MCP · สิทธิพิเศษลูกค้า (ลูกค้าไม่ได้ขอ)
