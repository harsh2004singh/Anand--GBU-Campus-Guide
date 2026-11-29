// =====================================================
// 1. SETTINGS AND SMALL HELPERS
// =====================================================

// Backend address: "/chat" when served by FastAPI, or local FastAPI when the file is opened directly
const GBU_LOGO_URL = "https://hostels.gbu.ac.in/images/logo/GBU%20logo.png";

const FASTAPI_CHAT_URL = "http://127.0.0.1:8000/chat";

const $ = (id) => document.getElementById(id); // shortcut: $("send-btn")

function getGreeting(hour) {
  if (hour >= 5 && hour < 12) return "Good Morning";
  if (hour >= 12 && hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function updateGreeting() {
  $("hero-greeting").textContent = getGreeting(new Date().getHours());
}
updateGreeting();
setInterval(updateGreeting, 60000); // re-check every minute

function formatTimeNow() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

// Stops answers containing < > & from being treated as HTML
function escapeHtml(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, (char) => map[char]);
}

// Makes **bold** text and line breaks work in answers
function formatAnswerHtml(rawText) {
  return escapeHtml(rawText)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, "<br>");
}

// =====================================================
// 2. LIGHT / DARK THEME
// =====================================================

let currentTheme = "dark";

function setTheme(mode) {
  currentTheme = mode;

  const html = document.documentElement;
  html.classList.toggle("dark", mode === "dark");
  html.classList.toggle("light", mode === "light");

  // Move the sliding pill to the left (light) or right (dark)
  $("theme-pill-slider").style.transform = mode === "light" ? "translateX(0%)" : "translateX(100%)";

  document.querySelectorAll("[data-mode]").forEach((button) => {
    const isActive = button.dataset.mode === mode;
    button.classList.toggle("active", isActive);
  });
}
setTheme("dark");

// =====================================================
// 3. BACKGROUND ORB (canvas animation)
// =====================================================

const canvas = $("ai-orb-canvas");
const ctx = canvas.getContext("2d");
const dpr = Math.min(window.devicePixelRatio || 1, 2); // sharper on retina screens
let width = 0;
let height = 0;

// Current values and the values they are moving towards ("target...")
const orbState = {
  time: 0,
  currentX: 0, targetX: 0,           // follows the mouse
  currentY: 0, targetY: 0,
  energy: 1, targetEnergy: 1,        // animation speed
  hueShift: 0, targetHueShift: 0,    // colour shift
  thinkingBoost: 0, targetThinkingBoost: 0, // 0 = idle, 1 = waiting for an answer
};

// Move a value a little closer to its target (gives smooth movement)
const ease = (current, target, speed) => current + (target - current) * speed;

// Pick a value depending on the theme
const pick = (light, dark) => (currentTheme === "light" ? light : dark);

