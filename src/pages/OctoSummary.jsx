import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api, setHeader, setBadge, toast } from '../api.js';
import { Err, Loading } from '../components/Common.jsx';
import { StageBars } from '../components/DataBars.jsx';
import { TierBadge, CustomerStageTag } from '../components/Tags.jsx';

const short = (s, n = 90) => { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s; };
const money = a => a.deal_amount ? `${a.deal_amount}万` : ((a.estimated_budget || '').replace('¥', '') || '—');

const SECTION_TITLES = ['大盘概览', '重点客户', '行业洞察', '需求共性', '阻碍卡点', '竞品分析', '成功/失败模式'];
const CN_NUMS = ['一', '二', '三', '四', '五', '六', '七'];

// 明细钻取弹层：列出该维度的所有客户，点一条进档案
function DrillModal({ title, subtitle, items, onClose }) {
  React.useEffect(() => {
    const esc = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);
  const navigate = useNavigate();
  const list = items || [];
  const total = list.reduce((s, a) => s + (+a.deal_amount || 0), 0);
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(2,6,23,.72)', zIndex: 900, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '6vh 16px 16px', overflow: 'auto' }}>
      <div onClick={e => e.stopPropagation()} style={{ width: 'min(760px,100%)', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,.5)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: 15 }}>{title}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{subtitle || ''}　共 {list.length} 家{total ? ` · 合计 ${Math.round(total * 10) / 10}万` : ''}</div>
          </div>
          <span onClick={onClose} style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: 18, lineHeight: 1 }}>✕</span>
        </div>
        <div style={{ padding: '8px 10px', maxHeight: '65vh', overflow: 'auto' }}>
          {list.length ? list.map(a => (
            <div key={a.id} className="clickable-row" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderBottom: '1px solid var(--border)', cursor: 'pointer' }}
              onClick={() => { onClose(); navigate(`/octo/account/${a.id}`); }}>
              <TierBadge tier={a.tier} style={{ width: 'auto', height: 'auto', padding: '1px 6px', fontSize: 10 }} />
              <span style={{ fontWeight: 600, fontSize: 13, flex: 1, minWidth: 0 }}>{a.company_name}</span>
              {a.customer_stage ? <CustomerStageTag s={a.customer_stage} /> : null}
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-light)', width: 80, textAlign: 'right' }}>{a.deal_amount ? a.deal_amount + '万' : '—'}</span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>›</span>
            </div>
          )) : <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>暂无明细数据</div>}
        </div>
      </div>
    </div>
  );
}

export default function OctoSummary() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'dashboard';
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setHeader('🐙 Octo 大客户复盘', <>
      <button className="btn btn-secondary" onClick={() => navigate('/octo/pipeline')}>📊 看板视图</button>
      <button className="btn btn-primary" onClick={() => navigate('/octo/account-form')}>+ 新建客户</button>
    </>);
    api('/api/octo/summary').then(d => {
      setData(d);
      const k = d.kpi || {};
      setBadge('blockers', (k.blockers || 0) + (k.pendingDecisions || 0));
    }).catch(e => setError(e));
  }, []);

  if (error) return <Err error={error} />;
  if (!data) return <Loading />;

  return (
    <>
      <div className="sub-tabs">
        <div className={'tab' + (tab === 'dashboard' ? ' active' : '')} onClick={() => setSearchParams({ tab: 'dashboard' })}>📊 全景报告</div>
        <div className={'tab' + (tab === 'list' ? ' active' : '')} onClick={() => setSearchParams({ tab: 'list' })}>🏢 全部客户</div>
      </div>
      {tab === 'dashboard' ? <OctoDashboard d={data} /> : <OctoListTab />}
    </>
  );
}

