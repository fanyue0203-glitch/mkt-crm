// 导入 CEO 获客客户级漏斗底表（千寻 2026-12-01 交付）
// 用法: node scripts/import-ceo-stage.mjs [--apply]
//  - 建表 ceo_customer_stage（活动/昵称/姓名/公司/手机/阶段/时间/匹配依据）
//  - 导入 seeds/ceo_customer_stage.csv（428 行）
//  - 把 seeds/ceo_weiban_event11_12.csv 的 45 条补进 ceo_event_weiban（event 11/12）
// 幂等：stage 表按 (activity, nickname, add_time) 唯一；weiban 按 (event_id, nickname, add_time) 唯一
import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const APPLY = process.argv.includes('--apply');
const dbPath = join(__dirname, '..', 'data', 'mkt-crm.db');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

// 极简 CSV 解析（支持双引号包裹与转义）
function parseCSV(text) {
  const rows = [];
  let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c === '\r') { /* skip */ }
    else cur += c;
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

function readTable(file) {
  const raw = readFileSync(join(__dirname, '..', 'seeds', file), 'utf8').replace(/^\uFEFF/, '');
  const rows = parseCSV(raw);
  const head = rows.shift().map(h => h.trim());
  return rows.filter(r => r.length && r.some(v => v !== '')).map(r => {
    const o = {};
    head.forEach((h, i) => { o[h] = (r[i] || '').trim(); });
    return o;
  });
}

const stageRows = readTable('ceo_customer_stage.csv');
const weibanRows = readTable('ceo_weiban_event11_12.csv');

console.log(`stage 行数: ${stageRows.length}`);
console.log(`weiban 待补行数: ${weibanRows.length}`);

const byCat = {};
for (const r of stageRows) byCat[r['当前阶段']] = (byCat[r['当前阶段']] || 0) + 1;
console.log('阶段分布:', byCat);

if (!APPLY) {
  console.log('\n[dry-run] 未写库。加 --apply 执行。');
  console.log('将执行：CREATE TABLE IF NOT EXISTS ceo_customer_stage …');
  console.log(`将 upsert ${stageRows.length} 行到 ceo_customer_stage`);
  console.log(`将补 ${weibanRows.length} 行到 ceo_event_weiban(event_id in 11,12)`);
  process.exit(0);
}

db.exec(`
CREATE TABLE IF NOT EXISTS ceo_customer_stage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  activity TEXT NOT NULL,
  nickname TEXT NOT NULL,
  contact_name TEXT DEFAULT '',
  company_name TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  stage TEXT DEFAULT '加微',
  add_time TEXT DEFAULT '',
  apply_time TEXT DEFAULT '',
  open_time TEXT DEFAULT '',
  transfer_time TEXT DEFAULT '',
  transfer_lead_id TEXT DEFAULT '',
  transfer_company TEXT DEFAULT '',
  match_basis TEXT DEFAULT '',
  updated_at TEXT DEFAULT (datetime('now','localtime'))
);
DROP INDEX IF EXISTS ux_ceo_stage;
CREATE UNIQUE INDEX IF NOT EXISTS ux_ceo_stage2
  ON ceo_customer_stage(activity, nickname, contact_name, company_name, phone, add_time);
CREATE INDEX IF NOT EXISTS ix_ceo_stage_stage ON ceo_customer_stage(stage);
`);

const upStage = db.prepare(`
INSERT INTO ceo_customer_stage
 (activity,nickname,contact_name,company_name,phone,stage,add_time,apply_time,open_time,transfer_time,transfer_lead_id,transfer_company,match_basis,updated_at)
 VALUES (@activity,@nickname,@contact_name,@company_name,@phone,@stage,@add_time,@apply_time,@open_time,@transfer_time,@transfer_lead_id,@transfer_company,@match_basis,datetime('now','localtime'))
 ON CONFLICT(activity, nickname, contact_name, company_name, phone, add_time) DO UPDATE SET
   contact_name=excluded.contact_name, company_name=excluded.company_name, phone=excluded.phone,
   stage=excluded.stage, apply_time=excluded.apply_time, open_time=excluded.open_time,
   transfer_time=excluded.transfer_time, transfer_lead_id=excluded.transfer_lead_id,
   transfer_company=excluded.transfer_company, match_basis=excluded.match_basis,
   updated_at=datetime('now','localtime')
`);

let n1 = 0;
const tx1 = db.transaction((rows) => {
  for (const r of rows) {
    upStage.run({
      activity: r['所属活动'] || '',
      nickname: r['微信昵称'] || '',
      contact_name: r['姓名'] || '',
      company_name: r['公司'] || '',
      phone: r['手机'] || '',
      stage: r['当前阶段'] || '加微',
      add_time: r['加微时间'] || '',
      apply_time: r['申请时间'] || '',
      open_time: r['开通时间'] || '',
      transfer_time: r['转出时间'] || '',
      transfer_lead_id: r['转出线索ID'] || '',
      transfer_company: r['转出公司'] || '',
      match_basis: r['匹配依据'] || '',
    });
    n1++;
  }
});
tx1(stageRows);

// ceo_event_weiban：只有 event_id/nickname/add_time/add_channel 四列
const cols = db.prepare(`PRAGMA table_info(ceo_event_weiban)`).all().map(c => c.name);
const hasCol = (n) => cols.includes(n);
const upW = db.prepare(`
INSERT INTO ceo_event_weiban (event_id, nickname, add_time, add_channel${hasCol('status') ? ', status' : ''})
VALUES (@event_id, @nickname, @add_time, @add_channel${hasCol('status') ? ", '待跟进'" : ''})
`);
let n2 = 0;
const tx2 = db.transaction((rows) => {
  for (const r of rows) {
    const exists = db.prepare(`SELECT id FROM ceo_event_weiban WHERE event_id=? AND nickname=? AND add_time=?`)
      .get(+r.event_id, r.nickname, r.add_time);
    if (exists) continue;
    upW.run({ event_id: +r.event_id, nickname: r.nickname, add_time: r.add_time, add_channel: r.add_channel || '' });
    n2++;
  }
});
tx2(weibanRows);

// 转出阶段回填（李端/朱江 能对上 leads，其余 3 人标注查无记录）
for (const f of ['ceo_stage_transfers.sql', 'ceo_stage_transfers_v2.sql', 'ceo_events_speaker_fix.sql', 'ceo_events_sync_from_stage.sql', 'octo_accounts_fix.sql', 'sdr_monthly_2026.sql']) {
  try {
    const sqlFile = readFileSync(join(__dirname, '..', 'seeds', f), 'utf8');
    db.exec(sqlFile);
    console.log('转出回填 SQL 已执行：' + f);
  } catch (e) {
    console.log('转出回填 SQL 跳过 ' + f + '：' + e.message);
  }
}

const s1 = db.prepare('SELECT COUNT(*) c FROM ceo_customer_stage').get().c;
const s2 = db.prepare('SELECT COUNT(*) c FROM ceo_event_weiban').get().c;
const s3 = db.prepare('SELECT COUNT(*) c FROM ceo_event_weiban WHERE event_id IN (11,12)').get().c;

console.log(`写入 stage: ${n1} 行（表内共 ${s1}）`);
console.log(`补 weiban: ${n2} 行（表内共 ${s2}，其中 event 11/12 共 ${s3}）`);
for (const r of db.prepare(`SELECT stage, COUNT(*) c FROM ceo_customer_stage GROUP BY stage`).all()) {
  console.log(`  ${r.stage}: ${r.c}`);
}
db.close();
