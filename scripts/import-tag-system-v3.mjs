// 导入 MKT-CRM 标签体系 v3（65条标签字典 + 映射清洗规则 + 获客分类 + 客户分层 + AI平台三级）
// 用法: node scripts/import-tag-system-v3.mjs [--apply]
// 不带 --apply 只做 dry-run 报告，不动数据
import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dbPath = join(__dirname, '..', 'data', 'mkt-crm.db');
const db = new Database(dbPath);
db.pragma('journal_mode = WAL');

const APPLY = process.argv.includes('--apply');
// 回填是唯一会写已有行的动作，必须显式加 --backfill 才执行；默认只建表+字典+空列
const BACKFILL = process.argv.includes('--backfill');

// ============ 1. 标签字典（65条，来自「1-标签字典(全量)」）============
const TAGS = [
  // 静态标签·基础信息
  ['静态标签','基础信息','省份','客户所在省级行政区，用于区域归属与分配','31个省级行政区标准名称','marketing_campaign_leads.province','✅可直接用','营销活动线索质量最好；leads表无省份字段',1],
  ['静态标签','基础信息','城市','客户所在城市，用于区域划分与线下活动覆盖','地级市标准名称','marketing_campaign_leads.city','✅可直接用',null,2],
  ['静态标签','基础信息','城市等级','按一线/新一线/二线/三线/四线划分，用于判断客户体量','一线(北上广深)/新一线(15个)/二线(30个)/三线及以下','需派生（城市映射）','⚠️需新增计算','建议做城市→等级映射表',3],
  ['静态标签','基础信息','留资名单','留下联系方式的联系人姓名','真实姓名','leads.contact_name','✅可直接用',null,4],
  ['静态标签','基础信息','联系电话','客户联系方式，用于分配与跟进','11位手机号或座机','leads.phone','⚠️残缺','覆盖率42.6%，需补全',5],
  ['静态标签','基础信息','留资时间','首次留下联系方式的时间','yyyy-MM-dd HH:mm','leads.inbound_date','✅可直接用','数据质量好（99.1%）',6],
  ['静态标签','基础信息','公司名称','客户企业全称','工商注册名称','leads.company_name / accounts.company_name','✅可直接用',null,7],
  ['静态标签','基础信息','公司简称','公司通用简称，用于列表展示','2-6字简称','leads.company_short_name','⚠️残缺','存在 fill-short-name 脚本',8],
  // 静态标签·身份信息
  ['静态标签','身份信息','行业(一级)','客户所在行业大类，用于区域分配与行业打法','互联网科技/制造业/教育/金融投资/医疗健康/央国企/消费品/汽车/零售电商/餐饮/媒体/房地产/家居建材/文旅娱乐/代理商服务商/其他','accounts.industry_group / marketing_campaign_leads.industry_group','⚠️两套标准不一致','accounts只6类，营销活动24类，需统一',9],
  ['静态标签','身份信息','行业(二级)','一级行业下的细分赛道','如 制造业-汽车制造；金融-公募基金','accounts.industry / marketing_campaign_leads.customer_type','❌待清洗','同义重复严重',10],
  ['静态标签','身份信息','公司规模','企业人员规模区间','0-500人/500-1000/1000-5000/5000-10000/1万-5万/5万以上','accounts.scale','❌待清洗','自由文本23种，需改枚举区间',11],
  ['静态标签','身份信息','公司类型','企业所有制性质','国央企/民营/外资/合资/上市公司/非上市','需新增（accounts无此字段）','➕需新增字段','模板要求，系统缺失',12],
  ['静态标签','身份信息','上市板块','如为上市公司，标注所属板块','新三板/A股/港股/美股/非上市','需新增','➕需新增字段','对S/A级客户判断有价值',13],
  ['静态标签','身份信息','职位/岗位','联系人岗位，用于判断触达层级与话术','CEO/CIO/CDO/CMO/IT负责人/HR负责人/市场总监/品牌总监/采购/产品经理/工程师/其他','account_contacts.role_level','⚠️混用','role_level混了层级和职能，需拆两列',14],
  ['静态标签','身份信息','决策层级','联系人在采购决策链中的层级','决策层/管理层/执行层/非决策影响者','account_contacts.decision_level','❌几乎空置','94%未填，建议由role_level派生',15],
  // 静态标签·用户来源
  ['静态标签','用户来源','获客类型(一级)','客户首次接触明略的入口大类','自有渠道/活动/CEO活动/内容营销/生态转介/主动触达','leads.source_channel','✅已映射','44种上卷为6大类25个二级',16],
  ['静态标签','用户来源','二级渠道(具体来源)','具体获客渠道（25个），AI平台可下钻三级','官微/官网/400电话/Octo体验/公众号/线下峰会/EMP培训班/中欧商学院/搜索/AI平台/朋友推荐/渠道码/自拓','leads.source_channel','✅已映射','新增AI平台独立二级',17],
  ['静态标签','用户来源','渠道详情','渠道内具体活动/入口名称，并承接来源明细自由文本','如 2026AI·营销大会','marketing_campaign_leads.campaign_name','✅可直接用','营销归因核心资产',18],
  ['静态标签','用户来源','渠道码(企微)','通过微伴渠道码添加的客户来源','渠道码名称','ceo_event_weiban.add_channel','✅可直接用','7个活动渠道码，数据干净',19],
  ['静态标签','用户来源','来源明细','原始来源描述文本','自由文本，保留溯源','leads.source_detail','✅已并入渠道详情','v3并入渠道详情，不再单列',20],
  ['静态标签','用户来源','渠道属性','渠道是我方主动还是客户主动','主动获客/被动获客/转介绍','需派生','⚠️需新增计算','判断线索质量关键',21],
  ['静态标签','用户来源','引入方/对接人','内部引入或首次对接的同事','员工姓名','accounts.source / marketing_campaign_leads.registrar','⚠️待清洗','混了「谁引入」和「怎么来的」',22],
  // 动态标签·线索流转
  ['动态标签','线索流转','线索状态','线索在SDR流程中的当前状态','新进线/已联系/已转出/商机/成单/丢单','leads.status','⚠️已统一','DB已清洗为 new/contacted/transferred/opportunity/closed_lost',23],
  ['动态标签','线索流转','转出时间','线索分配给销售的时间','yyyy-MM-dd','leads.transfer_date','⚠️残缺',null,24],
  ['动态标签','线索流转','归属团队','负责跟进的销售团队','华东1区/华东2区/华北/华南/港澳/营销生态/渠道/会话智能/明胜品智/效能团队/悦点科技/知识图谱/海外/其他','leads.team','❌待清洗','78种原始值，实际约14个团队',25],
  ['动态标签','线索流转','分配对象','具体分配给哪个销售/商务','员工姓名','leads.assigned_to','⚠️残缺',null,26],
  ['动态标签','线索流转','跟进动作次数','客户被联系/跟进的总次数','整数','accounts.touch_count','✅可用',null,27],
  ['动态标签','线索流转','首次触达时间','客户第一次被触达的时间','yyyy-MM-dd','accounts.first_touch_date','✅可用',null,28],
  ['动态标签','线索流转','最近触达时间','客户最后一次被触达的时间，用于计算沉默天数','yyyy-MM-dd','accounts.last_touch_date','✅可用',null,29],
  // 动态标签·客户跟进
  ['动态标签','客户跟进','跟进状态','大客户当前的跟进状态','待跟进/跟进中/重点推进/观察中/部署中/投标中/建群阶段/已签约/交付中/已战败/已放弃/on hold','accounts.follow_up_status','⚠️与customer_stage重叠','建议合并为一套客户阶段',30],
  ['动态标签','客户跟进','推进时间线事件类型','客户跟进过程中的事件分类','会议/电话/微信/邮件/拜访/培训/POC/里程碑/卡点/其他','account_timeline.event_type','❌几乎空置','仅16条，建议强制填写',31],
  ['动态标签','客户跟进','事件来源','时间线记录的信息来源','内部记录/客户反馈/周会/群聊/邮件等','account_timeline.source','⚠️量太少',null,32],
  // 动态标签·互动行为
  ['动态标签','互动行为','是否活跃UV','客户在任意渠道产生行为即计1次活跃','活跃=1/不活跃=0；按昨日/7日/30日/90日统计','需派生','⚠️需新增计算','B2B改为沉默天数',33],
  ['动态标签','互动行为','是否报名活动','客户是否报名过线下活动/峰会','是=1/否=0','ceo_event_weiban.add_channel / ceo_event_attendees','⚠️需派生','有渠道码即视为报名来源',34],
  ['动态标签','互动行为','参加活动次数','客户累计参加我方活动次数','整数','ceo_event_weiban（按昵称/手机号聚合）','⚠️需计算',null,35],
  ['动态标签','互动行为','是否加微信','客户是否已添加我方企微','是=1/否=0','ceo_event_weiban','✅可派生','440条均已加',36],
  ['动态标签','互动行为','是否进群/建子区','客户是否已建专属沟通群或子区','是=1/否=0','accounts.follow_up_status 含"建群阶段"','⚠️需结构化','建议新增布尔字段',37],
  ['动态标签','互动行为','是否互动','客户是否对我方内容/消息有回应','是=1/否=0','ceo_event_weiban.last_chat_time','⚠️需派生',null,38],
  // 动态标签·产品意向
  ['动态标签','产品意向','产品线(标准)','客户意向的明略产品，标准枚举','Octo/灵听工牌/GEO评估监测/知识图谱/魔方Pro/Social数据/广告监测/CDP+MA/DeepMiner/DMP/明胜品智/营食亿/Dify/会话智能/微伴助手/AIGC/AI营销/其他/待确认','leads.product','⚠️已标准化','原265种→19种标准值（product_std）',39],
  ['动态标签','产品意向','产品意向(多选)','营销活动中客户勾选的产品兴趣','消费者洞察/GEO/种草DOMO/AI大模型/出海营销/广告监测','marketing_campaign_leads.product_interest','⚠️需拆列','已多选格式，需拆布尔标签',40],
  ['动态标签','产品意向','是否明确需求','客户是否表达了明确的产品需求','明确/模糊/无需求','accounts.demand_type / leads.requirement','⚠️需派生',null,41],
  ['动态标签','产品意向','需求类型','客户的核心诉求类型（B2B专属）','试用探索/私有化部署/特定场景AI化/AI原生组织变革/生态渠道合作','accounts.demand_type','⚠️多选混杂','建议拆成5个布尔标签',42],
  ['动态标签','产品意向','部署形态','客户期望的部署方式','SaaS/私有化/混合/待定','accounts.deployment_type','❌待清洗','需归一',43],
  // B2B客户管理
  ['B2B客户管理','客户分级','客户等级','大客户战略分级','S级(战略)/A级(重点)/B级(推进)/C级(跟进)/D级(观察)','accounts.tier','✅可直接用','MKT-CRM最核心标签',44],
  ['B2B客户管理','客户分级','客户阶段','客户在销售漏斗中的位置','B类重点推进/C类跟进/D类观察/投标中/POC中/交付中/已签约/战败/放弃','accounts.customer_stage','⚠️与follow_up_status重叠','建议合并为唯一阶段字段',45],
  ['B2B客户管理','客户分级','健康度','客户关系的健康程度','健康推进中/有风险/静默/战败冻结','accounts.health_tier','✅可直接用','建议接自动计算',46],
  ['B2B客户管理','客户分级','客户参与度','CEO/高管是否亲自参与','是(1)/否(0)','accounts.ceo_involvement','✅可直接用',null,47],
  ['B2B客户管理','风险','卡点类型','阻碍项目推进的核心原因','部署≠使用/决策链长/竞品锁定/产品技术卡点/合规硬门槛/关系线索衰减','accounts.blocker_type','⚠️多选混杂+空值多','洞察价值极高，建议拆布尔标签',48],
  ['B2B客户管理','风险','竞品/生态锁定','客户当前被哪个平台锁定','飞书/钉钉/企微/腾讯Hermes/Coze/自研/无锁定','accounts.ecosystem_lock','❌需结构化','建议拆竞品枚举+合作温度+自由文本',49],
  ['B2B客户管理','风险','合作温度','客户合作的紧急/热度','热/温/冷/停滞','需从 accounts.ecosystem_lock 拆出','➕需拆字段','藏在长文本里',50],
  ['B2B客户管理','风险','失败原因分类','客户战败/放弃的根因','生态锁定/无付费意愿/需求未建立/数据不足/合规门槛/产品不满足','accounts.failure_mode','❌空置','12家战败客户需回填',51],
  ['B2B客户管理','决策链','关键联系人标识','是否关键决策人','是(1)/否(0)','account_contacts.is_key_contact','⚠️残缺',null,52],
  ['B2B客户管理','决策链','是否内线(Champion)','是否为内部支持者','是(1)/否(0)','account_contacts.is_champion','⚠️残缺',null,53],
  ['B2B客户管理','决策链','关系状态','联系人与我方的关系强度','champion/supporter/neutral/blocker/unknown','account_contacts.relationship_status','❌几乎空置','应作为销售必填项',54],
  ['B2B客户管理','决策链','关键部门覆盖','已触达的客户部门','IT/数字化/人力HR/市场品牌/财务/采购/业务线/战略','accounts.key_departments','⚠️自由文本','建议改多选枚举',55],
  // 预测模型
  ['预测模型','生命周期','客户生命周期阶段','客户从线索到长期合作的阶段划分','引入期(线索)/成长期(机会验证)/成熟期(签约交付)/休眠期(静默)/流失期(战败放弃)','需派生（tier+customer_stage+last_touch_date）','➕需新增计算','模板最有价值部分',56],
  ['预测模型','生命周期','沉默天数','距最近一次有效互动的天数','整数（天）','派生 from accounts.last_touch_date','➕需新增计算','>30天预警，>90天转静默',57],
  ['预测模型','价值','预估金额','客户预估合同金额（万元）','数值（万元）','accounts.deal_amount / accounts.estimated_budget','⚠️残缺','强烈建议结构化',58],
  ['预测模型','价值','管线阶段金额','按阶段汇总的管线金额','数值（万元）','派生 by customer_stage','➕需新增计算',null,59],
  ['预测模型','价值','商机等级','商机成熟度评级','高/中/低/关注','项目内有 OppLevel 组件','❌空置','前端已实现，后端无数据',60],
  // 活动标签
  ['活动标签','活动基础','活动类型','CEO活动的类型','峰会/论坛/沙龙/发布会/其他','ceo_events.event_type','✅可直接用',null,61],
  ['活动标签','活动基础','活动状态','活动的当前状态','筹备中/进行中/已结束/已取消','ceo_events.status','✅可直接用',null,62],
  ['活动标签','活动基础','演讲类型','辉哥演讲的形式','主题演讲/圆桌/闭门会/培训','ceo_events.speech_type','✅可直接用',null,63],
  ['活动标签','活动效果','获客漏斗阶段','活动客户在获客漏斗中的位置','加微/申请开通/已开通/已转出销售','ceo_event_weiban + leads + accounts 交叉','➕需新增计算','CEO获客核心分析模型（转化率1%）',64],
  ['活动标签','活动效果','活动评分','客户对活动的响应质量分级','A(高意向)/B(一般)/C(低)','ceo_event_weiban.rating','❌完全空置','440条无一填写',65],
];

