/**
 * ============================================================================
 * OrgDemo-PeerAppraisal-Mediation (v3.2.0 Reference Implementation)
 * 校園小組互評與爭議調解系統（零授權、可審計、Governance-as-Code 參考原型）
 * ============================================================================
 * 架構與控制項收口摘要：
 * [P0]   1. 補齊 MEDIATION_PENDING_PROVISION 窗口期補充證據（不提前晉升 ＋ 建檔全收錄 ＋ 附掛失敗回退）
 * [P1-1] 2. Outbox 強制狀態門控：僅 MEDIATION_FROZEN 組別允許派送約談郵件
 * [P1-2] 3. Case_Governance 新增 Pending_Folder_ID：Drive 建檔失敗復用資料夾，杜絕孤兒累積
 * [P1-3] 4. Drive API v3 永久刪除（跳過回收桶）；降級至回收桶時禁止標記 PURGED_PDPO
 * [P1-4] 5. 新增 resolveManualReview()；closeNormalGroupsForTerm() 絕不誤關 MANUAL_REVIEW_REQUIRED
 * [P1-5] 6. 調解與人工覆核乘數強制範圍校驗 ＋ Evaluation_Summary Upsert 補齊缺列
 * [P1-6] 7. enforceRetentionPolicy() 自動對帳 Roster 缺失組別並發未結案逾期告警
 * [P1-7] 8. 新增 PURGE_PARTIAL_PENDING 狀態：Form 或 Drive 永久刪除失敗不誤報完成，自動重試並告警
 * [P2]   9. 卷宗正文自動姓名→代號脫敏、64-hex HMAC 陳述承諾、全欄位對稱正規化、嚴格非破壞性配置
 * [UX]  10. 全系統郵件採用全形中文主旨並注入寄件人顯示名稱（Sender Display Name），降低垃圾郵件誤判率
 */

const SCHEMA_VERSION = "3.2.0";
const GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";
const SYSTEM_DAEMON_FIXED_HASH = "SYSTEM_DAEMON_NO_PII_0000000000000000000000000000000000000000000";
const SYSTEM_ACTORS = new Set([
  "SYSTEM", "BATCH_ENGINE", "GOVERNANCE_ENGINE", "MAIL_ENGINE",
  "WITNESS_DAEMON", "RETENTION_DAEMON", "OUTBOX_WORKER", "ADMIN", "INSTRUCTOR"
]);

const SHEETS = {
  RESPONSES: "Form_Responses",
  ROSTER: "Roster_Config",
  GOVERNANCE: "Case_Governance",
  SUMMARY: "Evaluation_Summary",
  OUTBOX: "Notification_Outbox",
  AUDIT: "Audit_Log"
};

const FSM = {
  OPEN: "OPEN",
  NORMAL_AUTO_GRADED: "NORMAL_AUTO_GRADED",
  MANUAL_REVIEW_REQUIRED: "MANUAL_REVIEW_REQUIRED",
  MEDIATION_PENDING_PROVISION: "MEDIATION_PENDING_PROVISION",
  MEDIATION_FROZEN: "MEDIATION_FROZEN",
  CLOSED_NORMAL: "CLOSED_NORMAL",
  CLOSED_MEDIATED: "CLOSED_MEDIATED",
  PURGE_PARTIAL_PENDING: "PURGE_PARTIAL_PENDING",
  PURGED_PDPO: "PURGED_PDPO"
};

let IS_LOCK_HELD = false;

// ============================================================================
// 一、 安全配置管理 (P2：所有鍵含 overrides 皆須 forceOverwrite=true 始得覆寫)
// ============================================================================

function getRuntimeConfig() {
  const props = PropertiesService.getScriptProperties().getProperties();
  let coiMap = {};
  try {
    coiMap = props.COI_CONFLICT_GROUPS ? JSON.parse(props.COI_CONFLICT_GROUPS) : {};
  } catch (e) {
    coiMap = {};
  }

  return {
    ENVIRONMENT: (props.ENVIRONMENT || "STAGING").toUpperCase(),
    INSTRUCTOR_EMAIL: props.INSTRUCTOR_EMAIL || "",
    MEDIATOR_EMAIL: props.MEDIATOR_EMAIL || "",
    BACKUP_ARBITER_EMAIL: props.BACKUP_ARBITER_EMAIL || "",
    EXTERNAL_WITNESS_EMAIL: props.EXTERNAL_WITNESS_EMAIL || "",
    LINKED_FORM_ID: props.LINKED_FORM_ID || "",
    FORM_GROUP_ITEM_TITLE: props.FORM_GROUP_ITEM_TITLE || "組別編號",
    ROOT_CASE_FOLDER_NAME: props.ROOT_CASE_FOLDER_NAME || "OrgDemo_PeerAppraisal_Vault_v32",
    COI_CONFLICT_GROUPS: coiMap,

    SAMPLE_SD_THRESHOLD: Number(props.SAMPLE_SD_THRESHOLD || 1.05),
    MAD_THRESHOLD: Number(props.MAD_THRESHOLD || 0.75),
    MIN_RATED_MEMBERS_FOR_DISPERSION: Number(props.MIN_RATED_MEMBERS_FOR_DISPERSION || 3),
    FREE_RIDER_SCORE_THRESHOLD: Number(props.FREE_RIDER_SCORE_THRESHOLD || 2.2),
    MIN_LOW_RATINGS_COUNT: Number(props.MIN_LOW_RATINGS_COUNT || 2),
    MIN_EVIDENCE_LENGTH: Number(props.MIN_EVIDENCE_LENGTH || 15),
    MIN_MULTIPLIER: Number(props.MIN_MULTIPLIER || 0.85),
    MAX_MULTIPLIER: Number(props.MAX_MULTIPLIER || 1.10),
    MEDIATION_MIN_MULTIPLIER: Number(props.MEDIATION_MIN_MULTIPLIER !== undefined ? props.MEDIATION_MIN_MULTIPLIER : 0.0),
    MEDIATION_MAX_MULTIPLIER: Number(props.MEDIATION_MAX_MULTIPLIER || 1.20),

    VERIFY_EMAIL_MATCH: (props.VERIFY_EMAIL_MATCH || "true") === "true",
    DRY_RUN_MODE: (props.DRY_RUN_MODE || "true") === "true",
    RETENTION_DAYS: Number(props.RETENTION_DAYS || 90),
    OVERDUE_MEDIATION_DAYS: Number(props.OVERDUE_MEDIATION_DAYS || 21),
    UNCLOSED_OPEN_ALERT_DAYS: Number(props.UNCLOSED_OPEN_ALERT_DAYS || 45),
    MIN_GMAIL_QUOTA_BUFFER: Number(props.MIN_GMAIL_QUOTA_BUFFER || 5),
    MAX_OUTBOX_RETRIES: Number(props.MAX_OUTBOX_RETRIES || 5),
    TERM_SHREDDED: (props.TERM_SHREDDED || "false") === "true"
  };
}

/**
 * 嚴格非破壞性設定：未傳 forceOverwrite=true 時，任何既有鍵（含 overrides）皆不會被覆寫
 */
function configureRuntimeProperties(overrides, forceOverwrite) {
  const props = PropertiesService.getScriptProperties();
  const existing = props.getProperties();
  const defaults = {
    SCHEMA_VERSION: SCHEMA_VERSION,
    ENVIRONMENT: "STAGING",
    INSTRUCTOR_EMAIL: "instructor@orgdemo.example",
    MEDIATOR_EMAIL: "mediator@orgdemo.example",
    BACKUP_ARBITER_EMAIL: "arbiter@orgdemo.example",
    EXTERNAL_WITNESS_EMAIL: "witness@orgdemo.example",
    LINKED_FORM_ID: "",
    FORM_GROUP_ITEM_TITLE: "組別編號",
    DRY_RUN_MODE: "true",
    VERIFY_EMAIL_MATCH: "true",
    TERM_SHREDDED: "false",
    COI_CONFLICT_GROUPS: JSON.stringify({})
  };

  const mergedCandidate = Object.assign({}, defaults, overrides || {});
  const toWrite = {};
  Object.keys(mergedCandidate).forEach(k => {
    if (forceOverwrite === true || existing[k] === undefined) {
      toWrite[k] = String(mergedCandidate[k]);
    }
  });
  if (Object.keys(toWrite).length > 0) {
    props.setProperties(toWrite);
  }
}

function startNewTermCryptoEpoch() {
  return withGlobalLock(() => {
    const props = PropertiesService.getScriptProperties();
    const newKey = Utilities.getUuid() + "-" + Utilities.getUuid() + "-" + Date.now();
    props.setProperties({ TERM_HMAC_KEY: newKey, TERM_SHREDDED: "false" });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    appendAuditEventsBatch(ss, [{
      eventType: "NEW_TERM_CRYPTO_EPOCH",
      groupId: "SYSTEM",
      rawActor: "ADMIN",
      zeroPiiSummary: `Schema=${SCHEMA_VERSION};TermKeyRotated=True`
    }]);
    return { status: "NEW_TERM_KEY_READY" };
  });
}

// ============================================================================
// 二、 全局原子排他鎖 (可重入 ＋ flush 強制刷盤)
// ============================================================================

function withGlobalLock(fn) {
  if (IS_LOCK_HELD) return fn();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) {
    throw new Error("LOCK_TIMEOUT: 另一治理排程執行中，本次安全略過。");
  }
  IS_LOCK_HELD = true;
  try {
    const result = fn();
    SpreadsheetApp.flush();
    return result;
  } finally {
    IS_LOCK_HELD = false;
    lock.releaseLock();
  }
}

// ============================================================================
// 三、 兩階段異步批次引擎 (待建檔期補充證據絕不遺失)
// ============================================================================

