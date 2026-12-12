import type { ArticleBook, ArticleItem, RawTypeWordsArticle, WordBook, WordItem } from '../types';

const IELTS_CORE_WORDS: WordItem[] = [
  {
    id: 'ielts-1',
    word: 'ubiquitous',
    phonetic0: 'juːˈbɪkwɪtəs',
    phonetic1: 'juːˈbɪkwɪtəs',
    trans: [{ pos: 'adj.', cn: '无处不在的；普遍存在的' }],
    sentences: [
      { c: 'Smartphones have become ubiquitous in modern classrooms.', cn: '智能手机在现代课堂中已经无处不在。' },
    ],
    phrases: [{ c: 'ubiquitous computing', cn: '普适计算' }],
  },
  {
    id: 'ielts-2',
    word: 'mitigate',
    phonetic0: 'ˈmɪtɪɡeɪt',
    phonetic1: 'ˈmɪtɪɡeɪt',
    trans: [{ pos: 'v.', cn: '缓和；减轻；使镇静' }],
    sentences: [
      { c: 'Urban trees help mitigate the heat island effect.', cn: '城市树木有助于缓解热岛效应。' },
    ],
    phrases: [{ c: 'mitigate risk', cn: '降低风险' }],
  },
  {
    id: 'ielts-3',
    word: 'pragmatic',
    phonetic0: 'præɡˈmætɪk',
    phonetic1: 'præɡˈmætɪk',
    trans: [{ pos: 'adj.', cn: '务实的；实用主义的' }],
    sentences: [
      { c: 'We need a pragmatic approach to solving housing shortages.', cn: '我们需要用务实的方法解决住房短缺问题。' },
    ],
    phrases: [{ c: 'pragmatic solution', cn: '务实的解决方案' }],
  },
  {
    id: 'ielts-4',
    word: 'exacerbate',
    phonetic0: 'ɪɡˈzæsəbeɪt',
    phonetic1: 'ɪɡˈzæsərbeɪt',
    trans: [{ pos: 'v.', cn: '使恶化；加剧；激怒' }],
    sentences: [
      { c: 'Rising fuel prices exacerbated the supply chain crisis.', cn: '燃料价格上涨加剧了供应链危机。' },
    ],
  },
  {
    id: 'ielts-5',
    word: 'resilient',
    phonetic0: 'rɪˈzɪliənt',
    phonetic1: 'rɪˈzɪljənt',
    trans: [{ pos: 'adj.', cn: '有韧性的；能迅速恢复的' }],
    sentences: [
      { c: 'Local communities proved remarkably resilient after the storm.', cn: '风暴过后，当地社区展现出惊人的韧性。' },
    ],
  },
  {
    id: 'ielts-6',
    word: 'empirical',
    phonetic0: 'ɪmˈpɪrɪkl',
    phonetic1: 'ɪmˈpɪrɪkl',
    trans: [{ pos: 'adj.', cn: '实证的；以实验或观察为依据的' }],
    sentences: [
      { c: 'The hypothesis requires stronger empirical evidence.', cn: '这一假设需要更有力的实证依据。' },
    ],
  },
  {
    id: 'ielts-7',
    word: 'unprecedented',
    phonetic0: 'ʌnˈpresɪdentɪd',
    phonetic1: 'ʌnˈpresɪdentɪd',
    trans: [{ pos: 'adj.', cn: '史无前例的；前所未有的' }],
    sentences: [
      { c: 'Renewable energy grew at an unprecedented pace last year.', cn: '去年可再生能源以前所未有的速度增长。' },
    ],
  },
  {
    id: 'ielts-8',
    word: 'discrepancy',
    phonetic0: 'dɪˈskrepənsi',
    phonetic1: 'dɪˈskrepənsi',
    trans: [{ pos: 'n.', cn: '差异；不一致；出入' }],
    sentences: [
      { c: 'Auditors noticed a discrepancy between the two financial reports.', cn: '审计人员注意到两份财务报告之间存在出入。' },
    ],
  },
  {
    id: 'ielts-9',
    word: 'substantiate',
    phonetic0: 'səbˈstænʃieɪt',
    phonetic1: 'səbˈstænʃieɪt',
    trans: [{ pos: 'v.', cn: '证实；用事实证明' }],
    sentences: [
      { c: 'Several clinical trials substantiated the initial findings.', cn: '多项临床试验印证了最初的发现。' },
    ],
  },
  {
    id: 'ielts-10',
    word: 'conducive',
    phonetic0: 'kənˈdjuːsɪv',
    phonetic1: 'kənˈduːsɪv',
    trans: [{ pos: 'adj.', cn: '有助于……的；有益于……的' }],
    sentences: [
      { c: 'A quiet workspace is conducive to deep concentration.', cn: '安静的工作环境有助于深度专注。' },
    ],
  },
  {
    id: 'ielts-11',
    word: 'proliferate',
    phonetic0: 'prəˈlɪfəreɪt',
    phonetic1: 'prəˈlɪfəreɪt',
    trans: [{ pos: 'v.', cn: '激增；迅速繁殖；大量涌现' }],
    sentences: [
      { c: 'Independent coffee shops have proliferated across the district.', cn: '独立咖啡馆在整个街区如雨后春笋般涌现。' },
    ],
  },
  {
    id: 'ielts-12',
    word: 'ambiguous',
    phonetic0: 'æmˈbɪɡjuəs',
    phonetic1: 'æmˈbɪɡjuəs',
    trans: [{ pos: 'adj.', cn: '模棱两可的；含糊不清的' }],
    sentences: [
      { c: 'The contract wording was intentionally left ambiguous.', cn: '合同措辞被刻意留得含糊不清。' },
    ],
  },
  {
    id: 'ielts-13',
    word: 'coherent',
    phonetic0: 'kəʊˈhɪərənt',
    phonetic1: 'koʊˈhɪrənt',
    trans: [{ pos: 'adj.', cn: '连贯的；条理清晰的' }],
    sentences: [
      { c: 'She presented a coherent argument backed by recent data.', cn: '她提出了一个有最新数据支撑、条理清晰的论点。' },
    ],
  },
  {
    id: 'ielts-14',
    word: 'detrimental',
    phonetic0: 'ˌdetrɪˈmentl',
    phonetic1: 'ˌdetrɪˈmentl',
    trans: [{ pos: 'adj.', cn: '有害的；不利的' }],
    sentences: [
      { c: 'Chronic sleep deprivation is detrimental to memory consolidation.', cn: '长期睡眠不足有害于记忆巩固。' },
    ],
  },
  {
    id: 'ielts-15',
    word: 'inevitable',
    phonetic0: 'ɪnˈevɪtəbl',
    phonetic1: 'ɪnˈevɪtəbl',
    trans: [{ pos: 'adj.', cn: '不可避免的；必然发生的' }],
    sentences: [
      { c: 'Technological disruption is inevitable in legacy industries.', cn: '技术变革在传统行业中是不可避免的。' },
    ],
  },
  {
    id: 'ielts-16',
    word: 'catalyst',
    phonetic0: 'ˈkætəlɪst',
    phonetic1: 'ˈkætəlɪst',
    trans: [{ pos: 'n.', cn: '催化剂；促成因素' }],
    sentences: [
      { c: 'The museum served as a catalyst for neighborhood renewal.', cn: '这座博物馆成为了社区更新的催化剂。' },
    ],
  },
  {
    id: 'ielts-17',
    word: 'nuance',
    phonetic0: 'ˈnjuːɑːns',
    phonetic1: 'ˈnuːɑːns',
    trans: [{ pos: 'n.', cn: '细微差别；微妙之处' }],
    sentences: [
      { c: 'Good translators capture every cultural nuance in the text.', cn: '优秀的译者能捕捉文本中的每一处文化细微差别。' },
    ],
  },
  {
    id: 'ielts-18',
    word: 'paradigm',
    phonetic0: 'ˈpærədaɪm',
    phonetic1: 'ˈpærədaɪm',
    trans: [{ pos: 'n.', cn: '范式；典范；思维模式' }],
    sentences: [
      { c: 'Remote collaboration triggered a major paradigm shift in hiring.', cn: '远程协作引发了招聘领域的重大范式转变。' },
    ],
  },
  {
    id: 'ielts-19',
    word: 'alleviate',
    phonetic0: 'əˈliːvieɪt',
    phonetic1: 'əˈliːvieɪt',
    trans: [{ pos: 'v.', cn: '减轻；缓和（痛苦或困难）' }],
    sentences: [
      { c: 'New transit lines will alleviate rush-hour congestion.', cn: '新的轨道交通线路将缓解高峰期的拥堵。' },
    ],
  },
  {
    id: 'ielts-20',
    word: 'scrutinize',
    phonetic0: 'ˈskruːtənaɪz',
    phonetic1: 'ˈskruːtənaɪz',
    trans: [{ pos: 'v.', cn: '仔细审查；细看' }],
    sentences: [
      { c: 'Regulators will scrutinize every detail of the merger.', cn: '监管机构将仔细审查这次并购的每一个细节。' },
    ],
  },
];

