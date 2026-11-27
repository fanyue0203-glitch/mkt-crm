import React, { useEffect, useState } from 'react';

const fmt = n => (n === undefined || n === null ? '-' : Number(n).toLocaleString());
const pct = v => (v === undefined || v === null ? '-' : `${(v * 100).toFixed(1)}%`);

// 静态数据源：构建产物中 public/event-review/2026ai.json
const SOURCES = ['/event-review/2026ai.json'];

// 数据源与截止时间（页面显式标注，不藏脚注）
const DATA_SOURCE = {
  regLine: '活动行导出 · 截至 2026-11-27 11:30',
  attLine: '纸质签到表 + VIP/媒体名单 · 截至 2026-11-25 现场',
  nonCrm: '本页数据源：活动行导出 + 纸质签到表 + VIP/媒体名单，未与 CRM 打通，不代表商机。',
};

// ===== 四层漏斗：留资 / 到场 / 现场互动 / 商机（不跨层换算）=====
const LAYERS = [
  {
    key: 'L1',
    name: '留资',
    en: 'Registration',
    meaning: '报名并留下联系方式。只说明触达面，不说明兴趣，也不说明是否了解过产品。',
    value: '1128',
    unit: '条',
    source: DATA_SOURCE.regLine,
    tone: 'l1',
    status: 'measured',
  },
  {
    key: 'L2',
    name: '到场',
    en: 'Attendance',
    meaning: '愿意花时间来到现场。比留资强，但仍只是「有兴趣来看」，够不上线索。',
    value: '470',
    unit: '人',
    source: DATA_SOURCE.attLine,
    tone: 'l2',
    status: 'measured',
  },
  {
    key: 'L3',
    name: '现场互动',
    en: 'On-site Engagement',
    meaning: '是否在展位停留、是否询问产品、问了什么、是否留下具体需求。系统当前无字段可回答。',
    value: '未采集',
    unit: '',
    source: '展位记录仅覆盖 50 条交谈记录，绝大多数到场者无记录',
    tone: 'l3',
    status: 'missing',
  },
  {
    key: 'L4',
    name: '商机',
    en: 'Opportunity',
    meaning: '由市场部/销售导入并确认的线索与商机。未经导入确认，一律不计入。',
    value: '7',
    unit: '条',
    source: '现场记录表内标记商机 · 不代表已完成 CRM 建档',
    tone: 'l4',
    status: 'imported',
  },
];

function Funnel() {
  return (
    <div className="mc-card">
      <div className="mc-card-head">
        <div>
          <h3>四层口径：留资 → 到场 → 现场互动 → 商机</h3>
          <p className="mc-sub">
            四层不是逐级换算关系，各层独立统计、分母不同。第三层当前测不到，故不做任何转化率推算。
          </p>
        </div>
      </div>
      <div className="ev-layers">
        {LAYERS.map(l => (
          <div key={l.key} className={`ev-layer ${l.tone}`}>
            <div className="ev-layer-hd">
              <span className="ev-layer-tag">{l.key}</span>
              <span className="ev-layer-name">{l.name}</span>
              <span className="ev-layer-en">{l.en}</span>
              {l.status === 'missing' && <span className="ev-layer-badge miss">未采集</span>}
              {l.status === 'imported' && <span className="ev-layer-badge imp">需导入确认</span>}
            </div>
            <div className={`ev-layer-val ${l.status === 'missing' ? 'miss' : ''}`}>
              {l.value}{l.unit && <span className="ev-layer-unit">{l.unit}</span>}
            </div>
            <div className="ev-layer-mean">{l.meaning}</div>
            <div className="ev-layer-src">
              <i className="ev-layer-dot" />{l.source}
            </div>
          </div>
        ))}
      </div>
      <div className="ev-foot">
        特别说明：<b>1128 条为报名留资，不等于线索</b>；<b>470 到会不等于意向</b>；系统内历史留存的 1121 条记录为报名名单导入池（其中 948 条无产品意向标签），
        仅用于渠道/区域归因，<b>不作为线索或商机口径使用</b>。真实线索与商机一律以市场部导入并确认的记录为准。
      </div>
    </div>
  );
}

