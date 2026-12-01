-- 让 CEO 活动看板的「申请/开通/转出」与客户级底表逐活动匹配（2026-12-01）
-- 1) 先把腾讯生态(11)、中欧绍兴(12) 的微伴客户补进阶段表（底表原先只覆盖 8 场）
INSERT INTO ceo_customer_stage
  (activity, nickname, contact_name, company_name, phone, stage, add_time, match_basis, updated_at)
SELECT e.name, w.nickname, '', '', '', '加微', w.add_time,
       '微伴事件表导入（' || COALESCE(w.add_channel,'') || '）',
       datetime('now','localtime')
  FROM ceo_event_weiban w
  JOIN ceo_events e ON e.id = w.event_id
 WHERE w.event_id IN (11, 12)
   AND NOT EXISTS (
     SELECT 1 FROM ceo_customer_stage s
      WHERE s.activity = e.name AND s.nickname = w.nickname
   );

-- 2) 用阶段表回写每场活动的四个数（加微 / 申请 / 开通 / 转出）
--    漏斗必须单调：申请 = 已申请OCTO + 已开通 + 已转出（累计进入申请环节）
--                  开通 = 已开通 + 已转出（转出的人此前必然开通过）
--                  转出 = 已转出
--    这样 申请 >= 开通 >= 转出，且 20 + 97 + 5 = 122、97 + 5 = 102 可与 Octo 后台口径对上
UPDATE ceo_events
   SET wechat_followers = CASE
         WHEN (SELECT COUNT(*) FROM ceo_event_weiban w WHERE w.event_id = ceo_events.id) > 0
           THEN (SELECT COUNT(*) FROM ceo_event_weiban w WHERE w.event_id = ceo_events.id)
         ELSE (SELECT COUNT(*) FROM ceo_customer_stage s
                WHERE s.activity = ceo_events.name
                  AND s.stage = '加微'
                  AND COALESCE(s.add_time,'') NOT IN ('', '无活码'))
       END,
       registrations = (
         SELECT COUNT(*) FROM ceo_customer_stage s
          WHERE s.activity = ceo_events.name AND s.stage IN ('已申请OCTO','已开通','已转出')
       ),
       activations = (
         SELECT COUNT(*) FROM ceo_customer_stage s
          WHERE s.activity = ceo_events.name AND s.stage IN ('已开通','已转出')
       ),
       sql_count = (
         SELECT COUNT(*) FROM ceo_customer_stage s
          WHERE s.activity = ceo_events.name AND s.stage = '已转出'
       ),
       updated_at = datetime('now','localtime')
 WHERE EXISTS (SELECT 1 FROM ceo_customer_stage s WHERE s.activity = ceo_events.name);
