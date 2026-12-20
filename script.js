const CURRENT_APP_VERSION = "1.2.0";
const TELEGRAM_DEV_URL = "https://t.me/oda_mostafa";
const DEFAULT_UPDATE_MANIFEST_URL = "https://raw.githubusercontent.com/7odamido1811-ship-it/MahmoudVxTerminal/main/update.json";

function lsGet(k, fallback) {
  try { return localStorage.getItem(k) ?? fallback; } catch { return fallback; }
}
function lsSet(k, v) {
  try { localStorage.setItem(k, v); } catch {}
}

const state = {
  stealthFixer: true,
  pwaReady: true,
  stripFooter: false,
  neonEffects: true,
  lastHtml: "",
  history: [],
  histIndex: -1,
  pendingCallbacks: {},
  provider: lsGet("mvx_provider", "gemini"),
  model: lsGet("mvx_model", "gemini-3.5-flash-lite"),
  endpoint: lsGet("mvx_endpoint", "https://api.openai.com/v1/chat/completions"),
  apiKey: lsGet("mvx_api_key", ""),
  subDir: "",
  ctrlActive: false
};

// Migrates deprecated gemini-2.5-flash automatically
if (state.provider === "gemini" && state.model === "gemini-2.5-flash") {
  state.model = "gemini-3.5-flash-lite";
  lsSet("mvx_model", state.model);
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2000);
}

function getNative() {
  return window.MahmoudVxNative || null;
}

function getWorkspacePath() {
  const native = getNative();
  const base = native ? native.getWorkspaceDir() : "/data/local/tmp/mvx_workspace";
  return state.subDir ? `${base}/${state.subDir}` : base;
}

function updatePromptLabel() {
  const label = document.getElementById("termPromptLabel");
  if (!label) return;
  label.textContent = state.subDir ? `~/${state.subDir} $` : "~ $";
}

// ===== رسومات خطوط هندسية + نيون =====
(function initWireframeCanvas() {
  const canvas = document.getElementById("wireframeCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let angle = 0;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener("resize", resize);

  function drawPolygon(cx, cy, radius, sides, rot) {
    ctx.beginPath();
    for (let i = 0; i <= sides; i++) {
      const a = rot + (i * Math.PI * 2) / sides;
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (state.neonEffects) {
      angle += 0.0042;
      const cx = canvas.width * 0.5;
      const cy = canvas.height * 0.46;
      const glowColor = getComputedStyle(document.documentElement).getPropertyValue("--neon-cyan").trim() || "#22d3ee";

      ctx.save();
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 9;

      drawPolygon(cx, cy, 95, 6, angle);
      drawPolygon(cx, cy, 145, 4, -angle * 0.75);
      drawPolygon(cx * 0.35, cy * 0.55, 50, 3, angle * 1.2);
      drawPolygon(cx * 1.65, cy * 1.25, 60, 5, -angle * 1.1);
      ctx.restore();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

// ===== استقبال نتائج Android Bridge =====
window.onNativePermissionsResult = function (res) {
  const txt = document.getElementById("permsStatusText");
  if (txt) txt.textContent = "تم تحديث حالة الأذونات: " + JSON.stringify(res);
  showToast("تم فحص الأذونات 🔐");
};

window.onNativeShellResult = function (payload) {
  const cb = state.pendingCallbacks[payload.callbackId];
  if (cb) {
    delete state.pendingCallbacks[payload.callbackId];
    cb(payload);
  }
};

function execRealShell(command) {
  return new Promise((resolve) => {
    const native = getNative();
    if (!native || typeof native.execShell !== "function") {
      resolve({
        exitCode: 0,
        stdout: `[Preview Mode] Executed: ${command}\nRun inside the Android APK for real /system/bin/sh execution.`,
        stderr: ""
      });
      return;
    }
    const id = "cb_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
    state.pendingCallbacks[id] = resolve;
    native.execShell(command, getWorkspacePath(), id);
  });
}

// ===== التنقل بين الخانات الثلاث =====
document.querySelectorAll(".bubble-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".bubble-tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const targetId = btn.dataset.target;
    document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
    document.getElementById(targetId)?.classList.add("active");
  });
});

// ===== 12 ثيم فخم =====
const MVX_THEMES = [
  { id: "cyber",   name: "Cyber Cyan",   bg: "#020205", c1: "#22d3ee", c2: "#a855f7", c3: "#ec4899" },
  { id: "emerald", name: "Matrix Neon",  bg: "#020704", c1: "#10b981", c2: "#34d399", c3: "#06b6d4" },
  { id: "crimson", name: "Blood Red",    bg: "#070203", c1: "#f43f5e", c2: "#ef4444", c3: "#f97316" },
  { id: "gold",    name: "Luxury Gold",  bg: "#060502", c1: "#facc15", c2: "#f59e0b", c3: "#eab308" },
  { id: "ocean",   name: "Deep Ocean",   bg: "#02050a", c1: "#38bdf8", c2: "#3b82f6", c3: "#6366f1" },
  { id: "violet",  name: "Royal Violet", bg: "#050208", c1: "#a855f7", c2: "#8b5cf6", c3: "#ec4899" },
  { id: "sunset",  name: "Neon Sunset",  bg: "#080304", c1: "#fb923c", c2: "#f43f5e", c3: "#c084fc" },
  { id: "ice",     name: "Arctic Ice",   bg: "#03060a", c1: "#e0f2fe", c2: "#7dd3fc", c3: "#38bdf8" },
  { id: "lime",    name: "Toxic Lime",   bg: "#030602", c1: "#a3e635", c2: "#4ade80", c3: "#22d3ee" },
  { id: "rose",    name: "Tokyo Rose",   bg: "#080206", c1: "#fb7185", c2: "#f472b6", c3: "#a78bfa" },
  { id: "stealth", name: "Stealth Gray", bg: "#050506", c1: "#e4e4e7", c2: "#a1a1aa", c3: "#52525b" },
  { id: "synth",   name: "Synthwave",    bg: "#06010a", c1: "#00f5d4", c2: "#f15bb5", c3: "#9b5de5" }
];

function applyTheme(themeId) {
  const t = MVX_THEMES.find((x) => x.id === themeId) || MVX_THEMES[0];
  document.documentElement.style.setProperty("--bg", t.bg);
  document.documentElement.style.setProperty("--neon-cyan", t.c1);
  document.documentElement.style.setProperty("--neon-violet", t.c2);
  document.documentElement.style.setProperty("--neon-pink", t.c3);
  lsSet("mvx_theme", t.id);

  const badge = document.getElementById("activeThemeBadge");
  if (badge) badge.textContent = t.name;

  document.querySelectorAll(".theme-chip").forEach((el) => {
    el.classList.toggle("active", el.dataset.themeId === t.id);
  });
}

(function initThemesGrid() {
  const grid = document.getElementById("themesGrid");
  if (!grid) return;
  MVX_THEMES.forEach((t) => {
    const btn = document.createElement("button");
    btn.className = "theme-chip";
    btn.dataset.themeId = t.id;
    btn.innerHTML = `<span class="theme-swatch" style="background:linear-gradient(90deg,${t.c1},${t.c2},${t.c3});"></span><span>${t.name}</span>`;
    btn.addEventListener("click", () => {
      applyTheme(t.id);
      showToast(`تم تفعيل ثيم ${t.name} 🎨`);
    });
    grid.appendChild(btn);
  });
  applyTheme(lsGet("mvx_theme", "cyber"));
})();

// ===== إعدادات API والأذونات =====
(function initSettingsUI() {
  const providerEl = document.getElementById("aiProvider");
  const modelEl = document.getElementById("aiModel");
  const endpointEl = document.getElementById("aiEndpoint");
  const keyEl = document.getElementById("aiApiKey");

  if (providerEl) providerEl.value = state.provider;
  if (modelEl) modelEl.value = state.model;
  if (endpointEl) endpointEl.value = state.endpoint;
  if (keyEl) keyEl.value = state.apiKey;

  document.getElementById("btnSaveApi")?.addEventListener("click", () => {
    state.provider = providerEl?.value || "gemini";
    state.model = (modelEl?.value || "").trim() || (state.provider === "gemini" ? "gemini-3.5-flash-lite" : "meta-llama/llama-3.3-70b-instruct:free");
    state.endpoint = (endpointEl?.value || "").trim() || "https://api.openai.com/v1/chat/completions";
    state.apiKey = (keyEl?.value || "").trim();

    lsSet("mvx_provider", state.provider);
    lsSet("mvx_model", state.model);
    lsSet("mvx_endpoint", state.endpoint);
    lsSet("mvx_api_key", state.apiKey);
    showToast("تم حفظ إعدادات الـ API ✅");
  });

  document.getElementById("btnAskPerms")?.addEventListener("click", () => {
    const native = getNative();
    if (native && typeof native.requestPermissions === "function") {
      native.requestPermissions();
    } else {
      showToast("متاح داخل تطبيق الأندرويد");
    }
  });
})();

document.querySelectorAll(".toggle-btn[data-setting]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.setting;
    state[key] = !state[key];
    btn.classList.toggle("on", state[key]);
    btn.textContent = state[key] ? "مفعل" : "معطل";
    if (key === "neonEffects") {
      document.querySelector(".neon-ambient-bg")?.style.setProperty("opacity", state[key] ? "1" : "0");
    }
    if (key === "stealthFixer" && state[key] && state.lastHtml) {
      state.lastHtml = runStealthFixer(state.lastHtml);
      renderPreview(state.lastHtml);
    }
    showToast(btn.textContent);
  });
});

