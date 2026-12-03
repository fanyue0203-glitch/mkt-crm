import React, { useEffect, useMemo, useState } from 'react';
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


// ===== 顶部 · 内容获客三段漏斗（数值可点，点进各段明细）=====
function ContentFunnel() {
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { api('/api/content-gain/funnel').then(setD).catch(e => setErr(e.message)); }, []);
  if (err) return <Err error={err} />;
  if (!d) return <Card title="内容获客转化漏斗"><Loading /></Card>;

  const steps = [
    { tier: 'wecom', icon: '🧩', name: '企微新增好友', v: d.wecom, color: '#60a5fa' },
    { tier: 'retained', icon: '📄', name: '内容营销留资', v: d.retained, color: '#34d399' },
    { tier: 'transferred', icon: '📋', name: '转出销售跟进', v: d.transferred, color: '#fbbf24' },
  ];

  return (
    <Card title="内容获客转化漏斗"
      sub="企微新增好友 → 内容营销留资 → 转出销售跟进 · 点任一数值查看该段全量明细">
      <div className="cg-flow">
        {steps.map((s, i) => (
          <React.Fragment key={s.tier}>
            <div className="cg-flow-box" style={{ '--fc': s.color }}
              onClick={() => nav('/marketing-content/' + s.tier)}>
              <div className="cg-flow-top">
                <span className="cg-flow-icon">{s.icon}</span>
                <span className="cg-flow-name">{s.name}</span>
              </div>
              <div className="cg-flow-num">{s.v.toLocaleString()}</div>
              {i > 0 && (
                <div className="cg-flow-rate">上一环节转化 {steps[i - 1].v ? (s.v / steps[i - 1].v * 100).toFixed(1) : '0'}%</div>
              )}
              {i === 0 && <div className="cg-flow-rate">全年新增好友</div>}
              <div className="cg-flow-more">查看明细 →</div>
            </div>
            {i < steps.length - 1 && <div className="cg-flow-arrow">→</div>}
          </React.Fragment>
        ))}
      </div>
    </Card>
  );
}

// 下钻统一走 416 条转出明细（先落明细页并带出筛选条件，旧浏览器也能看到命中条数）
function goTransferred(nav, params = {}) {
  const qs = Object.entries(params).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  nav('/marketing-content/transferred' + (qs ? '?' + qs : ''));
}

