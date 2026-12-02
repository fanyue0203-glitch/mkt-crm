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

// ===== 用「活动明细」去匹配申请表，得出每场活动谁申请了、谁开通了 =====
const normName = (v) => String(v || '')
  .replace(/@微信/g, '')
  .replace(/[\s\u3000]/g, '')
  .replace(/[（(].*?[)）]/g, '')
  .trim();

const apps = db.prepare('SELECT id, phone, name, applicant, apply_time, passed FROM octo_applications').all();
const byPhone = new Map();
const byName = new Map();
for (const a of apps) {
  const p = String(a.phone || '').trim();
  if (p) byPhone.set(p, a);
  const n = normName(a.name);
  if (n && !byName.has(n)) byName.set(n, a);
  const ap = normName(a.applicant);
  if (ap && !byName.has(ap)) byName.set(ap, a);
}

function findApp(phone, name, nickname) {
  const p = String(phone || '').trim();
  if (p && byPhone.has(p)) return byPhone.get(p);
  for (const cand of [name, nickname]) {
    const n = normName(cand);
    if (!n) continue;
    if (byName.has(n)) return byName.get(n);
    if (n.length >= 2) {
      for (const [k, v] of byName) {
        if (k.length >= 2 && (k.slice(0, 2) === n.slice(0, 2))) return v;
      }
    }
  }
  return null;
}

const stageRows = db.prepare('SELECT id, activity, nickname, contact_name, phone, stage, apply_time, open_time FROM ceo_customer_stage').all();
const setApply = db.prepare("UPDATE ceo_customer_stage SET apply_time = ?, match_basis = COALESCE(NULLIF(match_basis,''),'微信昵称匹配') || '；Octo申请表命中' , updated_at = datetime('now','localtime') WHERE id = ?");
const setOpen = db.prepare("UPDATE ceo_customer_stage SET open_time = ?, stage = CASE WHEN stage = '加微' THEN '已开通' ELSE stage END, updated_at = datetime('now','localtime') WHERE id = ?");

let mApply = 0, mOpen = 0;
const perAct = new Map();
for (const r of stageRows) {
  const hit = findApp(r.phone, r.contact_name, r.nickname);
  if (!hit) continue;
  const t = hit.apply_time || '';
  setApply.run(t, r.id);
  mApply++;
  if (hit.passed) { setOpen.run(t, r.id); mOpen++; }
  const k = r.activity;
  const cur = perAct.get(k) || { apply: 0, open: 0 };
  cur.apply++; if (hit.passed) cur.open++;
  perAct.set(k, cur);
}

// 按活动回写 ceo_events（申请 = 明细命中申请表的条数，开通 = 其中通过的）
const upd = db.prepare("UPDATE ceo_events SET registrations = ?, activations = ?, updated_at = datetime('now','localtime') WHERE name = ?");
for (const [act, v] of perAct) upd.run(v.apply, v.open, act);

console.log(`匹配结果：明细命中申请 ${mApply} 条，其中开通 ${mOpen} 条`);
for (const [act, v] of [...perAct].sort((a, b) => b[1].apply - a[1].apply)) {
  console.log(`  ${act}: 申请 ${v.apply} / 开通 ${v.open}`);
}

const total = db.prepare('SELECT COUNT(*) c FROM octo_applications').get().c;
const passed = db.prepare('SELECT COUNT(*) c FROM octo_applications WHERE passed=1').get().c;
console.log(`octo_applications: 新增 ${added} 条，总计 ${total} 条（通过 ${passed} 条）`);

db.close();
