"use client";
import { opsHref } from "@/ops/opsRoutes";
import {
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import Link from "next/link";
import FormExportButton from "@/ops/components/common/FormExportButton";
import typography from "@/ops/PagesTypography.module.css";

import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleX,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileCheck,
  Filter,
  Flame,
  Globe2,
  HelpCircle,
  Hourglass,
  Loader2,
  Mail,
  MapPin,
  MessageCircleMore,
  MessageSquare,
  MoreVertical,
  Phone,
  Plus,
  RefreshCcw,
  Search,
  Send,
  Shield,
  Trash2,
  Truck,
  UserCheck,
  UserRound,
  Users,
  X,
  XCircle,
} from "lucide-react";

import {
  assigneeTypeLabel,
  tasksApi,
  AdminTask,
  TaskKind,
  TaskPriority,
  TaskStatus,
  CreateTaskInput,
  TaskAssignee,
} from "@/ops/lib/tasksApi";
import { casesApi } from "@/ops/lib/casesApi";
import { CaseSummary } from "@/ops/lib/types";
import { formatDateTime } from "@/ops/lib/statusMeta";
import { ApiRequestError } from "@/ops/lib/api";

/* ============================================================
   TYPES & HELPERS
============================================================ */

type DateRangeFilter =
  | "ALL"
  | "TODAY"
  | "LAST_7_DAYS"
  | "LAST_30_DAYS"
  | "THIS_MONTH";

function percentage(value: number, total: number) {
  if (!total) return 0;
  return (value / total) * 100;
}

function matchesDateRange(value: number | undefined, range: DateRangeFilter) {
  if (range === "ALL" || !value) return true;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (range === "TODAY") {
    return date >= startOfToday;
  }
  if (range === "THIS_MONTH") {
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }

  const days = range === "LAST_7_DAYS" ? 7 : 30;
  const startDate = new Date(startOfToday);
  startDate.setDate(startDate.getDate() - (days - 1));
  return date >= startDate;
}

/* ============================================================
   CATEGORY / KIND METADATA
============================================================ */

const KIND_META: Record<
  TaskKind,
  { label: string; icon: ComponentType<{ size?: number; className?: string }>; bg: string; color: string; border: string }
> = {
  cremation: { label: "Cremation", icon: Flame, bg: "#FFF4ED", color: "#D95D1A", border: "#FCD8C5" },
  logistics: { label: "Logistics", icon: Truck, bg: "#EBF5FF", color: "#2B7BD4", border: "#CCE5FF" },
  document: { label: "Documents", icon: FileCheck, bg: "#F4F5F7", color: "#54657E", border: "#E2E5E9" },
  family: { label: "Family Support", icon: Users, bg: "#EDFAF1", color: "#1E874B", border: "#C8F0D5" },
  checklist: { label: "Checklist", icon: CheckCircle2, bg: "#FAF5FF", color: "#8E44AD", border: "#EAD5FA" },
  completion: { label: "Completion", icon: CheckCircle2, bg: "#EDFAF1", color: "#1E874B", border: "#C8F0D5" },
  meeting: { label: "Meeting", icon: MessageSquare, bg: "#EBF5FF", color: "#2B7BD4", border: "#CCE5FF" },
};

/* ============================================================
   STATUS BADGE STYLING
============================================================ */

function getStatusStyle(status?: string) {
  const norm = String(status || "").toLowerCase().replace(/[\s-]/g, "_");
  switch (norm) {
    case "completed":
      return {
        bg: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100",
        dot: "bg-emerald-500",
        label: "Completed",
      };
    case "in_progress":
      return {
        bg: "bg-sky-50 text-sky-700 ring-1 ring-sky-100",
        dot: "bg-sky-500",
        label: "In Progress",
      };
    case "overdue":
    case "declined":
      return {
        bg: "bg-rose-50 text-rose-700 ring-1 ring-rose-100",
        dot: "bg-rose-500",
        label: norm === "overdue" ? "Overdue" : "Declined",
      };
    default:
      return {
        bg: "bg-amber-50 text-amber-700 ring-1 ring-amber-100",
        dot: "bg-amber-500",
        label: "Pending",
      };
  }
}

const STEP_TITLES = [
  "1. Document Verification",
  "2. Body Handover & Identity",
  "3. Transport & Coordination",
  "4. Cremation & Proof Upload",
  "5. Summary & Feedback",
];

/* ============================================================
   STAT CARD (Exact match to General Enquiries)
============================================================ */

function StatCard({
  label,
  value,
  change,
  negative,
  icon: Icon,
}: {
  label: string;
  value: number;
  change: string;
  negative?: boolean;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
}) {
  const meta: Record<
    string,
    { gradient: string; toneClass: string; numColor: string; noteColor: string }
  > = {
    "TOTAL TASKS": {
      gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #f6fdf8 100%)",
      toneClass: "bg-emerald-50 text-emerald-700 ring-emerald-100",
      numColor: "#047857",
      noteColor: "text-emerald-700",
    },
    "PENDING": {
      gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #fffdf0 100%)",
      toneClass: "bg-amber-50 text-amber-700 ring-amber-100",
      numColor: "#b45309",
      noteColor: "text-amber-600",
    },
    "IN PROGRESS": {
      gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #f0f7ff 100%)",
      toneClass: "bg-blue-50 text-blue-700 ring-blue-100",
      numColor: "#1d4ed8",
      noteColor: "text-blue-600",
    },
    "COMPLETED": {
      gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #f8f5ff 100%)",
      toneClass: "bg-purple-50 text-purple-700 ring-purple-100",
      numColor: "#7e22ce",
      noteColor: "text-purple-700",
    },
    "OVERDUE / DECLINED": {
      gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #fff1f2 100%)",
      toneClass: "bg-rose-50 text-rose-700 ring-rose-100",
      numColor: "#be123c",
      noteColor: "text-rose-600",
    },
  };

  const current = meta[label] || {
    gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #f8f5ff 100%)",
    toneClass: "bg-slate-50 text-slate-700 ring-slate-100",
    numColor: "#0f172a",
    noteColor: "text-slate-600",
  };

  return (
    <div
      className="relative flex flex-col justify-center overflow-hidden rounded-[7px] p-2"
      style={{
        background: current.gradient,
        boxShadow: "rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px",
      }}
    >
      <div className="flex items-start gap-1.5">
        <div className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full ring-1 ${current.toneClass}`}>
          <Icon size={16} strokeWidth={1.8} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[8px] tracking-[0.01em] text-slate-900" style={{ color: "#0f172a" }}>
            {label}
          </p>

          <div className="mt-1.5 flex items-end gap-1">
            <span
              className="tracking-[-0.04em] text-[17px] leading-none font-bold"
              style={{ color: current.numColor }}
            >
              {value}
            </span>
          </div>

          <p className={`mt-0.5 text-[7.5px] font-bold ${current.noteColor}`}>
            {change} current data
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   SIDEBAR PROGRESS BAR (Exact match to General Enquiries)
============================================================ */

function SidebarBar({
  label,
  value,
  percentageValue,
  color,
  icon: Icon,
  iconBg,
}: {
  label: string;
  value: number;
  percentageValue: number;
  color: string;
  icon?: ComponentType<{ size?: number; strokeWidth?: number }>;
  iconBg?: string;
}) {
  return (
    <div className="grid grid-cols-[100px_minmax(0,1fr)_60px] items-center gap-[6px]">
      <div className="flex min-w-0 items-center gap-[6px]">
        {Icon && (
          <span
            className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full"
            style={{ backgroundColor: iconBg ?? "#EEF2F6" }}
          >
            <Icon size={11} strokeWidth={2} />
          </span>
        )}
        <span className="truncate text-[10px] font-semibold text-[#334475]">
          {label}
        </span>
      </div>

      <div className="h-[6px] overflow-hidden rounded-full bg-[#E9EDF2]">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${Math.max(percentageValue, value > 0 ? 7 : 0)}%`,
            backgroundColor: color,
          }}
        />
      </div>

      <span className="whitespace-nowrap text-right text-[10px] font-semibold text-[#334475]">
        {value} ({percentageValue.toFixed(1)}%)
      </span>
    </div>
  );
}

/** What a new task of each category says until the office edits it. */
/** Small "Staff" / "Volunteer" tag next to an assignee's name. */
function AssigneeTypeBadge({ assignedTo }: { assignedTo: AdminTask["assignedTo"] }) {
  const label = assigneeTypeLabel(assignedTo);
  if (!label) return null;
  const volunteer = label === "Volunteer";
  return (
    <span
      className={`shrink-0 rounded-[3px] border px-[5px] py-[1px] text-[7.5px] font-bold uppercase tracking-wide ${
        volunteer ? "border-[#bfe3cc] bg-[#e8f6ed] text-[#147845]" : "border-[#c9d6ea] bg-[#eaf0f9] text-[#1E56A0]"
      }`}
    >
      {label}
    </span>
  );
}