function processBatchQueue() {
  return withGlobalLock(() => {
    const cfg = getRuntimeConfig();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const respSheet = ss.getSheetByName(SHEETS.RESPONSES);
    const rosterSheet = ss.getSheetByName(SHEETS.ROSTER);
    const govSheet = ss.getSheetByName(SHEETS.GOVERNANCE);
    const sumSheet = ss.getSheetByName(SHEETS.SUMMARY);
    const outboxSheet = ss.getSheetByName(SHEETS.OUTBOX);

    if (!respSheet || !rosterSheet || !govSheet || !sumSheet || !outboxSheet) {
      throw new Error("MISSING_SCHEMA: 請先執行 setupClassroomDemoV32() 初始化工作表。");
    }

    const lastRespRow = respSheet.getLastRow();
    if (lastRespRow <= 1) {
      processOutboxAndProvisioning();
      return { validated: 0, evaluatedGroups: 0 };
    }

    const rosterRows = rosterSheet.getLastRow() > 1 ? rosterSheet.getRange(2, 1, rosterSheet.getLastRow() - 1, 5).getValues() : [];
    const respRows = respSheet.getRange(2, 1, lastRespRow - 1, 13).getValues();
    const govRows = govSheet.getLastRow() > 1 ? govSheet.getRange(2, 1, govSheet.getLastRow() - 1, 13).getValues() : [];

    const rosterByGroup = buildRosterIndex(rosterRows);
    const govMap = buildGovMap(govRows);

    const seenPairs = new Set();
    const groupsPendingEval = new Set();

    for (let i = 0; i < respRows.length; i++) {
      const st = String(respRows[i][10] || "").trim().toUpperCase();
      if (["PROCESSED", "PROCESSED_APPENDED_TO_CASE", "VALIDATED_PENDING_EVAL"].includes(st)) {
        seenPairs.add(buildPairKey(respRows[i][2], respRows[i][3], respRows[i][4]));
      }
      if (st === "VALIDATED_PENDING_EVAL") {
        groupsPendingEval.add(String(respRows[i][2] || "").trim().toUpperCase());
      }
    }

    const auditBuffer = [];
    const newOutboxRows = [];
    let respChanged = false;
    let validatedCount = 0;
    const nowUtc = getUtcTimestamp();

    // ---------------- Phase A：五道閘門校驗 -> VALIDATED_PENDING_EVAL ----------------
    for (let i = 0; i < respRows.length; i++) {
      const rowNum = i + 2;
      const curStatus = String(respRows[i][10] || "").trim().toUpperCase();
      if (curStatus !== "" && curStatus !== "PENDING") continue;

      try {
        const submitterEmail = String(respRows[i][1] || "").trim().toLowerCase();
        const groupId = String(respRows[i][2] || "").trim().toUpperCase();
        const appraiserId = String(respRows[i][3] || "").trim().toLowerCase();
        const appraiseeId = String(respRows[i][4] || "").trim().toLowerCase();
        const s1 = Number(respRows[i][5]);
        const s2 = Number(respRows[i][6]);
        const s3 = Number(respRows[i][7]);
        const incidentDateRaw = respRows[i][8];
        const evidence = String(respRows[i][9] || "").trim();

        const avgScore = Number(((s1 + s2 + s3) / 3).toFixed(2));
        const pairKey = buildPairKey(groupId, appraiserId, appraiseeId);
        const groupRoster = rosterByGroup[groupId];
        const existingGov = govMap[groupId];

        let newStatus = "VALIDATED_PENDING_EVAL";
        let auditEvent = "SUBMISSION_VALIDATED";
        let zeroPiiNote = `Row=${rowNum};Phase=A;Avg=${avgScore}`;

        if (existingGov && [FSM.CLOSED_NORMAL, FSM.CLOSED_MEDIATED, FSM.PURGE_PARTIAL_PENDING, FSM.PURGED_PDPO].includes(existingGov.state)) {
          newStatus = "REJECTED_GROUP_CLOSED";
          auditEvent = "REJECTED_GROUP_CLOSED";
          zeroPiiNote = `Row=${rowNum};Reason=GroupClosed`;
        } else if (!groupId || !appraiserId || !appraiseeId || !isValidScore(s1) || !isValidScore(s2) || !isValidScore(s3)) {
          newStatus = "REJECTED_INVALID_DATA";
          auditEvent = "REJECTED_INVALID_DATA";
          zeroPiiNote = `Row=${rowNum};Reason=InvalidFieldsOrScore`;
        } else if (!groupRoster || !groupRoster.byId[appraiserId] || !groupRoster.byId[appraiseeId]) {
          newStatus = "REJECTED_NOT_IN_ROSTER";
          auditEvent = "REJECTED_NOT_IN_ROSTER";
          zeroPiiNote = `Row=${rowNum};Reason=NotInRoster`;
        } else if (cfg.VERIFY_EMAIL_MATCH && groupRoster.byId[appraiserId].email !== submitterEmail) {
          newStatus = "REJECTED_IDENTITY_MISMATCH";
          auditEvent = "REJECTED_IDENTITY_MISMATCH";
          zeroPiiNote = `Row=${rowNum};Reason=EmailMismatch`;
        } else if (appraiserId === appraiseeId) {
          newStatus = "REJECTED_SELF_EVAL";
          auditEvent = "REJECTED_SELF_EVAL";
          zeroPiiNote = `Row=${rowNum};Reason=SelfEval`;
        } else if (seenPairs.has(pairKey)) {
          newStatus = "REJECTED_DUPLICATE";
          auditEvent = "REJECTED_DUPLICATE";
          zeroPiiNote = `Row=${rowNum};Reason=DuplicatePair`;
        } else if (avgScore <= cfg.FREE_RIDER_SCORE_THRESHOLD && !passesStructuredEvidenceGate(incidentDateRaw, evidence, cfg)) {
          newStatus = "FLAGGED_NO_EVIDENCE";
          auditEvent = "FLAGGED_NO_EVIDENCE";
          zeroPiiNote = `Row=${rowNum};Reason=MissingStructuredEvidence`;
        } else {
          seenPairs.add(pairKey);
          groupsPendingEval.add(groupId);
          validatedCount++;
        }

        respRows[i][10] = newStatus;
        respRows[i][11] = nowUtc;
        respRows[i][12] = "";
        respChanged = true;

        auditBuffer.push({
          eventType: auditEvent,
          groupId: groupId || "UNKNOWN",
          rawActor: submitterEmail || "ANONYMOUS",
          zeroPiiSummary: zeroPiiNote
        });
      } catch (rowErr) {
        respRows[i][10] = "SYSTEM_ERROR_DLQ";
        respRows[i][11] = nowUtc;
        respRows[i][12] = "GATE_ERROR: " + sanitizeErrorMessage(rowErr);
        respChanged = true;
        auditBuffer.push({
          eventType: "SYSTEM_ERROR_DLQ",
          groupId: "SYSTEM",
          rawActor: "BATCH_ENGINE",
          zeroPiiSummary: `Row=${rowNum};Stage=GateValidation`
        });
      }
    }

    if (respChanged) {
      respSheet.getRange(2, 11, respRows.length, 3).setValues(respRows.map(r => [r[10], r[11], r[12]]));
    }

    // ---------------- Phase B：Per-Group 隔離評估 ----------------
    let evaluatedGroupsCount = 0;
    if (groupsPendingEval.size > 0) {
      const existingSumRows = sumSheet.getLastRow() > 1 ? sumSheet.getRange(2, 1, sumSheet.getLastRow() - 1, 12).getValues() : [];
      const succeededGroups = new Set();
      const newSumRowsByGroup = {};
      let respPromotedInPhaseB = false;

      groupsPendingEval.forEach(groupId => {
        try {
          const existingGov = govMap[groupId];

          if (existingGov && existingGov.state === FSM.MEDIATION_PENDING_PROVISION) {
            return;
          }

          if (existingGov && existingGov.state === FSM.MEDIATION_FROZEN) {
            if (!existingGov.dossierDocId) return;
            let appendedCount = 0;
            for (let i = 0; i < respRows.length; i++) {
              if (String(respRows[i][2]).trim().toUpperCase() === groupId && String(respRows[i][10]) === "VALIDATED_PENDING_EVAL") {
                const avg = Number(((Number(respRows[i][5]) + Number(respRows[i][6]) + Number(respRows[i][7])) / 3).toFixed(2));
                const ok = appendSupplementalEvidenceToDossier(
                  existingGov.dossierDocId, rosterByGroup[groupId], String(respRows[i][4]).toLowerCase(), avg, respRows[i][8], String(respRows[i][9])
                );
                if (ok) {
                  respRows[i][10] = "PROCESSED_APPENDED_TO_CASE";
                  respRows[i][11] = nowUtc;
                  respPromotedInPhaseB = true;
                  appendedCount++;
                }
              }
            }
            if (appendedCount > 0) {
              auditBuffer.push({
                eventType: "SUPPLEMENTAL_EVIDENCE_APPENDED",
                groupId: groupId,
                rawActor: "GOVERNANCE_ENGINE",
                zeroPiiSummary: `AppendedCount=${appendedCount}`
              });
              evaluatedGroupsCount++;
            }
            return;
          }

          const evalOut = evaluateGroupInMemoryV32(groupId, rosterByGroup[groupId], respRows, govMap, cfg, auditBuffer, newOutboxRows, nowUtc);
          if (evalOut) {
            newSumRowsByGroup[groupId] = evalOut.summaryRows;
            succeededGroups.add(groupId);
            if (govMap[groupId].state !== FSM.MEDIATION_PENDING_PROVISION) {
              for (let i = 0; i < respRows.length; i++) {
                if (String(respRows[i][2]).trim().toUpperCase() === groupId && String(respRows[i][10]) === "VALIDATED_PENDING_EVAL") {
                  respRows[i][10] = "PROCESSED";
                  respRows[i][11] = nowUtc;
                  respPromotedInPhaseB = true;
                }
              }
            }
            evaluatedGroupsCount++;
          }
        } catch (grpErr) {
          auditBuffer.push({
            eventType: "GROUP_EVAL_DEFERRED_ERROR",
            groupId: groupId,
            rawActor: "BATCH_ENGINE",
            zeroPiiSummary: "GroupEvalFailed;RetainedPendingEvalForRetry"
          });
        }
      });

      if (succeededGroups.size > 0) {
        const retainedSumRows = existingSumRows.filter(r => !succeededGroups.has(String(r[0]).trim().toUpperCase()));
        let combinedSum = retainedSumRows;
        succeededGroups.forEach(gid => { combinedSum = combinedSum.concat(newSumRowsByGroup[gid] || []); });

        writeSheetBatch(govSheet, serializeGovMap(govMap), 13);
        writeSheetBatch(sumSheet, combinedSum, 12);
        if (newOutboxRows.length > 0) appendRowsBatch(outboxSheet, newOutboxRows, 9);
      }
      if (respPromotedInPhaseB) {
        respSheet.getRange(2, 11, respRows.length, 3).setValues(respRows.map(r => [r[10], r[11], r[12]]));
      }
    }

    appendAuditEventsBatch(ss, auditBuffer);

    // ---------------- Phase C：執行 Drive 原地建檔與 Outbox 狀態門控派送 ----------------
    processOutboxAndProvisioning();

    return { validated: validatedCount, evaluatedGroups: evaluatedGroupsCount };
  });
}

// ============================================================================
// 四、 穩健統計引擎 (Within-Rater Centering + Sample SD + MAD + n<=2 人工覆核)
// ============================================================================

