// ประวัติ / บันทึกการทำรายการ: purchases (sold units, no secrets) and payments
// (wallet top-ups, order payments, refunds from the ledger). Audit lives in AdminLists.
import { useState } from "react";
import { Download, Eye, RotateCcw } from "lucide-react";
import { ErrorMessage, Link, Status, useStore } from "./App";
import { api, dateTime, money } from "./api";
import { DateRange, FilterBar, Select, downloadCsv, shortId } from "./AdminLists";
import { ListTools, PageHeading, Pager, listQuery, useColumns, useCursorList, type Filters } from "./AdminTable";

type Purchase = {
  id: string;
  sold_at: string;
  order_id: string;
  preorder: boolean;
  defective: boolean;
  customer_id: string;
  customer: string;
  customer_email: string;
  product_id: string;
  product: string;
  variant_label: string;
};

const emptyPurchaseFilters: Filters = { q: "", from: "", to: "" };
const PURCHASE_COLUMNS = [
  { key: "product", label: "สินค้า", required: true },
  { key: "customer", label: "ผู้ซื้อ" },
  { key: "ref", label: "เลขอ้างอิง" },
  { key: "date", label: "วันที่ซื้อ" },
];

/** Pull every page of a list for CSV (capped), with the same filters as the screen. */
async function allRows<T>(path: string, key: string, filters: Filters, cap = 10000) {
  const rows: T[] = [];
  let cursor: string | null = null;
  do {
    const page: Record<string, unknown> = await api(path + listQuery({ ...filters, limit: "100" }, cursor));
    rows.push(...(page[key] as T[]));
    cursor = (page.nextCursor as string | null) ?? null;
  } while (cursor && rows.length < cap);
  return rows;
}

