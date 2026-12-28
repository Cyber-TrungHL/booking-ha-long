import { useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Mail,
  Phone,
  RotateCcw,
  Search,
  Upload,
  X,
} from "lucide-react";
import { db, type TableName } from "@/database/db";
import { useAsyncAction, useLive } from "@/hooks/useData";
import { useActor, useAuthStore, useCan } from "@/stores/authStore";
import { Img } from "@/components/media/Img";
import { Badge, Tabs } from "@/components/ui/primitives";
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
  Thumb,
} from "@/backoffice/ui";
import {
  type BadgeTone,
  BOOKING_STATUS_LABEL,
  MODERATION_LABEL,
  PARTNER_STATUS_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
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
import {
  addDays,
  dayOfWeek,
  diffDays,
  formatDate,
  formatDateTime,
  isoDateTimeToLocalDate,
  todayISO,
} from "@/utils/date";
import {
  cn,
  downloadFile,
  exportCSV,
  formatPercent,
  formatVND,
  slugify,
} from "@/utils/format";
import "@/styles/office-ops.css";

export const AdminReviews = () => (
  <ReviewsManagePage scope={{ kind: "admin" }} />
);
export const AdminSettlements = () => (
  <SettlementsPage scope={{ kind: "admin" }} />
);
export const AdminNotifications = () => <NotificationsPage audience="admin" />;

const dialogTitle = (text: ReactNode) => (
  <span className="office-h2 !text-[22px]">{text}</span>
);
/** Hoa hồng nhận bước 0,5% nên phải giữ một số lẻ khi cần */
const rateText = (v: number) =>
  formatPercent(v, Number.isInteger(Math.round(v * 1000) / 10) ? 0 : 1);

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

type LeadTab = Lead["status"] | "open" | "all";
const LEAD_TABS: { value: LeadTab; label: string }[] = [
  { value: "open", label: "Cần xử lý" },
  { value: "new", label: "Mới" },
  { value: "contacted", label: "Đã liên hệ" },
  { value: "converted", label: "Đã chốt đơn" },
  { value: "closed", label: "Đã đóng" },
  { value: "all", label: "Tất cả" },
];
const inLeadTab = (l: Lead, tab: LeadTab) =>
  tab === "all"
    ? true
    : tab === "open"
      ? l.status === "new" || l.status === "contacted"
      : l.status === tab;

const LEAD_RANK: Record<Lead["status"], number> = {
  new: 0,
  contacted: 1,
  converted: 2,
  closed: 2,
};
/** Thứ tự gọi: yêu cầu mới đứng đầu, ai chờ lâu hơn đứng trước. Phần đã xong thì mới nhất trước */
const callOrder = (a: Lead, b: Lead) =>
  LEAD_RANK[a.status] - LEAD_RANK[b.status] ||
  (LEAD_RANK[a.status] === 2 ? -1 : 1) * a.createdAt.localeCompare(b.createdAt);

const telOf = (phone: string) => `tel:${phone.replace(/\s/g, "")}`;

function waiting(iso: string): { text: string; late: boolean } {
  const m = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return { text: "Vừa gửi", late: false };
  if (m < 60) return { text: `Chờ ${m} phút`, late: false };
  if (m < 1440) return { text: `Chờ ${Math.floor(m / 60)} giờ`, late: false };
  return { text: `Chờ ${Math.floor(m / 1440)} ngày`, late: true };
}

function LeadWait({ lead }: { lead: Lead }) {
  const w = waiting(lead.createdAt);
  return (
    <span className={cn("font-bold", w.late ? "text-danger" : "text-navy")}>
      {w.text}
    </span>
  );
}

/** Còn bao lâu tới ngày đi và đi mấy người */
function tripNote(l: Lead): string[] {
  const left = l.travelDate ? diffDays(todayISO(), l.travelDate) : null;
  return [
    left === null || left > 30
      ? ""
      : left < 0
        ? "đã qua"
        : left === 0
          ? "đi hôm nay"
          : `còn ${left} ngày`,
    l.travelers ? `${l.travelers} khách` : "",
  ].filter(Boolean);
}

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
  const [status, setStatus] = useState<LeadTab>("open");
  const [openId, setOpenId] = useState<string | null>(null);
  const columns = useMemo<ColumnDef<Lead, unknown>[]>(
    () => [
      {
        id: "who",
        header: "Khách",
        accessorFn: (l) => l.fullName,
        cell: ({ row: { original: l } }) => (
          <div className="min-w-[128px]">
            <button
              type="button"
              className="ops-open text-[15px]"
              onClick={(e) => {
                e.stopPropagation();
                setOpenId(l.id);
              }}
            >
              {l.fullName}
            </button>
            <a
              href={telOf(l.phone)}
              onClick={(e) => e.stopPropagation()}
              className="block w-fit font-semibold text-teal tabular hover:underline"
            >
              {l.phone}
            </a>
          </div>
        ),
      },
      {
        id: "topic",
        header: "Nhu cầu",
        accessorFn: (l) => l.topic,
        cell: ({ row: { original: l } }) => (
          <div className="max-w-[400px]">
            <p className="font-semibold text-ink">{l.topic}</p>
            <p className="line-clamp-2 text-[14px] leading-snug text-muted">
              {l.message}
            </p>
          </div>
        ),
      },
      {
        id: "travel",
        header: "Ngày đi",
        accessorFn: (l) => l.travelDate ?? "",
        cell: ({ row: { original: l } }) => (
          <div className="ops-nowrap">
            <p className="font-semibold">
              {l.travelDate ? formatDate(l.travelDate) : "Chưa chọn"}
            </p>
            <p className="text-[14px] text-muted">
              {tripNote(l).map((t, i) => (
                <span key={t} className="ops-part">
                  {i > 0 && <span className="ops-dot"> · </span>}
                  {t}
                </span>
              ))}
            </p>
          </div>
        ),
      },
      {
        id: "at",
        header: "Gửi lúc",
        accessorFn: (l) => l.createdAt,
        cell: ({ row: { original: l } }) => (
          <div className="ops-nowrap">
            {l.status === "new" && <LeadWait lead={l} />}
            <p className="text-[14px] text-muted">
              {formatDateTime(l.createdAt)}
            </p>
          </div>
        ),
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
        cell: ({ row: { original: l } }) => (
          <div>
            <Badge tone={LEAD_STATUS[l.status].tone}>
              {LEAD_STATUS[l.status].label}
            </Badge>
            <p className="ops-narrow mt-1 text-[14px] leading-snug text-muted">
              {l.assignee || "Chưa giao"}
            </p>
          </div>
        ),
      },
    ],
    [],
  );
  const queue = useMemo(
    () =>
      (data?.leads ?? []).filter((l) => inLeadTab(l, status)).sort(callOrder),
    [data, status],
  );
  if (!data) return <PageSkeleton />;
  const list = data.leads.filter((l) => inLeadTab(l, status));
  const open = data.leads.find((l) => l.id === openId) ?? null;
  return (
    <>
      <PageHeader
        title="Yêu cầu tư vấn"
        description="Yêu cầu mới và chờ lâu nhất nằm trên cùng. Phản hồi trong giờ làm việc 7:30 – 22:00."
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
      <Tabs
        className="mb-5"
        ariaLabel="Trạng thái"
        value={status}
        onChange={setStatus}
        items={LEAD_TABS.map((t) => ({
          ...t,
          count: data.leads.filter((l) => inLeadTab(l, t.value)).length,
        }))}
      />
      <div className="ops-list" data-list="leads">
        <DataTable
          data={queue}
          columns={columns}
          searchText={(l) =>
            `${l.fullName} ${l.phone} ${l.email} ${l.topic} ${l.message}`
          }
          searchPlaceholder="Tên, số điện thoại, nội dung…"
          onRowClick={(l) => setOpenId(l.id)}
          empty={
            data.leads.length
              ? "Không có yêu cầu trong mục này"
              : "Chưa có yêu cầu. Khách gửi form tư vấn hoặc liên hệ thì sẽ hiện ở đây."
          }
          card={(l) => (
            <div>
              <div className="flex items-start justify-between gap-3">
                <p className="text-[16.5px] font-bold leading-snug text-navy">
                  {l.fullName}
                </p>
                <Badge tone={LEAD_STATUS[l.status].tone}>
                  {LEAD_STATUS[l.status].label}
                </Badge>
              </div>
              <p className="mt-1 text-[15px] font-semibold leading-snug">
                {l.topic}
              </p>
              <p className="mt-0.5 line-clamp-2 text-[14.5px] leading-snug text-muted">
                {l.message}
              </p>
              <p className="mt-2.5 text-[14.5px]">
                {[
                  l.travelDate
                    ? `Đi ${formatDate(l.travelDate)}`
                    : "Chưa chọn ngày đi",
                  ...tripNote(l),
                ].join(" · ")}
              </p>
              <p className="text-[14.5px] text-muted">
                {l.status === "new" && (
                  <>
                    <LeadWait lead={l} /> ·{" "}
                  </>
                )}
                {formatDateTime(l.createdAt)} · {l.assignee || "Chưa giao"}
              </p>
              <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                <Button asChild variant="secondary">
                  <a
                    href={telOf(l.phone)}
                    aria-label={`Gọi ${l.fullName}, ${l.phone}`}
                  >
                    <Phone /> {l.phone}
                  </a>
                </Button>
                <Button variant="outline" onClick={() => setOpenId(l.id)}>
                  Xử lý
                </Button>
              </div>
            </div>
          )}
        />
      </div>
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
    const row = await t.get(lead.refId);
    return row ? { name: row.name, image: row.images[0]?.src } : null;
  }, [lead.refId]);
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="lg"
      className="ops-dialog"
      title={dialogTitle(lead.fullName)}
      description={`${LEAD_SOURCE[lead.source]} · ${formatDateTime(lead.createdAt)}`}
      footer={
        <div className="flex justify-end gap-2.5 max-sm:*:flex-1">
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
      <div className="flex flex-wrap gap-2.5 max-sm:*:w-full">
        <Button asChild variant="cta">
          <a href={telOf(lead.phone)}>
            <Phone /> Gọi {lead.phone}
          </a>
        </Button>
        {lead.email && (
          <Button asChild variant="outline" className="min-w-0">
            <a href={`mailto:${lead.email}`}>
              <Mail /> <span className="truncate">{lead.email}</span>
            </a>
          </Button>
        )}
      </div>
      <div className="ops-quote mt-5">
        <p className="text-[16px] font-bold leading-snug text-navy">
          {lead.topic}
        </p>
        <p className="mt-1.5 whitespace-pre-line text-[15px]">{lead.message}</p>
      </div>
      <KeyValues
        className="mt-5 grid-cols-2 sm:grid-cols-3"
        rows={[
          {
            label: "Ngày dự kiến",
            value: lead.travelDate ? formatDate(lead.travelDate) : "—",
          },
          { label: "Số khách", value: lead.travelers ?? "—" },
          { label: "Ngân sách", value: lead.budget || "—" },
        ]}
      />
      {lead.refKind && (
        <div className="mt-5 flex items-center gap-4">
          {ref?.image && <Thumb src={ref.image} />}
          <div className="min-w-0">
            <p className="text-[14px] text-muted">Sản phẩm quan tâm</p>
            <p className="text-[15px] font-semibold text-ink">
              {SERVICE_KIND_LABEL[lead.refKind]}
              {ref ? ` · ${ref.name}` : ""}
            </p>
          </div>
        </div>
      )}
      <div className="mt-6 grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-2">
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
            className="min-h-24"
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
interface PartnerService {
  name: string;
  image?: string;
}
const verticalsOf = (p: Partner) =>
  p.verticals.map((v) => VERTICAL_LABEL[v]).join(", ");

function PartnerPhoto({ src }: { src?: string }) {
  return src ? (
    <Thumb src={src} />
  ) : (
    <span className="office-thumb ops-nophoto">Chưa có ảnh</span>
  );
}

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
    // Dịch vụ nổi bật đứng trước để ảnh đại diện là nơi khách hay thấy nhất
    const all = [...p, ...c, ...a, ...cb, ...v].map((x) => ({
      partnerId: x.partnerId,
      name: x.name,
      image: x.images[0]?.src,
      first: "featured" in x && x.featured,
    }));
    const services = new Map<string, PartnerService[]>();
    for (const x of [
      ...all.filter((s) => s.first),
      ...all.filter((s) => !s.first),
    ])
      services.set(x.partnerId, [...(services.get(x.partnerId) ?? []), x]);
    const gross = new Map<string, number>();
    for (const b of bookings)
      if (b.status !== "Cancelled" && b.status !== "Rejected")
        gross.set(b.partnerId, (gross.get(b.partnerId) ?? 0) + b.price.total);
    return {
      partners: partners.sort((x, y) => y.createdAt.localeCompare(x.createdAt)),
      services,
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
          <div className="flex items-center gap-3.5">
            <PartnerPhoto src={data?.services.get(p.id)?.[0]?.image} />
            <div className="min-w-0">
              <button
                type="button"
                className="ops-open text-[15px]"
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenId(p.id);
                }}
              >
                {p.businessName}
              </button>
              <p className="mt-0.5 text-[14px] text-muted">
                {p.contactName} ·{" "}
                <span className="whitespace-nowrap">{p.phone}</span>
              </p>
            </div>
          </div>
        ),
      },
      {
        id: "v",
        header: "Nhóm dịch vụ",
        accessorFn: (p) => p.verticals.join(","),
        cell: ({ row: { original: p } }) => (
          <div>
            <p>{verticalsOf(p)}</p>
            <p className="ops-narrow text-[14px] text-muted">
              {data?.services.get(p.id)?.length ?? 0} sản phẩm
            </p>
          </div>
        ),
      },
      {
        id: "n",
        header: "Sản phẩm",
        accessorFn: (p) => data?.services.get(p.id)?.length ?? 0,
      },
      {
        id: "g",
        header: "Giá trị đặt",
        accessorFn: (p) => data?.gross.get(p.id) ?? 0,
        cell: ({ row: { original: p }, getValue }) => (
          <div className="ops-nowrap">
            <p className="font-bold text-navy tabular">
              {formatVND(getValue() as number)}
            </p>
            <p className="ops-narrow text-[14px] text-muted">
              Hoa hồng {rateText(p.commissionRate)}
            </p>
          </div>
        ),
      },
      {
        id: "c",
        header: "Hoa hồng",
        accessorFn: (p) => p.commissionRate,
        cell: ({ row }) => rateText(row.original.commissionRate),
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
  const waitingList = data.partners.filter((p) => p.status === "pending");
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
      {waitingList.length > 0 && filter !== "pending" && (
        <section
          className="office-panel mb-7"
          aria-labelledby="partners-waiting"
        >
          <h2 id="partners-waiting" className="office-h2 px-4 pt-5 sm:px-6">
            {waitingList.length} hồ sơ chờ duyệt
          </h2>
          {waitingList.slice(0, 4).map((p) => (
            <div key={p.id} className="ops-wait">
              <div className="min-w-0">
                <p className="text-[17px] font-bold leading-snug text-navy">
                  {p.businessName}
                </p>
                <p className="mt-1 text-[15px]">
                  {verticalsOf(p)} · {p.address}
                </p>
                <p className="text-[14.5px] text-muted">
                  {p.contactName}, {p.phone}
                  <span className="max-sm:hidden"> · </span>
                  <span className="max-sm:block">
                    Đăng ký {formatDate(p.createdAt.slice(0, 10))}
                  </span>
                </p>
              </div>
              <Button
                className="max-sm:w-full"
                onClick={() => setOpenId(p.id)}
                aria-label={`Xem hồ sơ ${p.businessName}`}
              >
                Xem hồ sơ
              </Button>
            </div>
          ))}
          {waitingList.length > 4 && (
            <div className="border-t border-line px-4 py-2 sm:px-6">
              <Button
                variant="text"
                className="min-h-11"
                onClick={() => setFilter("pending")}
              >
                Xem cả {waitingList.length} hồ sơ
              </Button>
            </div>
          )}
        </section>
      )}
      <Tabs
        className="mb-5"
        ariaLabel="Trạng thái đối tác"
        value={filter}
        onChange={setFilter}
        items={[
          {
            value: "all" as const,
            label: "Tất cả",
            count: data.partners.length,
          },
          ...(Object.keys(PARTNER_STATUS_LABEL) as PartnerStatus[]).map(
            (k) => ({
              value: k,
              label: PARTNER_STATUS_LABEL[k],
              count: data.partners.filter((p) => p.status === k).length,
            }),
          ),
        ]}
      />
      <div className="ops-list" data-list="partners">
        <DataTable
          data={list}
          columns={columns}
          searchText={(p) =>
            `${p.businessName} ${p.contactName} ${p.email} ${p.phone} ${p.taxCode}`
          }
          searchPlaceholder="Tên, email, mã số thuế…"
          onRowClick={(p) => setOpenId(p.id)}
          empty="Không có đối tác trong mục này"
          card={(p) => (
            <button
              type="button"
              className="block w-full text-left"
              onClick={() => setOpenId(p.id)}
            >
              <span className="flex gap-3.5">
                <PartnerPhoto src={data.services.get(p.id)?.[0]?.image} />
                <span className="min-w-0">
                  <span className="block text-[16px] font-bold leading-snug text-navy">
                    {p.businessName}
                  </span>
                  <span className="mt-0.5 block text-[14.5px] text-muted">
                    {verticalsOf(p)} · {data.services.get(p.id)?.length ?? 0}{" "}
                    sản phẩm
                  </span>
                </span>
              </span>
              <span className="mt-3 flex items-center justify-between gap-3 text-[14.5px]">
                <Badge tone={PARTNER_TONE[p.status]}>
                  {PARTNER_STATUS_LABEL[p.status]}
                </Badge>
                <span className="text-right">
                  <strong className="text-navy tabular">
                    {formatVND(data.gross.get(p.id) ?? 0)}
                  </strong>
                  <span className="block text-muted">
                    Hoa hồng {rateText(p.commissionRate)}
                  </span>
                </span>
              </span>
            </button>
          )}
        />
      </div>
      {open && (
        <PartnerDialog
          key={open.id + open.updatedAt}
          partner={open}
          services={data.services.get(open.id) ?? []}
          onClose={() => setOpenId(null)}
        />
      )}
    </>
  );
}

