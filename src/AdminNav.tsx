// Back-office menu: three groups like the customer's reference back office
// (หน้าแรก / สถิติ · จัดการ / แก้ไข · ประวัติ / บันทึก) plus a direct chat link.
import { useRef, useState } from "react";
import {
  BarChart3,
  ChevronDown,
  History,
  MessageCircle,
  SlidersHorizontal,
} from "lucide-react";
import { Link } from "./App";
import { usePopover } from "./AdminTable";
import type { User } from "./types";

export type NavItem = {
  /** Path after /admin ("" = overview). */
  to: string;
  label: string;
  hint: string;
  /** First path segments that belong to this page. */
  tabs: string[];
  /** Permission module (server/permissions.mjs); "admin" = ADMIN only. */
  module: string;
};
export type NavGroup = {
  id: string;
  label: string;
  short: string;
  Icon: typeof History;
  items: NavItem[];
};

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "home",
    label: "หน้าแรก / สถิติร้านค้า",
    short: "หน้าแรก",
    Icon: BarChart3,
    items: [
      {
        to: "",
        label: "ภาพรวมร้านค้า",
        hint: "ยอดขายวันนี้ ออเดอร์ล่าสุด และงานที่ต้องทำ",
        tabs: ["", "rankings", "guide"],
        module: "dashboard",
      },
      {
        to: "reports",
        label: "รายงานสถิติ",
        hint: "ยอดขายรายวัน สินค้าขายดี และส่งออกรายงาน",
        tabs: ["reports"],
        module: "reports",
      },
    ],
  },
  {
    id: "manage",
    label: "จัดการ / แก้ไข",
    short: "จัดการ",
    Icon: SlidersHorizontal,
    items: [
      {
        to: "products",
        label: "จัดการสินค้า",
        hint: "สร้าง แก้ไข เปิดปิดการขาย และตั้งราคา",
        tabs: ["products"],
        module: "products",
      },
      {
        to: "inventory",
        label: "จัดการสต็อก",
        hint: "เติมบัญชี ดูของคงเหลือ และของใกล้หมดอายุ",
        tabs: ["inventory"],
        module: "stock",
      },
      {
        to: "categories",
        label: "จัดการหมวดหมู่",
        hint: "สร้าง แก้ไข และเรียงหมวดหมู่สินค้า",
        tabs: ["categories"],
        module: "categories",
      },
      {
        to: "coupons",
        label: "จัดการคูปอง",
        hint: "สร้าง แก้ไข และปิดคูปองส่วนลด",
        tabs: ["coupons"],
        module: "coupons",
      },
      {
        to: "orders",
        label: "จัดการออเดอร์",
        hint: "ดูออเดอร์ ส่งของ คืนเงิน และคิวพรีออเดอร์",
        tabs: [
          "orders",
          "preorders",
          "fulfilment",
          "order-receipts",
          "tax-invoices",
        ],
        module: "orders",
      },
      {
        to: "customers",
        label: "จัดการผู้ใช้",
        hint: "ข้อมูลลูกค้า ระงับบัญชี และประกาศถึงลูกค้า",
        tabs: ["customers", "broadcasts", "fraud"],
        module: "customers",
      },
      {
        to: "reviews",
        label: "จัดการรีวิว",
        hint: "ตอบกลับและซ่อนรีวิวสินค้า",
        tabs: ["reviews"],
        module: "reviews",
      },
      {
        to: "team",
        label: "จัดการทีมงาน",
        hint: "เพิ่มแอดมินหรือทีมงาน และเปิดปิดบัญชี",
        tabs: ["team"],
        module: "admin",
      },
      {
        to: "permissions",
        label: "จัดการสิทธิ์การเข้าถึง",
        hint: "กำหนดว่าทีมงานเข้าหน้าไหนและทำอะไรได้",
        tabs: ["permissions"],
        module: "admin",
      },
      {
        to: "payments",
        label: "การเงิน",
        hint: "รายการเงิน ปิดยอดรายวัน กระทบยอด และถอนเงิน",
        tabs: [
          "payments",
          "ledger",
          "top-ups",
          "daily-close",
          "reconcile",
          "withdrawals",
        ],
        module: "admin",
      },
      {
        to: "settings",
        label: "ตั้งค่าร้าน",
        hint: "ข้อมูลร้าน หน้าตาร้าน ช่องทางรับเงิน และระบบ",
        tabs: ["settings"],
        module: "admin",
      },
    ],
  },
  {
    id: "history",
    label: "ประวัติ / บันทึกการทำรายการ",
    short: "ประวัติ",
    Icon: History,
    items: [
      {
        to: "history/purchases",
        label: "ประวัติการซื้อสินค้า",
        hint: "สินค้าที่ส่งให้ลูกค้าแล้ว ทีละชิ้น",
        tabs: ["history/purchases"],
        module: "history.purchases",
      },
      {
        to: "history/payments",
        label: "ประวัติการชำระเงิน",
        hint: "การชำระเงิน การเติมเงิน และการคืนเงิน",
        tabs: ["history/payments"],
        module: "admin",
      },
      {
        to: "history/audit",
        label: "ประวัติการแก้ไขหลังบ้าน",
        hint: "ใครทำอะไรในหลังบ้าน เมื่อไหร่",
        tabs: ["history/audit"],
        module: "admin",
      },
    ],
  },
];

