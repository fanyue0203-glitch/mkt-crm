import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setHeader } from '../api.js';
import { Err, Loading } from '../components/Common.jsx';
import ChartCanvas from '../components/Charts.jsx';

const KW_COLOR = ['#6366f1', '#8b5cf6', '#06b6d4', '#3b82f6', '#f59e0b', '#10b981', '#ec4899', '#94a3b8'];
const PROD_COLOR = { '消费者洞察': '#8b5cf6', 'AI/大模型': '#06b6d4', '种草/DOMO': '#6366f1', 'GEO': '#3b82f6', '出海营销': '#ec4899', '未提及': '#94a3b8' };

function Card({ title, sub, extra, children }) {
  return (
    <div className="mc-card">
      <div className="mc-card-head">
        <div>
          <h3>{title}</h3>
          {sub && <p className="mc-sub">{sub}</p>}
        </div>
        {extra && <div className="mc-head-actions">{extra}</div>}
      </div>
      <div className="mc-card-body">{children}</div>
    </div>
  );
}

// ===== 模块 A · 需求关键词 & 产品线占比 =====
function ModuleA() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { api('/api/content-gain/need-keywords').then(setD).catch(e => setErr(e.message)); }, []);
  if (err) return <Err error={err} />;
  if (!d) return <Card title="模块 A · 需求关键词 & 产品线占比"><Loading /></Card>;
  const maxKw = Math.max(...d.keywords.map(k => k.count), 1);
  const maxProd = Math.max(...d.products.map(p => p.count), 1);
  return (
    <Card title="模块 A · 需求关键词 & 产品线占比"
      sub={`转出线索 ${d.total} 条 · 按需求原文命中，可多选`}>
      <div className="mc-persona-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
        <div className="mc-persona-col">
          <div className="mc-persona-title">🔥 需求关键词占比</div>
          {d.keywords.map((k, i) => (
            <div key={k.name} className="mc-persona-row" title={`${k.count} 条 · 占 ${k.pct}%`}>
              <span className="mc-persona-name" style={{ width: 118 }}>{k.name}</span>
              <span className="mc-persona-bar"><i style={{ width: `${k.count / maxKw * 100}%`, background: KW_COLOR[i % KW_COLOR.length] }} /></span>
              <b style={{ color: KW_COLOR[i % KW_COLOR.length], minWidth: 62, textAlign: 'right' }}>{k.count} · {k.pct}%</b>
            </div>
          ))}
        </div>
        <div className="mc-persona-col">
          <div className="mc-persona-title">🎯 产品线占比</div>
          {d.products.map(p => (
            <div key={p.name} className="mc-persona-row" title={`${p.count} 条 · 占 ${p.pct}%`}>
              <span className="mc-persona-name" style={{ width: 118 }}>{p.name}</span>
              <span className="mc-persona-bar"><i style={{ width: `${p.count / maxProd * 100}%`, background: p.color }} /></span>
              <b style={{ color: p.color, minWidth: 62, textAlign: 'right' }}>{p.count} · {p.pct}%</b>
            </div>
          ))}
          <div className="mc-warn-bar" style={{ marginTop: 10 }}>
            另有 <b>{d.prodBlank} 条（{d.prodBlankPct}%）</b>只咨询未提及具体产品线，需销售首触定向
          </div>
        </div>
      </div>
    </Card>
  );
}

