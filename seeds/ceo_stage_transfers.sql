-- CEO 客户级漏斗：转出阶段回填（2026-12-01）
-- 依据：leads 表按「姓名 + 手机」精确匹配，只有 2 条能对上；其余 3 人在 CRM 转出线索里查无记录
-- 幂等：重复执行结果一致

-- 李端 / 成都爱游智学科技有限公司 / 19981408910 → lead 3139（转出 2026-05-25）
UPDATE ceo_customer_stage
   SET stage = '已转出',
       transfer_time = '2026-05-25',
       transfer_lead_id = '3139',
       transfer_company = '成都爱游智学科技有限公司',
       match_basis = COALESCE(NULLIF(match_basis,''),'微信昵称匹配') || '；转出按手机号命中 leads.id=3139',
       updated_at = datetime('now','localtime')
 WHERE phone = '19981408910' OR nickname = '李端';

-- 朱江 / 北京仁达企业管理咨询有限公司 / 13552522356 → lead 2569（转出 2026-06-26）
UPDATE ceo_customer_stage
   SET stage = '已转出',
       transfer_time = '2026-06-26',
       transfer_lead_id = '2569',
       transfer_company = '北京仁达企业管理咨询有限公司',
       match_basis = COALESCE(NULLIF(match_basis,''),'微信昵称匹配') || '；转出按手机号命中 leads.id=2569',
       updated_at = datetime('now','localtime')
 WHERE phone = '13552522356' OR nickname = '朱江';

-- 马先生 / 北京千丁智能技术有限公司 / 15801629431 → CRM 无对应转出线索
UPDATE ceo_customer_stage
   SET match_basis = COALESCE(NULLIF(match_basis,''),'微信昵称匹配') || '；转出线索未在 CRM 匹配到（手机号 15801629431 查无记录）',
       updated_at = datetime('now','localtime')
 WHERE phone = '15801629431';

-- 史女士 / 同程网络科技股份有限公司 / 15906139064 → CRM 无对应转出线索
UPDATE ceo_customer_stage
   SET match_basis = COALESCE(NULLIF(match_basis,''),'微信昵称匹配') || '；转出线索未在 CRM 匹配到（手机号 15906139064 查无记录）',
       updated_at = datetime('now','localtime')
 WHERE phone = '15906139064';
