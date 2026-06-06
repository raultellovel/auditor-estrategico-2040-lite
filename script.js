const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));
const MIN_RESPONSE_LENGTH = 250;

const screens = $$(".screen");
const stepItems = $$("#step-list li");
const state = { currentScreen: 0, analysis: null, defenseResponses: {} };

const factorDefinitions = [
  ["situacion", "Situación observada", ["situacion", "contexto", "observa", "actualmente", "escenario", "entorno", "realidad"], ["situación observada", "contexto actual"]],
  ["problema", "Problema identificado", ["problema", "dolor", "friccion", "dificultad", "barrera", "ineficiencia", "brecha"], ["problema identificado", "dolor principal"]],
  ["necesidad", "Necesidad humana", ["necesidad", "bienestar", "seguridad", "salud", "aprendizaje", "autonomia", "confianza", "tiempo"], ["necesidad humana", "bienestar humano"]],
  ["tendencias", "Tendencias 2040", ["2040", "tendencia", "futuro", "automatizacion", "inteligencia artificial", "clima", "longevidad", "datos", "circular", "descarbonizacion"], ["tendencias 2040", "escenario 2040"]],
  ["oportunidad", "Oportunidad estratégica", ["oportunidad", "ventaja", "mercado", "diferenciacion", "crecimiento", "posicionamiento", "nicho"], ["oportunidad estratégica", "oportunidad de mercado"]],
  ["propuesta", "Propuesta de valor", ["propuesta de valor", "solucion", "valor", "beneficio", "ofrece", "servicio", "producto", "plataforma"], ["propuesta de valor", "beneficio central"]],
  ["segmentos", "Segmentos de clientes", ["cliente", "usuario", "segmento", "personas", "empresas", "familias", "estudiantes", "adultos", "pymes"], ["segmentos de clientes", "usuarios objetivo"]],
  ["canales", "Canales", ["canal", "app", "web", "tienda", "alianza", "redes", "distribucion", "plataforma", "presencial"], ["canales", "canal de distribución"]],
  ["relacion", "Relación con clientes", ["relacion", "acompanamiento", "soporte", "comunidad", "fidelizacion", "asesoria", "atencion", "personalizado"], ["relación con clientes", "soporte al cliente"]],
  ["ingresos", "Modelo de ingresos", ["ingreso", "suscripcion", "venta", "comision", "licencia", "membresia", "pago", "freemium", "tarifa"], ["modelo de ingresos", "fuente de ingresos"]],
  ["recursos", "Recursos clave", ["recurso", "tecnologia", "equipo", "datos", "marca", "infraestructura", "capital", "talento"], ["recursos clave", "activos necesarios"]],
  ["actividades", "Actividades clave", ["actividad", "desarrollo", "operacion", "produccion", "validacion", "mantenimiento", "analisis", "capacitacion"], ["actividades clave", "procesos críticos"]],
  ["socios", "Socios clave", ["socio", "alianza", "proveedor", "universidad", "gobierno", "empresa", "institucion", "partner"], ["socios clave", "alianzas estratégicas"]],
  ["costos", "Estructura de costos", ["costo", "gasto", "inversion", "salario", "infraestructura", "marketing", "operacion", "adquisicion"], ["estructura de costos", "costos principales"]]
].map(([key, label, keywords, hints]) => ({ key, label, keywords, hints }));

function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function sentences(text) {
  return text.replace(/\s+/g, " ").split(/(?<=[.!?])\s+|\n+/).map(item => item.trim()).filter(Boolean);
}

function clip(text, max = 170) {
  if (!text) return "Información insuficiente para validar este punto.";
  return text.length > max ? `${text.slice(0, max).trim()}...` : text;
}

function findEvidence(text, definition) {
  return sentences(text)
    .map(sentence => {
      const normalized = normalize(sentence);
      const hits = [...definition.keywords, ...definition.hints].filter(term => normalized.includes(normalize(term))).length;
      return { sentence, hits };
    })
    .filter(item => item.hits)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 2)
    .map(item => item.sentence);
}

function classifyFactor(text, definition) {
  const normalized = normalize(text);
  const evidence = findEvidence(text, definition);
  const hits = definition.keywords.filter(term => normalized.includes(normalize(term))).length;
  const hasHint = definition.hints.some(term => normalized.includes(normalize(term)));
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words < 35 && hits === 0) return { status: "Información insuficiente", score: 0, evidence };
  if (hasHint && hits >= 2 && evidence.length) return { status: "Presente", score: 1, evidence };
  if (hits >= 3 && evidence.length) return { status: "Presente", score: 0.85, evidence };
  if (hits >= 1 && evidence.length) return { status: "Débil", score: 0.45, evidence };
  if (words < 90) return { status: "Información insuficiente", score: 0.15, evidence };
  return { status: "Ausente", score: 0, evidence };
}

