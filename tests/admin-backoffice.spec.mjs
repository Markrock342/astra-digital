// Back office in the customer's reference layout: grouped menu, list tools (columns,
// page size, pages), history pages, and access roles for team members.
import { test, expect } from "@playwright/test";
import { randomBytes } from "node:crypto";
import { createCommerce } from "../server/commerce.mjs";
import { createApp } from "../server/http.mjs";

let server, service, base, buyerToken, adminToken, staffToken, staffId, paidOrderId;
const adminPassword = randomBytes(24).toString("hex");

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => {
  service = createCommerce({ adminPassword });
  server = createApp(service, { production: true });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + server.address().port;
  const auth = service.register({ name: "History Buyer", email: "bo-buyer@example.invalid", password: "Bo-buyer-Password-123" });
  buyerToken = auth.token;
  const buyer = service.session(auth.token);
  service.topup(buyer, { amount: 500, requestKey: "bo-e2e-topup-0001" });
  const order = service.createOrder(buyer, { variantId: "stream-plus-30", quantity: 1, requestKey: "bo-e2e-order-0001" });
  service.pay(buyer, order.id, { paymentToken: order.paymentToken, outcome: "success" });
  paidOrderId = order.id;
  const staff = service.register({ name: "Role Staff", email: "bo-staff@example.invalid", password: "Bo-staff-Password-123" });
  service.db.prepare("UPDATE users SET role='STAFF' WHERE id=?").run(staff.user.id);
  staffToken = staff.token;
  staffId = staff.user.id;
  adminToken = service.login({ email: "admin@astra.local", password: adminPassword }).token;
});
test.afterAll(async () => {
  await new Promise((r) => server.close(r));
  service.db.close();
});

async function as(page, token) {
  await page.context().clearCookies();
  await page.context().addCookies([{ name: "astra_session", value: token, url: base, httpOnly: true, sameSite: "Lax" }]);
}
const noSideScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const nav = (page) => page.getByRole("navigation", { name: "จัดการร้านค้า" });

test("grouped menu opens every new page; Escape closes it", async ({ page }) => {
  await as(page, adminToken);
  await page.goto(base + "/admin");
  await nav(page).getByRole("button", { name: /ประวัติ \/ บันทึก/ }).click();
  const panel = page.locator(".admin-nav-panel");
  await expect(panel.getByRole("link")).toHaveCount(3);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(nav(page).getByRole("button", { name: /ประวัติ \/ บันทึก/ })).toBeFocused();
  for (const [group, item, heading] of [
    [/จัดการ \/ แก้ไข/, /จัดการสิทธิ์การเข้าถึง/, "จัดการสิทธิ์การเข้าถึง"],
    [/ประวัติ \/ บันทึก/, /ประวัติการซื้อสินค้า/, "ประวัติการซื้อสินค้า"],
    [/ประวัติ \/ บันทึก/, /ประวัติการชำระเงิน/, "ประวัติการชำระเงิน"],
    [/ประวัติ \/ บันทึก/, /ประวัติการแก้ไขหลังบ้าน/, "ประวัติการแก้ไขหลังบ้าน"],
    [/จัดการ \/ แก้ไข/, /จัดการผู้ใช้/, "จัดการผู้ใช้"],
  ]) {
    await nav(page).getByRole("button", { name: group }).click();
    await page.locator(".admin-nav-panel").getByRole("link", { name: item }).click();
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
    await expect(nav(page).getByRole("button", { name: group })).toHaveClass(/active/);
    await expect(page.getByText("ไม่พบหน้านี้")).toHaveCount(0);
  }
});

