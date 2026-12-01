-- 2026 年月度口径（来源：玉平《线索数据-新.xlsx》2026 年 1-11 月，2026-12-01 核定）
-- 用途：SDR 数据看板的月度趋势与 KPI 汇总，保证 Σ月度 == KPI 总量
INSERT INTO sdr_monthly_stats (month, inbound, valid, transferred, claimed, deals, won, updated_at) VALUES
  ('2026-01', 692, 417,  76, 0, 0, 0, datetime('now','localtime')),
  ('2026-02', 191, 149,  44, 0, 0, 0, datetime('now','localtime')),
  ('2026-03', 339, 244,  73, 0, 0, 0, datetime('now','localtime')),
  ('2026-04', 351, 187,  77, 0, 0, 0, datetime('now','localtime')),
  ('2026-05', 437, 364,  66, 0, 0, 0, datetime('now','localtime')),
  ('2026-06', 364, 335,  75, 0, 0, 0, datetime('now','localtime')),
  ('2026-07', 391, 387,  62, 0, 0, 0, datetime('now','localtime')),
  ('2026-08', 457, 444,  59, 0, 0, 0, datetime('now','localtime')),
  ('2026-09', 249, 230,  60, 0, 0, 0, datetime('now','localtime')),
  ('2026-10', 363, 308,  53, 0, 0, 0, datetime('now','localtime')),
  ('2026-11', 285, 282,  54, 0, 0, 0, datetime('now','localtime'))
ON CONFLICT(month) DO UPDATE SET
  inbound = excluded.inbound,
  valid = excluded.valid,
  transferred = excluded.transferred,
  updated_at = datetime('now','localtime');

-- 2026 年之后（12 月）若已有历史行，保留原值不动