function extractElements(text, factors) {
  const byKey = Object.fromEntries(factors.map(factor => [factor.key, factor.evidence[0] || ""]));
  const terms = patterns => sentences(text).filter(sentence => patterns.some(pattern => normalize(sentence).includes(pattern))).slice(0, 3);
  return {
    situacion: byKey.situacion,
    problema: byKey.problema,
    necesidad: byKey.necesidad,
    tendencia: byKey.tendencias,
    oportunidad: byKey.oportunidad,
    propuesta: byKey.propuesta,
    segmento: byKey.segmentos,
    canal: byKey.canales,
    relacion: byKey.relacion,
    ingreso: byKey.ingresos,
    recurso: byKey.recursos,
    actividad: byKey.actividades,
    socio: byKey.socios,
    costo: byKey.costos,
    tecnologia: terms(["inteligencia artificial", "datos", "app", "web", "wearable", "plataforma", "automatizacion"])[0] || byKey.recursos,
    riesgo: terms(["riesgo", "regulacion", "privacidad", "seguridad", "costo", "adopcion", "confianza"])[0] || byKey.costos
  };
}

function element(elements, key, fallback = "un supuesto central del caso") {
  return clip(elements[key] || fallback, 145);
}

function questionFor(factor, elements, index) {
  const pairs = {
    situacion: ["situacion", "tendencia"],
    problema: ["problema", "segmento"],
    necesidad: ["necesidad", "propuesta"],
    tendencias: ["tendencia", "ingreso"],
    oportunidad: ["oportunidad", "segmento"],
    propuesta: ["propuesta", "problema"],
    segmentos: ["segmento", "canal"],
    canales: ["canal", "segmento"],
    relacion: ["relacion", "segmento"],
    ingresos: ["ingreso", "propuesta"],
    recursos: ["recurso", "actividad"],
    actividades: ["actividad", "costo"],
    socios: ["socio", "recurso"],
    costos: ["costo", "ingreso"]
  };
  const [aKey, bKey] = pairs[factor.key] || ["problema", "propuesta"];
  const a = element(elements, aKey);
  const b = element(elements, bKey, element(elements, "tecnologia"));
  const risk = element(elements, "riesgo", "el riesgo de adopción, regulación o sostenibilidad operativa");
  const templates = {
    problema: `Usted describe "${a}" para "${b}". ¿Qué datos comparables, entrevistas o señales de comportamiento muestran que ese problema es suficientemente intenso y frecuente para sostener el modelo propuesto?`,
    segmentos: `El caso apunta a "${a}" y plantea llegar mediante "${b}". ¿Qué evidencia demuestra que ese segmento puede ser alcanzado por ese canal con un costo de adquisición compatible con los ingresos esperados?`,
    ingresos: `El modelo sugiere "${a}" apoyado en "${b}". ¿Qué prueba de disposición de pago confirma que el precio, la frecuencia de cobro y el valor percibido pueden sostener la operación?`,
    tendencias: `La estrategia invoca "${a}" y la conecta con "${b}". ¿Qué supuesto 2040 está realmente probado y qué decisión del modelo cambiaría si esa tendencia evoluciona más lento de lo esperado?`,
    propuesta: `La propuesta afirma "${a}" frente al problema "${b}". ¿Qué métrica de resultado demostraría que el beneficio es superior a las alternativas actuales del usuario?`,
    socios: `El modelo menciona "${a}" como aliado y depende de "${b}". ¿Qué incentivo tendría ese socio para participar y qué pasaría con la escalabilidad si la alianza no se concreta?`,
    costos: `La estructura de costos incluye "${a}" mientras el ingreso esperado es "${b}". ¿Dónde está el punto de equilibrio y qué costo variable amenaza más la viabilidad?`,
    canales: `El canal "${a}" se dirige a "${b}". ¿Qué tasa de conversión mínima necesita ese canal y cómo se probaría antes de escalar marketing o alianzas?`,
    recursos: `El recurso clave "${a}" sostiene la actividad "${b}". ¿Qué capacidad interna debe existir desde el piloto y qué dependencia externa podría volver frágil el modelo?`
  };
  return {
    id: factor.key,
    factorKey: factor.key,
    title: `Pregunta ${index + 1}: ${factor.label}`,
    text: templates[factor.key] || `El caso combina "${a}" con "${b}" y deja abierto "${risk}". ¿Qué evidencia específica defendería para demostrar que este componente no es solo una hipótesis narrativa?`
  };
}