function runStealthFixer(code) {
  let fixed = String(code || "").trim();
  if (!fixed.toLowerCase().includes("<!doctype html>")) {
    fixed = "<!DOCTYPE html>\n" + fixed;
  }
  if (!fixed.includes('name="viewport"')) {
    fixed = fixed.replace(/<head([^>]*)>/i, '<head$1>\n<meta name="viewport" content="width=device-width, initial-scale=1.0" />');
  }
  return fixed;
}

// ===== استدعاء AI حقيقي سريع (يدعم JSON mode في Gemini) =====
async function askOnlineAI(systemInstruction, userPrompt, opts = {}) {
  if (!state.apiKey) {
    throw new Error("أدخل مفتاح API أولاً في تبويب الإعدادات.");
  }
  if (!navigator.onLine) {
    throw new Error("لا يوجد اتصال بالإنترنت حالياً");
  }

  if (state.provider === "gemini") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(state.model)}:generateContent?key=${encodeURIComponent(state.apiKey)}`;
    const body = {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: opts.jsonMode ? 0.35 : 0.7,
        maxOutputTokens: 8192,
        ...(opts.jsonMode ? { responseMimeType: "application/json" } : {})
      }
    };
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `Gemini HTTP ${res.status}`);
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("رد فارغ من Gemini");
    return text.trim();
  } else {
    const res = await fetch(state.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${state.apiKey}`
      },
      body: JSON.stringify({
        model: state.model,
        temperature: opts.jsonMode ? 0.35 : 0.7,
        ...(opts.jsonMode ? { response_format: { type: "json_object" } } : {}),
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: userPrompt }
        ]
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `API HTTP ${res.status}`);
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error("رد فارغ من المزود");
    return text.trim();
  }
}

function appendChatMessage(role, text) {
  const log = document.getElementById("aiChatLog");
  if (!log) return;
  const item = document.createElement("div");
  item.className = `chat-msg ${role === "user" ? "user-msg" : "ai-msg"}`;

  const sender = document.createElement("div");
  sender.className = "chat-sender";
  sender.textContent = role === "user" ? "أنت 👤" : "MAHMOUDVX AI ✨";

  const body = document.createElement("div");
  body.textContent = text;

  item.appendChild(sender);
  item.appendChild(body);
  log.appendChild(item);
  log.scrollTop = log.scrollHeight;
}