// ============ 2. 映射清洗规则（来自「2-标签映射清洗」）============
const FIELD_FIX = {
  product: {
    '灵听工牌':'灵听工牌','灵听录音工牌':'灵听工牌','灵听工牌/会话智能':'灵听工牌','灵听录音卡':'灵听工牌',
    '灵听智能胸牌/工牌硬件采购':'灵听工牌','灵听4G工牌':'灵听工牌','灵听工牌（软件+硬件）':'灵听工牌',
    'GEO评估监测':'GEO评估监测','GEO':'GEO评估监测','GEO ':'GEO评估监测','GEO优化':'GEO评估监测',
    'GEO评估监测（小红书SEO）':'GEO评估监测','GEO优化+监测':'GEO评估监测',
    '魔方pro':'魔方Pro','魔方Pro':'魔方Pro','魔方Pro/Social Studio':'魔方Pro','魔方Pro+达人运营':'魔方Pro',
    'DeepMiner':'DeepMiner','Deepminer':'DeepMiner','Dify':'Dify','dify ':'Dify','DIfy':'Dify','dify（Agent定制）':'Dify',
    '待确认':'待确认','待分析师分析':'待确认','待确认（单一模块）':'待确认',
    'OCTO':'Octo','Octo':'Octo','Octo/企业AI':'Octo','Octo智能体平台':'Octo',
    // 2026-11-30 补：AIGC 归字典标准值，AdEff 是广告监测旧名（大小写两种写法都收）
    'AIGC':'AIGC','aigc':'AIGC','AdEff':'广告监测','adeff':'广告监测','ADEFF':'广告监测',
  },
  team: {
    '华东1区':'华东1区','华东一区':'华东1区','华东1':'华东1区','华东1-销售二组':'华东1区','华东1-销售一组':'华东1区','华东1区线索池':'华东1区',
    '华东2区':'华东2区','华东二区':'华东2区','华东2':'华东2区','华东2区线索池':'华东2区','华东2区/秒针3组':'华东2区',
    '华北':'华北','华北区':'华北','华北销售':'华北','华北团队':'华北','华北区线索池':'华北','区域组-华北':'华北','渠道代理-华北组':'渠道',
    '华南':'华南','华南区':'华南','华南（广州）':'华南','华南-广州销售':'华南','华南-深圳销售':'华南','华南区线索池':'华南',
    '会话智能':'会话智能','会话智能销售部':'会话智能','会话智能业务部':'会话智能','会话智能销售部（其他线索池）':'会话智能','神盾/会话智能':'会话智能',
    '营销生态':'营销生态','营销生态增长部':'营销生态','营销生态中心':'营销生态','营销生态中心线索池':'营销生态','生态中心-销售部':'营销生态','营销生态中心-销售部':'营销生态',
    '渠道':'渠道','渠道团队':'渠道','渠道线索池':'渠道','渠道代理-华东二组':'渠道',
    '港澳':'港澳','港澳组':'港澳','区域组-港澳':'港澳',
    '知识图谱':'知识图谱','知识图谱线':'知识图谱','知识图谱产品线':'知识图谱','知识图谱专属':'知识图谱','全国池（知识图谱产品线）':'知识图谱','悦点科技（知识图谱产品线全国池）':'知识图谱',
    '明胜品智':'明胜品智','明胜品智专属':'明胜品智','全国池（明胜品智/营食亿/愚公机器人）':'明胜品智',
    '悦点科技':'悦点科技','悦点':'悦点科技',
    '海外':'海外','海外线':'海外','海外事业部':'海外',
    '效能团队':'效能团队','市场新锐拓展部':'效能团队',
  },
  source_channel: {
    '官方微信':'官方微信','官方微信/官网/公号':'官方微信','官网微信':'官方微信','企微新增':'官方微信','客户微信自述':'官方微信',
    '官网':'官网','明略官网':'官网','明略官网线索':'官网','秒针官网':'官网','秒针官网线索':'官网',
    '400电话':'400电话','官网400电话':'400电话',
    '公众号-明略':'明略公众号','明略公众号':'明略公众号','公众号-秒针':'明略公众号',
    '线下活动/大会':'线下峰会/大会','线下Campaign':'线下峰会/大会','展会':'线下峰会/大会',
    '全球AI生态与创新峰会':'全球AI生态与创新峰会','EMP培训班':'EMP培训班',
    '中欧商学院活动':'中欧商学院','上海交大':'中欧商学院',
    '搜索手机号':'搜索引擎','自拓':'主动触达','朋友推荐':'生态转介','大鹏渠道转介':'生态转介',
    'Octo渠道':'Octo体验','Octo体验':'Octo体验','Octo·晚点头条':'Octo体验','DM试用':'Octo体验',
    '魔方Pro自注册':'官网','魔方Pro官网自动注册':'官网','魔方Pro':'官网',
    '视频号':'视频号','群聊':'官方微信','下午茶':'线下峰会/大会',
    '其他来源':'其他来源','其他渠道':'其他来源','其他':'其他来源','未知渠道':'其他来源','待确认':'其他来源',
    '小明助理推送':'其他来源','灵听工牌':'其他来源','0126《洞穿未来，趋势破局》':'线下峰会/大会','AI导购智能交易文章':'其他来源',
  },
  deployment_type: {
    '私有化':'私有化','私有化(云主机)':'私有化','私有化/SaaS混合':'混合','混合(开源+FDE)':'混合','SaaS/混合':'混合',
    'SaaS':'SaaS','待定':'待定','云上虚拟机(2核2G)/私有化待定':'待定','系统级集成':'私有化',
  },
};