function impactFor(key) {
  return {
    problema: "Puede afectar adopción porque el usuario no percibirá urgencia suficiente para cambiar de comportamiento.",
    necesidad: "Puede afectar legitimidad y adopción si la solución no atiende una necesidad humana real.",
    tendencias: "Puede volver decorativo el componente 2040 y debilitar la pertinencia prospectiva.",
    propuesta: "Puede afectar diferenciación, conversión e ingresos si el valor prometido no supera alternativas existentes.",
    segmentos: "Puede elevar costos de adquisición y reducir escalabilidad al no delimitar quién compra, usa o recomienda.",
    canales: "Puede bloquear crecimiento si el canal elegido no alcanza al segmento con suficiente conversión.",
    ingresos: "Puede afectar viabilidad financiera al no conectar valor, precio, frecuencia de pago y margen.",
    costos: "Puede afectar punto de equilibrio, margen y sostenibilidad operativa.",
    socios: "Puede afectar escalabilidad si las alianzas son necesarias pero no tienen incentivos claros."
  }[key] || "Puede afectar coherencia sistémica, escalabilidad o calidad de validación del modelo.";
}

function buildFindings(factors, questions) {
  return factors.map(factor => {
    const question = questions.find(item => item.factorKey === factor.key) || questions[0];
    return {
      title: factor.label,
      severity: factor.status === "Presente" ? "strong" : factor.status === "Ausente" ? "critical" : "medium",
      evidence: factor.evidence[0] ? `"${clip(factor.evidence[0])}"` : "Información insuficiente para validar este punto.",
      critical: factor.status === "Presente"
        ? "El componente está identificado, pero debe demostrar su conexión con el resto del sistema."
        : factor.status === "Débil"
          ? "La formulación es parcial: faltan magnitud, métrica, responsable o condición de validación."
          : "Información insuficiente para validar este punto.",
      impact: impactFor(factor.key),
      question: question ? question.text : "Información insuficiente para validar este punto."
    };
  });
}

function baseScore(factors, text) {
  const value = key => factors.find(item => item.key === key)?.score || 0;
  const avg = keys => keys.reduce((sum, key) => sum + value(key), 0) / keys.length;
  const normalized = normalize(text);
  const riskSignals = ["riesgo", "supuesto", "validar", "privacidad", "regulacion", "costo", "adopcion", "confianza"].filter(term => normalized.includes(term)).length;
  const clarity = Math.min(1, text.trim().split(/\s+/).filter(Boolean).length / 260);
  return {
    coherencia: Math.round(avg(["propuesta", "segmentos", "canales", "ingresos", "recursos", "actividades", "socios", "costos"]) * 20),
    problemaNecesidad: Math.round(avg(["problema", "necesidad", "situacion"]) * 15),
    prospectiva: Math.round(avg(["tendencias", "oportunidad"]) * 15),
    propuestaValor: Math.round(value("propuesta") * 15),
    ingresos: Math.round(value("ingresos") * 10),
    riesgosSupuestos: Math.round(Math.min(1, (riskSignals / 4) * 0.55 + avg(["costos", "socios", "recursos"]) * 0.45) * 10),
    defensa: 0,
    claridad: Math.round(clarity * 5)
  };
}

