// The developer panel's unpublished work, kept on this device (in IndexedDB: icons
// and code are too big for where everything else is kept).
const open = () => new Promise((yes, no) => {
  const r = indexedDB.open('julios-dev', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('drafts');
  r.onsuccess = () => yes(r.result);
  r.onerror = () => no(r.error);
});
const run = async (mode, fn) => {
  const db = await open();
  try {
    return await new Promise((yes, no) => { const r = fn(db.transaction('drafts', mode).objectStore('drafts')); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); });
  } finally { db.close(); }
};
export const loadDrafts = (who) => run('readonly', (s) => s.get(who)).then((x) => (Array.isArray(x) ? x : [])).catch(() => []);
// (one at a time, so an older save never lands on a newer one)
let last = Promise.resolve();
export const keepDrafts = (who, list) => {
  others?.postMessage({ who, list });
  return (last = last.then(() => run('readwrite', (s) => s.put(list, who))).catch((e) => console.warn(e)));
};
// (and other tabs hear about it, so one never saves over another's work)
const others = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('julios-drafts');
export function onDrafts(who, fn) {
  const hear = (e) => { if (e.data.who === who) fn(e.data.list); };
  others?.addEventListener('message', hear);
  return () => others?.removeEventListener('message', hear);
}

// ---- working out what was dropped or pasted ----
const ENDS = /\.[a-z0-9]{1,5}$/i;
export const nameFromFile = (file) => pretty(file.replace(ENDS, ''));
const pretty = (x) => x.replace(/[-_+]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b[a-z]/g, (m) => m.toUpperCase()).slice(0, 60);
export function nameFromCode(code) {
  const title = /<title[^>]*>([^<]+)</i.exec(code)?.[1];
  if (title) return new DOMParser().parseFromString(title, 'text/html').body.textContent.replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!isLink(code)) return '';
  try {
    const parts = new URL(code.trim()).pathname.split('/').filter((x) => x && !/^(index\.\w+|embed|games?|play)$/i.test(x));
    return parts.length ? nameFromFile(decodeURIComponent(parts[parts.length - 1])) : '';
  } catch { return ''; }
}
export const isLink = (x) => /^https?:\/\/\S+$/i.test(x.trim());
// several links, one on each line
export function linksIn(x) {
  const lines = x.split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.length > 1 && lines.every(isLink) ? lines : null;
}