function normDeploy(v='') {
  if (!v) return '';
  if (/飞书私有化|系统级集成|私有化/.test(v) && /混合/.test(v)) return '混合';
  if (/私有化/.test(v)) return '私有化';
  if (/混合/.test(v)) return '混合';
  if (/SaaS/i.test(v)) return 'SaaS';
  return '待定';
}

// ============ 3. 获客一级二级映射（6类 / 25个二级）============
const ACQ_L1 = {
  '官方微信':'自有渠道','官网':'自有渠道','400电话':'自有渠道','明略公众号':'自有渠道','视频号':'自有渠道','Octo体验':'自有渠道','搜索引擎':'自有渠道','AI平台':'自有渠道',
  '全球AI生态与创新峰会':'活动','EMP培训班':'活动','中欧商学院':'活动','线下峰会/大会':'活动','下午茶':'活动','混沌学园':'活动',
  'CEO演讲/晚点头条':'CEO活动','CEO渠道码':'CEO活动',
  '内容营销':'内容营销',
  '朋友推荐':'生态转介','渠道转介':'生态转介','渠道码':'生态转介',
  '自拓':'主动触达',
  '其他来源':'主动触达',
};
// AI平台三级识别
const AI_PLATFORM = [
  ['豆包',/豆包|doubao/i],
  ['DeepSeek',/deepseek|deekseek|^ds$/i],
  ['通义千问',/千问|通义|qwen/i],
  ['腾讯元宝',/元宝/],
  ['Kimi',/kimi|月之暗面/i],
  ['ChatGPT',/chatgpt|^gpt$/i],
  ['文心一言',/文心|文小言/],
  ['智谱清言',/智谱|清言/],
];

