import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../api.js';

function Kpi({ label, value, sub, color }) {
  return (
    <div className="stat-card" style={{ cursor: 'default' }}>
      <div className="accent-bar" style={{ background: color }} />
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-sub">{sub}</div>
    </div>
  );
}

function Bars({ data, total, onClick, active, max: maxProp }) {
  const max = Math.max(1, maxProp || 0, ...data.map(d => d.count));
  return (
    <div>
      {data.map(d => (
        <div key={d.name}
          onClick={() => onClick && onClick(d.name === active ? '' : d.name)}
          style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0', cursor: onClick ? 'pointer' : 'default', opacity: active && active !== d.name ? 0.55 : 1 }}>
          <div style={{ width: 120, fontSize: 12, color: 'var(--text-secondary)', textAlign: 'right', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={d.name}>{d.name}</div>
          <div style={{ flex: 1, height: 15, background: 'rgba(148,163,184,.12)', borderRadius: 4, overflow: 'hidden' }}>
            <div style={{ width: (d.count / max * 100) + '%', height: '100%', background: 'linear-gradient(90deg,#3b82f6,#8b5cf6)' }} />
          </div>
          <div style={{ width: 68, fontSize: 12, textAlign: 'right' }}>{d.count.toLocaleString()}{total ? <span style={{ color: 'var(--text-muted)' }}> {(d.count / total * 100).toFixed(1)}%</span> : null}</div>
        </div>
      ))}
    </div>
  );
}

// 360 画像：四维主力值
function Persona360({ persona, total }) {
  if (!persona) return null;
  const dims = [
    ['industry', '#2563eb'],
    ['cityGrade', '#d97706'],
    ['product', '#059669'],
    ['l2', '#8b5cf6'],
  ];
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-header">
        <h3>受众 360 画像</h3>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>四维主力值 · 池内 {total?.toLocaleString()} 条</span>
      </div>
      <div className="card-body">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 20 }}>
          {dims.map(([k, color]) => {
            const d = persona[k];
            if (!d || !d.items.length) return null;
            const max = d.items[0].count || 1;
            return (
              <div key={k}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8, paddingBottom: 6, borderBottom: '1px solid var(--border)' }}>{d.label}</div>
                {d.items.slice(0, 5).map(it => (
                  <div key={it.value} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, padding: '3px 0' }}>
                    <span style={{ width: 78, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={it.value}>{it.value}</span>
                    <span style={{ flex: 1, height: 6, background: 'rgba(148,163,184,.14)', borderRadius: 3, overflow: 'hidden' }}>
                      <i style={{ display: 'block', width: (it.count / max * 100) + '%', height: '100%', background: color }} />
                    </span>
                    <b style={{ width: 44, textAlign: 'right', color }}>{it.count}</b>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function LeadsPool() {
  const [tab, setTab] = useState('board');
  const [dash, setDash] = useState(null);
  const [month, setMonth] = useState('');
  const [group, setGroup] = useState('');
  const [openL1, setOpenL1] = useState('');
  const [err, setErr] = useState('');

  const loadDash = useCallback(async () => {
    setErr('');
    try {
      const qs = new URLSearchParams();
      if (month) qs.set('month', month);
      if (group) qs.set('group', group);
      setDash(await api('/api/pool/dashboard?' + qs.toString()));
    } catch (e) { setErr(e.message); }
  }, [month, group]);

  useEffect(() => { loadDash(); }, [loadDash]);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0 }}>🗂 线索池</h2>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            未转出线索（线索库 + 活动获客 + 内容获客 + 辉哥演讲）· 按 MKT-CRM 标签体系 v3 打标
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className={'btn btn-sm ' + (tab === 'board' ? 'btn-primary' : 'btn-secondary')} onClick={() => setTab('board')}>看板</button>
          <button className={'btn btn-sm ' + (tab === 'detail' ? 'btn-primary' : 'btn-secondary')} onClick={() => setTab('detail')}>明细</button>
        </div>
      </div>

      {err && <div className="card"><div className="card-body" style={{ color: '#ef4444' }}>{err}</div></div>}

      {tab === 'board' && (
        <>
          <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap' }}>
            <select value={group} onChange={e => setGroup(e.target.value)} style={{ minWidth: 150 }}>
              <option value="">全部分组</option>
              {(dash?.byGroup || []).map(g => <option key={g.name} value={g.name}>{g.name}（{g.count}）</option>)}
            </select>
            <select value={month} onChange={e => setMonth(e.target.value)} style={{ minWidth: 140 }}>
              <option value="">全部月份</option>
              {(dash?.byMonth || []).map(m => <option key={m.name} value={m.name}>{m.name}（{m.count}）</option>)}
            </select>
            {(month || group) && <button className="btn btn-secondary btn-sm" onClick={() => { setMonth(''); setGroup(''); }}>清空</button>}
          </div>

          <div className="stats-grid">
            <Kpi label="池内线索" value={(dash?.total ?? 0).toLocaleString()} sub="未转出合计" color="#3b82f6" />
            <Kpi label="获客一级" value={(dash?.byL1?.length ?? 0)} sub="自有/活动/CEO/内容/生态/触达" color="#8b5cf6" />
            <Kpi label="已分级客户" value={((dash?.byTier || []).filter(t => !t.name.startsWith('未分级')).reduce((a, b) => a + b.count, 0)).toLocaleString()} sub="对得上大客户档案" color="#10b981" />
            <Kpi label="最大城市档" value={(dash?.byCityGrade?.[0]?.name ?? '—')} sub={`${dash?.byCityGrade?.[0]?.count ?? 0} 条`} color="#f59e0b" />
          </div>

          <Persona360 persona={dash?.persona} total={dash?.total} />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="card">
              <div className="card-header"><h3>客户等级（S/A/B/C/D）</h3><span style={{ fontSize: 11, color: 'var(--text-muted)' }}>点等级看阶段构成</span></div>
              <div className="card-body">
                {(dash?.byTier || []).map(t => (
                  <div key={t.name} style={{ marginBottom: 10 }}>
                    <div onClick={() => setOpenL1(openL1 === t.name ? '' : t.name)}
                      style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer', padding: '6px 8px', background: 'rgba(59,130,246,.08)', borderRadius: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{openL1 === t.name ? '▾' : '▸'} {t.name}</span>
                      <span style={{ fontSize: 12 }}>{t.count.toLocaleString()} <span style={{ color: 'var(--text-muted)' }}>{(t.count / (dash.total || 1) * 100).toFixed(1)}%</span></span>
                    </div>
                    {openL1 === t.name && <div style={{ paddingLeft: 14, paddingTop: 6 }}><Bars data={t.children} total={t.count} /></div>}
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header"><h3>获客渠道（一级 → 二级）</h3><span style={{ fontSize: 11, color: 'var(--text-muted)' }}>点一级展开</span></div>
              <div className="card-body">
                {(dash?.byL1 || []).map(g => (
                  <div key={g.name} style={{ marginBottom: 8 }}>
                    <div onClick={() => setOpenL1(openL1 === g.name ? '' : g.name)}
                      style={{ display: 'flex', justifyContent: 'space-between', cursor: 'pointer', padding: '6px 8px', background: 'rgba(139,92,246,.10)', borderRadius: 6 }}>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{openL1 === g.name ? '▾' : '▸'} {g.name}</span>
                      <span style={{ fontSize: 12 }}>{g.total.toLocaleString()} <span style={{ color: 'var(--text-muted)' }}>{(g.total / (dash.total || 1) * 100).toFixed(1)}%</span></span>
                    </div>
                    {openL1 === g.name && <div style={{ paddingLeft: 14, paddingTop: 6 }}><Bars data={g.children} total={g.total} /></div>}
                  </div>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="card-header"><h3>客户阶段（5 一级）</h3></div>
              <div className="card-body"><Bars data={dash?.byStageL1 || []} total={dash?.total} /></div>
            </div>

            <div className="card">
              <div className="card-header"><h3>产品线（标准化）</h3></div>
              <div className="card-body"><Bars data={(dash?.byProduct || []).slice(0, 10)} total={dash?.total} /></div>
            </div>

            {(dash?.byL3 || []).length > 0 && (
              <div className="card">
                <div className="card-header"><h3>三级细分（AI 平台 / CEO 渠道）</h3></div>
                <div className="card-body"><Bars data={dash.byL3} total={dash?.total} /></div>
              </div>
            )}

            <div className="card">
              <div className="card-header"><h3>有效性 / 归属团队</h3></div>
              <div className="card-body">
                <div style={{ marginBottom: 12 }}><Bars data={dash?.byValid || []} total={dash?.total} /></div>
                <Bars data={(dash?.byTeam || []).slice(0, 8)} total={dash?.total} />
              </div>
            </div>
          </div>
        </>
      )}

      {tab === 'detail' && <PoolDetail dash={dash} />}
    </div>
  );
}

const CHIP = { fontSize: 11, padding: '1px 6px', borderRadius: 4, background: 'rgba(59,130,246,.12)', color: '#60a5fa', marginRight: 4, display: 'inline-block', marginBottom: 2 };

function PoolDetail({ dash }) {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, pages: 1 });
  const [f, setF] = useState({ l1: '', l2: '', l3: '', product: '', month: '', q: '', page: 1 });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try {
      const qs = new URLSearchParams();
      Object.entries(f).forEach(([k, v]) => { if (v) qs.set(k, v); });
      qs.set('limit', '100');
      const d = await api('/api/pool/detail?' + qs.toString());
      setRows(d.rows || []); setMeta({ total: d.total, page: d.page, pages: d.pages });
    } catch (e) { setErr(e.message); }
    finally { setLoading(false); }
  }, [f]);
  useEffect(() => { load(); }, [load]);

  const set = (k, v) => setF(prev => ({ ...prev, [k]: v, page: 1 }));
  const l1s = (dash?.byL1 || []).map(x => x.name);
  const l2s = f.l1 ? ((dash?.byL1 || []).find(x => x.name === f.l1)?.children || []).map(x => x.name) : [];
  const l3s = (dash?.byL3 || []).map(x => x.name);
  const products = (dash?.byProduct || []).map(x => x.name);

  return (
    <div>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="card-body" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input placeholder="姓名 / 公司 / 手机号 / 标签" value={f.q} onChange={e => set('q', e.target.value)} style={{ minWidth: 240, flex: 1 }} />
          <select value={f.l1} onChange={e => setF(p => ({ ...p, l1: e.target.value, l2: '', page: 1 }))} style={{ minWidth: 130 }}>
            <option value="">获客一级</option>
            {l1s.map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <select value={f.l2} onChange={e => set('l2', e.target.value)} style={{ minWidth: 150 }} disabled={!f.l1}>
            <option value="">二级渠道</option>
            {l2s.map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <select value={f.l3} onChange={e => set('l3', e.target.value)} style={{ minWidth: 140 }}>
            <option value="">三级细分</option>
            {l3s.map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <select value={f.product} onChange={e => set('product', e.target.value)} style={{ minWidth: 130 }}>
            <option value="">产品线</option>
            {products.map(x => <option key={x} value={x}>{x}</option>)}
          </select>
          <select value={f.month} onChange={e => set('month', e.target.value)} style={{ minWidth: 120 }}>
            <option value="">月份</option>
            {(dash?.byMonth || []).map(m => <option key={m.name} value={m.name}>{m.name}</option>)}
          </select>
          {(f.l1 || f.l2 || f.l3 || f.product || f.month || f.q) &&
            <button className="btn btn-secondary btn-sm" onClick={() => setF({ l1: '', l2: '', l3: '', product: '', month: '', q: '', page: 1 })}>清空</button>}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>线索明细（{meta.total.toLocaleString()} 条）</h3>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>第 {meta.page} / {meta.pages} 页</span>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {err && <div style={{ padding: 16, color: '#ef4444' }}>{err}</div>}
          {loading && <div style={{ padding: 16, color: 'var(--text-muted)' }}>加载中…</div>}
          {!loading && !err && (
            <div className="table-wrap">
              <table className="leads-table">
                <thead>
                  <tr><th>#</th><th>分组</th><th>姓名</th><th>公司</th><th>手机号</th><th>来源</th><th>标签</th><th>进线日期</th></tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id}>
                      <td>{(meta.page - 1) * 100 + i + 1}</td>
                      <td><span style={{ ...CHIP, background: 'rgba(139,92,246,.15)', color: '#a78bfa' }}>{r.group}</span></td>
                      <td>{r.name || '—'}</td>
                      <td>{r.company || '—'}</td>
                      <td>{r.phone || '—'}</td>
                      <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.source}>{r.source}</td>
                      <td style={{ maxWidth: 340 }}>
                        <span style={CHIP}>{r.tags.l1}</span>
                        <span style={{ ...CHIP, background: 'rgba(16,185,129,.14)', color: '#34d399' }}>{r.tags.l2}</span>
                        {r.tags.l3 ? <span style={{ ...CHIP, background: 'rgba(245,158,11,.16)', color: '#fbbf24' }}>{r.tags.l3}</span> : null}
                        {r.tags.product && r.tags.product !== '未标注' ? <span style={{ ...CHIP, background: 'rgba(236,72,153,.14)', color: '#f472b6' }}>{r.tags.product}</span> : null}
                        {r.tags.industry && r.tags.industry !== '未标注' ? <span style={{ ...CHIP, background: 'rgba(14,165,233,.14)', color: '#38bdf8' }}>{r.tags.industry}</span> : null}
                        {r.tags.cityGrade && r.tags.cityGrade !== '未标注' ? <span style={CHIP}>{r.tags.cityGrade}</span> : null}
                        {r.tags.stage && r.tags.stage !== '未标注' ? <span style={{ ...CHIP, background: 'rgba(148,163,184,.18)', color: '#cbd5e1' }}>{r.tags.stage}</span> : null}
                      </td>
                      <td>{r.date || '—'}</td>
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>没有符合条件的线索</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '10px 16px', borderTop: '1px solid var(--border)' }}>
          <button className="btn btn-secondary btn-sm" disabled={meta.page <= 1} onClick={() => setF(p => ({ ...p, page: p.page - 1 }))}>上一页</button>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', alignSelf: 'center' }}>{meta.page} / {meta.pages}</span>
          <button className="btn btn-secondary btn-sm" disabled={meta.page >= meta.pages} onClick={() => setF(p => ({ ...p, page: p.page + 1 }))}>下一页</button>
        </div>
      </div>
    </div>
  );
}
