-- CEO 客户级漏斗：转出阶段按「原始报告口径」修正（2026-12-01 第二版）
-- 依据：src/data/ceoReport.json 的 transfers 列表（章鱼烧《CEO获客取数逻辑》2026-09-23）
--   朱江   北京仁达企业管理咨询   → leads 2569  2026-06-26
--   马先生 南京新街口百货商店     → leads 2661  2026-08-14
--   李端   成都爱游智学科技       → leads 3139  2026-05-25
--   史女士 杭州海康威视数字技术   → leads 2633  2026-07-25（同公司线索联系人为 Kevin）
--   贾祥轩 宇通客车股份           → leads 2456  2026-05-25
-- 说明：千寻底表把「马先生」记成千丁智能、把「史女士」记成同程网络，与原始报告不一致，此处以原始报告为准

-- 马先生（tomma）：改回南京新街口，标已转出
UPDATE ceo_customer_stage
   SET company_name = '南京新街口百货商店股份有限公司',
       phone = '15851881596',
       stage = '已转出',
       transfer_time = '2026-08-14',
       transfer_lead_id = '2661',
       transfer_company = '南京新街口百货商店股份有限公司',
       match_basis = '原始报告口径：马先生=南京新街口；底表原记千丁智能有误；转出命中 leads.id=2661',
       updated_at = datetime('now','localtime')
 WHERE nickname = 'tomma' OR (contact_name = '马先生' AND activity LIKE '%晚点%');

-- 史女士（Candy）：改回海康威视，标已转出（CRM 同公司线索联系人为 Kevin）
UPDATE ceo_customer_stage
   SET company_name = '杭州海康威视数字技术股份有限公司',
       stage = '已转出',
       transfer_time = '2026-07-25',
       transfer_lead_id = '2633',
       transfer_company = '杭州海康威视数字技术股份有限公司',
       match_basis = '原始报告口径：史女士=海康威视；CRM 同公司线索联系人为 Kevin；转出命中 leads.id=2633',
       updated_at = datetime('now','localtime')
 WHERE nickname = 'Candy' OR (contact_name = '史女士' AND activity LIKE '%晚点%');

-- 贾祥轩（混沌学院，底表缺失）：补一行并标已转出
INSERT INTO ceo_customer_stage
  (activity, nickname, contact_name, company_name, phone, stage, add_time, apply_time, open_time,
   transfer_time, transfer_lead_id, transfer_company, match_basis, updated_at)
SELECT '混沌学院', '贾祥轩', '贾祥轩', '宇通客车股份有限公司', '15225197528', '已转出', '无活码', '', '',
       '2026-05-25', '2456', '宇通客车股份有限公司',
       '原始报告口径：混沌学院·贾祥轩（外部渠道，疑似混沌同学）；转出命中 leads.id=2456',
       datetime('now','localtime')
WHERE NOT EXISTS (SELECT 1 FROM ceo_customer_stage WHERE nickname = '贾祥轩' AND activity = '混沌学院');

-- 朱江 / 李端：补一句原始报告口径说明（幂等）
UPDATE ceo_customer_stage
   SET match_basis = '原始报告口径：《晚点》头条·朱江；转出命中 leads.id=2569',
       updated_at = datetime('now','localtime')
 WHERE nickname = '朱江';

UPDATE ceo_customer_stage
   SET match_basis = '原始报告口径：《晚点》头条·李端；转出命中 leads.id=3139',
       updated_at = datetime('now','localtime')
 WHERE nickname = '李端';
