# Governance Workflow & Finite State Machine (`flows/`)

## Finite State Machine (Group Lifecycle)

```mermaid
stateDiagram-v2
    [*] --> OPEN : Roster Loaded
    OPEN --> NORMAL_AUTO_GRADED : Dispersion & Calibrated Scores Normal
    OPEN --> MANUAL_REVIEW_REQUIRED : Group Size <= 2
    OPEN --> MEDIATION_PENDING_PROVISION : Sample SD / MAD / Free-Rider Triggered
    NORMAL_AUTO_GRADED --> MEDIATION_PENDING_PROVISION : Subsequent Anomaly Detected

    MEDIATION_PENDING_PROVISION --> MEDIATION_FROZEN : Drive v3 Vault & Broken-Inheritance ACL Provisioned
    MEDIATION_FROZEN --> MEDIATION_FROZEN : Late Valid Submissions Appended to Dossier (No Auto-Downgrade)

    NORMAL_AUTO_GRADED --> CLOSED_NORMAL : closeNormalGroupsForTerm()
    OPEN --> CLOSED_NORMAL : closeNormalGroupsForTerm()
    MANUAL_REVIEW_REQUIRED --> CLOSED_NORMAL : resolveManualReview()
    MEDIATION_FROZEN --> CLOSED_MEDIATED : logRespondentStatement() + closeMediationCase()

    CLOSED_NORMAL --> PURGE_PARTIAL_PENDING : Retention Elapsed (External API Error)
    CLOSED_MEDIATED --> PURGE_PARTIAL_PENDING : Retention Elapsed (External API Error)
    PURGE_PARTIAL_PENDING --> PURGED_PDPO : Retry Succeeded (Drive v3 + Form Cleared)

    CLOSED_NORMAL --> PURGED_PDPO : 90-Day Retention Purge Succeeded
    CLOSED_MEDIATED --> PURGED_PDPO : 90-Day Retention Purge Succeeded
    PURGED_PDPO --> [*] : All Groups Purged -> TERM_HMAC_KEY Crypto-Shredded
```
