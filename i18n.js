"use strict";

window.PEER_APPRAISAL_I18N = {
  "zh-HK": {
    pageTitle: "OrgDemo-PeerAppraisal-Mediation | 校園小組互評與爭議調解管治參考原型 — 羅子淇 (Jacky Law)",
    repoBadge: "OrgDemo-PeerAppraisal-Mediation · 參考原型 v3.2.0 · 羅子淇 (Jacky Law)",
    langToggle: "English",
    heroTitle: "校園小組互評與爭議調解管治參考原型",
    heroSubtitle: "作者：羅子淇 (Jacky Law)｜面向大專院校與教育機構的零授權同儕評核、搭便車（Free-rider）例外隔離與防篡改偵測審計示範（Google Workspace 參考實作）",
    pills: [
      "零 AI 確定性規則引擎",
      "對齊香港 PDPO 資料保留與粉碎原則",
      "參考調解保密及自然公義程序原則",
      "控制項對齊 ISO 27001 / 27701",
      "100% 本地零留存互動沙盒"
    ],
    panelIntakeTitle: "1. 互評表單與五道治理閘門模擬",
    lblGroup: "教學專題組別（Roster 基準名單）",
    lblScenario: "提交情境與規則引擎測試路徑",
    lblEvidence: "客觀貢獻實證（測試卷宗自動將姓名脫敏為 [Member-X]）",
    btnRun: "執行確定性閘門、有限狀態機與權限隔離",
    defaultEvidence: "Tony 連續三次缺席會議，11月18日截止前未交付負責章節，由黃嘉欣協助補寫",
    groups: {
      G01: "[G01] 3 人常規組（Alex / Bella / Chris）",
      G02: "[G02] 3 人爭議組（Grace / Kevin / Tony）",
      G04: "[G04] 2 人極小組（Leo / Amy · 強制人工覆核）"
    },
    scenarios: {
      NORMAL: "✅ 常規協作：寬嚴校準後分數平穩（自動加權結算）",
      FREE_RIDER: "🛡️ 異常共識：低分附日期與事實（觸發調解隔離防火牆）",
      NO_EVIDENCE: "⚠️ 舉證不足：給予極低分但缺日期或實證（閘門 5 攔截）",
      ROSTER_FAIL: "🚨 冒名／跨組：非名冊成員或電郵不符（閘門 2 攔截）",
      SELF_EVAL: "🚫 自我評分：評核人與被評人相同（閘門 3 攔截）"
    },
    panelRbacTitle: "2. 職責分離與有限狀態機（FSM）視角",
    tabs: {
      STUDENT: "一般學生",
      INSTRUCTOR: "課程導師",
      MEDIATOR: "獨立調解員",
      WITNESS: "外部見證人"
    },
    thResource: "受控 Google Workspace 資源",
    thAccess: "當前角色之實際權限邊界",
    resSheets: "📊 原始互評佇列與名冊試算表（Sheets）",
    resVault: "📁 保密調解個案卷宗（Drive API v3 打破繼承）",
    resAudit: "🔐 零個資審計雜湊鏈（Audit_Log）",
    panelAuditTitle: "3. SHA-256 防篡改偵測審計鏈與 90 天 PDPO 密碼學粉碎模擬",
    btnVerify: "🔍 驗證雜湊鏈完整性",
    btnTamper: "⚠️ 模擬內部人竄改第 2 列",
    btnRestore: "↩️ 還原遭竄改之第 2 列",
    btnPurge: "🗑️ 模擬 90 天 PDPO 遮蔽與密鑰粉碎",
    btnReset: "🔄 重置模擬環境",
    auditHeaders: {
      seq: "序號",
      eventType: "事件類別",
      group: "組別",
      actorHmac: "操作者 HMAC-64",
      summary: "零個資事件摘要",
      prevHash: "前序指紋",
      chainHash: "本列指紋（SHA-256）"
    },
    eventLabels: {
      DEMO_V32_INITIALIZED: "系統初始化",
      NORMAL_AUTO_GRADED: "常規自動加權結算",
      MEDIATION_FROZEN_PROVISIONED: "異常凍結並建立保密卷宗",
      FLAGGED_NO_EVIDENCE: "閘門 5 攔截（缺實證）",
      REJECTED_NOT_IN_ROSTER: "閘門 2 攔截（非名冊／冒名）",
      REJECTED_SELF_EVAL: "閘門 3 攔截（禁止自評）",
      SMALL_GROUP_MANUAL_REVIEW: "兩人組轉交人工覆核",
      PDPO_PERMANENT_PURGE_COMPLETED: "90 天 PDPO 五表遮蔽與永久刪除",
      TERM_CRYPTO_SHREDDED: "學期密鑰密碼學粉碎（不可逆）"
    },
    perms: {
      studentSheets: "🔒 無存取權（僅透過 Google Form 單向匿名寫入）",
      studentVault: "🔒 完全不可見（Drive 私人隔離，防同儕報復）",
      studentAudit: "🔒 無權存取（以開發者身分執行隔離）",
      instSheets: "✅ 受限編輯權（名冊維護與常規結案）",
      instVaultActive: "✅ 授權檢視／編輯（若命中 COI 排除清單則自動繞過）",
      instVaultNone: "ℹ️ 尚未觸發調解（無建立機密卷宗）",
      instVaultPurged: "🗑️ 已透過 Drive API v3 永久刪除（跳過回收桶）",
      instAudit: "⚠️ 可檢視但受 SHA-256 鏈與外部見證制約",
      medSheets: "🔒 最小權限原則（無需存取全班原始分數表）",
      medVaultActive: "✅ 僅獲授權存取該組獨立保密卷宗（正文已自動脫敏）",
      medVaultNone: "🔒 無需授權（僅於 MEDIATION_FROZEN 動態授權）",
      medVaultPurged: "🗑️ 保留期滿已永久清除",
      medAudit: "🔒 僅接收個案結案與雙方陳述存證承諾",
      witSheets: "🔒 零存取權（完全隔離學生個資）",
      witVault: "🔒 零存取權（完全隔離調解案情）",
      witAudit: "✅ 每日接收獨立外部見證 Root Hash 摘要電郵"
    },
    notifications: {
      studentNormalTitle: (g) => `【常規結算】${g} 組互評協作平穩`,
      studentNormalDesc: "系統已完成評核者寬嚴校準（Within-Rater Centering），組內離散度正常，個人貢獻乘數已自動落入 [0.85, 1.10] 區間，無需約談。",
      studentMedTitle: (g) => `【保密通知】管理學專題 (${g}) — 個別約談與事實了解`,
      studentMedDesc: "系統偵測到組內分工認知存在顯著落差，已暫緩自動計分並啟動保密溝通程序。約談信件採中性措辭，絕不披露任何打分者身分。",
      studentManualTitle: (g) => `【人工覆核】${g} 兩人小組不採自動離散判定`,
      studentManualDesc: "因組別人數 n ≤ 2 不具統計匿名性與樣本標準差效力，系統已將本組轉交課程導師進行人工裁量（MANUAL_REVIEW_REQUIRED）。",
      studentBlockedTitle: (g, code) => `【閘門攔截】${g} 組提交未入帳（${code}）`,
      studentBlockedDesc: "提交未通過五道合規閘門（例如非名冊成員、自我評分或極低分欠缺日期與事實實證），已隔離寫入審計紀錄且不污染組內統計。",
      studentPurgedTitle: "【PDPO 保留期滿】本學期個人資料已全量遮蔽與粉碎",
      studentPurgedDesc: "結案滿 90 天後，五張工作表個資已覆寫為 [REDACTED_PDPO]，機密卷宗已透過 Drive API v3 永久刪除，學期 HMAC 密鑰已不可逆粉碎。",
      instTitle: (g, fsm) => `【課程導師視角】${g} 組目前狀態：${fsm}`,
      instDescNormal: "例外管理原則生效：常規組自動放行計分，無需導師逐一覆核；學期結束執行 closeNormalGroupsForTerm() 即啟動 90 天保留倒數。",
      instDescMed: "自動計分已凍結（不可自動降級）。獨立保密資料夾與脫敏卷宗已建立，Outbox 已於建檔完成後派送中性約談信。",
      instDescManual: "極小組（n ≤ 2）已被排除於常規結案之外，須由導師執行 resolveManualReview() 輸入合法範圍乘數始得結案。",
      instDescBlocked: "違規或欠缺實證之提交已被前置閘門自動攔截並留存零個資審計軌跡，避免報復性打分或跨組偽造干擾成績。",
      medTitleActive: (g) => `【調解員保密卷宗】${g} 組（Without Prejudice · 正文已自動脫敏）`,
      medDescActive: (scrubbed) => `脫敏後卷宗摘錄：「${scrubbed}」。程序公義強制鎖定：須先呼叫 logRespondentStatement() 存證被評者陳述，始得執行 closeMediationCase() 結案。`,
      medTitleIdle: "【調解員待命】目前無待處理之凍結調解卷宗",
      medDescIdle: "遵循最小權限原則，獨立調解員僅在組別觸發異常並完成 Drive Broken-Inheritance 建檔後，始獲動態授予單一個案存取權。",
      witTitle: "【外部見證人】每日零個資 SHA-256 Root Hash 存證",
      witDesc: (hash, shredded) => `見證信箱完全不接觸學生個資或卷宗內容，僅留存當日審計鏈尾指紋（${hash}...）。${shredded ? "學期密鑰已粉碎，後續系統見證改採固定無個資標記續寫，鏈條仍 100% 可驗證。" : "任何事後偷改試算表歷史之行為均可立即比對識破。"}`
    },
    metaPrefix: {
      fsm: "FSM 狀態",
      gate: "閘門結果",
      keyState: "學期密鑰狀態",
      keyActive: "ACTIVE (64-hex HMAC)",
      keyShredded: "SHREDDED (TERM_SHREDDED=true)",
      witnessTarget: "見證信箱",
      chainLen: "審計鏈筆數"
    },
    chainStatus: {
      intact: (n) => `✅ 審計鏈完整無篡改（共 ${n} 筆 · SHA-256 驗證通過）`,
      brokenPrev: (row) => `🚨 斷鏈警報：第 ${row} 列前序指紋不符（疑似插行或刪行）`,
      tampered: (row) => `🚨 篡改警報：第 ${row} 列重算 SHA-256 與儲存指紋不符！`
    },
    footerCredit: "OrgDemo-PeerAppraisal-Mediation · 羅子淇 (Jacky Law) 開源參考實作 · 非官方認證之架構示範原型",
    footerLinks: {
      repo: "GitHub 儲存庫",
      compliance: "法規適用與零 AI 聲明",
      security: "安全政策與免責邊界"
    }
  },

  en: {
    pageTitle: "OrgDemo-PeerAppraisal-Mediation | Academic Peer Evaluation & Mediation Prototype — Jacky Law (羅子淇)",
    repoBadge: "OrgDemo-PeerAppraisal-Mediation · Reference Prototype v3.2.0 · Jacky Law (羅子淇)",
    langToggle: "繁體中文",
    heroTitle: "Academic Peer Appraisal & Mediation Governance Prototype",
    heroSubtitle: "Author: Jacky Law (羅子淇) | Zero-license Google Workspace reference implementation for peer evaluation, free-rider anomaly isolation, and tamper-evident audit logging",
    pills: [
      "Zero-AI Deterministic Rules",
      "Aligned with HK PDPO Retention & Shredding",
      "Mediation Confidentiality & Natural Justice",
      "Control-Mapped: ISO 27001 / 27701",
      "100% Client-Side Zero-Retention Sandbox"
    ],
    panelIntakeTitle: "1. Peer Appraisal Intake & Five-Gate Compliance Simulator",
    lblGroup: "Project Group (Ground-Truth Roster)",
    lblScenario: "Submission Scenario & Deterministic Routing Path",
    lblEvidence: "Factual Evidence (Test Automatic Name-to-Alias Scrubbing -> [Member-X])",
    btnRun: "Run Deterministic Gates, FSM & ACL Isolation",
    defaultEvidence: "Tony missed 3 consecutive meetings and failed to deliver the assigned section by Nov 18; Grace covered the work.",
    groups: {
      G01: "[G01] 3-Member Normal Group (Alex / Bella / Chris)",
      G02: "[G02] 3-Member Dispute Group (Grace / Kevin / Tony)",
      G04: "[G04] 2-Member Small Group (Leo / Amy · Manual Review)"
    },
    scenarios: {
      NORMAL: "✅ Normal Collaboration: Within-Rater Calibrated (Auto-Graded)",
      FREE_RIDER: "🛡️ Free-Rider Consensus: Low Score + Date & Facts (Mediation Isolation)",
      NO_EVIDENCE: "⚠️ Missing Evidence: Low Score Without Date/Facts (Blocked by Gate 5)",
      ROSTER_FAIL: "🚨 Forged / Cross-Group ID or Email Mismatch (Blocked by Gate 2)",
      SELF_EVAL: "🚫 Self-Evaluation Attempt: Appraiser == Appraisee (Blocked by Gate 3)"
    },
    panelRbacTitle: "2. Segregation of Duties & Finite State Machine (FSM) View",
    tabs: {
      STUDENT: "Student",
      INSTRUCTOR: "Instructor",
      MEDIATOR: "Mediator",
      WITNESS: "External Witness"
    },
    thResource: "Controlled Google Workspace Resource",
    thAccess: "Effective Access Boundary for Active Role",
    resSheets: "📊 Raw Intake Queue & Roster Workbook (Sheets)",
    resVault: "📁 Confidential Mediation Dossier (Drive API v3 Broken-Inheritance)",
    resAudit: "🔐 Zero-PII Hash-Chained Audit Ledger (Audit_Log)",
    panelAuditTitle: "3. SHA-256 Tamper-Evident Audit Chain & 90-Day PDPO Crypto-Shredding",
    btnVerify: "🔍 Verify Hash Chain",
    btnTamper: "⚠️ Simulate Row 2 Tampering",
    btnRestore: "↩️ Restore Row 2",
    btnPurge: "🗑️ Simulate 90-Day PDPO Purge & Crypto-Shred",
    btnReset: "🔄 Reset Sandbox",
    auditHeaders: {
      seq: "Seq",
      eventType: "Event Type",
      group: "Group",
      actorHmac: "Actor HMAC-64",
      summary: "Zero-PII Summary",
      prevHash: "Prev Hash",
      chainHash: "Chain Hash (SHA-256)"
    },
    eventLabels: {
      DEMO_V32_INITIALIZED: "System Initialized",
      NORMAL_AUTO_GRADED: "Normal Auto-Graded",
      MEDIATION_FROZEN_PROVISIONED: "Mediation Frozen & Vault Created",
      FLAGGED_NO_EVIDENCE: "Gate 5 Blocked (No Evidence)",
      REJECTED_NOT_IN_ROSTER: "Gate 2 Blocked (Roster/Email Fail)",
      REJECTED_SELF_EVAL: "Gate 3 Blocked (Self-Eval)",
      SMALL_GROUP_MANUAL_REVIEW: "Small Group -> Manual Review",
      PDPO_PERMANENT_PURGE_COMPLETED: "90-Day PDPO Full-Plane Purge",
      TERM_CRYPTO_SHREDDED: "Term HMAC Key Crypto-Shredded"
    },
    perms: {
      studentSheets: "🔒 No Access (Asymmetric write-only via Google Form)",
      studentVault: "🔒 Invisible (Private Drive ACL prevents peer retaliation)",
      studentAudit: "🔒 No Access (Isolated via Execute-as-Me backend)",
      instSheets: "✅ Restricted Editor (Roster config & normal term closure)",
      instVaultActive: "✅ Authorized Editor (Auto-bypassed if group is in COI conflict map)",
      instVaultNone: "ℹ️ No Mediation Active (No confidential vault provisioned)",
      instVaultPurged: "🗑️ Permanently Removed via Drive API v3 (Skipped Trash)",
      instAudit: "⚠️ Viewable, constrained by SHA-256 chain & external witness",
      medSheets: "🔒 Least Privilege (No access to full class raw grade sheets)",
      medVaultActive: "✅ Scoped Editor to Single Case Dossier (Auto-Scrubbed Aliases)",
      medVaultNone: "🔒 No Access (Granted dynamically only upon MEDIATION_FROZEN)",
      medVaultPurged: "🗑️ Permanently Purged after Retention Period",
      medAudit: "🔒 Logs bilateral statement commitment & closure only",
      witSheets: "🔒 Zero Access (Isolated from all student PII)",
      witVault: "🔒 Zero Access (Isolated from mediation case contents)",
      witAudit: "✅ Receives daily zero-PII SHA-256 Root Hash witness digest"
    },
    notifications: {
      studentNormalTitle: (g) => `[Auto-Graded] ${g} Collaboration Within Normal Bounds`,
      studentNormalDesc: "Within-Rater Centering completed with low group dispersion. Individual contribution multipliers are bounded within [0.85, 1.10]; no intervention required.",
      studentMedTitle: (g) => `[Confidential Notice] Project Group (${g}) — Private Check-In`,
      studentMedDesc: "Significant divergence in contribution records was detected. Automated grading is frozen pending private bilateral consultation. Rater identities are never disclosed.",
      studentManualTitle: (g) => `[Manual Review] ${g} Small Group (n ≤ 2) Routed to Instructor`,
      studentManualDesc: "Groups of size n ≤ 2 lack statistical dispersion validity and k-anonymity; automated scoring is bypassed in favor of instructor review (MANUAL_REVIEW_REQUIRED).",
      studentBlockedTitle: (g, code) => `[Gate Blocked] ${g} Submission Rejected (${code})`,
      studentBlockedDesc: "Submission failed deterministic compliance gates (roster mismatch, self-evaluation, or low score lacking structured date/facts) and was excluded from group statistics.",
      studentPurgedTitle: "[PDPO Retention Complete] Term PII Redacted & Key Crypto-Shredded",
      studentPurgedDesc: "All 5 operational sheets were redacted to [REDACTED_PDPO], Drive vaults were permanently removed via API v3, and TERM_HMAC_KEY was destroyed while keeping the audit chain verifiable.",
      instTitle: (g, fsm) => `[Instructor View] Group ${g} Current State: ${fsm}`,
      instDescNormal: "Management by Exception applied: normal groups are auto-calibrated without manual review. Run closeNormalGroupsForTerm() at term end to start the 90-day retention timer.",
      instDescMed: "Grading is permanently frozen against auto-downgrade. Broken-inheritance Drive vault provisioned and state-gated Notification_Outbox dispatched.",
      instDescManual: "Small group (n ≤ 2) is protected from accidental normal closure; instructor must call resolveManualReview() with bounded multipliers.",
      instDescBlocked: "Invalid or unsubstantiated submission was intercepted pre-evaluation and logged to the zero-PII hash chain without contaminating group metrics.",
      medTitleActive: (g) => `[Mediator Vault] Group ${g} (Without Prejudice · Auto-Scrubbed)`,
      medDescActive: (scrubbed) => `Scrubbed dossier excerpt: "${scrubbed}". Audi Alteram Partem enforced: closeMediationCase() remains locked until logRespondentStatement() records the respondent's reply.`,
      medTitleIdle: "[Mediator Standby] No Frozen Mediation Dossier Active",
      medDescIdle: "Following least privilege, independent mediators receive Drive ACL access only after an anomaly transitions a group to MEDIATION_FROZEN.",
      witTitle: "[External Witness] Daily Zero-PII SHA-256 Root Hash Digest",
      witDesc: (hash, shredded) => `The independent witness inbox receives zero student PII—only the daily chain head fingerprint (${hash}...). ${shredded ? "Term HMAC key has been shredded; daemon digests continue using a fixed zero-PII identifier with 100% mathematical chain continuity." : "Any retroactive sheet alteration immediately breaks hash verification."}`
    },
    metaPrefix: {
      fsm: "FSM State",
      gate: "Gate Outcome",
      keyState: "Term Key Status",
      keyActive: "ACTIVE (64-hex HMAC)",
      keyShredded: "SHREDDED (TERM_SHREDDED=true)",
      witnessTarget: "Witness Inbox",
      chainLen: "Ledger Rows"
    },
    chainStatus: {
      intact: (n) => `✅ Hash Chain Intact (${n} rows · SHA-256 Verified)`,
      brokenPrev: (row) => `🚨 Chain Break: Row ${row} Prev_Hash Mismatch (Row Insert/Delete Suspected)`,
      tampered: (row) => `🚨 Tampering Detected: Row ${row} Recomputed SHA-256 Mismatch!`
    },
    footerCredit: "OrgDemo-PeerAppraisal-Mediation · Jacky Law (羅子淇) Open-Source Reference Implementation · Non-Certified Prototype",
    footerLinks: {
      repo: "GitHub Repository",
      compliance: "Compliance Scoping & Zero-AI",
      security: "Security & Legal Disclaimer"
    }
  }
};
