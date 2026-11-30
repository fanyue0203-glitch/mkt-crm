import React, { useEffect, useState } from 'react';
import { api, fmtNum } from '../api.js';

const TABS = [
  { key: 'overview', label: '📋 概览', },
  { key: 'tags', label: '🏷 标签字典' },
  { key: 'acq', label: '🚪 获客渠道' },
  { key: 'product', label: '🎯 产品线' },
  { key: 'team', label: '👥 团队' },
  { key: 'stage', label: '📈 客户分层' },
  { key: 'issues', label: '⚠️ 问题清单' },
];

const STATUS_COLOR = {
  '✅可直接用': '#059669', '✅可用': '#059669', '✅已映射': '#059669', '✅已统一': '#059669', '✅已标准化': '#059669', '✅已并入渠道详情': '#059669',
  '⚠️需处理': '#d97706', '⚠️残缺': '#d97706', '⚠️待清洗': '#d97706', '⚠️混用': '#d97706', '⚠️多选混杂': '#d97706', '⚠️自由文本': '#d97706',
  '❌待清洗': '#dc2626', '❌脏数据': '#dc2626', '❌几乎空置': '#dc2626', '❌空置': '#dc2626', '❌完全空置': '#dc2626', '❌需结构化': '#dc2626',
  '➕需新增字段': '#2563eb', '➕需新增计算': '#2563eb', '➕需拆字段': '#2563eb',
};
// 覆盖率展示：派生列全为空说明还没回填，显示「待回填」而不是 0%（避免被误读为标签失效）
const pctText = (hit, total) => {
  if (!total) return '—';
  if (!hit) return '待回填';
  return `${(hit / total * 100).toFixed(0)}%`;
};
const statusColor = s => STATUS_COLOR[s] || (String(s).startsWith('❌') ? '#dc2626' : String(s).startsWith('➕') ? '#2563eb' : String(s).startsWith('⚠') ? '#d97706' : '#059669');

const card = { background: '#fff', borderRadius: 12, padding: 18, boxShadow: '0 1px 3px rgba(0,0,0,.07)', marginBottom: 16 };
const H = { fontSize: 14, fontWeight: 700, marginBottom: 12, color: '#1e293b' };
const th = { textAlign: 'left', padding: '8px 10px', fontSize: 12, color: '#64748b', fontWeight: 600, borderBottom: '1px solid #e2e8f0', background: '#f8fafc' };
const td = { padding: '8px 10px', fontSize: 13, borderBottom: '1px solid #f1f5f9', verticalAlign: 'top' };

function Kpi({ label, value, sub, color }) {
  return (
    <div style={{ ...card, flex: 1, minWidth: 140, marginBottom: 0 }}>
      <div style={{ fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 700, color: color || '#1e293b' }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>{sub}</div>}
    </div>
  );
}

