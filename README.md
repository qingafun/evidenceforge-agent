# EvidenceForge · 研究 Agent 工作台

[![CI](https://github.com/qingafun/evidenceforge-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/qingafun/evidenceforge-agent/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/Python-3.11%20%7C%203.12-3776AB)
![License](https://img.shields.io/badge/License-MIT-green)

**在本地审阅研究计划，沿着报告里的引用回到原文。**

EvidenceForge 把研究计划、工具调用、证据和报告保存在同一项任务里。你可以在检索前批准或拒绝计划，在报告生成后逐条复核引用，最后导出 Markdown。

[快速启动](#快速启动) · [接入真实模型](#接入真实模型) · [检索评测](#检索评测结果) · [架构说明](docs/ARCHITECTURE.md)

<picture>
  <source media="(max-width: 600px)" srcset="docs/assets/mobile.png">
  <img src="docs/assets/workspace.png" alt="研究工作台中，一项关于 RAG 引用溯源的任务已完成从任务规划到质量审查的六个步骤">
</picture>

## 从问题到原文

试着问 **「如何追溯 RAG 回答中的引用？」**。以下截图来自同一次离线演示。无需 API Key，工作台按规则检索和摘录内置的 Agent 技术笔记，不调用模型或搜索互联网。

<details>
<summary><strong>检索前 · 审批研究计划</strong></summary>

勾选「执行前人工审批」后，任务会停在审批面板。你可以查看研究目标、检索问题和执行策略，再决定是否继续。离线演示按固定计划执行。

![审批面板展示研究目标、检索问题、执行策略及批准和拒绝按钮](docs/assets/approval.png)

</details>

<details>
<summary><strong>报告生成后 · 点击引用，核对原文</strong></summary>

点击报告中的引用编号，工作台会定位到证据卡片。示例中的原文来自 `demo:03-rag-evidence.md`，提到了文档 ID、分块 ID 和字符偏移。卡片标明「规则已检查」「待语义审阅」，你可以展开「添加人工审阅」记录判断和理由。

![RAG 证据卡片展示引用原文、来源文件、规则检查状态和人工审阅入口](docs/assets/evidence.png)

</details>

接入兼容模型后，Researcher 可以自主选择工具、生成检索参数并决定何时结束。研究其他主题时，可导入自己的资料或配置网页搜索。模型调用路径的 HTTP Mock 测试与实测范围见[验证记录](docs/VALIDATION.md)。

## 已实现能力

| 能力 | 实际实现 |
|---|---|
| Agent 编排 | LangGraph Planner / Researcher / Analyst / Critic 角色节点、条件路由与一次有界修订 |
| 自主工具使用 | 真实模型模式的 native function calling 循环；由模型选工具与参数；总步数上限 |
| RAG | Markdown/TXT 导入、原文分块、重叠上下文、字符偏移、稳定证据 ID |
| 混合检索 | BM25 + 字符 n-gram TF-IDF 余弦 + RRF；支持词法基线对比 |
| 工具 | 知识检索、来源读取、受限 AST 计算器、偏好检索；可选 Tavily 网页搜索 |
| 人工审批 | 计划审阅、反馈、批准/拒绝；LangGraph interrupt + SQLite，重启后继续 |
| 状态与记忆 | 持久任务状态、节点检查点、可查看/删除的偏好；可选记住研究主题 |
| 历史管理 | 逐条删除已停止的研究，清理报告、证据审阅、执行轨迹与恢复检查点；保留知识库与长期记忆 |
| 可靠性 | 参数 schema、限次重试、超时、Token 预算预留、输出截断检测、取消、失败恢复 |
| 可观测性 | SSE 实时事件、工具输入输出、耗时、调用次数、真实/估算 Token 用量 |
| 答案验收 | 按问题选格式、过滤无关证据、区分未核验与证据不足；引用与完整性必须通过，失败保留草稿 |
| 证据审阅 | 模型逐条判断引用支持关系，保存理由与时间；支持人工复核、版本校验及审阅记录导出；离线模式明确标识规则检查 |
| MCP | 官方 Python SDK stdio server：3 个只读工具 + 1 个资源；显式声明只读、非破坏性、幂等和封闭访问范围；真实协议握手测试 |
| 产品界面 | 中文响应式工作台、知识库/记忆 CRUD、报告 Markdown 导出、评测页面、离线 API 文档 |
| 交付 | 精确依赖版本、启动脚本、Docker 配置、自动化测试与跨平台 CI |

**边界明确**：角色使用同一模型服务，不是分布式多智能体；稀疏 TF-IDF 不是神经语义 embedding；引用可解析不代表事实正确。项目聚焦 Agent 应用工程，不涉及训练、微调或强化学习。

## 如何得到切题的答案

报告格式随问题变化：对应关系优先给对照表，比较问题给比较维度，操作问题给步骤，说明问题直接解释。对已有相关资料但尚未独立核验的内容，先回答并标注“待核验”；只有证据确实不足时，才说明无法覆盖的部分和补充资料的办法。用户填写的来源名称本身不构成官方认证。

检索命中后还会筛选主题相关性。最终验收检查引用、格式与答案完整性；输出截断触发预算内的一次扩大额度重试，漏答或无关材料触发一次修订。持续截断直接报错；验收仍未通过的报告保留为草稿，任务显示“验收未通过”。验收通过说明这些检查已通过，不保证每条事实都正确。

模型驱动研究会在写作后逐条审阅证据，显示“Agent 已审阅”及具体判断；用户可在证据卡片中追加人工复核。已审阅表示检查过资料与报告的支持关系，独立事实核验仍单独标注。历史报告、离线规则检查和人工反馈如何处理，见 [证据审阅说明](docs/EVIDENCE_REVIEW.md)。

## 快速启动

**Windows 桌面版**：可将当前源码打包为 `EvidenceForge.exe`，界面沿用网页版，并提供模型 API Key、URL、模型名和联网搜索密钥设置。执行 `powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1`；完整步骤、数据位置与 WebView2 要求见 [桌面版说明](docs/DESKTOP.md)。成品包含 Python，使用者无需安装开发环境。

需要 **Python 3.11 或 3.12**，推荐 3.12。默认不需要 Node.js、Docker、GPU、API Key 或模型下载。

```bash
git clone https://github.com/qingafun/evidenceforge-agent.git
cd evidenceforge-agent
python -m venv .venv
```

Windows PowerShell：

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements-lock.txt
.\.venv\Scripts\python.exe -m pip install --no-deps -e .
.\.venv\Scripts\python.exe -m evidenceforge.cli serve
```

macOS / Linux：

```bash
.venv/bin/python -m pip install -r requirements-lock.txt
.venv/bin/python -m pip install --no-deps -e .
.venv/bin/python -m evidenceforge.cli serve
```

打开 [本地工作台](http://127.0.0.1:8000) 或 [API 文档](http://127.0.0.1:8000/docs)。选择示例问题、开始研究、批准计划，即可查看证据、轨迹和报告。数据保存在 `data/`，默认只监听本机。

删除历史：点击“最近研究”每条记录旁的垃圾桶，确认后永久删除该研究。正在运行或等待审批的任务需先打开并停止；后台请求尚未结束时稍后重试。删除当前研究会清空其结果视图，已另行编辑的问题草稿会保留；删除其他记录不切换当前研究。知识库文档、长期记忆和已下载到外部的报告不会随之删除。

也可使用 `scripts/start.ps1` 或 `sh scripts/start.sh` 完成安装与启动。Docker 路线见 [环境配置](docs/ENVIRONMENT.md)。本次本地 Docker daemon 未运行，容器配置尚未实测。

## 接入真实模型

复制 `.env.example` 为 `.env`，填入：

```dotenv
EF_API_KEY=你的密钥
EF_BASE_URL=https://服务商的兼容接口/v1
EF_MODEL=支持工具调用与JSON输出的模型名
```

重启服务，在页面切换到“模型驱动”。兼容接口必须支持 `/chat/completions`、function tools 与 JSON object response format。可选 `EF_TAVILY_API_KEY` 启用网页搜索；未配置时仅检索本地资料。密钥获取和验证步骤见 [环境配置](docs/ENVIRONMENT.md)。也可通过兼容接口连接已安装的本地模型。

密钥仅在后端读取；`.env` 和本地数据已加入 `.gitignore`。研究输入、相关资料和记忆会发给你选择的模型服务。配置详情、预算口径、MCP 接入、常见报错见 [ENVIRONMENT.md](docs/ENVIRONMENT.md)。

## 可复现验证

安装并激活虚拟环境后：

```bash
evidenceforge doctor
evidenceforge demo --output data/demo-report.md
evidenceforge evaluate --output data/evaluation.json
pytest -q
ruff check evidenceforge tests evals
```

无需激活环境时，用虚拟环境 Python 执行 `-m evidenceforge.cli` / `-m pytest`。浏览器验收脚本在 `scripts/browser-smoke.cjs`，可选安装 Playwright 后运行；支持通过 `EF_BROWSER_CHANNEL=msedge` 使用已安装的 Edge。

已完成的本地验证：离线完整流程、人工审批与拒绝、重启恢复、模型错误恢复、工具参数边界、取消、持久化、SSE 重连、真实 MCP stdio 调用、浏览器报告导出与资料/记忆管理。模型代码的 HTTP Mock 验证与真实模型质量评估严格区分。具体记录见 [VALIDATION.md](docs/VALIDATION.md)。

### 检索评测结果

固定 **10 篇原创演示笔记、20 个手工标注查询**；以文档去重后的前 5 条结果计算指标：

| 方法 | Recall@5 | MRR@5 |
|---|---:|---:|
| BM25 | 0.950 | 0.925 |
| BM25 + 字符 TF-IDF + RRF | 0.950 | 0.925 |

本次没有测出总体提升。保留了英文语义转述未召回中文安全笔记的失败用例，反映稀疏词法方法的局限。此小型自建 fixture 用于回归与方法比较，**不代表通用检索成绩或回答正确率**。

- [标注集](evals/retrieval.json) · [完整结果与每题召回列表](reports/retrieval-evaluation.json) · [离线示例报告](reports/demo-report.md)
- 后续可以加入神经 embedding / reranker，但应先扩展独立测试集，再报告实际收益。

下图展示前 6 个查询。最后一项 `untrusted_instruction` 询问如何处理文档中的恶意指令，两种检索方法都没能在前 5 条结果中找到目标笔记。

![评测中心展示 20 个查询的汇总和前 6 项明细，两种方法的 Recall@5 均为 95%](docs/assets/evaluation.png)

## 项目结构

```text
evidenceforge/
  api.py             # HTTP、SSE、生命周期与输入边界
  workflow.py        # LangGraph + 局部自主工具循环
  quality.py         # 问题格式、证据相关性与答案完整性
  providers.py       # 兼容模型接口、重试与预算
  tools.py           # Schema 工具注册表与安全计算
  knowledge.py       # 文档、原文分块、混合检索
  store.py           # 持久任务、事件与偏好记忆
  mcp_server.py      # 标准 MCP stdio 工具与资源
  evaluation.py      # 可复现离线检索评测
  corpus/            # 原创演示语料，附参考来源
  static/            # 无构建依赖的中文前端
evals/               # 固定标注集
tests/               # 单元与集成测试
reports/             # 实际评测与示例报告
docs/                # 架构、环境与验证说明
```

## 使用与扩展

1. 按 [环境配置](docs/ENVIRONMENT.md) 启动服务并运行示例研究。
2. 阅读 [架构与工程取舍](docs/ARCHITECTURE.md)，了解工具循环、检查点、记忆和权限边界。
3. 导入与研究问题相关的资料，配置模型，记录模型、日期、样本数、成本与失败样例。
4. 使用独立样本评估改进效果，并保留基线和完整评测结果。

本项目在 AI 编程助手协助下构建。模拟测试和真实模型评估分别记录，验证范围见 [VALIDATION.md](docs/VALIDATION.md)。MIT License。
