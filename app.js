/* ระบบรายงานกำจัดสัตว์พาหะออนไลน์ — Advance Group Asia */
'use strict';
const SB_URL = 'https://zhdigumxkjfvrkkmqqpk.supabase.co';
const SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpoZGlndW14a2pmdnJra21xcXBrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyMjI2NjcsImV4cCI6MjA5Nzc5ODY2N30.NJpFFXX_KYGgICo3WNaevMxjXc0EB9X7rOzOhWXiIK0';
const BUCKET = 'pest-reports';
const PAGE_MODE = document.body.dataset.mode;          // advance | client
const KEY = new URLSearchParams(location.search).get('k') || localStorage.getItem('pr_key_' + PAGE_MODE + '_' + (document.body.dataset.site || '')) || '';

/* ---------------- utilities ---------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nl = s => esc(s).replace(/\n/g, '<br>');
const fmt2 = n => (Math.round((n + Number.EPSILON) * 100) / 100).toFixed(2);
const sum = a => a.reduce((x, y) => x + (Number(y) || 0), 0);
const clone = o => JSON.parse(JSON.stringify(o));
function toast(msg, err) {
  const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), err ? 6000 : 3000);
}
async function rpc(fn, args) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(args)
  });
  const txt = await r.text(); let j; try { j = JSON.parse(txt); } catch { j = txt; }
  if (!r.ok) throw new Error((j && j.message) || txt || ('HTTP ' + r.status));
  return j;
}
async function uploadImage(file, folder) {
  const blob = await shrinkImage(file, 1600, 0.78);
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const r = await fetch(`${SB_URL}/storage/v1/object/${BUCKET}/${path}`, {
    method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'image/jpeg', 'x-upsert': 'false' }, body: blob
  });
  if (!r.ok) throw new Error('อัปโหลดรูปไม่สำเร็จ: ' + await r.text());
  return `${SB_URL}/storage/v1/object/public/${BUCKET}/${path}`;
}
function shrinkImage(file, max, q) {
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width: w, height: h } = img; const s = Math.min(1, max / Math.max(w, h)); w = Math.round(w * s); h = Math.round(h * s);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
      c.toBlob(b => { URL.revokeObjectURL(url); b ? res(b) : rej(new Error('แปลงรูปไม่สำเร็จ')); }, 'image/jpeg', q);
    };
    img.onerror = () => rej(new Error('ไฟล์รูปไม่ถูกต้อง')); img.src = url;
  });
}

/* ---------------- Thai months / fiscal year ---------------- */
const TH_M = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const TH_MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const ym = k => { const [y, m] = k.split('-').map(Number); return { y, m }; };
const keyOf = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
const monthLong = k => { const { y, m } = ym(k); return `${TH_M[m - 1]} ${y + 543}`; };
const monthShort = k => { const { y, m } = ym(k); return `${TH_MS[m - 1]}${String(y + 543).slice(2)}`; };
const addMonth = (k, d) => { let { y, m } = ym(k); m += d; while (m > 12) { m -= 12; y++; } while (m < 1) { m += 12; y--; } return keyOf(y, m); };
const fyMonths = k => { const { y, m } = ym(k); const sy = m >= 10 ? y : y - 1; return Array.from({ length: 12 }, (_, i) => addMonth(keyOf(sy, 10), i)); };
const fyLabel = k => { const ms = fyMonths(k); return `${monthLong(ms[0])} ถึง ${monthLong(ms[11])}`; };
const thDate = iso => { if (!iso) return ''; const d = new Date(iso); return `${d.getDate()} ${TH_MS[d.getMonth()]} ${d.getFullYear() + 543} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/* ---------------- device types & criteria ---------------- */
const CRIT_DESC = [
  'คือ ระดับปกติ พบในปริมาณต่ำมากสามารถควบคุมได้',
  'คือ ระดับปานกลาง พบในปริมาณต่ำยังสามารถควบคุมได้ หากพบติดต่อกัน 3 ครั้ง ควรมีการติดตามและเฝ้าระวังหรือมีมาตรการป้องกันเพิ่มเติม',
  'คือ ระดับมาก พบในปริมาณสูง ต้องมีแผนในการสำรวจพื้นที่เพิ่มเติมเพื่อหาแนวทางการแก้ไข มีการเฝ้าระวังและติดตามผลอย่างต่อเนื่องมีการควบคุมอย่างมีขั้นตอน',
  'คือ ระดับระบาด พบปริมาณสูงมาก เข้าสู่ขั้นวิกฤต ต้องสำรวจเชิงลึกร่วมกับผู้เชี่ยวชาญต้องได้รับการกำจัด การแก้ไขและป้องกันอย่างเร่งด่วนเพื่อให้อยู่ในเกณฑ์ที่ควบคุมได้'];
const LV_NAME = ['ต่ำ', 'กลาง', 'สูง', 'สูงมาก'];
const DEFAULT_COLORS = [
  { c: '#7030a0', name: 'ม่วง', desc: 'แทนอุปกรณ์ที่ติดตั้งร่วมกันในบริเวณพื้นที่ส่วนผลิตอาหารทางการแพทย์และบริเวณพื้นที่ส่วนผลิตเครื่องมือแพทย์' },
  { c: '#d60093', name: 'ชมพู', desc: 'แทนอุปกรณ์ที่ติดตั้งในบริเวณพื้นที่ส่วนผลิตอาหารทางการแพทย์' },
  { c: '#548235', name: 'เขียว', desc: 'แทนอุปกรณ์ที่ติดตั้งในบริเวณพื้นที่ส่วนผลิตเครื่องมือแพทย์' },
  { c: '#000000', name: 'ดำ', desc: 'แทนอุปกรณ์ที่ติดตั้งในบริเวณพื้นที่ห้องปฏิบัติการสกัดสารจากพืชและสมุนไพร (PEL) เดิมในสัญญาเก่า' }];
const colorDefs = cfg => cfg.colorDefs || DEFAULT_COLORS;
const locRich = rw => rw.rich && rw.rich.length ? rw.rich.map(x => x.c ? `<span style="color:${esc(x.c)}">${esc(x.t)}</span>` : esc(x.t)).join('') : esc(rw.loc || '');
function colorBreak(cfg, sec, d) {
  const t = TYPES[sec.type], ilt = sec.type === 'ilt', rows = secRows(cfg, sec), v = secVals(cfg, sec, d), c = ilt ? calc(cfg, sec, d) : null;
  const val = rw => ilt ? ((c.per.find(p => p.row.id === rw.id) || {}).total || 0) : (Number(v[rw.id]) || 0);
  const g = new Map(); rows.forEach(rw => { const k = (cfg.rowColors || {})[rw.id] || ''; if (!g.has(k)) g.set(k, []); g.get(k).push(rw); });
  const defs = colorDefs(cfg), su = ilt ? 'เครื่อง' : 'สถานี';
  return [...g.entries()].map(([k, rs]) => { const df = defs.find(x => x.c === k), tot = sum(rs.map(val)), hit = rs.filter(rw => val(rw) > 0);
    return { c: k || '#000', txt: `${df ? 'จุดติดตั้งสี' + df.name : 'จุดติดตั้งไม่ระบุสี'} จำนวน ${rs.length} ${su} พบทั้งหมด ${tot} ${t.unit}${hit.length ? ` ที่จุด ${hit.map(rw => rw.code + (val(rw) > 1 ? ` (${val(rw)} ${t.unit})` : '')).join(', ')}` : ''}` }; });
}
function codeColors(cfg, sec, d) {
  const rows = secRows(cfg, sec), v = secVals(cfg, sec, d || {}), ilt = sec.type === 'ilt', rc = cfg.rowColors || {}, m = {};
  const val = rw => ilt ? sum(((v[rw.id] || {}).c || []).map(Number).filter(n => !isNaN(n))) : (Number(v[rw.id]) || 0);
  rows.forEach(rw => { const c = rc[rw.id]; if (!c) return; const k = rw.code.replace(/\s/g, ''), n = val(rw); (m[k] = m[k] || []).push({ c, n }); });
  Object.values(m).forEach(a => a.sort((x, y) => y.n - x.n));   // highest count first
  return m;
}
// colour every station code (and its "(n unit)" / its own "เครื่องที่ X ..." line) with that station's colour
function colorize(cfg, sec, d, html) {
  const m = codeColors(cfg, sec, d), col = (k, n) => { const a = m[k.replace(/\s/g, '')]; if (!a) return; return ((n !== undefined && a.find(x => x.n === n)) || a[0]).c; };
  return html.split('<br>').map(line => {
    const cl = line.match(/^- จุดติดตั้งสี(\S+)/), cd = cl && colorDefs(cfg).find(x => x.name === cl[1]);
    if (cd) return `<span style="color:${cd.c}">${line}</span>`;
    const one = line.match(/^(เครื่องที่ )(\d{1,3}\s?[A-Z])(?![A-Za-z])(?:.*?(\d+) ตัว)?/);
    if (one && col(one[2])) return `<span style="color:${col(one[2], one[3] !== undefined ? +one[3] : undefined)}">${line}</span>`;
    return line.replace(/(?<![0-9A-Za-z#])(\d{1,3}\s?[A-Z])(?![A-Za-z0-9])( \((\d+) [^)<]*\))?/g, (a, k, _, n) => col(k) ? `<span style="color:${col(k, n !== undefined ? +n : undefined)}">${a}</span>` : a);
  }).join('<br>');
}
const colorBreakHtml = (cfg, sec, d) => colorBreak(cfg, sec, d).map(x => `<div style="color:${x.c}">- ${esc(x.txt)}</div>`).join('');
function colorLegend(cfg, used) {
  const defs = colorDefs(cfg).filter(x => used.includes(x.c) && x.desc);
  return defs.length ? `<div class="rnote" style="margin-top:10px"><b>หมายเหตุ</b>${defs.map(x => `<div style="color:${x.c}">สี${esc(x.name)} ${esc(x.desc)}</div>`).join('')}</div>` : '';
}
const REC_AGA = '- สำรวจและตรวจเช็คอุปกรณ์ให้พร้อมใช้งานอยู่ตลอด';
const REC_CLIENT = '- ไม่ควรหยิบจับหรือเคลื่อนย้ายอุปกรณ์ เครื่องมือ ซึ่งเป็นกับดักแมลงและสัตว์พาหะ ไม่ควรวางอุปกรณ์หรือวัสดุปิดทางกล่องกับดัก';
const TYPES = {
  bait: { name: 'กล่องเหยื่อพิษ', report: 'รายงานการวางเหยื่อพิษกำจัดหนู', pest: 'หนู', unit: 'ก้อน', crit: [45, 70, 90], critName: 'การกัดแทะเหยื่อพิษ การติดกับดักกาว',
    hitWord: 'พบเหยื่อถูกกัดแทะ', noneWord: 'ไม่พบเหยื่อถูกกัดแทะ', of: 'ของการกัดแทะทั้งหมด', trapWord: 'กล่องเหยื่อ', totalLabel: 'รวมจำนวนเหยื่อที่ถูกกัดแทะ (ก้อน)',
    chart: 'กราฟแสดงปริมาณการกัดแทะและกินเหยื่อพิษกำจัดหนู (%)', maxPerRow: 2,
    remark: 'จากการตรวจเช็คปริมาณการกัดแทะเหยื่อพิษอยู่ในเกณฑ์ที่ยังสามารถควบคุมได้ ทีม AGA ยังคงเฝ้าระวังอย่างต่อเนื่อง' },
  glue: { name: 'กระดานกาวดักหนู', report: 'รายงานกระดานกาวดักหนู', pest: 'หนู', unit: 'ตัว', crit: [45, 70, 90], critName: 'การกัดแทะเหยื่อพิษ การติดกับดักกาว',
    hitWord: 'พบหนูติดกระดานกาว', noneWord: 'ไม่พบหนูติดกระดานกาว', of: 'ของการติดกระดานกาวทั้งหมด', trapWord: 'กระดานกาว', totalLabel: 'รวมจำนวนหนูที่ติดกับดัก (ตัว)',
    chart: 'กราฟแสดงผลกระดานกาวดักหนู (%)', remark: 'จากการตรวจเช็คยังไม่พบการระบาด อยู่ในระดับปกติสามารถควบคุมได้' },
  lizard: { name: 'กล่องกาวดักจิ้งจก', report: 'รายงานการวางกล่องกาวดักจิ้งจก', pest: 'จิ้งจก', unit: 'ตัว', crit: [25, 50, 75], critName: 'การวางกับดักกล่องกาวดักจิ้งจก',
    hitWord: 'พบจิ้งจกติดกับดัก', noneWord: 'ไม่พบจิ้งจกติดกับดัก', of: 'ของการติดกับดักทั้งหมด', trapWord: 'กับดัก', totalLabel: 'รวมจำนวนจิ้งจกที่ติดกาว (ตัว)',
    chart: 'กราฟแสดงปริมาณจิ้งจกติดกับดัก (%)', remark: 'จากการสำรวจ ปริมาณจิ้งจกยังอยู่ในเกณฑ์ที่ควบคุมได้โดยไม่ส่งผลกระทบต่อพื้นที่' },
  cockroach: { name: 'บ้านแมลงสาบ', report: 'รายงานการวางสถานีกับดักแมลงสาบ', pest: 'แมลงสาบ', unit: 'ตัว', crit: [30, 55, 75], critName: 'การวางกับดักบ้านแมลงสาบ',
    hitWord: 'พบแมลงสาบติดกับดักบ้านแมลงสาบ', noneWord: 'ไม่พบแมลงสาบติดกับดักบ้านแมลงสาบ', of: 'ของการติดกับดักทั้งหมด', trapWord: 'บ้านแมลงสาบ', totalLabel: 'รวมจำนวนแมลงสาบที่ติดกับดัก (ตัว)',
    chart: 'กราฟแสดงปริมาณแมลงสาบติดกับดัก (%)', remark: 'จากการตรวจเช็คยังไม่พบการระบาดภายในพื้นที่ ทีม AGA ยังคงเฝ้าระวังเรื่องแมลงสาบให้ลูกค้าอย่างต่อเนื่อง' },
  ilt: { name: 'เครื่องดักแมลง', report: 'รายงานข้อมูลจำนวนแมลงที่พบในเครื่องดักแมลง', pest: 'แมลง', unit: 'ตัว', crit: [40, 60, 80], critName: 'การวางเครื่องดักแมลง',
    hitWord: 'พบแมลงติดเครื่องดักแมลง', noneWord: 'ไม่พบแมลงติดเครื่องดักแมลง', of: 'ของการติดกับดักทั้งหมด', trapWord: 'เครื่องดักแมลง',
    chart: 'กราฟเครื่องดักแมลง', remark: 'ทาง AGA ยังคงเฝ้าระวังแมลงในพื้นที่เพื่อป้องกันปัญหาแมลงระบาดในพื้นที่' }
};
const INSECTS = ['แมลงวัน', 'แมลงหวี่', 'ผีเสื้อ', 'มอดแป้ง/มอดยาสูบ', 'ยุง', 'ผึ้ง,ต่อ', 'ริ้น', 'เพลี้ย', 'แมลงอื่นๆ'];
const INS_COLORS = ['#2e7d32', '#1e88e5', '#8e24aa', '#6d4c41', '#00897b', '#f9a825', '#e53935', '#7cb342', '#546e7a'];
const level = (type, pct) => { const c = TYPES[type].crit; return pct > c[2] ? 3 : pct > c[1] ? 2 : pct > c[0] ? 1 : 0; };
const critRange = (type, i) => { const c = TYPES[type].crit; return i === 0 ? `0-${c[0]}%` : i === 3 ? `มากกว่า ${c[2]}%` : `${c[i - 1] + 0.1}-${c[i]}%`; };

/* ---------------- calculations ---------------- */
// one-time migration: "(เก็บผล 9/10/2569)" typed into the location becomes row.set (1st/2nd collection round)
function normRounds(cfg) {
  let changed = false;
  allSections(cfg).forEach(({ sec }) => {
    const days = [...new Set((sec.rows || []).map(r => (String(r.loc).match(/\(เก็บผล(?:วันที่)?\s*(\d+)\s*\//) || [])[1]).filter(Boolean).map(Number))].sort((a, b) => a - b);
    (sec.rows || []).forEach(r => {
      const m = String(r.loc).match(/\s*\(เก็บผล(?:วันที่)?\s*(\d+)\s*\/[^)]*\)/);
      if (!m || r.set) return;
      r.set = days.length > 1 ? days.indexOf(Number(m[1])) + 1 : (Number(m[1]) < 15 ? 1 : 2);
      r.loc = r.loc.replace(m[0], '').trim(); changed = true;
    });
  });
  return changed;
}
// shortcut: one-time import of the Oct-2569 station move (rounds-2026-10.json); drop once every site has roundsImport set
async function importRounds(cfg, siteId) {
  if (cfg.roundsImport || S.role !== 'advance') return false;
  let src = {};
  if (siteId === 'dental') { try { src = await (await fetch('rounds-2026-10.json')).json(); } catch { return false; } }
  const norm = x => String(x).replace(/\s/g, '');
  cfg.rowColors = cfg.rowColors || {};
  allSections(cfg).forEach(({ sec }) => {
    if (src[sec.id]) {
      const old = sec.rows || [], taken = new Set();
      sec.rows = src[sec.id].map(r => {
        const hit = old.find(o => o.code === r.code && norm(o.loc) === norm(r.loc) && !taken.has(o.id));
        const id = hit ? hit.id : r.nid; taken.add(id);
        if (r.color) cfg.rowColors[id] = r.color;
        const row = { id, code: r.code, loc: r.loc, o: r.o };
        if (r.set) { row.set = r.set; row[r.set === 1 ? 'until' : 'since'] = '2026-10'; }
        return row;
      });
    } else (sec.rows || []).forEach(rw => { if (rw.set === 1 && !rw.until) rw.until = '2026-10'; if (rw.set === 2 && !rw.since) rw.since = '2026-10'; });
  });
  cfg.roundsImport = '2026-10';
  return true;
}
async function importResults(cfg, siteId) {
  if (cfg.resultsImport || S.role !== 'advance') return false;
  let src = {}; try { src = ((await (await fetch('results-2026-10.json')).json())[siteId]) || {}; } catch { return false; }
  const norm = x => String(x).replace(/\s/g, '');
  allSections(cfg).forEach(({ sec }) => (src[sec.id] || []).forEach(e => {
    const rows = sec.rows;
    let rw = rows.find(r => r.code === e.code && (e.exact ? norm(r.loc) === e.key : norm(r.loc).includes(e.key)));
    if (!rw && e.add) { rw = { id: sec.id + '-' + e.code + '-res', code: e.code, loc: e.add, hideDev: true }; rows.push(rw); }
    if (!rw) return;
    if (e.tag) rw.tag = e.tag;
    if (e.old) { rw.res = true; rw.set = 1; rw.until = '2026-10'; delete rw.since; }
    if (e.old || e.add) { rows.splice(rows.indexOf(rw), 1);
      const tgt = e.after || e.code, idx = rows.map((r, i) => [r, i]).filter(([r]) => r.code === tgt && !(r.set === 1 && !r.res)).map(x => x[1]);
      const at = idx.length ? (e.before && !e.after ? idx[0] : idx[idx.length - 1] + 1) : rows.length; rows.splice(at, 0, rw); }
  }));
  cfg.resultsImport = '2026-10';
  return true;
}
// a bracket like "(เก็บผล 16/10/2569)" / "(เก็บผลวันที่ 9/10/69)" belongs to that month only
function tagMonth(t) { const x = String(t || '').match(/เก็บผล[^()]*?(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{2,4})/); if (!x) return null; let y = +x[3]; if (y < 100) y += 2500; if (y > 2400) y -= 543; return `${y}-${String(+x[2]).padStart(2, '0')}`; }
const tagFor = (t, m = curMonth()) => { const tm = tagMonth(t); return !tm || !m || tm === m ? (t || '') : ''; };
const stripTags = (t, m = curMonth()) => String(t || '').replace(/\s*\(เก็บผล[^()]*\)/g, x => tagFor(x, m) ? x : '').trim();
// quarterly report: the layout of the new spots says the date it starts from, e.g. (เก็บผล 16/10/2569 เป็นต้นไป)
const qLayTitle = (t, md) => { if (!S.quarter) return t; const d0 = (roundDates(md)[0] || '').replace(/\s/g, '');
  return t.replace(/\(เก็บผล\s*([^()]*?)\s*\)/g, (x, dt) => (d0 && dt.replace(/\s/g, '') === d0) || /เป็นต้นไป/.test(dt) ? x : `(เก็บผล ${dt} เป็นต้นไป)`); };
const roundDates = md => String((md && md.serviceDates) || '').split(/\s*,\s*/).filter(Boolean);
const curMonth = () => (S.report && S.report.month) || '';
// a station is listed from rw.since to rw.until (YYYY-MM); outside that window it has moved away
const rowActive = (rw, m) => !m || ((!rw.until || m <= rw.until) && (!rw.since || m >= rw.since));
// round tags only apply in the month a station moved (old spot = round 1 that month, new spot = round 2)
const effSet = (rw, m) => rw.set2At && m === rw.set2At ? 2 : ((rw.set && (!(rw.until || rw.since) || m === (rw.until || rw.since))) ? rw.set : 0);
const roundTag = (rw, md, m = curMonth()) => { const k = effSet(rw, m); return k ? `(เก็บผล ${roundDates(md)[k - 1] || 'รอบที่ ' + k})` : ''; };
function allSections(cfg) { const out = []; (cfg.areas || []).forEach(a => a.sections.forEach(s => out.push({ area: a, sec: s }))); return out; }
function findSec(cfg, id) { return allSections(cfg).find(x => x.sec.id === id)?.sec; }
function srcSec(cfg, sec) { return sec.same ? (findSec(cfg, sec.same) || sec) : sec; }
function secRows(cfg, sec, m = curMonth(), all = false) {
  const rows = srcSec(cfg, sec).rows || [], ok = (r, x) => rowActive(r, x) && (all ? !r.hideDev : (effSet(r, x) !== 1 || r.res));
  if (!m) return rows;
  if (m === 'fy') { const ms = curMonth() ? fyMonths(curMonth()) : []; return ms.length ? rows.filter(r => ms.some(x => ok(r, x))) : rows; }
  return rows.filter(r => ok(r, m));
}
function secVals(cfg, sec, data) { const s = srcSec(cfg, sec); return (data && data.sec && data.sec[s.id] && data.sec[s.id].v) || {}; }
function calc(cfg, sec, data) {
  const rows = secRows(cfg, sec), v = secVals(cfg, sec, data), type = sec.type;
  const has = data && data.sec && data.sec[srcSec(cfg, sec).id] && Object.keys(v).length > 0;
  if (type === 'ilt') {
    const per = rows.map(r => { const c = (v[r.id] && v[r.id].c) || []; return { row: r, c, total: sum(c) }; });
    const cat = INSECTS.map((_, i) => sum(per.map(p => p.c[i])));
    const total = sum(cat), base = Number(sec.base) || (rows.length * 50);
    const pct = base ? total / base * 100 : 0;
    const top = per.filter(p => p.total > 0).sort((a, b) => b.total - a.total).slice(0, 3);
    return { has, per, cat, total, pct, lv: level(type, pct), top, base };
  }
  const per = rows.map(r => ({ row: r, n: Number(v[r.id]) || 0, filled: v[r.id] !== undefined && v[r.id] !== null && v[r.id] !== '' }));
  const total = sum(per.map(p => p.n));
  const hits = per.filter(p => p.n > 0);
  const stations = Number(sec.stations) || rows.length;
  const hitSt = new Set(hits.map(h => h.row.code)).size;
  const ex = exprVal(sec.denomExpr), denom = ex > 0 ? ex : stations * (Number(sec.checks) || 2);
  const pct = denom ? total / denom * 100 : 0;
  return { has, per, total, pct, lv: level(type, pct), hits, denom, hitSt, stations };
}
function autoSummary(cfg, sec, data) {
  const t = TYPES[sec.type], c = calc(cfg, sec, data), st = Number(sec.stations) || secRows(cfg, sec).length;
  if (sec.type === 'ilt') {
    const lines = [`ผลรวมแมลงติดกับดัก จำนวน ${st} เครื่อง มีแมลงติดกับดักทั้งหมด ${c.total} ตัว`,
      `ปริมาณการติดกับดัก คิดเป็นร้อยละ ${fmt2(c.pct)} % ของการติดกับดักทั้งหมด`,
      `จากกับดักทั้งหมด ${st} สถานี (จุด) ระดับความเสี่ยง${LV_NAME[c.lv]}`];
    if (c.top.length) lines.push(`จุดติดตั้งเครื่องที่ ${c.top.map(p => p.row.code).join(', ')} มีแมลงติดมากที่สุดตามลำดับ`);
    return lines.join('\n');
  }
  const first = c.total > 0
    ? `${t.hitWord} จำนวน ${c.total} ${t.unit}${c.hits.length ? ` ที่จุด ${c.hits.map(h => h.row.code + (h.n > 1 ? ` (${h.n} ${t.unit})` : '')).join(', ')}` : ''}`
    : t.noneWord;
  if (sec.type === 'bait') return [first, `รวมกัดแทะ ${c.hitSt} สถานี จาก ${st} สถานี คิดเป็นร้อยละ ${fmt2(c.pct)} %`, `ระดับความเสี่ยง${LV_NAME[c.lv]}`].join('\n');
  return [first, `คิดเป็นร้อยละ ${fmt2(c.pct)} % ${t.of}`, `จาก${t.trapWord}ทั้งหมด ${st} สถานี (จุด) ระดับความเสี่ยง${LV_NAME[c.lv]}`].join('\n');
}
function iltAnalysis(cfg, sec, data) {
  const c = calc(cfg, sec, data), m = data && data.month || (S.report && S.report.month);
  const head = [`สรุปประจำเดือน${m ? monthLong(m) : ''} จากการตรวจจำนวน ${secRows(cfg, sec).length} เครื่อง พบทั้งหมด ${c.total} ตัว`];
  if (!c.top.length) return [...head, 'ไม่พบแมลงติดเครื่องดักแมลงในเดือนนี้'].join('\n');
  return [...head, `จุดติดตั้งเครื่องที่ ${c.top.map(p => p.row.code).join(', ')} มีแมลงติดมากที่สุด ตามลำดับ`,
    ...c.top.map(p => `เครื่องที่ ${p.row.code} มีแมลงติดกับดักทั้งหมด ${p.total} ตัว`),
    `ทีม AGA ต้องเฝ้าระวังบริเวณเครื่องที่ ${c.top[0].row.code} มากที่สุด เนื่องจากพบแมลงติดกับดักมากกว่าจุดอื่น`].join('\n');
}
function autoTableNote(cfg, sec, d) {
  const t = TYPES[sec.type]; return autoSummary(cfg, sec, d).split('\n').slice(0, 2).join(' ') + (sec.type === 'bait' ? '' : ` จาก${t.trapWord}ทั้งหมด ${sec.stations} สถานี (จุด)`);
}
function iltTableNote(cfg, sec, d) {
  const c = calc(cfg, sec, d), st = Number(sec.stations) || secRows(cfg, sec).length;
  const v = ((d && d.sec && d.sec[sec.id]) || {}).tableNote;
  if (v !== undefined && v !== null && String(v).trim() !== '') return v;
  return c.total > 0 ? `พบแมลงติดเครื่องดักแมลงทั้งหมด ${c.total} ตัว คิดเป็นร้อยละ ${fmt2(c.pct)} % ของการติดกับดักทั้งหมด จากเครื่องดักแมลงทั้งหมด ${st} เครื่อง`
    : `ไม่พบแมลงติดเครื่องดักแมลง จากเครื่องดักแมลงทั้งหมด ${st} เครื่อง`;
}
function secText(sec, d, field) {
  const t = TYPES[sec.type]; const s = (d && d.sec && d.sec[sec.id]) || {};
  if (s[field] !== undefined && s[field] !== null && String(s[field]).trim() !== '') return s[field];
  if (field === 'recAGA') return REC_AGA;
  if (field === 'recClient') return REC_CLIENT;
  if (field === 'remark') return t.remark;
  return '';
}

/* ---------------- quarterly report helpers ---------------- */
// FY quarters: Q1 ต.ค.-ธ.ค., Q2 ม.ค.-มี.ค., Q3 เม.ย.-มิ.ย., Q4 ก.ค.-ก.ย.
const isQ = m => /^Q/.test(m || '');
const qKey = (fy0, qi) => `Q${fy0}-${qi + 1}`;
const qParse = k => ({ fy0: k.slice(1, 8), qi: +k.slice(9) - 1 });
const repLabel = m => { if (!isQ(m)) return monthLong(m); const { fy0, qi } = qParse(m); return `ไตรมาส ${qi + 1} (${qRangeLong(fy0, qi)})`; };
// how the quarterly table names a station whose bracket falls in this quarter: old spot = that day only, new spot = from that day on
function qTag(rw) { const tm = tagMonth(rw.tag), Q = S.quarter; if (!tm || !Q || !qMonths(Q.fy0, Q.qi).includes(tm)) return '';
  const dt = (String(rw.tag).match(/\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{2,4}/) || [''])[0].replace(/\s/g, '');
  return rw.set === 1 || rw.until ? `(เก็บผลวันที่ ${dt})` : `(เก็บผลตั้งแต่ ${dt} เป็นต้นไป)`; }
// quarterly tables: when a code has an old and a new spot, the old one (collected first, e.g. 9/10) comes before the new one (16/10)
function qOrder(rows) { const first = {}; rows.forEach((r, i) => { if (!(r.code in first)) first[r.code] = i; });
  const old = r => (r.set === 1 || r.until) ? 0 : 1;
  return rows.map((r, i) => ({ r, i })).sort((a, b) => first[a.r.code] - first[b.r.code] || old(a.r) - old(b.r) || a.i - b.i).map(x => x.r); }
const qOf = m => Math.floor(fyMonths(m).indexOf(m) / 3);
const qMonths = (fy0, i) => fyMonths(fy0).slice(i * 3, i * 3 + 3);
const qRange = (fy0, i) => { const ms = qMonths(fy0, i); return `${TH_MS[ym(ms[0]).m - 1]} - ${TH_MS[ym(ms[2]).m - 1]} ${String(ym(ms[2]).y + 543).slice(2)}`; };
const qRangeLong = (fy0, i) => { const ms = qMonths(fy0, i); return `${TH_M[ym(ms[0]).m - 1]} - ${TH_M[ym(ms[2]).m - 1]} ${ym(ms[2]).y + 543}`; };
// run fn as if the open report were month m (row lists and formulas follow that month's settings)
function atMonth(m, fn) { const keep = S.report; S.report = Object.assign({}, keep, { month: m }); try { return fn(); } finally { S.report = keep; } }
// one month's result for a section, with that month's own settings and formula overrides
function monthCalc(id, m) {
  const data = (S.year || {})[m]; if (!data) return null;
  const cfgM = applyCalc(cfgFor(m), data), secM = findSec(cfgM, id); if (!secM) return null;
  const c = atMonth(m, () => calc(cfgM, secM, data)); return c.has ? c : null;
}
// quarter i of the FY: per-row sums, totals, % (Σ found ÷ Σ each month's base), months each row was hit
function qAgg(id, i) {
  const Q = S.quarter, out = { has: false, months: 0, total: 0, denom: 0, row: {}, hitM: {}, cat: INSECTS.map(() => 0) };
  qMonths(Q.fy0, i).filter(m => m <= Q.end).forEach(m => { const c = monthCalc(id, m); if (!c) return;
    out.has = true; out.months++; out.total += c.total; out.denom += c.base || c.denom || 0;
    c.per.forEach(p => { const k = p.row.id;
      if (c.cat) { const a = out.row[k] || (out.row[k] = INSECTS.map(() => 0)); INSECTS.forEach((_, j) => { a[j] += Number(p.c[j]) || 0; }); if (p.total > 0) out.hitM[k] = (out.hitM[k] || 0) + 1; }
      else { out.row[k] = (out.row[k] || 0) + p.n; if (p.n > 0) out.hitM[k] = (out.hitM[k] || 0) + 1; } });
    if (c.cat) c.cat.forEach((n, j) => { out.cat[j] += n; }); });
  // numbers typed on the quarterly entry page replace the monthly sums for that station (current quarter only)
  const ov = i === Q.qi && Q.rec && Q.rec.sec && Q.rec.sec[id] && Q.rec.sec[id].v;
  if (ov && out.has && Object.keys(ov).length) {
    const cat = Array.isArray(Object.values(out.row)[0]) || Object.values(ov).some(Array.isArray);
    Object.entries(ov).forEach(([k, x]) => { out.row[k] = cat ? INSECTS.map((_, j) => Number((x || [])[j]) || 0) : Number(x) || 0;
      const tot = cat ? sum(out.row[k]) : out.row[k]; if (tot > 0) out.hitM[k] = out.hitM[k] || 1; else delete out.hitM[k]; });
    if (cat) { out.cat = INSECTS.map((_, j) => sum(Object.values(out.row).map(a => a[j] || 0))); out.total = sum(out.cat); }
    else out.total = sum(Object.values(out.row));
  }
  out.pct = out.has && out.denom ? out.total / out.denom * 100 : null;
  return out;
}

/* ---------------- state ---------------- */
const S = { boot: null, role: null, sites: [], siteId: null, cfg: null, reports: [], links: [], report: null, data: null, year: {}, view: 'list', secId: null, dirty: false };
const app = () => $('#app');
const siteObj = () => S.sites.find(s => s.id === S.siteId);
// per-month settings: config.byMonth['YYYY-MM'] = full config used from that month onward; months before the first entry use the base config
const cfgMonths = () => Object.keys((siteObj().config || {}).byMonth || {}).sort();
function cfgKeyFor(m) { const ks = cfgMonths().filter(k => !m || k <= m); return ks.length ? ks[ks.length - 1] : null; }
// this month's own station / check counts (sd(id).calc) override the site settings for the % formula
// "29+28", "(29*2)", "57" -> number; anything else -> 0
function exprVal(x) { const t = String(x || '').replace(/[×x]/g, '*').replace(/\s/g, ''); if (!t || !/^[\d+\-*/().]+$/.test(t)) return 0; try { const v = Function('return (' + t + ')')(); return isFinite(v) && v > 0 ? v : 0; } catch { return 0; } }
function applyCalc(base, data) {
  const c = JSON.parse(JSON.stringify(base || {}));
  allSections(c).forEach(({ sec }) => { const o = (((data || {}).sec || {})[sec.id] || {}).calc; if (!o) return;
    if (+o.stations > 0) sec.stations = +o.stations; if (+o.checks > 0) sec.checks = +o.checks; if (exprVal(o.expr) > 0) sec.denomExpr = o.expr; });
  return c;
}
function baseSec(id) { let f = null; allSections(cfgFor(S.report.month)).forEach(({ sec }) => { if (sec.id === id) f = sec; }); return f || {}; }
function cfgFor(m) { const b = siteObj().config || {}, k = cfgKeyFor(m); return k ? b.byMonth[k] : b; }

async function init() {
  if (!KEY) { app().innerHTML = `<div class="wrap"><div class="card"><h2>ไม่พบรหัสเข้าใช้งาน</h2><p>กรุณาเปิดจากลิงก์ที่ได้รับจาก Advance Group Asia (ลิงก์จะมี ?k=... ต่อท้าย)</p></div></div>`; return; }
  try {
    S.boot = await rpc('pr_bootstrap', { k: KEY });
  } catch (e) { app().innerHTML = `<div class="wrap"><div class="card"><h2>เข้าใช้งานไม่ได้</h2><p>${esc(e.message)}</p></div></div>`; return; }
  if (S.boot.role !== PAGE_MODE || (PAGE_MODE === 'client' && S.boot.site !== document.body.dataset.site)) {
    app().innerHTML = `<div class="wrap"><div class="card"><h2>ลิงก์ไม่ตรงกับหน้านี้</h2><p>ลิงก์นี้เป็นของ${S.boot.role === 'advance' ? 'หัวหน้างาน Advance' : 'ลูกค้า'} กรุณาเปิดจากลิงก์ที่ถูกต้อง</p></div></div>`; return;
  }
  localStorage.setItem('pr_key_' + PAGE_MODE + '_' + (document.body.dataset.site || ''), KEY);
  S.role = S.boot.role; S.sites = S.boot.sites;
  if (S.role === 'advance') await ensureSeed();
  S.siteId = S.role === 'client' ? S.boot.site : (localStorage.getItem('pr_site') || S.sites[0].id);
  if (!siteObj()) S.siteId = S.sites[0].id;
  renderTop();
  const h = new URLSearchParams(location.hash.slice(1));
  await loadList();
  if (h.get('r')) { const r = S.reports.find(x => x.id === h.get('r')); if (r) return S.role === 'client' ? openView(r.id) : openEdit(r.id); }
  if (S.role === 'client' && S.reports.length === 1) return openView(S.reports[0].id);
  renderList();
}
async function ensureSeed() {
  const empty = S.sites.filter(s => !s.config || !s.config.areas);
  if (!empty.length) return;
  const seed = await (await fetch('seed.json')).json();
  for (const s of empty) {
    if (!seed.sites[s.id]) continue;
    await rpc('pr_save_site', { k: KEY, p_site: s.id, p_config: seed.sites[s.id] });
    s.config = seed.sites[s.id]; s.name = seed.sites[s.id].name;
    for (const [m, d] of Object.entries(seed.reports[s.id] || {})) await rpc('pr_save_report', { k: KEY, p_site: s.id, p_month: m, p_data: d, p_send: false });
  }
  toast('ตั้งค่าเริ่มต้นจากรายงาน PDF เรียบร้อย');
}
function renderTop() {
  const s = siteObj();
  $('#top').innerHTML = `<div class="topbar"><img src="logo.png" alt="Advance"><div><div class="ttl">ระบบรายงานกำจัดสัตว์พาหะออนไลน์</div>
    <div class="sub">${S.role === 'client' ? esc(s.name) + (s.config.short === 'PEL' ? ' — PEL' : '') : 'Advance Group Asia Co., Ltd.'}</div></div><div class="sp"></div>
    <span class="role-chip">${S.role === 'advance' ? 'หัวหน้างาน / ผู้จัดทำรายงาน' : 'ลูกค้า — ผู้ตรวจรายงาน'}</span></div>`;
}
async function loadList() {
  S.cfg = siteObj().config;
  if (S.cfg && S.cfg.areas && (normRounds(S.cfg) | await importRounds(S.cfg, S.siteId) | await importResults(S.cfg, S.siteId)) && S.role === 'advance') { try { await rpc('pr_save_site', { k: KEY, p_site: S.siteId, p_config: S.cfg }); } catch { } }
  S.cfg = cfgFor(null);
  S.reports = await rpc('pr_list_reports', { k: KEY, p_site: S.siteId });
  if (S.role === 'advance' && !S.links.length) { try { S.links = await rpc('pr_links', { k: KEY }); } catch { } }
}
const STATUS = { draft: 'ร่าง (ยังไม่ส่ง)', sent: 'ส่งแล้ว — รอลูกค้าตรวจ', revise: 'ลูกค้าขอแก้ไข', approved: 'ลูกค้าตรวจแล้ว' };
const stBadge = s => `<span class="badge st-${s}">${STATUS[s] || s}</span>`;

/* ---------------- list view ---------------- */
function renderList() {
  S.view = 'list'; location.hash = ''; S.report = null; S.quarter = null;
  const s = siteObj(); const adv = S.role === 'advance';
  const tabs = adv ? `<div class="tabs">${S.sites.map(x => `<div class="tab ${x.id === S.siteId ? 'on' : ''}" data-tabsite="${x.id}">${x.id === 'pel' ? 'PEL — ห้องปฏิบัติการสกัดสารฯ' : 'มูลนิธิทันตนวัตกรรมฯ'}</div>`).join('')}</div>` : '';
  const rows = S.reports.map(r => `<tr>
      <td><b>${repLabel(r.month)}</b></td><td>${stBadge(r.status)}</td>
      <td>${r.open_notes ? `<span class="badge st-revise">โน้ตค้าง ${r.open_notes}</span>` : r.all_notes ? `<span class="muted small">โน้ต ${r.all_notes} (แก้แล้ว)</span>` : '<span class="muted small">-</span>'}</td>
      <td class="small muted">${r.sent_at ? 'ส่งเมื่อ ' + thDate(r.sent_at) : 'แก้ไขล่าสุด ' + thDate(r.updated_at)}${r.approved_at ? '<br>ตรวจแล้ว ' + thDate(r.approved_at) : ''}</td>
      <td style="text-align:right">${adv ? (isQ(r.month) ? `<button class="btn sm pri" data-edit="${r.id}">✏️ กรอก/แก้ไข</button> <button class="btn sm" data-view="${r.id}">👁 ดู</button>` : `<button class="btn sm pri" data-edit="${r.id}">✏️ กรอก/แก้ไข</button> <button class="btn sm" data-view="${r.id}">👁 ดูรายงาน</button>`)
      : `<button class="btn sm pri" data-view="${r.id}">ตรวจรายงาน</button>`}</td></tr>`).join('');
  const linkCard = adv ? `<div class="card"><h3>🔗 ลิงก์สำหรับส่งให้ลูกค้า</h3><div class="small muted">ลูกค้าเปิดลิงก์แล้วจะเห็นเฉพาะรายงานที่กด "ส่งถึงลูกค้า" แล้วเท่านั้น ใส่โน้ตขอแก้ไขได้ แต่แก้ข้อมูลรายงานไม่ได้</div>
      ${S.links.map(l => { const u = new URL((l.site === 'pel' ? 'pel.html' : 'dental.html') + '?k=' + l.key, location.href).href; return `<div class="linkbox"><b style="width:170px">${esc(l.label)}</b><input readonly value="${u}"><button class="btn sm" data-copy="${u}">คัดลอก</button></div>`; }).join('')}</div>` : '';
  app().innerHTML = `<div class="wrap">${tabs}
    <div class="card"><div class="row" style="justify-content:space-between"><div><h2 style="margin:0">${esc(s.name)}${s.id === 'pel' ? ' — PEL' : ''}</h2>
      <div class="muted small">เลขที่สัญญา ${esc(S.cfg.contract || '-')} · ${(S.cfg.areas || []).map(a => esc(a.name)).join(' · ')}</div></div>
      ${adv ? `<div class="row"><button class="btn" id="btnSettings">⚙️ ตั้งค่าจุดติดตั้ง/แผนผัง</button><button class="btn" id="btnQuarter">📊 รายงานไตรมาส</button><button class="btn pri" id="btnNew">＋ สร้างรายงานเดือนใหม่</button></div>` : ''}</div></div>
    <div class="card"><table class="list"><thead><tr><th>ประจำเดือน</th><th>สถานะ</th><th>โน้ตจากลูกค้า</th><th>วันที่</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="5" class="muted" style="text-align:center;padding:30px">${adv ? 'ยังไม่มีรายงาน — กด "สร้างรายงานเดือนใหม่"' : 'ยังไม่มีรายงานที่ส่งมาให้ตรวจ'}</td></tr>`}</tbody></table></div>
    ${linkCard}</div>`;
  $$('[data-tabsite]').forEach(b => b.onclick = async () => { S.siteId = b.dataset.tabsite; localStorage.setItem('pr_site', S.siteId); await loadList(); renderList(); });
  $$('[data-edit]').forEach(b => b.onclick = () => openEdit(b.dataset.edit));
  $$('[data-view]').forEach(b => b.onclick = () => openView(b.dataset.view));
  $$('[data-copy]').forEach(b => b.onclick = () => { navigator.clipboard.writeText(b.dataset.copy); toast('คัดลอกลิงก์แล้ว'); });
  if (adv) { $('#btnNew').onclick = newReport; $('#btnSettings').onclick = renderSettings; $('#btnQuarter').onclick = pickQuarter; }
}
async function newReport() {
  const mrep = S.reports.filter(r => !isQ(r.month)), last = mrep[0]?.month; const def = last ? addMonth(last, 1) : keyOf(new Date().getFullYear(), new Date().getMonth() + 1);
  const m = await promptModal('สร้างรายงานเดือนใหม่', `<div class="field"><label>ประจำเดือน</label><input type="month" id="pmMonth" value="${def}"></div>
    <div class="small muted">ระบบจะคัดลอกข้อความหมายเหตุ/ข้อเสนอแนะจากเดือนก่อนหน้ามาให้ ส่วนตัวเลขต้องกรอกใหม่</div>`, () => $('#pmMonth').value);
  if (!m) return;
  if (S.reports.find(r => r.month === m)) { toast('มีรายงานเดือนนี้แล้ว', true); return; }
  const prevRep = mrep[0];
  const data = { meta: {}, sec: {}, photos: [] };
  if (last) {
    const prev = await rpc('pr_get_report', { k: KEY, p_id: prevRep.id });
    for (const [id, s] of Object.entries(prev.data.sec || {})) { data.sec[id] = {}; ['remark', 'recAGA', 'recClient'].forEach(f => { if (s[f]) data.sec[id][f] = s[f]; }); }
    data.meta = { preparedBy: prev.data.meta?.preparedBy || '', contract: prev.data.meta?.contract || '' };
  }
  const r = await rpc('pr_save_report', { k: KEY, p_site: S.siteId, p_month: m, p_data: data, p_send: false });
  await loadList(); openEdit(r.id);
}
function promptModal(title, html, getter, okText = 'ตกลง') {
  return new Promise(res => {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal"><h3>${title}</h3>${html}<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-x>ยกเลิก</button><button class="btn pri" data-ok>${okText}</button></div></div>`;
    document.body.appendChild(bg);
    bg.querySelector('[data-x]').onclick = () => { bg.remove(); res(null); };
    bg.querySelector('[data-ok]').onclick = () => { const v = getter(); bg.remove(); res(v); };
  });
}

