// จัดการสิทธิ์การเข้าถึง: access roles for team members (server/staff-roles.mjs).
// The editor is a checklist per page: เข้าถึง (see the page) + สร้าง / อ่าน / แก้ไข / ลบ.
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle, Plus, RotateCcw, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import { ErrorMessage, Link, useStore } from "./App";
import { api, dateTime } from "./api";
import { confirmDialog } from "./dialogs";
import { PageHeading } from "./AdminTable";
import type { PermissionFlags } from "./types";

type Action = keyof PermissionFlags;
type Module = { key: string; label: string; hint: string; actions: Action[]; money?: boolean };
type Role = {
  id: string;
  name: string;
  description: string;
  builtIn: boolean;
  permissions: Record<string, PermissionFlags>;
  members: number;
  updated_at: string;
};

const actionText: Record<Action, string> = { access: "เข้าถึง", create: "สร้าง", read: "อ่าน", update: "แก้ไข", delete: "ลบ" };
const ADMIN_ONLY_TEXT =
  "เฉพาะเจ้าของร้าน (แอดมิน) เสมอ: การเงินและการคืนเงิน · ยกเลิกออเดอร์ · ปรับเครดิตลูกค้า · ตั้งค่าร้าน · ทีมงานและสิทธิ์การเข้าถึง · เปิดดูรหัสที่ยังไม่ขาย · ใบกำกับภาษี";

const summary = (role: Role, modules: Module[]) => {
  const open = modules.filter((m) => role.permissions[m.key]?.access).map((m) => m.label);
  return open.length ? open.join(" · ") : "ยังไม่ได้เปิดหน้าใด";
};

export function AdminPermissions({ id }: { id?: string }) {
  if (id) return <PermissionEditor id={id} />;
  return <PermissionList />;
}

function PermissionList() {
  const [data, setData] = useState<{ roles: Role[]; modules: Module[] } | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ roles: Role[]; modules: Module[] }>("/admin/staff-roles")
      .then(setData)
      .catch((e) => setError((e as Error).message));
  }, []);
  return (
    <>
      <PageHeading
        label="จัดการ / แก้ไข"
        title="จัดการสิทธิ์การเข้าถึง"
        description="สร้างบทบาทแล้วเลือกว่าทีมงานเข้าหน้าไหนและทำอะไรได้ จากนั้นกำหนดบทบาทให้ทีมงานที่หน้าทีมงาน"
      >
        <Link to="/admin/team" className="button secondary">
          <ShieldCheck size={15} />
          ทีมงาน
        </Link>
        <Link to="/admin/permissions/new" className="button primary">
          <Plus size={15} />
          สร้างบทบาท
        </Link>
      </PageHeading>
      <ErrorMessage message={error} />
      <div className="table-scroll reference-table admin-list-table">
        <table>
          <thead>
            <tr>
              <th>ชื่อบทบาท</th>
              <th>หน้าที่เข้าได้</th>
              <th className="num">ทีมงาน</th>
              <th>แก้ไขล่าสุด</th>
            </tr>
          </thead>
          <tbody>
            {data?.roles.map((r) => (
              <tr key={r.id}>
                <td>
                  <Link to={"/admin/permissions/" + r.id}>{r.name}</Link>
                  {r.builtIn && <span className="admin-chip">ค่าเริ่มต้น</span>}
                  {r.description && <small>{r.description}</small>}
                </td>
                <td>
                  <small className="permission-summary">{summary(r, data.modules)}</small>
                </td>
                <td className="num">{r.members}</td>
                <td className="nowrap">{dateTime(r.updated_at)}</td>
              </tr>
            ))}
            <tr className="permission-owner-row">
              <td>
                เจ้าของร้าน (แอดมิน)
                <small>บทบาทของระบบ แก้ไขไม่ได้</small>
              </td>
              <td>
                <small>ทุกหน้า ทุกการกระทำ</small>
              </td>
              <td className="num">–</td>
              <td>–</td>
            </tr>
          </tbody>
        </table>
        {!data && !error && <p className="reference-empty-text">กำลังโหลด…</p>}
      </div>
      <p className="field-help permission-note">{ADMIN_ONLY_TEXT}</p>
    </>
  );
}

