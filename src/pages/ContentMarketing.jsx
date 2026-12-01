import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

// ===== 内容营销获客（首页只露漏斗 banner，明细进二级页）=====
export default function ContentMarketingSection({ nav }) {
  const [sum, setSum] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    api('/api/marketing-content/summary').then(setSum).catch(e => setErr(e.message));
  }, []);

  const goDetail = (tier) => nav('/marketing-campaign/content/' + tier);

  return (
    <div className="mc-card cm-section">
      <div className="mc-card-head">
        <div>
          <h3>📰 内容营销获客 <span className="mc-info" title="内容营销三阶漏斗：企微新增好友 → 领取内容资料 → 转出销售跟进">ⓘ</span></h3>
          <p className="mc-sub">
            取数周期 {sum?.period?.from || '—'} ~ {sum?.period?.to || '—'} · 点击任一数字进入明细
          </p>
        </div>
        <div className="mc-head-actions">
          <span className="mc-ev-foot" style={{ padding: 0 }}>
            企微新增 <b>{sum?.wecom ?? '—'}</b> / 留资 <b>{sum?.retained ?? '—'}</b> / 转出 <b>{sum?.transferred ?? '—'}</b>
          </span>
        </div>
      </div>

      <div className="cm-funnel">
        <div className="cm-funnel-item" onClick={() => goDetail('wecom')}>
          <div className="cm-f-lb">新增潜客好友</div>
          <div className="cm-f-v">{sum?.wecom ?? '—'}</div>
          <div className="cm-f-sub">企微全年新增 · 100%</div>
        </div>
        <div className="cm-funnel-arrow">→</div>
        <div className="cm-funnel-item" onClick={() => goDetail('retained')}>
          <div className="cm-f-lb">内容营销留资</div>
          <div className="cm-f-v">{sum?.retained ?? '—'}</div>
          <div className="cm-f-sub">领取内容资料 · {sum?.rates?.retainedRate ?? '—'}%</div>
        </div>
        <div className="cm-funnel-arrow">→</div>
        <div className="cm-funnel-item" onClick={() => goDetail('transferred')}>
          <div className="cm-f-lb">转出销售跟进</div>
          <div className="cm-f-v">{sum?.transferred ?? '—'}</div>
          <div className="cm-f-sub">已分配销售 · {sum?.rates?.transferRate ?? '—'}%</div>
        </div>
      </div>

      {err && <div className="cm-err">⚠ {err}</div>}
    </div>
  );
}

// ===== 二级页：内容营销明细 =====
const TABS = [
  { key: 'wecom', label: '新增潜客好友', color: '#3b82f6' },
  { key: 'retained', label: '内容营销留资', color: '#8b5cf6' },
  { key: 'transferred', label: '转出销售跟进', color: '#10b981' },
];

