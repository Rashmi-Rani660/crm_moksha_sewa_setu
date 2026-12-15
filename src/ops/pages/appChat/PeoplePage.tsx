"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "@/ops/OpsLink";
import { useSearchParams } from "@/ops/opsNavigation";
import { Download, HandHeart, MessagesSquare, Phone, RefreshCw, Search, ShieldCheck, UsersRound, Wifi } from "lucide-react";
import {
  PageHeader,
  PanelHeader,
  actionBtn,
  iconBtn,
  mutedText,
  outlineBtn,
  panel,
  ringShadow,
  rowText,
  searchInput,
  tbody,
  th,
  theadRow,
  tr,
} from "@/ops/components/chatbot/chatbotTheme";
import DateRangeFilter, { resolveRange, type DateRange } from "@/ops/components/chatbot/DateRangeFilter";
import { downloadCsv, formatDateTime, timeAgo } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, SkeletonRows, StatCard, useTeamData, PersonAvatar, ROLE_STYLE, RoleBadge, SampleDataBanner, SourceChip, presenceLabel } from "@/ops/components/teamMessages/teamMessagesUi";
import { ATTENTION_MIN, duration, teamMessagesApi, type TeamPersonStats, type TeamRole } from "@/ops/lib/teamMessagesApi";

/*
 * Volunteer-Staff Messages → Staff & Volunteers: everyone who can use the apps' team chat, how much each one uses it
 * (chats, messages, files, voice messages) and who is online now.
 */

type RoleFilter = TeamRole | "all";
type SortKey = "messagesSent" | "conversations" | "filesShared" | "lastActiveAt" | "name" | "avgReplyMin";

export default function TeamPeoplePage() {
  return (
    <Suspense fallback={<div className={`p-[20px] ${mutedText}`}>Loading…</div>}>
      <People />
    </Suspense>
  );
}

