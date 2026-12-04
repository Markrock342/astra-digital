# Module: หลังบ้านแบบ thewestern (เมนูกลุ่ม · ชุดตาราง · สิทธิ์ทีมงาน · ประวัติ)

ขอบเขต: เมนูหลังบ้าน · ชุดตารางกลาง (หน้า สินค้า/ออเดอร์/ผู้ใช้/audit) · สิทธิ์การเข้าถึงทีมงาน · หน้าประวัติการซื้อ/การชำระเงิน · บทบาทที่ใช้: ADMIN (ทุกอย่าง) · STAFF (ตามบทบาทที่มอบ) · รับงานจาก: ลูกค้า (ผ่าน Owner) → ส่งต่อให้: Mark (รีวิว/merge)

## สถานะปัจจุบันของฟีเจอร์นี้ (Current Status)

- สถานะ: ใช้งานได้ในเครื่อง · commit `1f1c1c9` + `577bff8` บน `feat/admin-backoffice-western` · ยังไม่ push / ไม่มี PR
- ทำอะไรได้แล้ว:
  - เมนู 3 กลุ่ม + แชท (กรองตามสิทธิ์) · ค้นหาคำสั่งใช้รายการเดียวกัน
  - ชุดตาราง: หัวหน้า · ซ่อนคอลัมน์ (จำใน localStorage) · จำนวนต่อหน้า 10/25/50 · ก่อน/ถัดไป + "หน้าที่ N • ทั้งหมด X รายการ"
  - บทบาทกำหนดเอง เข้าถึง/สร้าง/อ่าน/แก้ไข/ลบ ต่อหน้า — บังคับที่ server จุดเดียว
  - ประวัติการซื้อ (ไม่มีรหัส) · ประวัติการชำระเงิน (ADMIN)
- ไฟล์หลัก: `server/staff-roles.mjs` · `server/admin-history.mjs` · `src/AdminNav.tsx` · `src/AdminTable.tsx` · `src/AdminPermissions.tsx` · `src/AdminHistory.tsx`
- สัญญา API: [api-contract-shop.md](../architecture/api-contract-shop.md) หัวข้อ "หลังบ้านแบบ thewestern"
- เทส: unit `staff-roles` 9 · `admin-history` 3 · `admin-list-totals` 3 · e2e `admin-backoffice.spec.mjs` 5 · wrangler `scripts/wrangler-local-staff-roles-smoke.mjs` 22 · mutation `tests/mutations/ADMIN-BO-WESTERN.json` 6 (local-only)

## งานที่เพิ่งทำเสร็จ (Recently Completed)

- 2026-12-04 · `ADMIN-BO-WESTERN` · `1f1c1c9` — server: staff roles · gate · purchase history API · `total`
- 2026-12-04 · `ADMIN-BO-WESTERN` · `577bff8` — UI: เมนูกลุ่ม · ชุดตาราง · หน้าสิทธิ์ · หน้าประวัติ · e2e
- รายงาน: [MARK_REPORT_ADMIN_BACKOFFICE_WESTERN](../database/MARK_REPORT_ADMIN_BACKOFFICE_WESTERN.md)

## บันทึกการแก้บัค (Bug & Troubleshooting Log)

| วันที่ | อาการ | สาเหตุ | วิธีแก้ | เทสที่ครอบ |
|--------|-------|--------|---------|-----------|
| 2026-12-04 | STAFF baseline เปิด `GET /api/admin` ได้ | normalize บังคับ `access` เมื่อมี action | flag อิสระ · UI ติ๊กเข้าถึงให้ | `built-in role keeps today's STAFF rights` |
| 2026-12-04 | mutant "baseline ก็ยกเป็น ADMIN" รอด | ไม่มีเทสข้อมูลเงินฝั่ง STAFF | เทส `spentSatang` ไม่โผล่ | `rights the old STAFF already had…` |
| 2026-12-04 | หน้าใหม่ขึ้น "ไม่พบหน้านี้" | tab ไม่อยู่ใน known tabs | เพิ่มใน `Admin.tsx` | e2e เมนู |
| 2026-12-04 | ชื่อ+อีเมลลูกค้าติดกัน | `.reference-table td > div small` inline-block (มีบน main) | rule เฉพาะ `.merchant-customer-cell small` | ภาพ evidence |
| 2026-12-04 | e2e เดิมกดผิดปุ่ม / label ชน | เมนู "…บันทึกการทำรายการ" · ช่อง "สิทธิ์การเข้าถึงของ…" | scope `main` · ช่องใหม่ชื่อ "บทบาทของ …" | `admin-lists.spec` 19/19 |
| 2026-12-04 | `npx prettier` ฟอร์แมตทั้งไฟล์ | repo ไม่มี prettier config | คืนไฟล์แล้วแก้ใหม่ — **ห้ามรัน prettier กับไฟล์เดิม** | — |

## สิ่งที่ยังค้างอยู่และปัญหาที่ทราบ (Pending & Known Issues)

- route หลังบ้านใหม่ต้องเพิ่มใน `ROUTE_RULES` (ไม่งั้นติ๊กสิทธิ์ไม่มีผล) · route เงินใหม่ต้องเพิ่มใน `ADMIN_ONLY`
- ยังไม่ได้พิสูจน์: มือถือ 320/430 · ร้านจริง · เวลา `COUNT` ที่ ~10k แถว
- `ensureStaffRoles` แทน migration ไฟล์ — รอ Mark ตัดสิน
- ประวัติการชำระเงินบนร้านทดสอบไม่แสดงเติมเงิน (`DEMO_CREDIT` ถูกตัดตามกติกา)

## Checklist งานต่อไป (Next Steps)

- [ ] Owner สั่ง push + เปิด PR
- [ ] Mark รีวิว gate สิทธิ์ + ตัดสิน migration
- [ ] ลูกค้า/Owner ทดลองสร้างบทบาทจริงกับทีมงาน 1 คน
