// PDF → page images, entirely on the phone (pdf.js shipped in the app under www/pdf/). Nothing is uploaded except the resulting pages.
let libP = null;
function lib() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!libP) libP = new Promise((res, rej) => { const s = document.createElement('script'); s.src = new URL('pdf/pdf.min.js', location.href).href; s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdf/pdf.worker.min.js', location.href).href; res(window.pdfjsLib); }; s.onerror = () => { libP = null; rej(new Error('pdf-lib')); }; document.head.appendChild(s); });
  return libP;
}
export const isPdf = (f) => !!f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''));
export async function pdfToImages(file, maxSide = 1600, maxPages = 20) {
  const pdfjs = await lib();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  const out = [];
  for (let i = 1; i <= Math.min(doc.numPages, maxPages); i++) {
    const page = await doc.getPage(i); const v0 = page.getViewport({ scale: 1 });
    const sc = Math.min(2.5, maxSide / Math.max(v0.width, v0.height)); const v = page.getViewport({ scale: sc });
    const c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: g, viewport: v }).promise;
    out.push(c.toDataURL('image/jpeg', 0.72));
  }
  return out;
}