export function PurchaseHistory() {
  const { go } = useStore();
  const [filters, setFilters] = useState<Filters>(emptyPurchaseFilters);
  const [exporting, setExporting] = useState(false);
  const list = useCursorList<Purchase>("/admin/history/purchases", "purchases", { ...filters, limit: "25" }, ["orders"]);
  const columns = useColumns("purchases", PURCHASE_COLUMNS);
  const { show } = columns;
  const set = (patch: Filters) => setFilters((f) => ({ ...f, ...patch }));
  const active = Object.values(filters).some(Boolean);
  async function exportCsv() {
    setExporting(true);
    try {
      const rows = await allRows<Purchase>("/admin/history/purchases", "purchases", filters);
      downloadCsv("purchase-history.csv", [
        ["วันที่ซื้อ", "สินค้า", "ตัวเลือก", "ผู้ซื้อ", "อีเมล", "เลขคำสั่งซื้อ", "รหัสชิ้นสต็อก", "ประเภท", "เคลม"],
        ...rows.map((p) => [
          p.sold_at,
          p.product,
          p.variant_label,
          p.customer,
          p.customer_email,
          p.order_id,
          p.id,
          p.preorder ? "พรีออเดอร์" : "พร้อมส่ง",
          p.defective ? "เสีย/เคลมแล้ว" : "",
        ]),
      ]);
    } finally {
      setExporting(false);
    }
  }
  return (
    <>
      <PageHeading
        label="ประวัติ / บันทึกการทำรายการ"
        title="ประวัติการซื้อสินค้า"
        description="สินค้าที่ส่งให้ลูกค้าแล้วทีละชิ้น ไม่แสดงรหัสหรือรหัสผ่าน เปิดดูได้ที่หน้าออเดอร์ (มีบันทึกการเปิดดู)"
      >
        <button className="button secondary" onClick={exportCsv} disabled={exporting}>
          <Download size={15} />
          {exporting ? "กำลังเตรียมไฟล์…" : "ส่งออกประวัติการซื้อ"}
        </button>
      </PageHeading>
      <FilterBar
        search={filters.q}
        placeholder="ค้นสินค้า ผู้ซื้อ หรือเลขคำสั่งซื้อ"
        onSearch={(q) => set({ q })}
        onReset={() => setFilters(emptyPurchaseFilters)}
        active={active}
      >
        <DateRange from={filters.from} to={filters.to} onChange={(from, to) => set({ from, to })} />
      </FilterBar>
      <ListTools list={list} columns={columns} />
      <ErrorMessage message={list.error} />
      <div className="table-scroll reference-table admin-list-table">
        <table>
          <thead>
            <tr>
              <th>สินค้า</th>
              {show("customer") && <th>ผู้ซื้อ</th>}
              {show("ref") && <th>เลขอ้างอิง</th>}
              {show("date") && <th>วันที่ซื้อ</th>}
              <th className="admin-row-actions-col">
                <span className="sr-only">ดูข้อมูล</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {list.rows?.map((p) => (
              <tr key={p.id} className="admin-row-link" onClick={() => go("/admin/orders/" + p.order_id)}>
                <td>
                  <strong className="history-product">{p.product}</strong>
                  <small>
                    {p.variant_label}
                    {p.preorder && <span className="admin-chip">พรีออเดอร์</span>}
                    {p.defective && <span className="admin-chip">เสีย/เคลมแล้ว</span>}
                  </small>
                </td>
                {show("customer") && (
                  <td>
                    <span className="admin-role-pill">{p.customer}</span>
                    <small>{p.customer_email.endsWith(".local") ? "" : p.customer_email}</small>
                  </td>
                )}
                {show("ref") && (
                  <td className="mono">
                    {shortId(p.order_id)}
                    <small>ชิ้น {p.id.slice(0, 8)}</small>
                  </td>
                )}
                {show("date") && <td className="nowrap">{dateTime(p.sold_at)}</td>}
                <td className="admin-row-actions-col" onClick={(e) => e.stopPropagation()}>
                  <div className="admin-table-actions">
                    <Link to={"/admin/orders/" + p.order_id} className="button secondary admin-view-button">
                      <Eye size={15} />
                      ดูข้อมูล
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.rows === null && !list.error && <p className="reference-empty-text">กำลังโหลด…</p>}
        {list.rows?.length === 0 && (
          <p className="reference-empty-text">{active ? "ไม่พบรายการตามตัวกรอง" : "ยังไม่มีการซื้อสินค้า"}</p>
        )}
      </div>
      <Pager list={list} />
    </>
  );
}

type Payment = {
  id: string;
  user_id: string;
  customer: string;
  customer_email: string;
  amount: number;
  label: string;
  kind: string;
  direction: "in" | "out";
  status: string;
  order_id: string | null;
  provider_ref: string | null;
  created_at: string;
  finalized_at: string | null;
};

const paymentKindText: Record<string, string> = {
  TOPUP: "เติมเงิน",
  PAYMENT_IN: "ชำระคำสั่งซื้อ",
  PURCHASE: "ซื้อด้วยเครดิต",
  REFUND: "คืนเงิน",
  ADJUSTMENT: "ปรับยอด",
  WITHDRAWAL: "ถอนเงิน",
  FEE: "ค่าธรรมเนียม",
};
const emptyPaymentFilters: Filters = { q: "", kind: "", status: "", from: "", to: "" };
const PAYMENT_COLUMNS = [
  { key: "customer", label: "ผู้ใช้", required: true },
  { key: "kind", label: "ประเภท" },
  { key: "channel", label: "ช่องทาง / อ้างอิง" },
  { key: "amount", label: "ยอดเงิน" },
  { key: "status", label: "สถานะ" },
  { key: "date", label: "อัปเดตล่าสุด" },
];

/** ประวัติการชำระเงิน: the ledger rows that are real payments (GET /admin/transactions). */
export function PaymentHistory() {
  const [filters, setFilters] = useState<Filters>(emptyPaymentFilters);
  const [exporting, setExporting] = useState(false);
  const list = useCursorList<Payment>("/admin/transactions", "transactions", { ...filters, limit: "25" }, ["orders", "customers"]);
  const columns = useColumns("payments-history", PAYMENT_COLUMNS);
  const { show } = columns;
  const set = (patch: Filters) => setFilters((f) => ({ ...f, ...patch }));
  const active = Object.values(filters).some(Boolean);
  async function exportCsv() {
    setExporting(true);
    try {
      const rows = await allRows<Payment>("/admin/transactions", "transactions", filters);
      downloadCsv("payment-history.csv", [
        ["วันที่", "ผู้ใช้", "อีเมล", "ประเภท", "รายการ", "ยอด (บาท)", "สถานะ", "เลขคำสั่งซื้อ", "อ้างอิงผู้ให้บริการ"],
        ...rows.map((p) => [
          p.finalized_at ?? p.created_at,
          p.customer,
          p.customer_email,
          paymentKindText[p.kind] ?? p.kind,
          p.label,
          ((p.direction === "out" ? -1 : 1) * Math.abs(p.amount) / 100).toFixed(2),
          p.status,
          p.order_id ?? "",
          p.provider_ref ?? "",
        ]),
      ]);
    } finally {
      setExporting(false);
    }
  }
  return (
    <>
      <PageHeading
        label="ประวัติ / บันทึกการทำรายการ"
        title="ประวัติการชำระเงิน"
        description="การเติมเงิน การชำระคำสั่งซื้อ และการคืนเงินของลูกค้า เวลาเป็นเวลาไทย · ดูสรุปยอดและปิดยอดได้ที่เมนูการเงิน"
      >
        <button className="button secondary" onClick={exportCsv} disabled={exporting}>
          <Download size={15} />
          {exporting ? "กำลังเตรียมไฟล์…" : "ส่งออกประวัติการชำระเงิน"}
        </button>
      </PageHeading>
      <FilterBar
        search={filters.q}
        placeholder="ค้นเลขรายการ เลขคำสั่งซื้อ หรือเลขอ้างอิง"
        onSearch={(q) => set({ q })}
        onReset={() => setFilters(emptyPaymentFilters)}
        active={active}
      >
        <Select
          label="ประเภท"
          value={filters.kind}
          onChange={(kind) => set({ kind })}
          options={[
            ["", "ทุกประเภท"],
            ["TOPUP", "เติมเงิน"],
            ["PAYMENT_IN", "ชำระคำสั่งซื้อ"],
            ["PURCHASE", "ซื้อด้วยเครดิต"],
            ["REFUND", "คืนเงิน"],
          ]}
        />
        <Select
          label="สถานะ"
          value={filters.status}
          onChange={(status) => set({ status })}
          options={[
            ["", "ทุกสถานะ"],
            ["SUCCEEDED", "สำเร็จ"],
            ["PENDING", "รอดำเนินการ"],
            ["FAILED", "ไม่สำเร็จ"],
          ]}
        />
        <DateRange from={filters.from} to={filters.to} onChange={(from, to) => set({ from, to })} />
      </FilterBar>
      <ListTools list={list} columns={columns}>
        <button type="button" className="admin-tool-button" onClick={list.reload}>
          <RotateCcw size={15} aria-hidden="true" />
          รีเฟรช
        </button>
      </ListTools>
      <ErrorMessage message={list.error} />
      <div className="table-scroll reference-table admin-list-table">
        <table>
          <thead>
            <tr>
              <th>ผู้ใช้</th>
              {show("kind") && <th>ประเภท</th>}
              {show("channel") && <th>ช่องทาง / อ้างอิง</th>}
              {show("amount") && <th className="num">ยอดเงิน</th>}
              {show("status") && <th>สถานะ</th>}
              {show("date") && <th>อัปเดตล่าสุด</th>}
            </tr>
          </thead>
          <tbody>
            {list.rows?.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link to={"/admin/customers/" + p.user_id}>{p.customer}</Link>
                  <small>{p.customer_email.endsWith(".local") ? "" : p.customer_email}</small>
                </td>
                {show("kind") && (
                  <td>
                    <span className={"admin-state-pill " + (p.direction === "out" ? "off" : "on")}>
                      {paymentKindText[p.kind] ?? p.kind}
                    </span>
                  </td>
                )}
                {show("channel") && (
                  <td>
                    {p.label}
                    <small>
                      {p.order_id ? <Link to={"/admin/orders/" + p.order_id}>{shortId(p.order_id)}</Link> : p.provider_ref ?? ""}
                    </small>
                  </td>
                )}
                {show("amount") && (
                  <td className={"num nowrap" + (p.direction === "out" ? " negative" : "")}>
                    {p.direction === "out" ? "−" : ""}
                    {money(Math.abs(p.amount))}
                  </td>
                )}
                {show("status") && (
                  <td>
                    <Status status={p.status} />
                  </td>
                )}
                {show("date") && <td className="nowrap">{dateTime(p.finalized_at ?? p.created_at)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {list.rows === null && !list.error && <p className="reference-empty-text">กำลังโหลด…</p>}
        {list.rows?.length === 0 && (
          <p className="reference-empty-text">{active ? "ไม่พบรายการตามตัวกรอง" : "ยังไม่มีการชำระเงิน"}</p>
        )}
      </div>
      <Pager list={list} />
    </>
  );
}
