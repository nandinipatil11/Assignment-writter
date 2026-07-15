/* ============ constants ============ */
const SUBJECTS = ["Literature", "History", "Mathematics", "Biology", "Economics", "Philosophy", "Chemistry"];
const STYLES = ["Cursive", "Print", "Calligraphy", "Cursive-print blend"];

const SEED_WRITERS = [
  { id: "w1", name: "Maren Ostby", bio: "Former paralegal with fast, tidy cursive. I take real notes, not tracing — every page looks lived-in.", languages: ["English"], subjects: ["Literature", "History", "Philosophy"], style: "Cursive", pricePerPage: 4.5, turnaround: "2 days", rating: 4.9, reviews: 132, availability: "Available", samples: ["w1-a", "w1-b", "w1-c"], uploadedSamples: [] },
  { id: "w2", name: "Théo Lavigne", bio: "Architecture student. Precise, blocky print — good for STEM subjects with diagrams and equations.", languages: ["English", "French"], subjects: ["Mathematics", "Chemistry", "Biology"], style: "Print", pricePerPage: 5.25, turnaround: "1 day", rating: 4.8, reviews: 89, availability: "Available", samples: ["w2-a", "w2-b"], uploadedSamples: [] },
  { id: "w3", name: "Priya Nair", bio: "Trained in calligraphy since I was twelve. Slower turnaround, but every page could hang on a wall.", languages: ["English", "Hindi"], subjects: ["Literature", "Philosophy"], style: "Calligraphy", pricePerPage: 7, turnaround: "4 days", rating: 5.0, reviews: 54, availability: "Booked until next week", samples: ["w3-a", "w3-b", "w3-c", "w3-d"], uploadedSamples: [] },
  { id: "w4", name: "Jonas Berg", bio: "Quick, casual cursive-print blend. High volume, reliable, no drama.", languages: ["English", "Swedish"], subjects: ["Economics", "History", "Mathematics"], style: "Cursive-print blend", pricePerPage: 3.75, turnaround: "1 day", rating: 4.6, reviews: 201, availability: "Available", samples: ["w4-a", "w4-b"], uploadedSamples: [] },
  { id: "w5", name: "Ana Belén Ruiz", bio: "Neat rounded print, very readable — popular for biology and chemistry lab writeups.", languages: ["English", "Spanish"], subjects: ["Biology", "Chemistry"], style: "Print", pricePerPage: 4.0, turnaround: "2 days", rating: 4.7, reviews: 76, availability: "Available", samples: ["w5-a", "w5-b", "w5-c"], uploadedSamples: [] },
];

const STATUS_STEPS = ["requested", "accepted", "in_progress", "delivered", "approved"];
const STATUS_LABEL = {
  requested: "Requested", accepted: "Accepted", in_progress: "In progress",
  delivered: "Delivered — awaiting approval", approved: "Approved & paid", declined: "Declined",
};

/* ============ state ============ */
const state = {
  writers: JSON.parse(JSON.stringify(SEED_WRITERS)),
  orders: [],
  role: "client",
  clientName: "Guest client",
  myWriterId: null,
  view: "browse",
  selectedWriterId: null,
  orderDraft: emptyOrderDraft(),
  search: "",
  subjectFilter: "All",
  styleFilter: "All",
  openOrderId: null,
  // transient signup form state
  signup: { name: "", bio: "", languages: "English", subjects: [], style: STYLES[0], pricePerPage: "4.00", turnaround: "2 days", uploadedSamples: [] },
  showOtherInput: false,
  otherSubject: "",
  chat: {
    open: false,
    messages: [
      { from: "bot", text: "Hi! I'm the Assignment Writer help bot. Ask me about pricing, becoming a writer, handwriting samples, escrow payments, or finding a writer for a subject." },
    ],
  },
  // auth (loaded from localStorage — the actual login/signup UI lives on login.html)
  currentUser: null, // { name, email, role }
  accounts: [],       // { name, email, password, role }
};

function emptyOrderDraft() {
  return { subject: SUBJECTS[0], pages: 3, deadline: "", style: STYLES[0], budget: "", instructions: "" };
}

/* ============ handwriting swatch generator ============ */
function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
function hashSeed(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h || 1;
}
function handwritingSVG(seed, width = 220, height = 96, lines = 3) {
  const rand = seededRand(hashSeed(seed));
  const lineGap = height / (lines + 1);
  let paths = "";
  for (let i = 0; i < lines; i++) {
    const y = lineGap * (i + 1);
    const slant = (rand() - 0.5) * 6;
    let d = `M 8 ${y + slant}`;
    const segs = 7 + Math.floor(rand() * 3);
    let x = 8;
    const segW = (width - 16) / segs;
    for (let j = 0; j < segs; j++) {
      x += segW;
      const jitterY = y + slant + (rand() - 0.5) * 14 - rand() * 6;
      const loop = rand() > 0.7 ? (rand() - 0.5) * 10 : 0;
      d += ` Q ${x - segW / 2} ${jitterY - 8 - loop} ${x} ${jitterY}`;
    }
    paths += `<path d="${d}" fill="none" stroke="#334155" stroke-width="${i % 2 === 0 ? 2 : 1.6}" stroke-linecap="round" opacity="0.75"/>`;
  }
  return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">${paths}</svg>`;
}
const ruledBg = `<div class="ruled-bg"></div>`;

