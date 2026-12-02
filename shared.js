(function () {
  "use strict";

  const COLORS = {
    literal: "#2878da",
    formula: "#efa329",
    intertextual: "#e44762",
    wordplay: "#7657d8",
  };

  function getLang() {
    return document.documentElement.dataset.lang === "zh" ? "zh" : "en";
  }

  function setLang(lang, persist = true) {
    const next = lang === "zh" ? "zh" : "en";
    document.documentElement.dataset.lang = next;
    document.documentElement.lang = next === "zh" ? "zh-Hant" : "en";
    document.querySelectorAll(".language-switch [data-lang]").forEach((button) => {
      const active = button.dataset.lang === next;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    document.querySelectorAll("[data-en]").forEach((element) => {
      const value = element.dataset[next];
      if (value !== undefined) element.textContent = value;
    });
    document.querySelectorAll("[data-placeholder-en]").forEach((element) => {
      const value = element.dataset[`placeholder${next === "en" ? "En" : "Zh"}`];
      if (value !== undefined) element.placeholder = value;
    });
    document.querySelectorAll("[data-aria-en]").forEach((element) => {
      const value = element.dataset[`aria${next === "en" ? "En" : "Zh"}`];
      if (value !== undefined) element.setAttribute("aria-label", value);
    });
    if (persist) localStorage.setItem("pia-language", next);
    document.dispatchEvent(new CustomEvent("languagechange", { detail: { lang: next } }));
    if (window.location.hash) {
      const target = document.querySelector(window.location.hash);
      if (target) target.scrollIntoView({ block: "start" });
    }
  }

  function initLanguage() {
    const stored = localStorage.getItem("pia-language");
    setLang(stored === "zh" ? "zh" : "en", false);
    document.querySelectorAll(".language-switch [data-lang]").forEach((button) => {
      button.addEventListener("click", () => setLang(button.dataset.lang));
    });
  }

  function initMobileNav() {
    const toggle = document.querySelector(".mobile-nav-toggle");
    const links = document.querySelector(".nav-links");
    if (!toggle || !links) return;
    toggle.addEventListener("click", () => {
      const open = links.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  function initCurrentNav() {
    const file = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-links a").forEach((link) => {
      const href = link.getAttribute("href") || "";
      if (href === file || (file === "" && href === "index.html")) {
        link.setAttribute("aria-current", "page");
      }
    });
  }

  function tooltip() {
    let element = document.querySelector(".tooltip");
    if (!element) {
      element = document.createElement("div");
      element.className = "tooltip";
      element.setAttribute("role", "status");
      document.body.append(element);
    }
    function show(event, html) {
      element.innerHTML = html;
      element.classList.add("is-visible");
      move(event);
    }
    function move(event) {
      const width = element.offsetWidth || 180;
      const left = Math.min(event.clientX + 12, window.innerWidth - width - 12);
      const top = Math.min(event.clientY + 12, window.innerHeight - element.offsetHeight - 12);
      element.style.left = `${Math.max(8, left)}px`;
      element.style.top = `${Math.max(8, top)}px`;
    }
    function hide() {
      element.classList.remove("is-visible");
    }
    return { show, move, hide };
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatNumber(value) {
    return new Intl.NumberFormat(getLang() === "zh" ? "zh-Hant-HK" : "en-HK").format(value);
  }

  function searchHref(term) {
    const url = new URL("index.html", window.location.href);
    if (term) url.searchParams.set("q", term);
    return url.pathname.split("/").pop() + url.search;
  }

  window.PIA = {
    COLORS,
    escapeHTML,
    formatNumber,
    getLang,
    searchHref,
    setLang,
    tooltip,
  };

  document.addEventListener("DOMContentLoaded", () => {
    initLanguage();
    initMobileNav();
    initCurrentNav();
  });
})();
