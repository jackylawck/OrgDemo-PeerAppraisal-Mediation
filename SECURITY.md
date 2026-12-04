# Security Policy, Threat Model & Legal Disclaimer
# 資訊安全政策、威脅模型與法律免責聲明 (`OrgDemo-PeerAppraisal-Mediation`)

## 1. Reference Architecture & Legal Disclaimer / 參考架構性質與法律免責條款

**English:**  
`OrgDemo-PeerAppraisal-Mediation` is published strictly as an **open-source governance reference implementation (`OrgDemo-*`)** for educational demonstration, research, and architectural peer review.
* **No Legal or Compliance Warranty:** This software is provided **"AS IS"**, without warranty of any kind, express or implied. Use of this codebase does **not** constitute legal advice, nor does it guarantee organizational compliance with Hong Kong PDPO, GDPR, PIPL, ISO/IEC 27001, ISO/IEC 27701, or any institutional policy.
* **Deployer Responsibility:** Any school, university, association, NGO, or individual deploying or modifying this code assumes **100% responsibility** for:
  1. Verifying compliance with their institution's Acceptable Use Policy (AUP) and IT security rules;
  2. Configuring Google Workspace tenant policies, access permissions, and independent external witness accounts;
  3. Conducting Data Protection Impact Assessments (DPIA) and fulfilling statutory obligations as Data User / Data Controller;
  4. Ensuring that real student or personal data is never stored in unauthorized personal or public environments.

**繁體中文：**  
`OrgDemo-PeerAppraisal-Mediation` 僅作為**開源管治參考實作（`OrgDemo-*`）**發布，供教學演示、學術研究與架構交流之用。
* **非法律意見與非認證保證：** 本程式碼按**「現狀（AS IS）」**提供，不附帶任何明示或默示保證。採用本程式碼**不構成**法律意見，亦不代表部署機構自動符合香港 PDPO、GDPR、PIPL、ISO/IEC 27001、ISO/IEC 27701 或任何校內規章。
* **部署方獨立責任：** 任何學校、大專院校、學會、非牟利機構或個人如複製、修改或部署本程式碼，須**自行承擔全部營運與合規責任**，包括：
  1. 確認符合所屬機構之可接受使用政策（AUP）與資訊安全規範；
  2. 正確配置 Google Workspace 租戶權限、存取控制及由獨立第三方管有之外部見證信箱；
  3. 履行資料使用者／資料控制者之法定責任與私隱影響評估（DPIA）；
  4. 嚴格確保真實學生或個人資料不會存放於未獲授權之個人帳號或公開環境。

---

## 2. Honest Threat Model & Platform Physical Boundaries / 誠實威脅模型與平台物理邊界

To avoid over-claiming security assurances, deployers must evaluate the following four architectural boundaries inherent to Google Apps Script and Google Workspace:

為避免過度誇大資安防護能力，部署方在啟用前必須清楚了解 Google Apps Script 與 Google Workspace 的四項固有物理邊界：

| Threat / Boundary (威脅與邊界) | Mitigated by Code (程式碼補償控制) | Residual Risk & Institutional Control Required (殘餘風險與所需制度補償) |
| :--- | :--- | :--- |
| **1. Privileged Insider / `Execute as Me`**<br>最高權限內部人風險 | SHA-256 hash chain detects post-hoc edits; daily `sendDailyWitnessDigest()` sends Root Hash externally. | The script owner technically has edit rights over the Sheet and `ScriptProperties`. `EXTERNAL_WITNESS_EMAIL` **must** be controlled by an independent third party (or anchored to an external WORM ledger) so historical witness digests cannot be deleted by the same administrator. |
| **2. Small-Group $k$-Anonymity**<br>極小組別反推風險 | Dossiers replace direct names/IDs/emails with `[Member-A/B/C]`; outreach emails never name raters. | In groups of $n \le 4$, contextual descriptions may still allow peers to infer rater identities. Anonymity in small groups is **procedural, not mathematical**; groups $n \le 2$ are automatically routed to `MANUAL_REVIEW_REQUIRED`. |
| **3. Google OAuth Scope Granularity**<br>Google 授權粒度限制 | Uses `spreadsheets.currentonly` and `drive.file` to minimize Spreadsheet and Drive exposure. | Google does **not** provide single-file scopes for Docs or Forms (`documents` and `forms` apply account-wide). Deploy inside a dedicated course/service account, never alongside unrelated confidential personal files. |
| **4. Eventual Consistency & Tenant Trash**<br>最終一致性與租戶留存 | Two-phase states (`VALIDATED_PENDING_EVAL`), `Notification_Outbox`, and Drive API v3 permanent deletion (`remove`/`delete`). | Google Sheets lacks native multi-table ACID rollback. Additionally, even after API v3 deletion, enterprise/education tenants with Google Vault retention holds may retain administrative backups according to institutional IT policy. |

---

## 3. Operational Security Checklist for Deployers / 部署安全檢查清單

1. **Zero Hardcoded Secrets / 零硬編碼憑證：** Never commit real emails, `LINKED_FORM_ID`, or `TERM_HMAC_KEY` into source control. Store all environment values exclusively in Apps Script **Script Properties**.
2. **Production Reset Guard / 生產環境防護鎖：** Set `ENVIRONMENT = PRODUCTION` and `DRY_RUN_MODE = false` before live launch to activate `PRODUCTION_GUARD_BLOCK` against accidental demo resets.
3. **Same-Tenant Mail Deliverability / 同網域發信避免誤判：** Deploy inside the institution's own Google Workspace domain so outbound notices pass native SPF/DKIM checks rather than cross-domain consumer Gmail filters.
4. **Independent Witnessing / 獨立外部見證：** Assign `EXTERNAL_WITNESS_EMAIL` to a departmental QA inbox or independent mediator account not controlled by the script owner.

---

## 4. Reporting a Vulnerability / 資安漏洞回報

If you identify a logic flaw, privacy leakage path, or privilege-escalation issue in this reference implementation:
* **Do not** open a public GitHub Issue containing exploit details or real personal data.
* Please report findings privately via GitHub **Security Advisories (Private Vulnerability Reporting)** on this repository.

如發現本參考實作存在邏輯缺陷、私隱外洩風險或權限繞過漏洞，請勿於公開 Issue 披露細節或附帶任何真實個人資料，並請透過本倉庫之 **GitHub Security Advisories（私密回報通道）** 聯絡維護者。
