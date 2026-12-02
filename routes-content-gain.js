// 内容获客：模块 A-D + 漏斗 + 转出明细 数据接口（基于 marketing_content_leads 三 tier）
// 2026-12-02 新增
import express from 'express';
import db from './db.js';

const PROD_COLORS = {
  '消费者洞察': '#8b5cf6',
  'AI/大模型': '#06b6d4',
  '种草/DOMO': '#6366f1',
  'GEO': '#3b82f6',
  '出海营销': '#ec4899',
  '广告监测': '#f59e0b',
  '未提及': '#94a3b8',
};

// 行业归一：原始值 → 16 类
function normIndustry(s) {
  const t = String(s || '').trim();
  if (!t) return '未填';
  const map = [
    ['代理商', '代理商/服务商'], ['服务代理', '代理商/服务商'],
    ['媒体', '媒体'],
    ['软件与', '互联网/科技'], ['互联网服务', '互联网/科技'], ['互联网与', '互联网/科技'],
    ['食品和饮料', '食品饮料'], ['酒精', '食品饮料'],
    ['个人护理', '美妆个护'], ['化妆品', '美妆个护'],
    ['制药', '医药健康'], ['医疗', '医药健康'],
    ['网络零售', '零售电商'], ['传统零售', '零售电商'],
    ['汽车', '汽车'],
    ['旅游', '文旅娱乐'], ['休闲娱乐', '文旅娱乐'],
    ['教育', '教育'],
    ['消费电子', '消费电子/家电'], ['家用电器', '消费电子/家电'],
    ['房地产', '房地产'],
    ['餐饮', '餐饮'],
    ['家居', '家居建材'], ['建筑材料', '家居建材'],
    ['金融', '金融'],
    ['个人', '其他'],
  ];
  for (const [k, v] of map) if (t.includes(k)) return v;
  return '其他';
}

// 内容来源归集
function normSource(ch) {
  const s = String(ch || '').trim();
  if (!s) return '未填';
  if (s.includes('吃喝玩乐')) return '吃玩消费观察报告';
  if (s.includes('社交媒体营销趋势') || s.includes('社媒趋势')) return '社媒营销趋势报告';
  if (s.includes('媒介力学')) return '媒介力学论坛报告合集';
  if (s.includes('报告合集')) return '2025报告合集';
  // 菜单栏必须先于公众号判断：转出侧 53 条「秒针公众号菜单栏」原被吞进「秒针公众号」，导致模块 C/D 看不到该来源
  if (s.includes('菜单栏')) return '秒针公众号·菜单栏';
  if (s.includes('公众号')) return '秒针公众号';
  if (s.includes('DOMO')) return 'DOMO试用推广';
  if (s.includes('私域')) return '私域运营';
  if (s.includes('小红书')) return '小红书';
  if (s.includes('展会')) return '展会';
  if (s.includes('官网')) return '秒针官网';
  if (s.includes('AI时代')) return 'AI时代归因白皮书';
  if (s.includes('数字营销趋势')) return '数字营销趋势报告';
  if (s.includes('户外出行')) return '户外出行洞察';
  if (s.includes('母婴')) return '母婴行业白皮书';
  if (s.includes('微短剧')) return '微短剧洞察';
  if (s.includes('电视') || s.includes('大屏') || s.includes('屏耀') || s.includes('春节')) return '电视/大屏报告';
  if (s.includes('内容触点')) return '内容触点报告';
  if (s.includes('兴趣圈层') || s.includes('圈层')) return '兴趣圈层白皮书';
  return '其他/未归集';
}

