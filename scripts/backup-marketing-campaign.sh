#!/bin/bash
# 市场营销活动获客 数据备份（每日）
set -euo pipefail
umask 077
APP_DIR="${APP_DIR:-/opt/mkt-crm}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/mkt-crm}"
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
exec 9>"$BACKUP_DIR/marketing-backup.lock"
flock -n 9 || { echo "已有备份任务运行中"; exit 0; }
STAMP=$(date +%Y%m%d-%H%M%S)
cd "$APP_DIR"
test -f data/mkt-crm.db || { echo "数据库不存在：$APP_DIR/data/mkt-crm.db" >&2; exit 1; }
sqlite3 data/mkt-crm.db ".timeout 30000" ".backup '$BACKUP_DIR/mkt-crm-$STAMP.db'"
test "$(sqlite3 -readonly "$BACKUP_DIR/mkt-crm-$STAMP.db" 'PRAGMA integrity_check;')" = ok
node -e "
const D=require('better-sqlite3');
const db=new D('$BACKUP_DIR/mkt-crm-$STAMP.db',{readonly:true});
if (!db.prepare('SELECT 1 FROM sqlite_master WHERE type=? AND name=?').get('table', 'marketing_campaign_leads')) {
  db.close();
  console.log('完整数据库已备份，尚无营销线索表，跳过 CSV 导出');
  process.exit(0);
}
const rows=db.prepare('SELECT * FROM marketing_campaign_leads').all();
const cols=['created_date','industry_group','industry_raw','contact_name','company_name','needs_text','campaign_name','source_type','product_interest','registrar','phone','province','city'];
const esc=v=>'\"'+String(v??'').replace(/\"/g,'\"\"')+'\"';
const out=[cols.join(',')].concat(rows.map(r=>cols.map(c=>esc(r[c])).join(',')));
require('fs').writeFileSync('$BACKUP_DIR/marketing-campaign-leads-$STAMP.csv','\uFEFF'+out.join('\n'));
console.log('backup rows:',rows.length);
db.close();
"
find "$BACKUP_DIR" -maxdepth 1 -type f -name "mkt-crm-*.db" -mmin +43200 -delete
find "$BACKUP_DIR" -maxdepth 1 -type f -name "marketing-campaign-leads-*.csv" -mmin +43200 -delete
echo "备份成功：$BACKUP_DIR/mkt-crm-$STAMP.db"