async function loadData() {
  let lastErr = null;
  for (const url of SOURCES) {
    try {
      const r = await fetch(url, { cache: 'no-cache' });
      if (!r.ok) { lastErr = new Error(`${url} → HTTP ${r.status}`); continue; }
      const txt = await r.text();
      if (/^\s*<!doctype html/i.test(txt)) { lastErr = new Error(`${url} 返回了 HTML（静态目录未生效）`); continue; }
      return JSON.parse(txt);
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('复盘数据加载失败');
}

// ===== 横向榜单 =====
function RankBars({ title, sub, items, color = '#2563eb', footer }) {
  const top = Math.max(1, ...items.map(i => i.count));
  return (
    <div className="mc-card">
      <div className="mc-card-head">
        <div>
          <h3>{title}</h3>
          {sub && <p className="mc-sub">{sub}</p>}
        </div>
      </div>
      {(!items || !items.length) ? (
        <div className="reg-empty">暂无数据</div>
      ) : (
        <div className="reg-rank-list">
          {items.map((it, i) => (
            <div className="reg-rank-row" key={it.value}>
              <span className={`reg-rank-no ${i < 3 ? 'hot' : ''}`}>{i + 1}</span>
              <span className="reg-rank-name" title={it.value}>{it.value}</span>
              <span className="reg-rank-bar">
                <i style={{ width: `${Math.max(2, (it.count / top) * 100)}%`, background: i < 3 ? color : `${color}99` }} />
              </span>
              <b className="reg-rank-num" style={{ color }}>{fmt(it.count)}</b>
              <span className="reg-rank-unit">{it.unit || '人'}</span>
              {it.extra && <span className="reg-rank-valid">{it.extra}</span>}
            </div>
          ))}
        </div>
      )}
      {footer && <div className="ev-foot">{footer}</div>}
    </div>
  );
}

// ===== 双维度表（报名/到会/到会率）=====
function DimTable({ rows, firstCol, sub }) {
  return (
    <div className="mc-table-scroll ev-table">
      <table className="mc-otable">
        <thead>
          <tr><th>{firstCol}</th><th className="ev-num">报名</th><th className="ev-num">到会</th><th className="ev-num">到会率</th><th style={{ width: 160 }}>到会率对比</th></tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const rate = r.rate || 0;
            const tone = rate >= 0.5 ? '#34d399' : rate >= 0.35 ? '#60a5fa' : rate >= 0.25 ? '#fbbf24' : '#f87171';
            return (
              <tr key={r.key}>
                <td title={r.key}>{r.key}</td>
                <td className="ev-num">{fmt(r.reg)}</td>
                <td className="ev-num"><b>{fmt(r.att)}</b></td>
                <td className="ev-num" style={{ color: tone, fontWeight: 700 }}>{pct(rate)}</td>
                <td>
                  <span className="ev-ratebar"><i style={{ width: `${Math.min(100, rate * 100)}%`, background: tone }} /></span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {sub && <div className="ev-foot">{sub}</div>}
    </div>
  );
}

// ===== 到会构成 =====
function Composition({ items, total }) {
  const colors = ['#3b82f6', '#8b5cf6', '#06b6d4'];
  return (
    <div className="mc-card">
      <div className="mc-card-head">
        <div>
          <h3>到会人员构成</h3>
          <p className="mc-sub">按到会身份拆分，合计 {fmt(total)} 人 · {DATA_SOURCE.attLine}</p>
        </div>
      </div>
      <div className="mc-card-body">
        <div className="ev-stack">
          {items.map((it, i) => (
            <span key={it.label} className="ev-stack-seg"
              style={{ width: `${it.pct * 100}%`, background: colors[i % colors.length] }}
              title={`${it.label} ${fmt(it.value)} 人（${pct(it.pct)}）`} />
          ))}
        </div>
        <div className="ev-legend">
          {items.map((it, i) => (
            <div key={it.label} className="ev-legend-item">
              <i style={{ background: colors[i % colors.length] }} />
              <span className="ev-legend-l">{it.label}</span>
              <b className="ev-legend-v">{fmt(it.value)}</b>
              <span className="ev-legend-p">{pct(it.pct)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ===== 结论/反思卡片 =====
function PointCard({ title, sub, items, tone }) {
  return (
    <div className="mc-card">
      <div className="mc-card-head"><div><h3>{title}</h3>{sub && <p className="mc-sub">{sub}</p>}</div></div>
      <div className="ev-points">
        {items.map((it, i) => (
          <div key={i} className={`ev-point ${tone}`}>
            <div className="ev-point-t">{it.title}</div>
            <div className="ev-point-d">{it.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function EventReview() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    loadData().then(d => { if (alive) setData(d); }).catch(e => { if (alive) setErr(e.message || String(e)); });
    return () => { alive = false; };
  }, []);

  if (err) {
    return (
      <div className="mc-page">
        <div className="empty-state">
          <div className="icon">⚠️</div>
          <p>{err}</p>
        </div>
      </div>
    );
  }
  if (!data) return <div style={{ textAlign: 'center', padding: 60, color: 'var(--text-muted)' }}>⏳ 加载复盘数据...</div>;

  const { event, kpi, attendComposition, zones, industries, positions, companies, conclusions, reflections, nextSteps, dataNotes } = data;

  const industryItems = industries.slice(0, 12).map(z => ({ value: z.industry, count: z.att, extra: `${fmt(z.companies)} 家 · ${pct(z.rate)}` }));
  const positionItems = positions.slice(0, 14).map(z => ({ value: z.position, count: z.att, extra: `报名 ${fmt(z.reg)}` }));
  const companyItems = companies.slice(0, 20).map(c => ({ value: c.company, count: c.reg, unit: '报名', extra: `到会 ${fmt(c.att)}` }));
  const attTotal = attendComposition.reduce((s, i) => s + i.value, 0);

  return (
    <div className="mc-page reg-page">
      {/* 头部 */}
      <div className="reg-head">
        <div>
          <h2>{event.title}</h2>
          <p className="mc-sub">
            {event.sub} · {event.date} · {event.owner}
          </p>
          <p className="mc-sub" style={{ marginTop: 8, color: '#93c5fd' }}>
            {DATA_SOURCE.nonCrm}
          </p>
        </div>
        <div className="reg-countdown">
          <div className="reg-cd-num">{pct(kpi.rate)}</div>
          <div className="reg-cd-txt">整体到会率</div>
        </div>
      </div>

      {/* ① 完整复盘报告（置顶：汇报优先） */}
      <div className="mc-card">
        <div className="mc-card-head">
          <div>
            <h3>完整版阶段性复盘报告</h3>
            <p className="mc-sub">
              大会概况 / 来宾分析 / 线索与商机·展位 / 调研与现场反馈 / 传播表现 / 后续安排 · 编制版本 2026.11.27
            </p>
          </div>
          <div className="ev-actions">
            <a className="ev-btn primary" href="/marketing-campaign/summary-report.html?embed=1" target="_blank" rel="noopener">在系统内打开</a>
            <a className="ev-btn" href="/marketing-campaign/summary-report.html" target="_blank" rel="noopener">全屏阅读 / 打印 PDF</a>
          </div>
        </div>
        <div className="ev-embed-wrap">
          <iframe className="ev-embed" title="2026 AI·营销大会阶段性复盘报告"
            src="/marketing-campaign/summary-report.html?embed=1" loading="lazy" />
        </div>
      </div>

      {/* ② RSVP 数据区（系统口径） */}
      <div className="ev-section-title">
        <h3>RSVP 数据（系统口径）</h3>
        <p className="mc-sub">以下仅为报名与到场数据，口径一致、可追溯；<b>不包含线索与商机</b>。</p>
      </div>

      {/* 核心指标（每张卡标注来源与截止时间） */}
      <div className="reg-kpis">
        <div className="reg-kpi">
          <div className="reg-kpi-label">报名人数（留资）</div>
          <div className="reg-kpi-num">{fmt(kpi.reg)}<span className="reg-kpi-unit">人</span></div>
          <div className="reg-kpi-foot">去年同期 {fmt(kpi.prevReg)} 人 · 同比 {pct(kpi.regDelta)}</div>
          <div className="ev-kpi-src">{DATA_SOURCE.regLine}</div>
        </div>
        <div className="reg-kpi">
          <div className="reg-kpi-label">实际到会</div>
          <div className="reg-kpi-num" style={{ color: '#2563eb' }}>{fmt(kpi.att)}<span className="reg-kpi-unit">人</span></div>
          <div className="reg-kpi-foot">签到 351 + 现场 29 + VIP 79 + 媒体 11</div>
          <div className="ev-kpi-src">{DATA_SOURCE.attLine}</div>
        </div>
        <div className="reg-kpi">
          <div className="reg-kpi-label">到会率</div>
          <div className="reg-kpi-num" style={{ color: '#059669' }}>{pct(kpi.rate)}</div>
          <div className="reg-kpi-foot">去年 {pct(kpi.yoyRate)} · 提升 {(kpi.yoyDelta * 100).toFixed(1)}pp</div>
          <div className="ev-kpi-src">到会 / 报名，同口径计算</div>
        </div>
        <div className="reg-kpi">
          <div className="reg-kpi-label">覆盖企业 / 行业</div>
          <div className="reg-kpi-num">{fmt(kpi.companies)}<span className="reg-kpi-unit">家</span></div>
          <div className="reg-kpi-foot">{kpi.industries} 个行业 · VIP {kpi.vip} 人 · 媒体 {kpi.media} 人</div>
          <div className="ev-kpi-src">按报名表公司字段去重</div>
        </div>
      </div>

      {/* ③ 四层口径 */}
      <Funnel />

      {/* 到会构成 */}
      <Composition items={attendComposition} total={attTotal} />

      {/* 区域 + 到会率口径表 */}
      <div className="mc-card">
        <div className="mc-card-head">
          <div>
            <h3>区域邀约与到会</h3>
            <p className="mc-sub">按邀约归属统计 · 到会率 = 到会 / 报名</p>
          </div>
        </div>
        <DimTable
          firstCol="区域"
          rows={[...zones].sort((a, b) => b.reg - a.reg).map(z => ({ key: z.zone, reg: z.reg, att: z.att, rate: z.rate }))}
          sub="注：VIP/Speaker 79 人与媒体 11 人未计入区域表，故区域合计小于整场到会数。"
        />
      </div>

      <div className="reg-grid2">
        <RankBars
          title="行业到会 TOP12"
          sub="按行业到会人数排序 · 括号内为企业数与到会率"
          items={industryItems}
          color="#f59e0b"
        />
        <RankBars
          title="职位到会 TOP14"
          sub="沿用报名表「部门」字段口径"
          items={positionItems}
          color="#8b5cf6"
        />
      </div>

      <RankBars
        title="报名企业 TOP20"
        sub="按报名人数排序 · 条目标注实际到会人数"
        items={companyItems}
        color="#06b6d4"
      />

      {/* 结论 */}
      <PointCard title="核心结论" items={conclusions} tone="ok" />
      <PointCard title="复盘反思" sub="明年需要修正的动作" items={reflections} tone="warn" />

      {/* 下一步 */}
      <div className="mc-card">
        <div className="mc-card-head"><div><h3>下一步动作</h3><p className="mc-sub">沉淀为可执行的运营动作</p></div></div>
        <div className="ev-points">
          {nextSteps.map((s, i) => (
            <div key={i} className="ev-step">
              <span className="ev-step-no">{i + 1}</span>
              <span>{s}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 口径说明 */}
      <div className="mc-card">
        <div className="mc-card-head"><div><h3>数据口径说明</h3><p className="mc-sub">阅读本页数据前请先对齐以下口径</p></div></div>
        <div className="ev-notes">
          <div className="ev-note"><span className="ev-note-dot" />
            <b>留资 ≠ 线索 ≠ 商机</b>：1128 为活动行报名留资；470 为实际到会；现场互动未采集；商机仅指已导入确认的 7 条。四者不可相互换算。
          </div>
          <div className="ev-note"><span className="ev-note-dot" />
            系统内历史留存的 1121 条记录为报名名单导入池（948 条无产品意向标签），仅用于渠道/区域归因，不作为线索或商机口径。
          </div>
          {dataNotes.map((n, i) => (
            <div key={i} className="ev-note"><span className="ev-note-dot" />{n}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