function evaluateGroupInMemoryV32(groupId, groupRoster, allRespRows, govMap, cfg, auditBuffer, newOutboxRows, nowUtc) {
  if (!groupRoster || groupRoster.members.length === 0) return null;

  const currentGov = govMap[groupId] || createDefaultGovRecord(groupId, nowUtc);
  if ([FSM.MEDIATION_FROZEN, FSM.MEDIATION_PENDING_PROVISION, FSM.CLOSED_NORMAL, FSM.CLOSED_MEDIATED, FSM.PURGE_PARTIAL_PENDING, FSM.PURGED_PDPO].includes(currentGov.state)) {
    return null;
  }

  const validRatings = allRespRows
    .filter(r => String(r[2]).trim().toUpperCase() === groupId && ["PROCESSED", "VALIDATED_PENDING_EVAL"].includes(String(r[10]).trim().toUpperCase()))
    .map(r => ({
      appraiserId: String(r[3]).trim().toLowerCase(),
      appraiseeId: String(r[4]).trim().toLowerCase(),
      rawAvg: (Number(r[5]) + Number(r[6]) + Number(r[7])) / 3
    }));

  const overallMean = validRatings.length > 0 ? validRatings.reduce((s, r) => s + r.rawAvg, 0) / validRatings.length : 3.0;
  const ratingsByRater = {};
  validRatings.forEach(r => {
    if (!ratingsByRater[r.appraiserId]) ratingsByRater[r.appraiserId] = [];
    ratingsByRater[r.appraiserId].push(r.rawAvg);
  });

  const calibratedRatings = validRatings.map(r => {
    const rScores = ratingsByRater[r.appraiserId];
    let cal = r.rawAvg;
    if (rScores.length >= 2) {
      const rMean = rScores.reduce((a, b) => a + b, 0) / rScores.length;
      cal = clamp(r.rawAvg - rMean + overallMean, 1.0, 5.0);
    }
    return Object.assign({}, r, { calibratedAvg: Number(cal.toFixed(3)) });
  });

  const memberStats = groupRoster.members.map((member, idx) => {
    const aliasCode = "Member-" + String.fromCharCode(65 + idx);
    const received = calibratedRatings.filter(r => r.appraiseeId === member.studentId);
    const rawAvg = received.length > 0 ? Number((received.reduce((s, r) => s + r.rawAvg, 0) / received.length).toFixed(2)) : 0;
    const calAvg = received.length > 0 ? Number((received.reduce((s, r) => s + r.calibratedAvg, 0) / received.length).toFixed(2)) : 0;
    const calibratedLowCount = received.filter(r => r.calibratedAvg <= cfg.FREE_RIDER_SCORE_THRESHOLD).length;

    return {
      groupId: groupId, studentId: member.studentId, name: member.name,
      email: member.email, baseScore: member.baseScore, aliasCode: aliasCode,
      ratingCount: received.length, rawAvg: rawAvg, calAvg: calAvg, lowRatingsCount: calibratedLowCount
    };
  });

  const ratedCalAvgs = memberStats.filter(m => m.ratingCount > 0).map(m => m.calAvg);
  const sampleSd = calculateSampleStdDev(ratedCalAvgs);
  const groupMad = calculateMAD(ratedCalAvgs);

  if (groupRoster.members.length <= 2) {
    currentGov.state = FSM.MANUAL_REVIEW_REQUIRED;
    currentGov.sampleSd = sampleSd;
    currentGov.groupMad = groupMad;
    if (!currentGov.caseOpenedAt) currentGov.caseOpenedAt = nowUtc;
    govMap[groupId] = currentGov;
    auditBuffer.push({
      eventType: "SMALL_GROUP_MANUAL_REVIEW",
      groupId: groupId,
      rawActor: "GOVERNANCE_ENGINE",
      zeroPiiSummary: `GroupSize=${groupRoster.members.length};RequiresResolveManualReview`
    });
  } else {
    const freeRiders = memberStats.filter(m =>
      m.ratingCount > 0 && (
        (m.calAvg <= cfg.FREE_RIDER_SCORE_THRESHOLD && m.lowRatingsCount >= cfg.MIN_LOW_RATINGS_COUNT) ||
        (m.ratingCount >= 2 && m.lowRatingsCount === m.ratingCount)
      )
    );
    const dispersionTriggered =
      ratedCalAvgs.length >= cfg.MIN_RATED_MEMBERS_FOR_DISPERSION &&
      (sampleSd >= cfg.SAMPLE_SD_THRESHOLD || groupMad >= cfg.MAD_THRESHOLD);

    if (dispersionTriggered || freeRiders.length > 0) {
      const hasCoi = Boolean(cfg.COI_CONFLICT_GROUPS[groupId]);
      currentGov.state = FSM.MEDIATION_PENDING_PROVISION;
      currentGov.sampleSd = sampleSd;
      currentGov.groupMad = groupMad;
      currentGov.assignedMediator = hasCoi ? cfg.BACKUP_ARBITER_EMAIL : cfg.MEDIATOR_EMAIL;
      currentGov.caseOpenedAt = nowUtc;
      govMap[groupId] = currentGov;

      if (hasCoi) {
        auditBuffer.push({
          eventType: "COI_BYPASS_ROUTED",
          groupId: groupId,
          rawActor: "GOVERNANCE_ENGINE",
          zeroPiiSummary: "COI=True;AssignedBackupArbiter"
        });
      }

      const flaggedIds = new Set(freeRiders.map(f => f.studentId));
      memberStats.forEach(m => {
        const isFlagged = flaggedIds.has(m.studentId);
        const subject = isFlagged
          ? `【保密通知】專題研習 (${groupId}) — 個人分工進度個別約談`
          : `【保密通知】專題研習 (${groupId}) — 小組協作進度保密了解`;
        const body = isFlagged
          ? `${m.name} 同學你好：\n\n教學團隊在審核 ${groupId} 組互評紀錄時，留意到組內對分工進度存在顯著認知落差。為落實程序公義，系統已暫緩自動計分並邀請你進行 15 分鐘一對一保密會談。\n\n請於兩個工作天內回覆本電郵預約時段，並可攜帶你負責部分的檔案版本或討論紀錄作客觀說明。本程序全程保密（Without Prejudice）。\n\n課程教學與調解小組 謹啟`
          : `${m.name} 同學你好：\n\n感謝提交 ${groupId} 組互評與客觀實證。系統偵測到貴組存在顯著協作認知差異，現正按保密調解程序向各組員個別了解。\n\n所有分數均受匿名隔離保護；如有補充佐證紀錄，歡迎直接回覆本電郵。\n\n課程教學與調解小組 謹啟`;

        newOutboxRows.push([Utilities.getUuid(), groupId, m.aliasCode, m.email, subject, body, "PENDING", 0, nowUtc]);
      });

      auditBuffer.push({
        eventType: "MEDIATION_QUEUED_FOR_PROVISION",
        groupId: groupId,
        rawActor: "GOVERNANCE_ENGINE",
        zeroPiiSummary: `SampleSD=${sampleSd};MAD=${groupMad};OutboxQueued=${memberStats.length}`
      });
    } else {
      currentGov.state = FSM.NORMAL_AUTO_GRADED;
      currentGov.sampleSd = sampleSd;
      currentGov.groupMad = groupMad;
      govMap[groupId] = currentGov;
    }
  }

  const calGroupMean = ratedCalAvgs.length > 0 ? ratedCalAvgs.reduce((a, b) => a + b, 0) / ratedCalAvgs.length : 3.0;
  const summaryRows = memberStats.map(m => {
    let multiplier = "MANUAL_REVIEW";
    let finalScore = "MANUAL_REVIEW";

    if ([FSM.MEDIATION_PENDING_PROVISION, FSM.MEDIATION_FROZEN].includes(currentGov.state)) {
      multiplier = "FROZEN_MEDIATION";
      finalScore = "FROZEN_MEDIATION";
    } else if (currentGov.state === FSM.NORMAL_AUTO_GRADED) {
      if (m.ratingCount === 0) {
        multiplier = "NO_RATINGS";
        finalScore = "NO_RATINGS";
      } else {
        const bounded = clamp(m.calAvg / (calGroupMean || 1), cfg.MIN_MULTIPLIER, cfg.MAX_MULTIPLIER);
        multiplier = Number(bounded.toFixed(3));
        finalScore = Number(Math.min(100, m.baseScore * multiplier).toFixed(1));
      }
    }

    return [
      groupId, m.studentId, m.name, m.ratingCount,
      m.rawAvg, m.calAvg, m.lowRatingsCount, sampleSd,
      currentGov.state, multiplier, finalScore, nowUtc
    ];
  });

  return { summaryRows: summaryRows };
}

// ============================================================================
// 五、 Outbox 獨立側效應派送引擎 (郵件狀態門控、資料夾復用與寄件人顯示名稱)
// ============================================================================

function processOutboxAndProvisioning() {
  return withGlobalLock(() => {
    const cfg = getRuntimeConfig();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const govSheet = ss.getSheetByName(SHEETS.GOVERNANCE);
    const sumSheet = ss.getSheetByName(SHEETS.SUMMARY);
    const outboxSheet = ss.getSheetByName(SHEETS.OUTBOX);
    const rosterSheet = ss.getSheetByName(SHEETS.ROSTER);
    const respSheet = ss.getSheetByName(SHEETS.RESPONSES);

    const auditBuffer = [];
    const nowUtc = getUtcTimestamp();
    let govMap = {};

    if (govSheet && govSheet.getLastRow() > 1) {
      const govRows = govSheet.getRange(2, 1, govSheet.getLastRow() - 1, 13).getValues();
      govMap = buildGovMap(govRows);
      const pendingProvGroups = Object.keys(govMap).filter(g => govMap[g].state === FSM.MEDIATION_PENDING_PROVISION);

      if (pendingProvGroups.length > 0) {
        const rosterRows = rosterSheet.getLastRow() > 1 ? rosterSheet.getRange(2, 1, rosterSheet.getLastRow() - 1, 5).getValues() : [];
        const respRows = respSheet.getLastRow() > 1 ? respSheet.getRange(2, 1, respSheet.getLastRow() - 1, 13).getValues() : [];
        const rosterByGroup = buildRosterIndex(rosterRows);
        const transitionedToFrozen = new Set();
        let govDirty = false;
        let respDirty = false;

        pendingProvGroups.forEach(gid => {
          const rec = govMap[gid];
          try {
            const vault = provisionMediationVaultV32(gid, rec, rosterByGroup[gid], respRows, govSheet, govMap, cfg, auditBuffer);
            rec.state = FSM.MEDIATION_FROZEN;
            rec.pendingFolderId = "";
            rec.caseFolderUrl = vault.folderUrl;
            rec.dossierDocId = vault.dossierDocId;
            govMap[gid] = rec;
            transitionedToFrozen.add(gid);
            govDirty = true;

            for (let i = 0; i < respRows.length; i++) {
              if (String(respRows[i][2]).trim().toUpperCase() === gid && String(respRows[i][10]) === "VALIDATED_PENDING_EVAL") {
                respRows[i][10] = "PROCESSED";
                respRows[i][11] = nowUtc;
                respDirty = true;
              }
            }
          } catch (driveErr) {
            govDirty = true;
            auditBuffer.push({
              eventType: "DRIVE_PROVISION_RETRY_SCHEDULED",
              groupId: gid,
              rawActor: "OUTBOX_WORKER",
              zeroPiiSummary: "DriveProvisionFailed;FolderSavedForReuse"
            });
          }
        });

        if (govDirty) writeSheetBatch(govSheet, serializeGovMap(govMap), 13);
        if (respDirty) respSheet.getRange(2, 11, respRows.length, 3).setValues(respRows.map(r => [r[10], r[11], r[12]]));
        if (transitionedToFrozen.size > 0) {
          syncSummaryStateForGroups(sumSheet, transitionedToFrozen, FSM.MEDIATION_FROZEN, nowUtc);
        }
      }
    }

    if (outboxSheet && outboxSheet.getLastRow() > 1) {
      const outRows = outboxSheet.getRange(2, 1, outboxSheet.getLastRow() - 1, 9).getValues();
      let modified = false;
      let remainingQuota = MailApp.getRemainingDailyQuota();

      for (let i = 0; i < outRows.length; i++) {
        const status = String(outRows[i][6] || "").trim().toUpperCase();
        if (status !== "PENDING" && status !== "RETRY") continue;

        const gid = String(outRows[i][1] || "").trim().toUpperCase();
        if (!govMap[gid] || govMap[gid].state !== FSM.MEDIATION_FROZEN) {
          continue;
        }

        if (remainingQuota <= cfg.MIN_GMAIL_QUOTA_BUFFER) {
          auditBuffer.push({
            eventType: "OUTBOX_QUOTA_PAUSED",
            groupId: "SYSTEM",
            rawActor: "OUTBOX_WORKER",
            zeroPiiSummary: `RemainingQuota=${remainingQuota};PausedForNextCycle`
          });
          break;
        }

        const aliasCode = String(outRows[i][2]);
        const rawRecipient = String(outRows[i][3]).trim();
        const subject = String(outRows[i][4]);
        const body = String(outRows[i][5]);
        const retries = Number(outRows[i][7]) || 0;

        try {
          const recipient = cfg.DRY_RUN_MODE ? cfg.INSTRUCTOR_EMAIL : rawRecipient;
          const finalSubj = cfg.DRY_RUN_MODE ? `【測試預覽｜${aliasCode}】${subject}` : subject;
          if (!recipient) throw new Error("EMPTY_RECIPIENT");

          MailApp.sendEmail(recipient, finalSubj, body, {
            name: "課程教學與調解小組"
          });
          remainingQuota -= 1;
          outRows[i][6] = "SENT";
          outRows[i][8] = nowUtc;
          modified = true;
        } catch (mailErr) {
          const nextRetry = retries + 1;
          outRows[i][6] = nextRetry >= cfg.MAX_OUTBOX_RETRIES ? "DEAD_LETTER" : "RETRY";
          outRows[i][7] = nextRetry;
          outRows[i][8] = nowUtc;
          modified = true;
          auditBuffer.push({
            eventType: nextRetry >= cfg.MAX_OUTBOX_RETRIES ? "OUTBOX_DEAD_LETTER" : "OUTBOX_RETRY_SCHEDULED",
            groupId: gid,
            rawActor: "OUTBOX_WORKER",
            zeroPiiSummary: `Alias=${aliasCode};Attempt=${nextRetry}`
          });
        }
      }

      if (modified) outboxSheet.getRange(2, 1, outRows.length, 9).setValues(outRows);
    }

    appendAuditEventsBatch(ss, auditBuffer);
  });
}

