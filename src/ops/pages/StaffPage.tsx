"use client";

import {
  useEffect,
  useRef,
  useState,
  useMemo,
  type ComponentType,
  type CSSProperties,
  type ReactNode,
} from "react";
import typography from "@/ops/PagesTypography.module.css";
import {
  Plus,
  Copy,
  Check,
  Pencil,
  Camera,
  Loader2,
  Building2,
  Briefcase,
  UserCheck,
  CheckCircle2,
  PenTool,
  ShieldCheck,
  Mail,
  Phone,
  User,
  X,
  Search,
  RefreshCcw,
  Users,
  CircleX,
  ChevronDown,
} from "lucide-react";
import { staffApi, InviteStaffInput } from "@/ops/lib/staffApi";
import { rolesApi } from "@/ops/lib/rolesApi";
import { departmentApi } from "@/ops/lib/departmentApi";
import { designationApi } from "@/ops/lib/designationApi";
import { uploadApi } from "@/ops/lib/uploadApi";
import { StaffMember, Role, StaffStatus, Department, Designation } from "@/ops/lib/types";
import { formatDateTime } from "@/ops/lib/statusMeta";
import { ApiRequestError } from "@/ops/lib/api";
import { useOpsMe } from "@/ops/lib/useOpsMe";

/** System Role of case managers (CMS role slug). */
const CASE_MANAGER_SLUG = "case_manager";
/** System Role of request verifiers (CMS role slug): they verify new requests on the CRM Verification Desk. */
const VERIFIER_SLUG = "request_verifier";
/** System Roles that come with a CRM login (made together with the staff account, Super Admin only). */
const CRM_JOB_SLUGS = new Set([CASE_MANAGER_SLUG, VERIFIER_SLUG]);
const CRM_JOB_HELP: Record<string, string> = {
  [CASE_MANAGER_SLUG]: "A CRM login is made with this account: the CRM gives them cases, they assign field tasks to staff or volunteers and close the cases. Never offered as a field worker.",
  [VERIFIER_SLUG]: "A CRM login is made with this account: every new request pops up for them; they call the family, then open the case (choosing its case manager) or reject it. Never offered as a field worker.",
};

const EMPTY_FORM: InviteStaffInput = {
  title: "Mr.",
  name: "",
  username: "",
  email: "",
  phone: "",
  employeeId: "",
  roleId: "",
  avatarUrl: "",
  signatureUrl: "",
  department: "",
  designation: "",
  hodName: "",
  hodMobile: "",
  hodEmail: "",
  hodDesignation: "",
  hodImage: "",
  reportingToName: "",
  reportingToMobile: "",
  reportingToEmail: "",
  reportingToDesignation: "",
  reportingToImage: "",
  isEmailVerified: false,
  isPhoneVerified: false,
};

/* ============================================================
   KPI STAT CARD (EXACT GENERAL-ENQUIRIES DESIGN & PALETTE)
============================================================ */

