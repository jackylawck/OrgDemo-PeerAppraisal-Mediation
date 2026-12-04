"use strict";

document.addEventListener("DOMContentLoaded", () => {
  const I18N = window.PEER_APPRAISAL_I18N;
  const $ = (id) => document.getElementById(id);

  const simGroup = $("simGroup");
  const simScenario = $("simScenario");
  const simEvidence = $("simEvidence");
  const simRunBtn = $("simRunBtn");
  const langBtn = $("langBtn");

  const tabStudent = $("tabStudent");
  const tabInstructor = $("tabInstructor");
  const tabMediator = $("tabMediator");
  const tabWitness = $("tabWitness");

  const fsmBadge = $("fsmBadge");
  const notifyPreview = $("notifyPreview");
  const cardTitle = $("cardTitle");
  const cardDesc = $("cardDesc");
  const cardMeta = $("cardMeta");

  const permSheets = $("permSheets");
  const permVault = $("permVault");
  const permAudit = $("permAudit");

  const auditTableBody = $("auditTableBody");
  const verifyChainBtn = $("verifyChainBtn");
  const tamperRowBtn = $("tamperRowBtn");
  const purgeDemoBtn = $("purgeDemoBtn");
  const resetDemoBtn = $("resetDemoBtn");
  const chainStatusBadge = $("chainStatusBadge");

  const GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";
  const SYSTEM_FIXED_HMAC = "SYSTEM_DAEMON_NO_PII_0000000000000000000000000000000000000000000";

  // 模擬各組名冊（供卷宗自動姓名脫敏 [Member-A/B/C] 使用，不含任何真實個人資料）
  const MOCK_ROSTERS = {
    G01: [
      { alias: "[Member-A]", tokens: ["陳大文", "Alex", "s1100001"] },
      { alias: "[Member-B]", tokens: ["李思思", "Bella", "s1100002"] },
      { alias: "[Member-C]", tokens: ["張志強", "Chris", "s1100003"] }
    ],
    G02: [
      { alias: "[Member-A]", tokens: ["黃嘉欣", "Grace", "s1200001"] },
      { alias: "[Member-B]", tokens: ["林俊傑", "Kevin", "s1200002"] },
      { alias: "[Member-C]", tokens: ["趙懶惰", "Tony", "s1200003"] }
    ],
    G04: [
      { alias: "[Member-A]", tokens: ["周明", "Leo", "s1400001"] },
      { alias: "[Member-B]", tokens: ["吳芳", "Amy", "s1400002"] }
    ]
  };

  function resolveInitialLang() {
    const param = new URLSearchParams(window.location.search).get("lang");
    if (param === "en") return "en";
    if (param === "zh" || param === "zh-HK") return "zh-HK";
    try {
      const saved = window.localStorage.getItem("peer_appraisal_lang");
      if (saved && I18N[saved]) return saved;
    } catch (e) {}
    return "zh-HK";
  }

  let currentLang = resolveInitialLang();
  let currentRole = "MEDIATOR";
  let isTampered = false;
  let originalRow2Summary = null;
  let isShredded = false;
  let isBusy = false;
  let auditLedger = [];

  let lastOutcome = {
    groupId: "G02",
    scenario: "FREE_RIDER",
    fsmState: "MEDIATION_FROZEN",
    gateCode: "PROCESSED",
    evidence: I18N[currentLang].defaultEvidence
  };

  const t = () => I18N[currentLang];

  function resolvePath(obj, path) {
    return path.split(".").reduce((acc, part) => (acc != null ? acc[part] : undefined), obj);
  }

  function scrubPiiFromText(text, groupId) {
    let out = String(text || "");
    const members = MOCK_ROSTERS[groupId] || [];
    const pairs = [];
    members.forEach((m) => {
      m.tokens.forEach((tok) => pairs.push({ token: tok, alias: m.alias }));
    });
    pairs.sort((a, b) => b.token.length - a.token.length);
    pairs.forEach(({ token, alias }) => {
      const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      out = out.replace(new RegExp(escaped, "gi"), alias);
    });
    return out;
  }

  function canonicalize(val) {
    return String(val == null ? "" : val).replace(/[\r\n]+/g, " ").replace(/\|/g, "/").trim();
  }

  function buildPayload(row) {
    return [
      canonicalize(row.seq),
      canonicalize(row.eventCode),
      canonicalize(row.groupId),
      canonicalize(row.actorHmac),
      canonicalize(row.summary),
      canonicalize(row.prevHash)
    ].join("|");
  }

  async function computeSha256Hex(message) {
    if (window.crypto && window.crypto.subtle) {
      const bytes = new TextEncoder().encode(message);
      const digest = await window.crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
    }
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < message.length; i += 1) {
      const ch = message.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    return (
      (h2 >>> 0).toString(16).padStart(8, "0") +
      (h1 >>> 0).toString(16).padStart(8, "0") +
      "000000000000000000000000000000000000000000000000"
    );
  }

  async function appendAuditEvent(eventCode, groupId, isSystemDaemon, summary) {
    const seq = String(auditLedger.length + 1);
    const prevHash = auditLedger.length > 0 ? auditLedger[auditLedger.length - 1].chainHash : GENESIS_HASH;
    const actorHmac = isSystemDaemon
      ? SYSTEM_FIXED_HMAC
      : await computeSha256Hex(`TERM_HMAC_DEMO_KEY|${groupId}|${eventCode}|${seq}`);

    const row = {
      seq,
      eventCode,
      groupId,
      actorHmac,
      summary: canonicalize(summary),
      prevHash
    };
    row.chainHash = await computeSha256Hex(buildPayload(row));
    auditLedger.push(row);
    renderAuditTable();
    await verifyAuditChain();
  }

  async function initDefaultLedger() {
    auditLedger = [];
    isTampered = false;
    originalRow2Summary = null;
    isShredded = false;

    lastOutcome = {
      groupId: "G02",
      scenario: "FREE_RIDER",
      fsmState: "MEDIATION_FROZEN",
      gateCode: "PROCESSED",
      evidence: t().defaultEvidence
    };
    simGroup.value = "G02";
    simScenario.value = "FREE_RIDER";
    simEvidence.value = t().defaultEvidence;
    currentRole = "MEDIATOR";

    await appendAuditEvent("DEMO_V32_INITIALIZED", "ALL", true, "Schema=3.2.0;Groups=3;ZeroAI=True");
    await appendAuditEvent("MEDIATION_FROZEN_PROVISIONED", "G02", false, "SampleSD=1.65;VaultCreated=True;Scrubbed=True");
    updateTamperButtonLabel();
    renderSimulation();
  }

  function renderAuditTable() {
    const dict = t();
    auditTableBody.textContent = "";
    const fragment = document.createDocumentFragment();

    auditLedger.forEach((row, idx) => {
      const tr = document.createElement("tr");
      if (isTampered && idx === 1) {
        tr.className = "status-locked";
      }

      const tdSeq = document.createElement("td");
      const strongSeq = document.createElement("strong");
      strongSeq.textContent = `#${row.seq}`;
      tdSeq.appendChild(strongSeq);

      const tdEvent = document.createElement("td");
      tdEvent.textContent = dict.eventLabels[row.eventCode] || row.eventCode;

      const tdGroup = document.createElement("td");
      tdGroup.textContent = row.groupId;

      const tdActor = document.createElement("td");
      tdActor.className = "hash-mono";
      tdActor.title = row.actorHmac;
      tdActor.textContent = row.actorHmac.startsWith("SYSTEM_")
        ? "SYSTEM_AUTO"
        : `${row.actorHmac.slice(0, 12)}...`;

      const tdSummary = document.createElement("td");
      tdSummary.className = "hash-mono";
      tdSummary.textContent = row.summary;

      const tdPrev = document.createElement("td");
      tdPrev.className = "hash-mono";
      tdPrev.title = row.prevHash;
      tdPrev.textContent = row.prevHash === GENESIS_HASH ? "GENESIS_0000..." : `${row.prevHash.slice(0, 12)}...`;

      const tdHash = document.createElement("td");
      tdHash.className = "hash-mono";
      tdHash.title = row.chainHash;
      tdHash.textContent = `${row.chainHash.slice(0, 16)}...`;

      tr.append(tdSeq, tdEvent, tdGroup, tdActor, tdSummary, tdPrev, tdHash);
      fragment.appendChild(tr);
    });

    auditTableBody.appendChild(fragment);
  }

  async function verifyAuditChain() {
    const dict = t();
    let expectedPrev = GENESIS_HASH;

    for (let i = 0; i < auditLedger.length; i += 1) {
      const row = auditLedger[i];
      if (row.prevHash !== expectedPrev) {
        chainStatusBadge.className = "status-locked status-badge";
        chainStatusBadge.textContent = dict.chainStatus.brokenPrev(i + 1);
        return false;
      }
      const recomputed = await computeSha256Hex(buildPayload(row));
      if (recomputed !== row.chainHash) {
        chainStatusBadge.className = "status-locked status-badge";
        chainStatusBadge.textContent = dict.chainStatus.tampered(i + 1);
        return false;
      }
      expectedPrev = row.chainHash;
    }

    chainStatusBadge.className = "status-ok status-badge";
    chainStatusBadge.textContent = dict.chainStatus.intact(auditLedger.length);
    return true;
  }

  function updateTamperButtonLabel() {
    tamperRowBtn.textContent = isTampered ? t().btnRestore : t().btnTamper;
  }

  function applyStaticI18n() {
    const dict = t();
    document.documentElement.lang = currentLang;
    document.title = dict.pageTitle;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const val = resolvePath(dict, key);
      if (typeof val === "string") {
        el.textContent = val;
      }
    });

    Array.from(simGroup.options).forEach((opt) => {
      if (dict.groups[opt.value]) opt.text = dict.groups[opt.value];
    });
    Array.from(simScenario.options).forEach((opt) => {
      if (dict.scenarios[opt.value]) opt.text = dict.scenarios[opt.value];
    });

    const otherLang = currentLang === "en" ? "zh-HK" : "en";
    if (simEvidence.value === I18N[otherLang].defaultEvidence) {
      simEvidence.value = dict.defaultEvidence;
      if (lastOutcome.evidence === I18N[otherLang].defaultEvidence) {
        lastOutcome.evidence = dict.defaultEvidence;
      }
    }
    updateTamperButtonLabel();
  }

  function renderSimulation() {
    const dict = t();
    const p = dict.perms;
    const n = dict.notifications;
    const mp = dict.metaPrefix;

    const humanFsm = dict.fsmLabels[lastOutcome.fsmState] || lastOutcome.fsmState;
    fsmBadge.textContent = currentLang === "en" ? `Status: ${humanFsm}` : `目前狀態：${humanFsm}`;

    const tabs = [
      { el: tabStudent, role: "STUDENT", cls: "active-student" },
      { el: tabInstructor, role: "INSTRUCTOR", cls: "active-instructor" },
      { el: tabMediator, role: "MEDIATOR", cls: "active-mediator" },
      { el: tabWitness, role: "WITNESS", cls: "active-witness" }
    ];
    tabs.forEach(({ el, role, cls }) => {
      const active = currentRole === role;
      el.className = active ? `role-tab ${cls}` : "role-tab";
      el.setAttribute("aria-pressed", String(active));
    });

    const isMediation = lastOutcome.fsmState === "MEDIATION_FROZEN";
    const isPurged = lastOutcome.fsmState === "PURGED_PDPO";

    if (currentRole === "STUDENT") {
      permSheets.className = "status-locked";
      permSheets.textContent = p.studentSheets;
      permVault.className = "status-locked";
      permVault.textContent = p.studentVault;
      permAudit.className = "status-locked";
      permAudit.textContent = p.studentAudit;
    } else if (currentRole === "INSTRUCTOR") {
      permSheets.className = "status-ok";
      permSheets.textContent = p.instSheets;
      permVault.className = isPurged ? "status-warn" : (isMediation ? "status-ok" : "status-warn");
      permVault.textContent = isPurged ? p.instVaultPurged : (isMediation ? p.instVaultActive : p.instVaultNone);
      permAudit.className = "status-warn";
      permAudit.textContent = p.instAudit;
    } else if (currentRole === "MEDIATOR") {
      permSheets.className = "status-locked";
      permSheets.textContent = p.medSheets;
      permVault.className = isPurged ? "status-warn" : (isMediation ? "status-ok" : "status-locked");
      permVault.textContent = isPurged ? p.medVaultPurged : (isMediation ? p.medVaultActive : p.medVaultNone);
      permAudit.className = "status-locked";
      permAudit.textContent = p.medAudit;
    } else {
      permSheets.className = "status-locked";
      permSheets.textContent = p.witSheets;
      permVault.className = "status-locked";
      permVault.textContent = p.witVault;
      permAudit.className = "status-ok";
      permAudit.textContent = p.witAudit;
    }

    const headHash = auditLedger.length > 0 ? auditLedger[auditLedger.length - 1].chainHash.slice(0, 16) : GENESIS_HASH.slice(0, 16);
    const keyStatusText = isShredded ? mp.keyShredded : mp.keyActive;

    if (currentRole === "WITNESS") {
      notifyPreview.className = "adaptive-card-preview alert-ok";
      cardTitle.textContent = n.witTitle;
      cardDesc.textContent = n.witDesc(headHash, isShredded);
      cardMeta.textContent = `${mp.witnessTarget}: witness@orgdemo.example · ${mp.chainLen}: ${auditLedger.length} · ${mp.keyState}: ${keyStatusText}`;
      return;
    }

    if (isPurged) {
      notifyPreview.className = "adaptive-card-preview alert-warn";
      cardTitle.textContent = n.studentPurgedTitle;
      cardDesc.textContent = n.studentPurgedDesc;
      cardMeta.textContent = `${mp.fsm}: PURGED_PDPO · ${mp.keyState}: ${keyStatusText}`;
      return;
    }

    if (currentRole === "MEDIATOR") {
      if (isMediation) {
        const scrubbed = scrubPiiFromText(lastOutcome.evidence, lastOutcome.groupId);
        notifyPreview.className = "adaptive-card-preview alert-danger";
        cardTitle.textContent = n.medTitleActive(lastOutcome.groupId);
        cardDesc.textContent = n.medDescActive(scrubbed);
      } else {
        notifyPreview.className = "adaptive-card-preview";
        cardTitle.textContent = n.medTitleIdle;
        cardDesc.textContent = n.medDescIdle;
      }
    } else if (currentRole === "INSTRUCTOR") {
      notifyPreview.className = isMediation ? "adaptive-card-preview alert-danger" : "adaptive-card-preview alert-ok";
      cardTitle.textContent = n.instTitle(lastOutcome.groupId, humanFsm);
      if (lastOutcome.fsmState === "MANUAL_REVIEW_REQUIRED") {
        cardDesc.textContent = n.instDescManual;
      } else if (isMediation) {
        cardDesc.textContent = n.instDescMed;
      } else if (lastOutcome.gateCode.startsWith("REJECTED") || lastOutcome.gateCode.startsWith("FLAGGED")) {
        cardDesc.textContent = n.instDescBlocked;
      } else {
        cardDesc.textContent = n.instDescNormal;
      }
    } else {
      if (lastOutcome.gateCode.startsWith("REJECTED") || lastOutcome.gateCode.startsWith("FLAGGED")) {
        notifyPreview.className = "adaptive-card-preview alert-danger";
        cardTitle.textContent = n.studentBlockedTitle(lastOutcome.groupId, lastOutcome.gateCode);
        cardDesc.textContent = n.studentBlockedDesc;
      } else if (lastOutcome.fsmState === "MANUAL_REVIEW_REQUIRED") {
        notifyPreview.className = "adaptive-card-preview alert-warn";
        cardTitle.textContent = n.studentManualTitle(lastOutcome.groupId);
        cardDesc.textContent = n.studentManualDesc;
      } else if (isMediation) {
        notifyPreview.className = "adaptive-card-preview alert-danger";
        cardTitle.textContent = n.studentMedTitle(lastOutcome.groupId);
        cardDesc.textContent = n.studentMedDesc;
      } else {
        notifyPreview.className = "adaptive-card-preview alert-ok";
        cardTitle.textContent = n.studentNormalTitle(lastOutcome.groupId);
        cardDesc.textContent = n.studentNormalDesc;
      }
    }

    cardMeta.textContent = `${mp.fsm}: ${lastOutcome.fsmState} · ${mp.gate}: ${lastOutcome.gateCode} · ${mp.keyState}: ${keyStatusText}`;
  }

  simRunBtn.addEventListener("click", async () => {
    if (isBusy) return;
    isBusy = true;
    simRunBtn.disabled = true;

    try {
      const groupId = simGroup.value;
      const scenario = simScenario.value;
      const evidence = simEvidence.value.trim().slice(0, 200);
      isShredded = false;

      if (groupId === "G04" && (scenario === "NORMAL" || scenario === "FREE_RIDER")) {
        lastOutcome = { groupId, scenario, fsmState: "MANUAL_REVIEW_REQUIRED", gateCode: "PROCESSED", evidence };
        currentRole = "INSTRUCTOR";
        await appendAuditEvent("SMALL_GROUP_MANUAL_REVIEW", groupId, false, "GroupSize=2;BypassedAutoDispersion");
      } else if (scenario === "ROSTER_FAIL") {
        lastOutcome = { groupId, scenario, fsmState: "OPEN", gateCode: "REJECTED_NOT_IN_ROSTER", evidence };
        currentRole = "INSTRUCTOR";
        await appendAuditEvent("REJECTED_NOT_IN_ROSTER", groupId, false, "Gate=2;Reason=NotInRosterOrEmailMismatch");
      } else if (scenario === "SELF_EVAL") {
        lastOutcome = { groupId, scenario, fsmState: "OPEN", gateCode: "REJECTED_SELF_EVAL", evidence };
        currentRole = "STUDENT";
        await appendAuditEvent("REJECTED_SELF_EVAL", groupId, false, "Gate=3;Reason=SelfEvaluationBlocked");
      } else if (scenario === "NO_EVIDENCE") {
        lastOutcome = { groupId, scenario, fsmState: "OPEN", gateCode: "FLAGGED_NO_EVIDENCE", evidence };
        currentRole = "STUDENT";
        await appendAuditEvent("FLAGGED_NO_EVIDENCE", groupId, false, "Gate=5;Reason=LowScoreMissingDateOrFacts");
      } else if (scenario === "FREE_RIDER") {
        lastOutcome = { groupId, scenario, fsmState: "MEDIATION_FROZEN", gateCode: "PROCESSED", evidence };
        currentRole = "MEDIATOR";
        await appendAuditEvent("MEDIATION_FROZEN_PROVISIONED", groupId, false, "SampleSD=1.65;VaultCreated=True;OutboxGated=Sent");
      } else {
        lastOutcome = { groupId, scenario, fsmState: "NORMAL_AUTO_GRADED", gateCode: "PROCESSED", evidence };
        currentRole = "STUDENT";
        await appendAuditEvent("NORMAL_AUTO_GRADED", groupId, false, "SampleSD=0.18;CalibratedMultiplier=1.02");
      }

      renderSimulation();
    } finally {
      isBusy = false;
      simRunBtn.disabled = false;
    }
  });

  verifyChainBtn.addEventListener("click", async () => {
    await verifyAuditChain();
  });

  tamperRowBtn.addEventListener("click", async () => {
    if (auditLedger.length < 2) return;
    if (!isTampered) {
      originalRow2Summary = auditLedger[1].summary;
      auditLedger[1].summary = "TAMPERED_SCORE_MODIFIED";
      isTampered = true;
    } else {
      auditLedger[1].summary = originalRow2Summary;
      isTampered = false;
    }
    updateTamperButtonLabel();
    renderAuditTable();
    await verifyAuditChain();
  });

  purgeDemoBtn.addEventListener("click", async () => {
    if (isBusy || isShredded) return;
    isBusy = true;
    try {
      isShredded = true;
      lastOutcome.fsmState = "PURGED_PDPO";
      lastOutcome.gateCode = "PURGED_PDPO";
      lastOutcome.evidence = "[REDACTED_PDPO]";
      currentRole = "WITNESS";
      await appendAuditEvent("PDPO_PERMANENT_PURGE_COMPLETED", lastOutcome.groupId, true, "SheetsRedacted=5;DriveV3Removed=True;RetentionDays=90");
      await appendAuditEvent("TERM_CRYPTO_SHREDDED", "ALL", true, "TermHmacKeyDestroyed=True;FixedSystemHashActive=True");
      renderSimulation();
    } finally {
      isBusy = false;
    }
  });

  resetDemoBtn.addEventListener("click", async () => {
    if (isBusy) return;
    isBusy = true;
    try {
      await initDefaultLedger();
    } finally {
      isBusy = false;
    }
  });

  langBtn.addEventListener("click", async () => {
    currentLang = currentLang === "zh-HK" ? "en" : "zh-HK";
    try { window.localStorage.setItem("peer_appraisal_lang", currentLang); } catch (e) {}
    applyStaticI18n();
    renderSimulation();
    renderAuditTable();
    await verifyAuditChain();
  });

  tabStudent.addEventListener("click", () => { currentRole = "STUDENT"; renderSimulation(); });
  tabInstructor.addEventListener("click", () => { currentRole = "INSTRUCTOR"; renderSimulation(); });
  tabMediator.addEventListener("click", () => { currentRole = "MEDIATOR"; renderSimulation(); });
  tabWitness.addEventListener("click", () => { currentRole = "WITNESS"; renderSimulation(); });

  applyStaticI18n();
  initDefaultLedger();
});
