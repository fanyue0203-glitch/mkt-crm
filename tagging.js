// 标签引擎：按《MKT-CRM 标签体系梳理 v3》对线索打标
// 一级获客类型 6 类 / 二级渠道 25 类 / 三级细分（AI平台、CEO渠道）

const AI_PLATFORMS = [
  { name: '豆包', kws: ['豆包', 'doubao'] },
  { name: 'DeepSeek', kws: ['deepseek', 'deekseek', 'ds搜索'] },
  { name: '通义千问', kws: ['千问', '通义', 'qwen'] },
  { name: '腾讯元宝', kws: ['元宝'] },
  { name: 'Kimi', kws: ['kimi', '月之暗面'] },
  { name: 'ChatGPT', kws: ['chatgpt', 'gpt'] },
  { name: '文心一言', kws: ['文心', '文小言'] },
  { name: '智谱清言', kws: ['智谱', '清言'] },
];

// 顺序即优先级
const L2_RULES = [
  { l1: '自有渠道', l2: '官方微信', kws: ['官方微信', '官网微信', '群聊', '企微新增'] },
  { l1: '自有渠道', l2: '400电话', kws: ['400'] },
  { l1: '自有渠道', l2: 'Octo体验', kws: ['octo体验', 'octo渠道', 'octo·'] },
  { l1: '自有渠道', l2: '明略公众号', kws: ['公众号', '视频号'] },
  { l1: '自有渠道', l2: '官网', kws: ['官网', '网站'] },
  { l1: '自有渠道', l2: '搜索引擎', kws: ['百度', '搜索'] },
  { l1: '自有渠道', l2: 'AI平台', kws: ['ai平台', 'ai搜索', 'ai（', 'ai推荐', '豆包', 'deepseek', '千问', '元宝', 'kimi', 'chatgpt', '文心', '智谱'] },
  { l1: 'CEO活动', l2: '《晚点》头条-Octo体验', kws: ['晚点'] },
  { l1: 'CEO活动', l2: 'Octo产品发布', kws: ['octo产品发布'] },
  { l1: 'CEO活动', l2: 'CEO演讲/高管直推', kws: ['ceo演讲', '辉哥', '高管推荐', 'ceo直推', 'caio', '外滩', '腾讯生态'] },
  { l1: '活动', l2: '全球AI生态与创新峰会', kws: ['全球ai生态'] },
  { l1: '活动', l2: 'EMP培训班', kws: ['emp'] },
  { l1: '活动', l2: '中欧商学院', kws: ['中欧', '上海交大'] },
  { l1: '活动', l2: '课程/演讲', kws: ['洞穿未来', '火山引擎', '公开课'] },
  { l1: '活动', l2: '混沌学园', kws: ['混沌'] },
  { l1: '活动', l2: '下午茶', kws: ['下午茶'] },
  { l1: '活动', l2: '线下峰会/大会', kws: ['线下', '峰会', '大会', '论坛', '展会', '营销科学', '人工智能开发'] },
  { l1: '生态转介', l2: '朋友推荐', kws: ['推荐', '名片分享', '转介', '客户指定', '老客户', '私域'] },
  { l1: '生态转介', l2: '代理商/渠道伙伴', kws: ['代理', '渠道伙伴', '天财'] },
  { l1: '主动触达', l2: '自拓', kws: ['自拓', '主动开拓', '腾讯广告开户'] },
  { l1: '主动触达', l2: '渠道码(企微)', kws: ['渠道码', '活码'] },
  { l1: '内容营销', l2: '营销活动Campaign', kws: ['营销大会', '媒介力学', 'campaign'] },
  { l1: '内容营销', l2: '研究报告/白皮书', kws: ['报告', '白皮书', '观察'] },
  { l1: '内容营销', l2: '公众号文章', kws: ['文章', '推文'] },
];

