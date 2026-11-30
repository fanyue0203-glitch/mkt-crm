// ===== 标签体系 API（/api/tag-system/*）=====
// 数据源：tag_defs（65条标签字典）/ tag_dict（取值映射）/ tag_acq_map（获客6类22二级）/ tag_ai_platform（AI平台三级）
// 派生列：leads.product_std / team_std / source_l1 / source_l2 / source_l3 / channel_attr；accounts.stage_l1 / deployment_type_std
// 来源：MKT-CRM标签体系梳理_v3.xlsx（2026-11-27）

export default function setTagSystemRoutes(app, db) {
  const q = (sql, params = []) => db.prepare(sql).all(params);
  const one = (sql, params = []) => db.prepare(sql).get(params);

  // ===== 1. 概览 =====
  app.get('/api/tag-system/overview', (req, res) => {
    try {
      const tags = one('SELECT COUNT(*) c FROM tag_defs').c;
      const byCat = q(`SELECT category, COUNT(*) c FROM tag_defs GROUP BY category
        ORDER BY CASE category WHEN '静态标签' THEN 1 WHEN '动态标签' THEN 2 WHEN 'B2B客户管理' THEN 3 WHEN '预测模型' THEN 4 ELSE 5 END`);
      const byStatus = q(`SELECT status, COUNT(*) c FROM tag_defs GROUP BY status ORDER BY c DESC`);
      const leadsTotal = one('SELECT COUNT(*) c FROM leads').c;
      const ledCoverage = one(`SELECT
        SUM(CASE WHEN product_std<>'' THEN 1 ELSE 0 END) product,
        SUM(CASE WHEN team_std<>'' THEN 1 ELSE 0 END) team,
        SUM(CASE WHEN source_l2<>'' THEN 1 ELSE 0 END) source
        FROM leads`);
      const accTotal = one('SELECT COUNT(*) c FROM accounts').c;
      const accCoverage = one(`SELECT SUM(CASE WHEN stage_l1<>'' THEN 1 ELSE 0 END) stage,
        SUM(CASE WHEN deployment_type_std<>'' THEN 1 ELSE 0 END) deploy FROM accounts`);
      res.json({
        tagCount: tags, byCategory: byCat, byStatus,
        leads: { total: leadsTotal, ...ledCoverage },
        accounts: { total: accTotal, ...accCoverage },
        dictRules: one('SELECT COUNT(*) c FROM tag_dict').c,
        aiClients: one("SELECT COUNT(*) c FROM leads WHERE source_l2='AI平台'").c,
        updatedAt: one('SELECT MAX(updated_at) t FROM tag_defs').t,
      });
    } catch (e) { res.status(500).json({ error: e.message }); }
  });

  // ===== 2. 标签字典（全量65条，可按 category/sub_category/status 过滤）=====
  app.get('/api/tag-system/tags', (req, res) => {
    const { category, status, search } = req.query;
    let sql = 'SELECT * FROM tag_defs WHERE 1=1';
    const p = [];
    if (category) { sql += ' AND category=?'; p.push(category); }
    if (status) { sql += ' AND status=?'; p.push(status); }
    if (search) { sql += ' AND (tag_name LIKE ? OR tag_logic LIKE ? OR note LIKE ?)'; p.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    sql += ' ORDER BY sort_order, id';
    res.json({ data: q(sql, p) });
  });

  // ===== 3. 获客一级/二级/三级（真实数据分布）=====
  app.get('/api/tag-system/acquisition', (req, res) => {
    const l1 = q(`SELECT source_l1 AS name, COUNT(*) c FROM leads WHERE source_l1<>'' GROUP BY source_l1 ORDER BY c DESC`);
    const tree = q(`SELECT source_l1 l1, source_l2 l2, COUNT(*) c FROM leads WHERE source_l2<>'' GROUP BY source_l1, source_l2 ORDER BY c DESC`);
    const attr = q(`SELECT channel_attr AS name, COUNT(*) c FROM leads WHERE channel_attr<>'' GROUP BY channel_attr ORDER BY c DESC`);
    const ai = q(`SELECT COALESCE(NULLIF(source_l3,''),'AI平台未指明') platform, COUNT(*) c FROM leads WHERE source_l2='AI平台' GROUP BY platform ORDER BY c DESC`);
    const dict = q('SELECT * FROM tag_acq_map ORDER BY id');
    res.json({ l1, tree, attr, ai, dict });
  });

  // ===== 4. 产品线标准化分布 =====
  app.get('/api/tag-system/products', (req, res) => {
    const std = q(`SELECT product_std AS name, COUNT(*) c FROM leads WHERE product_std<>'' GROUP BY product_std ORDER BY c DESC`);
    const mapping = q(`SELECT raw_value, std_value, SUM(cnt) cnt FROM (
        SELECT product raw_value, product_std std_value, COUNT(*) cnt FROM leads WHERE product<>'' GROUP BY product, product_std
      ) GROUP BY raw_value, std_value ORDER BY cnt DESC`);
    const dict = q("SELECT * FROM tag_dict WHERE dim='product' ORDER BY id");
    res.json({ std, mapping, dict });
  });

  // ===== 5. 团队标准化分布 =====
  app.get('/api/tag-system/teams', (req, res) => {
    const std = q(`SELECT team_std AS name, COUNT(*) c FROM leads WHERE team_std<>'' GROUP BY team_std ORDER BY c DESC`);
    const mapping = q(`SELECT team raw_value, team_std std_value, COUNT(*) cnt FROM leads WHERE team<>'' GROUP BY team, team_std ORDER BY cnt DESC`);
    const dict = q("SELECT * FROM tag_dict WHERE dim='team' ORDER BY id");
    res.json({ std, mapping, dict });
  });

  // ===== 6. 客户分层（5个一级 / 14个二级）=====
  app.get('/api/tag-system/stage', (req, res) => {
    const l1 = q(`SELECT stage_l1 AS name, COUNT(*) c, COALESCE(SUM(deal_amount),0) amount FROM accounts WHERE stage_l1<>'' GROUP BY stage_l1 ORDER BY c DESC`);
    const detail = q(`SELECT company_name, tier, customer_stage, follow_up_status AS follow_status, stage_l1, deployment_type_std AS deploy, deal_amount
      FROM accounts ORDER BY CASE tier WHEN 'S' THEN 1 WHEN 'A' THEN 2 WHEN 'B' THEN 3 WHEN 'C' THEN 4 ELSE 5 END, deal_amount DESC`);
    const deploy = q(`SELECT deployment_type_std AS name, COUNT(*) c FROM accounts WHERE deployment_type_std<>'' GROUP BY deployment_type_std ORDER BY c DESC`);
    res.json({ l1, detail, deploy });
  });

  // ===== 7. 问题清单（缺失项 / 待清洗项）=====
  app.get('/api/tag-system/issues', (req, res) => {
    const dirty = q(`SELECT tag_name, category, sub_category, status, note FROM tag_defs
      WHERE status LIKE '%脏%' OR status LIKE '%空置%' OR status LIKE '%残缺%' OR status LIKE '%待清洗%' OR status LIKE '%需新增%'
      ORDER BY CASE WHEN status LIKE '%空置%' THEN 1 WHEN status LIKE '%脏%' OR status LIKE '%待清洗%' THEN 2 WHEN status LIKE '%残缺%' THEN 3 ELSE 4 END`);
    // 实时体检
    const leads = one(`SELECT COUNT(*) total,
      SUM(CASE WHEN phone='' THEN 1 ELSE 0 END) no_phone,
      SUM(CASE WHEN product='' THEN 1 ELSE 0 END) no_product,
      SUM(CASE WHEN team='' THEN 1 ELSE 0 END) no_team,
      SUM(CASE WHEN industry='' THEN 1 ELSE 0 END) no_industry FROM leads`);
    const contacts = one(`SELECT COUNT(*) total, SUM(CASE WHEN relationship_status='' THEN 1 ELSE 0 END) no_rel FROM account_contacts`);
    const accounts = one(`SELECT COUNT(*) total, SUM(CASE WHEN failure_mode='' AND customer_stage IN ('战败','放弃') THEN 1 ELSE 0 END) no_failure FROM accounts`);
    res.json({ dirty, liveCheck: { leads, contacts, accounts } });
  });
}
