# Modelgram

**Live app: [medigree.github.io/modelgram](https://medigree.github.io/modelgram/)**

[![CAI Badge C0:A2](https://img.shields.io/badge/CAI-C0%3AA2-2A9D8F?style=flat)](https://medigree.github.io/CAIndex?c=0&a=2)

> **AI-assisted content disclosure.** This project (code and documentation) is classified **C0:A2** on the [CAI Badge](https://medigree.github.io/CAIndex) scale — human-originated conception (ideas, structure, design decisions, corrections) with AI-drafted authorship (code and prose produced by Claude under direction).

Convert FHIR Logical Models (`StructureDefinition` JSON) into visual diagrams or exportable UML models — directly in your browser, no install required.

---

## What it does

Point Modelgram at a FHIR Logical Model and get back:

- **SVG / PNG** diagrams (rendered via PlantUML)
- **ASCII** diagrams
- **XMI 2.1 / UML 2.5** files for import into **Enterprise Architect**, **Papyrus**, **MagicDraw**, and other UML tools

It runs entirely client-side. The only external service it talks to is [plantuml.com](https://www.plantuml.com) for rendering, and a CORS proxy as a fallback when the source server doesn't allow direct fetch.

## Features

- **Works with any FHIR Logical Model** — URL or pasted JSON
- **Differential or snapshot** view (inherited elements shown in italic)
- **Optional datatypes** — displayed as `<<CodeableConcept>>` guillemets
- **Denormalize openEHR-FHIR slicing** — flatten the `items`-slice pattern used by openEHR-derived IGs into normal-looking logical elements
- **Custom class background** — defaults to ArchiMate Application Layer blue
- **ISO 11179 annotations** — classes tagged as `ObjectClass`, leaf attributes as `DataElement`, with Value Domain references carried as comments
- **XMI flavour selector** — OMG (for Enterprise Architect) or Eclipse UML2 (for Papyrus)
- **Composition links** — nested sub-elements get proper `aggregation="composite"` associations so tools draw the black-diamond lines
- **All inputs as URL parameters** — every option is URL-linkable for sharing, embedding, or scripting

## Try it

A few live examples you can click on:

- **Belgian Medication Line** (specialised logical model)
  [→ render as SVG](https://medigree.github.io/modelgram/?url=https://www.ehealth.fgov.be/standards/fhir/medication/StructureDefinition-BeModelMedicationLine.json&datatypes=true)

- **WHO SMART HIV DHIVTB** — full snapshot with datatypes
  [→ render](https://medigree.github.io/modelgram/?url=https://smart.who.int/hiv/StructureDefinition-HIVDHIVTB.json&view=snapshot&datatypes=true)

- **EHDS Patient Summary** (European Health Data Space)
  [→ render](https://medigree.github.io/modelgram/?url=https://www.xt-ehr.eu/fhir/models/StructureDefinition-EHDSPatientSummary.json&view=snapshot&datatypes=true)

- **openEHR Symptom/Sign (FHIR-wrapped archetype)** — denormalized so the clinical concepts are first-class
  [→ render](https://medigree.github.io/modelgram/?url=https://build.fhir.org/ig/HL7/fhir-symptoms-ig/en/StructureDefinition-openEHR-EHR-CLUSTER.symptom-sign.v2.json&view=snapshot&datatypes=true&denormalize=true)

- **Export to XMI for Enterprise Architect**
  [→ XMI download](https://medigree.github.io/modelgram/?url=https://www.ehealth.fgov.be/standards/fhir/medication/StructureDefinition-BeModelMedicationLine.json&format=xmi&xmi=ea)

## URL parameters

| Parameter | Values | Description |
|-----------|--------|-------------|
| `url` | URL | FHIR Logical Model JSON to fetch and render |
| `json` | URL-encoded JSON | Inline model (alternative to `url`) |
| `format` | `svg` · `png` · `txt` · `xmi` | Output format |
| `xmi` | `ea` · `papyrus` | XMI flavour (only when `format=xmi`) |
| `view` | `differential` · `snapshot` | Render diff only, or full element set |
| `datatypes` | `true` · `false` | Include element datatypes |
| `denormalize` | `true` · `false` | Flatten openEHR-FHIR `items` slicing |
| `iso11179` | `true` · `false` | Include ISO 11179 annotations |
| `bg` | hex colour | Class box background (default `#B5E8F7`) |

Full docs are in the app's **How to use** panel and in [STANDARDS.md](STANDARDS.md).

## Standards crosswalk

Modelgram touches four modeling worlds at once. The **[Standards Crosswalk](STANDARDS.md)** maps data-modeling concepts across **FHIR Logical Models**, **openEHR**, **UML / XMI**, and **ISO/IEC 11179-3**. It's organized around functional concepts — entity, attribute, datatype, value domain, cardinality, specialisation, profiling, nested structure, metadata — and is useful reading even if you don't use Modelgram.

## Importing XMI into a UML tool

### Enterprise Architect (default XMI flavour)

1. In Modelgram, choose **XMI** format and leave the XMI flavour on **OMG (Enterprise Architect)**
2. Download the `.xmi` file
3. In EA: right-click a package → **Import/Export → Import Model from XMI** → select the file

### Papyrus

1. In Modelgram, choose **XMI** format and set the XMI flavour to **Eclipse UML2 (Papyrus)**
2. Download the file and save it with a `.uml` extension
3. In Papyrus: copy the `.uml` into your project, double-click it, accept the prompt to create `.di` / `.notation` wrappers
4. Right-click the model in Model Explorer → **New Diagram → Class Diagram**
5. Drag the classes onto the canvas — composition lines will appear automatically for nested structures

## Running locally

It's three static files:

```
git clone https://github.com/medigree/modelgram
cd modelgram
# open index.html in a browser, or serve with anything:
python -m http.server 8000
```

No build step, no package manager, no framework.

## License

This project is released under the MIT License.
