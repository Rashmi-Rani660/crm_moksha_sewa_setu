"use client";

import { useState } from "react";
import { useCrmAccess } from "@/lib/api/useCrmAccess";
import { useCrmMutation } from "@/lib/api/useCrmMutation";
import { rangeQuery, useCrmQuery } from "@/lib/api/useCrmQuery";
import { at, count, EMPTY, money, reason, records, text, type CrmRecord } from "./data";
import { humanize, shortDateTime } from "@/lib/format";
import type { ScreenSpec } from "@/components/dashboards/super-admin/RegisterScreen";

export function useCommsScreen(spec: ScreenSpec, show: (msg: string) => void) {
  const { can, profile } = useCrmAccess();
  const mutation = useCrmMutation(show);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const canView = can("communication.view");
  const isCalling = ["SA-031", "SA-032", "SA-033"].includes(spec.code);

  const summary = useCrmQuery<CrmRecord>(canView ? "/comms/summary" : null);
  const callStats = useCrmQuery<CrmRecord>(canView && isCalling ? `/comms/insights/calls/stats?${rangeQuery()}` : null);
  const calls = useCrmQuery<CrmRecord[]>(canView && isCalling ? `/comms/insights/calls?limit=100&${rangeQuery()}` : null);
  const chatbotStats = useCrmQuery<CrmRecord>(canView && spec.code === "SA-034" ? `/comms/insights/chatbot/stats?${rangeQuery()}` : null);
  const convs = useCrmQuery<CrmRecord[]>(canView && spec.code === "SA-034" ? "/comms/conversations?limit=100" : null);
  const campaigns = useCrmQuery<CrmRecord[]>(canView && spec.code === "SA-035" ? "/comms/campaigns?limit=100" : null);
  const leads = useCrmQuery<CrmRecord[]>(canView && spec.code === "SA-036" ? "/comms/leads?limit=100" : null);
  const channels = useCrmQuery<CrmRecord[]>(profile && spec.code === "SA-037" ? "/comms/channels?limit=100" : null);

  const s = summary.data;
  const cs = callStats.data;
  const cb = chatbotStats.data;
  const callRows = records(calls.data);
  const convRows = records(convs.data);
  const campRows = records(campaigns.data);
  const leadRows = records(leads.data);
  const chanRows = records(channels.data);

  const reloadAll = () => {
    summary.reload();
    callStats.reload();
    calls.reload();
    chatbotStats.reload();
    convs.reload();
    campaigns.reload();
    leads.reload();
    channels.reload();
  };

  let wired: ScreenSpec = spec;

  if (spec.code === "SA-031" || spec.code === "SA-032" || spec.code === "SA-033") {
    const filtered = spec.code === "SA-031"
      ? callRows.filter((c) => !c.direction || text(c.direction) === "INBOUND")
      : spec.code === "SA-032"
        ? callRows.filter((c) => text(c.direction) === "OUTBOUND")
        : callRows;
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: count(cs?.total ?? cs?.callsToday ?? filtered.length) },
        { ...spec.kpis[1], value: count(cs?.answered ?? cs?.completed) },
        { ...spec.kpis[2], value: count(cs?.missed ?? cs?.callbackDue) },
        { ...spec.kpis[3], value: count(cs?.aiHandled) },
        { ...spec.kpis[4], value: count(cs?.humanHandled) },
        { ...spec.kpis[5], value: cs?.costPaise != null ? money(cs.costPaise) : EMPTY },
      ],
      register: {
        ...spec.register,
        rows: filtered.map((c) => [
          text(c.callNo ?? c.id),
          text(c.callerMasked ?? c.phoneMasked ?? c.fromMasked),
          text(c.purpose ?? c.summary ?? c.topic),
          text(c.durationSeconds != null ? `${Math.floor(Number(c.durationSeconds) / 60)}:${String(Number(c.durationSeconds) % 60).padStart(2, "0")}` : EMPTY),
          text(at(c, "owner.name") ?? c.handledBy ?? "AI"),
          humanize(text(c.status ?? "COMPLETED", "")),
        ]),
      },
    };
  } else if (spec.code === "SA-034") {
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: count(cb?.chatsToday ?? cb?.total ?? convRows.length) },
        { ...spec.kpis[1], value: count(cb?.handled ?? cb?.resolved) },
        { ...spec.kpis[2], value: count(cb?.humanEscalations ?? cb?.escalated) },
        { ...spec.kpis[3], value: count(cb?.draftUpdates) },
        { ...spec.kpis[4], value: cb?.costPaise != null ? money(cb.costPaise) : EMPTY },
        { ...spec.kpis[5], value: count(cb?.reviewDue) },
      ],
      register: {
        ...spec.register,
        rows: convRows.map((c) => [
          text(c.conversationNo ?? c.id),
          text(c.subject ?? c.topic ?? c.lastMessage),
          humanize(text(c.language ?? "Hindi", "")),
          humanize(text(c.mode ?? c.channel, "")),
          text(at(c, "owner.name") ?? "AI"),
          humanize(text(c.status, "")),
        ]),
      },
    };
  } else if (spec.code === "SA-035") {
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: count(campRows.length) },
        { ...spec.kpis[1], value: count(campRows.filter((c) => text(c.status) === "SENT").length) },
        { ...spec.kpis[2], value: count(campRows.filter((c) => text(c.status) === "PENDING_APPROVAL").length) },
        { ...spec.kpis[3], value: count(campRows.filter((c) => text(c.status) === "FAILED").length) },
        { ...spec.kpis[4], value: count(s?.optOuts) },
        { ...spec.kpis[5], value: EMPTY },
      ],
      register: {
        ...spec.register,
        rows: campRows.map((c) => [
          text(c.campaignNo ?? c.id),
          text(c.name ?? c.title),
          humanize(text(c.channel ?? "SMS", "")),
          count(c.recipientCount),
          shortDateTime(text(c.scheduledAt ?? c.createdAt, "")),
          humanize(text(c.status, "")),
        ]),
      },
    };
  } else if (spec.code === "SA-036") {
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: count(leadRows.length) },
        { ...spec.kpis[1], value: count(leadRows.filter((l) => text(l.status) === "NEW").length) },
        { ...spec.kpis[2], value: count(leadRows.filter((l) => text(l.status) === "CONTACTED").length) },
        { ...spec.kpis[3], value: count(leadRows.filter((l) => text(l.status) === "CONVERTED").length) },
        { ...spec.kpis[4], value: count(s?.openLeads) },
        { ...spec.kpis[5], value: EMPTY },
      ],
      register: {
        ...spec.register,
        rows: leadRows.map((l) => [
          text(l.leadNo ?? l.id),
          text(l.name ?? l.contactName),
          humanize(text(l.source ?? l.channel, "")),
          text(l.city ?? l.campaign),
          text(at(l, "owner.name") ?? "Unassigned"),
          humanize(text(l.status, "")),
        ]),
      },
    };
  } else if (spec.code === "SA-037") {
    wired = {
      ...spec,
      kpis: [
        { ...spec.kpis[0], value: count(chanRows.length) },
        { ...spec.kpis[1], value: count(chanRows.filter((c) => text(c.status) === "ACTIVE").length) },
        { ...spec.kpis[2], value: count(s?.unreadTeamPosts) },
        { ...spec.kpis[3], value: count(s?.openConversations) },
        { ...spec.kpis[4], value: EMPTY },
        { ...spec.kpis[5], value: EMPTY },
      ],
      register: {
        ...spec.register,
        rows: chanRows.map((c) => [
          text(c.code ?? c.id),
          text(c.name),
          humanize(text(c.visibility ?? c.type ?? "TEAM", "")),
          count(c.memberCount),
          shortDateTime(text(c.updatedAt ?? c.createdAt, "")),
          humanize(text(c.status ?? "ACTIVE", "")),
        ]),
      },
    };
  }

  async function onAction(action: string) {
    if (mutation.busy) return;
    if (action === "Take over" && spec.code === "SA-034") {
      const sel = convRows[selectedIndex] ?? convRows[0];
      if (!sel || !can("communication.create")) return;
      await mutation.run(`/ai/assist/conversations/${sel.id}/takeover`, { body: { version: sel.version ?? 0 } }, "Taken over by human agent.");
      reloadAll();
      return;
    }
    if (action === "Register request" && isCalling) {
      const sel = callRows[selectedIndex] ?? callRows[0];
      if (sel?.conversationId && can("requests.create")) {
        await mutation.run(`/comms/conversations/${sel.conversationId}/convert`, { body: { version: sel.version ?? 0 } }, "Converted to request.");
        reloadAll();
        return;
      }
    }
    if (spec.code === "SA-035" && can("communication.manage")) {
      const sel = campRows[selectedIndex] ?? campRows[0];
      if (sel && /submit|approve/i.test(action)) {
        await mutation.run(`/comms/campaigns/${sel.id}/submit`, { body: { version: sel.version ?? 0 } }, "Campaign submitted for approval.");
        reloadAll();
        return;
      }
      if (sel && /cancel/i.test(action)) {
        const note = reason(); if (!note) return;
        await mutation.run(`/comms/campaigns/${sel.id}/cancel`, { body: { version: sel.version ?? 0, reason: note } }, "Campaign cancelled.");
        reloadAll();
        return;
      }
    }
    if (spec.code === "SA-037" && /create|new|post/i.test(action) && can("communication.create")) {
      const name = window.prompt("Channel name:")?.trim();
      if (!name) return;
      await mutation.run("/comms/channels", { body: { name } }, "Channel created.");
      reloadAll();
      return;
    }
    if (/sync/i.test(action) && can("communication.manage")) {
      await mutation.run("/comms/sync", { method: "POST" }, "Communication sync triggered.");
      reloadAll();
      return;
    }
    show(`${action} refreshed.`);
    reloadAll();
  }

  return { wired, selectedIndex, setSelectedIndex, onAction };
}
