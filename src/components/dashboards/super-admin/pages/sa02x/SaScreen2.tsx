"use client";

/**
 * Shared layout for SA-021 … SA-030: heading, six KPI tiles, tabs, a main panel
 * with a side panel, and a full-width panel below. Demo data only.
 */

import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import {
  KpiTile,
  Panel,
  Pill,
  SuperAdminFrame,
  TableWrap,
  Tabs,
  Thead,
  th,
  td,
  toneFor,
  useNotice,
  type PillTone,
} from "@/components/dashboards/super-admin/kit";
import { ScreenSwitch, sectionScreens } from "@/components/dashboards/super-admin/screen-switch";
import { screens } from "./data";
import type { Action, Bar, Pair, Screen, Tbl } from "./types";
import { useDslData } from "@/lib/crm/useDslData";
import { useScreenActions } from "@/lib/crm/useScreenActions";
import { bindResourceScreen } from "@/lib/crm/bindScreens";
import { useEntityTab } from "@/lib/crm/useResource";
import VolunteerPanel, { VolunteerCreateModal } from "@/components/dashboards/super-admin/VolunteerPanel";
import { text as textOf } from "@/lib/crm/data";

/* ---------------------------------- helpers --------------------------------- */

const tone = (text: string): PillTone => {
  const t = text.toLowerCase();
  if (/^(available|verified|completed|active|connected|on duty|resolved|ready|enabled|synced|healthy|approved)$/.test(t)) return "green";
  if (/^(open|assigned|on field|en route|in service|new)$/.test(t)) return "blue";
  if (/^(pending|review|due soon|unassigned|delayed|coming soon)$/.test(t)) return "amber";
  if (/^(low stock|overdue|failed|expired)$/.test(t)) return "red";
  return toneFor(text);
};