// 需求关键词（可多选）
const KW_DEF = [
  ['广告/投放效果', ['投放', '广告', '效果', 'ROI', 'roi', '归因', '媒介', '曝光', '触达', '大屏', '高铁', '户外', 'OTT', '梯媒', '分众']],
  ['内容/社媒营销', ['内容营销', '种草', '社媒', '社交媒体', '公众号', '短视频', '微短剧', '内容', '小红书', '抖音', '视频号', 'KOL', '达人', '直播']],
  ['消费者洞察/数据', ['洞察', '数据', '画像', '声量', '监测', '报告', '调研', '研究', 'NSR', '互动量', '白皮书', '趋势', '用户']],
  ['AI/大模型应用', ['AI', 'ai', '大模型', '智能', 'agent', 'Agent', 'AIGC', '数字人', '智能体', '大模型应用']],
  ['商务合作/代理', ['合作', '代理', '报价', '招标', '渠道', '分销', '采购', '预算']],
  ['GEO/搜索优化', ['geo', 'GEO', '搜索', '排名', 'AI搜索', '搜索优化']],
  ['出海营销', ['出海', '海外', '跨境', '国际', '全球', '东南亚', '欧美']],
  ['私域/会员运营', ['私域', '会员', 'CRM', '复购', '企微', '用户运营', '留存']],
  ['品牌建设', ['品牌', 'IP', '联名', '公关', '传播', '声量提升', '心智']],
  ['电商/转化', ['电商', '转化', 'GMV', '带货', '成交', 'ROI提升', '链路']],
  ['快消/零售', ['快消', '零售', '食品', '饮料', '美妆', '个护', '母婴', '日化']],
  ['汽车/出行', ['汽车', '车企', '出行', '新能源', '主机厂', '车']],
  ['短视频/直播', ['短视频', '直播', '视频号', '抖音', '快手', '达人']],
  ['数据监测/归因', ['监测', '归因', 'NSR', '互动量', '曝光', '声量']],
];

// 产品线归类（可多选）
const PROD_DEF = [
  ['消费者洞察', ['洞察', '数据', '报告', '监测', '画像', '调研']],
  ['AI/大模型', ['AI', 'ai', '大模型', 'AIGC', '数字人', '智能体', 'agent', 'Agent']],
  ['种草/DOMO', ['种草', '社媒', '内容营销', '短剧', '小红书', '短视频']],
  ['GEO', ['GEO', 'geo', 'AI搜索', '搜索优化']],
  ['出海营销', ['出海', '海外', '跨境']],
];

function tagsOf(text, defs) {
  const t = String(text || '');
  const hits = [];
  for (const [name, words] of defs) if (words.some(w => t.includes(w))) hits.push(name);
  return hits;
}

function loadTiers() {
  const all = db.prepare('SELECT * FROM marketing_content_leads').all();
  const by = { retained: [], transferred: [], wecom: [] };
  for (const r of all) {
    if (!by[r.tier]) continue;
    by[r.tier].push(r);
  }
  return by;
}

// 统一 enrich：行业/来源/关键词/产品
function enrich(r) {
  const text = `${r.company_name || ''} ${r.need_text || ''}`;
  const kws = r.tier === 'transferred' ? tagsOf(r.need_text, KW_DEF) : [];
  const prods = tagsOf(text, PROD_DEF);
  return {
    ...r,
    industry: normIndustry(r.industry_raw),
    source: normSource(r.channel),
    month: (r.created_date || '').slice(0, 7),
    kw_tags: kws,
    prod_tags: prods.length ? prods : ['未提及'],
  };
}

const pct = (a, b) => (b ? +(a / b * 100).toFixed(1) : 0);

