// Premium card faces drawn in HTML/CSS (no images, no official emblems, no barcodes).
// They echo the colours and layout of the real document so it's recognisable at a glance in the wallet,
// but they are display cards inside Baitna, not replicas of official documents.
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const AR = '٠١٢٣٤٥٦٧٨٩';
const arNum = (s) => String(s).replace(/\d/g, (d) => AR[d]);
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const fmtD = (d) => { if (!d) return ''; const m = String(d).match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/); if (!m) return esc(d); return (m[3] ? arNum(+m[3]) + ' ' : '') + MONTHS[+m[2] - 1] + ' ' + arNum(m[1]); };

// Egyptian national ID: C YYMMDD GG SSSS X → birth date + gender
export function egNid(num) {
  const n = String(num || '').replace(/\D/g, '');
  if (n.length !== 14 || !/^[23]/.test(n)) return null;
  const y = (n[0] === '2' ? 1900 : 2000) + +n.slice(1, 3), m = +n.slice(3, 5), d = +n.slice(5, 7);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { dob: y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'), male: +n[12] % 2 === 1 };
}

export const TPLS = [['auto', 'تلقائي'], ['nid', 'بطاقة هوية'], ['dl', 'رخصة'], ['passport', 'جواز سفر'], ['birth', 'شهادة ميلاد'], ['health', 'تأمين صحي'], ['plain', 'بسيط']];
export const COUNTRIES = [['eg', '🇪🇬 مصر'], ['sa', '🇸🇦 السعودية'], ['ae', '🇦🇪 الإمارات'], ['xx', '🌍 أخرى']];

export function tplOf(k) {
  if ((k.kind || 'id') === 'bank') return 'bank';
  if (k.tpl && k.tpl !== 'auto') return k.tpl;
  const t = (k.type || '') + ' ' + (k.issuer || '');
  if (/(ميلاد|birth)/i.test(t)) return 'birth';
  if (/(جواز|باسبور|passport)/i.test(t)) return 'passport';
  if (/(رخصة|رخصه|licen)/i.test(t)) return 'dl';
  if ((k.kind || 'id') === 'health' || /(تأمين|تامين|صحي|insur)/i.test(t)) return 'health';
  if (/(قومي|هوية|هويه|إقامة|اقامة|شخصية|شخصيه|national|\bid\b|iqama|emirates)/i.test(t)) return 'nid';
  return 'plain';
}

const SIL = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="8" r="4.2"/><path d="M3.5 22c.8-5 4.4-7.5 8.5-7.5s7.7 2.5 8.5 7.5z"/></svg>';
const photo = (k, cls) => `<div class="${cls}">${k.pic ? `<img src="${esc(k.pic)}" alt="">` : SIL}</div>`;
const sheen = '<i class="cf-sheen"></i>';
const flagEG = '<i class="cf-flag cf-eg"></i>', flagSA = '<i class="cf-flag cf-sa"></i>', flagAE = '<i class="cf-flag cf-ae"></i>';
const PYR = '<svg class="cf-pyr" viewBox="0 0 400 200" preserveAspectRatio="none"><polygon points="150,200 255,40 360,200" fill="#e2ad6f"/><polygon points="255,40 360,200 300,200" fill="#c98a4c" opacity=".5"/><polygon points="290,200 345,95 400,200" fill="#e2b27a" opacity=".85"/><polygon points="60,200 115,110 170,200" fill="#e7b880" opacity=".8"/><rect y="176" width="400" height="24" fill="#e9c29a" opacity=".55"/></svg>';
const splitName = (n) => { const p = String(n || '').trim().split(/\s+/); return [p[0] || '', p.slice(1).join(' ')]; };
const ltr = (s) => `<bdi dir="ltr">${esc(s)}</bdi>`;

function nidFront(k, o) {
  const c = k.ctry || 'eg', nm = k.fname || o.whoName || '', [first, rest] = splitName(nm);
  const eg = egNid(k.num), dob = k.dob || (eg && eg.dob);
  if (c === 'sa') return `<div class="cf cf-sa">${flagSA}<div class="cf-sa-w"></div>
    <div class="cf-h"><b>${esc(k.type || 'الهوية الوطنية')}</b><small>المملكة العربية السعودية</small></div>${photo(k, 'cf-ph cf-ph-sa')}
    <div class="cf-nm" style="top:36%">${esc(nm)}</div>${dob ? `<div class="cf-kv" style="top:52%"><small>تاريخ الميلاد</small>${fmtD(dob)}</div>` : ''}
    <div class="cf-no">${ltr(k.num || '')}</div>${sheen}</div>`;
  if (c === 'ae') return `<div class="cf cf-ae">${flagAE}<div class="cf-ae-bar"></div>
    <div class="cf-h"><b>${esc(k.type || 'بطاقة الهوية')}</b><small>الإمارات العربية المتحدة</small></div>${photo(k, 'cf-ph cf-ph-ae')}
    <div class="cf-nm" style="top:36%">${esc(nm)}</div>${dob ? `<div class="cf-kv" style="top:52%"><small>تاريخ الميلاد</small>${fmtD(dob)}</div>` : ''}
    <div class="cf-no">${ltr(k.num || '')}</div>${sheen}</div>`;
  if (c === 'xx') return plainFront(k, o);
  return `<div class="cf cf-egid">${PYR}<div class="cf-band"></div>${flagEG}
    <div class="cf-h cf-h-eg"><b>${esc(k.type || 'بطاقة الرقم القومي')}</b><small>مصر</small></div>${photo(k, 'cf-ph cf-ph-eg')}
    <div class="cf-f" style="top:29%"><small>الاسم</small>${esc(first)}</div><div class="cf-f" style="top:43%">${esc(rest)}</div>
    ${k.addr ? `<div class="cf-f cf-f-s" style="top:57%"><small>العنوان</small>${esc(k.addr)}</div>` : ''}
    ${dob ? `<div class="cf-dob"><small>تاريخ الميلاد</small>${fmtD(dob)}</div>` : ''}
    <div class="cf-nid">${ltr(k.num || '')}</div>${sheen}</div>`;
}
function nidBack(k, o) {
  const c = k.ctry || 'eg', eg = egNid(k.num);
  const g = k.gender || (eg ? (eg.male ? 'ذكر' : 'أنثى') : '');
  const cls = c === 'sa' ? 'cf-sa cf-sab' : c === 'ae' ? 'cf-ae cf-aeb' : c === 'xx' ? 'cf-plain' : 'cf-egb';
  return `<div class="cf ${cls}">${c === 'eg' ? '<div class="cf-sun"></div>' + flagEG : c === 'sa' ? flagSA : c === 'ae' ? flagAE : ''}
    <div class="cf-k" style="top:9%">الرقم</div><div class="cf-v" style="top:15%">${ltr(k.num || '—')}</div>
    ${g ? `<div class="cf-k" style="top:33%">النوع</div><div class="cf-v" style="top:39%">${esc(g)}</div>` : ''}
    ${k.iss ? `<div class="cf-k" style="top:33%;inset-inline-start:40%">تاريخ الإصدار</div><div class="cf-v" style="top:39%;inset-inline-start:40%">${fmtD(k.iss)}</div>` : ''}
    ${k.exp ? `<div class="cf-k" style="top:56%">تاريخ الانتهاء</div><div class="cf-v cf-exp" style="top:62%">${fmtD(k.exp)}${o.expLeft ? ' · ' + esc(o.expLeft) : ''}</div>` : ''}
    <div class="cf-strip"></div>${sheen}</div>`;
}
function dlFront(k, o) {
  const nm = k.fname || o.whoName || '';
  const flag = { eg: flagEG, sa: flagSA, ae: flagAE }[k.ctry || 'eg'] || '';
  return `<div class="cf cf-dl">${flag}<div class="cf-dl-road"></div>
    <div class="cf-h"><b>${esc(k.type || 'رخصة قيادة')}</b>${k.issuer ? `<small>${esc(k.issuer)}</small>` : ''}</div>${photo(k, 'cf-ph cf-ph-dl')}
    <div class="cf-nm" style="top:38%">${esc(nm)}</div>
    ${k.exp ? `<div class="cf-kv" style="top:54%"><small>تنتهي</small>${fmtD(k.exp)}</div>` : ''}
    <div class="cf-no">${ltr(k.num || '')}</div>
    <svg class="cf-car" viewBox="0 0 64 32" fill="currentColor"><path d="M10 22l4-10c1-2 2-3 5-3h26c3 0 4 1 5 3l4 10h2v6h-6a4 4 0 0 1-8 0H22a4 4 0 0 1-8 0H8v-6z"/></svg>${sheen}</div>`;
}
function passFront(k, o) {
  const col = { eg: 'cf-pp-eg', sa: 'cf-pp-sa', ae: 'cf-pp-ae' }[k.ctry || 'eg'] || 'cf-pp-xx';
  const cn = { eg: 'مصر', sa: 'المملكة العربية السعودية', ae: 'الإمارات العربية المتحدة' }[k.ctry || 'eg'] || '';
  return `<div class="cf cf-pp ${col}"><div class="cf-pp-frame"></div><div class="cf-pp-globe"></div>
    <div class="cf-pp-t">${esc(k.type || 'جواز سفر')}</div><div class="cf-pp-c">${esc(cn)}</div>
    <div class="cf-pp-n">${esc(k.fname || o.whoName || '')}</div><div class="cf-pp-no">${ltr(k.num || '')}</div>${sheen}</div>`;
}
function birthFront(k, o) {
  const eg = egNid(k.num), dob = k.dob || (eg && eg.dob);
  return `<div class="cf cf-bc"><div class="cf-bc-t">${esc(k.type || 'شهادة ميلاد')}</div>
    <div class="cf-bc-g"><div><small>الاسم</small>${esc(k.fname || o.whoName || '')}</div><div><small>تاريخ الميلاد</small>${dob ? fmtD(dob) : '—'}</div>
    <div><small>محل الميلاد</small>${esc(k.addr || '—')}</div><div><small>الرقم</small>${ltr(k.num || '—')}</div></div><div class="cf-seal"></div></div>`;
}
function healthFront(k, o) {
  return `<div class="cf cf-hl"><div class="cf-hl-plus"></div>
    <div class="cf-h"><b>${esc(k.type || 'التأمين الصحي')}</b>${k.issuer ? `<small>${esc(k.issuer)}</small>` : ''}</div>
    <div class="cf-nm" style="top:44%">${esc(k.fname || o.whoName || '')}</div>
    ${k.exp ? `<div class="cf-kv" style="top:60%"><small>صالحة حتى</small>${fmtD(k.exp)}</div>` : ''}
    <div class="cf-no">${ltr(k.num || '')}</div>${sheen}</div>`;
}
function plainFront(k, o) {
  return `<div class="cf cf-plain">
    <div class="cf-h"><b>${esc(k.type || '')}</b>${k.issuer ? `<small>${esc(k.issuer)}</small>` : ''}</div>
    <div class="cf-nm" style="top:46%">${esc(k.fname || o.whoName || '')}</div>
    ${k.exp ? `<div class="cf-kv" style="top:62%"><small>تنتهي</small>${fmtD(k.exp)}</div>` : ''}
    <div class="cf-no">${ltr(k.num || '')}</div>${sheen}</div>`;
}
function bankFront(k, o) {
  return `<div class="cf cf-bank"><div class="cf-h"><b>${esc(k.issuer || k.type || '')}</b>${k.issuer ? `<small>${esc(k.type || '')}</small>` : ''}</div>
    <i class="cf-chip"></i><div class="cf-no cf-no-bank">${ltr(o.bankNum || '')}</div>
    ${k.exp ? `<div class="cf-bexp"><small>VALID THRU</small>${ltr(String(k.exp).slice(5, 7) + '/' + String(k.exp).slice(2, 4))}</div>` : ''}
    <div class="cf-bname">${esc(k.fname || o.whoName || '')}</div>${sheen}</div>`;
}
function genericBack(k, o) {
  const rows = [];
  if (o.ibanTxt) rows.push(['IBAN', ltr(o.ibanTxt)]);
  if (k.acct) rows.push(['الحساب', ltr(o.acctTxt || k.acct)]);
  if (k.num && (k.kind || 'id') !== 'bank') rows.push(['الرقم', ltr(k.num)]);
  if (k.exp) rows.push(['تنتهي', fmtD(k.exp)]);
  if (k.hotline) rows.push(['خدمة العملاء', ltr(k.hotline)]);
  return `<div class="cf ${(k.kind || 'id') === 'bank' ? 'cf-bank cf-bankb' : 'cf-plain cf-plainb'}">${(k.kind || 'id') === 'bank' ? '<i class="cf-mag"></i>' : ''}
    <div class="cf-rows">${rows.map(([a, b]) => `<div><small>${a}</small>${b}</div>`).join('')}</div>${sheen}</div>`;
}

export function cardFaceHTML(k, side, o) {
  const t = tplOf(k);
  if (side === 'back') return (t === 'nid') ? nidBack(k, o) : genericBack(k, o);
  return ({ nid: nidFront, dl: dlFront, passport: passFront, birth: birthFront, health: healthFront, bank: bankFront, plain: plainFront }[t] || plainFront)(k, o);
}