function resizeCanvas() {
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// One mouse listener: moves the orb AND the shiny spot on the hovered glass card
window.addEventListener("mousemove", (e) => {
  orbState.targetX = ((e.clientX / width) * 2 - 1) * 28;
  orbState.targetY = ((e.clientY / height) * 2 - 1) * 22;

  const card = e.target.closest(".liquid-glass");
  if (card) {
    const rect = card.getBoundingClientRect();
    card.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
    card.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
  }
});

function makeGradient(type, coords, stops) {
  const gradient = type === "radial" ? ctx.createRadialGradient(...coords) : ctx.createLinearGradient(...coords);
  stops.forEach(([position, color]) => gradient.addColorStop(position, color));
  return gradient;
}

// Draws one wobbly, blurry circle ("ribbon") of the orb
function drawRibbon(cx, cy, radius, points, amplitude, frequency, phase, fillStyle, blur) {
  ctx.save();
  ctx.filter = `blur(${blur}px)`;
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * Math.PI * 2;
    const wave1 = Math.sin(angle * frequency + phase) * amplitude;
    const wave2 = Math.cos(angle * (frequency + 1) - phase * 1.3) * (amplitude * 0.65);
    const r = radius + wave1 + wave2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

function renderOrb() {
  const o = orbState;

  // 1) Update the animation values
  o.time += 0.014 * o.energy;
  o.currentX = ease(o.currentX, o.targetX, 0.06);
  o.currentY = ease(o.currentY, o.targetY, 0.06);
  o.energy = ease(o.energy, o.targetEnergy, 0.06);
  o.hueShift = ease(o.hueShift, o.targetHueShift, 0.06);
  o.thinkingBoost = ease(o.thinkingBoost, o.targetThinkingBoost, 0.08);

  ctx.clearRect(0, 0, width, height);

  // 2) Work out position, size and colour shift
  const t = o.time;
  const boost = o.thinkingBoost;
  const cx = width * 0.5 + o.currentX + Math.cos(t * 2.2) * (14 * boost);
  const cy = height * 0.44 + o.currentY + Math.sin(t * 2.2) * (12 * boost);
  const pulse = 1 + Math.sin(t * 3.2) * (0.045 * boost);
  const r = Math.max(150, Math.min(Math.min(width, height) * 0.34, 290)) * pulse;
  const h = o.hueShift + Math.sin(t * 1.8) * (18 * boost);

  ctx.save();
  ctx.globalCompositeOperation = pick("source-over", "screen");

  // 3) Four coloured layers: sapphire, cyan, violet, pearl
  drawRibbon(cx, cy, r * 1.06, 90, 14 * o.energy, 3, t * 0.8,
    makeGradient("radial", [cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r * 1.38], [
      [0, `hsla(${215 + h}, 95%, ${pick(58, 62)}%, ${pick(0.34, 0.42)})`],
      [0.55, `hsla(${235 + h}, 85%, ${pick(55, 48)}%, ${pick(0.18, 0.22)})`],
      [1, "rgba(10, 15, 35, 0)"],
    ]), 18);

  drawRibbon(cx + Math.cos(t * 0.7) * 10, cy + Math.sin(t * 0.6) * 10, r * 0.94, 100, 16 * o.energy, 4, -t * 1.1,
    makeGradient("linear", [cx - r, cy - r, cx + r, cy + r], [
      [0, `hsla(${192 + h}, 95%, ${pick(54, 68)}%, ${pick(0.36, 0.46)})`],
      [0.5, `hsla(${225 + h}, 88%, ${pick(58, 62)}%, ${pick(0.22, 0.28)})`],
      [1, `hsla(${275 + h}, 85%, ${pick(60, 65)}%, ${pick(0.28, 0.38)})`],
    ]), 10);

  drawRibbon(cx - Math.sin(t * 0.9) * 8, cy + Math.cos(t * 0.8) * 8, r * 0.86, 90, 13 * o.energy, 5, t * 1.35,
    makeGradient("radial", [cx + r * 0.28, cy + r * 0.22, r * 0.05, cx, cy, r * 0.98], [
      [0, `hsla(${272 + h}, 90%, ${pick(62, 72)}%, ${pick(0.36, 0.5)})`],
      [0.5, `hsla(${245 + h}, 82%, 56%, ${pick(0.16, 0.24)})`],
      [1, "rgba(0, 0, 0, 0)"],
    ]), 8);

  drawRibbon(cx, cy, r * 0.8, 80, 7 * o.energy, 3, t * 0.5,
    makeGradient("radial", [cx - r * 0.22, cy - r * 0.28, r * 0.02, cx, cy, r * 0.82], [
      [0, pick("rgba(255, 255, 255, 0.85)", "rgba(255, 255, 255, 0.52)")],
      [0.32, `hsla(${198 + h}, 100%, ${pick(72, 82)}%, 0.26)`],
      [0.75, `hsla(${255 + h}, 85%, 65%, 0.08)`],
      [1, "rgba(255, 255, 255, 0)"],
    ]), 4);

  // 4) Thin outline circle
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.88, 0, Math.PI * 2);
  ctx.strokeStyle = makeGradient("linear", [cx - r, cy - r, cx + r, cy + r], [
    [0, pick("rgba(255, 255, 255, 0.7)", "rgba(255, 255, 255, 0.26)")],
    [0.35, `rgba(56, 189, 248, ${0.14 + boost * 0.25})`],
    [0.7, `rgba(168, 85, 247, ${0.08 + boost * 0.2})`],
    [1, pick("rgba(255, 255, 255, 0.45)", "rgba(255, 255, 255, 0.16)")],
  ]);
  ctx.lineWidth = 1.35 + boost * 1.1;
  ctx.stroke();

  // 5) Two spinning arcs, only visible while waiting for an answer
  if (boost > 0.02) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 2.4);

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.96, 0, Math.PI * 1.15);
    ctx.strokeStyle = `hsla(${195 + h}, 95%, ${pick(52, 68)}%, ${0.42 * boost})`;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.stroke();

    ctx.rotate(Math.PI);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.03, 0, Math.PI * 0.85);
    ctx.strokeStyle = `hsla(${270 + h}, 90%, ${pick(58, 72)}%, ${0.34 * boost})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  requestAnimationFrame(renderOrb);
}
window.addEventListener("load", renderOrb);

// Speeds the orb and the small ring up while waiting for the backend
function setThinking(isThinking, hue = 0) {
  orbState.targetEnergy = isThinking ? 2.8 : 1.0;
  orbState.targetThinkingBoost = isThinking ? 1.0 : 0;
  if (isThinking) orbState.targetHueShift = hue;
  $("dock-orb-ring").style.animationDuration = isThinking ? "1.2s" : "6s";
}

// =====================================================
// 4. ICONS AND HOME TILES
// =====================================================

// Every icon is just a drawing path + a colour. Add a new icon here once.
const ICONS = {
  about:       { color: "ic-sky",       path: "M3 21h18M4 18h16M6 18V9m4 9V9m4 9V9m4 9V9M3 9l9-6 9 6" },
  timetable:   { color: "ic-indigo", path: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" },
  results:     { color: "ic-emerald", path: "M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" },
  fees:        { color: "ic-amber",   path: "M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" },
  scholarship: { color: "ic-purple",  path: "M16.5 18.75h-9m9 0a3 3 0 013 3h-15a3 3 0 013-3m9 0v-3.375c0-.621-.503-1.125-1.125-1.125h-.871M7.5 18.75v-3.375c0-.621.504-1.125 1.125-1.125h.872m5.007 0H9.497m5.007 0a7.454 7.454 0 01-.982-3.172M9.497 14.25a7.454 7.454 0 00.981-3.172M5.25 4.236c-.982.143-1.954.317-2.916.52A6.003 6.003 0 007.73 9.728M5.25 4.236V4.5c0 2.108.966 3.99 2.48 5.228M5.25 4.236V2.721C7.456 2.41 9.71 2.25 12 2.25c2.291 0 4.545.16 6.75.47v1.516M7.73 9.728a6.726 6.726 0 002.748 1.35m8.272-6.842V4.5c0 2.108-.966 3.99-2.48 5.228m2.48-5.492a46.32 46.32 0 012.916.52 6.003 6.003 0 01-5.395 4.972m0 0a6.726 6.726 0 01-2.749 1.35m0 0a6.772 6.772 0 01-3.044 0" },
  admitcard:   { color: "ic-cyan",     path: "M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z" },
  sparkles:    { color: "ic-sky",       path: "M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" },
  warning:     { color: "ic-rose",     path: "M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" },
};

function svgIcon(name, colorClass = "") {
  return `<svg class="${colorClass}" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" d="${ICONS[name].path}" /></svg>`;
}

