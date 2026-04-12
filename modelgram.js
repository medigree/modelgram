// ---------------------------------------------------------------------------
// Modelgram – FHIR Logical Model → PlantUML → SVG/PNG/TXT
// Runs entirely client-side. Delegates rendering to plantuml.com.
// ---------------------------------------------------------------------------

const PLANTUML_SERVER = "https://www.plantuml.com/plantuml";
const CORS_PROXY = "https://corsproxy.io/?url=";

// ---- DOM refs ----
const urlInput = document.getElementById("url-input");
const jsonInput = document.getElementById("json-input");
const formatSelect = document.getElementById("format-select");
const bgInput = document.getElementById("bg-input");
const viewSelect = document.getElementById("view-select");
const datatypesCheck = document.getElementById("datatypes-check");
const denormalizeCheck = document.getElementById("denormalize-check");
const xmiFlavorSelect = document.getElementById("xmi-flavor-select");
const xmiFlavorOption = document.getElementById("xmi-flavor-option");
const iso11179Check = document.getElementById("iso11179-check");
const iso11179Option = document.getElementById("iso11179-option");
const fetchBtn = document.getElementById("fetch-btn");
const renderBtn = document.getElementById("render-btn");
const errorMsg = document.getElementById("error-msg");
const pumlSection = document.getElementById("puml-section");
const pumlSource = document.getElementById("puml-source");
const copyPumlBtn = document.getElementById("copy-puml-btn");
const resultSection = document.getElementById("result-section");
const resultContainer = document.getElementById("result-container");
const downloadLink = document.getElementById("download-link");
const plantumlLink = document.getElementById("plantuml-link");

// ---- URL parameter handling ----
(function handleUrlParams() {
  const params = new URLSearchParams(window.location.search);

  const url = params.get("url");
  const format = params.get("format");
  const json = params.get("json");
  const bg = params.get("bg");
  const view = params.get("view");
  const datatypes = params.get("datatypes");
  const denormalize = params.get("denormalize");
  const xmiFlavor = params.get("xmi");
  const iso11179 = params.get("iso11179");

  if (format && ["svg", "png", "txt", "xmi"].includes(format)) {
    formatSelect.value = format;
  }
  if (xmiFlavor && ["papyrus", "ea"].includes(xmiFlavor)) {
    xmiFlavorSelect.value = xmiFlavor;
  }
  if (iso11179 === "false" || iso11179 === "0") {
    iso11179Check.checked = false;
  } else if (iso11179 === "true" || iso11179 === "1") {
    iso11179Check.checked = true;
  }
  if (bg) {
    bgInput.value = bg.startsWith("#") ? bg : `#${bg}`;
  }
  if (view && ["snapshot", "differential"].includes(view)) {
    viewSelect.value = view;
  }
  if (datatypes === "true" || datatypes === "1") {
    datatypesCheck.checked = true;
  }
  if (denormalize === "true" || denormalize === "1") {
    denormalizeCheck.checked = true;
  }

  if (url) {
    urlInput.value = url;
    setTimeout(() => fetchAndRender(), 0);
  } else if (json) {
    jsonInput.value = json;
    setTimeout(() => renderFromJSON(), 0);
  }
})();

// ---- Events ----
fetchBtn.addEventListener("click", fetchAndRender);
renderBtn.addEventListener("click", renderFromJSON);
copyPumlBtn.addEventListener("click", () => {
  navigator.clipboard.writeText(pumlSource.textContent).then(() => {
    copyPumlBtn.textContent = "Copied!";
    setTimeout(() => (copyPumlBtn.textContent = "Copy to clipboard"), 1500);
  });
});

// Allow Enter in URL field
urlInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") fetchAndRender();
});

// Show/hide XMI options and update button caption based on format
function syncFormatUI() {
  const isXmi = formatSelect.value === "xmi";
  xmiFlavorOption.style.display = isXmi ? "" : "none";
  // ISO 11179 is visible for any UML output (XMI + PlantUML-rendered diagrams)
  iso11179Option.style.display = "";
  renderBtn.textContent = isXmi ? "Export XMI" : "Render from JSON";
  fetchBtn.textContent = isXmi ? "Fetch & Export" : "Fetch & Render";
}
formatSelect.addEventListener("change", syncFormatUI);
syncFormatUI();

