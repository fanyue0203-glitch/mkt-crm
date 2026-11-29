-- 2026-11-29 搭子君：marketing_campaign_leads 新增数据性质字段（线索 / 活动留资）
ALTER TABLE marketing_campaign_leads ADD COLUMN lead_type TEXT DEFAULT '';

-- 存量：有产品意向 = 线索；无产品意向 = 活动留资
UPDATE marketing_campaign_leads SET lead_type='线索'
 WHERE COALESCE(product_interest,'') <> '';
UPDATE marketing_campaign_leads SET lead_type='留资'
 WHERE COALESCE(product_interest,'') = '';