function aiPlatformOf(text='') {
  for (const [name, re] of AI_PLATFORM) if (re.test(text)) return name;
  return 'AI平台未指明';
}

// ============ 4. 客户分层映射（5个一级 / 14个二级）============
const STAGE_L1 = {
  '待跟进':'待启动','待开始':'待启动',
  'B类重点推进':'商机培育','重点推进':'商机培育','C类跟进':'商机培育','跟进中':'商机培育','D类观察':'商机培育','观察中':'商机培育','建群阶段':'商机培育',
  '投标中':'采购攻坚','POC中':'采购攻坚',
  '已签约':'成交交付','部署中':'成交交付','交付中':'成交交付',
  '战败':'流失休眠','已战败':'流失休眠','放弃':'流失休眠','已放弃':'流失休眠','on hold':'流失休眠',
};

// ============ Schema ============
db.exec(`
CREATE TABLE IF NOT EXISTS tag_defs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sort_order INTEGER DEFAULT 0,
  category TEXT NOT NULL,            -- 静态标签/动态标签/B2B客户管理/预测模型/活动标签
  sub_category TEXT DEFAULT '',
  tag_name TEXT NOT NULL,
  tag_logic TEXT DEFAULT '',
  value_definition TEXT DEFAULT '',
  data_source TEXT DEFAULT '',
  status TEXT DEFAULT '',            -- ✅可直接用 / ⚠️需处理 / ❌脏数据 / ➕需新增
  note TEXT DEFAULT '',
  updated_at TEXT DEFAULT (datetime('now','localtime')),
  UNIQUE(category, tag_name)
);
CREATE TABLE IF NOT EXISTS tag_dict (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  dim TEXT NOT NULL,                 -- product/team/source_channel/deployment_type/stage
  raw_value TEXT NOT NULL,
  std_value TEXT NOT NULL,
  rule TEXT DEFAULT '',
  updated_at TEXT DEFAULT (datetime('now','localtime')),
  UNIQUE(dim, raw_value)
);
CREATE TABLE IF NOT EXISTS tag_acq_map (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_l1 TEXT NOT NULL,
  channel_l2 TEXT NOT NULL,
  raw_values TEXT DEFAULT '',
  channel_attr TEXT DEFAULT '',      -- 主动获客/被动获客/转介绍
  note TEXT DEFAULT '',
  UNIQUE(channel_l2)
);
CREATE TABLE IF NOT EXISTS tag_ai_platform (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT NOT NULL UNIQUE,
  role TEXT DEFAULT '',
  main_product TEXT DEFAULT '',
  keywords TEXT DEFAULT ''
);
`);

