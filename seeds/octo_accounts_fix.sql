-- Octo 大客户成交口径修正（2026-12-01 玉平确认：成交客户 4 家，吉利也是成交客户）
UPDATE accounts
   SET customer_stage = '已签约'
 WHERE id = 5 AND company_name LIKE '%吉利%';
