"use client";

import { useMemo, useState } from "react";
import Link from "@/ops/OpsLink";
import { useRouter } from "@/ops/opsNavigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Radio,
  ShieldAlert,
  ArrowRight,
  CheckCheck,
  Hourglass,
  Timer,
  BellDot,
  Clock3,
  FileText,
  HandHeart,
  Image as ImageIcon,
  MessagesSquare,
  Mic,
  RefreshCw,
  Send,
  ShieldCheck,
  TrendingUp,
  Trophy,
  UsersRound,
  Wifi,
  Workflow,
} from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  BADGE,
  PageHeader,
  PanelHeader,
  actionBtn,
  badge,
  iconBtn,
  mutedText,
  panel,
  primaryBtn,
  ringShadow,
  rowText,
  tbody,
  th,
  theadRow,
  tr,
} from "@/ops/components/chatbot/chatbotTheme";
import { daysInRange, resolveRange, type RangeKey } from "@/ops/components/chatbot/DateRangeFilter";
import { timeAgo } from "@/ops/components/chatbot/chatbotUtils";
import {
  ErrorBox,
  LiveEventRow,
  LiveIndicator,
  LiveToasts,
  useLive,
  MEDIA_STYLE,
  SkeletonRows,
  StatCard,
  WaitingBadge,
  useTeamData,
  PersonAvatar,
  RoleBadge,
  SampleDataBanner,
  SourceChip,
} from "@/ops/components/teamMessages/teamMessagesUi";
import {
  ATTENTION_MIN,
  PAIR_LABEL,
  duration,
  minutesSince,
  previewOf,
  teamMessagesApi,
  type TeamConversation,
  type TeamMediaKind,
  type TeamPersonStats,
  type TeamStats,
} from "@/ops/lib/teamMessagesApi";
import { FLAG_LABEL, teamExtrasApi, type FlaggedMessage } from "@/ops/lib/teamMessagesExtras";

/*
 * Volunteer-Staff Messages → Overview: how the team uses the in-app chat of the two mobile apps (who talks to whom,
 * what they send, when), and the latest chats. Laid out like Chatbot Overview.
 */

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "all", label: "All Time" },
];

const PAIR_COLORS = {
  "staff-volunteer": "#fd6e15",
  "staff-staff": "#0A2B5E",
  "volunteer-volunteer": "#23714a",
} as const;

const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;

