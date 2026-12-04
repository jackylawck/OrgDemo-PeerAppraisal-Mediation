"use strict";

window.PEER_APPRAISAL_I18N = {
  "zh-HK": {
    pageTitle: "OrgDemo-PeerAppraisal-Mediation | 校園小組互評與爭議處理參考示範",
    repoBadge: "OrgDemo-PeerAppraisal-Mediation · 教學參考原型 v3.2.0",
    langToggle: "English",
    heroTitle: "校園小組互評與「搭便車」爭議處理示範",
    heroSubtitle: "無需額外軟件費用，善用學校現有 Google 表單與試算表：自動核實同儕評分、保密調解分工爭議，並於學期後自動清除學生個資",
    pills: [
      "無需額外付費軟件",
      "零 AI（計分規則透明可查）",
      "防報復性打分與洩密",
      "90 天自動清除學生個資",
      "本頁為純瀏覽器互動體驗，不儲存資料"
    ],
    steps: [
      {
        title: "① 防止亂打分與跨組代填",
        desc: "自動核對班級名冊、禁止自己評自己；給極低分時必須寫明日期與具體事例，並自動校準各人評分寬嚴。"
      },
      {
        title: "② 遇爭議先凍結・保密約談",
        desc: "偵測到「搭便車」爭議時不會直接扣分，而是自動建立獨立保密檔案、隱藏真實姓名，讓老師先聽取雙方解釋。"
      },
      {
        title: "③ 應對成績上訴・免忘刪檔",
        desc: "所有處理步驟均有防偽紀錄可供查核；結案 90 天後自動清空學生姓名、電郵與評語，對齊香港私隱條例原則。"
      }
    ],
    panelIntakeTitle: "1. 選擇課堂情境試玩（模擬學生提交表單）",
    lblGroup: "選擇模擬小組",
    lblScenario: "選擇常見課堂狀況",
    lblEvidence: "學生填寫的具體事例（試試看右側如何自動隱藏真實姓名）",
    evidenceHint: "提示：你可以隨意修改句中的「Tony」或「黃嘉欣」，觀察系統如何自動換成匿名代號。",
    btnRun: "▶ 模擬學生提交並查看系統反應",
    defaultEvidence: "Tony 連續三次缺席會議，11月18日截止前未交付負責章節，由黃嘉欣協助補寫",
    groups: {
      G01: "[G01] 3 人常規組（Alex / Bella / Chris）",
      G02: "[G02] 3 人爭議組（Grace / Kevin / Tony）",
      G04: "[G04] 2 人極小組（Leo / Amy · 自動轉老師覆核）"
    },
    scenarios: {
      NORMAL: "✅ 分工正常：各組員評分平穩（系統自動計算微調分數）",
      FREE_RIDER: "🛡️ 懷疑搭便車：低分附日期與事例（暫緩計分並啟動保密約談）",
      NO_EVIDENCE: "⚠️ 情緒化低分：給極低分但沒寫日期或原因（系統自動攔截）",
      ROSTER_FAIL: "🚨 填錯或冒名：非該組學生或登入電郵不符（系統自動攔截）",
      SELF_EVAL: "🚫 自己評自己：評分人與被評人相同（系統自動攔截）"
    },
    panelRbacTitle: "2. 各方實際看到的畫面與權限（保障私隱）",
    fsmLabels: {
      OPEN: "待核實／已攔截",
      NORMAL_AUTO_GRADED: "正常結算・自動計分",
      MANUAL_REVIEW_REQUIRED: "兩人小組・轉老師覆核",
      MEDIATION_FROZEN: "爭議凍結・保密約談",
      PURGED_PDPO: "期滿已清除學生個資"
    },
    tabs: {
      STUDENT: "一般學生",
      INSTRUCTOR: "課程老師",
      MEDIATOR: "調解同事",
      WITNESS: "教務核數 (外部見證)"
    },
    thResource: "學校 Google Workspace 檔案",
    thAccess: "上方選定角色可否查看？",
    resSheets: "📊 全班原始評分與名冊（Google Sheets）",
    resVault: "📁 爭議小組保密檔案（Google Drive 獨立鎖定）",
    resAudit: "🔐 防竄改成績存證紀錄（供成績上訴查核）",
    panelAuditTitle: "3. 成績上訴防偽存證與 90 天自動清除個資示範",
    auditHelper: "💡 為什麼需要這一欄？若有學生質疑分數事後遭人改動，可按「檢查紀錄」即時核對防偽指紋；學期結束 90 天後，系統會自動遮蔽學生姓名與評語並銷毀配對密鑰，減輕老師忘記刪檔的私隱風險。",
    btnVerify: "🔍 檢查紀錄有否被改動",
    btnTamper: "⚠️ 模擬有人偷改第 2 筆紀錄",
    btnRestore: "↩️ 還原第 2 筆紀錄",
    btnPurge: "🗑️ 模擬 90 天後自動清除個資",
    btnReset: "🔄 重新開始示範",
    auditHeaders: {
      seq: "編號",
      eventType: "系統處理動作",
      group: "組別",
      actorHmac: "操作者匿名代號",
      summary: "紀錄摘要（不含學生個資）",
      prevHash: "前筆防偽指紋",
      chainHash: "本筆防偽指紋 (SHA-256)"
    },
    eventLabels: {
      DEMO_V32_INITIALIZED: "系統啟動準備就緒",
      NORMAL_AUTO_GRADED: "協作正常・自動計算微調分",
      MEDIATION_FROZEN_PROVISIONED: "爭議凍結・建立保密調解檔案",
      FLAGGED_NO_EVIDENCE: "已攔截（極低分欠缺具體事例）",
      REJECTED_NOT_IN_ROSTER: "已攔截（非該組名單或電郵不符）",
      REJECTED_SELF_EVAL: "已攔截（禁止自己評自己）",
      SMALL_GROUP_MANUAL_REVIEW: "兩人組轉交老師人工判斷",
      PDPO_PERMANENT_PURGE_COMPLETED: "結案滿 90 天・自動清空學生個資",
      TERM_CRYPTO_SHREDDED: "銷毀學期配對密鑰（不可逆去識別）"
    },
    perms: {
      studentSheets: "🔒 不可見（學生只能交表，看不到別人打什麼分）",
      studentVault: "🔒 不可見（獨立上鎖，防止組員互相報復）",
      studentAudit: "🔒 不可見（後台自動隔離）",
      instSheets: "✅ 可查看及維護班級名冊、執行學期結案",
      instVaultActive: "✅ 可查看該組保密檔案（如涉利益衝突會自動交給備援同事）",
      instVaultNone: "ℹ️ 此組無爭議，沒有建立保密檔案",
      instVaultPurged: "🗑️ 90 天期滿已從雲端硬碟永久刪除",
      instAudit: "⚠️ 可查看，但若私下改動紀錄會立即被核數指紋識破",
      medSheets: "🔒 不可見（遵循最小權限，無需看全班其他分數）",
      medVaultActive: "✅ 只可查看此爭議組的匿名檔案（正文已隱藏學生姓名）",
      medVaultNone: "🔒 不可見（只有發生爭議時才會自動開放單一個案）",
      medVaultPurged: "🗑️ 90 天期滿已自動清除",
      medAudit: "🔒 僅記錄調解陳述與結案時間，不存取全班紀錄",
      witSheets: "🔒 不可見（完全不接觸學生姓名與評語）",
      witVault: "🔒 不可見（完全不接觸爭議案情）",
      witAudit: "✅ 每日收到一封不含個資的防偽指紋摘要電郵作見證"
    },
    notifications: {
      studentNormalTitle: (g) => `【一般結果】${g} 組分工協作正常`,
      studentNormalDesc: "系統已自動校準同學間的評分寬嚴差異，個人分數會按正常幅度微調（0.85 至 1.10 倍），無需額外約談。",
      studentMedTitle: (g) => `【保密電郵通知】專題小組 (${g}) — 邀請個別了解進度`,
      studentMedDesc: "系統留意到組內對分工有較大分歧，因此先暫停自動扣分。老師會以中性措辭個別聯絡組員了解情況，絕不會透露是誰打低分。",
      studentManualTitle: (g) => `【老師覆核】${g} 為兩人小組，改由老師直接檢視`,
      studentManualDesc: "因為兩人組人數太少，不適合用統計公式自動加減分，亦難以匿名，系統已自動轉交課程老師人工評估。",
      studentBlockedTitle: (g, code) => `【系統攔截】${g} 組此筆提交未獲接納（${code}）`,
      studentBlockedDesc: "這筆提交未通過基本核實（例如填錯學號電郵、自己評自己，或給極低分卻沒寫日期與具體事例），系統已攔截且不會影響小組成績。",
      studentPurgedTitle: "【學期滿 90 天】所有學生個人資料已自動清除",
      studentPurgedDesc: "系統已把五張試算表的學生姓名、電郵與評語覆寫為 [REDACTED_PDPO]，保密檔案亦已永久刪除，免除老師忘記刪檔的私隱風險。",
      instTitle: (g, fsmText) => `【課程老師視角】${g} 組目前進度：${fsmText}`,
      instDescNormal: "省時原則：沒有爭議的小組由系統自動算分，老師無需逐組檢視；學期結束執行一次結案指令即開始 90 天保留倒數。",
      instDescMed: "系統已即時鎖定這組分數（防止被後續表單覆蓋），並自動建好獨立保密檔案及寄出中性約談通知，老師可專心處理這組個案。",
      instDescManual: "兩人小組不會被誤按一般結案，需由老師確認兩人貢獻比例後再手動輸入最終分數。",
      instDescBlocked: "違規或欠缺理由的低分提交已被系統自動擋下，防止情緒化報復打分污染成績，同時留存紀錄備查。",
      medTitleActive: (g) => `【調解同事視角】${g} 組保密檔案（系統已自動隱藏學生姓名）`,
      medDescActive: (scrubbed) => `自動去姓名後的評語摘錄：「${scrubbed}」。公平防呆鎖：系統強制必須先記錄被評學生的解釋，才容許按下正式結案。`,
      medTitleIdle: "【調解同事視角】目前沒有需要介入的爭議個案",
      medDescIdle: "保障學生私隱：只有當某組真正觸發分工爭議時，系統才會自動開通該單一組別的保密檔案權限。",
      witTitle: "【教務核數／外部見證】每日自動收到防偽指紋存證",
      witDesc: (hash, shredded) => `核數同事完全看不到學生姓名或分數，只留存當日紀錄尾端的防偽指紋（${hash}...）。${shredded ? "學期結束 90 天後，配對密鑰已銷毀，後續查核紀錄仍可 100% 驗證未被篡改。" : "日後如有成績上訴，只需比對指紋即可證明過程公開公正、絕無黑箱改分。"}`
    },
    metaPrefix: {
      fsm: "系統代碼",
      gate: "核實結果",
      keyState: "個資保護狀態",
      keyActive: "學期進行中（匿名雜湊啟用）",
      keyShredded: "90 天已清除（密鑰已銷毀）",
      witnessTarget: "見證信箱",
      chainLen: "累計存證筆數"
    },
    chainStatus: {
      intact: (n) => `✅ 檢查通過：共 ${n} 筆紀錄完整無缺，沒有被私下修改`,
      brokenPrev: (row) => `🚨 異常警報：第 ${row} 筆紀錄與上一筆銜接斷裂（疑遭插入或刪行）`,
      tampered: (row) => `🚨 偵測到改動：第 ${row} 筆紀錄內容與原本防偽指紋不符！`
    },
    footerCredit: "OrgDemo-PeerAppraisal-Mediation · 開源教學管治參考實作 · 非官方認證之架構示範原型",
    footerLinks: {
      repo: "GitHub 儲存庫與完整部署指南",
      compliance: "法規適用與零 AI 聲明",
      security: "安全邊界與免責聲明"
    }
  },

  en: {
    pageTitle: "OrgDemo-PeerAppraisal-Mediation | Academic Peer Evaluation & Mediation Demo",
    repoBadge: "OrgDemo-PeerAppraisal-Mediation · Reference Prototype v3.2.0",
    langToggle: "繁體中文",
    heroTitle: "Academic Peer Evaluation & Free-Rider Mediation Demo",
    heroSubtitle: "Zero extra software cost using your school's existing Google Forms & Sheets: verify peer scores fairly, mediate disputes privately, and auto-purge student data after term end",
    pills: [
      "Zero Extra Software Cost",
      "Zero AI (Transparent Rules)",
      "Prevents Retaliatory Scoring",
      "90-Day Auto Privacy Cleanup",
      "Browser-Only Sandbox (No Data Saved)"
    ],
    steps: [
      {
        title: "1. Block Unfair or Fake Submissions",
        desc: "Checks class rosters, blocks self-scoring, requires dates & facts for very low marks, and adjusts for strict vs. lenient student graders."
      },
      {
        title: "2. Freeze Disputes & Mediate Privately",
        desc: "When free-riding is flagged, auto-deductions pause immediately. A private dossier hides student names so teachers can hear both sides first."
      },
      {
        title: "3. Appeal-Proof Logs & Auto-Deletion",
        desc: "Every step is tamper-evident in case of grade appeals. 90 days after closure, student names, emails, and comments are automatically wiped."
      }
    ],
    panelIntakeTitle: "1. Try a Classroom Scenario (Simulate Form Submission)",
    lblGroup: "Select Sample Project Group",
    lblScenario: "Select Common Classroom Situation",
    lblEvidence: "Sample Student Comment (Watch names auto-hide on the right)",
    evidenceHint: "Tip: Try editing 'Tony' or 'Grace' below to see how the private dossier automatically swaps real names for aliases.",
    btnRun: "▶ Simulate Submission & See System Response",
    defaultEvidence: "Tony missed 3 consecutive meetings and failed to deliver the assigned section by Nov 18; Grace covered the work.",
    groups: {
      G01: "[G01] 3-Student Normal Group (Alex / Bella / Chris)",
      G02: "[G02] 3-Student Dispute Group (Grace / Kevin / Tony)",
      G04: "[G04] 2-Student Pair (Leo / Amy · Auto Teacher Review)"
    },
    scenarios: {
      NORMAL: "✅ Healthy Teamwork: Consistent scores (Auto-adjusts grade fairly)",
      FREE_RIDER: "🛡️ Suspected Free-Rider: Low score + date & facts (Freezes grade for mediation)",
      NO_EVIDENCE: "⚠️ Emotional Low Score: Very low mark with no date/facts (Auto-blocked)",
      ROSTER_FAIL: "🚨 Wrong Group / Impersonation: Not in roster or email mismatch (Auto-blocked)",
      SELF_EVAL: "🚫 Self-Scoring Attempt: Student rates themselves (Auto-blocked)"
    },
    panelRbacTitle: "2. Who Sees What? (Privacy & Role Boundaries)",
    fsmLabels: {
      OPEN: "Pending / Blocked",
      NORMAL_AUTO_GRADED: "Normal · Auto-Graded",
      MANUAL_REVIEW_REQUIRED: "2-Student Pair · Teacher Review",
      MEDIATION_FROZEN: "Dispute Frozen · Private Mediation",
      PURGED_PDPO: "90-Day Student Data Purged"
    },
    tabs: {
      STUDENT: "Student",
      INSTRUCTOR: "Teacher / Instructor",
      MEDIATOR: "Mediator",
      WITNESS: "QA / External Witness"
    },
    thResource: "School Google Workspace Resource",
    thAccess: "Can the Selected Role Access This?",
    resSheets: "📊 Raw Class Scores & Roster (Google Sheets)",
    resVault: "📁 Private Dispute Folder (Locked Google Drive)",
    resAudit: "🔐 Tamper-Evident Appeal Record (Audit Log)",
    panelAuditTitle: "3. Grade-Appeal Proof & 90-Day Privacy Auto-Cleanup",
    auditHelper: "💡 Why does this matter? If a student appeals a grade claiming scores were quietly altered, click 'Verify Records' to prove integrity. 90 days after closure, student names and comments are wiped automatically so staff never forget to delete old files.",
    btnVerify: "🔍 Verify Records Were Not Altered",
    btnTamper: "⚠️ Simulate Unauthorized Edit on Row 2",
    btnRestore: "↩️ Restore Row 2",
    btnPurge: "🗑️ Simulate 90-Day Privacy Auto-Cleanup",
    btnReset: "🔄 Reset Demo",
    auditHeaders: {
      seq: "#",
      eventType: "System Action",
      group: "Group",
      actorHmac: "Anonymous Actor ID",
      summary: "Record Summary (Zero Student PII)",
      prevHash: "Previous Seal",
      chainHash: "Current Seal (SHA-256)"
    },
    eventLabels: {
      DEMO_V32_INITIALIZED: "System Ready",
      NORMAL_AUTO_GRADED: "Normal · Auto-Graded",
      MEDIATION_FROZEN_PROVISIONED: "Frozen · Private Dossier Created",
      FLAGGED_NO_EVIDENCE: "Blocked (Low Score Missing Facts)",
      REJECTED_NOT_IN_ROSTER: "Blocked (Not in Group / Email Mismatch)",
      REJECTED_SELF_EVAL: "Blocked (Self-Evaluation)",
      SMALL_GROUP_MANUAL_REVIEW: "2-Student Pair -> Teacher Review",
      PDPO_PERMANENT_PURGE_COMPLETED: "90-Day Student Data Redacted & Deleted",
      TERM_CRYPTO_SHREDDED: "Term Lookup Key Destroyed (Irreversible)"
    },
    perms: {
      studentSheets: "🔒 Hidden (Students can only submit forms, never view others' scores)",
      studentVault: "🔒 Hidden (Locked folder prevents peer conflict or retaliation)",
      studentAudit: "🔒 Hidden (Isolated backend)",
      instSheets: "✅ Editor (Manages class roster & closes term grades)",
      instVaultActive: "✅ Authorized Access (Auto-bypassed if conflict of interest is flagged)",
      instVaultNone: "ℹ️ No dispute active — no private folder created",
      instVaultPurged: "🗑️ Permanently deleted from Google Drive after 90 days",
      instAudit: "⚠️ Viewable, but any retroactive edit breaks the QA verification seal",
      medSheets: "🔒 Hidden (Least privilege — no access to unrelated class grades)",
      medVaultActive: "✅ Scoped access to this single anonymized dispute dossier only",
      medVaultNone: "🔒 Hidden (Granted only when a group enters private mediation)",
      medVaultPurged: "🗑️ Automatically cleared after 90-day retention period",
      medAudit: "🔒 Logs mediation hearing & closure only",
      witSheets: "🔒 Zero Access (Never sees student names or comments)",
      witVault: "🔒 Zero Access (Never sees dispute details)",
      witAudit: "✅ Receives daily zero-PII verification seal email for independent proof"
    },
    notifications: {
      studentNormalTitle: (g) => `[Normal Result] Group ${g} Teamwork Within Healthy Range`,
      studentNormalDesc: "Scores were calibrated for strict vs. lenient grading habits. Individual marks adjust smoothly within 0.85x–1.10x with no meetings needed.",
      studentMedTitle: (g) => `[Confidential Email] Group ${g} — Private Check-In Invitation`,
      studentMedDesc: "Significant differences in teamwork feedback were noted, so automated deductions are paused. Staff will speak privately with each member without ever revealing who gave low marks.",
      studentManualTitle: (g) => `[Teacher Review] Group ${g} (2-Student Pair) Routed to Instructor`,
      studentManualDesc: "Two-student pairs are too small for anonymous statistics, so automated adjustment is skipped and handed directly to the course teacher.",
      studentBlockedTitle: (g, code) => `[Blocked] Group ${g} Submission Not Accepted (${code})`,
      studentBlockedDesc: "This submission failed basic fairness checks (wrong roster email, self-scoring, or very low mark without a date and factual reason) and will not affect group grades.",
      studentPurgedTitle: "[90-Day Cleanup Complete] Student Personal Data Automatically Wiped",
      studentPurgedDesc: "Names, emails, and comments across all 5 sheets were overwritten with [REDACTED_PDPO], private Drive folders were permanently deleted, and lookup keys were destroyed.",
      instTitle: (g, fsmText) => `[Teacher View] Group ${g} Status: ${fsmText}`,
      instDescNormal: "Time-saving exception handling: healthy groups are calculated automatically without manual work. Closing the term starts the 90-day privacy countdown.",
      instDescMed: "Group scores are locked against accidental overwrite. A private, anonymized dossier has been created and neutral check-in emails queued so you only focus on exception cases.",
      instDescManual: "Two-student pairs are protected from bulk auto-closure; the teacher enters final contribution adjustments directly.",
      instDescBlocked: "Invalid or unsupported low scores were caught automatically before skewing group averages, while keeping an appeal-ready record.",
      medTitleActive: (g) => `[Mediator View] Group ${g} Private Dossier (Real Names Auto-Hidden)`,
      medDescActive: (scrubbed) => `Auto-anonymized excerpt: "${scrubbed}". Fairness lock: the system requires recording the student's response before the case can be closed.`,
      medTitleIdle: "[Mediator View] No Active Dispute Case",
      medDescIdle: "To protect privacy, mediators receive access to a case folder only when a group actually triggers a dispute freeze.",
      witTitle: "[QA / External Witness] Daily Zero-PII Integrity Seal",
      witDesc: (hash, shredded) => `QA staff never see student names or grades—only the daily verification seal (${hash}...). ${shredded ? "After the 90-day key cleanup, historical logs remain 100% verifiable against tampering." : "During any future grade appeal, matching this seal proves no records were altered."}`
    },
    metaPrefix: {
      fsm: "System Code",
      gate: "Check Result",
      keyState: "Privacy Status",
      keyActive: "Active Term (Anonymous Hash On)",
      keyShredded: "90-Day Purged (Lookup Key Destroyed)",
      witnessTarget: "Witness Inbox",
      chainLen: "Total Logged Steps"
    },
    chainStatus: {
      intact: (n) => `✅ Verified: All ${n} records are intact and unaltered`,
      brokenPrev: (row) => `🚨 Alert: Row ${row} link broken (row insertion or deletion suspected)`,
      tampered: (row) => `🚨 Tampering Detected: Row ${row} content no longer matches its original seal!`
    },
    footerCredit: "OrgDemo-PeerAppraisal-Mediation · Open-Source Educational Governance Reference Prototype · Non-Certified",
    footerLinks: {
      repo: "GitHub Repository & Setup Guide",
      compliance: "Compliance Scoping & Zero-AI",
      security: "Security & Legal Disclaimer"
    }
  }
};
