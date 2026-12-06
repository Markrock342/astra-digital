// Access roles for team members (server/staff-roles.mjs): the STAFF gate in api-handler.mjs,
// role CRUD, assignment, and what stays ADMIN-only whatever a role says.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCommerce } from "../server/commerce.mjs";
import { createAPIHandler } from "../server/api-handler.mjs";
import {
  BASELINE_PERMISSIONS,
  BUILT_IN_ROLE_ID,
  normalizePermissions,
  routePermission,
} from "../server/staff-roles.mjs";

const BASE = "http://127.0.0.1:4331";

function shop(t) {
  const s = createCommerce({ allowDemoAdmin: true });
  t.after(() => s.db.close());
  const handle = createAPIHandler(s);
  let ip = 0;
  async function call(method, path, token, body) {
    const headers = { Cookie: token ? "astra_session=" + token : "", "CF-Connecting-IP": "198.18.9." + (++ip % 250) };
    if (method !== "GET") {
      headers["Content-Type"] = "application/json";
      headers["X-Astra-Request"] = "1";
    }
    const res = await handle(
      new Request(BASE + path, { method, headers, body: method === "GET" ? undefined : JSON.stringify(body ?? {}) }),
    );
    return { status: res.status, body: await res.json() };
  }
  const admin = s.demoMerchant().token;
  const staffAuth = s.register({ name: "QA Staff", email: "staff-roles@example.invalid", password: "Staff-only-Password-123" });
  s.db.prepare("UPDATE users SET role='STAFF' WHERE id=?").run(staffAuth.user.id);
  const buyer = s.register({ name: "QA Buyer", email: "buyer-roles@example.invalid", password: "Buyer-only-Password-123" });
  return { s, call, admin, staff: staffAuth.token, staffId: staffAuth.user.id, buyer: buyer.token, buyerId: buyer.user.id };
}

const grant = (module, ...actions) => ({ [module]: Object.fromEntries(["access", ...actions].map((a) => [a, true])) });

test("built-in role keeps today's STAFF rights and /api/me shows them", async (t) => {
  const { call, staff } = shop(t);
  const me = await call("GET", "/api/me", staff);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.role, "STAFF");
  assert.equal(me.body.user.staffRole, "พนักงาน (ค่าเริ่มต้น)");
  assert.deepEqual(me.body.user.permissions, normalizePermissions(BASELINE_PERMISSIONS));
  // Baseline: orders and the product list (read) work, admin-only things do not.
  assert.equal((await call("GET", "/api/admin/orders", staff)).status, 200);
  assert.equal((await call("GET", "/api/admin/products", staff)).status, 200);
  assert.equal((await call("POST", "/api/admin/categories", staff, { id: "qa-cat", name_th: "ทดสอบ" })).status, 403);
  assert.equal((await call("GET", "/api/admin", staff)).status, 403);
  assert.equal((await call("GET", "/api/admin/transactions", staff)).status, 403);
});

test("rights the old STAFF already had keep running as STAFF (no money columns)", async (t) => {
  const { call, staff, buyer } = shop(t);
  assert.ok(buyer);
  const customers = await call("GET", "/api/admin/customers?limit=5", staff);
  assert.equal(customers.status, 200);
  assert.ok(customers.body.customers.length > 0);
  for (const c of customers.body.customers) assert.equal("spentSatang" in c, false, "STAFF never sees spend");
});

test("role CRUD is ADMIN only: 401 signed out, 403 staff and customer", async (t) => {
  const { call, staff, buyer } = shop(t);
  assert.equal((await call("GET", "/api/admin/staff-roles")).status, 401);
  assert.equal((await call("GET", "/api/admin/staff-roles", staff)).status, 403);
  assert.equal((await call("GET", "/api/admin/staff-roles", buyer)).status, 403);
  assert.equal((await call("POST", "/api/admin/staff-roles", staff, { name: "แอบสร้าง", permissions: grant("orders", "read") })).status, 403);
  assert.equal((await call("POST", "/api/admin/team/x/staff-role", staff, { staffRoleId: BUILT_IN_ROLE_ID })).status, 403);
});

