// 2026 年线索补录：把《明略科技SDR周报》模板里 mktcrm 缺失的 1158 条导入 leads 表
// 幂等：按 phone 判重，已存在则跳过
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || '/opt/mkt-crm/data/mkt-crm.db';
const db = new Database(dbPath);

const files = ['leads_2026_supplement.csv', 'leads_weiban_supplement.csv', 'leads_master_gap.csv']
  .map(f => join(__dirname, '..', 'seeds', f));

function parseCsv(text) {
  const rows = [];
  let cur = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQ = false;
      else field += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { cur.push(field); field = ''; }
    else if (ch === '\n') { cur.push(field); rows.push(cur); cur = []; field = ''; }
    else if (ch !== '\r') field += ch;
  }
  if (field || cur.length) { cur.push(field); rows.push(cur); }
  return rows;
}

let recs = [];
for (const fp of files) {
  try {
    const rt = readFileSync(fp, 'utf8').replace(/^\uFEFF/, '');
    const rr = parseCsv(rt);
    const hd = rr.shift();
    const get = (row, n) => { const i = hd.indexOf(n); return i >= 0 && i < row.length ? row[i] : ''; };
    for (const row of rr) {
      recs.push({
        company_name: get(row, 'company_name'),
        contact_name: get(row, 'contact_name'),
        phone: get(row, 'phone'),
        source_channel: get(row, 'source_channel'),
        status: get(row, 'status'),
        product: get(row, 'product'),
        team: get(row, 'team'),
        assigned_to: get(row, 'assigned_to'),
        inbound_date: get(row, 'inbound_date'),
        transfer_date: get(row, 'transfer_date'),
        requirement: get(row, 'follow_note'),
      });
    }
  } catch (e) { console.log('跳过 ' + fp + ': ' + e.message); }
}
// 清理上一轮列错位写坏的行（inbound_date 被写成 new）
const bad = db.prepare("DELETE FROM leads WHERE inbound_date = 'new'").run();
if (bad.changes) console.log('清理错位行:', bad.changes);
const ins = db.prepare(`
  INSERT INTO leads (company_name, contact_name, phone, source_channel, status, product,
                     team, assigned_to, inbound_date, transfer_date, requirement, created_by)
  VALUES (@company_name, @contact_name, @phone, @source_channel, @status, @product,
          @team, @assigned_to, @inbound_date, @transfer_date, @requirement, '补录-周报模板')
`);
const exists = db.prepare('SELECT 1 FROM leads WHERE phone = ? LIMIT 1');
const existsByName = db.prepare("SELECT 1 FROM leads WHERE contact_name = ? AND substr(inbound_date,1,10) = ? LIMIT 1");

let added = 0, skipped = 0;
const tx = db.transaction((list) => {
  for (const r of list) {
    const phone = (r.phone || '').trim();
    const nm = (r.contact_name || '').trim();
    const day = (r.inbound_date || '').slice(0, 10);
    if (phone) {
      if (exists.get(phone)) { skipped++; continue; }
    } else {
      if (!nm || !day) { skipped++; continue; }
      if (existsByName.get(nm, day)) { skipped++; continue; }
    }
    ins.run({
      company_name: r.company_name || '未识别',
      contact_name: r.contact_name || '未留名',
      phone,
      source_channel: r.source_channel || '',
      status: r.status || 'new',
      product: r.product || '',
      team: r.team || '',
      assigned_to: r.assigned_to || '',
      inbound_date: r.inbound_date || '',
      transfer_date: r.transfer_date || '',
      requirement: r.requirement || '',
    });
    added++;
  }
});
tx(recs);

// 规范化补录行的姓名：去掉微伴昵称里的渠道后缀；渠道名当姓名的置为未留名
const cleanName = (n) => {
  let v = String(n || '').replace(/@微信/g, '');
  v = v.replace(/[-—\s]*(明略官网|秒针官网|明略公众号|官方微信|官网|公众号|魔方[Pp]ro.*|自注册).*$/, '');
  if (/展台单页|渠道码|活码/.test(v)) return '未留名';
  return v.trim() || '未留名';
};
const supRows = db.prepare("SELECT id, contact_name FROM leads WHERE requirement LIKE '%补录%'").all();
const fixName = db.prepare('UPDATE leads SET contact_name = ? WHERE id = ?');
let renamed = 0;
const txR = db.transaction((list) => {
  for (const r of list) {
    const c = cleanName(r.contact_name);
    if (c !== r.contact_name) { fixName.run(c, r.id); renamed++; }
  }
});
txR(supRows);
if (renamed) console.log('规范化补录行姓名:', renamed);

// 清理「微伴补录」里与同月既有记录重名的行（同名前两字视为同一人）
const sup = db.prepare("SELECT id, contact_name, substr(inbound_date,1,7) as m FROM leads WHERE requirement LIKE '微伴补录：%'").all();
const norm2 = (v) => String(v || '').replace(/[\s@微信\-—_]/g, '').slice(0, 2);
const byMonth = {};
for (const r of db.prepare("SELECT id, contact_name, substr(inbound_date,1,7) as m FROM leads WHERE COALESCE(requirement,'') NOT LIKE '微伴补录：%'").all()) {
  const k = r.m + '|' + norm2(r.contact_name);
  if (!byMonth[k]) byMonth[k] = r.id;
}
const del = db.prepare('DELETE FROM leads WHERE id = ?');
let removed = 0;
for (const r of sup) {
  const k = r.m + '|' + norm2(r.contact_name);
  if (byMonth[k]) { del.run(r.id); removed++; }
}
if (removed) console.log('清理重名补录行:', removed);

console.log(`补录完成：新增 ${added} 条，跳过 ${skipped} 条（已存在或无手机号）`);
const total = db.prepare('SELECT COUNT(*) c FROM leads').get().c;
console.log('leads 总行数：', total);
db.close();