// The 6 home tiles. The key (about, fees...) is also the icon name.
//   label    = text on the tile
//   title    = heading of the answer card
//   prompt   = the question sent to the backend
//   hue      = colour the orb shifts to while waiting
const TILES = {
  about: {
    label: "About GBU",
    title: "About Gautam Buddha University",
    hue: -10,
    prompt: "Tell me about Gautam Buddha University (GBU), its schools, campus size, and facilities.",
  },
  timetable: {
    label: "Timetable",
    title: "Academic Timetable",
    hue: 22,
    prompt: "What is the academic timetable and class schedule structure at GBU?",
  },
  results: {
    label: "Results",
    title: "Examination Results",
    hue: 45,
    prompt: "How can students check semester examination results and CGPA at GBU?",
  },
  fees: {
    label: "Fees",
    title: "Academic & Hostel Fees",
    hue: -25,
    prompt: "Provide details about GBU semester fees, hostel fees, and online fee payment.",
  },
  scholarship: {
    label: "About Scholarship",
    title: "About Scholarship",
    hue: 35,
    prompt: "What scholarships are available for GBU students, including UP Scholarship and merit schemes?",
  },
  admitcard: {
    label: "Admit Card",
    title: "Exam Admit Card",
    hue: 12,
    prompt: "How do I download the GBU end-semester exam admit card and what are the requirements?",
  },
};

