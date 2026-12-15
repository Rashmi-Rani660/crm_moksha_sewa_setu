"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowUpRight, CheckCheck, Download, FileText, Hourglass, MessageCircle, Radio, X, FlaskConical, Image as ImageIcon, MapPin, Mic, Video, type LucideIcon } from "lucide-react";
import { avatarColor, initials } from "@/ops/components/chatbot/chatbotUtils";
import Link from "@/ops/OpsLink";
import AnimatedCounter from "@/ops/components/ui/AnimatedCounter";
import { BADGE, RING_SHADOW, badge } from "@/ops/components/chatbot/chatbotTheme";
import { ATTENTION_MIN, duration, minutesSince, type Sourced, type TeamMediaKind, type TeamPerson, type TeamRole } from "@/ops/lib/teamMessagesApi";
import { errorMessage } from "@/ops/lib/errorMessage";
import { subscribeLive, type LiveEvent } from "@/ops/lib/teamMessagesExtras";

/*
 * Pieces shared by the Volunteer-Staff Messages pages (the mobile apps' team chat, read in the admin). The look is the
 * AI Chatbot pages' theme (components/chatbot/chatbotTheme): navy + orange, white panels, navy table header.
 */

/** Staff in navy, volunteers in green: the same on every page */
export const ROLE_STYLE: Record<TeamRole, { label: string; badge: string; dot: string; text: string }> = {
  staff: { label: "Staff", badge: BADGE.navy, dot: "bg-[#0A2B5E]", text: "text-[#0A2B5E]" },
  volunteer: { label: "Volunteer", badge: BADGE.green, dot: "bg-[#23714a]", text: "text-[#23714a]" },
};

export function RoleBadge({ role }: { role: TeamRole }) {
  return <span className={`${badge} ${ROLE_STYLE[role].badge}`}>{ROLE_STYLE[role].label}</span>;
}

/** Profile photo, else initials on a colour of the name; a green dot when online */
export function PersonAvatar({ person, size = 34, ring = true }: { person: Pick<TeamPerson, "id" | "name" | "avatarUrl" | "online" | "role">; size?: number; ring?: boolean }) {
  const dot = Math.max(8, Math.round(size * 0.28));
  return (
    <span className="relative inline-grid shrink-0" style={{ width: size, height: size }}>
      {person.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.avatarUrl} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <span
          className={`grid h-full w-full place-items-center rounded-full font-bold text-white ${ring ? "ring-2 ring-white" : ""}`}
          style={{ background: avatarColor(person.id + person.name), fontSize: Math.round(size * 0.36) }}
        >
          {initials(person.name)}
        </span>
      )}
      {person.online && (
        <span className="absolute -bottom-[1px] -right-[1px] rounded-full bg-[#22c55e] ring-2 ring-white" style={{ width: dot, height: dot }} title="Online" />
      )}
    </span>
  );
}

/** Icon and colours of each kind of message / file */
export const MEDIA_STYLE: Record<TeamMediaKind, { icon: LucideIcon; tone: string }> = {
  text: { icon: FileText, tone: BADGE.grey },
  photo: { icon: ImageIcon, tone: BADGE.blue },
  video: { icon: Video, tone: BADGE.orange },
  voice: { icon: Mic, tone: BADGE.green },
  document: { icon: FileText, tone: BADGE.red },
  location: { icon: MapPin, tone: BADGE.amber },
};

export function MediaBadge({ kind, children }: { kind: TeamMediaKind; children: ReactNode }) {
  const { icon: Icon, tone } = MEDIA_STYLE[kind];
  return (
    <span className={`${badge} ${tone}`}>
      <Icon className="h-[10px] w-[10px]" /> {children}
    </span>
  );
}

