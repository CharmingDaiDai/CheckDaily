import type { GlyphKey } from './habitGlyphs'

// Keep the stored swatch and use a deeper shade for thin strokes on a light tile.
export const habitPalette = {
  橙色: { value: '#f97316', ink: '#c9510d' },
  红色: { value: '#ef4444', ink: '#d13338' },
  粉色: { value: '#ec4899', ink: '#cd3076' },
  紫色: { value: '#a855f7', ink: '#8d3cce' },
  靛蓝: { value: '#6366f1', ink: '#5554d5' },
  蓝色: { value: '#3b82f6', ink: '#236bda' },
  青色: { value: '#06b6d4', ink: '#027f9a' },
  绿松石: { value: '#14b8a6', ink: '#047f76' },
  绿色: { value: '#22c55e', ink: '#19834b' },
  黄绿: { value: '#84cc16', ink: '#58800b' },
  黄色: { value: '#eab308', ink: '#996c04' },
  琥珀: { value: '#f59e0b', ink: '#b96304' },
}

export const swatches = Object.entries(habitPalette).map(([name, shades]) => ({ name, ...shades }))

export const iconCategories = ['常用', '运动', '健康', '学习', '生活', '兴趣'] as const
export type IconCategory = typeof iconCategories[number]
type IconInfo = [label: string, category: IconCategory, tone: keyof typeof habitPalette, keywords: string]