function evaluateAnswer(question, answer, elements) {
  const normalized = normalize(answer);
  const evidenceTerms = ["dato", "evidencia", "entrevista", "piloto", "metrica", "experimento", "validacion", "encuesta", "prototipo", "conversion", "retencion"].filter(term => normalized.includes(term)).length;
  const strategyTerms = ["ingreso", "costo", "canal", "segmento", "margen", "escala", "alianza", "recurso", "supuesto", "riesgo"].filter(term => normalized.includes(term)).length;
  const caseTerms = Object.values(elements).filter(Boolean).flatMap(value => normalize(String(value)).split(/\s+/).filter(word => word.length > 5).slice(0, 5));
  const specificityHits = caseTerms.filter(term => normalized.includes(term)).length;
  const depth = Math.round(Math.min(5, 1 + Math.min(2, answer.length / 350) + Math.min(2, strategyTerms / 2)));
  const evidence = Math.round(Math.min(5, 1 + evidenceTerms));
  const coherence = Math.round(Math.min(5, 1 + strategyTerms));
  const specificity = Math.round(Math.min(5, 1 + specificityHits / 2));
  const total = depth + evidence + coherence + specificity;
  const unresolved = [];
  if (evidenceTerms < 2) unresolved.push("Falta evidencia verificable o método de validación.");
  if (strategyTerms < 2) unresolved.push("No conecta suficientemente con ingresos, costos, canales o escalabilidad.");
  if (specificityHits < 2) unresolved.push("Sigue siendo poco específica respecto al caso.");
  return {
    questionTitle: question.title,
    classification: total >= 18 ? "Sobresaliente" : total >= 14 ? "Sólida" : total >= 10 ? "Aceptable" : "Insuficiente",
    score: total / 20,
    depth,
    evidence,
    coherence,
    specificity,
    unresolved: unresolved.length ? unresolved : ["No quedan riesgos mayores sin resolver en esta respuesta."]
  };
}

function level(score) {
  if (score >= 85) return "Destacado";
  if (score >= 70) return "Sólido";
  if (score >= 50) return "Básico";
  return "Incipiente";
}

function totalScore(breakdown) {
  return Object.values(breakdown).reduce((sum, value) => sum + value, 0);
}

function analyzeText(text) {
  const factors = factorDefinitions.map(definition => ({ ...definition, ...classifyFactor(text, definition) }));
  const elements = extractElements(text, factors);
  const weak = factors.filter(factor => factor.status !== "Presente");
  const questions = (weak.length ? weak : factors).slice(0, 8).map((factor, index) => questionFor(factor, elements, index));
  const breakdown = baseScore(factors, text);
  const score = totalScore(breakdown);
  return { factors, elements, questions, findings: buildFindings(factors, questions), baseBreakdown: breakdown, score, level: level(score), defenseEvaluation: [], report: null };
}

function buildReport() {
  const { factors, breakdown, defenseEvaluation, score } = state.analysis;
  const present = factors.filter(factor => factor.status === "Presente");
  const weak = factors.filter(factor => factor.status === "Débil");
  const missing = factors.filter(factor => factor.status === "Ausente" || factor.status === "Información insuficiente");
  const report = {
    verdict: `Dictamen general: nivel ${level(score)}. El modelo obtiene ${score}/100 con ${present.length} factores sólidos, ${weak.length} débiles y ${missing.length} ausentes o insuficientes. La defensa aporta ${breakdown.defensa}/10 puntos.`,
    strengths: present.length ? present.slice(0, 5).map(factor => `${factor.label} respaldado por: "${clip(factor.evidence[0], 120)}".`) : ["No se detectaron fortalezas suficientemente documentadas."],
    weaknesses: [...weak, ...missing].slice(0, 6).map(factor => `${factor.label}: ${factor.status.toLowerCase()} en la evidencia disponible.`),
    risks: [
      factors.find(item => item.key === "ingresos")?.status !== "Presente" && "Riesgo financiero: ingresos no suficientemente demostrados.",
      factors.find(item => item.key === "segmentos")?.status !== "Presente" && "Riesgo comercial: segmento objetivo poco delimitado.",
      factors.find(item => item.key === "costos")?.status !== "Presente" && "Riesgo operativo: costos no estimados con claridad.",
      factors.find(item => item.key === "tendencias")?.status !== "Presente" && "Riesgo prospectivo: tendencia 2040 poco conectada con decisiones."
    ].filter(Boolean),
    assumptions: missing.length ? missing.slice(0, 6).map(factor => `Se asume que ${factor.label.toLowerCase()} existe, pero el texto no aporta evidencia fuerte.`) : ["Aún debe validarse con usuarios reales, disposición de pago y pruebas operativas."],
    recommendations: ["Validar problema, segmento, canal e ingresos con experimentos medibles.", "Estimar costos fijos, variables y punto de equilibrio.", "Conectar cada tendencia 2040 con una decisión verificable del modelo."],
    canvas: factors.map(factor => ({ label: factor.label, status: factor.status, evidence: factor.evidence[0] ? `"${clip(factor.evidence[0], 130)}"` : "Sin evidencia localizada." }))
  };
  return report;
}

function statusClass(status) {
  return normalize(status).replace("informacion ", "").replace("debil", "debil");
}