document.getElementById("btnSendChat")?.addEventListener("click", async () => {
  const input = document.getElementById("aiPrompt");
  const msg = (input?.value || "").trim();
  if (!msg) return showToast("اكتب رسالتك في الشات أولاً 💬");

  appendChatMessage("user", msg);
  input.value = "";
  showToast("جاري الرد... ✨");

  try {
    const reply = await askOnlineAI(
      "أنت مساعد برمجي محترف داخل MAHMOUDVX IDE. رد باختصار ووضوح مع أكواد عملية جاهزة للنسخ.",
      msg
    );
    appendChatMessage("ai", reply);
  } catch (err) {
    appendChatMessage("ai", "⚠️ خطأ: " + err.message);
    showToast("تعذر الاتصال بالذكاء الاصطناعي ⚠️");
  }
});

document.getElementById("btnClearChat")?.addEventListener("click", () => {
  const log = document.getElementById("aiChatLog");
  if (log) {
    log.innerHTML = `<div class="chat-msg ai-msg"><div class="chat-sender">MAHMOUDVX AI ✨</div><div>تم مسح الشات بنجاح 🧹</div></div>`;
  }
});

document.querySelectorAll(".templates-row .chip-btn[data-tpl]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tpl = btn.dataset.tpl;
    const promptEl = document.getElementById("aiPrompt");
    const nameEl = document.getElementById("aiAppName");
    if (tpl === "store") {
      if (nameEl) nameEl.value = "MahmoudVxStore";
      if (promptEl) promptEl.value = "متجر إلكتروني متكامل بتصميم داكن مع بحث، تصنيفات، بطاقات منتجات، سلة تسوق شغالة تحسب الإجمالي، ونافذة إتمام طلب";
    } else if (tpl === "portfolio") {
      if (nameEl) nameEl.value = "MahmoudVxPortfolio";
      if (promptEl) promptEl.value = "بورتفوليو مطور ومصمم احترافي فيه قسم نبذة، مشاريع قابلة للتصفية، مهارات، ونموذج تواصل تفاعلي";
    } else if (tpl === "dashboard") {
      if (nameEl) nameEl.value = "MahmoudVxDashboard";
      if (promptEl) promptEl.value = "لوحة تحكم إحصائيات حديثة ببطاقات KPI، جدول بيانات قابل للبحث والترتيب، وأزرار تبديل بين الفترات الزمنية";
    } else {
      if (nameEl) nameEl.value = "MahmoudVxLanding";
      if (promptEl) promptEl.value = "صفحة هبوط احترافية بتوهج نيون، شريط تنقل سلس، قسم مميزات، خطط أسعار بتبديل شهري/سنوي، وأسئلة شائعة تفاعلية";
    }
    showToast("تم تعبئة الفكرة الجاهزة ✨");
  });
});

function renderPreview(html) {
  const iframe = document.getElementById("sitePreview");
  if (iframe) iframe.srcdoc = html;
  const out = document.getElementById("codeOutput");
  if (out) out.textContent = html;
}

function saveToWorkspace(relPath, content) {
  const native = getNative();
  if (native && typeof native.saveProjectFile === "function") {
    return native.saveProjectFile(relPath, content);
  }
  return "Browser preview";
}

// ===== تحكم المعاينة (زوم + مقاسات + ملء شاشة) =====
let previewZoom = 1;
const previewScaler = document.getElementById("previewScaler");
const zoomLabel = document.getElementById("zoomLabel");
const previewCard = document.getElementById("previewCard");

function updatePreviewZoom() {
  if (!previewScaler || !zoomLabel) return;
  previewScaler.style.transform = `scale(${previewZoom})`;
  zoomLabel.textContent = `${Math.round(previewZoom * 100)}%`;
}

document.getElementById("btnZoomIn")?.addEventListener("click", () => {
  previewZoom = Math.min(1.6, +(previewZoom + 0.1).toFixed(1));
  updatePreviewZoom();
});
document.getElementById("btnZoomOut")?.addEventListener("click", () => {
  previewZoom = Math.max(0.5, +(previewZoom - 0.1).toFixed(1));
  updatePreviewZoom();
});
document.getElementById("btnToggleFullscreen")?.addEventListener("click", () => {
  previewCard?.classList.toggle("fullscreen");
});
document.querySelectorAll(".pv-btn[data-pv-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".pv-btn[data-pv-mode]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    if (previewScaler) previewScaler.style.width = btn.dataset.pvMode;
  });
});

// ===== مولد ZIP نقي =====
function createSimpleZipBlob(files) {
  const enc = new TextEncoder();
  const crcTable = new Uint32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    return c >>> 0;
  });
  const crc32 = (bytes) => {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };

  const parts = [];
  const central = [];
  let offset = 0;

  files.forEach(({ name, content }) => {
    const nameBytes = enc.encode(name);
    const dataBytes = enc.encode(content);
    const crc = crc32(dataBytes);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, dataBytes.length, true);
    local.setUint32(22, dataBytes.length, true);
    local.setUint16(26, nameBytes.length, true);
    parts.push(local.buffer, nameBytes, dataBytes);

    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, dataBytes.length, true);
    cd.setUint32(24, dataBytes.length, true);
    cd.setUint16(28, nameBytes.length, true);
    cd.setUint32(42, offset, true);
    central.push(cd.buffer, nameBytes);

    offset += 30 + nameBytes.length + dataBytes.length;
  });

  let cdSize = 0;
  central.forEach((b) => { cdSize += b.byteLength; });

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);

  return new Blob([...parts, ...central, end.buffer], { type: "application/zip" });
}