// Before the server sends permissions: what STAFF could always open.
const LEGACY_STAFF = ["orders", "customers", "reviews", "chat"];

/** Modules a team member may open, from the server (/api/me); ADMIN sees everything. */
export function canOpen(user: User | null | undefined, module: string) {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  if (user.role !== "STAFF" || module === "admin") return false;
  if (!user.permissions) return LEGACY_STAFF.includes(module);
  return !!user.permissions[module]?.access;
}

/** Path after /admin, e.g. "orders/abc" or "history/purchases". */
const matches = (item: NavItem, rest: string) => {
  const first = rest.split("/")[0] ?? "";
  return item.tabs.some((t) =>
    t.includes("/") ? rest === t || rest.startsWith(t + "/") : t === first,
  );
};

export function activeItem(rest: string) {
  for (const group of NAV_GROUPS)
    for (const item of group.items)
      if (matches(item, rest)) return { group, item };
  return null;
}

function Group({
  group,
  items,
  active,
  wide,
}: {
  group: NavGroup;
  items: NavItem[];
  active: NavItem | null;
  wide: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  usePopover(open, ref, () => setOpen(false));
  const current = !!active && items.includes(active);
  const id = "admin-menu-" + group.id;
  return (
    <div className={"admin-nav-group" + (open ? " open" : "")} ref={ref}>
      <button
        type="button"
        className={"admin-nav-trigger" + (current ? " active" : "")}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <group.Icon size={17} aria-hidden="true" />
        <span className="admin-nav-long">{group.label}</span>
        <span className="admin-nav-short">{group.short}</span>
        <ChevronDown size={15} aria-hidden="true" className="admin-nav-caret" />
      </button>
      {open && (
        <div
          id={id}
          className={"admin-nav-panel" + (wide ? " wide" : "")}
          role="group"
          aria-label={group.label}
        >
          {items.map((item) => (
            <Link
              key={item.to}
              to={"/admin" + (item.to ? "/" + item.to : "")}
              className={"admin-nav-item" + (item === active ? " active" : "")}
              aria-current={item === active ? "page" : undefined}
            >
              <strong>{item.label}</strong>
              <small>{item.hint}</small>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminNav({ user, path }: { user: User | null; path: string }) {
  const rest = path.split("/").slice(2).join("/");
  const found = activeItem(rest);
  const chat = rest.split("/")[0] === "chat";
  return (
    <nav
      className="reference-primary-nav admin-group-nav"
      aria-label="จัดการร้านค้า"
    >
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter((item) => canOpen(user, item.module));
        if (!items.length) return null;
        // Keyed by path: an open menu closes when the page changes.
        return (
          <Group
            key={group.id + path}
            group={group}
            items={items}
            active={found?.item ?? null}
            wide={items.length > 4}
          />
        );
      })}
      {canOpen(user, "chat") && (
        <Link
          to="/admin/chat"
          className={"admin-nav-direct" + (chat ? " active" : "")}
        >
          <MessageCircle size={17} aria-hidden="true" />
          แชท
        </Link>
      )}
    </nav>
  );
}
