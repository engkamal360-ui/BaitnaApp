import * as esbuild from 'esbuild';
import fs from 'fs';
import crypto from 'crypto';
fs.rmSync('www', { recursive: true, force: true });
fs.mkdirSync('www/fonts', { recursive: true });

const fdir = 'node_modules/@fontsource/ibm-plex-sans-arabic/files/';
let faces = '';
for (const sub of ['arabic', 'latin']) for (const w of [400, 600, 700]) {
  const f = `ibm-plex-sans-arabic-${sub}-${w}-normal.woff2`;
  if (!fs.existsSync(fdir + f)) continue;
  fs.copyFileSync(fdir + f, 'www/fonts/' + f);
  faces += `@font-face{font-family:'IBM Plex Sans Arabic';font-weight:${w};font-display:swap;src:url(fonts/${f}) format('woff2');${sub === 'latin' ? 'unicode-range:U+0000-00FF,U+2000-206F,U+20AC;' : ''}}\n`;
}
const css = faces + `html,body{margin:0;height:100%;background:#F4F3EF}#root{height:100%}
.app{width:100% !important;height:100% !important;padding-top:env(safe-area-inset-top)}
.nav{padding-bottom:calc(10px + env(safe-area-inset-bottom)) !important}
*{-webkit-tap-highlight-color:transparent}
` + fs.readFileSync('styles.css', 'utf8');
const BUILD = Number(process.env.GITHUB_RUN_NUMBER || 0);
// "native" fingerprint: anything that changes the Android shell. Over-the-air bundles only go to apps with the same fingerprint.
const pj = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const nativeSrc = JSON.stringify(Object.entries(pj.dependencies || {}).filter(([k]) => /capacitor/.test(k)).sort()) + fs.readFileSync('capacitor.config.json', 'utf8') + fs.readFileSync('prepare-android.mjs', 'utf8') + (fs.existsSync('make_icons.py') ? fs.readFileSync('make_icons.py', 'utf8') : '');
const NATIVE = crypto.createHash('sha256').update(nativeSrc).digest('hex').slice(0, 16);
fs.writeFileSync('www/app.css', css);
await esbuild.build({ entryPoints: ['main.js'], bundle: true, minify: true, format: 'iife', target: 'chrome89',
  loader: { '.html': 'text' }, outfile: 'www/app.js', define: { __BUILD__: String(BUILD), __NATIVE__: JSON.stringify(NATIVE) },
  banner: { js: '(function(){var s=document.createElement("style");s.textContent=' + JSON.stringify(css) + ';document.head.appendChild(s)})();' } });
// loader: start a newer verified over-the-air bundle if there is one, otherwise the built-in app.js; never retry a bundle that failed to start
const loader = `(function(){var BASE=${BUILD},NATIVE=${JSON.stringify(NATIVE)};
function go(code){var s=document.createElement('script');if(code){s.src=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));s.onerror=function(){go()}}else s.src='app.js';document.body.appendChild(s)}
try{var ls=localStorage,q=indexedDB.open('baitna-ota',1);q.onupgradeneeded=function(){q.result.createObjectStore('b')};
q.onsuccess=function(){try{var g=q.result.transaction('b','readonly').objectStore('b').get('cur');g.onsuccess=function(){var r=g.result,v=r&&String(r.v);
if(!r||r.v<=BASE||r.native!==NATIVE||ls.getItem('ota.bad')===v)return go();
if(ls.getItem('ota.booting')===v&&ls.getItem('ota.ok')!==v){ls.setItem('ota.bad',v);return go()}
ls.setItem('ota.booting',v);go(r.code)};g.onerror=function(){go()}}catch(e){go()}};q.onerror=function(){go()}}catch(e){go()}})();`;
fs.writeFileSync('www/index.html', `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<meta name="theme-color" content="#0F766E"><title>بيتنا</title>
<style>html,body{margin:0;height:100%;background:#F4F3EF}</style></head>
<body><div id="root"></div><script>${loader}</script></body></html>`);
// over-the-air artifacts for the GitHub release
fs.mkdirSync('ota', { recursive: true });
const code = fs.readFileSync('www/app.js', 'utf8');
fs.writeFileSync('ota/web.js', code);
fs.writeFileSync('ota/web.json', JSON.stringify({ v: BUILD, native: NATIVE, sha256: crypto.createHash('sha256').update(code).digest('hex') }));
// on-device text recognition (Tesseract): worker, wasm cores and Arabic/English models — served locally, no internet needed
fs.mkdirSync('www/pdf', { recursive: true });
for (const f of ['pdf.min.js', 'pdf.worker.min.js']) fs.copyFileSync('node_modules/pdfjs-dist/build/' + f, 'www/pdf/' + f);
fs.mkdirSync('www/ocr/lang', { recursive: true });
fs.copyFileSync('node_modules/tesseract.js/dist/worker.min.js', 'www/ocr/worker.min.js');
for (const f of ['tesseract-core-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js']) fs.copyFileSync('node_modules/tesseract.js-core/' + f, 'www/ocr/' + f);
for (const l of ['ara', 'eng']) fs.copyFileSync(`node_modules/@tesseract.js-data/${l}/4.0.0_best_int/${l}.traineddata.gz`, `www/ocr/lang/${l}.traineddata.gz`);
console.log('built', fs.statSync('www/app.js').size);