test("a granted module opens its ADMIN-gated routes; other modules close", async (t) => {
  const { s, call, admin, staff, staffId } = shop(t);
  const created = await call("POST", "/api/admin/staff-roles", admin, {
    name: "ทีมหมวดหมู่",
    description: "จัดหมวดหมู่อย่างเดียว",
    permissions: grant("categories", "create", "read", "update"),
  });
  assert.equal(created.status, 200);
  const role = created.body.role;
  assert.equal(role.permissions.categories.access, true);
  assert.equal(role.permissions.categories.delete, false);
  assert.equal(role.permissions.orders.read, false);
  assert.equal((await call("POST", "/api/admin/team/" + staffId + "/staff-role", admin, { staffRoleId: role.id })).status, 200);

  // Granted beyond the baseline: runs through the ADMIN gate.
  const cat = await call("POST", "/api/admin/categories", staff, { id: "qa-cat", name_th: "หมวดทดสอบ" });
  assert.equal(cat.status, 201);
  assert.equal((await call("GET", "/api/admin/categories", staff)).status, 200);
  // Not granted: delete, and orders (baseline module the role removed).
  assert.equal((await call("DELETE", "/api/admin/categories/qa-cat", staff)).status, 403);
  assert.equal((await call("GET", "/api/admin/orders", staff)).status, 403);
  // The audit row is written under the team member's own account.
  const row = s.db.prepare("SELECT user_id FROM audit WHERE entity_id='qa-cat' ORDER BY id DESC LIMIT 1").get();
  assert.equal(row.user_id, staffId);
  const me = await call("GET", "/api/me", staff);
  assert.equal(me.body.user.role, "STAFF", "the account itself never becomes ADMIN");
  assert.equal(me.body.user.staffRole, "ทีมหมวดหมู่");
});

test("money, settings, team and code reveal stay ADMIN only even with every grant", async (t) => {
  const { call, admin, staff, staffId } = shop(t);
  const everything = {};
  for (const [key, value] of Object.entries(BASELINE_PERMISSIONS))
    everything[key] = Object.fromEntries(Object.keys(value).map((a) => [a, true]));
  const role = (await call("POST", "/api/admin/staff-roles", admin, { name: "ทุกอย่าง", permissions: everything })).body.role;
  await call("POST", "/api/admin/team/" + staffId + "/staff-role", admin, { staffRoleId: role.id });
  for (const [method, path] of [
    ["GET", "/api/admin/transactions"],
    ["GET", "/api/admin/finance/days"],
    ["POST", "/api/admin/settings"],
    ["GET", "/api/admin/audit"],
    ["GET", "/api/admin/staff-roles"],
    ["POST", "/api/admin/team"],
    ["POST", "/api/admin/orders/any/refund"],
    ["POST", "/api/admin/orders/any/cancel"],
    ["POST", "/api/admin/manual-orders"],
    ["POST", "/api/admin/customers/any/credit"],
    ["POST", "/api/admin/customers/any/reset-password"],
    ["POST", "/api/admin/inventory/any/reveal"],
  ])
    assert.equal((await call(method, path, staff, {})).status, 403, method + " " + path);
  // Dashboard granted: the overview (with money) opens.
  const overview = await call("GET", "/api/admin", staff);
  assert.equal(overview.status, 200);
  assert.equal(typeof overview.body.revenue, "number");
});

test("catalogue-only access reads the overview without money", async (t) => {
  const { call, admin, staff, staffId } = shop(t);
  const role = (await call("POST", "/api/admin/staff-roles", admin, { name: "ทีมสินค้า", permissions: grant("products", "read", "update") })).body.role;
  await call("POST", "/api/admin/team/" + staffId + "/staff-role", admin, { staffRoleId: role.id });
  const overview = await call("GET", "/api/admin", staff);
  assert.equal(overview.status, 200);
  assert.equal(overview.body.revenue, null);
  assert.ok(Array.isArray(overview.body.products));
  assert.equal((await call("GET", "/api/admin/summary", staff)).status, 403);
});