test("purchase history: sold unit, no secret, opens the order; payment history lists the payment", async ({ page }) => {
  await as(page, adminToken);
  await page.goto(base + "/admin/history/purchases");
  const row = page.locator("tbody tr").filter({ hasText: "History Buyer" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("DISNEY+");
  await expect(page.getByText(/หน้าที่ 1 • ทั้งหมด \d+ รายการ/)).toBeVisible();
  // Delivered credentials never reach this page.
  const delivered = service.orderDetail(service.session(buyerToken), paidOrderId);
  expect(delivered.codes.length).toBeGreaterThan(0);
  const body = await page.locator("main").innerText();
  for (const code of delivered.codes) expect(body).not.toContain(code);
  await row.getByRole("link", { name: "ดูข้อมูล" }).click();
  await expect(page).toHaveURL(new RegExp("/admin/orders/" + paidOrderId));

  await page.goto(base + "/admin/history/payments");
  await expect(page.locator("tbody tr").filter({ hasText: "History Buyer" }).first()).toBeVisible();
  // Test-mode top-ups are DEMO_CREDIT: never shown as real money, so "เติมเงิน" stays empty.
  await page.getByLabel("ประเภท").selectOption("TOPUP");
  await expect(page.locator("tbody tr").filter({ hasText: "History Buyer" })).toHaveCount(0);
  await page.getByLabel("ประเภท").selectOption("");
  await expect(page.locator("tbody tr").filter({ hasText: "History Buyer" }).first()).toBeVisible();
});

test("list tools: hide a column (kept after reload), page size and pages", async ({ page }) => {
  await as(page, adminToken);
  await page.goto(base + "/admin/orders");
  const table = page.locator("table").first();
  await expect(table.getByRole("columnheader", { name: "ยอดรวม" })).toBeVisible();
  await page.getByRole("button", { name: "แสดงคอลัมน์" }).click();
  await page.getByRole("group", { name: "เลือกคอลัมน์ที่แสดง" }).getByLabel("ยอดรวม").uncheck();
  await expect(table.getByRole("columnheader", { name: "ยอดรวม" })).toHaveCount(0);
  await page.reload();
  await expect(page.locator("table").first().getByRole("columnheader", { name: "ยอดรวม" })).toHaveCount(0);
  // Page size 10 over more than 10 products → page 2 exists.
  for (let i = 0; i < 11; i++) service.saveProduct(service.session(adminToken), { name: "Paging Product " + i, description: "สินค้าทดสอบหน้า", category: "streaming", price: 100 });
  await page.goto(base + "/admin/products");
  await page.getByLabel("จำนวนรายการต่อหน้า").selectOption("10");
  await expect(page.getByText(/หน้าที่ 1 • ทั้งหมด \d+ รายการ/)).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(10);
  await page.getByRole("button", { name: "หน้าถัดไป" }).click();
  await expect(page.getByText(/หน้าที่ 2 • ทั้งหมด/)).toBeVisible();
  await page.getByRole("button", { name: "หน้าก่อนหน้า" }).click();
  await expect(page.getByText(/หน้าที่ 1 • ทั้งหมด/)).toBeVisible();
});

test("admin builds an access role, assigns it; the team member sees only those pages", async ({ page, browser }) => {
  await as(page, adminToken);
  await page.goto(base + "/admin/permissions/new");
  await page.getByLabel("ชื่อบทบาท").fill("ทีมสินค้าและประวัติ");
  await page.getByLabel("คำอธิบาย").fill("ดูแลสินค้า ดูประวัติการซื้อ ไม่เห็นการเงิน");
  const products = page.locator(".permission-group").filter({ hasText: "หน้าสินค้า" });
  await products.getByRole("checkbox").nth(2).check(); // อ่าน (ticks เข้าถึง too)
  await products.getByRole("checkbox").nth(3).check(); // แก้ไข
  await expect(products.getByRole("checkbox").first()).toBeChecked();
  const purchases = page.locator(".permission-group").filter({ hasText: "หน้าประวัติการซื้อสินค้า" });
  await purchases.getByRole("button", { name: "เลือกทั้งหมด" }).click();
  // Orders were open by default for staff; this role closes them.
  await page.getByRole("button", { name: "สร้างบทบาท" }).click();
  await expect(page).toHaveURL(/\/admin\/permissions$/);
  await expect(page.locator("tbody")).toContainText("ทีมสินค้าและประวัติ");

  await page.goto(base + "/admin/team");
  await page.getByLabel("บทบาทของ Role Staff").selectOption({ label: "ทีมสินค้าและประวัติ" });
  await expect(page.getByText("Role Staff ใช้บทบาท ทีมสินค้าและประวัติ แล้ว")).toBeVisible();
  expect(service.db.prepare("SELECT action FROM audit WHERE entity_id=? ORDER BY id DESC LIMIT 1").get(staffId).action).toBe("STAFF_ROLE_ASSIGN");

  const staffContext = await browser.newContext();
  const staffPage = await staffContext.newPage();
  await as(staffPage, staffToken);
  await staffPage.goto(base + "/admin/products");
  await expect(staffPage.getByRole("heading", { name: "จัดการสินค้า", level: 1 })).toBeVisible();
  await nav(staffPage).getByRole("button", { name: /จัดการ \/ แก้ไข/ }).click();
  const panel = staffPage.locator(".admin-nav-panel");
  await expect(panel.getByRole("link", { name: /จัดการสินค้า/ })).toBeVisible();
  await expect(panel).not.toContainText("การเงิน");
  await expect(panel).not.toContainText("จัดการออเดอร์");
  await staffPage.goto(base + "/admin/history/purchases");
  await expect(staffPage.locator("tbody tr").filter({ hasText: "History Buyer" })).toHaveCount(1);
  await staffPage.goto(base + "/admin/orders");
  await expect(staffPage.getByRole("heading", { name: "ไม่มีสิทธิ์เข้าหน้านี้" })).toBeVisible();
  await staffPage.goto(base + "/admin/history/payments");
  await expect(staffPage.getByRole("heading", { name: "ไม่มีสิทธิ์เข้าหน้านี้" })).toBeVisible();
  await staffContext.close();
});

test("phone 390: menu, new pages and the role editor fit the screen", async ({ page }) => {
  await as(page, adminToken);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/admin/products");
  await nav(page).getByRole("button", { name: /จัดการ/ }).first().click();
  await expect(page.locator(".admin-nav-panel")).toBeVisible();
  expect(await noSideScroll(page)).toBe(true);
  for (const path of ["/admin/history/purchases", "/admin/history/payments", "/admin/permissions", "/admin/permissions/new", "/admin/customers"]) {
    await page.goto(base + path);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await noSideScroll(page), path).toBe(true);
  }
});
