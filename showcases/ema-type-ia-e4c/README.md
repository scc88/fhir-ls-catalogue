# EU Type IA variation (E.4.c) — structured data

Files behind two showcases on the FHIR for Global Regulatory Affairs site:

- `../pqi-ema-type-ia-e4c.html` — walk-through of one E.4.c notification
- `../pqi-ema-variation-intake.html` — EMA intake dashboard that screens eight E.4 notifications

All files are HL7 FHIR R5 JSON. All companies, products, identifiers and procedure numbers are synthetic.

## Files

| File | What it is |
|---|---|
| `guideline-e4-document.json` | Category E.4 of the Commission Variations Guidelines (C/2025/5045) as a FHIR Document bundle. This is the rules file. |
| `variation-e4c-document.json` | The notification the company sends for the Pack Alpha change (E.4.c, Type IA), as a FHIR Document bundle. |
| `organization-pack-alpha-v1.json` | The packaging organization as approved (before the change). |
| `organization-pack-alpha-v2.json` | The same organization after the change (new name and street; old address kept with `use = old`). |
| `intake-queue.json` | The eight notifications used by the intake dashboard (`queue`), plus the organization records on file that they are compared with (`baseline`). |

## The rules file (`guideline-e4-document.json`)

Bundle `type = document`. Entries:

- **Composition** — the guideline text, one section per part of E.4: scope, sub-categories E.4.a–c, conditions C1–C2, documentation D1–D3, how to submit, related EMA Q&A. The wording is condensed; the Official Journal text on EUR-Lex is authoritative: https://eur-lex.europa.eu/eli/C/2025/5045/oj
- **CodeSystem** `eu-variation-category` — codes E, E.4, E.4.a, E.4.b, E.4.c, each with its procedure type (IA or IAIN).
- **PlanDefinition** ×3 — one per sub-category. Each `action` is a rule:
  - `linkId = applicability` — when this sub-category applies
  - `C1`, `C2` — conditions to be fulfilled (`code.text = condition-to-be-fulfilled`)
  - `D1`–`D3` — documentation to be supplied (`input` names the DocumentReference category required)
  - `timing` — the notification deadline
- **Organization** — the European Commission as author.

Rule expressions are FHIRPath. They expect these variables:

| Variable | Value |
|---|---|
| `%current` | Organization on record (version 1) |
| `%proposed` | Organization in the notification (version 2) |
| `%mah` | The marketing authorisation holder Organization |
| `%implemented` | Date the change was made (`Task.executionPeriod.start`) |
| `%received` | Date the notification was received |

Example with fhirpath.js (https://github.com/HL7/fhirpath.js):

```js
const fhirpath = require("fhirpath");
const expr = pd.action.find(a => a.linkId === "C1").condition[0].expression.expression;
const met = fhirpath.evaluate({}, expr, { current: v1, proposed: v2, mah, implemented: "2026-03-02", received: "2026-12-10" });
// met -> [true]
```

## The notification (`variation-e4c-document.json`)

Bundle `type = document`. Entries:

- **Composition** — cover: the sections of the notification
- **RegulatedAuthorization** — the marketing authorisation; the procedure is in `case`
- **Task** — the change being reported: `code` = E.4.c, `instantiatesCanonical` = the E.4.c PlanDefinition, `executionPeriod.start` = date of change
- **Organization** — the packaging organization, version 2
- **Provenance** — links version 2 to version 1 and to the register extract
- **DocumentReference** ×2 — the register extract (category `official-register-extract`) and the amended dossier sections (`amended-dossier-section`)
- **Organization** ×2 — the marketing authorisation holder and EMA

## Making your own version

1. Copy a PlanDefinition from the rules file and change the expressions or documentation categories for another category.
2. Copy `organization-pack-alpha-v1.json`, change it, and save it as version 2 to describe a different change.
3. Build a notification bundle like `variation-e4c-document.json` with your Organization, a Task naming the category, and your DocumentReferences.
4. Run the rules with the variables above, or add your bundle to `intake-queue.json` to see it in the dashboard.

## Notes

- Code systems, identifier systems (including the EMA OMS IDs) and URLs under `example.org` are illustrative; there is no published FHIR code system for EU variation categories yet.
- The Type IAIN timing rule has no expression, because the guideline says "immediately" without a number of days. The dashboard flags notifications sent more than 14 days after the change; that threshold is a demo assumption.
