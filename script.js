const screens = Array.from(document.querySelectorAll(".screen"));
const stepItems = Array.from(document.querySelectorAll("#step-list li"));
const progressLabel = document.querySelector("#progress-label");
const progressPercent = document.querySelector("#progress-percent");
const progressFill = document.querySelector("#progress-fill");
const businessText = document.querySelector("#business-text");
const charCount = document.querySelector("#char-count");
const inputStatus = document.querySelector("#input-status");
const headerScore = document.querySelector("#header-score");

const factorDefinitions = [
  { key: "situacion", label: "Situación observada", keywords: ["situacion", "contexto", "observa", "actualmente", "escenario", "entorno", "realidad"], hints: ["situación observada", "contexto actual", "escenario observado"] },
  { key: "problema", label: "Problema identificado", keywords: ["problema", "dolor", "friccion", "dificultad", "barrera", "ineficiencia", "brecha"], hints: ["problema identificado", "dolor principal", "fricción del usuario"] },
  { key: "necesidad", label: "Necesidad humana", keywords: ["necesidad", "bienestar", "seguridad", "salud", "aprendizaje", "autonomia", "confianza", "tiempo"], hints: ["necesidad humana", "necesidad de las personas", "bienestar humano"] },
  { key: "tendencias", label: "Tendencias 2040", keywords: ["2040", "tendencia", "futuro", "automatizacion", "inteligencia artificial", "clima", "longevidad", "datos", "circular", "descarbonizacion"], hints: ["tendencias 2040", "escenario 2040", "futuro del mercado"] },
  { key: "oportunidad", label: "Oportunidad estratégica", keywords: ["oportunidad", "ventaja", "mercado", "diferenciacion", "crecimiento", "posicionamiento", "nicho"], hints: ["oportunidad estratégica", "oportunidad de mercado", "ventaja estratégica"] },
  { key: "propuesta", label: "Propuesta de valor", keywords: ["propuesta de valor", "solucion", "valor", "beneficio", "ofrece", "servicio", "producto", "plataforma"], hints: ["propuesta de valor", "solución ofrecida", "beneficio central"] },
  { key: "segmentos", label: "Segmentos de clientes", keywords: ["cliente", "usuario", "segmento", "personas", "empresas", "familias", "estudiantes", "adultos", "pymes"], hints: ["segmentos de clientes", "usuarios objetivo", "cliente principal"] },
  { key: "canales", label: "Canales", keywords: ["canal", "app", "web", "tienda", "alianza", "redes", "distribucion", "plataforma", "presencial"], hints: ["canales", "canal de distribución", "medio de llegada"] },
  { key: "relacion", label: "Relación con clientes", keywords: ["relacion", "acompanamiento", "soporte", "comunidad", "fidelizacion", "asesoria", "atencion", "personalizado"], hints: ["relación con clientes", "soporte al cliente", "acompañamiento"] },
  { key: "ingresos", label: "Modelo de ingresos", keywords: ["ingreso", "suscripcion", "venta", "comision", "licencia", "membresia", "pago", "freemium", "tarifa"], hints: ["modelo de ingresos", "fuente de ingresos", "monetización"] },
  { key: "recursos", label: "Recursos clave", keywords: ["recurso", "tecnologia", "equipo", "datos", "marca", "infraestructura", "capital", "talento"], hints: ["recursos clave", "activos necesarios", "capacidades críticas"] },
  { key: "actividades", label: "Actividades clave", keywords: ["actividad", "desarrollo", "operacion", "produccion", "validacion", "mantenimiento", "analisis", "capacitacion"], hints: ["actividades clave", "procesos críticos", "operación principal"] },
  { key: "socios", label: "Socios clave", keywords: ["socio", "alianza", "proveedor", "universidad", "gobierno", "empresa", "institucion", "partner"], hints: ["socios clave", "alianzas estratégicas", "proveedores críticos"] },
  { key: "costos", label: "Estructura de costos", keywords: ["costo", "gasto", "inversion", "salario", "infraestructura", "marketing", "operacion", "adquisicion"], hints: ["estructura de costos", "costos principales", "inversión requerida"] }
];

const state = { currentScreen: 0, analysis: null };

function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function splitSentences(text) {
  return text.replace(/\s+/g, " ").split(/(?<=[.!?])\s+|\n+/).map(sentence => sentence.trim()).filter(Boolean);
}

function clip(text, max = 190) {
  if (!text) return "No se encontró evidencia textual específica.";
  return text.length > max ? `${text.slice(0, max).trim()}...` : text;
}

