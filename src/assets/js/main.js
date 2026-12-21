/**
 * APOORV KATIYAR PORTFOLIO
 * @version 4.0 — Apple-style, minimal
 */
"use strict";

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.classList.add("js");

document.addEventListener("DOMContentLoaded", () => {
  addSkillIcons();
  initTheme();
  initMobileNav();
  initContactForm();
  initPalette();
  initReveal();
  initCounters();
  initTopButton();
  initReadingProgress();
  initCopyEmail();
  initCodeCopy();
  initBlogFilter();
  initResume();
});

// ===================================
// THEME  (first paint is handled by the inline <head> script)
// ===================================
function getStoredTheme() {
  try { return localStorage.getItem("theme"); } catch { return null; }
}
function setStoredTheme(theme) {
  try { localStorage.setItem("theme", theme); } catch { /* private mode */ }
}
function initTheme() {
  const root = document.documentElement;
  if (!root.getAttribute("data-theme")) {
    root.setAttribute(
      "data-theme",
      getStoredTheme() || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    );
  }
  document.querySelector(".theme-toggle")?.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    setStoredTheme(next);
  });
}

// ===================================
// MOBILE NAV
// ===================================
function initMobileNav() {
  const toggle = document.querySelector(".mobile-nav-toggle");
  const nav = document.querySelector(".sidebar-nav");
  if (!toggle || !nav) return;
  const set = (open) => {
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => set(!nav.classList.contains("open")));
  nav.querySelectorAll(".nav-link").forEach((l) => l.addEventListener("click", () => set(false)));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".topnav")) set(false);
  });
  addEventListener("resize", () => { if (innerWidth > 960) set(false); });
}

// ===================================
// CONTACT FORM
// ===================================
function initContactForm() {
  const form = document.getElementById("contact-form");
  const status = document.getElementById("form-status");
  if (!form || !status) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = form.querySelector(".form-submit");
    const label = btn.innerHTML;
    btn.innerHTML = "Sending…";
    btn.disabled = true;
    status.textContent = "";
    status.className = "form-status";

    const done = (msg, cls) => {
      status.textContent = msg;
      status.className = "form-status " + cls;
      btn.innerHTML = label;
      btn.disabled = false;
    };

    try {
      const action = form.getAttribute("action") || "";
      if (!action || action.includes("YOUR_FORM_ID") || action === "#") {
        // No form service configured: open the visitor's email app with the message filled in.
        const f = new FormData(form);
        const subject = encodeURIComponent(f.get("subject") || "Hello from your portfolio");
        const body = encodeURIComponent(`${f.get("message") || ""}\n\n${f.get("name") || ""}\n${f.get("email") || ""}`);
        location.href = `mailto:Katiyar.apoorv97@gmail.com?subject=${subject}&body=${body}`;
        done("Opening your email app…", "success");
        return;
      }
      const res = await fetch(action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" },
      });
      if (!res.ok) throw new Error("Form submission failed");
      form.reset();
      done("Message sent. I'll get back to you soon.", "success");
    } catch {
      done("Something went wrong. Please email me directly.", "error");
    }
  });
}

// ===================================
// LAYOUT HELPERS
// ===================================
// Material icons per skill (Material has no brand logos, so icons are semantic).
const SKILL_ICONS = [
  [/^aws|ec2|\bs3\b|rds|iam|lambda|vpc/i, "cloud"],
  [/claude|copilot|prompt|ai-assisted|agentic|genai/i, "auto_awesome"],
  [/terraform|ansible|infrastructure as code|iac/i, "account_tree"],
  [/kubernetes|helm|eks|k3s|orchestration/i, "hub"],
  [/docker|container/i, "view_in_ar"],
  [/argocd|gitops|jenkins|ci\/cd|actions|gitlab ci|blue-green|pipeline/i, "sync"],
  [/^git$|github$|gitlab$|migration/i, "call_split"],
  [/sonar|snyk|blackduck|security|vault|secret|devsecops/i, "security"],
  [/prometheus|grafana|cloudwatch|monitor|dora|slo|observab/i, "insights"],
  [/nexus|artifact|registry/i, "inventory_2"],
  [/cloud/i, "cloud"],
  [/python|bash|yaml|linux|script/i, "terminal"],
  [/jira|agile|scrum/i, "task_alt"],
  [/code/i, "code"],
];
function addSkillIcons() {
  document.querySelectorAll(".skill-tags .skill-tag").forEach((tag) => {
    if (tag.querySelector(".i")) return;
    const hit = SKILL_ICONS.find(([re]) => re.test(tag.textContent.trim()));
    const i = document.createElement("i");
    i.className = "i i-" + (hit ? hit[1] : "widgets");
    i.setAttribute("aria-hidden", "true");
    tag.prepend(i);
  });
}

