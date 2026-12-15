"use client";

import { useState } from "react";
import { Archive, CalendarClock, CheckCircle2, FileText, HardDrive, Image as ImageIcon, Lock, Mic, RefreshCw, Save, Trash2, Undo2, Video } from "lucide-react";
import { PageHeader, PanelHeader, iconBtn, mutedText, outlineBtn, panel, primaryBtn, ringShadow, rowText } from "@/ops/components/chatbot/chatbotTheme";
import { formatDateTime } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, SampleDataBanner, Skeleton, SourceChip, StatCard, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import { fileSize } from "@/ops/lib/teamMessagesApi";
import { teamExtrasApi, type RetentionPolicy, type StorageUsage } from "@/ops/lib/teamMessagesExtras";
import { errorMessage } from "@/ops/lib/errorMessage";

/*
 * Volunteer-Staff Messages → File Retention: how long photos, videos, voice messages and documents sent in team chats
 * are kept, and how soon files the sender unshared are removed. A nightly job (backend) applies it; text messages and
 * files of open cases can be kept for ever.
 */

const CHOICES = [30, 60, 90, 180, 365, 730, 0];
const choiceLabel = (d: number) => (d === 0 ? "Keep for ever" : d >= 365 ? `${d / 365} year${d === 365 ? "" : "s"}` : `${d} days`);

const KIND_ROWS = [
  { key: "photoDays", label: "Photos", icon: ImageIcon, color: "#134698", kind: "photo" },
  { key: "videoDays", label: "Videos", icon: Video, color: "#e85a05", kind: "video" },
  { key: "voiceDays", label: "Voice messages", icon: Mic, color: "#23714a", kind: "voice" },
  { key: "documentDays", label: "Documents", icon: FileText, color: "#0A2B5E", kind: "document" },
] as const;

type Data = { policy: RetentionPolicy; usage: StorageUsage } | null;