// ===== 全景报告（8大板块）=====
function OctoDashboard({ d }) {
  const navigate = useNavigate();
  const k = d.kpi || {};
  const clink = a => (
    <span onClick={() => navigate(`/octo/account/${a.id}`)} style={{ cursor: 'pointer', color: 'var(--accent-light)', fontWeight: 700 }}>{a.company_name}</span>
  );

  const signed = d.signed || [], bidding = d.bidding || [], bClass = d.bClass || [], cClass = d.cClass || [], dClass = d.dClass || [], deadAll = d.deadAll || [];
  const wonAmt = signed.reduce((s, a) => s + (a.deal_amount || 0), 0);
  const bPipe = bClass.reduce((s, a) => s + (a.deal_amount || 0), 0);
  const bidPipe = bidding.reduce((s, a) => s + (a.deal_amount || 0), 0);
  const totalPlus = wonAmt + bPipe + bidPipe;

  // 明细钻取弹层
  const [drill, setDrill] = useState(null);
  const pick = (a) => ({ id: a.id, company_name: a.company_name, tier: a.tier, deal_amount: a.deal_amount, customer_stage: a.customer_stage });
  const toStage = s => ({ title: `${s} · 客户明细`, items: (d.byStage || []).find(x => x.stage === s)?.clients || [] });
  const pipelineAll = [...signed, ...bidding, ...bClass];

  const [activeSec, setActiveSec] = useState(1);
  React.useEffect(() => {
    const obs = () => {
      for (let i = 1; i <= SECTION_TITLES.length; i++) {
        const el = document.getElementById(`pano-${i}`);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.top <= 140 && r.bottom > 140) { setActiveSec(i); break; }
        }
      }
    };
    window.addEventListener('scroll', obs, { passive: true });
    return () => window.removeEventListener('scroll', obs);
  }, []);
  const sectionNav = SECTION_TITLES.map((t, i) => (
    <a key={t} className={'tag ' + (activeSec === i + 1 ? 'tag-green' : 'tag-blue')} style={{ cursor: 'pointer', margin: 3, fontWeight: activeSec === i + 1 ? 700 : 400 }}
      onClick={() => document.getElementById(`pano-${i + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
      {CN_NUMS[i]} {t}
    </a>
  ));

  const ov = (value, label, color, onClick) => (
    <div className="overview-item" key={label} onClick={onClick} style={{ cursor: onClick ? 'pointer' : 'default' }}
      onMouseEnter={e => { if (onClick) e.currentTarget.style.borderColor = 'var(--accent)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; }}>
      <div className="ov-value" style={{ color }}>{value}</div>
      <div className="ov-label">{label}{onClick ? ' ›' : ''}</div>
    </div>
  );

  const statCards = (
    <div className="strategy-overview">
      {ov(k.totalAccounts, '覆盖客户', 'var(--accent-light)', () => navigate('/octo?tab=list'))}
      {ov(signed.length, '已签约/交付', 'var(--success)', () => setDrill({ title: '已签约/交付 · 客户明细', items: signed }))}
      {ov(bidding.length, '投标中', 'var(--warning)', () => setDrill({ title: '投标中 · 客户明细', items: bidding }))}
      {ov(bClass.length, 'B类重点', 'var(--accent)', () => setDrill({ title: 'B类重点推进 · 客户明细', items: bClass }))}
      {ov(totalPlus + '万+', '签约+管线', 'var(--pink)', () => setDrill({ title: '签约+管线金额明细', subtitle: `已签约 ${wonAmt}万 + B类 ${bPipe}万 + 投标中 ${bidPipe}万`, items: pipelineAll }))}
      {ov(deadAll.length, '战败/放弃', 'var(--danger)', () => setDrill({ title: '战败/放弃 · 客户明细', items: deadAll }))}
    </div>
  );

  const signedCards = signed.map(a => (
    <div className="signed-card" key={a.id} onClick={() => navigate(`/octo/account/${a.id}`)}>
      <div className="sc-top"><TierBadge tier={a.tier} /><span className="sc-name">{a.company_name}</span></div>
      <div className="sc-amount">{money(a)}</div>
      <div className="sc-owner">👤 {a.assigned_to || ''}</div>
      <div className="sc-status">{short(a.customer_recognition || a.product_solutions_detail || a.next_step || a.needs_summary, 120)}</div>
    </div>
  ));

  const yutong = bidding[0];
  const biddingCard = yutong ? (
    <div className="bidding-card" onClick={() => navigate(`/octo/account/${yutong.id}`)}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div>
          <TierBadge tier={yutong.tier} />
          <span className="bc-name" style={{ marginLeft: 8 }}>{yutong.company_name}</span>
          <div className="bc-amount">≤{yutong.deal_amount || 200}万<span style={{ fontSize: 13, color: '#fca5a5', fontWeight: 400 }}> + 二三期各200万</span></div>
        </div>
        <div className="countdown">⏰ 9/25前出结果</div>
      </div>
      <div className="bc-meta">
        <div className="bc-meta-item"><div className="bc-meta-label">负责人</div><div className="bc-meta-value">{yutong.assigned_to || ''}</div></div>
        <div className="bc-meta-item"><div className="bc-meta-label">进展</div><div className="bc-meta-value">9/18郑州述标完成</div></div>
        <div className="bc-meta-item"><div className="bc-meta-label">联系人</div><div className="bc-meta-value">16+联系人 / 10条线</div></div>
        <div className="bc-meta-item"><div className="bc-meta-label">竞品</div><div className="bc-meta-value">酷开/实在/联想/腾讯/阿里</div></div>
      </div>
      <div className="highlight-box danger" style={{ marginTop: 10 }}>姜平定调「亏本也拿」；客户认可 Octo 是 AI 原生平台（非 AI 增强工具）；11月需量化提效。</div>
    </div>
  ) : null;

  const bCards = bClass.map(a => (
    <div className="bclass-card" key={a.id} onClick={() => navigate(`/octo/account/${a.id}`)}>
      <div className="bcc-top">
        <TierBadge tier={a.tier} style={{ width: 'auto', height: 'auto', padding: '1px 6px', fontSize: 10 }} />
        <span className="bcc-name">{a.company_name}</span>
        <span className="bcc-amount">{money(a)}</span>
      </div>
      <div className="bcc-owner">👤 {a.assigned_to || ''}</div>
      <div className="bcc-status">{short(a.product_solutions_detail || a.needs_summary || a.next_step, 105)}</div>
      {a.blockers ? <div className="bcc-blocker">⚠️ {short(a.blockers, 70)}</div> : null}
    </div>
  ));

  const compact = arr => arr.map(a => (
    <div className="compact-item" key={a.id} onClick={() => navigate(`/octo/account/${a.id}`)}>
      <TierBadge tier={a.tier} style={{ width: 'auto', height: 'auto', padding: '2px 6px', fontSize: 10 }} />
      <span className="ci-name">{a.company_name}</span>
      <span className="ci-status">{short(a.needs_summary || a.blockers || a.next_step || a.core_painpoint, 100)}</span>
      <span className="ci-owner">{a.assigned_to || ''}</span>
    </div>
  ));

  const byIndustry = d.byIndustry || [];
  const indMax = Math.max(...byIndustry.map(v => v.c || 0), 1);
  const indColors = ['#3b82f6', '#10b981', '#8b5cf6', '#f59e0b', '#06b6d4', '#ec4899'];
  const industryBars = byIndustry.slice(0, 10).map((x, i) => (
    <div className="data-bar-row" key={i} onClick={() => setDrill({ title: `${x.industry} · 客户明细`, items: x.clients || [] })} style={{ cursor: 'pointer' }}>
      <div className="data-bar-label">{x.industry}</div>
      <div className="data-bar"><div className="data-bar-fill" style={{ width: Math.max((x.c || 0) / indMax * 100, 3) + '%', background: indColors[i % 6] }}></div></div>
      <div className="data-bar-value">{x.c}家 ›</div>
    </div>
  ));
  const industryInsights = [
    ['制造业', '吉利/三一/宇通/极光湾：私有化部署、大合同、长周期，是核心收入来源和标杆复制主赛道。'],
    ['医疗', '卓正/联合影像/健主任/新世纪：付费意愿强、合规要求高、私有化刚需，卓正已成可复制标杆。'],
    ['快消', '南孚/宝洁系线索：AIGC营销和企业协同替代诉求强，预算中等但决策链清晰。'],
    ['互联网', '墨迹/得到/PPIO/混沌：技术接受度高，但自研/免费生态替代强，必须先判断付费意愿。'],
  ].map(([t, desc]) => <div className="highlight-box" key={t}><strong>{t}</strong><br />{desc}</div>);

  const concerns = (d.topConcerns || []).map(c => (
    <div className="concern-item" key={c.rank}>
      <div className="ci-rank">{c.rank}</div>
      <div><div className="ci-title">{c.title}</div><div className="ci-desc">{c.desc}</div></div>
    </div>
  ));
  const demandBars = [['私有化部署', 30], ['AI Coding', 8], ['会议Agent', 7], ['HR场景', 6], ['营销AIGC', 6], ['数据治理', 5], ['AtoA协作', 5]].map(([n, c], i) => (
    <div className="data-bar-row" key={n}>
      <div className="data-bar-label">{n}</div>
      <div className="data-bar"><div className="data-bar-fill" style={{ width: c / 30 * 100 + '%', background: ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#06b6d4', '#64748b'][i] }}></div></div>
      <div className="data-bar-value">{c}家+</div>
    </div>
  ));

  const blockers = (d.blockers || []).slice(0, 20);
  const blockerGroups = [
    { name: '资源卡点', desc: '跨产品线协调、交付团队、售前资源', items: blockers.filter(x => /资源|交付|售前|团队|协调|主R/.test(x.blockers || '')), color: 'red', icon: '🔴' },
    { name: '商务卡点', desc: '预算周期、合规审批、定价异议、合同边界', items: blockers.filter(x => /预算|合规|价格|费用|合同|商务|Token|保险|SOC/.test(x.blockers || '')), color: 'yellow', icon: '🟡' },
    { name: '技术卡点', desc: '集成复杂度、环境搭建、Token显示、私有化部署', items: blockers.filter(x => /技术|集成|环境|Token|部署|私有化|Loop/.test(x.blockers || '')), color: 'blue', icon: '🔵' },
  ];
  const blockersHtml = blockerGroups.map(g => (
    <div className="card" style={{ marginBottom: 12 }} key={g.name}>
      <div className="card-header"><h3>{g.icon} {g.name}</h3><span className="section-count">{g.items.length}项</span></div>
      <div className="card-body">
        {g.items.length ? g.items.map(b => (
          <div className={`action-item ${g.color}`} key={b.id} onClick={() => navigate(`/octo/account/${b.id}`)}>
            <span className="ai-company">{b.company_name}</span>
            <span className="ai-content">{short(b.blockers, 130)}</span>
            <span className="ai-owner">{b.assigned_to || ''}</span>
          </div>
        )) : <span style={{ color: 'var(--text-muted)' }}>暂无</span>}
      </div>
    </div>
  ));

  const byCompetitor = d.byCompetitor || [];
  const compMax = Math.max(...byCompetitor.map(v => v.count || 0), 1);
  const compColors = ['#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6', '#06b6d4'];
  const compBars = byCompetitor.slice(0, 12).map((x, i) => (
    <div className="data-bar-row" key={i} onClick={() => setDrill({ title: `竞品：${x.name} · 涉及客户`, items: x.clients || [] })} style={{ cursor: 'pointer' }}>
      <div className="data-bar-label">{x.name}</div>
      <div className="data-bar"><div className="data-bar-fill" style={{ width: Math.max(x.count / compMax * 100, 3) + '%', background: compColors[i % 5] }}></div></div>
      <div className="data-bar-value">{x.count} ›</div>
    </div>
  ));
  const compInsights = [
    ['飞书Aily/飞书生态', '最大竞争对手；生态锁定一旦建立几乎不可破，得到/方里是典型战败。'],
    ['腾讯Hermes/WorkBuddy', '大企业IM+AI入口竞争，南孚/宇通场景均出现。'],
    ['阿里QoderWork/MuleRun', 'AI Coding方向强对手，宇通/墨迹均出现。'],
    ['Dify/开源自建', '企业内部技术团队低成本替代方案，三一等制造客户会对比。'],
  ].map(([t, desc]) => <div className="highlight-box" key={t}><strong>{t}</strong><br />{desc}</div>);

  const successPatterns = [
    '高管直推/CEO关系：卓正「必须发生」、南孚CEO+CMO辉哥直通，关系质量决定成交概率。',
    '明确付费意愿+刚需场景：卓正医疗私有化、南孚替代钉飞企微、宇通CIO线招标。',
    '交付团队快速响应：私有化部署、现场安装、培训和量化提效要跟上销售节奏。',
  ].map((x, i) => <div className="lesson-item" key={i}><span className="li-num">{i + 1}</span><span>{x}</span></div>);

  const failureGroups = (d.deadGrouped || []).map(g => (
    <div className="dead-group" key={g.title}>
      <div className="dead-group-header">
        {g.icon} {g.title}
        <span className="dg-desc">{g.desc || ''}</span>
        <span style={{ marginLeft: 'auto', color: 'var(--danger)', fontWeight: 700, fontSize: 12 }}>{g.items.length}家</span>
      </div>
      {g.items.map(it => (
        <div className="dead-item" key={it.id}>
          <span className="di-name">{it.company_name}</span>
          <span className="di-lesson">{short(it.lessons_learned || it.blockers, 100)}</span>
        </div>
      ))}
    </div>
  ));
  const coreLessons = (d.coreLessons || []).map((l, i) => <div className="lesson-item" key={i}><span className="li-num">{i + 1}</span><span>{l}</span></div>);

  const actionHtml = (d.actionItems || []).slice(0, 18).map(a => {
    const cls = a.priority === 'red' ? 'red' : a.priority === 'yellow' ? 'yellow' : 'blue';
    const label = { red: '紧急', yellow: '本周', blue: '推进' }[cls];
    return (
      <div className={`action-item ${cls}`} key={a.account_id || Math.random()} onClick={() => navigate(`/octo/account/${a.account_id}`)}>
        <span className="ai-prio">{label}</span>
        <span className="ai-company">{a.company_name}</span>
        <span className="ai-content">{short(a.content, 130)}</span>
        <span className="ai-owner">{a.owner || ''}</span>
      </div>
    );
  });

  return (
    <div className="panorama">
      <div className="card panorama-nav">
        <div className="card-body">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', marginRight: 6 }}>快速导航</span>
            {sectionNav}
          </div>
        </div>
      </div>

      <div className="section-card" id="pano-1">
        <div className="section-header"><h3>一、大盘概览</h3><span className="section-count">整体战况 · 点击卡片看明细</span></div>
        <div className="section-body">
          {statCards}
          <div className="conclusion-box"><strong>战略定调：</strong>姜平明确「不能付费的客户不再投入时间」；宇通定调「亏本也拿」；卓正定调「必须发生」。客户分层围绕A/B/C/D进行资源配置，制造+医疗贡献100%签约和80%+管线。</div>
          <div className="card" style={{ marginTop: 14 }}>
            <div className="card-header"><h3>管线阶段分布</h3><span className="section-count">点阶段条看名单</span></div>
            <div className="card-body">
              {(d.byStage || []).map(s => (
                <div className="data-bar-row" key={s.stage} onClick={() => setDrill(toStage(s.stage))} style={{ cursor: 'pointer' }}>
                  <div className="data-bar-label" style={{ width: 96 }}>{s.stage}</div>
                  <div className="data-bar"><div className="data-bar-fill" style={{ width: Math.max((s.count || 0) / Math.max(...(d.byStage || []).map(x => x.count || 0), 1) * 100, 4) + '%', background: 'var(--accent)' }}></div></div>
                  <div className="data-bar-value">{s.count}家 · {s.amount}万 ›</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="section-card" id="pano-2">
        <div className="section-header"><h3>二、重点客户</h3><span className="section-count">重点推进 · 风险提示 · 战败名单</span></div>
        <div className="section-body">
          {(d.healthGroups || []).map(g => {
            const cnt = g.items.length;
            if (g.tier === '健康推进中') {
              return (
                <div key={g.tier} style={{ marginBottom: 16 }}>
                  <h4>🟢 重点推进客户（{cnt}家）</h4>
                  <div className="client-grid">
                    {g.items.map(a => (
                      <div className="signed-card" key={a.id} onClick={() => navigate(`/octo/account/${a.id}`)}>
                        <div className="sc-top"><TierBadge tier={a.tier} /><span className="sc-name">{a.company_name}</span></div>
                        <div className="sc-amount">{money(a)}</div>
                        <div className="sc-owner">👤 {a.assigned_to || ''}</div>
                        <div className="sc-status">{short(a.octo_status || a.next_step || a.needs_summary, 100)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            }
            const icon = { '有风险': '🟡', '战败冻结': '🔴' }[g.tier] || '⚪';
            const label = { '有风险': '有风险客户', '战败冻结': '战败/放弃客户' }[g.tier] || g.tier;
            return (
              <div key={g.tier} style={{ marginBottom: 12 }}>
                <h4 style={{ marginBottom: 8 }}>{icon} {label}（{cnt}家）</h4>
                <div className="name-only-list">
                  {g.items.map(a => (
                    <span
                      key={a.id}
                      className="name-chip"
                      style={g.tier === '战败冻结' ? { background: 'rgba(239,68,68,.08)', color: '#f87171', borderColor: 'rgba(239,68,68,.2)' } : { background: 'rgba(245,158,11,.08)', color: '#fbbf24', borderColor: 'rgba(245,158,11,.2)' }}
                      onClick={() => navigate(`/octo/account/${a.id}`)}
                    >{a.company_name}</span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="section-card" id="pano-3">
        <div className="section-header"><h3>三、行业洞察</h3><span className="section-count">6大行业组 · Octo契合度</span></div>
        <div className="section-body">
          <div className="card"><div className="table-wrap"><table>
            <tr><th>行业</th><th>客户数</th><th>已签约</th><th>代表客户</th><th>Octo契合度</th></tr>
            <tbody>
              {(d.byIndustryGroup || []).map(g => {
                const meta = {
                  '制造业': { fit: '⭐⭐⭐ 最强', reps: '吉利/三一/宇通/极光湾/南孚', note: '预算大、CEO推动、贡献80%+管线', color: 'var(--success)' },
                  '医疗健康': { fit: '⭐⭐⭐ 已验证', reps: '卓正/健主任/联合影像/新世纪', note: '卓正标杆已落地，可复制', color: 'var(--success)' },
                  '金融投资': { fit: '⭐⭐ 高价值高门槛', reps: 'HKIC/中信/鹏扬/中金/华泰', note: '合规门槛高，投研场景契合', color: 'var(--warning)' },
                  '科技互联网': { fit: '⭐⭐ 有机会竞争激烈', reps: '墨迹/PPIO/51World', note: '飞书渗透率高，易自建', color: 'var(--warning)' },
                  '教育': { fit: '⭐ 潜力中等', reps: '金智/混沌/卓越', note: '高校有潜力，付费能力有限', color: 'var(--info)' },
                  '央国企': { fit: '⭐ 长周期', reps: '致远/卓望/普联', note: '决策链极长，体量大', color: 'var(--info)' },
                }[g.grp] || {};
                return (
                  <tr key={g.grp} className="clickable-row" onClick={() => setDrill({ title: `${g.grp} · 客户明细`, subtitle: `已签约 ${g.signed || 0} 家`, items: g.clients || [] })}>
                    <td><strong>{g.grp}</strong></td>
                    <td>{g.count}</td>
                    <td>{g.signed || 0}</td>
                    <td style={{ fontSize: 12 }}>{meta.reps || ''}</td>
                    <td><span style={{ color: meta.color, fontWeight: 600, fontSize: 12 }}>{meta.fit || ''}</span><br /><span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{meta.note || ''}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div></div>
          <div className="highlight-box success" style={{ marginTop: 12 }}><strong>行业优先级：</strong>制造+医疗是已验证最强赛道，贡献100%签约和80%+管线。</div>
        </div>
      </div>

      <div className="section-card" id="pano-4">
        <div className="section-header"><h3>四、需求共性</h3><span className="section-count">5类需求 · 价值×难度矩阵</span></div>
        <div className="section-body">
          <div className="card"><div className="table-wrap"><table>
            <tr><th>需求类型</th><th>数量</th><th>占比</th><th>价值</th><th>难度</th><th>涉及客户</th></tr>
            <tbody>
              {(d.byDemand || []).map(x => {
                const meta = {
                  'AI原生组织变革': { v: '极高', vc: 'var(--success)', d: '高', dc: 'var(--danger)' },
                  '私有化部署': { v: '高', vc: 'var(--warning)', d: '中', dc: 'var(--warning)' },
                  '特定场景AI化': { v: '中高', vc: 'var(--warning)', d: '低', dc: 'var(--success)' },
                  '生态渠道合作': { v: '不确定', vc: 'var(--info)', d: '中', dc: 'var(--warning)' },
                  '试用探索': { v: '低', vc: 'var(--text-muted)', d: '高', dc: 'var(--danger)' },
                }[x.name] || {};
                return (
                  <tr key={x.name} className="clickable-row" onClick={() => setDrill({ title: `需求：${x.name} · 客户明细`, items: x.items || [] })}>
                    <td><strong>{x.name}</strong></td>
                    <td style={{ fontWeight: 700 }}>{x.count}</td>
                    <td>{Math.round(x.count / 39 * 100)}%</td>
                    <td><span style={{ color: meta.vc, fontWeight: 600 }}>{meta.v || ''}</span></td>
                    <td><span style={{ color: meta.dc, fontWeight: 600 }}>{meta.d || ''}</span></td>
                    <td style={{ fontSize: 11, color: 'var(--text-secondary)', maxWidth: 360 }}>{(x.clients || []).join('、')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div></div>
          <div className="highlight-box" style={{ marginTop: 12 }}><strong>关键洞察：</strong>「AI原生组织变革」占比仅21%但贡献最大营收（吉利390万/三一5万人/卓正全院/南孚替代三套）；「试用/探索」占比41%但价值最低——16家中缺乏实质推进动作。</div>
        </div>
      </div>

      <div className="section-card" id="pano-5">
        <div className="section-header"><h3>五、阻碍卡点</h3><span className="section-count">6类阻碍 · 严重度×可解决性</span></div>
        <div className="section-body">
          <div className="card"><div className="table-wrap"><table>
            <tr><th>阻碍</th><th>影响</th><th>严重度</th><th>可解决</th><th>涉及客户</th></tr>
            <tbody>
              {(d.byBlocker || []).map(x => {
                const meta = {
                  '部署≠使用': { sev: '🔴系统性', sevc: 'var(--danger)', sol: '高', solc: 'var(--success)' },
                  '竞品锁定': { sev: '🔴结构性', sevc: 'var(--danger)', sol: '低', solc: 'var(--danger)' },
                  '决策链长': { sev: '🟡客观', sevc: 'var(--warning)', sol: '中', solc: 'var(--warning)' },
                  '产品技术卡点': { sev: '🟡可迭代', sevc: 'var(--warning)', sol: '高', solc: 'var(--success)' },
                  '合规硬门槛': { sev: '🔴硬门槛', sevc: 'var(--danger)', sol: '中', solc: 'var(--warning)' },
                  '关系线索衰减': { sev: '🟡可预防', sevc: 'var(--warning)', sol: '高', solc: 'var(--success)' },
                }[x.name] || {};
                return (
                  <tr key={x.name} className="clickable-row" onClick={() => setDrill({ title: `卡点：${x.name} · 涉及客户`, items: x.items || [] })}>
                    <td><strong>{x.name}</strong></td>
                    <td style={{ fontWeight: 700 }}>{x.count}</td>
                    <td><span style={{ color: meta.sevc, fontWeight: 600, fontSize: 12 }}>{meta.sev || ''}</span></td>
                    <td><span style={{ color: meta.solc, fontWeight: 600 }}>{meta.sol || ''}</span></td>
                    <td style={{ fontSize: 11, color: 'var(--text-secondary)', maxWidth: 360 }}>{(x.clients || []).join('、')}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div></div>
          <div className="highlight-box danger" style={{ marginTop: 12 }}><strong>最大系统性风险：</strong>「部署≠使用」影响6家，占已部署客户40%+。</div>
        </div>
      </div>

      <div className="section-card" id="pano-6">
        <div className="section-header"><h3>六、竞品分析</h3><span className="section-count">生态入口之争</span></div>
        <div className="section-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="card"><div className="card-header"><h3>竞品出现频次</h3></div><div className="card-body"><div className="data-bars">{compBars}</div></div></div>
            <div>{compInsights}</div>
          </div>
        </div>
      </div>

      <div className="section-card" id="pano-7">
        <div className="section-header"><h3>七、成功/失败模式</h3><span className="section-count">成功三条件 + 四种失败模式</span></div>
        <div className="section-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div><h4>✅ 成功模式三条件</h4><div className="lessons-summary">{successPatterns}</div></div>
            <div>
              <h4>❌ 四种失败模式（数据驱动）</h4>
              {(d.byFailure || []).map(x => {
                const meta = {
                  'A': { name: 'A：部署后沉默', root: '交付完无激活职责', color: 'var(--danger)' },
                  'B': { name: 'B：竞品锁定', root: '飞书闭环不可破', color: 'var(--danger)' },
                  'C': { name: 'C：合规硬门槛', root: '资质不满足', color: 'var(--warning)' },
                  'D': { name: 'D：需求未建立', root: '关系型无实质需求', color: 'var(--warning)' },
                }[x.mode] || {};
                return (
                  <div key={x.mode} style={{ marginBottom: 10, padding: '10px 14px', background: 'var(--bg-surface)', borderRadius: 'var(--radius)', borderLeft: '3px solid ' + (meta.color || 'var(--danger)') }}>
                    <div style={{ fontSize: 13 }}>
                      <span style={{ color: meta.color, fontWeight: 700 }}>{meta.name || x.mode}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: 12, marginLeft: 6 }}>（{meta.root || ''}）</span>
                      <span style={{ marginLeft: 8, color: 'var(--text-secondary)', fontSize: 12 }}>
                        {x.clients.map((c, ci) => (
                          <span key={c}>
                            <span style={{ color: 'var(--danger)', cursor: 'pointer' }} onClick={() => {
                              const acc = (d.healthGroups || []).flatMap(g => g.items).find(a => a.company_name === c);
                              if (acc) navigate(`/octo/account/${acc.id}`);
                            }}>{c}</span>{ci < x.clients.length - 1 ? '、' : ''}
                          </span>
                        ))}
                      </span>
                      <div style={{ marginTop: 6, fontSize: 12, color: 'var(--accent-light)', cursor: 'pointer', fontWeight: 600 }} onClick={() => setDrill({ title: `失败模式 ${x.mode} · 客户明细`, items: x.items || [] })}>查看 {x.clients.length} 家明细 ›</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <h4 style={{ margin: '18px 0 10px' }}>6条核心教训</h4>
          <div className="lessons-summary">{coreLessons}</div>
          <div className="highlight-box danger" style={{ marginTop: 10 }}><strong>战败率31%真相：</strong>12家中仅2家「真失败」，其余10家「一开始就不该投重型资源」。核心：<strong>「更早更准地筛」</strong>。</div>
        </div>
      </div>
      {drill ? <DrillModal title={drill.title} subtitle={drill.subtitle} items={drill.items} onClose={() => setDrill(null)} /> : null}
    </div>
  );
}

// ===== 全部客户列表 tab =====
const TIER_OPTIONS = ['S','A','B','C','D'];
const STAGE_OPTIONS = ['已签约','交付中','投标中','POC中','B类重点推进','C类跟进','D类观察','战败','放弃'];
const INDUSTRY_GROUPS = ['制造业','医疗健康','金融投资','科技互联网','教育','央国企','快消','其他'];
const HEALTH_OPTIONS = ['健康推进','有风险','静默极早期','战败冻结'];
const COLUMNS = [
  { key: 'tier', label: '等级', width: 50, sortable: true, filterable: true, filterType: 'select', options: TIER_OPTIONS },
  { key: 'company_name', label: '客户名', width: 160, sortable: true, filterable: true, filterType: 'text' },
  { key: 'industry', label: '行业', width: 140, sortable: true, filterable: true, filterType: 'text' },
  { key: 'industry_group', label: '行业组', width: 100, sortable: true, filterable: true, filterType: 'select', options: INDUSTRY_GROUPS },
  { key: 'deal_amount', label: '金额(万)', width: 90, sortable: true, filterable: false },
  { key: 'assigned_to', label: '负责人', width: 120, sortable: true, filterable: true, filterType: 'text' },
  { key: 'customer_stage', label: '阶段', width: 110, sortable: true, filterable: true, filterType: 'select', options: STAGE_OPTIONS },
  { key: 'health_tier', label: '健康度', width: 90, sortable: true, filterable: true, filterType: 'select', options: HEALTH_OPTIONS },
  { key: 'blockers', label: '卡点', width: 50, sortable: false, filterable: true, filterType: 'hasBlocker' },
  { key: 'action', label: '操作', width: 80, sortable: false, filterable: false },
];

function SortIcon({ col, sortKey, sortDir }) {
  if (sortKey !== col) return <span style={{ color: 'var(--text-muted)', opacity: .3, marginLeft: 3 }}>↕</span>;
  return <span style={{ color: 'var(--accent-light)', marginLeft: 3 }}>{sortDir === 'asc' ? '↑' : '↓'}</span>;
}

function OctoListTab() {
  const navigate = useNavigate();
  const [sp] = useSearchParams();
  const [allRows, setAllRows] = useState(null);
  const [search, setSearch] = useState(sp.get('q') || '');
  const [tier, setTier] = useState(sp.get('tier') || '');
  const [stage, setStage] = useState(sp.get('stage') || '');
  const [sortKey, setSortKey] = useState('tier');
  const [sortDir, setSortDir] = useState('asc');
  const [colFilters, setColFilters] = useState({});

  useEffect(() => {
    api('/api/accounts?limit=2000').then(d => setAllRows(d.data)).catch(e => toast(e.message, 'error'));
  }, []);

  function toggleSort(key) {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  }

  function setColFilter(key, val) {
    setColFilters(prev => ({ ...prev, [key]: val }));
  }

  function clearAllFilters() {
    setSearch(''); setTier(''); setStage(''); setColFilters({});
  }

  // 筛选
  let rows = allRows || [];
  if (search) {
    const s = search.toLowerCase();
    rows = rows.filter(a => (a.company_name || '').toLowerCase().includes(s) || (a.industry || '').toLowerCase().includes(s) || (a.assigned_to || '').toLowerCase().includes(s));
  }
  if (tier) rows = rows.filter(a => a.tier === tier);
  if (stage) rows = rows.filter(a => a.customer_stage === stage);
  // 列筛选
  for (const [key, val] of Object.entries(colFilters)) {
    if (!val) continue;
    if (key === 'hasBlocker') {
      if (val === 'yes') rows = rows.filter(a => a.blockers);
      else if (val === 'no') rows = rows.filter(a => !a.blockers);
    } else if (key === 'industry' || key === 'company_name' || key === 'assigned_to') {
      const v = val.toLowerCase();
      rows = rows.filter(a => String(a[key] || '').toLowerCase().includes(v));
    } else {
      rows = rows.filter(a => (a[key] || '') === val);
    }
  }

  // 排序
  const tierOrder = { S: 0, A: 1, B: 2, C: 3, D: 4 };
  rows = [...rows].sort((a, b) => {
    let va = a[sortKey], vb = b[sortKey];
    if (sortKey === 'tier') { va = tierOrder[va] ?? 9; vb = tierOrder[vb] ?? 9; }
    if (sortKey === 'deal_amount') { va = +va || 0; vb = +vb || 0; }
    if (va == null) va = ''; if (vb == null) vb = '';
    if (typeof va === 'number' && typeof vb === 'number') return sortDir === 'asc' ? va - vb : vb - va;
    const cmp = String(va).localeCompare(String(vb), 'zh');
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const activeFilterCount = (search ? 1 : 0) + (tier ? 1 : 0) + (stage ? 1 : 0) + Object.values(colFilters).filter(Boolean).length;

  // 渲染筛选控件
  function renderFilter(col) {
    if (!col.filterable) return <th key={col.key} style={{ width: col.width, minWidth: col.width }} onClick={() => col.sortable && toggleSort(col.key)}>{col.label}{col.sortable && <SortIcon col={col.key} sortKey={sortKey} sortDir={sortDir} />}</th>;
    if (col.filterType === 'select') {
      return <th key={col.key} style={{ width: col.width, minWidth: col.width }}>
        <div className="th-col">
          <span className="th-label" onClick={() => col.sortable && toggleSort(col.key)}>{col.label}{col.sortable && <SortIcon col={col.key} sortKey={sortKey} sortDir={sortDir} />}</span>
          <select className="th-filter" value={colFilters[col.key] || ''} onChange={e => setColFilter(col.key, e.target.value)}>
            <option value="">全部</option>
            {col.options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      </th>;
    }
    if (col.filterType === 'hasBlocker') {
      return <th key={col.key} style={{ width: col.width, minWidth: col.width }}>
        <div className="th-col">
          <span className="th-label" onClick={() => col.sortable && toggleSort(col.key)}>{col.label}{col.sortable && <SortIcon col={col.key} sortKey={sortKey} sortDir={sortDir} />}</span>
          <select className="th-filter" value={colFilters.hasBlocker || ''} onChange={e => setColFilter('hasBlocker', e.target.value)}>
            <option value="">全部</option>
            <option value="yes">有卡点</option>
            <option value="no">无卡点</option>
          </select>
        </div>
      </th>;
    }
    // text filter
    return <th key={col.key} style={{ width: col.width, minWidth: col.width }}>
      <div className="th-col">
        <span className="th-label" onClick={() => col.sortable && toggleSort(col.key)}>{col.label}{col.sortable && <SortIcon col={col.key} sortKey={sortKey} sortDir={sortDir} />}</span>
        <input className="th-filter-input" placeholder="筛选..." value={colFilters[col.key] || ''} onChange={e => setColFilter(col.key, e.target.value)} />
      </div>
    </th>;
  }

  return (
    <>
      {/* 筛选栏吸顶 (在tab下面) */}
      <div className="acct-filter-bar">
        <div className="search-bar">
          <input type="text" placeholder="搜索公司/行业/负责人..." value={search} onChange={e => setSearch(e.target.value)} />
          <select value={tier} onChange={e => setTier(e.target.value)}>
            <option value="">全部等级</option>
            {TIER_OPTIONS.map(t => <option key={t} value={t}>{t}级</option>)}
          </select>
          <select value={stage} onChange={e => setStage(e.target.value)}>
            <option value="">全部阶段</option>
            {STAGE_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          {activeFilterCount > 0 && <button className="btn btn-sm btn-secondary" onClick={clearAllFilters}>清除筛选({activeFilterCount})</button>}
          <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>共 {rows.length} 家</span>
        </div>
      </div>
      <div className="card"><div className="table-wrap acct-table-wrap">
        <table className="acct-table">
          <thead>
            <tr className="acct-thead">
              {COLUMNS.map(col => col.key === 'action' ? <th key="action" style={{ width: col.width, minWidth: col.width }}>操作</th> : renderFilter(col))}
            </tr>
          </thead>
          <tbody>
          {allRows === null ? <tr><td colSpan={COLUMNS.length} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>⏳ 加载中...</td></tr>
            : rows.length ? rows.map(a => (
              <tr className="clickable-row" key={a.id} onClick={() => navigate(`/octo/account/${a.id}`)}>
                <td><TierBadge tier={a.tier} /></td>
                <td><strong>{a.company_name}</strong></td>
                <td style={{ fontSize: 12 }}>{a.industry || '—'}</td>
                <td style={{ fontSize: 12 }}>{a.industry_group || '—'}</td>
                <td style={{ fontWeight: 700, color: 'var(--accent-light)' }}>{a.deal_amount ? a.deal_amount + '万' : '—'}</td>
                <td style={{ fontSize: 12 }}>{a.assigned_to || '—'}</td>
                <td><CustomerStageTag s={a.customer_stage} /></td>
                <td style={{ fontSize: 11 }}>{a.health_tier ? <span style={{ color: a.health_tier === '健康推进' ? 'var(--success)' : a.health_tier === '有风险' ? 'var(--warning)' : 'var(--danger)' }}>{a.health_tier}</span> : '—'}</td>
                <td style={{ textAlign: 'center' }}>{a.blockers ? <span style={{ color: 'var(--danger)' }}>⚠️</span> : '—'}</td>
                <td onClick={e => e.stopPropagation()}><button className="btn btn-sm btn-primary" onClick={() => navigate(`/octo/account/${a.id}`)}>档案</button></td>
              </tr>
            )) : <tr><td colSpan={COLUMNS.length}><div className="empty-state"><p>无匹配结果</p></div></td></tr>}
          </tbody>
        </table>
      </div></div>
    </>
  );
}