function renderFactors() {
  const counts = state.analysis.factors.reduce((acc, factor) => {
    acc[factor.status] = (acc[factor.status] || 0) + 1;
    return acc;
  }, {});
  $("#factor-summary").textContent = `${counts.Presente || 0} presentes · ${counts.Débil || 0} débiles · ${counts.Ausente || 0} ausentes · ${counts["Información insuficiente"] || 0} insuficientes`;
  $("#factor-grid").innerHTML = state.analysis.factors.map(factor => `
    <article class="factor-card">
      <header><h3>${factor.label}</h3><span class="status ${statusClass(factor.status)}">${factor.status}</span></header>
      <p>${factor.status === "Presente" ? "El componente aparece con señales útiles para la auditoría." : "Requiere mayor precisión para sostener el Canvas."}</p>
      <span class="evidence">${factor.evidence.length ? clip(factor.evidence[0]) : "Sin fragmento específico detectado."}</span>
    </article>`).join("");
}

function renderAudit() {
  $("#audit-list").innerHTML = state.analysis.findings.map(finding => `
    <article class="audit-item ${finding.severity}">
      <header><h3>${finding.title}</h3></header>
      <div class="audit-block">
        <p><span class="audit-label">Evidencia detectada:</span> ${finding.evidence}</p>
        <p><span class="audit-label">Hallazgo crítico:</span> ${finding.critical}</p>
        <p><span class="audit-label">Impacto potencial:</span> ${finding.impact}</p>
        <p><span class="audit-label">Pregunta retadora:</span> ${finding.question}</p>
      </div>
    </article>`).join("");
}

function renderQuestions() {
  $("#question-list").innerHTML = state.analysis.questions.map(question => {
    const value = state.defenseResponses[question.id] || "";
    const valid = value.trim().length >= MIN_RESPONSE_LENGTH;
    return `
      <article class="question-item" data-question-id="${question.id}">
        <h3>${question.title}</h3>
        <p>${question.text}</p>
        <textarea data-answer="${question.id}" placeholder="Responde con evidencia, métricas, supuestos, riesgos y conexión estratégica. Mínimo ${MIN_RESPONSE_LENGTH} caracteres.">${value}</textarea>
        <div class="answer-footer">
          <span class="answer-count">${value.length}/${MIN_RESPONSE_LENGTH} caracteres mínimos</span>
          <span class="answer-state ${valid ? "valid" : "invalid"}">${valid ? "Válida" : "Insuficiente"}</span>
          <span class="validation-message ${valid ? "valid" : ""}">${valid ? "Respuesta lista para evaluación." : "La respuesta debe tener al menos 250 caracteres y defender el caso con evidencia."}</span>
        </div>
      </article>`;
  }).join("");
  $$("[data-answer]").forEach(textarea => textarea.addEventListener("input", event => {
    state.defenseResponses[event.target.dataset.answer] = event.target.value;
    updateQuestionState(event.target);
    updateDefenseValidity();
  }));
}

function updateQuestionState(textarea) {
  const card = textarea.closest(".question-item");
  const length = textarea.value.trim().length;
  const valid = length >= MIN_RESPONSE_LENGTH;
  card.querySelector(".answer-count").textContent = `${length}/${MIN_RESPONSE_LENGTH} caracteres mínimos`;
  card.querySelector(".answer-state").textContent = valid ? "Válida" : "Insuficiente";
  card.querySelector(".answer-state").className = `answer-state ${valid ? "valid" : "invalid"}`;
  card.querySelector(".validation-message").textContent = valid ? "Respuesta lista para evaluación." : "La respuesta debe tener al menos 250 caracteres y defender el caso con evidencia.";
  card.querySelector(".validation-message").className = `validation-message ${valid ? "valid" : ""}`;
}

function updateDefenseValidity() {
  $("#final-report-button").disabled = !state.analysis || !state.analysis.questions.every(question => (state.defenseResponses[question.id] || "").trim().length >= MIN_RESPONSE_LENGTH);
}

function prepareFinalReport() {
  const evaluation = state.analysis.questions.map(question => evaluateAnswer(question, state.defenseResponses[question.id] || "", state.analysis.elements));
  const defensePoints = Math.round((evaluation.reduce((sum, item) => sum + item.score, 0) / evaluation.length) * 10);
  state.analysis.defenseEvaluation = evaluation;
  state.analysis.breakdown = { ...state.analysis.baseBreakdown, defensa: defensePoints };
  state.analysis.score = totalScore(state.analysis.breakdown);
  state.analysis.level = level(state.analysis.score);
  state.analysis.report = buildReport();
  renderReport();
}