test("role rules: names unique, unknown modules 400, built-in and in-use roles cannot be deleted", async (t) => {
  const { s, call, admin, staffId, buyerId } = shop(t);
  assert.equal((await call("POST", "/api/admin/staff-roles", admin, { name: "x" })).status, 400);
  assert.equal((await call("POST", "/api/admin/staff-roles", admin, { name: "บทบาท A", permissions: { finance: { read: true } } })).status, 400);
  assert.equal((await call("POST", "/api/admin/staff-roles", admin, { name: "บทบาท A", permissions: [] })).status, 400);
  const a = (await call("POST", "/api/admin/staff-roles", admin, { name: "บทบาท A" })).body.role;
  assert.equal((await call("POST", "/api/admin/staff-roles", admin, { name: "บทบาท a" })).status, 409);
  assert.equal((await call("DELETE", "/api/admin/staff-roles/" + BUILT_IN_ROLE_ID, admin)).status, 409);
  await call("POST", "/api/admin/team/" + staffId + "/staff-role", admin, { staffRoleId: a.id });
  assert.equal((await call("DELETE", "/api/admin/staff-roles/" + a.id, admin)).status, 409);
  // Only STAFF accounts get a role; unknown role id is 400.
  assert.equal((await call("POST", "/api/admin/team/" + buyerId + "/staff-role", admin, { staffRoleId: a.id })).status, 404);
  assert.equal((await call("POST", "/api/admin/team/" + staffId + "/staff-role", admin, { staffRoleId: "nope" })).status, 400);
  // Back to the built-in role, then the custom role can go.
  await call("POST", "/api/admin/team/" + staffId + "/staff-role", admin, { staffRoleId: "" });
  assert.equal(s.db.prepare("SELECT staff_role_id FROM users WHERE id=?").get(staffId).staff_role_id, null);
  assert.equal((await call("DELETE", "/api/admin/staff-roles/" + a.id, admin)).status, 200);
  const actions = s.db
    .prepare("SELECT action FROM audit WHERE action LIKE 'STAFF_ROLE_%' ORDER BY id")
    .all()
    .map((r) => r.action);
  assert.deepEqual(actions, ["STAFF_ROLE_CREATE", "STAFF_ROLE_ASSIGN", "STAFF_ROLE_ASSIGN", "STAFF_ROLE_DELETE"]);
});

test("routePermission maps actions and keeps money routes out", () => {
  assert.equal(routePermission("POST", "/api/admin/orders/o1/refund"), "admin");
  assert.equal(routePermission("GET", "/api/admin/orders/o1/payment-summary"), "admin");
  assert.equal(routePermission("GET", "/api/admin/transactions"), null);
  assert.deepEqual(routePermission("GET", "/api/admin/orders"), { module: "orders", action: "read" });
  assert.deepEqual(routePermission("POST", "/api/admin/products", {}), { module: "products", action: "create" });
  assert.deepEqual(routePermission("POST", "/api/admin/products", { id: "p" }), { module: "products", action: "update" });
  assert.deepEqual(routePermission("DELETE", "/api/admin/categories/c"), { module: "categories", action: "delete" });
  assert.deepEqual(routePermission("GET", "/api/admin/variants/v/inventory"), { module: "stock", action: "read" });
  assert.deepEqual(routePermission("POST", "/api/admin/inventory"), { module: "stock", action: "create" });
  assert.deepEqual(routePermission("GET", "/api/admin"), { module: "dashboard", action: "access" });
});

test("normalizePermissions drops unknown keys and non-boolean values", () => {
  const out = normalizePermissions({ orders: { read: "yes", update: true, hack: true }, finance: { read: true } });
  assert.equal(out.orders.read, false);
  assert.equal(out.orders.update, true);
  assert.equal(out.orders.access, false, "flags stay independent");
  assert.equal("hack" in out.orders, false);
  assert.equal("finance" in out, false);
});

test("a role with customers.update edits the name but never the sign-in email", async (t) => {
  const { s, call, admin, staff, staffId, buyerId } = shop(t);
  const role = await call("POST", "/api/admin/staff-roles", admin, {
    name: "แก้ข้อมูลลูกค้า",
    permissions: { customers: { access: true, read: true, update: true } },
  });
  await call("POST", `/api/admin/team/${staffId}/staff-role`, admin, { staffRoleId: role.body.role.id });
  const before = s.db.prepare("SELECT email FROM users WHERE id=?").get(buyerId).email;
  const takeover = await call("POST", `/api/admin/customers/${buyerId}`, staff, { firstName: "QA", lastName: "Buyer", email: "staff-owned@example.invalid" });
  assert.equal(takeover.status, 403);
  assert.equal(s.db.prepare("SELECT email FROM users WHERE id=?").get(buyerId).email, before);
  const rename = await call("POST", `/api/admin/customers/${buyerId}`, staff, { firstName: "Renamed", lastName: "Buyer", email: before });
  assert.equal(rename.status, 200);
  assert.equal(rename.body.customer.firstName, "Renamed");
  const byAdmin = await call("POST", `/api/admin/customers/${buyerId}`, admin, { firstName: "Renamed", email: "new-mail@example.invalid" });
  assert.equal(byAdmin.status, 200);
});