export default function TeamMessagesOverviewPage() {
  const [range, setRange] = useState<RangeKey>("7d");
  const [reload, setReload] = useState(0);
  const { data, source, error, loading } = useTeamData(
    `${range}|${reload}`,
    async () => {
      const q = resolveRange({ key: range });
      const [s, c, p] = await Promise.all([teamMessagesApi.stats(q), teamMessagesApi.conversations(q), teamMessagesApi.people(q)]);
      const live = s.source === "live" && c.source === "live" && p.source === "live";
      return {
        data: { stats: s.data, chats: c.data, people: p.data },
        source: live ? "live" : "sample",
      } as const;
    },
    {
      stats: null as TeamStats | null,
      chats: [] as TeamConversation[],
      people: [] as TeamPersonStats[],
    }
  );
  const live = useLive(source);
  const router = useRouter();
  const flagData = useTeamData(`flags|${reload}`, () => teamExtrasApi.flags(), [] as FlaggedMessage[]);
  const openFlags = flagData.data.filter((f) => f.status === "open");
  const { stats, chats, people } = data;

  const t = stats?.totals;
  const v = (n?: number) => (loading || n === undefined ? "—" : n.toLocaleString("en-IN"));

  const daily = useMemo(() => {
    const byDay = new Map((stats?.daily ?? []).map((d) => [d.date, d]));
    return daysInRange({ key: range }, stats?.daily?.[0]?.date).map((date) => ({
      day: new Date(`${date}T00:00`).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
      }),
      Messages: byDay.get(date)?.messages ?? 0,
      Chats: byDay.get(date)?.conversations ?? 0,
    }));
  }, [stats, range]);

  const kinds: { kind: TeamMediaKind; label: string; count: number }[] = [
    {
      kind: "text",
      label: "Text messages",
      count: t ? Math.max(0, t.messages - t.files - t.locations) : 0,
    },
    { kind: "photo", label: "Photos", count: t?.photos ?? 0 },
    { kind: "video", label: "Videos", count: t?.videos ?? 0 },
    { kind: "voice", label: "Voice messages", count: t?.voice ?? 0 },
    { kind: "document", label: "Documents / PDFs", count: t?.documents ?? 0 },
    { kind: "location", label: "Locations", count: t?.locations ?? 0 },
  ];
  const kindMax = Math.max(1, ...kinds.map((k) => k.count));

  const hourly = (stats?.hourly ?? []).filter((h) => h.hour >= 6 && h.hour <= 23).map((h) => ({ ...h, label: hourLabel(h.hour) }));
  const busiest = (stats?.hourly ?? []).reduce((best, h) => (h.messages > best.messages ? h : best), { hour: -1, messages: 0 });

  const pairTotal = Math.max(
    1,
    (stats?.byPair ?? []).reduce((s, p) => s + p.conversations, 0)
  );
  const topPeople = people.filter((p) => p.messagesSent > 0).slice(0, 5);
  const recent = chats.slice(0, 8);
  // Longest wait first
  const waiting = chats
    .filter((c) => c.awaitingReply && minutesSince(c.awaitingReply.since) >= ATTENTION_MIN)
    .sort((x, y) => x.awaitingReply!.since.localeCompare(y.awaitingReply!.since))
    .slice(0, 5);

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={MessagesSquare}
        title={
          <span className="flex items-center gap-[10px]">
            Messages Overview <SourceChip source={source} /> <LiveIndicator source={source} />
          </span>
        }
        sub="In-app chat between staff and volunteers — Moksha Sewa & Moksha Sewa Volunteer apps"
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
        <Link href="/team-messages/conversations" className={primaryBtn}>
          <MessagesSquare className="h-[12px] w-[12px]" /> All Conversations
        </Link>
      </PageHeader>

      {source === "sample" && <SampleDataBanner />}
      {openFlags.length > 0 && (
        <Link
          href="/team-messages/flags"
          className="mb-[12px] flex items-center gap-[10px] rounded-[8px] border border-[#fecaca] bg-gradient-to-r from-[#fff1f1] to-white px-[12px] py-[8px] transition hover:border-[#f87171]"
        >
          <span className="grid h-[26px] w-[26px] place-items-center rounded-[7px] bg-[#c62828] text-white">
            <ShieldAlert className="h-[13px] w-[13px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[9px] font-bold text-[#991b1b]">
              {openFlags.length} flagged message
              {openFlags.length === 1 ? "" : "s"} need
              {openFlags.length === 1 ? "s" : ""} review
            </span>
            <span className="block truncate text-[8px] text-[#7f1d1d]/80">
              {openFlags
                .map((f) => FLAG_LABEL[f.reason])
                .filter((x, i, a) => a.indexOf(x) === i)
                .join(" · ")}
            </span>
          </span>
          <span className="flex items-center gap-[3px] text-[8.5px] font-bold text-[#c62828]">
            Review <ArrowUpRight className="h-[11px] w-[11px]" />
          </span>
        </Link>
      )}
      {error && (
        <div className="mb-[12px]">
          <ErrorBox message={error} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      {/* ── KPI cards ── */}
      <div className="grid shrink-0 grid-cols-2 gap-[10px] md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        <StatCard
          title="Conversations"
          value={v(t?.conversations)}
          icon={MessagesSquare}
          tone="navy"
          note="View all chats"
          href="/team-messages/conversations"
        />
        <StatCard title="Messages Sent" value={v(t?.messages)} icon={Send} tone="orange" note="Across all chats" href="/team-messages/conversations" />
        <StatCard
          title="Staff ↔ Volunteer Chats"
          value={v(t?.staffVolunteerChats)}
          icon={Workflow}
          tone="blue"
          note="Field coordination"
          href="/team-messages/conversations?type=staff-volunteer"
        />
        <StatCard
          title="Active Staff"
          value={v(t?.staffActive)}
          icon={ShieldCheck}
          tone="navy"
          note="Sent at least one message"
          href="/team-messages/people?role=staff"
        />
        <StatCard
          title="Active Volunteers"
          value={v(t?.volunteersActive)}
          icon={HandHeart}
          tone="green"
          note="Sent at least one message"
          href="/team-messages/people?role=volunteer"
        />
        <StatCard title="Files Shared" value={v(t?.files)} icon={FileText} tone="orange" note="Photos, videos, PDFs, voice" href="/team-messages/documents" />
        <StatCard
          title="Photos & Videos"
          value={v(t ? t.photos + t.videos : undefined)}
          icon={ImageIcon}
          tone="blue"
          note="Open media gallery"
          href="/team-messages/media"
        />
        <StatCard title="Voice Messages" value={v(t?.voice)} icon={Mic} tone="green" note="Recorded in the app" href="/team-messages/media?kind=voice" />
        <StatCard
          title="Unread Messages"
          value={v(t?.unread)}
          icon={BellDot}
          tone="red"
          note="Not opened by the receiver"
          href="/team-messages/conversations?unread=1"
        />
        <StatCard title="Online Now" value={v(t?.onlineNow)} icon={Wifi} tone="navy" note="Staff & volunteers" href="/team-messages/people" />
        <StatCard title="Avg. Reply Time" value={loading || !t ? "—" : duration(t.avgReplyMin)} icon={Timer} tone="blue" note="Time to answer a message" />
        <StatCard
          title="Awaiting Reply"
          value={v(t?.awaitingReply)}
          icon={Hourglass}
          tone="red"
          note={`No answer for ${ATTENTION_MIN}+ min`}
          href="/team-messages/conversations?sort=waiting"
        />
      </div>

      {/* ── Activity chart + chats waiting for an answer ── */}
      <div className="mt-[14px] grid gap-[14px] xl:grid-cols-[1.6fr_1fr]">
        <section className={panel} style={ringShadow}>
          <PanelHeader icon={TrendingUp} title="Day-wise Activity" sub="Messages sent and chats active per day" />
          <div className="flex flex-col px-[14px] pb-[6px] pt-[6px]">
            <div className="flex items-center justify-end gap-[16px] text-[8.5px] font-semibold text-[#334155]">
              <span className="flex items-center gap-[6px]">
                <span className="h-[8px] w-[8px] rounded-full bg-[#fd6e15]" /> Messages
              </span>
              <span className="flex items-center gap-[6px]">
                <span className="h-[8px] w-[8px] rounded-full bg-[#134698]" /> Active chats
              </span>
            </div>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 14, right: 16, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="tmMessages" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#fd6e15" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#fd6e15" stopOpacity={0.03} />
                    </linearGradient>
                    <linearGradient id="tmChats" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#134698" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#134698" stopOpacity={0.03} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#eef0f2" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#475569" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} dy={6} minTickGap={12} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#475569" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} />
                  <Tooltip
                    contentStyle={{
                      fontSize: 12,
                      borderRadius: 8,
                      borderColor: "#e8e5df",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="Messages"
                    stroke="#fd6e15"
                    strokeWidth={2.2}
                    fill="url(#tmMessages)"
                    dot={{
                      r: 3.5,
                      fill: "#fd6e15",
                      stroke: "#fff",
                      strokeWidth: 1.5,
                    }}
                    isAnimationActive={false}
                  />
                  <Area
                    type="monotone"
                    dataKey="Chats"
                    name="Active chats"
                    stroke="#134698"
                    strokeWidth={2.2}
                    fill="url(#tmChats)"
                    dot={{
                      r: 3.5,
                      fill: "#134698",
                      stroke: "#fff",
                      strokeWidth: 1.5,
                    }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>

        <section className={panel} style={ringShadow}>
          <PanelHeader
            icon={AlertTriangle}
            iconBg="bg-[#c62828]"
            title="Needs Attention"
            sub={`no answer for ${ATTENTION_MIN}+ min`}
            link={{
              href: "/team-messages/conversations?sort=waiting",
              label: "View all",
            }}
          />
          <div className="flex flex-1 flex-col divide-y divide-[#f0f0ec] overflow-y-auto px-[12px] py-[2px]">
            {loading && chats.length === 0 && <SkeletonRows rows={4} />}
            {waiting.map((c) => {
              const who = c.participants.find((p) => p.id === c.awaitingReply!.personId)!;
              const from = c.participants.find((p) => p.id !== who.id)!;
              return (
                <Link
                  key={c.id}
                  href={`/team-messages/conversations?id=${c.id}`}
                  className="flex items-center gap-[10px] py-[8px] transition hover:bg-slate-50"
                >
                  <PersonAvatar person={who} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate ${rowText}`}>
                      {who.name} <span className={mutedText}>to answer</span> {from.name.split(" ")[0]}
                    </p>
                    <p className={`truncate ${mutedText}`}>{previewOf(c.lastMessage)}</p>
                  </div>
                  <WaitingBadge since={c.awaitingReply!.since} who={who.name} />
                </Link>
              );
            })}
            {!loading && waiting.length === 0 && (
              <div className="flex flex-1 flex-col items-center justify-center gap-[6px] py-[24px] text-center">
                <span className="grid h-[38px] w-[38px] place-items-center rounded-full bg-[#e8f5e9] text-[#23714a]">
                  <CheckCheck className="h-[18px] w-[18px]" />
                </span>
                <p className={rowText}>All caught up</p>
                <p className={mutedText}>Every message has been answered.</p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ── What was sent · who talks to whom · busiest hours · most active ── */}
      <div className="mt-[14px] grid gap-[14px] lg:grid-cols-2 2xl:grid-cols-4">
        <section className={panel} style={ringShadow}>
          <PanelHeader icon={FileText} iconBg="bg-[#fd6e15]" title="What Was Sent" sub={`${v(t?.messages)} messages`} />
          <div className="flex flex-1 flex-col justify-around gap-[10px] px-[14px] py-[12px]">
            {kinds.map((k) => {
              const { icon: Icon, tone } = MEDIA_STYLE[k.kind];
              return (
                <div key={k.kind} className="flex items-center gap-[10px]">
                  <span className={`grid h-[24px] w-[24px] shrink-0 place-items-center rounded-[6px] border ${tone}`}>
                    <Icon className="h-[12px] w-[12px]" />
                  </span>
                  <span className={`w-[110px] shrink-0 ${rowText}`}>{k.label}</span>
                  <span className="h-[7px] flex-1 overflow-hidden rounded-full bg-[#edf2f8]">
                    <span
                      className="block h-full rounded-full bg-gradient-to-r from-[#0A2B5E] to-[#134698]"
                      style={{ width: `${(k.count / kindMax) * 100}%` }}
                    />
                  </span>
                  <span className={`w-[32px] text-right ${rowText}`}>{loading ? "—" : k.count}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Workflow} title="Who Talks to Whom" sub={`${v(t?.conversations)} chats`} />
          <div className="flex flex-1 flex-col gap-[12px] px-[14px] py-[14px]">
            <div className="flex h-[12px] overflow-hidden rounded-full bg-[#edf2f8]">
              {(stats?.byPair ?? []).map((p) => (
                <span
                  key={p.pairType}
                  style={{
                    width: `${(p.conversations / pairTotal) * 100}%`,
                    background: PAIR_COLORS[p.pairType as keyof typeof PAIR_COLORS],
                  }}
                />
              ))}
            </div>
            {(stats?.byPair ?? []).map((p) => (
              <Link
                key={p.pairType}
                href={`/team-messages/conversations?type=${p.pairType}`}
                className="flex items-center gap-[10px] rounded-[6px] px-[6px] py-[5px] transition hover:bg-slate-50"
              >
                <span
                  className="h-[10px] w-[10px] shrink-0 rounded-[3px]"
                  style={{
                    background: PAIR_COLORS[p.pairType as keyof typeof PAIR_COLORS],
                  }}
                />
                <span className={`flex-1 ${rowText}`}>{PAIR_LABEL[p.pairType]}</span>
                <span className={rowText}>{p.conversations}</span>
                <span className={`w-[34px] text-right ${mutedText}`}>{Math.round((p.conversations / pairTotal) * 100)}%</span>
              </Link>
            ))}
            {!loading && !stats?.byPair?.length && <p className={mutedText}>No chats in this period.</p>}
          </div>
        </section>

        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Clock3} iconBg="bg-[#134698]" title="Busiest Hours" sub={busiest.hour >= 0 ? `peak ${hourLabel(busiest.hour)}` : undefined} />
          <div className="h-[190px] px-[8px] pb-[6px] pt-[10px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourly} margin={{ top: 4, right: 6, left: -26, bottom: 0 }}>
                <CartesianGrid stroke="#eef0f2" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#475569" }} tickLine={false} axisLine={{ stroke: "#e2e8f0" }} interval={2} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#475569" }} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: "#f1f5f9" }}
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 8,
                    borderColor: "#e8e5df",
                  }}
                />
                <Bar dataKey="messages" name="Messages" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  {hourly.map((h) => (
                    <Cell key={h.hour} fill={h.hour === busiest.hour ? "#fd6e15" : "#134698"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Trophy} iconBg="bg-[#fd6e15]" title="Most Active" link={{ href: "/team-messages/people", label: "All people" }} />
          <div className="flex flex-1 flex-col divide-y divide-[#f0f0ec] px-[12px] py-[4px]">
            {topPeople.map((p, i) => (
              <div key={p.id} className="flex items-center gap-[10px] py-[7px]">
                <span className={`w-[14px] text-center text-[9px] font-bold ${i === 0 ? "text-[#e85a05]" : "text-[#94a3b8]"}`}>{i + 1}</span>
                <PersonAvatar person={p} size={28} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate ${rowText}`}>{p.name}</p>
                  <p className={`truncate ${mutedText}`}>{p.designation || p.department}</p>
                </div>
                <RoleBadge role={p.role} />
                <span className={`w-[44px] text-right ${rowText}`}>
                  {p.messagesSent} <span className={mutedText}>msg</span>
                </span>
              </div>
            ))}
            {!loading && topPeople.length === 0 && <p className={`py-[12px] ${mutedText}`}>Nobody sent a message in this period.</p>}
          </div>
        </section>
      </div>

      <div className="mt-[14px] grid gap-[14px] 2xl:grid-cols-[1fr_340px]">
        {/* ── Recent conversations ── */}
        <section className={`min-w-0 ${panel}`} style={ringShadow}>
          <PanelHeader icon={UsersRound} title="Recent Conversations" sub="Latest first" link={{ href: "/team-messages/conversations", label: "View all" }} />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead>
                <tr className={theadRow}>
                  <th className={th}>Between</th>
                  <th className={th}>Type</th>
                  <th className={th}>Case</th>
                  <th className={th}>Last Message</th>
                  <th className={`${th} text-center`}>Messages</th>
                  <th className={`${th} text-center`}>Files</th>
                  <th className={th}>Status</th>
                  <th className={th}>Last Activity</th>
                  <th className={`${th} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody className={tbody}>
                {recent.map((c) => {
                  const [a, b] = c.participants;
                  const sender = c.participants.find((p) => p.id === c.lastMessage?.senderId);
                  return (
                    <tr key={c.id} className={tr}>
                      <td className="px-[12px] py-[8px]">
                        <div className="flex items-center gap-[8px]">
                          <span className="flex -space-x-[8px]">
                            <PersonAvatar person={a} size={28} />
                            <PersonAvatar person={b} size={28} />
                          </span>
                          <div className="min-w-0">
                            <p className={`truncate ${rowText}`}>
                              {a.name} <span className="text-[#94a3b8]">↔</span> {b.name}
                            </p>
                            <p className={mutedText}>
                              {a.designation} · {b.designation}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-[12px] py-[8px]">
                        <span
                          className={`${badge} ${c.pairType === "staff-volunteer" ? BADGE.orange : c.pairType === "staff-staff" ? BADGE.navy : BADGE.green}`}
                        >
                          {PAIR_LABEL[c.pairType]}
                        </span>
                      </td>
                      <td className={`px-[12px] py-[8px] ${rowText}`}>{c.caseNos?.[0] ?? <span className={mutedText}>—</span>}</td>
                      <td className="max-w-[240px] px-[12px] py-[8px]">
                        <p className={`truncate ${rowText} !font-medium`}>
                          {sender && <span className="font-semibold text-[#0A2B5E]">{sender.name.split(" ")[0]}: </span>}
                          {previewOf(c.lastMessage)}
                        </p>
                      </td>
                      <td className={`px-[12px] py-[8px] text-center ${rowText}`}>{c.messageCount}</td>
                      <td className={`px-[12px] py-[8px] text-center ${rowText}`}>{c.fileCount}</td>
                      <td className="px-[12px] py-[8px]">
                        {c.awaitingReply ? (
                          <WaitingBadge since={c.awaitingReply.since} />
                        ) : c.unreadCount > 0 ? (
                          <span className={`${badge} ${BADGE.red}`}>{c.unreadCount} unread</span>
                        ) : (
                          <span className={`${badge} ${BADGE.green}`}>All read</span>
                        )}
                      </td>
                      <td className={`whitespace-nowrap px-[12px] py-[8px] ${mutedText}`}>{timeAgo(c.lastMessageAt)}</td>
                      <td className="px-[12px] py-[8px] text-right">
                        <Link href={`/team-messages/conversations?id=${c.id}`} className={actionBtn("blue")}>
                          View <ArrowRight className="h-[11px] w-[11px]" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
                {!loading && recent.length === 0 && (
                  <tr>
                    <td colSpan={9} className={`px-[12px] py-[22px] text-center ${mutedText}`}>
                      No conversations in this period.
                    </td>
                  </tr>
                )}
                {loading && recent.length === 0 && (
                  <tr>
                    <td colSpan={9}>
                      <SkeletonRows rows={5} />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── Live activity ── */}
        <section className={panel} style={ringShadow}>
          <PanelHeader icon={Radio} iconBg="bg-[#23714a]" title="Live Activity" sub={source === "sample" ? "Sample feed" : "As it happens"} />
          <div className="max-h-[420px] min-h-[160px] flex-1 divide-y divide-[#f0f0ec] overflow-y-auto px-[12px]">
            {live.events.map((e) => (
              <LiveEventRow key={e.key} e={e} timeAgo={timeAgo} />
            ))}
            {live.events.length === 0 && (
              <div className="flex flex-col items-center gap-[6px] py-[34px] text-center">
                <span className="relative flex h-[10px] w-[10px]">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22c55e] opacity-70" />
                  <span className="relative inline-flex h-[10px] w-[10px] rounded-full bg-[#16a34a]" />
                </span>
                <p className={rowText}>Listening…</p>
                <p className={mutedText}>New messages, reads and who comes online show up here.</p>
              </div>
            )}
          </div>
        </section>
      </div>
      <LiveToasts toasts={live.toasts} onDismiss={live.dismiss} onOpen={(id) => router.push(`/team-messages/conversations?id=${id}`)} />
    </div>
  );
}