const CITY_GRADE = {
  '一线': ['北京', '上海', '广州', '深圳'],
  '新一线': ['成都', '杭州', '重庆', '西安', '苏州', '武汉', '南京', '天津', '郑州', '长沙', '东莞', '佛山', '宁波', '青岛', '沈阳', '合肥'],
  '二线': ['昆明', '济南', '无锡', '厦门', '福州', '温州', '大连', '哈尔滨', '长春', '泉州', '石家庄', '南宁', '贵阳', '南昌', '金华', '常州', '南通', '嘉兴', '太原', '徐州', '惠州', '珠海', '中山', '台州', '烟台', '兰州', '绍兴', '海口', '扬州', '临沂'],
};

const PRODUCT_RULES = [
  { name: 'Octo', kws: ['octo', '欧图'] },
  { name: '灵听工牌', kws: ['工牌', '胸牌', '录音卡', '灵听工牌'] },
  { name: '魔方Pro', kws: ['魔方'] },
  { name: 'GEO评估监测', kws: ['geo', '生成式引擎', '搜索霸屏'] },
  { name: 'DOMO', kws: ['domo'] },
  { name: 'AdEff', kws: ['adeff', '广告效果'] },
  { name: '明胜品智', kws: ['明胜', '品智'] },
  { name: 'Social Grow', kws: ['social grow', '选题'] },
  { name: '会话智能', kws: ['会话智能'] },
  { name: '秒针系统', kws: ['秒针'] },
];

const TEAM_RULES = [
  { name: '大客户部', kws: ['大客户', 'ka', '战略'] },
  { name: '华中战区', kws: ['华中', '武汉', '长沙', '郑州'] },
  { name: '华东战区', kws: ['华东', '上海', '杭州', '南京', '苏州'] },
  { name: '华北战区', kws: ['华北', '北京', '天津', '石家庄'] },
  { name: '华南战区', kws: ['华南', '广州', '深圳', '厦门'] },
  { name: '西南战区', kws: ['西南', '成都', '重庆', '昆明'] },
];

const INDUSTRY_RULES = [
  { name: '快消/零售', kws: ['快消', '零售', '食品', '饮料', '美妆', '母婴', '服饰', '餐饮', '茶饮'] },
  { name: '汽车/出行', kws: ['汽车', '车企', '出行', '轮胎', '新能源车'] },
  { name: '金融', kws: ['银行', '保险', '证券', '金融', '基金', '信托'] },
  { name: '医药/医疗', kws: ['医药', '医疗', '制药', '生物', '健康', '医院'] },
  { name: '互联网/科技', kws: ['互联网', '科技', '软件', '云', 'saas', '人工智能', ' ai ', '数据'] },
  { name: '家电/3C', kws: ['家电', '手机', '3c', '电子', '硬件'] },
  { name: '文旅/地产', kws: ['文旅', '旅游', '地产', '置业', '酒店', '商业地产'] },
  { name: '教育/培训', kws: ['教育', '培训', '学院', '大学', '商学院'] },
  { name: '制造/工业', kws: ['制造', '工业', '机械', '能源', '化工', '钢铁', '建材', '继电器', '光电'] },
  { name: '媒体/广告', kws: ['媒体', '广告', '传播', '公关', '营销', '传媒'] },
  { name: '政企/央国企', kws: ['政府', '国企', '集团', '研究院', '协会', '建设'] },
];

