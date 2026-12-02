(function () {
  "use strict";

  const { escapeHTML, getLang } = window.PIA;
  const STORAGE_KEY = "pia-human-check-v1";
  let payload;
  let films;
  let progress = loadProgress();
  const CATEGORY_LABELS = {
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

  function loadProgress() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || { checked: {}, categories: {} };
    } catch {
      return { checked: {}, categories: {} };
    }
  }

  function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  }

  function render() {
    const count = Object.values(progress.checked).filter(Boolean).length;
    document.querySelector("#qualityCount").textContent = String(count);
    document.querySelector("#qualityProgress").style.width = `${(count / 50) * 100}%`;
    document.querySelector("#qualityList").innerHTML = payload.entries
      .map((entry, index) => {
        const category = progress.categories[entry.id] || entry.category;
        const checked = Boolean(progress.checked[entry.id]);
        return `
          <div class="quality-row">
            <input id="check-${entry.id}" type="checkbox" data-id="${entry.id}" ${checked ? "checked" : ""} />
            <span>
              <small>${String(index + 1).padStart(2, "0")} · ${escapeHTML(entry.id)} · ${entry.source_match ? "AUTO MATCH" : "CHECK SOURCE"}</small>
              <label for="check-${entry.id}"><strong>${escapeHTML(entry.source_text)} → ${escapeHTML(entry.target_text)}</strong></label>
              <small>${escapeHTML(entry.source_url)}</small>
              <select data-category-id="${entry.id}" aria-label="Category for ${escapeHTML(entry.id)}">
                ${Object.entries(CATEGORY_LABELS[getLang()])
                  .map(
                    ([key, label]) =>
                      `<option value="${key}" ${category === key ? "selected" : ""}>${label}</option>`,
                  )
                  .join("")}
              </select>
            </span>
            <a class="source-link" href="${escapeHTML(entry.source_url)}" target="_blank" rel="noreferrer">${getLang() === "zh" ? "開啟來源 ↗" : "Open source ↗"}</a>
          </div>`;
      })
      .join("");
    document.querySelectorAll("[data-id]").forEach((checkbox) => {
      checkbox.addEventListener("change", () => {
        progress.checked[checkbox.dataset.id] = checkbox.checked;
        saveProgress();
        render();
      });
    });
    document.querySelectorAll("[data-category-id]").forEach((select) => {
      select.addEventListener("change", () => {
        progress.categories[select.dataset.categoryId] = select.value;
        saveProgress();
      });
    });
  }

  function downloadCorpus() {
    const checked = new Set(
      Object.entries(progress.checked)
        .filter(([, value]) => value)
        .map(([id]) => id),
    );
    const updated = films.map((record) => {
      const category = progress.categories[record.id] || record.category;
      return {
        ...record,
        category,
        human_checked: checked.has(record.id),
        notes: checked.has(record.id)
          ? `${record.notes} Personally checked against the linked source page.`
          : record.notes,
      };
    });
    const blob = new Blob([JSON.stringify(updated, null, 2) + "\n"], {
      type: "application/json;charset=utf-8",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "films.json";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  }

  async function init() {
    try {
      const [checklistResponse, filmsResponse] = await Promise.all([
        fetch("data/manual-check-sample.json"),
        fetch("data/films.json"),
      ]);
      payload = await checklistResponse.json();
      films = await filmsResponse.json();
      films.forEach((film) => {
        if (film.human_checked) progress.checked[film.id] = true;
        progress.categories[film.id] = film.category;
      });
      saveProgress();
      render();
      document.querySelector("#downloadCorpus").addEventListener("click", downloadCorpus);
      document.querySelector("#clearChecks").addEventListener("click", () => {
        if (!confirm("Clear all locally saved checks and category corrections?")) return;
        progress = { checked: {}, categories: {} };
        saveProgress();
        render();
      });
    } catch (error) {
      const target = document.querySelector("#qualityError");
      target.hidden = false;
      target.textContent = error.message;
    }
  }

  document.addEventListener("DOMContentLoaded", init);
  document.addEventListener("languagechange", () => {
    if (payload) render();
  });
})();