// ===== 模块 B · 行业×内容矩阵 + 行业×产品矩阵 =====
function HeatTable({ rows, cols, cell, rowLabel, colLabel }) {
  const max = Math.max(...Object.values(cell), 1);
  const shade = (v) => v ? `rgba(59,130,246,${0.08 + Math.min(1, v / max) * 0.78})` : 'transparent';
  return (
    <div className="mc-heat-wrap" style={{ overflowX: 'auto' }}>
      <table className="mc-heat">
        <thead>
          <tr>
            <th className="mc-heat-corner">{rowLabel} ＼ {colLabel}</th>
            {cols.map(c => <th key={c}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r}>
              <td className="mc-heat-rowhead">{r}</td>
              {cols.map(c => {
                const v = cell[`${r}|${c}`] || 0;
                return <td key={c} className="mc-heat-cell" style={{ background: shade(v), color: v ? '#fff' : '#cbd5e1' }} title={`${r} × ${c} = ${v}`}>{v || '·'}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ModuleB() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { api('/api/content-gain/matrix').then(setD).catch(e => setErr(e.message)); }, []);
  if (err) return <Err error={err} />;
  if (!d) return <Card title="模块 B · 行业 × 内容 / 行业 × 产品"><Loading /></Card>;
  return (
    <Card title="模块 B · 行业 × 内容 矩阵 / 行业 × 产品 矩阵"
      sub={`基于转出 ${d.total} 条 · 行业已归一为 16 类 · 产品可多选`}>
      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#93c5fd', marginBottom: 8 }}>① 行业 × 内容来源</div>
      <HeatTable rows={d.industries} cols={d.sources} cell={d.industryBySource} rowLabel="行业" colLabel="内容来源" />
      <div style={{ fontSize: 12.5, fontWeight: 600, color: '#93c5fd', margin: '18px 0 8px' }}>② 行业 × 产品线</div>
      <HeatTable rows={d.industries} cols={d.products} cell={d.industryByProduct} rowLabel="行业" colLabel="产品线" />
      <div style={{ marginTop: 14 }}>
        <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 6 }}>交叉 Top（行业 × 内容）</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {d.crossTop.map((c, i) => (
            <span key={i} className="mc-ev-pill">{c.industry} × {c.source} <b>{c.count}</b></span>
          ))}
        </div>
      </div>
    </Card>
  );
}

// ===== 模块 C · 360 画像（行业 / 地域 / 来源）=====
function ModuleC() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { api('/api/content-gain/persona').then(setD).catch(e => setErr(e.message)); }, []);
  if (err) return <Err error={err} />;
  if (!d) return <Card title="模块 C · 受众 360 画像"><Loading /></Card>;
  const dims = [
    ['industry', '#2563eb', '行业'],
    ['province', '#0891b2', '地域（省）'],
    ['source', '#059669', '内容来源'],
  ];
  return (
    <Card title="模块 C · 受众 360 画像" sub={`只看转出 ${d.total} 条 · 行业 / 地域 / 来源`}>
      <div className="mc-persona-grid" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
        {dims.map(([k, color, label]) => {
          const items = d[k] || [];
          const max = items[0]?.count || 1;
          return (
            <div key={k} className="mc-persona-col">
              <div className="mc-persona-title">{label}</div>
              {items.slice(0, 8).map(it => (
                <div key={it.value} className="mc-persona-row" title={`${it.count} 条 · ${it.pct}%`}>
                  <span className="mc-persona-name" title={it.value}>{it.value}</span>
                  <span className="mc-persona-bar"><i style={{ width: `${it.count / max * 100}%`, background: color }} /></span>
                  <b style={{ color, minWidth: 52, textAlign: 'right' }}>{it.count}</b>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// ===== 模块 D · 各渠道转化漏斗 Top10（柱 + 折线）=====
function ModuleD() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { api('/api/content-gain/channel-funnel').then(setD).catch(e => setErr(e.message)); }, []);
  if (err) return <Err error={err} />;
  if (!d) return <Card title="模块 D · 各渠道转化漏斗"><Loading /></Card>;
  const cfg = {
    type: 'bar',
    data: {
      labels: d.bars.map(b => b.channel),
      datasets: [
        { type: 'bar', label: '留资', data: d.bars.map(b => b.retained), backgroundColor: 'rgba(99,102,241,.75)', borderRadius: 5, barPercentage: .55, yAxisID: 'y' },
        { type: 'line', label: '转出', data: d.bars.map(b => b.transferred), borderColor: '#f59e0b', backgroundColor: '#f59e0b', borderWidth: 2.5, tension: .3, pointRadius: 4, yAxisID: 'y' },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#475569', font: { size: 11 }, boxWidth: 10 } },
        tooltip: {
          callbacks: {
            afterBody: (items) => {
              const i = items[0].dataIndex;
              const b = d.bars[i];
              return `转出/留资 转化率：${b.retained ? b.rate + '%' : '—'}`;
            },
          },
        },
      },
      scales: {
        x: { ticks: { color: '#64748b', font: { size: 10.5 } }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: '#64748b' }, grid: { color: 'rgba(148,163,184,.25)' } },
      },
    },
  };
  return (
    <Card title="模块 D · 各渠道转化漏斗 Top10" sub="柱 = 留资条数，折线 = 转出条数；悬停查看转出/留资转化率">
      <div style={{ height: 340 }}><ChartCanvas config={cfg} /></div>
      <div className="mc-table-scroll" style={{ marginTop: 14 }}>
        <table className="mc-leads-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
          <thead>
            <tr>{['渠道', '留资', '转出', '转出/留资'].map(h => <th key={h} style={{ textAlign: 'left', padding: '8px 10px', borderBottom: '1px solid rgba(51,65,85,.9)', color: '#94a3b8' }}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {d.bars.map(b => (
              <tr key={b.channel}>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(51,65,85,.6)' }}>{b.channel}</td>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(51,65,85,.6)' }}>{b.retained}</td>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(51,65,85,.6)' }}>{b.transferred}</td>
                <td style={{ padding: '8px 10px', borderBottom: '1px solid rgba(51,65,85,.6)', color: '#fbbf24' }}>{b.retained ? b.rate + '%' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ===== 漏斗节点明细表（企微新增 / 留资 / 转出，三表通用）=====
const TIER_COLS = {
  wecom: [
    ['created_date', '添加日期'], ['nickname', '昵称'], ['contact_name', '姓名'], ['company_name', '企业备注'],
    ['source', '来源归类'], ['channel', '渠道原文'], ['wecom_source', '添加方式'], ['tags', '标签'], ['province', '省份'], ['city', '城市'],
  ],
  retained: [
    ['created_date', '留资日期'], ['contact_name', '姓名'], ['nickname', '昵称'], ['company_name', '企业名称'],
    ['source', '内容来源'], ['channel', '渠道原文'], ['industry_raw', '行业(原始)'], ['province', '省份'], ['city', '城市'], ['phone', '联系方式'],
  ],
  transferred: [
    ['created_date', '创建日期'], ['industry', '行业'], ['company_name', '企业名称'], ['contact_name', '姓名'],
    ['need_text', '需求原文'], ['kw_tags', '需求关键词'], ['prod_tags', '产品线'], ['source', '内容来源'], ['province', '省份'], ['city', '城市'], ['phone', '联系方式'],
  ],
};

function TierTable({ tier, title, hint, id }) {
  const COLS = TIER_COLS[tier];
  const [opts, setOpts] = useState(null);
  const [rows, setRows] = useState(null);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [f, setF] = useState({ industry: '', source: '', province: '', month: '' });
  const [page, setPage] = useState(1);
  const [err, setErr] = useState(null);
  const size = 20;

  useEffect(() => { api(`/api/content-gain/tier/${tier}/options`).then(setOpts).catch(() => {}); }, [tier]);
  useEffect(() => {
    const p = new URLSearchParams({ q, page, size, ...f });
    api(`/api/content-gain/tier/${tier}?` + p.toString())
      .then(r => { setRows(r.data); setTotal(r.total); }).catch(e => setErr(e.message));
  }, [tier, q, f, page]);

  const upd = (k, v) => { setF(o => ({ ...o, [k]: v })); setPage(1); };
  const activeCount = Object.values(f).filter(Boolean).length + (q ? 1 : 0);
  const reset = () => { setF({ industry: '', source: '', province: '', month: '' }); setQ(''); setPage(1); };
  const exportUrl = `/api/content-gain/tier/${tier}/export?` + new URLSearchParams({ q, ...f }).toString();
  const pages = Math.ceil(total / size) || 1;

  return (
    <div className="mc-card" id={id}>
      <div className="mc-card-head">
        <div>
          <h3>{title}</h3>
          <p className="mc-sub">共 {total} 条 · 支持搜索 / 筛选 / 导出{hint ? ' · ' + hint : ''}</p>
        </div>
        <div className="mc-head-actions">
          <a className="mc-btn mc-btn-primary mc-btn-xs" href={exportUrl} target="_blank" rel="noreferrer">⬇ 导出 CSV</a>
        </div>
      </div>
      <div className="mc-filters" style={{ padding: '0 18px 12px', border: 0, background: 'transparent' }}>
        <div className="mc-search">
          <span>🔍</span>
          <input placeholder="搜索公司 / 姓名 / 需求 / 地区 / 标签…" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} />
        </div>
        <select value={f.industry} onChange={e => upd('industry', e.target.value)}><option value="">全部行业</option>{(opts?.industries || []).map(o => <option key={o}>{o}</option>)}</select>
        <select value={f.source} onChange={e => upd('source', e.target.value)}><option value="">全部来源</option>{(opts?.sources || []).map(o => <option key={o}>{o}</option>)}</select>
        <select value={f.province} onChange={e => upd('province', e.target.value)}><option value="">全部省份</option>{(opts?.provinces || []).map(o => <option key={o}>{o}</option>)}</select>
        <select value={f.month} onChange={e => upd('month', e.target.value)}><option value="">全部月份</option>{(opts?.months || []).map(o => <option key={o}>{o}</option>)}</select>
        {activeCount > 0 && <button className="mc-btn mc-btn-ghost mc-btn-xs" onClick={reset}>✕ 清空({activeCount})</button>}
      </div>
      {err && <div className="cm-err">⚠ {err}</div>}
      <div className="mc-table-scroll">
        <table className="mc-leads-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5 }}>
          <thead>
            <tr>{COLS.map(([k, label]) => <th key={k} style={{ textAlign: 'left', padding: '9px 10px', borderBottom: '1px solid rgba(51,65,85,.9)', color: '#94a3b8', whiteSpace: 'nowrap' }}>{label}</th>)}</tr>
          </thead>
          <tbody>
            {!rows ? <tr><td colSpan={COLS.length}><Loading /></td></tr>
              : rows.length === 0 ? <tr><td colSpan={COLS.length} className="mc-empty">没有符合条件的记录</td></tr>
                : rows.map(r => (
                  <tr key={r.id}>
                    {COLS.map(([k]) => (
                      <td key={k} style={{ padding: '9px 10px', borderBottom: '1px solid rgba(51,65,85,.6)', verticalAlign: 'top', maxWidth: (k === 'need_text' || k === 'channel') ? 320 : 170 }}>
                        {k === 'need_text' ? (
                          <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }} title={r[k] || ''}>{r[k] || '—'}</span>
                        ) : (k === 'kw_tags' || k === 'prod_tags') ? (
                          (r[k] || []).map(t => <span key={t} className="mc-ev-pill" style={{ marginRight: 4 }}>{t}</span>)
                        ) : (r[k] || '—')}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
      <div className="mc-pager" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px' }}>
        <button className="mc-btn mc-btn-ghost mc-btn-xs" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button>
        <span style={{ color: '#94a3b8', fontSize: 12 }}>第 {page} / {pages} 页 · 共 {total} 条</span>
        <button className="mc-btn mc-btn-ghost mc-btn-xs" disabled={page >= pages} onClick={() => setPage(page + 1)}>下一页</button>
      </div>
    </div>
  );
}

// ===== 二级区 · 标签全景（内容）=====
const TAG_DIMS = [
  { key: 'industry', icon: '🏭', label: '行业', color: '#2563eb' },
  { key: 'source', icon: '📰', label: '内容来源', color: '#059669' },
  { key: 'kw', icon: '🔍', label: '需求关键词', color: '#8b5cf6' },
  { key: 'prod', icon: '🎯', label: '产品线', color: '#06b6d4' },
  { key: 'province', icon: '🗺', label: '地域', color: '#d97706' },
];

function TagZone() {
  const [open, setOpen] = useState(false);
  const [d, setD] = useState(null);
  useEffect(() => {
    if (!open || d) return;
    Promise.all([
      api('/api/content-gain/persona'),
      api('/api/content-gain/need-keywords'),
    ]).then(([p, k]) => {
      setD({
        industry: p.industry,
        source: p.source,
        province: p.province,
        kw: k.keywords.map(x => ({ value: x.name, count: x.count })),
        prod: k.products.map(x => ({ value: x.name, count: x.count })),
      });
    }).catch(() => {});
  }, [open]);
  return (
    <div className="mc-card" id="mc-tags-zone">
      <div className="mc-card-head">
        <div>
          <h3>🗂 二级区 · 标签全景（下钻弹药库）</h3>
          <p className="mc-sub">行业 / 内容来源 / 需求关键词 / 产品线 / 地域 —— 按需展开</p>
        </div>
        <button className="mc-btn mc-btn-ghost" onClick={() => setOpen(o => !o)}>{open ? '收起 ▴' : '展开全部标签 ▾'}</button>
      </div>
      {open && (d ? (
        <div className="mc-card-body">
          {TAG_DIMS.map(dim => {
            const items = d[dim.key] || [];
            return (
              <div key={dim.key} className="mc-tagblock">
                <div className="mc-tagblock-title">
                  <span className="mc-dim-dot" style={{ background: dim.color }} />
                  {dim.icon} {dim.label}<em>{items.length} 项</em>
                </div>
                <div className="mc-tag-cloud">
                  {items.map(it => (
                    <span key={it.value} className="mc-tagpill" style={{ borderColor: dim.color + '66' }}>
                      {it.value}<b>{it.count}</b>
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : <Loading />)}
    </div>
  );
}

// ===== 内容获客主页：只留漏斗 + 三张入口卡，明细全部下沉到三级页 =====
const TIER_META = [
  { tier: 'wecom', icon: '🧩', title: '企微新增好友', sub: '全年新增 · 漏斗①', color: '#3b82f6' },
  { tier: 'retained', icon: '📄', title: '内容营销留资', sub: '领取内容资料 · 漏斗②', color: '#10b981' },
  { tier: 'transferred', icon: '📋', title: '转出销售跟进', sub: '已分配销售 · 漏斗③', color: '#f59e0b' },
];

export function ContentGainHome() {
  const nav = useNavigate();
  const [funnel, setFunnel] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => { setHeader('📰 内容获客', null); }, []);
  useEffect(() => { api('/api/content-gain/funnel').then(setFunnel).catch(e => setErr(e.message)); }, []);

  if (err) return <Err error={err} />;

  const val = t => t === 'wecom' ? funnel?.wecom : t === 'retained' ? funnel?.retained : funnel?.transferred;
  const sub = t => t === 'wecom' ? '全年新增 · 100%'
    : t === 'retained' ? `领取内容资料 · ${funnel?.rates?.retainedRate ?? '—'}%`
    : `已分配销售 · ${funnel?.rates?.transferRate ?? '—'}%`;

  return (
    <div className="mc-wrap mc-v2">
      <div className="mc-layout">
        <main className="mc-main">
          <div className="mc-card cm-section">
            <div className="mc-card-head">
              <div>
                <h3>📰 内容获客 · 转化漏斗 <span className="mc-info" title="企微新增 → 内容留资 → 转出销售">ⓘ</span></h3>
                <p className="mc-sub">2026 年内容营销全链路 · 三个节点独立计数不做加总 · 点卡片进入该类明细与标签分析</p>
              </div>
            </div>
            <div className="cm-funnel">
              <div className="cm-funnel-item" onClick={() => nav('/marketing-content/wecom')}>
                <div className="cm-f-lb">企微新增好友</div>
                <div className="cm-f-v">{funnel?.wecom ?? '—'}</div>
                <div className="cm-f-sub">全年新增 · 100%</div>
              </div>
              <div className="cm-funnel-arrow">→</div>
              <div className="cm-funnel-item" onClick={() => nav('/marketing-content/retained')}>
                <div className="cm-f-lb">内容营销留资</div>
                <div className="cm-f-v">{funnel?.retained ?? '—'}</div>
                <div className="cm-f-sub">领取内容资料 · {funnel?.rates?.retainedRate ?? '—'}%</div>
              </div>
              <div className="cm-funnel-arrow">→</div>
              <div className="cm-funnel-item" onClick={() => nav('/marketing-content/transferred')}>
                <div className="cm-f-lb">转出销售跟进</div>
                <div className="cm-f-v">{funnel?.transferred ?? '—'}</div>
                <div className="cm-f-sub">已分配销售 · {funnel?.rates?.transferRate ?? '—'}%</div>
              </div>
            </div>
          </div>

          <div className="cm-entry-grid">
            {TIER_META.map(m => (
              <div key={m.tier} className="cm-entry-card" style={{ '--ce-color': m.color }}
                onClick={() => nav('/marketing-content/' + m.tier)}>
                <div className="cm-entry-icon">{m.icon}</div>
                <div className="cm-entry-main">
                  <div className="cm-entry-title">{m.title}</div>
                  <div className="cm-entry-sub">{m.sub}</div>
                </div>
                <div className="cm-entry-num">{val(m.tier) ?? '—'}</div>
                <div className="cm-entry-arrow">›</div>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}

// ===== 三级页 · 单类明细（列表明细 + 标签分析）=====
export function ContentTierDetail({ tier }) {
  const nav = useNavigate();
  const meta = TIER_META.find(m => m.tier === tier) || TIER_META[0];
  useEffect(() => { setHeader('📰 内容获客 · ' + meta.title, null); }, [tier]);
  return (
    <div className="mc-wrap mc-v2">
      <div className="mc-layout">
        <main className="mc-main">
          <div className="mc-back-row">
            <button className="mc-btn mc-btn-ghost mc-btn-xs" onClick={() => nav('/marketing-content')}>← 返回内容获客</button>
            <span className="mc-back-cur">{meta.icon} {meta.title}</span>
          </div>
          <TierTable tier={tier} id={'tier-' + tier} title={meta.icon + ' ' + meta.title + '明细'} hint={meta.sub} />
          <ModuleA />
          <ModuleB />
          <ModuleC />
          <ModuleD />
          <TagZone />
        </main>
      </div>
    </div>
  );
}