// ---- Core flow ----

async function fetchAndRender() {
  hideError();
  const url = urlInput.value.trim();
  if (!url) return showError("Please enter a URL.");

  fetchBtn.disabled = true;
  fetchBtn.innerHTML = '<span class="spinner"></span>Fetching…';

  try {
    let resp;
    try {
      resp = await fetch(url);
    } catch (_) {
      // Direct fetch failed (likely CORS) — retry via proxy
      resp = await fetch(CORS_PROXY + encodeURIComponent(url));
    }
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    jsonInput.value = JSON.stringify(json, null, 2);
    render(json);
  } catch (err) {
    showError(`Failed to fetch: ${err.message}`);
  } finally {
    fetchBtn.disabled = false;
    syncFormatUI();
  }
}

function renderFromJSON() {
  hideError();
  const raw = jsonInput.value.trim();
  if (!raw) return showError("Please paste a JSON Logical Model.");

  try {
    const json = JSON.parse(raw);
    render(json);
  } catch (err) {
    showError(`Invalid JSON: ${err.message}`);
  }
}

function render(fhirJson) {
  const view = viewSelect.value;

  // Validate minimal structure
  if (!fhirJson.name) {
    return showError("JSON must have 'name'.");
  }
  if (view === "snapshot" && (!fhirJson.snapshot || !fhirJson.snapshot.element)) {
    return showError("JSON must have 'snapshot.element' for snapshot view.");
  }
  if (view === "differential" && (!fhirJson.differential || !fhirJson.differential.element)) {
    return showError("JSON must have 'differential.element' for differential view.");
  }

  const options = {
    bg: bgInput.value,
    view: view,
    datatypes: datatypesCheck.checked,
    denormalize: denormalizeCheck.checked,
    xmiFlavor: xmiFlavorSelect.value,
    iso11179: iso11179Check.checked,
  };
  const format = formatSelect.value; // svg | png | txt | xmi

  // Show result
  resultContainer.innerHTML = "";
  resultSection.classList.remove("hidden");

  // XMI — generate directly from FHIR JSON, bypass PlantUML
  if (format === "xmi") {
    const xmi = fhirToXMI(fhirJson, options);
    const pre = document.createElement("pre");
    pre.textContent = xmi;
    resultContainer.appendChild(pre);

    const blob = new Blob([xmi], { type: "application/xml" });
    const blobUrl = URL.createObjectURL(blob);
    downloadLink.href = blobUrl;
    downloadLink.download = `${fhirJson.name}.xmi`;
    plantumlLink.href = "#";
    plantumlLink.style.display = "none";

    pumlSource.textContent = "";
    pumlSection.classList.add("hidden");
    return;
  }

  // All other formats go via PlantUML
  plantumlLink.style.display = "";
  const uml = fhirToPlantUML(fhirJson, options);
  const encoded = encodePlantUML(uml);
  const diagramUrl = `${PLANTUML_SERVER}/${format}/~1${encoded}`;

  // Show PlantUML source
  pumlSource.textContent = uml;
  pumlSection.classList.remove("hidden");

  if (format === "svg" || format === "png") {
    const img = document.createElement("img");
    img.src = diagramUrl;
    img.alt = "Diagram";
    img.onerror = () => showError("PlantUML rendering failed. Check the JSON structure.");
    resultContainer.appendChild(img);
  } else {
    // txt – fetch and display
    resultContainer.innerHTML = '<span class="spinner"></span> Rendering…';
    fetch(diagramUrl)
      .then((r) => r.text())
      .then((txt) => {
        const pre = document.createElement("pre");
        pre.textContent = txt;
        resultContainer.innerHTML = "";
        resultContainer.appendChild(pre);
      })
      .catch(() => showError("Failed to fetch ASCII rendering."));
  }

  downloadLink.href = diagramUrl;
  downloadLink.download = `${fhirJson.name}.${format}`;
  plantumlLink.href = diagramUrl;
}