export function ContentMarketingDetail({ nav, tier = 'wecom' }) {
  const [tab, setTab] = useState(tier);
  const [list, setList] = useState(null);
  const [opts, setOpts] = useState(null);
  const [stats, setStats] = useState(null);
  const [q, setQ] = useState('');
  const [owner, setOwner] = useState('');
  const [channel, setChannel] = useState('');
  const [page, setPage] = useState(1);
  const [err, setErr] = useState(null);

  useEffect(() => { setTab(tier); }, [tier]);

  useEffect(() => {
    setList(null); setStats(null); setOpts(null); setPage(1); setQ(''); setOwner(''); setChannel('');
    api(`/api/marketing-content/options?tier=${tab}`).then(setOpts).catch(() => {});
    api(`/api/marketing-content/stats?tier=${tab}`).then(setStats).catch(() => {});
  }, [tab]);

  useEffect(() => {
    setList(null);
    const p = new URLSearchParams({ tier: tab, page, size: 20 });
    if (q) p.set('q', q);
    if (owner) p.set('owner', owner);
    if (channel) p.set('channel', channel);
    api('/api/marketing-content/leads?' + p).then(setList).catch(e => setErr(e.message));
  }, [tab, page, q, owner, channel]);

  const switchTab = (t) => { setTab(t); nav('/marketing-campaign/content/' + t, { replace: true }); };

  return (
    <div className="mc-wrap mc-v2">
      <button className="mc-btn mc-btn-ghost mc-btn-xs" style={{ marginBottom: 12 }}
        onClick={() => nav('/marketing-campaign')}>← 返回活动获客</button>

      <div className="mc-card">
        <div className="mc-card-head">
          <div>
            <h3>📰 内容营销获客 · 明细</h3>
            <p className="mc-sub">按阶段查看明细 · 支持搜索与筛选</p>
          </div>
          <div className="mc-head-actions">
            <span className="mc-ev-foot" style={{ padding: 0 }}>共 <b>{list?.total ?? '—'}</b> 条</span>
          </div>
        </div>

        <div className="cm-tabs">
          {TABS.map(t => (
            <button key={t.key} className={'cm-tab' + (tab === t.key ? ' on' : '')}
              style={tab === t.key ? { borderColor: t.color, color: t.color } : {}}
              onClick={() => switchTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>

        {stats && (
          <div className="cm-stats">
            {(stats.industryTop || []).slice(0, 8).map(x => (
              <span key={'i' + x.value} className="cm-chip">{x.value} <b>{x.count}</b></span>
            ))}
          </div>
        )}

        <div className="cm-filters">
          <input className="cm-input" placeholder="搜索姓名 / 公司 / 手机 / 需求 / 标签" value={q}
            onChange={e => { setQ(e.target.value); setPage(1); }} />
          {opts?.owners?.length > 0 && (
            <select className="cm-input" value={owner} onChange={e => { setOwner(e.target.value); setPage(1); }}>
              <option value="">全部负责人</option>
              {opts.owners.map(o => <option key={o} value={o}>{o}</option>)}
            </select>
          )}
          {opts?.channels?.length > 0 && (
            <select className="cm-input" value={channel} onChange={e => { setChannel(e.target.value); setPage(1); }}>
              <option value="">全部渠道/报告</option>
              {opts.channels.slice(0, 80).map(o => <option key={o} value={o}>{o.length > 34 ? o.slice(0, 34) + '…' : o}</option>)}
            </select>
          )}
          <span className="cm-total">共 <b>{list?.total ?? '—'}</b> 条</span>
        </div>

        {!list ? <div className="cm-loading">⏳ 加载明细...</div> : (
          <>
            <div className="cm-table-wrap">
              <table className="cm-table">
                <thead>
                  <tr>
                    <th>客户名称</th>
                    <th>企业名称</th>
                    {tab !== 'transferred' && <th>备注名</th>}
                    <th>手机号</th>
                    {tab === 'transferred' && <th>具体合作需求</th>}
                    <th>{tab === 'transferred' ? '内容渠道' : '添加渠道 / 报告'}</th>
                    {tab !== 'transferred' && <th>企微来源</th>}
                    <th>{tab === 'transferred' ? '分配登记人' : '所属客服'}</th>
                    <th>{tab === 'transferred' ? '行业' : '企业标签'}</th>
                    <th>日期</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.map(r => (
                    <tr key={r.id}>
                      <td className="cm-strong">{r.contact_name || '—'}</td>
                      <td>{r.company_name || '—'}</td>
                      {tab !== 'transferred' && <td className="cm-dim">{r.nickname || '—'}</td>}
                      <td className="cm-mono">{r.phone || '—'}</td>
                      {tab === 'transferred' && <td className="cm-need" title={r.need_text}>{r.need_text || '—'}</td>}
                      <td className="cm-dim" title={r.channel}>{r.channel || '—'}</td>
                      {tab !== 'transferred' && <td className="cm-dim">{r.wecom_source || '—'}</td>}
                      <td>{r.owner || '—'}</td>
                      <td className="cm-dim" title={tab === 'transferred' ? r.industry_raw : r.tags}>
                        {tab === 'transferred' ? (r.industry_raw || '—') : (r.tags || '—')}
                      </td>
                      <td className="cm-mono">{r.created_date || '—'}</td>
                    </tr>
                  ))}
                  {!list.data.length && <tr><td colSpan={9} className="cm-empty">没有匹配的数据</td></tr>}
                </tbody>
              </table>
            </div>

            <div className="cm-pager">
              <button className="mc-btn mc-btn-ghost mc-btn-xs" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</button>
              <span>第 {list.page} / {list.pages} 页</span>
              <button className="mc-btn mc-btn-ghost mc-btn-xs" disabled={page >= list.pages} onClick={() => setPage(p => p + 1)}>下一页</button>
            </div>
          </>
        )}

        {err && <div className="cm-err">⚠ {err}</div>}
      </div>
    </div>
  );
}