// 派生列
function addColumn(table, col, type) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map(c => c.name);
  if (!cols.includes(col)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${type}`);
    return true;
  }
  return false;
}

const added = [];
for (const [t, c, ty] of [
  ['leads','product_std','TEXT DEFAULT ""'],
  ['leads','team_std','TEXT DEFAULT ""'],
  ['leads','source_l1','TEXT DEFAULT ""'],
  ['leads','source_l2','TEXT DEFAULT ""'],
  ['leads','source_l3','TEXT DEFAULT ""'],
  ['leads','channel_attr','TEXT DEFAULT ""'],
  ['accounts','deployment_type_std','TEXT DEFAULT ""'],
  ['accounts','stage_l1','TEXT DEFAULT ""'],
]) {
  if (addColumn(t, c, ty)) added.push(`${t}.${c}`);
}
console.log('[schema] 新增列:', added.length ? added.join(', ') : '无（已存在）');

// ============ dry-run 统计 ============
function preview() {
  const leads = db.prepare('SELECT product, team, source_channel FROM leads').all();
  const buckets = { 产品: { p: new Map(), u: new Map() }, 团队: { p: new Map(), u: new Map() }, 渠道: { p: new Map(), u: new Map() } };
  const bump = (m, k) => m.set(k, (m.get(k) || 0) + 1);
  for (const r of leads) {
    if (r.product) bump(FIELD_FIX.product[r.product] ? buckets.产品.p : buckets.产品.u, r.product, 1) || bump(FIELD_FIX.product[r.product] ? buckets.产品.p : buckets.产品.u, r.product);
    if (r.team) bump(FIELD_FIX.team[r.team] ? buckets.团队.p : buckets.团队.u, r.team);
    if (r.source_channel) bump(FIELD_FIX.source_channel[r.source_channel] ? buckets.渠道.p : buckets.渠道.u, r.source_channel);
  }
  const top = (m, n = 8) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k}(${v})`).join(' / ');
  console.log('[dry-run] 映射覆盖率检查（来自 xlsx 的规则）');
  for (const [label, b] of Object.entries(buckets)) {
    const hit = [...b.p.values()].reduce((a, c) => a + c, 0);
    const miss = [...b.u.values()].reduce((a, c) => a + c, 0);
    console.log(`  ${label}: 命中 ${hit} 条 / 未命中 ${miss} 条（${b.u.size} 种长尾走兜底规则）`);
    if (b.u.size) console.log(`    长尾TOP: ${top(b.u)}`);
  }
}