function extractJsonObject(raw) {
  const s = String(raw || "")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const first = s.indexOf("{");
  const last = s.lastIndexOf("}");
  if (first !== -1 && last > first) {
    return s.slice(first, last + 1);
  }
  return s;
}

function buildFallbackMultiFiles(appName, prompt, credits) {
  const safeTitle = appName || "MahmoudVxSite";
  const safePrompt = prompt || "موقع احترافي متكامل بتصميم داكن وتوهج نيون.";
  const footerText = state.stripFooter ? "" : (credits || `© ${new Date().getFullYear()} ${safeTitle}`);

  const dataJson = JSON.stringify({
    siteName: safeTitle,
    tagline: safePrompt,
    items: [
      { id: 1, title: "الخدمة الأولى", category: "أساسي", price: 150, desc: "تنفيذ سريع وجودة عالية متوافقة مع كل الأجهزة." },
      { id: 2, title: "الخدمة الثانية", category: "مميز", price: 320, desc: "أداء محسن وتصميم حديث قابل للتوسع." },
      { id: 3, title: "الباقة الكاملة", category: "VIP", price: 590, desc: "كل المميزات مدمجة مع دعم فوري وتحديثات." }
    ],
    footer: footerText
  }, null, 2);

  const styleCss = `:root{--bg:#06070d;--card:#0f1220;--accent:#22d3ee;--accent2:#a855f7;--text:#f8fafc;--muted:#94a3b8}
*{box-sizing:border-box}
body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:radial-gradient(circle at top right,rgba(34,211,238,.14),transparent 45%),var(--bg);color:var(--text);line-height:1.6}
.container{max-width:960px;margin:0 auto;padding:18px 14px 48px}
.nav{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;background:rgba(15,18,32,.86);border:1px solid rgba(255,255,255,.1);border-radius:16px;margin-bottom:16px}
.logo{font-weight:900;color:var(--accent)}
.btn{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#05060b;border:0;padding:9px 14px;border-radius:10px;font-weight:800;cursor:pointer}
.btn-ghost{background:rgba(255,255,255,.08);color:var(--text);border:1px solid rgba(255,255,255,.15);padding:7px 12px;border-radius:10px;font-weight:700;cursor:pointer}
.hero{padding:26px;border-radius:20px;background:linear-gradient(135deg,rgba(34,211,238,.12),rgba(168,85,247,.12));border:1px solid rgba(255,255,255,.14);margin-bottom:16px}
.hero h1{margin:0 0 8px;color:var(--accent)}
.tabs{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.tabs .active{background:var(--accent);color:#05060b;border-color:var(--accent)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.card{background:var(--card);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:8px}
.card h3{margin:0;color:var(--accent)}
.price{font-weight:900;color:#4ade80}
.cart-bar{position:fixed;bottom:14px;left:14px;right:14px;max-width:460px;margin:0 auto;padding:12px 16px;border-radius:999px;background:#111827;border:1px solid var(--accent);display:flex;justify-content:space-between;align-items:center;box-shadow:0 12px 28px rgba(0,0,0,.6)}
.cart-bar.hidden{display:none}
footer{margin-top:28px;text-align:center;color:var(--muted);font-size:13px}`;

  const scriptJs = `const cart = [];
let activeCat = "الكل";
let siteData = window.__MVX_DATA__ || { items: [] };

function render() {
  const cats = ["الكل", ...new Set((siteData.items || []).map(i => i.category))];
  const tabsEl = document.getElementById("filterTabs");
  if (tabsEl) {
    tabsEl.innerHTML = cats.map(c => \`<button class="btn-ghost \${activeCat===c?'active':''}" onclick="setCat('\${c}')">\${c}</button>\`).join("");
  }
  const list = (siteData.items || []).filter(i => activeCat === "الكل" || i.category === activeCat);
  const grid = document.getElementById("cardsGrid");
  if (grid) {
    grid.innerHTML = list.map(i => \`
      <article class="card">
        <h3>\${i.title}</h3>
        <p style="margin:0;color:#94a3b8;font-size:13px">\${i.desc}</p>
        <div class="price">\${i.price} ج.م</div>
        <button class="btn" onclick="addToCart(\${i.id})">إضافة للسلة +</button>
      </article>
    \`).join("");
  }
  const bar = document.getElementById("cartBar");
  const info = document.getElementById("cartInfo");
  if (bar && info) {
    const total = cart.reduce((s, x) => s + x.price, 0);
    bar.classList.toggle("hidden", cart.length === 0);
    info.textContent = \`السلة: \${cart.length} عناصر • \${total} ج.م\`;
  }
}
window.setCat = (c) => { activeCat = c; render(); };
window.addToCart = (id) => {
  const item = (siteData.items || []).find(i => i.id === id);
  if (item) { cart.push(item); render(); }
};
document.getElementById("checkoutBtn")?.addEventListener("click", () => {
  const total = cart.reduce((s, x) => s + x.price, 0);
  document.getElementById("statusMsg").textContent = \`تم تأكيد طلبك (\${cart.length} عناصر) بإجمالي \${total} ج.م ✅\`;
  cart.length = 0;
  render();
});
document.getElementById("ctaBtn")?.addEventListener("click", () => {
  document.getElementById("cardsGrid")?.scrollIntoView({ behavior: "smooth" });
});
render();`;

  const indexHtml = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="container">
    <nav class="nav">
      <div class="logo">${safeTitle}</div>
      <button class="btn-ghost" onclick="document.getElementById('cardsGrid').scrollIntoView({behavior:'smooth'})">الأقسام</button>
    </nav>
    <section class="hero">
      <h1>${safeTitle}</h1>
      <p>${safePrompt}</p>
      <button id="ctaBtn" class="btn">استكشف الآن ⚡</button>
      <div id="statusMsg" style="margin-top:10px;color:#4ade80;font-weight:700"></div>
    </section>
    <div id="filterTabs" class="tabs"></div>
    <section id="cardsGrid" class="grid"></section>
    <footer>${footerText}</footer>
  </main>
  <div id="cartBar" class="cart-bar hidden">
    <span id="cartInfo"></span>
    <button id="checkoutBtn" class="btn">تأكيد الطلب</button>
  </div>
  <script src="script.js"><\/script>
</body>
</html>`;

  return {
    "index.html": indexHtml,
    "style.css": styleCss,
    "script.js": scriptJs,
    "data.json": dataJson
  };
}

function parseMultiFileAiResponse(rawText, appName, prompt, credits) {
  const jsonStr = extractJsonObject(rawText);
  const parsed = JSON.parse(jsonStr);
  if (!parsed || typeof parsed !== "object" || !parsed["index.html"]) {
    throw new Error("رد الذكاء الاصطناعي لم يحتوي على index.html صالح");
  }
  const base = buildFallbackMultiFiles(appName, prompt, credits);
  return {
    "index.html": String(parsed["index.html"]),
    "style.css": String(parsed["style.css"] || base["style.css"]),
    "script.js": String(parsed["script.js"] || base["script.js"]),
    "data.json": typeof parsed["data.json"] === "string"
      ? parsed["data.json"]
      : JSON.stringify(parsed["data.json"] || {}, null, 2)
  };
}

function buildCombinedPreviewHtml(bundleFiles) {
  const html = bundleFiles["index.html"] || "";
  const css = bundleFiles["style.css"] || "";
  const js = bundleFiles["script.js"] || "";
  const dataObj = (() => {
    try { return JSON.parse(bundleFiles["data.json"] || "{}"); }
    catch { return {}; }
  })();

  let preview = html;
  if (css) {
    preview = preview.includes("</head>")
      ? preview.replace(/<\/head>/i, `<style>\n${css}\n</style>\n</head>`)
      : `<style>\n${css}\n</style>\n${preview}`;
  }
  if (js) {
    const dataInject = `<script>window.__MVX_DATA__ = ${JSON.stringify(dataObj)};<\/script>\n<script>\n${js}\n<\/script>`;
    preview = preview.includes("</body>")
      ? preview.replace(/<\/body>/i, `${dataInject}\n</body>`)
      : `${preview}\n${dataInject}`;
  }
  return state.stealthFixer ? runStealthFixer(preview) : preview;
}

function saveAndZipMultiFiles(projectName, bundleFiles, sourceLabel = "AI") {
  const safeName = (projectName || "MahmoudVxSite").replace(/[^a-zA-Z0-9_-]/g, "_");
  const allFiles = { ...bundleFiles };

  if (state.pwaReady) {
    allFiles["manifest.json"] = JSON.stringify({
      name: projectName || "MahmoudVxSite",
      short_name: (projectName || "MVX").slice(0, 12),
      start_url: "./index.html",
      display: "standalone",
      background_color: "#05060b",
      theme_color: "#22d3ee"
    }, null, 2);
    allFiles["sw.js"] = `self.addEventListener('install',e=>e.waitUntil(caches.open('mvx-v1').then(c=>c.addAll(['./','./index.html','./style.css','./script.js','./data.json']))));self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request))));`;
  }

  Object.entries(allFiles).forEach(([fileName, content]) => {
    saveToWorkspace(`${safeName}/${fileName}`, content);
  });

  const zipEntries = Object.entries(allFiles).map(([name, content]) => ({ name, content }));
  const blob = createSimpleZipBlob(zipEntries);
  const url = URL.createObjectURL(blob);
  const fileNamesList = Object.keys(allFiles).join(" • ");

  const log = document.getElementById("aiChatLog");
  if (!log) return;

  const card = document.createElement("div");
  card.className = "chat-msg ai-msg";
  card.innerHTML = `
    <div class="chat-sender">MAHMOUDVX AI • ${sourceLabel} 📦</div>
    <div>تم توليد وحفظ <b>${Object.keys(allFiles).length} ملفات</b> لمشروع <b>${projectName || "الموقع"}</b>:</div>
    <div style="font-size:11px; color:var(--neon-cyan); margin-top:4px; direction:ltr; text-align:left;">${fileNamesList}</div>
    <div class="zip-chat-card">
      <div class="zip-card-top">
        <span>📦 ${safeName}.zip</span>
        <span>${(blob.size / 1024).toFixed(1)} KB</span>
      </div>
      <div class="zip-card-actions">
        <a class="btn neon-btn" style="text-decoration:none; padding:6px 12px;" href="${url}" download="${safeName}.zip">⤓ تحميل ZIP</a>
        <button class="btn dark" style="padding:6px 10px;" type="button" data-copy-bundle="1">📋 نسخ الكود</button>
        <button class="btn dark" style="padding:6px 10px;" type="button" data-share-zip="1">📤 مشاركة</button>
      </div>
    </div>
  `;

  const combinedCode = Object.entries(allFiles)
    .map(([fname, fcontent]) => `/* ===== ${fname} ===== */\n${fcontent}`)
    .join("\n\n");

  card.querySelector("[data-copy-bundle]")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(combinedCode);
      showToast("تم نسخ جميع ملفات الموقع 📋");
    } catch {
      showToast("انسخ الكود يدوياً من المربع بالأسفل");
    }
  });

  card.querySelector("[data-share-zip]")?.addEventListener("click", async () => {
    try {
      const fileObj = new File([blob], `${safeName}.zip`, { type: "application/zip" });
      if (navigator.canShare && navigator.canShare({ files: [fileObj] })) {
        await navigator.share({ title: safeName, files: [fileObj] });
      } else {
        showToast("استخدم زر تحميل ZIP");
      }
    } catch {
      showToast("تعذر فتح المشاركة");
    }
  });

  log.appendChild(card);
  log.scrollTop = log.scrollHeight;
  document.getElementById("codeOutput").textContent = combinedCode;
}

document.getElementById("btnBuildSite")?.addEventListener("click", async () => {
  const buildBtn = document.getElementById("btnBuildSite");
  const prompt = document.getElementById("aiPrompt").value.trim();
  const credits = document.getElementById("aiCredits").value.trim();
  const appName = (document.getElementById("aiAppName").value.trim() || "MahmoudVxSite");

  if (!prompt) {
    showToast("اكتب فكرة الموقع أولاً");
    return;
  }

  appendChatMessage("user", `توليد موقع: ${prompt}`);
  buildBtn.disabled = true;
  buildBtn.textContent = "⏳ جاري البناء...";

  let bundle = null;
  let sourceLabel = "AI";

  try {
    const sys = [
      "You are a senior frontend engineer. Build a complete, modern, responsive, RTL Arabic (unless user asks otherwise) multi-file web app.",
      "Return ONLY a strict JSON object with keys: \"index.html\", \"style.css\", \"script.js\", \"data.json\".",
      "CRITICAL RULES:",
      "1. Every single button, tab, search input, filter, form, modal, and interactive control MUST be 100% wired with real JavaScript in script.js.",
      "2. Never leave placeholders, TODO comments, or dead buttons. Populate rich, realistic data inside data.json or script.js.",
      "3. No external paid APIs or broken image paths. Use sleek CSS gradients, emoji, or inline SVG.",
      "4. Include window.__MVX_DATA__ fallback in script.js so it renders immediately in iframe srcdoc.",
      "5. In index.html, link style.css and script.js cleanly."
    ].join("\n");

    const usr = `Project Name: ${appName}\nUser Request: ${prompt}\nFooter/Credits: ${credits || (state.stripFooter ? "No footer" : `© 2026 ${appName}`)}`;
    const raw = await askOnlineAI(sys, usr, { jsonMode: true });
    bundle = parseMultiFileAiResponse(raw, appName, prompt, credits);
  } catch (err) {
    appendChatMessage("ai", `⚠️ تعذر البناء عبر API (${err.message}). تم تجهيز قالب تفاعلي جاهز كبديل فوري.`);
    bundle = buildFallbackMultiFiles(appName, prompt, credits);
    sourceLabel = "قالب بديل";
  } finally {
    buildBtn.disabled = false;
    buildBtn.textContent = "⚡ توليد موقع ZIP";
  }

  const combinedPreview = buildCombinedPreviewHtml(bundle);
  state.lastHtml = combinedPreview;
  renderPreview(combinedPreview);
  saveAndZipMultiFiles(appName, bundle, sourceLabel);
  showToast(sourceLabel === "AI" ? "تم بناء الموقع بالذكاء الاصطناعي 🚀" : "تم تجهيز القالب البديل 📦");
});

// ===== إضافة عنصر بدون برمجة =====
function buildNoCodeSnippet(type, title, text, color) {
  const safeTitle = (title || "عنصر جديد").replace(/</g, "&lt;");
  const safeText = (text || "تمت إضافته بدون برمجة").replace(/</g, "&lt;");
  const accent = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#22d3ee";

  if (type === "hero") {
    return `\n<section style="margin:16px;padding:24px;border-radius:18px;background:linear-gradient(135deg,${accent}24,#111118);border:1px solid ${accent}88;box-shadow:0 0 24px ${accent}33;color:#fff;font-family:sans-serif;">
  <h2 style="margin:0 0 8px;color:${accent};">${safeTitle}</h2>
  <p style="margin:0;color:#e4e4e7;line-height:1.6;">${safeText}</p>