/** Dropdown options for a task's assignee: staff (Moksha Sewa app) and volunteers (Volunteer app) in two groups. */
function AssigneeOptions({ assignees, exclude, detailed }: { assignees: TaskAssignee[]; exclude?: string; detailed?: boolean }) {
  const shown = assignees.filter((a) => a.userId !== exclude);
  const staff = shown.filter((a) => a.type !== "VOLUNTEER");
  const volunteers = shown.filter((a) => a.type === "VOLUNTEER");
  const label = (a: TaskAssignee) =>
    `${a.name}${a.employeeId ? ` · ${a.employeeId}` : ""}` +
    (detailed && (a.designation || a.department) ? ` (${[a.designation, a.department].filter(Boolean).join(", ")})` : "") +
    (a.type === "VOLUNTEER" && a.availability && a.availability !== "AVAILABLE" ? ` [${a.availability.toLowerCase()}]` : "") +
    ` — ${a.openTasks} open`;
  return (
    <>
      {staff.length > 0 && (
        <optgroup label="Staff (Moksha Sewa app)">
          {staff.map((a) => (
            <option key={a.userId} value={a.userId}>
              {label(a)}
            </option>
          ))}
        </optgroup>
      )}
      {volunteers.length > 0 && (
        <optgroup label="Volunteers (Volunteer app)">
          {volunteers.map((a) => (
            <option key={a.userId} value={a.userId}>
              {label(a)}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );
}

const KIND_DEFAULTS: Record<TaskKind, { title: string; description: string }> = {
  cremation: {
    title: "Cremation & Final Rites Assistance",
    description:
      "Coordinate with the family and local authority, perform the sacred antim sanskar with full dignity, and submit photographic evidence upon completion.",
  },
  logistics: {
    title: "Mortal Remains Transportation & Shifting",
    description: "Arrange the vehicle, move the body to the ghat safely, and share live location updates.",
  },
  document: {
    title: "Documentation & NOC Verification",
    description: "Collect and verify the required documents and clearances, and upload their photos.",
  },
  family: {
    title: "Family Assistance & Coordination",
    description: "Stay in touch with the family, guide them through each step, and note anything they need.",
  },
  checklist: {
    title: "Samagri & Arrangements Checklist",
    description: "Check that wood, samagri and all arrangements are ready, and tick them off in the app.",
  },
  completion: {
    title: "Follow-up & Completion",
    description: "Complete the final follow-up with the family and upload the closing documents.",
  },
  meeting: {
    title: "Coordination Meeting",
    description: "Attend the coordination meeting and share the outcome.",
  },
};

/** Ready-made instructions to pick from, besides each task type's own standard text. */
const INSTRUCTION_PRESETS = [
  { label: "Follow the standard procedure and upload proof", value: "Follow the standard procedure for this task and upload photo proof in the app." },
  { label: "Urgent — reach within 1 hour", value: "Urgent: reach the location within 1 hour and call the coordinator on arrival." },
  { label: "Keep the family informed", value: "Keep the family informed at every step and note anything they ask for." },
];

const isDefaultText = (value: string, field: "title" | "description") =>
  !value.trim() ||
  Object.values(KIND_DEFAULTS).some((d) => d[field] === value) ||
  (field === "description" && INSTRUCTION_PRESETS.some((p) => p.value === value));

const DUE_PRESETS = [
  { value: "2", label: "Within 2 hours" },
  { value: "6", label: "Within 6 hours" },
  { value: "12", label: "Within 12 hours" },
  { value: "24", label: "Within 24 hours" },
  { value: "48", label: "Within 2 days" },
  { value: "custom", label: "Pick a date & time…" },
];

const AGE_BUCKETS = ["Unknown", "Below 18 yrs", "18-30 yrs", "30-45 yrs", "45-60 yrs", "60-75 yrs", "75+ yrs"];

function ageToBucket(age?: number) {
  if (!age && age !== 0) return "Unknown";
  if (age < 18) return "Below 18 yrs";
  if (age < 30) return "18-30 yrs";
  if (age < 45) return "30-45 yrs";
  if (age < 60) return "45-60 yrs";
  if (age < 75) return "60-75 yrs";
  return "75+ yrs";
}

const HANDOVER_OPTIONS = ["Family", "Local Police Authority", "Hospital / Mortuary", "NGO / Partner"];

/** `datetime-local` value for "now + hours" in exact local time. */
function localIsoIn(hours: number) {
  const d = new Date(Date.now() + hours * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The case address is stored encrypted; with masking on, the admin screens receive it as "iv:tag:data". */
const looksEncrypted = (text: string) => /^[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+/.test(text);

/** Sent as the task's location to mean "the place on the case"; the server reads it from the case. */
const CASE_ADDRESS = "@case";

const CUSTOM_VALUE = "__custom__";
const FIELD_CLASS =
  "h-[28px] w-full min-w-0 rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none";

/**
 * A dropdown of ready-made choices that ends with an "Other" entry; only choosing that reveals a
 * box to type into. The value stays a plain string for the form.
 */
function SelectOrCustom({
  value,
  onChange,
  options,
  customLabel = "Other (type it)",
  placeholder = "-- Select --",
  multiline,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  customLabel?: string;
  placeholder?: string;
  multiline?: boolean;
}) {
  const [custom, setCustom] = useState(false);
  const isPreset = options.some((o) => o.value === value);
  const showCustom = !isPreset && (custom || value !== "");
  return (
    <div className="space-y-1">
      <select
        value={showCustom ? CUSTOM_VALUE : value}
        onChange={(e) => {
          if (e.target.value === CUSTOM_VALUE) {
            setCustom(true);
            onChange("");
          } else {
            setCustom(false);
            onChange(e.target.value);
          }
        }}
        className={FIELD_CLASS}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        <option value={CUSTOM_VALUE}>{customLabel}</option>
      </select>
      {showCustom &&
        (multiline ? (
          <textarea
            rows={3}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-[4px] border border-[#cbd5e1] bg-white p-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none resize-none"
          />
        ) : (
          <input type="text" value={value} onChange={(e) => onChange(e.target.value)} className={FIELD_CLASS} />
        ))}
    </div>
  );
}

/**
 * Shown in the Case dropdown only while no real approved case exists, so the form can still be
 * tried out. Nothing is stored for them: they never reach the server and disappear as soon as a
 * real approved case is there.
 */
const SAMPLE_CASES = [
  { id: "SAMPLE-1", family: "Anil Verma", city: "Noida", priority: "HIGH", address: "House 12, Sector 62", age: 71, gender: "Male" },
  { id: "SAMPLE-2", family: "Sita Devi", city: "Delhi", priority: "NORMAL", address: "Flat 4, Karol Bagh", age: 64, gender: "Female" },
  { id: "SAMPLE-3", family: "Ravi Kumar", city: "Varanasi", priority: "CRITICAL", address: "Lane 7, Assi Ghat Road", age: 58, gender: "Male" },
].map(
  (c) =>
    ({
      _id: c.id,
      caseId: c.id,
      requestId: c.id,
      status: "APPROVED",
      priority: c.priority,
      city: c.city,
      totalExpense: 0,
      documentCount: 0,
      createdAt: new Date().toISOString(),
      request: {
        requester: { name: c.family, phone: "", relation: "" },
        deceased: { name: "", age: c.age, gender: c.gender },
        location: { address: c.address, city: c.city, state: "", pincode: "" },
      },
    }) as unknown as CaseSummary
);

const isSampleCase = (caseNumber: string) => caseNumber.startsWith("SAMPLE-");

/** A case's priority becomes the task's: critical and high are urgent. */
const priorityFromCase = (p: string): TaskPriority => (p === "CRITICAL" || p === "HIGH" ? "high" : p === "LOW" ? "low" : "medium");

/** Case statuses a task can be dispatched on. Mirrors the backend rule. */
const TASKABLE_CASE_STATUSES = [
  "NEW",
  "UNDER_VERIFICATION",
  "APPROVED",
  "VOLUNTEER_ASSIGNED",
  "TRANSPORT_ARRANGED",
  "CREMATION_IN_PROGRESS",
  "CREMATION_COMPLETED",
  "DOCS_UPLOADED",
];

/** Resolves the accurate completion timestamp for a completed/submitted task */
const getCompletedTimestamp = (t: AdminTask): number | undefined => {
  if (t.progress?.submittedAt) return t.progress.submittedAt;
  if (Array.isArray(t.progress?.completedAt)) {
    const valid = t.progress.completedAt.filter((v): v is number => typeof v === "number" && v > 0);
    if (valid.length > 0) return valid[valid.length - 1];
  }
  if (t.updatedAt) {
    const ms = new Date(t.updatedAt).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  return undefined;
};

/**
 * Sorts tasks so that newly submitted / completed tasks show up at the very top,
 * followed by newly assigned/updated tasks (most recent activity first).
 */
const getTaskSortTimestamp = (t: AdminTask): number => {
  // If submitted or completed, prioritize the submission time
  if (t.progress?.submittedAt) return t.progress.submittedAt;
  if (t.status === "completed") {
    const done = getCompletedTimestamp(t);
    if (done) return done;
  }
  // Otherwise prioritize latest update / assignment
  if (t.updatedAt) {
    const ms = new Date(t.updatedAt).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  if (t.assignedAt) return t.assignedAt;
  if (t.createdAt) {
    const ms = new Date(t.createdAt).getTime();
    if (!Number.isNaN(ms)) return ms;
  }
  return t.dueAt || 0;
};

/* ============================================================
   MAIN COMPONENT
============================================================ */

export default function MobileTasksPage() {
  const [tasks, setTasks] = useState<AdminTask[]>([]);
  const [assignees, setAssignees] = useState<TaskAssignee[]>([]);
  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters State
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [priorityFilter, setPriorityFilter] = useState<string>("");
  /** "" = everyone, "Staff" or "Volunteer". */
  const [assigneeTypeFilter, setAssigneeTypeFilter] = useState<string>("");
  const [dateRangeFilter, setDateRangeFilter] = useState<DateRangeFilter>("ALL");

  // Pagination State
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  // Modals State
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignError, setAssignError] = useState("");
  const [assignSuccess, setAssignSuccess] = useState("");

  const [selectedTask, setSelectedTask] = useState<AdminTask | null>(null);
  const [reviewRemark, setReviewRemark] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");

  // Delete Task State
  const [taskToDelete, setTaskToDelete] = useState<AdminTask | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Assign Form Fields
  const [formSewaId, setFormSewaId] = useState("");
  const [formTitle, setFormTitle] = useState("Cremation & Final Rites Assistance");
  const [formAssignedTo, setFormAssignedTo] = useState("");
  const [formKind, setFormKind] = useState<TaskKind>("cremation");
  const [formPriority, setFormPriority] = useState<TaskPriority>("high");
  const [formLocation, setFormLocation] = useState("");
  const [formDueAt, setFormDueAt] = useState("");
  const [formDescription, setFormDescription] = useState(KIND_DEFAULTS.cremation.description);
  const [dueChoice, setDueChoice] = useState("24");
  const [formBodyId, setFormBodyId] = useState("");
  const [formCaseId, setFormCaseId] = useState("");
  const [formGender, setFormGender] = useState("Unknown");
  const [formApproxAge, setFormApproxAge] = useState("Unknown");
  const [formHandoverBy, setFormHandoverBy] = useState("Local Police Authority");

  // Load Tasks
  const loadTasks = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await tasksApi.list({ limit: 100 });
      setTasks(res.tasks || []);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not load tasks from server.");
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  // Load the staff a task can go to and the cases it can be linked to. The two are independent: if
  // one fails (no permission, older backend) the other still fills, and the form says what failed.
  const [lookupError, setLookupError] = useState("");
  const [casesLoaded, setCasesLoaded] = useState(false);
  useEffect(() => {
    const why = (what: string, err: unknown) =>
      `Could not load ${what}${err instanceof ApiRequestError ? `: ${err.message}` : " from the server."}`;

    Promise.allSettled([tasksApi.assignees(), casesApi.list()]).then(([staffRes, casesRes]) => {
      const problems: string[] = [];

      if (staffRes.status === "fulfilled") setAssignees(staffRes.value || []);
      else problems.push(why("staff and volunteers", staffRes.reason));

      let openCases: CaseSummary[] = [];
      if (casesRes.status === "fulfilled") {
        // Closed, cancelled and rejected cases take no field work.
        openCases = (casesRes.value || []).filter((c) => !["CANCELLED", "REJECTED", "CLOSED"].includes(c.status));
        setCases(openCases);
        setCasesLoaded(true);
      } else {
        problems.push(why("cases", casesRes.reason));
      }
      setLookupError(problems.join(" "));

      // Coming from a case page ("+ Assign Task"): open the form with that case already chosen.
      const fromCase = new URLSearchParams(window.location.search).get("case");
      if (fromCase && openCases.some((c) => c.caseId === fromCase && TASKABLE_CASE_STATUSES.includes(c.status))) {
        handleOpenAssignModal();
        handleCaseSelect(fromCase, openCases);
      }
    });
  }, []);

  // Places tasks were sent to before, most used first, for the Location dropdown.
  const recentLocations = useMemo(() => {
    const count = new Map<string, number>();
    tasks.forEach((t) => t.location && count.set(t.location, (count.get(t.location) ?? 0) + 1));
    return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([l]) => l);
  }, [tasks]);

  // Real approved cases win; the samples only stand in while there are none.
  const usingSamples = casesLoaded && cases.length === 0;
  const caseOptions = usingSamples ? SAMPLE_CASES : cases;

  // Picking a case fills the fields the case already knows, so they cannot drift from it.
  function handleCaseSelect(caseNumber: string, list: CaseSummary[] = [...cases, ...SAMPLE_CASES]) {
    setFormCaseId(caseNumber);
    const picked = list.find((c) => c.caseId === caseNumber);
    if (!picked) return;
    setFormSewaId(picked.caseId);
    setFormBodyId(`BODY-${picked.caseId}`);
    setFormPriority(priorityFromCase(picked.priority));
    setFormHandoverBy("Family");
    const req = picked.request;
    if (req) {
      const place = [req.location?.address, req.location?.area, req.location?.city]
        .filter(Boolean)
        .join(", ");
      if (place) setFormLocation(CASE_ADDRESS);
      setFormGender(req.deceased?.gender || "Unknown");
      setFormApproxAge(ageToBucket(req.deceased?.age));
    }
  }

  // Changing the category swaps the title and instructions, unless the office already wrote its own.
  const handleKindChange = (kind: TaskKind) => {
    setFormKind(kind);
    if (isDefaultText(formTitle, "title")) setFormTitle(KIND_DEFAULTS[kind].title);
    if (isDefaultText(formDescription, "description")) setFormDescription(KIND_DEFAULTS[kind].description);
  };

  // Counts
  const totalTasks = tasks.length;

  const pendingCount = useMemo(
    () => tasks.filter((t) => t.status === "pending").length,
    [tasks]
  );
  const progressCount = useMemo(
    () => tasks.filter((t) => t.status === "in_progress").length,
    [tasks]
  );
  const completedCount = useMemo(
    () => tasks.filter((t) => t.status === "completed").length,
    [tasks]
  );
  const overdueCount = useMemo(
    () => tasks.filter((t) => t.status === "overdue" || t.status === "declined").length,
    [tasks]
  );

  // Filtered Tasks
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();

    return tasks
      .filter((t) => {
        if (!statusFilter) return true;
        if (statusFilter === "overdue") return t.status === "overdue" || t.status === "declined";
        return t.status === statusFilter;
      })
      .filter((t) => {
        if (!categoryFilter) return true;
        return t.kind === categoryFilter;
      })
      .filter((t) => {
        if (!priorityFilter) return true;
        return t.priority === priorityFilter;
      })
      .filter((t) => !assigneeTypeFilter || assigneeTypeLabel(t.assignedTo) === assigneeTypeFilter)
      .filter((t) => matchesDateRange(t.dueAt, dateRangeFilter))
      .filter((t) => {
        if (!q) return true;
        const assignedName = typeof t.assignedTo === "object" ? t.assignedTo?.name : "";
        const assignedPhone = typeof t.assignedTo === "object" ? t.assignedTo?.phone : "";
        return [
          t.taskNo,
          t.taskId,
          t.id,
          t._id,
          t.sewaId,
          t.title,
          t.description,
          t.location,
          t.bodyDetails?.bodyId,
          assignedName,
          assignedPhone,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => getTaskSortTimestamp(b) - getTaskSortTimestamp(a));
  }, [tasks, search, statusFilter, categoryFilter, priorityFilter, assigneeTypeFilter, dateRangeFilter]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(visible.length / perPage));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, visible.length);
  const pageRows = visible.slice(startIndex, endIndex);

  // Category Stats for Sidebar
  const categoryStats = useMemo(() => {
    const counts: Record<string, number> = {};
    tasks.forEach((t) => {
      const k = t.kind || "cremation";
      counts[k] = (counts[k] || 0) + 1;
    });

    return Object.entries(counts)
      .map(([kind, count]) => ({
        label: KIND_META[kind as TaskKind]?.label || kind,
        value: count,
        percentage: percentage(count, totalTasks),
      }))
      .sort((a, b) => b.value - a.value);
  }, [tasks, totalTasks]);

  // Reset Filters
  function resetFilters() {
    setSearch("");
    setStatusFilter("");
    setCategoryFilter("");
    setPriorityFilter("");
    setAssigneeTypeFilter("");
    setDateRangeFilter("ALL");
    setPage(1);
  }

  // Open Assign Modal with Prefilled Data
  function handleOpenAssignModal() {
    setFormAssignedTo("");
    setFormCaseId("");
    setFormSewaId("");
    setFormBodyId("");
    setFormLocation("");
    setDueChoice("24");
    setFormDueAt(localIsoIn(24));
    setFormKind("cremation");
    setFormTitle(KIND_DEFAULTS.cremation.title);
    setFormDescription(KIND_DEFAULTS.cremation.description);
    setFormPriority("medium");
    setFormGender("Unknown");
    setFormApproxAge("Unknown");
    setFormHandoverBy("Family");
    setAssignError("");
    setAssignSuccess("");
    setIsAssignModalOpen(true);
  }

  // Submit Handler: Create Task
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssignError("");

    if (!formAssignedTo) {
      setAssignError("Please select the staff member or volunteer to assign this task to.");
      return;
    }
    if (!formCaseId.trim()) {
      setAssignError("Please select the Case this task belongs to — Family Support on the mobile app works per case.");
      return;
    }
    if (isSampleCase(formCaseId)) {
      setAssignError(
        "That is a sample case, shown only because no approved case exists yet. Convert a request into a case and approve it first, then assign the task."
      );
      return;
    }
    if (!formSewaId.trim()) {
      setAssignError("Sewa ID is required.");
      return;
    }
    if (!formTitle.trim()) {
      setAssignError("Task Title is required.");
      return;
    }
    if (!formLocation.trim()) {
      setAssignError("Task Location is required.");
      return;
    }
    if (!formDueAt) {
      setAssignError("Due Date & Time is required.");
      return;
    }
    if (!formBodyId.trim()) {
      setAssignError("Body ID is required.");
      return;
    }

    const epochDue =
      dueChoice !== "custom"
        ? Date.now() + Number(dueChoice) * 60 * 60 * 1000
        : new Date(formDueAt).getTime();
    if (isNaN(epochDue)) {
      setAssignError("Invalid Due Date.");
      return;
    }

    const payload: CreateTaskInput = {
      sewaId: formSewaId.trim(),
      caseId: formCaseId.trim(),
      assignedTo: formAssignedTo,
      title: formTitle.trim(),
      description: formDescription.trim(),
      location: formLocation.trim(),
      kind: formKind,
      priority: formPriority,
      dueAt: epochDue,
      bodyDetails: {
        bodyId: formBodyId.trim(),
        gender: formGender.trim() || "Unknown",
        approxAge: formApproxAge.trim() || "Unknown",
        handoverBy: formHandoverBy.trim() || "Local Authority",
      },
      assignedBy: {
        name: "Operations Central Office",
        team: "Operations Team",
      },
    };

    setAssignLoading(true);
    try {
      await tasksApi.create(payload);
      setAssignSuccess("Task successfully assigned & dispatched to mobile app!");
      setTimeout(() => {
        setIsAssignModalOpen(false);
        loadTasks();
      }, 900);
    } catch (err: any) {
      setAssignError(err?.message || "Failed to assign task. Please verify backend connection.");
    } finally {
      setAssignLoading(false);
    }
  };

  // After an action, re-read the list so the open task keeps its assignee and proof, then keep it selected.
  const reloadAndSelect = async (id: string, fallback: AdminTask) => {
    try {
      const res = await tasksApi.list({ limit: 100 });
      setTasks(res.tasks || []);
      setSelectedTask((res.tasks || []).find((t) => t.id === id) ?? fallback);
    } catch {
      setSelectedTask(fallback);
    }
  };

  // Reassign (staff declined, unavailable, or the office wants someone else)
  const [reassignTo, setReassignTo] = useState("");
  const [reassignReason, setReassignReason] = useState("");
  const handleReassign = async () => {
    if (!selectedTask) return;
    if (!reassignTo) {
      setReviewError("Select the staff member or volunteer to hand this task to.");
      return;
    }
    setReviewLoading(true);
    setReviewError("");
    try {
      const updated = await tasksApi.reassign(selectedTask.id, reassignTo, reassignReason.trim() || undefined);
      setReassignTo("");
      setReassignReason("");
      await reloadAndSelect(updated.id, updated);
    } catch (err: any) {
      setReviewError(err?.message || "Failed to reassign task.");
    } finally {
      setReviewLoading(false);
    }
  };

  // Review Actions
  const handleApprove = async () => {
    if (!selectedTask) return;
    setReviewLoading(true);
    setReviewError("");
    try {
      const updated = await tasksApi.approve(selectedTask.id, reviewRemark.trim() || undefined);
      setReviewRemark("");
      await reloadAndSelect(updated.id, updated);
    } catch (err: any) {
      setReviewError(err?.message || "Failed to approve task.");
    } finally {
      setReviewLoading(false);
    }
  };

  const handleRequestChanges = async () => {
    if (!selectedTask) return;
    if (!reviewRemark.trim()) {
      setReviewError("Please enter remarks explaining what changes the staff member needs to make.");
      return;
    }
    setReviewLoading(true);
    setReviewError("");
    try {
      const updated = await tasksApi.requestChanges(selectedTask.id, reviewRemark.trim());
      setReviewRemark("");
      await reloadAndSelect(updated.id, updated);
    } catch (err: any) {
      setReviewError(err?.message || "Failed to request changes.");
    } finally {
      setReviewLoading(false);
    }
  };

  const confirmDeleteTask = async () => {
    if (!taskToDelete) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      const id = taskToDelete.id || taskToDelete._id || taskToDelete.taskId;
      await tasksApi.delete(id);
      setTasks((prev) => prev.filter((t) => (t.id || t._id || t.taskId) !== id));
      if (selectedTask && (selectedTask.id === id || selectedTask._id === id || selectedTask.taskId === id)) {
        setSelectedTask(null);
      }
      setTaskToDelete(null);
    } catch (err: any) {
      setDeleteError(err?.message || "Failed to delete task. Please try again.");
    } finally {
      setDeleteLoading(false);
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    if (!tasks.length) return;
    const headers = ["Task ID", "Sewa ID", "Title", "Category", "Priority", "Assigned To", "Assignee Type", "Body ID", "Location", "Status", "Due Date"];
    const rows = tasks.map((t) => [
      t.taskNo || t.taskId || t.id,
      t.caseNumber || "",
      `"${t.title.replace(/"/g, '""')}"`,
      t.kind,
      t.priority,
      typeof t.assignedTo === "object" && t.assignedTo ? `"${t.assignedTo.name || ""}"` : "",
      assigneeTypeLabel(t.assignedTo),
      t.bodyDetails?.bodyId || "",
      `"${t.location.replace(/"/g, '""')}"`,
      t.status,
      t.dueAt ? new Date(t.dueAt).toISOString() : "",
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Field_Tasks_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={`${typography.pages} w-full min-w-0 bg-[#fffefb] text-[#182238] px-[18px] pb-[15px] pt-[14px]`}>
      {/* ======================================================
          HEADER (Exact match to General Enquiries)
      ====================================================== */}
      <div className="flex flex-col gap-[12px] lg:flex-row lg:items-start lg:justify-between lg:gap-[20px]">
        <div className="min-w-0">
          <h1 className="text-[20px] font-semibold leading-[25px] tracking-[-0.35px] text-[#293681]">
            Field Tasks (Mobile)
          </h1>
          <p className="mt-[2px] text-[10px] font-semibold leading-[16px] text-slate-500">
            Dispatch urgent tasks to field staff and volunteers on their mobile apps, monitor field execution live, and review submitted cremation proof.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-[8px] pt-[2px] sm:gap-[12px] lg:shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex h-[36px] items-center gap-[8px] rounded-[5px] border border-[#E0E5EB] bg-white px-[15px] text-[10px] font-semibold text-[#172762] hover:bg-slate-50 transition"
          >
            <Download size={14} />
            Export
          </button>

          <button
            type="button"
            onClick={() => loadTasks()}
            className="flex h-[36px] items-center gap-[8px] rounded-[5px] border border-[#E0E5EB] bg-white px-[15px] text-[10px] font-semibold text-[#172762] hover:bg-slate-50 transition"
          >
            <RefreshCcw size={14} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            onClick={handleOpenAssignModal}
            className="flex h-[36px] items-center gap-[8px] rounded-[5px] bg-[#293681] px-[17px] text-[10px] font-semibold text-white shadow-[0_2px_5px_rgba(41,54,129,0.2)] hover:bg-[#1f2a68] transition"
          >
            <Plus size={15} />
            Assign New Task
          </button>
        </div>
      </div>

      {/* ERROR BANNER */}
      {error && (
        <div className="mt-[10px] rounded-[6px] border border-red-200 bg-red-50 px-[11px] py-[8px] text-[10px] font-semibold text-red-700">
          {error}
        </div>
      )}

      {/* ======================================================
          MAIN GRID: [LEFT TABLE & STATS (1fr)] [RIGHT SIDEBAR (255px)]
      ====================================================== */}
      <div className="mt-[22px] grid min-w-0 grid-cols-1 gap-[16px] xl:grid-cols-[minmax(0,1fr)_255px]">
        {/* ====================================================
            LEFT SECTION
        ==================================================== */}
        <main className="min-w-0 flex-1 overflow-hidden">
          {/* STAT CARDS ROW (Exact match to General Enquiries) */}
          <div className="grid grid-cols-2 gap-[10px] sm:grid-cols-3 lg:grid-cols-5">
            <StatCard
              label="TOTAL TASKS"
              value={totalTasks}
              change="Live"
              icon={Flame}
            />

            <StatCard
              label="PENDING"
              value={pendingCount}
              change={`${percentage(pendingCount, totalTasks).toFixed(1)}%`}
              icon={Hourglass}
            />

            <StatCard
              label="IN PROGRESS"
              value={progressCount}
              change={`${percentage(progressCount, totalTasks).toFixed(1)}%`}
              icon={Truck}
            />

            <StatCard
              label="COMPLETED"
              value={completedCount}
              change={`${percentage(completedCount, totalTasks).toFixed(1)}%`}
              icon={CheckCircle2}
            />

            <StatCard
              label="OVERDUE / DECLINED"
              value={overdueCount}
              change={`${percentage(overdueCount, totalTasks).toFixed(1)}%`}
              negative
              icon={CircleX}
            />
          </div>

          {/* SEARCH & FILTERS STRIP (Horizontal overflow scroll enabled so content never cuts off) */}
          <div className="mt-[14px] w-full min-w-0 rounded-[7px] border border-[#E0E5EB] bg-white p-[8px]">
            <div className="flex flex-wrap items-center gap-[8px]">
              {/* STATUS FILTER PILLS (scroll sideways on a narrow screen) */}
              <div className="flex max-w-full items-center gap-[4px] overflow-x-auto">
                {[
                  { key: "", label: "All Status" },
                  { key: "pending", label: "Pending" },
                  { key: "in_progress", label: "In Progress" },
                  { key: "completed", label: "Completed" },
                  { key: "overdue", label: "Overdue" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.key);
                      setPage(1);
                    }}
                    className={`flex h-[30px] shrink-0 items-center rounded-[5px] px-[10px] text-[9px] font-bold uppercase tracking-wider transition ${statusFilter === tab.key
                      ? "bg-[#293681] text-white"
                      : "bg-[#F1F3F6] text-[#475A83] hover:bg-[#E5E9F0]"
                      }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* CATEGORY SELECT */}
              <div className="relative shrink-0">
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-[30px] appearance-none rounded-[6px] border border-[#e3e4e0] bg-white pl-[10px] pr-[26px] text-[8.5px] font-semibold text-[#374156] outline-none transition-colors hover:border-[#d2c9b3] focus:border-[#c39a43]"
                >
                  <option value="">All Categories</option>
                  <option value="cremation">Cremation</option>
                  <option value="logistics">Logistics</option>
                  <option value="document">Documents</option>
                  <option value="family">Family Support</option>
                  <option value="checklist">Checklist</option>
                  <option value="completion">Completion</option>
                  <option value="meeting">Meeting</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-[8px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
              </div>

              {/* PRIORITY SELECT */}
              <div className="relative shrink-0">
                <select
                  value={priorityFilter}
                  onChange={(e) => {
                    setPriorityFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-[30px] appearance-none rounded-[6px] border border-[#e3e4e0] bg-white pl-[10px] pr-[26px] text-[8.5px] font-semibold text-[#374156] outline-none transition-colors hover:border-[#d2c9b3] focus:border-[#c39a43]"
                >
                  <option value="">All Priorities</option>
                  <option value="high">High (Urgent)</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-[8px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
              </div>

              {/* ASSIGNED TO (STAFF / VOLUNTEER) SELECT */}
              <div className="relative shrink-0">
                <select
                  value={assigneeTypeFilter}
                  onChange={(e) => {
                    setAssigneeTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-[30px] appearance-none rounded-[6px] border border-[#e3e4e0] bg-white pl-[10px] pr-[26px] text-[8.5px] font-semibold text-[#374156] outline-none transition-colors hover:border-[#d2c9b3] focus:border-[#c39a43]"
                >
                  <option value="">Staff &amp; Volunteers</option>
                  <option value="Staff">Staff only</option>
                  <option value="Volunteer">Volunteers only</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-[8px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
              </div>

              {/* DATE RANGE SELECT */}
              <div className="relative shrink-0">
                <select
                  value={dateRangeFilter}
                  onChange={(e) => {
                    setDateRangeFilter(e.target.value as DateRangeFilter);
                    setPage(1);
                  }}
                  className="h-[30px] appearance-none rounded-[6px] border border-[#e3e4e0] bg-white pl-[10px] pr-[26px] text-[8.5px] font-semibold text-[#374156] outline-none transition-colors hover:border-[#d2c9b3] focus:border-[#c39a43]"
                >
                  <option value="ALL">Select Date</option>
                  <option value="TODAY">Today</option>
                  <option value="LAST_7_DAYS">Last 7 Days</option>
                  <option value="LAST_30_DAYS">Last 30 Days</option>
                  <option value="THIS_MONTH">This Month</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-[8px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
              </div>

              {/* SEARCH INPUT */}
              <div className="relative w-full min-w-[160px] sm:w-[190px] sm:shrink-0">
                <Search className="pointer-events-none absolute left-[9px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
                <input
                  type="text"
                  placeholder="Search tasks, sewa ID, body..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="h-[30px] w-full rounded-[6px] border border-[#e3e4e0] bg-white pl-[26px] pr-[10px] text-[8.5px] font-semibold text-[#374156] outline-none focus:border-[#c39a43]"
                />
              </div>

              {/* RESET BUTTON */}
              <button
                type="button"
                onClick={resetFilters}
                className="flex h-[30px] shrink-0 items-center justify-center gap-[5px] rounded-[6px] border border-[#E0E5EB] bg-white px-[10px] text-[9px] font-semibold text-[#1C306A] hover:bg-slate-50 transition"
              >
                <RefreshCcw size={11} />
                Reset
              </button>
            </div>
          </div>

          {/* ==================================================
              TASKS TABLE (Exact match to General Enquiries)
          ================================================== */}
          <div
            className="mt-[11px] w-full min-w-0 overflow-x-auto rounded-[6px] border border-[#E2E6EB] bg-white"
            style={{
              boxShadow: "rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px",
            }}
          >
            <table className="w-full min-w-[1400px] table-fixed border-collapse">
              <colgroup>
                <col style={{ width: "170px" }} />
                <col style={{ width: "320px" }} />
                <col style={{ width: "130px" }} />
                <col style={{ width: "220px" }} />
                <col style={{ width: "190px" }} />
                <col style={{ width: "110px" }} />
                <col style={{ width: "180px" }} />
                <col style={{ width: "80px" }} />
              </colgroup>

              <thead>
                <tr className="h-[38px] border-b border-[#e8e5df] bg-[#233D4D] text-left text-white whitespace-nowrap">
                  <th className="px-[12px] text-[8.5px] font-bold uppercase tracking-wider text-white">
                    TASK ID / SEWA
                  </th>
                  <th className="px-[12px] text-[8.5px] font-bold uppercase tracking-wider text-white">
                    TASK TITLE &amp; LOCATION
                  </th>
                  <th className="px-[12px] text-[8.5px] font-bold uppercase tracking-wider text-white">
                    CATEGORY
                  </th>
                  <th className="px-[12px] text-[8.5px] font-bold uppercase tracking-wider text-white">
                    ASSIGNED TO
                  </th>
                  <th className="px-[12px] text-[8.5px] font-bold uppercase tracking-wider text-white">
                    BODY DETAILS
                  </th>
                  <th className="px-[12px] text-[8.5px] font-bold uppercase tracking-wider text-white">
                    STATUS
                  </th>
                  <th className="px-[12px] text-[8.5px] font-bold uppercase tracking-wider text-white whitespace-nowrap">
                    DUE / COMPLETED AT
                  </th>
                  <th className="px-[8px] text-[8.5px] font-bold uppercase tracking-wider text-white text-center">
                    ACTIONS
                  </th>
                </tr>
              </thead>

              <tbody>
                {/* LOADING SKELETON */}
                {loading &&
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={`loading-${idx}`} className="h-[52px] border-t border-[#E9ECF0]">
                      <td colSpan={8} className="px-[12px]">
                        <div className="h-[10px] w-full animate-pulse rounded bg-[#F1F3F5]" />
                      </td>
                    </tr>
                  ))}

                {/* TABLE ROWS */}
                {!loading &&
                  pageRows.map((t) => {
                    const statusMeta = getStatusStyle(t.status);
                    const kindMeta = KIND_META[t.kind] || {
                      label: t.kind,
                      icon: Flame,
                      bg: "#F4F5F7",
                      color: "#54657E",
                      border: "#E2E5E9",
                    };
                    const KindIcon = kindMeta.icon;
                    const assignedUser = typeof t.assignedTo === "object" ? t.assignedTo : null;

                    return (
                      <tr
                        key={t.id || t._id}
                        onClick={() => {
                          setSelectedTask(t);
                          setReviewError("");
                          setReviewRemark("");
                        }}
                        className="h-[44px] cursor-pointer border-b border-[#f0f0ec] bg-white hover:bg-slate-50 transition whitespace-nowrap"
                      >
                        {/* ID & SEWA (Single Row, No Overlap) */}
                        <td className="px-[12px] align-middle whitespace-nowrap">
                          <div className="flex flex-col items-start gap-[3px]">
                            <span className="font-mono text-[9.5px] font-bold text-[#14234C]" title={t.taskNo || t.taskId || t.id}>
                              {t.taskNo || t.taskId || t.id}
                            </span>
                            {t.caseNumber && (
                              <span
                                className="rounded bg-slate-100 px-1.5 py-0.5 text-[8px] font-semibold text-slate-600 border border-slate-200"
                                title={`Sewa / Case: ${t.caseNumber}`}
                              >
                                {t.caseNumber}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* TITLE & LOCATION (Single Row) */}
                        <td className="px-[12px] align-middle whitespace-nowrap overflow-hidden max-w-0">
                          <div className="flex items-center gap-2 w-full min-w-0 overflow-hidden">
                            <span className="text-[9.5px] font-bold text-[#182342] shrink-0" title={t.title}>
                              {t.title}
                            </span>
                            {t.location && (
                              <span className="text-[8px] font-medium text-slate-500 truncate min-w-0" title={t.location}>
                                · {t.location}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* CATEGORY (Single Row) */}
                        <td className="px-[12px] align-middle whitespace-nowrap overflow-hidden">
                          <span
                            className="inline-flex items-center gap-[5px] rounded-[4px] px-[8px] py-[3px] text-[8.5px] font-bold uppercase tracking-wide shrink-0 whitespace-nowrap"
                            style={{
                              backgroundColor: kindMeta.bg,
                              color: kindMeta.color,
                              border: `1px solid ${kindMeta.border}`,
                            }}
                          >
                            <KindIcon size={11} />
                            {kindMeta.label}
                          </span>
                        </td>

                        {/* ASSIGNED TO: name + Staff / Volunteer tag, phone below — kept inside the column */}
                        <td className="px-[12px] align-middle whitespace-nowrap overflow-hidden">
                          <div className="flex min-w-0 flex-col items-start gap-[2px]">
                            <div className="flex w-full min-w-0 items-center gap-1.5">
                              <span className="min-w-0 truncate text-[9.5px] font-bold text-[#182342]" title={assignedUser?.name || "Unassigned"}>
                                {assignedUser?.name || "Unassigned"}
                              </span>
                              <AssigneeTypeBadge assignedTo={t.assignedTo} />
                            </div>
                            {assignedUser?.phone && (
                              <span className="max-w-full truncate text-[8px] font-medium text-slate-500">{assignedUser.phone}</span>
                            )}
                          </div>
                        </td>

                        {/* BODY DETAILS (Single Row) */}
                        <td className="px-[12px] align-middle whitespace-nowrap">
                          <div className="flex flex-col items-start gap-[2px]">
                            <span className="text-[9px] font-bold text-[#182342]">
                              {t.bodyDetails?.bodyId || "—"}
                            </span>
                            {(t.bodyDetails?.gender || t.bodyDetails?.approxAge) && (
                              <span
                                className="text-[8px] text-slate-500"
                                title={[t.bodyDetails?.gender, t.bodyDetails?.approxAge].filter(Boolean).join(" · ")}
                              >
                                ({[t.bodyDetails?.gender, t.bodyDetails?.approxAge].filter(Boolean).join(" · ")})
                              </span>
                            )}
                          </div>
                        </td>

                        {/* STATUS (Single Row) */}
                        <td className="px-[12px] align-middle whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-[5px] rounded-full px-[8px] py-[2px] text-[8px] font-bold uppercase tracking-wider ${statusMeta.bg}`}
                          >
                            <span className={`h-[5px] w-[5px] rounded-full ${statusMeta.dot}`} />
                            {statusMeta.label}
                          </span>
                        </td>

                        {/* DUE / COMPLETED AT (Single Row) */}
                        <td className="px-[12px] align-middle whitespace-nowrap">
                          {t.status === "completed" ? (
                            <span className="text-[8px] font-semibold text-emerald-700" title="Completed time">
                              ✓ {formatDateTime(getCompletedTimestamp(t) || t.dueAt || Date.now())}
                            </span>
                          ) : (
                            <span className="text-[8px] font-semibold text-slate-700">
                              {t.dueAt ? formatDateTime(t.dueAt) : "—"}
                            </span>
                          )}
                        </td>

                        {/* ACTIONS */}
                        <td className="px-[8px] align-middle text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedTask(t);
                                setReviewError("");
                                setReviewRemark("");
                              }}
                              title="Review Proof / Details"
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[5px] border border-[#E2E6EB] bg-white text-[#273D78] hover:bg-[#F7F9FB] transition"
                            >
                              <Eye size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteError("");
                                setTaskToDelete(t);
                              }}
                              title="Delete Task"
                              className="inline-flex h-[26px] w-[26px] items-center justify-center rounded-[5px] border border-red-200 bg-white text-red-600 hover:bg-red-50 hover:border-red-300 transition"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}

                {!loading && pageRows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="h-[140px] text-center text-xs font-semibold text-[#667085]">
                      No tasks found matching the criteria. Click &quot;+ Assign New Task&quot; above to dispatch.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* PAGINATION (Exact match to General Enquiries) */}
            <div className="flex h-[45px] items-center justify-between gap-[10px] border-t border-[#E6E9ED] px-[16px]">
              <p className="whitespace-nowrap text-[9px] font-semibold text-[#475A83]">
                {visible.length > 0
                  ? `Showing ${startIndex + 1} to ${endIndex} of ${visible.length} tasks`
                  : "Showing 0 tasks"}
              </p>

              <div className="flex items-center gap-[5px]">
                <button
                  type="button"
                  disabled={safePage === 1}
                  onClick={() => setPage(Math.max(1, safePage - 1))}
                  className="flex h-[26px] w-[26px] items-center justify-center rounded-[4px] border border-[#E3E7ED] bg-white text-[#3B4D78] disabled:opacity-40"
                >
                  <ChevronLeft size={12} />
                </button>

                <span className="flex h-[26px] min-w-[26px] items-center justify-center rounded-[4px] bg-[#293681] px-[8px] text-[9.5px] font-bold text-white">
                  {safePage}
                </span>

                <button
                  type="button"
                  disabled={safePage === totalPages}
                  onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                  className="flex h-[26px] w-[26px] items-center justify-center rounded-[4px] border border-[#E3E7ED] bg-white text-[#3B4D78] disabled:opacity-40"
                >
                  <ChevronRight size={12} />
                </button>
              </div>

              <div className="relative">
                <select
                  value={perPage}
                  onChange={(e) => {
                    setPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-[26px] w-[94px] appearance-none rounded-[4px] border border-[#E3E3ED] bg-white px-[8px] pr-[22px] text-[9px] font-semibold text-[#536180] outline-none"
                >
                  <option value={10}>10 per page</option>
                  <option value={20}>20 per page</option>
                  <option value={50}>50 per page</option>
                </select>
                <ChevronDown size={9} className="pointer-events-none absolute right-[8px] top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>
        </main>

        {/* ====================================================
            RIGHT SIDEBAR (Exact match to General Enquiries)
        ==================================================== */}
        <aside className="grid min-w-0 grid-cols-1 content-start gap-[13px] sm:grid-cols-2 xl:w-[255px] xl:grid-cols-1">
          {/* 1. TASK SUMMARY DONUT */}
          <div
            className="overflow-hidden rounded-[7px] border border-[#e1e5ec] bg-white"
            style={{ boxShadow: "rgba(0, 0, 0, 0.05) 0px 0px 0px 1px" }}
          >
            <div className="flex h-[32px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-[#f0f3f6] px-3 backdrop-blur-sm">
              <h2 className="text-[11.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
                Task Summary
              </h2>
            </div>

            <div className="px-[12px] pb-[14px] pt-[12px]">
              <div className="flex items-center gap-[10px]">
                {/* Conic Donut */}
                <div
                  className="flex h-[90px] w-[90px] shrink-0 items-center justify-center rounded-full"
                  style={{
                    background:
                      totalTasks > 0
                        ? `conic-gradient(
                            #F49B16 0% ${percentage(pendingCount, totalTasks)}%,
                            #3379DE ${percentage(pendingCount, totalTasks)}% ${percentage(pendingCount + progressCount, totalTasks)}%,
                            #2CA25F ${percentage(pendingCount + progressCount, totalTasks)}% ${percentage(pendingCount + progressCount + completedCount, totalTasks)}%,
                            #E4463E ${percentage(pendingCount + progressCount + completedCount, totalTasks)}% 100%
                          )`
                        : "#EDF0F3",
                  }}
                >
                  <div className="flex h-[56px] w-[56px] flex-col items-center justify-center rounded-full bg-white">
                    <span className="text-[13px] font-bold leading-none text-[#141414]">{totalTasks}</span>
                    <span className="mt-[2px] text-[8.5px] font-semibold uppercase tracking-wide text-[#44537B]">
                      Total
                    </span>
                  </div>
                </div>

                {/* Legend List */}
                <div className="min-w-0 flex-1 space-y-[6px]">
                  {[
                    { label: "Pending", value: pendingCount, color: "#F49B16" },
                    { label: "In Progress", value: progressCount, color: "#3379DE" },
                    { label: "Completed", value: completedCount, color: "#2CA25F" },
                    { label: "Overdue", value: overdueCount, color: "#E4463E" },
                  ].map((item) => (
                    <div key={item.label} className="flex min-w-0 items-center justify-between gap-[6px] text-left">
                      <div className="flex min-w-0 items-center gap-[5px]">
                        <span className="h-[5px] w-[5px] shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="truncate whitespace-nowrap text-[8.5px] font-semibold text-[#26386D]">
                          {item.label}
                        </span>
                      </div>
                      <span className="shrink-0 whitespace-nowrap text-left text-[8.5px] font-semibold text-[#26386D]">
                        {item.value} ({percentage(item.value, totalTasks).toFixed(1)}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 2. TASKS BY CATEGORY */}
          <div
            className="overflow-hidden rounded-[7px] border border-[#e1e5ec] bg-white"
            style={{ boxShadow: "rgba(0, 0, 0, 0.05) 0px 0px 0px 1px" }}
          >
            <div className="flex h-[32px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-[#f0f3f6] px-3 backdrop-blur-sm">
              <h2 className="text-[11.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
                Tasks by Category
              </h2>
            </div>

            <div className="px-[12px] pb-[14px] pt-[12px]">
              <div className="space-y-[9px]">
                {categoryStats.map((item, index) => {
                  const colors = ["#D95D1A", "#2B7BD4", "#1E874B", "#8E44AD", "#54657E"];
                  return (
                    <SidebarBar
                      key={item.label}
                      label={item.label}
                      value={item.value}
                      percentageValue={item.percentage}
                      color={colors[index % colors.length]}
                    />
                  );
                })}

                {categoryStats.length === 0 && (
                  <p className="py-[12px] text-center text-[9.5px] font-semibold text-[#667085]">
                    No category data
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 3. FIELD PRIORITIES */}
          <div
            className="overflow-hidden rounded-[7px] border border-[#e1e5ec] bg-white"
            style={{ boxShadow: "rgba(0, 0, 0, 0.05) 0px 0px 0px 1px" }}
          >
            <div className="flex h-[32px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-[#f0f3f6] px-3 backdrop-blur-sm">
              <h2 className="text-[11.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
                Field Priorities
              </h2>
            </div>

            <div className="px-[12px] pb-[14px] pt-[12px]">
              <div className="space-y-[9px]">
                {[
                  {
                    label: "High / Urgent",
                    value: tasks.filter((t) => t.priority === "high").length,
                    color: "#EA3939",
                  },
                  {
                    label: "Medium",
                    value: tasks.filter((t) => t.priority === "medium").length,
                    color: "#DE941B",
                  },
                  {
                    label: "Low",
                    value: tasks.filter((t) => t.priority === "low").length,
                    color: "#238B4C",
                  },
                ].map((item) => (
                  <SidebarBar
                    key={item.label}
                    label={item.label}
                    value={item.value}
                    percentageValue={percentage(item.value, totalTasks)}
                    color={item.color}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* 4. QUICK ACTIONS */}
          <div
            className="overflow-hidden rounded-[7px] border border-[#e1e5ec] bg-white"
            style={{ boxShadow: "rgba(0, 0, 0, 0.05) 0px 0px 0px 1px" }}
          >
            <div className="flex h-[32px] shrink-0 items-center justify-between border-b border-slate-200/80 bg-[#f0f3f6] px-3 backdrop-blur-sm">
              <h2 className="text-[11.5px] font-semibold tracking-[-0.01em] text-[#0f172a]">
                Quick Actions
              </h2>
            </div>

            <div className="p-2 space-y-1">
              <button
                type="button"
                onClick={handleOpenAssignModal}
                className="flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[9.5px] font-semibold text-[#182342] hover:bg-slate-50 transition"
              >
                <Plus size={13} className="text-[#293681]" />
                + Assign New Task
              </button>

              <button
                type="button"
                onClick={() => loadTasks()}
                className="flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[9.5px] font-semibold text-[#182342] hover:bg-slate-50 transition"
              >
                <RefreshCcw size={13} className="text-emerald-600" />
                Refresh Task List
              </button>

              <Link
                href={opsHref("/staff")}
                className="flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[9.5px] font-semibold text-[#182342] hover:bg-slate-50 transition"
              >
                <Users size={13} className="text-blue-600" />
                Manage Staff
              </Link>

              <button
                type="button"
                onClick={handleExportCSV}
                className="flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[9.5px] font-semibold text-[#182342] hover:bg-slate-50 transition"
              >
                <Download size={13} className="text-purple-600" />
                Download Tasks Report
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* ==================================================================== */}
      {/* MODAL 1: ASSIGN NEW TASK (COMPACT WIDTH: max-w-[580px])              */}
      {/* ==================================================================== */}
      {isAssignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => !assignLoading && setIsAssignModalOpen(false)}
          />

          {/* Modal Container: Compact width max-w-[580px] matching Create Staff Account */}
          <div
            className="relative z-10 w-full max-w-[580px] max-h-[88vh] overflow-hidden rounded-[8px] border border-[#cbd5e1] bg-white shadow-2xl flex flex-col"
            style={{ boxShadow: "rgba(0, 0, 0, 0.15) 0px 10px 30px 0px" }}
          >
            {/* Modal Header: Deep petrol navy */}
            <div className="flex h-[38px] shrink-0 items-center justify-between bg-[#233D4D] px-3.5 text-white">
              <div className="flex items-center gap-2">
                <ClipboardCheck size={14} className="text-white" />
                <h2 className="text-[12px] font-bold tracking-wide text-white">
                  Assign & Dispatch Task to Mobile App
                </h2>
              </div>
              <button
                type="button"
                onClick={() => !assignLoading && setIsAssignModalOpen(false)}
                className="flex h-5 w-5 items-center justify-center rounded text-white/80 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {/* Modal Body: Compact scrolling area */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-[11px]">
              <form id="assign-task-form" onSubmit={handleCreateTask} className="space-y-3">
                {assignError && (
                  <div className="flex items-center gap-2 rounded-[4px] bg-red-50 p-2 text-[10px] font-semibold text-red-700 border border-red-200">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                    <span>{assignError}</span>
                  </div>
                )}

                {assignSuccess && (
                  <div className="flex items-center gap-2 rounded-[4px] bg-emerald-50 p-2 text-[10px] font-semibold text-emerald-800 border border-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{assignSuccess}</span>
                  </div>
                )}

                {/* Everything is a dropdown; "Other" is only there for the odd case. */}
                <div className="space-y-2">
                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">
                      Case <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formCaseId}
                      onChange={(e) => handleCaseSelect(e.target.value)}
                      className="h-[30px] w-full rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium font-mono text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                    >
                      <option value="">-- Select the case --</option>
                      {caseOptions.map((c) => {
                        const sample = isSampleCase(c.caseId);
                        const ready = TASKABLE_CASE_STATUSES.includes(c.status);
                        return (
                          <option key={c._id} value={c.caseId} disabled={!ready}>
                            {sample ? "Sample" : c.caseId}
                            {c.request?.requester?.name ? ` · ${c.request.requester.name}` : ""} · {c.city} (
                            {sample
                              ? "sample, not a real case"
                              : ready
                                ? c.status.replace(/_/g, " ")
                                : `${c.status.replace(/_/g, " ")} — approve it first`}
                            )
                          </option>
                        );
                      })}
                    </select>
                    <div className="text-[8.5px] text-slate-500 mt-1">
                      {usingSamples
                        ? "No case yet, so these are samples to preview the form. Convert a request to a case in Requests and approve it in Cases — it will appear here."
                        : !cases.some((c) => TASKABLE_CASE_STATUSES.includes(c.status))
                          ? "None of these cases is approved yet. Verify and approve one in Cases, then it can take a task."
                          : "Greyed-out cases are not approved yet. Everything below is filled from the case you pick."}
                    </div>
                  </div>

                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">
                      Assign To (Staff / Volunteer) <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formAssignedTo}
                      onChange={(e) => setFormAssignedTo(e.target.value)}
                      className="h-[30px] w-full rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                    >
                      <option value="">-- Select Staff Member or Volunteer --</option>
                      <AssigneeOptions assignees={assignees} detailed />
                    </select>
                    {lookupError && <div className="text-[9px] text-red-600 mt-1 font-semibold">{lookupError}</div>}
                    <div className="text-[8.5px] text-slate-500 mt-1 flex items-center gap-1">
                      <CheckCircle2 size={10} className="text-[#147845] shrink-0" />
                      <span>
                        {assignees.find((a) => a.userId === formAssignedTo)?.type === "VOLUNTEER"
                          ? "The volunteer instantly gets a notification on their Moksha Sewa Volunteer app."
                          : "The staff member instantly gets a notification on their Moksha Sewa mobile app."}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">Task Type</label>
                      <select value={formKind} onChange={(e) => handleKindChange(e.target.value as TaskKind)} className={FIELD_CLASS}>
                        <option value="cremation">Cremation (Antim Sanskar)</option>
                        <option value="logistics">Logistics & Transportation</option>
                        <option value="document">Documentation / NOC</option>
                        <option value="family">Family Assistance</option>
                        <option value="checklist">Checklist & Materials</option>
                        <option value="completion">Follow-up / Completion</option>
                        <option value="meeting">Meeting & Coordination</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">Priority</label>
                      <select value={formPriority} onChange={(e) => setFormPriority(e.target.value as TaskPriority)} className={FIELD_CLASS}>
                        <option value="high">High (Urgent)</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">Due</label>
                      <select
                        value={dueChoice}
                        onChange={(e) => {
                          setDueChoice(e.target.value);
                          if (e.target.value !== "custom") setFormDueAt(localIsoIn(Number(e.target.value)));
                        }}
                        className={FIELD_CLASS}
                      >
                        {DUE_PRESETS.map((d) => (
                          <option key={d.value} value={d.value}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                      {dueChoice === "custom" && (
                        <input
                          type="datetime-local"
                          value={formDueAt}
                          onChange={(e) => setFormDueAt(e.target.value)}
                          className={`${FIELD_CLASS} mt-1`}
                        />
                      )}
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">Location / Ghat</label>
                      <SelectOrCustom
                        value={formLocation}
                        onChange={setFormLocation}
                        placeholder="-- Select location --"
                        customLabel="Other place (type it)"
                        options={[
                          ...(() => {
                            const picked = [...cases, ...SAMPLE_CASES].find((c) => c.caseId === formCaseId);
                            if (!picked) return [];
                            const address = picked.request?.location?.address;
                            const rest = [picked.request?.location?.area, picked.request?.location?.city].filter(Boolean).join(", ");
                            if (!address && !rest) return [];
                            const shown = address && !looksEncrypted(address) ? [address, rest].filter(Boolean).join(", ") : "as recorded on the case";
                            return [{ value: CASE_ADDRESS, label: `Case address — ${shown}` }];
                          })(),
                          ...recentLocations.map((l) => ({ value: l, label: l })),
                        ]}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">Task Title</label>
                    <SelectOrCustom
                      value={formTitle}
                      onChange={setFormTitle}
                      customLabel="Other title (type it)"
                      options={[{ value: KIND_DEFAULTS[formKind].title, label: KIND_DEFAULTS[formKind].title }]}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">Gender</label>
                      <select value={formGender} onChange={(e) => setFormGender(e.target.value)} className={FIELD_CLASS}>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Unknown">Unknown</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">Approx Age</label>
                      <select value={formApproxAge} onChange={(e) => setFormApproxAge(e.target.value)} className={FIELD_CLASS}>
                        {!AGE_BUCKETS.includes(formApproxAge) && <option value={formApproxAge}>{formApproxAge}</option>}
                        {AGE_BUCKETS.map((a) => (
                          <option key={a} value={a}>
                            {a}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">Handover By</label>
                      <SelectOrCustom
                        value={formHandoverBy}
                        onChange={setFormHandoverBy}
                        customLabel="Other (type it)"
                        options={HANDOVER_OPTIONS.map((h) => ({ value: h, label: h }))}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">
                      Instructions (shows on the mobile app)
                    </label>
                    <SelectOrCustom
                      value={formDescription}
                      onChange={setFormDescription}
                      multiline
                      customLabel="Write my own…"
                      options={[
                        { value: KIND_DEFAULTS[formKind].description, label: `Standard — ${KIND_DEFAULTS[formKind].title}` },
                        ...INSTRUCTION_PRESETS,
                      ]}
                    />
                  </div>
                </div>
              </form>
            </div>

            {/* Modal Footer: Matching Staff Modal */}
            <div className="flex h-[38px] shrink-0 items-center justify-end gap-2 border-t border-[#e1e5ec] bg-[#f8fafc] px-3.5">
              <FormExportButton formId="assign-task-form" filename="assign-task-form" sheetName="Assign Task" className="!h-[28px] !px-3 !text-[10.5px]" />
              <button
                type="button"
                onClick={() => !assignLoading && setIsAssignModalOpen(false)}
                disabled={assignLoading}
                className="h-[28px] rounded-[4px] border border-[#cbd5e1] bg-white px-3 text-[10.5px] font-semibold text-slate-700 hover:bg-[#f1f5f9] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="assign-task-form"
                disabled={assignLoading}
                className="flex h-[28px] items-center gap-1.5 rounded-[4px] bg-[#293681] px-3.5 text-[10.5px] font-semibold text-white hover:bg-[#1f2a68] disabled:opacity-60 transition-colors shadow-xs"
              >
                {assignLoading ? (
                  <>
                    <Loader2 size={11} className="animate-spin" />
                    <span>Dispatching...</span>
                  </>
                ) : (
                  <>
                    <Send size={11} />
                    <span>Assign & Dispatch to Mobile App</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 2: TASK DETAILS & EVIDENCE REVIEW (COMPACT max-w-[580px])      */}
      {/* ==================================================================== */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setSelectedTask(null)}
          />

          {/* Modal Container: Compact width max-w-[580px] */}
          <div
            className="relative z-10 w-full max-w-[580px] max-h-[88vh] overflow-hidden rounded-[8px] border border-[#cbd5e1] bg-white shadow-2xl flex flex-col"
            style={{ boxShadow: "rgba(0, 0, 0, 0.15) 0px 10px 30px 0px" }}
          >
            {/* Modal Header: Deep petrol navy */}
            <div className="flex h-[38px] shrink-0 items-center justify-between bg-[#233D4D] px-3.5 text-white">
              <div className="flex items-center gap-2">
                <FileCheck size={14} className="text-white" />
                <h2 className="text-[12px] font-bold tracking-wide text-white truncate">
                  Task Review: {selectedTask.taskNo || selectedTask.taskId || selectedTask.id}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                className="flex h-5 w-5 items-center justify-center rounded text-white/80 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {/* Modal Body: Compact scrolling area */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-[11px]">
              {reviewError && (
                <div className="flex items-center gap-2 rounded-[4px] bg-red-50 p-2 text-[10px] font-semibold text-red-700 border border-red-200">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600" />
                  <span>{reviewError}</span>
                </div>
              )}

              {/* Task Overview Box */}
              <div className="rounded-[6px] border border-[#e1e5ec] bg-[#f8fafc] p-2.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[12px] font-bold text-[#0f172a] break-words [overflow-wrap:anywhere]">{selectedTask.title}</h3>
                    <p className="text-[9px] text-slate-500 mt-0.5 break-words [overflow-wrap:anywhere]">
                      Sewa ID: <span className="font-semibold text-slate-700 whitespace-nowrap">{selectedTask.caseNumber || "—"}</span> · Location: <span className="font-semibold text-slate-700">{selectedTask.location}</span>
                    </p>
                  </div>
                  {(() => {
                    const s = getStatusStyle(selectedTask.status);
                    return (
                      <span className={`inline-flex shrink-0 items-center gap-[5px] rounded-full px-[8px] py-[2px] text-[8px] font-bold uppercase tracking-wider ${s.bg}`}>
                        <span className={`h-[5px] w-[5px] rounded-full ${s.dot}`} />
                        {s.label}
                      </span>
                    );
                  })()}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#e1e5ec] text-[9.5px] sm:grid-cols-4">
                  <div className="min-w-0">
                    <span className="text-[8px] uppercase tracking-wide text-slate-500 block">Assigned To</span>
                    <span className="font-bold text-[#0f172a] break-words [overflow-wrap:anywhere] block">
                      {typeof selectedTask.assignedTo === "object" ? selectedTask.assignedTo?.name || "Unassigned" : "Unassigned"}
                    </span>
                    <span className="mt-[2px] inline-block">
                      <AssigneeTypeBadge assignedTo={selectedTask.assignedTo} />
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[8px] uppercase tracking-wide text-slate-500 block">Body Details</span>
                    <span className="font-bold text-[#0f172a] break-words [overflow-wrap:anywhere] block">
                      {selectedTask.bodyDetails?.bodyId} ({selectedTask.bodyDetails?.gender})
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[8px] uppercase tracking-wide text-slate-500 block">
                      {selectedTask.status === "completed" ? "Completed At" : "Due Target"}
                    </span>
                    <span className="font-bold text-[#0f172a] break-words block">
                      {selectedTask.status === "completed" && (selectedTask.progress?.submittedAt || selectedTask.progress?.completedAt?.[4])
                        ? formatDateTime(selectedTask.progress.submittedAt || selectedTask.progress.completedAt[4]!)
                        : selectedTask.dueAt
                        ? formatDateTime(selectedTask.dueAt)
                        : "—"}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[8px] uppercase tracking-wide text-slate-500 block">Handover By</span>
                    <span className="font-bold text-[#0f172a] break-words [overflow-wrap:anywhere] block">
                      {selectedTask.bodyDetails?.handoverBy || "Local Authority"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Stepper Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex h-[24px] items-center px-2 bg-[#f0f3f6] border border-[#e1e5ec] rounded-[4px]">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#233D4D]">
                    Mobile App Stepper Progress
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                  {STEP_TITLES.map((st, idx) => {
                    const stepStatus = selectedTask.progress?.statuses?.[idx] || "pending";
                    const isDone = stepStatus === "completed";
                    const isProg = stepStatus === "in_progress";
                    return (
                      <div
                        key={st}
                        className={`rounded-[4px] border p-1.5 text-center ${isDone
                          ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46] font-bold"
                          : isProg
                            ? "border-[#BAE6FD] bg-[#F0F9FF] text-[#075985] font-bold"
                            : "border-[#e1e5ec] bg-[#f8fafc] text-slate-500"
                          }`}
                      >
                        <div className="text-[8.5px] leading-tight truncate">{st}</div>
                        <div className="mt-0.5 text-[7.5px] uppercase font-bold tracking-wider">
                          {isDone ? "Done ✓" : isProg ? "Active" : "Pending"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Evidence & Media Gallery */}
              <div className="space-y-1.5">
                <div className="flex h-[24px] items-center justify-between px-2 bg-[#f0f3f6] border border-[#e1e5ec] rounded-[4px]">
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#233D4D]">
                    Proof & Media Uploaded ({selectedTask.progress?.media?.length || 0})
                  </span>
                  {selectedTask.progress?.submitted && (
                    <span className="text-emerald-700 font-bold text-[8.5px] flex items-center gap-0.5">
                      <CheckCircle2 size={9} />
                      Submitted
                    </span>
                  )}
                </div>

                {!selectedTask.progress?.media || selectedTask.progress.media.length === 0 ? (
                  <div className="text-center py-4 text-[9px] font-medium text-slate-500 border border-dashed border-[#cbd5e1] rounded-[4px] bg-[#f8fafc]">
                    No photographic proof or documents uploaded yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {selectedTask.progress.media.map((m) => (
                      <div key={m.id || m.url} className="rounded-[4px] border border-[#cbd5e1] overflow-hidden bg-[#f8fafc]">
                        {m.kind === "photo" ? (
                          <a href={m.url} target="_blank" rel="noreferrer" className="block relative aspect-video">
                            <img src={m.url} alt={m.name} className="h-full w-full object-cover" />
                          </a>
                        ) : m.kind === "location" && m.gpsLocation ? (
                          <div className="p-2 text-center">
                            <MapPin className="h-4 w-4 text-red-600 mx-auto" />
                            <div className="text-[9px] font-bold mt-0.5 text-[#0f172a] truncate" title={m.name || "Live GPS"}>
                              {m.name || "Live GPS"}
                            </div>
                            <a
                              href={`https://maps.google.com/?q=${m.gpsLocation.latitude},${m.gpsLocation.longitude}`}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-0.5 block text-[8px] text-[#2563eb] underline font-semibold"
                            >
                              Maps
                            </a>
                          </div>
                        ) : (
                          <div className="p-2 text-center">
                            <FileCheck className="h-4 w-4 text-slate-400 mx-auto" />
                            <a
                              href={m.url}
                              target="_blank"
                              rel="noreferrer"
                              className="mt-0.5 block text-[8px] font-semibold text-[#2563eb] underline truncate"
                            >
                              {m.name || "View Doc"}
                            </a>
                          </div>
                        )}
                        <div className="p-1 text-[8px] text-slate-500 truncate bg-white border-t border-[#cbd5e1]">
                          {m.name}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Volunteer Feedback */}
              {selectedTask.progress?.feedback && (
                <div className="rounded-[4px] border border-amber-200 bg-amber-50/70 p-2 text-[9.5px]">
                  <span className="font-bold text-amber-900 block text-[8.5px]">Staff Feedback:</span>
                  <p className="mt-0.5 text-slate-700">{selectedTask.progress.feedback}</p>
                </div>
              )}

              {/* Decline notice + Reassign */}
              {selectedTask.status === "declined" && (
                <div className="rounded-[4px] border border-red-200 bg-red-50 px-2 py-1.5 text-[10px] text-red-800">
                  <span className="font-bold">Declined by staff:</span> {selectedTask.declineReason || "No reason given"}
                </div>
              )}
              {selectedTask.status !== "completed" && (
                <div className="space-y-1 rounded-[4px] border border-[#e1e5ec] bg-[#f8fafc] p-2">
                  <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block">
                    Reassign to another staff member or volunteer
                  </label>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <select
                      value={reassignTo}
                      onChange={(e) => setReassignTo(e.target.value)}
                      className="h-[28px] w-full min-w-0 truncate rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                    >
                      <option value="">-- Select Staff Member or Volunteer --</option>
                      <AssigneeOptions
                        assignees={assignees}
                        exclude={
                          (typeof selectedTask.assignedTo === "object"
                            ? selectedTask.assignedTo?._id
                            : selectedTask.assignedTo) ?? undefined
                        }
                      />
                    </select>
                    <div className="flex min-w-0 gap-1.5">
                    <input
                      type="text"
                      placeholder="Reason (optional)"
                      value={reassignReason}
                      onChange={(e) => setReassignReason(e.target.value)}
                      className="h-[28px] min-w-0 flex-1 rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleReassign}
                      disabled={reviewLoading || !reassignTo}
                      className="h-[28px] shrink-0 whitespace-nowrap rounded-[4px] border border-[#233D4D] bg-white px-2.5 text-[10px] font-bold text-[#233D4D] hover:bg-[#f1f5f9] disabled:opacity-50 transition-colors"
                    >
                      Reassign
                    </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Review Remarks */}
              <div className="space-y-1">
                <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block">
                  Admin Review Remarks (Sent to Staff)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Cremation certificates verified. Excellent seva work."
                  value={reviewRemark}
                  onChange={(e) => setReviewRemark(e.target.value)}
                  className="h-[28px] w-full rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex h-[38px] shrink-0 items-center justify-between border-t border-[#e1e5ec] bg-[#f8fafc] px-3.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className="h-[28px] rounded-[4px] border border-[#cbd5e1] bg-white px-3 text-[10.5px] font-semibold text-slate-700 hover:bg-[#f1f5f9] transition-colors"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedTask) {
                      setDeleteError("");
                      setTaskToDelete(selectedTask);
                    }
                  }}
                  className="flex h-[28px] items-center gap-1 rounded-[4px] border border-red-200 bg-red-50 px-2.5 text-[10px] font-bold text-red-700 hover:bg-red-100 transition-colors"
                >
                  <Trash2 size={11} />
                  <span>Delete</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRequestChanges}
                  disabled={reviewLoading}
                  className="h-[28px] rounded-[4px] border border-amber-300 bg-amber-50 px-2.5 text-[10px] font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition-colors"
                >
                  Request Changes
                </button>

                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={reviewLoading}
                  className="flex h-[28px] items-center gap-1.5 rounded-[4px] bg-[#147845] px-3 text-[10.5px] font-bold text-white hover:bg-[#0f5c34] disabled:opacity-50 transition-colors shadow-xs"
                >
                  {reviewLoading ? <Loader2 size={11} className="animate-spin" /> : <CheckCircle2 size={11} />}
                  <span>Approve & Close</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {taskToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => !deleteLoading && setTaskToDelete(null)}
          />
          <div className="relative z-10 w-full max-w-[420px] overflow-hidden rounded-[8px] border border-[#cbd5e1] bg-white shadow-2xl">
            <div className="flex h-[38px] items-center justify-between border-b border-red-100 bg-red-50/80 px-3.5">
              <div className="flex items-center gap-2">
                <AlertTriangle size={15} className="text-red-600" />
                <h3 className="text-[12px] font-bold text-red-900">
                  Delete Task: {taskToDelete.taskNo || taskToDelete.taskId || taskToDelete.id}
                </h3>
              </div>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setTaskToDelete(null)}
                className="text-slate-400 hover:text-slate-600 transition"
              >
                <X size={14} />
              </button>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-[11px] leading-relaxed text-slate-700">
                Are you sure you want to permanently delete task <strong className="text-slate-900 font-semibold">{taskToDelete.taskNo || taskToDelete.taskId || taskToDelete.id}</strong> ({taskToDelete.title})?
              </p>
              <div className="rounded-[6px] border border-slate-200 bg-slate-50 p-2.5 text-[10px] space-y-1 text-slate-600">
                <div><span className="font-semibold text-slate-700">Sewa / Case:</span> {taskToDelete.caseNumber || "—"}</div>
                <div><span className="font-semibold text-slate-700">Assigned To:</span> {typeof taskToDelete.assignedTo === "object" ? taskToDelete.assignedTo?.name : "Unassigned"}
                  {assigneeTypeLabel(taskToDelete.assignedTo) ? ` (${assigneeTypeLabel(taskToDelete.assignedTo)})` : ""}</div>
                <div><span className="font-semibold text-slate-700">Status:</span> <span className="capitalize">{taskToDelete.status}</span></div>
              </div>
              <p className="text-[10px] text-red-600 font-medium">
                ⚠️ This will permanently remove the task from the system and from the staff / volunteer mobile app. This action cannot be undone.
              </p>
              {deleteError && (
                <div className="rounded-[4px] border border-red-200 bg-red-50 p-2 text-[10.5px] font-semibold text-red-700">
                  {deleteError}
                </div>
              )}
            </div>

            <div className="flex h-[42px] items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-3.5">
              <button
                type="button"
                disabled={deleteLoading}
                onClick={() => setTaskToDelete(null)}
                className="h-[28px] rounded-[4px] border border-[#cbd5e1] bg-white px-3 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteLoading}
                onClick={confirmDeleteTask}
                className="flex h-[28px] items-center gap-1.5 rounded-[4px] bg-red-600 px-3 text-[10.5px] font-bold text-white hover:bg-red-700 disabled:opacity-50 transition shadow-xs"
              >
                {deleteLoading ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                <span>Delete Task</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