function provisionMediationVaultV32(groupId, govRec, groupRoster, allRespRows, govSheet, govMap, cfg, auditBuffer) {
  const allowedEditors = [cfg.INSTRUCTOR_EMAIL, govRec.assignedMediator].filter(Boolean).map(e => e.toLowerCase());

  let caseFolder = null;
  if (govRec.pendingFolderId) {
    try {
      const reused = DriveApp.getFolderById(govRec.pendingFolderId);
      if (!reused.isTrashed()) caseFolder = reused;
    } catch (e) {}
  }

  if (!caseFolder) {
    const rootFolder = getOrCreateRootVaultFolder(cfg.ROOT_CASE_FOLDER_NAME);
    const tsStamp = Utilities.formatDate(new Date(), "Asia/Hong_Kong", "yyyyMMdd_HHmmss");
    caseFolder = rootFolder.createFolder(`[CONFIDENTIAL_CAP620] Mediation_${groupId}_${tsStamp}`);
    enforceBrokenInheritance(caseFolder, allowedEditors, groupId, auditBuffer);

    govRec.pendingFolderId = caseFolder.getId();
    govMap[groupId] = govRec;
    writeSheetBatch(govSheet, serializeGovMap(govMap), 13);
    SpreadsheetApp.flush();
  }

  const docTitle = `保密調解卷宗_${groupId}_Without_Prejudice`;
  let docId = "";
  if (typeof Drive !== "undefined" && Drive.Files && Drive.Files.create) {
    const created = Drive.Files.create(
      { name: docTitle, mimeType: "application/vnd.google-apps.document", parents: [caseFolder.getId()] },
      undefined,
      { fields: "id" }
    );
    docId = created.id;
  } else {
    const fbDoc = DocumentApp.create(docTitle);
    docId = fbDoc.getId();
    DriveApp.getFileById(docId).moveTo(caseFolder);
    auditBuffer.push({
      eventType: "SECURITY_WARN_DRIVE_FALLBACK",
      groupId: groupId,
      rawActor: "OUTBOX_WORKER",
      zeroPiiSummary: "DriveV3Disabled;UsedFallbackMove"
    });
  }

  enforceBrokenInheritance(DriveApp.getFileById(docId), allowedEditors, groupId, auditBuffer);

  const validRows = allRespRows.filter(r =>
    String(r[2]).trim().toUpperCase() === groupId &&
    ["PROCESSED", "VALIDATED_PENDING_EVAL", "PROCESSED_APPENDED_TO_CASE"].includes(String(r[10]).trim().toUpperCase())
  );

  const doc = DocumentApp.openById(docId);
  const body = doc.getBody();
  body.appendParagraph("STRICTLY CONFIDENTIAL & WITHOUT PREJUDICE (CAP. 620 PRINCIPLES)").setHeading(DocumentApp.ParagraphHeading.HEADING3);
  body.appendParagraph(`小組互評異常調解卷宗 — ${groupId}`).setHeading(DocumentApp.ParagraphHeading.HEADING1);
  body.appendParagraph(`立案時間 (HKT)：${Utilities.formatDate(new Date(), "Asia/Hong_Kong", "yyyy-MM-dd HH:mm:ss")}`);
  body.appendParagraph(`離散指標：Sample SD = ${govRec.sampleSd} | MAD = ${govRec.groupMad}`);
  body.appendParagraph("註：正文實證已自動進行組內姓名／學號／電郵至代號（Member-A/B/C）之脫敏替換；若涉及暱稱或錯別字，請調解員人工覆核。");
  body.appendHorizontalRule();

  body.appendParagraph("一、 匿名代號紀錄與客觀實證").setHeading(DocumentApp.ParagraphHeading.HEADING2);
  if (groupRoster) {
    groupRoster.members.forEach((m, idx) => {
      const alias = "Member-" + String.fromCharCode(65 + idx);
      const recs = validRows.filter(r => String(r[4]).trim().toLowerCase() === m.studentId);
      body.appendParagraph(`■ ${alias}（收到 ${recs.length} 份同儕評核）`);
      recs.forEach((r, j) => {
        const avg = ((Number(r[5]) + Number(r[6]) + Number(r[7])) / 3).toFixed(2);
        const scrubbedEvidence = scrubPiiFromFreeText(String(r[9] || ""), groupRoster);
        const tag = String(r[10]) === "PROCESSED_APPENDED_TO_CASE" ? "｜凍結期補充" : "";
        body.appendParagraph(`   - 匿名紀錄 #${j + 1}（原始均分 ${avg}｜日期：${formatSafeDate(r[8]) || "未註明"}${tag}）：「${scrubbedEvidence}」`);
      });
    });
  }

  body.appendHorizontalRule();
  body.appendParagraph("二、 被預警組員正式回應（Audi Alteram Partem — 必須透過 logRespondentStatement() 存證後始得結案）").setHeading(DocumentApp.ParagraphHeading.HEADING2);
  body.appendParagraph("（尚未登錄被預警組員正式陳述）");
  doc.saveAndClose();

  auditBuffer.push({
    eventType: "MEDIATION_FROZEN_PROVISIONED",
    groupId: groupId,
    rawActor: "OUTBOX_WORKER",
    zeroPiiSummary: `VaultCreated=True;EvidenceCount=${validRows.length}`
  });

  return { folderUrl: caseFolder.getUrl(), dossierDocId: docId };
}

// ============================================================================
// 六、 人工覆核結案、兩段式調解結案與全名冊結案
// ============================================================================

