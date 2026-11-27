// 2026 媒介力学论坛（上海7月 + 广州场9/3）线下活动线索导入（幂等，--force 清空重导）
import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database(path.join(__dirname,'..','data','mkt-crm.db'));
db.pragma('journal_mode = WAL');
const CAMPAIGN='2026媒介力学论坛';
const src = JSON.parse(fs.readFileSync('/Users/mlamp/.openclaw/workspace-xiaochun/temp/mediachem_gz_1126.json','utf8'));
const force = process.argv.includes('--force');
if (force) { const d=db.prepare('DELETE FROM marketing_campaign_leads WHERE campaign_name=?').run(CAMPAIGN); console.log('清空旧数据', d.changes); }
const ins = db.prepare(`INSERT OR IGNORE INTO marketing_campaign_leads
 (created_date, industry_raw, contact_name, company_name, needs_text, campaign_name, registrar,
  phone, province, city, industry_group, product_interest, source_type, customer_type)
 VALUES (@created_date,@industry_raw,@contact_name,@company_name,@needs_text,@campaign_name,@registrar,
  @phone,@province,@city,@industry_group,@product_interest,@source_type,@customer_type)`);
let ok=0, skip=0;
db.transaction(()=>{ for (const r of src){ const res=ins.run({...r, campaign_name:CAMPAIGN, province:'广东省', city:'广州市', source_type:'线下活动'}); res.changes?ok++:skip++; } })();
console.log(`活动【${CAMPAIGN}】入库 ${ok} 条，去重跳过 ${skip} 条`);
console.log(db.prepare('SELECT industry_group k, COUNT(*) c FROM marketing_campaign_leads WHERE campaign_name=? GROUP BY 1 ORDER BY 2 DESC').all(CAMPAIGN));