export default function TeamRetentionPage() {
  const [reload, setReload] = useState(0);
  const { data, source, error, loading } = useTeamData(`${reload}`, () => teamExtrasApi.retention(), null as Data, "Could not load the retention settings.");
  const [saved, setSaved] = useState<Data>(null);
  const [draft, setDraft] = useState<RetentionPolicy | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [justSaved, setJustSaved] = useState(false);

  const current = saved ?? data;
  const policy = draft ?? current?.policy ?? null;
  const usage = current?.usage;
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(current?.policy);
  const set = (patch: Partial<RetentionPolicy>) => {
    if (!policy) return;
    setDraft({ ...policy, ...patch });
    setJustSaved(false);
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    setSaveError("");
    try {
      const r = await teamExtrasApi.saveRetention(draft);
      setSaved(r.data);
      setDraft(null);
      setJustSaved(true);
    } catch (e) {
      setSaveError(errorMessage(e) || "Could not save the settings.");
    } finally {
      setSaving(false);
    }
  };

  const total = usage?.totalBytes ?? 0;

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={Archive}
        title={
          <span className="flex items-center gap-[10px]">
            File Retention <SourceChip source={source} />
          </span>
        }
        sub="How long files sent in staff-volunteer chats are kept before they are removed"
      >
        <button type="button" onClick={() => setReload((k) => k + 1)} aria-label="Refresh" className={iconBtn}>
          <RefreshCw className={`h-[13px] w-[13px] ${loading ? "animate-spin" : ""}`} />
        </button>
      </PageHeader>

      {source === "sample" && <SampleDataBanner />}
      {(error || saveError) && (
        <div className="mb-[12px]">
          <ErrorBox message={error || saveError} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-[10px] md:grid-cols-4">
        <StatCard title="Storage Used" value={usage ? fileSize(total) : "—"} icon={HardDrive} tone="navy" note={usage ? `${usage.byKind.reduce((s, k) => s + k.files, 0)} files` : undefined} />
        <StatCard title="Due for Removal" value={usage ? String(usage.dueForRemoval.files) : "—"} icon={Trash2} tone="red" note={usage ? `${fileSize(usage.dueForRemoval.bytes)} at the next run` : undefined} />
        <StatCard title="Next Clean-up" value={usage ? new Date(usage.nextRunAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "—"} icon={CalendarClock} tone="blue" note={usage ? formatDateTime(usage.nextRunAt) : undefined} />
        <StatCard title="Last Clean-up" value={usage?.lastRun ? fileSize(usage.lastRun.freedBytes) : "—"} icon={CheckCircle2} tone="green" note={usage?.lastRun ? `${usage.lastRun.removedFiles} files removed` : "Freed"} />
      </div>

      <div className="mt-[14px] grid gap-[14px] xl:grid-cols-[1.3fr_1fr]">
        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Archive} title="Retention Rules" sub={policy?.updatedAt ? `Last changed by ${policy.updatedBy} · ${formatDateTime(policy.updatedAt)}` : undefined}>
            {policy && (
              <label className="flex cursor-pointer items-center gap-[6px] text-[8.5px] font-semibold text-[#0A2B5E]">
                Auto clean-up
                <button type="button" role="switch" aria-checked={policy.enabled} onClick={() => set({ enabled: !policy.enabled })} className={`relative h-[16px] w-[30px] rounded-full transition ${policy.enabled ? "bg-[#23714a]" : "bg-[#cbd5e1]"}`}>
                  <span className={`absolute top-[2px] h-[12px] w-[12px] rounded-full bg-white shadow transition-all ${policy.enabled ? "left-[16px]" : "left-[2px]"}`} />
                </button>
              </label>
            )}
          </PanelHeader>
          {!policy ? (
            <div className="space-y-[10px] p-[14px]">
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} className="h-[36px] w-full" />
              ))}
            </div>
          ) : (
            <div className={`divide-y divide-[#f0f0ec] ${policy.enabled ? "" : "opacity-55"}`}>
              {KIND_ROWS.map((r) => (
                <div key={r.key} className="flex items-center gap-[10px] px-[14px] py-[10px]">
                  <span className="grid h-[30px] w-[30px] place-items-center rounded-[8px]" style={{ background: `${r.color}14`, color: r.color }}>
                    <r.icon className="h-[14px] w-[14px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={rowText}>{r.label}</p>
                    <p className={mutedText}>Removed after this long</p>
                  </div>
                  <DaysPicker value={policy[r.key]} onChange={(v) => set({ [r.key]: v } as Partial<RetentionPolicy>)} disabled={!policy.enabled} />
                </div>
              ))}
              <div className="flex items-center gap-[10px] px-[14px] py-[10px]">
                <span className="grid h-[30px] w-[30px] place-items-center rounded-[8px] bg-[#fef2f2] text-[#c62828]">
                  <Undo2 className="h-[14px] w-[14px]" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={rowText}>Unshared files</p>
                  <p className={mutedText}>Files the sender took back — removed from storage after</p>
                </div>
                <select
                  value={policy.unsharedDays}
                  disabled={!policy.enabled}
                  onChange={(e) => set({ unsharedDays: Number(e.target.value) })}
                  className="h-[30px] rounded-[6px] border border-[#e8e5df] bg-white px-[8px] text-[8.5px] font-semibold text-[#1e293b] outline-none"
                >
                  {[1, 3, 7, 15, 30].map((d) => (
                    <option key={d} value={d}>
                      {d} day{d === 1 ? "" : "s"}
                    </option>
                  ))}
                </select>
              </div>
              <Check on={policy.keepOpenCases} onChange={(v) => set({ keepOpenCases: v })} title="Keep files of open cases" sub="Nothing is removed while its case is still open" disabled={!policy.enabled} />
              <Check on={policy.keepText} onChange={(v) => set({ keepText: v })} title="Keep text messages for ever" sub="Only files are removed; the chat text stays" disabled={!policy.enabled} />
            </div>
          )}
          <div className="flex items-center justify-between gap-[10px] border-t border-[#f0f0ec] px-[14px] py-[10px]">
            <p className={mutedText}>{justSaved ? "✓ Saved. The next clean-up uses these rules." : dirty ? "You have unsaved changes." : "Clean-up runs every night at 3 AM."}</p>
            <div className="flex gap-[6px]">
              {dirty && (
                <button type="button" onClick={() => setDraft(null)} className={outlineBtn}>
                  Discard
                </button>
              )}
              <button type="button" onClick={save} disabled={!dirty || saving} className={primaryBtn}>
                {saving ? <RefreshCw className="h-[12px] w-[12px] animate-spin" /> : <Save className="h-[12px] w-[12px]" />} Save rules
              </button>
            </div>
          </div>
        </section>

        <section className={panel} style={ringShadow}>
          <PanelHeader icon={HardDrive} title="Storage by Type" sub={usage ? fileSize(total) : undefined} />
          <div className="space-y-[12px] p-[14px]">
            {usage && (
              <div className="flex h-[12px] overflow-hidden rounded-full bg-[#edf2f8]">
                {usage.byKind.map((k) => {
                  const row = KIND_ROWS.find((r) => r.kind === k.kind)!;
                  return <span key={k.kind} title={`${row.label} · ${fileSize(k.bytes)}`} style={{ width: `${(k.bytes / total) * 100}%`, background: row.color }} />;
                })}
              </div>
            )}
            {!usage && <Skeleton className="h-[12px] w-full" />}
            {usage?.byKind.map((k) => {
              const row = KIND_ROWS.find((r) => r.kind === k.kind)!;
              return (
                <div key={k.kind} className="flex items-center gap-[8px]">
                  <span className="h-[9px] w-[9px] rounded-[3px]" style={{ background: row.color }} />
                  <span className={`flex-1 ${rowText}`}>{row.label}</span>
                  <span className={mutedText}>{k.files} files</span>
                  <span className="w-[64px] text-right text-[8.5px] font-bold text-[#0A2B5E]">{fileSize(k.bytes)}</span>
                </div>
              );
            })}
            <div className="flex items-start gap-[8px] rounded-[8px] border border-[#e2e8f0] bg-[#f8fafc] p-[10px]">
              <Lock className="mt-[1px] h-[12px] w-[12px] shrink-0 text-[#0A2B5E]" />
              <p className="text-[8px] leading-[1.5] text-[#334155]">
                Removed files cannot be brought back. Documents that belong to a case are also saved in the case&apos;s own documents, so removing them here does not remove them
                from the case.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function DaysPicker({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-[30px] w-[130px] rounded-[6px] border border-[#e8e5df] bg-white px-[8px] text-[8.5px] font-semibold text-[#1e293b] outline-none focus:border-[#134698]/40"
    >
      {(CHOICES.includes(value) ? CHOICES : [...CHOICES, value].sort((a, b) => a - b)).map((d) => (
        <option key={d} value={d}>
          {choiceLabel(d)}
        </option>
      ))}
    </select>
  );
}

function Check({ on, onChange, title, sub, disabled }: { on: boolean; onChange: (v: boolean) => void; title: string; sub: string; disabled?: boolean }) {
  return (
    <label className={`flex items-center gap-[10px] px-[14px] py-[10px] ${disabled ? "" : "cursor-pointer"}`}>
      <input type="checkbox" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-[14px] w-[14px] accent-[#0A2B5E]" />
      <span className="min-w-0 flex-1">
        <span className={`block ${rowText}`}>{title}</span>
        <span className={`block ${mutedText}`}>{sub}</span>
      </span>
    </label>
  );
}