/** Shown on every page while the backend's admin endpoints do not exist yet */
export function SampleDataBanner() {
  return (
    <div className="mb-[12px] flex items-start gap-[10px] rounded-[7px] border border-[#fde68a] bg-[#fffbeb] px-[12px] py-[8px]">
      <FlaskConical className="mt-[1px] h-[15px] w-[15px] shrink-0 text-[#b45309]" />
      <div className="min-w-0">
        <p className="text-[9px] font-bold text-[#92400e]">Sample data — preview of the design</p>
        <p className="text-[8px] font-medium leading-[1.5] text-[#a16207]">
          The backend does not have the admin team-chat API yet (<code className="font-mono">/admin/team-chat/*</code>). These names and messages are
          made up. Real staff and volunteer chats will show here as soon as the backend endpoints are added.
        </p>
      </div>
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-center gap-[10px] rounded-[7px] border border-[#ef9a9a] bg-[#ffebee] px-[12px] py-[9px] text-[8.5px] font-semibold text-[#c62828]">
      <AlertTriangle className="h-[14px] w-[14px] shrink-0" />
      <span className="min-w-0 flex-1">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="rounded-[5px] border border-[#ef9a9a] bg-white px-[9px] py-[3px] text-[8px] font-bold hover:bg-[#fff5f5]">
          Try again
        </button>
      )}
    </div>
  );
}

/** "Live data" / "Sample data" chip next to a page title */
export function SourceChip({ source }: { source?: "live" | "sample" }) {
  if (!source) return null;
  return source === "live" ? (
    <span className={`${badge} ${BADGE.navy}`}>
      <span className="h-[6px] w-[6px] rounded-full bg-[#fd6e15]" /> Live data
    </span>
  ) : (
    <span className={`${badge} ${BADGE.amber}`}>
      <FlaskConical className="h-[10px] w-[10px]" /> Sample data
    </span>
  );
}

/** "Online" or "Last seen 2 hr ago" */
export function presenceLabel(p: Pick<TeamPerson, "online" | "lastSeenAt">, timeAgo: (v?: string) => string) {
  if (p.online) return "Online";
  return p.lastSeenAt ? `Last seen ${timeAgo(p.lastSeenAt).toLowerCase()}` : "Offline";
}

/**
 * Loads a page's data again whenever `key` changes (date range, filters, refresh). `loading` is true while the data on
 * screen is not for the current key yet; the old data stays on screen until the new one comes.
 */
export function useTeamData<T>(key: string, load: () => Promise<Sourced<T>>, initial: T, failMessage = "Could not load the team messages.") {
  const [state, setState] = useState<{ key: string | null; data: T; source?: "live" | "sample"; error: string }>({ key: null, data: initial, error: "" });
  useEffect(() => {
    let cancelled = false;
    load()
      .then((r) => !cancelled && setState({ key, data: r.data, source: r.source, error: "" }))
      .catch((e) => !cancelled && setState((s) => ({ ...s, key, error: errorMessage(e) || failMessage })));
    return () => {
      cancelled = true;
    };
    // `key` stands for everything `load` reads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { data: state.data, source: state.source, error: state.error, loading: state.key !== key };
}

const STAT_TONES = {
  navy: { icon: "bg-[#0A2B5E] text-white", num: "#0A2B5E", bar: "#0A2B5E", tint: "#eef3fb", border: "#d5e0f1" },
  blue: { icon: "bg-[#134698] text-white", num: "#134698", bar: "#134698", tint: "#eaf2fd", border: "#cfdff6" },
  orange: { icon: "bg-[#fd6e15] text-white", num: "#e85a05", bar: "#fd6e15", tint: "#fff4ea", border: "#fbd9bd" },
  green: { icon: "bg-[#23714a] text-white", num: "#23714a", bar: "#23714a", tint: "#e8f5e9", border: "#c6e6cc" },
  red: { icon: "bg-[#c62828] text-white", num: "#c62828", bar: "#c62828", tint: "#ffebee", border: "#f5c6cc" },
} as const;
export type StatTone = keyof typeof STAT_TONES;

/**
 * KPI card of the Volunteer-Staff Messages pages: icon, title, number and a one-line note, sized to its content (no
 * fixed height, so no empty band between the number and the note). A coloured bar on the left; a link or a filter
 * button when `href` / `onClick` is set.
 */
export function StatCard({
  title,
  value,
  note,
  icon: Icon,
  tone,
  href,
  onClick,
  active,
}: {
  title: string;
  value: string | number;
  note?: string;
  icon: LucideIcon;
  tone: StatTone;
  href?: string;
  onClick?: () => void;
  active?: boolean;
}) {
  const t = STAT_TONES[tone];
  const body = (
    <>
      <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: t.bar }} />
      <span className={`grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px] shadow-[0_4px_10px_-4px_rgba(10,43,94,0.45)] ${t.icon}`}>
        <Icon className="h-[16px] w-[16px]" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[7.5px] font-bold uppercase tracking-[0.04em] text-[#475569]">{title}</span>
        <span className="mt-[2px] block text-[20px] font-bold leading-[1.1] tracking-[-0.03em]" style={{ color: t.num }}>
          <AnimatedCounter value={String(value)} />
        </span>
        {note && <span className="mt-[2px] block truncate text-[7.5px] font-medium text-[#64748b]">{note}</span>}
      </span>
      {(href || onClick) && (
        <ArrowUpRight className="absolute right-[8px] top-[8px] h-[12px] w-[12px] text-[#94a3b8] transition group-hover:-translate-y-[1px] group-hover:translate-x-[1px] group-hover:text-[#e85a05]" />
      )}
    </>
  );
  const className = `group relative flex min-w-0 items-center gap-[10px] overflow-hidden rounded-[9px] border bg-white py-[10px] pl-[13px] pr-[22px] transition-all hover:-translate-y-[1px] hover:shadow-md ${
    active ? "outline-2 outline-offset-1 outline-[#fd6e15]" : ""
  }`;
  const style = { borderColor: t.border, boxShadow: RING_SHADOW, background: `linear-gradient(120deg, #ffffff 55%, ${t.tint} 100%)` };
  if (href)
    return (
      <Link href={href} title={title} className={className} style={style}>
        {body}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" title={title} onClick={onClick} className={`${className} cursor-pointer`} style={style}>
        {body}
      </button>
    );
  return (
    <div title={title} className={className} style={style}>
      {body}
    </div>
  );
}

/** Grey shimmering block while data loads */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span className={`block animate-pulse rounded-[5px] bg-[#e9edf3] ${className}`} />;
}

/** Skeleton rows for a list (chat list, tables) */
export function SkeletonRows({ rows = 6, avatar = true }: { rows?: number; avatar?: boolean }) {
  return (
    <div className="divide-y divide-[#f0f0ec]">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-[10px] px-[12px] py-[11px]">
          {avatar && <Skeleton className="h-[32px] w-[32px] !rounded-full" />}
          <div className="flex-1 space-y-[6px]">
            <Skeleton className="h-[9px] w-[55%]" />
            <Skeleton className="h-[8px] w-[80%]" />
          </div>
          <Skeleton className="h-[8px] w-[40px]" />
        </div>
      ))}
    </div>
  );
}

