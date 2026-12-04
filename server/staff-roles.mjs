/**
 * Access roles for team members (สิทธิ์การเข้าถึงสำหรับทีมงาน).
 *
 * - ADMIN always has full access; nothing here changes what an admin can do.
 * - Every STAFF account has one access role (users.staff_role_id; NULL = the built-in
 *   "พนักงาน" role, which matches what STAFF could do before roles existed).
 * - One gate in api-handler.mjs (applyStaffAccess) checks each STAFF request against
 *   ROUTE_RULES: a missing permission is 403. A permission beyond the built-in baseline
 *   lets that one request through the route's ADMIN gate (the request runs as ADMIN).
 * - Money, settings, the team, access roles, code reveal and other sensitive routes are
 *   never grantable (ADMIN_ONLY): they keep their own ADMIN gate whatever the role says.
 * - The client never sends permissions (withoutClientPrivileges drops them).
 */
import { randomUUID } from "node:crypto";

export const PERMISSION_ACTIONS = ["access", "create", "read", "update", "delete"];

/** Modules a role can grant, in the order the editor shows them. */
export const PERMISSION_MODULES = [
  { key: "dashboard", label: "ภาพรวมร้านค้า", hint: "เห็นยอดขายและสถิติของร้าน", actions: ["access"], money: true },
  { key: "reports", label: "รายงานสถิติ", hint: "รายงานยอดขายและกำไร ส่งออกรายงาน", actions: ["access", "read"], money: true },
  { key: "products", label: "สินค้า", hint: "ข้อมูลสินค้า ตัวเลือก ราคา และรูป", actions: ["access", "create", "read", "update", "delete"] },
  { key: "stock", label: "สต็อกสินค้า", hint: "นำเข้าและจัดการบัญชีสต็อก (ไม่รวมการเปิดดูรหัสที่ยังไม่ขาย)", actions: ["access", "create", "read", "update", "delete"] },
  { key: "categories", label: "หมวดหมู่", hint: "สร้าง แก้ไข และเรียงหมวดหมู่", actions: ["access", "create", "read", "update", "delete"] },
  { key: "coupons", label: "คูปอง", hint: "สร้าง แก้ไข และปิดคูปอง", actions: ["access", "create", "read", "update", "delete"] },
  { key: "orders", label: "ออเดอร์", hint: "ดูออเดอร์ ส่งของ คิวพรีออเดอร์ (ไม่รวมคืนเงิน/ยกเลิก)", actions: ["access", "read", "update"] },
  { key: "customers", label: "ผู้ใช้", hint: "ข้อมูลลูกค้า แท็ก และสถานะบัญชี", actions: ["access", "create", "read", "update", "delete"] },
  { key: "reviews", label: "รีวิว", hint: "ตอบกลับและซ่อนรีวิว", actions: ["access", "read", "update"] },
  { key: "chat", label: "แชท", hint: "ตอบแชทลูกค้าและข้อความสำเร็จรูป", actions: ["access", "create", "read", "update", "delete"] },
  { key: "history.purchases", label: "ประวัติการซื้อสินค้า", hint: "รายการสินค้าที่ส่งให้ลูกค้าแล้ว", actions: ["access", "read"] },
];
const MODULE_KEYS = new Set(PERMISSION_MODULES.map((m) => m.key));

const flags = (...on) => Object.fromEntries(PERMISSION_ACTIONS.map((a) => [a, on.includes(a)]));
const none = () => flags();

/** What STAFF could always do (before access roles). Also the built-in role's default. */
export const BASELINE_PERMISSIONS = Object.freeze({
  dashboard: none(),
  reports: none(),
  products: flags("read"),
  stock: flags("read"),
  categories: none(),
  coupons: none(),
  orders: flags("access", "read", "update"),
  customers: flags("access", "read"),
  reviews: flags("access", "read", "update"),
  chat: flags("access", "create", "read", "update", "delete"),
  "history.purchases": none(),
});

export const BUILT_IN_ROLE_ID = "staff";
const BUILT_IN_NAME = "พนักงาน (ค่าเริ่มต้น)";
const BUILT_IN_DESCRIPTION = "ตอบแชท ดูออเดอร์ ส่งของพรีออเดอร์ ดูลูกค้า และตอบรีวิว — ไม่เห็นการเงินและตั้งค่าร้าน";

