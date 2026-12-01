import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, setHeader, fmtNum } from '../api.js';
import { Err, Loading } from '../components/Common.jsx';
import { EventStatusTag } from '../components/Tags.jsx';

export default function CeoEvents() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [drill, setDrill] = useState(null);   // { key, label }
  const [drillRows, setDrillRows] = useState(null);

  useEffect(() => {
    setHeader('📊 CEO获客·数据分析看板', <>
      <button className="btn btn-secondary" onClick={() => navigate('/ceo-events/report')}>📊 分析报告</button>
      <button className="btn btn-secondary" onClick={() => navigate('/ceo-events/data-logic')}>📐 取数逻辑</button>
      <button className="btn btn-primary" onClick={() => navigate('/ceo-events/customers')}>👥 客户明细</button>
      <button className="btn btn-secondary" onClick={() => navigate('/ceo-events/new?type=ceo')}>+ 新建活动</button>
    </>);
    api('/api/events').then(d => setData(d)).catch(e => setError(e));
  }, []);

  // 下钻数据：加微走微伴客户表，申请/开通/转出走客户级阶段表
  useEffect(() => {
    if (!drill) return;
    setDrillRows(null);
    if (drill.key === 'wechat') {
      api('/api/ceo/customers?limit=2000&page=1')
        .then(d => setDrillRows(d.data || []))
        .catch(() => setDrillRows([]));
      return;
    }
    const STAGE = { apply: '已申请OCTO', open: '已开通', sql: '已转出' }[drill.key];
    if (!STAGE) { setDrillRows([]); return; }
    api(`/api/ceo/stage/detail?stage=${encodeURIComponent(STAGE)}&limit=3000`)
      .then(d => setDrillRows(d.rows || []))
      .catch(() => setDrillRows([]));
  }, [drill]);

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
    ['活码加微', tReg, 'wechat'],
    ['OCTO申请', tLeads, 'apply'],
    ['审核开通', tMql, 'open'],
    ['转出销售', tSql, 'sql'],
  ].map(([l, v, key]) => (
      <div className="funnel-row" key={l} style={{ cursor: 'pointer' }} title="点击查看数据源明细"
           onClick={() => setDrill({ key, label: l })}>
        <span className="fl-label">{l} <span style={{opacity:.4,fontSize:10}}>↗</span></span>
        <div className="fl-bar"><div className="fl-fill" style={{ width: Math.max(v / tMax * 100, 2) + '%' }}></div></div>
        <span className="fl-val">{v}</span>
      </div>
    ));

  const kpiCards = [
    { v: ceo.length, l: '🎯 CEO获客活动', c: 'var(--pink)', key: 'events' },
    { v: fmtNum(tReg), l: '👥 活码加微', c: 'var(--accent)', key: 'wechat' },
    { v: fmtNum(tLeads), l: '📝 OCTO申请', c: 'var(--info)', key: 'apply' },
    { v: fmtNum(tMql), l: '✅ 审核开通', c: 'var(--success)', key: 'open' },
    { v: tSql, l: '📤 转出销售', c: 'var(--warning)', key: 'sql' },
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
                 onClick={() => setDrill({ key: s.key, label: s.l.replace(/^\S+\s*/, '') })}>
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
          <div className="card" style={{ width:'min(1080px,96vw)', maxHeight:'86vh', display:'flex', flexDirection:'column', overflow:'hidden' }}
               onClick={e => e.stopPropagation()}>
            <div className="card-header" style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <h3>
                {drill.key === 'wechat' ? '👥 活码加微 · 客户级明细'
                  : drill.key === 'events' ? '🎯 CEO获客活动 · 场次明细'
                  : `${drill.label} · 场次明细`}
                <span style={{ marginLeft:8, fontSize:12, fontWeight:400, color:'var(--text-muted)' }}>
                  {drill.key === 'wechat' && drillRows && `共 ${drillRows.length} 人`}
                </span>
              </h3>
              <span style={{ cursor:'pointer', fontSize:20, color:'var(--text-muted)' }} onClick={() => setDrill(null)}>×</span>
            </div>

            {drill.key === 'wechat' ? (
              <div className="card-body" style={{ overflow:'auto', padding:0 }}>
                {!drillRows ? <div style={{ padding:24, textAlign:'center', color:'var(--text-muted)' }}>加载中...</div> : (
                  <table>
                    <thead><tr><th>微信昵称</th><th>姓名</th><th>公司</th><th>电话</th><th>所属活动</th><th>加微时间</th><th>状态</th></tr></thead>
                    <tbody>
                      {drillRows.length ? drillRows.map(r => (
                        <tr key={r.id}>
                          <td>{r.wechat_nickname || '—'}</td>
                          <td>{r.contact_name || '—'}</td>
                          <td>{r.company_name || '—'}</td>
                          <td>{r.phone || '—'}</td>
                          <td style={{ fontSize:12 }}>{r.event_name || '—'}</td>
                          <td>{r.add_time || '—'}</td>
                          <td>{r.status || '待跟进'}</td>
                        </tr>
                      )) : <tr><td colSpan="7" style={{ textAlign:'center', color:'var(--text-muted)', padding:20 }}>暂无客户记录</td></tr>}
                    </tbody>
                  </table>
                )}
              </div>
            ) : drill.key === 'events' ? (
              <div className="card-body" style={{ overflow:'auto', padding:0 }}>
                <table>
                  <thead>
                    <tr>
                      <th>活动</th><th>日期</th><th>出席人</th>
                      <th>加微</th><th>申请</th><th>开通</th><th>转出</th>
                      <th>逐客户明细</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ceo.map(e => (
                      <tr key={e.id}>
                        <td><strong>{e.name}</strong></td>
                        <td>{e.date || '—'}</td>
                        <td style={{ fontSize:12 }}>{e.key_messages || '—'}</td>
                        <td>{e.wechat_followers || 0}</td>
                        <td>{e.registrations || 0}</td>
                        <td>{e.activations || 0}</td>
                        <td>{e.sql_count || 0}</td>
                        <td style={{ fontSize:12 }}>
                          <span style={{ cursor:'pointer', color:'var(--accent)' }}
                                onClick={() => navigate(`/ceo-events/customers?event=${e.id}`)}>客户明细 →</span>
                        </td>
                      </tr>
                    ))}
                    <tr style={{ background:'var(--bg-elev)', fontWeight:700 }}>
                      <td>合计</td><td>—</td><td>—</td><td>{tReg}</td><td>{tLeads}</td><td>{tMql}</td><td>{tSql}</td><td>—</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="card-body" style={{ overflow:'auto', padding:0 }}>
                {!drillRows ? <div style={{ padding:24, textAlign:'center', color:'var(--text-muted)' }}>加载中...</div> : (
                  <table>
                    <thead>
                      <tr><th>微信昵称</th><th>姓名</th><th>公司</th><th>手机</th><th>所属活动</th><th>阶段</th><th>时间</th><th>匹配依据</th></tr>
                    </thead>
                    <tbody>
                      {drillRows.length ? drillRows.map((r, i) => (
                        <tr key={r.id || i}>
                          <td>{r.nickname || '—'}</td>
                          <td>{r.contact_name || '—'}</td>
                          <td>{r.company_name || '—'}</td>
                          <td>{r.phone || '—'}</td>
                          <td style={{ fontSize:12 }}>{r.activity || '—'}</td>
                          <td style={{ fontSize:12 }}>{r.stage || '—'}</td>
                          <td style={{ fontSize:12 }}>{r.open_time || r.apply_time || r.transfer_time || r.add_time || '—'}</td>
                          <td style={{ fontSize:11, color:'var(--text-muted)' }}>{r.match_basis || '—'}</td>
                        </tr>
                      )) : <tr><td colSpan="8" style={{ textAlign:'center', color:'var(--text-muted)', padding:20 }}>该阶段暂无客户级数据</td></tr>}
                    </tbody>
                  </table>
                )}
                <div style={{ padding:'10px 14px', fontSize:12, color:'var(--text-muted)', borderTop:'1px solid var(--border)' }}>
                  数据源：千寻 2026-12-01 交付的客户级漏斗底表（{drillRows ? drillRows.length : 0} 条）。申请/开通是按「微信昵称 = 申请表昵称」匹配的，<strong>存在撞名，匹配依据列已标注</strong>，不代表 100% 准确。
                </div>
              </div>
            )}
                  <tbody>
                    {ceo.map(e => {
                      const val = drill.key === 'apply' ? (e.registrations || 0)
                        : drill.key === 'open' ? (e.activations || 0)
                        : drill.key === 'sql' ? (e.sql_count || 0)
                        : (e.wechat_followers || 0);
                      return (
                        <tr key={e.id}>
                          <td><strong>{e.name}</strong></td>
                          <td>{e.date || '—'}</td>
                          <td style={{ fontSize:12 }}>{e.key_messages || '—'}</td>
                          <td style={{ fontWeight: 700 }}>{val}</td>
                          {drill.key === 'events' && <><td>{e.registrations || 0}</td><td>{e.activations || 0}</td><td>{e.sql_count || 0}</td></>}
                          <td style={{ fontSize:12 }}>
                            <span className="clickable-row" style={{ cursor:'pointer', color:'var(--accent)' }}
                                  onClick={() => navigate(`/ceo-events/customers?event=${e.id}`)}>客户明细 →</span>
                          </td>
                        </tr>
                      );
                    })}
                    <tr style={{ background:'var(--bg-elev)', fontWeight:700 }}>
                      <td>合计</td><td>—</td><td>—</td>
                      <td>{drill.key === 'apply' ? tLeads : drill.key === 'open' ? tMql : drill.key === 'sql' ? tSql : tReg}</td>
                      {drill.key === 'events' && <><td>{tLeads}</td><td>{tMql}</td><td>{tSql}</td></>}
                      <td>—</td>
                    </tr>
                  </tbody>
                </table>
                {drill.key !== 'events' && (
                  <div style={{ padding:'10px 14px', fontSize:12, color:'var(--text-muted)', borderTop:'1px solid var(--border)' }}>
                    注：{drill.label} 的<strong>逐客户</strong>名单需要客户级阶段字段（当前库只有加微记录），已向千寻要数据，拿到后这条下钻会换成客户级明细。
                  </div>
                )}
              </div>
            )}

            <div style={{ padding:'10px 14px', borderTop:'1px solid var(--border)', display:'flex', justifyContent:'flex-end', gap:8 }}>
              <button className="btn btn-secondary" onClick={() => navigate('/ceo-events/customers')}>👥 客户明细</button>
              <button className="btn btn-secondary" onClick={() => setDrill(null)}>关闭</button>
            </div>
          </div>
        </div>
      )}
</>
  );
}
