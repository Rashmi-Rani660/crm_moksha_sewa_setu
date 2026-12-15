"use client";

import type { Socket } from "socket.io-client";
import { teamApi, teamSocket, type TeamPerson } from "./teamLive";

/**
 * Audio calls between a case manager (in the browser) and staff / volunteers (in their apps), on the team
 * socket with the same signaling the apps use (backend teamCall.socket.ts):
 *   caller → call:initiate … callee → call:accept, then the caller sends call:offer, the callee call:answer,
 *   both trade call:ice-candidate and report call:connected; call:end / call:reject / call:cancel close it.
 */

export type CallPhase = "idle" | "calling" | "ringing" | "incoming" | "connecting" | "active" | "ended";

export interface CallState {
  phase: CallPhase;
  direction: "outgoing" | "incoming" | null;
  callId: string | null;
  person: TeamPerson | null;
  muted: boolean;
  /** Server time the call connected (both sides show the same talk time). */
  connectedAt: number | null;
  /** Why it ended, shown for a moment ("Call ended", "No answer" …). */
  endLabel: string;
  endMessage: string;
}

const IDLE: CallState = { phase: "idle", direction: null, callId: null, person: null, muted: false, connectedAt: null, endLabel: "", endMessage: "" };
let state: CallState = IDLE;
const listeners = new Set<() => void>();