function renderList(selector, items) {
  $(selector).innerHTML = items.map(item => `<li>${item}</li>`).join("");
}

function renderReport() {
  const { score, level: currentLevel, report, defenseEvaluation } = state.analysis;
  $("#header-score").textContent = `${score}/100 · ${currentLevel}`;
  $("#final-score").textContent = score;
  $("#final-level").textContent = currentLevel;
  $("#report-verdict").textContent = report.verdict;
  renderList("#strengths-list", report.strengths);
  renderList("#weaknesses-list", report.weaknesses);
  renderList("#risks-list", report.risks.length ? report.risks : ["Riesgos principales concentrados en ejecución, métricas y escalabilidad."]);
  renderList("#assumptions-list", report.assumptions);
  renderList("#recommendations-list", report.recommendations);
  $("#defense-evaluation").innerHTML = defenseEvaluation.map(item => `
    <article class="evaluation-item">
      <header><h4>${item.questionTitle}</h4><span class="status ${item.classification === "Insuficiente" ? "ausente" : item.classification === "Aceptable" ? "debil" : "presente"}">${item.classification}</span></header>
      <div class="rubric-grid">
        <span class="rubric-pill">Profundidad: ${item.depth}/5</span>
        <span class="rubric-pill">Evidencia: ${item.evidence}/5</span>
        <span class="rubric-pill">Coherencia: ${item.coherence}/5</span>
        <span class="rubric-pill">Especificidad: ${item.specificity}/5</span>
      </div>
      <p><strong>Riesgos que sigue sin resolver:</strong> ${item.unresolved.join(" ")}</p>
    </article>`).join("");
  $("#canvas-evidence").innerHTML = report.canvas.map(item => `
    <div class="canvas-row"><strong>${item.label} · ${item.status}</strong><span>${item.evidence}</span></div>`).join("");
}

function renderAnalysis() {
  renderFactors();
  renderAudit();
  renderQuestions();
  updateDefenseValidity();
}

function updateProgress() {
  const percent = Math.round(((state.currentScreen + 1) / screens.length) * 100);
  $("#progress-label").textContent = `Pantalla ${state.currentScreen + 1} de ${screens.length}`;
  $("#progress-percent").textContent = `${percent}%`;
  $("#progress-fill").style.width = `${percent}%`;
  stepItems.forEach((item, index) => {
    item.classList.toggle("active", index === state.currentScreen);
    item.classList.toggle("complete", index < state.currentScreen);
  });
}

function showScreen(index) {
  state.currentScreen = Math.max(0, Math.min(screens.length - 1, index));
  screens.forEach((screen, screenIndex) => screen.classList.toggle("active", screenIndex === state.currentScreen));
  updateProgress();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function ensureAnalysis() {
  const text = $("#business-text").value.trim();
  if (!text) {
    $("#input-status").textContent = "Agrega texto antes de analizar";
    $("#business-text").focus();
    showScreen(1);
    return false;
  }
  state.defenseResponses = {};
  state.analysis = analyzeText(text);
  renderAnalysis();
  return true;
}

function updateInputMeta() {
  const length = $("#business-text").value.length;
  $("#char-count").textContent = `${length} caracteres`;
  $("#input-status").textContent = length >= 900 ? "Texto amplio para auditoría" : length > 0 ? "Texto breve: análisis posible" : "Esperando contenido";
}

$$("[data-next]").forEach(button => button.addEventListener("click", () => {
  if (button.id === "final-report-button") {
    if (button.disabled) return;
    prepareFinalReport();
    showScreen(5);
    return;
  }
  if (state.currentScreen >= 2 && !state.analysis && !ensureAnalysis()) return;
  showScreen(state.currentScreen + 1);
}));

$$("[data-prev]").forEach(button => button.addEventListener("click", () => showScreen(state.currentScreen - 1)));

$("#analyze-button").addEventListener("click", () => {
  if (ensureAnalysis()) showScreen(2);
});

$("#restart-button").addEventListener("click", () => {
  $("#business-text").value = "";
  state.analysis = null;
  state.defenseResponses = {};
  $("#header-score").textContent = "Sin auditoría";
  updateInputMeta();
  updateDefenseValidity();
  showScreen(0);
});

$("#business-text").addEventListener("input", () => {
  state.analysis = null;
  state.defenseResponses = {};
  $("#header-score").textContent = "Sin auditoría";
  updateInputMeta();
  updateDefenseValidity();
});

updateInputMeta();
updateProgress();
updateDefenseValidity();
