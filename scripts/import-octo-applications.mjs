// 导入 Octo 内测组织申请表（300 行）→ octo_applications，并按活动回写 ceo_events 的申请/开通
import { readFileSync } from 'fs';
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

db.exec(`
CREATE TABLE IF NOT EXISTS octo_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  activity TEXT DEFAULT '',
  applicant TEXT DEFAULT '',
  name TEXT DEFAULT '',
  email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  org_name TEXT DEFAULT '',
  org_seats TEXT DEFAULT '',
  audit_result TEXT DEFAULT '',
  passed INTEGER DEFAULT 0,
  source_raw TEXT DEFAULT '',
  apply_time TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now','localtime')),
  UNIQUE(phone, apply_time, org_name)
);
`);
db.exec('CREATE INDEX IF NOT EXISTS idx_octo_app_activity ON octo_applications(activity)');
db.exec('CREATE INDEX IF NOT EXISTS idx_octo_app_passed ON octo_applications(passed)');

const raw = readFileSync(join(__dirname, '..', 'seeds', 'octo_applications.csv'), 'utf8').replace(/^\uFEFF/, '');
const rows = parseCsv(raw);
const head = rows.shift();
const ix = (n) => head.indexOf(n);

const ins = db.prepare(`
  INSERT OR IGNORE INTO octo_applications
    (activity, applicant, name, email, phone, org_name, org_seats, audit_result, passed, source_raw, apply_time)
  VALUES (@activity,@applicant,@name,@email,@phone,@org_name,@org_seats,@audit_result,@passed,@source_raw,@apply_time)
`);

let added = 0;
const tx = db.transaction((list) => {
  for (const r of list) {
    const res = ins.run({
      activity: r[ix('activity')] || '其他渠道（非活动）',
      applicant: r[ix('applicant')] || '',
      name: r[ix('name')] || '',
      email: r[ix('email')] || '',
      phone: r[ix('phone')] || '',
      org_name: r[ix('org_name')] || '',
      org_seats: r[ix('org_seats')] || '',
      audit_result: r[ix('audit_result')] || '',
      passed: Number(r[ix('passed')] || 0),
      source_raw: r[ix('source_raw')] || '',
      apply_time: r[ix('apply_time')] || '',
    });
    added += res.changes;
  }
});
tx(rows);

// 按活动回写 ceo_events：申请 = 该活动申请条数，开通 = passed=1 条数
const acts = db.prepare('SELECT activity, COUNT(*) c, SUM(passed) p FROM octo_applications GROUP BY activity').all();
const upd = db.prepare('UPDATE ceo_events SET registrations=?, activations=?, updated_at=datetime(\'now\',\'localtime\') WHERE name=?');
for (const a of acts) {
  if (a.activity.startsWith('其他渠道')) continue;
  upd.run(a.c, a.p || 0, a.activity);
}

const total = db.prepare('SELECT COUNT(*) c FROM octo_applications').get().c;
const passed = db.prepare('SELECT COUNT(*) c FROM octo_applications WHERE passed=1').get().c;
console.log(`octo_applications: 新增 ${added} 条，总计 ${total} 条（通过 ${passed} 条）`);
for (const a of acts) console.log(`  ${a.activity}: 申请 ${a.c} / 开通 ${a.p || 0}`);
db.close();