// ============ 写入 ============
if (!APPLY) {
  preview();
  console.log('\n[dry-run] 未写库。加 --apply 执行导入。');
  process.exit(0);
}

const tx = db.transaction(() => {
  // 1. 标签字典
  const upTag = db.prepare(`INSERT INTO tag_defs (sort_order,category,sub_category,tag_name,tag_logic,value_definition,data_source,status,note)
    VALUES (?,?,?,?,?,?,?,?,?)
    ON CONFLICT(category,tag_name) DO UPDATE SET sort_order=excluded.sort_order, sub_category=excluded.sub_category,
      tag_logic=excluded.tag_logic, value_definition=excluded.value_definition, data_source=excluded.data_source,
      status=excluded.status, note=excluded.note, updated_at=datetime('now','localtime')`);
  for (const t of TAGS) upTag.run(t[8], t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7]);

  // 2. 取值映射字典
  const upDict = db.prepare(`INSERT INTO tag_dict (dim,raw_value,std_value,rule) VALUES (?,?,?,?)
    ON CONFLICT(dim,raw_value) DO UPDATE SET std_value=excluded.std_value, rule=excluded.rule, updated_at=datetime('now','localtime')`);
  for (const [dim, map] of Object.entries(FIELD_FIX))
    for (const [raw, std] of Object.entries(map)) upDict.run(dim, raw, std, '合并同义');

  // 3. 获客分类
  const upAcq = db.prepare(`INSERT INTO tag_acq_map (channel_l1,channel_l2,raw_values,channel_attr,note) VALUES (?,?,?,?,?)
    ON CONFLICT(channel_l2) DO UPDATE SET channel_l1=excluded.channel_l1, raw_values=excluded.raw_values,
      channel_attr=excluded.channel_attr, note=excluded.note`);
  const CH2 = [
    ['官方微信','被动获客','企微/官微主动添加，最大单一入口'],
    ['官网','被动获客','官网表单留资'],
    ['400电话','被动获客','400来电咨询'],
    ['明略公众号','被动获客','公众号菜单/文章留资'],
    ['视频号','被动获客','视频号内容进线'],
    ['Octo体验','被动获客','Octo产品注册体验'],
    ['搜索引擎','被动获客','百度等传统搜索引擎引流'],
    ['AI平台','被动获客','AI平台引流（豆包/DeepSeek/千问/元宝/Kimi等），三级见 tag_ai_platform'],
    ['全球AI生态与创新峰会','主动获客','86条，渠道码批量进线'],
    ['EMP培训班','主动获客','53条'],
    ['中欧商学院','主动获客','商学院合作场次'],
    ['线下峰会/大会','主动获客','含各行业峰会'],
    ['下午茶','主动获客','小型沙龙'],
    ['混沌学园','主动获客','混沌课程/活动'],
    ['CEO演讲/晚点头条','主动获客','辉哥演讲+晚点头条曝光（199条）'],
    ['CEO渠道码','主动获客','CEO活动企微渠道码'],
    ['内容营销','被动获客','内容文章/报告留资'],
    ['朋友推荐','转介绍','客户转介绍'],
    ['渠道转介','转介绍','渠道伙伴转介'],
    ['渠道码','转介绍','渠道码归因'],
    ['自拓','主动获客','销售自拓'],
    ['其他来源','主动获客','无法归因'],
  ];
  for (const [l2, attr, note] of CH2) upAcq.run(ACQ_L1[l2] || '其他', l2, '', attr, note);

  // 4. AI 平台
  const upAI = db.prepare(`INSERT INTO tag_ai_platform (platform,role,main_product,keywords) VALUES (?,?,?,?)
    ON CONFLICT(platform) DO UPDATE SET role=excluded.role, main_product=excluded.main_product, keywords=excluded.keywords`);
  const AI_ROWS = [
    ['豆包','第一入口','GEO评估监测/优化','豆包、豆包搜索、AI（豆包）、doubao'],
    ['DeepSeek','第二入口','GEO评估监测/优化、舆情监测','DeepSeek、deepseek、deekseek、AI（deepseek）、ds'],
    ['通义千问','第三入口','GEO、Agent搭建','千问、通义、通义千问、qwen'],
    ['腾讯元宝','第四入口','GEO、明胜品智','元宝、腾讯元宝、元宝AI推荐'],
    ['Kimi','补充入口','GEO','Kimi、kimi、月之暗面'],
    ['ChatGPT','海外入口','GEO、大模型','ChatGPT、GPT、chatgpt'],
    ['文心一言','补充入口','GEO','文心、文心一言、文小言'],
    ['智谱清言','补充入口','灵听工牌','智谱、清言、智谱清言'],
    ['AI平台未指明','待补录','待补','AI、AI搜索、AI推荐、AI平台、大模型搜索'],
  ];
  for (const r of AI_ROWS) upAI.run(...r);

  // 5. 回填 leads 派生列
  const leads = db.prepare('SELECT id, product, team, source_channel, source_detail, status, transfer_date FROM leads').all();
  // 派生列是缓存，不是人工编辑，不刷 updated_at（避免打乱 CRM「最近修改」排序）
  // 回填需要在 APPLY 之外显式加 --backfill
  if (!BACKFILL) {
    console.log('[apply] 仅建表+字典+空列（未回填）。如需回填已有行，追加 --backfill');
    return { tags: TAGS.length, dict: Object.values(FIELD_FIX).reduce((s, m) => s + Object.keys(m).length, 0), acq: CH2.length, backfill: false };
  }

  const upLead = db.prepare(`UPDATE leads SET product_std=?, team_std=?, source_l1=?, source_l2=?, source_l3=?, channel_attr=? WHERE id=?`);
  const aiKw = /AI|豆包|deepseek|豆包搜索|千问|元宝|kimi|chatgpt|文心|智谱|清言|大模型/i;
  let nLead = 0;
  for (const r of leads) {
    const product_std = r.product ? (FIELD_FIX.product[r.product] || (/GEO/i.test(r.product) ? 'GEO评估监测' : /魔方/i.test(r.product) ? '魔方Pro' : /灵听/i.test(r.product) ? '灵听工牌' : /dify/i.test(r.product) ? 'Dify' : /deepminer/i.test(r.product) ? 'DeepMiner' : /知识图谱/.test(r.product) ? '知识图谱' : /明胜品智|营食亿|盟食亿|愚公/.test(r.product) ? '明胜品智' : /广告监测|Admonitor|Adeff|Media Studio/i.test(r.product) ? '广告监测' : /CDP/.test(r.product) ? 'CDP+MA' : /Social/i.test(r.product) ? 'Social数据' : '其他')) : '';
    const team_std = r.team ? (FIELD_FIX.team[r.team] || (/华东\s*1/.test(r.team) ? '华东1区' : /华东\s*2|华东二/.test(r.team) ? '华东2区' : /华北/.test(r.team) ? '华北' : /华南/.test(r.team) ? '华南' : /港澳/.test(r.team) ? '港澳' : /会话/.test(r.team) ? '会话智能' : /生态/.test(r.team) ? '营销生态' : /渠道/.test(r.team) ? '渠道' : /知识图谱/.test(r.team) ? '知识图谱' : /明胜/.test(r.team) ? '明胜品智' : /海外/.test(r.team) ? '海外' : '其他')) : '';
    let l2 = r.source_channel ? (FIELD_FIX.source_channel[r.source_channel] || '') : '';
    if (!l2) l2 = '其他来源';
    // AI 平台识别（源渠道或来源明细里提到 AI 平台）
    const probe = `${r.source_channel} ${r.source_detail || ''}`;
    let l3 = '';
    const sd = String(r.source_detail || '').trim();
    // AI 平台三级识别：只看「来源明细」里明确的 AI 引流写法（渠道码/活动文案里的 AI 不算）
    const isChannelCode = /渠道码|扫描二维码|来源:/.test(sd);
    if (!isChannelCode && /^(AI|豆包|deepseek|ds\b|千问|通义|元宝|kimi|chatgpt|gpt|文心|智谱|清言|百度\+AI|AI搜索|AI推荐|AI\(|AI（)/i.test(sd) && /AI|豆包|deepseek|千问|元宝|kimi|chatgpt|文心|智谱|清言|大模型/i.test(sd)) {
      l2 = 'AI平台'; l3 = aiPlatformOf(sd);
    }
    const l1 = ACQ_L1[l2] || '其他';
    const attr = (CH2.find(c => c[0] === l2) || [])[1] || '';
    if (l3 && !db.prepare('SELECT 1 FROM tag_ai_platform WHERE platform=?').get(l3)) upAI.run(l3, '待补录', '待补', '');
    upLead.run(product_std, team_std, l1, l2, l3, attr, r.id);
    nLead++;
  }

  // 6. 回填 accounts 派生列
  const accs = db.prepare('SELECT id, deployment_type, customer_stage, follow_up_status FROM accounts').all();
  // 同上：派生列不刷 updated_at
  const upAcc = db.prepare(`UPDATE accounts SET deployment_type_std=?, stage_l1=? WHERE id=?`);
  for (const a of accs) {
    upAcc.run(normDeploy(a.deployment_type), STAGE_L1[a.customer_stage] || STAGE_L1[a.follow_up_status] || '', a.id);
  }
  return { tags: TAGS.length, dict: Object.values(FIELD_FIX).reduce((s, m) => s + Object.keys(m).length, 0), acq: CH2.length, leads: nLead, accounts: accs.length };
});

const res = tx();
console.log('[apply] 完成:', JSON.stringify(res));