// ---- FHIR → PlantUML ----

function fhirToPlantUML(fhirJson, options = {}) {
  // Resolve base type name from baseDefinition URL
  let baseName = "";
  if (fhirJson.baseDefinition) {
    const segments = fhirJson.baseDefinition.split("/");
    baseName = segments[segments.length - 1];
  }

  // Build class title
  let classTitle = `**${fhirJson.name}**`;
  if (options.view === "differential" && baseName && baseName !== "Base" && baseName !== "Element") {
    if (options.datatypes) {
      classTitle += ` : ${baseName}`;
    } else {
      classTitle += ` (${baseName})`;
    }
  }

  const lines = [
    "@startuml",
    `skinparam ClassBackgroundColor ${options.bg || "#B5E8F7"}`,
    "skinparam linetype polyline",
    "hide circle",
    // ISO 11179 mode shows stereotypes; otherwise hide them
    options.iso11179 ? "" : "hide stereotype",
    "",
    options.iso11179
      ? `class "${classTitle}" as ${fhirJson.name} <<ObjectClass>> {`
      : `class "${classTitle}" as ${fhirJson.name} {`,
  ];

  // Build a set of differential paths for snapshot mode styling
  const diffPaths = new Set();
  if (options.view === "snapshot" && fhirJson.differential && fhirJson.differential.element) {
    const diffElements = options.denormalize
      ? denormalizeElements(fhirJson.differential.element)
      : fhirJson.differential.element;
    for (const el of diffElements) {
      diffPaths.add(el.path);
    }
  }

  const rawElements = options.view === "snapshot"
    ? fhirJson.snapshot.element
    : fhirJson.differential.element;

  const elements = options.denormalize
    ? denormalizeElements(rawElements)
    : rawElements;

  for (const el of elements) {
    const parts = el.path.split(".");
    if (parts.length > 1) {
      const indent = "  ".repeat(parts.length - 1);
      const name = parts[parts.length - 1];
      const card = `${el.min}..${el.max}`;
      let typeSuffix = "";
      if (options.datatypes && el.type && el.type.length > 0) {
        const codes = el.type.map((t) => resolveTypeName(t)).join(" | ");
        typeSuffix = `   <<${codes}>>`;
      }
      // In snapshot mode: inherited = italic, differential = bold
      // In differential mode: normal (no bold)
      const inherited = options.view === "snapshot" && !diffPaths.has(el.path);
      if (inherited) {
        lines.push(`${indent}|_ //${name}// ${card}${typeSuffix}`);
      } else if (options.view === "snapshot") {
        lines.push(`${indent}|_ **${name}** ${card}${typeSuffix}`);
      } else {
        lines.push(`${indent}|_ ${name} ${card}${typeSuffix}`);
      }
    }
  }

  lines.push("}");
  lines.push("@enduml");
  return lines.join("\n");
}

// ---- FHIR → XMI (UML 2.5 class model) ----

