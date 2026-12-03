import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { api } from '../api.js';

const PAGE_SIZE = 50;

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

export default function LeadsPool() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [source, setSource] = useState('');
  const [group, setGroup] = useState('');
  const [month, setMonth] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try {
      const qs = new URLSearchParams();
      if (q) qs.set('q', q);
      if (source) qs.set('source', source);
      if (group) qs.set('group', group);
      if (month) qs.set('month', month);
      const d = await api('/api/leads/pool?' + qs.toString());
      setData(d);
    } catch (e) { setErr(e.message || '加载失败'); }
    finally { setLoading(false); }
  }, [q, source, month, group]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [q, source, month, group]);

  const rows = data?.rows || [];
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const view = useMemo(() => rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [rows, page]);
  const months = data?.byMonth || [];

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>🗂 线索池</h2>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            所有未转出的线索（含市场营销获客数据）· 按进线日期倒序
          </div>
        </div>
        <button className="btn btn-secondary" onClick={load}>刷新</button>
      </div>

      <div className="stats-grid">
        <Kpi label="池内线索" value={data?.total ?? '—'} sub="未转出合计" color="#3b82f6" />
        <Kpi label="市场营销获客" value={data?.marketing ?? '—'} sub="活动 / 内容 / 辉哥演讲" color="#8b5cf6" />
        <Kpi label="线索库" value={data?.other ?? '—'} sub="400 / 官网 / 官微等" color="#10b981" />
        <Kpi label="分组数" value={data?.byGroup?.length ?? '—'} sub="来源大类" color="#f59e0b" />
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input placeholder="搜索姓名 / 公司 / 手机号 / 备注" value={q} onChange={e => setQ(e.target.value)} style={{ minWidth: 260, flex: 1 }} />
          <select value={group} onChange={e => { setGroup(e.target.value); setSource(''); }} style={{ minWidth: 150 }}>
            <option value="">全部分组</option>
            {(data?.byGroup || []).map(g => <option key={g.name} value={g.name}>{g.name}（{g.count}）</option>)}
          </select>
          {group && (
            <select value={source} onChange={e => setSource(e.target.value)} style={{ minWidth: 200 }}>
              <option value="">该分组全部活动/渠道</option>
              {(data?.bySource || []).filter(s => !group || s.name.startsWith(group)).map(s => <option key={s.name} value={s.name}>{s.name}（{s.count}）</option>)}
            </select>
          )}
          <select value={month} onChange={e => setMonth(e.target.value)} style={{ minWidth: 130 }}>
            <option value="">全部月份</option>
            {months.map(m => <option key={m.name} value={m.name}>{m.name}（{m.count}）</option>)}
          </select>
          {(q || source || month || group) && <button className="btn btn-secondary" onClick={() => { setQ(''); setSource(''); setMonth(''); setGroup(''); }}>清空</button>}
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3>线索明细 {data ? `（${data.total} 条）` : ''}</h3>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>第 {page} / {pages} 页</div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          {err && <div style={{ padding: 16, color: '#ef4444' }}>{err}</div>}
          {loading && <div style={{ padding: 16, color: 'var(--text-muted)' }}>加载中…</div>}
          {!loading && !err && (
            <div className="table-wrap">
              <table className="leads-table">
                <thead>
                  <tr>
                    <th>#</th><th>分组</th><th>活动/渠道</th><th>姓名/昵称</th><th>公司</th>
                    <th>手机号</th><th>产品</th><th>状态</th><th>进线日期</th><th>备注</th>
                  </tr>
                </thead>
                <tbody>
                  {view.map((r, i) => (
                    <tr key={r.id}>
                      <td>{(page - 1) * PAGE_SIZE + i + 1}</td>
                      <td>
                        <span style={{ fontSize: 11, padding: '2px 6px', borderRadius: 4,
                          background: r.group === '线索库' ? 'rgba(59,130,246,.12)' : 'rgba(139,92,246,.15)',
                          color: r.group === '线索库' ? '#60a5fa' : '#a78bfa' }}>
                          {r.group}
                        </span>
                      </td>
                      <td>{r.source}</td>
                      <td>{r.name || '—'}</td>
                      <td>{r.company || '—'}</td>
                      <td>{r.phone || '—'}</td>
                      <td>{r.product || '—'}</td>
                      <td>{r.status || '—'}</td>
                      <td>{r.date || '—'}</td>
                      <td style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.note}>{r.note || '—'}</td>
                    </tr>
                  ))}
                  {view.length === 0 && <tr><td colSpan={10} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>没有符合条件的线索</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '10px 16px', borderTop: '1px solid var(--border)' }}>
          <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>上一页</button>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', alignSelf: 'center' }}>{page} / {pages}</span>
          <button className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => setPage(p => Math.min(pages, p + 1))}>下一页</button>
        </div>
      </div>
    </div>
  );
}
