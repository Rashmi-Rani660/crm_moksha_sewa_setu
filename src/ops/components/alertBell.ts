"use client";

import { useEffect } from "react";

/** The staff app's alert bell (moksha_mobile res/raw/moksha_alarm.wav), looped while a popup waits. */
const ALARM_SRC = "/sounds/moksha_alarm.wav";

/**
 * Rings the bell on loop while `ringing` is true. Browsers block sound until the page has been
 * clicked once, so a blocked start is tried again on the first click or key press.
 */
export function useAlarmBell(ringing: boolean) {
  useEffect(() => {
    if (!ringing) return;
    const audio = new Audio(ALARM_SRC);
    audio.loop = true;
    const play = () => void audio.play().catch(() => undefined);
    play();
    window.addEventListener("pointerdown", play, { once: true });
    window.addEventListener("keydown", play, { once: true });
    return () => {
      window.removeEventListener("pointerdown", play);
      window.removeEventListener("keydown", play);
      audio.pause();
      audio.src = "";
    };
  }, [ringing]);
}

/**
 * Popups this user has answered, kept in the browser so a reload does not bring them back.
 * `kind` keeps the lists apart ("request" for the verifier's popups, "case" for the case manager's).
 */
const doneKey = (kind: string, user: string) => `sewa.${kind}Popups.done.${user}`;

export function readDone(kind: string, user: string): Set<string> {
  try {
    const list: unknown = JSON.parse(window.localStorage.getItem(doneKey(kind, user)) ?? "[]");
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function markDone(kind: string, user: string, id: string) {
  try {
    const list = [...readDone(kind, user)].filter((x) => x !== id);
    list.push(id);
    window.localStorage.setItem(doneKey(kind, user), JSON.stringify(list.slice(-300)));
  } catch {
    /* storage not available: the popup may come back after a reload */
  }
}
