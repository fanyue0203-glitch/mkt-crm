// 内容营销获客（三 tier）+ 大会展位意向客户
import express from 'express';
import db from './db.js';

const ADMIN_KEY = 'mkt-admin-qianxun-202610';

function requireAdmin(req, res) {
  const k = req.get('X-API-Key') || req.query.key || '';
  if (k !== ADMIN_KEY) { res.status(401).json({ error: '未授权：请先登录，或提供有效 X-API-Key' }); return false; }
  return true;
}

function safeJson(v) { try { return JSON.parse(v); } catch { return null; } }

export function setMarketingContentRoutes(app) {
  // ===== banner 三数 =====
  app.get('/api/marketing-content/summary', (req, res) => {
    try {
      const q = db.prepare('SELECT tier, COUNT(*) c FROM marketing_content_leads GROUP BY tier').all();
      const m = {};
      for (const r of q) m[r.tier] = r.c;
      const wecom = m.wecom || 0;
      const retained = m.retained || 0;
      const transferred = m.transferred || 0;
      const range = db.prepare("SELECT MIN(created_date) a, MAX(created_date) b FROM marketing_content_leads WHERE created_date != ''").get();
      res.json({
        wecom, retained, transferred,
        rates: {
          retainedRate: wecom ? +(retained / wecom * 100).toFixed(1) : 0,
          transferRate: retained ? +(transferred / retained * 100).toFixed(1) : 0,
        },
        period: { from: range?.a || '', to: range?.b || '' },
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 明细列表 =====
  app.get('/api/marketing-content/leads', (req, res) => {
    try {
      const { tier = 'wecom', q = '', owner = '', channel = '', wecom_source = '', from = '', to = '', page = 1, size = 20 } = req.query;
      let rows = db.prepare('SELECT * FROM marketing_content_leads WHERE tier = ?').all(tier);
      if (owner) rows = rows.filter(r => r.owner === owner);
      if (channel) rows = rows.filter(r => r.channel === channel);
      if (wecom_source) rows = rows.filter(r => r.wecom_source === wecom_source);
      if (from) rows = rows.filter(r => r.created_date >= from);
      if (to) rows = rows.filter(r => r.created_date <= to);
      if (q) {
        const s = String(q).toLowerCase();
        rows = rows.filter(r => ['contact_name', 'nickname', 'company_name', 'phone', 'channel', 'tags', 'need_text', 'owner']
          .some(k => String(r[k] || '').toLowerCase().includes(s)));
      }
      rows.sort((a, b) => (b.created_date || '').localeCompare(a.created_date || ''));
      const total = rows.length;
      const p = Math.max(1, +page), sz = Math.max(1, Math.min(200, +size));
      res.json({ total, page: p, size: sz, pages: Math.ceil(total / sz) || 1, data: rows.slice((p - 1) * sz, p * sz) });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 明细筛选项 =====
  app.get('/api/marketing-content/options', (req, res) => {
    try {
      const tier = req.query.tier || 'wecom';
      const rows = db.prepare('SELECT owner, channel, wecom_source, tags FROM marketing_content_leads WHERE tier = ?').all(tier);
      const uniq = (k) => [...new Set(rows.map(r => (r[k] || '').trim()).filter(Boolean))].sort();
      res.json({ owners: uniq('owner'), channels: uniq('channel'), wecomSources: uniq('wecom_source'), tags: uniq('tags') });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 统计卡片 =====
  app.get('/api/marketing-content/stats', (req, res) => {
    try {
      const tier = req.query.tier || 'transferred';
      const rows = db.prepare('SELECT * FROM marketing_content_leads WHERE tier = ?').all(tier);
      const top = (key, n = 10) => {
        const m = {};
        for (const r of rows) { const v = (r[key] || '').trim() || '未填写'; m[v] = (m[v] || 0) + 1; }
        return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(([value, count]) => ({ value, count }));
      };
      const monthly = {};
      for (const r of rows) {
        const m = String(r.created_date || '').match(/^(20\d{2})-(\d{1,2})/);
        if (m) { const k = `${m[1]}-${String(m[2]).padStart(2, '0')}`; monthly[k] = (monthly[k] || 0) + 1; }
      }
      res.json({
        total: rows.length,
        industryTop: top('industry_raw', 10),
        channelTop: top('channel', 10),
        ownerTop: top('owner', 10),
        cityTop: top('city', 10),
        monthly: Object.entries(monthly).sort((a, b) => a[0].localeCompare(b[0])).map(([month, count]) => ({ month, count })),
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 展位意向客户 54 条 =====
  app.get('/api/marketing-campaign/booth-intents', (req, res) => {
    try {
      const rows = db.prepare('SELECT * FROM marketing_booth_intents ORDER BY matched DESC, id ASC').all();
      const m = {};
      for (const r of rows) { const v = (r.demand_stage || '').trim() || '未填写'; m[v] = (m[v] || 0) + 1; }
      res.json({
        total: rows.length,
        matched: rows.filter(r => r.matched).length,
        added: rows.filter(r => !r.matched).length,
        stageTop: Object.entries(m).sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, count })),
        data: rows,
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 批量导入（内容营销）=====
  // 清空指定活动某字段（目前用于清空营销大会 1128 条被硬填的 needs_text）
  app.post('/api/marketing-campaign/admin/clear-field', express.json({ limit: '1mb' }), (req, res) => {
    if (!requireAdmin(req, res)) return;
    try {
      const { campaign_name, field, confirm, dry_run = false } = req.body || {};
      const ALLOW = ['needs_text'];
      if (!ALLOW.includes(field)) return res.status(400).json({ error: 'field 不在允许清单内：' + ALLOW.join(',') });
      if (confirm !== 'CLEAR') return res.status(400).json({ error: '缺少 confirm=CLEAR' });
      if (!campaign_name) return res.status(400).json({ error: 'campaign_name 必填' });
      const before = db.prepare('SELECT COUNT(*) c FROM marketing_campaign_leads WHERE campaign_name = ?').get(campaign_name).c;
      const affected = db.prepare(`SELECT COUNT(*) c FROM marketing_campaign_leads WHERE campaign_name = ? AND ${field} != ''`).get(campaign_name).c;
      if (dry_run) return res.json({ ok: true, dry_run: true, campaign_name, field, before, would_clear: affected });
      const r = db.prepare(`UPDATE marketing_campaign_leads SET ${field} = '', updated_at = CURRENT_TIMESTAMP WHERE campaign_name = ?`).run(campaign_name);
      const after = db.prepare(`SELECT COUNT(*) c FROM marketing_campaign_leads WHERE campaign_name = ? AND ${field} != ''`).get(campaign_name).c;
      res.json({ ok: true, campaign_name, field, total: before, cleared: r.changes, remain: after });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  app.post('/api/marketing-content/admin/bulk-import', express.json({ limit: '20mb' }), (req, res) => {
    if (!requireAdmin(req, res)) return;
    try {
      const { tier, confirm, rows, replace = false } = req.body || {};
      if (confirm !== 'IMPORT') return res.status(400).json({ error: '缺少 confirm=IMPORT' });
      if (!['wecom', 'retained', 'transferred'].includes(tier)) return res.status(400).json({ error: 'tier 非法' });
      if (!Array.isArray(rows) || !rows.length) return res.status(400).json({ error: 'rows 为空' });

      const before = db.prepare('SELECT COUNT(*) c FROM marketing_content_leads WHERE tier = ?').get(tier).c;
      let deleted = 0;
      const ins = db.prepare(`INSERT INTO marketing_content_leads
        (tier, created_date, contact_name, nickname, company_name, phone, email, industry_raw, industry_group,
         need_text, channel, wecom_source, owner, tags, province, city)
        VALUES (@tier,@created_date,@contact_name,@nickname,@company_name,@phone,@email,@industry_raw,@industry_group,
                @need_text,@channel,@wecom_source,@owner,@tags,@province,@city)`);
      const tx = db.transaction((list) => {
        for (const r of list) ins.run({
          tier,
          created_date: r.created_date || '',
          contact_name: r.contact_name || '',
          nickname: r.nickname || '',
          company_name: r.company_name || '',
          phone: String(r.phone || ''),
          email: r.email || '',
          industry_raw: r.industry_raw || '',
          industry_group: r.industry_group || '',
          need_text: r.need_text || '',
          channel: r.channel || '',
          wecom_source: r.wecom_source || '',
          owner: r.owner || '',
          tags: r.tags || '',
          province: r.province || '',
          city: r.city || '',
        });
      });
      if (replace) deleted = db.prepare('DELETE FROM marketing_content_leads WHERE tier = ?').run(tier).changes;
      tx(rows);
      const after = db.prepare('SELECT COUNT(*) c FROM marketing_content_leads WHERE tier = ?').get(tier).c;
      res.json({ ok: true, tier, before, deleted, inserted: rows.length, after });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 展位意向导入 =====
  app.post('/api/marketing-campaign/admin/booth-import', express.json({ limit: '10mb' }), (req, res) => {
    if (!requireAdmin(req, res)) return;
    try {
      const { confirm, rows, replace = true } = req.body || {};
      if (confirm !== 'IMPORT') return res.status(400).json({ error: '缺少 confirm=IMPORT' });
      if (!Array.isArray(rows) || !rows.length) return res.status(400).json({ error: 'rows 为空' });
      const before = db.prepare('SELECT COUNT(*) c FROM marketing_booth_intents').get().c;
      const ins = db.prepare(`INSERT INTO marketing_booth_intents
        (lead_id, company_name, industry, demand_product, demand_stage, demand_desc, receiver, follower,
         deal_probability, expected_ppl, source, matched)
        VALUES (@lead_id,@company_name,@industry,@demand_product,@demand_stage,@demand_desc,@receiver,@follower,
                @deal_probability,@expected_ppl,@source,@matched)`);
      const tx = db.transaction((list) => {
        for (const r of list) ins.run({
          lead_id: r.lead_id ?? null,
          company_name: r.company_name || '',
          industry: r.industry || '',
          demand_product: r.demand_product || '',
          demand_stage: r.demand_stage || '',
          demand_desc: r.demand_desc || '',
          receiver: r.receiver || '',
          follower: r.follower || '',
          deal_probability: r.deal_probability || '',
          expected_ppl: r.expected_ppl || '',
          source: r.source || '',
          matched: r.matched ? 1 : 0,
        });
      });
      let deleted = 0;
      if (replace) deleted = db.prepare('DELETE FROM marketing_booth_intents').run().changes;
      tx(rows);
      const after = db.prepare('SELECT COUNT(*) c FROM marketing_booth_intents').get().c;
      res.json({ ok: true, before, deleted, inserted: rows.length, after });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });
}

export default setMarketingContentRoutes;
