import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { setHeader } from '../api.js';

// 一级页：市场营销获客（纯分流，不承载数据）
// 点进来后再选「活动获客」或「内容获客」两个二级页
const ENTRIES = [
  {
    to: '/marketing-campaign',
    icon: '🎫',
    title: '活动获客',
    desc: '线下活动 / 大会 / 展位线索数据与分析',
    points: ['KPI 与产品份额', '行业 × 产品热力矩阵', '客户画像 360', '渠道转化漏斗', '标签全景'],
    color: '#3b82f6',
    glow: 'rgba(59,130,246,.18)',
  },
  {
    to: '/marketing-content',
    icon: '📰',
    title: '内容获客',
    desc: '企微新增 → 内容留资 → 转出销售 全链路',
    points: ['三段漏斗 + 节点明细表', '需求关键词与产品线', '行业 × 内容矩阵', '内容来源画像', '渠道转化漏斗'],
    color: '#8b5cf6',
    glow: 'rgba(139,92,246,.18)',
  },
];

export default function MarketingHome() {
  const nav = useNavigate();
  useEffect(() => { setHeader('📣 市场营销获客', null); }, []);

  return (
    <main className="main" style={{ padding: '28px 32px' }}>
      <div style={{ marginBottom: 26 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: '#e2e8f0' }}>市场营销获客</h1>
        <p style={{ margin: '8px 0 0', fontSize: 13, color: '#94a3b8' }}>
          请选择要查看的获客板块，两个板块各自独立统计，数据口径互不混合
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(340px,1fr))', gap: 20 }}>
        {ENTRIES.map(e => (
          <div
            key={e.to}
            onClick={() => nav(e.to)}
            style={{
              cursor: 'pointer', borderRadius: 16, padding: '26px 24px',
              background: `linear-gradient(160deg, ${e.glow} 0%, rgba(17,24,39,.9) 55%)`,
              border: '1px solid rgba(71,85,105,.7)', transition: 'all .18s',
            }}
            onMouseEnter={ev => { ev.currentTarget.style.borderColor = e.color; ev.currentTarget.style.transform = 'translateY(-3px)'; }}
            onMouseLeave={ev => { ev.currentTarget.style.borderColor = 'rgba(71,85,105,.7)'; ev.currentTarget.style.transform = 'none'; }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <span style={{ fontSize: 28 }}>{e.icon}</span>
              <div>
                <div style={{ fontSize: 17, fontWeight: 700, color: '#f1f5f9' }}>{e.title}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>{e.desc}</div>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 14 }}>
              {e.points.map(p => (
                <span key={p} style={{
                  fontSize: 11.5, padding: '4px 9px', borderRadius: 20,
                  background: 'rgba(148,163,184,.14)', color: '#cbd5e1', border: '1px solid rgba(148,163,184,.22)',
                }}>{p}</span>
              ))}
            </div>
            <div style={{ marginTop: 18, fontSize: 13, fontWeight: 600, color: e.color }}>进入{e.title} →</div>
          </div>
        ))}
      </div>
    </main>
  );
}
