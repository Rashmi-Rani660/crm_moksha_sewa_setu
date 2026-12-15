"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "@/ops/OpsLink";
import { useSearchParams } from "@/ops/opsNavigation";
import { GalleryHorizontalEnd, Image as ImageIcon, MessagesSquare, Mic, Play, RefreshCw, Search, Video } from "lucide-react";
import { PageHeader, iconBtn, mutedText, panel, ringShadow, rowText, searchInput } from "@/ops/components/chatbot/chatbotTheme";
import DateRangeFilter, { resolveRange, type DateRange } from "@/ops/components/chatbot/DateRangeFilter";
import { dayLabel, formatDateTime, formatTime } from "@/ops/components/chatbot/chatbotUtils";
import { ErrorBox, Lightbox, PersonAvatar, SampleDataBanner, Skeleton, SourceChip, StatCard, useTeamData } from "@/ops/components/teamMessages/teamMessagesUi";
import { fileSize, readableName, teamMessagesApi, voiceSeconds, type TeamShare } from "@/ops/lib/teamMessagesApi";

/*
 * Volunteer-Staff Messages → Media Gallery: every photo, video and voice message sent between the team, as a grid by
 * day (newest first). A photo or video opens full screen; each tile links to its chat.
 */

type Kind = "all" | "photo" | "video" | "voice";
const KINDS: { key: Kind; label: string }[] = [
  { key: "all", label: "All media" },
  { key: "photo", label: "Photos" },
  { key: "video", label: "Videos" },
  { key: "voice", label: "Voice" },
];

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, "0")}`;

export default function TeamMediaPage() {
  return (
    <Suspense fallback={<div className={`p-[20px] ${mutedText}`}>Loading…</div>}>
      <Media />
    </Suspense>
  );
}

function Media() {
  const params = useSearchParams();
  const [range, setRange] = useState<DateRange>({ key: "all" });
  const [kind, setKind] = useState<Kind>((params.get("kind") as Kind) || "all");
  const [search, setSearch] = useState("");
  const [reload, setReload] = useState(0);
  const [viewing, setViewing] = useState<{ url: string; name: string; kind: "photo" | "video"; caption?: string } | null>(null);

  const { data, source, error, loading } = useTeamData(
    `${JSON.stringify(range)}|${reload}`,
    () => teamMessagesApi.shares(resolveRange(range)),
    [] as TeamShare[],
    "Could not load the media."
  );

  const media = useMemo(() => data.filter((s) => s.file.kind !== "document" && !s.unsharedAt), [data]);
  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return media.filter(
      (s) =>
        (kind === "all" || s.file.kind === kind) &&
        (!needle || [s.sharedBy.name, s.sharedWith.name, s.caseNo, readableName(s.file.name)].some((x) => (x || "").toLowerCase().includes(needle)))
    );
  }, [media, kind, search]);

  // One block per day, newest first
  const days = useMemo(() => {
    const groups: { day: string; items: TeamShare[] }[] = [];
    shown.forEach((s) => {
      const day = dayLabel(s.createdAt);
      const last = groups[groups.length - 1];
      if (last?.day === day) last.items.push(s);
      else groups.push({ day, items: [s] });
    });
    return groups;
  }, [shown]);

  const count = (k: Kind) => (loading && !media.length ? "—" : String(media.filter((s) => k === "all" || s.file.kind === k).length));

  const open = (s: TeamShare) => {
    if (!s.file.url || s.file.kind === "voice") return;
    setViewing({
      url: s.file.url,
      name: readableName(s.file.name),
      kind: s.file.kind === "video" ? "video" : "photo",
      caption: `${s.sharedBy.name} → ${s.sharedWith.name} · ${formatDateTime(s.createdAt)}${s.caseNo ? ` · ${s.caseNo}` : ""}`,
    });
  };

  return (
    <div className="flex min-h-full w-full flex-col bg-white px-[16px] pb-[18px] pt-[10px] text-[#0f172a]">
      <PageHeader
        icon={GalleryHorizontalEnd}
        title={
          <span className="flex items-center gap-[10px]">
            Media Gallery <SourceChip source={source} />
          </span>
        }
        sub="Photos, videos and voice messages sent between staff and volunteers"
      >
        <DateRangeFilter value={range} onChange={setRange} />
        <button type="button" onClick={() => setReload((k) => k + 1)} aria-label="Refresh" className={iconBtn}>
          <RefreshCw className={`h-[13px] w-[13px] ${loading ? "animate-spin" : ""}`} />
        </button>
      </PageHeader>

      {source === "sample" && <SampleDataBanner />}
      {error && (
        <div className="mb-[12px]">
          <ErrorBox message={error} onRetry={() => setReload((k) => k + 1)} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-[10px] md:grid-cols-4">
        <StatCard title="All Media" value={count("all")} icon={GalleryHorizontalEnd} tone="navy" onClick={() => setKind("all")} active={kind === "all"} />
        <StatCard title="Photos" value={count("photo")} icon={ImageIcon} tone="blue" onClick={() => setKind("photo")} active={kind === "photo"} />
        <StatCard title="Videos" value={count("video")} icon={Video} tone="orange" onClick={() => setKind("video")} active={kind === "video"} />
        <StatCard title="Voice Messages" value={count("voice")} icon={Mic} tone="green" onClick={() => setKind("voice")} active={kind === "voice"} />
      </div>

      <div className="mt-[14px] flex flex-wrap items-center gap-[8px]">
        <div className="flex gap-[2px] rounded-[6px] border border-[#e8e5df] bg-[#fafafa] p-[3px]" style={ringShadow}>
          {KINDS.map((k) => (
            <button
              key={k.key}
              type="button"
              onClick={() => setKind(k.key)}
              className={`rounded-[5px] px-[10px] py-[4px] text-[8.5px] font-semibold transition ${
                kind === k.key ? "bg-[#0A2B5E] text-white shadow-[0_3px_8px_rgba(10,43,94,0.25)]" : "text-[#334155] hover:bg-white"
              }`}
            >
              {k.label}
            </button>
          ))}
        </div>
        <div className="relative w-[260px]">
          <Search className="pointer-events-none absolute left-[9px] top-1/2 h-[13px] w-[13px] -translate-y-1/2 text-[#94a3b8]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Person or Case ID…" className={searchInput} />
        </div>
        <span className={`ml-auto ${mutedText}`}>{loading && !media.length ? "Loading…" : `${shown.length} item${shown.length === 1 ? "" : "s"}`}</span>
      </div>

      {loading && !media.length && (
        <div className="mt-[14px] grid grid-cols-2 gap-[10px] sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-6">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="aspect-[4/3] !rounded-[9px]" />
          ))}
        </div>
      )}

      {!loading && shown.length === 0 && (
        <div className={`mt-[14px] ${panel} items-center justify-center py-[50px] text-center`} style={ringShadow}>
          <GalleryHorizontalEnd className="mx-auto h-[28px] w-[28px] text-[#94a3b8]" />
          <p className={`mt-[8px] ${rowText}`}>No media here</p>
          <p className={mutedText}>Try another type or date range.</p>
        </div>
      )}

      {days.map((g) => (
        <section key={g.day} className="mt-[16px]">
          <div className="mb-[8px] flex items-center gap-[8px]">
            <h2 className="text-[9.5px] font-bold uppercase tracking-wide text-[#0A2B5E]">{g.day}</h2>
            <span className="h-px flex-1 bg-[#e8e5df]" />
            <span className={mutedText}>{g.items.length}</span>
          </div>
          <div className="grid grid-cols-2 gap-[10px] sm:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-6">
            {g.items.map((s) => (
              <Tile key={s.id} s={s} onOpen={() => open(s)} />
            ))}
          </div>
        </section>
      ))}

      <Lightbox item={viewing} onClose={() => setViewing(null)} />
    </div>
  );
}

function Tile({ s, onOpen }: { s: TeamShare; onOpen: () => void }) {
  const voice = s.file.kind === "voice";
  const video = s.file.kind === "video";
  const canOpen = !!s.file.url && !voice;
  return (
    <div className="group overflow-hidden rounded-[9px] border border-[#e8e5df] bg-white transition hover:-translate-y-[1px] hover:shadow-md" style={ringShadow}>
      <button
        type="button"
        onClick={onOpen}
        disabled={!canOpen}
        className={`relative block aspect-[4/3] w-full overflow-hidden ${canOpen ? "cursor-zoom-in" : "cursor-default"} ${
          voice ? "bg-gradient-to-br from-[#e8f5e9] to-[#d6efe0]" : "bg-gradient-to-br from-[#1f2c3a] to-[#3b4d63]"
        }`}
        aria-label={readableName(s.file.name)}
      >
        {s.file.url && !voice ? (
          video ? (
            <video src={s.file.url} preload="metadata" muted className="h-full w-full object-cover" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.file.url} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]" />
          )
        ) : voice ? (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-[8px] px-[14px]">
            <span className="grid h-[34px] w-[34px] place-items-center rounded-full bg-[#23714a] text-white shadow-md">
              <Mic className="h-[15px] w-[15px]" />
            </span>
            <span className="flex h-[18px] w-full items-center justify-center gap-[2px]">
              {Array.from({ length: 22 }, (_, i) => (
                <span key={i} className="w-[3px] rounded-full bg-[#23714a]/45" style={{ height: `${25 + ((i * 41) % 75)}%` }} />
              ))}
            </span>
          </span>
        ) : (
          <ImageIcon className="absolute left-1/2 top-1/2 h-[26px] w-[26px] -translate-x-1/2 -translate-y-1/2 text-white/45" />
        )}
        {video && (
          <span className="absolute left-1/2 top-1/2 grid h-[36px] w-[36px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 ring-1 ring-white/40">
            <Play className="ml-[2px] h-[15px] w-[15px] fill-white text-white" />
          </span>
        )}
        <span
          className={`absolute bottom-[6px] right-[6px] rounded-[4px] px-[5px] py-[1px] text-[7px] font-bold ${voice ? "bg-[#23714a] text-white" : "bg-black/55 text-white"}`}
        >
          {voice ? clock(voiceSeconds(s.file.name)) : video ? fileSize(s.file.size) || "Video" : formatTime(s.createdAt)}
        </span>
        {s.caseNo && <span className="absolute left-[6px] top-[6px] rounded-[4px] bg-white/90 px-[5px] py-[1px] text-[7px] font-bold text-[#0A2B5E]">{s.caseNo}</span>}
      </button>
      <div className="flex items-center gap-[7px] px-[8px] py-[7px]">
        <PersonAvatar person={s.sharedBy} size={22} ring={false} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[8px] font-semibold text-[#19274a]">
            {s.sharedBy.name.split(" ")[0]} <span className="text-[#94a3b8]">→</span> {s.sharedWith.name.split(" ")[0]}
          </p>
          <p className="truncate text-[7px] text-[#64748b]">{formatDateTime(s.createdAt)}</p>
        </div>
        {s.conversationId && (
          <Link href={`/team-messages/conversations?id=${s.conversationId}`} className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-[5px] text-[#134698] hover:bg-[#eef3fb]" title="Open the chat">
            <MessagesSquare className="h-[12px] w-[12px]" />
          </Link>
        )}
      </div>
    </div>
  );
}
