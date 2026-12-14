# EU Type IA variation (E.4.c) — structured data

Files behind two showcases on the FHIR for Global Regulatory Affairs site:

- `../pqi-ema-type-ia-e4c.html` — walk-through of one E.4.c notification
- `../pqi-ema-variation-intake.html` — EMA intake dashboard that screens eight E.4 notifications

All files are HL7 FHIR R5 JSON. All companies, products, identifiers and procedure numbers are synthetic.

## Files

| File | What it is |
|---|---|
| `guideline-e4-document.json` | Category E.4 of the Commission Variations Guidelines (C/2025/5045) as a FHIR Document bundle. This is the rules file. |
| `variation-e4c-task.json` | The notification the company sends for the Pack Alpha change (E.4.c, Type IA): one initial-submission Task following the HL7 RWI (APIX) implementation guide. |
| `organization-pack-alpha-v1.json` | The packaging organization as approved: identical to `sakura-bloom-r2/fhir/resources/Organization-pack-alpha.json` in the Sakura Bloom dossier. |
| `organization-pack-alpha-v2.json` | The same organization after the change, as submitted. Compared with the dossier record, only `name`, the street line and the narrative text differ, and a geolocation extension is added to the address. |
| `intake-queue.json` | The eight notifications used by the intake dashboard (`queue`, each an RWI Task built the same way), plus the organization records on file that they are compared with (`baseline`). |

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

## The notification (`variation-e4c-task.json`)

One FHIR Task: the initial submission from the company to EMA, following the Task pattern of the HL7 RWI implementation guide (published as APIX: https://build.fhir.org/ig/HL7/APIX---API-Exchange-for-Medicinal-Products/). Only the initial submission is shown; EMA's later status changes and any follow-up Tasks are not.

Because the example is small, all content travels inside the Task: the proposed Organization and the two DocumentReferences are `contained` resources, and each is listed in `Task.input`.

Task elements:

| Element | Value |
|---|---|
| `meta.profile` | `http://hl7.org/fhir/uv/apix/StructureDefinition/apix-task` |
| `identifier` | a UUID, and the EMA procedure number EMEA/H/C/009999/IA/0012 |
| `groupIdentifier` | the procedure group shared by all later Tasks of this procedure |
| `status` / `businessStatus` | `requested` / `submitted` |
| `intent` | `proposal` |
| `code` | `variation-type-ia` (APIX task codes) |
| `for` | the marketing authorisation EMA already holds |
| `requester` / `owner` | the marketing authorisation holder / EMA |
| `instantiatesCanonical` | the E.4.c PlanDefinition in the rules file |

`Task.input`:

| Input type | Value |
|---|---|
| `variation-classification` | E.4.c (the category the company chose, as on the application form) |
| `implementation-date` | 2026-03-02 |
| CTD `3.2.P.3.1` Manufacturer(s) | `#proposed-organization`, the Organization as it is now |
| `previous-version` | `Organization/pack-alpha/_history/1`, the record EMA holds |
| CTD `application-form` | `#register-extract`, DocumentReference (category `official-register-extract`) |
| CTD `3.2.P.3.1` | `#amended-sections`, DocumentReference (category `amended-dossier-section`) |

When the rules run, the contained Organization is evaluated as `%proposed` with the id of the record it replaces, and the record on file as `%current`.

Points not covered by the RWI guide yet, so handled with illustrative codes here: the variation classification (E.4.c) and implementation date as inputs, the link to the version on file, and attaching structured FHIR data rather than a PDF.

## Making your own version

1. Copy a PlanDefinition from the rules file and change the expressions or documentation categories for another category.
2. Copy `organization-pack-alpha-v1.json`, change it, and save it as version 2 to describe a different change.
3. Build a Task like `variation-e4c-task.json`: contain your Organization and DocumentReferences, and list each one in `Task.input` with the category and date.
4. Run the rules with the variables above, or add your Task to `intake-queue.json` to see it in the dashboard.

## Notes

- Condition 1 (same physical location and operations) is checked as: every identifier on the record on file (here the DUNS and FEI numbers) is still present, and the activities (`Organization.type`) are unchanged. A move to a new building is shown as a new DUNS number.
- Code systems, identifier systems (including the EMA OMS IDs used for the marketing authorisation holder) and URLs under `example.org` are illustrative; there is no published FHIR code system for EU variation categories yet.
- The Type IAIN timing rule has no expression, because the guideline says "immediately" without a number of days. The dashboard flags notifications sent more than 14 days after the change; that threshold is a demo assumption.