function StatCard({
  label,
  value,
  change,
  icon: Icon,
}: {
  label: string;
  value: number | string;
  change: string;
  icon: ComponentType<{
    size?: number;
    strokeWidth?: number;
    className?: string;
    style?: CSSProperties;
  }>;
}) {
  const meta: Record<string, { gradient: string; toneClass: string; numColor: string; noteColor: string }> = {
    "Total Staff": {
      gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #f8f5ff 100%)",
      toneClass: "bg-violet-50 text-violet-700 ring-violet-100",
      numColor: "#6d28d9",
      noteColor: "text-violet-700",
    },
    "Active Staff": {
      gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #f0fdf4 100%)",
      toneClass: "bg-emerald-50 text-emerald-700 ring-emerald-100",
      numColor: "#047857",
      noteColor: "text-emerald-700",
    },
    "Field Staff": {
      gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #f0f7ff 100%)",
      toneClass: "bg-blue-50 text-blue-700 ring-blue-100",
      numColor: "#1d4ed8",
      noteColor: "text-blue-600",
    },
    "Departments": {
      gradient: "linear-gradient(135deg, #ffffff 0%, #ffffff 55%, #fffdf0 100%)",
      toneClass: "bg-amber-50 text-amber-700 ring-amber-100",
      numColor: "#b45309",
      noteColor: "text-amber-600",
    },
    "Inactive Accounts": {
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
          <p className="truncate text-[8px] font-bold tracking-[0.01em] text-slate-900" style={{ color: "#0f172a" }}>
            {label.toUpperCase()}
          </p>

          <div className="mt-1 flex items-end gap-1">
            <span className="tracking-[-0.04em] text-[17px] font-semibold leading-none" style={{ color: current.numColor }}>
              {value}
            </span>
          </div>

          <p className={`mt-0.5 text-[7.5px] font-bold ${current.noteColor}`}>
            {change}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   FILTER SELECT COMPONENT
============================================================ */

function FilterSelect({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="relative shrink-0">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-[30px] w-full cursor-pointer appearance-none rounded-[6px] border border-[#e3e4e0] bg-white pl-[10px] pr-[26px] text-[8.5px] font-semibold text-[#374156] outline-none transition-colors hover:border-[#d2c9b3] focus:border-[#293681]"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-[8px] top-1/2 h-[11px] w-[11px] -translate-y-1/2 text-[#737b87]" />
    </div>
  );
}

export default function StaffPage() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const me = useOpsMe();
  // System Role "Case Manager": the person runs cases in the CRM (a CRM login is made with the account).
  // Only a Super Admin gives it; a manager's role is changed in Users & Access Control, not here.
  const [roles, setRoles] = useState<Role[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [designations, setDesignations] = useState<Designation[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<InviteStaffInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [createdCredential, setCreatedCredential] = useState<{ email: string; password: string; job?: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  // OTP Verification States
  const [emailOtp, setEmailOtp] = useState("");
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false);
  const [verifyingEmailOtp, setVerifyingEmailOtp] = useState(false);

  const [phoneOtp, setPhoneOtp] = useState("");
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [sendingPhoneOtp, setSendingPhoneOtp] = useState(false);
  const [verifyingPhoneOtp, setVerifyingPhoneOtp] = useState(false);

  const jobSlugOf = (roleId: string) => roles.find((r) => r._id === roleId && CRM_JOB_SLUGS.has(r.slug))?.slug;
  const editingMember = editingId ? staff.find((m) => m._id === editingId) : undefined;
  const editingManager = Boolean(editingMember?.isCaseManager || editingMember?.isRequestVerifier);

  const load = () => {
    setLoading(true);
    Promise.all([staffApi.list(), rolesApi.list(), departmentApi.list(), designationApi.list()])
      .then(([s, r, deps, desigs]) => {
        setStaff(s);
        setRoles(r);
        setDepartments(deps);
        setDesignations(desigs);
      })
      .catch((err) => {
        console.error("Error loading staff data:", err);
      })
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const resetOtpStates = () => {
    setEmailOtp("");
    setEmailOtpSent(false);
    setSendingEmailOtp(false);
    setVerifyingEmailOtp(false);

    setPhoneOtp("");
    setPhoneOtpSent(false);
    setSendingPhoneOtp(false);
    setVerifyingPhoneOtp(false);
  };

  const openInvite = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError("");
    setCreatedCredential(null);
    resetOtpStates();
    setModalOpen(true);
  };

  const openEdit = (member: StaffMember) => {
    setEditingId(member._id);
    setForm({
      title: member.title ?? "Mr.",
      name: member.name,
      username: member.username ?? "",
      email: member.email ?? "",
      phone: member.phone,
      employeeId: member.employeeId ?? "",
      roleId: member.roleId ?? "",
      avatarUrl: member.avatarUrl,
      signatureUrl: member.signatureUrl ?? "",
      department: member.department ?? "",
      designation: member.designation ?? "",
      hodName: member.hodName ?? "",
      hodMobile: member.hodMobile ?? "",
      hodEmail: member.hodEmail ?? "",
      hodDesignation: member.hodDesignation ?? "",
      hodImage: member.hodImage ?? "",
      reportingToName: member.reportingToName ?? "",
      reportingToMobile: member.reportingToMobile ?? "",
      reportingToEmail: member.reportingToEmail ?? "",
      reportingToDesignation: member.reportingToDesignation ?? "",
      reportingToImage: member.reportingToImage ?? "",
      isEmailVerified: Boolean(member.isEmailVerified),
      isPhoneVerified: Boolean(member.isPhoneVerified),
    });
    setError("");
    setCreatedCredential(null);
    resetOtpStates();
    setModalOpen(true);
  };

  const handleDepartmentChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const depName = e.target.value;
    const dep = departments.find((d) => d.name === depName);

    if (dep && dep.hodName) {
      const hodStaff = staff.find((s) => s.name === dep.hodName);
      setForm((prev) => ({
        ...prev,
        department: depName,
        designation: "",
        hodName: dep.hodName || "",
        hodMobile: hodStaff?.phone || "",
        hodEmail: hodStaff?.email || "",
        hodDesignation: hodStaff?.designation || "",
        hodImage: hodStaff?.avatarUrl || "",
        reportingToName: "",
        reportingToMobile: "",
        reportingToEmail: "",
        reportingToDesignation: "",
        reportingToImage: "",
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        department: depName,
        designation: "",
        hodName: "",
        hodMobile: "",
        hodEmail: "",
        hodDesignation: "",
        hodImage: "",
        reportingToName: "",
        reportingToMobile: "",
        reportingToEmail: "",
        reportingToDesignation: "",
        reportingToImage: "",
      }));
    }
  };

  const handleDesignationChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const desName = e.target.value;
    const des = designations.find((d) => d.name === desName);

    if (des && des.reportTo) {
      const reportStaff = staff.find((s) => s.name === des.reportTo);
      setForm((prev) => ({
        ...prev,
        designation: desName,
        reportingToName: des.reportTo || "",
        reportingToMobile: reportStaff?.phone || "",
        reportingToEmail: reportStaff?.email || "",
        reportingToDesignation: reportStaff?.designation || "",
        reportingToImage: reportStaff?.avatarUrl || "",
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        designation: desName,
        reportingToName: "",
        reportingToMobile: "",
        reportingToEmail: "",
        reportingToDesignation: "",
        reportingToImage: "",
      }));
    }
  };

  const filteredDesignations = designations.filter((d) => {
    if (!form.department) return true;
    if (typeof d.department === "object" && d.department?.name) {
      return d.department.name === form.department;
    }
    const matchedDep = departments.find((dep) => dep._id === d.department);
    return matchedDep ? matchedDep.name === form.department : d.department === form.department;
  });

  const handleSendEmailOtp = async () => {
    const cleanEmail = form.email.trim();
    if (!cleanEmail || !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      setError("Please enter a valid official email first.");
      return;
    }
    setError("");
    setSendingEmailOtp(true);
    setEmailOtp("");
    try {
      await staffApi.sendEmailOtp(cleanEmail, form.name);
      setEmailOtpSent(true);
      setError("");
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to send email OTP.");
    } finally {
      setSendingEmailOtp(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    const cleanEmail = form.email.trim();
    if (!emailOtp.trim()) {
      setError("Please enter the email OTP.");
      return;
    }
    setError("");
    setVerifyingEmailOtp(true);
    try {
      await staffApi.verifyEmailOtp(cleanEmail, emailOtp.trim());
      setForm((prev) => ({ ...prev, isEmailVerified: true }));
      setEmailOtpSent(false);
      setEmailOtp("");
      setError("");
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Invalid email OTP.");
    } finally {
      setVerifyingEmailOtp(false);
    }
  };

  const handleSendPhoneOtp = async () => {
    const cleanPhone = form.phone.replace(/\D/g, "").slice(-10);
    if (!cleanPhone || cleanPhone.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setError("");
    setSendingPhoneOtp(true);
    setPhoneOtp("");
    try {
      await staffApi.sendPhoneOtp(cleanPhone, form.name);
      setPhoneOtpSent(true);
      setError("");
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Failed to send mobile OTP.");
    } finally {
      setSendingPhoneOtp(false);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    const cleanPhone = form.phone.replace(/\D/g, "").slice(-10);
    if (!phoneOtp.trim()) {
      setError("Please enter the mobile OTP.");
      return;
    }
    setError("");
    setVerifyingPhoneOtp(true);
    try {
      await staffApi.verifyPhoneOtp(cleanPhone, phoneOtp.trim());
      setForm((prev) => ({ ...prev, isPhoneVerified: true }));
      setPhoneOtpSent(false);
      setPhoneOtp("");
      setError("");
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Invalid mobile OTP.");
    } finally {
      setVerifyingPhoneOtp(false);
    }
  };

  const handleInvite = async () => {
    setSaving(true);
    setError("");
    try {
      const result = await staffApi.invite(form);
      setCreatedCredential({ email: form.email, password: result.temporaryPassword, job: jobSlugOf(form.roleId) });
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not create this staff account.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    setSaving(true);
    setError("");
    try {
      await staffApi.update(editingId, form);
      setModalOpen(false);
      load();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : "Could not update this staff account.");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingAvatar(true);
    setError("");
    try {
      const result = await uploadApi.file(file);
      setForm((f) => ({ ...f, avatarUrl: result.url }));
    } catch {
      setError("Could not upload that image. Try a different file.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSignatureChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingSignature(true);
    setError("");
    try {
      const result = await uploadApi.file(file);
      setForm((f) => ({ ...f, signatureUrl: result.url }));
    } catch {
      setError("Could not upload signature image. Try a different file.");
    } finally {
      setUploadingSignature(false);
    }
  };

  const handleToggleStatus = async (member: StaffMember) => {
    const next = member.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    try {
      await staffApi.updateStatus(member._id, next);
      load();
    } catch {}
  };

  const handleRequireTwoFactor = async (member: StaffMember) => {
    const ok = window.confirm(
      `Require 2FA for ${member.name}?

From their next click they must set up two-factor (an authenticator app) to keep using the admin. This cannot be switched back.`
    );
    if (!ok) return;
    try {
      await staffApi.requireTwoFactor(member._id);
      load();
    } catch (err) {
      window.alert(err instanceof ApiRequestError ? err.message : "Could not change this account. Please try again.");
    }
  };

  const copyPassword = () => {
    if (!createdCredential) return;
    navigator.clipboard.writeText(createdCredential.password).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // KPI Metrics Calculation
  const totalStaffCount = staff.length;
  const activeStaffCount = staff.filter((s) => s.status === "ACTIVE").length;
  const fieldStaffCount = staff.filter(
    (s) => s.department === "Field Staff" || (s.designation && s.designation.toLowerCase().includes("field"))
  ).length;
  const totalDepartmentsCount = departments.length;
  const inactiveStaffCount = staff.filter((s) => s.status !== "ACTIVE").length;

  // Filtered rows
  const filteredStaff = useMemo(() => {
    return staff.filter((s) => {
      const q = searchTerm.toLowerCase();
      const matchSearch =
        !searchTerm ||
        s.name.toLowerCase().includes(q) ||
        (s.username && s.username.toLowerCase().includes(q)) ||
        (s.email && s.email.toLowerCase().includes(q)) ||
        s.phone.includes(q) ||
        (s.employeeId && s.employeeId.toLowerCase().includes(q)) ||
        (s.department && s.department.toLowerCase().includes(q)) ||
        (s.designation && s.designation.toLowerCase().includes(q));

      const matchStatus = statusFilter === "ALL" || s.status === statusFilter;
      const matchDep = departmentFilter === "ALL" || s.department === departmentFilter;

      return matchSearch && matchStatus && matchDep;
    });
  }, [staff, searchTerm, statusFilter, departmentFilter]);

  return (
    <div className={`${typography.pages} w-full min-w-0 bg-[#fffefb] text-[#182238] px-[18px] pb-[15px] pt-[14px]`}>
      {/* ======================================================
          HEADER (MATCHING GENERAL-ENQUIRIES LAYOUT)
      ====================================================== */}
      <div className="flex flex-col gap-[12px] lg:flex-row lg:items-start lg:justify-between lg:gap-[20px]">
        <div>
          <h1 className="text-[20px] font-semibold leading-[25px] tracking-[-0.35px] text-[#293681]">
            Staff Management
          </h1>
          <p className="mt-[2px] text-[10px] font-semibold leading-[16px] text-slate-500">
            Internal organizational team accounts, designations, departments & verified credentials.
          </p>
        </div>

        <button
          type="button"
          onClick={openInvite}
          className="flex h-[36px] items-center gap-[8px] rounded-[5px] bg-[#293681] px-[17px] text-[10px] font-semibold text-white shadow-[0_2px_5px_rgba(0,95,46,0.14)] hover:bg-[#1f2a68] transition"
        >
          <Plus size={15} />
          Add Staff Member
        </button>
      </div>

      {/* ======================================================
          STAT CARDS (EXACT SAME KPI CARDS ROW AS GENERAL-ENQUIRIES)
      ====================================================== */}
      <div className="mt-[16px] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-[10px]">
        <StatCard
          label="Total Staff"
          value={totalStaffCount}
          change="Live staff count"
          icon={Users}
        />
        <StatCard
          label="Active Staff"
          value={activeStaffCount}
          change={`${totalStaffCount ? ((activeStaffCount / totalStaffCount) * 100).toFixed(0) : 0}% Active rate`}
          icon={CheckCircle2}
        />
        <StatCard
          label="Field Staff"
          value={fieldStaffCount}
          change="On-ground sathis"
          icon={Briefcase}
        />
        <StatCard
          label="Departments"
          value={totalDepartmentsCount}
          change="Org departments"
          icon={Building2}
        />
        <StatCard
          label="Inactive Accounts"
          value={inactiveStaffCount}
          change="Suspended/Locked"
          icon={CircleX}
        />
      </div>

      {/* ======================================================
          SEARCH & FILTERS BAR (EXACT GENERAL-ENQUIRIES STYLING)
      ====================================================== */}
      <div className="mt-[14px] flex items-center gap-[8px] flex-wrap">
        {/* Search */}
        <div className="flex h-[30px] min-w-[240px] flex-1 items-center gap-[8px] rounded-[6px] border border-[#e3e4e0] bg-white px-[11px]">
          <Search size={13} className="shrink-0 text-[#687698]" />
          <input
            type="text"
            placeholder="Search by name, @username, email, phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-[10px] font-medium text-[#182238] outline-none placeholder:text-[#8893a7]"
          />
        </div>

        {/* Department Filter */}
        <FilterSelect value={departmentFilter} onChange={setDepartmentFilter}>
          <option value="ALL">All Departments</option>
          {departments.map((d) => (
            <option key={d._id} value={d.name}>
              {d.name}
            </option>
          ))}
        </FilterSelect>

        {/* Status Filter */}
        <FilterSelect value={statusFilter} onChange={setStatusFilter}>
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
          <option value="LOCKED">Locked</option>
        </FilterSelect>

        {/* Reset Button */}
        {(searchTerm || statusFilter !== "ALL" || departmentFilter !== "ALL") && (
          <button
            type="button"
            onClick={() => {
              setSearchTerm("");
              setStatusFilter("ALL");
              setDepartmentFilter("ALL");
            }}
            className="flex h-[30px] shrink-0 items-center justify-center gap-[5px] rounded-[6px] border border-[#E0E5EB] bg-white px-[12px] text-[10px] font-semibold text-[#1C306A] hover:bg-[#f8fafc]"
          >
            <RefreshCcw size={12} />
            Reset
          </button>
        )}
      </div>

      {/* ======================================================
          TABLE (MATCHING EXACT GENERAL-ENQUIRIES CONTAINER & ROW STYLE)
      ====================================================== */}
      <div
        className="mt-[11px] w-full min-w-0 overflow-x-auto rounded-[6px] border border-[#E2E6EB] bg-white"
        style={{
          boxShadow: "rgba(0, 0, 0, 0.02) 0px 1px 3px 0px, rgba(27, 31, 35, 0.15) 0px 0px 0px 1px",
        }}
      >
        <table className="w-full min-w-[950px] table-fixed border-collapse">
          <colgroup>
            <col style={{ width: "20%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "16%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "10%" }} />
            <col style={{ width: "12%" }} />
          </colgroup>
          <thead>
            <tr className="h-[32px] border-b border-[#e8e5df] bg-[#233D4D] text-left text-white">
              <th className="px-[9px] text-[8.5px] font-bold uppercase tracking-wider text-white">Staff Member</th>
              <th className="px-[8px] text-[8.5px] font-bold uppercase tracking-wider text-white">Department</th>
              <th className="px-[8px] text-[8.5px] font-bold uppercase tracking-wider text-white">Designation</th>
              <th className="px-[8px] text-[8.5px] font-bold uppercase tracking-wider text-white">Verified Contact</th>
              <th className="px-[7px] text-[8.5px] font-bold uppercase tracking-wider text-white">Role</th>
              <th className="px-[7px] text-[8.5px] font-bold uppercase tracking-wider text-white">Status</th>
              <th className="px-[8px] text-right text-[8.5px] font-bold uppercase tracking-wider text-white">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                  <div className="flex items-center justify-center gap-2">
                    <Loader2 size={14} className="animate-spin text-[#233D4D]" />
                    <span>Loading staff records...</span>
                  </div>
                </td>
              </tr>
            ) : filteredStaff.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                  No staff accounts found.
                </td>
              </tr>
            ) : (
              filteredStaff.map((s) => (
                <tr key={s._id} className="border-b border-[#e1e5ec] hover:bg-[#f8fafc] text-[11px] transition-colors">
                  {/* Name & Username */}
                  <td className="px-[9px] py-[8px]">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-full overflow-hidden border border-[#cbd5e1] bg-[#f1f5f9] text-[#233D4D] flex items-center justify-center text-[10px] font-bold shrink-0">
                        {s.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={s.avatarUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          (s.name[0] ?? "?").toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-[#0f172a] truncate">
                          {s.title ? `${s.title} ` : ""}{s.name}
                        </div>
                        <div className="flex items-center gap-1.5 text-[9.5px] text-slate-500 font-mono">
                          {s.username ? `@${s.username}` : (s.employeeId ?? "—")}
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Department */}
                  <td className="px-[8px] py-[8px] text-slate-700 font-medium">
                    <div className="flex items-center gap-1 truncate" title={s.department || "—"}>
                      <Building2 size={11} className="text-slate-400 shrink-0" />
                      <span className="truncate">{s.department || "—"}</span>
                    </div>
                  </td>

                  {/* Designation */}
                  <td className="px-[8px] py-[8px] text-slate-600">
                    <div className="flex items-center gap-1 truncate" title={s.designation || "—"}>
                      <Briefcase size={11} className="text-slate-400 shrink-0" />
                      <span className="truncate">{s.designation || "—"}</span>
                    </div>
                  </td>

                  {/* Contact Info */}
                  <td className="px-[8px] py-[8px]">
                    <div className="space-y-0.5 leading-tight">
                      <div className="flex items-center gap-1 text-[10px] text-slate-700">
                        <Mail size={10} className="text-slate-400 shrink-0" />
                        <span className="truncate max-w-[130px]">{s.email ?? "—"}</span>
                        {s.isEmailVerified && (
                          <span title="Email Verified">
                            <CheckCircle2 size={11} className="text-emerald-600 shrink-0" />
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-slate-600 font-mono">
                        <Phone size={10} className="text-slate-400 shrink-0" />
                        <span>{s.phone}</span>
                        {s.isPhoneVerified && (
                          <span title="WhatsApp Verified">
                            <CheckCircle2 size={11} className="text-emerald-600 shrink-0" />
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Role */}
                  <td className="px-[7px] py-[8px]">
                    <span className="inline-block rounded-[3px] bg-[#f1f5f9] px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-700 border border-[#e2e8f0]">
                      {s.roleName ?? "—"}
                    </span>
                    {s.isCaseManager ? (
                      <span className="mt-1 block w-fit rounded-[4px] border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-700">
                        Case Manager
                      </span>
                    ) : null}
                    {s.isRequestVerifier ? (
                      <span className="mt-1 block w-fit rounded-[4px] border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-teal-700">
                        Request Verifier
                      </span>
                    ) : null}
                  </td>

                  {/* Status */}
                  <td className="px-[7px] py-[8px]">
                    <span
                      className={`inline-flex rounded-[4px] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider border ${
                        s.status === "ACTIVE"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-slate-100 text-slate-600 border-slate-200"
                      }`}
                    >
                      {s.status}
                    </span>
                    {s.twoFactor?.skip ? (
                      <span
                        title="This account signs in without two-factor. Use Require 2FA to stop that."
                        className="mt-1 block w-fit rounded-[4px] border border-red-200 bg-red-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-red-700"
                      >
                        2FA skipped
                      </span>
                    ) : s.twoFactor?.enabled ? (
                      <span className="mt-1 block w-fit rounded-[4px] border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                        2FA on
                      </span>
                    ) : null}
                  </td>

                  {/* Actions */}
                  <td className="px-[8px] py-[8px] text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => openEdit(s)}
                        className="rounded-[4px] border border-[#cbd5e1] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0f172a] hover:bg-[#f8fafc] transition-colors"
                      >
                        Edit
                      </button>
                      {s.status !== "LOCKED" && (
                        <button
                          onClick={() => handleToggleStatus(s)}
                          className={`rounded-[4px] border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                            s.status === "ACTIVE"
                              ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {s.status === "ACTIVE" ? "Deactivate" : "Activate"}
                        </button>
                      )}
                      {s.twoFactor?.skip && (
                        <button
                          onClick={() => handleRequireTwoFactor(s)}
                          className="rounded-[4px] border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700 hover:bg-red-100 transition-colors"
                        >
                          Require 2FA
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ======================================================
          CREATE / EDIT STAFF MODAL (COMPACT WIDTH: max-w-[580px])
      ====================================================== */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3">
          {/* Backdrop */}
          <div className="absolute inset-0 bg-black/40 backdrop-blur-xs" onClick={() => setModalOpen(false)} />

          {/* Modal Container: Compact width max-w-[580px] */}
          <div
            className="relative z-10 w-full max-w-[580px] max-h-[88vh] overflow-hidden rounded-[8px] border border-[#cbd5e1] bg-white shadow-2xl flex flex-col"
            style={{ boxShadow: "rgba(0, 0, 0, 0.15) 0px 10px 30px 0px" }}
          >
            {/* Modal Header: Deep petrol navy matching general-enquiries table header */}
            <div className="flex h-[38px] shrink-0 items-center justify-between bg-[#233D4D] px-3.5 text-white">
              <div className="flex items-center gap-2">
                <User size={14} className="text-white" />
                <h2 className="text-[12px] font-bold tracking-wide text-white">
                  {createdCredential
                    ? "Staff Account Created"
                    : editingId
                    ? "Edit Staff Account"
                    : "Create New Staff Account"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-5 w-5 items-center justify-center rounded text-white/80 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {/* Modal Body: Compact scrolling area */}
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-[11px]">
              {createdCredential ? (
                <div className="space-y-3 p-2">
                  <div className="flex items-center gap-2 text-emerald-700 font-semibold text-xs">
                    <CheckCircle2 size={16} />
                    <span>Account credentials generated!</span>
                  </div>
                  <p className="text-slate-600 text-[11px]">
                    Share this temporary password with <strong>{createdCredential.email}</strong>:
                  </p>
                  {createdCredential.job ? (
                    <p className="rounded-[5px] border border-indigo-200 bg-indigo-50 px-2 py-1.5 text-[10.5px] text-indigo-800">
                      {createdCredential.job === VERIFIER_SLUG ? "Request verifier" : "Case manager"}: they sign in to the Sewa Setu CRM with their mobile number and this password.
                    </p>
                  ) : null}
                  <div className="flex items-center gap-2 rounded-[5px] border border-[#cbd5e1] bg-[#f8fafc] px-3 py-1.5 font-mono text-xs">
                    <span className="flex-1 select-all font-bold text-[#0f172a]">{createdCredential.password}</span>
                    <button onClick={copyPassword} className="text-slate-500 hover:text-[#0f172a]">
                      {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {/* Photo & Signature Row (Compact side-by-side) */}
                  <div className="grid grid-cols-2 gap-2.5 rounded-[6px] border border-[#e1e5ec] bg-[#f8fafc] p-2">
                    {/* Profile Photo */}
                    <div className="flex items-center gap-2.5">
                      <div className="relative shrink-0">
                        <span className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-[#cbd5e1] bg-white text-xs font-bold text-[#233D4D] shadow-sm">
                          {form.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={form.avatarUrl} alt="" className="h-full w-full object-cover" />
                          ) : (
                            (form.name.trim()[0] ?? "?").toUpperCase()
                          )}
                        </span>
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          disabled={uploadingAvatar}
                          className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-[#cbd5e1] bg-white text-slate-700 hover:text-[#233D4D] shadow-xs"
                          aria-label="Upload photo"
                        >
                          {uploadingAvatar ? <Loader2 size={10} className="animate-spin" /> : <Camera size={10} />}
                        </button>
                        <input ref={avatarInputRef} type="file" accept="image/*" hidden onChange={handleAvatarChange} />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-[#0f172a] block">Profile Photo</span>
                        <span className="text-[8.5px] text-slate-500">Click camera</span>
                      </div>
                    </div>

                    {/* Digital Signature */}
                    <div className="flex items-center gap-2 border-l border-[#e1e5ec] pl-2.5">
                      <div
                        onClick={() => signatureInputRef.current?.click()}
                        className="flex h-10 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[4px] border border-dashed border-[#cbd5e1] bg-white hover:border-[#233D4D] text-slate-500 cursor-pointer p-0.5"
                      >
                        {form.signatureUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={form.signatureUrl} alt="Signature" className="h-full w-full object-contain" />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-[8.5px] text-slate-500">
                            {uploadingSignature ? (
                              <Loader2 size={10} className="animate-spin text-[#233D4D]" />
                            ) : (
                              <>
                                <PenTool size={10} className="mb-0.5" />
                                <span>Signature</span>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                      <input ref={signatureInputRef} type="file" accept="image/*" hidden onChange={handleSignatureChange} />
                      <div className="min-w-0">
                        <span className="text-[10px] font-bold text-[#0f172a] block">Signature</span>
                        <span className="text-[8.5px] text-slate-500">For PDF reports</span>
                      </div>
                    </div>
                  </div>

                  {/* 1. Staff Identity & Access Details */}
                  <div className="space-y-1.5">
                    <div className="flex h-[24px] items-center px-2 bg-[#f0f3f6] border border-[#e1e5ec] rounded-[4px]">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#233D4D]">
                        1. Staff Identity & Access Details
                      </span>
                    </div>

                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3">
                        <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">
                          Title
                        </label>
                        <select
                          value={form.title || "Mr."}
                          onChange={(e) => setForm({ ...form, title: e.target.value })}
                          className="h-[28px] w-full rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                        >
                          <option value="Mr.">Mr.</option>
                          <option value="Ms.">Ms.</option>
                          <option value="Mrs.">Mrs.</option>
                          <option value="Dr.">Dr.</option>
                        </select>
                      </div>

                      <div className="col-span-9">
                        <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">
                          Full Name <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="off"
                          placeholder="e.g. Rahul Sharma"
                          value={form.name}
                          onChange={(e) => setForm({ ...form, name: e.target.value })}
                          className="h-[28px] w-full rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">
                          Username
                        </label>
                        <input
                          type="text"
                          autoComplete="off"
                          placeholder="e.g. rahul_sharma"
                          value={form.username}
                          onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s+/g, "_") })}
                          className="h-[28px] w-full rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">
                          Employee ID <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="off"
                          placeholder="e.g. MS-1018"
                          value={form.employeeId}
                          onChange={(e) => setForm({ ...form, employeeId: e.target.value.toUpperCase() })}
                          className="h-[28px] w-full rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">
                          System Role <span className="text-red-500">*</span>
                        </label>
                        <select
                          required
                          value={form.roleId}
                          onChange={(e) => setForm({ ...form, roleId: e.target.value })}
                          disabled={editingManager}
                          title={editingManager ? "This person's CRM role is changed in Users & Access Control" : undefined}
                          className="h-[28px] w-full rounded-[4px] border border-[#cbd5e1] bg-white px-1.5 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none disabled:bg-[#f1f5f9]"
                        >
                          <option value="">Select role…</option>
                          {roles
                            .filter((r) => !CRM_JOB_SLUGS.has(r.slug) || me?.canMakeManagers || r._id === form.roleId)
                            .map((r) => (
                              <option key={r._id} value={r._id}>
                                {CRM_JOB_SLUGS.has(r.slug) ? `${r.name} (works in Sewa Setu CRM)` : r.name}
                              </option>
                            ))}
                        </select>
                        {jobSlugOf(form.roleId) && !editingManager ? (
                          <p className="mt-1 text-[9.5px] font-medium leading-snug text-indigo-700">{CRM_JOB_HELP[jobSlugOf(form.roleId) ?? ""]}</p>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* 2. Official Contact & OTP Verification */}
                  <div className="space-y-1.5">
                    <div className="flex h-[24px] items-center px-2 bg-[#f0f3f6] border border-[#e1e5ec] rounded-[4px]">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#233D4D]">
                        2. Official Contact & OTP Verification
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {/* Email Box */}
                      <div className="rounded-[5px] border border-[#e1e5ec] p-2 bg-[#fafbfc]">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[9px] font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1">
                            <Mail size={10} /> Official Email
                          </span>
                          {form.isEmailVerified ? (
                            <span className="inline-flex items-center gap-0.5 text-[8.5px] font-bold text-emerald-700 bg-emerald-100/80 px-1 py-0.2 rounded border border-emerald-300">
                              <CheckCircle2 size={9} /> Verified
                            </span>
                          ) : (
                            <span className="text-[8px] text-amber-700 font-semibold">Unverified</span>
                          )}
                        </div>

                        <div className="flex gap-1.5">
                          <input
                            type="email"
                            name="staff_official_email"
                            autoComplete="new-password"
                            placeholder="official@mokshasewa.org"
                            value={form.email}
                            onChange={(e) => setForm({ ...form, email: e.target.value, isEmailVerified: false })}
                            className="h-[27px] flex-1 rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10px] text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleSendEmailOtp}
                            disabled={sendingEmailOtp || form.isEmailVerified || !form.email}
                            className="h-[27px] shrink-0 rounded-[4px] bg-[#3379DE] px-2 text-[9px] font-bold text-white hover:bg-[#2563eb] disabled:opacity-50 transition-colors shadow-xs"
                          >
                            {sendingEmailOtp ? <Loader2 size={10} className="animate-spin" /> : form.isEmailVerified ? "Verified" : "Send OTP"}
                          </button>
                        </div>

                        {emailOtpSent && !form.isEmailVerified && (
                          <div className="mt-1">
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                name="staff_email_otp"
                                autoComplete="one-time-code"
                                maxLength={6}
                                placeholder="6-digit OTP"
                                value={emailOtp}
                                onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ""))}
                                className="h-[25px] flex-1 rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10px] font-mono tracking-wider focus:border-[#233D4D] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={handleVerifyEmailOtp}
                                disabled={verifyingEmailOtp || emailOtp.length < 4}
                                className="h-[25px] shrink-0 rounded-[4px] bg-[#233D4D] px-2 text-[9px] font-bold text-white hover:bg-[#1a2e3a] disabled:opacity-50"
                              >
                                {verifyingEmailOtp ? <Loader2 size={10} className="animate-spin" /> : "Verify"}
                              </button>
                            </div>
                            <div className="mt-0.5 text-[8.5px] text-slate-500">
                              <span>Check Inbox &amp; Spam folder</span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Mobile / WhatsApp Box */}
                      <div className="rounded-[5px] border border-[#e1e5ec] p-2 bg-[#fafbfc]">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[9px] font-bold uppercase tracking-wide text-slate-600 flex items-center gap-1">
                            <Phone size={10} /> Official WhatsApp
                          </span>
                          {form.isPhoneVerified ? (
                            <span className="inline-flex items-center gap-0.5 text-[8.5px] font-bold text-emerald-700 bg-emerald-100/80 px-1 py-0.2 rounded border border-emerald-300">
                              <CheckCircle2 size={9} /> Verified
                            </span>
                          ) : (
                            <span className="text-[8.5px] text-amber-700 font-semibold">Unverified</span>
                          )}
                        </div>

                        <div className="flex gap-1.5">
                          <input
                            type="tel"
                            name="staff_official_phone"
                            autoComplete="new-password"
                            placeholder="10-digit mobile"
                            value={form.phone}
                            onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10), isPhoneVerified: false })}
                            className="h-[27px] flex-1 rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10px] text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleSendPhoneOtp}
                            disabled={sendingPhoneOtp || form.isPhoneVerified || !form.phone}
                            className="h-[27px] shrink-0 rounded-[4px] bg-[#3379DE] px-2 text-[9px] font-bold text-white hover:bg-[#2563eb] disabled:opacity-50 transition-colors shadow-xs"
                          >
                            {sendingPhoneOtp ? <Loader2 size={10} className="animate-spin" /> : form.isPhoneVerified ? "Verified" : "Send OTP"}
                          </button>
                        </div>

                        {phoneOtpSent && !form.isPhoneVerified && (
                          <div className="mt-1">
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                name="staff_phone_otp"
                                autoComplete="one-time-code"
                                maxLength={6}
                                placeholder="6-digit OTP"
                                value={phoneOtp}
                                onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, ""))}
                                className="h-[25px] flex-1 rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10px] font-mono tracking-wider focus:border-[#233D4D] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={handleVerifyPhoneOtp}
                                disabled={verifyingPhoneOtp || phoneOtp.length < 4}
                                className="h-[25px] shrink-0 rounded-[4px] bg-[#233D4D] px-2 text-[9px] font-bold text-white hover:bg-[#1a2e3a] disabled:opacity-50"
                              >
                                {verifyingPhoneOtp ? <Loader2 size={10} className="animate-spin" /> : "Verify"}
                              </button>
                            </div>
                            <div className="mt-0.5 text-[8.5px] text-slate-500">
                              <span>Check WhatsApp message</span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 3. Department & Reporting Hierarchy */}
                  <div className="space-y-1.5">
                    <div className="flex h-[24px] items-center px-2 bg-[#f0f3f6] border border-[#e1e5ec] rounded-[4px]">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#233D4D]">
                        3. Department & Reporting Hierarchy
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">
                          Department
                        </label>
                        <select
                          value={form.department}
                          onChange={handleDepartmentChange}
                          className="h-[28px] w-full rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                        >
                          <option value="">Select Department…</option>
                          {departments
                            .filter((d) => d.status === "Active" || d.name === form.department)
                            .map((d) => (
                              <option key={d._id} value={d.name}>
                                {d.name}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[9px] font-bold uppercase tracking-wide text-slate-600 block mb-0.5">
                          Designation
                        </label>
                        <select
                          value={form.designation}
                          onChange={handleDesignationChange}
                          className="h-[28px] w-full rounded-[4px] border border-[#cbd5e1] bg-white px-2 text-[10.5px] font-medium text-[#0f172a] focus:border-[#233D4D] focus:outline-none"
                        >
                          <option value="">Select Designation…</option>
                          {filteredDesignations
                            .filter((d) => d.status === "Active" || d.name === form.designation)
                            .map((d) => (
                              <option key={d._id} value={d.name}>
                                {d.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>

                    {/* HOD Auto-Details Section */}
                    {form.hodName && (
                      <div className="rounded-[5px] border border-[#e1e5ec] bg-[#f0f3f6] p-2">
                        <div className="text-[8.5px] font-bold text-[#233D4D] uppercase tracking-wider mb-1 flex items-center gap-1">
                          <Building2 size={10} />
                          <span>Head of Department (Auto-fetched)</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-[9.5px]">
                          <div>
                            <span className="text-slate-400 block text-[8px]">HOD Name</span>
                            <span className="font-semibold text-[#0f172a] truncate block">{form.hodName}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[8px]">Designation</span>
                            <span className="text-slate-700 truncate block">{form.hodDesignation || "—"}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[8px]">Mobile</span>
                            <span className="text-slate-700 font-mono truncate block">{form.hodMobile || "—"}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[8px]">Email</span>
                            <span className="text-slate-700 truncate block">{form.hodEmail || "—"}</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Reporting Authority Auto-Details Section */}
                    {form.reportingToName && (
                      <div className="rounded-[5px] border border-[#e1e5ec] bg-[#f0f3f6] p-2">
                        <div className="text-[8.5px] font-bold text-[#233D4D] uppercase tracking-wider mb-1 flex items-center gap-1">
                          <UserCheck size={10} />
                          <span>Reporting Authority (Auto-fetched)</span>
                        </div>
                        <div className="grid grid-cols-4 gap-1 text-[9.5px]">
                          <div>
                            <span className="text-slate-400 block text-[8px]">Reports To</span>
                            <span className="font-semibold text-[#0f172a] truncate block">{form.reportingToName}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[8px]">Designation</span>
                            <span className="text-slate-700 truncate block">{form.reportingToDesignation || "—"}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[8px]">Mobile</span>
                            <span className="text-slate-700 font-mono truncate block">{form.reportingToMobile || "—"}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[8px]">Email</span>
                            <span className="text-slate-700 truncate block">{form.reportingToEmail || "—"}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {error && (
                    <div className="rounded-[4px] bg-red-50 p-2 text-[10px] font-semibold text-red-700 border border-red-200">
                      {error}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex h-[38px] shrink-0 items-center justify-end gap-2 border-t border-[#e1e5ec] bg-[#f8fafc] px-3.5">
              {createdCredential ? (
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-[28px] rounded-[4px] bg-[#293681] px-3.5 text-[10.5px] font-semibold text-white hover:bg-[#1f2a68] transition-colors shadow-xs"
                >
                  Done
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="h-[28px] rounded-[4px] border border-[#cbd5e1] bg-white px-3 text-[10.5px] font-semibold text-slate-700 hover:bg-[#f1f5f9] transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={editingId ? handleSaveEdit : handleInvite}
                    disabled={saving}
                    className="flex h-[28px] items-center gap-1.5 rounded-[4px] bg-[#293681] px-3.5 text-[10.5px] font-semibold text-white hover:bg-[#1f2a68] disabled:opacity-60 transition-colors shadow-xs"
                  >
                    {saving && <Loader2 size={11} className="animate-spin" />}
                    <span>{editingId ? "Save Changes" : "Create Staff Account"}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
