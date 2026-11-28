// "New version available" — the app asks GitHub for the newest build when it's opened (no server, no account data involved).
/* global __BUILD__ */
export const BUILD = typeof __BUILD__ !== 'undefined' ? Number(__BUILD__) || 0 : 0;
export const REPO = 'engkamal360-ui/BaitnaApp';
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/baitna.apk`;
export async function latestRelease() {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
  if (!r.ok) throw new Error('http ' + r.status);
  const j = await r.json();
  return { n: parseInt(String(j.tag_name || '').replace(/\D/g, ''), 10) || 0, notes: String(j.body || '').trim() };
}
