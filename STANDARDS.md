# Data Modeling Crosswalk: FHIR · openEHR · UML/XMI · ISO 11179

This document organises the crosswalk around **functional concepts** used when modeling data — entities, attributes, datatypes, cardinality, allowed values, relationships, nested structures, metadata — and shows how each of four standards expresses each notion:

- **FHIR Logical Models** — HL7's way of declaring domain models in healthcare exchange.
- **openEHR** — two-level clinical modeling (Reference Model + archetypes).
- **UML 2.5 / XMI** — the general-purpose modeling language and interchange format.
- **ISO/IEC 11179-3** — the metadata registry metamodel.

None of these four is privileged. The left column of every table is the *functional concept*, and each standard's column shows what it's called there. A dash (—) means the standard has no direct equivalent; a parenthetical note means it is carried indirectly (via an extension mechanism, a profile, OCL, etc.).

Modelgram today imports FHIR Logical Models and produces PlantUML diagrams or XMI, but the crosswalk below is independent of that pipeline — it would apply equally to a tool starting from ADL archetypes or registry records.

---

## 1. Core concepts

| Functional concept | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|-----------------|--------------------|---------|-----------|-------------|
| **Entity** (class of things) | `StructureDefinition` (`kind=logical`) | archetype (at ENTRY/CLUSTER/COMPOSITION) | `Class` | `Object_Class` |
| **Attribute** (characteristic of an entity) | `ElementDefinition` (leaf) | `ELEMENT` node | `Property` / `ownedAttribute` | `Data_Element` (DEC + Value Domain) |
| **Nested sub-structure** (an attribute with its own attributes) | dot-paths (`Parent.child.grandchild`) | `CLUSTER.items` (recursive via `ITEM`) | nested `Class` (composition) | — (flat; reified as separate Object Class) |
| **Datatype** (what kind of value) | `type[].code` (`string`, `Quantity`, `CodeableConcept`, ...) | `DV_*` class of ELEMENT.value | `Property.type → PrimitiveType` or `Class` | datatype of the `Value_Domain` |
| **Value domain** (which values are allowed) | `binding.valueSet`, `minValue[x]`, `maxValue[x]`, `pattern[x]`, etc. | terminology subset + RM range constraints | `Enumeration` / OCL constraint | `Value_Domain` (registered set of permissible values) |
| **Cardinality** | `min` / `max` | `occurrences.lower` / `.upper` | `lowerValue` / `upperValue` | usage constraint (not formalised) |
| **Relationship / reference** | `type[].profile`, `Reference(Profile)` | archetype `SLOT`, archetype link | `Association` / typed attribute | DE whose Value Domain is another Object Class |
| **Specialisation** (new derived type) | `derivation=specialization` + `baseDefinition` | specialised archetype (`parent_archetype_id`) | `generalization` | classification hierarchy |
| **Profiling / constraint** (restrict existing type) | `derivation=constraint` | template | OCL constraint on a class | context-specific usage |
| **Business rule / invariant** | `constraint[]` (FHIRPath) | ADL `rules` | OCL `constraint` | — |
| **Model metadata** (version, status, owner) | `url`, `version`, `status`, `publisher` | archetype header (`uid`, `lifecycle_state`, author) | tagged values on `Model` | `Administration_Record`, `Stewardship_Record` |

---

## 2. Entity (class of things)

*"A Patient", "a Prescription", "a Medication Line"* — the class with a name, documentation, and attributes.

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| The entity itself | `StructureDefinition` with `kind=logical` | archetype at ENTRY / CLUSTER / COMPOSITION | `Class` / `packagedElement xmi:type="uml:Class"` | `Object_Class` |
| Human name | `name` / `title` | archetype `concept` term | `Class.name` | `Object_Class.name` |
| Canonical identifier | `url` | `archetype_id` | namespace + qualified name | `Administered_Item.identifier` |
| Documentation | `description`, `purpose` | archetype description | `ownedComment` | `Definition.text` |
| Parent / base | `baseDefinition` | `parent_archetype_id` | `generalization` | classification hierarchy |
| Container / package | Implementation Guide | archetype folder / CKM | `Package` | `Classification_Scheme` |

---

## 3. Attribute (characteristic of an entity)