const DEV_ENGLISH_WORDS: WordItem[] = [
  {
    id: 'dev-1',
    word: 'idempotent',
    phonetic0: 'ˌaɪdemˈpəʊtənt',
    phonetic1: 'ˌaɪdemˈpoʊtənt',
    trans: [{ pos: 'adj.', cn: '幂等的（多次执行与一次执行结果相同）' }],
    sentences: [
      { c: 'PUT requests should be idempotent so retries remain safe.', cn: 'PUT 请求应当是幂等的，这样重试才安全。' },
    ],
  },
  {
    id: 'dev-2',
    word: 'latency',
    phonetic0: 'ˈleɪtənsi',
    phonetic1: 'ˈleɪtənsi',
    trans: [{ pos: 'n.', cn: '延迟；潜伏期' }],
    sentences: [
      { c: 'Edge caching reduced API latency by sixty percent.', cn: '边缘缓存将接口延迟降低了百分之六十。' },
    ],
  },
  {
    id: 'dev-3',
    word: 'concurrency',
    phonetic0: 'kənˈkʌrənsi',
    phonetic1: 'kənˈkɜːrənsi',
    trans: [{ pos: 'n.', cn: '并发；同时发生' }],
    sentences: [
      { c: 'Proper locking prevents data races under high concurrency.', cn: '恰当的锁机制可以防止高并发下的数据竞争。' },
    ],
  },
  {
    id: 'dev-4',
    word: 'deprecated',
    phonetic0: 'ˈdeprəkeɪtɪd',
    phonetic1: 'ˈdeprəkeɪtɪd',
    trans: [{ pos: 'adj.', cn: '已弃用的；不推荐使用的' }],
    sentences: [
      { c: 'Replace deprecated lifecycle methods before upgrading.', cn: '升级前请替换已弃用的生命周期方法。' },
    ],
  },
  {
    id: 'dev-5',
    word: 'deterministic',
    phonetic0: 'dɪˌtɜːmɪˈnɪstɪk',
    phonetic1: 'dɪˌtɜːrmɪˈnɪstɪk',
    trans: [{ pos: 'adj.', cn: '确定性的（相同输入必得相同输出）' }],
    sentences: [
      { c: 'Pure functions make unit tests fast and deterministic.', cn: '纯函数使单元测试快速且结果确定。' },
    ],
  },
  {
    id: 'dev-6',
    word: 'throughput',
    phonetic0: 'ˈθruːpʊt',
    phonetic1: 'ˈθruːpʊt',
    trans: [{ pos: 'n.', cn: '吞吐量；处理能力' }],
    sentences: [
      { c: 'Batching database writes dramatically improved throughput.', cn: '批量写入数据库显著提升了吞吐量。' },
    ],
  },
  {
    id: 'dev-7',
    word: 'refactor',
    phonetic0: 'ˌriːˈfæktə',
    phonetic1: 'ˌriːˈfæktər',
    trans: [{ pos: 'v.', cn: '重构（代码结构而不改变外部行为）' }],
    sentences: [
      { c: 'Let us refactor the parser into smaller composable modules.', cn: '我们把解析器重构成更小、可组合的模块吧。' },
    ],
  },
  {
    id: 'dev-8',
    word: 'immutable',
    phonetic0: 'ɪˈmjuːtəbl',
    phonetic1: 'ɪˈmjuːtəbl',
    trans: [{ pos: 'adj.', cn: '不可变的；恒定的' }],
    sentences: [
      { c: 'React state updates rely on immutable data patterns.', cn: 'React 状态更新依赖于不可变数据模式。' },
    ],
  },
  {
    id: 'dev-9',
    word: 'serialization',
    phonetic0: 'ˌsɪəriəlaɪˈzeɪʃn',
    phonetic1: 'ˌsɪriələˈzeɪʃn',
    trans: [{ pos: 'n.', cn: '序列化' }],
    sentences: [
      { c: 'JSON serialization converts in-memory objects into strings.', cn: 'JSON 序列化将内存对象转换为字符串。' },
    ],
  },
  {
    id: 'dev-10',
    word: 'abstraction',
    phonetic0: 'æbˈstrækʃn',
    phonetic1: 'æbˈstrækʃn',
    trans: [{ pos: 'n.', cn: '抽象；抽象层' }],
    sentences: [
      { c: 'Avoid premature abstraction before requirements stabilize.', cn: '在需求稳定之前，避免过早抽象。' },
    ],
  },
  {
    id: 'dev-11',
    word: 'heuristic',
    phonetic0: 'hjʊəˈrɪstɪk',
    phonetic1: 'hjʊˈrɪstɪk',
    trans: [{ pos: 'n./adj.', cn: '启发式方法；经验法则的' }],
    sentences: [
      { c: 'The scheduler uses a simple heuristic to estimate review intervals.', cn: '调度器使用简单的启发式策略估算复习间隔。' },
    ],
  },
  {
    id: 'dev-12',
    word: 'hydration',
    phonetic0: 'haɪˈdreɪʃn',
    phonetic1: 'haɪˈdreɪʃn',
    trans: [{ pos: 'n.', cn: '注水（前端将服务端 HTML 激活为可交互组件）' }],
    sentences: [
      { c: 'Mismatched timestamps often trigger client hydration warnings.', cn: '不匹配的时间戳经常会触发客户端注水警告。' },
    ],
  },
  {
    id: 'dev-13',
    word: 'observability',
    phonetic0: 'əbˌzɜːvəˈbɪləti',
    phonetic1: 'əbˌzɜːrvəˈbɪləti',
    trans: [{ pos: 'n.', cn: '可观测性' }],
    sentences: [
      { c: 'Structured logs and traces are pillars of system observability.', cn: '结构化日志和链路追踪是系统可观测性的支柱。' },
    ],
  },
  {
    id: 'dev-14',
    word: 'bottleneck',
    phonetic0: 'ˈbɒtlnek',
    phonetic1: 'ˈbɑːtlnek',
    trans: [{ pos: 'n.', cn: '瓶颈；制约环节' }],
    sentences: [
      { c: 'Profiling revealed that disk I/O was the primary bottleneck.', cn: '性能分析显示磁盘 I/O 是主要瓶颈。' },
    ],
  },
  {
    id: 'dev-15',
    word: 'encapsulate',
    phonetic0: 'ɪnˈkæpsjuleɪt',
    phonetic1: 'ɪnˈkæpsəleɪt',
    trans: [{ pos: 'v.', cn: '封装；概括' }],
    sentences: [
      { c: 'Custom hooks encapsulate stateful browser interactions cleanly.', cn: '自定义 Hook 可以干净地封装带状态的浏览器交互。' },
    ],
  },
  {
    id: 'dev-16',
    word: 'resilience',
    phonetic0: 'rɪˈzɪliəns',
    phonetic1: 'rɪˈzɪljəns',
    trans: [{ pos: 'n.', cn: '弹性；容错恢复能力' }],
    sentences: [
      { c: 'Graceful fallbacks improve resilience during network outages.', cn: '优雅降级能够提升网络中断时的系统韧性。' },
    ],
  },
];

