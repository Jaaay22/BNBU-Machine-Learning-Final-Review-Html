# BNBU DS4023 Machine Learning · Final Review

Interactive single-file review guides for **DS4023 Machine Learning (2026–2027 Fall, BNBU)**, covering **Lecture 2–8 (906 slides, 100% coverage)**.

**Online Portal (this fork):** https://jaaay22.github.io/BNBU-Machine-Learning-Final-Review-Html/

> 本仓库 fork 自 [ZOIL1122/BNBU-Machine-Learning-Final-Review-Html](https://github.com/ZOIL1122/BNBU-Machine-Learning-Final-Review-Html)（原作者在线版：https://zoil1122.github.io/BNBU-Machine-Learning-Final-Review-Html/ ）。内容与交互逻辑沿用原项目，本 fork 仅重做了视觉样式。

## 在线浏览 · Online Access

| 入口 | 链接 |
| :--- | :--- |
| 总览首页 | https://jaaay22.github.io/BNBU-Machine-Learning-Final-Review-Html/ |
| 突击复习版 | https://jaaay22.github.io/BNBU-Machine-Learning-Final-Review-Html/Final_Crash_Review_Ecco2k.html |
| 平时作业复盘版 | https://jaaay22.github.io/BNBU-Machine-Learning-Final-Review-Html/Assignments_Review_Guide.html |

直接用浏览器打开即可，无需安装；讲义页公式依赖 KaTeX CDN，首次加载需要联网。也可以克隆仓库后在本地打开任意 HTML 文件。

## 本 fork 的视觉改版 · Visual Refresh

- 参考 Apple Human Interface Guidelines 重做样式：低饱和酒红主色、暖纸色背景、古铜金辅色，浅色 / 深色模式跟随系统。
- 正文使用衬线体（Songti SC / New York）提升长时间阅读的舒适度，界面控件保持无衬线体。
- 玻璃质感仅用于导航栏、侧边栏和浮动控件，正文卡片保持不透明；系统开启“降低透明度”或“减少动态效果”时自动降级。
- 已统一应用至全部 10 个页面（`index.html`、`Lec2`–`Lec8`、`Assignments_Review_Guide.html`、`Final_Crash_Review_Ecco2k.html`）；其中 `Final_Crash_Review_Ecco2k.html` 默认保持统一酒红主题，并在目录栏保留了 **℮ Ecco2k 彩蛋** 切换按钮（支持 *E* / *PXE* / *Crest* 皮肤）。

## AI 划词在线问答 · AI Study Tutor (BYOK)

- **划词 Quote 即问**：在任意页面（`index.html`、`Lec2`–`Lec8`、作业复盘版、突击复习版）用鼠标划选不懂的概念或公式，上方自动弹出 **Quote · 问 AI** 气泡；点击后打开可拖拽、可缩放的悬浮问答窗，也可通过右下角 **AI 助教** 按钮随时唤起。
- **全课知识库混合检索（BM25）**：自动提取当前选中原文、所在知识点卡片，以及跨 `Lec 2–8` / 作业 / 突击版（共 204 张知识点卡片，`assets/ml-kb.js`）最相关的章节上下文，并在回答下方附上可点击跳转的课件出处徽章。
- **直觉先行 + 必带实例**：默认系统提示词按「一句话说人话 → 举个具体例子 → 紧扣课件与易错点 → 延伸一小步」结构作答，支持流式输出与 KaTeX 数学公式渲染，可在设置中查看或微调人设。
- **主流第三方 AI 接入与隐私保护**：内置 OpenAI、Anthropic Claude（浏览器直连）、Google Gemini、DeepSeek、OpenRouter、硅基流动、通义千问、Kimi、智谱 GLM 及自定义 OpenAI 兼容接口预设，支持一键测试连通性；采用纯前端直连架构（BYOK），你的 API Key 与对话历史仅保存在本地浏览器 `localStorage`，不会上传至任何中转服务器。

## 突击复习 & 平时作业专版 · Standalone Editions

| Edition | Guide | Coverage | Highlights |
| :--- | :--- | :--- | :--- |
| **突击复习版 (Final Exam Crash Edition)** | [`Final_Crash_Review_Ecco2k.html`](./Final_Crash_Review_Ecco2k.html) | Lec 1–8 (988 slides) | Standalone syllabus-aligned crash guide (`Choice 30' · Short 15' · Calculation 3-1/3-2/3-3` + bonus topics), interactive Mock Final Exam with instant/closed-book grading & timer, 6 Canvas labs, split-screen slide viewer (`Lec 1–8`), and unified Apple HIG burgundy/parchment styling. |
| **平时作业复盘版 (Assignments 1–5)** | [`Assignments_Review_Guide.html`](./Assignments_Review_Guide.html) | A1–A5 Theory + Core ML Code + Lec 1–8 | Problem-by-problem lecture reproduction & derivations for Assignments 1–5, filtered core ML algorithmic walkthroughs (excluding boilerplate utility tasks), 5 dedicated Canvas labs, and a 3-way split-screen drawer switching instantaneously between original Problem PDFs, redacted Answer PDFs/appendices, and Lecture PPTs. |

## Lectures (Original Series)

| Lecture | Guide | Slides | Labs | Quizzes |
| :--- | :--- | :---: | :---: | :---: |
| **Lec 2** · Statistical Learning | [`Lec2_Statistical_Learning.html`](./Lec2_Statistical_Learning.html) | 118 | 6 | 8 |
| **Lec 3** · Supervised Learning | [`Lec3_Supervised_Learning.html`](./Lec3_Supervised_Learning.html) | 124 | 6 | 8 |
| **Lec 4** · Neural Networks | [`Lec4_Neural_Networks.html`](./Lec4_Neural_Networks.html) | 119 | 6 | 8 |
| **Lec 5** · Deep Learning | [`Lec5_Deep_Learning.html`](./Lec5_Deep_Learning.html) | 182 | 6 | 8 |
| **Lec 6** · Clustering | [`Lec6_Clustering.html`](./Lec6_Clustering.html) | 93 | 5 | 7 |
| **Lec 7** · Density Estimation | [`Lec7_Density_Estimation.html`](./Lec7_Density_Estimation.html) | 104 | 6 | 7 |
| **Lec 8** · Dimensionality Reduction | [`Lec8_Dimensionality_Reduction.html`](./Lec8_Dimensionality_Reduction.html) | 166 | 6 | 8 |

## Highlights
- **Slide-Synced Reading:** Every topic links to its exact source range (`Slide X–Y`) with a built-in split-screen slide viewer for all 906 slides.
- **Hands-On Practice:** 41 interactive Canvas simulations and 54 self-check quizzes across the 7 lectures.
- **Standalone HTML:** Access directly via GitHub Pages or open any file locally in a modern browser.