function fhirToXMI(fhirJson, options = {}) {
  const rawElements = options.view === "snapshot"
    ? fhirJson.snapshot.element
    : fhirJson.differential.element;
  const elements = options.denormalize
    ? denormalizeElements(rawElements)
    : rawElements;

  const modelName = fhirJson.name;
  const rootId = xmiId(modelName);

  // Collect class hierarchy: map path → { id, name, attrs:[], childClasses:[] }
  // The root class is named after fhirJson.name.
  // Nested elements become attributes; complex ones (those with sub-elements) become nested classes.

  // First, compute which paths have sub-elements (beyond the root) → they become classes
  const paths = elements.map((e) => e.path);
  const hasChildren = new Set();
  for (const p of paths) {
    const idx = p.lastIndexOf(".");
    if (idx > 0) hasChildren.add(p.substring(0, idx));
  }

  // Build class registry
  const classes = new Map();
  classes.set(modelName, { id: rootId, name: modelName, attrs: [] });

  // Register classes for elements that have children
  for (const p of hasChildren) {
    if (p === modelName) continue;
    classes.set(p, { id: xmiId(p), name: lastSegment(p), attrs: [] });
  }

  // Add attributes to their parent class
  for (const el of elements) {
    const parts = el.path.split(".");
    if (parts.length < 2) continue;
    const parentPath = parts.slice(0, -1).join(".");
    const attrName = parts[parts.length - 1];
    const parentClass = classes.get(parentPath);
    if (!parentClass) continue;

    // Determine type name
    let typeName = "";
    if (el.type && el.type.length > 0) {
      typeName = el.type.map((t) => resolveTypeName(t)).join(" | ");
    } else if (classes.has(el.path)) {
      // Complex (nested class)
      typeName = classes.get(el.path).name;
    }

    // ISO 11179 role — complex element (has children) → ObjectClass, otherwise DataElement
    const isComplex = classes.has(el.path);
    const valueSetBinding = el.binding && el.binding.valueSet;
    // If the attribute's type is a nested class in this model, reference it so
    // tools (Papyrus/EA) can draw the composition relationship.
    const typeClassId = isComplex ? classes.get(el.path).id : null;

    parentClass.attrs.push({
      id: xmiId(el.path) + "_attr",
      name: attrName,
      type: typeName,
      typeClassId,
      min: el.min !== undefined ? el.min : 0,
      max: el.max || "1",
      doc: el.short || el.definition || "",
      iso11179Role: isComplex ? "ObjectClass" : "DataElement",
      valueDomain: valueSetBinding || "",
    });
  }

  // Emit XMI — two flavors: Papyrus (Eclipse UML2) or EA (OMG UML 2.1)
  const emitOptions = { iso11179: options.iso11179 };
  return options.xmiFlavor === "papyrus"
    ? emitXmiPapyrus(modelName, rootId, classes, emitOptions)
    : emitXmiEA(modelName, rootId, classes, emitOptions);
}

// Papyrus / Eclipse UML2 — uml:Model as document root
function emitXmiPapyrus(modelName, rootId, classes, opts) {
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<uml:Model xmi:version="20131001" xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.eclipse.org/uml2/5.0.0/UML" ' +
    `xmi:id="${rootId}_model" name="${xmlEscape(modelName)}">`);
  emitClasses(lines, classes, "  ", opts);
  lines.push(`</uml:Model>`);
  return lines.join("\n");
}

// Enterprise Architect — OMG UML 2.1, xmi:XMI wrapper, explicit Package
function emitXmiEA(modelName, rootId, classes, opts) {
  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<xmi:XMI xmi:version="2.1" xmlns:xmi="http://schema.omg.org/spec/XMI/2.1" xmlns:uml="http://schema.omg.org/spec/UML/2.1">');
  lines.push(`  <xmi:Documentation exporter="Modelgram" exporterVersion="1.0"/>`);
  lines.push(`  <uml:Model xmi:type="uml:Model" xmi:id="${rootId}_model" name="EA_Model" visibility="public">`);
  lines.push(`    <packagedElement xmi:type="uml:Package" xmi:id="${rootId}_pkg" name="${xmlEscape(modelName)}" visibility="public">`);
  emitClasses(lines, classes, "      ", opts);
  lines.push(`    </packagedElement>`);
  lines.push(`  </uml:Model>`);
  lines.push(`</xmi:XMI>`);
  return lines.join("\n");
}