// ===================================
// MOTION (all disabled under prefers-reduced-motion)
// ===================================
function initReveal() {
  const targets = document.querySelectorAll(
    ".tile, .contact-card, .timeline-item, .blog-card, .cta-tile, .group > h2:not(.sr-only), .stat"
  );
  if (reduceMotion || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      }),
    { threshold: 0.01, rootMargin: "0px 0px 0px 0px" }
  );
  targets.forEach((el) => {
    const sibs = [...el.parentElement.children].filter((c) => c.className === el.className);
    el.style.setProperty("--d", `${Math.min(sibs.indexOf(el), 5) * 0.07}s`);
    el.classList.add("reveal");
    io.observe(el);
  });
}

function initCounters() {
  const els = document.querySelectorAll("[data-count]");
  if (!els.length || reduceMotion || !("IntersectionObserver" in window)) return;
  const run = (el) => {
    const end = +el.dataset.count, suffix = el.dataset.suffix || "", t0 = performance.now(), dur = 1200;
    const tick = (t) => {
      const p = Math.min((t - t0) / dur, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver(
    (es) => es.forEach((e) => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } }),
    { threshold: 0.6 }
  );
  els.forEach((el) => { el.textContent = "0" + (el.dataset.suffix || ""); io.observe(el); });
}

function initTopButton() {
  const top = document.createElement("button");
  top.className = "to-top";
  top.setAttribute("aria-label", "Back to top");
  top.innerHTML = '<i class="i i-arrow_forward" aria-hidden="true"></i>';
  document.body.append(top);
  top.addEventListener("click", () => scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" }));
  let ticking = false;
  addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { top.classList.toggle("show", scrollY > 600); ticking = false; });
  }, { passive: true });
}

