# Regulatory & Standards Applicability Scoping
# 法規與國際標準適用性界定聲明 (`OrgDemo-PeerAppraisal-Mediation`)

**Document Type / 文件性質:** Architectural Scoping & Control Mapping (Reference Implementation Only) / 架構適用性界定與控制項對照（僅供參考實作）  
**Schema Version / 架構版本:** `v3.2.0`  
**AI Component Declaration / AI 元件聲明:** **None (100% Deterministic Rule-Based Engine) / 無 AI 元件（100% 確定性規則引擎）**

---

## 1. Zero-AI Architectural Declaration / 零 AI 確定性架構聲明

**English:**  
This reference implementation contains **zero machine learning (ML), large language models (LLMs), neural networks, or external AI API calls**. All scoring adjustments and anomaly detections rely solely on transparent, deterministic statistical calculations (Within-Rater Centering, Sample Standard Deviation $n-1$, Median Absolute Deviation) and explicit Finite State Machine (FSM) rules executed natively inside Google Apps Script.

**繁體中文：**  
本參考實作**完全不包含機器學習（ML）、大型語言模型（LLM）、神經網絡或任何外部 AI API 呼叫**。系統內所有分數校準與異常偵測，均完全基於透明、確定性的統計運算（評核者中心化校準、樣本標準差 $n-1$、中位數絕對偏差 MAD）及於 Google Apps Script 本地執行的有限狀態機（FSM）規則。

---

## 2. Global Regulatory & ISO Applicability Matrix / 全球法規與標準適用性矩陣

> **Audit Principle / 稽核原則:** Open-source software code cannot hold organizational certifications (such as ISO/IEC 27001, 27701, or 42001). Certification applies exclusively to a deploying organization's management system and operational governance. This matrix honestly separates **out-of-scope regulations** from **control-mapped design patterns**.  
> 開源程式碼本身無法取得組織管理體系認證（如 ISO/IEC 27001、27701 或 42001）。標準驗證的對象為部署機構的整體營運與管治體系。下表如實區分「不適用之規範」與「代碼層支援對齊之控制項」。

| Framework / Standard (法規／標準) | Applicability Status (適用狀態) | Rationale & Architectural Alignment (判定依據與架構對齊說明) |
| :--- | :--- | :--- |
| **EU AI Act** (Regulation (EU) 2024/1689) | **Not Applicable (Out of Scope by Design)**<br>設計上不適用 | Under Art. 3(1) & Recital 12, deterministic statistical formulas and traditional workflow scripts do not qualify as an "AI system".<br>依第 3(1) 條及序言第 12 點，確定性數學公式與常規工作流腳本不屬於「AI 系統」。 *(See Section 4 for extension warning / 詳見第 4 節變更警示)* |
| **ISO/IEC 42001:2023** (AI Management System) | **Not Applicable to Core Engine**<br>核心引擎不適用 | No AI system lifecycle is present in this repository. Only triggered if a deploying organization adds AI/LLM components.<br>本專案不含 AI 系統生命週期；僅在部署方自行引入 AI 模組時觸發。 |
| **CAC Regulations (國家網信辦)**<br>GenAI Interim Measures & Algorithm Rules | **Not Applicable**<br>不適用 | No generative AI functionality, no public-facing internet recommendation service, and no Mainland China public service deployment.<br>無生成式 AI、無公眾輿論屬性，亦非面向中國內地公眾之算法推薦服務。 |
| **Hong Kong PDPO** (Cap. 486)<br>香港《個人資料（私隱）條例》 | **Directly Relevant (Control-Mapped)**<br>直接相關（控制項對齊） | Processes personal data (names, student IDs, emails, peer feedback). Supports DPP 1 (purpose limitation), DPP 2(2) (90-day retention redaction, Drive v3 removal, term-end HMAC key destruction), and DPP 4 (broken-inheritance ACLs).<br>處理姓名、學號、電郵與互評內容；設計對齊保障資料第 1、2(2) 及 4 原則。 |
| **EU GDPR** (Regulation (EU) 2016/679) | **Conditional (Extraterritorial / Reference)**<br>視部署對象條件適用 | Applicable only if the deploying institution is established in the EEA or processes EEA data subjects. Supports Art. 5 (minimization & storage limitation), Art. 22 (Human-in-the-Loop: automated grading freezes on anomalies), Art. 25 (Privacy by Design), and Art. 32 (security).<br>僅在機構位於 EEA 或涉及 EEA 資料當事人時適用；支援第 5、22（異常即轉人工調解）、25 及 32 條設計原則。 |
| **PRC PIPL** (中國《個人信息保護法》) | **Conditional (Deployer-Dependent)**<br>視部署場景條件適用 | Not applicable to standalone local Hong Kong/overseas classroom use. If a deployer processes Mainland residents' data or conducts cross-border transfers, the deployer must independently fulfill PIPL legal bases and cross-border assessments.<br>本地教學原型不直接適用；若部署方涉及內地個人信息處理或跨境傳輸，須自行履行法定評估義務。 |
| **ISO/IEC 27001:2022** (ISMS) | **Control-Mapped Reference Only**<br>僅作技術控制項對齊參考 | Supports selected technical controls (not organizational certification): Access Control (`A.5.15`), Segregation of Duties (`A.5.3`), Information Deletion (`A.8.10`), Logging (`A.8.15`), and Cryptography (`A.8.24`).<br>於程式碼層支援存取控制、職責分離、資訊刪除、防篡改日誌與密碼學雜湊等技術控制。 |
| **ISO/IEC 27701:2025** (PIMS) | **Control-Mapped Reference Only**<br>僅作私隱控制項對齊參考 | Supports PII Controller lifecycle patterns: data dictionary classification (`schemas/sheets-schema.json`), purpose-bound collection, automated redaction, and retention verification.<br>透過欄位個資分級字典與生命週期銷毀機制，支援個人資料控制者之私隱工程控制。 |
| **HK Mediation Ordinance** (Cap. 620) & **Common Law Natural Justice** | **Procedural Principles Reference**<br>程序原則參考 | Academic peer mediation is not automatically a statutory Cap. 620 mediation unless formally agreed by parties. The workflow adopts Cap. 620 confidentiality & *Without Prejudice* principles, plus *Audi Alteram Partem* (programmatically requiring `logRespondentStatement()` prior to case closure).<br>課堂調解未必構成法定調解程序，但系統借鑒保密、無損權益及聽取雙方陳述之自然公義原則。 |

