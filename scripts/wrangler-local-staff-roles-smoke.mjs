/**
 * Team access roles + back-office lists against wrangler dev --local (Durable Object SQLite):
 * 1) ensureStaffRoles ran on the DO: built-in role "staff" listed, /api/me of a new team member
 *    carries the baseline permissions;
 * 2) admin creates a role (products + purchase history), assigns it (writes users.staff_role_id);
 *    the member opens /api/admin/products and /history/purchases, gets 403 on orders and finance;
 * 3) role rules: duplicate name 409, delete while in use 409, built-in delete 409, then unassign +
 *    delete 200; lists return `total` on the first page.
 * Usage: npm run build && npm run cloud:dev   then   node scripts/wrangler-local-staff-roles-smoke.mjs [baseUrl]
 * (ASTRA_ADMIN_PASSWORD in env or .dev.vars)
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";

const base = process.argv[2] ?? "http://127.0.0.1:4332";
function loadAdminPassword() {
  if (process.env.ASTRA_ADMIN_PASSWORD?.length >= 8) return process.env.ASTRA_ADMIN_PASSWORD;
  if (!existsSync(".dev.vars")) throw new Error("Missing .dev.vars — run npm run cloud:setup first");
  const match = /^ASTRA_ADMIN_PASSWORD=(.+)$/m.exec(readFileSync(".dev.vars", "utf8"));
  if (!match?.[1] || match[1].trim().length < 8) throw new Error("Add ASTRA_ADMIN_PASSWORD (>=8) to .dev.vars");
  return match[1].trim();
}

function client() {
  const jar = new Map();
  return async function api(method, path, body) {
    const headers = { "X-Astra-Request": "1", Origin: base };
    if (jar.size) headers.Cookie = [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch(base + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    for (const line of response.headers.getSetCookie?.() ?? []) {
      const [pair] = line.split(";");
      const i = pair.indexOf("=");
      if (i > 0) jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
    let data = {};
    try {
      data = await response.json();
    } catch {
      /* not JSON */
    }
    return { status: response.status, data };
  };
}
let passed = 0;
function ok(name, cond, detail) {
  assert.ok(cond, name + (detail ? " — " + JSON.stringify(detail).slice(0, 300) : ""));
  console.log("PASS", ++passed, name);
}
const tag = randomUUID().slice(0, 6);

const admin = client();
ok("admin login", (await admin("POST", "/api/login", { email: "admin@astra.local", password: loadAdminPassword() })).status === 200);

const list = await admin("GET", "/api/admin/staff-roles");
ok("built-in role exists on the DO", list.status === 200 && list.data.roles.some((r) => r.id === "staff" && r.builtIn), list.data);

const email = `role-smoke-${tag}@example.invalid`;
const created = await admin("POST", "/api/admin/team", { name: "Role Smoke " + tag, email, role: "STAFF" });
ok("team member created", created.status === 200 && created.data.temporaryPassword, created.data);
const memberId = created.data.member.id;
const staff = client();
ok("member login", (await staff("POST", "/api/login", { email, password: created.data.temporaryPassword })).status === 200);
const me = await staff("GET", "/api/me");
ok("baseline permissions on /api/me", me.data.user?.staffRole === "พนักงาน (ค่าเริ่มต้น)" && me.data.user?.permissions?.orders?.read === true, me.data);
ok("baseline member: no purchase history", (await staff("GET", "/api/admin/history/purchases")).status === 403);
ok("baseline member: cannot list roles", (await staff("GET", "/api/admin/staff-roles")).status === 403);

const name = "สินค้าและประวัติ " + tag;
const role = await admin("POST", "/api/admin/staff-roles", {
  name,
  description: "smoke",
  permissions: { products: { access: true, read: true, update: true }, "history.purchases": { access: true, read: true } },
});
ok("role created", role.status === 200 && role.data.role.name === name, role.data);
const roleId = role.data.role.id;
ok("duplicate name 409", (await admin("POST", "/api/admin/staff-roles", { name: name.toUpperCase(), permissions: {} })).status === 409);
const assigned = await admin("POST", `/api/admin/team/${memberId}/staff-role`, { staffRoleId: roleId });
ok("role assigned (users.staff_role_id written)", assigned.status === 200 && assigned.data.staffRoleId === roleId, assigned.data);

const products = await staff("GET", "/api/admin/products?limit=5");
ok("member opens products with total", products.status === 200 && typeof products.data.total === "number", products.data);
const history = await staff("GET", "/api/admin/history/purchases?limit=5");
ok("member opens purchase history", history.status === 200 && Array.isArray(history.data.purchases) && typeof history.data.total === "number", history.data);
ok(
  "history rows carry no secrets",
  history.data.purchases.every((p) => !("code" in p) && !("login_id_enc" in p) && !("password_enc" in p) && !("credentials" in p)),
);
ok("member: orders now closed (403)", (await staff("GET", "/api/admin/orders")).status === 403);
ok("member: finance never grantable (403)", (await staff("GET", "/api/admin/transactions")).status === 403);
ok("member: settings never grantable (403)", (await staff("POST", "/api/admin/settings", {})).status === 403);

ok("delete in-use role 409", (await admin("DELETE", "/api/admin/staff-roles/" + roleId)).status === 409);
ok("delete built-in role 409", (await admin("DELETE", "/api/admin/staff-roles/staff")).status === 409);
ok("back to built-in role", (await admin("POST", `/api/admin/team/${memberId}/staff-role`, { staffRoleId: "" })).status === 200);
ok("delete unused role", (await admin("DELETE", "/api/admin/staff-roles/" + roleId)).status === 200);
const audit = await admin("GET", "/api/admin/audit?limit=20");
const actions = (audit.data.entries ?? []).map((e) => e.action);
ok("audit has STAFF_ROLE_* rows", ["STAFF_ROLE_CREATE", "STAFF_ROLE_ASSIGN", "STAFF_ROLE_DELETE"].every((a) => actions.includes(a)), actions);
const users = await admin("GET", "/api/admin/customers?role=team&limit=5");
ok("customers ?role=team + total", users.status === 200 && typeof users.data.total === "number" && users.data.customers.every((c) => c.role !== "CUSTOMER"), users.data);

console.log(`\nOK ${passed} checks · ${base}`);
