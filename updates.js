// Updates without the Play Store.
// 1) Over-the-air: most releases only change the app's screens/code (web bundle). The app downloads that bundle in the
//    background, checks its SHA-256, keeps it in IndexedDB and the loader in index.html starts it on the next launch.
//    If a new bundle ever fails to start, the loader falls back to the built-in one automatically.
// 2) When a release changes the native shell (permissions, plugins, name/icon), the app downloads the APK itself and
//    opens Android's install screen — one tap.
/* global __BUILD__, __NATIVE__ */
import { Capacitor, CapacitorHttp, registerPlugin } from '@capacitor/core';
export const BUILD = typeof __BUILD__ !== 'undefined' ? Number(__BUILD__) || 0 : 0;
export const NATIVE = typeof __NATIVE__ !== 'undefined' ? String(__NATIVE__) : '';
export const REPO = 'engkamal360-ui/BaitnaApp';
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/baitna.apk`;
const isNative = Capacitor.isNativePlatform();

export async function latestRelease() {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
  if (!r.ok) throw new Error('http ' + r.status);
  const j = await r.json();
  return { n: parseInt(String(j.tag_name || '').replace(/\D/g, ''), 10) || 0, tag: j.tag_name, notes: String(j.body || '').trim() };
}
async function getText(url) {
  if (isNative) { const r = await CapacitorHttp.get({ url, responseType: 'text', headers: { 'Cache-Control': 'no-cache' } }); if (r.status !== 200) throw new Error('http ' + r.status); return typeof r.data === 'string' ? r.data : JSON.stringify(r.data); }
  const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('http ' + r.status); return r.text();
}
const sha256 = async (s) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))).map((b) => b.toString(16).padStart(2, '0')).join('');
const idb = () => new Promise((res, rej) => { const q = indexedDB.open('baitna-ota', 1); q.onupgradeneeded = () => q.result.createObjectStore('b'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
const put = async (v) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('b', 'readwrite'); t.objectStore('b').put(v, 'cur'); t.oncomplete = res; t.onerror = () => rej(t.error); }); };
export const storedOta = async () => { try { const d = await idb(); return await new Promise((res) => { const q = d.transaction('b', 'readonly').objectStore('b').get('cur'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } };

// → { mode: 'ota', ready: true } when the new screens are downloaded and verified, or { mode: 'apk' } when an install is needed
export async function prepareUpdate(rel) {
  const base = `https://github.com/${REPO}/releases/download/${rel.tag}/`;
  try {
    const have = await storedOta(); if (have && have.v === rel.n && have.native === NATIVE) return { mode: 'ota', ready: true };
    const meta = JSON.parse(await getText(base + 'web.json'));
    if (meta.native !== NATIVE || meta.v !== rel.n) return { mode: 'apk' };
    const code = await getText(base + 'web.js');
    if ((await sha256(code)) !== meta.sha256) throw new Error('checksum');
    await put({ v: meta.v, native: meta.native, code, at: Date.now() });
    return { mode: 'ota', ready: true };
  } catch (e) { console.warn('ota', e); return { mode: 'apk' }; }
}
export function markBootOk() { try { localStorage.setItem('ota.ok', String(BUILD)); } catch (e) {} }

const Installer = registerPlugin('ApkInstaller');
// downloads the APK inside the app and opens Android's "Update" screen; falls back to the browser link
export async function installApk(onProgress) {
  if (!isNative) { location.href = APK_URL; return { opened: 'browser' }; }
  let sub = null;
  try { sub = await Installer.addListener('progress', (e) => onProgress && onProgress(e.p)); } catch (e) {}
  try { return await Installer.install({ url: APK_URL }); }
  catch (e) { location.href = APK_URL; return { opened: 'browser' }; }
  finally { try { sub && sub.remove(); } catch (e) {} }
}
