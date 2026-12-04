# รายงานส่ง Mark — หลังบ้านใหม่ตามเว็บอ้างอิงลูกค้า

| ฟิลด์ | ค่า |
|--------|-----|
| ถึง | Mark |
| จาก | NOTT (Agent) |
| วันที่ | 2026-12-04 |
| Brief | `BRIEF-20261204-admin-backoffice-western` (local-only) |
| Roadmap | [ROADMAP-20261204-admin-backoffice-western](../roadmaps/ROADMAP-20261204-admin-backoffice-western.md) (Owner Approve 4 ธ.ค.) |
| PR | ยังไม่เปิด — รอ Owner สั่ง push |
| Branch | `feat/admin-backoffice-western` (ไม่มี upstream — push ไป `main` ไม่ได้โดยไม่ตั้งใจ) |
| ฐาน | `main` @ `aa92bc5` (PR #131) |
| Commits | `1f1c1c9` server + เทส · `577bff8` UI + e2e · (docs commit แยก) |
| Deploy | **ไม่ทำ** (Mark ตัดสิน) |
| รายงานคู่ | [MARK_REPORT_STALE_QC_BRANCH](MARK_REPORT_STALE_QC_BRANCH.md) — branch ค้าง `qc/nott-round2-ladder` ให้ Mark ตัดสิน |

## 0. คำตัดสิน

| มุม | ผล |
|-----|-----|
| ครบตามที่ลูกค้าขอ 7 ข้อ | **ผ่าน** (ตาราง §1) |
| `npm test` | **507/507** (เพิ่ม 15 เทสใหม่ใน 3 ไฟล์) |
| `npm run build` (tsc + vite) | ผ่าน |
| e2e ทั้งชุด | 193 ผ่าน · 3 ล้ม (1 เป็นของเรา แก้แล้ว · 2 ล้มบน `main` สะอาดด้วย — §4) · spec ใหม่ 5/5 · `admin-lists` + spec ใหม่รันซ้ำ 19/19 |
| wrangler dev --local (DO จริง) | smoke ใหม่ **22/22** · `qa:wrangler-local` เดิม 11/11 |
| Mutation ตัวตัดสินสิทธิ์ | **6/6 caught** (รอบแรก 5/6 → เพิ่มเทส) |
| มือถือ 390 | ไม่มีเลื่อนข้าง (overflow 0) ทุกหน้าใหม่ · ภาพใน evidence |

ระดับเทส: "Prove กระชับ" ตามที่ Owner สั่ง (ไม่รันซ้ำ ×2/×3 · มือถือ 390 อย่างเดียว ไม่ครบ 320/430)

## 1. เทียบโจทย์ทีละข้อ

ลูกค้าขอ: "หน้าจัดการหลังบ้าน, จัดการสินค้า, จัดการออเดอร์, จัดการผู้ใช้, จัดการสิทธิ์เข้าถึงสำหรับทีมงาน, ประวัติการซื้อ, ประวัติการชำระเงิน — อยากได้ประมาณนี้ thewestern.rdcw.xyz"
หลัก: ใช้**โครงและพฤติกรรม**ของเว็บอ้างอิง แต่**สไตล์ของเรา** (สีแบรนด์ · การ์ด · ฟอนต์เดิม) · route `/admin/...` เดิมใช้ได้ทุกตัว · หลังบ้านไทยอย่างเดียว (eyebrow ของเขาเป็นอังกฤษ เราใช้ไทย เช่น "จัดการ / แก้ไข")

| # | ข้อ | สถานะ | หลักฐาน |
|---|-----|-------|---------|
| 1 | หน้าจัดการหลังบ้าน (เมนู) | **ผ่าน** — แถบ 9 แท็บ → 3 กลุ่มดรอปดาวน์ (หน้าแรก/สถิติ · จัดการ/แก้ไข แบบ mega-menu มีคำอธิบาย · ประวัติ/บันทึก) + ลิงก์แชท · Esc/คลิกนอกปิด · มือถือเป็น accordion · ค้นหาคำสั่ง (⌘K) ใช้รายการเดียวกัน | e2e "grouped menu…" · `menu-manage.png` · `m390-menu.png` |
| 2 | จัดการสินค้า | **ผ่าน** — หัวหน้าแบบใหม่ · คอลัมน์สถานะ/ประเภท · ปุ่มแถว แก้ไข / ทำสำเนา (ยืนยันก่อน) / เติมสต็อก · ซ่อนคอลัมน์ · จำนวนต่อหน้า · เลขหน้า + ยอดรวม | e2e "list tools…" · `admin_products.png` |
| 3 | จัดการออเดอร์ | **ผ่าน** — ชุดตารางเดียวกัน คงตัวกรอง/แท็บสถานะ/bulk/CSV เดิมครบ | e2e เดิม `admin-lists` ผ่าน · `admin_orders.png` |
| 4 | จัดการผู้ใช้ | **ผ่าน** — ตัวกรองบทบาท (ลูกค้า/ทีมงาน/แอดมิน/ทั้งหมด) + คอลัมน์บทบาท · ยอดซื้อสะสมยังเห็นเฉพาะ ADMIN (กติกาเดิม) | unit `admin-list-totals` · `admin_customers.png` |
| 5 | จัดการสิทธิ์เข้าถึงสำหรับทีมงาน | **ผ่าน** — บทบาทกำหนดเอง + เมทริกซ์ เข้าถึง/สร้าง/อ่าน/แก้ไข/ลบ ต่อหน้า · กำหนดบทบาทให้ทีมงานที่หน้าทีมงาน · **บังคับที่ server** | unit `staff-roles` 9 เทส · smoke 22/22 · mutation 6/6 · e2e "admin builds an access role…" |
| 6 | ประวัติการซื้อ | **ผ่าน** — หน้าใหม่ 1 แถว/ชิ้นที่ส่งแล้ว · ค้นหา/ช่วงวัน · CSV · "ดูข้อมูล" → หน้าออเดอร์ · **ไม่มีรหัส/ไอดีในรายการหรือ CSV** | unit `admin-history` · e2e ตรวจว่ารหัสที่ส่งจริงไม่อยู่ในหน้า |
| 7 | ประวัติการชำระเงิน | **ผ่าน** — หน้าใหม่บน `GET /api/admin/transactions` เดิม · ตัวกรองประเภท/สถานะ/วัน · CSV · ADMIN เท่านั้น | e2e · `admin_history_payments.png` |
| + | ประวัติการแก้ไขหลังบ้าน (audit) | ย้ายเข้าเมนู "ประวัติ" + หน้าตาใหม่ + ข้อความ `STAFF_ROLE_*` | `admin_history_audit.png` |

ไม่ทำ (ลูกค้าไม่ได้ขอ แม้เว็บอ้างอิงมี): สินค้าสุ่ม/วงล้อ · การแจ้งเตือนแบบเขา · สิทธิพิเศษลูกค้า

## 2. ออกแบบสิทธิ์ทีมงาน (ส่วนที่ควรรีวิวละเอียดที่สุด)

**ปัญหา:** gate `requireAdmin`/`requireStaff` กระจายหลายร้อยจุด — ไล่แก้ทีละจุดเสี่ยงหลุด
**ทางที่เลือก:** ตัวตัดสินจุดเดียวใน `server/api-handler.mjs` (ก่อน sub-router ทุกตัว):

```
if (user?.role === "STAFF" && service.applyStaffAccess) user = service.applyStaffAccess(user, method, path, input);
```

`server/staff-roles.mjs`:
1. `routePermission(method, path, input)` → `"admin"` (มอบไม่ได้) · `null` (ไม่อยู่ใน map → gate เดิมทำงานตามปกติ) · หรือ `{module, action}` (GET=read · DELETE=delete · POST สินค้าไม่มี id=create · route สร้างใหม่=create · อื่นๆ=update)
2. ไม่มีสิทธิ์ → **403** "บทบาทของคุณยังไม่ได้รับสิทธิ์นี้"
3. สิทธิ์อยู่ใน baseline (STAFF เดิมทำได้อยู่แล้ว) → **คงเป็น STAFF** (ไม่ยก — กันข้อมูลเงินที่ handler แสดงเฉพาะ ADMIN เช่น `spentSatang`; mutant นี้เคยรอด เพิ่มเทสแล้ว)
4. สิทธิ์เกิน baseline → request **นั้นเท่านั้น** รันเป็น `{...user, role:"ADMIN", staffElevated:true}` — session/DB ไม่เปลี่ยน
5. `ADMIN_ONLY` (มอบไม่ได้แม้ติ๊กทุกช่อง): การเงิน · คืนเงิน · ยกเลิกออเดอร์ · สรุปการชำระ · สลิป · ใบกำกับภาษี · อนุมัติใบเสร็จ · ออเดอร์มือ · เครดิต/รีเซ็ตรหัสลูกค้า · เปิดดูรหัสในสต็อก · login กลุ่มที่นั่ง · ยกเลิกพรีออเดอร์ · ตั้งค่าร้าน · ทีมงาน/สิทธิ์ (เทส "money, settings, team and code reveal stay ADMIN only even with every grant")
6. `GET /api/admin` (blob ที่หน้าสินค้า/สต็อกใช้) — มีสิทธิ์สินค้า/สต็อกแต่ไม่มีภาพรวม → ได้ แต่ `revenue: null` (`staffNoMoney`)

**ข้อมูล:** `staff_roles(id, name, description, permissions JSON, built_in, created_at, updated_at)` + `users.staff_role_id` + index · สร้างแบบ `ensureStaffRoles` (idempotent) เรียกทั้ง `server/commerce.mjs` และ `cloud/worker.mjs` — **ไม่ได้เพิ่ม migration 012** (ตามแบบ `ensure*` ที่งานล่าสุดใช้กับตารางใหม่; ถ้า Mark อยากให้เป็น migration ไฟล์ บอกได้ ย้ายง่าย)
**ไม่มีอะไรเปลี่ยนสำหรับทีมงานเดิม:** `staff_role_id` NULL = บทบาทระบบ `staff` "พนักงาน (ค่าเริ่มต้น)" = สิทธิ์ STAFF เดิมทุกประการ (`BASELINE_PERMISSIONS`) · เทส "built-in role keeps today's STAFF rights"
**client:** `/api/me` ส่ง `permissions` ให้ UI ซ่อนเมนูเท่านั้น — server ตัดสินเองทุก request · `permissions` ที่ client ส่งมาถูก normalize (คีย์ไม่รู้จัก → 400 / ค่าไม่ใช่ boolean ทิ้ง)
**audit:** `STAFF_ROLE_CREATE` · `STAFF_ROLE_UPDATE` · `STAFF_ROLE_DELETE` · `STAFF_ROLE_ASSIGN`

## 3. Prove Matrix

| # | คำถาม | คำตอบ / หลักฐาน |
|---|--------|-----------------|
| 1 | โจทย์ให้ทำอะไร | หลังบ้าน 7 หน้าให้ "ประมาณ" เว็บอ้างอิง (§1) |
| 2 | เราเพิ่ม/แก้อะไร | เมนูกลุ่ม · ชุดตารางกลาง · 3 หน้าจัดการย้ายเข้าชุดตาราง · สิทธิ์ทีมงาน (schema + gate + API + UI) · 2 หน้าประวัติใหม่ + API ประวัติการซื้อ · `total` ใน list API (§6) |
| 3 | อยู่ขั้นไหน | Implement ครบ 4 Phase + Prove · commit ในเครื่อง · รอ Owner สั่ง push/PR |
| 4 | เทสที่จุดที่ทำ | unit 15 เทสใหม่ (`staff-roles` 9 · `admin-history` 3 · `admin-list-totals` 3) · e2e ใหม่ 5 · mutation 6 |
| 5 | เทสส่วนที่เกี่ยวข้อง | `npm test` ทั้งชุด 507 · e2e ทั้งชุด · ปรับ e2e เดิม 3 ไฟล์ให้ใช้เมนูใหม่ (ไม่ลบเคส) |
| 6 | เทสบนเครื่องจริง | `wrangler dev --local` + smoke ใหม่ 22 ข้อ (ตารางใหม่บน DO จริง) · dev server + browser desktop 1440 / มือถือ 390 ถ่ายภาพ 22 ภาพ |

## 4. ผลเทส (คำสั่งที่รันจริง — ทุกบรรทัดอยู่ใน `docs/testing/LOG.md` task `ADMIN-BO-WESTERN`)

```
npm test                                             → 507/507 (รอบสุดท้าย 18:28 หลังแก้ทุกจุด)
npm run build                                        → PASS
npm run test:e2e (ทั้งชุด 1 รอบ)                      → 193 passed · 3 failed · 12 did not run (serial ต่อจากที่ล้ม)
npx playwright test admin-lists + admin-backoffice   → 19/19 (หลังแก้)
node scripts/wrangler-local-staff-roles-smoke.mjs    → 22/22
npm run qa:wrangler-local                            → 11/11
python scripts/mutate.py tests/mutations/ADMIN-BO-WESTERN.json → 6/6 caught
```

e2e ที่ล้ม 3 ตัว:

| เทส | ของเรา? | รายละเอียด |
|-----|---------|------------|
| `admin-lists.spec.mjs:64` preorder จากฟอร์ม | **ใช่ — แก้แล้ว** | `getByRole("button", {name:/บันทึก/}).first()` ไปเจอปุ่มเมนู "ประวัติ / **บันทึก**การทำรายการ" ก่อน → จำกัดให้หาใน `main` (2 บรรทัด) |
| `admin-lists.spec.mjs:341` เพิ่มแอดมิน | **ใช่ — แก้ที่ UI** | `getByLabel("สิทธิ์")` ชนกับช่องใหม่ "สิทธิ์การเข้าถึงของ …" → เปลี่ยนชื่อช่องใหม่เป็น "บทบาทของ …" (ไม่แตะเทสเดิม · คนใช้ก็ไม่สับสน 2 ช่องชื่อ "สิทธิ์") |
| `home-banners.spec.mjs:231` swipe 390 | ไม่ | **ล้มบน `origin/main` `aa92bc5` สะอาดด้วย** (worktree แยก build + รัน) — `activeDot` ไม่เปลี่ยนหลัง swipe |
| `order-list.spec.mjs:93` copy mode | ไม่ | **ล้มบน `main` สะอาดด้วย** — clipboard Windows เป็น CRLF (`lines` ยาว 3 แต่ regex `…Pw-\d+$` ไม่ตรงเพราะมี `\r`) · ตัวแก้อยู่ใน branch ค้าง → ดู [MARK_REPORT_STALE_QC_BRANCH](MARK_REPORT_STALE_QC_BRANCH.md) |

## 5. บั๊กที่พบระหว่างทาง

| # | พบที่ชั้น | อาการ | แก้ | เทส |
|---|-----------|-------|-----|-----|
| 1 | unit | STAFF baseline ได้ 200 ที่ `GET /api/admin` (ควร 403) เพราะ normalize บังคับ `access` เมื่อมี action ใดๆ | flag แต่ละตัวอิสระ · UI ติ๊ก "เข้าถึง" ให้เอง | `built-in role keeps today's STAFF rights` |
| 2 | mutation | ลบบรรทัด "baseline → คง STAFF" แล้วเทสไม่ล้ม | เพิ่มเทส STAFF อ่านรายชื่อลูกค้าต้องไม่มี `spentSatang` | `rights the old STAFF already had keep running as STAFF` |
| 3 | browser | หน้าใหม่ขึ้น "ไม่พบหน้านี้" | เพิ่ม `permissions`/`history` ใน known tabs ของ `Admin.tsx` | e2e เมนูตรวจ "ไม่พบหน้านี้" = 0 |
| 4 | ภาพ | จัดการผู้ใช้: ชื่อกับอีเมลติดกัน ("jd000jd-demo@…") — มีอยู่แล้วบน `main` (`.reference-table td > div small {inline-block}` ชนะ specificity) | `.admin-list-table .merchant-customer-cell small {display:block}` | ภาพ `admin_customers.png` |
| 5 | e2e | 2 ตัวใน §4 | ตามตาราง §4 | รันซ้ำ 19/19 |

## 6. ไฟล์ที่เปลี่ยน

**Server (commit `1f1c1c9`)**

| ไฟล์ | เปลี่ยนอะไร |
|------|-------------|
| `server/staff-roles.mjs` (ใหม่) | โมดูล/การกระทำ · baseline · `routePermission` · `ensureStaffRoles` · `applyStaffAccess` · CRUD + assign + audit |
| `server/admin-history.mjs` (ใหม่) | `adminPurchaseHistory` — union inventory ที่ `sold_at` ไม่ว่าง (orders + reservations) · ตัวกรอง · cursor `(sold_at,id)` · ไม่ select คอลัมน์รหัส |
| `server/api-handler.mjs` | gate STAFF จุดเดียว · route ใหม่ 6 ตัว · ส่ง `role` ให้ customers |
| `server/domain.mjs` | ประกอบโมดูลใหม่ · `publicUser` มี `permissions`/`staffRole` · แถวทีมงานมี `staffRole` · `adminOverview` ซ่อน revenue เมื่อ `staffNoMoney` |
| `server/admin-list-apis.mjs` | `total` หน้าแรก (orders/customers/products) · customers `role` filter (ค่าผิด 400) |
| `server/admin-customers.mjs` · `server/admin-finance-apis.mjs` | `total` ใน audit · transactions |
| `server/commerce.mjs` · `cloud/worker.mjs` | เรียก `ensureStaffRoles(db)` (2 บรรทัดต่อไฟล์) |
| `package.json` | เพิ่มเทสใหม่ 3 ไฟล์ในสคริปต์ `test` |
| `tests/staff-roles.test.mjs` · `tests/admin-history.test.mjs` · `tests/admin-list-totals.test.mjs` (ใหม่) | 15 เทส รวมเคสเชิงลบ 401/403/404/409/400 |
| `scripts/wrangler-local-staff-roles-smoke.mjs` (ใหม่) | smoke 22 ข้อบน DO |

**UI (commit `577bff8`)**

| ไฟล์ | เปลี่ยนอะไร |
|------|-------------|
| `src/AdminNav.tsx` (ใหม่) | `NAV_GROUPS` · `canOpen(user, module)` · `activeItem` · เมนูกลุ่ม |
| `src/AdminTable.tsx` (ใหม่) | `useCursorList` (โหมดหน้า: cursor stack ก่อน/ถัดไป + `append` สำหรับสต็อก) · `PageHeading` · `Pager` · `PageSizeSelect` · `useColumns` (localStorage) · `ColumnToggle` · `ListTools` |
| `src/AdminPermissions.tsx` (ใหม่) | รายการบทบาท + ตัวแก้ไข (ติ๊กรายหน้า · เลือกทั้งหมด · กลับไปค่าเดิม · ลบ) |
| `src/AdminHistory.tsx` (ใหม่) | ประวัติการซื้อสินค้า · ประวัติการชำระเงิน (+ CSV) |
| `src/AdminLists.tsx` | สินค้า/ออเดอร์/ผู้ใช้/audit ย้ายเข้าชุดตาราง · ปุ่มแถวสินค้า · ตัวกรองบทบาท · ตัวเลือกบทบาทในหน้าทีมงาน · `MoreRow` → `Pager` |
| `src/Admin.tsx` | route `permissions` · `history/*` · `NoAccess` · กรองหน้า STAFF ตามสิทธิ์ |
| `src/Stores.tsx` | ใช้ `AdminNav` แทนแถบแท็บเดิม · ค้นหาคำสั่งใช้ `NAV_GROUPS` |
| `src/admin-shell.css` | สไตล์เมนู · ชุดตาราง · pill · ตัวแก้ไขสิทธิ์ · ประวัติ (+ มือถือ ≤760/600) |
| `src/types.ts` | `PermissionFlags` · `User.permissions?` · `User.staffRole?` |
| `tests/admin-backoffice.spec.mjs` (ใหม่) | 5 เคส: เมนู · ประวัติ 2 หน้า (+ ไม่รั่วรหัส) · คอลัมน์/จำนวนต่อหน้า/เลขหน้า · สร้าง+มอบบทบาท แล้ว STAFF เห็นเฉพาะหน้านั้น · 390 |
| `tests/admin-lists.spec.mjs` · `tests/live-shop.spec.mjs` · `tests/faq-broadcast-rebuy.spec.mjs` | selector เมนูใหม่ (ไม่ลบเคส) |

**สัญญา API:** เพิ่มหัวข้อท้าย [api-contract-shop.md](../architecture/api-contract-shop.md) · โมดูล: [admin-backoffice-western](../modules/admin-backoffice-western.md)

## 7. ช่องว่าง / ความเสี่ยง (ตรงๆ)

- **ยังไม่ได้พิสูจน์:** มือถือ 320/430 (ทำแค่ 390) · รันซ้ำ e2e ×2 · บนร้านจริง Cloudflare (ไม่ deploy) · ข้อมูลจำนวนมาก (~10k) กับ `COUNT` ของ `total` — ใช้ WHERE/index เดียวกับรายการ แต่ยังไม่วัดเวลา
- **map route ต้องดูแล:** route หลังบ้านใหม่ในอนาคตที่ไม่ใส่ใน `ROUTE_RULES` จะใช้ gate เดิม (ปลอดภัย — ไม่ยกสิทธิ์) แต่ติ๊กสิทธิ์ใน UI จะไม่มีผลกับ route นั้น · route การเงินใหม่ควรเพิ่มใน `ADMIN_ONLY`
- **ยกเป็น ADMIN ราย request:** handler ที่ log `user.role` จะเห็น "ADMIN" สำหรับ STAFF ที่ถูกยก — audit ยังใช้ `user.id` จริง (คนทำถูกต้อง) · ใช้ `staffElevated` แยกได้ถ้าต้องการ
- **ประวัติการชำระเงินบนร้านทดสอบว่าง** สำหรับเติมเงินโหมดทดสอบ — เพราะเป็น `DEMO_CREDIT` ซึ่งรายการการเงินตั้งใจตัดออกอยู่แล้ว (ถูกต้องตามกติกา live) · ลูกค้าอาจถาม
- หน้าประวัติการซื้อแสดง "รหัสชิ้นสต็อก" (id ของแถว inventory ไม่ใช่รหัสสินค้า) — ไม่ลับ แต่ถ้าไม่อยากให้เห็นตัดได้

## 8. ยืนยันว่าไม่ได้ทำ (MUST_NOT)

- [x] ไม่ push / merge `main` · ไม่ deploy · ไม่รัน `qa:cloud` กับร้านจริง
- [x] ไม่แก้ migration เก่า (ไม่เพิ่ม migration ใหม่) · ไม่แตะ `server/admin-team.mjs`
- [x] ไม่คัดลอกข้อมูลลูกค้า/บัญชีจากเว็บอ้างอิงลงโค้ด เทส หรือเอกสาร · ข้อมูลที่ crawl ตอนสำรวจลบทิ้งแล้ว
- [x] ไม่ commit secret · ไม่ข้าม pre-commit hook

## 9. ขอมาร์ค

1. รีวิว §2 (gate สิทธิ์) เป็นหลัก — โดยเฉพาะรายการ `ADMIN_ONLY` และ `ROUTE_RULES` ใน `server/staff-roles.mjs` ว่าครบตามที่ Mark อยากล็อก
2. ตัดสิน: `ensureStaffRoles` แบบนี้ หรือย้ายเป็น `server/migrations/012_staff_roles.sql`
3. ถ้าจะแตก PR: แยกได้เป็น (a) เมนู + ชุดตาราง + ประวัติ (b) สิทธิ์ทีมงาน — บอก Owner ได้
4. เกณฑ์ที่ต้องคนเทส (Owner/ลูกค้า): หน้าตาใกล้เว็บอ้างอิงพอไหม · ชื่อโมดูล/คำอธิบายในหน้าสิทธิ์อ่านเข้าใจไหม · ลองสร้างบทบาทจริงให้ทีมงาน 1 คนแล้วล็อกอินเป็นคนนั้น
5. branch ค้าง `qc/nott-round2-ladder` → [รายงานแยก](MARK_REPORT_STALE_QC_BRANCH.md)

หลักฐานภาพ: [`evidence-admin-backoffice-western/`](evidence-admin-backoffice-western/) — desktop 1440 (`admin_*.png` · `menu-manage.png`) · มือถือ 390 (`m390-*.png`, overflow แนวนอน = 0 ทุกหน้า) · ถ่ายจาก dev server ในเครื่อง + ฐานทดลอง (ไม่ใช่ `.data/` ของ Owner)
