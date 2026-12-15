"use client";

import { useMemo, useState } from "react";
import Link from "@/ops/OpsLink";
import {
  ArrowRight,
  Clock3,
  HandHeart,
  Headphones,
  ListTree,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  Radio,
  RefreshCw,
  ShieldCheck,
  Timer,
  TrendingUp,
  Trophy,
  Unplug,
  UsersRound,
  Workflow,
} from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BADGE, PageHeader, PanelHeader, actionBtn, badge, iconBtn, mutedText, panel, primaryBtn, ringShadow, rowText, tbody, th, theadRow, tr } from "@/ops/components/chatbot/chatbotTheme";
import { daysInRange, resolveRange, type RangeKey } from "@/ops/components/chatbot/DateRangeFilter";
import { formatDateTime, timeAgo } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, PersonAvatar, SkeletonRows, SourceChip, StatCard, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import { PAIR_LABEL } from "@/ops/lib/teamMessagesApi";
import { CallLength, CallParties, CallsSampleBanner, OUTCOME_STYLE, OutcomeBadge, RecordingBadge, RoleLegend, RolePill } from "@/ops/components/teamCalls/teamCallsUi";
import { OUTCOME_LABEL, endReasonLabel, outcomeOf, talkTime, teamCallsApi, type AdminTeamCall, type TeamCallPersonStats, type TeamCallStats } from "@/ops/lib/teamCallsApi";

/*
 * Moksha Sewa Calls → Overview: how the team uses the in-app audio calls of the two mobile apps (who calls whom, how
 * many get answered, how long they talk, when), the calls going on now and the latest calls. Laid out like Messages
 * Overview.
 */

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "all", label: "All Time" },
];

const PAIR_COLORS = { "staff-volunteer": "#fd6e15", "staff-staff": "#0A2B5E", "volunteer-volunteer": "#23714a", "volunteer-staff": "#fd6e15" } as const;

const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;