export const getCallState = () => state;
export function subscribeCall(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function set(patch: Partial<CallState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const FALLBACK_ICE: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
const CONNECT_TIMEOUT_MS = 30_000;
const ENDED_SHOWN_MS = 2_500;

const ERROR_TEXT: Record<string, string> = {
  busy: "This person is on another call.",
  unavailable: "This person cannot be reached right now (their app is closed and has no notifications). Please try later.",
  not_allowed: "You cannot call this person.",
  already_in_call: "You are already on a call.",
  rate_limited: "Too many calls. Please wait a minute and try again.",
  invalid: "This person cannot be called.",
};

let pc: RTCPeerConnection | null = null;
let mic: MediaStream | null = null;
let remoteAudio: HTMLAudioElement | null = null;
let iceServers: RTCIceServer[] = FALLBACK_ICE;
let pendingCandidates: RTCIceCandidateInit[] = [];
let connectTimer: number | undefined;
let endedTimer: number | undefined;

type Ack = { ok: boolean; code?: string; message?: string; call?: { callId: string; status?: string } };

function request(event: string, payload: unknown, timeoutMs = 10_000): Promise<Ack> {
  return new Promise((resolve) => {
    const socket = teamSocket();
    if (!socket.connected) return resolve({ ok: false, code: "offline", message: "Not connected. Check your internet." });
    socket.timeout(timeoutMs).emit(event, payload, (err: unknown, result: Ack) => {
      resolve(err ? { ok: false, code: "timeout", message: "The server did not answer" } : result ?? { ok: false });
    });
  });
}
const send = (event: string, payload: unknown) => teamSocket().emit(event, payload);
const mine = (p: { callId?: string } | null | undefined) => Boolean(p?.callId && p.callId === state.callId);
const isCaller = () => state.direction === "outgoing";

async function openMic() {
  if (mic) return mic;
  mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
  return mic;
}

async function loadIce() {
  try {
    const config = await teamApi.iceServers();
    iceServers = config?.iceServers?.length ? config.iceServers : FALLBACK_ICE;
  } catch {
    iceServers = FALLBACK_ICE;
  }
}

function cleanup() {
  window.clearTimeout(connectTimer);
  connectTimer = undefined;
  pc?.close();
  pc = null;
  mic?.getTracks().forEach((t) => t.stop());
  mic = null;
  if (remoteAudio) {
    remoteAudio.srcObject = null;
    remoteAudio.remove();
    remoteAudio = null;
  }
  pendingCandidates = [];
}

function finish(label: string, message = "") {
  cleanup();
  set({ phase: "ended", endLabel: label, endMessage: message });
  window.clearTimeout(endedTimer);
  endedTimer = window.setTimeout(() => {
    if (state.phase === "ended") set(IDLE);
  }, ENDED_SHOWN_MS);
}

function failCall(reason: string, label: string) {
  if (state.callId) send("call:failed", { callId: state.callId, reason });
  finish("Call failed", label);
}

function createPeer(): RTCPeerConnection {
  pc?.close();
  const peer = new RTCPeerConnection({ iceServers });
  pc = peer;
  mic?.getTracks().forEach((track) => {
    track.enabled = !state.muted;
    peer.addTrack(track, mic!);
  });
  peer.onicecandidate = (event) => {
    const c = event.candidate;
    if (!c || !state.callId) return;
    send("call:ice-candidate", { callId: state.callId, candidate: { candidate: c.candidate, sdpMid: c.sdpMid ?? null, sdpMLineIndex: c.sdpMLineIndex ?? null } });
  };
  peer.ontrack = (event) => {
    if (!remoteAudio) {
      remoteAudio = document.createElement("audio");
      remoteAudio.autoplay = true;
      remoteAudio.style.display = "none";
      document.body.appendChild(remoteAudio);
    }
    remoteAudio.srcObject = event.streams[0] ?? new MediaStream([event.track]);
    void remoteAudio.play().catch(() => undefined);
  };
  peer.onconnectionstatechange = () => {
    if (peer !== pc) return;
    if (peer.connectionState === "connected") {
      window.clearTimeout(connectTimer);
      if (state.phase !== "active") {
        set({ phase: "active", connectedAt: state.connectedAt ?? Date.now() });
        if (state.callId) send("call:connected", { callId: state.callId });
      }
    } else if (peer.connectionState === "failed") {
      failCall("ice_failed", "The call could not connect. Please check your internet.");
    }
  };
  return peer;
}

async function addRemoteCandidate(candidate: RTCIceCandidateInit) {
  if (!pc || !pc.remoteDescription) {
    pendingCandidates.push(candidate);
    return;
  }
  try {
    await pc.addIceCandidate(candidate);
  } catch {
    /* a candidate of an old round: harmless */
  }
}

async function flushCandidates() {
  const queued = pendingCandidates;
  pendingCandidates = [];
  for (const c of queued) await addRemoteCandidate(c);
}

function startConnectTimer() {
  window.clearTimeout(connectTimer);
  connectTimer = window.setTimeout(() => failCall("connect_timeout", "The call could not connect. Please check your internet."), CONNECT_TIMEOUT_MS);
}

// ---- placing a call ----------------------------------------------------------------------------------------

export async function startCall(person: TeamPerson) {
  if (state.phase !== "idle" && state.phase !== "ended") return;
  window.clearTimeout(endedTimer);
  set({ ...IDLE, phase: "calling", direction: "outgoing", person });
  try {
    await Promise.all([openMic(), loadIce()]);
  } catch {
    finish("Call failed", "Allow the microphone for this site (the lock icon in the address bar), then call again.");
    return;
  }
  if (getCallState().phase !== "calling") return; // hung up meanwhile
  const result = await request("call:initiate", { receiverId: person.id });
  if (getCallState().phase !== "calling") {
    if (result.ok && result.call?.callId) send("call:cancel", { callId: result.call.callId });
    return;
  }
  if (!result.ok || !result.call?.callId) {
    const label = result.code === "busy" ? "Busy" : result.code === "unavailable" ? "Unavailable" : "Call failed";
    finish(label, ERROR_TEXT[result.code ?? ""] ?? result.message ?? "The call could not be placed.");
    return;
  }
  set({ callId: result.call.callId });
}

/** The other person answered: the caller offers the audio. */
async function onAnswered(p: { callId?: string }) {
  if (!mine(p) || !isCaller()) return;
  set({ phase: "connecting" });
  startConnectTimer();
  try {
    const peer = createPeer();
    const offer = await peer.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: false });
    await peer.setLocalDescription(offer);
    send("call:offer", { callId: state.callId, sdp: { type: "offer", sdp: offer.sdp } });
  } catch {
    failCall("sdp_failed", "The call could not connect.");
  }
}

// ---- receiving a call --------------------------------------------------------------------------------------

function onIncoming(p: { callId?: string; caller?: Partial<TeamPerson> & { id?: string } }) {
  if (!p?.callId || state.callId === p.callId) return;
  if (state.phase !== "idle" && state.phase !== "ended") return; // the server already counts me as busy
  window.clearTimeout(endedTimer);
  const c = p.caller ?? {};
  const person: TeamPerson = {
    id: String(c.id ?? ""),
    name: String(c.name ?? "Team member"),
    phone: String(c.phone ?? ""),
    designation: String(c.designation ?? ""),
    department: String(c.department ?? ""),
    avatarUrl: String(c.avatarUrl ?? ""),
    role: c.role === "volunteer" ? "volunteer" : "staff",
  };
  set({ ...IDLE, phase: "incoming", direction: "incoming", callId: p.callId, person });
  send("call:ringing", { callId: p.callId });
}