// Build the tile buttons from the TILES list
$("tile-grid").innerHTML = Object.entries(TILES)
  .map(([key, tile]) => `
    <button onclick="openAction('${key}')" class="liquid-glass liquid-glass-interactive tile">
      <div class="specular-glint"></div>
      <div class="layer"><div class="icon-well ${ICONS[key].color}">${svgIcon(key)}</div></div>
      <div class="layer tile-label">${tile.label}</div>
    </button>`)
  .join("");

// =====================================================
// 5. CHAT
// =====================================================

const chatBox = $("chat-blocks-container");

// Switch from the home screen to the chat screen (only happens once)
function showChatView() {
  $("home-view").classList.add("view-hidden");
  $("response-view").classList.remove("view-hidden");
  document.body.classList.add("chat-mode"); // layout changes are in the CSS (section 5)
}

function scrollChatToBottom() {
  const scroll = () => (chatBox.scrollTop = chatBox.scrollHeight);
  requestAnimationFrame(() => {
    scroll();
    setTimeout(scroll, 60); // once more after the new block has been laid out
  });
}

// Adds one block (a question bubble or an answer card) to the chat
function appendBlock(className, html) {
  const block = document.createElement("div");
  block.className = className;
  block.innerHTML = html;
  chatBox.appendChild(block);
  scrollChatToBottom();
}

function appendQuestion(text) {
  appendBlock("chat-block-enter chat-q-row", `
    <div class="liquid-glass bubble">
      <span class="bubble-text">${escapeHtml(text)}</span>
      <span class="bubble-time">${formatTimeNow()}</span>
    </div>`);
}

function appendAnswer({ title, question, answer, icon }) {
  // Errors show the GBU logo instead of a warning icon
  const iconHtml = icon === "warning"
    ? `<img src="${GBU_LOGO_URL}" alt="GBU logo" class="logo-badge" />`
    : svgIcon(icon, ICONS[icon].color);

  appendBlock("chat-block-enter liquid-glass answer", `
    <div class="specular-glint"></div>
    <div class="answer-head">
      <div class="answer-title-row">
        <div class="icon-well">${iconHtml}</div>
        <div>
          <h2 class="answer-title">${escapeHtml(title)}</h2>
          <p class="answer-question">${escapeHtml(question)}</p>
        </div>
      </div>
      <span class="answer-time">${formatTimeNow()}</span>
    </div>
    <div class="answer-body">
      <div class="answer-box">${formatAnswerHtml(answer)}</div>
    </div>`);
}

// Sends the question to FastAPI. Returns { answer, isError }.
async function askBackend(question) {
  try {
    const response = await fetch(FASTAPI_CHAT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = await response.json();
    if (!data || typeof data.answer !== "string") throw new Error("Invalid JSON format from backend");

    return { answer: data.answer, isError: false };
  } catch (err) {
    const message =
      err.name === "TypeError"
        ? "Backend is not running or CORS is not enabled. Please start FastAPI on http://127.0.0.1:8000 with CORSMiddleware enabled."
        : `API error: ${err.message}`;
    return { answer: message, isError: true };
  }
}

// The main flow: show question -> wait for backend -> show answer
async function askCampusAI({ prompt, question, icon = "sparkles", title = "GBU Campus Guide", hue = 28 }) {
  if (!document.body.classList.contains("chat-mode")) showChatView();

  const sendBtn = $("send-btn");
  sendBtn.disabled = true;
  appendQuestion(prompt);
  setThinking(true, hue);

  const { answer, isError } = await askBackend(question);

  sendBtn.disabled = false;
  setThinking(false);
  appendAnswer({ title, question: prompt, answer, icon: isError ? "warning" : icon });
}

// A home tile was clicked
function openAction(key) {
  const tile = TILES[key];
  askCampusAI({ prompt: tile.title, question: tile.prompt, icon: key, title: tile.title, hue: tile.hue });
}

// The search bar was submitted
function handleSearchSubmit(e) {
  e.preventDefault();
  const input = $("campus-input");
  const query = input.value.trim();
  if (!query) return;
  input.value = "";
  askCampusAI({ prompt: query, question: query });
}
