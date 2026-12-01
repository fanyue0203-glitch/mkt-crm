import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setHeader, fmtNum } from '../api.js';
import { Err, Loading } from '../components/Common.jsx';
import { EventStatusTag } from '../components/Tags.jsx';

export default function CeoEvents() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [drill, setDrill] = useState(null);   // { label, field }

  useEffect(() => {
    setHeader('📊 CEO获客·数据分析看板', <>
      <button className="btn btn-secondary" onClick={() => navigate('/ceo-events/report')}>📊 分析报告</button>
      <button className="btn btn-secondary" onClick={() => navigate('/ceo-events/data-logic')}>📐 取数逻辑</button>
      <button className="btn btn-primary" onClick={() => navigate('/ceo-events/customers')}>👥 客户明细</button>
      <button className="btn btn-secondary" onClick={() => navigate('/ceo-events/new?type=ceo')}>+ 新建活动</button>
    </>);
    api('/api/events').then(d => setData(d)).catch(e => setError(e));
  }, []);

  if (error) return <Err error={error} />;
  if (!data) return <Loading />;

  const all = data.data || [];
  // CEO获客活动 = 所有「CEO获客·X出席」的场次（含吴明辉、姜平等出席人），不要只按吴明辉过滤，否则十月会少一场
  const ceo = all.filter(e => (e.topic || '').includes('CEO获客') || e.key_messages === '吴明辉(CEO)');
  const mkt = all.filter(e => !ceo.includes(e));

  // CEO获客汇总（数据源：events表CEO获客活动，口径与CEO获客数据分析报告一致）
  const tReg = ceo.reduce((s, e) => s + (e.wechat_followers || 0), 0);
  const tLeads = ceo.reduce((s, e) => s + (e.registrations || 0), 0);
  const tMql = ceo.reduce((s, e) => s + (e.activations || 0), 0);
  const tSql = ceo.reduce((s, e) => s + (e.sql_count || 0), 0);
  const tMax = Math.max(tReg, 1);

  const funnel = [
    ['活码加微', tReg, 'wechat_followers'],
    ['OCTO申请', tLeads, 'registrations'],
    ['审核开通', tMql, 'activations'],
    ['转出销售', tSql, 'sql_count'],
  ].map(([l, v, field]) => (
      <div className="funnel-row" key={l} style={{ cursor: 'pointer' }} title="点击查看数据源明细"
           onClick={() => setDrill({ label: l, field })}>
        <span className="fl-label">{l} <span style={{opacity:.4,fontSize:10}}>↗</span></span>
        <div className="fl-bar"><div className="fl-fill" style={{ width: Math.max(v / tMax * 100, 2) + '%' }}></div></div>
        <span className="fl-val">{v}</span>
      </div>
    ));

  const kpiCards = [
    { v: ceo.length, l: '🎯 CEO获客活动', c: 'var(--pink)', field: null },
    { v: fmtNum(tReg), l: '👥 活码加微', c: 'var(--accent)', field: 'wechat_followers' },
    { v: fmtNum(tLeads), l: '📝 OCTO申请', c: 'var(--info)', field: 'registrations' },
    { v: fmtNum(tMql), l: '✅ 审核开通', c: 'var(--success)', field: 'activations' },
    { v: tSql, l: '📤 转出销售', c: 'var(--warning)', field: 'sql_count' },
  ];

  return (
    <>
      <div className="sticky-bar">
        <div className="tabs" style={{ marginBottom: 8 }}>
          <div className="tab active">📊 数据分析看板</div>
          <div className="tab" onClick={() => navigate('/ceo-events/customers')} style={{ cursor: 'pointer' }}>👥 客户明细</div>
        </div>
        <div className="stats-grid" style={{gridTemplateColumns:'repeat(5,1fr)',gap:8,padding:'0 0 8px'}}>
          {kpiCards.map(s => (
            <div className="stat-card" key={s.l} style={{padding:'8px 4px', cursor:'pointer'}}
                 title="点击查看数据源明细"
                 onClick={() => setDrill({ label: s.l.replace(/^\S+\s*/, ''), field: s.field })}>
              <div className="accent-bar" style={{ background: s.c }}></div>
              <div className="stat-value" style={{ color: s.c, fontSize:18 }}>{s.v}</div>
              <div className="stat-label" style={{fontSize:11}}>{s.l} <span style={{opacity:.45,fontSize:10}}>↗</span></div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
        <div className="card">
          <div className="card-header"><h3>🎯 CEO获客漏斗（{ceo.length}场活动·全渠道总计）</h3></div>
          <div className="card-body">
            {funnel}
            <div style={{ marginTop: 12, fontSize: 12, color: 'var(--text-muted)' }}>口径：REG=活码加微，LEADS=OCTO申请，MQL=审核开通，SQL=转出销售；混沌学院无活码直接发开通链接</div>
          </div>
        </div>
        <div className="card">
          <div className="card-header"><h3>💡 核心洞察</h3></div>
          <div className="card-body">
            <div className="highlight-box success"><strong>渠道效果排名：</strong>🥇混沌学院(94%通过率·CEO社群信任背书) 🥈《晚点》头条(33%·流量最大198加微) 🥉Octo产品发布(12%·小规模精准)；混沌+晚点贡献96%开通量</div>
            <div className="highlight-box"><strong>活动获客≠大客户获取：</strong>39家大客户中25家(64%)来自高管直推，贡献100%签约+90%+管线；线上活动是品牌势能和信任入口</div>
            <div className="highlight-box warning"><strong>混沌模式值得复制：</strong>不走活码直接发开通链接(94%通过率)——CEO在高信任社群分享→直接引导注册，跳过加微中间环节</div>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header"><h3>📊 逐活动转化对比 <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 400 }}>点击行查看明细 →</span></h3></div>
        <div className="card-body" style={{ padding: 0 }}>
          <table>
            <tr><th>活动</th><th>日期</th><th>获客方式</th><th>加微</th><th>申请</th><th>开通</th><th>转出</th><th>转化率</th></tr>
            {ceo.length ? ceo.map(e => {
              const rate = e.wechat_followers > 0
                ? ((e.activations || 0) / e.wechat_followers * 100).toFixed(0) + '%'
                : (e.registrations > 0 ? ((e.activations || 0) / e.registrations * 100).toFixed(0) + '%(申请→)' : '—');
              return (
                <tr className="clickable-row" key={e.id} onClick={() => navigate(`/ceo-events/${e.id}`)}>
                  <td><strong>{e.name}</strong></td>
                  <td>{e.date || '—'}</td>
                  <td style={{ fontSize: 12 }}>{e.wechat_followers > 0 ? '企微活码扫码' : '直接开通链接'}</td>
                  <td>{e.wechat_followers > 0 ? e.wechat_followers : '无活码'}</td>
                  <td style={{ fontWeight: 600 }}>{e.registrations || 0}</td>
                  <td style={{ fontWeight: 600, color: 'var(--success)' }}>{e.activations || 0}</td>
                  <td>{e.sql_count || 0}</td>
                  <td>{rate}</td>
                </tr>
              );
            }) : <tr><td colSpan={8}><div className="empty-state"><p>暂无CEO获客活动</p></div></td></tr>}
          </table>
        </div>
      </div>

      {mkt.length ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-header"><h3>🎪 市场部活动（{mkt.length}场）<span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 400 }}>点击行查看明细 →</span></h3></div>
          <div className="card-body" style={{ padding: 0 }}>
            <table>
              <tr><th>活动</th><th>日期</th><th>类型</th><th>报名</th><th>到场</th><th>留资</th><th>MQL</th></tr>
              {mkt.map(e => (
                <tr className="clickable-row" key={e.id} onClick={() => navigate(`/ceo-events/${e.id}`)}>
                  <td><strong>{e.name}</strong></td>
                  <td>{e.date || '—'}</td>
                  <td>{e.event_type || '—'}</td>
                  <td>{fmtNum(e.registrations)}</td>
                  <td>{fmtNum(e.audience_count)}</td>
                  <td>{e.activations || 0}</td>
                  <td>{e.mql_count || 0}</td>
                </tr>
              ))}
            </table>
          </div>
        </div>
      ) : null}
    
      {drill && (
        <div style={{ position:'fixed', inset:0, background:'rgba(4,8,18,.75)', zIndex:9999,
                      display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}
             onClick={() => setDrill(null)}>
          <div className="card" style={{ width:'min(980px,96vw)', maxHeight:'86vh', display:'flex', flexDirection:'column', overflow:'hidden' }}
               onClick={e => e.stopPropagation()}>
            <div className="card-header" style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <h3>📌 {drill.label} · 数据源明细（{ceo.length} 场 CEO 获客活动）</h3>
              <span style={{ cursor:'pointer', fontSize:20, color:'var(--text-muted)' }} onClick={() => setDrill(null)}>×</span>
            </div>
            <div className="card-body" style={{ overflow:'auto', padding:0 }}>
              <table>
                <thead>
                  <tr><th>活动</th><th>日期</th><th>活码加微</th><th>OCTO申请</th><th>审核开通</th><th>转出销售</th></tr>
                </thead>
                <tbody>
                  {ceo.map(e => (
                    <tr key={e.id} className="clickable-row" onClick={() => navigate(`/ceo-events/${e.id}`)}>
                      <td><strong>{e.name}</strong></td>
                      <td>{e.date || '—'}</td>
                      <td style={{ fontWeight: drill.field === 'wechat_followers' ? 700 : 400 }}>{e.wechat_followers || 0}</td>
                      <td style={{ fontWeight: drill.field === 'registrations' ? 700 : 400 }}>{e.registrations || 0}</td>
                      <td style={{ fontWeight: drill.field === 'activations' ? 700 : 400 }}>{e.activations || 0}</td>
                      <td style={{ fontWeight: drill.field === 'sql_count' ? 700 : 400 }}>{e.sql_count || 0}</td>
                    </tr>
                  ))}
                  <tr style={{ background:'var(--bg-elev)', fontWeight:700 }}>
                    <td>合计</td><td>—</td><td>{tReg}</td><td>{tLeads}</td><td>{tMql}</td><td>{tSql}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div style={{ padding:'10px 14px', borderTop:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <span style={{ fontSize:12, color:'var(--text-muted)' }}>口径：REG=活码加微，LEADS=OCTO申请，MQL=审核开通，SQL=转出销售；点行进入活动详情</span>
              <button className="btn btn-secondary" onClick={() => navigate('/ceo-events/customers')}>👥 查看客户明细</button>
            </div>
          </div>
        </div>
      )}
</>
  );
}
