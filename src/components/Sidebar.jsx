import React, { useState, useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

const navItemClass = ({ isActive }) => 'nav-item' + (isActive ? ' active' : '');

// 折叠式一级分组（默认收起，点标题才展开二级）
function NavGroup({ id, icon, label, open, onToggle, children }) {
  return (
    <div className="nav-group">
      <div
        className={'nav-group-head' + (open ? ' is-open' : '')}
        onClick={onToggle}
        role="button"
        tabIndex={0}
        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(); } }}
      >
        <span className="icon">{icon}</span>
        <span className="nav-group-text">{label}</span>
        <span className="nav-caret">{open ? '▾' : '▸'}</span>
      </div>
      {open && <div className="nav-group-body">{children}</div>}
    </div>
  );
}

export default function Sidebar() {
  const location = useLocation();
  // 一级分组：市场营销获客 展开/收起
  const [openMkt, setOpenMkt] = useState(false);
  // 仅「市场营销获客」自身路由自动展开；营销大会复盘等独立板块不触发
  useEffect(() => {
    const p = location.pathname;
    const inMkt = p === '/marketing' || p === '/marketing-campaign' || p.startsWith('/marketing-content')
      || (p.startsWith('/marketing-campaign/') && !p.startsWith('/marketing-campaign/event-review'));
    if (inMkt) setOpenMkt(true);
  }, [location.pathname]);

  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <h1>🏢 MKT-CRM</h1>
        <small>市场部 AI-Native 工作台</small>
      </div>
      <nav className="sidebar-nav">
        <div className="nav-section">
          <div className="nav-section-title">概览</div>
          <NavLink to="/" end className={navItemClass} data-page="dashboard">
            <span className="icon">📊</span>Dashboard
          </NavLink>
        </div>
        <div className="nav-section">
          <div className="nav-section-title">业务板块</div>
          <NavLink to="/leads-pool" className={navItemClass} data-page="leads-pool">
            <span className="icon">🗂</span>线索池
          </NavLink>
          <NavLink to="/ceo-events" className={navItemClass} data-page="ceo-events" end>
            <span className="icon">🎤</span>辉哥演讲
          </NavLink>
          <NavLink to="/octo" className={navItemClass} data-page="octo-summary">
            <span className="icon">🐙</span>Octo大客户
          </NavLink>
          <NavLink to="/funnel" className={navItemClass} data-page="funnel">
            <span className="icon">🔄</span>线索转化漏斗
          </NavLink>
          <NavGroup id="marketing" icon="📣" label="市场营销获客" open={openMkt} onToggle={() => setOpenMkt(v => !v)}>
            <NavLink to="/marketing-campaign" className={navItemClass} data-page="marketing-campaign">
              <span className="icon">🎫</span>活动获客
            </NavLink>
            <NavLink to="/marketing-content" className={navItemClass} data-page="marketing-content">
              <span className="icon">📰</span>内容获客
            </NavLink>
          </NavGroup>
          <NavLink to="/marketing-campaign/event-review" className={navItemClass} data-page="marketing-event-review">
            <span className="icon">📈</span>营销大会复盘
          </NavLink>
        </div>
        <div className="nav-section">
          <div className="nav-section-title">数据管理</div>
          <NavLink to="/import" className={navItemClass} data-page="import">
            <span className="icon">📥</span>数据导入
          </NavLink>
        </div>
      </nav>
      <div style={{ padding: '16px', borderTop: '1px solid rgba(255,255,255,.06)', fontSize: '10px', color: 'var(--text-muted)' }}>
        MKT-CRM v2.0 · 明略科技市场部
      </div>
    </aside>
  );
}
