// ประวัติการซื้อสินค้า (server/admin-history.mjs): one row per sold unit, no secrets,
// filters + paging, ADMIN or a role with history.purchases.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createCommerce } from "../server/commerce.mjs";
import { createAPIHandler } from "../server/api-handler.mjs";

const BASE = "http://127.0.0.1:4331";

function shop(t) {
  const s = createCommerce({ allowDemoAdmin: true });
  t.after(() => s.db.close());
  const handle = createAPIHandler(s);
  let ip = 0;
  async function call(method, path, token, body) {
    const headers = { Cookie: token ? "astra_session=" + token : "", "CF-Connecting-IP": "198.18.7." + (++ip % 250) };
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
  const buyerAuth = s.register({ name: "Hist Buyer", email: "hist-buyer@example.invalid", password: "Buyer-only-Password-123" });
  const buyer = s.session(buyerAuth.token);
  const staffAuth = s.register({ name: "Hist Staff", email: "hist-staff@example.invalid", password: "Staff-only-Password-123" });
  s.db.prepare("UPDATE users SET role='STAFF' WHERE id=?").run(staffAuth.user.id);
  const buy = (key) => {
    const order = s.createOrder(buyer, { variantId: "stream-plus-30", quantity: 1, requestKey: key + "-request-key" });
    const paid = s.pay(buyer, order.id, { paymentToken: order.paymentToken, outcome: "success" });
    return { id: order.id, codes: paid.codes ?? [] };
  };
  return { s, call, admin, buy, buyerToken: buyerAuth.token, buyerId: buyerAuth.user.id, staff: staffAuth.token, staffId: staffAuth.user.id };
}

test("purchase history lists each sold unit without codes or passwords", async (t) => {
  const { call, admin, buy, buyerId } = shop(t);
  const first = buy("hist-1");
  const second = buy("hist-2");
  const res = await call("GET", "/api/admin/history/purchases", admin);
  assert.equal(res.status, 200);
  const mine = res.body.purchases.filter((p) => p.customer_id === buyerId);
  assert.equal(mine.length, 2);
  assert.ok(res.body.total >= 2);
  assert.deepEqual(new Set(mine.map((p) => p.order_id)), new Set([first.id, second.id]));
  const row = mine[0];
  assert.equal(row.product, "DISNEY+");
  assert.ok(row.variant_label);
  assert.equal(row.preorder, false);
  // Nothing secret leaves the server.
  const blob = JSON.stringify(res.body);
  const secrets = [...first.codes, ...second.codes].flatMap((c) => (typeof c === "string" ? [c] : [c.loginId, c.password]));
  assert.ok(secrets.length >= 2);
  for (const secret of secrets) assert.ok(!blob.includes(String(secret)), "secret leaked");
  for (const key of ["login_id_enc", "password_enc", "code", "password", "loginId"]) assert.ok(!(key in row), key + " in row");
});

test("filters, total and paging", async (t) => {
  const { call, admin, buy, buyerId } = shop(t);
  for (let i = 0; i < 3; i++) buy("hist-page-" + i);
  const byCustomer = await call("GET", "/api/admin/history/purchases?customer=" + buyerId + "&limit=2", admin);
  assert.equal(byCustomer.body.total, 3);
  assert.equal(byCustomer.body.purchases.length, 2);
  assert.ok(byCustomer.body.nextCursor);
  const page2 = await call(
    "GET",
    "/api/admin/history/purchases?customer=" + buyerId + "&limit=2&cursor=" + byCustomer.body.nextCursor,
    admin,
  );
  assert.equal(page2.body.purchases.length, 1);
  assert.equal(page2.body.nextCursor, null);
  assert.equal("total" in page2.body, false, "total only on the first page");
  const ids = new Set([...byCustomer.body.purchases, ...page2.body.purchases].map((p) => p.id));
  assert.equal(ids.size, 3);
  assert.equal((await call("GET", "/api/admin/history/purchases?q=no-such-thing-xyz", admin)).body.total, 0);
  assert.equal((await call("GET", "/api/admin/history/purchases?q=hist%20buyer", admin)).body.total, 3);
  const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
  assert.equal((await call("GET", `/api/admin/history/purchases?customer=${buyerId}&from=${today}&to=${today}`, admin)).body.total, 3);
  assert.equal((await call("GET", "/api/admin/history/purchases?from=2020-01-01&to=2020-01-02&customer=" + buyerId, admin)).body.total, 0);
});

test("bad input is 400; access is ADMIN or a role with history.purchases", async (t) => {
  const { call, admin, buyerToken, staff, staffId } = shop(t);
  assert.equal((await call("GET", "/api/admin/history/purchases?from=2026-01-01", admin)).status, 400);
  assert.equal((await call("GET", "/api/admin/history/purchases?limit=0", admin)).status, 400);
  assert.equal((await call("GET", "/api/admin/history/purchases?cursor=%%%", admin)).status, 400);
  assert.equal((await call("GET", "/api/admin/history/purchases")).status, 401);
  assert.equal((await call("GET", "/api/admin/history/purchases", buyerToken)).status, 403);
  assert.equal((await call("GET", "/api/admin/history/purchases", staff)).status, 403);
  const role = (
    await call("POST", "/api/admin/staff-roles", admin, {
      name: "ดูประวัติซื้อ",
      permissions: { "history.purchases": { access: true, read: true } },
    })
  ).body.role;
  await call("POST", "/api/admin/team/" + staffId + "/staff-role", admin, { staffRoleId: role.id });
  assert.equal((await call("GET", "/api/admin/history/purchases", staff)).status, 200);
});