function initReadingProgress() {
  if (!document.querySelector(".blog-post")) return;
  const bar = document.createElement("div");
  bar.className = "progress";
  bar.setAttribute("aria-hidden", "true");
  document.body.append(bar);
  let ticking = false;
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? Math.min(scrollY / max, 1) : 0})`;
    ticking = false;
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

// ===================================
// SMALL FEATURES
// ===================================
function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) {
    t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status");
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove("show"), 1800);
}

function copyText(text, msg) {
  if (!navigator.clipboard) { toast("Couldn't copy — select it manually."); return; }
  navigator.clipboard.writeText(text).then(() => toast(msg), () => toast("Couldn't copy — select it manually."));
}

function initCopyEmail() {
  document.querySelectorAll('.hero-meta a[href^="mailto:"]').forEach((a) => {
    const b = document.createElement("button");
    b.className = "copy-btn";
    b.setAttribute("aria-label", "Copy email address");
    b.title = "Copy email";
    b.innerHTML = '<i class="i i-content_copy" aria-hidden="true"></i>';
    b.addEventListener("click", () => copyText(a.getAttribute("href").replace("mailto:", ""), "Email copied"));
    a.after(b);
  });
}

function initCodeCopy() {
  document.querySelectorAll("pre:not(.mermaid)").forEach((pre) => {
    const b = document.createElement("button");
    b.className = "copy-btn";
    b.setAttribute("aria-label", "Copy code");
    b.innerHTML = '<i class="i i-content_copy" aria-hidden="true"></i>';
    b.addEventListener("click", () => copyText((pre.querySelector("code") || pre).innerText, "Code copied"));
    pre.appendChild(b);
  });
}

function initBlogFilter() {
  const list = document.querySelector(".blog-list");
  if (!list) return;
  const cards = [...list.querySelectorAll(".blog-card")];
  if (cards.length < 2) return;
  const wrap = document.createElement("label");
  wrap.className = "blog-filter";
  wrap.innerHTML = '<i class="i i-search" aria-hidden="true"></i><input type="search" placeholder="Filter articles" aria-label="Filter articles" />';
  list.before(wrap);
  const empty = document.createElement("p");
  empty.textContent = "No articles match that search.";
  empty.hidden = true;
  list.after(empty);
  wrap.querySelector("input").addEventListener("input", (e) => {
    const q = e.target.value.trim().toLowerCase();
    let shown = 0;
    cards.forEach((c) => {
      const hit = c.textContent.toLowerCase().includes(q);
      c.hidden = !hit;
      if (hit) shown++;
    });
    empty.hidden = shown > 0;
  });
}

// Show the résumé button only if the PDF exists.
function initResume() {
  const a = document.querySelector("[data-resume]");
  if (!a) return;
  fetch(a.getAttribute("href"), { method: "HEAD" })
    .then((r) => { if (r.ok) a.hidden = false; })
    .catch(() => {});
}

// ===================================
// QUICK-JUMP PALETTE  ("/" or Ctrl/Cmd+K)
// ===================================
function iconOf(el) {
  const i = el.querySelector(".i");
  return i ? [...i.classList].find((c) => c.startsWith("i-")) || "" : "";
}
function esc(s) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

function initPalette() {
  const nav = [...document.querySelectorAll(".sidebar-nav .nav-link")];
  if (!nav.length) return;
  const items = [
    ...nav.map((a) => ({ label: a.textContent.trim(), href: a.getAttribute("href"), icon: iconOf(a) })),
    ...[...document.querySelectorAll(".footer-socials a")].map((a) => ({
      label: a.textContent.trim(), href: a.getAttribute("href"), icon: iconOf(a), external: a.target === "_blank",
    })),
  ];

  const root = document.createElement("div");
  root.className = "palette";
  root.innerHTML = `<div class="palette-box" role="dialog" aria-modal="true" aria-label="Jump to">
    <label class="palette-input"><i class="i i-search" aria-hidden="true"></i>
    <input type="text" placeholder="Jump to…" aria-label="Jump to" autocomplete="off" /></label>
    <ul class="palette-list"></ul></div>`;
  document.body.appendChild(root);
  const input = root.querySelector("input");
  const list = root.querySelector(".palette-list");
  let sel = 0;
  let hits = items;

  const render = () => {
    const q = input.value.trim().toLowerCase();
    hits = items.filter((i) => i.label.toLowerCase().includes(q));
    sel = Math.max(0, Math.min(sel, hits.length - 1));
    list.innerHTML = hits.length
      ? hits.map((h, n) =>
          `<li><a href="${esc(h.href)}" class="${n === sel ? "sel" : ""}"${h.external ? ' target="_blank" rel="noopener noreferrer"' : ""}><i class="i ${h.icon}" aria-hidden="true"></i>${esc(h.label)}</a></li>`
        ).join("")
      : `<li class="palette-empty">Nothing matches “${esc(input.value)}”.</li>`;
  };
  const open = () => { root.classList.add("open"); input.value = ""; sel = 0; render(); input.focus(); };
  const close = () => root.classList.remove("open");

  const hint = document.querySelector(".palette-hint");
  hint?.addEventListener("click", open);

  root.addEventListener("click", (e) => { if (e.target === root) close(); });
  input.addEventListener("input", () => { sel = 0; render(); });
  document.addEventListener("keydown", (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "");
    if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
      e.preventDefault(); open(); return;
    }
    if (!root.classList.contains("open")) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!hits.length) return;
      sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length;
      list.querySelectorAll("a").forEach((a, n) => a.classList.toggle("sel", n === sel));
    } else if (e.key === "Enter") {
      list.querySelectorAll("a")[sel]?.click();
    }
  });
}