// ===== 模块 A · 需求关键词标签云 + 产品线分布 =====
function ModuleA() {
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { api('/api/content-gain/need-keywords').then(setD).catch(e => setErr(e.message)); }, []);
  if (err) return <Err error={err} />;
  if (!d) return <Card title="模块 A · 需求关键词 & 产品线分布"><Loading /></Card>;

  const kws = d.keywords || [];
  // 关键词去掉自定义色块 → 用深色玻璃卡片 + 字号映射，多词也放得下
  // 字号自适应：词少时放大铺满矩形，词多时压缩，保证与右侧饼图同高不溢出
  const maxC = Math.max(...kws.map(k => k.count), 1);
  const density = Math.min(1, kws.length / 30);
  const sizeOf = c => {
    const t = Math.sqrt(c) / Math.sqrt(maxC);            // 0~1
    const lo = 13 + (1 - density) * 6;
    const hi = 34 - density * 12;
    return Math.round(lo + t * (hi - lo)) + 'px';
  };
  const prods = (d.products || []).filter(p => p.name !== '未提及');
  const pieCfg = {
    type: 'doughnut',
    data: {
      labels: prods.map(p => p.name),
      datasets: [{
        data: prods.map(p => p.count),
        backgroundColor: prods.map((p, i) => (PROD_COLOR[p.name] || KW_COLOR[i % KW_COLOR.length]) + 'e6'),
        borderColor: 'rgba(15,23,42,.9)', borderWidth: 2, hoverOffset: 6,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '62%',
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => ` ${c.label}：${c.raw} 条（${(c.raw / prods.reduce((a, b) => a + b.count, 0) * 100).toFixed(1)}%）` } },
      },
    },
  };
  return (
    <Card title="模块 A · 需求关键词 & 产品线分布"
      sub={`转出线索 ${d.total} 条 · 关键词按需求原文命中（可多选）· 点关键词/产品线下钻到具体线索`}>
      <div className="cm-a-grid">
        <div className="cm-a-col cm-a-col-wide">
          <div className="cm-a-title">🔥 需求关键词</div>
          <div className="cm-cloud">
            {kws.map(k => (
              <span key={k.name} className="cm-cloud-word"
                style={{ fontSize: sizeOf(k.count), color: KW_COLOR[kws.indexOf(k) % KW_COLOR.length] }}
                title={`${k.count} 条 · 占 ${k.pct}% · 点击查看线索`}
                onClick={() => goTransferred(nav, { kw: k.name })}>
                {k.name}
                <em>{k.count}</em>
              </span>
            ))}
          </div>
        </div>
        <div className="cm-a-col">
          <div className="cm-a-title">🎯 产品线分布</div>
          <div className="cm-pie cm-pie-labeled" style={{ height: 240 }}>
            {prods.length ? <ChartCanvas config={pieCfg} /> : <div className="mc-empty">暂无产品线标注</div>}
            {prods.length > 0 && (
              <div className="cm-pie-callout">
                {prods.map((p, i) => {
                  const c = PROD_COLOR[p.name] || KW_COLOR[i % KW_COLOR.length];
                  const tot = prods.reduce((a, b) => a + b.count, 0) || 1;
                  return (
                    <span key={p.name} className="cm-pie-tag"
                      style={{ '--tc': c, top: `${8 + i * 19}%` }}
                      title={`${p.name}：${p.count} 条 · 占 ${(p.count / tot * 100).toFixed(1)}% · 点击看线索`}
                      onClick={() => nav('/marketing-content/transferred/lead?prod=' + encodeURIComponent(p.name))}>
                      <i />
                      <em style={{ color: c }}>{p.name}</em>
                      <b>{p.count}</b>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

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

// ===== 模块 B · 行业 × 内容来源 / 行业 × 产品线 =====
function ModuleB() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { api('/api/content-gain/matrix').then(setD).catch(e => setErr(e.message)); }, []);
  if (err) return <Err error={err} />;
  if (!d) return <Card title="模块 B · 行业 × 内容 / 行业 × 产品"><Loading /></Card>;

  // 行业只展示 Top10，其余合并为「其他行业」
  const TOP = 10;
  const topInds = d.industries.slice(0, TOP);
  const restInds = d.industries.slice(TOP);
  const restCount = restInds.reduce((a, i) => a + (d.industryCounts[d.industries.indexOf(i)] || 0), 0);
  const rows = topInds.concat(restInds.length ? ['其他行业（合并 ' + restInds.length + ' 类）'] : []);

  const fold = (cellMap) => {
    const out = {};
    for (const [k, v] of Object.entries(cellMap)) {
      const [ind, col] = k.split('|');
      const ri = restInds.includes(ind) ? rows[rows.length - 1] : ind;
      if (!rows.includes(ri)) continue;
      out[`${ri}|${col}`] = (out[`${ri}|${col}`] || 0) + v;
    }
    return out;
  };

  return (
    <Card title="模块 B · 行业 × 内容来源 / 行业 × 产品线"
      sub={`基于转出 ${d.total} 条 · 行业展示 Top${TOP}，其余合并 · 产品可多选`}>
      <div className="cm-b-title">① 行业 × 内容来源</div>
      <HeatTable rows={rows} cols={d.sources} cell={fold(d.industryBySource)} rowLabel="行业" colLabel="内容来源" />
      <div className="cm-b-title" style={{ marginTop: 20 }}>② 行业 × 产品线</div>
      <HeatTable rows={rows} cols={d.products} cell={fold(d.industryByProduct)} rowLabel="行业" colLabel="产品线" />
    </Card>
  );
}

// ===== 模块 C · 受众 360 画像 =====
function ModuleC() {
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { api('/api/content-gain/persona').then(setD).catch(e => setErr(e.message)); }, []);
  if (err) return <Err error={err} />;
  if (!d) return <Card title="模块 C · 受众 360 画像"><Loading /></Card>;
  const dims = [
    ['industry', 'industry', '#60a5fa', '🏭 行业'],
    ['province', 'province', '#34d399', '🗺 地域（省）'],
    ['source', 'source', '#a78bfa', '📰 内容来源'],
  ];
  return (
    <Card title="模块 C · 受众 360 画像" sub={`只看转出 ${d.total} 条 · 点任一条下钻到对应线索`}>
      <div className="cm-c-grid">
        {dims.map(([k, param, color, label]) => {
          const items = (d[k] || []).slice(0, 8);
          const max = items[0]?.count || 1;
          return (
            <div key={k} className="cm-c-col">
              <div className="cm-c-title">{label}</div>
              {items.map(it => (
                <div key={it.value} className="cm-c-row"
                  title={`${it.count} 条 · 占 ${it.pct}% · 点击查看线索`}
                  onClick={() => nav(`/marketing-content/transferred/lead?${param}=${encodeURIComponent(it.value)}`)}>
                  <span className="cm-c-name">{it.value}</span>
                  <span className="cm-c-bar"><i style={{ width: `${Math.max(3, it.count / max * 100)}%`, background: color }} /></span>
                  <b style={{ color }}>{it.count}<em>{it.pct}%</em></b>
                </div>
              ))}
              {(d[k] || []).length > 8 && (
                <div className="cm-c-more" onClick={() => nav('/marketing-content/transferred')}>
                  查看全部 {d[k].length} 项（转出线索 416 条明细）›
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// ===== 模块 D · 各渠道转化漏斗 =====
function ModuleD() {
  const nav = useNavigate();
  const [d, setD] = useState(null);
  const [err, setErr] = useState(null);
  useEffect(() => { api('/api/content-gain/channel-funnel').then(setD).catch(e => setErr(e.message)); }, []);
  if (err) return <Err error={err} />;
  if (!d) return <Card title="模块 D · 各渠道转化漏斗"><Loading /></Card>;
  const SRC_COLOR = ['#60a5fa', '#818cf8', '#a78bfa', '#f472b6', '#34d399', '#fbbf24', '#38bdf8', '#fb7185', '#4ade80', '#c084fc'];
  const cfg = {
    type: 'bar',
    data: {
      labels: d.bars.map(b => b.channel),
      datasets: [
        { label: '留资', data: d.bars.map(b => b.retained), backgroundColor: d.bars.map((b, i) => SRC_COLOR[i % SRC_COLOR.length] + 'cc'), borderRadius: 6, barPercentage: .62, categoryPercentage: .72 },
        { label: '转出', data: d.bars.map(b => b.transferred), backgroundColor: '#fbbf24', borderRadius: 6, barPercentage: .62, categoryPercentage: .72 },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: '#94a3b8', font: { size: 11 }, boxWidth: 10 } },
        tooltip: {
          callbacks: {
            afterBody: (items) => {
              const b = d.bars[items[0].dataIndex];
              return `转出率：${b.retained ? ((b.transferred / b.retained) * 100).toFixed(1) + '%' : '—'}`;
            },
          },
        },
      },
      scales: {
        x: { ticks: { color: '#94a3b8', font: { size: 10.5 }, maxRotation: 32, minRotation: 0 }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: '#64748b' }, grid: { color: 'rgba(148,163,184,.15)' } },
      },
    },
  };
  return (
    <Card title="模块 D · 各渠道转化漏斗 Top10" sub="留资 → 转出 对照 · 悬停看转出率 · 点行下钻">
      <div style={{ height: 330 }}><ChartCanvas config={cfg} /></div>
      <div className="cm-d-table">
        {d.bars.map(b => (
          <div key={b.channel} className="cm-d-row"
            onClick={() => nav('/marketing-content/transferred/lead?source=' + encodeURIComponent(b.channel))}>
            <span className="cm-d-name">{b.channel}</span>
            <span className="cm-d-num">留资 <b>{b.retained}</b></span>
            <span className="cm-d-num">转出 <b style={{ color: '#fbbf24' }}>{b.transferred}</b></span>
            <span className="cm-d-rate">{b.retained ? ((b.transferred / b.retained) * 100).toFixed(1) + '%' : '—'}</span>
          </div>
        ))}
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

function TierTable({ tier, title, hint, id, preset }) {
  const COLS = TIER_COLS[tier];
  const [opts, setOpts] = useState(null);
  const [rows, setRows] = useState(null);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [f, setF] = useState({ industry: '', source: '', province: '', month: '', kw: '', prod: '', ...(preset || {}) });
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
  const reset = () => { setF({ industry: '', source: '', province: '', month: '', kw: '', prod: '' }); setQ(''); setPage(1); };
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

// ===== 内容获客主页：三张入口卡 + 模块 A/B/C + 标签 =====
const TIER_META = [
  { tier: 'wecom', icon: '🧩', title: '企微新增好友', sub: '全年新增 · 漏斗①', color: '#60a5fa' },
  { tier: 'retained', icon: '📄', title: '内容营销留资', sub: '领取内容资料 · 漏斗②', color: '#34d399' },
  { tier: 'transferred', icon: '📋', title: '转出销售跟进', sub: '已分配销售 · 漏斗③', color: '#fbbf24' },
];

export function ContentGainHome() {
  const nav = useNavigate();
  useEffect(() => { setHeader('📰 内容获客', null); }, []);

  return (
    <div className="mc-wrap mc-v2">
      <div className="mc-layout">
        <main className="mc-main">
          <ContentFunnel />
          <ModuleA />
          <ModuleB />
          <ModuleC />
          <TagZone />
        </main>
      </div>
    </div>
  );
}

// ===== 三级页 · 单类明细（只放明细，不放分析）=====
export function ContentTierDetail({ tier }) {
  const nav = useNavigate();
  const meta = TIER_META.find(m => m.tier === tier) || TIER_META[0];
  // 支持 URL 带筛选参数（如 ?kw=AI），落到明细表并自动过滤
  const preset = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    const out = {};
    ['kw', 'prod', 'source', 'industry', 'province'].forEach(k => { const v = p.get(k); if (v) out[k] = v; });
    return out;
  }, [tier]);
  useEffect(() => { setHeader('📰 内容获客 · ' + meta.title, null); }, [tier]);
  return (
    <div className="mc-wrap mc-v2">
      <div className="mc-layout">
        <main className="mc-main">
          <div className="mc-back-row">
            <button className="mc-btn mc-btn-ghost mc-btn-xs" onClick={() => nav('/marketing-content')}>← 返回内容获客</button>
            <span className="mc-back-cur">{meta.icon} {meta.title}</span>
          </div>
          <TierTable tier={tier} id={'tier-' + tier} title={meta.icon + ' ' + meta.title + '明细'}
            hint={meta.sub} key={tier} preset={preset} />
        </main>
      </div>
    </div>
  );
}

// ===== 四级页 · 下钻线索（词云/饼图/画像/渠道点击跳到这里）=====
export function ContentLeadDrill({ tier }) {
  const nav = useNavigate();
  const meta = TIER_META.find(m => m.tier === tier) || TIER_META[2];
  const preset = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    return { kw: p.get('kw') || '', prod: p.get('prod') || '', source: p.get('source') || '',
      industry: p.get('industry') || '', province: p.get('province') || '' };
  }, [tier]);
  const active = Object.entries(preset).filter(([, v]) => v);
  useEffect(() => { setHeader('📰 线索下钻', null); }, []);
  return (
    <div className="mc-wrap mc-v2">
      <div className="mc-layout">
        <main className="mc-main">
          <div className="mc-back-row">
            <button className="mc-btn mc-btn-ghost mc-btn-xs" onClick={() => nav('/marketing-content/' + tier)}>← 返回 {meta.title}</button>
            <span className="mc-back-cur">🔎 线索下钻{active.length ? ' · ' + active.map(([k, v]) => `${k === 'kw' ? '关键词' : k === 'prod' ? '产品线' : k === 'source' ? '来源' : k === 'industry' ? '行业' : '地域'}「${v}」`).join(' · ') : ''}</span>
          </div>
          <TierTable tier={tier} id={'drill-' + tier} title={'🔎 ' + meta.title + ' · 下钻明细'}
            hint={active.length ? '已按条件过滤，可在下方筛选里清空' : '未指定条件，展示全部'} preset={preset} />
        </main>
      </div>
    </div>
  );
}
