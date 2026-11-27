import React, { useEffect, useState } from 'react';

const fmt = n => (n === undefined || n === null ? '-' : Number(n).toLocaleString());
const pct = v => (v === undefined || v === null ? '-' : `${(v * 100).toFixed(1)}%`);

// 静态数据源：构建产物中 public/event-review/2026ai.json
const SOURCES = ['/event-review/2026ai.json'];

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
  const sorted = [...rows];
  return (
    <div className="mc-table-scroll ev-table">
      <table className="mc-otable">
        <thead>
          <tr><th>{firstCol}</th><th className="ev-num">报名</th><th className="ev-num">到会</th><th className="ev-num">到会率</th><th style={{ width: 160 }}>到会率对比</th></tr>
        </thead>
        <tbody>
          {sorted.map(r => {
            const rate = r.rate || 0;
            const tone = rate >= 0.5 ? '#34d399' : rate >= 0.35 ? '#60a5fa' : rate >= 0.25 ? '#fbbf24' : '#f87171';
            return (
              <tr key={r.key}>
                <td title={r.key}>{r.key}{r.extra}</td>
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
  let acc = 0;
  return (
    <div className="mc-card">
      <div className="mc-card-head">
        <div>
          <h3>到会人员构成</h3>
          <p className="mc-sub">按到会身份拆分，合计 {fmt(total)} 人</p>
        </div>
      </div>
      <div className="mc-card-body">
        <div className="ev-stack">
          {items.map((it, i) => {
            const w = it.pct * 100;
            acc += w;
            return (
              <span key={it.label} className="ev-stack-seg"
                style={{ width: `${w}%`, background: colors[i % colors.length] }}
                title={`${it.label} ${fmt(it.value)} 人（${pct(it.pct)}）`} />
            );
          })}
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
  const zoneItems = zones.map(z => ({ value: z.zone, count: z.att, extra: `报名 ${fmt(z.reg)}` }));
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
        </div>
        <div className="reg-countdown">
          <div className="reg-cd-num">{pct(kpi.rate)}</div>
          <div className="reg-cd-txt">整体到会率</div>
        </div>
      </div>

      {/* 核心指标 */}
      <div className="reg-kpis">
        <div className="reg-kpi">
          <div className="reg-kpi-label">报名人数</div>
          <div className="reg-kpi-num">{fmt(kpi.reg)}<span className="reg-kpi-unit">人</span></div>
          <div className="reg-kpi-foot">去年同期 {fmt(kpi.prevReg)} 人 · 同比 {pct(kpi.regDelta)}</div>
        </div>
        <div className="reg-kpi">
          <div className="reg-kpi-label">实际到会</div>
          <div className="reg-kpi-num" style={{ color: '#2563eb' }}>{fmt(kpi.att)}<span className="reg-kpi-unit">人</span></div>
          <div className="reg-kpi-foot">到场核验人数（含 VIP / 媒体）</div>
        </div>
        <div className="reg-kpi">
          <div className="reg-kpi-label">到会率</div>
          <div className="reg-kpi-num" style={{ color: '#059669' }}>{pct(kpi.rate)}</div>
          <div className="reg-kpi-foot">
            去年 {pct(kpi.yoyRate)} · 提升 {(kpi.yoyDelta * 100).toFixed(1)}pp
          </div>
        </div>
        <div className="reg-kpi">
          <div className="reg-kpi-label">覆盖企业 / 行业</div>
          <div className="reg-kpi-num">{fmt(kpi.companies)}<span className="reg-kpi-unit">家</span></div>
          <div className="reg-kpi-foot">{kpi.industries} 个行业 · VIP {kpi.vip} 人 · 媒体 {kpi.media} 人</div>
        </div>
      </div>

      {/* 完整复盘报告入口 */}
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
        <div className="ev-foot" style={{ paddingTop: 0 }}>
          页面内嵌展示为同源 iframe，登录状态下可直接查看；打印/导出 PDF 用「全屏阅读」进入后点右上角按钮。
        </div>
        <div className="ev-embed-wrap">
          <iframe className="ev-embed" title="2026 AI·营销大会阶段性复盘报告"
            src="/marketing-campaign/summary-report.html?embed=1" loading="lazy" />
        </div>
      </div>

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
        <div className="mc-card-head"><div><h3>数据口径说明</h3><p className="mc-sub">阅读结论前请先对齐以下口径</p></div></div>
        <div className="ev-notes">
          {dataNotes.map((n, i) => (
            <div key={i} className="ev-note"><span className="ev-note-dot" />{n}</div>
          ))}
        </div>
      </div>
    </div>
  );
}
