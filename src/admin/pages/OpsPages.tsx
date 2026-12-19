import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Check,
  Database,
  Download,
  Mail,
  Phone,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { db } from "@/database/db";
import { useAsyncAction, useLive } from "@/hooks/useData";
import { useActor, useAuthStore, useCan } from "@/stores/authStore";
import { Badge } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/overlay";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import {
  exportBackup,
  importBackup,
  resetDemo,
  updateLead,
} from "@/services/adminService";
import {
  setPartnerCommission,
  setPartnerStatus,
  setUserRole,
  setUserStatus,
} from "@/services/catalogService";
import { validateBackup } from "@/database/seed";
import {
  NotificationsPage,
  ReviewsManagePage,
  SettlementsPage,
} from "@/backoffice/modules";
import {
  ConfirmDialog,
  DataTable,
  FilterSelect,
  KeyValues,
  PageHeader,
  Panel,
} from "@/backoffice/ui";
import {
  type BadgeTone,
  PARTNER_STATUS_LABEL,
  PERMISSIONS,
  ROLE_LABEL,
  ROLES,
  SERVICE_KIND_LABEL,
  VERTICAL_LABEL,
} from "@/constants/labels";
import type {
  AuditLog,
  Lead,
  Partner,
  PartnerStatus,
  RoleCode,
  User,
} from "@/types/models";
import { formatDate, formatDateTime } from "@/utils/date";
import {
  cn,
  downloadFile,
  exportCSV,
  formatPercent,
  formatVND,
} from "@/utils/format";

export const AdminReviews = () => (
  <ReviewsManagePage scope={{ kind: "admin" }} />
);
export const AdminSettlements = () => (
  <SettlementsPage scope={{ kind: "admin" }} />
);
export const AdminNotifications = () => <NotificationsPage audience="admin" />;

/* ============================== YÊU CẦU TƯ VẤN ============================== */
const LEAD_STATUS: Record<Lead["status"], { label: string; tone: BadgeTone }> =
  {
    new: { label: "Mới", tone: "warning" },
    contacted: { label: "Đã liên hệ", tone: "info" },
    converted: { label: "Đã chốt đơn", tone: "success" },
    closed: { label: "Đã đóng", tone: "neutral" },
  };
const LEAD_SOURCE: Record<Lead["source"], string> = {
  contact: "Trang liên hệ",
  consult: "Form tư vấn",
  product: "Trang sản phẩm",
};