function resolveManualReview(groupId, finalMultipliersByStudentId, reviewNotes) {
  return withGlobalLock(() => {
    const cfg = getRuntimeConfig();
    const gid = String(groupId || "").trim().toUpperCase();
    if (!finalMultipliersByStudentId || typeof finalMultipliersByStudentId !== "object") {
      throw new Error("INVALID_MULTIPLIERS: 人工覆核結案必須傳入每位組員的最終乘數物件。");
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const govSheet = ss.getSheetByName(SHEETS.GOVERNANCE);
    const sumSheet = ss.getSheetByName(SHEETS.SUMMARY);
    const rosterSheet = ss.getSheetByName(SHEETS.ROSTER);

    const govRows = govSheet.getLastRow() > 1 ? govSheet.getRange(2, 1, govSheet.getLastRow() - 1, 13).getValues() : [];
    const govMap = buildGovMap(govRows);
    const rec = govMap[gid];
    if (!rec || rec.state !== FSM.MANUAL_REVIEW_REQUIRED) {
      throw new Error(`INVALID_STATE: 組別 ${gid} 非 MANUAL_REVIEW_REQUIRED 狀態。`);
    }

    const rosterRows = rosterSheet.getLastRow() > 1 ? rosterSheet.getRange(2, 1, rosterSheet.getLastRow() - 1, 5).getValues() : [];
    const rosterByGroup = buildRosterIndex(rosterRows);
    const groupRoster = rosterByGroup[gid];
    if (!groupRoster) throw new Error(`ROSTER_NOT_FOUND: 找不到組別 ${gid} 名冊。`);

    validateMultipliersMap(groupRoster, finalMultipliersByStudentId, cfg, true);

    const nowUtc = getUtcTimestamp();
    rec.state = FSM.CLOSED_NORMAL;
    rec.caseClosedAt = nowUtc;
    govMap[gid] = rec;

    writeSheetBatch(govSheet, serializeGovMap(govMap), 13);
    upsertSummaryForClosedGroup(sumSheet, gid, groupRoster, FSM.CLOSED_NORMAL, finalMultipliersByStudentId, nowUtc);

    appendAuditEventsBatch(ss, [{
      eventType: "MANUAL_REVIEW_RESOLVED",
      groupId: gid,
      rawActor: Session.getActiveUser().getEmail() || "ADMIN",
      zeroPiiSummary: `State=CLOSED_NORMAL;MembersResolved=${groupRoster.members.length}`
    }]);

    return { groupId: gid, state: FSM.CLOSED_NORMAL, closedAt: nowUtc, notes: String(reviewNotes || "") };
  });
}

function logRespondentStatement(groupId, statementSummary) {
  return withGlobalLock(() => {
    const gid = String(groupId || "").trim().toUpperCase();
    const cleanStmt = String(statementSummary || "").trim();
    if (cleanStmt.length < 10) {
      throw new Error("INVALID_STATEMENT: 被預警組員陳述摘要不得少於 10 字。");
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const govSheet = ss.getSheetByName(SHEETS.GOVERNANCE);
    const rosterSheet = ss.getSheetByName(SHEETS.ROSTER);
    const govRows = govSheet.getLastRow() > 1 ? govSheet.getRange(2, 1, govSheet.getLastRow() - 1, 13).getValues() : [];
    const govMap = buildGovMap(govRows);
    const rec = govMap[gid];

    if (!rec || rec.state !== FSM.MEDIATION_FROZEN) {
      throw new Error(`INVALID_STATE: 組別 ${gid} 非 MEDIATION_FROZEN 狀態。`);
    }

    const rosterRows = rosterSheet.getLastRow() > 1 ? rosterSheet.getRange(2, 1, rosterSheet.getLastRow() - 1, 5).getValues() : [];
    const rosterByGroup = buildRosterIndex(rosterRows);
    const scrubbedStmt = scrubPiiFromFreeText(cleanStmt, rosterByGroup[gid]);

    const nowUtc = getUtcTimestamp();
    const stmtHmac64 = resolveActorAuditHash(gid + "|" + nowUtc + "|" + cleanStmt);

    if (rec.dossierDocId) {
      const doc = DocumentApp.openById(rec.dossierDocId);
      doc.getBody().appendParagraph(`\n[被預警組員正式回應存證｜${nowUtc}｜HMAC=${stmtHmac64.substring(0, 16)}...]\n${scrubbedStmt}`);
      doc.saveAndClose();
    }

    rec.respondentReplyLogged = "TRUE";
    rec.respondentReplyAt = nowUtc;
    govMap[gid] = rec;

    writeSheetBatch(govSheet, serializeGovMap(govMap), 13);
    appendAuditEventsBatch(ss, [{
      eventType: "RESPONDENT_STATEMENT_LOGGED",
      groupId: gid,
      rawActor: Session.getActiveUser().getEmail() || "ADMIN",
      zeroPiiSummary: `StatementHMAC64=${stmtHmac64}`
    }]);

    return { groupId: gid, respondentReplyLogged: true, commitmentHmac64: stmtHmac64 };
  });
}

function closeMediationCase(groupId, resolutionSummary, finalMultipliersByStudentId) {
  return withGlobalLock(() => {
    const cfg = getRuntimeConfig();
    const gid = String(groupId || "").trim().toUpperCase();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const govSheet = ss.getSheetByName(SHEETS.GOVERNANCE);
    const sumSheet = ss.getSheetByName(SHEETS.SUMMARY);
    const rosterSheet = ss.getSheetByName(SHEETS.ROSTER);

    const govRows = govSheet.getLastRow() > 1 ? govSheet.getRange(2, 1, govSheet.getLastRow() - 1, 13).getValues() : [];
    const govMap = buildGovMap(govRows);
    const rec = govMap[gid];

    if (!rec || rec.state !== FSM.MEDIATION_FROZEN) {
      throw new Error(`INVALID_STATE: 組別 ${gid} 非 MEDIATION_FROZEN 狀態。`);
    }
    if (String(rec.respondentReplyLogged).toUpperCase() !== "TRUE" || !rec.respondentReplyAt) {
      throw new Error("PROCEDURAL_JUSTICE_BLOCK: 請先呼叫 logRespondentStatement() 存證雙方陳述，始得結案。");
    }

    const rosterRows = rosterSheet.getLastRow() > 1 ? rosterSheet.getRange(2, 1, rosterSheet.getLastRow() - 1, 5).getValues() : [];
    const rosterByGroup = buildRosterIndex(rosterRows);
    const groupRoster = rosterByGroup[gid];

    if (finalMultipliersByStudentId) {
      validateMultipliersMap(groupRoster, finalMultipliersByStudentId, cfg, false);
    }

    const nowUtc = getUtcTimestamp();
    rec.state = FSM.CLOSED_MEDIATED;
    rec.caseClosedAt = nowUtc;
    govMap[gid] = rec;

    if (rec.dossierDocId) {
      try {
        const doc = DocumentApp.openById(rec.dossierDocId);
        doc.getBody().appendParagraph(`\n[調解正式結案｜${nowUtc}] 結論：${scrubPiiFromFreeText(String(resolutionSummary || "依調解協議結案"), groupRoster)}`);
        doc.saveAndClose();
      } catch (e) {}
    }

    writeSheetBatch(govSheet, serializeGovMap(govMap), 13);
    upsertSummaryForClosedGroup(sumSheet, gid, groupRoster, FSM.CLOSED_MEDIATED, finalMultipliersByStudentId || {}, nowUtc);

    appendAuditEventsBatch(ss, [{
      eventType: "MEDIATION_CASE_CLOSED",
      groupId: gid,
      rawActor: Session.getActiveUser().getEmail() || "ADMIN",
      zeroPiiSummary: `State=CLOSED_MEDIATED;Overrides=${Object.keys(finalMultipliersByStudentId || {}).length}`
    }]);

    return { groupId: gid, state: FSM.CLOSED_MEDIATED, closedAt: nowUtc };
  });
}

function closeNormalGroupsForTerm() {
  return withGlobalLock(() => {
    processBatchQueue();

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const rosterSheet = ss.getSheetByName(SHEETS.ROSTER);
    const govSheet = ss.getSheetByName(SHEETS.GOVERNANCE);
    const sumSheet = ss.getSheetByName(SHEETS.SUMMARY);

    const rosterRows = rosterSheet.getLastRow() > 1 ? rosterSheet.getRange(2, 1, rosterSheet.getLastRow() - 1, 5).getValues() : [];
    const rosterByGroup = buildRosterIndex(rosterRows);
    const rosterGroups = Object.keys(rosterByGroup);

    const govRows = govSheet.getLastRow() > 1 ? govSheet.getRange(2, 1, govSheet.getLastRow() - 1, 13).getValues() : [];
    const govMap = buildGovMap(govRows);

    const nowUtc = getUtcTimestamp();
    const closedSet = new Set();
    const skippedManual = [];
    const auditBuffer = [];

    rosterGroups.forEach(gid => {
      if (!govMap[gid]) govMap[gid] = createDefaultGovRecord(gid, nowUtc);
      if (govMap[gid].state === FSM.MANUAL_REVIEW_REQUIRED) {
        skippedManual.push(gid);
        return;
      }
      if ([FSM.OPEN, FSM.NORMAL_AUTO_GRADED].includes(govMap[gid].state)) {
        govMap[gid].state = FSM.CLOSED_NORMAL;
        govMap[gid].caseClosedAt = nowUtc;
        closedSet.add(gid);
        auditBuffer.push({
          eventType: "NORMAL_GROUP_CLOSED",
          groupId: gid,
          rawActor: Session.getActiveUser().getEmail() || "ADMIN",
          zeroPiiSummary: "State=CLOSED_NORMAL;SummaryUpserted=True"
        });
      }
    });

    if (closedSet.size > 0) {
      writeSheetBatch(govSheet, serializeGovMap(govMap), 13);
      closedSet.forEach(gid => {
        upsertSummaryForClosedGroup(sumSheet, gid, rosterByGroup[gid], FSM.CLOSED_NORMAL, {}, nowUtc);
      });
      appendAuditEventsBatch(ss, auditBuffer);
    }
    return { closedGroups: closedSet.size, skippedManualReviewGroups: skippedManual };
  });
}

// ============================================================================
// 七、 PDPO 永久刪除、部分失敗保護與 Roster 對帳
// ============================================================================

function enforceRetentionPolicy(overrideRetentionDays) {
  return withGlobalLock(() => {
    const cfg = getRuntimeConfig();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const govSheet = ss.getSheetByName(SHEETS.GOVERNANCE);
    const respSheet = ss.getSheetByName(SHEETS.RESPONSES);
    const rosterSheet = ss.getSheetByName(SHEETS.ROSTER);
    const sumSheet = ss.getSheetByName(SHEETS.SUMMARY);
    const outboxSheet = ss.getSheetByName(SHEETS.OUTBOX);

    if (!govSheet || !rosterSheet) return { purgedGroups: 0 };

    const retentionDays = typeof overrideRetentionDays === "number" ? overrideRetentionDays : cfg.RETENTION_DAYS;
    const nowMs = Date.now();
    const retentionMs = retentionDays * 86400000;
    const overdueMs = cfg.OVERDUE_MEDIATION_DAYS * 86400000;
    const unclosedMs = cfg.UNCLOSED_OPEN_ALERT_DAYS * 86400000;
    const nowUtc = getUtcTimestamp();

    const govRows = govSheet.getLastRow() > 1 ? govSheet.getRange(2, 1, govSheet.getLastRow() - 1, 13).getValues() : [];
    const govMap = buildGovMap(govRows);
    const auditBuffer = [];
    let govDirty = false;

    const rosterGroupSet = new Set();
    if (rosterSheet.getLastRow() > 1) {
      rosterSheet.getRange(2, 1, rosterSheet.getLastRow() - 1, 1).getValues().forEach(r => {
        const g = String(r[0] || "").trim().toUpperCase();
        if (g) rosterGroupSet.add(g);
      });
    }
    rosterGroupSet.forEach(gid => {
      if (!govMap[gid]) {
        govMap[gid] = createDefaultGovRecord(gid, nowUtc);
        govDirty = true;
      }
    });
    Object.keys(govMap).forEach(g => rosterGroupSet.add(g));

    const expiredGroups = new Set();
    const overdueActionGroups = [];
    const unclosedOpenGroups = [];

    Object.keys(govMap).forEach(gid => {
      const rec = govMap[gid];
      if ([FSM.MEDIATION_FROZEN, FSM.MEDIATION_PENDING_PROVISION, FSM.MANUAL_REVIEW_REQUIRED].includes(rec.state) && rec.caseOpenedAt) {
        const openedMs = new Date(rec.caseOpenedAt).getTime();
        if (!isNaN(openedMs) && (nowMs - openedMs) >= overdueMs) overdueActionGroups.push(`${gid}(${rec.state})`);
      }
      if ([FSM.OPEN, FSM.NORMAL_AUTO_GRADED].includes(rec.state) && rec.caseOpenedAt) {
        const openedMs = new Date(rec.caseOpenedAt).getTime();
        if (!isNaN(openedMs) && (nowMs - openedMs) >= unclosedMs) unclosedOpenGroups.push(gid);
      }
      if (rec.state === FSM.PURGE_PARTIAL_PENDING) {
        expiredGroups.add(gid);
      } else if ([FSM.CLOSED_NORMAL, FSM.CLOSED_MEDIATED].includes(rec.state) && rec.caseClosedAt) {
        const closedMs = new Date(rec.caseClosedAt).getTime();
        if (!isNaN(closedMs) && (nowMs - closedMs) >= retentionMs) expiredGroups.add(gid);
      }
    });

    if (overdueActionGroups.length > 0 || unclosedOpenGroups.length > 0) {
      auditBuffer.push({
        eventType: "GOVERNANCE_OVERDUE_ALERT",
        groupId: "MULTI",
        rawActor: "RETENTION_DAEMON",
        zeroPiiSummary: `OverdueAction=${overdueActionGroups.length};UnclosedOpen=${unclosedOpenGroups.length}`
      });
      sendAdminGovernanceAlert(
        cfg,
        "【管治逾期提醒】未決調解個案或未結案組別通知",
        `逾期調解或待人工覆核組別：${overdueActionGroups.join(", ") || "無"}\n長期未執行學期結案組別：${unclosedOpenGroups.join(", ") || "無"}\n請盡快執行 resolveManualReview() / closeMediationCase() / closeNormalGroupsForTerm() 以確保 PDPO 生命週期閉環。`
      );
    }

    let partialFailures = [];
    let fullPurgedCount = 0;

    if (expiredGroups.size > 0) {
      redactSheetsForGroups(expiredGroups, respSheet, rosterSheet, sumSheet, outboxSheet, nowUtc);

      expiredGroups.forEach(gid => {
        const rec = govMap[gid];
        let driveStatus = "NO_VAULT";
        let driveOk = true;

        if (rec.dossierDocId && rec.dossierDocId !== "[REDACTED_PDPO]") {
          const docDel = permanentlyDeleteDriveItem(rec.dossierDocId);
          if (docDel === "PERMANENT_DELETED" || docDel === "ALREADY_DELETED") {
            rec.dossierDocId = "[REDACTED_PDPO]";
          } else {
            driveOk = false;
          }
          driveStatus = "Doc:" + docDel;
        }

        const folderIdToPurge = rec.pendingFolderId || extractDriveIdFromUrl(rec.caseFolderUrl);
        if (folderIdToPurge) {
          const fldDel = permanentlyDeleteDriveItem(folderIdToPurge);
          if (fldDel === "PERMANENT_DELETED" || fldDel === "ALREADY_DELETED") {
            rec.pendingFolderId = "";
            rec.caseFolderUrl = "[REDACTED_PDPO]";
          } else {
            driveOk = false;
          }
          driveStatus += ";Folder:" + fldDel;
        }

        const formResult = purgeFormResponsesForGroup(cfg, gid);
        const formOk = formResult.ok;

        rec.assignedMediator = "[REDACTED_PDPO]";

        if (driveOk && formOk) {
          rec.state = FSM.PURGED_PDPO;
          rec.purgedAt = nowUtc;
          fullPurgedCount++;
          auditBuffer.push({
            eventType: "PDPO_PERMANENT_PURGE_COMPLETED",
            groupId: gid,
            rawActor: "RETENTION_DAEMON",
            zeroPiiSummary: `Drive=${driveStatus};Form=${formResult.code};RetentionDays=${retentionDays}`
          });
        } else {
          rec.state = FSM.PURGE_PARTIAL_PENDING;
          partialFailures.push(`${gid}(Drive=${driveStatus},Form=${formResult.code})`);
          auditBuffer.push({
            eventType: "PDPO_PURGE_PARTIAL_ALERT",
            groupId: gid,
            rawActor: "RETENTION_DAEMON",
            zeroPiiSummary: `DriveOk=${driveOk};FormOk=${formOk};Drive=${driveStatus};Form=${formResult.code}`
          });
        }

        govMap[gid] = rec;
        govDirty = true;
      });

      const fullyPurgedSet = new Set(Array.from(expiredGroups).filter(g => govMap[g].state === FSM.PURGED_PDPO));
      if (fullyPurgedSet.size > 0) {
        syncSummaryStateForGroups(sumSheet, fullyPurgedSet, FSM.PURGED_PDPO, nowUtc);
      }
    }

    if (govDirty) writeSheetBatch(govSheet, serializeGovMap(govMap), 13);

    if (partialFailures.length > 0) {
      sendAdminGovernanceAlert(
        cfg,
        `【PDPO 合規警報】${partialFailures.length} 組資料永久銷毀未完成`,
        `以下組別試算表個資已遮蔽，但 Drive 永久刪除或 Form 後端清除失敗，已標記為 PURGE_PARTIAL_PENDING 並將於下輪自動重試：\n${partialFailures.join("\n")}\n請確認 Drive API v3 已啟用且 LINKED_FORM_ID 權限正常。`
      );
    }

    const allUniverse = Array.from(rosterGroupSet);
    const allPurged = allUniverse.length > 0 && allUniverse.every(g => govMap[g] && govMap[g].state === FSM.PURGED_PDPO);

    if (allPurged && !cfg.TERM_SHREDDED) {
      let formAllStatus = "NO_FORM_CONFIGURED";
      if (cfg.LINKED_FORM_ID) {
        try {
          FormApp.openById(cfg.LINKED_FORM_ID).deleteAllResponses();
          formAllStatus = "FORM_ALL_CLEARED";
        } catch (e) {
          formAllStatus = "FORM_CLEAR_FAILED";
        }
      }

      auditBuffer.push({
        eventType: "TERM_CRYPTO_SHREDDED",
        groupId: "ALL",
        rawActor: "RETENTION_DAEMON",
        zeroPiiSummary: `UniverseGroups=${allUniverse.length};Form=${formAllStatus};TermKeyDestroyed=True`
      });
      appendAuditEventsBatch(ss, auditBuffer);

      const props = PropertiesService.getScriptProperties();
      props.deleteProperty("TERM_HMAC_KEY");
      props.setProperty("TERM_SHREDDED", "true");
      return { purgedGroups: fullPurgedCount, partialFailures: partialFailures.length, cryptoShredded: true };
    }

    appendAuditEventsBatch(ss, auditBuffer);
    return { purgedGroups: fullPurgedCount, partialFailures: partialFailures.length, cryptoShredded: false };
  });
}

function permanentlyDeleteDriveItem(itemId) {
  if (!itemId) return "NONE";
  if (typeof Drive !== "undefined" && Drive.Files) {
    try {
      if (typeof Drive.Files.remove === "function") {
        Drive.Files.remove(itemId);
        return "PERMANENT_DELETED";
      }
      if (typeof Drive.Files["delete"] === "function") {
        Drive.Files["delete"](itemId);
        return "PERMANENT_DELETED";
      }
    } catch (e) {
      const msg = String(e.message || e);
      if (msg.indexOf("404") !== -1 || msg.indexOf("notFound") !== -1) return "ALREADY_DELETED";
    }
  }
  try {
    DriveApp.getFileById(itemId).setTrashed(true);
    return "TRASHED_FALLBACK";
  } catch (e1) {
    try {
      DriveApp.getFolderById(itemId).setTrashed(true);
      return "TRASHED_FALLBACK";
    } catch (e2) {
      return "DELETE_FAILED";
    }
  }
}

function purgeFormResponsesForGroup(cfg, groupId) {
  if (!cfg.LINKED_FORM_ID) return { ok: true, code: "NO_FORM_LINKED" };
  try {
    const form = FormApp.openById(cfg.LINKED_FORM_ID);
    const responses = form.getResponses();
    let deleted = 0;
    responses.forEach(resp => {
      const matched = resp.getItemResponses().some(ir =>
        ir.getItem().getTitle().indexOf(cfg.FORM_GROUP_ITEM_TITLE) !== -1 &&
        String(ir.getResponse() || "").trim().toUpperCase() === groupId
      );
      if (matched) {
        form.deleteResponse(resp.getId());
        deleted++;
      }
    });
    return { ok: true, code: `DELETED_${deleted}` };
  } catch (e) {
    return { ok: false, code: "FORM_API_ERROR" };
  }
}

function redactSheetsForGroups(groupSet, respSheet, rosterSheet, sumSheet, outboxSheet, nowUtc) {
  if (respSheet && respSheet.getLastRow() > 1) {
    const rows = respSheet.getRange(2, 1, respSheet.getLastRow() - 1, 13).getValues();
    let chg = false;
    for (let i = 0; i < rows.length; i++) {
      if (groupSet.has(String(rows[i][2]).trim().toUpperCase()) && String(rows[i][10]) !== FSM.PURGED_PDPO) {
        rows[i][0] = "[REDACTED_PDPO]";
        rows[i][1] = "[REDACTED_PDPO]";
        rows[i][3] = "[REDACTED_PDPO]";
        rows[i][4] = "[REDACTED_PDPO]";
        rows[i][8] = "[REDACTED_PDPO]";
        rows[i][9] = "[REDACTED_PDPO]";
        rows[i][10] = FSM.PURGED_PDPO;
        rows[i][11] = nowUtc;
        rows[i][12] = "[REDACTED_PDPO]";
        chg = true;
      }
    }
    if (chg) respSheet.getRange(2, 1, rows.length, 13).setValues(rows);
  }

  if (rosterSheet && rosterSheet.getLastRow() > 1) {
    const rows = rosterSheet.getRange(2, 1, rosterSheet.getLastRow() - 1, 5).getValues();
    let chg = false;
    for (let i = 0; i < rows.length; i++) {
      if (groupSet.has(String(rows[i][0]).trim().toUpperCase()) && String(rows[i][1]) !== "[REDACTED_PDPO]") {
        rows[i][1] = "[REDACTED_PDPO]";
        rows[i][2] = "[REDACTED_PDPO]";
        rows[i][3] = "[REDACTED_PDPO]";
        chg = true;
      }
    }
    if (chg) rosterSheet.getRange(2, 1, rows.length, 5).setValues(rows);
  }

  if (sumSheet && sumSheet.getLastRow() > 1) {
    const rows = sumSheet.getRange(2, 1, sumSheet.getLastRow() - 1, 12).getValues();
    let chg = false;
    for (let i = 0; i < rows.length; i++) {
      if (groupSet.has(String(rows[i][0]).trim().toUpperCase()) && String(rows[i][1]) !== "[REDACTED_PDPO]") {
        rows[i][1] = "[REDACTED_PDPO]";
        rows[i][2] = "[REDACTED_PDPO]";
        rows[i][11] = nowUtc;
        chg = true;
      }
    }
    if (chg) sumSheet.getRange(2, 1, rows.length, 12).setValues(rows);
  }

  if (outboxSheet && outboxSheet.getLastRow() > 1) {
    const rows = outboxSheet.getRange(2, 1, outboxSheet.getLastRow() - 1, 9).getValues();
    let chg = false;
    for (let i = 0; i < rows.length; i++) {
      if (groupSet.has(String(rows[i][1]).trim().toUpperCase()) && String(rows[i][6]) !== FSM.PURGED_PDPO) {
        rows[i][3] = "[REDACTED_PDPO]";
        rows[i][4] = "[REDACTED_PDPO]";
        rows[i][5] = "[REDACTED_PDPO]";
        rows[i][6] = FSM.PURGED_PDPO;
        chg = true;
      }
    }
    if (chg) outboxSheet.getRange(2, 1, rows.length, 9).setValues(rows);
  }
}

// ============================================================================
// 八、 全欄位對稱正規化零 PII 審計鏈與外部見證
// ============================================================================

function canonicalizeAuditField(val) {
  return String(val === undefined || val === null ? "" : val)
    .replace(/[\r\n]+/g, " ")
    .replace(/\|/g, "/")
    .trim();
}

function appendAuditEventsBatch(ss, events) {
  if (!events || events.length === 0) return;

  let auditSheet = ss.getSheetByName(SHEETS.AUDIT);
  if (!auditSheet) auditSheet = initAuditSheet(ss);

  const lastRow = auditSheet.getLastRow();
  let seqNo = 0;
  let prevHash = GENESIS_HASH;

  if (lastRow >= 2) {
    const prevRow = auditSheet.getRange(lastRow, 1, 1, 8).getValues()[0];
    seqNo = Number(prevRow[0]);
    prevHash = canonicalizeAuditField(prevRow[7]) || GENESIS_HASH;
  }

  const rowsToWrite = [];
  events.forEach(ev => {
    seqNo += 1;
    const seqStr = canonicalizeAuditField(seqNo);
    const tsUtc = canonicalizeAuditField(getUtcTimestamp());
    const evType = canonicalizeAuditField(ev.eventType);
    const gid = canonicalizeAuditField(ev.groupId);
    const actorHash = canonicalizeAuditField(resolveActorAuditHash(ev.rawActor));
    const summary = canonicalizeAuditField(ev.zeroPiiSummary);
    const prev = canonicalizeAuditField(prevHash);

    const payload = `${seqStr}|${tsUtc}|${evType}|${gid}|${actorHash}|${summary}|${prev}`;
    const chainHash = computeSha256(payload);

    rowsToWrite.push([seqStr, tsUtc, evType, gid, actorHash, summary, prev, chainHash]);
    prevHash = chainHash;
  });

  const targetRange = auditSheet.getRange(lastRow + 1, 1, rowsToWrite.length, 8);
  targetRange.setNumberFormat("@");
  targetRange.setValues(rowsToWrite);
}

function resolveActorAuditHash(rawActor) {
  const actor = String(rawActor || "SYSTEM").trim();
  if (SYSTEM_ACTORS.has(actor.toUpperCase())) return SYSTEM_DAEMON_FIXED_HASH;

  const props = PropertiesService.getScriptProperties();
  if (props.getProperty("TERM_SHREDDED") === "true") {
    return "POST_SHRED_NO_KEY_0000000000000000000000000000000000000000000000";
  }
  let key = props.getProperty("TERM_HMAC_KEY");
  if (!key) {
    key = Utilities.getUuid() + "-" + Utilities.getUuid() + "-" + Date.now();
    props.setProperty("TERM_HMAC_KEY", key);
  }
  return bytesToHex(Utilities.computeHmacSha256Signature(actor, key, Utilities.Charset.UTF_8));
}

function verifyAuditIntegrity() {
  return withGlobalLock(() => {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const auditSheet = ss.getSheetByName(SHEETS.AUDIT);
    if (!auditSheet || auditSheet.getLastRow() <= 1) {
      return { valid: true, checkedRows: 0, rootHash: GENESIS_HASH, message: "審計日誌為空" };
    }

    const rows = auditSheet.getRange(2, 1, auditSheet.getLastRow() - 1, 8).getValues();
    let expectedPrevHash = GENESIS_HASH;

    for (let i = 0; i < rows.length; i++) {
      const seqStr = canonicalizeAuditField(rows[i][0]);
      const tsUtc = canonicalizeAuditField(rows[i][1]);
      const evType = canonicalizeAuditField(rows[i][2]);
      const gid = canonicalizeAuditField(rows[i][3]);
      const actorHash = canonicalizeAuditField(rows[i][4]);
      const summary = canonicalizeAuditField(rows[i][5]);
      const storedPrev = canonicalizeAuditField(rows[i][6]);
      const storedChain = canonicalizeAuditField(rows[i][7]);

      if (storedPrev !== expectedPrevHash) {
        return { valid: false, checkedRows: i + 1, brokenAtRow: i + 2, message: `⚠️ 第 ${i + 2} 列 (Seq #${seqStr}) Prev_Hash 斷裂` };
      }
      const payload = `${seqStr}|${tsUtc}|${evType}|${gid}|${actorHash}|${summary}|${storedPrev}`;
      if (computeSha256(payload) !== storedChain) {
        return { valid: false, checkedRows: i + 1, brokenAtRow: i + 2, message: `⚠️ 第 ${i + 2} 列 (Seq #${seqStr}) 雜湊不符（內容遭篡改）` };
      }
      expectedPrevHash = storedChain;
    }

    return { valid: true, checkedRows: rows.length, rootHash: expectedPrevHash, message: `✅ v${SCHEMA_VERSION} 審計鏈驗證通過：共 ${rows.length} 筆，Root=${expectedPrevHash}` };
  });
}

function sendDailyWitnessDigest() {
  return withGlobalLock(() => {
    const cfg = getRuntimeConfig();
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const res = verifyAuditIntegrity();
    const dateStr = Utilities.formatDate(new Date(), "Asia/Hong_Kong", "yyyy-MM-dd");

    const subject = res.valid
      ? `【每日審計存證】小組互評系統雜湊指紋 (${dateStr})`
      : `【緊急審計警報】小組互評系統偵測到數據異常 (${dateStr})`;
    const body = `日期(HKT)：${dateStr}\n版本：v${SCHEMA_VERSION}\n狀態：${res.valid ? "VERIFIED" : "BROKEN"}\n筆數：${res.checkedRows}\nRoot Hash：${res.rootHash || "N/A"}\n備註：${res.message}\n\n註：學期密鑰粉碎 (TERM_SHREDDED=true) 後，系統見證事件以固定無個資標記續寫入鏈，不會重建學期密鑰。`;

    const recipient = cfg.DRY_RUN_MODE ? cfg.INSTRUCTOR_EMAIL : cfg.EXTERNAL_WITNESS_EMAIL;
    if (recipient && MailApp.getRemainingDailyQuota() >= cfg.MIN_GMAIL_QUOTA_BUFFER) {
      MailApp.sendEmail(recipient, subject, body, {
        name: "課程管治審計守護引擎"
      });
      appendAuditEventsBatch(ss, [{
        eventType: "EXTERNAL_WITNESS_SENT",
        groupId: "SYSTEM",
        rawActor: "WITNESS_DAEMON",
        zeroPiiSummary: `Valid=${res.valid};Rows=${res.checkedRows};RootPrefix=${(res.rootHash || "").substring(0, 12)}`
      }]);
    }
    return res;
  });
}

// ============================================================================
// 九、 脫敏引擎、Upsert、乘數校驗與工具函數
// ============================================================================

function scrubPiiFromFreeText(text, groupRoster) {
  let out = String(text || "");
  if (!out || !groupRoster || !groupRoster.members) return out;

  const replacements = [];
  groupRoster.members.forEach((m, idx) => {
    const alias = "[Member-" + String.fromCharCode(65 + idx) + "]";
    const tokens = new Set();
    if (m.studentId) tokens.add(m.studentId);
    if (m.email) tokens.add(m.email);
    if (m.name) {
      tokens.add(m.name);
      m.name.split(/[\s()（）,，]+/).forEach(part => {
        if (part && part.length >= 2) tokens.add(part);
      });
    }
    tokens.forEach(tok => replacements.push({ token: tok, alias: alias }));
  });

  replacements.sort((a, b) => b.token.length - a.token.length);
  replacements.forEach(item => {
    const escaped = item.token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(escaped, "gi"), item.alias);
  });
  return out;
}

function validateMultipliersMap(groupRoster, multMap, cfg, requireAllMembers) {
  if (requireAllMembers && groupRoster) {
    groupRoster.members.forEach(m => {
      if (multMap[m.studentId] === undefined) {
        throw new Error(`MISSING_MEMBER_MULTIPLIER: 缺少組員 ${m.studentId} 之人工覆核乘數。`);
      }
    });
  }
  Object.keys(multMap).forEach(sid => {
    const val = Number(multMap[sid]);
    if (isNaN(val) || val < cfg.MEDIATION_MIN_MULTIPLIER || val > cfg.MEDIATION_MAX_MULTIPLIER) {
      throw new Error(
        `MULTIPLIER_OUT_OF_BOUNDS: 組員 ${sid} 乘數 (${val}) 超出管治邊界 [${cfg.MEDIATION_MIN_MULTIPLIER}, ${cfg.MEDIATION_MAX_MULTIPLIER}]。`
      );
    }
  });
}

function upsertSummaryForClosedGroup(sumSheet, groupId, groupRoster, newState, overridesMap, nowUtc) {
  if (!sumSheet) return;
  const rows = sumSheet.getLastRow() > 1 ? sumSheet.getRange(2, 1, sumSheet.getLastRow() - 1, 12).getValues() : [];
  const seenSids = new Set();

  for (let i = 0; i < rows.length; i++) {
    if (String(rows[i][0]).trim().toUpperCase() === groupId) {
      const sid = String(rows[i][1]).trim().toLowerCase();
      seenSids.add(sid);
      rows[i][8] = newState;
      rows[i][11] = nowUtc;
      if (overridesMap && overridesMap[sid] !== undefined) {
        const mult = Number(overridesMap[sid]);
        const base = (groupRoster && groupRoster.byId[sid]) ? groupRoster.byId[sid].baseScore : 80;
        rows[i][9] = mult;
        rows[i][10] = Number(Math.min(100, base * mult).toFixed(1));
      }
    }
  }

  if (groupRoster) {
    groupRoster.members.forEach(m => {
      if (!seenSids.has(m.studentId)) {
        const hasOverride = overridesMap && overridesMap[m.studentId] !== undefined;
        const mult = hasOverride ? Number(overridesMap[m.studentId]) : "NO_RATINGS";
        const finalScore = hasOverride ? Number(Math.min(100, m.baseScore * mult).toFixed(1)) : "NO_RATINGS";
        rows.push([groupId, m.studentId, m.name, 0, 0, 0, 0, 0, newState, mult, finalScore, nowUtc]);
      }
    });
  }

  writeSheetBatch(sumSheet, rows, 12);
}

function appendSupplementalEvidenceToDossier(docId, groupRoster, appraiseeId, avgScore, incidentDateRaw, evidence) {
  if (!docId) return false;
  try {
    const idx = groupRoster ? groupRoster.members.findIndex(m => m.studentId === appraiseeId) : -1;
    const alias = idx >= 0 ? "Member-" + String.fromCharCode(65 + idx) : "Member-Unknown";
    const scrubbed = scrubPiiFromFreeText(evidence, groupRoster);
    const doc = DocumentApp.openById(docId);
    doc.getBody().appendParagraph(
      `[凍結後補充實證｜${getUtcTimestamp()}] ${alias}（均分 ${avgScore}｜日期：${formatSafeDate(incidentDateRaw)}）：「${scrubbed}」`
    );
    doc.saveAndClose();
    return true;
  } catch (e) {
    return false;
  }
}

function enforceBrokenInheritance(driveItem, allowedEmailsLower, groupId, auditBuffer) {
  driveItem.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  driveItem.getViewers().forEach(u => { try { driveItem.removeViewer(u); } catch (e) {} });

  const ownerEmail = driveItem.getOwner() ? driveItem.getOwner().getEmail().toLowerCase() : "";
  driveItem.getEditors().forEach(u => {
    const em = u.getEmail().toLowerCase();
    if (em !== ownerEmail && !allowedEmailsLower.includes(em)) {
      try { driveItem.removeEditor(u); } catch (e) {}
    }
  });

  allowedEmailsLower.forEach(email => {
    if (email && email !== ownerEmail) {
      try {
        driveItem.addEditor(email);
      } catch (e) {
        if (auditBuffer) {
          auditBuffer.push({
            eventType: "SECURITY_WARN_ACL_GRANT_FAILED",
            groupId: groupId || "SYSTEM",
            rawActor: "OUTBOX_WORKER",
            zeroPiiSummary: "AddEditorFailed;CheckDomainSharingPolicy"
          });
        }
      }
    }
  });
}

function syncSummaryStateForGroups(sumSheet, groupSet, newState, nowUtc) {
  if (!sumSheet || sumSheet.getLastRow() <= 1 || groupSet.size === 0) return;
  const rows = sumSheet.getRange(2, 1, sumSheet.getLastRow() - 1, 12).getValues();
  let changed = false;
  for (let i = 0; i < rows.length; i++) {
    if (groupSet.has(String(rows[i][0]).trim().toUpperCase())) {
      rows[i][8] = newState;
      rows[i][11] = nowUtc;
      changed = true;
    }
  }
  if (changed) sumSheet.getRange(2, 1, rows.length, 12).setValues(rows);
}

function sendAdminGovernanceAlert(cfg, subject, body) {
  if (cfg.INSTRUCTOR_EMAIL && MailApp.getRemainingDailyQuota() >= cfg.MIN_GMAIL_QUOTA_BUFFER) {
    MailApp.sendEmail(cfg.INSTRUCTOR_EMAIL, subject, body, {
      name: "課程管治審計守護引擎"
    });
  }
}

function normalizeSheetBoolFlag(val) {
  if (val === true) return "TRUE";
  const s = String(val || "FALSE").trim().toUpperCase();
  return s === "TRUE" ? "TRUE" : "FALSE";
}

function normalizeSheetTimestamp(val) {
  if (!val) return "";
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, "UTC", "yyyy-MM-dd'T'HH:mm:ss'Z'");
  }
  return String(val).trim();
}