function People() {
  const params = useSearchParams();
  const [range, setRange] = useState<DateRange>({ key: "30d" });
  const [role, setRole] = useState<RoleFilter>((params.get("role") as RoleFilter) || "all");
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("messagesSent");
  const [reload, setReload] = useState(0);
  const { data: rows, source, error, loading } = useTeamData(
    `${JSON.stringify(range)}|${reload}`,
    () => teamMessagesApi.people(resolveRange(range)),
    [] as TeamPersonStats[],
    "Could not load the staff and volunteers."
  );

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return rows
      .filter(
        (p) =>
          (role === "all" || p.role === role) &&
          (!onlineOnly || p.online) &&
          (!needle || [p.name, p.designation, p.department, p.phone].some((x) => (x || "").toLowerCase().includes(needle)))
      )
      .sort((a, b) =>
        sort === "name"
          ? a.name.localeCompare(b.name)
          : sort === "lastActiveAt"
            ? (b.lastActiveAt ?? "").localeCompare(a.lastActiveAt ?? "")
            : sort === "avgReplyMin"
              ? // Slowest first: who needs a nudge
                (b.avgReplyMin ?? -1) - (a.avgReplyMin ?? -1)
              : b[sort] - a[sort]
      );
  }, [rows, role, onlineOnly, search, sort]);

  const n = (fn: (p: TeamPersonStats) => boolean) => (loading ? "—" : String(rows.filter(fn).length));

  const exportCsv = () =>
    downloadCsv("team-chat-people", [
      ["Name", "Role", "Designation", "Department / Area", "Phone", "Status", "Chats", "Messages sent", "Files shared", "Voice messages", "Avg. reply", "Late replies (30m+)", "Last active"],
      ...shown.map((p) => [
        p.name,
        ROLE_STYLE[p.role].label,
        p.designation ?? "",
        p.department ?? "",
        p.phone ?? "",
        presenceLabel(p, timeAgo),
        p.conversations,
        p.messagesSent,
        p.filesShared,
        p.voiceMessages,
        p.avgReplyMin == null ? "" : duration(p.avgReplyMin),
        p.slowReplies ?? 0,
        formatDateTime(p.lastActiveAt),
      ]),
    ]);

  const sortBtn = (key: SortKey, label: string) => (
    <button type="button" onClick={() => setSort(key)} className={`${th} !px-0 underline-offset-2 hover:underline ${sort === key ? "!text-[#ffb27a]" : ""}`}>
      {label}
      {sort === key && " ↓"}
    </button>
  );

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={UsersRound}
        title={
          <span className="flex items-center gap-[10px]">
            Staff &amp; Volunteers <SourceChip source={source} />
          </span>
        }
        sub="Who uses the team chat, how much, and who is online now"
      >
        <DateRangeFilter value={range} onChange={setRange} />
        <button type="button" onClick={() => setReload((k) => k + 1)} aria-label="Refresh" className={iconBtn}>
          <RefreshCw className={`h-[13px] w-[13px] ${loading ? "animate-spin" : ""}`} />
        </button>
        <button type="button" onClick={exportCsv} disabled={!shown.length} className={outlineBtn}>
          <Download className="h-[12px] w-[12px]" /> Export
        </button>
      </PageHeader>

      {source === "sample" && <SampleDataBanner />}
      {error && (
        <div className="mb-[12px]">
          <ErrorBox message={error} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-[10px] md:grid-cols-4">
        {/* Everyone clears every filter; Staff / Volunteers clicked again go back to everyone (like Online Now) */}
        <StatCard
          title="Everyone"
          value={n(() => true)}
          icon={UsersRound}
          tone="navy"
          onClick={() => {
            setRole("all");
            setOnlineOnly(false);
          }}
          active={role === "all" && !onlineOnly}
        />
        <StatCard title="Staff" value={n((p) => p.role === "staff")} icon={ShieldCheck} tone="blue" onClick={() => setRole((r) => (r === "staff" ? "all" : "staff"))} active={role === "staff"} />
        <StatCard title="Volunteers" value={n((p) => p.role === "volunteer")} icon={HandHeart} tone="green" onClick={() => setRole((r) => (r === "volunteer" ? "all" : "volunteer"))} active={role === "volunteer"} />
        <StatCard title="Online Now" value={n((p) => !!p.online)} icon={Wifi} tone="orange" onClick={() => setOnlineOnly((o) => !o)} active={onlineOnly} />
      </div>

      <section className={`mt-[14px] ${panel}`} style={ringShadow}>
        <PanelHeader icon={UsersRound} title="People" sub={loading ? "Loading…" : `${shown.length} shown`}>
          <div className="flex flex-wrap items-center gap-[6px]">
            <div className="flex gap-[2px] rounded-[6px] border border-[#e8e5df] bg-white p-[2px]">
              {(["all", "staff", "volunteer"] as RoleFilter[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`rounded-[4px] px-[9px] py-[3px] text-[8px] font-semibold transition ${role === r ? "bg-[#0A2B5E] text-white" : "text-[#334155] hover:bg-slate-50"}`}
                >
                  {r === "all" ? "All" : ROLE_STYLE[r].label}
                </button>
              ))}
            </div>
            <div className="relative w-[220px]">
              <Search className="pointer-events-none absolute left-[9px] top-1/2 h-[13px] w-[13px] -translate-y-1/2 text-[#94a3b8]" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, designation, area, phone…" className={`${searchInput} !h-[28px]`} />
            </div>
          </div>
        </PanelHeader>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left">
            <thead>
              <tr className={theadRow}>
                <th className={th}>{sortBtn("name", "Person")}</th>
                <th className={th}>Role</th>
                <th className={th}>Phone</th>
                <th className={th}>Status</th>
                <th className={`${th} text-center`}>{sortBtn("conversations", "Chats")}</th>
                <th className={`${th} text-center`}>{sortBtn("messagesSent", "Messages")}</th>
                <th className={`${th} text-center`}>{sortBtn("filesShared", "Files")}</th>
                <th className={`${th} text-center`}>Voice</th>
                <th className={th}>{sortBtn("avgReplyMin", "Avg. Reply")}</th>
                <th className={th}>{sortBtn("lastActiveAt", "Last Active")}</th>
                <th className={`${th} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody className={tbody}>
              {shown.map((p) => {
                const max = Math.max(1, ...rows.map((r) => r.messagesSent));
                return (
                  <tr key={p.id} className={tr}>
                    <td className="px-[12px] py-[8px]">
                      <div className="flex items-center gap-[9px]">
                        <PersonAvatar person={p} size={32} />
                        <div className="min-w-0">
                          <p className={`truncate ${rowText}`}>{p.name}</p>
                          <p className={`truncate ${mutedText}`}>{[p.designation, p.department].filter(Boolean).join(" · ")}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <RoleBadge role={p.role} />
                    </td>
                    <td className="whitespace-nowrap px-[12px] py-[8px]">
                      {p.phone ? (
                        <a href={`tel:${p.phone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-[4px] text-[8.5px] font-semibold text-[#134698] hover:underline">
                          <Phone className="h-[10px] w-[10px]" /> {p.phone}
                        </a>
                      ) : (
                        <span className={mutedText}>—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-[12px] py-[8px]">
                      <span className={`inline-flex items-center gap-[5px] text-[8px] font-semibold ${p.online ? "text-[#15803d]" : "text-[#64748b]"}`}>
                        <span className={`h-[7px] w-[7px] rounded-full ${p.online ? "bg-[#22c55e]" : "bg-[#cbd5e1]"}`} />
                        {presenceLabel(p, timeAgo)}
                      </span>
                    </td>
                    <td className={`px-[12px] py-[8px] text-center ${rowText}`}>{p.conversations}</td>
                    <td className="px-[12px] py-[8px]">
                      <div className="flex items-center justify-center gap-[6px]">
                        <span className="h-[5px] w-[44px] overflow-hidden rounded-full bg-[#edf2f8]">
                          <span className="block h-full rounded-full bg-[#fd6e15]" style={{ width: `${(p.messagesSent / max) * 100}%` }} />
                        </span>
                        <span className={`w-[22px] ${rowText}`}>{p.messagesSent}</span>
                      </div>
                    </td>
                    <td className={`px-[12px] py-[8px] text-center ${rowText}`}>{p.filesShared}</td>
                    <td className={`px-[12px] py-[8px] text-center ${rowText}`}>{p.voiceMessages}</td>
                    <td className="whitespace-nowrap px-[12px] py-[8px]">
                      {p.avgReplyMin == null ? (
                        <span className={mutedText}>—</span>
                      ) : (
                        <span className="flex flex-col">
                          <span className={`text-[8.5px] font-bold ${p.avgReplyMin > ATTENTION_MIN ? "text-[#c62828]" : p.avgReplyMin > 10 ? "text-[#b45309]" : "text-[#23714a]"}`}>{duration(p.avgReplyMin)}</span>
                          {!!p.slowReplies && <span className="text-[7px] font-semibold text-[#c62828]">{p.slowReplies} late (30m+)</span>}
                        </span>
                      )}
                    </td>
                    <td className={`whitespace-nowrap px-[12px] py-[8px] ${mutedText}`}>{p.lastActiveAt ? timeAgo(p.lastActiveAt) : "—"}</td>
                    <td className="px-[12px] py-[8px] text-right">
                      <Link
                        href={`/team-messages/conversations?q=${encodeURIComponent(p.name)}`}
                        className={`${actionBtn("blue")} ${p.conversations ? "" : "pointer-events-none opacity-40"}`}
                      >
                        <MessagesSquare className="h-[11px] w-[11px]" /> Chats
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {loading && rows.length === 0 && (
                <tr>
                  <td colSpan={11}>
                    <SkeletonRows rows={6} />
                  </td>
                </tr>
              )}
              {!loading && shown.length === 0 && (
                <tr>
                  <td colSpan={11} className={`px-[12px] py-[24px] text-center ${mutedText}`}>
                    Nobody matches.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