/** "Waiting 2 hr" — the last message has had no answer; red after ATTENTION_MIN */
export function WaitingBadge({ since, who }: { since: string; who?: string }) {
  const min = minutesSince(since);
  const late = min >= ATTENTION_MIN;
  return (
    <span className={`${badge} ${late ? BADGE.red : BADGE.amber}`} title={who ? `${who} has not answered yet` : "No answer yet"}>
      <Hourglass className="h-[10px] w-[10px]" /> {late ? "Waiting" : "Awaiting"} {duration(min)}
    </span>
  );
}

/** A photo or video full screen, with its name, who sent it and a download button; Esc / click outside closes it */
export function Lightbox({
  item,
  onClose,
}: {
  item: { url: string; name: string; kind: "photo" | "video"; caption?: string } | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onClose]);
  if (!item) return null;
  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-[#0b1220]/92 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true">
      <div className="flex items-center gap-[10px] px-[18px] py-[12px] text-white" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-bold">{item.name}</p>
          {item.caption && <p className="truncate text-[8.5px] text-white/70">{item.caption}</p>}
        </div>
        {item.url && (
          <a href={item.url} download target="_blank" rel="noreferrer" className="grid h-[32px] w-[32px] place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Download">
            <Download className="h-[15px] w-[15px]" />
          </a>
        )}
        <button type="button" onClick={onClose} className="grid h-[32px] w-[32px] place-items-center rounded-full bg-white/10 hover:bg-white/20" aria-label="Close">
          <X className="h-[16px] w-[16px]" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-[20px]" onClick={(e) => e.stopPropagation()}>
        {item.kind === "video" ? (
          <video src={item.url} controls autoPlay className="max-h-full max-w-full rounded-[8px] bg-black" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.url} alt={item.name} className="max-h-full max-w-full rounded-[8px] object-contain shadow-2xl" />
        )}
      </div>
    </div>
  );
}

export type LiveItem = LiveEvent & { key: string };

/**
 * Live events (new message, read, online / offline) for a page, newest first, and the toasts to show for new messages.
 * With live data they come from the backend's socket; with sample data a made-up event comes every 20 seconds.
 */
