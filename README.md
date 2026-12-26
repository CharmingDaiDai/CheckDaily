# 打卡 · 习惯追踪

个人习惯打卡追踪 PWA 应用，支持每日打卡、数据统计与可视化。

## 技术栈

| 层次 | 技术 |
|------|------|
| 框架 | React 19 + TypeScript |
| 构建 | Vite 6 |
| 路由 | TanStack Router（文件路由） |
| 数据请求 | TanStack Query v5 |
| 状态管理 | Zustand |
| 样式 | Tailwind CSS v4 |
| UI 组件 | Radix UI + shadcn/ui |
| 图表 | Recharts + Nivo Calendar |
| 后端 / 数据库 | Supabase（PostgreSQL + Auth + RLS） |
| PWA | vite-plugin-pwa（Workbox） |

## 功能

- **今日打卡** — 首页展示当日所有习惯，一键打卡并实时更新进度条
- **首页设置** — 在今日清单右上角调整排序、分组、紧凑视图、默认折叠和卡片显示。自定义排序支持拖动和上下箭头，设置按账号保存在当前浏览器
- **近 7 天趋势** — 点击柱状图查看当天记录，可修改备注或删除记录
- **项目管理** — 管理习惯和快捷组合，按名称推荐图标，也可分类浏览、搜索并单独选色，兼容旧版 Emoji
- **趋势明细** — 查看今日、本周、近 30 天、全年趋势及各习惯的年度热力图
- **月报与成就** — 在统计页切换月份，查看打卡日历、上月同期对比、星期分布、习惯排行和累计成就。可导出不含备注的纯文本月报
- **外观** — 在「我的」里选择跟随系统、浅色或深色。主题保存在当前浏览器
- **备份恢复** — JSON 备份包含习惯、组合、打卡记录及已保存的首页设置。恢复前可预览，保留已有数据和本机设置。文件包含备注，请妥善保管
- **用户认证** — Supabase Auth 邮箱登录，Row Level Security 确保数据隔离
- **PWA 支持** — 可安装到桌面/手机主屏，离线可访问缓存资源

## 统计口径

月报按设备本地日期计算。同一天多次打卡分别计次，活跃天数只计一天。月度总数涵盖所选月截至当天的全部记录，包含已归档习惯。与上月比较时，两个自然月只取相同天数。例如 3 月 31 日查看月报时，3 月合计覆盖 31 天，与 2 月同期对比只取前 28 天或 29 天。

累计成就统计截至今天的全部记录，不随查看月份改变。补卡、撤销、删除和恢复记录都会更新成就。导出的纯文本月报含习惯名称和统计结果，不含账号、备注和单条记录。

## 快速开始

### 1. 克隆并安装依赖

```bash
git clone <repo-url>
cd daka-app
npm install
```

### 2. 配置 Supabase

在 [Supabase](https://supabase.com) 控制台创建项目，然后在项目根目录创建 `.env.local`：

```env
VITE_SUPABASE_URL=https://<your-project-id>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>
```

### 3. 初始化数据库

在 Supabase 控制台 → **SQL Editor** 中执行 [`supabase-schema.sql`](supabase-schema.sql)，该脚本会创建：

- `habits` 表 — 存储习惯项目
- `check_ins` 表 — 存储每次打卡记录
- `habit_combos` 表 — 存储运动组合（多个习惯一键打卡）
- Row Level Security 策略 — 用户只能访问自己的数据

> 脚本可以重复执行：建表用 `IF NOT EXISTS`，策略前会先 `DROP POLICY IF EXISTS`。

### 4. 启动开发服务器

```bash
npm run dev
```

## 可用命令

```bash
npm run dev      # 启动本地开发服务器（HMR）
npm run build    # 类型检查 + 生产构建
npm run preview  # 预览生产构建产物
npm run lint     # ESLint 代码检查
npm test         # 核心逻辑测试，支持直接加载 TypeScript 的 Node 可独立运行
```

测试范围和待联调事项见[版本与验证记录](docs/roadmap.md)。

## 项目结构

```
src/
├── routes/          # 文件路由（TanStack Router 自动生成路由树）
│   ├── index.tsx    # 今日打卡首页
│   ├── habits.tsx   # 习惯项目管理
│   ├── stats/       # 统计分析页
│   ├── profile.tsx  # 用户设置
│   └── login.tsx    # 登录页
├── components/
│   ├── habits/      # 习惯卡片、表单组件
│   ├── charts/      # 柱状图、折线图、日历热力图
│   ├── layout/      # 底部导航栏等布局组件
│   └── ui/          # 基础 UI 组件（Button、Dialog 等）
├── hooks/           # useHabits、useCheckIns、useAuth
├── store/           # Zustand 状态（authStore）
├── lib/             # 工具函数、Supabase 客户端
└── types/           # TypeScript 类型定义
```

## 数据库设计

```sql
habits       (id, user_id, name, color, icon, archived, created_at)
check_ins    (id, habit_id, user_id, checked_at, note, created_at)
habit_combos (id, user_id, name, color, icon, habit_ids[], created_at)
```

三张表均启用 RLS，所有读写操作严格限制为当前认证用户。

> `update-combos.sql` 是早期单独升级组合功能时用的脚本，内容已合并进 `supabase-schema.sql`，新环境只需执行后者。