*A "field", "property", or "data element"* — a named slot on the entity with a datatype, cardinality, and meaning.

### 3.1 Identity and documentation

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Stable internal identifier | `ElementDefinition.id` / `path` | `node_id` (e.g. `at0001`) | `xmi:id` | `Administered_Item.identifier` |
| Human short label | `ElementDefinition.short` | ontology term text (per language) | `Property.name` | `Designation.sign` |
| Full definition | `ElementDefinition.definition` | ontology description | `ownedComment` body | `Definition.text` |
| Aliases / synonyms | `ElementDefinition.alias[]` | ontology synonyms | — | `Designation[*]` |
| Usage notes | `ElementDefinition.comment` | archetype description purpose/use | `ownedComment` | `Definition.text` (scope) |
| Requirements / rationale | `ElementDefinition.requirements` | archetype `use` / `misuse` | — (tagged value) | `Definition.text` (usage) |
| Conceptual meaning | `ElementDefinition.code` | archetype `concept` on the parent | — (tagged value) | `Data_Element_Concept` |
| Multilingual text | `extension` (translation) | built-in per-ontology term | — (requires profile) | per-`Designation` `language` |

**A note on identity.** An attribute is typically thought of as having one "name". In practice each standard carries *several* layers:
- a **stable key** (for versioning / traceability — e.g. `at0001`, `xmi:id`)
- a **technical name** used in code (e.g. `adherence.status`, `Property.name`)
- a **display label** for humans (e.g. `short` in FHIR, ontology term in openEHR, `Designation.sign` in 11179)

The separation matters most in 11179 (where the human label is reusable and translatable via multiple `Designation`s), least in UML (where `name` often doubles as both).

### 3.2 Cardinality and occurrence

*How many times this attribute may appear in an instance.*

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Minimum | `min` | `occurrences.lower` | `lowerValue` | usage constraint (not formalised) |
| Maximum | `max` | `occurrences.upper` | `upperValue` | usage constraint |
| Required (must-support) | `mustSupport`, `min≥1` | `existence[1..1]` | `isRequired` (via lower=1) | (implicit) |
| Ordered collection | `ordered` (in slicing) | list vs set semantics | `isOrdered` | — |
| Unique items | via `slicing.discriminator` | `is_single` | `isUnique` | — |

---

## 4. Datatype

*What kind of value the attribute holds* — a primitive (string, integer, date), a complex type (Quantity, CodeableConcept), a reference to another entity, or a choice between several types.

The datatype answers "what *shape* of value is this?". It is distinct from the **value domain** (Section 5), which answers "which *specific values* are permitted?". An attribute typed as `string` has a datatype; an attribute typed as `string` **and** constrained to `{"M", "F", "O"}` has both a datatype *and* a value domain.

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Primitive | `type[].code` (`string`, `integer`, `dateTime`, ...) | `DV_*` class of ELEMENT.value | `Property.type → PrimitiveType` | datatype attribute on the Value Domain |
| Complex / structured | `type[].code` (`Quantity`, `CodeableConcept`, `Identifier`, ...) | composite `DV_*` (e.g. `DV_QUANTITY`, `DV_CODED_TEXT`) | `Property.type → DataType` / `Class` | structured datatype (ISO/IEC 11404 handoff) |
| Referenced type | `type[].profile`, `targetProfile` | archetype `SLOT` / archetype link | `Property.type → Class` | reference Value Domain |
| Choice type (one of) | multiple entries in `type[]` | sliced `.value` on ELEMENT | generalisation or type union | alternative Value Domains |
| Unit of measure | (carried via `Quantity` datatype + binding) | `DV_QUANTITY.units` | — (tagged value) | `Unit_of_Measure` |

**Note on overlap with Value Domain.** FHIR's `type[].code=CodeableConcept` only says "this holds a coded concept" (datatype). It takes an additional `binding.valueSet` to say *which* concepts are allowed (value domain). In ISO 11179 these are cleanly separate: the Value Domain has both a datatype attribute *and* a Conceptual Domain / Permissible Values list. openEHR and UML tend to fuse them at the model level.

---

## 5. Value domain (allowed values)

*Which specific values are permitted* — a picklist of codes, a numeric range, a length cap, a regex, a fixed value.

