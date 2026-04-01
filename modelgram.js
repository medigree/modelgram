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

  if (format && ["svg", "png", "txt"].includes(format)) {
    formatSelect.value = format;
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
    fetchBtn.textContent = "Fetch & Render";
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
  };
  const uml = fhirToPlantUML(fhirJson, options);
  const format = formatSelect.value; // svg | png | txt
  const encoded = encodePlantUML(uml);
  const diagramUrl = `${PLANTUML_SERVER}/${format}/~1${encoded}`;

  // Show PlantUML source
  pumlSource.textContent = uml;
  pumlSection.classList.remove("hidden");

  // Show result
  resultContainer.innerHTML = "";
  resultSection.classList.remove("hidden");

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
    "hide stereotype",
    "",
    `class "${classTitle}" as ${fhirJson.name} {`,
  ];

  // Build a set of differential paths for snapshot mode styling
  const diffPaths = new Set();
  if (options.view === "snapshot" && fhirJson.differential && fhirJson.differential.element) {
    for (const el of fhirJson.differential.element) {
      diffPaths.add(el.path);
    }
  }

  const elements = options.view === "snapshot"
    ? fhirJson.snapshot.element
    : fhirJson.differential.element;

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
