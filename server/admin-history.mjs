/**
 * ประวัติการซื้อสินค้า: one row per stock unit handed to a customer (inventory rows bound
 * to an order or a preorder), newest first. Never returns the code / ID / password —
 * only which product went to whom and when; the order page stays the place to reveal it
 * (with its own audit). ADMIN, or a team member whose access role grants
 * history.purchases (staff-roles.mjs).
 */
const cursorOf = (parts) => Buffer.from(parts.join("\n"), "utf8").toString("base64url");

export function createAdminHistoryApis({ requireAdmin, all, one, fail, clean, bangkokDayRange }) {
  const optional = (value, max, label) =>
    value == null || String(value).trim() === "" ? null : clean(String(value).trim(), 1, max, label);
  const likeContains = (value) => "%" + String(value).replace(/[\\%_]/g, (c) => "\\" + c) + "%";

  // Sold units of ready-stock orders and of delivered preorders, with who bought them.
  const SOLD_UNITS = `
    SELECT i.id, i.sold_at, COALESCE(i.defective,0) AS defective,
           o.id AS order_id, 0 AS preorder, o.created_at AS ordered_at,
           u.id AS customer_id, u.name AS customer, u.email AS customer_email,
           p.id AS product_id, p.name AS product, v.label AS variant_label
    FROM inventory i
    JOIN orders o ON o.id = i.order_id
    JOIN users u ON u.id = o.user_id
    JOIN variants v ON v.id = i.variant_id
    JOIN products p ON p.id = v.product_id
    WHERE i.sold_at IS NOT NULL
    UNION ALL
    SELECT i.id, i.sold_at, COALESCE(i.defective,0) AS defective,
           r.id AS order_id, 1 AS preorder, r.created_at AS ordered_at,
           u.id AS customer_id, u.name AS customer, u.email AS customer_email,
           p.id AS product_id, p.name AS product, v.label AS variant_label
    FROM inventory i
    JOIN reservations r ON r.id = i.reservation_id
    JOIN users u ON u.id = r.user_id
    JOIN variants v ON v.id = i.variant_id
    JOIN products p ON p.id = v.product_id
    WHERE i.sold_at IS NOT NULL`;

  function adminPurchaseHistory(user, query = {}) {
    requireAdmin(user);
    const rawLimit = query.limit == null || String(query.limit).trim() === "" ? 25 : Number(query.limit);
    if (!Number.isInteger(rawLimit) || rawLimit < 1) fail(400, "จำนวนรายการไม่ถูกต้อง");
    const limit = Math.min(100, rawLimit);
    const q = optional(query.q, 120, "คำค้น");
    const product = optional(query.product, 80, "สินค้า");
    const customer = optional(query.customer, 120, "ลูกค้า");
    const hasFrom = query.from != null && String(query.from).trim() !== "";
    const hasTo = query.to != null && String(query.to).trim() !== "";
    if (hasFrom !== hasTo) fail(400, "ต้องส่ง from และ to คู่กัน");
    const range = hasFrom ? bangkokDayRange(String(query.from).trim(), String(query.to).trim()) : null;
    let cursor = null;
    if (query.cursor != null && String(query.cursor).trim() !== "") {
      try {
        cursor = Buffer.from(String(query.cursor), "base64url").toString("utf8").split("\n");
      } catch {
        cursor = null;
      }
      if (!cursor || cursor.length !== 2 || cursor.some((part) => !part)) fail(400, "cursor ไม่ถูกต้อง");
    }

    const where = [];
    const params = [];
    if (range) {
      where.push("sold_at >= ? AND sold_at <= ?");
      params.push(range.fromUtc, range.toUtc);
    }
    if (product) {
      where.push("(product_id = ? OR product LIKE ? ESCAPE '\\')");
      params.push(product, likeContains(product));
    }
    if (customer) {
      where.push("(customer_id = ? OR customer LIKE ? ESCAPE '\\' OR customer_email LIKE ? ESCAPE '\\')");
      params.push(customer, likeContains(customer), likeContains(customer));
    }
    if (q) {
      const like = likeContains(q);
      where.push(
        "(order_id LIKE ? ESCAPE '\\' OR id LIKE ? ESCAPE '\\' OR product LIKE ? ESCAPE '\\' OR variant_label LIKE ? ESCAPE '\\' OR customer LIKE ? ESCAPE '\\' OR customer_email LIKE ? ESCAPE '\\')",
      );
      params.push(like, like, like, like, like, like);
    }
    const total = cursor
      ? undefined
      : one(`SELECT COUNT(*) AS n FROM (${SOLD_UNITS})${where.length ? " WHERE " + where.join(" AND ") : ""}`, ...params).n;
    if (cursor) {
      where.push("(sold_at < ? OR (sold_at = ? AND id < ?))");
      params.push(cursor[0], cursor[0], cursor[1]);
    }
    const rows = all(
      `SELECT * FROM (${SOLD_UNITS})${where.length ? " WHERE " + where.join(" AND ") : ""}
       ORDER BY sold_at DESC, id DESC LIMIT ?`,
      ...params,
      limit + 1,
    );
    const page = rows.slice(0, limit).map((r) => ({
      id: r.id,
      sold_at: r.sold_at,
      order_id: r.order_id,
      ordered_at: r.ordered_at,
      preorder: !!r.preorder,
      defective: !!r.defective,
      customer_id: r.customer_id,
      customer: r.customer,
      customer_email: r.customer_email,
      product_id: r.product_id,
      product: r.product,
      variant_label: r.variant_label,
    }));
    const last = page[page.length - 1];
    const nextCursor = rows.length > limit ? cursorOf([last.sold_at, last.id]) : null;
    return total === undefined ? { purchases: page, nextCursor } : { purchases: page, nextCursor, total };
  }

  return { adminPurchaseHistory };
}
