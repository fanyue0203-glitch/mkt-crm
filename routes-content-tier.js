// 内容获客：漏斗三节点的明细表接口（企微新增 / 留资 / 转出），统一可筛选、可导出
// 2026-12-02 新增
import express from 'express';
import db from './db.js';

// 与 routes-content-gain.js 保持一致的归一规则
function normIndustry(s) {
  const t = String(s || '').trim();
  if (!t) return '未填';
  const map = [
    ['代理商', '代理商/服务商'], ['服务代理', '代理商/服务商'], ['媒体', '媒体'],
    ['软件与', '互联网/科技'], ['互联网服务', '互联网/科技'], ['互联网与', '互联网/科技'],
    ['食品和饮料', '食品饮料'], ['酒精', '食品饮料'],
    ['个人护理', '美妆个护'], ['化妆品', '美妆个护'],
    ['制药', '医药健康'], ['医疗', '医药健康'],
    ['网络零售', '零售电商'], ['传统零售', '零售电商'], ['汽车', '汽车'],
    ['旅游', '文旅娱乐'], ['休闲娱乐', '文旅娱乐'], ['教育', '教育'],
    ['消费电子', '消费电子/家电'], ['家用电器', '消费电子/家电'],
    ['房地产', '房地产'], ['餐饮', '餐饮'],
    ['家居', '家居建材'], ['建筑材料', '家居建材'], ['金融', '金融'], ['个人', '其他'],
  ];
  for (const [k, v] of map) if (t.includes(k)) return v;
  return '其他';
}
function normSource(ch) {
  const s = String(ch || '').trim();
  if (!s) return '未填';
  if (s.includes('吃喝玩乐')) return '吃玩消费观察报告';
  if (s.includes('社交媒体营销趋势') || s.includes('社媒趋势')) return '社媒营销趋势报告';
  if (s.includes('媒介力学')) return '媒介力学论坛/展板';
  if (s.includes('报告合集')) return '2025报告合集';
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
// 企微场景：原始 channel 是「通过渠道码 xxx 添加」，归集到内容名
function normSourceWecom(ch, tags) {
  const base = normSource(ch);
  if (base !== '其他/未归集' && base !== '未填') return base;
  const t = String(tags || '');
  if (t.includes('吃喝玩乐')) return '吃玩消费观察报告';
  if (t.includes('圈层')) return '兴趣圈层白皮书';
  if (t.includes('社媒')) return '社媒营销趋势报告';
  if (t.includes('报告合集')) return '2025报告合集';
  if (t.includes('媒介力学')) return '媒介力学论坛/展板';
  if (t.includes('妙啊')) return '妙啊2.0';
  if (t.includes('营销大会') || t.includes('官宣海报')) return '大会官宣海报';
  if (t.includes('GEO')) return '产品推广-GEO评估';
  return '其他/未归集';
}

const KW_DEF = [
  ['广告/投放效果', ['投放', '广告', '效果', 'ROI', 'roi', '归因', '媒介', '曝光', '触达', '大屏', '高铁', '户外']],
  ['内容/社媒营销', ['内容营销', '种草', '社媒', '社交媒体', '公众号', '短视频', '微短剧', '内容']],
  ['消费者洞察/数据', ['洞察', '数据', '画像', '声量', '监测', '报告', '调研', '研究', 'NSR', '互动量']],
  ['AI/大模型应用', ['AI', 'ai', '大模型', '智能', 'agent', 'Agent', 'AIGC', '数字人']],
  ['商务合作/代理', ['合作', '代理', '报价', '招标', '渠道', '分销']],
  ['GEO/搜索优化', ['geo', 'GEO', '搜索', '排名']],
  ['出海营销', ['出海', '海外', '跨境', '国际']],
  ['私域/会员运营', ['私域', '会员', 'CRM', '复购']],
];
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

function enrich(r) {
  const text = `${r.company_name || ''} ${r.need_text || ''}`;
  const prods = tagsOf(text, PROD_DEF);
  return {
    ...r,
    industry: normIndustry(r.industry_raw),
    source: r.tier === 'wecom' ? normSourceWecom(r.channel, r.tags) : normSource(r.channel),
    month: (r.created_date || '').slice(0, 7),
    kw_tags: r.tier === 'transferred' ? tagsOf(r.need_text, KW_DEF) : [],
    prod_tags: prods.length ? prods : ['未提及'],
  };
}

// 三张表共用列定义（前端也照这个渲染）
const FIELDS = {
  wecom: ['created_date', 'contact_name', 'nickname', 'company_name', 'channel', 'wecom_source', 'tags', 'province', 'city'],
  retained: ['created_date', 'contact_name', 'nickname', 'company_name', 'channel', 'wecom_source', 'industry_raw', 'province', 'city', 'phone'],
  transferred: ['created_date', 'industry', 'company_name', 'contact_name', 'need_text', 'kw_tags', 'prod_tags', 'source', 'province', 'city', 'phone'],
};

function filterRows(rows, q, f) {
  let out = rows;
  if (f.industry) out = out.filter(r => r.industry === f.industry);
  if (f.source) out = out.filter(r => r.source === f.source);
  if (f.province) out = out.filter(r => (r.province || '未填') === f.province);
  if (f.month) out = out.filter(r => r.month === f.month);
  // 关键词下钻：命中该需求关键词（按 KW_DEF 同口径打标后匹配）
  if (f.kw) out = out.filter(r => (r.kw_tags || []).includes(f.kw));
  // 产品线下钻：命中该产品线（含「未提及」）
  if (f.prod) out = out.filter(r => (r.prod_tags || []).includes(f.prod));
  if (q) {
    const s = String(q).toLowerCase();
    out = out.filter(r => ['contact_name', 'nickname', 'company_name', 'need_text', 'industry_raw', 'channel', 'tags', 'province', 'city', 'phone']
      .some(k => String(r[k] || '').toLowerCase().includes(s)));
  }
  return out;
}

function loadTier(tier) {
  return db.prepare('SELECT * FROM marketing_content_leads WHERE tier = ?').all(tier).map(enrich);
}

const CSV_HEAD = {
  wecom: ['添加日期', '昵称/姓名', '企业备注', '渠道原文', '来源归类', '添加方式', '标签', '省份', '城市'],
  retained: ['留资日期', '姓名', '昵称', '企业名称', '内容来源', '渠道方式', '行业', '省份', '城市', '联系方式'],
  transferred: ['转出日期', '行业', '企业名称', '姓名', '需求原文', '需求关键词', '产品线', '内容来源', '省份', '城市', '联系方式'],
};
function csvRow(tier, r) {
  if (tier === 'wecom') return [r.created_date, r.nickname || r.contact_name, r.company_name, r.channel, r.source, r.wecom_source, r.tags, r.province, r.city];
  if (tier === 'retained') return [r.created_date, r.contact_name, r.nickname, r.company_name, r.source, r.wecom_source, r.industry_raw, r.province, r.city, r.phone];
  return [r.created_date, r.industry, r.company_name, r.contact_name, r.need_text, (r.kw_tags || []).join('/'), (r.prod_tags || []).join('/'), r.source, r.province, r.city, r.phone];
}

export function setContentTierRoutes(app) {
  // 明细列表
  app.get('/api/content-gain/tier/:tier', (req, res) => {
    try {
      const tier = req.params.tier;
      if (!FIELDS[tier]) return res.status(400).json({ error: 'tier 不合法' });
      const { q = '', industry = '', source = '', province = '', month = '', kw = '', prod = '', page = 1, size = 20, sort = 'created_date', dir = 'desc' } = req.query;
      let rows = filterRows(loadTier(tier), q, { industry, source, province, month, kw, prod });
      rows.sort((a, b) => {
        const av = String(a[sort] || ''), bv = String(b[sort] || '');
        return (dir === 'asc' ? 1 : -1) * av.localeCompare(bv, 'zh') || (a.id - b.id);
      });
      const total = rows.length;
      const p = Math.max(1, +page), sz = Math.min(200, Math.max(1, +size));
      res.json({ tier, total, page: p, size: sz, pages: Math.ceil(total / sz) || 1, fields: FIELDS[tier], data: rows.slice((p - 1) * sz, p * sz) });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // 筛选项
  app.get('/api/content-gain/tier/:tier/options', (req, res) => {
    try {
      const tier = req.params.tier;
      if (!FIELDS[tier]) return res.status(400).json({ error: 'tier 不合法' });
      const rows = loadTier(tier);
      const uniq = (fn) => [...new Set(rows.map(fn).filter(Boolean))].sort();
      res.json({
        industries: uniq(r => r.industry),
        sources: uniq(r => r.source),
        provinces: uniq(r => r.province || '未填'),
        months: uniq(r => r.month),
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // 导出 CSV
  app.get('/api/content-gain/tier/:tier/export', (req, res) => {
    try {
      const tier = req.params.tier;
      if (!FIELDS[tier]) return res.status(400).json({ error: 'tier 不合法' });
      const { q = '', industry = '', source = '', province = '', month = '' } = req.query;
      const rows = filterRows(loadTier(tier), q, { industry, source, province, month });
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [CSV_HEAD[tier].map(esc).join(',')];
      for (const r of rows) lines.push(csvRow(tier, r).map(esc).join(','));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="content_gain_${tier}_${Date.now()}.csv"`);
      res.send('\uFEFF' + lines.join('\r\n'));
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
}

export default setContentTierRoutes;