---

## 3. Applicable Privacy & Security Control Mapping / 適用控制項技術對照

| Control Objective (控制目標) | Reference Clauses (對齊參考條文) | Implementation in `src/Code.gs` (實作機制) |
| :--- | :--- | :--- |
| **Access Isolation & Least Privilege**<br>權限隔離與最小權限 | ISO 27001 `A.5.15`, `A.8.3`<br>PDPO DPP 4 / GDPR Art. 32 | `Execute as Me` separation (students have zero Sheet/Drive read access); Drive API v3 in-place folder/file creation; `enforceBrokenInheritance()` strips inherited viewers/editors; `spreadsheets.currentonly` & `drive.file` scopes. |
| **Conflict of Interest & SoD**<br>利益衝突繞過與職責分離 | ISO 27001 `A.5.3`<br>Governance Principles | Blocks self-evaluation (`REJECTED_SELF_EVAL`); validates roster membership & institutional email binding; `COI_CONFLICT_GROUPS` dynamically routes dossier access to an independent `BACKUP_ARBITER_EMAIL`. |
| **Human-in-the-Loop & Procedural Justice**<br>人在迴路與程序公義 | GDPR Art. 22<br>Natural Justice (*Audi Alteram Partem*) | Free-rider anomalies or dispersion alerts freeze automated grading (`MEDIATION_FROZEN`); groups $n \le 2$ require `resolveManualReview()`; `closeMediationCase()` programmatically blocks closure until `logRespondentStatement()` logs the respondent's reply. |
| **Tamper-Evident Auditability**<br>防篡改審計軌跡 | ISO 27001 `A.8.15`, `A.8.24` | Global `LockService` + `SpreadsheetApp.flush()`; canonicalized SHA-256 hash chain in `Audit_Log`; `verifyAuditIntegrity()` detection; daily external Root Hash digest via `sendDailyWitnessDigest()`. |
| **Data Minimization & Crypto-Shredding**<br>數據最小化與密碼學粉碎 | PDPO DPP 2(2) / GDPR Art. 5(1)(e)<br>ISO 27001 `A.8.10` / ISO 27701 | Automatic name-to-alias (`[Member-A/B/C]`) text scrubbing in dossiers; 90-day `enforceRetentionPolicy()` redacts PII across all 5 operational sheets, permanently removes Drive vaults via API v3, clears Form responses, and destroys `TERM_HMAC_KEY` while preserving zero-PII audit chain integrity. |

---

## 4. Re-Assessment Trigger Warning (If AI Is Added Downstream)
## 變更重估警示（若下游部署方自行加入 AI 功能）

**English:**  
If any deploying institution forks this repository and integrates an LLM or machine-learning model (for example, using an AI API to automatically score free-text peer evidence, detect sentiment, or draft grading recommendations):
1. The system will **immediately cross into AI regulatory scope**, potentially classifying as a **High-Risk AI System in Education and Vocational Training** under **EU AI Act Annex III(3)** (evaluating learning outcomes / assessing students).
2. The deployer **must** conduct a formal AI Impact Assessment, implement **ISO/IEC 42001** governance controls, evaluate cross-border AI API data transfer compliance under **PDPO / GDPR / PIPL**, and obtain explicit institutional ethics approval before deployment.

**繁體中文：**  
若任何部署機構分支（Fork）本倉庫並自行整合大型語言模型或機器學習模組（例如呼叫 AI API 自動審閱互評文字、分析情緒或生成評分建議）：
1. 系統將**立即跨越 AI 監管門檻**，並可能落入 **EU AI Act 附錄 III 第 3 項（教育與職業培訓評核）之高風險 AI 系統**範圍。
2. 部署方**必須**在啟用前獨立完成 AI 影響評估（AIIA）、建立 **ISO/IEC 42001** 管控措施、審查第三方 AI API 的跨境個資傳輸合規性（PDPO／GDPR／PIPL），並取得所屬機構之正式倫理及合規批核。