export function setContentGainRoutes(app) {
  // ===== 漏斗 =====
  app.get('/api/content-gain/funnel', (req, res) => {
    try {
      const rows = db.prepare("SELECT tier, COUNT(*) c FROM marketing_content_leads GROUP BY tier").all();
      const m = {};
      for (const r of rows) m[r.tier] = r.c;
      const wecom = m.wecom || 0, retained = m.retained || 0, transferred = m.transferred || 0;
      res.json({
        wecom, retained, transferred,
        rates: { retainedRate: pct(retained, wecom), transferRate: pct(transferred, retained) },
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 模块 A：需求关键词占比 + 产品线占比（转出 416）=====
  app.get('/api/content-gain/need-keywords', (req, res) => {
    try {
      const { transferred } = loadTiers();
      const total = transferred.length;
      const kwCnt = {}; KW_DEF.forEach(([n]) => kwCnt[n] = 0);
      const prodCnt = {}; PROD_DEF.forEach(([n]) => prodCnt[n] = 0);
      let prodBlank = 0;
      for (const r of transferred) {
        const kws = tagsOf(r.need_text, KW_DEF);
        kws.forEach(k => kwCnt[k]++);
        const prods = tagsOf(`${r.company_name || ''} ${r.need_text || ''}`, PROD_DEF);
        if (!prods.length) prodBlank++;
        prods.forEach(p => prodCnt[p]++);
      }
      res.json({
        total,
        keywords: Object.entries(kwCnt).sort((a, b) => b[1] - a[1])
          .map(([name, count]) => ({ name, count, pct: pct(count, total) })),
        products: Object.entries(prodCnt).sort((a, b) => b[1] - a[1])
          .map(([name, count]) => ({ name, count, pct: pct(count, total), color: PROD_COLORS[name] || '#3b82f6' })),
        prodBlank, prodBlankPct: pct(prodBlank, total),
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 模块 B：行业 × 内容矩阵 + 行业 × 产品矩阵（转出 416）=====
  app.get('/api/content-gain/matrix', (req, res) => {
    try {
      const { transferred } = loadTiers();
      const rows = transferred.map(enrich);
      const total = rows.length;

      const indCnt = {};
      for (const r of rows) indCnt[r.industry] = (indCnt[r.industry] || 0) + 1;
      const inds = Object.entries(indCnt).sort((a, b) => b[1] - a[1]).map(([k]) => k);
      const srcCnt = {};
      for (const r of rows) srcCnt[r.source] = (srcCnt[r.source] || 0) + 1;
      // 内容来源 Top6，其余合并为「其他」
      const srcSorted = Object.entries(srcCnt).sort((a, b) => b[1] - a[1]);
      const topSrc = srcSorted.slice(0, 6).map(([k]) => k);

      const cell = {}, indProd = {};
      for (const r of rows) {
        const s = topSrc.includes(r.source) ? r.source : '其他';
        cell[`${r.industry}|${s}`] = (cell[`${r.industry}|${s}`] || 0) + 1;
        for (const p of r.prod_tags) indProd[`${r.industry}|${p}`] = (indProd[`${r.industry}|${p}`] || 0) + 1;
      }
      const srcList = topSrc.concat(srcSorted.slice(6).length ? ['其他'] : []);
      const prodList = PROD_DEF.map(([n]) => n);  // 未提及不单独成列（单列为 55.5%，会压扁其它列）

      res.json({
        total,
        industries: inds,
        industryCounts: inds.map(i => indCnt[i]),
        sources: srcList,
        sourceCounts: srcList.map(s => s === '其他' ? (srcSorted.slice(6).reduce((x, [, c]) => x + c, 0)) : (srcCnt[s] || 0)),
        industryBySource: cell,
        products: prodList,
        industryByProduct: indProd,
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 模块 C：360 画像（行业 / 地域 / 来源，转出 416）=====
  app.get('/api/content-gain/persona', (req, res) => {
    try {
      const { transferred } = loadTiers();
      const rows = transferred.map(enrich);
      const total = rows.length;
      const tally = (fn) => {
        const m = {};
        for (const r of rows) { const k = fn(r); if (k) m[k] = (m[k] || 0) + 1; }
        return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, count, pct: pct(count, total) }));
      };
      res.json({
        total,
        industry: tally(r => r.industry),
        province: tally(r => r.province || '未填'),
        city: tally(r => r.city || r.province || '未填'),
        source: tally(r => r.source),
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 模块 D：各渠道转化漏斗 Top10（留资柱 + 转出折线）=====
  app.get('/api/content-gain/channel-funnel', (req, res) => {
    try {
      const { retained, transferred } = loadTiers();
      const rc = {}, tc = {};
      for (const r of retained) { const s = normSource(r.channel); if (!s.startsWith('其他')) rc[s] = (rc[s] || 0) + 1; }
      for (const r of transferred) { const s = normSource(r.channel); if (!s.startsWith('其他')) tc[s] = (tc[s] || 0) + 1; }
      const keys = [...new Set([...Object.keys(rc), ...Object.keys(tc)])];
      const bars = keys.map(k => ({
        channel: k, retained: rc[k] || 0, transferred: tc[k] || 0,
        rate: pct(tc[k] || 0, rc[k] || 0),
      })).sort((a, b) => (b.retained + b.transferred) - (a.retained + a.transferred)).slice(0, 10);
      res.json({ bars });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 转出明细（416 全字段，可筛选/搜索/排序/分页）=====
  app.get('/api/content-gain/transferred', (req, res) => {
    try {
      const { transferred } = loadTiers();
      let rows = transferred.map(enrich);
      const { q = '', industry = '', source = '', province = '', month = '', kw = '', prod = '', page = 1, size = 20, sort = 'created_date', dir = 'desc' } = req.query;
      if (industry) rows = rows.filter(r => r.industry === industry);
      // 词云/饼图下钻：按需求关键词、产品线精确过滤（与模块 A 口径一致）
      if (kw) rows = rows.filter(r => (r.kw_tags || []).includes(kw));
      if (prod) rows = rows.filter(r => (r.prod_tags || []).includes(prod));
      if (source) rows = rows.filter(r => r.source === source);
      if (province) rows = rows.filter(r => (r.province || '未填') === province);
      if (month) rows = rows.filter(r => r.month === month);
      if (q) {
        const s = String(q).toLowerCase();
        rows = rows.filter(r => ['contact_name', 'company_name', 'need_text', 'industry_raw', 'channel', 'province', 'city']
          .some(k => String(r[k] || '').toLowerCase().includes(s)));
      }
      rows.sort((a, b) => {
        const av = String(a[sort] || ''), bv = String(b[sort] || '');
        return (dir === 'asc' ? 1 : -1) * av.localeCompare(bv, 'zh') || (a.id - b.id);
      });
      const total = rows.length;
      const p = Math.max(1, +page), sz = Math.min(200, Math.max(1, +size));
      res.json({ total, page: p, size: sz, pages: Math.ceil(total / sz) || 1, data: rows.slice((p - 1) * sz, p * sz) });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 转出明细筛选项 =====
  app.get('/api/content-gain/transferred/options', (req, res) => {
    try {
      const { transferred } = loadTiers();
      const rows = transferred.map(enrich);
      const uniq = (fn) => [...new Set(rows.map(fn).filter(Boolean))].sort();
      res.json({
        industries: uniq(r => r.industry),
        sources: uniq(r => r.source),
        provinces: uniq(r => r.province || '未填'),
        months: uniq(r => r.month),
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 转出明细导出 CSV =====
  app.get('/api/content-gain/transferred/export', (req, res) => {
    try {
      const { transferred } = loadTiers();
      let rows = transferred.map(enrich);
      const { q = '', industry = '', source = '', province = '', month = '' } = req.query;
      if (industry) rows = rows.filter(r => r.industry === industry);
      if (source) rows = rows.filter(r => r.source === source);
      if (province) rows = rows.filter(r => (r.province || '未填') === province);
      if (month) rows = rows.filter(r => r.month === month);
      if (q) {
        const s = String(q).toLowerCase();
        rows = rows.filter(r => ['contact_name', 'company_name', 'need_text', 'industry_raw', 'channel', 'province', 'city']
          .some(k => String(r[k] || '').toLowerCase().includes(s)));
      }
      const head = ['创建日期', '姓名', '企业名称', '行业(原始)', '行业(归一)', '需求原文', '需求关键词', '产品线', '内容来源', '省份', '城市', '联系方式'];
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [head.map(esc).join(',')];
      for (const r of rows) {
        lines.push([
          r.created_date, r.contact_name, r.company_name, r.industry_raw, r.industry,
          r.need_text, (r.kw_tags || []).join('/'), (r.prod_tags || []).join('/'),
          r.source, r.province, r.city, r.phone,
        ].map(esc).join(','));
      }
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="content_gain_transferred_${Date.now()}.csv"`);
      res.send('\uFEFF' + lines.join('\r\n'));
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
}

export default setContentGainRoutes;