export function useLive(source?: "live" | "sample") {
  const [events, setEvents] = useState<LiveItem[]>([]);
  const [toasts, setToasts] = useState<LiveItem[]>([]);
  useEffect(() => {
    if (!source) return;
    return subscribeLive((e) => {
      const item = { ...e, key: `${e.at}-${Math.random().toString(36).slice(2, 7)}` };
      setEvents((list) => [item, ...list].slice(0, 40));
      if (e.type === "message") {
        setToasts((list) => [item, ...list].slice(0, 3));
        setTimeout(() => setToasts((list) => list.filter((t) => t.key !== item.key)), 6000);
      }
    }, source === "sample");
  }, [source]);
  return { events, toasts, dismiss: (key: string) => setToasts((list) => list.filter((t) => t.key !== key)) };
}

/** Green pulsing "Live" chip next to a title */
export function LiveIndicator({ source }: { source?: "live" | "sample" }) {
  if (!source) return null;
  return (
    <span
      className={`${badge} ${BADGE.green}`}
      title={source === "live" ? "Updates arrive by themselves" : "Sample: a made-up update arrives every 20 seconds"}
    >
      <span className="relative flex h-[7px] w-[7px]">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#22c55e] opacity-70" />
        <span className="relative inline-flex h-[7px] w-[7px] rounded-full bg-[#16a34a]" />
      </span>
      {source === "live" ? "Live" : "Live preview"}
    </span>
  );
}

/** New-message toasts, bottom right */
export function LiveToasts({ toasts, onDismiss, onOpen }: { toasts: LiveItem[]; onDismiss: (key: string) => void; onOpen?: (conversationId: string) => void }) {
  return (
    <div className="pointer-events-none fixed bottom-[18px] right-[18px] z-[90] flex w-[300px] flex-col gap-[8px]">
      {toasts.map((t) =>
        t.type === "message" ? (
          <div
            key={t.key}
            className="pointer-events-auto flex items-start gap-[9px] rounded-[10px] border border-[#e8e5df] bg-white p-[10px] shadow-[0_14px_34px_-12px_rgba(10,43,94,0.45)]"
          >
            <PersonAvatar person={t.from} size={30} ring={false} />
            <button type="button" onClick={() => onOpen?.(t.conversationId)} className="min-w-0 flex-1 text-left">
              <p className="flex items-center gap-[4px] text-[8.5px] font-bold text-[#0A2B5E]">
                <MessageCircle className="h-[10px] w-[10px] text-[#fd6e15]" /> {t.from.name} → {t.to.name.split(" ")[0]}
              </p>
              <p className="mt-[2px] truncate text-[8px] text-[#334155]">{t.preview}</p>
            </button>
            <button type="button" onClick={() => onDismiss(t.key)} aria-label="Close" className="text-[#94a3b8] hover:text-[#334155]">
              <X className="h-[12px] w-[12px]" />
            </button>
          </div>
        ) : null
      )}
    </div>
  );
}

/** One line of the live activity feed */
export function LiveEventRow({ e, timeAgo }: { e: LiveItem; timeAgo: (v?: string) => string }) {
  const icon =
    e.type === "message" ? (
      <MessageCircle className="h-[11px] w-[11px] text-[#fd6e15]" />
    ) : e.type === "read" ? (
      <CheckCheck className="h-[11px] w-[11px] text-[#2563eb]" />
    ) : (
      <Radio className={`h-[11px] w-[11px] ${e.online ? "text-[#16a34a]" : "text-[#94a3b8]"}`} />
    );
  const text =
    e.type === "message" ? (
      <>
        <b>{e.from.name}</b> wrote to <b>{e.to.name}</b>: <span className="text-[#475569]">{e.preview}</span>
      </>
    ) : e.type === "read" ? (
      <>
        <b>{e.by.name}</b> read the latest messages
      </>
    ) : (
      <>
        <b>{e.person.name}</b> is {e.online ? "online" : "offline"}
      </>
    );
  return (
    <div className="flex items-start gap-[8px] py-[7px]">
      <span className="mt-[1px] grid h-[20px] w-[20px] shrink-0 place-items-center rounded-full bg-[#f1f5f9]">{icon}</span>
      <p className="min-w-0 flex-1 text-[8px] leading-[1.45] text-[#19274a]">{text}</p>
      <span className="shrink-0 text-[7px] text-[#94a3b8]">{timeAgo(e.at)}</span>
    </div>
  );
}