/* ============ helpers ============ */
function esc(str) {
  return String(str ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function getWriter(id) { return state.writers.find(w => w.id === id); }
function subjectOptions() {
  const set = new Set(SUBJECTS);
  state.writers.forEach(w => w.subjects.forEach(s => set.add(s)));
  return Array.from(set);
}
function myOrdersAsClient() { return state.orders.filter(o => o.clientName === state.clientName); }
function myOrdersAsWriter() { return state.orders.filter(o => o.writerId === state.myWriterId); }
function computeEarnings() {
  const w = getWriter(state.myWriterId);
  const rate = w ? w.pricePerPage : 0;
  const list = myOrdersAsWriter();
  const earnings = list.filter(o => o.status === "approved").reduce((s, o) => s + (parseFloat(o.budget) || o.pages * rate), 0);
  const pending = list.filter(o => ["accepted", "in_progress", "delivered"].includes(o.status)).reduce((s, o) => s + (parseFloat(o.budget) || o.pages * rate), 0);
  return { earnings, pending };
}

/* ============ render ============ */
function render() {
  const app = document.getElementById("app");
  app.innerHTML = renderHeader() + `<main>${renderView()}</main>` + renderChatWidget();
  attachEvents();
  const cm = document.getElementById("chatMessages");
  if (cm) cm.scrollTop = cm.scrollHeight;
}

function renderHeader() {
  const myWriter = getWriter(state.myWriterId);
  const clientNav = `
     <button data-nav="browse" class="${state.role === "client" && state.view === "browse" ? "active" : ""}">Browse writers</button>
     <button data-nav="orders" class="${state.view === "orders" ? "active" : ""}">My orders</button>`;
  const writerTargetView = myWriter ? "writerDashboard" : "writerSignup";
  const writerNav = `
     <button data-nav="${writerTargetView}" class="${["writerDashboard", "writerSignup"].includes(state.view) ? "active" : ""}">${myWriter ? "My dashboard" : "Create profile"}</button>`;

  return `
  <header class="top">
    <div class="top-inner">
      <div class="brand-wrap">
        <div class="brand-icon">✎</div>
        <span class="brand">Assignment Writer</span>
      </div>
      <div class="role-switch">
        <button data-role="client" class="${state.role === "client" ? "active" : ""}">Hire a writer</button>
        <button data-role="writer" class="${state.role === "writer" ? "active" : ""}">Write &amp; earn</button>
      </div>
      <div class="user-chip">
        <div class="user-chip-avatar">${esc(state.currentUser.name[0] || "?")}</div>
        <div>
          <div class="user-chip-name">${esc(state.currentUser.name)}</div>
          <div class="user-chip-role">${state.currentUser.role === "writer" ? "Writer account" : "Client account"}</div>
        </div>
        <button class="logout-btn" id="logoutBtn">Log out</button>
      </div>
    </div>
    <div class="subnav-row">
      <div class="subnav-inner">
        <nav class="tabs">${state.role === "client" ? clientNav : writerNav}</nav>
      </div>
    </div>
  </header>`;
}

function renderView() {
  switch (state.view) {
    case "browse": return renderBrowse();
    case "profile": return renderProfile();
    case "newOrder": return renderNewOrder();
    case "orders": return renderOrders(myOrdersAsClient(), "client", state.clientName);
    case "writerSignup": return renderWriterSignup();
    case "writerDashboard": return renderWriterDashboard();
    default: return "";
  }
}

/* ---------- browse ---------- */
function renderBrowse() {
  const q = state.search.trim().toLowerCase();
  const list = state.writers.filter(w => {
    const matchesSearch = !q || w.name.toLowerCase().includes(q) || w.subjects.some(s => s.toLowerCase().includes(q));
    const matchesSubject = state.subjectFilter === "All" || w.subjects.includes(state.subjectFilter);
    const matchesStyle = state.styleFilter === "All" || w.style === state.styleFilter;
    return matchesSearch && matchesSubject && matchesStyle;
  });

  const cards = list.map(w => `
    <button class="writer-card" data-open-profile="${w.id}">
      <div class="swatch-wrap">${ruledBg}${handwritingSVG(w.id, 260, 96, 3)}</div>
      <div class="writer-body">
        <div class="writer-top">
          <div>
            <div class="writer-name">${esc(w.name)}</div>
            <div class="writer-style">${esc(w.style)}</div>
          </div>
          <div class="rating">★ ${w.rating > 0 ? w.rating.toFixed(1) : "New"}</div>
        </div>
        <div class="writer-bio">${esc(w.bio)}</div>
        <div class="tag-row">${w.subjects.slice(0, 3).map(s => `<span class="tag">${esc(s)}</span>`).join("")}</div>
        <div class="meta-row">
          <span>$${w.pricePerPage.toFixed(2)}/page</span>
          <span>⏱ ${esc(w.turnaround)}</span>
        </div>
      </div>
    </button>`).join("");

  const available = state.writers.filter(w => w.availability === "Available").length;
  const cheapest = Math.min(...state.writers.map(w => w.pricePerPage)).toFixed(2);

  return `
    <div class="hero">
      <div class="hero-text">
        <div class="hero-kicker">For clients</div>
        <h1 class="hero-title">Hire a real handwriting expert for your next assignment</h1>
        <p class="hero-sub">Browse verified writers, compare handwriting samples, and pay only when you approve the finished pages.</p>
        <div class="hero-stats">
          <div class="hero-stat"><b>${state.writers.length}</b><span>Writers on the marketplace</span></div>
          <div class="hero-stat"><b>${available}</b><span>Available right now</span></div>
          <div class="hero-stat"><b>$${cheapest}</b><span>Starting per page</span></div>
        </div>
      </div>
      <div class="hero-visual">${ruledBg}${handwritingSVG("hero-client", 260, 190, 6)}</div>
    </div>
    <h1 class="page-title">Find a writer</h1>
    <p class="page-sub">Browse handwriting samples before you hire — every profile has real demo pages.</p>
    <div class="filters">
      <div class="search-box">🔍<input id="searchInput" value="${esc(state.search)}" placeholder="Search by name or subject" /></div>
      <select id="subjectFilterSelect" class="filter-select">
        <option ${state.subjectFilter === "All" ? "selected" : ""}>All</option>
        ${subjectOptions().map(s => `<option ${state.subjectFilter === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
      </select>
      <select id="styleFilterSelect" class="filter-select">
        <option ${state.styleFilter === "All" ? "selected" : ""}>All</option>
        ${STYLES.map(s => `<option ${state.styleFilter === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
      </select>
    </div>
    <div class="grid">${cards || `<div class="empty-body" style="grid-column:1/-1;text-align:center;padding:40px 0;">No writers match those filters.</div>`}</div>
  `;
}

/* ---------- profile ---------- */
function renderProfile() {
  const w = getWriter(state.selectedWriterId);
  if (!w) return `<div class="empty-body">Writer not found.</div>`;
  const samples = w.samples.map((s, i) => `
    <div class="sample-card">${ruledBg}${handwritingSVG(s, 220, 160, 5)}<span class="sample-label">sample ${i + 1}</span></div>`).join("");
  const uploaded = (w.uploadedSamples || []).map(src => `<div class="sample-card"><img src="${src}" alt="handwriting sample"/></div>`).join("");

  return `
    <button class="btn-ghost" data-nav="browse">← Back to writers</button>
    <div class="card" style="margin-top:14px;">
      <div class="profile-head">
        <div>
          <h1 class="page-title" style="margin:0;">${esc(w.name)}</h1>
          <div class="profile-meta">
            <span>★ ${w.rating > 0 ? `${w.rating.toFixed(1)} (${w.reviews})` : "No reviews yet"}</span>
            <span>${esc(w.languages.join(", "))}</span>
            <span class="pill ${w.availability === "Available" ? "available" : "booked"}">${esc(w.availability)}</span>
          </div>
        </div>
        <button class="btn btn-primary" data-request-writer="${w.id}">Request this writer →</button>
      </div>
      <p style="font-size:.875rem;color:#475569;margin-top:14px;">${esc(w.bio)}</p>
      <div class="stats-row">
        <div class="stat-box"><div class="stat-label">Style</div><div class="stat-value">${esc(w.style)}</div></div>
        <div class="stat-box"><div class="stat-label">Price</div><div class="stat-value">$${w.pricePerPage.toFixed(2)} / page</div></div>
        <div class="stat-box"><div class="stat-label">Turnaround</div><div class="stat-value">${esc(w.turnaround)}</div></div>
      </div>
      <div class="tag-row">${w.subjects.map(s => `<span class="tag">${esc(s)}</span>`).join("")}</div>
    </div>
    <h2 class="page-title" style="font-size:1.15rem;margin-top:28px;">Handwriting demos</h2>
    <div class="samples-grid">${samples}${uploaded}</div>
  `;
}

/* ---------- new order ---------- */
function renderNewOrder() {
  const w = getWriter(state.selectedWriterId);
  if (!w) return `<div class="empty-body">Writer not found.</div>`;
  const d = state.orderDraft;
  const est = (d.pages * w.pricePerPage).toFixed(2);
  return `
    <div class="form-wrap">
      <button class="btn-ghost" data-nav="profile">← Back to profile</button>
      <div class="card" style="margin-top:14px;">
        <h1 class="page-title" style="font-size:1.3rem;margin:0 0 4px;">Request ${esc(w.name)}</h1>
        <p class="page-sub">Fill in the brief. Payment is held in escrow until you approve the delivered pages.</p>

        <label class="field">Your name<input class="input" id="orderClientName" value="${esc(state.clientName)}" /></label>
        <label class="field">Subject
          <select class="input" id="orderSubject">${SUBJECTS.map(s => `<option ${d.subject === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
        </label>
        <div class="two-col">
          <label class="field">Pages<input class="input" type="number" min="1" id="orderPages" value="${d.pages}" /></label>
          <label class="field">Deadline<input class="input" type="date" id="orderDeadline" value="${esc(d.deadline)}" /></label>
        </div>
        <label class="field">Handwriting style
          <select class="input" id="orderStyle">${STYLES.map(s => `<option ${d.style === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
        </label>
        <label class="field">Budget (optional — leave blank to use per-page rate)
          <input class="input" id="orderBudget" value="${esc(d.budget)}" placeholder="Est. $${est}" />
        </label>
        <label class="field">Instructions / reference material
          <textarea class="input" id="orderInstructions" placeholder="Topic, formatting notes, anything the writer should know">${esc(d.instructions)}</textarea>
        </label>

        <div class="form-footer">
          <div style="font-size:.875rem;color:#64748b;">Estimated total: <strong style="color:#1e293b;">$${d.budget || est}</strong></div>
          <button class="btn btn-primary" id="submitOrderBtn">Send request</button>
        </div>
      </div>
    </div>
  `;
}

/* ---------- orders ---------- */
function renderOrders(orders, perspective, userLabel) {
  if (orders.length === 0) {
    return renderEmpty("✉", "No orders yet", "Requests you send to writers will show up here.");
  }
  const items = orders.map(o => {
    const open = state.openOrderId === o.id;
    return `
      <div class="order-card">
        <button class="order-head" data-toggle-order="${o.id}">
          <div>
            <div class="order-title">${esc(o.subject)} — ${o.pages} pages</div>
            <div class="order-sub">${perspective === "client" ? `Writer: ${esc(o.writerName)}` : `Client: ${esc(o.clientName)}`} · ${esc(o.deadline || "no deadline set")}</div>
          </div>
          <span class="status-pill status-${o.status}">${STATUS_LABEL[o.status]}</span>
        </button>
        ${open ? renderOrderDetail(o, perspective, userLabel) : ""}
      </div>`;
  }).join("");
  return `<h1 class="page-title">My orders</h1><div class="order-list">${items}</div>`;
}

function renderOrderDetail(o, perspective, userLabel) {
  const declined = o.status === "declined";
  const idx = STATUS_STEPS.indexOf(o.status);
  const stepper = declined
    ? `<div style="color:#be123c;font-size:.875rem;">✕ Declined by writer</div>`
    : `<div class="stepper">${STATUS_STEPS.map((s, i) => `
        <div class="step-wrap">
          <div class="step">
            <div class="step-circle ${i <= idx ? "done" : ""}">${i < idx ? "✓" : "●"}</div>
            <div class="step-label">${STATUS_LABEL[s].split(" — ")[0]}</div>
          </div>
          ${i < STATUS_STEPS.length - 1 ? `<div class="step-line ${i < idx ? "done" : ""}"></div>` : ""}
        </div>`).join("")}</div>`;

  let actions = "";
  if (perspective === "client" && o.status === "delivered") {
    actions += `<button class="btn btn-primary" data-approve="${o.id}">✓ Approve & release payment</button>`;
  }
  if (perspective === "writer" && o.status === "requested") {
    actions += `<button class="btn btn-primary" data-accept="${o.id}">✓ Accept</button>`;
    actions += `<button class="btn btn-secondary" data-decline="${o.id}">✕ Decline</button>`;
  }
  if (perspective === "writer" && o.status === "accepted") {
    actions += `<button class="btn btn-primary" data-inprogress="${o.id}">Mark in progress</button>`;
  }
  if (perspective === "writer" && o.status === "in_progress") {
    actions += `<button class="btn btn-primary" data-deliver="${o.id}">⬆ Mark delivered</button>`;
  }

  const msgs = o.messages.map(m => `
    <div class="msg-bubble ${m.from === userLabel ? "mine" : "theirs"}">
      <div class="msg-from">${esc(m.from)}</div>${esc(m.text)}
    </div>`).join("") || `<div class="hint">No messages yet.</div>`;

  return `
    <div class="order-detail">
      ${stepper}
      <p style="font-size:.875rem;color:#475569;margin-top:12px;">${esc(o.instructions || "No additional instructions.")}</p>
      ${actions ? `<div class="action-row">${actions}</div>` : ""}
      <div class="msg-thread">
        <div class="msg-label">Messages</div>
        <div class="msg-list">${msgs}</div>
        <div class="msg-input-row">
          <input type="text" placeholder="Write a message" data-msg-input="${o.id}" />
          <button class="msg-send" data-send-msg="${o.id}" data-sender="${esc(userLabel)}">➤</button>
        </div>
      </div>
    </div>`;
}

/* ---------- writer signup ---------- */
function renderWriterSignup() {
  const f = state.signup;
  const customSubjects = f.subjects.filter(s => !SUBJECTS.includes(s));
  const subjectButtons = SUBJECTS.map(s => `<button type="button" class="subject-btn ${f.subjects.includes(s) ? "selected" : ""}" data-toggle-subject="${esc(s)}">${esc(s)}</button>`).join("");
  const customPills = customSubjects.map(s => `<span class="subject-pill-custom">${esc(s)}<button type="button" data-remove-subject="${esc(s)}">✕</button></span>`).join("");
  const otherControl = state.showOtherInput
    ? `<span class="other-input-row">
         <input type="text" id="otherSubjectInput" placeholder="Type a subject" value="${esc(state.otherSubject)}" />
         <button type="button" id="addOtherSubjectBtn">Add</button>
       </span>`
    : `<button type="button" class="btn-outline-dashed" id="showOtherInputBtn">+ Other</button>`;

  const thumbs = f.uploadedSamples.map(src => `<img class="upload-thumb" src="${src}" />`).join("");
  const avgPrice = (state.writers.reduce((s, w) => s + w.pricePerPage, 0) / state.writers.length).toFixed(2);

  return `
    <div class="hero">
      <div class="hero-text">
        <div class="hero-kicker">For writers</div>
        <h1 class="hero-title">Turn your handwriting into income</h1>
        <p class="hero-sub">Set your own price and turnaround, show off real samples, and get paid safely — funds are held in escrow until the client approves your pages.</p>
        <div class="hero-stats">
          <div class="hero-stat"><b>$${avgPrice}</b><span>Average price per page</span></div>
          <div class="hero-stat"><b>${state.writers.length}</b><span>Writers already earning</span></div>
          <div class="hero-stat"><b>1–4 days</b><span>Typical turnaround</span></div>
        </div>
      </div>
      <div class="hero-visual">${ruledBg}${handwritingSVG("hero-writer", 260, 190, 6)}</div>
    </div>
    <div class="form-wrap">
      <h1 class="page-title">Create your writer profile</h1>
      <p class="page-sub">This profile will be visible to every client browsing the marketplace.</p>
      <div class="card">
        <label class="field">Name<input class="input" id="suName" value="${esc(f.name)}" placeholder="Your name" /></label>
        <label class="field">Bio<textarea class="input" id="suBio" placeholder="Tell clients about your handwriting and background">${esc(f.bio)}</textarea></label>
        <label class="field">Languages (comma separated)<input class="input" id="suLanguages" value="${esc(f.languages)}" /></label>

        <label class="field">Subjects you write for
          <div class="subject-picker">${subjectButtons}${customPills}${otherControl}</div>
        </label>

        <label class="field">Handwriting style
          <select class="input" id="suStyle">${STYLES.map(s => `<option ${f.style === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
        </label>

        <div class="two-col">
          <label class="field">Price per page ($)<input class="input" id="suPrice" value="${esc(f.pricePerPage)}" /></label>
          <label class="field">Typical turnaround<input class="input" id="suTurnaround" value="${esc(f.turnaround)}" /></label>
        </div>

        <label class="field">Handwriting demo samples
          <div class="upload-row">
            ${thumbs}
            <label class="upload-slot">⬆<input type="file" id="suFileInput" accept="image/*" multiple /></label>
          </div>
          <span class="hint">Clients see these before hiring you — upload a few clear photos of your handwriting.</span>
        </label>

        <button class="btn btn-primary" id="publishProfileBtn" style="width:100%;justify-content:center;" ${(!f.name || f.subjects.length === 0) ? "disabled" : ""}>Publish profile</button>
      </div>
    </div>
  `;
}

/* ---------- writer dashboard ---------- */
function renderWriterDashboard() {
  const w = getWriter(state.myWriterId);
  if (!w) {
    return renderEmpty("✎", "No writer profile yet", "Create a profile with handwriting demo samples so clients can find and hire you.", { label: "Create writer profile", nav: "writerSignup" });
  }
  const { earnings, pending } = computeEarnings();
  const orders = myOrdersAsWriter();
  return `
    <div class="dash-head">
      <div class="avatar">${esc(w.name[0])}</div>
      <div>
        <h1 class="page-title" style="margin:0;font-size:1.3rem;">${esc(w.name)}'s dashboard</h1>
        <div class="dash-sub">🛡 Writer profile live on marketplace</div>
      </div>
    </div>
    <div class="stat-cards">
      <div class="stat-card"><div class="stat-label">Earned (paid out)</div><div class="stat-big">$${earnings.toFixed(2)}</div></div>
      <div class="stat-card"><div class="stat-label">In escrow</div><div class="stat-big">$${pending.toFixed(2)}</div></div>
      <div class="stat-card"><div class="stat-label">Total orders</div><div class="stat-big">${orders.length}</div></div>
    </div>
    ${renderOrders(orders, "writer", w.name)}
  `;
}

/* ---------- empty state ---------- */
function renderEmpty(icon, title, body, action) {
  return `
    <div class="empty-state">
      <div class="empty-icon">${icon}</div>
      <div class="empty-title">${esc(title)}</div>
      <div class="empty-body">${esc(body)}</div>
      ${action ? `<button class="btn btn-primary" style="margin-top:14px;" data-nav="${action.nav}">${esc(action.label)}</button>` : ""}
    </div>`;
}

/* ============ events ============ */
function attachEvents() {
  const app = document.getElementById("app");

  // client name (header)
  const cn = document.getElementById("clientNameInput");
  if (cn) cn.addEventListener("change", e => { state.clientName = e.target.value; render(); });

  app.addEventListener("click", onClick);
  app.addEventListener("change", onChange);
  app.addEventListener("keydown", onKeydown);
}

function onClick(e) {
  if (e.target.id === "logoutBtn") { logOut(); return; }

  if (e.target.id === "chatFab") { state.chat.open = true; render(); focusById("chatInput"); return; }
  if (e.target.id === "chatCloseBtn") { state.chat.open = false; render(); return; }
  if (e.target.id === "chatSendBtn") { const input = document.getElementById("chatInput"); sendChatMessage(input ? input.value : ""); return; }
  const suggest = e.target.closest("[data-chat-suggest]");
  if (suggest) { sendChatMessage(suggest.dataset.chatSuggest); return; }

  const roleBtn = e.target.closest("[data-role]");
  if (roleBtn) {
    state.role = roleBtn.dataset.role;
    state.view = state.role === "client" ? "browse" : (getWriter(state.myWriterId) ? "writerDashboard" : "writerSignup");
    state.openOrderId = null;
    render();
    return;
  }

  const nav = e.target.closest("[data-nav]");
  if (nav) { state.view = nav.dataset.nav; state.openOrderId = null; render(); return; }

  const openProfile = e.target.closest("[data-open-profile]");
  if (openProfile) { state.selectedWriterId = openProfile.dataset.openProfile; state.view = "profile"; render(); return; }

  const reqWriter = e.target.closest("[data-request-writer]");
  if (reqWriter) { state.selectedWriterId = reqWriter.dataset.requestWriter; state.orderDraft = emptyOrderDraft(); state.view = "newOrder"; render(); return; }

  if (e.target.id === "submitOrderBtn") { submitOrder(); return; }

  const toggleOrder = e.target.closest("[data-toggle-order]");
  if (toggleOrder) { const id = toggleOrder.dataset.toggleOrder; state.openOrderId = state.openOrderId === id ? null : id; render(); return; }

  const approve = e.target.closest("[data-approve]");
  if (approve) { updateOrderStatus(approve.dataset.approve, "approved"); return; }
  const accept = e.target.closest("[data-accept]");
  if (accept) { updateOrderStatus(accept.dataset.accept, "accepted"); return; }
  const decline = e.target.closest("[data-decline]");
  if (decline) { updateOrderStatus(decline.dataset.decline, "declined"); return; }
  const inprogress = e.target.closest("[data-inprogress]");
  if (inprogress) { updateOrderStatus(inprogress.dataset.inprogress, "in_progress"); return; }
  const deliver = e.target.closest("[data-deliver]");
  if (deliver) { updateOrderStatus(deliver.dataset.deliver, "delivered"); return; }

  const sendMsg = e.target.closest("[data-send-msg]");
  if (sendMsg) { sendMessage(sendMsg.dataset.sendMsg, sendMsg.dataset.sender); return; }

  // writer signup: subject toggles
  const toggleSubj = e.target.closest("[data-toggle-subject]");
  if (toggleSubj) {
    const s = toggleSubj.dataset.toggleSubject;
    const f = state.signup;
    f.subjects = f.subjects.includes(s) ? f.subjects.filter(x => x !== s) : [...f.subjects, s];
    render(); return;
  }
  const removeSubj = e.target.closest("[data-remove-subject]");
  if (removeSubj) {
    const s = removeSubj.dataset.removeSubject;
    state.signup.subjects = state.signup.subjects.filter(x => x !== s);
    render(); return;
  }
  if (e.target.id === "showOtherInputBtn") { state.showOtherInput = true; render(); focusOtherInput(); return; }
  if (e.target.id === "addOtherSubjectBtn") { addOtherSubject(); return; }
  if (e.target.id === "publishProfileBtn") { publishProfile(); return; }
}

function onChange(e) {
  if (e.target.id === "searchInput") { state.search = e.target.value; render(); focusById("searchInput"); return; }
  if (e.target.id === "subjectFilterSelect") { state.subjectFilter = e.target.value; render(); return; }
  if (e.target.id === "styleFilterSelect") { state.styleFilter = e.target.value; render(); return; }

  if (["orderClientName", "orderSubject", "orderPages", "orderDeadline", "orderStyle", "orderBudget", "orderInstructions"].includes(e.target.id)) {
    syncOrderDraftField(e.target); render(); return;
  }

  if (["suName", "suBio", "suLanguages", "suStyle", "suPrice", "suTurnaround"].includes(e.target.id)) {
    syncSignupField(e.target); render(); return;
  }
  if (e.target.id === "suFileInput") { handleFileUpload(e.target.files); return; }
  if (e.target.id === "otherSubjectInput") { state.otherSubject = e.target.value; return; }
}

function onKeydown(e) {
  if (e.target.id === "chatInput" && e.key === "Enter") { sendChatMessage(e.target.value); return; }

  // live search-as-you-type without losing focus
  if (e.target.id === "searchInput") {
    state.search = e.target.value;
    // debounce-free direct filter re-render, restore focus + caret
    const caret = e.target.selectionStart;
    render();
    const el = document.getElementById("searchInput");
    if (el) { el.focus(); el.setSelectionRange(caret, caret); }
    return;
  }
  if (e.target.id === "otherSubjectInput" && e.key === "Enter") { e.preventDefault(); addOtherSubject(); return; }
  if (e.target.id === "otherSubjectInput" && e.key === "Escape") { state.showOtherInput = false; state.otherSubject = ""; render(); return; }

  const msgInput = e.target.closest("[data-msg-input]");
  if (msgInput && e.key === "Enter") {
    const id = msgInput.dataset.msgInput;
    const sender = state.view === "writerDashboard" ? getWriter(state.myWriterId).name : state.clientName;
    sendMessage(id, sender);
  }
}

function focusById(id) { const el = document.getElementById(id); if (el) el.focus(); }
function focusOtherInput() { setTimeout(() => focusById("otherSubjectInput"), 0); }

/* ---------- field syncing ---------- */
function syncOrderDraftField(el) {
  const d = state.orderDraft;
  if (el.id === "orderClientName") state.clientName = el.value;
  if (el.id === "orderSubject") d.subject = el.value;
  if (el.id === "orderPages") d.pages = parseInt(el.value) || 1;
  if (el.id === "orderDeadline") d.deadline = el.value;
  if (el.id === "orderStyle") d.style = el.value;
  if (el.id === "orderBudget") d.budget = el.value;
  if (el.id === "orderInstructions") d.instructions = el.value;
}
function syncSignupField(el) {
  const f = state.signup;
  if (el.id === "suName") f.name = el.value;
  if (el.id === "suBio") f.bio = el.value;
  if (el.id === "suLanguages") f.languages = el.value;
  if (el.id === "suStyle") f.style = el.value;
  if (el.id === "suPrice") f.pricePerPage = el.value;
  if (el.id === "suTurnaround") f.turnaround = el.value;
}

/* ---------- actions ---------- */
function submitOrder() {
  const w = getWriter(state.selectedWriterId);
  if (!w) return;
  const order = {
    id: "ord_" + Date.now(),
    clientName: state.clientName,
    writerId: w.id,
    writerName: w.name,
    ...state.orderDraft,
    status: "requested",
    createdAt: new Date().toISOString(),
    messages: [],
  };
  state.orders.unshift(order);
  state.orderDraft = emptyOrderDraft();
  state.view = "orders";
  render();
}

function updateOrderStatus(id, status) {
  const o = state.orders.find(o => o.id === id);
  if (o) o.status = status;
  render();
}

function sendMessage(orderId, sender) {
  const input = document.querySelector(`[data-msg-input="${orderId}"]`);
  const text = input ? input.value.trim() : "";
  if (!text) return;
  const o = state.orders.find(o => o.id === orderId);
  if (o) o.messages.push({ from: sender, text, at: new Date().toISOString() });
  render();
}

function addOtherSubject() {
  const s = (state.otherSubject || "").trim();
  if (!s) return;
  const f = state.signup;
  if (!f.subjects.includes(s)) f.subjects.push(s);
  state.otherSubject = "";
  state.showOtherInput = false;
  render();
}

function handleFileUpload(fileList) {
  const files = Array.from(fileList || []).slice(0, 4);
  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = () => { state.signup.uploadedSamples.push(reader.result); render(); };
    reader.readAsDataURL(file);
  });
}

function publishProfile() {
  const f = state.signup;
  if (!f.name || f.subjects.length === 0) return;
  const id = "w_" + Date.now();
  const newWriter = {
    id,
    name: f.name,
    bio: f.bio,
    languages: f.languages.split(",").map(s => s.trim()).filter(Boolean),
    subjects: f.subjects,
    style: f.style,
    pricePerPage: parseFloat(f.pricePerPage) || 3,
    turnaround: f.turnaround || "3 days",
    rating: 0,
    reviews: 0,
    availability: "Available",
    samples: [id + "-a", id + "-b", id + "-c"],
    uploadedSamples: f.uploadedSamples,
  };
  state.writers.unshift(newWriter);
  state.myWriterId = id;
  state.role = "writer";
  state.view = "writerDashboard";
  state.signup = { name: "", bio: "", languages: "English", subjects: [], style: STYLES[0], pricePerPage: "4.00", turnaround: "2 days", uploadedSamples: [] };
  render();
}

/* ---------- chat widget ---------- */
const CHAT_SUGGESTIONS = ["How does escrow work?", "How much does it cost?", "How do I become a writer?", "Find a Chemistry writer"];

function renderChatWidget() {
  const c = state.chat;
  if (!c.open) {
    return `<button class="chat-fab" id="chatFab" title="Chat with us">💬</button>`;
  }
  const msgs = c.messages.map(m => `<div class="chat-bubble ${m.from}">${m.from === "bot" ? m.text : esc(m.text)}</div>`).join("");
  const suggestions = CHAT_SUGGESTIONS.map(s => `<button class="chat-suggest-btn" data-chat-suggest="${esc(s)}">${esc(s)}</button>`).join("");
  return `
    <div class="chat-panel" id="chatPanel">
      <div class="chat-header">
        <div>
          <div class="chat-header-title">✎ Help bot</div>
          <div class="chat-header-sub">Usually replies instantly</div>
        </div>
        <button class="chat-close" id="chatCloseBtn">✕</button>
      </div>
      <div class="chat-messages" id="chatMessages">${msgs}</div>
      <div class="chat-suggestions">${suggestions}</div>
      <div class="chat-input-area">
        <input type="text" id="chatInput" placeholder="Type a message…" />
        <button class="chat-send-btn" id="chatSendBtn">➤</button>
      </div>
    </div>`;
}

function botReply(rawText) {
  const text = rawText.toLowerCase();

  if (/\b(hi|hello|hey)\b/.test(text)) {
    return "Hey there! I can help with pricing, escrow, becoming a writer, or finding a writer for a subject. What do you need?";
  }
  if (text.includes("escrow") || text.includes("payment") || text.includes("safe")) {
    return "Payments are held in escrow: when you place an order the funds are set aside, and they're only released to the writer once you review the delivered pages and hit \"Approve\". If something's wrong, you can message the writer first before approving.";
  }
  if (text.includes("cost") || text.includes("price") || text.includes("how much")) {
    const avg = (state.writers.reduce((s, w) => s + w.pricePerPage, 0) / state.writers.length).toFixed(2);
    const min = Math.min(...state.writers.map(w => w.pricePerPage)).toFixed(2);
    const max = Math.max(...state.writers.map(w => w.pricePerPage)).toFixed(2);
    return `Pricing is set per writer, per page. Right now rates range from $${min} to $${max} per page, averaging around $${avg}. You'll see the exact rate on each writer's profile before you request them.`;
  }
  if (text.includes("become") || (text.includes("writer") && (text.includes("how") || text.includes("earn") || text.includes("sign up") || text.includes("signup")))) {
    return "To become a writer, switch to \"Write & earn\" mode using the toggle at the top, then fill out your profile — bio, subjects, pricing, and a few photos of your handwriting. Your profile goes live on the marketplace right away.";
  }
  if (text.includes("sample") || text.includes("demo") || text.includes("handwriting")) {
    return "Every writer profile includes handwriting demo samples so you know exactly what your finished pages will look like before you hire them. You'll find them on the writer's profile page under \"Handwriting demos\".";
  }
  if (text.includes("order") || text.includes("status") || text.includes("track")) {
    return "You can track any order's progress — requested, accepted, in progress, delivered, approved — under \"My orders\". There's also a message thread on each order to talk directly with your writer.";
  }
  if (text.includes("subject") || text.includes("find") || text.includes("writer for")) {
    const match = subjectOptions().find(s => text.includes(s.toLowerCase()));
    if (match) return listWritersForSubject(match);
    return `I can look up writers by subject — try asking "find a writer for ${SUBJECTS[Math.floor(Math.random() * SUBJECTS.length)]}" or use the subject filter on the Browse writers page.`;
  }
  // direct subject name mention, e.g. "chemistry"
  const directSubject = subjectOptions().find(s => text.includes(s.toLowerCase()));
  if (directSubject) return listWritersForSubject(directSubject);

  return "I'm not sure about that one — try asking about pricing, escrow, becoming a writer, or finding a writer for a specific subject. For anything order-specific, the message thread on that order reaches your writer directly.";
}

function listWritersForSubject(subject) {
  const matches = state.writers.filter(w => w.subjects.includes(subject));
  if (matches.length === 0) return `No writers currently cover ${subject} — check back soon or browse all writers.`;
  const lines = matches.map(w => `• ${w.name} — $${w.pricePerPage.toFixed(2)}/page, ${w.turnaround}`).join("\n");
  return `Writers covering ${subject}:\n${lines}`;
}

function sendChatMessage(text) {
  const t = (text || "").trim();
  if (!t) return;
  state.chat.messages.push({ from: "user", text: t });
  state.chat.messages.push({ from: "bot", text: botReply(t) });
  render();
  focusById("chatInput");
}

/* ---------- auth session (real login UI lives on login.html) ---------- */
const AUTH_USER_KEY = "aw_current_user";
const AUTH_ACCOUNTS_KEY = "aw_accounts";

function loadSession() {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function logOut() {
  try {
    localStorage.removeItem(AUTH_USER_KEY);
  } catch {}
  window.location.href = "login.html";
}

/* ============ init ============ */
(function init() {
  const user = loadSession();
  if (!user) {
    window.location.href = "login.html";
    return;
  }
  state.currentUser = user;
  state.role = user.role;
  state.clientName = user.name;
  if (user.role === "writer") {
    const existing = state.writers.find(w => w.name === user.name);
    if (existing) { state.myWriterId = existing.id; state.view = "writerDashboard"; }
    else { state.view = "writerSignup"; state.signup.name = user.name; }
  } else {
    state.view = "browse";
  }
  render();
})();