function createDefaultGovRecord(gid, nowUtc) {
  return {
    groupId: gid, state: FSM.OPEN, sampleSd: 0, groupMad: 0,
    pendingFolderId: "", caseFolderUrl: "", dossierDocId: "",
    assignedMediator: "", respondentReplyLogged: "FALSE", respondentReplyAt: "",
    caseOpenedAt: nowUtc || getUtcTimestamp(), caseClosedAt: "", purgedAt: ""
  };
}

function buildGovMap(govRows) {
  const map = {};
  govRows.forEach(r => {
    const gid = String(r[0] || "").trim().toUpperCase();
    if (!gid) return;
    map[gid] = {
      groupId: gid, state: String(r[1] || FSM.OPEN).trim(),
      sampleSd: Number(r[2]) || 0, groupMad: Number(r[3]) || 0,
      pendingFolderId: String(r[4] || ""), caseFolderUrl: String(r[5] || ""),
      dossierDocId: String(r[6] || ""), assignedMediator: String(r[7] || ""),
      respondentReplyLogged: normalizeSheetBoolFlag(r[8]),
      respondentReplyAt: normalizeSheetTimestamp(r[9]),
      caseOpenedAt: normalizeSheetTimestamp(r[10]),
      caseClosedAt: normalizeSheetTimestamp(r[11]),
      purgedAt: normalizeSheetTimestamp(r[12])
    };
  });
  return map;
}

