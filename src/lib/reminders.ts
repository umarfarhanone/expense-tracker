import { useEffect, useState } from 'react';
import { addDays, addMonths, diffDays, fmtDate, parseISO, toISO } from './dates';
import { fmt } from './money';
import { remindersCacheUrl } from './pwa';
import type { Occurrence } from './schedule';

/** Human wording for one reminder, used in the app and in phone notifications. */
export function describe(o: Occurrence, today: Date) {
  const n = diffDays(o.date, today);
  const when = n < 0 ? `overdue since ${fmtDate(o.date)}` : n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : `due ${fmtDate(o.date)}`;
  const who = o.r.person ? ` ${o.r.kind === 'income' ? 'from' : 'to'} ${o.r.person}` : '';
  const amount = fmt(o.remaining);
  const title = o.r.kind === 'income' ? `Receive ${amount}${who}` : `Pay ${amount}${who}`;
  return { title, body: `${o.r.name} · ${when}`, overdue: n < 0, days: n };
}

const NOTIFIED_KEY = 'expense-tracker:notified';

export const notificationsSupported = () => typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;

export function usePermission() {
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(() => (notificationsSupported() ? Notification.permission : 'unsupported'));
  useEffect(() => {
    const check = () => notificationsSupported() && setPerm(Notification.permission);
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);
  return [perm, setPerm] as const;
}

/** Asks for permission to show phone alerts, and lets Android check for due payments in the background. */
export async function enableAlerts(): Promise<NotificationPermission | 'unsupported'> {
  if (!notificationsSupported()) return 'unsupported';
  const p = await Notification.requestPermission();
  if (p === 'granted') {
    try {
      const reg = await navigator.serviceWorker.ready;
      const ps = (reg as unknown as { periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> } }).periodicSync;
      await ps?.register('due-check', { minInterval: 12 * 60 * 60 * 1000 });
    } catch {
      /* background checks are a bonus; alerts on opening still work */
    }
  }
  return p;
}

/**
 * Keeps reminders flowing:
 * - saves the upcoming list where the service worker can read it (for alerts while the app is closed);
 * - when the app is open, shows one phone notification per day for anything newly due.
 */
export function useReminders(upcoming: Occurrence[], alerts: Occurrence[], today: Date, remindDays: number) {
  const todayIso = toISO(today);

  useEffect(() => {
    if (typeof caches === 'undefined') return;
    const horizon = addMonths(today, 2);
    const items = upcoming
      .filter((o) => o.date.getTime() <= horizon.getTime())
      .map((o) => {
        const d = describe(o, today);
        return { key: `${o.r.id}|${o.iso}`, title: d.title, body: d.body, date: o.iso, remindFrom: toISO(addDays(o.date, -remindDays)) };
      });
    caches
      .open('et-reminders')
      .then((c) => c.put(remindersCacheUrl(), new Response(JSON.stringify({ items }), { headers: { 'Content-Type': 'application/json' } })))
      .catch(() => {});
  }, [upcoming, today, remindDays]);

  useEffect(() => {
    if (!notificationsSupported() || Notification.permission !== 'granted' || !alerts.length) return;
    let notified: { date: string; keys: string[] } = { date: '', keys: [] };
    try {
      notified = JSON.parse(localStorage.getItem(NOTIFIED_KEY) ?? '') ?? notified;
    } catch {
      /* first time */
    }
    const already = new Set(notified.date === todayIso ? notified.keys : []);
    const fresh = alerts.filter((o) => !already.has(`${o.r.id}|${o.iso}`));
    if (!fresh.length) return;
    const lines = alerts.map((o) => describe(o, parseISO(todayIso)));
    const title = alerts.length === 1 ? lines[0].title : `${alerts.length} payments need attention`;
    const body = alerts.length === 1 ? lines[0].body : lines.slice(0, 5).map((l) => `${l.title} · ${l.body}`).join('\n');
    navigator.serviceWorker.ready
      .then((reg) =>
        reg.showNotification(title, {
          body,
          tag: 'et-due',
          icon: `${import.meta.env.BASE_URL}icons/icon-192.png`,
          badge: `${import.meta.env.BASE_URL}icons/badge-96.png`,
          data: { url: `${location.origin}${import.meta.env.BASE_URL}#/payments` },
        }),
      )
      .then(() => localStorage.setItem(NOTIFIED_KEY, JSON.stringify({ date: todayIso, keys: [...already, ...fresh.map((o) => `${o.r.id}|${o.iso}`)] })))
      .catch(() => {});
  }, [alerts, todayIso]);
}