// Shared class emitter with configurable indentation
function emitClasses(lines, classes, indent, opts = {}) {
  const withIso = !!opts.iso11179;
  const associations = [];

  for (const cls of classes.values()) {
    lines.push(`${indent}<packagedElement xmi:type="uml:Class" xmi:id="${cls.id}" name="${xmlEscape(cls.name)}">`);
    if (withIso) {
      lines.push(`${indent}  <ownedComment xmi:type="uml:Comment" xmi:id="${cls.id}_iso" body="ISO 11179 role: ObjectClass"/>`);
    }
    for (const attr of cls.attrs) {
      const upper = attr.max === "*" ? "*" : String(attr.max);
      // When the attribute's type is a nested class in this model, mark the
      // attribute as a composition and reference the target class via `type=...`
      const isComposite = !!attr.typeClassId;
      const typeAttr = isComposite ? ` type="${attr.typeClassId}"` : "";
      const aggAttr = isComposite ? ` aggregation="composite"` : "";
      lines.push(`${indent}  <ownedAttribute xmi:id="${attr.id}" name="${xmlEscape(attr.name)}" visibility="public"${typeAttr}${aggAttr}>`);
      lines.push(`${indent}    <lowerValue xmi:type="uml:LiteralInteger" xmi:id="${attr.id}_lo" value="${attr.min}"/>`);
      lines.push(`${indent}    <upperValue xmi:type="uml:LiteralUnlimitedNatural" xmi:id="${attr.id}_up" value="${upper}"/>`);
      if (attr.doc) {
        lines.push(`${indent}    <ownedComment xmi:type="uml:Comment" xmi:id="${attr.id}_doc" body="${xmlEscape(attr.doc)}"/>`);
      }
      if (withIso) {
        const parts = [`ISO 11179 role: ${attr.iso11179Role}`];
        if (attr.type) parts.push(`Property type: ${attr.type}`);
        if (attr.valueDomain) parts.push(`Value Domain: ${attr.valueDomain}`);
        lines.push(`${indent}    <ownedComment xmi:type="uml:Comment" xmi:id="${attr.id}_iso" body="${xmlEscape(parts.join(" | "))}"/>`);
      }
      lines.push(`${indent}  </ownedAttribute>`);

      // Record the composition so we can emit an Association at package level
      if (isComposite) {
        associations.push({
          id: attr.id + "_assoc",
          ownerEnd: attr.id,      // the owned attribute on the parent (composite end)
          targetEnd: attr.id + "_end",
          targetClass: attr.typeClassId,
          name: attr.name,
          parentClass: cls.id,
        });
      }
    }
    lines.push(`${indent}</packagedElement>`);
  }

  // Emit Association elements for each composition so diagrams draw the line
  for (const a of associations) {
    lines.push(`${indent}<packagedElement xmi:type="uml:Association" xmi:id="${a.id}" memberEnd="${a.ownerEnd} ${a.targetEnd}">`);
    // Owned end on the parent side (the child-class side, navigable back to parent)
    lines.push(`${indent}  <ownedEnd xmi:id="${a.targetEnd}" type="${a.parentClass}" association="${a.id}">`);
    lines.push(`${indent}    <lowerValue xmi:type="uml:LiteralInteger" xmi:id="${a.targetEnd}_lo" value="0"/>`);
    lines.push(`${indent}    <upperValue xmi:type="uml:LiteralUnlimitedNatural" xmi:id="${a.targetEnd}_up" value="1"/>`);
    lines.push(`${indent}  </ownedEnd>`);
    lines.push(`${indent}</packagedElement>`);
  }
}

function xmiId(path) {
  return "id_" + path.replace(/[^a-zA-Z0-9]/g, "_");
}

function lastSegment(path) {
  const parts = path.split(".");
  return parts[parts.length - 1];
}

