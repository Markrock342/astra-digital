// "หน้าที่ N • ทั้งหมด X รายการ": list APIs return total on the first page (same filters),
// and จัดการผู้ใช้ can list team accounts with ?role=.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCommerce } from "../server/commerce.mjs";

function shop(t) {
  const s = createCommerce({ allowDemoAdmin: true });
  t.after(() => s.db.close());
  const admin = s.session(s.demoMerchant().token);
  const buyers = [1, 2, 3].map((n) => {
    const auth = s.register({ name: "Total Buyer " + n, email: `total-${n}@example.invalid`, password: "Buyer-only-Password-123" });
    return s.session(auth.token);
  });
  const staffAuth = s.register({ name: "Total Staff", email: "total-staff@example.invalid", password: "Staff-only-Password-123" });
  s.db.prepare("UPDATE users SET role='STAFF' WHERE id=?").run(staffAuth.user.id);
  return { s, admin, buyers, staff: s.session(staffAuth.token), staffId: staffAuth.user.id };
}

test("customers: total follows filters; later pages carry no total", (t) => {
  const { s, admin } = shop(t);
  const all = s.adminCustomers(admin, { q: "Total Buyer" });
  assert.equal(all.total, 3);
  const first = s.adminCustomers(admin, { q: "Total Buyer", limit: 2 });
  assert.equal(first.total, 3);
  assert.equal(first.customers.length, 2);
  const second = s.adminCustomers(admin, { q: "Total Buyer", limit: 2, cursor: first.nextCursor });
  assert.equal(second.customers.length, 1);
  assert.equal("total" in second, false);
});

test("customers: role filter lists team accounts; bad role is 400", (t) => {
  const { s, admin, staffId } = shop(t);
  const team = s.adminCustomers(admin, { role: "team" });
  assert.ok(team.customers.some((c) => c.id === staffId && c.role === "STAFF"));
  assert.ok(team.customers.every((c) => c.role !== "CUSTOMER"));
  const staffRow = team.customers.find((c) => c.id === staffId);
  assert.equal(staffRow.staffRole, "พนักงาน (ค่าเริ่มต้น)");
  assert.ok(s.adminCustomers(admin, {}).customers.every((c) => c.role === "CUSTOMER"), "default stays customers only");
  assert.ok(s.adminCustomers(admin, { role: "all" }).total >= 5);
  assert.throws(() => s.adminCustomers(admin, { role: "ROOT" }), (e) => e.status === 400);
});

test("products, orders and audit return total on the first page", (t) => {
  const { s, admin, buyers } = shop(t);
  const products = s.adminProducts(admin, {});
  assert.equal(products.total, s.db.prepare("SELECT COUNT(*) AS n FROM products WHERE hidden_seed=0").get().n);
  assert.equal(s.adminProducts(admin, { status: "inactive", q: "no-such-product-xyz" }).total, 0);
  const order = s.createOrder(buyers[0], { variantId: "stream-plus-30", quantity: 1, requestKey: "total-order-request-key" });
  const orders = s.adminOrders(admin, { customer: buyers[0].id });
  assert.equal(orders.total, 1);
  assert.equal(orders.orders[0].id, order.id);
  assert.equal(s.adminOrders(admin, { customer: buyers[0].id, group: "delivered" }).total, 0, "status tab narrows the total");
  const audit = s.adminAuditLog(admin, {});
  assert.equal(typeof audit.total, "number");
  assert.ok(audit.total >= audit.entries.length);
});
