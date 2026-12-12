<div align="center">

# 🌱 小芽单词 · Xiaoya Words

**温馨专注的少儿英语打字背词与绘本伴学空间**

[![License: MIT](https://img.shields.io/badge/License-MIT-1B7F6E.svg)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-38BDF8.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5+-3178C6.svg)](https://www.typescriptlang.org/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4.svg)](https://tailwindcss.com/)
[![Local First](https://img.shields.io/badge/Storage-Local_IndexedDB-0F766E.svg)](#本地数据与隐私)

*用键盘敲击节奏结合科学记忆曲线，陪小朋友在温暖绘本画布中轻松记单词。*

</div>

---

## ✨ 亮点特性

### 1. 教材同步分册与按单元自由规划
- 内置 **广州教科版小学英语（新课标 3–6 年级分学期）** 词库，以及 CET-4、IELTS 学术高频词、新概念英语文章等经典语料。
- **四年级上/下册（新教材）** 完整覆盖 **Unit 1–8 + Review 单元**，按课本官方短语表与词汇表逐条核校（含英美音标、释义与例句）。
- 支持**单单元精学**、**自由多选单元**，以及**期中（1–4 单元）**、**后半册（5–8 单元 + Review）**、**全册 · 期末**一键切换。
- 待练队列中用柔和区分色直观标识**单词**与**短语**，练习节奏一目了然。

### 2. 科学记忆曲线与考前冲刺引擎
- **常规 FSRS 记忆曲线**：基于 `ts-fsrs` 动态估算记忆稳定性，按单元范围自然学习，不再被固定「每日 20 词」限制。
- **多单元考前冲刺模式**：
  - **时间脊线间隔压缩**（参考 Cepeda & Pashler 间隔效应研究）：按距考试天数动态压缩复习间隔，确保考前完成最后一次巩固。
  - **考日回忆率推算**：逐词推算考试当天的预计留存率，优先冲刺未学词与薄弱词。
  - **跨单元交错提取**（参考 Rohrer & Taylor 交错练习研究）：多单元联考复习时打散单元顺序，打破位置熟悉错觉。

### 3. 四套绘本水彩场景与五套护眼深色配色
内置四套手绘水彩风格背景，搭配柔光半透磨砂卡片与自适应对比度遮罩，也可随时一键切换纯色简约模式：

| 晨光草地（日光） | 星夜露营（夜读） |
| :---: | :---: |
| <img src="src/assets/images/bg_morning_meadow_1797093395249.jpg" alt="晨光草地" width="420" /> | <img src="src/assets/images/bg_starry_camping_1797093397214.jpg" alt="星夜露营" width="420" /> |
| **暖阳书屋（日光）** | **萤火森林（夜读）** |
| <img src="src/assets/images/bg_sunny_bookhouse_1797093395471.jpg" alt="暖阳书屋" width="420" /> | <img src="src/assets/images/bg_firefly_forest_1797093398202.jpg" alt="萤火森林" width="420" /> |

同时提供 **黑曜石墨 / 暖咖纸墨 / 森林苔墨 / 北欧极夜 / 午夜靛墨** 五套低眩光深色主题，保护夜间用眼。

### 4. 跟打、听写与可选 AI 助学
- 支持 **跟打模式** 与 **听写默写** 一键切换，内置美式/英式朗读、语速调节与柔和机械键盘敲击音效。
- 可选接入 AI 助学（配置 `GEMINI_API_KEY` 后启用），提供联想记忆、词根拆解、例句与句子语法精讲；**未配置 API Key 时，全部背词、发音、词库管理与记忆曲线功能均可离线完整运行。**

---

## ⌨️ 常用快捷键

| 按键 | 功能 |
| :--- | :--- |
| `Tab` | 重新朗读当前单词 / 句子 |
| `Ctrl + H` | 显示或隐藏当前拼写提示 |
| `Alt + A` | 获取 AI 助学解析（可选） |
| `1` / `2` / `3` / `4` | 完成后按记忆熟练度评分（忘记 / 困难 / 良好 / 简单） |
| `Enter` / `Space` | 完成后直接采纳推荐评分并进入下一个 |

---

## 🚀 快速开始与家庭内网部署

### 环境要求
- [Node.js](https://nodejs.org/) **20.x** 或更高版本

### 1. 克隆并安装依赖

```bash
git clone https://github.com/<你的用户名>/<仓库名>.git
cd <仓库名>
npm install
```

### 2. 可选环境变量配置

如果不需要 AI 助学功能，**直接跳过此步即可**。若需开启 AI 助学，请复制 `.env.example` 为 `.env` 并填入密钥：

```bash
cp .env.example .env
# 编辑 .env，设置 GEMINI_API_KEY="你的密钥"
```

### 3. 本地开发运行

```bash
npm run dev
```

打开浏览器访问 `http://localhost:3000`。

### 4. 家庭内网生产部署（电脑 / NAS / 树莓派）

先打包前端静态资源，再以生产模式启动服务（默认监听 `0.0.0.0:3000`）：

```bash
npm run build

# macOS / Linux
NODE_ENV=production npx tsx server.ts

# Windows PowerShell
$env:NODE_ENV="production"; npx tsx server.ts
```

启动后，同一局域网下的电脑、iPad 或手机浏览器访问 `http://<主机内网IP>:3000`（例如 `http://192.168.1.100:3000`）即可直接使用。

---

## 🗂️ 项目结构

```text
├── public/
│   ├── dicts/
│   │   ├── word/          # 内置分级单词与短语词库（含广州教科版 3–6 年级分册）
│   │   └── article/       # 内置英文精读文章
│   └── sound/             # 键盘与反馈音效采样
├── src/
│   ├── assets/images/     # 四套绘本水彩场景背景插画
│   ├── components/        # 顶部导航、单词练习、文章跟打、词库管理、偏好设置
│   ├── data/              # 词库目录配置与主题/场景定义
│   ├── lib/               # FSRS 与考前冲刺调度引擎、本地存储、语音与音效
│   └── types/             # TypeScript 类型定义
├── server.ts              # Express 服务端（托管前端与可选 AI 代理接口）
├── LICENSE                # MIT 开源协议
└── README.md
```

---

## 🔒 本地数据与隐私

所有学习进度、FSRS 记忆记录、自定义词书与偏好设置均保存在当前浏览器的 **IndexedDB 与 LocalStorage** 中，无需注册账号；您可以在「偏好设置」中随时一键导出或恢复 JSON 备份，方便在不同设备间迁移孩子的学习记录。

---

## 📄 开源协议

本项目基于 [MIT License](LICENSE) 开源，欢迎自用、二次定制与分享给更多小朋友和家长。
