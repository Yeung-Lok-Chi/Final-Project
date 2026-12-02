(function () {
  "use strict";

  async function init() {
    try {
      const response = await fetch("data/category-audit.json");
      const audit = await response.json();
      Object.entries(audit.counts).forEach(([category, data]) => {
        document.querySelectorAll(`[data-count="${category}"]`).forEach((element) => {
          element.textContent = `${data.count} · ${data.percentage}%`;
        });
      });
    } catch (error) {
      const banner = document.querySelector("#codebookDataError");
      banner.hidden = false;
      banner.textContent = error.message;
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
