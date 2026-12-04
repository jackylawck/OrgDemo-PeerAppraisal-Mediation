# OrgDemo-PeerAppraisal-Mediation

**Zero-License Academic & Organizational Peer Evaluation, Free-Rider Anomaly Isolation, and Mediation Workflow Reference Implementation on Google Workspace (`v3.2.0`)**  
**校園及非牟利組織小組互評、搭便車例外隔離與爭議調解管治參考實作原型（Google Workspace 零授權版 `v3.2.0`）**

[![Schema Version](https://img.shields.io/badge/Schema-v3.2.0-blue.svg)](#)
[![AI Scope](https://img.shields.io/badge/AI_Components-None_(100%25_Deterministic)-2ea44f.svg)](./COMPLIANCE_SCOPING.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Interactive Sandbox](https://img.shields.io/badge/Live_Sandbox-GitHub_Pages-1a365d.svg)](https://jackylawck.github.io/OrgDemo-PeerAppraisal-Mediation/)

> **Language / 語言切換：** [English Documentation](#english-documentation) | [繁體中文說明](#繁體中文說明)  
> **Live Client-Side Sandbox / 互動展示沙盒：** [English Demo](https://jackylawck.github.io/OrgDemo-PeerAppraisal-Mediation/?lang=en) | [繁體中文示範](https://jackylawck.github.io/OrgDemo-PeerAppraisal-Mediation/?lang=zh-HK)  
> **Governance Docs / 管治文件：** [COMPLIANCE_SCOPING.md](./COMPLIANCE_SCOPING.md) | [SECURITY.md](./SECURITY.md) | [Execution Evidence](./evidence/sanitized-execution-log.md)

---

<a id="english-documentation"></a>
## English Documentation

### 1. Overview & Reference Architecture Scope

Group projects in universities, schools, and non-profit training programs often face two operational challenges: unequal contribution hidden behind a shared group grade (**free-riding**) and retaliatory peer scoring that escalates into formal grade appeals.

`OrgDemo-PeerAppraisal-Mediation` is an **open-source reference implementation and control-mapped prototype** built natively on Google Workspace (Google Forms, Sheets, Drive API v3, Gmail, and Apps Script) with **zero additional software licenses** and **zero AI/ML components**. Rather than acting as a standalone grade calculator, it demonstrates deterministic **Governance-as-Code** patterns: structured intake validation, statistical outlier triage, isolated case folders with broken-inheritance ACLs, bilateral due-process locks, tamper-evident hash-chain logging, and automated retention redaction.

* **Portfolio Positioning (`OrgDemo-*`):** Designed for educational institutions, professional bodies, and NGOs operating under budget or educational tenant constraints, serving as the Google Workspace counterpart to the Microsoft 365 `EnterpriseDemo-*` series.
* **Non-Certification Notice:** Open-source code cannot hold ISO certifications or guarantee legal compliance. Certification applies exclusively to a deploying organization's management system and operational processes. This repository provides technical controls **aligned with / mapped to** selected privacy, security, and procedural fairness principles.

---

### 2. End-to-End Deterministic Pipeline

To mitigate concurrency lock contention and partial-failure drift in Google Sheets, data intake, validation, statistical evaluation, and external side effects are decoupled into a six-stage pipeline (detailed Mermaid state diagram in [`flows/governance-pipeline.md`](./flows/governance-pipeline.md)):

1. **Asymmetric Write-Only Intake (`Form_Responses`):** Students submit via Google Form with zero direct read/edit access to backend Sheets or Drive vaults.
2. **Five-Gate Compliance Filter (`processBatchQueue`):** Time-driven batch execution under a global re-entrant `LockService` + `SpreadsheetApp.flush()` validates:
   * Mandatory fields and score bounds (`1–5`).
   * Ground-truth `Roster_Config` membership and institutional email match.
   * Conflict-of-interest self-evaluation blocking (`REJECTED_SELF_EVAL`).
   * Duplicate appraiser–appraisee pair blocking (`REJECTED_DUPLICATE`).
   * Structured Natural Justice evidentiary gate (scores $\le 2.2$ require a valid incident date and factual description).
3. **Robust Statistical Calibration & FSM Triage:**
   * Applies **Within-Rater Centering** to neutralize lenient vs. harsh grading bias.
   * Evaluates small-sample dispersion using **Sample Standard Deviation ($n-1$)** and **Median Absolute Deviation (MAD)**.
   * Routes groups of size $n \le 2$ directly to `MANUAL_REVIEW_REQUIRED` (avoiding unreliable small-sample statistics).
   * Auto-grades normal groups with bounded multipliers (`[0.85, 1.10]`); freezes anomalous or free-rider consensus groups (`MEDIATION_PENDING_PROVISION`).
4. **Drive Isolation & State-Gated Outbox (`processOutboxAndProvisioning`):**
   * Checks `COI_CONFLICT_GROUPS` to route dossier access to an independent `BACKUP_ARBITER_EMAIL` when required.
   * Uses **Drive API v3 in-place creation** to reduce file exposure windows, strips inherited viewers/editors (`enforceBrokenInheritance`), and scrubs group member names/IDs/emails in dossier text into `[Member-A/B/C]`.
   * Dispatches neutral bilateral notices from `Notification_Outbox` **only after** the group reaches `MEDIATION_FROZEN`.
5. **Bilateral Due Process (*Audi Alteram Partem*):**
   * `closeMediationCase()` programmatically blocks closure until `logRespondentStatement()` records the respondent's statement and writes a 64-hex HMAC commitment to the audit chain.
   * Post-mediation multipliers are validated against configured governance bounds (`[0.0, 1.20]`) and upserted to `Evaluation_Summary`.
6. **External Witnessing & Retention-as-Code (`sendDailyWitnessDigest` / `enforceRetentionPolicy`):**
   * Daily 23:00 digest verifies the canonicalized SHA-256 hash chain in `Audit_Log` and emails the Root Hash to an independent witness inbox.
   * Weekly retention sweep reconciles unclosed roster groups, alerts overdue cases, redacts PII across all 5 operational sheets at 90 days, invokes Drive API v3 permanent removal (skipping Trash, subject to tenant retention holds), clears linked Form responses, and destroys `TERM_HMAC_KEY` (**crypto-shredding**) once all roster groups are purged.

---

### 3. Finite State Machine (FSM)

| FSM State | Transition Trigger | Control Behavior |
| :--- | :--- | :--- |
| `OPEN` | Initial roster state | Awaiting peer appraisal submissions. |
| `NORMAL_AUTO_GRADED` | `processBatchQueue()` (normal dispersion) | Calibrated multipliers bounded within `[0.85, 1.10]`; unrated members marked `NO_RATINGS`. |
| `MANUAL_REVIEW_REQUIRED` | `processBatchQueue()` ($n \le 2$) | Bypasses statistical dispersion; protected from normal batch closure until `resolveManualReview()`. |
| `MEDIATION_PENDING_PROVISION` | Anomaly / free-rider consensus detected | Automated grading frozen; pending Drive vault creation (reuses `Pending_Folder_ID` on retry). |
| `MEDIATION_FROZEN` | Vault provisioned & ACL isolated | State locked against auto-downgrade; gated outreach dispatched; late valid evidence appended to dossier. |
| `CLOSED_NORMAL` | `closeNormalGroupsForTerm()` / `resolveManualReview()` | Finalizes normal/manual groups and starts 90-day retention countdown. |
| `CLOSED_MEDIATED` | `closeMediationCase()` (post-statement) | Requires prior `logRespondentStatement()`; validates multipliers and starts 90-day countdown. |
| `PURGE_PARTIAL_PENDING` | Drive v3 or Form API error during purge | Sheets redacted immediately; unpurged resource IDs retained for automatic retry and admin alert. |
| `PURGED_PDPO` | Full-plane redaction & external purge complete | Triggers `TERM_HMAC_KEY` destruction when all roster groups reach `PURGED_PDPO`. |

---

### 4. Regulatory Scoping & Control Mapping (Zero-AI Declaration)

Full applicability analysis and negative determinations are documented in **[`COMPLIANCE_SCOPING.md`](./COMPLIANCE_SCOPING.md)**:

* **Out of Scope by Design (Zero AI):** **EU AI Act**, **ISO/IEC 42001:2023**, and **CAC GenAI/Algorithm Rules** do **not** apply to this core engine because it contains zero ML/LLM components. *(Warning: If a downstream deployer adds an LLM to analyze student comments, the deployment may cross into EU AI Act Annex III high-risk education assessment scope and require full AIIA / ISO 42001 governance.)*
* **Directly Relevant / Control-Mapped References:**
  * **Hong Kong PDPO (Cap. 486):** Supports DPP 1 (minimization), DPP 2(2) (90-day redaction, Drive v3 removal, crypto-shredding), and DPP 4 (access isolation).
  * **GDPR (Conditional):** Relevant only where EEA nexus exists; aligns with Art. 5 (storage limitation), Art. 22 (human-in-the-loop freeze on anomalies), Art. 25, and Art. 32.
  * **ISO/IEC 27001:2022 & ISO/IEC 27701:2025 (Technical Control Mapping Only):** Maps to access control (`A.5.15`), segregation of duties (`A.5.3`), information deletion (`A.8.10`), logging (`A.8.15`), cryptography (`A.8.24`), and structured PII data classification (`schemas/sheets-schema.json`).
  * **Hong Kong Mediation Ordinance (Cap. 620) & Natural Justice:** Adopts *Without Prejudice* confidentiality and *Audi Alteram Partem* procedural safeguards as design principles.

---

### 5. Repository Structure

```text
OrgDemo-PeerAppraisal-Mediation/
├── README.md                              # Bilingual overview, FSM & deployment guide
├── COMPLIANCE_SCOPING.md                  # Bilingual regulatory scoping & Zero-AI declaration
├── SECURITY.md                            # Threat model, platform boundaries & legal disclaimer
├── LICENSE                                # MIT License
├── src/
│   ├── Code.gs                            # v3.2.0 Google Apps Script deterministic engine
│   └── appsscript.json                    # Minimal OAuth scopes & Drive API v3 manifest
├── flows/
│   ├── governance-pipeline.md             # Mermaid Finite State Machine (FSM) diagram
│   └── triggers.spec.json                 # Time-driven trigger & lock specification
├── schemas/
│   ├── sheets-schema.json                 # 6-sheet data dictionary & PDPO retention mapping
│   └── script-properties.example.json     # Zero-credential Script Properties template
├── evidence/
│   └── sanitized-execution-log.md         # Sanitized 9-step sandbox lifecycle verification log
├── index.html                             # Client-side interactive governance sandbox (Strict CSP)
├── styles.css                             # Standalone stylesheet (zero inline CSS)
├── i18n.js                                # Bilingual UI dictionary (zh-HK / en)
├── app.js                                 # Client-side Web Crypto SHA-256 & scrubbing simulator
├── manifest.webmanifest / icon.svg        # PWA manifest & vector icon
└── robots.txt / sitemap.xml               # GitHub Pages SEO indexing files
```

---

### 6. Deployment Quickstart

1. **Create Workbook & Bind Script:** Create a new Google Sheet, open **Extensions → Apps Script**, paste [`src/Code.gs`](./src/Code.gs) into `Code.gs`, and enable `appsscript.json` in Project Settings to paste [`src/appsscript.json`](./src/appsscript.json) (enables Drive API v3 and minimal OAuth scopes).
2. **Configure Runtime Properties:** Under **Project Settings → Script Properties**, add your non-hardcoded deployment emails (`INSTRUCTOR_EMAIL`, `MEDIATOR_EMAIL`, `EXTERNAL_WITNESS_EMAIL`) following [`schemas/script-properties.example.json`](./schemas/script-properties.example.json). Keep `DRY_RUN_MODE = true` during testing.
3. **Run Sandbox Simulation:** Execute `setupClassroomDemoV32` followed by `simulateFullLifecycleDemoV32` to reproduce the 9-step verification recorded in [`evidence/sanitized-execution-log.md`](./evidence/sanitized-execution-log.md).
4. **Go Live:** Populate `Roster_Config`, link a Google Form (`LINKED_FORM_ID`), set `ENVIRONMENT = PRODUCTION` and `DRY_RUN_MODE = false`, run `startNewTermCryptoEpoch()`, and execute `installGovernanceTriggersV32()` once.

---

### 7. Platform Boundaries & Disclaimer

Deployers must evaluate four inherent Google Workspace boundaries documented in [`SECURITY.md`](./SECURITY.md):
* **Privileged Owner (`Execute as Me`):** The script owner retains technical edit rights to the workbook; `EXTERNAL_WITNESS_EMAIL` should be controlled by an independent third party so daily Root Hash digests cannot be retroactively altered.
* **Small-Group $k$-Anonymity:** Anonymity in groups of $n \le 4$ is procedural rather than mathematical.
* **OAuth Scope Granularity:** While `spreadsheets.currentonly` and `drive.file` restrict Sheet/Drive access, Google Docs and Forms scopes apply account-wide; deploy inside a dedicated institutional or service account.
* **Eventual Consistency & Tenant Holds:** Multi-table updates use two-phase states rather than ACID rollbacks, and Drive API v3 deletion remains subject to institutional Google Vault retention policies.

Provided **"AS IS"** under the [MIT License](./LICENSE) for educational, research, and architectural reference purposes. Deploying organizations assume full responsibility for AUP compliance, tenant security configuration, and statutory data protection obligations.

---
---

<a id="繁體中文說明"></a>
## 繁體中文說明

### 一、 專案定位與參考架構邊界

大專院校、中學及非牟利培訓機構在推行小組專題研習時，經常面臨兩項管治難題：一是**「搭便車（Free-riding）」**導致貢獻不均，二是缺乏客觀舉證與隔離機制，令同儕互評演變為公開衝突、報復性打分或正式成績上訴。

`OrgDemo-PeerAppraisal-Mediation` 是一套建基於原生 Google Workspace（Forms、Sheets、Drive API v3、Gmail 及 Apps Script）的**零授權開源參考實作（Reference Implementation）與控制項對齊原型（Control-Mapped Prototype）**，全系統**不含任何 AI 或機器學習元件**。本專案示範如何透過確定性 **Governance-as-Code** 模式，串聯五道合規閘門、統計異常分流、打破繼承權限隔離、雙向陳述程序公義、防篡改偵測雜湊鏈與 90 天個資保留銷毀流程。

* **系列定位（`OrgDemo-*`）：** 專為預算受限或受教育租戶邊界約束之大專院校、學校、專業學會及 NGO 設計，作為 M365 `EnterpriseDemo-*` 系列的 Google Workspace 對等參考實作。
* **非認證聲明：** 單純的開源程式碼無法取得 ISO 認證，亦不構成法律合規保證（ISO 認證對象為部署機構的整體管理體系與營運流程）。本倉庫僅於程式碼層**對齊／支援**特定私隱、資安與程序公義控制項。

---

### 二、 端到端確定性管治流程

為避免課堂集中提交造成鎖衝突或半寫入狀態不一致，系統將資料收集、校驗、統計評估與外部側效應解耦為六個階段（完整 Mermaid 狀態機圖見 [`flows/governance-pipeline.md`](./flows/governance-pipeline.md)）：

1. **非對稱單向收件（`Form_Responses`）：** 學生僅能透過 Google Form 提交互評，對後台試算表與機密卷宗零存取權。
2. **五道合規閘門（`processBatchQueue`）：** 採每 5 分鐘定時批次執行，搭配全局可重入排他鎖（`LockService`）與強制刷盤（`SpreadsheetApp.flush()`），依序驗證：
   * 必填欄位與分數邊界（`1–5` 分）。
   * `Roster_Config` 基準名冊比對與機構電郵實名核驗。
   * 利益衝突自我評分攔截（`REJECTED_SELF_EVAL`）。
   * 重複評核配對攔截（`REJECTED_DUPLICATE`）。
   * 自然公義結構化舉證門檻（平均分 $\le 2.2$ 時，必須同時具備有效事發日期與足夠字數之客觀事實描述）。
3. **穩健統計校準與有限狀態機分流：**
   * 以**評核者中心化校準（Within-Rater Centering）**修正不同學生的給分寬嚴偏差。
   * 採用小樣本**樣本標準差（$n-1$）**與**中位數絕對偏差（MAD）**偵測組內認知離散度。
   * 人數 $n \le 2$ 之極小組自動轉入 `MANUAL_REVIEW_REQUIRED`，避免小樣本統計失真與反推風險。
   * 常規組別自動套用受控乘數（`[0.85, 1.10]`）；觸發離散或搭便車共識之組別立即凍結自動計分（`MEDIATION_PENDING_PROVISION`）。
4. **Drive 權限隔離與狀態門控寄信（`processOutboxAndProvisioning`）：**
   * 檢查 `COI_CONFLICT_GROUPS` 利益衝突排除清單，必要時自動將案件路由至獨立備援仲裁人（`BACKUP_ARBITER_EMAIL`）。
   * 透過 **Drive API v3 原地建檔**降低檔案暴露窗口，執行打破權限繼承（`enforceBrokenInheritance`），並自動將卷宗正文內之同組姓名、學號與電郵脫敏替換為 `[Member-A/B/C]`。
   * `Notification_Outbox` 強制狀態門控：僅於組別成功進入 `MEDIATION_FROZEN` 後始派送中性保密約談電郵，且採全形中文主旨與寄件人顯示名稱以降低垃圾郵件誤判率。
5. **雙向陳述程序公義（*Audi Alteram Partem*）：**
   * `closeMediationCase()` 內建程序鎖：若未先呼叫 `logRespondentStatement()` 登錄被評組員正式回應並寫入 64-hex HMAC 承諾指紋，系統將拒絕結案。
   * 調解後乘數強制檢查管治邊界（`[0.0, 1.20]`），並透過 Upsert 同步補齊 `Evaluation_Summary` 缺列。
6. **每日外部見證與 PDPO 保留銷毀（`sendDailyWitnessDigest` / `enforceRetentionPolicy`）：**
   * 每日 23:00 驗證 `Audit_Log` 全欄位對稱正規化 SHA-256 雜湊鏈，並將鏈尾 Root Hash 寄送至獨立外部見證信箱。
   * 每週日自動對帳未結案組別、寄發逾期提醒；結案滿 90 天後自動遮蔽五張工作表個資、呼叫 Drive API v3 永久刪除卷宗（跳過回收桶，實際留存仍受機構租戶 Vault 政策約束）、按組清除表單後端回應；全名冊銷毀完畢後執行 `TERM_HMAC_KEY` **密碼學粉碎**，在保留零個資審計鏈數學完整性的同時切斷身分反推鏈結。

---

### 三、 有限狀態機（FSM）總覽

| 狀態代碼 | 觸發條件／函數 | 系統控制行為 |
| :--- | :--- | :--- |
| `OPEN` | 名冊初始化 | 等待組員提交互評表單。 |
| `NORMAL_AUTO_GRADED` | `processBatchQueue()`（離散度正常） | 套用寬嚴校準與受控乘數 `[0.85, 1.10]`；未獲評分者標記 `NO_RATINGS`。 |
| `MANUAL_REVIEW_REQUIRED` | `processBatchQueue()`（人數 $n \le 2$） | 略過自動離散判定；常規結案不會誤關，須由導師呼叫 `resolveManualReview()`。 |
| `MEDIATION_PENDING_PROVISION` | 觸發離散或搭便車異常共識 | 暫緩自動計分，等待建立機密卷宗（重試時復用 `Pending_Folder_ID` 防孤兒累積）。 |
| `MEDIATION_FROZEN` | 卷宗建檔與 ACL 隔離完成 | 鎖定防自動降級；放行 Outbox 約談郵件；後續補充實證自動附掛至卷宗。 |
| `CLOSED_NORMAL` | `closeNormalGroupsForTerm()` / `resolveManualReview()` | 常規或人工覆核組別正式結案，啟動 90 天保留倒數。 |
| `CLOSED_MEDIATED` | `closeMediationCase()`（須先存證陳述） | 驗證乘數邊界並更新總表，啟動 90 天保留倒數。 |
| `PURGE_PARTIAL_PENDING` | 銷毀時 Drive v3 或 Form API 異常 | 試算表個資立即遮蔽，保留未刪淨資源 ID 供下輪自動重試並告警管理員。 |
| `PURGED_PDPO` | 全資料面遮蔽與外部清除完成 | 全體名冊組別皆達此狀態時，自動觸發 `TERM_HMAC_KEY` 密碼學粉碎。 |

---

### 四、 法規適用性界定與零 AI 聲明

完整中英文適用性判定與控制項對照表請參閱 **[`COMPLIANCE_SCOPING.md`](./COMPLIANCE_SCOPING.md)**：

* **設計上不適用之 AI 規範（零 AI 聲明）：** 本核心引擎不含任何 AI／LLM 元件，因此 **EU AI Act**、**ISO/IEC 42001:2023** 與 **國家網信辦 AI／算法相關規定**於設計上均不適用。*（變更警示：若部署方日後自行接入 LLM 分析學生互評文字，系統即可能落入 EU AI Act 附錄 III 教育評核高風險 AI 系統範圍，須另行完成 AI 影響評估與 ISO 42001 管控。）*
* **直接相關與控制項對齊參考：**
  * **香港《個人資料（私隱）條例》（Cap. 486）：** 對齊保障資料第 1（最小化）、第 2(2)（90 天保留遮蔽、Drive v3 刪除與密鑰粉碎）及第 4 原則（權限隔離）。
  * **GDPR（視部署地條件適用）：** 僅於涉及歐洲經濟區資料當事人時適用；支援第 5 條（儲存限制）、第 22 條（異常即凍結、人在迴路）、第 25 及 32 條設計原則。
  * **ISO/IEC 27001:2022 與 ISO/IEC 27701:2025（僅作技術控制項對齊）：** 對應存取控制（`A.5.15`）、職責分離（`A.5.3`）、資訊刪除（`A.8.10`）、防篡改日誌（`A.8.15`）、密碼學應用（`A.8.24`）與欄位個資分級字典（`schemas/sheets-schema.json`）。
  * **香港《調解條例》（Cap. 620）與自然公義原則：** 借鑒保密、無損權益（*Without Prejudice*）及聽取雙方陳述（*Audi Alteram Partem*）之程序設計原則。

---

### 五、 倉庫目錄結構

```text
OrgDemo-PeerAppraisal-Mediation/
├── README.md                              # 中英雙語架構總覽、狀態機與部署指南
├── COMPLIANCE_SCOPING.md                  # 中英雙語法規適用性界定與零 AI 聲明
├── SECURITY.md                            # 誠實威脅模型、平台邊界與法律免責聲明
├── LICENSE                                # MIT 開源授權條款
├── src/
│   ├── Code.gs                            # v3.2.0 Google Apps Script 確定性引擎核心
│   └── appsscript.json                    # 最小權限 OAuth Scopes 與 Drive API v3 清單
├── flows/
│   ├── governance-pipeline.md             # Mermaid 有限狀態機（FSM）流程圖
│   └── triggers.spec.json                 # 定時觸發器與排他鎖規格定義
├── schemas/
│   ├── sheets-schema.json                 # 6 張工作表資料字典與 PDPO 銷毀規則
│   └── script-properties.example.json     # 零憑證 Script Properties 環境變數範本
├── evidence/
│   └── sanitized-execution-log.md         # 去識別化 9 步全生命週期沙盒實測存證
├── index.html                             # 100% 本地零留存雙語互動沙盒（Strict CSP）
├── styles.css                             # 獨立樣式表（零 inline CSS）
├── i18n.js                                # 繁體中文／英文雙語介面字典
├── app.js                                 # 瀏覽器端 Web Crypto SHA-256 與自動脫敏模擬器
├── manifest.webmanifest / icon.svg        # PWA 清單與向量圖示
└── robots.txt / sitemap.xml               # GitHub Pages SEO 索引配套檔
```

---

### 六、 快速部署與沙盒驗證

1. **建立試算表與貼入核心代碼：** 建立新的 Google Sheet，開啟 **擴充功能 → Apps Script**，貼上 [`src/Code.gs`](./src/Code.gs)；於專案設定勾選顯示資訊清單檔，並貼上 [`src/appsscript.json`](./src/appsscript.json)（自動啟用 Drive API v3 與最小權限範圍）。
2. **配置執行期屬性（零硬編碼）：** 參考 [`schemas/script-properties.example.json`](./schemas/script-properties.example.json)，於 **專案設定 → 指令碼屬性** 填入 `INSTRUCTOR_EMAIL`、`MEDIATOR_EMAIL` 與 `EXTERNAL_WITNESS_EMAIL`（測試期間保持 `DRY_RUN_MODE = true`）。
3. **執行 9 步全閉環驗證：** 依序執行 `setupClassroomDemoV32` 與 `simulateFullLifecycleDemoV32`，即可重現 [`evidence/sanitized-execution-log.md`](./evidence/sanitized-execution-log.md) 中的完整測試與審計鏈驗算結果。
4. **正式上線切換：** 於 `Roster_Config` 匯入真實名冊，綁定 Google Form（`LINKED_FORM_ID`），將 `ENVIRONMENT` 設為 `PRODUCTION`、`DRY_RUN_MODE` 設為 `false`，執行 `startNewTermCryptoEpoch()` 並執行一次 `installGovernanceTriggersV32()` 啟動三大排程。

---

### 七、 平台物理邊界與免責聲明

部署方啟用前請詳閱 [`SECURITY.md`](./SECURITY.md) 所列之四項 Google Workspace 固有邊界：
* **最高權限內部人（`Execute as Me`）：** 腳本擁有者技術上可編輯試算表，因此 `EXTERNAL_WITNESS_EMAIL` 應由獨立第三方管有，確保每日 Root Hash 存證不受單一管理員竄改。
* **極小組別匿名邊界（$k$-Anonymity）：** $n \le 4$ 之組別匿名性屬程序性保護而非數學絕對匿名。
* **OAuth 授權粒度：** `spreadsheets.currentonly` 與 `drive.file` 可限制單檔／腳本建立檔案存取，惟 Google Docs 與 Forms 目前無單檔授權範圍，建議部署於專用課程或機構服務帳號。
* **最終一致性與租戶留存：** 跨表更新採兩階段狀態與重試機制（非 ACID 交易）；Drive API v3 永久刪除仍受機構 Google Vault 留存規則約束。

本專案依 [MIT License](./LICENSE) 按**「現狀（AS IS）」**開源提供，僅作教學示範、學術研究與架構參考之用。任何部署機構須自行承擔所屬機構可接受使用政策（AUP）、租戶資安配置及相關個人資料保護法規之全部責任。
