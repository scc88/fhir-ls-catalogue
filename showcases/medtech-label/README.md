# MedTech labelling showcases

Use case 1: **implant label and implant card**. A proposed FHIR R5 approach for digital medical device labelling, shown on a fictitious class III humeral head (GlobalMed Ultra Implantable). The main page is `standard-medtech-label.html` at the site root.

`implant.html` is a single-page app with five views (URL fragment in brackets):

| View | What it shows |
|---|---|
| Proposed approach (`#approach`) | Common information elements, then three levels (1 document with coded sections, 2 structured data, 3 textLink phrase-to-field links), plus the demonstrator, mapped to FHIR R5 |
| Only what applies (`#apply`) | Device questions filter the master matrix; presets for the humeral head, a bone screw (Art. 18(3) exempt) and a non-sterile EU non-implant |
| Implant label (`#label`, `#label/L18`) | The 27 elements of a sterile barrier system label, each traced to its MDR source, standard and FHIR location; the inspector shows the element's section at each level |
| Implant card (`#card`) | Art. 18 card fields by data owner (manufacturer, production, hospital) and the completed card as a Composition |
| Data model (`#model`) | The FHIR resources of the use case by level (common, 1, 2, 3, demonstrator) |

## Synthetic data only

- GlobalMed, Ultra Implantable, MedDevFront, Notified Body 1234, Example University Hospital and the patient are fictitious. Every resource carries the `HTEST` security label.
- The label layout follows the MedTechLabel "label requirements anatomy" example (a generic implant). The device was changed to a humeral head because screws are exempt from the implant card under MDR Art. 18(3).
- The UDI-DI `01234567891019` has a valid GS1 check digit but is not a real GTIN. The 2D codes on the label and card are illustrative patterns and are not scannable.
- MRI conditions, material proportions and patient information text are invented for the showcase.
- EMDN for the humeral head is left as "to be confirmed". EMDN P09120699 (bone screws) is used only in the applicability preset.

## Coding notes

- `CodeSystem/labeling-information-element` (canonical in the med-tech-label IG) is the draft master matrix: properties `artefact`, `regulatory-source`, `standard`, `owner`, `applies-when`, `fhir-location`, `fhir-fit`, `symbol`.
- `CodeSystem/iso15223-symbol` holds placeholder codes keyed on ISO 15223-1 clause numbers.
- Document types use the draft code system of the med-tech-label IG (`http://hl7.org/fhir/uv/med-tech-label/CodeSystem/device-labeling-document-type`).
- Manufacturer resources use the base `https://fhir.globalmed.example`; hospital resources `https://fhir.example-hospital.no`. The implant card record references manufacturer resources by absolute URL.
- Level 3: section narrative phrases carry `textLink` (`http://hl7.org/fhir/StructureDefinition/textLink`) with `htmlid`, `data` (resource reference) and a FHIRPath `selector`.
- Images: an image that is part of a document (the printed UDI carrier) is a Base64 Binary contained in the Composition, shown with `<img src="#id">`. An image of the device (the drawing) is a DocumentReference (type `device-image`, subject = DeviceDefinition) plus a Binary entry in the Bundle; the narrative uses the Binary's fullUrl as `src`, and a `textLink` ties the `<img>` to the DocumentReference.
- Resources are validated against the FHIR R5 resource definitions (fhir.resources) when generated. They have not been run through the HL7 FHIR validator.

## Files

- `implant-layers.html`: 3D layer view (carton and label, sterile packaging and documents, device, material, implanted device as demonstrator). Uses `../vendor/three-r149.min.js` and reads `data/mtl-data.js`; no data of its own.
- `implant.html`, `medtech-label.js`, `medtech-label.css`: the page. Styling builds on `../pqi-types/pqi-types.css` and `../epi-types/epi-types.css`.
- `fhir/*.json`: 2 CodeSystems, 3 ValueSets and 5 Bundles (generated).
- `data/mtl-data.js`: the same resources and the master matrix for the page (generated). Do not edit by hand.

## Rebuild

The scripts that build this content are maintained separately and are not part of this repository.