// Keys are persisted in habits and habit_combos. Labels and search terms can change independently.
const catalog = {
  target: ['目标', '常用', '橙色', '坚持 达标 goal mubiao'],
  combo: ['组合', '常用', '橙色', '合集 组合打卡 routine group zuhe'],

  run: ['跑步', '运动', '橙色', '晨跑 夜跑 慢跑 长跑 短跑 跑机 马拉松 running jog jogging paobu'],
  walk: ['步行', '运动', '绿色', '走路 散步 快走 走步 健走 遛弯 步数 万步 walking steps buxing sanbu'],
  cycling: ['骑行', '运动', '青色', '骑车 单车 骑单车 骑自行车 自行车 bike biking bicycle qixing'],
  swim: ['游泳', '运动', '蓝色', '蛙泳 自由泳 泳池 swimming youyong'],
  training: ['力量训练', '运动', '紫色', '健身 运动 训练 锻炼 举重 力量 健身房 练背 练肩 练胸 练腿 练腹 哑铃 杠铃 综合训练 gym workout weights jianshen'],
  cardio: ['有氧', '运动', '红色', '有氧训练 心肺 心率 燃脂 跳操 开合跳 hiit youyang'],
  mobility: ['拉伸', '运动', '绿松石', '拉伸放松 压腿 柔韧 热身 伸展 stretch stretching lashen'],
  yoga: ['瑜伽', '运动', '粉色', '瑜伽课 普拉提 pilates yujia'],
  'jump-rope': ['跳绳', '运动', '红色', '绳跳 跳跃 skipping tiaosheng'],
  pushup: ['俯卧撑', '运动', '橙色', '伏地挺身 pushups fuwocheng'],
  situp: ['仰卧起坐', '运动', '蓝色', '卷腹 仰卧 situps crunches yangwoqizuo'],
  squat: ['深蹲', '运动', '靛蓝', '蹲起 下蹲 squats shendun'],
  plank: ['平板支撑', '运动', '琥珀', '平板 核心训练 pingbanzhicheng'],
  'high-knees': ['高抬腿', '运动', '粉色', '提膝 抬腿 gaotaitui'],
  hiking: ['登山', '运动', '黄绿', '爬山 徒步 登高 爬楼 hike climb dengshan'],
  basketball: ['篮球', '运动', '橙色', '打球 投篮 篮球赛 lanqiu'],
  football: ['足球', '运动', '绿色', '踢球 soccer zuqiu'],
  badminton: ['羽毛球', '运动', '青色', '羽球 yumaoqiu'],

  water: ['喝水', '健康', '蓝色', '饮水 补水 杯水 喝够 白开水 drink hydration heshui'],
  sleep: ['睡眠', '健康', '靛蓝', '睡觉 早点睡 早睡 入睡 午睡 熬夜 上床 睡足 bedtime sleeping shuimian zaoshui'],
  sun: ['早起', '健康', '琥珀', '起床 晨起 早晨 日出 晒太阳 wake wakeup morning zaoqi'],
  mindful: ['冥想', '健康', '绿松石', '正念 静坐 呼吸 禅修 打坐 meditation meditate mingxiang'],
  food: ['饮食', '健康', '橙色', '吃饭 早餐 午餐 晚餐 早饭 午饭 晚饭 控糖 戒糖 减脂 营养 蔬菜 diet meal breakfast yinshi'],
  fruit: ['水果', '健康', '红色', '苹果 香蕉 吃水果 apple shuiguo'],
  medicine: ['服药', '健康', '粉色', '吃药 用药 维生素 补剂 药片 药物 pill meds vitamin fuyao chiyao'],
  weight: ['体重', '健康', '紫色', '称重 上秤 减肥 体脂 称体重 scale tizhong'],
  teeth: ['刷牙', '健康', '青色', '牙线 口腔 护牙 洗牙 brush toothbrush shuaya'],
  eyes: ['护眼', '健康', '绿色', '远眺 眼睛 眼操 眼保健操 滴眼药 视力 eye huyan'],
  skincare: ['护肤', '健康', '粉色', '洗脸 防晒 面膜 保养 护理 hufu'],
  rest: ['晚安', '健康', '靛蓝', '夜间 晚间 月亮 night moon wanan'],

  read: ['阅读', '学习', '靛蓝', '读书 看书 晨读 读完 朗读 读报 书籍 reading book yuedu dushu'],
  language: ['外语', '学习', '绿松石', '语言 单词 背单词 英语 日语 韩语 法语 德语 口语 词汇 听力 雅思 英文 多邻国 vocab english words waiyu danci yingyu'],
  focus: ['专注', '学习', '红色', '番茄 番茄钟 计时 深度工作 集中注意力 pomodoro timer zhuanzhu'],
  journal: ['日记', '学习', '琥珀', '写日记 写作 随笔 笔记 手账 复盘 感恩 练字 书法 diary write writing riji xiezuo'],
  code: ['编程', '学习', '蓝色', '写代码 代码 开发 刷算法 编码 coding programming leetcode biancheng'],
  study: ['学习', '学习', '紫色', '复习 预习 备考 刷题 考研 写作业 作业 课程 上课 自习 背诵 learn studying xuexi'],
  work: ['工作', '学习', '青色', '上班 办公 打工 事业 office gongzuo'],
  plan: ['计划', '学习', '绿色', '清单 待办 规划 安排 日程 任务 todo list jihua'],
  idea: ['灵感', '学习', '黄色', '创意 思考 脑力 想法 thinking linggan'],
  science: ['实验', '学习', '绿松石', '研究 科研 科学 化学 lab shiyan'],
  finance: ['记账', '学习', '橙色', '记帐 理财 存钱 开销 开支 花销 账单 支出 储蓄 预算 money budget jizhang'],
  presentation: ['演讲', '学习', '粉色', '汇报 演示 分享 口才 ppt speech yanjiang'],

  break: ['休息', '生活', '琥珀', '咖啡 下午茶 喝茶 茶歇 休闲 coffee tea xiuxi'],
  home: ['居家', '生活', '橙色', '家庭 回家 搬家 jujia'],
  clean: ['清洁', '生活', '青色', '家务 打扫 整理 扫地 拖地 收纳 清理 断舍离 洗碗 cleaning tidy qingjie'],
  plant: ['植物', '生活', '绿色', '浇水 浇花 养花 园艺 种植 绿植 garden zhiwu'],
  pet: ['宠物', '生活', '琥珀', '遛狗 遛犬 喂猫 喂狗 猫咪 铲屎 狗狗 cat dog chongwu'],
  cook: ['烹饪', '生活', '红色', '做饭 下厨 做菜 备餐 烘焙 cooking bake pengren zuofan'],
  family: ['家人', '生活', '粉色', '陪伴 父母 亲子 孩子 宝宝 陪娃 爱人 感情 爱心 关爱 love jiaren'],
  friends: ['社交', '生活', '紫色', '朋友 聚会 沟通 联系 聊天 电话 social shejiao'],
  phone: ['少看手机', '生活', '靛蓝', '手机 屏幕 限时 戒网 断网 离线 短视频 screen detox shouji'],
  relax: ['放松', '生活', '蓝色', '泡澡 洗澡 泡脚 沐浴 bath fangsong'],
  commute: ['通勤', '生活', '绿松石', '地铁 公交 出行 坐车 metro bus tongqin'],
  laundry: ['洗衣', '生活', '青色', '衣服 晾衣 穿搭 洗衣服 衣物 xiyi'],

  music: ['音乐', '兴趣', '紫色', '听歌 听音乐 乐器 练琴 乐理 song yinyue'],
  paint: ['绘画', '兴趣', '粉色', '画画 画图 速写 素描 插画 美术 设计 draw drawing art huihua'],
  photo: ['摄影', '兴趣', '蓝色', '拍照 拍摄 照片 相机 修图 camera photography sheying'],
  piano: ['钢琴', '兴趣', '靛蓝', '弹琴 弹钢琴 键盘 gangqin'],
  guitar: ['吉他', '兴趣', '琥珀', '弹吉他 吉它 尤克里里 jita'],
  sing: ['唱歌', '兴趣', '红色', '声乐 练声 录音 朗诵 麦克风 singing changge'],
  headset: ['播客', '兴趣', '绿松石', '耳机 听书 音频 有声书 podcast boke'],
  film: ['电影', '兴趣', '紫色', '观影 看剧 追剧 视频 剪辑 movie video dianying'],
  travel: ['旅行', '兴趣', '绿色', '旅游 地图 出游 探索 露营 trip lvxing'],
  game: ['游戏', '兴趣', '蓝色', '电玩 桌游 电竞 下棋 gaming youxi'],
  craft: ['手工', '兴趣', '橙色', '剪纸 编织 手作 拼图 模型 diy shougong'],
  star: ['心愿', '兴趣', '黄色', '愿望 星星 收藏 奖励 挑战 喜欢 wish xinyuan'],
} satisfies Record<GlyphKey, IconInfo>