export async function acceptCall() {
  if (state.phase !== "incoming" || !state.callId) return;
  set({ phase: "connecting" });
  try {
    await Promise.all([openMic(), loadIce()]);
  } catch {
    send("call:reject", { callId: state.callId });
    finish("Call failed", "Allow the microphone for this site (the lock icon in the address bar) to take calls.");
    return;
  }
  createPeer();
  const result = await request("call:accept", { callId: state.callId });
  if (!result.ok) {
    finish("Call ended", result.message ?? "This call has ended.");
    return;
  }
  startConnectTimer();
}

async function answerOffer(sdp: RTCSessionDescriptionInit) {
  try {
    const peer = pc ?? createPeer();
    await peer.setRemoteDescription(sdp);
    await flushCandidates();
    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);
    send("call:answer", { callId: state.callId, sdp: { type: "answer", sdp: answer.sdp } });
  } catch {
    failCall("sdp_failed", "The call could not connect.");
  }
}

export function rejectCall() {
  if (state.phase !== "incoming" || !state.callId) return;
  send("call:reject", { callId: state.callId });
  finish("Call declined");
}

// ---- during a call -----------------------------------------------------------------------------------------

export function hangUp() {
  const { callId, phase } = state;
  if (!callId) {
    finish("Call ended");
    return;
  }
  send(phase === "calling" || phase === "ringing" ? "call:cancel" : "call:end", { callId });
  finish("Call ended");
}

export function toggleMute() {
  const muted = !state.muted;
  mic?.getTracks().forEach((t) => (t.enabled = !muted));
  set({ muted });
}

// ---- socket events -----------------------------------------------------------------------------------------

const attached = new WeakSet<Socket>();

/** Listens for call events on the team socket (once per socket). */
export function attachCalls(socket: Socket) {
  if (attached.has(socket)) return;
  attached.add(socket);
  socket.on("call:incoming", onIncoming);
  socket.on("call:ringing", (p) => {
    if (mine(p) && state.phase === "calling") set({ phase: "ringing" });
  });
  socket.on("call:accept", onAnswered);
  socket.on("call:reject", (p) => mine(p) && finish("Call declined"));
  socket.on("call:cancel", (p) => mine(p) && finish("Missed call"));
  socket.on("call:missed", (p) => mine(p) && finish("Missed call"));
  socket.on("call:timeout", (p) => mine(p) && finish("No answer"));
  socket.on("call:failed", (p) => mine(p) && finish("Call failed"));
  socket.on("call:busy", (p) => isCaller() && state.phase === "calling" && p?.receiverId === state.person?.id && finish("Busy", ERROR_TEXT.busy));
  socket.on("call:end", (p) => {
    if (!mine(p)) return;
    if (p?.reason === "answered_elsewhere") finish("Answered elsewhere");
    else finish(state.phase === "incoming" ? "Missed call" : "Call ended");
  });
  socket.on("call:offer", (p) => {
    if (mine(p) && !isCaller() && p?.sdp?.type === "offer") void answerOffer(p.sdp);
  });
  socket.on("call:answer", async (p) => {
    if (!mine(p) || !isCaller() || !pc || p?.sdp?.type !== "answer") return;
    try {
      await pc.setRemoteDescription(p.sdp);
      await flushCandidates();
    } catch {
      failCall("sdp_failed", "The call could not connect.");
    }
  });
  socket.on("call:ice-candidate", (p) => {
    if (mine(p) && p?.candidate?.candidate) void addRemoteCandidate(p.candidate);
  });
  socket.on("call:connected", (p) => {
    if (mine(p) && typeof p?.connectedAt === "number") set({ connectedAt: p.connectedAt });
  });
  socket.on("connect", async () => {
    // Back after a network drop: carry the call over to this connection, or close it.
    if (state.callId && ["calling", "ringing", "connecting", "active"].includes(state.phase)) {
      const result = await request("call:rejoin", { callId: state.callId });
      if (!result.ok) finish("Call ended");
    }
  });
}