const fill = (text: string, row?: string[]) =>
  text
    .replace(/\$@(\d)/g, (_, i) => (row?.[Number(i)] ?? "—").split(" · ")[0])
    .replace(/\$#(\d)/g, (_, i) => (row?.[Number(i)] ?? "").replace(/\D/g, "").slice(-2))
    .replace(/\$(\d)/g, (_, i) => row?.[Number(i)] ?? "—");

const btn = "flex h-[32px] shrink-0 items-center justify-center whitespace-nowrap rounded-[8px] border-[1.5px] px-[12px] pt-px text-[14.5px] font-medium transition-colors";
const btnSolid = `${btn} border-[#1d4fe0] bg-[#1d4fe0] text-white hover:bg-[#1840c0]`;
const btnOutline = `${btn} border-[#2f4fe0] bg-white text-[#1d3fc4] hover:bg-[#f1f4ff]`;

function Value({ v }: { v: string }) {
  return v.startsWith("*") ? <Pill tone={tone(v.slice(1))} className="h-[19px] text-[15.5px] !font-medium">{v.slice(1)}</Pill> : <>{v}</>;
}

function Buttons({ actions, notice, className = "", act, canAct }: { actions: Action[]; notice: (m: string) => void; className?: string; act?: (label: string) => void; canAct?: (label: string) => boolean }) {
  return (
    <div className={`flex flex-wrap gap-[8px] ${className}`}>
      {actions.map((a, i) => (
        <button
          key={a.label}
          type="button"
          disabled={canAct ? !canAct(a.label) : false}
          onClick={() => {
            if (a.confirm && !window.confirm(a.confirm)) return;
            if (act) act(a.label); else notice(a.notice);
          }}
          className={i === 0 ? btnSolid : btnOutline}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}

function Lines({ rows, row }: { rows: Pair[]; row?: string[] }) {
  return (
    <ul className="flex flex-col">
      {rows.map(([k, v]) => (
        <li key={k} className="flex min-h-[29px] items-center gap-[10px] border-b border-[#e6eaf2] py-[3px] text-[15px] font-normal text-[#1a1d36] last:border-b-0">
          <span className="min-w-0 shrink-0 whitespace-nowrap">{k}</span>
          <span className="min-w-0 flex-1 py-px text-right lg:truncate">
            <Value v={fill(v, row)} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Bars({ bars }: { bars: Bar[] }) {
  return (
    <ul className="flex flex-col gap-[7px] py-[3px]">
      {bars.map((b) => (
        <li key={b.label} className="flex items-center gap-[10px] text-[15px] font-normal text-[#1a1d36]">
          <span className="w-[112px] shrink-0 leading-[1.2]">{b.label}</span>
          <span className="h-[9px] min-w-0 flex-1 overflow-hidden rounded-full bg-[#e4ebf5]" role="img" aria-label={`${b.label}: ${b.pct}%`}>
            <span style={{ width: `${b.pct}%` }} className="block h-full rounded-full bg-[#2f7bc8]" />
          </span>
          <span className="w-[36px] shrink-0 text-right">{b.value ?? `${b.pct}%`}</span>
        </li>
      ))}
    </ul>
  );
}

function DataTable({ t, selected, onSelect, compact = false }: { t: Tbl; selected?: number; onSelect?: (i: number) => void; compact?: boolean }) {
  const pad = compact ? "!py-[6px]" : "!py-[8px]";
  return (
    <TableWrap>
      <Thead>
        {t.cols.map((c) => (
          <th key={c} className={`${th} !font-medium`}>{c}</th>
        ))}
      </Thead>
      <tbody>
        {t.rows.map((r, i) => (
          <tr
            key={`${r[0]}-${i}`}
            tabIndex={onSelect ? 0 : undefined}
            aria-selected={onSelect ? selected === i : undefined}
            onClick={onSelect ? () => onSelect(i) : undefined}
            onKeyDown={onSelect ? (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onSelect(i)) : undefined}
            className={`border-b border-[#eef1f6] last:border-b-0 ${onSelect ? "cursor-pointer outline-none hover:bg-[#f6f8fe] focus-visible:bg-[#eef2ff]" : ""} ${onSelect && selected === i ? "bg-[#eef3ff]" : ""}`}
          >
            {r.map((c, j) => {
              const asPill = c.startsWith("*") || (t.pill?.includes(j) && c !== "—" && !!c);
              const text = c.startsWith("*") ? c.slice(1) : c;
              return (
                <td key={j} className={`${td} ${pad} !font-normal`}>
                  {asPill ? <Pill tone={tone(text)} className="h-[19px] text-[15.5px] !font-medium">{text}</Pill> : text}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function Flow({ steps }: { steps: string[] }) {
  return (
    <div className="my-[4px] flex flex-wrap items-center gap-y-[8px] lg:flex-nowrap">
      {steps.map((s, i) => (
        <div key={s} className="flex min-w-0 flex-1 items-center basis-[140px] lg:basis-0">
          <span className="flex h-[40px] min-w-0 flex-1 items-center justify-center rounded-[8px] border border-[#d6e1f5] bg-gradient-to-b from-[#f8fbff] to-[#e6eefb] px-2 text-[15px] font-normal text-[#1a1d36] shadow-[0_2px_4px_rgba(30,50,110,0.06)]">{s}</span>
          {i < steps.length - 1 && <ArrowRight strokeWidth={2} className="mx-[6px] h-[15px] w-[15px] shrink-0 text-[#2f4fe0]" />}
        </div>
      ))}
    </div>
  );
}

function Readonly({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="mb-[3px] text-[14.5px] font-normal text-[#1a1d36]">{label}</p>
      <p className="truncate rounded-[8px] border border-[#d6dbe6] bg-[#eef1f7] px-[10px] py-[7px] text-[15px] font-normal text-[#1a1d36]">{value}</p>
    </div>
  );
}

/* ----------------------------------- page ---------------------------------- */

export default function SaScreen2({ id }: { id: string }) {
  const original: Screen = screens[id];
  const notice = useNotice();
  const [tab, setTab] = useEntityTab(original.tabs);
  const [selected, setSelected] = useState(original.main.selected ?? 0);
  const [reply, setReply] = useState("");
  const live = useDslData(id, tab, "", selected, notice.show);
  const baseActions = useScreenActions(live, notice.show);
  // SA-022: volunteers open in the full volunteer panel (onboarding, app account, assignments,
  // hours) instead of one-line prompts; registering uses a proper form.
  const isVolunteers = id === "SA-022" && live.enabled;
  const [volunteerId, setVolunteerId] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const selectedVolunteer = () => textOf(live.selectedRecord?.id, "") || textOf(live.rows[selected]?.id, "");
  const actions = {
    ...baseActions,
    act: (label: string) => {
      if (isVolunteers && label === "Register volunteer") return setRegistering(true);
      if (isVolunteers && /^(Review verification|Assign task|Review volunteer|View details|Review selected)$/.test(label)) {
        const vid = selectedVolunteer();
        if (vid) setVolunteerId(vid);
        else notice.show("Select a volunteer in the list first.");
        return;
      }
      return baseActions.act(label);
    },
  };
  const s = bindResourceScreen(original, live);
  const tabIndex = s.tabs.indexOf(tab);
  const view = tabIndex > 0 ? s.tabViews[tabIndex - 1] : undefined;
  const row = s.main.table.rows[selected];
  const Icon = s.icon;

  const side = s.side;
  const sideBody: ReactNode = (() => {
    switch (side.kind) {
      case "kv":
        return (
          <>
            {side.bars && side.barsFirst && <Bars bars={side.bars} />}
            <Lines rows={side.rows} row={row} />
            {side.bars && !side.barsFirst && <div className="mt-[4px]"><Bars bars={side.bars} /></div>}
          </>
        );
      case "kv-actions":
        return (
          <>
            <Lines rows={side.rows} row={row} />
            <Buttons act={live.enabled ? actions.act : undefined} canAct={live.enabled ? actions.canAct : undefined} actions={side.actions} notice={notice.show} className="mt-[10px]" />
          </>
        );
      case "fields":
        return (
          <>
            <div className="mb-[6px] grid grid-cols-2 gap-x-[10px] gap-y-[8px]">
              {side.fields.map(([k, v]) => (
                <Readonly key={k} label={k} value={fill(v, row)} />
              ))}
            </div>
            <Lines rows={side.rows} row={row} />
            {side.actions && <Buttons act={live.enabled ? actions.act : undefined} canAct={live.enabled ? actions.canAct : undefined} actions={side.actions} notice={notice.show} className="mt-[10px]" />}
          </>
        );
      case "thread":
        return (
          <>
            <Lines rows={side.rows} row={row} />
            <div className="mt-[8px] flex flex-col gap-[8px]">
              {side.bubbles.map(([dir, text]) => (
                <p
                  key={text}
                  className={`max-w-[92%] rounded-[8px] border px-[11px] py-[7px] text-[14.5px] font-normal leading-[1.35] text-[#1a1d36] ${
                    dir === "in" ? "self-start border-[#d6dbe6] bg-[#eef1f7]" : "self-end border-[#cfe9cd] bg-[#e3f5e1]"
                  }`}
                >
                  {text}
                </p>
              ))}
            </div>
            {side.input && (
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder={side.input}
                aria-label={side.input}
                className="mt-[8px] h-[32px] w-full rounded-[8px] border border-[#cfd5e2] bg-white px-[10px] text-[15px] font-normal text-[#1a1d36] outline-none placeholder:text-[#6b7390] focus:border-[#5b6fe0]"
              />
            )}
            <Buttons act={live.enabled ? actions.act : undefined} canAct={live.enabled ? actions.canAct : undefined} actions={side.actions} notice={(m) => { notice.show(m); setReply(""); }} className="mt-[8px]" />
          </>
        );
      case "table":
        return (
          <>
            <DataTable t={side.table} compact />
            <div className="mt-[2px]"><Lines rows={side.rows} /></div>
            <Buttons act={live.enabled ? actions.act : undefined} canAct={live.enabled ? actions.canAct : undefined} actions={side.actions} notice={notice.show} className="mt-[8px]" />
          </>
        );
    }
  })();

  return (
    <SuperAdminFrame active={s.active}>
      {/* heading */}
      <div className="flex flex-col gap-3 lg:h-[50px] lg:flex-row lg:items-center lg:gap-[14px]">
        <div className="flex min-w-0 items-center gap-[12px]">
          <Icon strokeWidth={1.9} className="h-[26px] w-[26px] shrink-0 text-[#1d5bd6]" />
          <div className="min-w-0">
            <h1 className="text-[21px] font-medium leading-tight tracking-[-0.5px] text-[#0b0c36] lg:whitespace-nowrap lg:text-[24px] lg:leading-none">{s.title}</h1>
            <p className="mt-[6px] text-[15px] font-normal leading-none text-[#1a1d36] lg:text-[16px]">Super Admin / FY 2026–27 / Ghaziabad</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-[10px] lg:ml-auto lg:flex-nowrap">
          {!live.enabled && <span className="flex h-[30px] shrink-0 items-center rounded-[7px] border border-[#ecd48a] bg-[#fff4d1] px-[12px] pt-px text-[15.5px] font-medium tracking-[0.2px] text-[#8a5300]">DEMO DATA</span>}
          <ScreenSwitch current={s.id} screens={sectionScreens(s.active)} />
        </div>
      </div>

      {/* KPI tiles */}
      <div className="grid grid-cols-2 gap-[10px] sm:grid-cols-3 lg:h-[78px] lg:grid-cols-6 [&_div]:!font-normal [&_p]:!font-normal">
        {s.kpis.map((k) => (
          <KpiTile key={k.label} tone={k.tone} icon={k.icon} value={k.value} label={k.label} sub={live.enabled ? "Live data" : "Demo snapshot"} />
        ))}
      </div>

      <Tabs tabs={s.tabs} value={tab} onChange={setTab} className="[&_button]:!font-medium" />

      <div className="grid gap-[10px] lg:grid-cols-2">
        <Panel title={view ? view.title : s.main.title} className="[&_h2]:!font-medium" bodyClassName="pt-[4px]">
          {view ? (
            <DataTable t={view.table} />
          ) : (
            <div className="flex h-full flex-col gap-[10px]">
              <DataTable t={s.main.table} selected={selected} onSelect={(index) => {
                setSelected(index);
                if (live.enabled) live.chooseIndex(index);
                if (isVolunteers && textOf(live.rows[index]?.id, "")) setVolunteerId(textOf(live.rows[index]?.id, ""));
              }} />
              <Buttons act={live.enabled ? actions.act : undefined} canAct={live.enabled ? actions.canAct : undefined} actions={s.main.actions} notice={notice.show} />
              {s.main.nested && (
                <section className="rounded-[10px] border border-[#e1e5ee] bg-white px-[10px] pb-[6px] pt-[8px]">
                  <h3 className="mb-[4px] text-[16px] font-medium text-[#0b0c36]">{s.main.nested.title}</h3>
                  <DataTable t={s.main.nested.table} compact />
                </section>
              )}
            </div>
          )}
        </Panel>
        <Panel title={fill(side.title, row)} className="[&_h2]:!font-medium" bodyClassName="pt-[4px]">
          {sideBody}
        </Panel>
      </div>

      <Panel title={s.bottom.title} className="[&_h2]:!font-medium" bodyClassName="pt-[4px]">
        {s.bottom.steps && <Flow steps={s.bottom.steps} />}
        {s.bottom.rows && <Lines rows={s.bottom.rows} row={row} />}
        {s.bottom.table && <DataTable t={s.bottom.table} compact />}
      </Panel>
      {volunteerId && <VolunteerPanel id={volunteerId} show={notice.show} onClose={() => setVolunteerId(null)} onChanged={() => live.reload?.()} />}
      {registering && (
        <VolunteerCreateModal
          show={notice.show}
          onClose={() => setRegistering(false)}
          onCreated={(newId) => {
            setRegistering(false);
            live.reload?.();
            setVolunteerId(newId);
          }}
        />
      )}
      {notice.node}
    </SuperAdminFrame>
  );
}