/* ---------------- load report ---------------- */
async function loadReport(id) {
  S.quarter = null;
  S.report = await rpc('pr_get_report', { k: KEY, p_id: id });
  if (isQ(S.report.month)) return prepQuarter(S.report);
  S.data = S.report.data || {}; S.data.sec = S.data.sec || {}; S.data.meta = S.data.meta || {}; S.data.photos = S.data.photos || [];
  S.cfg = applyCalc(cfgFor(S.report.month), S.data);
  const ms = fyMonths(S.report.month);
  // only months up to the report's own month: an older report must not show data from later months
  S.year = await rpc('pr_year', { k: KEY, p_site: S.siteId, p_from: ms[0], p_to: S.report.month }) || {};
  S.dirty = false;
}

/* ---------------- editor (advance) ---------------- */
async function openEdit(id) {
  if (isQ((S.reports.find(x => x.id === id) || {}).month)) return openQEdit(id);
  app().innerHTML = '<div class="loading">กำลังโหลด...</div>';
  await loadReport(id);
  // local backup restore
  const bk = localStorage.getItem('pr_bk_' + id);
  if (bk) { try { const b = JSON.parse(bk); if (b.t > new Date(S.report.updated_at).getTime() && confirm('พบข้อมูลที่กรอกค้างไว้ในเครื่องนี้ (ยังไม่ได้บันทึก) ต้องการกู้คืนหรือไม่?')) { S.data = b.data; S.dirty = true; } } catch { } }
  S.view = 'edit'; location.hash = 'r=' + id;
  S.secId = S.secId && findSec(S.cfg, S.secId) ? S.secId : 'meta';
  renderEdit();
}
function secDone(sec) {
  if (sec.same) return true;
  const v = (S.data.sec[sec.id] || {}).v || {};
  return secRows(S.cfg, sec).every(r => sec.type === 'ilt' ? (v[r.id] && (v[r.id].c || []).length === 9 && v[r.id].c.every(x => x !== null && x !== '' && x !== undefined)) : (v[r.id] !== undefined && v[r.id] !== null && v[r.id] !== ''));
}
function renderEdit() {
  const r = S.report, cfg = S.cfg;
  const navSecs = (cfg.areas || []).map(a => `<div class="ar">${esc(a.name)}</div>` + a.sections.map(s => {
    const n = (r.notes || []).filter(x => noteBase(x) === s.id && !x.resolved).length;
    return `<a data-nav="${s.id}" class="${S.secId === s.id ? 'on' : ''}"><span style="display:flex;gap:7px"><span class="dot ${secDone(s) ? 'ok' : 'bad'}"></span>${esc(s.title)}</span>${n ? `<span class="badge st-revise">${n}</span>` : ''}</a>`;
  }).join('')).join('');
  const openN = (r.notes || []).filter(x => !x.resolved).length;
  app().innerHTML = `<div class="wrap">
   <div class="actionbar"><button class="btn" id="eBack">← รายการ</button>
     <b style="font-size:17px">${esc(siteObj().id === 'pel' ? 'PEL' : 'มูลนิธิทันตนวัตกรรมฯ')} · ${monthLong(r.month)}</b> ${stBadge(r.status)}
     <span class="sp" style="flex:1"></span><span class="small muted" id="dirtyMark"></span>
     <button class="btn" id="eCfg" title="ตั้งค่าจุดติดตั้ง/แผนผัง ที่ใช้กับรายงานเดือนนี้และเดือนถัดไป">⚙️ ตั้งค่าเดือนนี้</button><button class="btn" id="eSave">💾 บันทึกร่าง</button><button class="btn" id="ePreview">👁 ดูตัวอย่างรายงาน</button>
     <button class="btn" id="ePdf">📄 ส่งออก PDF</button>${r.status && r.status !== 'draft' ? '<button class="btn" id="eUnsend">↩ ยกเลิกการส่ง</button>' : ''}<button class="btn pri" id="eSend">📤 ส่งถึงลูกค้า</button></div>
   <div class="ed"><div class="nav"><a data-nav="meta" class="${S.secId === 'meta' ? 'on' : ''}">📋 ข้อมูลทั่วไป</a>${navSecs}
     <div class="ar">อื่นๆ</div><a data-nav="photos" class="${S.secId === 'photos' ? 'on' : ''}">📷 รายงานสำรวจปัญหา (รูปภาพ) <span class="badge st-draft">${S.data.photos.length}</span></a></div>
   <div id="edMain"></div>
   <div class="side"><div class="card"><h3>💬 โน้ตจากลูกค้า ${openN ? `<span class="badge st-revise">ค้าง ${openN}</span>` : ''}</h3><div id="noteList"></div></div></div></div></div>`;
  $('#eCfg').onclick = () => { if (S.dirty) { toast('กรุณากด 💾 บันทึกร่าง ก่อนเข้าตั้งค่า', true); return; } renderSettings(r.month, r.id); };
  $('#eBack').onclick = async () => { if (S.dirty && !confirm('ยังไม่ได้บันทึก ต้องการออกหรือไม่?')) return; await loadList(); renderList(); };
  $('#eSave').onclick = () => save(false);
  $('#eSend').onclick = send;
  if ($('#eUnsend')) $('#eUnsend').onclick = () => unsend(r.id, () => openEdit(r.id));
  $('#ePreview').onclick = () => openView(r.id, true);
  $('#ePdf').onclick = () => openView(r.id, true, true);
  $$('[data-nav]').forEach(a => a.onclick = () => { S.secId = a.dataset.nav; renderEdit(); window.scrollTo(0, 0); });
  renderNotesSide();
  renderSecEditor();
  markDirty(S.dirty);
}
function markDirty(d) { S.dirty = d; const m = $('#dirtyMark'); if (m) m.textContent = d ? '● ยังไม่ได้บันทึก' : ''; if (d) localStorage.setItem('pr_bk_' + S.report.id, JSON.stringify({ t: Date.now(), data: S.data })); }
function sd(id) { return S.data.sec[id] = S.data.sec[id] || {}; }
function renderSecEditor() {
  const m = $('#edMain'), cfg = S.cfg;
  if (S.secId === 'meta') {
    const md = S.data.meta;
    m.innerHTML = `<div class="card"><h2>ข้อมูลทั่วไปของรายงาน</h2>
      <div class="grid2"><div class="field"><label>เลขที่สัญญา</label><input data-meta="contract" value="${esc(md.contract || cfg.contract || '')}"></div>
      <div class="field"><label>ประจำเดือน</label><input value="${monthLong(S.report.month)}" disabled></div>
      <div class="field"><label>ผู้จัดทำรายงาน</label><input data-meta="preparedBy" value="${esc(md.preparedBy || cfg.preparedBy || '')}"></div>
      <div class="field"><label>ตำแหน่ง</label><input data-meta="preparedRole" value="${esc(md.preparedRole || cfg.preparedRole || '')}"></div>
      <div class="field"><label>ผู้อนุมัติ</label><input data-meta="approver" value="${esc(md.approver || cfg.approver || '')}"></div>
      <div class="field"><label>วันที่เก็บผล รอบที่ 1, รอบที่ 2 (คั่นด้วยจุลภาค — ใช้กับจุดที่แยกรอบ)</label><input data-meta="serviceDates" value="${esc(md.serviceDates || '')}" placeholder="เช่น 9/10/2569, 16/10/2569"></div></div>
      <div class="field"><label>สรุปภาพรวมประจำเดือน (แสดงในหน้าสรุปผู้บริหาร)</label><textarea data-meta="overview" spellcheck="true" lang="th" placeholder="เว้นว่างได้ ระบบจะสรุปจากผลแต่ละอุปกรณ์ให้อัตโนมัติ">${esc(md.overview || '')}</textarea></div></div>
      <div class="card"><h3>สถานะการกรอกข้อมูล</h3>${allSections(cfg).map(({ area, sec }) => { const c = calc(cfg, sec, S.data); return `<div class="row small" style="margin:3px 0"><span class="badge ${secDone(sec) ? 'st-approved' : 'st-revise'}">${secDone(sec) ? 'ครบ' : 'ยังไม่ครบ'}</span> ${esc(area.name)} · <b>${esc(sec.title)}</b> — รวม ${c.total} · ${fmt2(c.pct)}% <span class="badge lv${c.lv}">${LV_NAME[c.lv]}</span></div>`; }).join('')}</div>`;
    $$('[data-meta]', m).forEach(i => i.oninput = () => { S.data.meta[i.dataset.meta] = i.value; markDirty(true); });
    return;
  }
  if (S.secId === 'photos') return renderPhotoEditor(m);
  const sec = findSec(cfg, S.secId), t = TYPES[sec.type], d = sd(sec.id);
  if (sec.same) {
    const src = findSec(cfg, sec.same);
    m.innerHTML = `<div class="card"><h2>${esc(sec.title)}</h2><p>ส่วนนี้ใช้ข้อมูลชุดเดียวกับ <b>${esc(src.title)}</b> (จุดติดตั้งเดียวกัน) — กรอกที่ส่วนนั้นครั้งเดียว ระบบจะแสดงในรายงานทั้งสองพื้นที่ให้อัตโนมัติ</p>
      <button class="btn pri" data-goto="${src.id}">ไปกรอกที่ ${esc(src.title)}</button></div>${textFields(sec)}`;
    m.querySelector('[data-goto]').onclick = () => { S.secId = src.id; renderEdit(); };
    bindTextFields(m, sec); return;
  }
  const prevKey = addMonth(S.report.month, -1), prev = (S.year[prevKey] && S.year[prevKey].sec && S.year[prevKey].sec[sec.id] && S.year[prevKey].sec[sec.id].v) || {};
  const rows = secRows(cfg, sec); d.v = d.v || {};
  let table;
  if (sec.type === 'ilt') {
    table = `<div style="overflow:auto"><table class="inp"><thead><tr><th>No.</th><th>พื้นที่ทำบริการ</th>${INSECTS.map(x => `<th style="min-width:60px">${x}</th>`).join('')}<th>รวม</th><th title="ทำความสะอาด">ทำความ<br>สะอาด</th><th title="ตรวจเช็คหลอดไฟ">เช็ค<br>หลอดไฟ</th><th title="เปลี่ยนแผ่นกาว">เปลี่ยน<br>แผ่นกาว</th></tr></thead><tbody>
      ${rows.map(r => { const x = d.v[r.id] || {}; const c = x.c || []; return `<tr><td class="code">${esc(r.code)}</td><td class="loc small">${locRich(r)} <span class="red">${esc(tagFor(r.tag))}</span></td>
        ${INSECTS.map((_, i) => `<td><input type="number" min="0" step="1" data-ilt="${r.id}" data-i="${i}" value="${c[i] ?? ''}" placeholder="-"></td>`).join('')}
        <td class="prev" data-rt="${r.id}"><b>${sum(c)}</b></td>
        ${['clean', 'bulb', 'glue'].map(f => `<td style="text-align:center"><input type="checkbox" data-chk="${r.id}" data-f="${f}" ${x[f] ? 'checked' : ''}></td>`).join('')}
</tr>`; }).join('')}
      </tbody></table></div>
      <div class="field" style="margin-top:8px"><label>หมายเหตุ <button class="btn sm" data-tnreset type="button">↺ ข้อความอัตโนมัติ</button></label><textarea data-tf="tableNote" spellcheck="true" lang="th" rows="3">${esc(iltTableNote(S.cfg, sec, S.data))}</textarea></div>
      <div class="row" style="margin-top:8px"><button class="btn sm" id="fillZero">ใส่ 0 ในช่องที่ว่าง</button><button class="btn sm" id="chkAll">✓ ทำความสะอาด/เช็คหลอดไฟ ทุกเครื่อง</button><span class="small muted">ค่าฐานคำนวณ % = ${sec.base || '-'} (แก้ได้ที่ ⚙️ ตั้งค่า)</span></div>`;
  } else {
    table = `<table class="inp"><thead><tr><th>รหัส</th><th>ตำแหน่งติดตั้ง</th><th>เดือนก่อน<br><span class="small">${monthShort(prevKey)}</span></th><th>${monthShort(S.report.month)}<br><span class="small">(${t.unit})</span></th></tr></thead><tbody>
      ${rows.map(r => `<tr><td class="code">${esc(r.code)}</td><td class="loc">${locRich(r)} <span class="red">${esc(tagFor(r.tag))}</span></td><td class="prev">${prev[r.id] ?? '-'}</td>
        <td style="text-align:center"><input type="number" min="0" step="1" data-v="${r.id}" value="${d.v[r.id] ?? ''}" placeholder="-"></td></tr>`).join('')}
      </tbody></table>
      <div class="field" style="margin-top:8px"><label>หมายเหตุ <button class="btn sm" data-tnreset type="button">↺ ข้อความอัตโนมัติ</button></label><textarea data-tf="tableNote" spellcheck="true" lang="th" rows="3">${esc(String((d || {}).tableNote || '').trim() ? d.tableNote : autoTableNote(S.cfg, sec, S.data))}</textarea></div>
      <div class="row" style="margin-top:8px"><button class="btn sm" id="fillZero">ใส่ 0 ในช่องที่ว่าง (ไม่พบ)</button>
      </div>
      <div class="calcbox" style="margin-top:8px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:#fafafa">
        <b>สูตรคำนวณเดือนนี้</b> <span class="small muted">(แก้ได้เฉพาะเดือนนี้ · ค่าตั้งค่า: ${baseSec(sec.id).stations} สถานี × ${baseSec(sec.id).checks} ครั้ง)</span>
        <div class="row" style="gap:6px;align-items:center;margin-top:4px;flex-wrap:wrap">จำนวนสถานี <input type="number" min="1" id="cSt" value="${sec.stations}" style="width:70px"> × ตรวจ <input type="number" min="1" id="cCk" value="${sec.checks}" style="width:56px"> ครั้ง
        <button class="btn sm" id="cReset" type="button">↺ ใช้ค่าตั้งค่า</button></div>
        <div class="row" style="gap:6px;align-items:center;margin-top:4px;flex-wrap:wrap">หรือใส่ฐานคำนวณเอง <input type="text" id="cEx" value="${esc(sec.denomExpr || '')}" placeholder="เช่น 29+28" style="width:140px"> <span class="small muted">(ถ้าใส่ จะใช้แทน สถานี × ครั้ง · ใช้ได้ + - × / และวงเล็บ)</span></div>
        <div id="cFormula" class="small" style="margin-top:4px"></div></div>`;
  }
  m.innerHTML = `<div class="card"><h2>${esc(sec.title)}</h2><div class="muted small">${esc(t.report)} · ${rows.length} แถว</div>
     <div class="stat" id="liveStat"></div>${table}</div>${textFields(sec)}`;
  const live = () => {
    const c = calc(cfg, sec, S.data);
    const cf = $('#cFormula', m); if (cf) cf.innerHTML = `ร้อยละ = ${sec.type === 'bait' ? 'ก้อนที่ถูกกัดแทะ' : 'จำนวนที่พบ'} ${c.total} × 100 ÷ (${exprVal(sec.denomExpr) > 0 ? esc(sec.denomExpr) : sec.stations + ' สถานี × ' + sec.checks + ' ครั้ง'} = ${c.denom}) = <b>${fmt2(c.pct)} %</b>${String(sec.denomExpr || '').trim() && !(exprVal(sec.denomExpr) > 0) ? ' <span class="red">สูตรฐานไม่ถูกต้อง — ใช้ สถานี × ครั้ง แทน</span>' : ''}`;
    $('#liveStat').innerHTML = `<div><span class="small muted">รวม</span><b>${c.total} ${t.unit}</b></div>${sec.type === 'bait' ? `<div><span class="small muted">สถานีที่ถูกกัดแทะ</span><b>${c.hitSt} / ${c.stations} สถานี</b></div>` : ''}<div><span class="small muted">คิดเป็นร้อยละ</span><b>${fmt2(c.pct)} %</b></div>
      <div><span class="small muted">ระดับความเสี่ยง</span><b><span class="badge lv${c.lv}" style="font-size:16px">${LV_NAME[c.lv]}</span></b></div>
      ${sec.type === 'ilt' ? `<div><span class="small muted">มากที่สุด</span><b>${c.top.map(p => p.row.code + ' (' + p.total + ')').join(', ') || '-'}</b></div>` : `<div><span class="small muted">จุดที่พบ</span><b>${c.hits.map(h => h.row.code).join(', ') || '-'}</b></div>`}`;
    const ta = $('[data-tf="summary"]', m); if (ta) ta.placeholder = 'อัตโนมัติ:\n' + autoSummary(cfg, sec, S.data);
    const tn = $('[data-tf="tableNote"]', m); if (tn && !String(d.tableNote || '').trim()) tn.value = sec.type === 'ilt' ? iltTableNote(cfg, sec, S.data) : autoTableNote(cfg, sec, S.data);
    const an = $('[data-tf="analysis"]', m); if (an) an.placeholder = 'อัตโนมัติ:\n' + iltAnalysis(cfg, sec, S.data);
  };
  const validate = inp => {
    const val = inp.value; inp.classList.remove('bad', 'warn'); inp.title = '';
    if (val === '') return;
    const n = Number(val);
    if (!Number.isInteger(n) || n < 0) { inp.classList.add('bad'); inp.title = 'ต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป'; return; }
    if (sec.type === 'bait' && n > (t.maxPerRow || 2)) { inp.classList.add('warn'); inp.title = 'เกิน 2 ก้อนต่อจุด — ตรวจสอบอีกครั้ง'; }
    if (sec.type !== 'ilt' && sec.type !== 'bait' && n > 20) { inp.classList.add('warn'); inp.title = 'ค่าสูงผิดปกติ — ตรวจสอบอีกครั้ง'; }
  };
  $$('[data-v]', m).forEach(i => { validate(i); i.oninput = () => { validate(i); if (i.value === '') delete d.v[i.dataset.v]; else d.v[i.dataset.v] = Number(i.value); markDirty(true); live(); }; });
  $$('[data-ilt]', m).forEach(i => { validate(i); i.oninput = () => {
    validate(i); const x = d.v[i.dataset.ilt] = d.v[i.dataset.ilt] || {}; x.c = x.c || Array(9).fill(null);
    x.c[+i.dataset.i] = i.value === '' ? null : Number(i.value); $(`[data-rt="${i.dataset.ilt}"]`, m).innerHTML = `<b>${sum(x.c)}</b>`; markDirty(true); live(); }; });
  $$('[data-chk]', m).forEach(i => i.onchange = () => { const x = d.v[i.dataset.chk] = d.v[i.dataset.chk] || { c: Array(9).fill(null) }; x[i.dataset.f] = i.checked; markDirty(true); });
  // keyboard: Enter moves down
  $$('input[type=number]', m).forEach((i, idx, arr) => i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const cols = sec.type === 'ilt' ? 9 : 1; (arr[idx + cols] || arr[idx + 1])?.focus(); } });
  const setCalc = () => { const b = baseSec(sec.id), st = +$('#cSt', m).value, ck = +$('#cCk', m).value, ex = ($('#cEx', m).value || '').trim();
    if (st > 0) sec.stations = st; if (ck > 0) sec.checks = ck; sec.denomExpr = ex;
    if (sec.stations == b.stations && sec.checks == b.checks && !ex) delete sd(sec.id).calc; else sd(sec.id).calc = { stations: sec.stations, checks: sec.checks, ...(ex ? { expr: ex } : {}) };
    markDirty(true); live(); };
  ['#cSt', '#cCk', '#cEx'].forEach(q => { const i = $(q, m); if (i) i.oninput = setCalc; });
  const cr = $('#cReset', m); if (cr) cr.onclick = () => { const b = baseSec(sec.id); $('#cSt', m).value = b.stations; $('#cCk', m).value = b.checks; $('#cEx', m).value = ''; setCalc(); };
  const fz = $('#fillZero', m); if (fz) fz.onclick = () => {
    $$('input[type=number]', m).forEach(i => { if (i.value === '') { i.value = 0; i.dispatchEvent(new Event('input')); } });
  };
  const ca = $('#chkAll', m); if (ca) ca.onclick = () => $$('[data-chk]', m).forEach(i => { if (i.dataset.f !== 'glue' && !i.checked) { i.checked = true; i.dispatchEvent(new Event('change')); } });
  bindTextFields(m, sec); live(); renderEditNavDots();
}
function renderEditNavDots() { /* nav dots update on re-render */ }
function textFields(sec) {
  const d = S.data.sec[sec.id] || {}, t = TYPES[sec.type];
  const ilt = sec.type === 'ilt';
  const nf = (k, lbl) => `<div class="field"><label>${lbl}</label><textarea data-tf="${k}" spellcheck="true" lang="th" rows="2" placeholder="เว้นว่าง = ไม่แสดงหมายเหตุใต้กราฟ">${esc(d[k] || '')}</textarea></div>`;
  const nMach = ilt ? Math.ceil(secRows(S.cfg, sec, 'fy').length / 4) : 0;
  const cn = !S.cfg.chartNotes ? '' : `<div class="card"><h3>หมายเหตุใต้กราฟ <span class="small muted">(เว้นว่าง = ไม่แสดง)</span></h3>
    ${ilt ? Array.from({ length: nMach }, (_, i) => nf('machNote_' + i * 4, `กราฟรายเครื่อง หน้าที่ ${i + 1} (เครื่อง ${i * 4 + 1}–${i * 4 + 4})`)).join('') + nf('barNote', 'กราฟแท่งสรุปเครื่องดักแมลงประจำเดือน') : nf('chartNote', 'กราฟ ' + esc(t.chart || ''))}</div>`;
  return cn + `<div class="card"><h3>ข้อความสรุปในรายงาน</h3>
    <div class="field"><label>สรุป "แสดงว่า" (เว้นว่าง = ใช้ข้อความอัตโนมัติตามตัวเลข)</label><textarea data-tf="summary" spellcheck="true" lang="th" rows="4">${esc(d.summary || '')}</textarea></div>
    ${ilt ? `<div class="field"><label>วิเคราะห์ปัญหา (เว้นว่าง = อัตโนมัติ)</label><textarea data-tf="analysis" spellcheck="true" lang="th" rows="4">${esc(d.analysis || '')}</textarea></div>
      <div class="field"><label>คำแนะนำการป้องกัน</label><textarea data-tf="prevent" spellcheck="true" lang="th">${esc(d.prevent ?? '1. แนะนำปิดประตูทุกครั้งเมื่อไม่ใช้งาน เพื่อช่วยลดปัญหาแมลงบินเข้าสู่พื้นที่\n2. การสุขาภิบาลทำความสะอาด เช่น การล้างพื้นในจุดทิ้งขยะหรือโรงอาหาร')}</textarea></div>
      <div class="field"><label>การแก้ไขโดย AGA</label><textarea data-tf="fix" spellcheck="true" lang="th">${esc(d.fix ?? 'รูปแบบการแก้ไขปัญหาแมลง ได้แก่\n1. ฉีดพ่นสารเคมีกำจัดตัวหนอนและตัวเต็มวัย\n2. การอบละอองเคมี\n3. การอบควันเคมีรอบนอก เช่น ท่อระบายน้ำ จุดทิ้งขยะ และตามพุ่มไม้\n4. แผ่นกาวเหนียวหรือริบบิ้นกาว')}</textarea></div>` : ''}
    <div class="field"><label>หมายเหตุ</label><textarea data-tf="remark" spellcheck="true" lang="th">${esc(secText(sec, S.data, 'remark'))}</textarea></div>
    <div class="grid2"><div class="field"><label>การปรับปรุงแก้ไข/ข้อเสนอแนะ — โดย บริษัท แอ๊ดวานซ์ กรุ๊ป เอเซีย จำกัด</label><textarea data-tf="recAGA" spellcheck="true" lang="th">${esc(secText(sec, S.data, 'recAGA'))}</textarea></div>
    <div class="field"><label>การปรับปรุงแก้ไข/ข้อเสนอแนะ — โดย ลูกค้า</label><textarea data-tf="recClient" spellcheck="true" lang="th">${esc(secText(sec, S.data, 'recClient'))}</textarea></div></div></div>`;
}
function bindTextFields(m, sec) {
  $$('[data-tf]', m).forEach(i => i.oninput = () => { sd(sec.id)[i.dataset.tf] = i.value; markDirty(true); });
  $$('[data-tnreset]', m).forEach(b => b.onclick = () => { delete sd(sec.id).tableNote; markDirty(true); const ta = $('[data-tf="tableNote"]', m); if (ta) ta.value = sec.type === 'ilt' ? iltTableNote(S.cfg, sec, S.data) : autoTableNote(S.cfg, sec, S.data); });
  $$('textarea', m).forEach(autoGrow);
}
function autoGrow(t) { const f = () => { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 4) + 'px'; }; t.addEventListener('input', f); setTimeout(f, 0); }
function renderPhotoEditor(m) {
  const ph = S.data.photos;
  m.innerHTML = `<div class="card"><h2>📷 รายงานสำรวจปัญหาสัตว์พาหะระบาดในพื้นที่</h2><div class="small muted">แนบรูปจุดที่พบปัญหา พร้อมระบุปัญหาและข้อเสนอแนะ (รูปจะถูกย่อขนาดอัตโนมัติ)</div>
    <div class="row" style="margin:10px 0"><label class="btn pri">＋ เพิ่มรูป<input type="file" accept="image/*" multiple id="phAdd" hidden></label><span id="phBusy" class="small muted"></span></div>
    <div class="photos">${ph.map((p, i) => `<div class="photo-card"><img src="${esc(p.url)}">
      <div class="field"><label>ปัญหาที่พบ</label><textarea data-ph="${i}" data-f="problem" lang="th" spellcheck="true">${esc(p.problem || '')}</textarea></div>
      <div class="field"><label>ข้อเสนอแนะ / การแก้ไข</label><textarea data-ph="${i}" data-f="fix" lang="th" spellcheck="true">${esc(p.fix || '')}</textarea></div>
      <div class="row"><button class="btn sm" data-up="${i}">↑</button><button class="btn sm" data-dn="${i}">↓</button><span style="flex:1"></span><button class="btn sm danger" data-del="${i}">ลบ</button></div></div>`).join('')}</div></div>
    <div class="card"><div class="field"><label>ข้อความเพิ่มเติมท้ายรายงานสำรวจ</label><textarea id="phNote" lang="th" spellcheck="true">${esc(S.data.meta.photoNote || '')}</textarea></div></div>`;
  $('#phAdd').onchange = async e => {
    const files = [...e.target.files]; $('#phBusy').textContent = `กำลังอัปโหลด ${files.length} รูป...`;
    try { for (const f of files) { const url = await uploadImage(f, `${S.siteId}/${S.report.month}`); ph.push({ url, problem: '', fix: '' }); } markDirty(true); renderEdit(); }
    catch (err) { toast(err.message, true); $('#phBusy').textContent = ''; }
  };
  $$('[data-ph]', m).forEach(t => t.oninput = () => { ph[+t.dataset.ph][t.dataset.f] = t.value; markDirty(true); });
  $$('[data-del]', m).forEach(b => b.onclick = () => { if (confirm('ลบรูปนี้?')) { ph.splice(+b.dataset.del, 1); markDirty(true); renderEdit(); } });
  $$('[data-up]', m).forEach(b => b.onclick = () => { const i = +b.dataset.up; if (i > 0) { [ph[i - 1], ph[i]] = [ph[i], ph[i - 1]]; markDirty(true); renderEdit(); } });
  $$('[data-dn]', m).forEach(b => b.onclick = () => { const i = +b.dataset.dn; if (i < ph.length - 1) { [ph[i + 1], ph[i]] = [ph[i], ph[i + 1]]; markDirty(true); renderEdit(); } });
  $('#phNote').oninput = e => { S.data.meta.photoNote = e.target.value; markDirty(true); };
  $$('textarea', m).forEach(autoGrow);
}
function renderNotesSide() {
  const box = $('#noteList'); const notes = (S.report.notes || []).slice().sort((a, b) => (a.resolved - b.resolved) || (new Date(b.created_at) - new Date(a.created_at)));
  if (!notes.length) { box.innerHTML = '<div class="muted small">ยังไม่มีโน้ต</div>'; return; }
  box.innerHTML = notes.map(n => `<div class="note-item ${n.resolved ? 'done' : 'open'}"><div class="sec">${esc(n.section_label || 'ภาพรวมรายงาน')}</div>
     <div>${nl(n.body)}</div><div class="meta">${n.author_role === 'client' ? '👤 ' + esc(n.author || 'ลูกค้า') : '🏢 ' + esc(n.author || 'Advance')} · ${thDate(n.created_at)}</div>
     ${n.reply ? `<div class="reply">↳ ${nl(n.reply)}</div>` : ''}
     <div class="row" style="margin-top:6px">${findSec(S.cfg, noteBase(n)) ? `<button class="btn sm" data-go="${noteBase(n)}">ไปที่ส่วนนี้</button>` : ''}
     ${n.resolved ? `<button class="btn sm" data-reopen="${n.id}">เปิดใหม่</button>` : `<button class="btn sm pri" data-res="${n.id}">✓ แก้ไขแล้ว</button>`}<button class="btn sm danger" data-delnote="${n.id}">🗑 ลบ</button></div></div>`).join('');
  $$('[data-go]', box).forEach(b => b.onclick = () => { S.secId = b.dataset.go; S.quarter ? renderQEdit() : renderEdit(); });
  $$('[data-res]', box).forEach(b => b.onclick = async () => {
    const reply = await promptModal('ตอบกลับ / ระบุสิ่งที่แก้ไข', `<div class="field"><label>ข้อความตอบกลับลูกค้า (ไม่บังคับ)</label><textarea id="pmReply" lang="th" placeholder="เช่น แก้ไขตำแหน่งจุด 3H แล้ว"></textarea></div>`, () => $('#pmReply').value, 'ทำเครื่องหมายว่าแก้ไขแล้ว');
    if (reply === null) return;
    const n = await rpc('pr_resolve_note', { k: KEY, p_note: b.dataset.res, p_resolved: true, p_reply: reply });
    Object.assign(S.report.notes.find(x => x.id === n.id), n); renderEdit();
  });
  $$('[data-delnote]', box).forEach(b => b.onclick = async () => { if (await deleteNote(b.dataset.delnote)) renderEdit(); });
  $$('[data-reopen]', box).forEach(b => b.onclick = async () => { const n = await rpc('pr_resolve_note', { k: KEY, p_note: b.dataset.reopen, p_resolved: false, p_reply: '' }); Object.assign(S.report.notes.find(x => x.id === n.id), n); renderEdit(); });
}
async function save(send) {
  try {
    const r = await rpc('pr_save_report', { k: KEY, p_site: S.siteId, p_month: S.report.month, p_data: S.data, p_send: !!send });
    S.report.status = r.status; S.report.updated_at = r.updated_at; S.report.sent_at = r.sent_at;
    S.year[S.report.month] = S.data; localStorage.removeItem('pr_bk_' + S.report.id); markDirty(false);
    toast(send ? 'ส่งรายงานถึงลูกค้าแล้ว ✓' : 'บันทึกร่างแล้ว ✓'); return true;
  } catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message, true); return false; }
}
async function send() {
  const issues = [];
  allSections(S.cfg).forEach(({ area, sec }) => { if (!secDone(sec)) issues.push(`${area.name} · ${sec.title} — ยังกรอกตัวเลขไม่ครบ`); });
  $$('input.bad').forEach(() => issues.push('มีช่องที่กรอกค่าไม่ถูกต้อง'));
  // check bad values in data
  allSections(S.cfg).forEach(({ area, sec }) => { if (sec.same) return; const v = (S.data.sec[sec.id] || {}).v || {}; Object.values(v).forEach(x => { const arr = sec.type === 'ilt' ? (x.c || []) : [x]; if (arr.some(n => n !== null && n !== undefined && (!Number.isInteger(Number(n)) || Number(n) < 0))) issues.push(`${sec.title} — มีค่าที่ไม่ใช่จำนวนเต็มบวก`); }); });
  const openN = (S.report.notes || []).filter(n => !n.resolved).length;
  const uniq = [...new Set(issues)];
  const html = `${uniq.length ? `<div style="color:var(--red)"><b>พบข้อมูลที่ควรตรวจสอบ ${uniq.length} รายการ:</b><ul class="small">${uniq.slice(0, 15).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '<p>✓ ข้อมูลครบถ้วน</p>'}
    ${openN ? `<p style="color:#a35a00">ยังมีโน้ตจากลูกค้าที่ยังไม่ได้ทำเครื่องหมายว่าแก้ไขแล้ว ${openN} รายการ</p>` : ''}
    <p>เมื่อส่งแล้ว ลูกค้าจะเห็นรายงานเดือน <b>${monthLong(S.report.month)}</b> ในลิงก์ของลูกค้า และสามารถใส่โน้ตขอแก้ไขได้</p>`;
  const ok = await promptModal(uniq.length ? 'ยืนยันการส่ง (ข้อมูลยังไม่ครบ)' : 'ยืนยันส่งรายงานถึงลูกค้า', html, () => true, uniq.length ? 'ส่งทั้งที่ยังไม่ครบ' : '📤 ส่งถึงลูกค้า');
  if (!ok) return;
  if (await save(true)) renderEdit();
}

/* ---------------- settings (advance) ---------------- */
function defSettingsMonth() {
  const open = S.reports.filter(r => r.status !== 'approved').map(r => r.month).sort();
  if (open.length) return open[open.length - 1];
  return S.reports[0]?.month ? addMonth(S.reports[0].month, 1) : keyOf(new Date().getFullYear(), new Date().getMonth() + 1);
}
function renderSettings(month, backTo, qk) {
  if (typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) month = defSettingsMonth();
  // qk = quarterly report key: the settings are a copy kept on that quarterly report only (monthly reports are not touched)
  const QS = qk && S.quarter && S.quarter.key === qk ? S.quarter : null; if (qk && !QS) qk = null;
  S.view = 'settings'; const s = siteObj(); const cfg = clone(QS ? (QS.rec.cfg || QS.baseCfg) : cfgFor(month)); delete cfg.byMonth; const stView = {}, stOpen = new Set();
  const srcKey = cfgKeyFor(month), own = QS ? !!QS.rec.cfg : srcKey === month;
  const later = QS ? [] : cfgMonths().filter(k => k > month);
  const affected = QS ? [] : S.reports.map(r => r.month).filter(m => m >= month && !later.some(k => k <= m) && !isQ(m)).sort();
  const before = QS ? [] : S.reports.map(r => r.month).filter(m => m < month && !isQ(m)).sort();
  const goBack = async () => { await loadList(); if (QS) openQEdit(backTo); else if (backTo) openEdit(backTo); else renderList(); };
  const draw = () => {
    app().innerHTML = `<div class="wrap"><div class="actionbar"><button class="btn" id="stBack">← กลับ</button><b>ตั้งค่า: ${esc(s.id === 'pel' ? 'PEL' : s.name)}</b>
       ${QS ? `<b style="margin-left:8px">· ${esc(repLabel(QS.key))}</b><span style="flex:1"></span>` : `<label class="row" style="gap:6px;margin-left:12px"><span>ใช้ตั้งแต่รายงานเดือน</span><input type="month" id="stMonth" value="${month}"></label><span style="flex:1"></span>`}
       ${own ? `<button class="btn danger" id="stDelVer" title="${QS ? 'ลบการตั้งค่าเฉพาะไตรมาสนี้ แล้วกลับไปใช้ค่าตามรายงานรายเดือน' : 'ลบชุดตั้งค่าของเดือนนี้ แล้วกลับไปใช้ชุดของเดือนก่อนหน้า'}">${QS ? 'ลบการตั้งค่าไตรมาสนี้' : 'ลบชุดตั้งค่าเดือนนี้'}</button>` : ''}<button class="btn pri" id="stSave">💾 บันทึกการตั้งค่า</button></div>
     ${QS ? `<div class="card small" style="border-left:4px solid var(--g)"><div>📅 การตั้งค่าชุดนี้ใช้กับ <b>รายงาน${esc(repLabel(QS.key))}</b> เท่านั้น — รายงานรายเดือนและไตรมาสอื่น <b>ไม่ถูกเปลี่ยน</b></div>
       <div class="muted">${own ? 'กำลังแก้ชุดตั้งค่าของไตรมาสนี้' : `ยังไม่มีชุดตั้งค่าของไตรมาสนี้ — ดึงค่าเริ่มต้นมาจากการตั้งค่าเดือน ${monthLong(month)} เมื่อกดบันทึกจะสร้างชุดของไตรมาสนี้`}</div>
       <div class="muted">ตัวเลขในตารางยังคำนวณจากรายงานรายเดือน · ส่วนที่ใช้ค่านี้: ชื่อหัวข้อ/พื้นที่ รายชื่อจุดและวงเล็บ สีจุด แผนผัง และข้อมูลสัญญา</div></div>` : ''}
     <div class="card small" style="border-left:4px solid var(--g);${QS ? 'display:none' : ''}">
       <div>📅 การตั้งค่าชุดนี้จะใช้กับรายงานเดือน <b>${monthLong(month)}</b> เป็นต้นไป${affected.length ? ` — รายงานที่มีอยู่และจะใช้ค่านี้: <b>${affected.map(monthLong).join(', ')}</b>` : ''}</div>
       <div class="muted">${own ? 'กำลังแก้ชุดตั้งค่าของเดือนนี้' : `ยังไม่มีชุดตั้งค่าของเดือนนี้ — ดึงค่าเริ่มต้นมาจาก${srcKey ? 'ชุดตั้งค่าเดือน ' + monthLong(srcKey) : 'การตั้งค่าเดิม'} เมื่อกดบันทึกจะสร้างชุดใหม่ของเดือนนี้`}
       ${before.length ? ` · รายงานเดือนก่อนหน้า (${before.map(monthLong).join(', ')}) <b>ไม่ถูกเปลี่ยน</b>` : ''}</div>
       ${later.length ? `<div style="color:var(--org)">⚠️ มีชุดตั้งค่าของเดือนถัดไปอยู่แล้ว (${later.map(monthLong).join(', ')}) — เมื่อบันทึก ชุดเหล่านั้นจะถูกแทนด้วยค่านี้ เพื่อส่งค่าไปยังเดือนถัดไป</div>` : ''}
       ${cfgMonths().length ? `<div class="muted">ชุดตั้งค่าที่มี: ${cfgMonths().map(k => k === month ? '<b>' + monthLong(k) + '</b>' : monthLong(k)).join(' · ')}</div>` : ''}</div>
     <div class="card"><h3>ข้อมูลสัญญา</h3><div class="grid3">
       ${[['contract', 'เลขที่สัญญา'], ['name', 'ชื่อลูกค้า'], ['preparedBy', 'ผู้จัดทำ (ค่าเริ่มต้น)'], ['preparedRole', 'ตำแหน่งผู้จัดทำ'], ['approver', 'ผู้อนุมัติ']].map(([k, l]) => `<div class="field"><label>${l}</label><input data-c="${k}" value="${esc(cfg[k] || '')}"></div>`).join('')}</div></div>
     ${cfg.areas.map((a, ai) => `<div class="card"><div class="field"><label>ชื่อพื้นที่</label><input data-an="${ai}" value="${esc(a.name)}"></div>
       ${a.sections.map((sec, si) => `<details data-sid="${sec.id}" ${stOpen.has(sec.id) ? 'open' : ''} style="border:1px solid var(--line);border-radius:8px;padding:8px 12px;margin-bottom:8px"><summary><b>${esc(sec.title)}</b> <span class="muted small">(${TYPES[sec.type].name} · ${sec.same ? 'ใช้ข้อมูลร่วม' : sec.rows.length + ' แถว'})</span></summary>
         <div class="grid3" style="margin-top:8px"><div class="field"><label>ชื่อหัวข้อ</label><input data-st="${ai}.${si}.title" value="${esc(sec.title)}"></div>
         <div class="field"><label>จำนวนสถานี (ใช้คำนวณ %)</label><input type="number" data-st="${ai}.${si}.stations" value="${sec.stations}"></div>
         ${sec.type === 'ilt' ? `<div class="field"><label>ค่าฐานคำนวณ % (จำนวนแมลงที่ = 100%)</label><input type="number" data-st="${ai}.${si}.base" value="${sec.base || ''}"></div>` : `<div class="field"><label>จำนวนครั้งตรวจเช็ค/เดือน</label><input type="number" data-st="${ai}.${si}.checks" value="${sec.checks}"></div>`}</div>
         ${sec.same ? '' : `<div class="row" style="margin:6px 0">ดูรายชื่อ: ${[[0, 'ทั้งหมด'], [1, 'รอบที่ 1'], [2, 'รอบที่ 2']].map(([v, n]) => `<button class="btn sm ${(stView[sec.id] || 0) === v ? 'pri' : ''}" data-view-set="${sec.id}" data-v="${v}">${n} (${v ? sec.rows.filter(r => !r.set || r.set === v).length : sec.rows.length})</button>`).join('')}<span class="small muted">"ทั้ง 2 รอบ" = จุดที่ตำแหน่งเดิมทั้งสองรอบ</span></div>
           <table class="inp"><thead><tr><th>รหัส</th><th>ตำแหน่งติดตั้งอุปกรณ์</th><th>วงเล็บท้ายชื่อ (ตารางผล)</th><th>รอบ (เดือนที่ย้าย)</th><th>ใช้ตั้งแต่</th><th>ใช้ถึง</th><th>สี</th><th></th></tr></thead><tbody>
           ${sec.rows.map((r, ri) => (stView[sec.id] && r.set && r.set !== stView[sec.id]) ? '' : `<tr><td><input data-rw="${ai}.${si}.${ri}.code" value="${esc(r.code)}" style="width:64px"></td><td><div style="display:flex;gap:4px"><input data-rw="${ai}.${si}.${ri}.loc" value="${esc(r.loc)}" style="flex:1;color:${(cfg.rowColors || {})[r.id] || '#000'}"><button class="btn sm" data-rrich="${ai}.${si}.${ri}" title="แก้ชื่อและใส่หลายสีในแถวเดียว">🎨${r.rich ? '✓' : ''}</button></div></td>
             <td><input data-rw="${ai}.${si}.${ri}.tag" value="${esc(r.tag || '')}" placeholder="เช่น (เก็บผล 9/10/2569)" style="width:170px;color:#ff0000">${r.set === 1 ? `<label class="small" style="display:block"><input type="checkbox" data-rres="${ai}.${si}.${ri}" ${r.res ? 'checked' : ''}> แสดงในตารางผล</label>` : ''}</td>
             <td><select data-rs="${ai}.${si}.${ri}">${[['', 'ทั้ง 2 รอบ'], ['1', 'รอบที่ 1'], ['2', 'รอบที่ 2']].map(([v, n]) => `<option value="${v}" ${String(r.set || '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></td>
             <td><input type="month" data-rm="${ai}.${si}.${ri}.since" value="${esc(r.since || '')}" style="width:120px"></td><td><input type="month" data-rm="${ai}.${si}.${ri}.until" value="${esc(r.until || '')}" style="width:120px"></td>
             <td><select data-rc="${esc(r.id)}" style="color:${(cfg.rowColors || {})[r.id] || '#000'};font-weight:600">${[['', 'ไม่กำหนด'], ...colorDefs(cfg).map(x => [x.c, x.name])].map(([c, n]) => `<option value="${c}" style="color:${c || '#000'}" ${((cfg.rowColors || {})[r.id] || '') === c ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></td>
             <td style="white-space:nowrap"><button class="btn sm" data-rmove="${ai}.${si}.${ri}" title="ย้ายจุดไปตำแหน่งใหม่">⇄ ย้าย</button> <button class="btn sm" data-rup="${ai}.${si}.${ri}">↑</button> <button class="btn sm danger" data-rdel="${ai}.${si}.${ri}">ลบ</button></td></tr>`).join('')}</tbody></table>
           <button class="btn sm" data-radd="${ai}.${si}" style="margin-top:6px">＋ เพิ่มจุด</button>`}</details>`).join('')}</div>`).join('')}
     <div class="card"><h3>สีอุปกรณ์และคำอธิบาย</h3><div class="small muted">คำอธิบายจะแสดงเป็น "หมายเหตุ" ท้ายหน้ารายการอุปกรณ์ ตามสีที่มีในหน้านั้น</div>
       <table class="inp" style="margin-top:8px"><thead><tr><th>สี</th><th>ชื่อสี</th><th>คำอธิบาย</th><th></th></tr></thead><tbody>
       ${colorDefs(cfg).map((x, i) => `<tr><td><input type="color" data-cd="${i}.c" value="${x.c}"></td><td><input data-cd="${i}.name" value="${esc(x.name)}" style="width:90px;color:${x.c};font-weight:700"></td><td><input data-cd="${i}.desc" value="${esc(x.desc || '')}" style="width:100%"></td><td><button class="btn sm danger" data-cddel="${i}">ลบ</button></td></tr>`).join('')}</tbody></table>
       <button class="btn sm" id="cdAdd" style="margin-top:6px">＋ เพิ่มสี</button></div>
     <div class="card"><h3>แผนผังจุดติดตั้ง (Layout)</h3><div class="photos">${(cfg.layouts || []).map((l, i) => `<div class="photo-card"><img src="${esc(l.src)}" style="object-fit:contain">
       <div class="field"><label>ชื่อแผนผัง</label><input data-ly="${i}.title" value="${esc(l.title)}"></div>
       <div class="field"><label>พื้นที่</label><select data-ly="${i}.area">${cfg.areas.map(a => `<option value="${a.id}" ${a.id === l.area ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
       <div class="row"><label class="btn sm">เปลี่ยนรูป<input type="file" accept="image/*" hidden data-lyimg="${i}"></label><span style="flex:1"></span><button class="btn sm danger" data-lydel="${i}">ลบ</button></div></div>`).join('')}</div>
       <label class="btn" style="margin-top:10px">＋ เพิ่มแผนผัง<input type="file" accept="image/*" hidden id="lyAdd"></label></div></div>`;
    $('#stBack').onclick = goBack;
    if ($('#stMonth')) $('#stMonth').onchange = e => { const v = e.target.value; if (!v) return; if (!confirm('เปลี่ยนเดือน? ค่าที่แก้ไว้แต่ยังไม่บันทึกจะหายไป')) { e.target.value = month; return; } renderSettings(v, backTo); };
    $('#stSave').onclick = async () => {
      if (QS) { const prev = QS.rec.cfg; QS.rec.cfg = clone(cfg);
        try { await rpc('pr_save_report', { k: KEY, p_site: S.siteId, p_month: QS.key, p_data: qRecData(), p_send: false }); toast(`บันทึกการตั้งค่า${repLabel(QS.key)} แล้ว ✓`); goBack(); }
        catch (e) { QS.rec.cfg = prev; toast(e.message, true); } return; }
      if (later.length && !confirm(`ชุดตั้งค่าเดือน ${later.map(monthLong).join(', ')} จะถูกแทนด้วยค่านี้ ยืนยันหรือไม่?`)) return;
      const nb = clone(s.config); nb.byMonth = nb.byMonth || {}; later.forEach(k => delete nb.byMonth[k]);
      nb.byMonth[month] = clone(cfg);
      try { await rpc('pr_save_site', { k: KEY, p_site: s.id, p_config: nb }); s.config = nb; toast(`บันทึกการตั้งค่า (ใช้ตั้งแต่ ${monthLong(month)}) แล้ว ✓`); goBack(); } catch (e) { toast(e.message, true); } };
    const dv = $('#stDelVer'); if (dv) dv.onclick = async () => {
      if (QS) { if (!confirm('ลบการตั้งค่าเฉพาะไตรมาสนี้? รายงานไตรมาสจะกลับไปใช้การตั้งค่าตามรายงานรายเดือน')) return; const prev = QS.rec.cfg; delete QS.rec.cfg;
        try { await rpc('pr_save_report', { k: KEY, p_site: S.siteId, p_month: QS.key, p_data: qRecData(), p_send: false }); toast('ลบการตั้งค่าไตรมาสแล้ว'); goBack(); }
        catch (e) { QS.rec.cfg = prev; toast(e.message, true); } return; }
      if (!confirm(`ลบชุดตั้งค่าเดือน ${monthLong(month)}? รายงานเดือนนี้จะกลับไปใช้ค่าของเดือนก่อนหน้า`)) return;
      const nb = clone(s.config); delete nb.byMonth[month]; if (!Object.keys(nb.byMonth).length) delete nb.byMonth;
      try { await rpc('pr_save_site', { k: KEY, p_site: s.id, p_config: nb }); s.config = nb; toast('ลบชุดตั้งค่าแล้ว'); renderSettings(month, backTo); } catch (e) { toast(e.message, true); } };
    $$('[data-c]').forEach(i => i.oninput = () => cfg[i.dataset.c] = i.value);
    $$('[data-an]').forEach(i => i.oninput = () => cfg.areas[+i.dataset.an].name = i.value);
    $$('[data-st]').forEach(i => i.oninput = () => { const [a, b, f] = i.dataset.st.split('.'); cfg.areas[a].sections[b][f] = i.type === 'number' ? Number(i.value) : i.value; });
    $$('[data-rw]').forEach(i => i.oninput = () => { const [a, b, r, f] = i.dataset.rw.split('.'), row = cfg.areas[a].sections[b].rows[r]; row[f] = i.value; if (f === 'loc') delete row.rich; });
    $$('[data-rres]').forEach(i => i.onchange = () => { const [a, b, r] = i.dataset.rres.split('.'); const row = cfg.areas[a].sections[b].rows[r]; if (i.checked) row.res = true; else delete row.res; });
    $$('[data-rrich]').forEach(x => x.onclick = async () => {
      const [a, b, r] = x.dataset.rrich.split('.').map(Number), row = cfg.areas[a].sections[b].rows[r], base = (cfg.rowColors || {})[row.id] || '#000000';
      const sw = [...colorDefs(cfg).map(y => [y.c, y.name]), ['#ff0000', 'แดง']];
      const pm = promptModal(`ชื่อพื้นที่ ${esc(row.code)} (หลายสี)`, `<div class="small muted">เลือกข้อความแล้วกดสีที่ต้องการ · "สีของแถว" = กลับเป็นสีหลักของแถว</div>
        <div class="row" style="margin:6px 0;flex-wrap:wrap;gap:4px">${sw.map(([c, n]) => `<button class="btn sm" data-sw="${c}" style="color:${c};font-weight:700">${esc(n)}</button>`).join('')}<button class="btn sm" data-sw="">สีของแถว</button></div>
        <div id="rtEd" contenteditable="true" style="border:1px solid var(--line);border-radius:6px;padding:8px;min-height:44px;color:${base}">${locRich(row)}</div>`,
        () => { const segs = [], hex = c => { const m = String(c).match(/\d+/g); return m && /rgb/.test(c) ? '#' + m.slice(0, 3).map(n => (+n).toString(16).padStart(2, '0')).join('') : c; };
          const walk = (n, c) => { if (n.nodeType === 3) { if (n.nodeValue) segs.push({ t: n.nodeValue, c }); return; } if (n.nodeName === 'BR') { segs.push({ t: ' ', c }); return; } const cc = (n.style && n.style.color) ? hex(n.style.color) : (n.getAttribute && n.getAttribute('color')) || c; n.childNodes.forEach(k => walk(k, cc)); };
          $('#rtEd').childNodes.forEach(k => walk(k, ''));
          const out = []; segs.forEach(sg => { if (sg.c && sg.c.toLowerCase() === base.toLowerCase()) sg.c = ''; const l = out[out.length - 1]; if (l && l.c === sg.c) l.t += sg.t; else out.push({ ...sg }); });
          return out; }, 'บันทึก');
      document.execCommand('styleWithCSS', false, true);
      $$('[data-sw]').forEach(btn => { btn.onmousedown = e => e.preventDefault(); btn.onclick = () => document.execCommand('foreColor', false, btn.dataset.sw || base); });
      const res = await pm; if (!res) return; row.loc = res.map(y => y.t).join('').replace(/\s+/g, ' ').trim();
      if (res.some(y => y.c)) row.rich = res; else delete row.rich; draw(); toast('แก้ชื่อแล้ว — กด 💾 บันทึกการตั้งค่า');
    });
    $$('[data-rc]').forEach(i => i.onchange = () => { cfg.rowColors = cfg.rowColors || {}; if (i.value) cfg.rowColors[i.dataset.rc] = i.value; else delete cfg.rowColors[i.dataset.rc]; draw(); });
    $$('[data-rdel]').forEach(x => x.onclick = () => { const [a, b, r] = x.dataset.rdel.split('.'); if (confirm(`ลบจุดนี้ออกจากชุดตั้งค่าตั้งแต่ ${monthLong(month)}? (รายงานเดือนก่อนหน้าไม่เปลี่ยน)`)) { cfg.areas[a].sections[b].rows.splice(r, 1); draw(); } });
    $$('[data-rup]').forEach(x => x.onclick = () => { const [a, b, r] = x.dataset.rup.split('.').map(Number); const rows = cfg.areas[a].sections[b].rows; if (r > 0) { [rows[r - 1], rows[r]] = [rows[r], rows[r - 1]]; draw(); } });
    $$('[data-radd]').forEach(x => x.onclick = () => { const [a, b] = x.dataset.radd.split('.'); const sec = cfg.areas[a].sections[b]; sec.rows.push({ id: sec.id + '-n' + Date.now().toString(36), code: '', loc: '', ...(stView[sec.id] ? { set: stView[sec.id] } : {}) }); draw(); });
    $$('details[data-sid]').forEach(d => d.ontoggle = () => d.open ? stOpen.add(d.dataset.sid) : stOpen.delete(d.dataset.sid));
    $$('[data-view-set]').forEach(x => x.onclick = () => { stView[x.dataset.viewSet] = Number(x.dataset.v); draw(); });
    const ownColors = () => (cfg.colorDefs = cfg.colorDefs || clone(DEFAULT_COLORS));
    $$('[data-cd]').forEach(i => i.onchange = () => { const [n, f] = i.dataset.cd.split('.'); const defs = ownColors(), old = defs[n].c; defs[n][f] = i.value;
      if (f === 'c') Object.keys(cfg.rowColors || {}).forEach(k => { if (cfg.rowColors[k] === old) cfg.rowColors[k] = i.value; }); draw(); });
    $$('[data-cddel]').forEach(x => x.onclick = () => { if (confirm('ลบสีนี้? (จุดที่ใช้สีนี้จะกลับเป็นไม่กำหนดสี)')) { const defs = ownColors(), c = defs[+x.dataset.cddel].c; defs.splice(+x.dataset.cddel, 1); Object.keys(cfg.rowColors || {}).forEach(k => { if (cfg.rowColors[k] === c) delete cfg.rowColors[k]; }); draw(); } });
    $('#cdAdd').onclick = () => { ownColors().push({ c: '#1f4e9d', name: 'สีใหม่', desc: '' }); draw(); };
    $$('[data-rm]').forEach(i => i.onchange = () => { const [a, b, r, f] = i.dataset.rm.split('.'); const row = cfg.areas[a].sections[b].rows[r]; if (i.value) row[f] = i.value; else delete row[f]; });
    $$('[data-rmove]').forEach(x => x.onclick = async () => {
      const [a, b, r] = x.dataset.rmove.split('.').map(Number), sec = cfg.areas[a].sections[b], row = sec.rows[r];
      const defM = month;
      const res = await promptModal(`ย้ายจุด ${esc(row.code)}`, `<div class="small muted">ตำแหน่งเดิม: ${esc(row.loc)}</div>
        <div class="field" style="margin-top:8px"><label>ตำแหน่งใหม่</label><input id="mvLoc"></div>
        <div class="grid2"><div class="field"><label>รหัสใหม่ (ถ้าเปลี่ยน)</label><input id="mvCode" value="${esc(row.code)}"></div><div class="field"><label>เดือนที่ย้าย</label><input type="month" id="mvMonth" value="${defM}"></div></div>
        <div class="field"><label>สีของจุดใหม่</label><select id="mvColor">${[['', 'ไม่กำหนด'], ...colorDefs(cfg).map(y => [y.c, y.name])].map(([c, n]) => `<option value="${c}" ${((cfg.rowColors || {})[row.id] || '') === c ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        <label class="small"><input type="checkbox" id="mvMid" checked> ย้ายระหว่างเดือน — เดือนนั้นตำแหน่งเดิมเป็นรอบที่ 1 และตำแหน่งใหม่เป็นรอบที่ 2</label>`,
        () => ({ loc: $('#mvLoc').value.trim(), code: $('#mvCode').value.trim() || row.code, m: $('#mvMonth').value, color: $('#mvColor').value, mid: $('#mvMid').checked }), 'ย้ายจุด');
      if (!res) return;
      if (!res.loc || !res.m) { toast('กรุณาใส่ตำแหน่งใหม่และเดือนที่ย้าย', true); return; }
      const nr = { id: sec.id + '-m' + Date.now().toString(36), code: res.code, loc: res.loc, since: res.m };
      if (res.mid) { row.until = res.m; row.set = 1; nr.set = 2; } else { row.until = addMonth(res.m, -1); delete row.set; }
      cfg.rowColors = cfg.rowColors || {}; if (res.color) cfg.rowColors[nr.id] = res.color;
      sec.rows.splice(r + 1, 0, nr); stOpen.add(sec.id); draw(); toast('ย้ายจุดแล้ว — กด 💾 บันทึกการตั้งค่า');
    });
    $$('[data-rs]').forEach(i => i.onchange = () => { const [a, b, r] = i.dataset.rs.split('.'); const row = cfg.areas[a].sections[b].rows[r]; if (i.value) row.set = Number(i.value); else delete row.set; draw(); });
    $$('[data-ly]').forEach(i => i.oninput = i.onchange = () => { const [n, f] = i.dataset.ly.split('.'); cfg.layouts[n][f] = i.value; });
    $$('[data-lydel]').forEach(x => x.onclick = () => { if (confirm('ลบแผนผังนี้?')) { cfg.layouts.splice(+x.dataset.lydel, 1); draw(); } });
    $$('[data-lyimg]').forEach(i => i.onchange = async () => { try { cfg.layouts[+i.dataset.lyimg].src = await uploadImage(i.files[0], `${s.id}/layouts`); draw(); } catch (e) { toast(e.message, true); } });
    $('#lyAdd').onchange = async e => { try { const src = await uploadImage(e.target.files[0], `${s.id}/layouts`); cfg.layouts.push({ title: 'แผนผังใหม่', area: cfg.areas[0].id, src }); draw(); } catch (er) { toast(er.message, true); } };
  };
  draw();
}

/* ---------------- report view (both roles) ---------------- */
let CHARTS = [];
async function openView(id, fromEdit, doPrint) {
  if (!fromEdit || !S.report || S.report.id !== id) { app().innerHTML = '<div class="loading">กำลังโหลดรายงาน...</div>'; await loadReport(id); }
  else if (!S.quarter) S.year[S.report.month] = S.data;   // preview unsaved edits
  S.view = 'view'; location.hash = 'r=' + id;
  const r = S.report, adv = S.role === 'advance';
  const openClient = (r.notes || []).filter(n => !n.resolved).length;
  app().innerHTML = `<div class="wrap" style="max-width:none">
    <div class="actionbar noprint" style="max-width:1280px;margin:0 auto">
      ${adv ? (S.quarter ? `<button class="btn" id="vList">← รายการรายงาน</button><button class="btn" id="vQBack">✏️ กลับไปแก้ไข</button>` : `<button class="btn" id="vBack">← กลับไปแก้ไข</button>`) : (S.reports.length > 1 ? `<button class="btn" id="vList">← รายการรายงาน</button>` : '')}
      <b style="font-size:17px">${S.quarter ? 'รายงานประจำ' + repLabel(S.quarter.key) : 'รายงานประจำเดือน ' + monthLong(r.month)}</b> ${stBadge(r.status)}${S.quarter ? `<span class="small muted">รวมจาก ${S.quarter.months.map(monthLong).join(', ') || '-'}${S.quarter.months.length < 3 ? ' — ยังไม่ครบ 3 เดือน' : ''}</span>` : ''}<span style="flex:1"></span>
      ${adv ? `${S.quarter ? `${r.status && r.status !== 'draft' ? '<button class="btn" id="vUnsend">↩ ยกเลิกการส่ง</button>' : ''}<button class="btn" id="vSendQ">📤 ${r.status && r.status !== 'draft' ? 'ส่งให้ลูกค้าอีกครั้ง' : 'ส่งถึงลูกค้า'}</button>` : ''}<button class="btn pri" id="vPdf">📄 ส่งออก PDF</button>` : `<button class="btn" id="vNoteG">📝 โน้ตภาพรวม</button><button class="btn" id="vNotes">💬 โน้ตทั้งหมด (${(r.notes || []).length})</button>
        ${r.status === 'approved' ? `<span class="stamp">✓ ตรวจแล้ว ${thDate(r.approved_at)}</span>` : `<button class="btn pri" id="vApprove" ${openClient ? 'disabled title="ยังมีโน้ตที่รอแก้ไข"' : ''}>✓ ตรวจแล้ว ยืนยันรายงาน</button>`}`}</div>
    ${!adv ? `<div class="noprint" style="max-width:1280px;margin:0 auto 6px" ><div class="card small" style="margin:0;padding:10px 14px">คุณอยู่ในโหมด <b>ผู้ตรวจรายงาน</b> — ไม่สามารถแก้ไขตัวเลขในรายงานได้ หากพบจุดที่ต้องแก้ไข <b>คลิกขวาตรงจุดที่ต้องการแก้</b> แล้วพิมพ์สิ่งที่ต้องการให้แก้ (จะมีหมุด ! แสดงตำแหน่ง) ทีม Advance จะได้รับทันที
      ${openClient ? `<br><span style="color:#a35a00">มีโน้ตรอทีม Advance แก้ไข ${openClient} รายการ</span>` : ''}</div></div>` : ''}
    <div class="report" id="report"></div></div>`;
  if (adv) { if (S.quarter) { $('#vList').onclick = async () => { S.quarter = null; await loadList(); renderList(); }; $('#vSendQ').onclick = sendQuarter; if ($('#vUnsend')) $('#vUnsend').onclick = () => unsend(S.report.id, () => openView(S.report.id)); $('#vQBack').onclick = () => renderQEdit(); } else $('#vBack').onclick = () => { S.view = 'edit'; renderEdit(); }; $('#vPdf').onclick = printReport; }
  else {
    const vl = $('#vList'); if (vl) vl.onclick = async () => { S.quarter = null; await loadList(); renderList(); };
    $('#vNoteG').onclick = () => noteModal('general', 'ภาพรวมรายงาน');
    $('#vNotes').onclick = allNotesModal;
    const ap = $('#vApprove'); if (ap) ap.onclick = approve;
  }
  buildReport($('#report'));
  if (doPrint) setTimeout(printReport, 900);
}
/* ---------------- quarterly report (built from the monthly reports of that quarter) ---------------- */
async function pickQuarter() {
  const qs = []; S.reports.map(r => r.month).filter(m => !isQ(m)).forEach(m => { const fy0 = fyMonths(m)[0], qi = qOf(m), k = fy0 + '|' + qi; if (!qs.find(x => x.k === k)) qs.push({ k, fy0, qi }); });
  if (!qs.length) { toast('ยังไม่มีรายงานรายเดือน', true); return; }
  qs.sort((a, b) => b.k.localeCompare(a.k));
  const k = await promptModal('รายงานไตรมาส', `<div class="field"><label>เลือกไตรมาส</label><select id="pmQ">${qs.map(q => `<option value="${q.k}">ไตรมาส ${q.qi + 1} (${qRangeLong(q.fy0, q.qi)}) · ${fyLabel(q.fy0)}</option>`).join('')}</select></div>
    <div class="small muted">ระบบรวมข้อมูลจากรายงานรายเดือนของไตรมาสนั้นให้อัตโนมัติ (ร้อยละ = ผลรวมที่พบ × 100 ÷ ฐานคำนวณของแต่ละเดือนรวมกัน) ข้อเสนอแนะ/หมายเหตุใช้ของเดือนล่าสุดในไตรมาส</div>`, () => $('#pmQ').value, 'เปิดรายงาน');
  if (!k) return; const [fy0, qi] = k.split('|'); openQuarter(fy0, +qi);
}
// a quarterly report is a pr_reports row with month 'QYYYY-10-n'; its numbers are always rebuilt from the monthly reports
async function openQuarter(fy0, qi) {
  const k = qKey(fy0, qi); let rec = S.reports.find(r => r.month === k);
  if (!rec) { try { rec = await rpc('pr_save_report', { k: KEY, p_site: S.siteId, p_month: k, p_data: { q: { fy0, qi } }, p_send: false }); await loadList(); } catch (e) { toast(e.message, true); return; } }
  openQEdit(rec.id);
}
async function prepQuarter(rec) {
  const { fy0, qi } = qParse(rec.month), ms = qMonths(fy0, qi);
  S.year = await rpc('pr_year', { k: KEY, p_site: S.siteId, p_from: fyMonths(fy0)[0], p_to: ms[2] }) || {};
  const have = ms.filter(m => S.year[m]);
  // device lists / layouts come from the month a station moved (shows both sets with their dates), else the last month
  const moved = have.find(m => allSections(cfgFor(m)).some(({ sec }) => (sec.rows || []).some(rw => rw.since === m || rw.until === m || rw.set2At === m)));
  const lm = moved || have[have.length - 1] || ms[2], last = have[have.length - 1];
  const norm = x => { x = x || {}; x.sec = x.sec || {}; x.meta = x.meta || {}; x.photos = []; return x; };
  const data = norm(JSON.parse(JSON.stringify(S.year[lm] || {})));
  Object.assign(data.meta, (rec.data && rec.data.meta) || {});
  S.report = Object.assign({}, rec, { month: lm, data, notes: rec.notes || [] }); S.data = data; S.cfg = applyCalc((rec.data && rec.data.cfg) || cfgFor(lm), data);
  S.quarter = { fy0, qi, end: ms[2], months: have, key: rec.month, id: rec.id, baseCfg: cfgFor(lm), rec: Object.assign({}, rec.data || {}, { q: { fy0, qi } }), last: norm(S.year[last]), label: `ประจำไตรมาส ${qi + 1} ${qRange(fy0, qi)}` };
}
async function unsend(id, after) {
  if (!confirm('ยกเลิกการส่งรายงานนี้?\nรายงานจะกลับเป็น "ร่าง" ลูกค้าจะมองไม่เห็นจนกว่าจะส่งใหม่ (โน้ตเดิมยังอยู่ครบ และถ้าลูกค้ายืนยันแล้ว การยืนยันจะถูกล้าง)')) return;
  try { await rpc('pr_unsend', { k: KEY, p_report: id }); toast('ยกเลิกการส่งแล้ว — กลับเป็นร่าง'); await loadList(); after(); }
  catch (e) { toast(e.message, true); }
}
// quarterly report text editing (draft only): edit the notes/summaries in place on the report, saved as overrides on the quarter record
function qEditBind() {
  const els = () => [...document.querySelectorAll('#report [data-qf]')], tog = on => { $('#vQEdit').style.display = on ? 'none' : ''; $('#vQSave').style.display = $('#vQCancel').style.display = on ? '' : 'none'; $('#report').classList.toggle('qedit', on); };
  $('#vQEdit').onclick = () => { els().forEach(e => { e.contentEditable = 'true'; e.oninput = () => e.dataset.ch = '1'; }); tog(true); toast('คลิกที่ข้อความที่มีกรอบสีส้มเพื่อแก้ไข · ลบข้อความจนว่าง = กลับเป็นข้อความอัตโนมัติ'); };
  $('#vQCancel').onclick = () => openView(S.report.id);
  $('#vQSave').onclick = async () => { const rec = S.quarter.rec; rec.sec = rec.sec || {};
    els().filter(e => e.dataset.ch).forEach(e => { const [id, f] = e.dataset.qf.split('|'), v = e.innerText.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); rec.sec[id] = rec.sec[id] || {}; if (v) rec.sec[id][f] = v; else delete rec.sec[id][f]; });
    try { await rpc('pr_save_report', { k: KEY, p_site: S.siteId, p_month: S.quarter.key, p_data: rec, p_send: false }); toast('บันทึกข้อความแล้ว'); openView(S.report.id); }
    catch (e) { toast(e.message, true); } };
}
// ---------- quarterly entry page (same layout as the monthly one) ----------
const QF = { note: 'หมายเหตุใต้ตาราง', sum: 'สรุป "แสดงว่า" (หน้าสรุปผล)', remark: 'หมายเหตุ (หน้าสรุปผล)', analysis: 'วิเคราะห์ปัญหา', prevent: 'คำแนะนำการป้องกัน', fix: 'การแก้ไขโดย AGA',
  recAGA: 'การปรับปรุงแก้ไข/ข้อเสนอแนะ — โดย บริษัท แอ๊ดวานซ์ กรุ๊ป เอเซีย จำกัด', recClient: 'การปรับปรุงแก้ไข/ข้อเสนอแนะ — โดย ลูกค้า' };
function qRecData() { const r = S.quarter.rec, o = { q: r.q, meta: r.meta || {}, sec: r.sec || {} }; if (r.cfg) o.cfg = r.cfg; return o; }
function qsd(id) { const r = S.quarter.rec; r.sec = r.sec || {}; return r.sec[id] = r.sec[id] || {}; }
function qMark(on) { S.qdirty = on; const m = $('#dirtyMark'); if (m) m.textContent = on ? '● ยังไม่ได้บันทึก' : ''; }
// automatic texts = what the report shows with the typed texts taken out (numbers typed here still count)
function qDefaults() {
  const r = S.quarter.rec, keep = r.sec; r.sec = {}; Object.entries(keep || {}).forEach(([k, x]) => { if (x && x.v) r.sec[k] = { v: x.v }; });
  const div = document.createElement('div'); div.style.display = 'none'; document.body.appendChild(div); S.noCharts = true;
  try { buildReport(div); } finally { S.noCharts = false; r.sec = keep; }
  const out = {}; div.querySelectorAll('[data-qf]').forEach(e => { if (!(e.dataset.qf in out)) out[e.dataset.qf] = e.innerText.trim(); }); div.remove(); return out;
}
async function openQEdit(id) {
  app().innerHTML = '<div class="loading">กำลังโหลด...</div>';
  await loadReport(id); S.view = 'edit'; location.hash = 'r=' + id; S.qdirty = false;
  S.secId = S.secId && findSec(S.cfg, S.secId) ? S.secId : 'meta'; renderQEdit();
}
function renderQEdit() {
  const r = S.report, cfg = S.cfg, Q = S.quarter, sent = r.status && r.status !== 'draft';
  const openN = (r.notes || []).filter(x => !x.resolved).length;
  const navSecs = (cfg.areas || []).map(a => `<div class="ar">${esc(a.name)}</div>` + a.sections.map(x => `<a data-nav="${x.id}" class="${S.secId === x.id ? 'on' : ''}">${esc(x.title)}${Object.keys(qsd(x.id)).length ? ' <span class="badge st-draft">แก้</span>' : ''}</a>`).join('')).join('');
  app().innerHTML = `<div class="wrap">
   <div class="actionbar"><button class="btn" id="eBack">← รายการ</button>
     <b style="font-size:17px">${esc(siteObj().id === 'pel' ? 'PEL' : 'มูลนิธิทันตนวัตกรรมฯ')} · ${esc(repLabel(Q.key))}</b> ${stBadge(r.status)}
     <span class="sp" style="flex:1"></span><span class="small muted" id="dirtyMark"></span>
     <button class="btn" id="eCfg" title="ตั้งค่าจุดติดตั้ง/แผนผัง เฉพาะรายงานไตรมาสนี้">⚙️ ตั้งค่าไตรมาสนี้${Q.rec.cfg ? ' ✓' : ''}</button><button class="btn" id="ePreview">👁 ดูตัวอย่าง</button><button class="btn" id="eSave">💾 บันทึกร่าง</button>
     <button class="btn" id="ePdf">📄 ส่งออก PDF</button>${sent ? '<button class="btn" id="eUnsend">↩ ยกเลิกการส่ง</button>' : ''}<button class="btn pri" id="eSend">📤 ${sent ? 'ส่งให้ลูกค้าอีกครั้ง' : 'ส่งถึงลูกค้า'}</button></div>
   ${sent ? '<div class="card small" style="background:#fff7e6">รายงานนี้ส่งถึงลูกค้าแล้ว — แก้ไขแล้วกด 💾 บันทึกร่าง ลูกค้าจะเห็นทันที หรือกด ↩ ยกเลิกการส่ง ก่อนแก้</div>' : ''}
   <div class="ed"><div class="nav"><a data-nav="meta" class="${S.secId === 'meta' ? 'on' : ''}">📋 ข้อมูลทั่วไป</a>${navSecs}</div>
   <div id="edMain"></div>
   <div class="side"><div class="card"><h3>💬 โน้ตจากลูกค้า ${openN ? `<span class="badge st-revise">ค้าง ${openN}</span>` : ''}</h3><div id="noteList"></div></div></div></div></div>`;
  const leave = () => !S.qdirty || confirm('ยังไม่ได้บันทึก ต้องการออกหรือไม่?');
  $('#eBack').onclick = async () => { if (!leave()) return; S.quarter = null; await loadList(); renderList(); };
  $('#eSave').onclick = () => qSave();
  $('#eCfg').onclick = () => { if (S.qdirty) { toast('กรุณากด 💾 บันทึกร่าง ก่อนเข้าตั้งค่า', true); return; } renderSettings(r.month, Q.id, Q.key); };
  $('#eSend').onclick = async () => { if (await qSave(true)) sendQuarter(); };
  if ($('#eUnsend')) $('#eUnsend').onclick = () => unsend(r.id, () => openQEdit(r.id));
  $('#ePreview').onclick = () => openView(r.id, true);
  $('#ePdf').onclick = () => openView(r.id, true, true);
  $$('[data-nav]').forEach(a => a.onclick = () => { S.secId = a.dataset.nav; renderQEdit(); });
  try { renderNotesSide(); } catch (e) {}
  renderQSec(); qMark(S.qdirty);
}
function renderQSec() {
  const m = $('#edMain'), cfg = S.cfg, Q = S.quarter, rec = Q.rec, ms = qMonths(Q.fy0, Q.qi);
  if (S.secId === 'meta') { rec.meta = rec.meta || {}; const md = S.data.meta;
    m.innerHTML = `<div class="card"><h2>ข้อมูลทั่วไปของรายงานไตรมาส</h2>
      <div class="grid2"><div class="field"><label>เลขที่สัญญา</label><input data-meta="contract" value="${esc(md.contract || cfg.contract || '')}"></div>
      <div class="field"><label>ประจำ</label><input value="${esc(repLabel(Q.key))}" disabled></div>
      <div class="field"><label>ผู้จัดทำรายงาน</label><input data-meta="preparedBy" value="${esc(md.preparedBy || cfg.preparedBy || '')}"></div>
      <div class="field"><label>ตำแหน่ง</label><input data-meta="preparedRole" value="${esc(md.preparedRole || cfg.preparedRole || '')}"></div>
      <div class="field"><label>ผู้อนุมัติ</label><input data-meta="approver" value="${esc(md.approver || cfg.approver || '')}"></div></div>
      <p class="small muted">ตัวเลขดึงจากรายงานรายเดือน: ${ms.map(x => (S.year[x] ? '✓ ' : '✗ ') + monthLong(x)).join(' · ')} — ถ้าตัวเลขเดือนไหนผิด แก้ที่รายงานเดือนนั้น หรือพิมพ์ทับเฉพาะในไตรมาสนี้ได้ที่หน้าของแต่ละรายการ</p></div>`;
    $$('[data-meta]', m).forEach(i => i.oninput = () => { rec.meta[i.dataset.meta] = i.value; S.data.meta[i.dataset.meta] = i.value; qMark(true); });
    return; }
  const sec = findSec(cfg, S.secId), t = TYPES[sec.type], d = qsd(sec.id), ilt = sec.type === 'ilt';
  const rows = qOrder(secRows(cfg, sec, 'fy')), mc = ms.map(x => monthCalc(sec.id, x)), cell = (c, rw) => { if (!c) return null; const p = c.per.find(q => q.row.id === rw.id); return p ? (ilt ? p.total : p.n) : 0; };
  const keep = d.v; delete d.v; const auto = qAgg(sec.id, Q.qi); if (keep) d.v = keep; const ov = d.v || {};
  const tagOf = rw => qTag(rw) ? ` <span class="red">${esc(qTag(rw))}</span>` : '';
  let table;
  if (!auto.has) table = '<p class="muted">ยังไม่มีรายงานรายเดือนในไตรมาสนี้</p>';
  else if (ilt) table = `<div style="overflow:auto"><table class="inp"><thead><tr><th>No.</th><th>พื้นที่ทำบริการ</th>${ms.map(x => `<th>${monthShort(x)}<br><span class="small">รวม</span></th>`).join('')}${INSECTS.map(x => `<th style="min-width:58px">${x}<br><span class="small">ไตรมาส</span></th>`).join('')}</tr></thead><tbody>
      ${rows.map(rw => { const a = auto.row[rw.id] || INSECTS.map(() => 0), o = ov[rw.id]; return `<tr><td class="code">${esc(rw.code)}</td><td class="loc small">${locRich(rw)}${tagOf(rw)}</td>${mc.map(c => `<td class="prev">${cell(c, rw) ?? '-'}</td>`).join('')}
        ${INSECTS.map((_, j) => `<td><input type="number" min="0" step="1" data-qi="${rw.id}" data-j="${j}" value="${o ? (o[j] ?? '') : ''}" placeholder="${a[j] || 0}"></td>`).join('')}</tr>`; }).join('')}</tbody></table></div>`;
  else table = `<table class="inp"><thead><tr><th>รหัส</th><th>ตำแหน่งติดตั้ง</th>${ms.map(x => `<th>${monthShort(x)}</th>`).join('')}<th>รวมไตรมาส<br><span class="small">(คำนวณ)</span></th><th>แก้เป็น<br><span class="small">(ว่าง = ใช้ค่าคำนวณ)</span></th></tr></thead><tbody>
      ${rows.map(rw => `<tr><td class="code">${esc(rw.code)}</td><td class="loc">${locRich(rw)}${tagOf(rw)}</td>${mc.map(c => `<td class="prev">${cell(c, rw) ?? '-'}</td>`).join('')}<td class="prev"><b>${auto.row[rw.id] || 0}</b></td>
        <td style="text-align:center"><input type="number" min="0" step="1" data-qv="${rw.id}" value="${ov[rw.id] ?? ''}" placeholder="${auto.row[rw.id] || 0}"></td></tr>`).join('')}</tbody></table>`;
  const defs = qDefaults(), fields = Object.keys(QF).filter(f => (sec.id + '|' + f) in defs);
  m.innerHTML = `<div class="card"><h2>${esc(sec.title)} <span class="small muted">${esc(((allSections(cfg).find(x => x.sec.id === sec.id) || {}).area || {}).name || '')}</span></h2>
      <p class="small muted">ตัวเลขแต่ละเดือนมาจากรายงานรายเดือน · ช่องสีขาวใช้พิมพ์ทับเฉพาะรายงานไตรมาสนี้ (เว้นว่าง = ใช้ค่าที่คำนวณ)</p>${table}</div>
    <div class="card"><h3>ข้อความในรายงาน</h3>${fields.map(f => `<div class="field"><label>${QF[f]} <button class="btn sm" type="button" data-qreset="${f}">↺ ข้อความอัตโนมัติ</button></label><textarea data-qt="${f}" spellcheck="true" lang="th" rows="3">${esc(d[f] != null && String(d[f]).trim() !== '' ? d[f] : defs[sec.id + '|' + f])}</textarea></div>`).join('') || '<p class="muted small">ส่วนนี้ไม่มีข้อความให้แก้</p>'}</div>`;
  $$('[data-qv]', m).forEach(i => i.oninput = () => { d.v = d.v || {}; if (i.value === '') delete d.v[i.dataset.qv]; else d.v[i.dataset.qv] = +i.value; if (!Object.keys(d.v).length) delete d.v; qMark(true); });
  $$('[data-qi]', m).forEach(i => i.oninput = () => { d.v = d.v || {}; const k = i.dataset.qi, a = auto.row[k] || INSECTS.map(() => 0);
    const cur = d.v[k] || a.slice(); cur[+i.dataset.j] = i.value === '' ? a[+i.dataset.j] : +i.value; d.v[k] = cur;
    if (!$$(`[data-qi="${k}"]`, m).some(x => x.value !== '')) delete d.v[k]; if (!Object.keys(d.v).length) delete d.v; qMark(true); });
  $$('[data-qt]', m).forEach(i => i.oninput = () => { d[i.dataset.qt] = i.value; qMark(true); });
  $$('[data-qreset]', m).forEach(b => b.onclick = () => { delete d[b.dataset.qreset]; qMark(true); renderQSec(); });
  $$('textarea', m).forEach(autoGrow);
}
async function qSave(quiet) {
  try { await rpc('pr_save_report', { k: KEY, p_site: S.siteId, p_month: S.quarter.key, p_data: qRecData(), p_send: false }); qMark(false); if (!quiet) toast('บันทึกร่างแล้ว ✓'); return true; }
  catch (e) { toast('บันทึกไม่สำเร็จ: ' + e.message, true); return false; }
}
async function sendQuarter() {
  if (!confirm('ส่งรายงานไตรมาสนี้ให้ลูกค้าตรวจ?')) return;
  try { await rpc('pr_save_report', { k: KEY, p_site: S.siteId, p_month: S.quarter.key, p_data: qRecData(), p_send: true }); toast('ส่งรายงานไตรมาสถึงลูกค้าแล้ว'); await loadList(); openView(S.report.id); }
  catch (e) { toast(e.message, true); }
}
async function waitImages(root) {
  // wait until every layout/photo image is fully loaded + decoded, so the PDF never gets blank layout pages
  const imgs = $$('img', root || document);
  imgs.forEach(i => { i.loading = 'eager'; });
  const one = i => new Promise(res => { const done = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(res);
    if (i.complete && i.naturalWidth) return done(); i.addEventListener('load', done, { once: true }); i.addEventListener('error', res, { once: true }); });
  await Promise.race([Promise.all(imgs.map(one)), new Promise(r => setTimeout(r, 20000))]);
  return imgs.filter(i => !i.naturalWidth).length;
}
async function printReport() {
  const bt = $('#vPdf'), bt0 = bt && bt.innerHTML; if (bt) { bt.disabled = true; bt.innerHTML = '⏳ กำลังโหลดรูปแผนผัง…'; }
  const bad = await waitImages($('#report')); await new Promise(r => setTimeout(r, 300));
  if (bt) { bt.disabled = false; bt.innerHTML = bt0; }
  if (bad) toast(`มีรูป ${bad} รูปโหลดไม่สำเร็จ — ลองกด Ctrl+F5 แล้วส่งออกอีกครั้ง`);
  const old = document.title; const s = siteObj();
  document.title = `รายงานกำจัดสัตว์พาหะ_${s.id === 'pel' ? 'PEL' : 'มูลนิธิทันตนวัตกรรม'}_${S.quarter ? 'ไตรมาส' + (S.quarter.qi + 1) + '_' + qRange(S.quarter.fy0, S.quarter.qi).replace(/ /g, '') : monthLong(S.report.month).replace(' ', '_')}`;
  window.print(); setTimeout(() => document.title = old, 1000);
}
async function approve() {
  const nm = await promptModal('ยืนยันการตรวจรายงาน', `<p>ยืนยันว่าได้ตรวจรายงาน<b>${S.quarter ? 'ประจำ' + repLabel(S.quarter.key) : 'ประจำเดือน ' + monthLong(S.report.month)}</b> แล้ว และไม่มีจุดที่ต้องแก้ไข</p>
    <div class="field"><label>ชื่อผู้ตรวจ</label><input id="pmName" value="${esc(localStorage.getItem('pr_author') || '')}"></div>`, () => $('#pmName').value, '✓ ยืนยัน');
  if (nm === null) return;
  localStorage.setItem('pr_author', nm);
  try { await rpc('pr_approve', { k: KEY, p_report: S.report.id, p_name: nm }); toast('ยืนยันการตรวจรายงานแล้ว ขอบคุณครับ'); await loadList(); openView(S.report.id); }
  catch (e) { toast(e.message, true); }
}
async function deleteNote(id) {
  if (!confirm('ลบโน้ตนี้?')) return false;
  try { await rpc('pr_delete_note', { k: KEY, p_note: id }); } catch (e) { toast(e.message, true); return false; }
  S.report.notes = S.report.notes.filter(n => n.id !== id);
  if (S.report.status === 'revise' && !S.report.notes.some(n => !n.resolved && n.author_role === 'client')) S.report.status = 'sent';
  toast('ลบโน้ตแล้ว'); return true;
}
const canDel = n => S.role === 'advance' || n.author_role === 'client';
function noteModal(sec, label) {
  const notes = (S.report.notes || []).filter(n => (n.section || 'general') === sec);
  const where = sec.includes('|') ? `<div class="small muted">ตำแหน่ง: หน้า ${sec.split('|')[1]}</div>` : '';
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal"><h3>📝 โน้ตแก้ไข</h3><div class="small"><b>${esc(label)}</b></div>${where}
    ${notes.map(n => `<div class="note-item ${n.resolved ? 'done' : 'open'}"><div>${nl(n.body)}</div><div class="meta">${esc(n.author || (n.author_role === 'client' ? 'ลูกค้า' : 'Advance'))} · ${thDate(n.created_at)} · ${n.resolved ? '✓ แก้ไขแล้ว' : '⏳ รอแก้ไข'}</div>${n.reply ? `<div class="reply">↳ Advance: ${nl(n.reply)}</div>` : ''}${canDel(n) ? `<div style="text-align:right"><button class="btn sm danger" data-delnote="${n.id}">🗑 ลบโน้ต</button></div>` : ''}</div>`).join('') || '<div class="muted small">ยังไม่มีโน้ตในส่วนนี้</div>'}
    <div class="field" style="margin-top:12px"><label>สิ่งที่ต้องการให้แก้ไข</label><textarea id="nmBody" lang="th" spellcheck="true" rows="4" placeholder="เช่น จุด 3H ตำแหน่งไม่ถูกต้อง / ตัวเลขเดือนนี้ไม่ตรงกับที่ตรวจพบ"></textarea></div>
    <div class="field"><label>ชื่อผู้ตรวจ</label><input id="nmAuthor" value="${esc(localStorage.getItem('pr_author') || '')}"></div>
    <div class="row" style="justify-content:flex-end"><button class="btn" data-x>ปิด</button><button class="btn pri" data-ok>ส่งโน้ต</button></div></div>`;
  document.body.appendChild(bg);
  bg.querySelector('[data-x]').onclick = () => bg.remove();
  bg.querySelectorAll('[data-delnote]').forEach(b => b.onclick = async () => { if (await deleteNote(b.dataset.delnote)) { bg.remove(); openView(S.report.id, true); } });
  bg.querySelector('[data-ok]').onclick = async () => {
    const body = $('#nmBody', bg).value.trim(), author = $('#nmAuthor', bg).value.trim();
    if (!body) { toast('กรุณาพิมพ์ข้อความ', true); return; }
    localStorage.setItem('pr_author', author);
    try { const n = await rpc('pr_add_note', { k: KEY, p_report: S.report.id, p_section: sec, p_label: label, p_body: body, p_author: author }); S.report.notes.push(n); if (S.role === 'client') S.report.status = 'revise'; bg.remove(); toast('ส่งโน้ตถึงทีม Advance แล้ว'); openView(S.report.id, true); }
    catch (e) { toast(e.message, true); }
  };
  setTimeout(() => $('#nmBody', bg).focus(), 50);
}
function allNotesModal() {
  const notes = S.report.notes || [];
  promptModal('💬 โน้ตทั้งหมดของรายงานนี้', notes.map(n => `<div class="note-item ${n.resolved ? 'done' : 'open'}"><div class="sec">${esc(n.section_label || 'ภาพรวม')}</div><div>${nl(n.body)}</div>
    <div class="meta">${esc(n.author || '')} · ${thDate(n.created_at)} · ${n.resolved ? '✓ แก้ไขแล้ว' : '⏳ รอแก้ไข'}</div>${n.reply ? `<div class="reply">↳ Advance: ${nl(n.reply)}</div>` : ''}</div>`).join('') || '<div class="muted">ยังไม่มีโน้ต</div>', () => true, 'ปิด');
}

/* ---- report building ---- */
function pageHead(title, sub) {
  const s = siteObj(), cfg = S.cfg;
  return `<div class="ph"><img src="logo.png"><div class="t"><div class="c">บริษัท แอ๊ดวานซ์ กรุ๊ป เอเซีย จำกัด Advance Group Asia Co.,Ltd.</div><div class="c">${esc(cfg.name || s.name)}</div>
    ${title ? `<div class="h">${esc(title)}</div>` : ''}${sub ? `<div class="h">บริเวณ${esc(sub)}</div>` : ''}<div class="m">${S.quarter ? S.quarter.label : 'ประจำเดือน ' + monthLong(S.report.month)}</div></div><img src="client-logo.png" alt=""></div>`;
}
let PAGE_NO = 0;
const noteBase = n => String(n.section || 'general').split('|')[0];
function page(inner, opts = {}) {
  PAGE_NO++;
  const notes = (S.report.notes || []).filter(n => { const p = String(n.section || '').split('|'); return p.length > 1 ? +p[1] === PAGE_NO && p[0] === opts.sec : p[0] === opts.sec; });
  const open = notes.filter(n => !n.resolved).length;
  const pins = notes.map(n => { const p = String(n.section).split('|'); const x = p[2] ?? 96, y = p[3] ?? 2;
    return `<span class="pin noprint ${n.resolved ? 'done' : ''}" style="left:${x}%;top:${y}%" data-pin="${n.id}" title="${esc(n.body)}">${n.resolved ? '✓' : '!'}</span>`; }).join('');
  return `<div class="page ${opts.cls || ''} ${open ? 'has-open-note' : ''}" data-sec="${opts.sec || ''}" data-label="${esc(opts.label || '')}" data-pg="${PAGE_NO}">${pins}${inner}</div>`;
}
function buildReport(el) {
  CHARTS.forEach(c => c.destroy()); CHARTS = []; PAGE_NO = 0;
  const cfg = S.cfg, r = S.report, d = S.data, md = d.meta || {}, s = siteObj();
  const months = fyMonths(r.month), year = {}; Object.keys(S.year || {}).filter(m => m <= (S.quarter ? S.quarter.end : r.month)).forEach(m => { year[m] = S.year[m]; }); if (!S.quarter) year[r.month] = d;
  const charts = [];
  let html = '';
  // cover
  const isPel = s.id === 'pel';
  html += page(`<div class="cover"><div class="bar"></div><div class="logos"><img class="logo" src="logo.png"><img class="logo" src="client-logo.png"></div><div class="big">รายงานปฏิบัติงานกำจัดสัตว์พาหะ</div>
     <div class="ct">เลขที่สัญญา ${esc(md.contract || cfg.contract || '')}</div>${S.quarter ? `<div class="ln">ประจำไตรมาสที่ ${S.quarter.qi + 1}</div><div class="ln">${qRangeLong(S.quarter.fy0, S.quarter.qi)}</div>` : `<div class="ln">ประจำเดือน ${monthLong(r.month)}</div>`}<div class="ln">เสนอ</div>
     <div class="ln"><b>${esc(cfg.name)}</b></div>${isPel ? `<div class="ln">บริเวณ${esc(cfg.areas[0].name)}</div>` : ''}
     <div class="ln" style="margin-top:10px">จัดทำโดย</div><div class="ln"><b>${esc(md.preparedBy || cfg.preparedBy || '')}</b></div><div class="ln">${esc(md.preparedRole || cfg.preparedRole || '')}</div>
     ${r.status === 'approved' && !cfg.noStamp ? `<div style="margin-top:8px"><span class="stamp">✓ ลูกค้าตรวจแล้ว ${thDate(r.approved_at)}${r.approved_by ? ' — ' + esc(r.approved_by) : ''}</span></div>` : ''}
     <img class="wave" src="wave.png" alt=""></div>`, { sec: 'cover', label: 'หน้าปก', cls: 'portrait' });
  // ---- page renderers (orientation P = portrait, default landscape) ----
  const S2 = id => findSec(cfg, id), A2 = sec => cfg.areas.find(a => a.sections.includes(sec));
  const lblOf = sec => `${sec.title} — ${A2(sec).name}`;
  const locHtml = sec => rw => locRich(rw) + (tagFor(rw.tag) ? ` <span class="red">${esc(tagFor(rw.tag))}</span>` : '');
  const rowSt = rw => (cfg.rowColors || {})[rw.id] ? `style="color:${cfg.rowColors[rw.id]}"` : '';   // purple/pink/green per original report
  const countData = sec => {
    const c = calc(cfg, sec, d), rows = secRows(cfg, sec, 'fy'), sv = m => secVals(cfg, sec, year[m] || {});
    const tdata = rows.map(rw => { const vals = months.map(m => { const v = sv(m)[rw.id]; return v === undefined || v === null || v === '' ? null : Number(v); }); return { rw, vals, tot: sum(vals) }; });
    const monthHas = months.map(m => year[m] && Object.keys(sv(m)).length > 0);
    const mt = months.map((m, i) => monthHas[i] ? sum(tdata.map(x => x.vals[i])) : null);
    const mh = months.map((m, i) => monthHas[i] ? new Set(tdata.filter(x => x.vals[i] > 0).map(x => x.rw.code)).size : null);
    const bait = sec.type === 'bait', nHas = monthHas.filter(Boolean).length || 1, grand = sum(mt.filter(v => v !== null));
    const mp = mt.map(v => v === null ? null : v / c.denom * 100);
    const overall = grand / (c.denom * nHas) * 100;
    return { c, rows, tdata, mt, mh, mp, nHas, grand, overall, bait };
  };
  const cNote = (sec, key) => { const v = cfg.chartNotes && ((d.sec || {})[sec.id] || {})[key]; return v && String(v).trim() ? `<div class="rnote"><b>หมายเหตุ :</b> ${colorize(cfg, sec, d, nl(v))}</div>` : ''; };
  const chartBox = (sec, k) => {
    const t = TYPES[sec.type], cid = 'ch_' + sec.id + '_' + PAGE_NO;
    charts.push({ id: cid, type: 'line', labels: months.map(monthShort), sets: [{ label: 'Total', data: k.mp, color: '#1f4e9d' }], max: 100, w: 1000, h: 230 });
    return `<div class="chartbox"><div class="ct">${esc(t.chart)}</div><canvas id="${cid}"></canvas><table class="rt" style="margin-top:4px"><tr><th class="mo"></th>${months.map(m => `<th class="mo">${monthShort(m)}</th>`).join('')}</tr><tr><td><b>Total</b></td>${k.mp.map(v => `<td>${v === null ? '' : fmt2(v)}</td>`).join('')}</tr></table>${cNote(sec, 'chartNote')}</div>`;
  };
  const P = {
    area: a => html += page(`<div style="text-align:center;padding-top:80mm"><div style="font-size:30px;font-weight:700">รายงานปฏิบัติงานกำจัดสัตว์พาหะ</div><div style="font-size:30px;font-weight:700;margin:6mm 0">${esc(cfg.name)}</div><div style="font-size:30px;font-weight:700">${esc(cfg.areas.find(x => x.id === a).name)}</div></div>`, { sec: 'area_' + a, label: 'หน้าพื้นที่', cls: 'P' }),
    dev: (ids, set, areaId) => {
      const secs = ids.map(S2), area = (areaId && cfg.areas.find(a => a.id === areaId)) || A2(secs[0]), m = r.month, dates = roundDates(md);
      // split pages only in a month where a station moved; otherwise round 1 page is skipped and round 2 is the normal list
      const moving = secs.some(sec => (sec.rows || []).some(rw => effSet(rw, m)));
      if (set && !moving) { if (set === 1) return; set = 0; }
      const rowsOf = sec => { const rows = secRows(cfg, sec, m, true); return set ? rows.filter(rw => !effSet(rw, m) || effSet(rw, m) === set).sort((x, y) => ((x.o || [])[set - 1] ?? 999) - ((y.o || [])[set - 1] ?? 999)) : rows; };
      const used = [...new Set(secs.flatMap(sec => rowsOf(sec).map(rw => (cfg.rowColors || {})[rw.id]).filter(Boolean)))];
      const note = set === 1 && dates[0] ? esc((cfg.devNote1 || 'หมายเหตุ : พื้นที่สำหรับเก็บผลวันที่ {d}').replace('{d}', dates[0])) : set === 2 && dates[1] ? `* พื้นที่ปัจจุบัน เก็บผลตั้งแต่ ${esc(dates[1])} เป็นต้นไป` : '';
      html += page(pageHead('', secs[0].type === 'bait' && set ? null : area.name, true) + secs.map(sec => { const rows = rowsOf(sec), nums = rows.map(rw => parseInt(rw.code)).filter(n => !isNaN(n)), L = (rows[0]?.code || '').replace(/\d+/, '');
        return `<div style="font-weight:700;margin:8px 0 2px">${esc(sec.title.replace(/\s*\([A-Z]\)$/, ''))}</div><table class="rt dev"><thead><tr><th style="width:44px">ลำดับ</th><th style="width:80px">รหัสอุปกรณ์</th><th style="width:110px">ประเภทอุปกรณ์</th><th>ตำแหน่งติดตั้งอุปกรณ์</th></tr></thead><tbody>
        ${rows.map((rw, i) => `<tr ${rowSt(rw)}><td>${i + 1}</td><td>${esc(rw.code)}</td><td>${esc(TYPES[sec.type].name)}</td><td class="l">${locRich(rw)}</td></tr>`).join('')}</tbody></table>`; }).join('')
        + colorLegend(cfg, used) + (note ? `<div class="rnote" style="color:#ff0000;font-weight:700;margin-top:6px">${note}</div>` : ''),
        { sec: 'dev_' + ids.join('_') + (set ? '_' + set : ''), label: 'รายการอุปกรณ์ ' + secs.map(x => x.title).join(', '), cls: 'P' });
    },
    lay: (areaId, kind, round) => {
      const a = cfg.areas.find(x => x.id === areaId); if (!a) return;
      const moving = a.sections.some(sec => (srcSec(cfg, sec).rows || []).some(rw => effSet(rw, r.month)));
      if (round === 1 && !moving) return;
      const d0 = roundDates(md)[0] || '\u0000', isBait = l => /เหยื่อพิษ/.test(l.title || '');
      (cfg.layouts || []).forEach((l, i) => { if (l.area !== areaId || (kind === 'bait') !== isBait(l)) return;
        if (moving && ((round === 1) !== String(l.title || '').includes(d0))) return; P.layout(i); });
    },
    layout: i => { const l = (cfg.layouts || [])[i]; if (!l || (l.month && l.month !== r.month)) return; const an = (cfg.areas.find(a => a.id === l.area) || {}).name || '';
      if (cfg.layoutBare) { const d2 = S.quarter && !/เดิม/.test(l.title || '') && roundDates(md)[1];
        const img = `<img class="layout-img" src="${esc(l.src)}" loading="eager" style="max-height:186mm;border:0;display:block;margin:0 auto">`;
        // quarterly report: the current layout says from when it applies (the old one already says "Layout เดิม เก็บผลวันที่ …" in its picture)
        html += page(d2 ? `<div style="position:relative;width:fit-content;margin:0 auto">${img}<div style="position:absolute;left:2.4%;top:82.5%;color:#ff0000;font-size:9.5px;font-family:'TH Sarabun New',Sarabun,serif">* Layout ปัจจุบัน เก็บผลตั้งแต่วันที่ ${esc(d2)} เป็นต้นไป</div></div>` : img, { sec: 'layout_' + i, label: 'แผนผัง: ' + stripTags(l.title) }); return; }
      html += page(pageHead(qLayTitle(stripTags(l.title), md), an, true) + `<img class="layout-img" src="${esc(l.src)}" loading="eager" style="max-height:148mm">
      <div class="small" style="margin-top:4px">ผู้จัดทำ (Organizer): ${esc(md.preparedBy || cfg.preparedBy || '')} · ผู้อนุมัติ (Approver): ${esc(md.approver || cfg.approver || '')} · ลูกค้า (Customer): ${r.approved_by ? esc(r.approved_by) : '................................'}</div>`, { sec: 'layout_' + i, label: 'แผนผัง: ' + l.title }); },
    table: (id, withChart) => {
      const sec = S2(id), t = TYPES[sec.type], k = countData(sec), area = A2(sec), ci = months.indexOf(r.month);
      const head = `<table class="rt"><thead><tr><th rowspan="2" style="width:48px">หมายเลข<br>สถานี</th><th rowspan="2">พื้นที่</th><th colspan="12" class="mo">${fyLabel(r.month)}</th><th rowspan="2">รวม</th></tr><tr>${months.map(m => `<th class="mo">${TH_MS[ym(m).m - 1]}</th>`).join('')}</tr></thead><tbody>`;
      const rowHtml = x => `<tr ${rowSt(x.rw)}><td><b>${esc(x.rw.code)}</b></td><td class="l">${locHtml(sec)(x.rw)}</td>${x.vals.map((v, i) => `<td class="${i === ci ? 'cur' : ''}">${v ?? ''}</td>`).join('')}<td>${x.tot}</td></tr>`;
      const foot = `<tr class="tot"><td colspan="2">${esc(t.totalLabel)}</td>${k.mt.map(v => `<td>${v ?? ''}</td>`).join('')}<td>${k.grand}</td></tr>
        ${k.bait ? `<tr class="tot"><td colspan="2">จำนวนสถานีที่ถูกกัดแทะ (จาก ${sec.stations} สถานี)</td>${k.mh.map(v => `<td>${v ?? ''}</td>`).join('')}<td></td></tr>` : ''}
        <tr class="pct"><td colspan="2">คิดเป็นร้อยละ (${esc(t.of)})</td>${k.mp.map(v => `<td>${v === null ? '' : fmt2(v)}</td>`).join('')}<td>${fmt2(k.overall)}</td></tr></tbody></table>`;
      const tn = ((d.sec || {})[sec.id] || {}).tableNote, note = `<div class="rnote"><b>หมายเหตุ :</b> ${colorize(cfg, sec, d, nl(tn && String(tn).trim() ? tn : autoTableNote(cfg, sec, d)))}</div>`;
      const PER = 20, chunks = []; for (let i = 0; i < k.tdata.length; i += PER) chunks.push(k.tdata.slice(i, i + PER));
      chunks.forEach((ch, i) => { const last = i === chunks.length - 1;
        html += page((i ? '' : pageHead(sec.report || t.report, area.name)) + head + ch.map(rowHtml).join('') + (last ? foot + note + (withChart && k.tdata.length <= 12 ? chartBox(sec, k) : '') : '</tbody></table>'), { sec: sec.id, label: lblOf(sec) }); });
    },
    chart: id => { const sec = S2(id), k = countData(sec);
      html += page(pageHead('กราฟสรุป' + TYPES[sec.type].name + ' — ' + sec.title, A2(sec).name) + chartBox(sec, k), { sec: sec.id, label: lblOf(sec) }); },
    summary: ids => { const secs = ids.map(S2), area = A2(secs[0]);
      html += page(pageHead('', null, true) + summaryBlock(secs, d, area), { sec: 'sum_' + ids.join('_'), label: 'สรุปผล ' + secs.map(x => x.title).join(', '), cls: 'P' }); },
    iltTable: (id, o, from, n) => { const sec = S2(id), c = calc(cfg, sec, d), v = secVals(cfg, sec, d), area = A2(sec);
      const tbl = `<table class="rt"><thead><tr><th>No.</th><th>พื้นที่ทำบริการ</th>${INSECTS.map(x => `<th>${x}</th>`).join('')}<th>รวมจำนวน<br>แมลง(ตัว)</th><th>ทำความ<br>สะอาด</th><th>ตรวจเช็ค<br>หลอดไฟ</th><th>เปลี่ยน<br>แผ่นกาว</th></tr></thead><tbody>
        ${c.per.map(p => { const x = v[p.row.id] || {}; return `<tr ${rowSt(p.row)}><td><b>${esc(p.row.code)}</b></td><td class="l">${locHtml(sec)(p.row)}</td>${INSECTS.map((_, i) => `<td>${p.c[i] ?? 0}</td>`).join('')}<td><b>${p.total}</b></td>
          <td>${x.clean ? '✓' : ''}</td><td>${x.bulb ? '✓' : ''}</td><td>${x.glue ? '✓' : ''}</td></tr>`; }).join('')}
        <tr class="tot"><td colspan="2">รวม</td>${c.cat.map(n2 => `<td>${n2}</td>`).join('')}<td>${c.total}</td><td colspan="3"></td></tr>
        <tr class="pct"><td colspan="11">คิดเป็นร้อยละ (ของการติดทั้งหมด)</td><td>${fmt2(c.pct)}</td><td colspan="3"></td></tr></tbody></table>`;
      html += page(pageHead(TYPES.ilt.name + 'บริเวณ' + area.name, null) + tbl + `<div class="rnote"><b>หมายเหตุ :</b> ${nl(iltTableNote(cfg, sec, d))}</div>` + (n ? machHtml(sec, from, n, o) : ''), { sec: sec.id, label: lblOf(sec), cls: o === 'P' ? 'P' : '' }); },
    iltMach: (id, from, n, o) => { const sec = S2(id);
      html += page(pageHead(`กราฟสรุปผลเครื่องดักแมลง ${fyLabel(r.month)}`, A2(sec).name) + machHtml(sec, from, n, o) + cNote(sec, 'machNote_' + from), { sec: sec.id, label: lblOf(sec), cls: o === 'P' ? 'P' : '' }); },
    iltYear: id => { const sec = S2(id), c = calc(cfg, sec, d), rows = secRows(cfg, sec, 'fy'), sv = m => secVals(cfg, sec, year[m] || {});
      const yrows = months.map(m => { const vv = sv(m); const has = year[m] && Object.keys(vv).length; const cat = INSECTS.map((_, i) => sum(rows.map(rw => (vv[rw.id] && vv[rw.id].c && vv[rw.id].c[i]) || 0))); return { m, has, cat, tot: sum(cat) }; });
      const ycat = INSECTS.map((_, i) => sum(yrows.map(y => y.cat[i]))), ytot = sum(ycat);
      html += page(pageHead(`ผลรวมแมลงติดกับดัก เดือน ${fyLabel(r.month)}`, null) + `<table class="rt"><thead><tr><th>เดือน</th>${INSECTS.map(x => `<th>${x}</th>`).join('')}<th>รวม</th><th>% การติด</th></tr></thead><tbody>
        ${yrows.map(y => `<tr><td>${TH_MS[ym(y.m).m - 1]}-${String(ym(y.m).y + 543).slice(2)}</td>${y.cat.map(n2 => `<td>${y.has ? n2 : ''}</td>`).join('')}<td>${y.has ? y.tot : ''}</td><td>${y.has ? fmt2(y.tot / c.base * 100) : ''}</td></tr>`).join('')}
        <tr class="tot"><td>รวม</td>${ycat.map(n2 => `<td>${n2}</td>`).join('')}<td>${ytot}</td><td>${fmt2(ytot / (c.base * 12) * 100)}</td></tr></tbody></table>`, { sec: sec.id, label: lblOf(sec) }); },
    iltBar: (id, o) => { const sec = S2(id), c = calc(cfg, sec, d), area = A2(sec), gid = 'chg_' + sec.id + '_' + PAGE_NO;
      charts.push({ id: gid, type: 'bar', labels: c.per.map(p => p.row.code), tickColors: c.per.map(() => '#000'), tickBold: true, sets: INSECTS.map((n2, i) => ({ label: n2, data: c.per.map(p => p.c[i] || 0), color: INS_COLORS[i] })), w: 1000, h: o === 'P' ? 420 : 260, legend: true });
      html += page(pageHead(`รายงานสรุปกราฟเครื่องดักแมลง ประจำเดือน ${monthLong(r.month)}`, 'ทำบริการ ณ ' + area.name, true) + `<div class="chartbox"><canvas id="${gid}"></canvas>${cNote(sec, 'barNote')}</div>`
        + `<div class="sumblk" style="margin-top:8px"><div class="k">วิเคราะห์ปัญหา</div><div class="v">${colorize(cfg, sec, d, nl(secText(sec, d, 'analysis') || iltAnalysis(cfg, sec, d)))}</div>
           <div class="k">คำแนะนำการป้องกัน</div><div class="v">${nl(d.sec[sec.id]?.prevent ?? '1. แนะนำปิดประตูทุกครั้งเมื่อไม่ใช้งาน เพื่อช่วยลดปัญหาแมลงบินเข้าสู่พื้นที่\n2. การสุขาภิบาลทำความสะอาด เช่น การล้างพื้นในจุดทิ้งขยะหรือโรงอาหาร')}</div>
           <div class="k">การแก้ไขโดย AGA</div><div class="v">${nl(d.sec[sec.id]?.fix ?? 'รูปแบบการแก้ไขปัญหาแมลง ได้แก่\n1. ฉีดพ่นสารเคมีกำจัดตัวหนอนและตัวเต็มวัย\n2. การอบละอองเคมี\n3. การอบควันเคมีรอบนอก เช่น ท่อระบายน้ำ จุดทิ้งขยะ และตามพุ่มไม้\n4. แผ่นกาวเหนียวหรือริบบิ้นกาว')}</div></div>`, { sec: 'bar_' + sec.id, label: 'กราฟสรุปเครื่องดักแมลง ' + area.name, cls: o === 'P' ? 'P' : '' }); },
    photos: () => { const ph = d.photos || [];
      for (let i = 0; i < Math.max(ph.length, 1); i += 2) { const chunk = ph.slice(i, i + 2);
        html += page(pageHead('รายงานสำรวจปัญหาสัตว์พาหะระบาดในพื้นที่', null, true) + `<table class="photo-tbl"><thead><tr><th style="width:50%">รูปภาพ</th><th>ปัญหา</th></tr></thead><tbody>
        ${chunk.map(p => `<tr><td><img src="${esc(p.url)}"></td><td>${nl(p.problem)}${p.fix ? `<br><br><b>ข้อเสนอแนะ</b><br>${nl(p.fix)}` : ''}</td></tr>`).join('') || '<tr><td style="height:120mm"></td><td></td></tr>'}</tbody></table>
        ${i + 2 >= ph.length && md.photoNote ? `<div class="rnote" style="margin-top:8px">${nl(md.photoNote)}</div>` : ''}`, { sec: 'photos', label: 'รายงานสำรวจปัญหา (รูปภาพ)' }); } }
  };
  function machHtml(sec, from, n, o) {
    const rows = secRows(cfg, sec, 'fy').slice(from, from + n), sv = m => secVals(cfg, sec, year[m] || {});
    return `<div class="mini-grid ${o === 'P' ? 'one' : ''}">${rows.map(rw => {
      const id = 'chm_' + sec.id + '_' + rw.id.replace(/[^a-zA-Z0-9]/g, '_') + '_' + PAGE_NO;
      const data = months.map(m => { const x = sv(m)[rw.id]; return x && x.c ? sum(x.c) : null; });
      charts.push({ id, type: 'line', labels: months.map(m => TH_MS[ym(m).m - 1]), sets: [{ label: 'Total', data, color: '#1f4e9d' }], max: 250, w: o === 'P' ? 900 : 500, h: o === 'P' ? 230 : 190 });
      return `<div class="chartbox"><table class="rt"><tr><th class="l" style="width:150px;color:#fff;font-weight:700">เครื่องดักแมลงเครื่องที่ ${esc(rw.code)}</th>${months.map(m => `<th class="mo">${TH_MS[ym(m).m - 1]}</th>`).join('')}</tr><tr><td><b>Total</b></td>${data.map(v => `<td>${v ?? ''}</td>`).join('')}</tr></table><div class="ct" style="margin-top:3px">ผลเครื่องดักแมลง ${esc(rw.code)} ${esc(rw.loc)}</div><canvas id="${id}"></canvas></div>`; }).join('')}</div>`;
  }
  if (S.quarter) {
    const Q = S.quarter, QI = [0, 1, 2, 3], qa = {}, AG = (id, i) => (qa[id + i] = qa[id + i] || qAgg(id, i)), dT = Q.last || d;
    const QD = (Q.rec && Q.rec.sec) || {}, qv = (id, f, def) => { const o = QD[id] && QD[id][f]; return o != null && String(o).trim() !== '' ? o : def; };
    const qf = (id, f) => ` data-qf="${id}|${f}"`;
    const qLoc = rw => locRich(rw) + (qTag(rw) ? ` <span class="red">${esc(qTag(rw))}</span>` : '');
    const qHead = `<th rowspan="2" style="width:48px">หมายเลข<br>สถานี</th><th rowspan="2">พื้นที่</th><th colspan="4" class="mo">${fyLabel(Q.fy0)}</th><th rowspan="2">รวม</th></tr><tr>${QI.map(i => `<th class="mo ${i === Q.qi ? 'cur' : ''}">ไตรมาส ${i + 1}<br><span class="small">${qRange(Q.fy0, i)}</span></th>`).join('')}`;
    const qPctAll = id => { const a = QI.map(i => AG(id, i)), t = sum(a.map(x => x.total)), dn = sum(a.map(x => x.denom)); return dn ? t / dn * 100 : 0; };
    const qChart = (sec, title) => { const cid = 'qch_' + sec.id + '_' + PAGE_NO, vals = QI.map(i => AG(sec.id, i).pct);
      charts.push({ id: cid, type: 'line', labels: QI.map(i => 'ไตรมาส ' + (i + 1)), sets: [{ label: 'Total', data: vals, color: '#1f4e9d' }], max: 100, w: 1000, h: 230 });
      return `<div class="chartbox"><div class="ct">${esc(title || TYPES[sec.type].chart)}</div><canvas id="${cid}"></canvas><table class="rt" style="margin-top:4px"><tr><th class="mo"></th>${QI.map(i => `<th class="mo">ไตรมาส ${i + 1}</th>`).join('')}</tr><tr><td><b>Total</b></td>${vals.map(v => `<td>${v === null ? '' : fmt2(v)}</td>`).join('')}</tr></table></div>`; };
    // note for the quarter being reported: which stations were hit, and for how many of its months
    const qNote = sec => { const t = TYPES[sec.type], a = AG(sec.id, Q.qi), st = Number(sec.stations) || secRows(cfg, sec).length, rows = secRows(cfg, sec, 'fy');
      const pct = a.pct === null ? 0 : a.pct, code = id => (rows.find(x => x.id === id) || {}).code || id;
      const hit = Object.keys(a.hitM);
      if (sec.type === 'ilt') return a.total > 0 ? `พบแมลงติดเครื่องดักแมลงทั้งหมด ${a.total} ตัว คิดเป็นร้อยละ ${fmt2(pct)} % ของการติดกับดักทั้งหมด จากเครื่องดักแมลงทั้งหมด ${st} เครื่อง` : `ไม่พบแมลงติดเครื่องดักแมลง จากเครื่องดักแมลงทั้งหมด ${st} เครื่อง`;
      if (!a.total) return `${t.noneWord} คิดเป็นร้อยละ 0.00 % ${t.of} จาก${t.trapWord}ทั้งหมด ${st} สถานี (จุด)`;
      const lines = [];
      if (sec.type === 'bait') { [3, 2, 1].forEach(k => { const ids = hit.filter(id => a.hitM[id] === k); if (ids.length) lines.push(`${t.hitWord}${a.months > 1 ? 'ต่อเนื่อง ' + k + ' เดือน' : ''} จำนวน ${ids.length} จุด คือ จุดที่ ${ids.map(code).join(', ')}`); });
        lines.push(`คิดเป็นร้อยละ ${fmt2(pct)} % ${t.of} จาก${t.trapWord}ทั้งหมด ${st} สถานี (จุด)`); return lines.join('\n'); }
      return `${t.hitWord} จำนวน ${a.total} ${t.unit} ที่จุด ${hit.map(id => code(id) + (a.row[id] > 1 ? ` (${a.row[id]} ${t.unit})` : '')).join(', ')}\nคิดเป็นร้อยละ ${fmt2(pct)} % ${t.of} จาก${t.trapWord}ทั้งหมด ${st} สถานี (จุด)`; };
    const qLv = sec => level(sec.type, AG(sec.id, Q.qi).pct || 0);
    Object.assign(P, {
      table: (id, withChart) => { const sec = S2(id), t = TYPES[sec.type], area = A2(sec), rows = qOrder(secRows(cfg, sec, 'fy'));
        const rq = rows.map(rw => ({ rw, q: QI.map(i => { const a = AG(id, i); return a.has ? (a.row[rw.id] || 0) : null; }) })).map(x => Object.assign(x, { tot: sum(x.q) }));
        const tq = QI.map(i => AG(id, i).has ? AG(id, i).total : null), hq = QI.map(i => AG(id, i).has ? Object.keys(AG(id, i).hitM).map(k => (rows.find(x => x.id === k) || {}).code).filter((v, j, arr) => v && arr.indexOf(v) === j).length : null);
        const head = `<table class="rt"><thead><tr>${qHead}</tr></thead><tbody>`;
        const rowHtml = x => `<tr ${rowSt(x.rw)}><td><b>${esc(x.rw.code)}</b></td><td class="l">${qLoc(x.rw)}</td>${x.q.map((v, i) => `<td class="${i === Q.qi ? 'cur' : ''}">${v ?? ''}</td>`).join('')}<td>${x.tot}</td></tr>`;
        const foot = `<tr class="tot"><td colspan="2">${esc(t.totalLabel)}</td>${tq.map(v => `<td>${v ?? ''}</td>`).join('')}<td>${sum(tq)}</td></tr>
          ${sec.type === 'bait' ? `<tr class="tot"><td colspan="2">จำนวนสถานีที่ถูกกัดแทะ (จาก ${sec.stations} สถานี)</td>${hq.map(v => `<td>${v ?? ''}</td>`).join('')}<td></td></tr>` : ''}
          <tr class="pct"><td colspan="2">คิดเป็นร้อยละ (${esc(t.of)})</td>${QI.map(i => `<td>${AG(id, i).pct === null ? '' : fmt2(AG(id, i).pct)}</td>`).join('')}<td>${fmt2(qPctAll(id))}</td></tr></tbody></table>`;
        const note = `<div class="rnote"><b>หมายเหตุ :</b> <span${qf(id, 'note')}>${colorize(cfg, sec, d, nl(qv(id, 'note', qNote(sec))))}</span></div>`;
        const PER = 20, chunks = []; for (let i = 0; i < rq.length; i += PER) chunks.push(rq.slice(i, i + PER));
        chunks.forEach((ch, i) => { const last = i === chunks.length - 1;
          html += page((i ? '' : pageHead(sec.report || t.report, area.name)) + head + ch.map(rowHtml).join('') + (last ? foot + note + (withChart && rq.length <= 12 ? qChart(sec) : '') : '</tbody></table>'), { sec: sec.id, label: lblOf(sec) }); }); },
      chart: id => { const sec = S2(id); html += page(pageHead('กราฟสรุป' + TYPES[sec.type].name + ' — ' + sec.title, A2(sec).name) + qChart(sec), { sec: sec.id, label: lblOf(sec) }); },
      summary: ids => { const secs = ids.map(S2), area = A2(secs[0]), sec = secs[0], t = TYPES[sec.type], lv = Math.max(...secs.map(qLv));
        const blk = secs.map((x, i) => { const tx = TYPES[x.type], ql = qLv(x), a = AG(x.id, Q.qi), txt = qNote(x) + `\nระดับความเสี่ยง${LV_NAME[ql]}`;
          return `<div class="sumh">${i + 1}.สรุปผลการตรวจเช็ค${cfg.sumTitleOnly ? '' : esc(tx.name) + ' '}${esc(x.title.replace(/\s*\([A-Z]\)$/, ''))} ${esc(area.name)}</div>
          <div class="sumblk"><div class="k n">จำนวนสถานี</div><div class="v">${x.stations} สถานี</div>
          <div class="k n">จำนวนการตรวจเช็ค</div><div class="v">${x.checks || 2} ครั้ง/เดือน (ตรวจเช็ครอบบริการ และรอบติดตามผล) · ${a.months} เดือน</div>
          <div class="k">สรุป</div><div class="v">การเข้าทำบริการ ประจำไตรมาส ${Q.qi + 1} ${qRange(Q.fy0, Q.qi)} (รอบบริการ และรอบติดตามผล)</div>
          <div class="k n">แสดงว่า</div><div class="v"${qf(x.id, 'sum')}>${colorize(cfg, x, d, nl(qv(x.id, 'sum', txt))).replace(/(ระดับความเสี่ยง\S+)/, '<b>$1</b>')}</div>
          <div class="k">หมายเหตุ</div><div class="v"${qf(x.id, 'remark')}>${nl(qv(x.id, 'remark', secText(x, dT, 'remark')))}</div></div>`; }).join('');
        html += page(pageHead('', null, true) + blk + `
          <div class="recs"><b><u>การปรับปรุงแก้ไข/ข้อเสนอแนะ</u></b><div class="who">โดย บริษัท แอ๊ดวานซ์ กรุ๊ป เอเซีย จำกัด</div><div class="txt"${qf(sec.id, 'recAGA')}>${nl(qv(sec.id, 'recAGA', secText(sec, dT, 'recAGA')))}</div>
          <div class="who">โดย ${esc(cfg.name)}</div><div class="txt"${qf(sec.id, 'recClient')}>${nl(qv(sec.id, 'recClient', secText(sec, dT, 'recClient')))}</div></div>
          <div class="sumh" style="margin-top:8px"><u>เกณฑ์กำหนดความเสี่ยงในพื้นที่ ${esc(t.critName)}</u></div>
          <table class="crit"><thead><tr><th style="width:44px">ลำดับ</th><th style="width:100px">%</th><th style="width:80px">ระดับความเสี่ยง</th><th>การประเมิน</th></tr></thead><tbody>
          ${[0, 1, 2, 3].map(i => `<tr class="${i === lv ? 'on' : ''}"><td class="lv">${i + 1}</td><td class="lv">${critRange(sec.type, i)}</td><td class="lv">${LV_NAME[i]}</td><td>${CRIT_DESC[i]}</td></tr>`).join('')}</tbody></table>`,
          { sec: 'sum_' + ids.join('_'), label: 'สรุปผล ' + secs.map(x => x.title).join(', '), cls: 'P' }); },
      iltTable: (id, o) => { const sec = S2(id), area = A2(sec), a = AG(id, Q.qi), rows = secRows(cfg, sec, 'fy').filter(rw => a.row[rw.id] || secRows(cfg, sec).includes(rw));
        const per = rows.map(rw => { const c = a.row[rw.id] || INSECTS.map(() => 0); return { rw, c, total: sum(c) }; });
        const tbl = `<table class="rt"><thead><tr><th>No.</th><th>พื้นที่ทำบริการ</th>${INSECTS.map(x => `<th>${x}</th>`).join('')}<th>รวมจำนวน<br>แมลง(ตัว)</th></tr></thead><tbody>
          ${per.map(p => `<tr ${rowSt(p.rw)}><td><b>${esc(p.rw.code)}</b></td><td class="l">${qLoc(p.rw)}</td>${p.c.map(n => `<td>${n}</td>`).join('')}<td><b>${p.total}</b></td></tr>`).join('')}
          <tr class="tot"><td colspan="2">รวม</td>${a.cat.map(n => `<td>${n}</td>`).join('')}<td>${a.total}</td></tr>
          <tr class="pct"><td colspan="11">คิดเป็นร้อยละ (ของการติดทั้งหมด)</td><td>${a.pct === null ? '' : fmt2(a.pct)}</td></tr></tbody></table>`;
        html += page(pageHead(TYPES.ilt.report + ' ' + area.name, null) + tbl + `<div class="rnote"><b>หมายเหตุ :</b> <span${qf(id, 'note')}>${nl(qv(id, 'note', qNote(sec)))}</span></div>`, { sec: sec.id, label: lblOf(sec), cls: o === 'P' ? 'P' : '' }); },
      iltMach: (id, from, n, o) => { if (from) return; const sec = S2(id);
        html += page(pageHead('กราฟสรุปการตรวจติดตามแมลง ' + Q.label, A2(sec).name) + qChart(sec, 'กราฟแสดงผลเครื่องดักแมลง รายไตรมาส (%)'), { sec: 'qilt_' + sec.id, label: lblOf(sec), cls: o === 'P' ? 'P' : '' }); },
      iltBar: (id, o) => { const sec = S2(id), area = A2(sec), a = AG(id, Q.qi), rows = secRows(cfg, sec, 'fy').filter(rw => a.row[rw.id]), gid = 'qbar_' + sec.id + '_' + PAGE_NO;
        charts.push({ id: gid, type: 'bar', labels: rows.map(rw => rw.code), tickColors: rows.map(() => '#000'), tickBold: true, sets: INSECTS.map((n2, i) => ({ label: n2, data: rows.map(rw => a.row[rw.id][i] || 0), color: INS_COLORS[i] })), w: 1000, h: o === 'P' ? 420 : 260, legend: true });
        const top = rows.map(rw => ({ rw, t: sum(a.row[rw.id]) })).filter(x => x.t > 0).sort((x, y) => y.t - x.t).slice(0, 3), st = secRows(cfg, sec).length;
        const an = [`สรุปประจำไตรมาส ${Q.qi + 1} ${qRange(Q.fy0, Q.qi)} จากการตรวจจำนวน ${st} เครื่อง พบทั้งหมด ${a.total} ตัว`].concat(top.length ? [`จุดติดตั้งเครื่องที่ ${top.map(x => x.rw.code).join(', ')} มีแมลงติดมากที่สุด ตามลำดับ`, ...top.map(x => `เครื่องที่ ${x.rw.code} มีแมลงติดกับดักทั้งหมด ${x.t} ตัว`), `ทีม AGA ต้องเฝ้าระวังบริเวณเครื่องที่ ${top[0].rw.code} มากที่สุด เนื่องจากพบแมลงติดกับดักมากกว่าจุดอื่น`] : ['ไม่พบแมลงติดเครื่องดักแมลงในไตรมาสนี้']).join('\n');
        html += page(pageHead(`กราฟสรุปผลเครื่องดักแมลง ประจำไตรมาสที่ ${Q.qi + 1} ${qRange(Q.fy0, Q.qi)}`, 'ทำบริการ ณ ' + area.name, true) + `<div class="chartbox"><canvas id="${gid}"></canvas></div>`
          + `<div class="sumblk" style="margin-top:8px"><div class="k">วิเคราะห์ปัญหา</div><div class="v"${qf(id, 'analysis')}>${colorize(cfg, sec, d, nl(qv(id, 'analysis', an)))}</div>
             <div class="k">คำแนะนำการป้องกัน</div><div class="v"${qf(id, 'prevent')}>${nl(qv(id, 'prevent', dT.sec[sec.id]?.prevent ?? '1. แนะนำปิดประตูทุกครั้งเมื่อไม่ใช้งาน เพื่อช่วยลดปัญหาแมลงบินเข้าสู่พื้นที่\n2. การสุขาภิบาลทำความสะอาด เช่น การล้างพื้นในจุดทิ้งขยะหรือโรงอาหาร'))}</div>
             <div class="k">การแก้ไขโดย AGA</div><div class="v"${qf(id, 'fix')}>${nl(qv(id, 'fix', dT.sec[sec.id]?.fix ?? 'รูปแบบการแก้ไขปัญหาแมลง ได้แก่\n1. ฉีดพ่นสารเคมีกำจัดตัวหนอนและตัวเต็มวัย\n2. การอบละอองเคมี\n3. การอบควันเคมีรอบนอก เช่น ท่อระบายน้ำ จุดทิ้งขยะ และตามพุ่มไม้\n4. แผ่นกาวเหนียวหรือริบบิ้นกาว'))}</div></div>`, { sec: 'bar_' + sec.id, label: 'กราฟสรุปเครื่องดักแมลง ' + area.name, cls: o === 'P' ? 'P' : '' }); },
      photos: () => {}
    });
  }
  // page order copied from the customer's original PDF reports
  const L = n => Array.from({ length: n }, (_, i) => i);
  const ORDER = {
    pel: [['table', 'pG', 1], ['summary', ['pG']], ['table', 'pH', 1], ['summary', ['pH']], ['iltTable', 'pF', 'P', 0, 0], ['iltMach', 'pF', 0, 3, 'P'], ['iltYear', 'pF'], ['iltBar', 'pF', 'P'], ['summary', ['pF']],
      ['table', 'pL', 1], ['summary', ['pL']], ['dev', ['pH', 'pG', 'pF', 'pL'], 1], ['layout', 2], ['layout', 3], ['dev', ['pH', 'pG', 'pF', 'pL'], 2], ['layout', 0], ['layout', 1], ['photos']],
    dental: [['area', 'food'], ['dev', ['fB', 'fA'], 1], ['lay', 'food', 'bait', 1], ['dev', ['fB', 'fA'], 2], ['lay', 'food', 'bait', 2], ['table', 'fA'], ['table', 'fB'], ['chart', 'fA'], ['chart', 'fB'], ['summary', ['fA', 'fB']],
      ['table', 'fG', 1], ['summary', ['fG']], ['table', 'fL'], ['chart', 'fL'], ['summary', ['fL']], ['table', 'fH'], ['chart', 'fH'], ['summary', ['fH']],
      ['iltTable', 'fF'], ['iltMach', 'fF', 0, 4], ['iltMach', 'fF', 4, 4], ['iltMach', 'fF', 8, 4], ['iltYear', 'fF'], ['iltBar', 'fF'], ['summary', ['fF']],
      ['lay', 'food', 'floor', 1], ['dev', ['fH'], 1], ['dev', ['fF', 'fG', 'fL'], 1], ['lay', 'food', 'floor', 2], ['dev', ['fH'], 2], ['dev', ['fF', 'fG', 'fL'], 2],
      ['area', 'med'], ['dev', ['fB', 'fA'], 1, 'med'], ['lay', 'med', 'bait', 1], ['dev', ['fB', 'fA'], 2, 'med'], ['lay', 'med', 'bait', 2], ['table', 'mA'], ['table', 'mB'], ['chart', 'mA'], ['chart', 'mB'], ['summary', ['mA', 'mB']],
      ['table', 'mG', 1], ['summary', ['mG']], ['table', 'mH'], ['chart', 'mH'], ['summary', ['mH']], ['iltTable', 'mF'], ['iltMach', 'mF', 0, 4], ['iltMach', 'mF', 4, 4], ['iltMach', 'mF', 8, 4], ['iltYear', 'mF'], ['iltBar', 'mF'], ['summary', ['mF']],
      ['table', 'mL', 1], ['summary', ['mL']], ['dev', ['mG', 'mF'], 1], ['dev', ['mH'], 1], ['dev', ['mL'], 1], ['lay', 'med', 'floor', 1], ['lay', 'med', 'floor', 2], ['dev', ['mH'], 2], ['dev', ['mF', 'mG'], 2], ['dev', ['mL'], 2], ['photos']]
  };
  // shortcut: sites other than pel/dental get a generic order (areas → tables → summaries → devices → layouts)
  const order = ORDER[s.id] || [...allSections(cfg).flatMap(({ sec }) => sec.type === 'ilt' ? [['iltTable', sec.id], ['iltMach', sec.id, 0, 4], ['iltYear', sec.id], ['iltBar', sec.id], ['summary', [sec.id]]] : [['table', sec.id, 1], ['summary', [sec.id]]]),
    ...cfg.areas.map(a => ['dev', a.sections.filter(x => !x.same).map(x => x.id)]), ...L((cfg.layouts || []).length).map(i => ['layout', i]), ['photos']];
  order.forEach(([fn, ...args]) => { if (fn === 'dev' || fn === 'summary' ? args[0].every(S2) : (fn === 'area' || fn === 'layout' || fn === 'lay' || fn === 'photos' || S2(args[0]))) P[fn](...args); });
  if (cfg.wordMap) Object.entries(cfg.wordMap).forEach(([k, v]) => { const pre = v.slice(0, v.indexOf(k)); html = html.replace(new RegExp((pre ? '(?<!' + pre + ')' : '') + k, 'g'), v); });
  el.innerHTML = html;
  let pn = 0; $$('.page', el).forEach(pg => { const sc = pg.dataset.sec || ''; if (sc === 'cover' || sc.startsWith('area_')) return; pn++; pg.insertAdjacentHTML('beforeend', `<div class="pgno">${pn}</div>`); });
  $$('.page', el).forEach(pg => pg.oncontextmenu = e => {
    if (S.role !== 'client') return;
    e.preventDefault(); const r = pg.getBoundingClientRect();
    const x = Math.round((e.clientX - r.left) / r.width * 1000) / 10, y = Math.round((e.clientY - r.top) / r.height * 1000) / 10;
    const snip = (e.target.closest('td,th,div,span')?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60);
    noteModal(`${pg.dataset.sec}|${pg.dataset.pg}|${x}|${y}`, pg.dataset.label + (snip ? ` — "${snip}"` : ''));
  });
  $$('[data-pin]', el).forEach(p => p.onclick = () => { const n = S.report.notes.find(x => x.id === p.dataset.pin); noteModal(n.section, n.section_label); });
  if (!S.noCharts) drawCharts(charts);
}
function summaryBlock(secs, d, area) {
  const sec = secs[0], t = TYPES[sec.type], lv = Math.max(...secs.map(x => calc(S.cfg, x, d).lv));
  return secs.map((x, i) => { const tx = TYPES[x.type];
    return `<div class="sumh">${i + 1}.สรุปผลการตรวจเช็ค${S.cfg.sumTitleOnly ? '' : esc(tx.name) + ' '}${esc(x.title.replace(/\s*\([A-Z]\)$/, ''))} ${esc(area.name)}</div>
   <div class="sumblk"><div class="k n">จำนวนสถานี</div><div class="v">${x.stations} สถานี</div>
   <div class="k n">จำนวนการตรวจเช็ค</div><div class="v">${x.checks || 2} ครั้ง (ตรวจเช็ครอบบริการ และรอบติดตามผล)</div>
   <div class="k">สรุป</div><div class="v">การเข้าทำบริการ ประจำเดือน${monthLong(S.report.month)} (รอบบริการ และรอบติดตามผล)</div>
   <div class="k n">แสดงว่า</div><div class="v">${colorize(S.cfg, x, d, nl(secText(x, d, 'summary') || autoSummary(S.cfg, x, d))).replace(/(ระดับความเสี่ยง\S+)/, '<b>$1</b>')}</div>
   <div class="k">หมายเหตุ</div><div class="v">${nl(secText(x, d, 'remark'))}</div></div>`; }).join('') + `
   <div class="recs"><b><u>การปรับปรุงแก้ไข/ข้อเสนอแนะ</u></b><div class="who">โดย บริษัท แอ๊ดวานซ์ กรุ๊ป เอเซีย จำกัด</div><div class="txt">${nl(secText(sec, d, 'recAGA'))}</div>
   <div class="who">โดย ${esc(S.cfg.name)}</div><div class="txt">${nl(secText(sec, d, 'recClient'))}</div></div>
   <div class="sumh" style="margin-top:8px"><u>เกณฑ์กำหนดความเสี่ยงในพื้นที่ ${esc(t.critName)}</u></div>
   <table class="crit"><thead><tr><th style="width:44px">ลำดับ</th><th style="width:100px">%</th><th style="width:80px">ระดับความเสี่ยง</th><th>การประเมิน</th></tr></thead><tbody>
   ${[0, 1, 2, 3].map(i => `<tr class="${i === lv ? 'on' : ''}"><td class="lv">${i + 1}</td><td class="lv">${critRange(sec.type, i)}</td><td class="lv">${LV_NAME[i]}</td><td>${CRIT_DESC[i]}</td></tr>`).join('')}</tbody></table>`;
}
const valuePlugin = {
  id: 'vals', afterDatasetsDraw(chart) {
    const { ctx } = chart; ctx.save(); ctx.font = (chart.options.plugins.vals?.small ? '9px' : '11px') + ' Sarabun'; ctx.fillStyle = '#222'; ctx.textAlign = 'center';
    chart.data.datasets.forEach((ds, di) => { const meta = chart.getDatasetMeta(di); meta.data.forEach((el, i) => { const v = ds.data[i]; if (v === null || v === undefined) return; const txt = chart.options.plugins.vals?.pct || (chart.config.type === 'line' && !Number.isInteger(v)) ? fmt2(v) : String(v); ctx.fillText(txt, el.x, el.y - 4); }); });
    ctx.restore();
  }
};
function drawCharts(list) {
  if (!window.Chart) { setTimeout(() => drawCharts(list), 300); return; }
  Chart.defaults.font.family = 'Sarabun'; Chart.defaults.animation = false;
  list.forEach(c => {
    const cv = document.getElementById(c.id); if (!cv) return;
    cv.width = c.w; cv.height = c.h;
    const maxV = Math.max(0, ...c.sets.flatMap(s => s.data.filter(v => v !== null)));
    const ch = new Chart(cv, {
      type: c.type,
      data: { labels: c.labels, datasets: c.sets.map(s => ({ label: s.label, data: s.data, borderColor: s.color, backgroundColor: c.type === 'line' ? s.color : s.color, pointRadius: 3, borderWidth: c.type === 'line' ? 2 : 0, spanGaps: false, maxBarThickness: 26 })) },
      options: { responsive: false, devicePixelRatio: 2, animation: false, plugins: { legend: { display: !!c.legend, position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } }, tooltip: { enabled: true }, vals: { small: c.small, pct: c.max === 100 } },
        scales: { y: { beginAtZero: true, max: c.max || undefined, suggestedMax: c.max ? undefined : Math.max(5, Math.ceil(maxV * 1.25)), ticks: { font: { size: c.small ? 8 : 11 } } }, x: { offset: true, ticks: { font: { size: c.small ? 8 : 11 }, ...(c.tickColors ? { color: c.tickColors } : {}), ...(c.tickBold ? { font: { size: 12, weight: 'bold' } } : {}) } } } },
      plugins: [valuePlugin]
    });
    cv.style.width = '100%'; cv.style.maxWidth = c.w + 'px'; cv.style.height = 'auto'; cv.style.display = 'block'; cv.style.margin = '0 auto';
    CHARTS.push(ch);
  });
  fitPages();
}
// shrink charts on any page whose content runs past the paper edge, so nothing is cut off in the PDF
function fitPages() {
  const mm = 96 / 25.4;
  $$('.page').forEach(pg => {
    const cvs = $$('canvas', pg); if (!cvs.length) return;
    const P = pg.classList.contains('P') || pg.classList.contains('portrait'), limit = ((P ? 297 : 210) - 10) * mm, top = pg.getBoundingClientRect().top;
    let bottom = 0; [...pg.children].forEach(c => { if (c.classList.contains('pgno') || c.classList.contains('pin')) return; bottom = Math.max(bottom, c.getBoundingClientRect().bottom - top); });
    let over = bottom - limit; if (over <= 0) return;
    const per = Math.ceil(over / cvs.length) + 2;
    cvs.forEach(cv => { const ch = CHARTS.find(c => c.canvas === cv); if (!ch) return; const h = Math.max(110, cv.clientHeight - per); ch.resize(cv.clientWidth, h); });
  });
}

window.addEventListener('beforeunload', e => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
init();