function xmlEscape(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// ---- openEHR denormalization ----
// Flattens openEHR-style sliced "items"/"value" into normal-looking elements.
//
// openEHR pattern (all slices share the SAME path):
//   CLUSTER.items       (slicing def, no sliceName)
//   CLUSTER.items       sliceName=at0001, short="Symptom/Sign name"  ← slice 1
//   CLUSTER.items.value type=DV_TEXT                                  ← slice 1's type
//   CLUSTER.items       sliceName=at0151, short="Body site"          ← slice 2
//   CLUSTER.items.value type=DV_TEXT                                  ← slice 2's type
//
// Scope boundary: next element with the same path + a sliceName, or
// an element whose path doesn't extend from the slice's path.

function denormalizeElements(elements) {
  const result = [];
  let i = 0;

  while (i < elements.length) {
    const el = elements[i];
    const lastPart = el.path.split(".").pop();

    // Skip slicing definitions (has .slicing, no sliceName)
    if (el.slicing && !el.sliceName) {
      i++;
      continue;
    }

    // Named items slice → denormalize
    if (el.sliceName && lastPart === "items") {
      i = emitDenormalizedSlice(elements, i, el.path.split(".").slice(0, -1).join("."), result);
      continue;
    }

    // Regular element — pass through
    result.push(el);
    i++;
  }

  return result;
}

// Process one named items slice starting at index i. Returns the next index to process.
function emitDenormalizedSlice(elements, i, parentPath, result) {
  const el = elements[i];
  const slicePath = el.path; // e.g. CLUSTER.items
  const displayName = (el.short || el.sliceName).replace(/\s+/g, " ");
  const newPath = parentPath + "." + displayName;

  // Scan children: collect .value types, and recurse into nested .items slices
  const valueTypes = [];
  let j = i + 1;

  while (j < elements.length) {
    const child = elements[j];

    // Stop at next sibling slice (same path, has sliceName)
    if (child.path === slicePath && child.sliceName) break;
    // Stop if we've left scope (path doesn't extend from slicePath)
    if (!child.path.startsWith(slicePath + ".") && child.path !== slicePath) break;

    // Skip nested slicing definitions
    if (child.slicing && !child.sliceName) {
      j++;
      continue;
    }

    // Nested items slice (e.g. items.items with sliceName) → recurse
    if (child.sliceName && child.path.split(".").pop() === "items") {
      j = emitDenormalizedSlice(elements, j, newPath, result);
      continue;
    }

    // Direct .value child → collect type
    if (child.path === slicePath + ".value" && child.type && child.type.length > 0) {
      for (const t of child.type) valueTypes.push(t);
    }

    j++;
  }

  result.push({
    path: newPath,
    min: el.min !== undefined ? el.min : 0,
    max: el.max || "*",
    type: deduplicateTypes(valueTypes).length > 0 ? deduplicateTypes(valueTypes) : el.type,
  });

  return j;
}

function deduplicateTypes(types) {
  const unique = [];
  const seen = new Set();
  for (const t of types) {
    const name = resolveTypeName(t);
    if (!seen.has(name)) {
      seen.add(name);
      unique.push(t);
    }
  }
  return unique;
}

// ---- Type name resolution ----

function resolveTypeName(typeObj) {
  let code = typeObj.code;

  // If the code is a URL, extract the last path segment as the name
  if (code && (code.startsWith("http://") || code.startsWith("https://"))) {
    const segments = code.split("/");
    code = segments[segments.length - 1];
  }

  // For Reference types, append the target profile names
  if (code === "Reference" && typeObj.targetProfile && typeObj.targetProfile.length > 0) {
    const targets = typeObj.targetProfile.map((url) => {
      const segments = url.split("/");
      return segments[segments.length - 1];
    });
    return `Reference(${targets.join(" | ")})`;
  }

  return code;
}

// ---- PlantUML encoding (pako + custom base64) ----

function encodePlantUML(umlCode) {
  const data = pako.deflate(umlCode, { level: 9 });
  return encode64(data);
}

function encode64(data) {
  let r = "";
  for (let i = 0; i < data.length; i += 3) {
    const b1 = data[i];
    const b2 = i + 1 < data.length ? data[i + 1] : 0;
    const b3 = i + 2 < data.length ? data[i + 2] : 0;
    r += append3bytes(b1, b2, b3);
  }
  return r;
}

function append3bytes(b1, b2, b3) {
  const c1 = b1 >> 2;
  const c2 = ((b1 & 0x3) << 4) | (b2 >> 4);
  const c3 = ((b2 & 0xf) << 2) | (b3 >> 6);
  const c4 = b3 & 0x3f;
  return encode6bit(c1) + encode6bit(c2) + encode6bit(c3) + encode6bit(c4);
}

function encode6bit(b) {
  if (b < 10) return String.fromCharCode(48 + b);
  b -= 10;
  if (b < 26) return String.fromCharCode(65 + b);
  b -= 26;
  if (b < 26) return String.fromCharCode(97 + b);
  b -= 26;
  if (b === 0) return "-";
  if (b === 1) return "_";
  return "?";
}

// ---- Helpers ----

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.classList.remove("hidden");
}

function hideError() {
  errorMsg.classList.add("hidden");
}