function findEvidence(text, definition) {
  const sentences = splitSentences(text);
  const normalizedSentences = sentences.map(sentence => normalize(sentence));
  const directMatches = [];

  normalizedSentences.forEach((sentence, index) => {
    const hits = definition.keywords.filter(keyword => sentence.includes(normalize(keyword))).length;
    if (hits > 0) directMatches.push({ sentence: sentences[index], hits });
  });

  return directMatches.sort((a, b) => b.hits - a.hits).slice(0, 2).map(match => match.sentence);
}

function classifyFactor(text, definition) {
  const normalizedText = normalize(text);
  const evidence = findEvidence(text, definition);
  const uniqueKeywordHits = definition.keywords.filter(keyword => normalizedText.includes(normalize(keyword))).length;
  const hasHint = definition.hints.some(hint => normalizedText.includes(normalize(hint)));
  const wordCount = text.trim().split(/\s+/).filter(Boolean).length;

  if (wordCount < 35 && uniqueKeywordHits === 0) return { status: "Información insuficiente", score: 0, evidence };
  if (hasHint && uniqueKeywordHits >= 2 && evidence.length > 0) return { status: "Presente", score: 7, evidence };
  if (uniqueKeywordHits >= 3 && evidence.length > 0) return { status: "Presente", score: 6, evidence };
  if (uniqueKeywordHits >= 1 && evidence.length > 0) return { status: "Débil", score: 3, evidence };
  if (wordCount < 90) return { status: "Información insuficiente", score: 1, evidence };
  return { status: "Ausente", score: 0, evidence };
}

function statusClass(status) {
  return status.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace("informacion ", "").replace("debil", "debil");
}

function analyzeText(text) {
  const factors = factorDefinitions.map(definition => ({ ...definition, ...classifyFactor(text, definition) }));
  const totalPossible = factorDefinitions.length * 7;
  const rawScore = factors.reduce((sum, factor) => sum + factor.score, 0);
  const lengthAdjustment = Math.min(8, Math.floor(text.length / 350));
  const score = Math.max(0, Math.min(100, Math.round((rawScore / totalPossible) * 92 + lengthAdjustment)));
  const level = getLevel(score);
  return { factors, score, level, findings: buildFindings(factors), questions: buildQuestions(factors), report: buildReport(factors, score, level) };
}

function getLevel(score) {
  if (score >= 85) return "Destacado";
  if (score >= 70) return "Sólido";
  if (score >= 50) return "Básico";
  return "Incipiente";
}

function buildFindings(factors) {
  return factors.map(factor => {
    const evidence = factor.evidence[0] || "";
    if (factor.status === "Presente") {
      return { severity: "strong", title: `${factor.label}: evidencia suficiente`, text: `El caso permite reconocer este componente mediante el fragmento: "${clip(evidence)}". Conviene usarlo como base para conectar decisiones operativas y estratégicas.` };
    }
    if (factor.status === "Débil") {
      return { severity: "medium", title: `${factor.label}: formulación débil`, text: `Aparece una señal inicial en "${clip(evidence)}", pero falta precisión sobre alcance, responsables, métricas o implicaciones para el modelo.` };
    }
    if (factor.status === "Información insuficiente") {
      return { severity: "medium", title: `${factor.label}: información insuficiente`, text: "El texto no ofrece material suficiente para juzgar este factor. La auditoría necesita una frase verificable vinculada al caso y no solo una intención general." };
    }
    return { severity: "critical", title: `${factor.label}: ausente`, text: "No se localizó evidencia específica para este componente. Su ausencia debilita la lectura integral del modelo de negocio y reduce la calidad del Canvas." };
  });
}

function bestDetectedElement(factors) {
  return factors.find(factor => factor.evidence.length > 0) || factors[0];
}

function buildQuestions(factors) {
  const anchor = bestDetectedElement(factors);
  const anchorText = clip(anchor.evidence[0] || anchor.label, 120);
  const weakFactors = factors.filter(factor => factor.status !== "Presente");
  const strongFactors = factors.filter(factor => factor.status === "Presente");
  const selected = weakFactors.length ? weakFactors.slice(0, 8) : strongFactors.slice(0, 8);

  return selected.map((factor, index) => {
    const evidence = clip((factor.evidence[0] || anchor.evidence[0] || factor.label), 130);
    const element = evidence === "No se encontró evidencia textual específica." ? anchorText : evidence;
    return { title: `Pregunta ${index + 1}: ${factor.label}`, text: `Cuando el caso menciona "${element}", ¿qué evidencia concreta defendería ante el comité para demostrar que ${factor.label.toLowerCase()} está validado y no es solo una hipótesis narrativa?` };
  });
}

