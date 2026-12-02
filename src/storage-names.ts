// The game's on-phone keys used to start with "tad." (from the working name Tandem After Dark).
// They now start with "nod.". This moves anything saved under the old names once, so no one loses
// their progress, Couple Pass, name or settings. It must run before anything else reads storage.
export const OLD = 'tad.';
export const NEW = 'nod.';

export function moveOldKeys(s: Storage) {
  const old: string[] = [];
  for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith(OLD)) old.push(k); }
  for (const k of old) {
    const v = s.getItem(k); const nk = NEW + k.slice(OLD.length);
    // A value already saved under the new name is newer: keep it.
    if (v !== null && s.getItem(nk) === null) s.setItem(nk, v);
    s.removeItem(k);
  }
}

for (const get of [() => localStorage, () => sessionStorage]) {
  try { moveOldKeys(get()); } catch { /* storage blocked or full: the game still runs */ }
}
