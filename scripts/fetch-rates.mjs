// 抓臺灣銀行牌告匯率，寫成 rates.json（現金買入, 現金賣出, 即期買入, 即期賣出）
import { writeFile, readFile } from 'node:fs/promises';

const CSV = 'https://rate.bot.com.tw/xrt/flcsv/0/day';
const PAGE = 'https://rate.bot.com.tw/xrt?Lang=zh-TW';
const OUT = new URL('../rates.json', import.meta.url);
const UA = { 'user-agent': 'Mozilla/5.0 (twbank-fx rate fetcher)' };

const num = s => { const v = parseFloat(String(s ?? '').trim()); return v > 0 ? v : null; };

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) return await r.text();
      console.warn(url, r.status);
    } catch (e) { console.warn(url, e.message); }
    await new Promise(r => setTimeout(r, 3000 * (i + 1)));
  }
  throw new Error('無法取得 ' + url);
}

const csv = await get(CSV);
const rates = {};
for (const line of csv.replace(/^﻿/, '').split(/\r?\n/)) {
  const c = line.split(',').map(s => s.trim());
  if (!/^[A-Z]{3}$/.test(c[0])) continue;
  const i = c.indexOf('本行賣出');
  if (i < 0) continue;
  rates[c[0]] = [num(c[2]), num(c[i + 1]), num(c[3]), num(c[i + 2])];
}
if (Object.keys(rates).length < 5) throw new Error('CSV 解析結果太少，可能格式變了：\n' + csv.slice(0, 300));

let time = null;
try {
  const html = await get(PAGE);
  const m = html.match(/掛牌時間[\s\S]{0,200}?(\d{4}\/\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2})/);
  if (m) time = m[1];
} catch (e) { console.warn('取不到掛牌時間：', e.message); }

// ---- 歷史匯率（history.json）：每天抓一次台銀近 3 個月 CSV，平常只更新今天那一筆 ----
const HIST = new URL('../history.json', import.meta.url);
const tpe = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei' }).format(new Date()); // YYYY-MM-DD
let hist = { updated: null, data: {} };
try { hist = JSON.parse(await readFile(HIST, 'utf8')); } catch {}
const map = {};
for (const [c, rows] of Object.entries(hist.data || {})) map[c] = new Map(rows.map(r => [r[0], r.slice(1)]));

if (hist.updated !== tpe) {
  for (const cur of Object.keys(rates)) {
    try {
      const t = await get(`https://rate.bot.com.tw/xrt/flcsv/0/L3M/${cur}`);
      const m = map[cur] || (map[cur] = new Map());
      for (const line of t.replace(/^﻿/, '').split(/\r?\n/)) {
        const c = line.split(',').map(s => s.trim());
        const d = c.find(x => /^\d{8}$/.test(x));
        const ib = c.indexOf('本行買入'), is = c.indexOf('本行賣出');
        if (!d || ib < 0 || is < 0) continue;
        m.set(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6)}`, [num(c[ib + 1]), num(c[is + 1]), num(c[ib + 2]), num(c[is + 2])]);
      }
    } catch (e) { console.warn('歷史匯率失敗', cur, e.message); }
  }
  hist.updated = tpe;
}
// 今天（台北時間，工作日才有牌告）用最新牌價
const dow = new Date(tpe + 'T12:00:00Z').getUTCDay();
if (dow !== 0 && dow !== 6) for (const [c, r] of Object.entries(rates)) (map[c] || (map[c] = new Map())).set(tpe, r);
const cut = new Date(Date.parse(tpe) - 100 * 864e5).toISOString().slice(0, 10);
hist.data = Object.fromEntries(Object.entries(map).map(([c, m]) =>
  [c, [...m].filter(([d]) => d >= cut).sort((a, b) => a[0] < b[0] ? -1 : 1).map(([d, r]) => [d, ...r])]));
await writeFile(HIST, JSON.stringify(hist) + '\n');

let old = null;
try { old = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
if (old && JSON.stringify(old.rates) === JSON.stringify(rates) && (old.time === time || !time)) {
  console.log('匯率沒有變動');
  process.exit(0);
}
const fetched = new Date().toISOString();
await writeFile(OUT, JSON.stringify({ time: time || old?.time || null, fetched, src: '臺灣銀行牌告匯率', rates }, null, 1) + '\n');
console.log('已更新', Object.keys(rates).length, '種幣別，掛牌時間', time);
