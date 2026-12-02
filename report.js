(function () {
  "use strict";

  const { COLORS, escapeHTML, formatNumber, getLang } = window.PIA;
  const LABELS = {
    en: {
      literal: "Literal / source-anchored",
      formula: "Commercial formula",
      intertextual: "Prior title / topic",
      wordplay: "Wordplay / homophony",
    },
    zh: {
      literal: "直譯／本於原題",
      formula: "套用公式",
      intertextual: "借用舊片／話題",
      wordplay: "雙關／諧音",
    },
  };
  let audit;

  function render() {
    if (!audit) return;
    const lang = getLang();
    const total = audit.total;
    const counts = audit.counts;
    document.querySelector("#reportTotal").textContent = formatNumber(total);
    document.querySelector("#reportNonLiteral").textContent =
      `${total - counts.literal.count} (${((total - counts.literal.count) / total * 100).toFixed(1)}%)`;
    const host = document.querySelector("#strategyBars");
    host.innerHTML = Object.entries(LABELS[lang])
      .map(([key, label]) => {
        const value = counts[key].count;
        const percentage = (value / total) * 100;
        return `
          <a class="mini-bar-row" href="index.html?category=${key}" style="text-decoration:none;--bar:${COLORS[key]}">
            <span>${escapeHTML(label)}</span>
            <span class="mini-bar-track"><span class="mini-bar-fill" style="width:${percentage}%"></span></span>
            <strong>${formatNumber(value)} · ${percentage.toFixed(1)}%</strong>
          </a>`;
      })
      .join("");
  }

  async function init() {
    try {
      const [auditResponse, verificationResponse, filmsResponse] = await Promise.all([
        fetch("data/category-audit.json"),
        fetch("data/source-verification.json"),
        fetch("data/films.json"),
      ]);
      audit = await auditResponse.json();
      const verification = await verificationResponse.json();
      const films = await filmsResponse.json();
      const checked = films.filter((film) => film.human_checked).length;
      document.querySelector("#transcriptionMatches").textContent =
        `${verification.exact_matches}/${verification.sample_size}`;
      document.querySelector("#humanChecks").textContent = String(checked);
      document.querySelector("#humanChecksZh").textContent = String(checked);
      render();
    } catch (error) {
      document.querySelector("#reportDataError").hidden = false;
      document.querySelector("#reportDataError").textContent = error.message;
    }
  }

  document.addEventListener("DOMContentLoaded", init);
  document.addEventListener("languagechange", render);
})();