function Bar({ items, color = '#2563eb', total }) {
  const sum = total || items.reduce((s, i) => s + i.c, 0) || 1;
  return (
    <div>
      {items.map(i => (
        <div key={i.name} style={{ marginBottom: 9 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 3 }}>
            <span style={{ color: '#334155' }}>{i.name}</span>
            <span style={{ color: '#64748b' }}>{fmtNum(i.c)} · {(i.c / sum * 100).toFixed(1)}%</span>
          </div>
          <div style={{ height: 7, background: '#f1f5f9', borderRadius: 4 }}>
            <div style={{ width: `${Math.max(1.5, i.c / sum * 100)}%`, height: '100%', background: color, borderRadius: 4 }} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ===== 概览 =====
function OverviewTab() {
  const [d, setD] = useState(null);
  useEffect(() => { api('/api/tag-system/overview').then(setD).catch(() => {}); }, []);
  if (!d) return <div style={{ color: '#94a3b8' }}>加载中…</div>;
  return (
    <>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <Kpi label="标签字典" value={d.tagCount} sub={`${d.dictRules} 条取值映射规则`} />
        <Kpi label="线索总量" value={fmtNum(d.leads.total)} sub="leads 表" />
        <Kpi label="产品标准化覆盖" value={pctText(d.leads.product, d.leads.total)} sub={`${d.leads.product} / ${d.leads.total}`} color="#7c3aed" />
        <Kpi label="团队标准化覆盖" value={pctText(d.leads.team, d.leads.total)} sub={`${d.leads.team} / ${d.leads.total}`} color="#0891b2" />
        <Kpi label="渠道分类覆盖" value={pctText(d.leads.source, d.leads.total)} sub={`AI平台 ${d.aiClients} 条`} color="#059669" />
      </div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ ...card, flex: 1, minWidth: 260 }}>
          <div style={H}>标签体系构成</div>
          <Bar items={d.byCategory.map(x => ({ name: x.category, c: x.c }))} />
        </div>
        <div style={{ ...card, flex: 1, minWidth: 260 }}>
          <div style={H}>落地状态</div>
          <Bar items={d.byStatus.map(x => ({ name: x.status, c: x.c }))} color="#d97706" />
        </div>
        <div style={{ ...card, flex: 1, minWidth: 260 }}>
          <div style={H}>大客户分层覆盖</div>
          <div style={{ fontSize: 13, color: '#475569', lineHeight: 2 }}>
            <div>客户总数：<b>{d.accounts.total}</b></div>
            <div>阶段已分层：<b>{d.accounts.stage || 0}</b></div>
            <div>部署形态已归一：<b>{d.accounts.deploy || 0}</b></div>
          </div>
          <div style={{ marginTop: 10, fontSize: 11, color: '#94a3b8' }}>最近更新：{d.updatedAt || '-'}</div>
        </div>
      </div>
    </>
  );
}

// ===== 标签字典 =====
function TagsTab() {
  const [rows, setRows] = useState([]);
  const [cat, setCat] = useState('');
  const [kw, setKw] = useState('');
  const load = () => api(`/api/tag-system/tags?${cat ? `category=${encodeURIComponent(cat)}&` : ''}${kw ? `search=${encodeURIComponent(kw)}` : ''}`).then(r => setRows(r.data)).catch(() => {});
  useEffect(() => { load(); }, [cat, kw]);
  const cats = ['', '静态标签', '动态标签', 'B2B客户管理', '预测模型', '活动标签'];
  return (
    <div style={card}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        {cats.map(c => (
          <button key={c} onClick={() => setCat(c)}
            style={{ padding: '5px 12px', borderRadius: 20, border: '1px solid ' + (cat === c ? '#2563eb' : '#e2e8f0'), background: cat === c ? '#eff6ff' : '#fff', color: cat === c ? '#2563eb' : '#64748b', fontSize: 12, cursor: 'pointer' }}>
            {c || '全部'} {c ? `(${rows.length})` : ''}
          </button>
        ))}
        <input value={kw} onChange={e => setKw(e.target.value)} placeholder="搜标签名/逻辑/备注"
          style={{ marginLeft: 'auto', padding: '6px 12px', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12, width: 200, outline: 'none' }} />
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr>
            <th style={th}>分类</th><th style={th}>标签</th><th style={th}>标签逻辑</th><th style={th}>取值定义</th><th style={th}>数据来源</th><th style={th}>状态</th><th style={th}>备注</th>
          </tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.id}>
                <td style={{ ...td, whiteSpace: 'nowrap', color: '#94a3b8', fontSize: 12 }}>{r.category}<br /><span style={{ fontSize: 11 }}>{r.sub_category}</span></td>
                <td style={{ ...td, fontWeight: 600, whiteSpace: 'nowrap' }}>{r.tag_name}</td>
                <td style={{ ...td, color: '#475569', maxWidth: 220 }}>{r.tag_logic}</td>
                <td style={{ ...td, color: '#64748b', fontSize: 12, maxWidth: 240 }}>{r.value_definition}</td>
                <td style={{ ...td, fontSize: 11, color: '#7c8b9c', fontFamily: 'monospace' }}>{r.data_source}</td>
                <td style={td}><span style={{ color: statusColor(r.status), fontSize: 12, whiteSpace: 'nowrap' }}>{r.status}</span></td>
                <td style={{ ...td, fontSize: 11, color: '#94a3b8', maxWidth: 200 }}>{r.note || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ===== 获客渠道 =====
function AcqTab() {
  const [d, setD] = useState(null);
  useEffect(() => { api('/api/tag-system/acquisition').then(setD).catch(() => {}); }, []);
  if (!d) return <div style={{ color: '#94a3b8' }}>加载中…</div>;
  const byL1 = {};
  for (const t of d.tree) { (byL1[t.l1] = byL1[t.l1] || []).push(t); }
  return (
    <>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        {d.l1.map(x => <Kpi key={x.name} label={x.name} value={fmtNum(x.c)} sub={`${(x.c / d.l1.reduce((s, i) => s + i.c, 0) * 100).toFixed(1)}%`} />)}
      </div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ ...card, flex: 2, minWidth: 380 }}>
          <div style={H}>一级分类 › 二级渠道（标准体系）</div>
          {Object.entries(byL1).map(([l1, arr]) => (
            <div key={l1} style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#2563eb', marginBottom: 6 }}>{l1}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {arr.map(t => (
                  <span key={t.l2} style={{ padding: '3px 10px', borderRadius: 14, background: '#f1f5f9', fontSize: 12, color: '#334155' }}>
                    {t.l2} <b style={{ color: '#2563eb' }}>{t.c}</b>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div style={{ flex: 1, minWidth: 260 }}>
          <div style={card}>
            <div style={H}>🤖 AI 平台引流（三级）</div>
            <Bar items={d.ai.map(x => ({ name: x.platform, c: x.c }))} color="#7c3aed" />
            <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8' }}>「AI平台未指明」需商务补录具体平台</div>
          </div>
          <div style={card}>
            <div style={H}>渠道属性</div>
            <Bar items={d.attr.map(x => ({ name: x.name, c: x.c }))} color="#059669" />
          </div>
        </div>
      </div>
    </>
  );
}

// ===== 产品线 =====
function ProductTab() {
  const [d, setD] = useState(null);
  useEffect(() => { api('/api/tag-system/products').then(setD).catch(() => {}); }, []);
  if (!d) return <div style={{ color: '#94a3b8' }}>加载中…</div>;
  return (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
      <div style={{ ...card, flex: 1, minWidth: 300 }}>
        <div style={H}>标准化产品线分布（19 个标准值）</div>
        <Bar items={d.std.map(x => ({ name: x.name, c: x.c }))} color="#7c3aed" />
      </div>
      <div style={{ ...card, flex: 1, minWidth: 300 }}>
        <div style={H}>映射规则（{d.dict.length} 条）</div>
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>原始取值</th><th style={th}>标准值</th></tr></thead>
            <tbody>
              {d.dict.map(r => (
                <tr key={r.id}><td style={{ ...td, fontSize: 12, color: '#64748b' }}>{r.raw_value}</td><td style={{ ...td, fontSize: 12, fontWeight: 600, color: '#7c3aed' }}>{r.std_value}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 8, fontSize: 11, color: '#94a3b8' }}>xlsx 未覆盖的 251 种长尾取值按关键词兜底归入标准值或「其他」</div>
      </div>
    </div>
  );
}

// ===== 团队 =====
function TeamTab() {
  const [d, setD] = useState(null);
  useEffect(() => { api('/api/tag-system/teams').then(setD).catch(() => {}); }, []);
  if (!d) return <div style={{ color: '#94a3b8' }}>加载中…</div>;
  return (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
      <div style={{ ...card, flex: 1, minWidth: 300 }}>
        <div style={H}>标准化团队分布</div>
        <Bar items={d.std.map(x => ({ name: x.name, c: x.c }))} color="#0891b2" />
      </div>
      <div style={{ ...card, flex: 1, minWidth: 300 }}>
        <div style={H}>团队写法归并（78 种原始写法 → 14 个团队）</div>
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>原始写法</th><th style={th}>标准团队</th><th style={th}>条数</th></tr></thead>
            <tbody>
              {d.mapping.map((r, i) => (
                <tr key={i}><td style={{ ...td, fontSize: 12, color: '#64748b' }}>{r.raw_value}</td><td style={{ ...td, fontSize: 12, fontWeight: 600, color: '#0891b2' }}>{r.std_value || '-'}</td><td style={{ ...td, fontSize: 12 }}>{r.cnt}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ===== 客户分层 =====
function StageTab() {
  const [d, setD] = useState(null);
  useEffect(() => { api('/api/tag-system/stage').then(setD).catch(() => {}); }, []);
  if (!d) return <div style={{ color: '#94a3b8' }}>加载中…</div>;
  return (
    <>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        {d.l1.map(x => <Kpi key={x.name} label={x.name} value={x.c} sub={`管线 ${fmtNum(x.amount)} 万`} />)}
        {d.deploy.map(x => <Kpi key={x.name} label={'部署·' + x.name} value={x.c} color="#0891b2" />)}
      </div>
      <div style={card}>
        <div style={H}>大客户明细（{d.detail.length} 家）</div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr><th style={th}>客户</th><th style={th}>等级</th><th style={th}>阶段</th><th style={th}>跟进状态</th><th style={th}>一级分层</th><th style={th}>部署形态</th><th style={th}>金额(万)</th></tr></thead>
            <tbody>
              {d.detail.map((r, i) => (
                <tr key={i}>
                  <td style={{ ...td, fontWeight: 600 }}>{r.company_name}</td>
                  <td style={td}><b style={{ color: r.tier === 'S' ? '#dc2626' : r.tier === 'A' ? '#d97706' : '#64748b' }}>{r.tier || '-'}</b></td>
                  <td style={{ ...td, fontSize: 12 }}>{r.customer_stage || '-'}</td>
                  <td style={{ ...td, fontSize: 12, color: '#94a3b8' }}>{r.follow_status || '-'}</td>
                  <td style={{ ...td, fontSize: 12 }}><span style={{ padding: '2px 8px', borderRadius: 10, background: '#eff6ff', color: '#2563eb' }}>{r.stage_l1 || '-'}</span></td>
                  <td style={{ ...td, fontSize: 12 }}>{r.deploy || '-'}</td>
                  <td style={td}>{r.deal_amount || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

// ===== 问题清单 =====
function IssuesTab() {
  const [d, setD] = useState(null);
  useEffect(() => { api('/api/tag-system/issues').then(setD).catch(() => {}); }, []);
  if (!d) return <div style={{ color: '#94a3b8' }}>加载中…</div>;
  const lc = d.liveCheck;
  return (
    <>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <Kpi label="线索无电话" value={fmtNum(lc.leads.no_phone)} sub={`共 ${fmtNum(lc.leads.total)} 条`} color="#dc2626" />
        <Kpi label="线索无产品" value={fmtNum(lc.leads.no_product)} color="#d97706" />
        <Kpi label="线索无团队" value={fmtNum(lc.leads.no_team)} color="#d97706" />
        <Kpi label="线索无行业" value={fmtNum(lc.leads.no_industry)} color="#d97706" />
        <Kpi label="联系人无关系状态" value={`${lc.contacts.no_rel}/${lc.contacts.total}`} color="#dc2626" />
        <Kpi label="战败无失败原因" value={`${lc.accounts.no_failure} 家`} color="#dc2626" />
      </div>
      <div style={card}>
        <div style={H}>待处理标签（{d.dirty.length} 项）</div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>标签</th><th style={th}>分类</th><th style={th}>状态</th><th style={th}>问题说明 / 处理建议</th></tr></thead>
          <tbody>
            {d.dirty.map((r, i) => (
              <tr key={i}>
                <td style={{ ...td, fontWeight: 600 }}>{r.tag_name}</td>
                <td style={{ ...td, fontSize: 12, color: '#94a3b8' }}>{r.category} · {r.sub_category}</td>
                <td style={td}><span style={{ color: statusColor(r.status), fontSize: 12, whiteSpace: 'nowrap' }}>{r.status}</span></td>
                <td style={{ ...td, fontSize: 12, color: '#475569' }}>{r.note || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function TagSystem() {
  const [tab, setTab] = useState('overview');
  return (
    <div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
        {TABS.map(t => (
          <button key={t.key} onClick={() => setTab(t.key)}
            style={{ padding: '8px 16px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13,
              background: tab === t.key ? '#2563eb' : '#fff', color: tab === t.key ? '#fff' : '#64748b',
              boxShadow: '0 1px 2px rgba(0,0,0,.06)', fontWeight: tab === t.key ? 600 : 400 }}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'overview' && <OverviewTab />}
      {tab === 'tags' && <TagsTab />}
      {tab === 'acq' && <AcqTab />}
      {tab === 'product' && <ProductTab />}
      {tab === 'team' && <TeamTab />}
      {tab === 'stage' && <StageTab />}
      {tab === 'issues' && <IssuesTab />}
    </div>
  );
}