const STAGE_MAP = {
  '待跟进': '待启动·待跟进', '待开始': '待启动·待开始',
  'B类重点推进': '商机培育·推进中', '重点推进': '商机培育·推进中',
  'C类跟进': '商机培育·跟进中', '跟进中': '商机培育·跟进中',
  'D类观察': '商机培育·观察中', '观察中': '商机培育·观察中',
  '建群阶段': '商机培育·建群阶段',
  '投标中': '采购攻坚·投标中', 'POC中': '采购攻坚·POC中',
  '已签约': '成交交付·已签约', '部署中': '成交交付·部署中', '交付中': '成交交付·交付中',
  '战败': '流失休眠·战败', '已战败': '流失休眠·战败',
  '放弃': '流失休眠·放弃', '已放弃': '流失休眠·放弃',
  'on hold': '流失休眠·挂起', '挂起': '流失休眠·挂起',
  'new': '待启动·待跟进', '新进线': '待启动·待跟进',
  'contacted': '商机培育·跟进中', '已联系': '商机培育·跟进中',
  'opportunity': '商机培育·推进中', 'closed_won': '成交交付·已签约', 'closed_lost': '流失休眠·放弃',
  '已报名': '待启动·待跟进', '已加微': '商机培育·跟进中', '留存未转': '商机培育·观察中',
  '已申请OCTO': '商机培育·跟进中', '已开通': '商机培育·推进中',
};

const lower = (v) => String(v || '').toLowerCase();

function matchRule(list, text) {
  const t = lower(text);
  for (const r of list) {
    if ((r.kws || []).some(k => t.includes(lower(k)))) return r;
  }
  return null;
}

export function classifyChannel(row) {
  const text = [row.source_channel, row.source, row.source_detail, row.channel].filter(Boolean).join(' ');
  const hit = matchRule(L2_RULES, text);
  const l1 = hit ? hit.l1 : '其他';
  const l2 = hit ? hit.l2 : (row.source_channel || row.source || '未标注');
  let l3 = '';
  if (l2 === 'AI平台') {
    const p = AI_PLATFORMS.find(x => x.kws.some(k => lower(text).includes(k)));
    l3 = p ? p.name : 'AI平台未指明';
  } else if (l2 === 'CEO演讲/高管直推') {
    l3 = /高管推荐|ceo直推|ceo演讲/.test(lower(text)) ? '高管推荐' : '辉哥人脉';
  }
  return { l1, l2, l3 };
}

export function classifyProduct(row) {
  const text = [row.product, row.needs, row.note, row.source].filter(Boolean).join(' ');
  const hit = matchRule(PRODUCT_RULES, text);
  return hit ? hit.name : (row.product ? String(row.product).slice(0, 12) : '未标注');
}

export function classifyTeam(row) {
  const t = row.team || row.owner || '';
  if (!t) return '未分配';
  const hit = matchRule(TEAM_RULES, t);
  return hit ? hit.name : String(t).slice(0, 12);
}

export function cityGrade(city, province) {
  const c = String(city || province || '');
  for (const [g, list] of Object.entries(CITY_GRADE)) {
    if (list.some(x => c.includes(x))) return g;
  }
  return c ? '三线及以下' : '未标注';
}

export function classifyIndustry(row) {
  const raw = row.industry_group || row.industry || row.industry_raw || '';
  const text = [raw, row.company, row.note].filter(Boolean).join(' ');
  const hit = matchRule(INDUSTRY_RULES, text);
  if (hit) return hit.name;
  return raw ? String(raw).slice(0, 10) : '未标注';
}

export function mapStage(raw) {
  const k = String(raw || '').trim();
  if (!k) return '线索池·未分配';
  return STAGE_MAP[k] || '线索池·其他';
}

// 给一行池内线索打全套标签
export function tagRow(row) {
  const ch = classifyChannel(row);
  return {
    ...row,
    tag_l1: ch.l1,
    tag_l2: ch.l2,
    tag_l3: ch.l3,
    tag_product: classifyProduct(row),
    tag_team: classifyTeam(row),
    tag_city_grade: cityGrade(row.city, row.province),
    tag_industry: classifyIndustry(row),
    tag_stage: mapStage(row.stage_raw || row.status),
    tag_valid: row.is_valid === 0 ? '无效' : '有效',
    tag_transferred: '未转出',
  };
}

export const TAG_DICT = { AI_PLATFORMS, L2_RULES, PRODUCT_RULES, TEAM_RULES, CITY_GRADE, STAGE_MAP };