const MODERN_ESSAY_ARTICLES: ArticleItem[] = [
  {
    id: 'essay-spaced-repetition',
    title: 'Why Active Recall Beats Passive Reading',
    titleTranslate: '为什么主动回忆远胜于被动阅读',
    difficulty: '中级 · 学习科学',
    sentences: [
      {
        en: 'Most learners mistake familiarity for true mastery when they reread highlighted notes.',
        zh: '许多学习者在重读划满重点的笔记时，容易把“眼熟”误认为真正的掌握。',
      },
      {
        en: 'Active recall forces your brain to reconstruct a word from scratch, strengthening neural pathways.',
        zh: '主动回忆迫使大脑从零重建一个单词，从而显著强化神经记忆通路。',
      },
      {
        en: 'When you pair typing with spaced repetition, motor memory reinforces visual and auditory cues.',
        zh: '当你把键盘输入与间隔重复结合时，肌肉记忆会反过来巩固视觉和听觉线索。',
      },
      {
        en: 'Reviewing right before you are about to forget yields the highest return on every minute invested.',
        zh: '在即将遗忘的临界点进行复习，能让投入的每一分钟产生最高回报。',
      },
    ],
  },
  {
    id: 'essay-deep-work',
    title: 'Designing Calm Digital Tools',
    titleTranslate: '设计安静克制的数字工具',
    difficulty: '中高级 · 产品设计',
    sentences: [
      {
        en: 'Software should amplify human attention rather than fragment it with endless notifications.',
        zh: '软件应当放大人的专注力，而不是用无休止的通知将其切碎。',
      },
      {
        en: 'A calm workspace removes decorative clutter so the core craft takes center stage.',
        zh: '安静的工作空间会剔除装饰性噪音，让核心任务占据舞台中央。',
      },
      {
        en: 'Fast keyboard shortcuts turn repetitive habits into an effortless rhythm.',
        zh: '流畅的键盘快捷键能够把重复习惯转化为毫不费力的节奏感。',
      },
      {
        en: 'When tools stay local and responsive, people return to them every single day.',
        zh: '当工具保持本地优先且响应迅速时，人们自然愿意每天回到其中。',
      },
    ],
  },
  {
    id: 'essay-language-immersion',
    title: 'Learning Vocabulary in Living Context',
    titleTranslate: '在鲜活语境中习得词汇',
    difficulty: '中级 · 语言习得',
    sentences: [
      {
        en: 'Isolated word lists rarely teach you how a phrase sounds inside a real conversation.',
        zh: '孤立的单词表很少能教会你一个表达在真实对话中听起来是什么感觉。',
      },
      {
        en: 'Every word carries subtle emotional weight that only appears alongside neighboring words.',
        zh: '每个单词都承载着微妙的情感分量，只有在与相邻词汇搭配时才会显现。',
      },
      {
        en: 'Reading short essays aloud while typing helps connect spelling patterns with natural cadence.',
        zh: '边敲击键盘边朗读短文，有助于把拼写规律与自然语流连接起来。',
      },
    ],
  },
];