export function LeadsPage() {
  const data = useLive(async () => {
    const [leads, users] = await Promise.all([
      db.leads.toArray(),
      db.users.toArray(),
    ]);
    return {
      leads: leads.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      staff: users.filter(
        (u) =>
          (u.role === "admin" || u.role === "staff") && u.status === "active",
      ),
    };
  }, []);
  const [status, setStatus] = useState<Lead["status"] | "open" | "all">("open");
  const [openId, setOpenId] = useState<string | null>(null);
  const columns = useMemo<ColumnDef<Lead, unknown>[]>(
    () => [
      {
        id: "at",
        header: "Thời gian",
        accessorFn: (l) => l.createdAt,
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted">
            {formatDateTime(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "who",
        header: "Khách",
        accessorFn: (l) => l.fullName,
        cell: ({ row: { original: l } }) => (
          <div>
            <p className="font-medium text-navy">{l.fullName}</p>
            <p className="text-[12.5px] text-muted">{l.phone}</p>
          </div>
        ),
      },
      {
        id: "topic",
        header: "Nội dung",
        accessorFn: (l) => l.topic,
        cell: ({ row: { original: l } }) => (
          <div className="max-w-[420px]">
            <p className="font-medium">{l.topic}</p>
            <p className="truncate text-[13px] text-muted">{l.message}</p>
          </div>
        ),
      },
      {
        id: "travel",
        header: "Ngày đi",
        accessorFn: (l) => l.travelDate ?? "",
        cell: ({ row }) =>
          row.original.travelDate ? formatDate(row.original.travelDate) : "—",
      },
      {
        id: "assignee",
        header: "Phụ trách",
        accessorFn: (l) => l.assignee ?? "",
        cell: ({ row }) =>
          row.original.assignee || (
            <span className="text-muted">Chưa giao</span>
          ),
      },
      {
        id: "st",
        header: "Trạng thái",
        accessorFn: (l) => l.status,
        cell: ({ row }) => (
          <Badge tone={LEAD_STATUS[row.original.status].tone}>
            {LEAD_STATUS[row.original.status].label}
          </Badge>
        ),
      },
    ],
    [],
  );
  if (!data) return <PageSkeleton />;
  const list = data.leads.filter((l) =>
    status === "all"
      ? true
      : status === "open"
        ? l.status === "new" || l.status === "contacted"
        : l.status === status,
  );
  const open = data.leads.find((l) => l.id === openId) ?? null;
  return (
    <>
      <PageHeader
        title="Yêu cầu tư vấn"
        description="Yêu cầu từ form liên hệ, tư vấn và trang sản phẩm. Phản hồi trong giờ làm việc 7:30 – 22:00."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              exportCSV(
                "yeu-cau-tu-van.csv",
                list.map((l) => ({
                  "Thời gian": formatDateTime(l.createdAt),
                  "Họ tên": l.fullName,
                  "Điện thoại": l.phone,
                  Email: l.email,
                  "Chủ đề": l.topic,
                  "Nội dung": l.message,
                  "Ngày đi": l.travelDate ? formatDate(l.travelDate) : "",
                  "Số khách": l.travelers ?? "",
                  "Phụ trách": l.assignee ?? "",
                  "Trạng thái": LEAD_STATUS[l.status].label,
                })),
              )
            }
          >
            <Download className="size-4" /> Xuất CSV
          </Button>
        }
      />
      <DataTable
        data={list}
        columns={columns}
        searchText={(l) =>
          `${l.fullName} ${l.phone} ${l.email} ${l.topic} ${l.message}`
        }
        searchPlaceholder="Tên, số điện thoại, nội dung…"
        onRowClick={(l) => setOpenId(l.id)}
        empty="Không có yêu cầu trong mục này"
        toolbar={
          <FilterSelect
            label="Trạng thái"
            value={status}
            onChange={setStatus}
            options={[
              { value: "open", label: "Cần xử lý" },
              { value: "new", label: "Mới" },
              { value: "contacted", label: "Đã liên hệ" },
              { value: "converted", label: "Đã chốt đơn" },
              { value: "closed", label: "Đã đóng" },
              { value: "all", label: "Tất cả" },
            ]}
          />
        }
      />
      {open && (
        <LeadDialog
          key={open.id + open.updatedAt}
          lead={open}
          staff={data.staff}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

function LeadDialog({
  lead,
  staff,
  onClose,
}: {
  lead: Lead;
  staff: User[];
  onClose: () => void;
}) {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const [status, setStatus] = useState(lead.status);
  const [assignee, setAssignee] = useState(lead.assignee ?? "");
  const [note, setNote] = useState(lead.note ?? "");
  const ref = useLive(async () => {
    if (!lead.refKind || !lead.refId) return null;
    const t =
      lead.refKind === "stay"
        ? db.properties
        : lead.refKind === "cruise"
          ? db.cruises
          : lead.refKind === "activity"
            ? db.activities
            : lead.refKind === "combo"
              ? db.combos
              : db.vehicles;
    return (await t.get(lead.refId))?.name ?? null;
  }, [lead.refId]);
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="lg"
      title={lead.fullName}
      description={`${LEAD_SOURCE[lead.source]} · ${formatDateTime(lead.createdAt)}`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button
            loading={pending}
            onClick={async () =>
              (await attempt(
                () =>
                  updateLead(
                    lead.id,
                    { status, assignee: assignee || null, note: note.trim() },
                    actor,
                  ),
                "Đã cập nhật yêu cầu",
              )) && onClose()
            }
          >
            Lưu
          </Button>
        </div>
      }
    >
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant="secondary">
          <a href={`tel:${lead.phone.replace(/\s/g, "")}`}>
            <Phone className="size-4" /> {lead.phone}
          </a>
        </Button>
        {lead.email && (
          <Button asChild size="sm" variant="outline">
            <a href={`mailto:${lead.email}`}>
              <Mail className="size-4" /> {lead.email}
            </a>
          </Button>
        )}
      </div>
      <div className="mt-4 rounded-[12px] bg-admin p-4">
        <p className="font-semibold text-navy">{lead.topic}</p>
        <p className="mt-1 whitespace-pre-line text-[14.5px]">{lead.message}</p>
      </div>
      <KeyValues
        className="mt-4"
        rows={[
          {
            label: "Ngày dự kiến",
            value: lead.travelDate ? formatDate(lead.travelDate) : "—",
          },
          { label: "Số khách", value: lead.travelers ?? "—" },
          { label: "Ngân sách", value: lead.budget || "—" },
          {
            label: "Sản phẩm quan tâm",
            value: lead.refKind
              ? `${SERVICE_KIND_LABEL[lead.refKind]}${ref ? ` · ${ref}` : ""}`
              : "—",
          },
        ]}
      />
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Trạng thái">
          {(p) => (
            <Select
              {...p}
              value={status}
              onChange={(e) => setStatus(e.target.value as Lead["status"])}
            >
              {Object.entries(LEAD_STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Người phụ trách">
          {(p) => (
            <Select
              {...p}
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
            >
              <option value="">Chưa giao</option>
              {staff.map((u) => (
                <option key={u.id} value={u.fullName}>
                  {u.fullName}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label="Ghi chú nội bộ" className="mt-4">
        {(p) => (
          <Textarea
            {...p}
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Đã gọi lúc…, khách muốn…"
          />
        )}
      </Field>
    </Modal>
  );
}

/* ============================== ĐỐI TÁC ============================== */
const PARTNER_TONE: Record<PartnerStatus, BadgeTone> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  suspended: "neutral",
};

export function PartnersPage() {
  const data = useLive(async () => {
    const [partners, bookings, p, c, a, cb, v] = await Promise.all([
      db.partners.toArray(),
      db.bookings.toArray(),
      db.properties.toArray(),
      db.cruises.toArray(),
      db.activities.toArray(),
      db.combos.toArray(),
      db.vehicles.toArray(),
    ]);
    const products = new Map<string, number>();
    for (const x of [...p, ...c, ...a, ...cb, ...v])
      products.set(x.partnerId, (products.get(x.partnerId) ?? 0) + 1);
    const gross = new Map<string, number>();
    for (const b of bookings)
      if (b.status !== "Cancelled" && b.status !== "Rejected")
        gross.set(b.partnerId, (gross.get(b.partnerId) ?? 0) + b.price.total);
    return {
      partners: partners.sort(
        (x, y) =>
          (x.status === "pending" ? -1 : 0) -
            (y.status === "pending" ? -1 : 0) ||
          y.createdAt.localeCompare(x.createdAt),
      ),
      products,
      gross,
    };
  }, []);
  const [filter, setFilter] = useState<PartnerStatus | "all">("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const columns = useMemo<ColumnDef<Partner, unknown>[]>(
    () => [
      {
        id: "name",
        header: "Đối tác",
        accessorFn: (p) => p.businessName,
        cell: ({ row: { original: p } }) => (
          <div>
            <p className="font-medium text-navy">{p.businessName}</p>
            <p className="text-[12.5px] text-muted">
              {p.contactName} · {p.phone}
            </p>
          </div>
        ),
      },
      {
        id: "v",
        header: "Nhóm dịch vụ",
        accessorFn: (p) => p.verticals.join(","),
        cell: ({ row }) => (
          <span className="text-[13.5px]">
            {row.original.verticals.map((v) => VERTICAL_LABEL[v]).join(", ")}
          </span>
        ),
      },
      {
        id: "n",
        header: "Sản phẩm",
        accessorFn: (p) => data?.products.get(p.id) ?? 0,
      },
      {
        id: "g",
        header: "Giá trị đặt",
        accessorFn: (p) => data?.gross.get(p.id) ?? 0,
        cell: ({ getValue }) => (
          <span className="tabular">{formatVND(getValue() as number)}</span>
        ),
      },
      {
        id: "c",
        header: "Hoa hồng",
        accessorFn: (p) => p.commissionRate,
        cell: ({ row }) => formatPercent(row.original.commissionRate),
      },
      {
        id: "at",
        header: "Đăng ký",
        accessorFn: (p) => p.createdAt,
        cell: ({ row }) => formatDate(row.original.createdAt.slice(0, 10)),
      },
      {
        id: "st",
        header: "Trạng thái",
        accessorFn: (p) => p.status,
        cell: ({ row }) => (
          <Badge tone={PARTNER_TONE[row.original.status]}>
            {PARTNER_STATUS_LABEL[row.original.status]}
          </Badge>
        ),
      },
    ],
    [data],
  );
  if (!data) return <PageSkeleton />;
  const list = data.partners.filter(
    (p) => filter === "all" || p.status === filter,
  );
  const open = data.partners.find((p) => p.id === openId) ?? null;
  return (
    <>
      <PageHeader
        title="Đối tác"
        description="Duyệt hồ sơ đăng ký, tạm khoá đối tác vi phạm và điều chỉnh hoa hồng."
      />
      <DataTable
        data={list}
        columns={columns}
        searchText={(p) =>
          `${p.businessName} ${p.contactName} ${p.email} ${p.phone} ${p.taxCode}`
        }
        searchPlaceholder="Tên, email, mã số thuế…"
        onRowClick={(p) => setOpenId(p.id)}
        toolbar={
          <FilterSelect
            label="Trạng thái"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all" as const, label: "Tất cả" },
              ...(Object.keys(PARTNER_STATUS_LABEL) as PartnerStatus[]).map(
                (k) => ({ value: k, label: PARTNER_STATUS_LABEL[k] }),
              ),
            ]}
          />
        }
      />
      {open && (
        <PartnerDialog
          key={open.id + open.updatedAt}
          partner={open}
          products={data.products.get(open.id) ?? 0}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

function PartnerDialog({
  partner: p,
  products,
  onClose,
}: {
  partner: Partner;
  products: number;
  onClose: () => void;
}) {
  const actor = useActor();
  const canFinance = useCan("finance:manage");
  const { attempt, pending } = useAsyncAction();
  const [rate, setRate] = useState(
    String(Math.round(p.commissionRate * 1000) / 10),
  );
  const [action, setAction] = useState<PartnerStatus | null>(null);
  const ACTIONS: Record<
    PartnerStatus,
    {
      label: string;
      title: string;
      tone: "primary" | "danger";
      reason?: { label: string; required?: boolean };
    }
  > = {
    approved: {
      label: p.status === "suspended" ? "Mở khoá" : "Duyệt hồ sơ",
      title: `Duyệt ${p.businessName}?`,
      tone: "primary",
    },
    rejected: {
      label: "Từ chối",
      title: "Từ chối hồ sơ đối tác?",
      tone: "danger",
      reason: { label: "Lý do (đối tác sẽ nhận được)", required: true },
    },
    suspended: {
      label: "Tạm khoá",
      title: "Tạm khoá đối tác?",
      tone: "danger",
      reason: { label: "Lý do tạm khoá" },
    },
    pending: {
      label: "Chuyển về chờ duyệt",
      title: "Chuyển về chờ duyệt?",
      tone: "primary",
    },
  };
  const available: PartnerStatus[] =
    p.status === "pending"
      ? ["approved", "rejected"]
      : p.status === "approved"
        ? ["suspended"]
        : p.status === "suspended"
          ? ["approved"]
          : ["pending"];
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="lg"
      title={p.businessName}
      description={
        <Badge tone={PARTNER_TONE[p.status]}>
          {PARTNER_STATUS_LABEL[p.status]}
        </Badge>
      }
    >
      <KeyValues
        rows={[
          { label: "Người liên hệ", value: p.contactName },
          { label: "Email", value: p.email },
          { label: "Điện thoại", value: p.phone },
          { label: "Mã số thuế", value: p.taxCode || "—" },
          { label: "Địa chỉ", value: p.address },
          {
            label: "Nhóm dịch vụ",
            value: p.verticals.map((v) => VERTICAL_LABEL[v]).join(", "),
          },
          { label: "Sản phẩm", value: `${products} sản phẩm` },
          { label: "Tài khoản nhận tiền", value: p.bankInfoMasked || "—" },
        ]}
      />
      {p.description && (
        <p className="mt-4 rounded-[12px] bg-admin p-4 text-[14px]">
          {p.description}
        </p>
      )}
      {p.rejectReason && (
        <p className="mt-3 rounded-[12px] bg-danger-50 px-4 py-2.5 text-[14px]">
          Lý do lần trước: {p.rejectReason}
        </p>
      )}
      {canFinance && (
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <Field
            label="Hoa hồng nền tảng (%)"
            hint="Áp dụng cho các đơn tạo sau khi lưu"
          >
            {(f) => (
              <Input
                {...f}
                type="number"
                min={0}
                max={50}
                step={0.5}
                className="w-[140px]"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
            )}
          </Field>
          <Button
            variant="outline"
            loading={pending}
            disabled={Number(rate) / 100 === p.commissionRate}
            onClick={() =>
              attempt(
                () => setPartnerCommission(p.id, Number(rate) / 100, actor),
                "Đã cập nhật hoa hồng",
              )
            }
          >
            Lưu hoa hồng
          </Button>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-5">
        {available.map((s) => (
          <Button
            key={s}
            variant={ACTIONS[s].tone === "danger" ? "outline" : "primary"}
            onClick={() => setAction(s)}
          >
            {s === "approved" ? (
              <Check className="size-4" />
            ) : s === "rejected" ? (
              <X className="size-4" />
            ) : null}
            {ACTIONS[s].label}
          </Button>
        ))}
      </div>
      {action && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setAction(null)}
          title={ACTIONS[action].title}
          description="Đối tác sẽ nhận thông báo về thay đổi này."
          tone={ACTIONS[action].tone}
          confirmLabel={ACTIONS[action].label}
          reason={ACTIONS[action].reason}
          pending={pending}
          onConfirm={async (reason) => {
            if (
              await attempt(
                () =>
                  setPartnerStatus(p.id, action, actor, reason || undefined),
                "Đã cập nhật đối tác",
              )
            )
              setAction(null);
          }}
        />
      )}
    </Modal>
  );
}

/* ============================== TÀI KHOẢN ============================== */
const ASSIGNABLE: RoleCode[] = ["customer", "partner", "staff", "admin"];

export function UsersPage() {
  const me = useAuthStore((s) => s.user);
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const data = useLive(async () => {
    const [users, bookings] = await Promise.all([
      db.users.toArray(),
      db.bookings.toArray(),
    ]);
    const count = new Map<string, number>();
    for (const b of bookings)
      if (b.userId) count.set(b.userId, (count.get(b.userId) ?? 0) + 1);
    return {
      users: users.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      count,
    };
  }, []);
  const [role, setRole] = useState<RoleCode | "all">("all");
  const [lockU, setLockU] = useState<User | null>(null);
  const [roleU, setRoleU] = useState<{ u: User; role: RoleCode } | null>(null);
  const columns = useMemo<ColumnDef<User, unknown>[]>(
    () => [
      {
        id: "name",
        header: "Tài khoản",
        accessorFn: (u) => u.fullName,
        cell: ({ row: { original: u } }) => (
          <div>
            <p className="font-medium text-navy">
              {u.fullName}{" "}
              {u.isDemo && (
                <span className="text-[12px] font-normal text-muted">
                  (mẫu)
                </span>
              )}
            </p>
            <p className="text-[12.5px] text-muted">
              {u.email} · {u.phone}
            </p>
          </div>
        ),
      },
      {
        id: "role",
        header: "Vai trò",
        accessorFn: (u) => u.role,
        cell: ({ row: { original: u } }) =>
          u.id === me?.id ? (
            <span>{ROLE_LABEL[u.role]} (bạn)</span>
          ) : (
            <div className="w-[180px]">
              <Select
                aria-label={`Vai trò của ${u.fullName}`}
                className="h-9 text-[13.5px]"
                value={u.role}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) =>
                  setRoleU({ u, role: e.target.value as RoleCode })
                }
              >
                {ASSIGNABLE.filter((r) => r !== "partner" || u.partnerId).map(
                  (r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ),
                )}
              </Select>
            </div>
          ),
      },
      {
        id: "b",
        header: "Đơn đặt",
        accessorFn: (u) => data?.count.get(u.id) ?? 0,
      },
      {
        id: "last",
        header: "Đăng nhập gần nhất",
        accessorFn: (u) => u.lastLoginAt ?? "",
        cell: ({ row }) =>
          row.original.lastLoginAt
            ? formatDateTime(row.original.lastLoginAt)
            : "—",
      },
      {
        id: "st",
        header: "Trạng thái",
        accessorFn: (u) => u.status,
        cell: ({ row: { original: u } }) => (
          <div className="flex items-center gap-2">
            <Badge tone={u.status === "active" ? "success" : "danger"}>
              {u.status === "active" ? "Hoạt động" : "Đã khoá"}
            </Badge>
            {u.id !== me?.id && (
              <Button size="sm" variant="ghost" onClick={() => setLockU(u)}>
                {u.status === "active" ? "Khoá" : "Mở khoá"}
              </Button>
            )}
          </div>
        ),
      },
    ],
    [data, me?.id],
  );
  if (!data) return <PageSkeleton />;
  const list = data.users.filter((u) => role === "all" || u.role === role);
  return (
    <>
      <PageHeader
        title="Khách hàng & tài khoản"
        description="Khoá tài khoản có dấu hiệu bất thường, cấp quyền nhân viên vận hành. Không thể tự khoá hoặc tự đổi quyền của mình."
      />
      <DataTable
        data={list}
        columns={columns}
        searchText={(u) => `${u.fullName} ${u.email} ${u.phone}`}
        searchPlaceholder="Tên, email, số điện thoại…"
        toolbar={
          <FilterSelect
            label="Vai trò"
            value={role}
            onChange={setRole}
            options={[
              { value: "all" as const, label: "Tất cả" },
              ...ASSIGNABLE.map((r) => ({ value: r, label: ROLE_LABEL[r] })),
            ]}
          />
        }
      />
      {lockU && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setLockU(null)}
          title={
            lockU.status === "active"
              ? `Khoá tài khoản ${lockU.email}?`
              : `Mở khoá ${lockU.email}?`
          }
          description={
            lockU.status === "active"
              ? "Người dùng sẽ không đăng nhập được. Đơn đã đặt vẫn giữ nguyên."
              : undefined
          }
          tone={lockU.status === "active" ? "danger" : "primary"}
          pending={pending}
          onConfirm={async () => {
            if (
              await attempt(
                () =>
                  setUserStatus(
                    lockU.id,
                    lockU.status === "active" ? "locked" : "active",
                    actor,
                  ),
                "Đã cập nhật tài khoản",
              )
            )
              setLockU(null);
          }}
        />
      )}
      {roleU && (
        <ConfirmDialog
          open
          onOpenChange={(v) => !v && setRoleU(null)}
          title={`Đổi vai trò của ${roleU.u.fullName} thành “${ROLE_LABEL[roleU.role]}”?`}
          description={
            roleU.role === "admin"
              ? "Quản trị viên có toàn quyền, kể cả sao lưu và khôi phục dữ liệu."
              : "Quyền mới có hiệu lực ở lần đăng nhập tiếp theo."
          }
          pending={pending}
          onConfirm={async () => {
            if (
              await attempt(
                () => setUserRole(roleU.u.id, roleU.role, actor),
                "Đã đổi vai trò",
              )
            )
              setRoleU(null);
          }}
        />
      )}
    </>
  );
}

/* ============================== VAI TRÒ & QUYỀN ============================== */
export function RolesPage() {
  const roles = ROLES.filter((r) => r.id !== "guest");
  const groups = [...new Set(PERMISSIONS.map((p) => p.group))];
  return (
    <>
      <PageHeader
        title="Vai trò & quyền"
        description="Ma trận quyền được kiểm tra ở cả giao diện và tầng nghiệp vụ. Gán vai trò cho từng người tại mục Khách hàng & tài khoản."
        actions={
          <Button asChild variant="outline">
            <Link to="/quan-tri/khach-hang">Gán vai trò</Link>
          </Button>
        }
      />
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {roles.map((r) => (
          <Panel key={r.id}>
            <p className="font-semibold text-navy">{r.name}</p>
            <p className="mt-0.5 text-[13.5px] text-muted">{r.description}</p>
            <p className="mt-2 text-[13px] text-teal">
              {r.permissions.length} quyền
            </p>
          </Panel>
        ))}
      </div>
      <Panel padded={false}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[14px]">
            <thead>
              <tr className="border-b border-line bg-admin/60 text-left text-[12.5px] uppercase tracking-wide text-muted">
                <th className="px-4 py-3 font-semibold">Quyền</th>
                {roles.map((r) => (
                  <th
                    key={r.id}
                    className="px-3 py-3 text-center font-semibold"
                  >
                    {r.name}
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map((g) => (
              <tbody key={g}>
                <tr>
                  <th
                    colSpan={roles.length + 1}
                    className="bg-ivory px-4 py-2 text-left text-[12.5px] font-semibold text-gold-700"
                  >
                    {g}
                  </th>
                </tr>
                {PERMISSIONS.filter((p) => p.group === g).map((p) => (
                  <tr key={p.code} className="border-t border-line">
                    <td className="px-4 py-2.5">{p.name}</td>
                    {roles.map((r) => {
                      const has = r.permissions.includes(p.code);
                      return (
                        <td key={r.id} className="px-3 py-2.5 text-center">
                          {has ? (
                            <Check
                              className="mx-auto size-4 text-teal"
                              aria-label="Có"
                            />
                          ) : (
                            <span
                              className="text-line-strong"
                              aria-label="Không"
                            >
                              —
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </Panel>
    </>
  );
}

/* ============================== NHẬT KÝ ============================== */
export function AuditPage() {
  const logs = useLive(
    async () =>
      (await db.auditLogs
        .orderBy("createdAt")
        .reverse()
        .limit(2000)
        .toArray()) as AuditLog[],
    [],
  );
  const [entity, setEntity] = useState("all");
  const [detail, setDetail] = useState<AuditLog | null>(null);
  const columns = useMemo<ColumnDef<AuditLog, unknown>[]>(
    () => [
      {
        id: "at",
        header: "Thời gian",
        accessorFn: (l) => l.createdAt,
        cell: ({ row }) => (
          <span className="whitespace-nowrap tabular text-muted">
            {formatDateTime(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "actor",
        header: "Người thực hiện",
        accessorFn: (l) => l.actorName,
        cell: ({ row: { original: l } }) => (
          <span>
            {l.actorName}{" "}
            <span className="text-[12.5px] text-muted">
              · {ROLE_LABEL[l.actorRole] ?? l.actorRole}
            </span>
          </span>
        ),
      },
      {
        id: "action",
        header: "Hành động",
        accessorFn: (l) => l.action,
        cell: ({ row }) => (
          <code className="rounded bg-admin px-1.5 py-0.5 text-[12.5px]">
            {row.original.action}
          </code>
        ),
      },
      {
        id: "entity",
        header: "Đối tượng",
        accessorFn: (l) => `${l.entity} ${l.entityId ?? ""}`,
        cell: ({ row: { original: l } }) => (
          <span className="text-[13.5px]">
            {l.entity}
            {l.entityId ? (
              <span className="text-muted"> · {l.entityId}</span>
            ) : null}
          </span>
        ),
      },
      {
        id: "note",
        header: "Ghi chú",
        accessorFn: (l) => l.note ?? "",
        cell: ({ row }) => (
          <span className="line-clamp-1 max-w-[260px] text-[13.5px] text-muted">
            {row.original.note || "—"}
          </span>
        ),
      },
    ],
    [],
  );
  if (!logs) return <PageSkeleton />;
  const entities = [...new Set(logs.map((l) => l.entity))].sort();
  const list = logs.filter((l) => entity === "all" || l.entity === entity);
  return (
    <>
      <PageHeader
        title="Nhật ký hệ thống"
        description="Mọi thao tác thay đổi dữ liệu đều được ghi lại kèm người thực hiện, giá trị trước và sau. Hiển thị 2.000 bản ghi gần nhất."
      />
      <DataTable
        data={list}
        columns={columns}
        pageSize={25}
        searchText={(l) =>
          `${l.actorName} ${l.action} ${l.entity} ${l.entityId ?? ""} ${l.note ?? ""}`
        }
        searchPlaceholder="Người dùng, hành động, mã đối tượng…"
        onRowClick={setDetail}
        toolbar={
          <FilterSelect
            label="Đối tượng"
            value={entity}
            onChange={setEntity}
            options={[
              { value: "all", label: "Tất cả" },
              ...entities.map((e) => ({ value: e, label: e })),
            ]}
          />
        }
      />
      <Modal
        open={!!detail}
        onOpenChange={(v) => !v && setDetail(null)}
        size="lg"
        title={detail?.action ?? ""}
        description={
          detail
            ? `${detail.actorName} · ${formatDateTime(detail.createdAt)}`
            : undefined
        }
      >
        {detail && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(["before", "after"] as const).map((k) => (
              <div key={k}>
                <p className="mb-1.5 text-[13px] font-semibold text-muted">
                  {k === "before" ? "Trước" : "Sau"}
                </p>
                <pre className="max-h-[320px] overflow-auto rounded-[10px] bg-admin p-3 text-[12.5px] leading-relaxed">
                  {detail[k] === undefined
                    ? "—"
                    : JSON.stringify(detail[k], null, 2)}
                </pre>
              </div>
            ))}
            {detail.note && (
              <p className="text-[14px] sm:col-span-2">
                Ghi chú: {detail.note}
              </p>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

/* ============================== SAO LƯU ============================== */
export function BackupPage() {
  const actor = useActor();
  const { attempt, pending } = useAsyncAction();
  const fileRef = useRef<HTMLInputElement>(null);
  const [staged, setStaged] = useState<{
    name: string;
    data: unknown;
    tables: number;
    rows: number;
    exportedAt: string;
  } | null>(null);
  const [fileErr, setFileErr] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const stats = useLive(async () => {
    const counts = await Promise.all(
      db.tables.map(async (t) => [t.name, await t.count()] as const),
    );
    return {
      rows: counts.reduce((s, [, n]) => s + n, 0),
      bookings: await db.bookings.count(),
      lastBackup: (
        await db.auditLogs
          .where("action")
          .equals("data.export")
          .reverse()
          .sortBy("createdAt")
      )[0]?.createdAt,
    };
  }, []);

  const onFile = async (f: File | undefined) => {
    setFileErr("");
    setStaged(null);
    if (!f) return;
    if (f.size > 50 * 1024 * 1024)
      return setFileErr("Tệp quá lớn (tối đa 50 MB).");
    try {
      const data: unknown = JSON.parse(await f.text());
      if (!validateBackup(data))
        return setFileErr(
          "Tệp không phải bản sao lưu hợp lệ của Booking Hạ Long.",
        );
      const tables = Object.values(data.tables as Record<string, unknown[]>);
      setStaged({
        name: f.name,
        data,
        tables: tables.length,
        rows: tables.reduce((s, t) => s + (Array.isArray(t) ? t.length : 0), 0),
        exportedAt: data.exportedAt,
      });
    } catch {
      setFileErr("Không đọc được tệp JSON.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <>
      <PageHeader
        title="Sao lưu & khôi phục"
        description="Dữ liệu bản trình diễn lưu trong trình duyệt này (IndexedDB). Hãy xuất bản sao lưu trước khi xoá dữ liệu trình duyệt hoặc chuyển sang máy khác."
      />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel title="Xuất bản sao lưu">
          <p className="text-[14px] text-muted">
            Tệp JSON gồm toàn bộ bảng dữ liệu: sản phẩm, đơn hàng, thanh toán,
            nội dung, cấu hình và nhật ký.
          </p>
          {stats && (
            <KeyValues
              className="mt-4 sm:grid-cols-1"
              rows={[
                {
                  label: "Tổng số bản ghi",
                  value: stats.rows.toLocaleString("vi-VN"),
                },
                {
                  label: "Lần xuất gần nhất",
                  value: stats.lastBackup
                    ? formatDateTime(stats.lastBackup)
                    : "Chưa có",
                },
              ]}
            />
          )}
          <Button
            className="mt-5"
            loading={pending}
            onClick={() =>
              attempt(async () => {
                const data = await exportBackup(actor);
                downloadFile(
                  `booking-ha-long-${data.exportedAt.slice(0, 10)}.json`,
                  JSON.stringify(data),
                );
              }, "Đã xuất bản sao lưu")
            }
          >
            <Download className="size-4" /> Tải bản sao lưu
          </Button>
        </Panel>
        <Panel title="Khôi phục từ tệp">
          <p className="text-[14px] text-muted">
            Toàn bộ dữ liệu hiện tại sẽ được thay bằng nội dung tệp. Tệp được
            kiểm tra trước khi ghi.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            id="backup-file"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <Button
            className="mt-5"
            variant="outline"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="size-4" /> Chọn tệp sao lưu
          </Button>
          {fileErr && (
            <p className="mt-3 text-[13.5px] text-danger" role="alert">
              {fileErr}
            </p>
          )}
          {staged && (
            <div className="mt-4 rounded-[12px] border border-line bg-admin p-4 text-[14px]">
              <p className="font-semibold text-navy">{staged.name}</p>
              <p className="text-muted">
                Xuất lúc {formatDateTime(staged.exportedAt)} · {staged.tables}{" "}
                bảng · {staged.rows.toLocaleString("vi-VN")} bản ghi
              </p>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  loading={pending}
                  onClick={async () => {
                    if (
                      await attempt(
                        () => importBackup(staged.data, actor),
                        "Đã khôi phục dữ liệu",
                      )
                    )
                      window.location.reload();
                  }}
                >
                  Khôi phục ngay
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setStaged(null)}
                >
                  Huỷ
                </Button>
              </div>
            </div>
          )}
        </Panel>
        <Panel title="Đặt lại dữ liệu mẫu">
          <p className="text-[14px] text-muted">
            Xoá mọi thay đổi và nạp lại bộ dữ liệu mẫu ban đầu. Nên tải bản sao
            lưu trước khi thực hiện.
          </p>
          <Button
            className={cn("mt-5")}
            variant="outline"
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw className="size-4" /> Đặt lại dữ liệu mẫu
          </Button>
        </Panel>
      </div>
      <p className="mt-5 flex items-center gap-2 text-[13px] text-muted">
        <Database className="size-4" aria-hidden /> Khi triển khai với máy chủ
        thật, sao lưu được thực hiện ở cơ sở dữ liệu riêng của Booking Hạ Long.
      </p>
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Đặt lại toàn bộ dữ liệu mẫu?"
        description="Mọi đơn hàng, sản phẩm và nội dung đã thay đổi sẽ bị xoá. Không thể hoàn tác."
        tone="danger"
        confirmLabel="Đặt lại"
        reason={{ label: "Gõ DAT LAI để xác nhận", required: true }}
        pending={pending}
        onConfirm={async (text) => {
          if (text.trim().toUpperCase() !== "DAT LAI")
            return void import("sonner").then(({ toast }) =>
              toast.error("Gõ đúng DAT LAI để xác nhận."),
            );
          if (await attempt(() => resetDemo(actor), "Đã đặt lại dữ liệu mẫu"))
            window.location.reload();
        }}
      />
    </>
  );
}