export default function TeamCallsOverviewPage() {
  const [range, setRange] = useState<RangeKey>("7d");
  const [reload, setReload] = useState(0);
  const { data, source, error, loading } = useTeamData(
    `${range}|${reload}`,
    async () => {
      const q = resolveRange({ key: range });
      const [s, c, p, now] = await Promise.all([
        teamCallsApi.stats(q),
        teamCallsApi.list({ ...q, limit: 8 }),
        teamCallsApi.people(q),
        teamCallsApi.list({ outcome: "ongoing", limit: 10 }),
      ]);
      const live = [s, c, p, now].every((x) => x.source === "live");
      return { data: { stats: s.data, recent: c.data.items, people: p.data, ongoing: now.data.items }, source: live ? "live" : "sample" } as const;
    },
    { stats: null as TeamCallStats | null, recent: [] as AdminTeamCall[], people: [] as TeamCallPersonStats[], ongoing: [] as AdminTeamCall[] },
    "Could not load the call history."
  );
  const { stats, recent, people, ongoing } = data;
  const t = stats?.totals;
  const v = (n?: number) => (loading || n === undefined ? "—" : n.toLocaleString("en-IN"));

  const daily = useMemo(() => {
    const byDay = new Map((stats?.daily ?? []).map((d) => [d.date, d]));
    return daysInRange({ key: range }, stats?.daily?.[0]?.date).map((date) => ({
      day: new Date(`${date}T00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      Answered: byDay.get(date)?.completed ?? 0,
      "Not answered": byDay.get(date)?.notAnswered ?? 0,
    }));
  }, [stats, range]);

  const outcomes = stats?.byOutcome ?? [];
  const outcomeMax = Math.max(1, ...outcomes.map((o) => o.calls));
  const hourly = (stats?.hourly ?? []).filter((h) => h.hour >= 6 && h.hour <= 23).map((h) => ({ ...h, label: hourLabel(h.hour) }));
  const busiest = (stats?.hourly ?? []).reduce((best, h) => (h.calls > best.calls ? h : best), { hour: -1, calls: 0 });
  const pairTotal = Math.max(1, (stats?.byPair ?? []).reduce((s, p) => s + p.calls, 0));
  const topPeople = people.filter((p) => p.made + p.received > 0).slice(0, 5);
  const reasons = (stats?.endReasons ?? []).slice(0, 6);
  const reasonMax = Math.max(1, ...reasons.map((r) => r.calls));

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={PhoneCall}
        title={
          <span className="flex items-center gap-[10px]">
            Calls Overview <SourceChip source={source} />
          </span>
        }
        sub="In-app audio calls between staff and volunteers — Moksha Sewa & Moksha Sewa Volunteer apps"
      >
        <div className="flex items-center gap-[2px] rounded-[6px] border border-[#e8e5df] bg-[#fafafa] p-[3px]" style={ringShadow}>
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              className={`whitespace-nowrap rounded-[5px] px-[9px] py-[4px] text-[8.5px] font-semibold transition ${
                range === r.key ? "bg-[#0A2B5E] text-white shadow-[0_3px_8px_rgba(10,43,94,0.25)]" : "text-[#334155] hover:bg-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setReload((k) => k + 1)} aria-label="Refresh" className={iconBtn}>
          <RefreshCw className={`h-[13px] w-[13px] ${loading ? "animate-spin" : ""}`} />
        </button>
        <Link href="/team-calls/history" className={primaryBtn}>
          <ListTree className="h-[12px] w-[12px]" /> Call History
        </Link>
      </PageHeader>

      {source === "sample" && <CallsSampleBanner />}
      {error && (
        <div className="mb-[12px]">
          <ErrorBox message={error} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      {/* ── KPI cards ── */}
      <div className="grid shrink-0 grid-cols-2 gap-[10px] md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        <StatCard title="Total Calls" value={v(t?.calls)} icon={PhoneCall} tone="navy" note="Placed in the apps" href="/team-calls/history" />
        <StatCard title="Answered Calls" value={v(t?.completed)} icon={PhoneIncoming} tone="green" note="Picked up and talked" href="/team-calls/history?outcome=completed" />
        <StatCard title="Not Answered" value={v(t?.notAnswered)} icon={PhoneMissed} tone="red" note="Missed, busy, unreachable" href="/team-calls/history?outcome=not_answered" />
        <StatCard title="Declined" value={v(t?.declined)} icon={PhoneOff} tone="orange" note="Receiver declined" href="/team-calls/history?outcome=declined" />
        <StatCard title="Answer Rate" value={loading || !t ? "—" : `${t.answerRate}%`} icon={TrendingUp} tone="blue" note="Answered out of all calls" />
        <StatCard title="Total Talk Time" value={loading || !t ? "—" : talkTime(t.talkSec)} icon={Clock3} tone="navy" note="Across answered calls" />
        <StatCard title="Avg. Call Length" value={loading || !t ? "—" : talkTime(t.avgTalkSec)} icon={Timer} tone="blue" note={t ? `Longest ${talkTime(t.longestSec)}` : "Per answered call"} />
        <StatCard title="Avg. Time to Answer" value={loading || !t ? "—" : `${t.avgRingSec} sec`} icon={PhoneIncoming} tone="green" note="Ringing before pick-up" />
        <StatCard title="Staff ↔ Volunteer" value={v(t?.staffVolunteerCalls)} icon={Workflow} tone="orange" note="Field coordination calls" href="/team-calls/history?type=staff-volunteer" />
        <StatCard title="Staff Calling" value={v(t?.staffActive)} icon={ShieldCheck} tone="navy" note="Made at least one call" href="/team-calls/people?role=staff" />
        <StatCard title="Volunteers Calling" value={v(t?.volunteersActive)} icon={HandHeart} tone="green" note="Made at least one call" href="/team-calls/people?role=volunteer" />
        <StatCard title="Recordings" value={v(t?.recordings)} icon={Headphones} tone="blue" note="Answered calls recorded" href="/team-calls/recordings" />
      </div>

      {/* ── Day-wise chart + calls going on now ── */}
      <div className="mt-[14px] grid gap-[14px] xl:grid-cols-[1.6fr_1fr]">
        <section className={panel} style={ringShadow}>
          <PanelHeader icon={TrendingUp} title="Day-wise Calls" sub="Answered and not answered per day" />
          <div className="flex flex-col px-[14px] pb-[6px] pt-[6px]">
            <div className="flex items-center justify-end gap-[16px] text-[8.5px] font-semibold text-[#334155]">
              <span className="flex items-center gap-[6px]">
                <span className="h-[8px] w-[8px] rounded-full bg-[#23714a]" /> Answered
              </span>
              <span className="flex items-center gap-[6px]">
                <span className="h-[8px] w-[8px] rounded-full bg-[#c62828]" /> Not answered
              </span>
            </div>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 14, right: 16, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tcAnswered" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#23714a" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#23714a" stopOpacity={0.03} />
                    </linearGradient>
                    <linearGradient id="tcMissed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#c62828" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="#c62828" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#eef0f2" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#475569" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} dy={6} minTickGap={12} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#e8e5df" }} />
                  <Area type="monotone" dataKey="Answered" stroke="#23714a" strokeWidth={2.2} fill="url(#tcAnswered)" dot={{ r: 3.5, fill: "#23714a", stroke: "#fff", strokeWidth: 1.5 }} isAnimationActive={false} />
                  <Area type="monotone" dataKey="Not answered" stroke="#c62828" strokeWidth={2.2} fill="url(#tcMissed)" dot={{ r: 3.5, fill: "#c62828", stroke: "#fff", strokeWidth: 1.5 }} isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Radio} iconBg="bg-[#1565c0]" title="On a Call Now" sub={`${ongoing.length} going on`} link={{ href: "/team-calls/history?outcome=ongoing", label: "View" }} />
          <div className="flex flex-1 flex-col divide-y divide-[#f0f0ec] overflow-y-auto px-[12px] py-[2px]">
            {loading && ongoing.length === 0 && <SkeletonRows rows={3} />}
            {ongoing.map((c) => (
              <Link key={c.id} href={`/team-calls/history?id=${c.id}`} className="flex items-center gap-[10px] py-[9px] transition hover:bg-slate-50">
                <div className="min-w-0 flex-1">
                  <CallParties call={c} />
                </div>
                <span className="flex shrink-0 flex-col items-end gap-[3px]">
                  <OutcomeBadge call={c} />
                  <CallLength call={c} className="text-[8px] font-bold" />
                </span>
              </Link>
            ))}
            {!loading && ongoing.length === 0 && (
              <div className="flex flex-1 flex-col items-center justify-center gap-[6px] py-[24px] text-center">
                <span className="grid h-[38px] w-[38px] place-items-center rounded-full bg-[#eef3fb] text-[#0A2B5E]">
                  <PhoneCall className="h-[18px] w-[18px]" />
                </span>
                <p className={rowText}>Nobody is on a call</p>
                <p className={mutedText}>Calls ringing or going on right now show up here.</p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ── How calls ended · who calls whom · busiest hours · most active ── */}
      <div className="mt-[14px] grid gap-[14px] lg:grid-cols-2 2xl:grid-cols-4">
        <section className={panel} style={ringShadow}>
          <PanelHeader icon={PhoneCall} iconBg="bg-[#fd6e15]" title="How Calls Went" sub={`${v(t?.calls)} calls`} />
          <div className="flex flex-1 flex-col justify-around gap-[9px] px-[14px] py-[12px]">
            {outcomes.map((o) => {
              const { icon: Icon, badge: tone, color } = OUTCOME_STYLE[o.outcome];
              return (
                <Link key={o.outcome} href={`/team-calls/history?outcome=${o.outcome}`} className="flex items-center gap-[10px] rounded-[5px] transition hover:bg-slate-50">
                  <span className={`grid h-[24px] w-[24px] shrink-0 place-items-center rounded-[6px] border ${tone}`}>
                    <Icon className="h-[12px] w-[12px]" />
                  </span>
                  <span className={`w-[82px] shrink-0 ${rowText}`}>{OUTCOME_LABEL[o.outcome]}</span>
                  <span className="h-[7px] flex-1 overflow-hidden rounded-full bg-[#edf2f8]">
                    <span className="block h-full rounded-full" style={{ width: `${(o.calls / outcomeMax) * 100}%`, background: color }} />
                  </span>
                  <span className={`w-[32px] text-right ${rowText}`}>{loading ? "—" : o.calls}</span>
                </Link>
              );
            })}
            {!loading && outcomes.length === 0 && <p className={mutedText}>No calls in this period.</p>}
          </div>
        </section>

        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Workflow} title="Who Calls Whom" sub={`${v(t?.calls)} calls`} />
          <div className="flex flex-1 flex-col gap-[12px] px-[14px] py-[14px]">
            <div className="flex h-[12px] overflow-hidden rounded-full bg-[#edf2f8]">
              {(stats?.byPair ?? []).map((p) => (
                <span key={p.pairType} style={{ width: `${(p.calls / pairTotal) * 100}%`, background: PAIR_COLORS[p.pairType] }} />
              ))}
            </div>
            {(stats?.byPair ?? []).map((p) => (
              <Link
                key={p.pairType}
                href={`/team-calls/history?type=${p.pairType}`}
                className="flex items-center gap-[10px] rounded-[6px] px-[6px] py-[5px] transition hover:bg-slate-50"
              >
                <span className="h-[10px] w-[10px] shrink-0 rounded-[3px]" style={{ background: PAIR_COLORS[p.pairType] }} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate ${rowText}`}>{PAIR_LABEL[p.pairType]}</span>
                  <span className={`block ${mutedText}`}>{talkTime(p.talkSec)} talked</span>
                </span>
                <span className={rowText}>{p.calls}</span>
                <span className={`w-[34px] text-right ${mutedText}`}>{Math.round((p.calls / pairTotal) * 100)}%</span>
              </Link>
            ))}
            {!loading && !stats?.byPair?.length && <p className={mutedText}>No calls in this period.</p>}
          </div>
        </section>

        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Clock3} iconBg="bg-[#134698]" title="Busiest Hours" sub={busiest.hour >= 0 && busiest.calls > 0 ? `peak ${hourLabel(busiest.hour)}` : undefined} />
          <div className="h-[190px] px-[8px] pb-[6px] pt-[10px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourly} margin={{ top: 4, right: 6, left: -26, bottom: 0 }}>
                <CartesianGrid stroke="#eef0f2" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#475569" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} interval={2} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#475569" }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "#f1f5f9" }} contentStyle={{ fontSize: 12, borderRadius: 8, borderColor: "#e8e5df" }} />
                <Bar dataKey="calls" name="Calls" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  {hourly.map((h) => (
                    <Cell key={h.hour} fill={h.hour === busiest.hour ? "#fd6e15" : "#134698"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Trophy} iconBg="bg-[#fd6e15]" title="Most Active" link={{ href: "/team-calls/people", label: "All people" }} />
          <div className="flex flex-1 flex-col divide-y divide-[#f0f0ec] px-[12px] py-[4px]">
            {topPeople.map((p, i) => (
              <Link key={p.id} href={`/team-calls/history?person=${p.id}`} className="flex items-center gap-[10px] py-[7px] transition hover:bg-slate-50">
                <span className={`w-[14px] text-center text-[9px] font-bold ${i === 0 ? "text-[#e85a05]" : "text-[#94a3b8]"}`}>{i + 1}</span>
                <PersonAvatar person={p} size={28} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate ${rowText}`}>{p.name}</p>
                  <p className={`truncate ${mutedText}`}>{talkTime(p.talkSec)} talked</p>
                </div>
                <RolePill role={p.role} />
                <span className={`w-[44px] text-right ${rowText}`}>
                  {p.made + p.received} <span className={mutedText}>calls</span>
                </span>
              </Link>
            ))}
            {loading && topPeople.length === 0 && <SkeletonRows rows={4} />}
            {!loading && topPeople.length === 0 && <p className={`py-[12px] ${mutedText}`}>Nobody made a call in this period.</p>}
          </div>
        </section>
      </div>

      <div className="mt-[14px] grid gap-[14px] 2xl:grid-cols-[1fr_340px]">
        {/* ── Recent calls ── */}
        <section className={`min-w-0 ${panel}`} style={ringShadow}>
          <PanelHeader icon={UsersRound} title="Recent Calls" sub="Latest first" link={{ href: "/team-calls/history", label: "View all" }} />
          <div className="border-b border-[#f0f0ec] px-[14px] py-[6px]">
            <RoleLegend />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Caller / Receiver</th>
                  <th className={th}>Type</th>
                  <th className={th}>Status</th>
                  <th className={`${th} text-center`}>Duration</th>
                  <th className={th}>Ended</th>
                  <th className={th}>Recording</th>
                  <th className={th}>When</th>
                  <th className={`${th} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody className={tbody}>
                {recent.map((c) => (
                  <tr key={c.id} className={tr}>
                    <td className="w-[290px] px-[12px] py-[9px]">
                      <CallParties call={c} />
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <span className={`${badge} ${c.pairType === "staff-volunteer" ? BADGE.orange : c.pairType === "staff-staff" ? BADGE.navy : BADGE.green}`}>{PAIR_LABEL[c.pairType]}</span>
                    </td>
                    <td className="px-[12px] py-[8px]">
                      <OutcomeBadge call={c} />
                    </td>
                    <td className={`px-[12px] py-[8px] text-center ${rowText}`}>
                      <CallLength call={c} />
                    </td>
                    <td className={`max-w-[160px] truncate px-[12px] py-[8px] ${mutedText}`}>{outcomeOf(c) === "ongoing" ? "—" : endReasonLabel(c.endReason)}</td>
                    <td className="px-[12px] py-[8px]">
                      <RecordingBadge rec={c.recording} />
                    </td>
                    <td className={`whitespace-nowrap px-[12px] py-[8px] ${mutedText}`} title={formatDateTime(c.initiatedAt)}>
                      {timeAgo(c.initiatedAt)}
                    </td>
                    <td className="px-[12px] py-[8px] text-right">
                      <Link href={`/team-calls/history?id=${c.id}`} className={actionBtn("blue")}>
                        View <ArrowRight className="h-[11px] w-[11px]" />
                      </Link>
                    </td>
                  </tr>
                ))}
                {!loading && recent.length === 0 && (
                  <tr>
                    <td colSpan={8} className={`px-[12px] py-[22px] text-center ${mutedText}`}>
                      No calls in this period.
                    </td>
                  </tr>
                )}
                {loading && recent.length === 0 && (
                  <tr>
                    <td colSpan={8}>
                      <SkeletonRows rows={5} />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── Why calls ended ── */}
        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Unplug} iconBg="bg-[#c62828]" title="Why Calls Ended" sub="Top reasons" />
          <div className="flex flex-1 flex-col gap-[10px] px-[14px] py-[12px]">
            {reasons.map((r) => (
              <div key={r.reason}>
                <div className="mb-[3px] flex items-center justify-between gap-[8px]">
                  <span className={`truncate ${rowText}`}>{endReasonLabel(r.reason)}</span>
                  <span className={rowText}>{r.calls}</span>
                </div>
                <span className="block h-[6px] overflow-hidden rounded-full bg-[#edf2f8]">
                  <span className="block h-full rounded-full bg-gradient-to-r from-[#0A2B5E] to-[#134698]" style={{ width: `${(r.calls / reasonMax) * 100}%` }} />
                </span>
              </div>
            ))}
            {loading && reasons.length === 0 && <SkeletonRows rows={4} avatar={false} />}
            {!loading && reasons.length === 0 && <p className={mutedText}>No finished calls in this period.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