function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/[\s_-]+/g, '')
}

const genericTerms = new Set(['运动', '训练', '学习', '放松'])

const icons = (Object.keys(catalog) as GlyphKey[]).map(key => {
  const [label, category, tone, keywords] = catalog[key]
  const terms = [label, key, ...keywords.split(' ')].map(normalize)
  return { key, label, category, color: habitPalette[tone].value, terms }
})

const byKey = new Map<string, typeof icons[number]>(icons.map(item => [item.key, item]))

export function getIcon(key: string) {
  return byKey.get(key)
}

function matchName(name: string): GlyphKey | undefined {
  const text = normalize(name)
  if (!text) return

  // Match whole words and pairs such as "jump rope", avoiding "run" inside "brunch".
  const tokens = name.normalize('NFKC').toLowerCase().match(/[a-z]+/g) ?? []
  const words = new Set(tokens)
  for (let i = 1; i < tokens.length; i++) words.add(tokens[i - 1] + tokens[i])
  let result: GlyphKey | undefined
  let best = 0
  for (const item of icons) {
    if (item.category === '常用') continue
    for (const term of item.terms) {
      const score = genericTerms.has(term) ? 1 : term.length
      if (score <= best) continue
      const matches = /^[a-z]/.test(term) ? words.has(term) || text === term : text.includes(term)
      if (matches) {
        result = item.key
        best = score
      }
    }
  }
  return result
}

export function suggestIcon(name: string, combo: boolean): GlyphKey {
  return matchName(name) ?? (combo ? 'combo' : 'target')
}

const popular: GlyphKey[] = [
  'run', 'read', 'water', 'sleep', 'sun', 'training', 'walk', 'mindful', 'journal', 'focus', 'music',
]

export function pickerKeys(category: IconCategory, query: string, combo: boolean, current: string, original?: string) {
  const term = normalize(query)
  if (term) {
    const prefixOnly = /^[a-z]{1,2}$/.test(term)
    const matches = icons.filter(item => (combo || item.key !== 'combo') &&
      (item.category.includes(term) || item.terms.some(word => prefixOnly ? word.startsWith(term) : word.includes(term))))
    if (matches.length) return matches.map(item => item.key)
    const suggestion = matchName(query)
    return suggestion ? [suggestion] : []
  }
  if (category !== '常用') return icons.filter(item => item.category === category).map(item => item.key)

  const keys: string[] = combo ? ['combo', 'target', ...popular.slice(0, -1)] : ['target', ...popular]
  // Reserve space for both selections without moving other tiles under the pointer.
  const pinned = [original, current]
  for (const key of pinned) {
    if (!key || keys.includes(key)) continue
    const last = keys.length - 1
    keys[pinned.includes(keys[last]) ? last - 1 : last] = key
  }
  return keys
}
