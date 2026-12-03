// 重算 leads.is_valid：
//  A. 400 电话：通话 < 60 秒 且 该号码没有加微（其他来源里有同号线索）→ 无效
//  B. 任意来源：需求/备注含「做业务/同行/代理/渠道商/服务商/乙方/代运营」等 → 无效
// 其余视为有效。幂等，可重复执行。
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || '/opt/mkt-crm/data/mkt-crm.db';
const db = new Database(dbPath);

function parseCsv(text) {
  const rows = []; let cur = [], field = '', inQ = false;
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

// 1) 建列
const cols = db.prepare("PRAGMA table_info(leads)").all().map(c => c.name);
if (!cols.includes('call_seconds')) db.exec('ALTER TABLE leads ADD COLUMN call_seconds INTEGER DEFAULT NULL');

// 2) 通话时长回填
const durPath = join(__dirname, '..', 'seeds', '400-call-durations.csv');
let durRows = 0;
if (existsSync(durPath)) {
  const raw = readFileSync(durPath, 'utf8').replace(/^\uFEFF/, '');
  const rows = parseCsv(raw);
  const head = rows.shift();
  const iP = head.indexOf('phone'), iD = head.indexOf('call_date'), iS = head.indexOf('seconds');
  const upd = db.prepare("UPDATE leads SET call_seconds = ? WHERE phone = ? AND substr(inbound_date,1,10) = ?");
  const tx = db.transaction((list) => {
    for (const r of list) {
      const res = upd.run(Number(r[iS] || 0), String(r[iP] || '').trim(), String(r[iD] || '').trim());
      durRows += res.changes;
    }
  });
  tx(rows);
}

// 3) 微伴（非 400）号码集合：这些号码有加微记录
const wxPhones = new Set(
  db.prepare("SELECT DISTINCT phone FROM leads WHERE source_channel <> '400电话' AND COALESCE(phone,'') <> ''")
    .all().map(r => String(r.phone).trim())
);

// 4) 重算 is_valid
db.exec("UPDATE leads SET is_valid = 1");
const bizKw = ['做业务', '同行', '代理商', '渠道商', '服务商', '乙方', '代运营', '推广服务', '营销服务商', '外包'];
const bizCond = bizKw.map(() => "COALESCE(requirement,'') LIKE ?").join(' OR ');
const bizArgs = bizKw.map(k => `%${k}%`);
const bizRes = db.prepare(`UPDATE leads SET is_valid = 0 WHERE ${bizCond}`).run(...bizArgs);

// 4b) 微信昵称判定：昵称本身是商务合作/渠道/推广/代理性质的 → 无效
const coopKw = ['商务合作','商务总监','商务专员','商务洽谈','渠道合作','渠道招商','渠道拓展',
                '推广发布','品牌推广','推广服务','媒体联盟','广告投放','资源对接','展会资源对接',
                'PRPeople','公关','KOL合作','达人合作','代理招募','招代理','加盟'];
const coopCond = coopKw.map(() => "COALESCE(contact_name,'') LIKE ?").join(' OR ');
const coopArgs = coopKw.map(k => `%${k}%`);
const coopRes = db.prepare(`UPDATE leads SET is_valid = 0
  WHERE (${coopCond})
    AND COALESCE(contact_name,'') NOT LIKE '%魔方pro%'
    AND COALESCE(contact_name,'') NOT LIKE '%魔方Pro%'
    AND COALESCE(contact_name,'') NOT LIKE '%联盟大会%'`).run(...coopArgs);
if (coopRes.changes) console.log('昵称判定为商务合作判无效:', coopRes.changes);

// 4c) 微信昵称黑名单（seeds/weiban_invalid_names.csv）：商务合作/服务商类 → 无效
const nickPath = join(__dirname, '..', 'seeds', 'weiban_invalid_names.csv');
let nickMarked = 0;
if (existsSync(nickPath)) {
  const raw = readFileSync(nickPath, 'utf8').replace(/^\uFEFF/, '');
  const rr = parseCsv(raw); rr.shift();
  const upd = db.prepare("UPDATE leads SET is_valid = 0 WHERE TRIM(COALESCE(contact_name,'')) = ?");
  const txN = db.transaction((list) => { for (const r of list) nickMarked += upd.run(String(r[0] || '').trim()).changes; });
  txN(rr.filter(r => r[0]));
  if (nickMarked) console.log('昵称黑名单判无效:', nickMarked);
}

const shortRows = db.prepare(`SELECT id, phone, inbound_date, call_seconds FROM leads
  WHERE source_channel = '400电话' AND call_seconds IS NOT NULL AND call_seconds < 60`).all();
const markInvalid = db.prepare('UPDATE leads SET is_valid = 0 WHERE id = ?');
let shortInvalid = 0, shortButWechat = 0;
const tx2 = db.transaction((list) => {
  for (const r of list) {
    if (wxPhones.has(String(r.phone).trim())) { shortButWechat++; continue; }
    markInvalid.run(r.id);
    shortInvalid++;
  }
});
tx2(shortRows);

db.exec("UPDATE leads SET is_valid = 0 WHERE COALESCE(is_valid,1) = 0");
const total = db.prepare('SELECT COUNT(*) c FROM leads').get().c;
const valid = db.prepare('SELECT COUNT(*) c FROM leads WHERE is_valid = 1').get().c;
console.log(`通话时长回填 ${durRows} 行；备注做业务判无效 ${bizRes.changes} 行；昵称商务合作判无效 ${coopRes.changes} 行；短通话判无效 ${shortInvalid} 行（其中已加微保留有效 ${shortButWechat} 行）`);
console.log(`leads 总计 ${total}，有效 ${valid}，无效 ${total - valid}`);
db.close();