function serializeGovMap(govMap) {
  return Object.keys(govMap).sort().map(gid => {
    const g = govMap[gid];
    return [
      g.groupId, g.state, g.sampleSd, g.groupMad, g.pendingFolderId, g.caseFolderUrl,
      g.dossierDocId, g.assignedMediator, g.respondentReplyLogged, g.respondentReplyAt,
      g.caseOpenedAt, g.caseClosedAt, g.purgedAt
    ];
  });
}

function buildRosterIndex(rosterRows) {
  const byGroup = {};
  rosterRows.forEach(r => {
    const gid = String(r[0] || "").trim().toUpperCase();
    const sid = String(r[1] || "").trim().toLowerCase();
    if (!gid || !sid || sid === "[redacted_pdpo]") return;
    if (!byGroup[gid]) byGroup[gid] = { members: [], byId: {} };
    const m = { groupId: gid, studentId: sid, name: String(r[2] || "").trim(), email: String(r[3] || "").trim().toLowerCase(), baseScore: Number(r[4]) || 80 };
    byGroup[gid].members.push(m);
    byGroup[gid].byId[sid] = m;
  });
  return byGroup;
}

function extractDriveIdFromUrl(url) {
  const s = String(url || "");
  if (!s.startsWith("http")) return "";
  const m = s.match(/[-\w]{25,}/);
  return m ? m[0] : "";
}