export const BUILTIN_WORD_BOOKS: WordBook[] = [
  {
    id: 'gz-jk-3a',
    name: '广州教科版（新教材）· 三年级上册',
    description: '2024 新课标修订版 · Unit 1 Letters in Our Life ~ Unit 8 It\'s Time to Exercise!（54 单词 + 19 短语）。',
    category: '广州教科版小学',
    source: 'builtin',
    dataUrl: '/dicts/word/GZ_JK_3A.json?v=2',
    wordCount: 73,
    createdAt: '2026-12-12',
  },
  {
    id: 'gz-jk-3b',
    name: '广州教科版（新教材）· 三年级下册',
    description: '2025 新课标修订版 · Unit 1 Get Up ~ Unit 8 A Polite Way（98 单词 + 20 短语）。',
    category: '广州教科版小学',
    source: 'builtin',
    dataUrl: '/dicts/word/GZ_JK_3B.json?v=2',
    wordCount: 118,
    createdAt: '2026-12-12',
  },
  {
    id: 'gz-jk-4a',
    name: '广州教科版（新教材）· 四年级上册',
    description: '2025 新课标修订版 · Unit 1 Come on In! ~ Unit 8 + Review Happy New Year!（101 单词 + 71 短语）。',
    category: '广州教科版小学',
    source: 'builtin',
    dataUrl: '/dicts/word/GZ_JK_4A.json?v=5',
    wordCount: 172,
    createdAt: '2026-12-12',
  },
  {
    id: 'gz-jk-4b',
    name: '广州教科版（新教材）· 四年级下册',
    description: '2026 新课标修订版 · Unit 1 The School Garden ~ Unit 8 + Review A Happy Trip（94 单词 + 81 短语）。',
    category: '广州教科版小学',
    source: 'builtin',
    dataUrl: '/dicts/word/GZ_JK_4B.json?v=4',
    wordCount: 175,
    createdAt: '2026-12-12',
  },
  {
    id: 'gz-jk-5a',
    name: '广州教科版（新教材）· 五年级上册',
    description: '2026 新课标修订版 · Unit 1 Learn Words in Chunks ~ Unit 7 Make a Bird Feeder（45 单词 + 14 短语）。',
    category: '广州教科版小学',
    source: 'builtin',
    dataUrl: '/dicts/word/GZ_JK_5A.json?v=2',
    wordCount: 59,
    createdAt: '2026-12-12',
  },
  {
    id: 'gz-jk-5b',
    name: '广州教科版（现行版）· 五年级下册',
    description: '四季活动、假期计划、交通出行、问路指路与校园安全（21 单词 + 19 短语）。',
    category: '广州教科版小学',
    source: 'builtin',
    dataUrl: '/dicts/word/GZ_JK_5B.json',
    wordCount: 40,
    createdAt: '2026-12-12',
  },
  {
    id: 'gz-jk-6a',
    name: '广州教科版（新教材）· 六年级上册',
    description: '2026 新课标修订版 · Unit 1 I Am Angry ~ Unit 7 Play It Safe（35 单词 + 13 短语）。',
    category: '广州教科版小学',
    source: 'builtin',
    dataUrl: '/dicts/word/GZ_JK_6A.json?v=2',
    wordCount: 48,
    createdAt: '2026-12-12',
  },
  {
    id: 'gz-jk-6b',
    name: '广州教科版（现行版）· 六年级下册',
    description: '寓言故事、动物保护、杰出人物、文明礼仪与世界旅游（21 单词 + 19 短语）。',
    category: '广州教科版小学',
    source: 'builtin',
    dataUrl: '/dicts/word/GZ_JK_6B.json',
    wordCount: 40,
    createdAt: '2026-12-12',
  },
  {
    id: 'cet4',
    name: 'CET-4 大学英语四级词库',
    description: '提取自 zyronon/TypeWords 原版完整四级词库，含英美音标、多词性释义、例句、短语与词源。',
    category: '经典考试',
    source: 'builtin',
    dataUrl: '/dicts/word/CET4_T.json',
    wordCount: 2607,
    createdAt: '2026-01-01',
  },
  {
    id: 'ielts-core',
    name: 'IELTS 学术高频核心词',
    description: '精选雅思写作与阅读高频学术词汇，适合进阶表达与精准替代表达训练。',
    category: '出国留学',
    source: 'builtin',
    wordCount: IELTS_CORE_WORDS.length,
    words: IELTS_CORE_WORDS,
    createdAt: '2026-01-02',
  },
  {
    id: 'dev-english',
    name: '开发者与技术文档高频词',
    description: '针对软件工程师、架构设计与英文技术文档阅读整理的核心术语。',
    category: '专业职场',
    source: 'builtin',
    wordCount: DEV_ENGLISH_WORDS.length,
    words: DEV_ENGLISH_WORDS,
    createdAt: '2026-01-03',
  },
];