This is where the four standards differ most philosophically. **ISO 11179 treats the permitted-values set as a closed, registered artefact** (`Value_Domain` is an Administered Item). **FHIR is deliberately looser** — a coded element's `binding.valueSet` may be strict, advisory, or purely illustrative depending on `binding.strength`, and elements often have no binding at all. **openEHR** sits closer to 11179: the archetype fixes a terminology subset as a constraint. **UML** enumerations are strict, matching 11179's closed semantics.

### 5.1 Coded values (picklists)

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Picklist / value set | `binding.valueSet` | terminology subset on `defining_code` | `Enumeration` | `Value_Domain` (enumerated) |
| Picklist behaviour | `binding.strength` (`required` / `extensible` / `preferred` / `example`) or absent | closed by default (ADL constraint) | closed (enumerations don't expand) | closed (registry artefact) |
| One permissible value | `ValueSet.expansion.contains.code` | single `CODE_PHRASE` | `EnumerationLiteral` | `Permissible_Value` |
| Concept system behind values | `CodeSystem` | terminology system | — | `Conceptual_Domain` |

**The "open vs closed picklist" axis.** This is the single biggest design difference across these standards:

- **ISO 11179 and UML enumerations are always closed** — the value set *is* the allowed values.
- **openEHR** is effectively closed at the archetype level, though implementations may relax it.
- **FHIR deliberately exposes the axis** via `binding.strength`:
  - `required` — strict enumeration (like 11179/UML)
  - `extensible` — prefer the list but other codes allowed
  - `preferred` — the list is a suggestion only
  - `example` — the list is illustrative, not normative
  - or *no binding at all* — any string/code goes

This is not an omission in FHIR — it is a deliberate choice to accommodate local terminology variation in real-world healthcare exchange.

### 5.2 Non-coded value constraints

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Default value | `defaultValue[x]` | default assumed value | `defaultValue` | `Value_Meaning.default` (indirect) |
| Fixed value | `fixed[x]` | fixed `DV_*` value | (via OCL) | — |
| Pattern value | `pattern[x]` | pattern constraint | (via OCL) | — |
| Min / max value (numeric, date) | `minValue[x]` / `maxValue[x]` | RM range constraint | (via OCL) | `Value_Domain.minimum/maximum_characters_quantity` (indirect) |
| Max length (string) | `maxLength` | length constraint | (via OCL) | `Value_Domain.maximum_character_quantity` |
| Regex / format | via constraint / FHIRPath | ADL regex | (via OCL) | `Value_Domain.format` |
| Example values | `example[]` | archetype example | — | `example` |

---

## 6. Relationships and structure

### 6.1 Relationship / reference between entities

*A link from one entity to another — an order references a patient, a prescription references a medication.*

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Reference to another model | `type[].profile`, `Reference(Profile)` | archetype `SLOT`, archetype link | `Association` / typed attribute | Data Element whose Value Domain is another Object Class |
| Allowed target types | `targetProfile[]` | SLOT archetype constraint | association end types | reference Value Domain |
| Contained vs referenced | `type = BackboneElement` (contained) vs `Reference` (linked) | child CLUSTER (contained) vs archetype link (referenced) | composition vs aggregation | constituent DE vs referenced Object Class |

### 6.2 Nested sub-structure (composition)

*When an attribute itself decomposes into sub-attributes — "effective period has a start and an end".*

This axis is where the four standards diverge the most:

- **FHIR** expresses nesting **implicitly via dot-paths** in `ElementDefinition.path`: `MedicationLine.effectivePeriod` and `MedicationLine.effectivePeriod.start` are sibling entries in the same element list. The parent is typed as `BackboneElement` (an inline anonymous class) or as a referenced profile.
- **openEHR** expresses nesting **explicitly and recursively** via the abstract class `ITEM`, with two concrete subclasses:

  ```
  ITEM (abstract)
  ├── ELEMENT  — leaf; holds a single DV_* value
  └── CLUSTER  — recursive; holds its own .items (of ITEM)
  ```

  A CLUSTER's `items` list therefore mixes leaf ELEMENTs and sub-CLUSTERs in any order, and the tree can nest to any depth. Every node (CLUSTER or ELEMENT) has its own `node_id` and ontology term. The *outer* frame is typically not a CLUSTER but a `COMPOSITION` (containing `CONTENT_ITEM`s) or an `ENTRY` subclass like `OBSERVATION`, `EVALUATION`, `INSTRUCTION`, `ACTION` — these have their own structured attributes (subject, events, etc.) and eventually bottom out in CLUSTERs and ELEMENTs.
- **UML** expresses nesting through **composition**: an `ownedAttribute` whose `type` is another `Class`. The nested class is a first-class artefact and can be reused.
- **ISO 11179** is traditionally **flat** — a Data Element does not *contain* other Data Elements. Composite structure must be reified (each sub-group becomes its own registered Object Class), or delegated to another standard.

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Native nesting support | yes (dot-paths) | yes (CLUSTER.items, recursive) | yes (composition) | no (flat registry) |
| How a composite attribute is declared | parent `ElementDefinition` + child entries with `parent.child` path | parent CLUSTER/ELEMENT with child `items` | typed attribute whose type is a nested `Class` | Data Element with Value Domain = another Object Class |
| Anonymous inline structure | `BackboneElement` (inline) | not idiomatic — every node has a `node_id` | inner anonymous `Class` | — (always registered separately) |
| Named reusable sub-structure | named `StructureDefinition` referenced via `type[].profile` | reusable CLUSTER archetype | `Class` reused by multiple attributes | Object Class referenced by multiple DEs |
| Path syntax | dot-path `Parent.child.grandchild` | openEHR path `/items[at0001]/value` | qualified name `Owner::attr` | concatenated identifier chain (convention, not formalised) |

### 6.3 Inheritance / specialisation

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Parent / base | `baseDefinition` | `parent_archetype_id` | `generalization` | classification hierarchy |
| Differential | `differential.element` | ADL specialisation delta | redefined `ownedAttribute` | — (each item is self-contained) |
| Full (inherited) view | `snapshot.element` | flattened archetype | `Class` + inherited members | — (no built-in flattening) |

---

## 7. Derivation mechanisms (specialization · profiling · templating · extension)

A common question when working with existing models: *"when I need a variant of this, do I create a new type, or add constraints, or assemble a bundle?"* These four derivation mechanisms are distinct — and frequently confused because different standards use overlapping names.

- **Specialization** — creates a *new type* derived from a parent. The child is a first-class artefact; instances of the child are instances of the child (and, by substitutability, also of the parent).
- **Profiling / constraint** — does *not* create a new type; it narrows the allowed values of an existing type for a context. Instances of a profile are still instances of the underlying type, just with extra rules attached.
- **Templating** — assembles or binds multiple artefacts together for a specific use case (a screen, a form, an exchange scenario).
- **Extension** — adds new slots to an existing type without making it more specific.

### 7.1 Specialization (new, more specific type)

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Mechanism | `baseDefinition` + `derivation=specialization` | archetype `parent_archetype_id` (specialised archetype) | `generalization` | classification hierarchy |
| Child is a new first-class type | yes | yes (new archetype node) | yes | yes (new registered Object Class) |
| Can add new elements | yes | yes (must specialise to add) | yes | yes |
| Example | `MyPatient` extends `Patient` | `openEHR-EHR-OBSERVATION.blood_pressure_24h.v1` specialises `blood_pressure.v2` | `Employee → Person` | `OrthodonticShoe` under `Shoe` |

### 7.2 Profiling / constraint (restrict an existing type)

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Mechanism | `StructureDefinition` with `derivation=constraint` | **template** (apply archetype with selections / tightenings) | OCL `constraint` on an existing class (no native "profile of a class") | registered context-specific usage constraint |
| Child is a new type? | no — same resource, more rules | no — a template is a usage, not a new archetype | no — just a constrained view | no — context, not a new DE |
| Wire / serialisation compatibility | identical to the base resource | identical to the underlying RM structure | identical to the base class | — |
| Example | `US-Core-Patient` profiles `Patient` | A discharge-summary template applies archetypes with slice selections | OCL invariants attached to `Invoice` | DE context for a national survey |

**Why the distinction matters.** Specialization changes *what a type is* — a specialised child can be exchanged as the child type *and* as the parent type. Profiling changes *how an existing type is used in a context* — a profile-conformant instance is still an instance of the base type; the profile just documents the extra rules it satisfies.

**FHIR makes this explicit** via `StructureDefinition.derivation`:
- `specialization` → a new resource type or logical model (the element list defines the type)
- `constraint` → a profile on an existing type (the element list tightens the base)

**openEHR makes a parallel distinction:**
- **archetype specialisation** → a child archetype derived from a parent archetype (new clinical concept)
- **template** → a usage pattern that selects, orders, and tightens existing archetypes for a specific scenario (closer to profiling + composition)

**UML** does not have "profile of a class" as a first-class operation. The UML term "Profile" means something different — a set of stereotypes that extend the UML language itself. For constraining a concrete class, you typically attach OCL invariants or define a subclass.

**ISO 11179** treats constraints on usage as *context* metadata on an existing Administered Item rather than a new Administered Item.

### 7.3 Templating / composition (assemble for a use case)

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Mechanism | Implementation Guide bundling profiles; `Questionnaire`; `Bundle` definitions | **template** (first-class concept; `.oet` / `.opt`) | `Package` / Component | Data Element Context |
| Purpose | deploy a set of profiles together for a use case | a form/screen/message combining archetypes with constraints | group elements into a reusable unit | context-specific usage grouping |

Note the terminology clash: an **openEHR template** plays the role of both composition *and* profiling in openEHR's two-level world — it selects which archetypes to use, which slices are active, and tightens terminology bindings. A FHIR **Implementation Guide** is the closest equivalent (a bundle of profiles + value sets + examples), though it sits at a coarser granularity.

### 7.4 Extension (add new slots)

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Mechanism | `extension[]` + a `StructureDefinition` of `type=Extension` | must specialise (no free-form extension at the archetype level) | stereotypes + tagged values from a profile | each new attribute is a separately registered DE |
| Reusable across models | yes (extensions have their own canonical URL) | no (specialisations are per-archetype) | yes (stereotypes are profile-level) | yes (DE is first-class) |
| Instance impact | new named slot(s) appear in the wire format | new nodes appear in the archetype tree | tag / stereotype visible on instances | additional DE reference |

**openEHR's strictness here** is a direct consequence of two-level modeling: the RM is fixed, so you cannot invent new structural slots — you must either specialise or use an existing extensible mechanism (such as a CLUSTER slot).

---

## 8. Business rules / invariants

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Cross-attribute invariant | `constraint[]` (FHIRPath) | ADL `rules` section | OCL `constraint` | — |
| Slicing discriminator | `slicing.discriminator` | — (not applicable at RM level) | — | — |

---

## 9. Administrative metadata

*Registry-level facts about the whole model — not about a single attribute.*

| Aspect | FHIR Logical Model | openEHR | UML / XMI | ISO 11179-3 |
|--------|--------------------|---------|-----------|-------------|
| Canonical URL / identifier | `url` | `archetype_id` | namespace + qualified name | `Administered_Item.identifier` |
| Version | `version` | version segment of `archetype_id` | tagged value | `Administration_Record.version` |
| Status / lifecycle | `status` (draft/active/retired) | `lifecycle_state` | tagged value | `Administration_Record.registration_status` |
| Publisher / steward | `publisher` | archetype author / organisation | tagged value | `Stewardship_Record` |
| Author(s) | `contact[]` | archetype author | — (tagged value) | `Administration_Record.creator` |
| Date created / updated | `date` | `revision_history` | — (tagged value) | `Administration_Record.*_date` |
| Copyright / licence | `copyright` | archetype `copyright` | — | (loose) |
| Jurisdiction / region | `jurisdiction[]` | — | — (tagged value) | `Classification` |
| Keywords / classification | `keyword[]`, `context[]` | archetype keywords | `Package` membership | `Classification` |

---

## 10. Where the models diverge most

### Single-level vs two-level modeling

- **openEHR** explicitly separates the **Reference Model (RM)** — generic classes like `CLUSTER`, `ELEMENT`, `DV_*` — from **archetypes**, which are *constraints* on the RM representing clinical concepts. You cannot invent new structural classes; every symptom, observation, or medication is still a `CLUSTER` with sliced `items`.
- **FHIR Logical Models** conflate the two: a `StructureDefinition` with `kind=logical` can *directly declare* clinical classes and their elements without an underlying RM. It is single-level modeling.
- **UML** is single-level by default, though UML Profiles can emulate two-level modeling.
- **ISO 11179** is meta-level: it does not model the domain at all — it models how registered metadata items relate, regardless of the underlying modeling style.

### Registry discipline vs exchange flexibility

- **ISO 11179** treats every artefact as a closed, versioned, stewarded **registry entry**. Value Domains are registered. Names come with formal Designations. Provenance is mandatory.
- **FHIR** trades that discipline for **exchange flexibility**: value set bindings are strength-graded, many metadata fields are optional, extensions are a first-class mechanism. This matches FHIR's role as a wire format used across jurisdictions.
- **openEHR** sits between: archetypes have strong registry discipline (CKM governance, lifecycle state) but the RM itself is fixed.
- **UML** is a modeling language — governance is whatever the tool / process wraps around it.

### Where openEHR is embedded inside FHIR

Some projects (e.g. [fhir-symptoms-ig](https://build.fhir.org/ig/HL7/fhir-symptoms-ig/)) encode archetypes as `kind=logical` `StructureDefinition`s by:

- Declaring a single class typed as openEHR `CLUSTER`
- Slicing the `items` attribute once per clinical concept
- Each slice has a `sliceName` (e.g. `at0001`) and a `short` (the human-readable data-element name)
- Each slice's `.value` child carries the actual datatype (choice types are modelled via nested slicing on `.value`)

This hybrid preserves two-level semantics in a single-level container. Modelgram's **denormalize** option flattens it back into first-class named elements — matching what the other three standards (and a plain functional view of the model) would expect.

---

## 11. A note on ISO 11179: Property vs Data Element Concept

A common question: "aren't these the same thing?" — they're not, and the distinction is worth keeping clear because it drives how reusable a registry entry is.

| Layer | Example | What's known |
|-------|---------|--------------|
| **Object Class** | Shoe | the kind of thing |
| **Property** | size | the characteristic *in the abstract* (reusable across Object Classes) |
| **Data Element Concept** | shoe size | Property bound to Object Class (still no values yet) |
| **Value Domain** | European sizes 35–47 | the set of permitted values |
| **Data Element** | Shoe size in European sizing | DEC + Value Domain — now usable in a form |

**Why the split matters.** Registries want to reuse "Property" across entities — "start date" can bind separately to "Prescription", "Encounter", and "Medication line", yielding three different DECs from one shared Property.

**The other three standards fold these layers together.** FHIR, openEHR, and UML each have just one artefact for "the attribute" — `ElementDefinition`, `ELEMENT`, `ownedAttribute` — carrying the characteristic, its binding to the entity, and (in FHIR / openEHR) the value domain all at once. That's why Modelgram tags UML attributes as `ISO 11179 role: DataElement` for short — it's slightly loose (it's really "DEC + Value Domain fused") but it's the closest single label.

---

## 12. What Modelgram does *not* carry (yet)

- **Value sets as first-class `Enumeration`** — bindings are referenced in annotation text but not materialised as UML `Enumeration` elements.
- **Binding strength** — the FHIR `required` / `extensible` / `preferred` / `example` axis is not carried into XMI.
- **Model-level administrative metadata** — `version`, `status`, `publisher`, jurisdiction are not yet mapped to tagged values.
- **Invariants / constraints** — `constraint[]` (FHIRPath), OCL, ADL `rules` are not translated.
- **Formal stereotype profile** — Modelgram currently uses comment-based annotations and a single `<<ObjectClass>>` stereotype on the class header. A future option could emit an inline UML Profile so tools see formal `«DataElement»` / `«ValueDomain»` stereotypes.
- **Round-trip** — Modelgram is a one-way renderer today. Import from ADL or XMI would let the same crosswalk work in reverse.

---

## 13. References

- **FHIR Logical Models** — https://hl7.org/fhir/structuredefinition.html#logical
- **openEHR Architecture Overview** — https://specifications.openehr.org/releases/BASE/latest/architecture_overview.html
- **UML 2.5.1 Specification** — https://www.omg.org/spec/UML/2.5.1/
- **XMI 2.5.1 Specification** — https://www.omg.org/spec/XMI/2.5.1/
- **ISO/IEC 11179-3:2023** — Metadata Registries (MDR), Part 3: Registry metamodel and basic attributes