function writeSheetBatch(sheet, rows, colCount) {
  const existing = sheet.getLastRow() - 1;
  if (existing > 0) sheet.getRange(2, 1, existing, colCount).clearContent();
  if (rows && rows.length > 0) sheet.getRange(2, 1, rows.length, colCount).setValues(rows);
}

function appendRowsBatch(sheet, rows, colCount) {
  if (!rows || rows.length === 0) return;
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, colCount).setValues(rows);
}

function computeSha256(input) { return bytesToHex(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, input, Utilities.Charset.UTF_8)); }
function bytesToHex(bytes) { return bytes.map(b => ("0" + ((b < 0 ? 256 + b : b)).toString(16)).slice(-2)).join(""); }
function calculateSampleStdDev(arr) {
  if (!arr || arr.length <= 1) return 0;
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  return Number(Math.sqrt(arr.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / (arr.length - 1)).toFixed(3));
}
function calculateMAD(arr) {
  if (!arr || arr.length <= 1) return 0;
  const med = calculateMedian(arr);
  return Number(calculateMedian(arr.map(v => Math.abs(v - med))).toFixed(3));
}
function calculateMedian(arr) {
  const s = arr.slice().sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 !== 0 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function passesStructuredEvidenceGate(dateRaw, ev, cfg) {
  return Boolean(dateRaw && !isNaN(new Date(dateRaw).getTime())) && ev.replace(/\s+/g, "").length >= cfg.MIN_EVIDENCE_LENGTH;
}
function buildPairKey(g, f, t) { return `${String(g).trim().toUpperCase()}|${String(f).trim().toLowerCase()}|${String(t).trim().toLowerCase()}`; }
function isValidScore(n) { return !isNaN(n) && n >= 1 && n <= 5; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function getUtcTimestamp() { return Utilities.formatDate(new Date(), "UTC", "yyyy-MM-dd'T'HH:mm:ss'Z'"); }
function formatSafeDate(val) {
  if (!val) return "";
  const d = new Date(val);
  return isNaN(d.getTime()) ? String(val) : Utilities.formatDate(d, "Asia/Hong_Kong", "yyyy-MM-dd");
}
function sanitizeErrorMessage(err) { return String(err && err.message ? err.message : err).replace(/[\w.+-]+@[\w.-]+/g, "[EMAIL]").substring(0, 120); }

function getOrCreateRootVaultFolder(name) {
  const fs = DriveApp.getFoldersByName(name);
  if (fs.hasNext()) return fs.next();
  const f = DriveApp.createFolder(name);
  f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE);
  return f;
}

function initAuditSheet(ss) {
  let sh = ss.getSheetByName(SHEETS.AUDIT);
  if (!sh) sh = ss.insertSheet(SHEETS.AUDIT);
  sh.clear();
  const headers = ["Seq_No", "Timestamp_UTC", "Event_Type", "Group_ID", "Actor_HMAC_64", "Zero_PII_Summary", "Prev_Hash", "Chain_Hash"];
  sh.getRange(1, 1, 1, headers.length).setNumberFormat("@").setValues([headers]).setFontWeight("bold").setBackground("#d9ead3");
  return sh;
}

// ============================================================================
// 十、 排程安裝與全閉環課堂演示腳本
// ============================================================================

function installGovernanceTriggersV32() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (["processBatchQueue", "sendDailyWitnessDigest", "enforceRetentionPolicy"].includes(t.getHandlerFunction())) {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger("processBatchQueue").timeBased().everyMinutes(5).create();
  ScriptApp.newTrigger("sendDailyWitnessDigest").timeBased().everyDays(1).atHour(23).create();
  ScriptApp.newTrigger("enforceRetentionPolicy").timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(2).create();
  Logger.log("✅ v3.2.0 三大排程觸發器安裝完成。");
}

function setupClassroomDemoV32(confirmToken) {
  return withGlobalLock(() => {
    const cfg = getRuntimeConfig();
    if ((cfg.ENVIRONMENT === "PRODUCTION" || !cfg.DRY_RUN_MODE) && confirmToken !== "CONFIRM_DEMO_RESET") {
      throw new Error("PRODUCTION_GUARD_BLOCK: 偵測到生產環境或 DRY_RUN_MODE=false，拒絕重置！");
    }

    configureRuntimeProperties({}, false);
    startNewTermCryptoEpoch();

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const schemas = {
      [SHEETS.RESPONSES]: ["Timestamp", "Submitter_Email", "Group_ID", "Appraiser_ID", "Appraisee_ID", "Score_Delivery", "Score_Collab", "Score_Quality", "Incident_Date", "Factual_Evidence", "Queue_Status", "Processed_At", "Error_Detail"],
      [SHEETS.ROSTER]: ["Group_ID", "Student_ID", "Student_Name", "Email", "Group_Base_Score"],
      [SHEETS.GOVERNANCE]: ["Group_ID", "FSM_State", "Sample_StdDev", "Group_MAD", "Pending_Folder_ID", "Case_Folder_URL", "Dossier_Doc_ID", "Assigned_Mediator", "Respondent_Reply_Logged", "Respondent_Reply_At", "Case_Opened_At", "Case_Closed_At", "Purged_At"],
      [SHEETS.SUMMARY]: ["Group_ID", "Student_ID", "Student_Name", "Ratings_Received", "Raw_Avg_Score", "Calibrated_Score", "Cal_Low_Count", "Group_Sample_SD", "FSM_State", "Multiplier", "Final_Score", "Last_Updated"],
      [SHEETS.OUTBOX]: ["Msg_ID", "Group_ID", "Alias_Code", "Recipient_Email", "Subject", "Body", "Delivery_Status", "Retry_Count", "Updated_At"]
    };

    Object.keys(schemas).forEach(name => {
      let sh = ss.getSheetByName(name);
      if (!sh) sh = ss.insertSheet(name);
      sh.clear();
      sh.getRange(1, 1, 1, schemas[name].length).setValues([schemas[name]]).setFontWeight("bold").setBackground("#e8eaed");
    });
    initAuditSheet(ss);

    const roster = [
      ["G01", "s1100001", "陳大文 (Alex)", "alex.demo@orgdemo.example", 82],
      ["G01", "s1100002", "李思思 (Bella)", "bella.demo@orgdemo.example", 82],
      ["G01", "s1100003", "張志強 (Chris)", "chris.demo@orgdemo.example", 82],
      ["G02", "s1200001", "黃嘉欣 (Grace)", "grace.demo@orgdemo.example", 85],
      ["G02", "s1200002", "林俊傑 (Kevin)", "kevin.demo@orgdemo.example", 85],
      ["G02", "s1200003", "趙懶惰 (Tony)", "tony.demo@orgdemo.example", 85],
      ["G03", "s1300001", "王小美 (May)", "may.demo@orgdemo.example", 80],
      ["G03", "s1300002", "林大明 (David)", "david.demo@orgdemo.example", 80],
      ["G03", "s1300003", "何志文 (Sam)", "sam.demo@orgdemo.example", 80],
      ["G04", "s1400001", "周明 (Leo)", "leo.demo@orgdemo.example", 84],
      ["G04", "s1400002", "吳芳 (Amy)", "amy.demo@orgdemo.example", 84]
    ];
    ss.getSheetByName(SHEETS.ROSTER).getRange(2, 1, roster.length, 5).setValues(roster);

    appendAuditEventsBatch(ss, [{
      eventType: "DEMO_V32_INITIALIZED",
      groupId: "ALL",
      rawActor: "INSTRUCTOR",
      zeroPiiSummary: `Schema=${SCHEMA_VERSION};Groups=4`
    }]);
  });
}

function simulateFullLifecycleDemoV32() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const respSheet = ss.getSheetByName(SHEETS.RESPONSES);
  const now = new Date();

  const mockRows = [
    [now, "alex.demo@orgdemo.example", "G01", "s1100001", "s1100002", 4, 4, 4, "", "準時完成文獻分析與圖表製作", "", "", ""],
    [now, "alex.demo@orgdemo.example", "G01", "s1100001", "s1100003", 3, 4, 3, "", "簡報準時完成，格式可再精進", "", "", ""],
    [now, "bella.demo@orgdemo.example", "G01", "s1100002", "s1100001", 5, 5, 5, "", "擔任組長統籌進度與核心架構", "", "", ""],
    [now, "bella.demo@orgdemo.example", "G01", "s1100002", "s1100003", 5, 5, 4, "", "每次會議準時參與並積極配合", "", "", ""],
    [now, "chris.demo@orgdemo.example", "G01", "s1100003", "s1100001", 4, 5, 4, "", "整合報告結構並協助最後校對", "", "", ""],
    [now, "chris.demo@orgdemo.example", "G01", "s1100003", "s1100002", 5, 4, 5, "", "案例分析深入且樂於補位協助", "", "", ""],

    [now, "grace.demo@orgdemo.example", "G02", "s1200001", "s1200002", 5, 5, 5, "", "與 Kevin 共同完成全組問卷與主體報告", "", "", ""],
    [now, "grace.demo@orgdemo.example", "G02", "s1200001", "s1200003", 1, 2, 1, "2026-11-18", "Tony 連續三次缺席會議，11月18日截止前未交付負責章節", "", "", ""],
    [now, "kevin.demo@orgdemo.example", "G02", "s1200002", "s1200001", 5, 5, 5, "", "黃嘉欣統籌進度並承擔額外排版工作", "", "", ""],
    [now, "kevin.demo@orgdemo.example", "G02", "s1200002", "s1200003", 2, 1, 1, "2026-11-20", "趙懶惰群組兩週已讀不回，僅於11月20日索取講稿", "", "", ""],

    [now, "leo.demo@orgdemo.example", "G04", "s1400001", "s1400002", 4, 5, 4, "", "兩人分工明確且溝通順暢", "", "", ""],
    [now, "amy.demo@orgdemo.example", "G04", "s1400002", "s1400001", 4, 4, 5, "", "按時完成資料整理與報告撰寫", "", "", ""]
  ];

  respSheet.getRange(respSheet.getLastRow() + 1, 1, mockRows.length, 13).setValues(mockRows);

  Logger.log("1. Batch + Provision + Gated Outbox: " + JSON.stringify(processBatchQueue()));
  Logger.log("2. Close Normal & OPEN (skips G04 Manual Review): " + JSON.stringify(closeNormalGroupsForTerm()));
  Logger.log("3. Resolve G04 Manual Review: " + JSON.stringify(resolveManualReview("G04", { "s1400001": 1.0, "s1400002": 1.0 }, "Equal contribution verified")));
  Logger.log("4. Log G02 Respondent Statement (64-hex HMAC): " + JSON.stringify(logRespondentStatement("G02", "Tony 提交期中就醫紀錄並承認溝通不足，同意乘數調整至 0.75。")));
  Logger.log("5. Close G02 Mediation (Bounds Checked + Upsert): " + JSON.stringify(closeMediationCase("G02", "Bilateral mediation concluded; multiplier 0.75", { "s1200003": 0.75 })));
  Logger.log("6. Audit Pre-Purge: " + verifyAuditIntegrity().message);
  Logger.log("7. Full PDPO Permanent Purge + Crypto-Shred: " + JSON.stringify(enforceRetentionPolicy(0)));
  Logger.log("8. Post-Shred Witness (Fixed System Hash): " + JSON.stringify(sendDailyWitnessDigest()));
  Logger.log("9. Audit Post-Shred: " + verifyAuditIntegrity().message);
}