export const BUILTIN_ARTICLE_BOOKS: ArticleBook[] = [
  {
    id: 'nce1',
    name: '新概念英语 1（TypeWords 精选）',
    description: '提取自原版 TypeWords 的新概念英语第一册对话短文，适合基础句型与日常口语跟打。',
    category: '经典教材',
    source: 'builtin',
    dataUrl: '/dicts/article/NCE_1.json',
    articleCount: 5,
    createdAt: '2026-01-01',
  },
  {
    id: 'modern-essays',
    name: '现代思辨与产品短文精读',
    description: '围绕学习科学、产品设计与语言习得的现代双语短文，配合 AI 语法精讲效果更佳。',
    category: '精读短文',
    source: 'builtin',
    articleCount: MODERN_ESSAY_ARTICLES.length,
    articles: MODERN_ESSAY_ARTICLES,
    createdAt: '2026-01-02',
  },
];

const wordBookCache = new Map<string, WordItem[]>();
const articleBookCache = new Map<string, ArticleItem[]>();

export function parseRawTypeWordsArticles(rawList: RawTypeWordsArticle[]): ArticleItem[] {
  return rawList.map((item, idx) => {
    const enLines = (item.text || '')
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const zhLines = (item.textTranslate || '')
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const sentences = enLines.map((en, i) => ({
      en,
      zh: zhLines[i] || '',
    }));

    return {
      id: `nce-${item.id ?? idx}`,
      title: item.title || `Lesson ${idx + 1}`,
      titleTranslate: item.titleTranslate || '',
      difficulty: '初级 · 新概念英语',
      sentences,
    };
  });
}

export async function loadWordBookItems(book: WordBook): Promise<WordItem[]> {
  if (book.words && book.words.length > 0) {
    return book.words;
  }
  const cached = wordBookCache.get(book.id);
  if (cached) {
    return cached;
  }
  if (!book.dataUrl) {
    return [];
  }
  const res = await fetch(book.dataUrl);
  if (!res.ok) {
    throw new Error(`加载词书失败 (${res.status})`);
  }
  const data = (await res.json()) as WordItem[];
  wordBookCache.set(book.id, data);
  return data;
}

export async function loadArticleBookItems(book: ArticleBook): Promise<ArticleItem[]> {
  if (book.articles && book.articles.length > 0) {
    return book.articles;
  }
  const cached = articleBookCache.get(book.id);
  if (cached) {
    return cached;
  }
  if (!book.dataUrl) {
    return [];
  }
  const res = await fetch(book.dataUrl);
  if (!res.ok) {
    throw new Error(`加载文章集失败 (${res.status})`);
  }
  const raw = (await res.json()) as RawTypeWordsArticle[];
  const parsed = parseRawTypeWordsArticles(raw);
  articleBookCache.set(book.id, parsed);
  return parsed;
}
