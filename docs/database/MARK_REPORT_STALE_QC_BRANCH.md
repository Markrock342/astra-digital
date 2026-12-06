# รายงานส่ง Mark — branch qc/nott-round2-ladder ที่ค้าง

| ฟิลด์ | ค่า |
|--------|-----|
| ถึง | Mark |
| จาก | NOTT (Agent) |
| วันที่ | 2026-12-04 |
| Branch | `qc/nott-round2-ladder` — **อยู่ในเครื่อง NOTT เท่านั้น** (ไม่มีบน origin) · commit ล่าสุด 14 พ.ย. 2026 15:08 |
| เทียบกับ | `origin/main` @ `aa92bc5` (PR #131) |
| ผู้ตัดสิน | **Mark** — เราไม่ merge / cherry-pick / ลบเอง |

## 0. สรุป

ใน branch นี้มี 5 commit ที่ไม่อยู่ใน `main`: **4 ตัวเป็น merge commit** ของรอบ Ladder NOTT-2 ซึ่งเนื้องานทั้งหมดเข้า `main` แล้ว (ทุก parent ฝั่ง feature อยู่ใน `main`) · **มีของใหม่จริงแค่ 1 commit** คือ `83476e9`
ข้อแนะนำ: **เอาเฉพาะการแก้ 1 บรรทัดใน `tests/order-list.spec.mjs`** (แก้ e2e ที่ล้มบน Windows ตอนนี้) · สคริปต์ QC อีก 2 ไฟล์ไม่จำเป็น · branch ที่เหลือทิ้งได้

## 1. Commit ที่ไม่อยู่ใน main

| commit | ชนิด | เนื้อหา | อยู่ใน main แล้ว? |
|--------|------|---------|-------------------|
| `24174a8` | merge | `feat/orders-server-pagination` | ใช่ (parent ทั้ง 2 อยู่ใน main) |
| `a29166e` | merge | `feat/checkout-single-notify` | ใช่ (parent ฝั่ง feature อยู่ใน main) |
| `a874568` | merge | แก้ conflict PR2+PR3 สำหรับ Ladder | ใช่ (parent ฝั่ง feature อยู่ใน main) |
| `59eb7dd` | merge | `feat/checkout-order-receipt` | ใช่ (parent ฝั่ง feature อยู่ใน main) |
| `83476e9` | **commit จริง** | ① `tests/order-list.spec.mjs` +2/−1 (CRLF) ② `scripts/nott-round2-mobile-ladder.mjs` (83 บรรทัด) ③ `scripts/nott-round2-schema-check.mjs` (13 บรรทัด) | **ไม่** |

ตรวจด้วย `git merge-base --is-ancestor <parent> origin/main` ทุก parent ของ merge commit

## 2. ทำไมการแก้ CRLF ยังจำเป็น (หลักฐานวันนี้)

- `tests/order-list.spec.mjs:93` "copy mode copies the picked orders' accounts" **ล้มบน `main` สะอาด** — สร้าง worktree แยกจาก `origin/main` `aa92bc5` · build · รัน → ล้ม (ล้มเหมือนกันใน e2e ทั้งชุดของงานหลังบ้านใหม่)
- อาการ: `lines` ยาว 3 ถูกต้อง แต่ `lines.filter(l => /^list-\d+@stream\.test \| Pw-\d+$/.test(l))` ได้ 0 เพราะ clipboard บน Windows คืน `\r\n` → ทุกบรรทัดลงท้าย `\r` ทำให้ `$` ไม่ตรง
- บน Linux CI คงผ่าน (LF) — เลยไม่เห็นใน CI แต่เครื่อง Windows ของทีมล้มทุกครั้ง

## 3. ทำไม cherry-pick ตรงๆ จะ conflict

Mark แก้เทสนี้หลัง 14 พ.ย. (เพิ่มรอ toast "คัดลอก 3 บรรทัดแล้ว" ก่อนอ่าน clipboard) → context ของ patch ไม่ตรง (`git apply --check` ไม่ผ่าน) · แต่บรรทัดที่ต้องแก้ยังเหมือนเดิม:

```diff
-  const lines = text.split("\n");
+  // Clipboard on Windows may use CRLF; trim so exact-line asserts stay stable.
+  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
```

(ปัจจุบันอยู่ที่ `tests/order-list.spec.mjs:114` บน `main`)

## 4. ทางเลือกให้ Mark (แนะนำข้อ A)

| ทาง | ทำอะไร | หมายเหตุ |
|-----|--------|----------|
| **A (แนะนำ)** | แก้ 1 บรรทัดข้างบนตรงๆ บน `main` หรือให้ NOTT เปิด PR เล็ก `fix/order-list-crlf` | เล็กที่สุด ไม่ลาก merge commit เก่า |
| B | `git cherry-pick 83476e9` แล้วแก้ conflict | ได้สคริปต์ QC 2 ไฟล์ติดมา (ใช้ครั้งเดียวกับรอบ NOTT-2 — ไม่จำเป็น) |
| C | ไม่ทำอะไร | e2e บน Windows ล้ม 1 ตัวต่อไป (ไม่กระทบโค้ดร้าน) |

หลังตัดสิน: NOTT ลบ branch ในเครื่องได้ (`git branch -D qc/nott-round2-ladder`) — **รอ Mark/Owner บอกก่อน**

## 5. อีกตัวที่ล้มบน main (แจ้งไว้ ไม่เกี่ยวกับ branch นี้)

`tests/home-banners.spec.mjs:231` "390px light + dark: phone image, swipe…" ล้มบน `main` สะอาดเช่นกัน — `activeDot` ไม่เปลี่ยนเป็น 1 ภายใน 4 วินาทีหลัง swipe · ยังไม่ได้วิเคราะห์สาเหตุ (นอกขอบเขตงานหลังบ้าน) · ถ้า Mark อยากให้ดู บอก Owner ได้
