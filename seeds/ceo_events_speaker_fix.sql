-- 修正 CEO 获客活动主讲人（2026-12-01 玉平确认）
-- 外滩大会（id=7）主讲人是姜平，不是吴明辉；腾讯生态合作伙伴大会（id=11）本来就是姜平
UPDATE ceo_events
   SET key_messages = '姜平',
       topic = 'CEO获客·姜平出席',
       updated_at = datetime('now','localtime')
 WHERE id = 7;

UPDATE ceo_events
   SET key_messages = '姜平',
       topic = 'CEO获客·姜平出席',
       updated_at = datetime('now','localtime')
 WHERE id = 11;

-- CAIO峰会（id=5）主讲人是刘静（2026-12-01 玉平确认）
UPDATE ceo_events
   SET key_messages = '刘静',
       topic = 'CEO获客·刘静出席',
       updated_at = datetime('now','localtime')
 WHERE id = 5;
