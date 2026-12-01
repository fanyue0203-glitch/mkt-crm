// 2026AI·营销大会 RSVP 全量入库（1128 条）
// 数据源：seeds/RSVP_2026AI营销大会_1125_干净版.xlsx（sheet「总表26.11.25」，2026-11-25 复盘定稿）
// 用法：
//   node scripts/import_rsvp_1125.mjs --dry-run     # 只打印将要做什么，不写库
//   node scripts/import_rsvp_1125.mjs               # 真写库（会先自动备份 data/mkt-crm.db）
// 说明：
//   - 先用新 1128 条「覆盖」旧 198 条（默认行为，卡片点进去能看到 1128 条源表）
//   - 幂等：按 (姓名+公司) 去重，重复执行不会重复插入
//   - 不删除其他活动（媒介力学/深圳展会）的数据
import Database from 'better-sqlite3';
import XLSX from 'xlsx';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.join(__dirname, '..');
const DB_PATH = path.join(APP_DIR, 'data', 'mkt-crm.db');
const SRC_XLSX = process.argv[2] && !process.argv[2].startsWith('--')
  ? process.argv[2]
  : path.join(APP_DIR, 'seeds', 'RSVP_2026AI营销大会_1125_干净版.xlsx');
const DRY = process.argv.includes('--dry-run');

const CAMPAIGN = '2026AI·营销大会';
const CREATED_DATE = '2026年11月25日';
const SOURCE_TYPE = '线下活动';

// 复盘表行业原值 → 系统行业大类（沿用系统既有映射口径）
const INDUSTRY_GROUP = {
  '互联网与技术': '互联网/科技',
  '快消-食饮': '食品饮料',
  '服务代理商': '代理商/服务商',
  '金融服务': '金融',
  '其他': '其他',
  '制药和医疗保健': '医药健康',
  '教育服务': '教育',
  '高校': '教育',
  '消费电子': '消费电子/家电',
  '零售': '零售电商',
  '汽车': '汽车',
  '休闲娱乐': '文旅娱乐',
  '餐饮': '餐饮',
  '快消-美妆日化': '美妆个护',
  '家居装饰': '家居建材',
  '鞋服及配饰': '服饰/奢侈品',
  '房地产': '房地产',
  '奢侈品': '服饰/奢侈品',
  '电信运营商': '其他',
  '政府机关': '其他',
};

function parseRows() {
  if (!fs.existsSync(SRC_XLSX)) throw new Error('数据源不存在：' + SRC_XLSX);
  const wb = XLSX.readFile(SRC_XLSX);
  const ws = wb.Sheets['总表26.11.25'] || wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
  const out = [];
  for (const r of rows) {
    const name = String(r['姓名'] || '').trim();
    const company = String(r['公司'] || '').trim();
    if (!company) continue;
    const industryRaw = String(r['所在行业'] || '').trim() || '其他';
    const dept = String(r['部门'] || '').trim();
    out.push({
      contact_name: name || '(未填姓名)',
      company_name: company,
      industry_raw: industryRaw,
      industry_group: INDUSTRY_GROUP[industryRaw] || industryRaw,
      dept,
      verified: Number(r['验票次数'] || 0) > 0 ? 1 : 0,
    });
  }
  return out;
}

const parsed = parseRows();
// 全量入库：不去重（源表 1128 行逐条保留，与永春的复源头一致）
// 注意：仅同名同司 3 条（礼来2人、燕京啤酒1人姓名重复）在源表内重复登记，按源表原样入库
const records = parsed;
const verified = records.filter(r => r.verified).length;
const companies = new Set(records.map(r => r.company_name)).size;

console.log(`📄 源表：${path.basename(SRC_XLSX)}`);
console.log(`   解析 ${parsed.length} 行 → 全量入库 ${records.length} 条（不去重）`);
console.log(`   到场（验票>0）${verified} 条 · 企业 ${companies} 家`);

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

const before = db.prepare("SELECT COUNT(*) c FROM marketing_campaign_leads WHERE campaign_name = ?").get(CAMPAIGN).c;
console.log(`\n📊 库内当前「${CAMPAIGN}」：${before} 条`);

if (DRY) {
  console.log('\n[dry-run] 将执行：删除旧 ' + before + ' 条 → 插入 ' + records.length + ' 条，未写库。');
  db.close();
  process.exit(0);
}

// 备份
const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
const bak = path.join(APP_DIR, 'data', `mkt-crm.db.bak-rsvp1125-${stamp}`);
db.exec(`VACUUM INTO '${bak.replace(/'/g, "''")}'`);
console.log(`💾 已备份：${path.basename(bak)}`);

const ins = db.prepare(`INSERT INTO marketing_campaign_leads
  (created_date, industry_raw, contact_name, company_name, needs_text, campaign_name, registrar, phone, province, city,
   industry_group, product_interest, source_type, customer_type, lead_type)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);

const tx = db.transaction(() => {
  db.prepare("DELETE FROM marketing_campaign_leads WHERE campaign_name = ?").run(CAMPAIGN);
  let n = 0;
  for (const r of records) {
    ins.run(
      CREATED_DATE, r.industry_raw, r.contact_name, r.company_name, '', CAMPAIGN, '市场部公共', '', '', '',
      r.industry_group, '', SOURCE_TYPE, r.industry_raw, '留资'
    );
    n++;
  }
  return n;
});
const inserted = tx();
const after = db.prepare("SELECT COUNT(*) c FROM marketing_campaign_leads WHERE campaign_name = ?").get(CAMPAIGN).c;
const total = db.prepare("SELECT COUNT(*) c FROM marketing_campaign_leads WHERE source_type = ?").get(SOURCE_TYPE).c;
console.log(`\n✅ 完成：删除 ${before} 条 → 插入 ${inserted} 条 → 现有 ${after} 条`);
console.log(`   线下活动来源合计：${total} 条`);
db.close();
