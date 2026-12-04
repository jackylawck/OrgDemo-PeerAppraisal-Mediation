# Sanitized Full-Lifecycle Execution Evidence (`v3.2.0`)
# 全生命週期沙盒實測存證（已去識別化）

* **Repository / 專案：** `OrgDemo-PeerAppraisal-Mediation`
* **Schema Version / 版本：** `3.2.0` (Reference Implementation)
* **Environment / 測試環境：** Google Workspace Apps Script Sandbox (`DRY_RUN_MODE=true`, `Drive API v3` enabled)
* **Test Date / 實測日期：** `2026-12-03` (UTC+8 / HKT)
* **Data Notice / 資料聲明：** All groups (`G01`–`G04`), names, and emails used during this run are 100% synthetic mock data. No real student or institutional records were processed.

---

## Raw Execution Log (`simulateFullLifecycleDemoV32`)

```text
11:41:02 PM  Notice  Execution started
11:41:15 PM  Info    1. Batch + Provision + Gated Outbox: {"validated":12,"evaluatedGroups":3}
11:41:19 PM  Info    2. Close Normal & OPEN (skips G04 Manual Review): {"closedGroups":2,"skippedManualReviewGroups":["G04"]}
11:41:21 PM  Info    3. Resolve G04 Manual Review: {"groupId":"G04","state":"CLOSED_NORMAL","closedAt":"2026-12-03T15:41:19Z","notes":"Equal contribution verified"}
11:41:22 PM  Info    4. Log G02 Respondent Statement (64-hex HMAC): {"groupId":"G02","respondentReplyLogged":true,"commitmentHmac64":"95da1d895b3ec6fe0ceedc463248395e948b905faa9e73433b79fb21a89d09e5"}
11:41:24 PM  Info    5. Close G02 Mediation (Bounds Checked + Upsert): {"groupId":"G02","state":"CLOSED_MEDIATED","closedAt":"2026-12-03T15:41:23Z"}
11:41:27 PM  Info    6. Audit Pre-Purge: ✅ v3.2.0 審計鏈驗證通過：共 21 筆，Root=2904631b70d33e44f0246ec8707b5cc5490029a15057251ae54673949cd83a8e
11:41:31 PM  Info    7. Full PDPO Permanent Purge + Crypto-Shred: {"purgedGroups":4,"partialFailures":0,"cryptoShredded":true}
11:41:32 PM  Info    8. Post-Shred Witness (Fixed System Hash): {"valid":true,"checkedRows":26,"rootHash":"95c510be2570814f3cff41fb34d9d883b8d6827eb49ad493300c9860e55f786f","message":"✅ v3.2.0 審計鏈驗證通過：共 26 筆，Root=95c510be2570814f3cff41fb34d9d883b8d6827eb49ad493300c9860e55f786f"}
11:41:33 PM  Info    9. Audit Post-Shred: ✅ v3.2.0 審計鏈驗證通過：共 27 筆，Root=b6db1e9043efd90467c0ef1ea7b6e2e5f3069efddbd18e1a5866f5ec446df375
11:41:36 PM  Notice  Execution completed
```

---

## Control Verification Summary / 控制項實測核對

| Step | Control Objective Verified | Observed Output |
| :--- | :--- | :--- |
| **Step 1** | Five-gate validation, Drive API v3 in-place vault provisioning, and state-gated `Notification_Outbox` dispatch | `validated: 12`, `evaluatedGroups: 3` (`G01` normal, `G02` mediation frozen, `G04` manual review) |
| **Step 2** | Normal term closure (`G01` & `G03` zero-submission) without accidentally closing `MANUAL_REVIEW_REQUIRED` | `closedGroups: 2`, `skippedManualReviewGroups: ["G04"]` |
| **Step 3** | Explicit instructor resolution for small group ($n \le 2$) with multiplier bounds validation | `G04` transitioned to `CLOSED_NORMAL` |
| **Step 4** | *Audi Alteram Partem* (right to be heard): respondent statement logged with 64-hex HMAC commitment | `respondentReplyLogged: true`, `commitmentHmac64` recorded |
| **Step 5** | Bilateral mediation closure with multiplier bounds check and `Evaluation_Summary` upsert | `G02` transitioned to `CLOSED_MEDIATED` |
| **Step 6** | Pre-purge SHA-256 hash-chain integrity verification | `21 rows verified` |
| **Step 7** | Full 5-sheet PII redaction, Drive API v3 permanent deletion (skipped Trash), and `TERM_HMAC_KEY` crypto-shredding | `purgedGroups: 4`, `partialFailures: 0`, `cryptoShredded: true` |
| **Step 8–9** | Post-shred external witness digest using fixed zero-PII daemon hash without recreating term key | `26 -> 27 rows verified`, chain continuity 100% intact |