function buildReport(factors, score, level) {
  const present = factors.filter(factor => factor.status === "Presente");
  const weak = factors.filter(factor => factor.status === "Débil");
  const absent = factors.filter(factor => factor.status === "Ausente");
  const insufficient = factors.filter(factor => factor.status === "Información insuficiente");

  return {
    verdict: `Dictamen general: nivel ${level}. El modelo obtiene ${score}/100 porque presenta ${present.length} factores sólidos, ${weak.length} factores débiles y ${absent.length + insufficient.length} factores ausentes o insuficientes.`,
    strengths: present.length ? present.slice(0, 5).map(factor => `${factor.label} respaldado por: "${clip(factor.evidence[0], 120)}".`) : ["No se detectaron fortalezas suficientemente documentadas en el texto analizado."],
    weaknesses: [...weak, ...insufficient, ...absent].slice(0, 6).map(factor => `${factor.label}: ${factor.status.toLowerCase()} en la evidencia disponible.`),
    risks: buildRisks(factors),
    assumptions: buildAssumptions(factors),
    recommendations: buildRecommendations(factors),
    canvas: factorDefinitions.map(definition => {
      const factor = factors.find(item => item.key === definition.key);
      return { label: factor.label, status: factor.status, evidence: factor.evidence[0] ? `"${clip(factor.evidence[0], 130)}"` : "Sin evidencia localizada." };
    })
  };
}

function buildRisks(factors) {
  const factorMap = Object.fromEntries(factors.map(factor => [factor.key, factor]));
  const risks = [];
  if (factorMap.ingresos.status !== "Presente") risks.push("Riesgo financiero: el mecanismo de ingresos no demuestra cómo sostendrá la operación.");
  if (factorMap.segmentos.status !== "Presente") risks.push("Riesgo comercial: el cliente objetivo no está delimitado con suficiente claridad.");
  if (factorMap.tendencias.status !== "Presente") risks.push("Riesgo prospectivo: la conexión con tendencias 2040 puede quedar como adorno y no como criterio estratégico.");
  if (factorMap.costos.status !== "Presente") risks.push("Riesgo operativo: la estructura de costos no permite estimar viabilidad.");
  if (factorMap.propuesta.status !== "Presente") risks.push("Riesgo de valor: la solución puede no comunicar un beneficio diferencial verificable.");
  return risks.length ? risks : ["Los riesgos principales son de ejecución: validar métricas, costos y adopción antes de escalar."];
}

function buildAssumptions(factors) {
  const missing = factors.filter(factor => factor.status !== "Presente").slice(0, 6);
  if (!missing.length) return ["Aunque el modelo está completo, aún debe validarse con usuarios reales, datos de disposición de pago y pruebas operativas."];
  return missing.map(factor => `Se asume que ${factor.label.toLowerCase()} existe, pero el texto no aporta evidencia fuerte para sostenerlo.`);
}

function buildRecommendations(factors) {
  const recommendations = [];
  const addIf = (key, text) => {
    const factor = factors.find(item => item.key === key);
    if (factor && factor.status !== "Presente") recommendations.push(text);
  };
  addIf("problema", "Redactar el problema con usuario afectado, contexto, causa probable y consecuencia observable.");
  addIf("segmentos", "Separar clientes, usuarios y beneficiarios; priorizar un segmento inicial con criterios medibles.");
  addIf("ingresos", "Definir precio, frecuencia de cobro, fuente de pago y justificación de disposición a pagar.");
  addIf("costos", "Listar costos fijos, variables y costos de adquisición para probar viabilidad básica.");
  addIf("tendencias", "Conectar al menos dos tendencias 2040 con decisiones concretas del modelo, no solo con palabras de futuro.");
  addIf("socios", "Identificar aliados críticos y explicar qué recurso, canal o legitimidad aporta cada uno.");
  addIf("propuesta", "Convertir la propuesta de valor en una promesa concreta: para quién, qué resuelve y por qué es superior.");
  return recommendations.length ? recommendations : ["Priorizar validación externa: entrevistas, prototipo, piloto de canal y prueba de disposición de pago."];
}

function renderAnalysis() {
  if (!state.analysis) return;
  renderFactors();
  renderAudit();
  renderQuestions();
  renderReport();
}