function PermissionEditor({ id }: { id: string }) {
  const { go, toast } = useStore();
  const creating = id === "new";
  const [modules, setModules] = useState<Module[] | null>(null);
  const [baseline, setBaseline] = useState<Record<string, PermissionFlags>>({});
  const [loaded, setLoaded] = useState<Role | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [permissions, setPermissions] = useState<Record<string, PermissionFlags>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setError("");
    const load = creating
      ? api<{ roles: Role[]; modules: Module[]; baseline: Record<string, PermissionFlags> }>("/admin/staff-roles").then(
          (d) => ({ role: null as Role | null, modules: d.modules, baseline: d.baseline }),
        )
      : api<{ role: Role; modules: Module[]; baseline: Record<string, PermissionFlags> }>("/admin/staff-roles/" + id);
    load
      .then((d) => {
        setModules(d.modules);
        setBaseline(d.baseline);
        setLoaded(d.role);
        setName(d.role?.name ?? "");
        setDescription(d.role?.description ?? "");
        setPermissions(d.role?.permissions ?? {});
      })
      .catch((e) => setError((e as Error).message));
  }, [id, creating]);
  const flag = (module: string, action: Action) => !!permissions[module]?.[action];
  function toggle(module: Module, action: Action) {
    setPermissions((current) => {
      const row = { ...(current[module.key] ?? ({} as PermissionFlags)) };
      row[action] = !row[action];
      // Ticking any action also opens the page; closing the page clears its actions.
      if (action !== "access" && row[action]) row.access = true;
      if (action === "access" && !row.access) for (const a of module.actions) row[a] = false;
      return { ...current, [module.key]: row };
    });
  }
  function toggleAll(module: Module) {
    const on = !module.actions.every((a) => flag(module.key, a));
    setPermissions((current) => ({
      ...current,
      [module.key]: Object.fromEntries(module.actions.map((a) => [a, on])) as PermissionFlags,
    }));
  }
  function reset() {
    if (loaded?.builtIn) setPermissions(baseline);
    else setPermissions(loaded?.permissions ?? {});
    setName(loaded?.name ?? "");
    setDescription(loaded?.description ?? "");
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api<{ role: Role }>("/admin/staff-roles", {
        ...(creating ? {} : { id }),
        name,
        description,
        permissions,
      });
      toast(creating ? "สร้างบทบาท " + result.role.name + " แล้ว" : "บันทึกบทบาทแล้ว");
      go("/admin/permissions");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    if (!loaded) return;
    const ok = await confirmDialog({
      title: "ลบบทบาท " + loaded.name + "?",
      text: "ทีมงานต้องไม่มีใครใช้บทบาทนี้อยู่ ลบแล้วกู้คืนไม่ได้",
      confirmText: "ลบบทบาท",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api("/admin/staff-roles/" + loaded.id, undefined, "DELETE");
      toast("ลบบทบาทแล้ว");
      go("/admin/permissions");
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }
  if (!modules)
    return (
      <>
        <ErrorMessage message={error} />
        {!error && (
          <div className="loading-row">
            <LoaderCircle className="spin" />
            กำลังโหลด
          </div>
        )}
      </>
    );
  return (
    <form className="permission-editor" onSubmit={save}>
      <div className="permission-editor-head">
        <Link to="/admin/permissions" className="button secondary">
          <ArrowLeft size={15} />
          กลับ
        </Link>
        <div>
          <span className="admin-page-label">{creating ? "สร้างบทบาทใหม่" : loaded?.name}</span>
          <h1>{creating ? "สร้างสิทธิ์การเข้าถึง" : "แก้ไขสิทธิ์การเข้าถึง"}</h1>
        </div>
        <button type="button" className="button secondary" onClick={reset} disabled={busy}>
          <RotateCcw size={15} />
          กลับไปค่าเดิม
        </button>
      </div>
      <section className="reference-admin-card permission-card">
        <label className="field">
          ชื่อบทบาท
          <input value={name} maxLength={60} required minLength={2} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          คำอธิบาย
          <textarea
            rows={3}
            maxLength={300}
            value={description}
            placeholder="เช่น ดูแลสินค้าและสต็อก ไม่เห็นการเงิน"
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <p className="field-help">ใช้ในหลังบ้านเพื่อจำว่าบทบาทนี้มีไว้ทำอะไร</p>
        <h2>สิทธิ์การเข้าถึง</h2>
        <div className="permission-groups">
          {modules.map((m) => (
            <fieldset key={m.key} className="permission-group">
              <legend className="sr-only">{m.label}</legend>
              <div className="permission-group-head">
                <label className="permission-line">
                  <input type="checkbox" checked={flag(m.key, "access")} onChange={() => toggle(m, "access")} />
                  <span className="permission-badge access">{actionText.access}</span>
                  <strong>หน้า{m.label}</strong>
                </label>
                {m.actions.length > 1 && (
                  <button type="button" className="button ghost permission-all" onClick={() => toggleAll(m)}>
                    {m.actions.every((a) => flag(m.key, a)) ? "เอาออกทั้งหมด" : "เลือกทั้งหมด"}
                  </button>
                )}
              </div>
              <small className="permission-hint">
                {m.hint}
                {m.money && (
                  <span className="permission-money">
                    <TriangleAlert size={13} aria-hidden="true" />
                    มีข้อมูลยอดเงินของร้าน
                  </span>
                )}
              </small>
              {m.actions
                .filter((a) => a !== "access")
                .map((a) => (
                  <label key={a} className="permission-line sub">
                    <input type="checkbox" checked={flag(m.key, a)} onChange={() => toggle(m, a)} />
                    <span className={"permission-badge " + a}>{actionText[a]}</span>
                    {m.label}
                  </label>
                ))}
            </fieldset>
          ))}
        </div>
        <p className="field-help permission-note">{ADMIN_ONLY_TEXT}</p>
        <ErrorMessage message={error} />
        <div className="admin-action-row">
          {!creating && !loaded?.builtIn && (
            <button type="button" className="button secondary danger-text" onClick={remove} disabled={busy}>
              <Trash2 size={15} />
              ลบบทบาท
            </button>
          )}
          <button className="button primary" disabled={busy}>
            {busy && <LoaderCircle className="spin" size={15} />}
            {creating ? "สร้างบทบาท" : "บันทึกสิทธิ์การเข้าถึง"}
          </button>
        </div>
      </section>
    </form>
  );
}
