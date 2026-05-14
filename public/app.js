"use strict";

let selectedFile = null;

// Icons as inline SVG strings
const ICONS = {
  ai: `<path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8zm-1-5h2v2h-2zm0-8h2v6h-2z" fill="#B91C1C"/>`,
  real: `<path d="M20 6L9 17l-5-5" stroke="#15803D" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`,
  uncertain: `<path d="M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20zm0-6v2h.01V16zm0-8a3 3 0 0 0-3 3h2a1 1 0 1 1 1 1 1 1 0 0 0-1 1v1h2v-.268A3 3 0 0 0 12 8z" fill="#B45309"/>`,
};

// Check API status on load
async function checkApiStatus() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    const badge = document.getElementById("api-status");
    if (data.groqConfigured) {
      badge.textContent = "Groq API ready";
      badge.className = "badge ok";
    } else {
      badge.textContent = "API key not set";
      badge.className = "badge error";
    }
  } catch {
    document.getElementById("api-status").textContent = "Server offline";
    document.getElementById("api-status").className = "badge error";
  }
}

checkApiStatus();

// Drag and drop
const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");

dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  const file = e.dataTransfer.files[0];
  if (file) handleFile(file);
});
fileInput.addEventListener("change", (e) => {
  if (e.target.files[0]) handleFile(e.target.files[0]);
});

function handleFile(file) {
  if (!file.type.startsWith("image/")) {
    showError("error-msg", "Please upload a valid image file (JPG, PNG, WEBP).");
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    showError("error-msg", "File too large. Max size is 10 MB.");
    return;
  }
  hideError("error-msg");
  selectedFile = file;

  const reader = new FileReader();
  reader.onload = (e) => {
    document.getElementById("preview-img").src = e.target.result;
    document.getElementById("file-name").textContent =
      file.name + " · " + (file.size / 1024).toFixed(0) + " KB";
    document.getElementById("upload-section").style.display = "none";
    document.getElementById("preview-section").style.display = "block";
    document.getElementById("result-section").style.display = "none";
    document.getElementById("loading-section").style.display = "none";
  };
  reader.readAsDataURL(file);
}

async function analyzeImage() {
  if (!selectedFile) return;

  hideError("error-msg2");

  const btn = document.getElementById("analyze-btn");
  const btnText = document.getElementById("btn-text");
  const btnSpinner = document.getElementById("btn-spinner");
  btn.disabled = true;
  btnText.textContent = "Analyzing...";
  btnSpinner.style.display = "block";

  document.getElementById("preview-section").style.display = "none";
  document.getElementById("loading-section").style.display = "block";

  const loadingMsgs = [
    "Sending to Groq vision model...",
    "Extracting ML features...",
    "Analyzing visual artifacts...",
    "Computing confidence scores...",
    "Almost done...",
  ];
  let idx = 0;
  const msgEl = document.getElementById("loading-msg");
  const interval = setInterval(() => {
    idx = (idx + 1) % loadingMsgs.length;
    msgEl.textContent = loadingMsgs[idx];
  }, 2000);

  try {
    const formData = new FormData();
    formData.append("image", selectedFile);

    const res = await fetch("/api/analyze", { method: "POST", body: formData });
    clearInterval(interval);

    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.error || "Analysis failed");

    renderResult(data.result);
  } catch (err) {
    clearInterval(interval);
    document.getElementById("loading-section").style.display = "none";
    document.getElementById("preview-section").style.display = "block";
    showError("error-msg2", "Error: " + err.message);
  } finally {
    btn.disabled = false;
    btnText.textContent = "Analyze with Groq";
    btnSpinner.style.display = "none";
  }
}

function renderResult(r) {
  document.getElementById("loading-section").style.display = "none";
  document.getElementById("result-section").style.display = "flex";
  document.getElementById("result-section").style.flexDirection = "column";
  document.getElementById("result-section").style.gap = "1.25rem";

  // Verdict banner
  const banner = document.getElementById("verdict-banner");
  const label = document.getElementById("verdict-label");
  const sub = document.getElementById("verdict-sub");
  const pill = document.getElementById("verdict-pill");
  const iconSvg = document.getElementById("verdict-icon-svg");

  banner.className = "verdict-banner";
  pill.className = "verdict-pill";

  if (r.verdict === "ai_generated") {
    banner.classList.add("ai");
    pill.classList.add("ai");
    label.textContent = "AI Generated";
    iconSvg.innerHTML = ICONS.ai;
    pill.textContent = "AI Generated";
  } else if (r.verdict === "real_photo") {
    banner.classList.add("real");
    pill.classList.add("real");
    label.textContent = "Real Photograph";
    iconSvg.innerHTML = ICONS.real;
    pill.textContent = "Real Photo";
  } else {
    banner.classList.add("uncertain");
    pill.classList.add("uncertain");
    label.textContent = "Uncertain";
    iconSvg.innerHTML = ICONS.uncertain;
    pill.textContent = "Uncertain";
  }
  sub.textContent =
    r.confidence.charAt(0).toUpperCase() + r.confidence.slice(1) + " confidence";

  // Metrics
  document.getElementById("ai-score").textContent = Math.round(r.ai_probability) + "%";
  document.getElementById("real-score").textContent = Math.round(r.real_probability) + "%";
  document.getElementById("confidence-score").textContent =
    r.confidence.charAt(0).toUpperCase() + r.confidence.slice(1);

  // Signals
  const signalsList = document.getElementById("signals-list");
  signalsList.innerHTML = "";
  (r.signals || []).forEach((s) => {
    const barColor =
      s.flag === "ai" ? "#DC2626" : s.flag === "real" ? "#16A34A" : "#9CA3AF";
    signalsList.innerHTML += `
      <div class="signal-row">
        <div class="signal-dot ${s.flag}"></div>
        <div class="signal-body">
          <div class="signal-header">
            <span class="signal-name">${s.name}</span>
            <span class="signal-pct">${Math.round(s.score)}%</span>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width:${Math.round(s.score)}%; background:${barColor};"></div>
          </div>
          <p class="signal-finding">${s.finding}</p>
        </div>
      </div>`;
  });

  // Features
  const featList = document.getElementById("features-list");
  featList.innerHTML = "";
  (r.detected_features || []).forEach((f) => {
    featList.innerHTML += `<span class="feature-chip">&#x2022; ${f}</span>`;
  });

  // Reasoning
  document.getElementById("reasoning-text").textContent = r.reasoning;

  // Smooth scroll to results
  document.getElementById("result-section").scrollIntoView({ behavior: "smooth" });
}

function resetTool() {
  selectedFile = null;
  document.getElementById("file-input").value = "";
  document.getElementById("upload-section").style.display = "block";
  document.getElementById("preview-section").style.display = "none";
  document.getElementById("loading-section").style.display = "none";
  document.getElementById("result-section").style.display = "none";
  hideError("error-msg");
  hideError("error-msg2");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.style.display = "block";
}
function hideError(id) {
  document.getElementById(id).style.display = "none";
}