function renderFactors() {
  const grid = document.querySelector("#factor-grid");
  const factors = state.analysis.factors;
  const counts = factors.reduce((acc, factor) => {
    acc[factor.status] = (acc[factor.status] || 0) + 1;
    return acc;
  }, {});
  document.querySelector("#factor-summary").textContent = `${counts.Presente || 0} presentes · ${counts.Débil || 0} débiles · ${counts.Ausente || 0} ausentes · ${counts["Información insuficiente"] || 0} insuficientes`;
  grid.innerHTML = factors.map(factor => `
    <article class="factor-card">
      <header>
        <h3>${factor.label}</h3>
        <span class="status ${statusClass(factor.status)}">${factor.status}</span>
      </header>
      <p>${factor.status === "Presente" ? "El componente aparece con señales útiles para la auditoría." : "Requiere mayor precisión para sostener el Canvas."}</p>
      <span class="evidence">${factor.evidence.length ? clip(factor.evidence[0]) : "Sin fragmento específico detectado."}</span>
    </article>
  `).join("");
}

function renderAudit() {
  const list = document.querySelector("#audit-list");
  list.innerHTML = state.analysis.findings.map(finding => `
    <article class="audit-item ${finding.severity}">
      <header><h3>${finding.title}</h3></header>
      <p>${finding.text}</p>
    </article>
  `).join("");
}

function renderQuestions() {
  const list = document.querySelector("#question-list");
  list.innerHTML = state.analysis.questions.map(question => `
    <article class="question-item">
      <h3>${question.title}</h3>
      <p>${question.text}</p>
    </article>
  `).join("");
}

function renderList(selector, items) {
  const list = document.querySelector(selector);
  list.innerHTML = items.map(item => `<li>${item}</li>`).join("");
}

function renderReport() {
  const { score, level, report } = state.analysis;
  headerScore.textContent = `${score}/100 · ${level}`;
  document.querySelector("#final-score").textContent = score;
  document.querySelector("#final-level").textContent = level;
  document.querySelector("#report-verdict").textContent = report.verdict;
  renderList("#strengths-list", report.strengths);
  renderList("#weaknesses-list", report.weaknesses);
  renderList("#risks-list", report.risks);
  renderList("#assumptions-list", report.assumptions);
  renderList("#recommendations-list", report.recommendations);
  document.querySelector("#canvas-evidence").innerHTML = report.canvas.map(item => `
    <div class="canvas-row">
      <strong>${item.label} · ${item.status}</strong>
      <span>${item.evidence}</span>
    </div>
  `).join("");
}

function updateProgress() {
  const current = state.currentScreen;
  const percent = Math.round(((current + 1) / screens.length) * 100);
  progressLabel.textContent = `Pantalla ${current + 1} de ${screens.length}`;
  progressPercent.textContent = `${percent}%`;
  progressFill.style.width = `${percent}%`;
  stepItems.forEach((item, index) => {
    item.classList.toggle("active", index === current);
    item.classList.toggle("complete", index < current);
  });
}

function showScreen(index) {
  state.currentScreen = Math.max(0, Math.min(screens.length - 1, index));
  screens.forEach((screen, screenIndex) => screen.classList.toggle("active", screenIndex === state.currentScreen));
  updateProgress();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function ensureAnalysis() {
  const text = businessText.value.trim();
  if (!text) {
    inputStatus.textContent = "Agrega texto antes de analizar";
    businessText.focus();
    showScreen(1);
    return false;
  }
  state.analysis = analyzeText(text);
  renderAnalysis();
  return true;
}

function updateInputMeta() {
  const length = businessText.value.length;
  charCount.textContent = `${length} caracteres`;
  inputStatus.textContent = length >= 900 ? "Texto amplio para auditoría" : length > 0 ? "Texto breve: análisis posible" : "Esperando contenido";
}

document.querySelectorAll("[data-next]").forEach(button => {
  button.addEventListener("click", () => {
    if (state.currentScreen >= 2 && !state.analysis && !ensureAnalysis()) return;
    showScreen(state.currentScreen + 1);
  });
});

document.querySelectorAll("[data-prev]").forEach(button => button.addEventListener("click", () => showScreen(state.currentScreen - 1)));

document.querySelector("#analyze-button").addEventListener("click", () => {
  if (ensureAnalysis()) showScreen(2);
});

document.querySelector("#restart-button").addEventListener("click", () => {
  businessText.value = "";
  state.analysis = null;
  headerScore.textContent = "Sin auditoría";
  updateInputMeta();
  showScreen(0);
});

businessText.addEventListener("input", () => {
  state.analysis = null;
  headerScore.textContent = "Sin auditoría";
  updateInputMeta();
});

updateInputMeta();
updateProgress();