function PartnerDialog({
  partner: p,
  services,
  onClose,
}: {
  partner: Partner;
  services: PartnerService[];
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
      ? ["rejected", "approved"]
      : p.status === "approved"
        ? ["suspended"]
        : p.status === "suspended"
          ? ["approved"]
          : ["pending"];
  // Mỗi ảnh một lần: combo thường dùng lại ảnh của nơi ở
  const photos = services
    .filter(
      (s, i) => s.image && services.findIndex((x) => x.image === s.image) === i,
    )
    .slice(0, 3);
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="lg"
      className="ops-dialog"
      title={dialogTitle(p.businessName)}
      description={
        <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <Badge tone={PARTNER_TONE[p.status]}>
            {PARTNER_STATUS_LABEL[p.status]}
          </Badge>
          Đăng ký {formatDate(p.createdAt.slice(0, 10))}
        </span>
      }
      footer={
        <div className="flex justify-end gap-2.5 max-sm:*:flex-1">
          {available.map((s) => (
            <Button
              key={s}
              variant={
                ACTIONS[s].tone === "danger"
                  ? "outline"
                  : s === "approved"
                    ? "cta"
                    : "primary"
              }
              className={cn(ACTIONS[s].tone === "danger" && "text-danger")}
              onClick={() => setAction(s)}
            >
              {s === "approved" ? <Check /> : s === "rejected" ? <X /> : null}
              {ACTIONS[s].label}
            </Button>
          ))}
        </div>
      }
    >
      {photos.length > 0 && (
        <div className="ops-photos mb-6">
          {photos.map((s) => (
            <figure key={s.name}>
              <Img src={s.image} alt="" sizes="240px" />
              <figcaption>{s.name}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {p.rejectReason && (
        <p className="mb-5 rounded-[14px] bg-danger-50 px-4 py-3 text-[15px]">
          Lý do lần trước: {p.rejectReason}
        </p>
      )}
      {p.description && <p className="mb-5 text-[15.5px]">{p.description}</p>}
      <KeyValues
        className="ops-facts grid-cols-2"
        rows={[
          { label: "Người liên hệ", value: p.contactName },
          {
            label: "Điện thoại",
            value: (
              <a href={telOf(p.phone)} className="text-teal hover:underline">
                {p.phone}
              </a>
            ),
          },
          { label: "Email", value: p.email },
          { label: "Mã số thuế", value: p.taxCode || "—" },
          { label: "Địa chỉ", value: p.address },
          { label: "Nhóm dịch vụ", value: verticalsOf(p) },
          { label: "Sản phẩm", value: `${services.length} sản phẩm` },
          { label: "Tài khoản nhận tiền", value: p.bankInfoMasked || "—" },
        ]}
      />
      {canFinance && (
        <Field
          label="Hoa hồng nền tảng (%)"
          hint="Áp dụng cho các đơn tạo sau khi lưu"
          className="mt-6 border-t border-line pt-5"
        >
          {(f) => (
            <div className="flex items-center gap-2.5">
              <Input
                {...f}
                type="number"
                min={0}
                max={50}
                step={0.5}
                className="w-[120px]"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
              <Button
                variant="outline"
                className="h-12"
                loading={pending}
                disabled={
                  !rate.trim() || Number(rate) / 100 === p.commissionRate
                }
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
        </Field>
      )}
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

  const nameCell = (u: User) => (
    <>
      <p className="text-[15px] font-bold leading-snug text-navy max-md:text-[16.5px]">
        {u.fullName}{" "}
        {u.isDemo && !/mẫu/i.test(u.fullName) && (
          <span className="text-[14px] font-normal text-muted">(mẫu)</span>
        )}
      </p>
      <p className="mt-0.5 text-[14px] text-muted [overflow-wrap:anywhere]">
        {u.email} · {u.phone}
      </p>
    </>
  );
  const statusBadge = (u: User) => (
    <Badge tone={u.status === "active" ? "success" : "danger"}>
      {u.status === "active" ? "Hoạt động" : "Đã khoá"}
    </Badge>
  );
  const roleField = (u: User, className?: string) =>
    u.id === me?.id ? (
      <span>{ROLE_LABEL[u.role]} (bạn)</span>
    ) : (
      <Select
        aria-label={`Vai trò của ${u.fullName}`}
        className={cn("h-11 text-[14.5px]", className)}
        value={u.role}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => setRoleU({ u, role: e.target.value as RoleCode })}
      >
        {ASSIGNABLE.filter((r) => r !== "partner" || u.partnerId).map((r) => (
          <option key={r} value={r}>
            {ROLE_LABEL[r]}
          </option>
        ))}
      </Select>
    );
  const lockButton = (u: User) =>
    u.id !== me?.id && (
      <Button
        variant="outline"
        className={cn("h-11 px-4", u.status === "active" && "text-danger")}
        aria-label={`${u.status === "active" ? "Khoá" : "Mở khoá"} ${u.fullName}`}
        onClick={() => setLockU(u)}
      >
        {u.status === "active" ? "Khoá" : "Mở khoá"}
      </Button>
    );
  const lastLogin = (u: User) =>
    u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Chưa đăng nhập";

  const columns: ColumnDef<User, unknown>[] = [
    {
      id: "name",
      header: "Tài khoản",
      accessorFn: (u) => u.fullName,
      cell: ({ row: { original: u } }) => (
        <div>
          {nameCell(u)}
          <p className="ops-narrow text-[14px] text-muted">
            {data?.count.get(u.id) ?? 0} đơn · {lastLogin(u)}
          </p>
        </div>
      ),
    },
    {
      id: "role",
      header: "Vai trò",
      accessorFn: (u) => u.role,
      cell: ({ row: { original: u } }) => (
        <div className="w-[164px]">{roleField(u)}</div>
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
      cell: ({ row: { original: u } }) => (
        <span className={cn(!u.lastLoginAt && "text-muted")}>
          {lastLogin(u)}
        </span>
      ),
    },
    {
      id: "st",
      header: "Trạng thái",
      accessorFn: (u) => u.status,
      cell: ({ row: { original: u } }) => (
        <div className="flex items-center justify-between gap-3">
          {statusBadge(u)}
          {lockButton(u)}
        </div>
      ),
    },
  ];
  if (!data) return <PageSkeleton />;
  const list = data.users.filter((u) => role === "all" || u.role === role);
  return (
    <>
      <PageHeader
        title="Khách hàng & tài khoản"
        description="Khoá tài khoản có dấu hiệu bất thường, cấp quyền nhân viên vận hành. Không thể tự khoá hoặc tự đổi quyền của mình."
      />
      <Tabs
        className="mb-5"
        ariaLabel="Vai trò"
        value={role}
        onChange={setRole}
        items={[
          { value: "all" as const, label: "Tất cả", count: data.users.length },
          ...ASSIGNABLE.map((r) => ({
            value: r,
            label: ROLE_LABEL[r],
            count: data.users.filter((u) => u.role === r).length,
          })),
        ]}
      />
      <div className="ops-list" data-list="users">
        <DataTable
          data={list}
          columns={columns}
          searchText={(u) => `${u.fullName} ${u.email} ${u.phone}`}
          searchPlaceholder="Tên, email, số điện thoại…"
          empty="Không có tài khoản trong mục này"
          card={(u) => (
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">{nameCell(u)}</div>
                {statusBadge(u)}
              </div>
              <p className="mt-2 text-[14.5px]">
                {data.count.get(u.id) ?? 0} đơn đặt ·{" "}
                {u.lastLoginAt
                  ? `đăng nhập ${formatDateTime(u.lastLoginAt)}`
                  : "chưa đăng nhập"}
              </p>
              <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5 text-[15px]">
                {roleField(u, "text-[15px]")}
                {lockButton(u)}
              </div>
            </div>
          )}
        />
      </div>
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
function PermMark({ has }: { has: boolean }) {
  return has ? (
    <>
      <Check
        className="mx-auto size-5 text-teal"
        strokeWidth={2.75}
        aria-hidden
      />
      <span className="sr-only">Có</span>
    </>
  ) : (
    <>
      <span className="text-subtle" aria-hidden>
        –
      </span>
      <span className="sr-only">Không</span>
    </>
  );
}

export function RolesPage() {
  const roles = ROLES.filter((r) => r.id !== "guest");
  const groups = [...new Set(PERMISSIONS.map((p) => p.group))];
  const [roleId, setRoleId] = useState(roles[0].id);
  const picked = roles.find((r) => r.id === roleId) ?? roles[0];
  return (
    <>
      <PageHeader
        title="Vai trò & quyền"
        description="Quyền của từng vai trò. Đổi vai trò cho một người ở mục Khách hàng & tài khoản."
        actions={
          <Button asChild variant="outline">
            <Link to="/quan-tri/khach-hang">Gán vai trò</Link>
          </Button>
        }
      />

      {/* Điện thoại: chọn một vai trò rồi đọc danh sách quyền */}
      <div className="md:hidden">
        <div
          className="grid grid-cols-2 gap-2.5"
          role="group"
          aria-label="Chọn vai trò"
        >
          {roles.map((r) => (
            <button
              key={r.id}
              type="button"
              className="ops-role"
              aria-pressed={r.id === roleId}
              onClick={() => setRoleId(r.id)}
            >
              <span className="text-[15px] font-bold leading-snug">
                {r.name}
              </span>
              <span
                className={cn(
                  "text-[14px]",
                  r.id === roleId ? "text-white/80" : "text-muted",
                )}
              >
                {r.permissions.length} quyền
              </span>
            </button>
          ))}
        </div>
        <section
          className="office-panel mt-4 px-4 py-5"
          aria-labelledby="role-picked"
        >
          <h2 id="role-picked" className="office-h2">
            {picked.name}
          </h2>
          <p className="mt-1 text-[15px] text-muted">{picked.description}</p>
          {groups.map((g) => (
            <div key={g} className="mt-6">
              <h3 className="text-[16px] font-bold">{g}</h3>
              <ul className="mt-1 divide-y divide-line">
                {PERMISSIONS.filter((p) => p.group === g).map((p) => {
                  const has = picked.permissions.includes(p.code);
                  return (
                    <li
                      key={p.code}
                      className={cn(
                        "flex min-h-11 items-center justify-between gap-4 py-2 text-[15px]",
                        !has && "text-muted",
                      )}
                    >
                      {p.name}
                      <span className="w-6 shrink-0 text-center">
                        <PermMark has={has} />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      </div>

      <div className="office-panel max-md:hidden">
        <table className="ops-matrix">
          <thead>
            <tr>
              <th scope="col">
                <span className="office-h2">Quyền</span>
              </th>
              {roles.map((r) => (
                <th key={r.id} scope="col">
                  <span className="block text-[15px] font-bold text-navy">
                    {r.name}
                  </span>
                  <span className="text-[14px] text-muted">
                    {r.permissions.length} quyền
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="ops-matrix-about">
              <td>Dành cho</td>
              {roles.map((r) => (
                <td key={r.id}>{r.description}</td>
              ))}
            </tr>
          </tbody>
          {groups.map((g) => (
            <tbody key={g}>
              <tr>
                <th
                  colSpan={roles.length + 1}
                  scope="rowgroup"
                  className="ops-matrix-group"
                >
                  {g}
                </th>
              </tr>
              {PERMISSIONS.filter((p) => p.group === g).map((p) => (
                <tr key={p.code} data-perm={p.code}>
                  <th scope="row">{p.name}</th>
                  {roles.map((r) => (
                    <td key={r.id}>
                      <PermMark has={r.permissions.includes(p.code)} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </>
  );
}

/* ============================== NHẬT KÝ ============================== */
/** Tên tiếng Việt của đối tượng và bảng để tra tên. Dịch vụ được ghi theo tên bảng hoặc theo loại, gộp chung một nhãn */
const ENTITIES: Record<string, { label: string; tables?: TableName[] }> = {
  Booking: { label: "Đơn hàng", tables: ["bookings"] },
  Payment: { label: "Thanh toán", tables: ["payments"] },
  Refund: { label: "Hoàn tiền", tables: ["refunds"] },
  Complaint: { label: "Khiếu nại", tables: ["complaints"] },
  Review: { label: "Đánh giá", tables: ["reviews"] },
  Lead: { label: "Yêu cầu tư vấn", tables: ["leads"] },
  leads: { label: "Yêu cầu tư vấn", tables: ["leads"] },
  Partner: { label: "Đối tác", tables: ["partners"] },
  User: { label: "Tài khoản", tables: ["users"] },
  customers: { label: "Khách hàng", tables: ["customers"] },
  Settlement: { label: "Đối soát", tables: ["settlements"] },
  properties: { label: "Nơi lưu trú", tables: ["properties"] },
  stay: { label: "Nơi lưu trú", tables: ["properties"] },
  cruises: { label: "Du thuyền", tables: ["cruises"] },
  cruise: { label: "Du thuyền", tables: ["cruises"] },
  activities: { label: "Tour & vé", tables: ["activities"] },
  activity: { label: "Tour & vé", tables: ["activities"] },
  combos: { label: "Combo", tables: ["combos"] },
  combo: { label: "Combo", tables: ["combos"] },
  vehicles: { label: "Xe đưa đón", tables: ["vehicles"] },
  transfer: { label: "Xe đưa đón", tables: ["vehicles"] },
  transferRoutes: { label: "Tuyến xe", tables: ["transferRoutes"] },
  units: { label: "Phòng & cabin", tables: ["units"] },
  packages: { label: "Gói vé", tables: ["packages"] },
  addons: { label: "Dịch vụ thêm", tables: ["addons"] },
  seasonRates: { label: "Giá theo mùa", tables: ["seasonRates"] },
  InventoryOverride: {
    label: "Lịch giá & tồn",
    tables: ["units", "packages", "combos", "vehicles"],
  },
  coupons: { label: "Mã giảm giá", tables: ["coupons"] },
  promotions: { label: "Khuyến mãi", tables: ["promotions"] },
  posts: { label: "Bài viết", tables: ["posts"] },
  areas: { label: "Khu vực", tables: ["areas"] },
  CmsContent: { label: "Nội dung trang" },
  SystemSetting: { label: "Cấu hình" },
  Database: { label: "Dữ liệu" },
};
const entityLabel = (e: string) => ENTITIES[e]?.label ?? e;

/** {x} là tên đối tượng. Hành động chưa có trong bảng thì ghép từ tên đối tượng, xem describe() */
const ACTIONS: Record<string, string> = {
  "auth.login": "đăng nhập",
  "auth.register": "đăng ký tài khoản",
  "auth.change_password": "đổi mật khẩu",
  "auth.reset_request": "yêu cầu đặt lại mật khẩu",
  "auth.reset_password": "đặt lại mật khẩu",
  "user.update_profile": "sửa thông tin cá nhân",
  "user.lock": "khoá tài khoản {x}",
  "user.unlock": "mở khoá tài khoản {x}",
  "user.role": "đổi vai trò của {x}",
  "partner.register": "gửi hồ sơ đối tác {x}",
  "partner.approved": "duyệt đối tác {x}",
  "partner.rejected": "từ chối đối tác {x}",
  "partner.suspended": "tạm khoá đối tác {x}",
  "partner.pending": "chuyển đối tác {x} về chờ duyệt",
  "partner.commission": "đổi hoa hồng của {x}",
  "partner.profile": "sửa hồ sơ đối tác {x}",
  "booking.create": "tạo đơn {x}",
  "booking.confirmed": "xác nhận đơn {x}",
  "booking.rejected": "từ chối đơn {x}",
  "booking.checkedin": "ghi nhận khách đã đến, đơn {x}",
  "booking.checkedout": "ghi nhận khách trả phòng, đơn {x}",
  "booking.completed": "hoàn thành đơn {x}",
  "booking.noshow": "ghi nhận khách không đến, đơn {x}",
  "booking.cancelled": "huỷ đơn {x}",
  "booking.cancel": "huỷ đơn {x}",
  "booking.change_request": "xin đổi lịch đơn {x}",
  "booking.change_approve": "đồng ý đổi lịch đơn {x}",
  "booking.change_reject": "từ chối đổi lịch đơn {x}",
  "booking.note": "sửa ghi chú nội bộ của đơn {x}",
  "payment.claim_transfer": "báo đã chuyển khoản cho đơn {x}",
  "payment.verify": "xác nhận khoản chuyển của đơn {x}",
  "payment.reject": "từ chối khoản chuyển của đơn {x}",
  "payment.record": "ghi nhận thanh toán cho đơn {x}",
  "payment.success": "thanh toán trực tuyến đơn {x}",
  "payment.failed": "thanh toán trực tuyến đơn {x} không thành công",
  "payment.pending": "thanh toán trực tuyến đơn {x}, ngân hàng đang xử lý",
  "payment.expired": "để quá hạn thanh toán đơn {x}",
  "refund.complete": "hoàn tiền đơn {x}",
  "refund.reject": "từ chối hoàn tiền đơn {x}",
  "review.create": "viết đánh giá {x}",
  "review.published": "cho hiển thị đánh giá {x}",
  "review.hidden": "ẩn đánh giá {x}",
  "review.report": "báo cáo đánh giá {x}",
  "review.reply": "trả lời đánh giá {x}",
  "complaint.create": "gửi khiếu nại {x}",
  "complaint.update": "xử lý khiếu nại {x}",
  "inventory.update": "sửa lịch giá và tồn của {x}",
  "inventory.reset": "đưa lịch giá và tồn của {x} về mặc định",
  "service.approved": "duyệt sản phẩm {x}",
  "service.rejected": "từ chối sản phẩm {x}",
  "service.hidden": "ẩn sản phẩm {x}",
  "service.pending": "chuyển sản phẩm {x} về chờ duyệt",
  "service.draft": "chuyển sản phẩm {x} về nháp",
  "service.feature": "đưa {x} vào mục nổi bật",
  "service.unfeature": "bỏ {x} khỏi mục nổi bật",
  "lead.create": "gửi yêu cầu tư vấn {x}",
  "lead.update": "cập nhật yêu cầu tư vấn của {x}",
  "settlement.create": "lập kỳ đối soát cho {x}",
  "settlement.confirmed": "chốt kỳ đối soát của {x}",
  "settlement.paid": "ghi nhận đã chi trả cho {x}",
  "settings.update": "sửa cấu hình website",
  "cms.update": "sửa nội dung trang: {x}",
  "data.export": "tải bản sao lưu",
  "data.import": "khôi phục dữ liệu từ tệp",
  "data.reset": "đặt lại dữ liệu mẫu",
};
const TABLE_VERB: Record<string, string> = {
  create: "thêm",
  update: "sửa",
  deactivate: "ngừng bán",
  delete: "xoá",
};
const CMS_LABEL: Record<string, string> = {
  hero: "đầu trang chủ",
  contact: "thông tin liên hệ",
  company: "thông tin công ty",
  homeSections: "các khối trang chủ",
  trust: "cam kết",
  discover: "khám phá",
  signature: "trải nghiệm nổi bật",
  about: "giới thiệu",
  faq: "câu hỏi thường gặp",
  policies: "chính sách",
  footerAbout: "giới thiệu cuối trang",
  pinned: "sản phẩm ghim",
};

type Fields = Record<string, unknown>;
const isFields = (v: unknown): v is Fields =>
  !!v && typeof v === "object" && !Array.isArray(v);
const nameIn = (r: Fields): string => {
  const v =
    r.businessName || r.fullName || r.code || r.title || r.subject || r.name;
  return typeof v === "string" ? v : "";
};

/** Tra tên của các đối tượng trong nhật ký. Khoản tiền gọi theo mã đơn, kỳ đối soát gọi theo tên đối tác */
async function entityNames(logs: AuditLog[]): Promise<Map<string, string>> {
  const ids = new Map<TableName, Set<string>>();
  const want = (t: TableName, id: string) =>
    ids.set(t, (ids.get(t) ?? new Set()).add(id));
  for (const l of logs)
    if (l.entityId)
      for (const t of ENTITIES[l.entity]?.tables ?? []) want(t, l.entityId);
  const read = async () =>
    (
      await Promise.all(
        [...ids].map(([t, set]) => db.table<Fields>(t).bulkGet([...set])),
      )
    )
      .flat()
      .filter((r): r is Fields => !!r);
  const rows = await read();
  const names = new Map<string, string>();
  const via = new Map<string, string>();
  ids.clear();
  for (const r of rows) {
    const name = nameIn(r);
    if (name) names.set(String(r.id), name);
    else if (r.bookingId) {
      via.set(String(r.id), String(r.bookingId));
      want("bookings", String(r.bookingId));
    } else if (r.partnerId) {
      via.set(String(r.id), String(r.partnerId));
      want("partners", String(r.partnerId));
    }
  }
  for (const r of await read()) names.set(String(r.id), nameIn(r));
  for (const [id, to] of via) names.set(id, names.get(to) ?? "");
  return names;
}

/** Câu mô tả thao tác, tách sẵn phần tên để in đậm */
function describe(l: AuditLog, names: Map<string, string>) {
  const snap = [l.before, l.after].find(isFields);
  const name =
    l.entity === "CmsContent"
      ? (CMS_LABEL[l.entityId ?? ""] ?? l.entityId ?? "")
      : (l.entityId && names.get(l.entityId)) ||
        (snap && nameIn(snap)) ||
        l.entityId ||
        "";
  const [table, op] = l.action.split(".");
  const verb = TABLE_VERB[op];
  const pattern =
    ACTIONS[l.action] ??
    (verb && ENTITIES[table]
      ? `${verb} ${entityLabel(table).toLowerCase()} {x}`
      : `${l.action} {x}`);
  const [before, after = ""] = pattern.split("{x}");
  return { before, name: pattern.includes("{x}") ? name : "", after };
}

const FIELD_LABEL: Record<string, string> = {
  status: "Trạng thái",
  assignee: "Phụ trách",
  note: "Ghi chú",
  role: "Vai trò",
  commissionRate: "Hoa hồng",
  moderation: "Kiểm duyệt",
  businessName: "Tên đối tác",
  contactName: "Người liên hệ",
  fullName: "Họ tên",
  phone: "Điện thoại",
  email: "Email",
  address: "Địa chỉ",
  taxCode: "Mã số thuế",
  bankInfoMasked: "Tài khoản nhận tiền",
  name: "Tên",
  title: "Tiêu đề",
  description: "Mô tả",
  topic: "Nhu cầu",
  subject: "Chủ đề",
  reason: "Lý do",
  resolution: "Cách giải quyết",
  code: "Mã",
  total: "Tổng tiền",
  amount: "Số tiền",
  paidAmount: "Đã thu",
  refundAmount: "Tiền hoàn",
  gross: "Giá trị đơn",
  commission: "Hoa hồng",
  plan: "Cách trả",
  method: "Hình thức",
  paymentStatus: "Thanh toán",
  approve: "Chấp nhận",
  startDate: "Ngày bắt đầu",
  endDate: "Ngày kết thúc",
  newStartDate: "Ngày đi mới",
  newEndDate: "Ngày về mới",
  requestedAt: "Gửi lúc",
  internalNote: "Ghi chú nội bộ",
  rating: "Số sao",
  tables: "Số bảng",
  dates: "Ngày",
  slot: "Khung giờ",
  blocked: "Khoá bớt",
  adjustment: "Tăng / giảm tồn",
  stopSell: "Đóng bán",
  priceOverride: "Giá riêng",
  basePrice: "Giá gốc",
  price: "Giá",
  images: "Ảnh",
  featured: "Nổi bật",
  active: "Đang dùng",
  slug: "Đường dẫn",
  createdAt: "Tạo lúc",
  createdBy: "Người tạo",
};
const STATUS_TEXT: Record<string, Record<string, string>> = {
  Booking: BOOKING_STATUS_LABEL,
  Partner: PARTNER_STATUS_LABEL,
  User: { active: "Hoạt động", locked: "Đã khoá" },
  Lead: Object.fromEntries(
    Object.entries(LEAD_STATUS).map(([k, v]) => [k, v.label]),
  ),
  Settlement: { draft: "Nháp", confirmed: "Đã chốt", paid: "Đã chi trả" },
  Review: {
    published: "Đang hiển thị",
    hidden: "Đã ẩn",
    reported: "Bị báo cáo",
  },
  Complaint: {
    open: "Đang mở",
    in_progress: "Đang xử lý",
    resolved: "Đã giải quyết",
    rejected: "Từ chối",
  },
  Refund: { pending: "Chờ hoàn", completed: "Đã hoàn", rejected: "Từ chối" },
  Payment: {
    awaiting_verification: "Chờ đối soát",
    success: "Thành công",
    failed: "Không thành công",
    pending: "Đang xử lý",
    expired: "Quá hạn",
    rejected: "Từ chối",
  },
};
const STATUS_COMMON: Record<string, string> = {
  active: "Đang bán",
  inactive: "Ngừng bán",
  published: "Đã đăng",
  draft: "Nháp",
  hidden: "Đã ẩn",
};
const CODE_TEXT: Record<string, Record<string, string>> = {
  role: ROLE_LABEL,
  moderation: MODERATION_LABEL,
  paymentStatus: PAYMENT_STATUS_LABEL,
  method: PAYMENT_METHOD_LABEL,
  plan: { full: "Trả đủ", deposit: "Đặt cọc" },
};
const MONEY_FIELD =
  /^(total|gross|commission|price\w*|basePrice|\w*Amount|amount)$/;

function valueText(entity: string, key: string, v: unknown): string {
  if (v === undefined || v === null || v === "") return "trống";
  if (typeof v === "boolean") return v ? "Có" : "Không";
  if (typeof v === "number")
    return key.endsWith("Rate")
      ? rateText(v)
      : MONEY_FIELD.test(key)
        ? formatVND(v)
        : v.toLocaleString("vi-VN");
  if (typeof v === "string") {
    if (key === "status")
      return STATUS_TEXT[entity]?.[v] ?? STATUS_COMMON[v] ?? v;
    if (CODE_TEXT[key]) return CODE_TEXT[key][v] ?? v;
    if (/^\d{4}-\d\d-\d\dT/.test(v)) return formatDateTime(v);
    if (/^\d{4}-\d\d-\d\d$/.test(v)) return formatDate(v);
    return v;
  }
  if (Array.isArray(v)) {
    if (!v.length) return "trống";
    if (v.every((x) => typeof x !== "object"))
      return v.map((x) => valueText(entity, key, x)).join(", ");
    // Ảnh, câu hỏi, khung giờ…: gọi theo tên hoặc chú thích, bản đầy đủ nằm ở bản ghi gốc
    const names = v.map((x) =>
      isFields(x) ? nameIn(x) || (typeof x.alt === "string" ? x.alt : "") : "",
    );
    if (names.every(Boolean)) return names.join("; ");
  }
  return JSON.stringify(v);
}

interface Change {
  label: string;
  before?: string;
  after?: string;
}
/** Các mục khác nhau giữa trước và sau. Phần sau thường chỉ chứa mục được sửa nên lấy nó làm chuẩn */
function changesOf(l: AuditLog): Change[] {
  const { before: b, after: a } = l;
  if (b === undefined && a === undefined) return [];
  if ((b !== undefined && !isFields(b)) || (a !== undefined && !isFields(a)))
    return [
      {
        label: "Nội dung",
        before: b === undefined ? undefined : valueText(l.entity, "", b),
        after: a === undefined ? undefined : valueText(l.entity, "", a),
      },
    ];
  return Object.keys(a ?? b ?? {})
    .filter(
      (k) =>
        k !== "updatedAt" &&
        (!a || !b || JSON.stringify(a[k]) !== JSON.stringify(b[k])),
    )
    .map((k) => ({
      label: FIELD_LABEL[k] ?? k,
      before: b && k in b ? valueText(l.entity, k, b[k]) : undefined,
      after: a && valueText(l.entity, k, a[k]),
    }));
}

/** Một dòng tóm tắt ngay trong danh sách; thay đổi dài thì chỉ báo số mục, mở ra để xem đủ */
function changeNote(l: AuditLog): string {
  const changes = changesOf(l);
  if (!changes.length) return "";
  const short =
    changes.length <= 3 &&
    changes.every((c) => (c.before ?? "").length + (c.after ?? "").length < 90);
  if (!short)
    return l.before !== undefined && l.after !== undefined
      ? `Thay đổi ${changes.length} mục`
      : "";
  return changes
    .map(
      (c) =>
        `${c.label}: ${[c.before, c.after].filter((v) => v !== undefined).join(" → ")}`,
    )
    .join(", ");
}

const WEEKDAY = [
  "Chủ nhật",
  "Thứ hai",
  "Thứ ba",
  "Thứ tư",
  "Thứ năm",
  "Thứ sáu",
  "Thứ bảy",
];
const LOGS_PER_PAGE = 25;

export function AuditPage() {
  const data = useLive(async () => {
    const logs = (await db.auditLogs
      .orderBy("createdAt")
      .reverse()
      .limit(2000)
      .toArray()) as AuditLog[];
    return { logs, names: await entityNames(logs) };
  }, []);
  const [entity, setEntity] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<AuditLog | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const entries = useMemo(
    () =>
      (data?.logs ?? []).map((log) => {
        const text = describe(log, data?.names ?? new Map());
        const note = changeNote(log);
        const hay = slugify(
          `${log.actorName} ${log.action} ${log.entity} ${log.entityId ?? ""} ${log.note ?? ""} ${text.before}${text.name}${text.after} ${entityLabel(log.entity)} ${note}`,
        );
        return { log, text, note, hay };
      }),
    [data],
  );
  if (!data) return <PageSkeleton />;

  const labels = [...new Set(data.logs.map((l) => entityLabel(l.entity)))].sort(
    (a, b) => a.localeCompare(b, "vi"),
  );
  const needles = slugify(q).split("-").filter(Boolean);
  const list = entries.filter(
    (e) =>
      (entity === "all" || entityLabel(e.log.entity) === entity) &&
      needles.every((n) => e.hay.includes(n)),
  );
  const pages = Math.max(1, Math.ceil(list.length / LOGS_PER_PAGE));
  const at = Math.min(page, pages - 1);
  const days: { date: string; items: typeof list }[] = [];
  for (const e of list.slice(at * LOGS_PER_PAGE, (at + 1) * LOGS_PER_PAGE)) {
    const date = isoDateTimeToLocalDate(e.log.createdAt);
    if (days.at(-1)?.date === date) days.at(-1)?.items.push(e);
    else days.push({ date, items: [e] });
  }
  const today = todayISO();
  const turn = (to: number) => {
    setPage(to);
    top.current?.scrollIntoView({ block: "start" });
  };
  const pageButton =
    "grid size-11 place-items-center rounded-full hover:bg-admin disabled:opacity-40";
  return (
    <>
      <PageHeader
        title="Nhật ký hệ thống"
        description="Ai đã làm gì, lúc nào, giá trị trước và sau. Hiển thị 2.000 bản ghi gần nhất."
      />
      <div ref={top} className="office-panel ops-logs">
        <div className="flex flex-wrap items-center gap-2.5 p-4 sm:px-5">
          <label className="relative min-w-[200px] flex-1 sm:max-w-[380px]">
            <span className="sr-only">Tìm trong nhật ký</span>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
              placeholder="Người dùng, hành động, mã đối tượng…"
              className="h-11 w-full rounded-[12px] border border-line-strong bg-white pl-10 pr-3 text-[14.5px] focus:border-teal focus:outline-none"
            />
          </label>
          <FilterSelect
            label="Đối tượng"
            value={entity}
            onChange={(v) => {
              setEntity(v);
              setPage(0);
            }}
            options={[
              { value: "all", label: "Mọi đối tượng" },
              ...labels.map((e) => ({ value: e, label: e })),
            ]}
          />
        </div>
        {days.length === 0 && (
          <p className="border-t border-line px-4 py-14 text-center text-[15px] text-muted">
            {q
              ? `Không có kết quả cho “${q}”`
              : "Chưa có thao tác nào. Mọi thay đổi dữ liệu sẽ được ghi lại ở đây."}
          </p>
        )}
        {days.map(({ date, items }) => (
          <section
            key={date}
            className="ops-day"
            aria-labelledby={`log-${date}`}
          >
            <div className="ops-day-head max-[899px]:mb-2">
              <h2 id={`log-${date}`} className="office-h2">
                {date === today
                  ? "Hôm nay"
                  : date === addDays(today, -1)
                    ? "Hôm qua"
                    : WEEKDAY[dayOfWeek(date)]}
              </h2>
              <p className="text-[14.5px] text-muted">{formatDate(date)}</p>
            </div>
            <ul>
              {items.map(({ log: l, text, note }) => (
                <li key={l.id}>
                  <button
                    type="button"
                    className="ops-log"
                    onClick={() => setDetail(l)}
                  >
                    <time
                      dateTime={l.createdAt}
                      className="pt-px text-[14.5px] text-muted tabular"
                    >
                      {formatDateTime(l.createdAt).slice(0, 5)}
                    </time>
                    <span className="min-w-0">
                      <span className="block text-[15px] leading-snug">
                        <strong className="text-navy">{l.actorName}</strong>{" "}
                        {text.before}
                        {text.name && (
                          <strong
                            className={cn(
                              "text-navy [overflow-wrap:anywhere]",
                              text.name.length < 20 && "whitespace-nowrap",
                            )}
                          >
                            {text.name}
                          </strong>
                        )}
                        {text.after}
                      </span>
                      {note && (
                        <span className="mt-0.5 block text-[14.5px] leading-snug [overflow-wrap:anywhere]">
                          {note}
                        </span>
                      )}
                      {l.note && (
                        <span className="mt-0.5 line-clamp-2 text-[14.5px] leading-snug">
                          Ghi chú: {l.note}
                        </span>
                      )}
                      <span className="ops-log-code">
                        {ROLE_LABEL[l.actorRole] ?? l.actorRole} · {l.action} ·{" "}
                        {l.entity}
                        {l.entityId ? ` ${l.entityId}` : ""}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="flex min-h-[60px] flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2 text-[14px] text-muted sm:px-5">
          <span>{list.length.toLocaleString("vi-VN")} thao tác</span>
          {pages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                className={pageButton}
                onClick={() => turn(at - 1)}
                disabled={at === 0}
                aria-label="Trang trước"
              >
                <ChevronLeft className="size-4" />
              </button>
              <span className="px-1 tabular">
                {at + 1}/{pages}
              </span>
              <button
                type="button"
                className={pageButton}
                onClick={() => turn(at + 1)}
                disabled={at === pages - 1}
                aria-label="Trang sau"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          )}
        </div>
      </div>
      {detail && (
        <LogDialog
          log={detail}
          names={data.names}
          onClose={() => setDetail(null)}
        />
      )}
    </>
  );
}

function LogDialog({
  log: l,
  names,
  onClose,
}: {
  log: AuditLog;
  names: Map<string, string>;
  onClose: () => void;
}) {
  const text = describe(l, names);
  const sentence = `${text.before}${text.name}${text.after}`.trim();
  const changes = changesOf(l);
  const hasRaw = l.before !== undefined || l.after !== undefined;
  return (
    <Modal
      open
      onOpenChange={(v) => !v && onClose()}
      size="lg"
      className="ops-dialog"
      title={dialogTitle(sentence[0]?.toUpperCase() + sentence.slice(1))}
      description={`${l.actorName}, ${(ROLE_LABEL[l.actorRole] ?? l.actorRole).toLowerCase()} · ${formatDateTime(l.createdAt)}`}
    >
      {changes.length > 0 ? (
        <div className="-mt-3">
          <div
            className="ops-diff !border-t-0 !pb-2 text-[14px] text-muted max-sm:hidden"
            aria-hidden
          >
            <span>Mục</span>
            <span>Trước</span>
            <span>Sau</span>
          </div>
          {changes.map((c, i) => (
            <div key={i} className="ops-diff">
              <p className="font-semibold text-navy">{c.label}</p>
              <p className="text-muted">
                <span className="sm:sr-only">Trước: </span>
                {c.before ?? "—"}
              </p>
              <p>
                <span className="text-muted sm:sr-only">Sau: </span>
                {c.after ?? "—"}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[15px] text-muted">
          Thao tác này không ghi giá trị trước và sau.
        </p>
      )}
      {l.note && (
        <p className="ops-quote mt-4 text-[15px]">Ghi chú: {l.note}</p>
      )}
      <KeyValues
        className="mt-4 grid-cols-2 border-t border-line pt-5 sm:grid-cols-3"
        rows={[
          { label: "Mã hành động", value: l.action },
          {
            label: "Đối tượng",
            value:
              entityLabel(l.entity) === l.entity
                ? l.entity
                : `${entityLabel(l.entity)} (${l.entity})`,
          },
          { label: "Mã đối tượng", value: l.entityId || "—" },
        ]}
      />
      {hasRaw && (
        <details className="mt-5">
          <summary className="flex min-h-11 w-fit cursor-pointer items-center text-[14.5px] font-bold text-teal hover:underline">
            Xem bản ghi gốc
          </summary>
          <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
            {(["before", "after"] as const).map((k) => (
              <div key={k} className="min-w-0">
                <p className="mb-1.5 text-[14px] font-semibold text-muted">
                  {k === "before" ? "Trước" : "Sau"}
                </p>
                <pre className="ops-raw">
                  {l[k] === undefined ? "—" : JSON.stringify(l[k], null, 2)}
                </pre>
              </div>
            ))}
          </div>
        </details>
      )}
    </Modal>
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
    const counts = new Map(
      await Promise.all(
        db.tables.map(async (t) => [t.name, await t.count()] as const),
      ),
    );
    const sum = (names: string[]) =>
      names.reduce((s, n) => s + (counts.get(n) ?? 0), 0);
    return {
      rows: sum([...counts.keys()]),
      bookings: sum(["bookings"]),
      products: sum([
        "properties",
        "cruises",
        "activities",
        "combos",
        "vehicles",
      ]),
      users: sum(["users"]),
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
        description="Dữ liệu bản trình diễn nằm trong trình duyệt này. Hãy tải bản sao lưu trước khi xoá dữ liệu trình duyệt hoặc chuyển sang máy khác."
      />
      <section
        className="office-panel ops-backup"
        aria-labelledby="backup-title"
      >
        <div>
          <h2 id="backup-title" className="office-h2 !text-[24px]">
            Tải bản sao lưu
          </h2>
          <p className="mt-2 max-w-[60ch] text-[15px] text-muted">
            Một tệp JSON gồm sản phẩm, đơn hàng, thanh toán, nội dung, cấu hình
            và nhật ký.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Button
              variant="cta"
              size="lg"
              className="max-sm:w-full"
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
              <Download /> Tải bản sao lưu
            </Button>
            <p className="text-[14.5px] text-muted">
              {stats?.lastBackup
                ? `Lần tải gần nhất: ${formatDateTime(stats.lastBackup)}`
                : "Chưa tải bản nào."}
            </p>
          </div>
        </div>
        {stats && (
          <dl className="ops-counts">
            {[
              ["đơn hàng", stats.bookings],
              ["sản phẩm", stats.products],
              ["tài khoản", stats.users],
              ["tổng số bản ghi", stats.rows],
            ].map(([label, n]) => (
              <div key={label} className="flex flex-col-reverse justify-end">
                <dt className="text-[14.5px] text-muted">{label}</dt>
                <dd className="office-num">{n.toLocaleString("vi-VN")}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section
        className="office-panel mt-6"
        aria-labelledby="backup-replace-title"
      >
        <div className="px-5 pb-5 pt-6 sm:px-8">
          <h2 id="backup-replace-title" className="office-h2">
            Thay dữ liệu đang có
          </h2>
          <p className="mt-1 text-[15px] text-muted">
            Hai việc dưới đây ghi đè toàn bộ dữ liệu và không hoàn tác được. Nên
            tải bản sao lưu trước.
          </p>
        </div>
        <div className="ops-replace">
          <div>
            <h3 className="text-[16px] font-bold">Khôi phục từ tệp</h3>
            <p className="mt-0.5 max-w-[68ch] text-[15px] text-muted">
              Toàn bộ dữ liệu hiện tại được thay bằng nội dung tệp. Tệp được
              kiểm tra trước khi ghi.
            </p>
            {fileErr && (
              <p
                className="mt-2 text-[14.5px] font-semibold text-danger"
                role="alert"
              >
                {fileErr}
              </p>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            id="backup-file"
            aria-label="Tệp sao lưu"
            tabIndex={-1}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <Button variant="outline" onClick={() => fileRef.current?.click()}>
            <Upload /> Chọn tệp sao lưu
          </Button>
          {staged && (
            <div className="ops-file">
              <div className="min-w-0 text-[15px]">
                <p className="font-bold text-navy [overflow-wrap:anywhere]">
                  {staged.name}
                </p>
                <p className="text-muted">
                  Xuất lúc {formatDateTime(staged.exportedAt)} · {staged.tables}{" "}
                  bảng · {staged.rows.toLocaleString("vi-VN")} bản ghi
                  {stats &&
                    `, thay cho ${stats.rows.toLocaleString("vi-VN")} bản ghi đang có`}
                </p>
              </div>
              <div className="flex gap-2.5 max-sm:*:flex-1">
                <Button variant="outline" onClick={() => setStaged(null)}>
                  Huỷ
                </Button>
                <Button
                  variant="danger"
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
              </div>
            </div>
          )}
        </div>
        <div className="ops-replace">
          <div>
            <h3 className="text-[16px] font-bold">Đặt lại dữ liệu mẫu</h3>
            <p className="mt-0.5 max-w-[68ch] text-[15px] text-muted">
              Xoá mọi thay đổi và nạp lại bộ dữ liệu mẫu ban đầu.
            </p>
          </div>
          <Button
            variant="outline"
            className="text-danger"
            onClick={() => setConfirmReset(true)}
          >
            <RotateCcw /> Đặt lại dữ liệu mẫu
          </Button>
        </div>
      </section>
      <p className="mt-5 text-[14.5px] text-muted">
        Khi triển khai với máy chủ thật, sao lưu được thực hiện ở cơ sở dữ liệu
        riêng của Booking Hạ Long.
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