/** Keep only known modules/actions as booleans (flags are independent, like the editor). */
export function normalizePermissions(raw) {
  const source = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const module of PERMISSION_MODULES) {
    const given = source[module.key];
    const row = none();
    if (given && typeof given === "object")
      for (const action of module.actions) row[action] = given[action] === true;
    out[module.key] = row;
  }
  return out;
}

/** Never grantable: checked before ROUTE_RULES, so these keep their ADMIN gate. */
const ADMIN_ONLY = [
  /^\/api\/admin\/orders\/[^/]+\/(payment-summary|slip|refund|cancel)$/,
  /^\/api\/admin\/orders\/[^/]+\/tax-invoice(\/|$)/,
  /^\/api\/admin\/orders\/[^/]+\/order-receipt\/(approve|reject)$/,
  /^\/api\/admin\/tax-invoices\/[^/]+\/void$/,
  /^\/api\/admin\/preorders\/[^/]+\/cancel$/,
  /^\/api\/admin\/manual-orders(\/|$)/,
  /^\/api\/admin\/customers\/[^/]+\/(credit|reset-password)$/,
  /^\/api\/admin\/inventory\/[^/]+\/reveal$/,
  /^\/api\/admin\/seat-groups\/[^/]+\/login$/,
];

/** [path pattern, module]; first match wins. Anything else keeps its own gate. */
const ROUTE_RULES = [
  [/^\/api\/admin(\/summary)?$/, "dashboard"],
  [/^\/api\/admin\/reports\//, "reports"],
  [/^\/api\/admin\/(variants\/[^/]+\/inventory|inventory|seat-groups|seats)(\/|$)/, "stock"],
  [/^\/api\/admin\/(products|variants|product-images)(\/|$)/, "products"],
  [/^\/api\/admin\/categories(\/|$)/, "categories"],
  [/^\/api\/admin\/coupons(\/|$)/, "coupons"],
  [/^\/api\/admin\/(orders|preorders|fulfilment|reservations|order-receipts|tax-invoices)(\/|$)/, "orders"],
  [/^\/api\/(staff\/orders|queue)$/, "orders"],
  [/^\/api\/admin\/(customers|customer-tags)(\/|$)/, "customers"],
  [/^\/api\/admin\/reviews(\/|$)/, "reviews"],
  [/^\/api\/admin\/canned-replies(\/|$)/, "chat"],
  [/^\/api\/chat\/(threads|images|files)(\/|$)/, "chat"],
  [/^\/api\/admin\/history\/purchases$/, "history.purchases"],
];

/** POSTs that add something new (the rest of POST / PATCH are "update"). */
const CREATE_ROUTES = [
  /^\/api\/admin\/(categories|coupons|canned-replies|customer-tags|inventory)$/,
  /^\/api\/admin\/products\/[^/]+\/(variants|duplicate)$/,
  /^\/api\/admin\/coupons\/[^/]+\/duplicate$/,
  /^\/api\/chat\/threads$/,
];

/** { module, action } for a request, "admin" for never-grantable, or null (not covered). */
export function routePermission(method, path, input = {}) {
  if (ADMIN_ONLY.some((re) => re.test(path))) return "admin";
  const rule = ROUTE_RULES.find(([re]) => re.test(path));
  if (!rule) return null;
  const module = rule[1];
  let action;
  if (method === "GET" || method === "HEAD") action = module === "dashboard" ? "access" : "read";
  else if (method === "DELETE") action = "delete";
  else if (path === "/api/admin/products" && method === "POST") action = input?.id ? "update" : "create";
  else if (CREATE_ROUTES.some((re) => re.test(path))) action = "create";
  else action = "update";
  return { module, action };
}

export function ensureStaffRoles(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS staff_roles(
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    permissions TEXT NOT NULL DEFAULT '{}',
    built_in INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`);
  const columns = db.prepare("PRAGMA table_info(users)").all();
  if (!columns.some((c) => c.name === "staff_role_id")) db.exec("ALTER TABLE users ADD COLUMN staff_role_id TEXT");
  db.exec("CREATE INDEX IF NOT EXISTS idx_users_staff_role ON users(staff_role_id)");
  db.prepare(
    "INSERT OR IGNORE INTO staff_roles(id,name,description,permissions,built_in) VALUES(?,?,?,?,1)",
  ).run(BUILT_IN_ROLE_ID, BUILT_IN_NAME, BUILT_IN_DESCRIPTION, JSON.stringify(BASELINE_PERMISSIONS));
}

export function createStaffRoleApis({ one, all, run, tx, fail, clean, requireAdmin }) {
  const auditDetail = (user, action, entity, detail) =>
    run(
      "INSERT INTO audit(user_id,action,entity_id,detail) VALUES(?,?,?,?)",
      user?.id ?? null,
      action,
      entity ?? null,
      detail == null ? null : JSON.stringify(detail),
    );
  const parse = (text) => {
    try {
      return normalizePermissions(JSON.parse(text));
    } catch {
      return normalizePermissions({});
    }
  };
  const view = (row) => ({
    id: row.id,
    name: row.name,
    description: row.description,
    builtIn: !!row.built_in,
    permissions: parse(row.permissions),
    members: row.members ?? 0,
    created_at: row.created_at,
    updated_at: row.updated_at,
  });
  const roleRow = (id) =>
    one(
      `SELECT r.*,(SELECT COUNT(*) FROM users u WHERE u.role='STAFF' AND COALESCE(u.staff_role_id,?)=r.id) AS members
       FROM staff_roles r WHERE r.id=?`,
      BUILT_IN_ROLE_ID,
      id,
    );

  /** Permissions of a signed-in team member; null for customers. ADMIN = everything. */
  function permissionsFor(user) {
    if (!user || (user.role !== "STAFF" && user.role !== "ADMIN")) return null;
    if (user.role === "ADMIN") {
      const all = {};
      for (const m of PERMISSION_MODULES) all[m.key] = flags(...m.actions);
      return all;
    }
    const row =
      one("SELECT permissions FROM staff_roles WHERE id=?", user.staff_role_id ?? BUILT_IN_ROLE_ID) ??
      one("SELECT permissions FROM staff_roles WHERE id=?", BUILT_IN_ROLE_ID);
    return row ? parse(row.permissions) : normalizePermissions(BASELINE_PERMISSIONS);
  }

  function roleNameFor(user) {
    if (user?.role !== "STAFF") return null;
    return one("SELECT name FROM staff_roles WHERE id=?", user.staff_role_id ?? BUILT_IN_ROLE_ID)?.name ?? BUILT_IN_NAME;
  }

  /**
   * The one STAFF gate (api-handler.mjs). Returns the user the request runs as:
   * unchanged, or a copy with role ADMIN when the role grants more than the baseline.
   * Throws 403 when the role does not allow the request.
   */
  function applyStaffAccess(user, method, path, input) {
    if (user?.role !== "STAFF") return user;
    const need = routePermission(method, path, input);
    if (!need || need === "admin") return user;
    const permissions = permissionsFor(user);
    // The product editor and stock pages read the catalogue from GET /api/admin; without
    // dashboard access that answer carries no money (domain.mjs adminOverview).
    if (
      path === "/api/admin" &&
      method === "GET" &&
      !permissions.dashboard.access &&
      (permissions.products.access || permissions.stock.access)
    )
      return { ...user, role: "ADMIN", staffElevated: true, staffPermissions: permissions, staffNoMoney: true };
    if (!permissions[need.module]?.[need.action]) fail(403, "บทบาทของคุณยังไม่ได้รับสิทธิ์นี้ ติดต่อแอดมินร้าน");
    if (BASELINE_PERMISSIONS[need.module]?.[need.action]) return user;
    return { ...user, role: "ADMIN", staffElevated: true, staffPermissions: permissions };
  }

  function staffRoles(user) {
    requireAdmin(user);
    const rows = all(
      `SELECT r.*,(SELECT COUNT(*) FROM users u WHERE u.role='STAFF' AND COALESCE(u.staff_role_id,?)=r.id) AS members
       FROM staff_roles r ORDER BY r.built_in DESC, r.created_at, r.name`,
      BUILT_IN_ROLE_ID,
    );
    return { roles: rows.map(view), modules: PERMISSION_MODULES, baseline: BASELINE_PERMISSIONS };
  }

  function staffRole(user, id) {
    requireAdmin(user);
    const row = roleRow(clean(id, 1, 80, "บทบาท"));
    if (!row) fail(404, "ไม่พบบทบาท");
    return { role: view(row), modules: PERMISSION_MODULES, baseline: BASELINE_PERMISSIONS };
  }

  function saveStaffRole(user, input = {}) {
    requireAdmin(user);
    const name = clean(input.name, 2, 60, "ชื่อบทบาท");
    const description =
      input.description == null || String(input.description).trim() === ""
        ? ""
        : clean(input.description, 1, 300, "คำอธิบาย");
    if (input.permissions != null && (typeof input.permissions !== "object" || Array.isArray(input.permissions)))
      fail(400, "สิทธิ์ไม่ถูกต้อง");
    for (const key of Object.keys(input.permissions ?? {}))
      if (!MODULE_KEYS.has(key)) fail(400, "ไม่รู้จักสิทธิ์ " + String(key).slice(0, 40));
    const permissions = normalizePermissions(input.permissions);
    return tx(() => {
      const clash = one(
        "SELECT id FROM staff_roles WHERE lower(name)=lower(?) AND id<>?",
        name,
        input.id ? String(input.id) : "",
      );
      if (clash) fail(409, "มีบทบาทชื่อนี้แล้ว");
      if (input.id) {
        const row = one("SELECT * FROM staff_roles WHERE id=?", clean(input.id, 1, 80, "บทบาท"));
        if (!row) fail(404, "ไม่พบบทบาท");
        run(
          "UPDATE staff_roles SET name=?,description=?,permissions=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
          name,
          description,
          JSON.stringify(permissions),
          row.id,
        );
        auditDetail(user, "STAFF_ROLE_UPDATE", row.id, { name });
        return { role: view(roleRow(row.id)) };
      }
      const id = randomUUID();
      run(
        "INSERT INTO staff_roles(id,name,description,permissions) VALUES(?,?,?,?)",
        id,
        name,
        description,
        JSON.stringify(permissions),
      );
      auditDetail(user, "STAFF_ROLE_CREATE", id, { name });
      return { role: view(roleRow(id)) };
    });
  }

  function deleteStaffRole(user, id) {
    requireAdmin(user);
    return tx(() => {
      const row = roleRow(clean(id, 1, 80, "บทบาท"));
      if (!row) fail(404, "ไม่พบบทบาท");
      if (row.built_in) fail(409, "บทบาทเริ่มต้นของระบบลบไม่ได้");
      if (row.members > 0) fail(409, "ยังมีทีมงาน " + row.members + " คนใช้บทบาทนี้ ย้ายไปบทบาทอื่นก่อน");
      run("DELETE FROM staff_roles WHERE id=?", row.id);
      auditDetail(user, "STAFF_ROLE_DELETE", row.id, { name: row.name });
      return { deleted: row.id };
    });
  }

  /** Put a STAFF account on an access role (null / "" = the built-in role). */
  function assignStaffRole(user, memberId, input = {}) {
    requireAdmin(user);
    return tx(() => {
      const member = one("SELECT * FROM users WHERE id=?", clean(memberId, 1, 80, "ทีมงาน"));
      if (!member || member.role !== "STAFF") fail(404, "ไม่พบทีมงาน (กำหนดบทบาทได้เฉพาะบัญชีทีมงาน)");
      const raw = input.staffRoleId;
      const roleId = raw == null || raw === "" ? BUILT_IN_ROLE_ID : clean(raw, 1, 80, "บทบาท");
      const role = one("SELECT * FROM staff_roles WHERE id=?", roleId);
      if (!role) fail(400, "บทบาทไม่ถูกต้อง");
      const before = member.staff_role_id ?? BUILT_IN_ROLE_ID;
      if (before === role.id) return { memberId: member.id, staffRoleId: role.id, staffRole: role.name };
      run("UPDATE users SET staff_role_id=? WHERE id=?", role.id === BUILT_IN_ROLE_ID ? null : role.id, member.id);
      auditDetail(user, "STAFF_ROLE_ASSIGN", member.id, { role: role.name });
      return { memberId: member.id, staffRoleId: role.id, staffRole: role.name };
    });
  }

  /** Role name per STAFF account (team page / users list). */
  function staffRoleNames(ids) {
    if (!ids.length) return new Map();
    const rows = all(
      `SELECT u.id, COALESCE(r.name, ?) AS name, COALESCE(u.staff_role_id, ?) AS role_id
       FROM users u LEFT JOIN staff_roles r ON r.id = COALESCE(u.staff_role_id, ?)
       WHERE u.role='STAFF' AND u.id IN (${ids.map(() => "?").join(",")})`,
      BUILT_IN_NAME,
      BUILT_IN_ROLE_ID,
      BUILT_IN_ROLE_ID,
      ...ids,
    );
    return new Map(rows.map((r) => [r.id, { name: r.name, id: r.role_id }]));
  }

  return {
    permissionsFor,
    roleNameFor,
    applyStaffAccess,
    staffRoles,
    staffRole,
    saveStaffRole,
    deleteStaffRole,
    assignStaffRole,
    staffRoleNames,
  };
}
