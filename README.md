# After_sales_Pilot · 电商售后客服助手

## 1. 项目简介

After_sales_Pilot 面向电商售后咨询。消费者一句“定制马克杯过了 7 天，但有质量问题还能退吗？”同时涉及商品类型、退货时限和质量问题，单条 FAQ 很难覆盖。项目用 Python 和 LangGraph 编排检索增强生成（RAG）与工具调用：政策问题查条款、缺少依据时补查，订单和物流问题查业务记录，生成后核对事实，减少重复人工核查和无依据的承诺。可以先体验[消费者端 Demo](https://gloria-awesome.github.io/Customer_service_agent/demo/index.html?v=d3d3cf6) 和[商家工作台 Demo](https://gloria-awesome.github.io/Customer_service_agent/demo/index.html#dashboard)。两个页面共享浏览器内的演示数据；在线模型和真实订单接口属于后端链路。

C端页面demo：
<img width="1106" height="571" alt="image" src="https://github.com/user-attachments/assets/3127cfdf-3dfd-4092-b84b-df6d0d1d8227" />
B端页面demo：
<img width="1105" height="572" alt="image" src="https://github.com/user-attachments/assets/d9554813-90f8-4605-a070-efcfb0aa3af1" />
<img width="1103" height="563" alt="image" src="https://github.com/user-attachments/assets/ba120824-7e8b-4493-9e41-b75f7be7163b" />
<img width="1110" height="568" alt="image" src="https://github.com/user-attachments/assets/de9a5655-eec1-4200-8cd0-7a83093b5d2f" />




## 2. 核心特性与亮点

- 🧭 **复杂度路由五路分流**。直接回答、单轮检索、多轮检索、工具调用、拒答分别对应五种处理策略。问候直接回复，跳过检索；越权请求由入口护栏直接拒答。
- 🔎 **混合召回与精排**。BM25 按关键词召回，稠密向量按语义召回。RRF 融合两路排名，再由 Cross-Encoder 对用户原问题与候选片段逐对打分，选出供回答引用的证据。
- 🔁 **Self-RAG 跨条款多跳查询**。针对多条件问题，每一跳先检索，再评估哪些条件仍缺依据，按缺口改写查询并补检。例如先查一般退货期限，再补查定制商品的质量问题例外。最多 3 跳，证据充分即可提前结束。
- 🧾 **忠实度检查与自纠错**。对照检索证据和工具结果检查回答中的事实。发现无依据的说法后，按检查意见改写一次并复查；若仍未通过，则尝试从现有证据组织备用回答，再次核查。
- 💬 **双端演示**。消费者端支持追问、查看政策来源和搜索历史；商家端支持查看会话趋势、上传与更新知识文档、筛选和导出对话记录。两端共享当前浏览器中的演示数据。

## 3. 实现思路

以定制马克杯为例：请求经护栏和意图识别后，若路由选中多轮检索，系统先查退货规则，再判断是否覆盖“定制、已过 7 天、存在质量问题”三个条件。生成回答后，检查器核对适用条件、举证时限等说法；证据只能支持“可申请”时，回复不能承诺“退款已批准”。下图沿用 [PRD](PRD.md) 的完整在线流程。

```mermaid
flowchart TD
    Start([开始：收到用户消息]) --> Guard
    subgraph S1["① 护栏"]
        Guard["执行输入安全检查"] --> Blocked{"护栏是否拦截？"}
    end
    subgraph S2["② 意图识别"]
        Intent["在线 LLM 识别用户意图"] --> Overlay["按启用的业务规则复核意图"]
    end
    subgraph S3["③ 复杂度路由"]
        Route["结合用户原话、意图和规则选择策略"] --> Strategy{"采用哪条路线？"}
    end
    Blocked -->|拦截| Refuse["生成拒绝回复"]
    Blocked -->|放行| Intent
    Overlay --> Route
    Strategy -->|REFUSE 拒绝| Refuse
    Strategy -->|DIRECT 直接回答| Generate
    Strategy -->|SINGLE 普通检索| Single
    Strategy -->|MULTI 多轮检索| Multi
    Strategy -->|AGENT 调用工具| Plan
    subgraph S4["④ 检索或调用工具"]
        Single["改写问题，依次检索原话和可用改写"] --> Rank["按片段去重并重排"]
        Multi["改写搜索语句，执行本轮检索"] --> Accumulate["本轮去重、重排，累计资料"]
        Accumulate --> Enough{"证据够用或已到轮次上限？"}
        Enough -->|否| Gap["将缺失的信息交给改写器"]
        Gap --> Multi
        Plan["制定任务计划"] --> Tools["执行工具，取得业务结果"]
    end
    Rank --> Generate
    Enough -->|是| Generate
    Tools --> Generate
    subgraph S5["⑤ 生成"]
        Generate["根据用户问题及已有资料或工具结果生成回答"]
    end
    subgraph S6["⑥ 忠实度检查与修正"]
        Skip{"直接回答、已拒绝、<br/>有待处理动作或缺订单号？"}
        Skip -->|是| Keep["保留当前回复"]
        Skip -->|否| Empty{"本轮走检索路线且文档为空？"}
        Empty -->|是| Insufficient["提示资料不足，清空引用并标记拒绝"]
        Empty -->|否| Judge["在线 LLM 对照文档和工具结果检查回答"]
        Judge --> Verdict{"首次检查结论？"}
        Verdict -->|有依据| Keep
        Verdict -->|检查器不可用| Backup["采用备用回复及对应引用"]
        Verdict -->|缺少依据| Rewrite["根据检查意见和证据改写一次"]
        Rewrite --> Recheck{"改写成功且复查通过？"}
        Recheck -->|是| Accept["采用修正后的回答"]
        Recheck -->|否| Extract["从现有证据组织备用回答"]
        Extract --> LastCheck{"备用回答复查通过？"}
        LastCheck -->|是| Accept
        LastCheck -->|否| Insufficient
    end
    Generate --> Skip
    Refuse --> Memory["处理本轮对话记忆"]
    Keep --> Memory
    Backup --> Memory
    Accept --> Memory
    Insufficient --> Memory
    Memory --> Finish([结束：本轮处理完成])
```

源码阅读顺序：[流程编排](APP/Agents/graph.py) → [检索节点](APP/Agents/Nodes/retrieval.py) → [多轮检索与证据评估](APP/Retrieval/self_rag.py) → [回答检查与修正](APP/Agents/Nodes/faithfulness.py)。

## 4. 快速开始

**环境和安装**：准备现代浏览器，以及 Python 3.8 或更高版本。下载或克隆项目后，在包含 `PRD.md` 和 `demo/` 的根目录打开终端。静态 Demo 只使用 Python 标准库提供本地 HTTP 服务，无需安装第三方包或配置模型密钥。

**Windows（PowerShell）**

```powershell
python --version
python -m http.server 8000 --bind 127.0.0.1 --directory demo
```

**macOS / Linux**

```bash
python3 --version
python3 -m http.server 8000 --bind 127.0.0.1 --directory demo
```

保持终端运行，打开[消费者端](http://127.0.0.1:8000/index.html) 或[商家工作台](http://127.0.0.1:8000/merchant.html)。Demo 默认展示定制马克杯的售后对话；点击回答下方的来源，可以查看依据。

**验证双端联动**：在消费者端新建对话，发送“订单 ORD10002 的物流到哪了？”。收到演示配送状态后，点击侧栏底部的「切换演示端」，进入「对话记录」，搜索 `ORD10002` 并打开刚刚创建的会话。刷新后应仍可看到这次问答。结束体验时，在终端按 **Ctrl+C** 停止服务。

## 5. 项目结构

| 路径 | 职责 |
|---|---|
| [demo/](demo/) | 可独立运行的静态前端。`index.html` 和 `merchant.html` 是两个入口，`data.js` 定义样例数据与本地答复规则。 |
| [APP/Agents/](APP/Agents/) | Python Agent 状态、流程编排，以及意图、路由、检索、工具执行、回答生成和记忆处理节点。 |
| [APP/Retrieval/](APP/Retrieval/) | 文档切分、BM25 与向量检索、融合、重排、查询改写和 Self-RAG 循环。 |
| [APP/Tools/](APP/Tools/) | 订单、物流、商品、售后等工具定义，以及注册与权限控制。 |
| [APP/Prompts/](APP/Prompts/) · [APP/Guardrails/](APP/Guardrails/) | 各阶段的提示词模板、输入边界与回答依据检查。 |
| [APP/Services/](APP/Services/) · [APP/Schemas/](APP/Schemas/) | 会话服务、组件组装和数据结构。 |
| [After_sales_policy/](After_sales_policy/) | 售后知识资料，包含退换货、物流、保修等条款。 |
| [Tests/](Tests/) · [PRD.md](PRD.md) | 单元、集成和端到端测试；PRD 收录需求范围、指标口径与评测用例。 |

## 6. 常见问题

**1. Windows 提示找不到 `python`，怎么办？**  
试用 `py -3 --version`。若已安装 Python 启动器，直接执行 `py -3 -m http.server 8000 --bind 127.0.0.1 --directory demo`。两个命令都不可用时，安装 Python 3、启用 PATH 选项，再重新打开终端。

**2. 启动时提示 8000 端口已占用，怎么办？**  
换用 `python -m http.server 8001 --bind 127.0.0.1 --directory demo`（macOS / Linux 使用 `python3`），随后通过 `http://127.0.0.1:8001/index.html` 进入。两个端应使用同一浏览器、主机名和端口；侧栏的「切换演示端」会保持这些条件。

**3. 上传新政策后，客服为什么还在给出演示回复？**  
本地页面从 `demo/data.js` 读取预设答复，上传与更新操作保存在当前浏览器。可在「知识库」查看文档版本和内容；要理解实际资料如何参与回答，请从 [Python 检索节点](APP/Agents/Nodes/retrieval.py) 查看后端调用链。

## 7. 后续迭代规划

- **P0 已实现**：多轮对话管理、意图识别与分类、复杂度路由、知识检索、物流查询、订单查询和转人工协作。
- **P1 待完善**：实现五级情绪检测与实时安抚，将商家上传的知识文档接入检索更新流程，并用实际服务数据驱动实时看板与分析报表。目前可在商家端 Demo 中体验知识库管理、看板及对话记录导出。