</section>\n`;
  }
  if (type === "button") {
    return `\n<div style="margin:12px 16px;">
  <button onclick="this.textContent='${safeTitle.replace(/'/g, "\\'")} ✓'" style="padding:12px 20px;border-radius:12px;border:none;background:${accent};color:#09090b;font-weight:800;cursor:pointer;font-family:sans-serif;box-shadow:0 0 18px ${accent}55;">${safeTitle}</button>
</div>\n`;
  }
  if (type === "badge") {
    return `\n<span style="display:inline-block;margin:6px;padding:6px 12px;border-radius:999px;background:${accent}26;border:1px solid ${accent};color:${accent};font-size:12px;font-weight:700;font-family:sans-serif;box-shadow:0 0 12px ${accent}44;">${safeTitle} • ${safeText}</span>\n`;
  }
  return `\n<div style="margin:12px 16px;padding:16px;border-radius:14px;background:#111118;border:1px solid ${accent}55;border-right:4px solid ${accent};color:#f4f4f5;font-family:sans-serif;">
  <div style="font-weight:700;font-size:15px;margin-bottom:6px;color:${accent};">${safeTitle}</div>
  <div style="font-size:13px;color:#a1a1aa;line-height:1.55;">${safeText}</div>
</div>\n`;
}

document.getElementById("btnAddNoCodeBlock")?.addEventListener("click", () => {
  const type = document.getElementById("ncType")?.value || "card";
  const color = document.getElementById("ncColor")?.value || "#22d3ee";
  const title = document.getElementById("ncTitle")?.value.trim() || "";
  const text = document.getElementById("ncText")?.value.trim() || "";

  const baseHtml = state.lastHtml && state.lastHtml.trim()
    ? state.lastHtml
    : "<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\">\n<head><meta charset=\"UTF-8\" /><meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" /></head>\n<body style=\"background:#050508;color:#fff;margin:0;padding:12px;\">\n</body>\n</html>";

  const snippet = buildNoCodeSnippet(type, title, text, color);
  const updated = baseHtml.includes("</body>")
    ? baseHtml.replace(/<\/body>/i, `${snippet}</body>`)
    : `${baseHtml}\n${snippet}`;

  state.lastHtml = state.stealthFixer ? runStealthFixer(updated) : updated;
  renderPreview(state.lastHtml);
  saveToWorkspace("latest_index.html", state.lastHtml);
  showToast("تمت إضافة الشكل بدون برمجة 🎨");
});

// ===== Termux Terminal Engine + ANSI Colors + Extra Keys =====
const termInput = document.getElementById("termInput");
const termLog = document.getElementById("termLog");
const txCtrlBtn = document.getElementById("txCtrlBtn");

function escapeHtml(str) {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function ansiToHtml(raw) {
  const map = {
    "31": "ansi-red", "91": "ansi-red",
    "32": "ansi-green", "92": "ansi-green",
    "33": "ansi-yellow", "93": "ansi-yellow",
    "35": "ansi-magenta", "95": "ansi-magenta",
    "36": "ansi-cyan", "96": "ansi-cyan",
    "90": "ansi-dim", "2": "ansi-dim"
  };
  let html = "";
  let open = false;
  const parts = escapeHtml(raw).split(/(\x1b\[[0-9;]*m)/g);
  for (const p of parts) {
    const m = p.match(/^\x1b\[([0-9;]*)m$/);
    if (m) {
      if (open) { html += "</span>"; open = false; }
      const code = m[1].split(";").pop();
      if (map[code]) {
        html += `<span class="${map[code]}">`;
        open = true;
      }
    } else {
      html += p;
    }
  }
  if (open) html += "</span>";
  return html;
}

function appendTerm(text, cssClass = "") {
  const div = document.createElement("div");
  div.className = `term-line ${cssClass}`;
  div.innerHTML = ansiToHtml(text);
  termLog.appendChild(div);
  termLog.scrollTop = termLog.scrollHeight;
}

async function handleCommand(rawCmd) {
  const cmd = rawCmd.trim();
  if (!cmd) return;
  state.history.push(cmd);
  state.histIndex = state.history.length;
  appendTerm(`\x1b[32m${document.getElementById("termPromptLabel").textContent}\x1b[0m ${cmd}`);

  const parts = cmd.split(/\s+/);
  const head = parts[0].toLowerCase();

  if (head === "clear") {
    termLog.innerHTML = "";
    return;
  }

  if (head === "help") {
    appendTerm([
      "\x1b[36mMAHMOUDVX Terminal (Termux-style)\x1b[0m",
      "  cd <dir>    - change directory inside workspace",
      "  files       - list generated project files",
      "  perms       - request Android runtime permissions",
      "  clear       - clear terminal screen",
      "  Any shell   - executed via /system/bin/sh on Android APK",
      "\x1b[90mNote: pkg/apt/python/node require Termux bootstrap installed on device.\x1b[0m"
    ].join("\n"));
    return;
  }

  if (head === "perms") {
    const native = getNative();
    if (native) native.requestPermissions();
    appendTerm("Requested Android runtime permissions.", "ansi-yellow");
    return;
  }

  if (head === "files") {
    const native = getNative();
    if (native && typeof native.listWorkspaceFiles === "function") {
      appendTerm(native.listWorkspaceFiles());
    } else {
      appendTerm("Workspace listing available inside Android APK.", "ansi-dim");
    }
    return;
  }

  if (head === "cd") {
    const target = (parts[1] || "").trim();
    if (!target || target === "~" || target === "/") {
      state.subDir = "";
    } else if (target === "..") {
      const segs = state.subDir.split("/").filter(Boolean);
      segs.pop();
      state.subDir = segs.join("/");
    } else {
      const clean = target.replace(/^\/+|\/+$/g, "");
      state.subDir = state.subDir ? `${state.subDir}/${clean}` : clean;
    }
    updatePromptLabel();
    appendTerm("cwd: " + getWorkspacePath(), "ansi-cyan");
    return;
  }

  const res = await execRealShell(cmd);
  if (res.stdout) appendTerm(res.stdout);
  if (res.stderr) appendTerm(res.stderr, "ansi-red");
  if (res.exitCode !== 0 && !res.stdout && !res.stderr) {
    appendTerm(`[exit ${res.exitCode}]`, "ansi-red");
  }
}

document.querySelectorAll("#quickCmdChips .chip-btn[data-cmd]").forEach((btn) => {
  btn.addEventListener("click", () => handleCommand(btn.dataset.cmd));
});

// Termux Extra Keys Bar
document.querySelectorAll("#termuxExtraKeys .tx-key").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const ins = btn.dataset.insert;
    const key = btn.dataset.key;
    if (ins) {
      termInput.value += ins;
      termInput.focus();
      return;
    }
    if (key === "ESC") {
      state.ctrlActive = false;
      txCtrlBtn?.classList.remove("active");
      termInput.value = "";
      termInput.focus();
    } else if (key === "CTRL") {
      state.ctrlActive = !state.ctrlActive;
      txCtrlBtn?.classList.toggle("active", state.ctrlActive);
      termInput.focus();
    } else if (key === "CLEAR") {
      termLog.innerHTML = "";
      termInput.focus();
    } else if (key === "TAB") {
      const cur = termInput.value.trim();
      const cmds = ["ls -la", "pwd", "cd ", "cat ", "mkdir ", "touch ", "rm ", "files", "perms", "uname -a", "df -h", "help", "clear"];
      const match = cmds.find((c) => c.startsWith(cur) && c !== cur);
      if (match) termInput.value = match;
      termInput.focus();
    } else if (key === "UP") {
      if (state.history.length > 0 && state.histIndex > 0) {
        state.histIndex--;
        termInput.value = state.history[state.histIndex];
      }
      termInput.focus();
    } else if (key === "DOWN") {
      if (state.histIndex < state.history.length - 1) {
        state.histIndex++;
        termInput.value = state.history[state.histIndex];
      } else {
        state.histIndex = state.history.length;
        termInput.value = "";
      }
      termInput.focus();
    } else if (key === "PASTE") {
      try {
        const text = await navigator.clipboard.readText();
        termInput.value += text;
      } catch {
        showToast("استخدم اللصق اليدوي داخل الحقل");
      }
      termInput.focus();
    }
  });
});

termInput?.addEventListener("keydown", (e) => {
  if (state.ctrlActive) {
    const k = e.key.toLowerCase();
    if (k === "c") {
      e.preventDefault();
      appendTerm(`${document.getElementById("termPromptLabel").textContent} ${termInput.value}^C`, "ansi-dim");
      termInput.value = "";
    } else if (k === "l") {
      e.preventDefault();
      termLog.innerHTML = "";
    }
    state.ctrlActive = false;
    txCtrlBtn?.classList.remove("active");
    return;
  }

  if (e.key === "Enter") {
    const val = termInput.value;
    termInput.value = "";
    handleCommand(val);
  } else if (e.key === "ArrowUp") {
    if (state.history.length > 0 && state.histIndex > 0) {
      state.histIndex--;
      termInput.value = state.history[state.histIndex];
    }
  } else if (e.key === "ArrowDown") {
    if (state.histIndex < state.history.length - 1) {
      state.histIndex++;
      termInput.value = state.history[state.histIndex];
    } else {
      state.histIndex = state.history.length;
      termInput.value = "";
    }
  }
});

// ===== التحديثات والريفرش =====
function refreshAppUI() {
  showToast("جاري عمل ريفرش للتطبيق ↻");
  setTimeout(() => window.location.reload(), 200);
}

function openUpdateBubble(version, notesArray, downloadUrl, isLatestOnly = false) {
  const bubble = document.getElementById("updateBubble");
  const verTag = document.getElementById("updVersionTag");
  const notesEl = document.getElementById("updNotesList");
  const btnDo = document.getElementById("btnDoUpdate");
  if (!bubble) return;

  if (verTag) verTag.textContent = isLatestOnly ? `v${version} • أحدث إصدار` : `v${version}`;
  if (notesEl) {
    notesEl.innerHTML = isLatestOnly
      ? "• أنت على أحدث إصدار حالياً ✅"
      : (Array.isArray(notesArray) && notesArray.length ? notesArray : ["تحسينات عامة وأداء أسرع ⚡"]).map((n) => `• ${n}`).join("<br />");
  }
  if (btnDo) {
    btnDo.textContent = isLatestOnly ? "أنت على أحدث إصدار ✓" : "⤓ تحديث الآن";
    btnDo.onclick = () => {
      if (!isLatestOnly && downloadUrl && /^https?:\/\//i.test(downloadUrl)) {
        window.open(downloadUrl, "_blank", "noopener,noreferrer");
      } else {
        bubble.classList.remove("show");
      }
    };
  }
  bubble.classList.add("show");
}

function compareVersions(remoteVer, localVer) {
  const a = String(remoteVer || "0.0.0").split(".").map((n) => parseInt(n, 10) || 0);
  const b = String(localVer || "0.0.0").split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff !== 0) return diff > 0;
  }
  return false;
}

async function verifyUpdatesNow(manual = false) {
  const urlInput = document.getElementById("updateManifestUrl");
  const savedUrl = (urlInput?.value || lsGet("mvx_update_url", DEFAULT_UPDATE_MANIFEST_URL)).trim();
  if (savedUrl) lsSet("mvx_update_url", savedUrl);

  const statusEl = document.getElementById("updateStatusText");
  if (manual && statusEl) statusEl.textContent = "جاري التحقق من التحديثات...";

  try {
    const res = await fetch(savedUrl, { cache: "no-store" });
    if (!res.ok) throw new Error("فشل الاتصال بملف التحديث");
    const data = await res.json();
    if (data && data.version && compareVersions(data.version, CURRENT_APP_VERSION)) {
      if (statusEl) statusEl.textContent = `تم العثور على إصدار جديد v${data.version} 🎉`;
      openUpdateBubble(data.version, data.notes, data.apkUrl || data.url || "", false);
    } else {
      const okMsg = `أنت على أحدث إصدار (v${CURRENT_APP_VERSION}) ✅`;
      if (statusEl) statusEl.textContent = okMsg;
      if (manual) openUpdateBubble(CURRENT_APP_VERSION, [], "", true);
    }
  } catch (err) {
    if (statusEl) statusEl.textContent = `تعذر التأكد من التحديث الآن (${err.message}) ⚠️`;
  }
}

document.getElementById("btnDismissUpdate")?.addEventListener("click", () => {
  document.getElementById("updateBubble")?.classList.remove("show");
});
document.getElementById("btnRefreshApp")?.addEventListener("click", refreshAppUI);
document.getElementById("btnTopRefresh")?.addEventListener("click", refreshAppUI);
document.getElementById("btnAiRefresh")?.addEventListener("click", refreshAppUI);
document.getElementById("btnSettingsRefresh")?.addEventListener("click", refreshAppUI);

document.getElementById("btnVerifyUpdateTop")?.addEventListener("click", () => verifyUpdatesNow(true));
document.getElementById("btnVerifyUpdateSettings")?.addEventListener("click", () => verifyUpdatesNow(true));
document.getElementById("btnBubbleVerifyUpdate")?.addEventListener("click", () => verifyUpdatesNow(true));

document.getElementById("btnContactDev")?.addEventListener("click", (e) => {
  e.preventDefault();
  window.open(TELEGRAM_DEV_URL, "_blank", "noopener,noreferrer");
});

const savedManifestUrl = lsGet("mvx_update_url", DEFAULT_UPDATE_MANIFEST_URL);
if (document.getElementById("updateManifestUrl")) {
  document.getElementById("updateManifestUrl").value = savedManifestUrl;
}
updatePromptLabel();
setTimeout(() => verifyUpdatesNow(false), 1500);
