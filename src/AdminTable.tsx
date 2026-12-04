// Shared list-page pieces for the back office (layout idea from the customer's reference
// back office: heading with a small label, page size, column toggle, numbered pages).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Columns3, ListFilter } from "lucide-react";
import { api } from "./api";
import { useLive, type LiveTopic } from "./live";

export type Filters = Record<string, string>;

export const listQuery = (filters: Filters, cursor?: string | null) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value) params.set(key, value);
  if (cursor) params.set("cursor", cursor);
  const text = params.toString();
  return text ? "?" + text : "";
};

export const PAGE_SIZES = [10, 25, 50, 100];

/**
 * Cursor list from the server. Default: one page at a time (ก่อนหน้า / ถัดไป) with the
 * page size the admin picked; `append` keeps the old "โหลดเพิ่ม" behaviour.
 * Filters reset to page 1. Live updates reload the page on screen.
 */
export function useCursorList<T>(
  path: string,
  key: string,
  filters: Filters,
  topics: LiveTopic[] = [],
  { append = false }: { append?: boolean } = {},
) {
  const [tick, setTick] = useState(0);
  useLive(topics, () => setTick((n) => n + 1));
  const [pageSize, setPageSize] = useState(() => Number(filters.limit) || 25);
  const effective = append ? filters : { ...filters, limit: String(pageSize) };
  const serial = JSON.stringify(effective);
  // Cursors of the pages opened so far; index = page number - 1.
  const [nav, setNav] = useState<{
    serial: string;
    cursors: (string | null)[];
  }>({ serial, cursors: [null] });
  const cursors = nav.serial === serial ? nav.cursors : [null];
  const cursor = cursors[cursors.length - 1];
  const [rows, setRows] = useState<T[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [meta, setMeta] = useState<Record<string, unknown> | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const request = useRef(0);
  useEffect(() => {
    const id = ++request.current;
    const timer = setTimeout(async () => {
      try {
        const data = await api<Record<string, unknown>>(
          path + listQuery(effective, cursor),
        );
        if (id !== request.current) return;
        setRows(data[key] as T[]);
        setNext((data.nextCursor as string) ?? null);
        if (!cursor) {
          setMeta(data);
          setTotal(typeof data.total === "number" ? data.total : null);
        }
        setError("");
      } catch (e) {
        if (id === request.current) setError((e as Error).message);
      } finally {
        if (id === request.current) setLoadingMore(false);
      }
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, serial, tick, cursor]);
  /** Append mode: add the next page under the rows already shown. */
  async function more() {
    if (!next) return;
    setLoadingMore(true);
    try {
      const data = await api<Record<string, unknown>>(
        path + listQuery(effective, next),
      );
      setRows((current) => [...(current ?? []), ...(data[key] as T[])]);
      setNext((data.nextCursor as string) ?? null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingMore(false);
    }
  }
  function nextPage() {
    if (!next) return;
    setLoadingMore(true);
    setNav({ serial, cursors: [...cursors, next] });
  }
  function prevPage() {
    if (cursors.length < 2) return;
    setLoadingMore(true);
    setNav({ serial, cursors: cursors.slice(0, -1) });
  }
  return {
    rows,
    next,
    error,
    more,
    loadingMore,
    meta,
    total,
    page: cursors.length,
    pageSize,
    setPageSize: (size: number) => setPageSize(size),
    nextPage,
    prevPage,
    reload: () => setTick((n) => n + 1),
  };
}

export type CursorList<T> = ReturnType<typeof useCursorList<T>>;

/** Page heading: small label above the title, short description, actions on the right. */
export function PageHeading({
  label,
  title,
  description,
  children,
}: {
  label: string;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="reference-admin-heading admin-page-heading">
      <div>
        <span className="admin-page-label">{label}</span>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && (
        <span className="reference-heading-actions">{children}</span>
      )}
    </div>
  );
}

/** "หน้าที่ N • ทั้งหมด X รายการ" with previous / next. */
export function Pager<T>({ list }: { list: CursorList<T> }) {
  if (!list.rows) return null;
  const first = list.page > 1;
  if (!first && !list.next && list.total == null)
    return (
      <div className="admin-list-footer">
        <span>แสดง {list.rows.length} รายการ</span>
      </div>
    );
  return (
    <nav className="admin-pager" aria-label="เปลี่ยนหน้า">
      <button
        type="button"
        className="button secondary icon-button"
        aria-label="หน้าก่อนหน้า"
        disabled={!first || list.loadingMore}
        onClick={list.prevPage}
      >
        <ChevronLeft size={16} />
      </button>
      <span aria-live="polite">
        หน้าที่ {list.page}
        {list.total != null && (
          <> • ทั้งหมด {list.total.toLocaleString("th-TH")} รายการ</>
        )}
      </span>
      <button
        type="button"
        className="button secondary icon-button"
        aria-label="หน้าถัดไป"
        disabled={!list.next || list.loadingMore}
        onClick={list.nextPage}
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}

/** Rows per page (10 / 25 / 50 / 100). */
export function PageSizeSelect<T>({ list }: { list: CursorList<T> }) {
  return (
    <label className="admin-tool-button admin-page-size">
      <ListFilter size={15} aria-hidden="true" />
      <select
        aria-label="จำนวนรายการต่อหน้า"
        value={list.pageSize}
        onChange={(e) => list.setPageSize(Number(e.target.value))}
      >
        {PAGE_SIZES.map((n) => (
          <option key={n} value={n}>
            {n} รายการ
          </option>
        ))}
      </select>
    </label>
  );
}

/** Menu that closes on Escape (focus back to its button) or a click outside it. */
export function usePopover(
  open: boolean,
  ref: { current: HTMLElement | null },
  close: () => void,
) {
  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      ref.current?.querySelector<HTMLElement>("[aria-expanded]")?.focus();
    };
    addEventListener("mousedown", outside);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("mousedown", outside);
      removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
}

export type Column = { key: string; label: string; required?: boolean };

/** Hidden columns per list, remembered on this device. */
export function useColumns(storageKey: string, columns: Column[]) {
  const store = "astra-columns-" + storageKey;
  const [hidden, setHidden] = useState<Set<string>>(() => {
    try {
      return new Set(
        JSON.parse(localStorage.getItem(store) ?? "[]") as string[],
      );
    } catch {
      return new Set();
    }
  });
  function toggle(key: string) {
    setHidden((current) => {
      const nextSet = new Set(current);
      if (nextSet.has(key)) nextSet.delete(key);
      else nextSet.add(key);
      try {
        localStorage.setItem(store, JSON.stringify([...nextSet]));
      } catch {
        // private mode: the choice lasts until reload
      }
      return nextSet;
    });
  }
  const show = (key: string) =>
    !hidden.has(key) || !!columns.find((c) => c.key === key)?.required;
  return { columns, hidden, toggle, show };
}

/** "แสดงคอลัมน์" menu. */
export function ColumnToggle({
  columns,
}: {
  columns: ReturnType<typeof useColumns>;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  usePopover(open, ref, () => setOpen(false));
  return (
    <div className="admin-column-toggle" ref={ref}>
      <button
        type="button"
        className="admin-tool-button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(!open)}
      >
        <Columns3 size={15} aria-hidden="true" />
        แสดงคอลัมน์
      </button>
      {open && (
        <div
          className="admin-column-menu"
          role="group"
          aria-label="เลือกคอลัมน์ที่แสดง"
        >
          {columns.columns.map((c) => (
            <label key={c.key} className="checkbox-label">
              <input
                type="checkbox"
                checked={columns.show(c.key)}
                disabled={c.required}
                onChange={() => columns.toggle(c.key)}
              />
              {c.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

/** Right side of the filter row: page size + column toggle (+ extra tools). */
export function ListTools<T>({
  list,
  columns,
  children,
}: {
  list: CursorList<T>;
  columns?: ReturnType<typeof useColumns>;
  children?: ReactNode;
}) {
  return (
    <div className="admin-list-tools">
      {children}
      <PageSizeSelect list={list} />
      {columns && <ColumnToggle columns={columns} />}
    </div>
  );
}
