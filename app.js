(function () {
  "use strict";

  const { COLORS, escapeHTML, formatNumber, getLang, tooltip } = window.PIA;
  const tip = tooltip();

  const CATEGORY_ORDER = ["literal", "formula", "intertextual", "wordplay"];
  const CATEGORY_LABELS = {
    en: {
      all: "All categories",
      literal: "Literal / source-anchored",
      formula: "Commercial formula",
      intertextual: "Prior title / topic",
      wordplay: "Wordplay / homophony",
    },
    zh: {
      all: "全部分類",
      literal: "直譯／本於原題",
      formula: "套用公式",
      intertextual: "借用舊片／話題",
      wordplay: "雙關／諧音",
    },
  };
  const STOPWORDS = new Set(
    "the and for with from that this into about after before when where who what why how are was were is it its his her their our your you she they them him not all one two three movie film story story's".split(
      " ",
    ),
  );
  const CJK_STOPWORDS = new Set(
    "劇場 劇場版 場版 電影 電影版 真人版 大電影 我的 之後 故事 人生 事件 的秘密 的故 的秘 壇秘 影展 志影".split(
      " ",
    ),
  );

  const state = {
    q: "",
    category: "all",
    human: "all",
    term: "",
    sort: "source",
    direction: "asc",
  };
  let records = [];
  let filtered = [];

  const elements = {};

  function categoryLabel(category) {
    return CATEGORY_LABELS[getLang()][category] || category;
  }

  function categoryChip(record) {
    const color = COLORS[record.category];
    return `<button class="category-chip" style="--chip-color:${color};--chip-bg:${color}16" data-set-category="${record.category}">${escapeHTML(categoryLabel(record.category))}</button>`;
  }

  function parseState() {
    const params = new URLSearchParams(window.location.search);
    state.q = params.get("q") || "";
    state.category = CATEGORY_ORDER.includes(params.get("category"))
      ? params.get("category")
      : "all";
    state.human = ["yes", "no"].includes(params.get("human")) ? params.get("human") : "all";
    state.term = params.get("term") || "";
    elements.search.value = state.q;
    elements.category.value = state.category;
    elements.human.value = state.human;
  }

  function syncURL() {
    const url = new URL(window.location.href);
    const values = {
      q: state.q,
      category: state.category === "all" ? "" : state.category,
      human: state.human === "all" ? "" : state.human,
      term: state.term,
    };
    Object.entries(values).forEach(([key, value]) => {
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    });
    history.replaceState(null, "", url);
  }

  function matches(record) {
    if (state.category !== "all" && record.category !== state.category) return false;
    if (state.human === "yes" && !record.human_checked) return false;
    if (state.human === "no" && record.human_checked) return false;
    if (!state.q) return true;
    const query = state.q.toLocaleLowerCase();
    const categoryText = `${categoryLabel(record.category)} ${record.category}`.toLocaleLowerCase();
    return (
      record.source_text.toLocaleLowerCase().includes(query) ||
      record.target_text.toLocaleLowerCase().includes(query) ||
      record.id.toLocaleLowerCase().includes(query) ||
      categoryText.includes(query)
    );
  }

  function computeFiltered() {
    filtered = records.filter(matches);
  }

  function render(structureChanged = false) {
    computeFiltered();
    syncURL();
    renderKpis();
    renderDonut();
    renderTreemap();
    renderNetwork();
    renderKwic();
    renderTable();
    elements.resultCount.textContent = formatNumber(filtered.length);
    elements.progressText.textContent =
      getLang() === "zh"
        ? `顯示 500 筆中的 ${filtered.length} 筆`
        : `${filtered.length} of 500 titles shown`;
    if (structureChanged) window.scrollTo({ top: elements.explorer.offsetTop - 70, behavior: "smooth" });
  }

  function renderKpis() {
    const counts = countCategories(filtered);
    const top = CATEGORY_ORDER.map((category) => [category, counts[category] || 0]).sort(
      (a, b) => b[1] - a[1],
    )[0];
    const distinctive = filtered.filter((record) => record.category !== "literal").length;
    const human = filtered.filter((record) => record.human_checked).length;
    elements.kpiFiltered.textContent = formatNumber(filtered.length);
    elements.kpiTop.textContent = top && top[1]
      ? `${Math.round((top[1] / filtered.length) * 100)}%`
      : "0%";
    elements.kpiTopNote.textContent = top && top[1] ? categoryLabel(top[0]) : "—";
    elements.kpiDistinct.textContent = formatNumber(distinctive);
    elements.kpiDistinctNote.textContent =
      filtered.length ? `${((distinctive / filtered.length) * 100).toFixed(1)}%` : "0%";
    elements.kpiHuman.textContent = formatNumber(human);
    elements.kpiHumanNote.textContent =
      getLang() === "zh"
        ? `${formatNumber(human)} / 500 已個人核對`
        : `${formatNumber(human)} / 500 personally verified`;
    elements.kpiConfidence.textContent = filtered.length
      ? `${Math.round(
          (filtered.reduce((sum, record) => sum + record.coding_confidence, 0) / filtered.length) *
            100,
        )}%`
      : "0%";
  }

  function countCategories(rows) {
    const counts = Object.fromEntries(CATEGORY_ORDER.map((category) => [category, 0]));
    rows.forEach((record) => {
      counts[record.category] = (counts[record.category] || 0) + 1;
    });
    return counts;
  }

  function renderDonut() {
    const host = elements.donut;
    if (!filtered.length) {
      host.innerHTML = `<div class="empty-state">${getLang() === "zh" ? "沒有符合條件的片名。" : "No titles match these filters."}</div>`;
      elements.donutLegend.innerHTML = "";
      return;
    }
    const counts = countCategories(filtered);
    const total = filtered.length;
    const active = CATEGORY_ORDER.filter((category) => counts[category] > 0);
    let angle = -Math.PI / 2;
    const paths = active.map((category) => {
      const value = counts[category];
      const next = angle + (value / total) * Math.PI * 2;
      const geometry = value === total ? null : arcPath(120, 120, 94, angle, next);
      angle = next;
      if (!geometry) {
        return `<circle cx="120" cy="120" r="47" fill="none" stroke="${COLORS[category]}" stroke-width="88" class="donut-segment" data-category="${category}" tabindex="0" role="button" aria-label="${escapeHTML(categoryLabel(category))}: ${value}"></circle>`;
      }
      return `<path d="${geometry}" fill="${COLORS[category]}" class="donut-segment" data-category="${category}" tabindex="0" role="button" aria-label="${escapeHTML(categoryLabel(category))}: ${value}"></path>`;
    });
    host.innerHTML = `
      <div class="donut-layout">
        <div class="donut-wrap">
          <svg viewBox="0 0 240 240" width="100%" role="img" aria-label="${getLang() === "zh" ? "四類片名策略比例圖" : "Donut chart of four title strategies"}">
            <circle cx="120" cy="120" r="94" fill="none" stroke="#eee7fb" stroke-width="52"></circle>
            ${paths.join("")}
          </svg>
          <div class="donut-center"><strong>${formatNumber(total)}</strong><span>${getLang() === "zh" ? "個片名" : "titles"}</span></div>
        </div>
        <div class="legend" id="donutLegend"></div>
      </div>`;
    elements.donutLegend = host.querySelector("#donutLegend");
    elements.donutLegend.innerHTML = CATEGORY_ORDER.map((category) => {
      const value = counts[category] || 0;
      return `
        <button data-set-category="${category}" style="--swatch:${COLORS[category]}">
          <span class="legend-swatch"></span>
          <strong>${escapeHTML(categoryLabel(category))}</strong>
          <span class="legend-value">${formatNumber(value)}</span>
        </button>`;
    }).join("");
    host.querySelectorAll(".donut-segment").forEach((segment) => {
      segment.addEventListener("click", () => setCategory(segment.dataset.category));
      segment.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") setCategory(segment.dataset.category);
      });
      segment.addEventListener("mousemove", (event) => {
        const category = segment.dataset.category;
        const value = counts[category];
        tip.show(
          event,
          `<strong>${escapeHTML(categoryLabel(category))}</strong><br>${formatNumber(value)} · ${((value / total) * 100).toFixed(1)}%`,
        );
      });
      segment.addEventListener("mouseleave", tip.hide);
    });
  }

  function arcPath(cx, cy, radius, start, end) {
    const largeArc = end - start > Math.PI ? 1 : 0;
    const x1 = cx + radius * Math.cos(start);
    const y1 = cy + radius * Math.sin(start);
    const x2 = cx + radius * Math.cos(end);
    const y2 = cy + radius * Math.sin(end);
    return `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} L ${cx} ${cy} Z`;
  }

  function renderTreemap() {
    const host = elements.treemap;
    if (!filtered.length) {
      host.innerHTML = `<div class="empty-state">${getLang() === "zh" ? "沒有符合條件的片名。" : "No titles match these filters."}</div>`;
      return;
    }
    const grouped = new Map();
    filtered.forEach((record) => {
      const category = record.category;
      if (!grouped.has(category)) grouped.set(category, new Map());
      const sub = record.subcategory || "Other";
      grouped.get(category).set(sub, (grouped.get(category).get(sub) || 0) + 1);
    });
    const categories = [...grouped.entries()]
      .map(([category, submap]) => ({
        category,
        value: [...submap.values()].reduce((sum, value) => sum + value, 0),
        children: consolidateSmallPatterns([...submap.entries()]),
      }))
      .sort((a, b) => b.value - a.value);
    const width = 760;
    const height = 320;
    layoutSlices(categories, 0, 0, width, height, true);
    const cells = [];
    let index = 0;
    categories.forEach((category) => {
      layoutSlices(category.children, category.x, category.y, category.w, category.h, false);
      category.children.forEach((child) => {
        const color = COLORS[category.category];
        const opacity = 0.3 + Math.min(0.6, 0.18 + child.value / Math.max(10, category.value));
        const showLabel = child.w > 58 && child.h > 28;
        cells.push(`
          <g class="treemap-cell" data-set-category="${category.category}" tabindex="0" role="button" aria-label="${escapeHTML(categoryLabel(category.category))}, ${escapeHTML(child.name)}: ${child.value}">
            <rect x="${child.x + 2}" y="${child.y + 2}" width="${Math.max(1, child.w - 4)}" height="${Math.max(1, child.h - 4)}" fill="${color}" fill-opacity="${opacity}" stroke="#fffdf8" stroke-width="2"></rect>
            ${showLabel ? `<text x="${child.x + 8}" y="${child.y + 18}" fill="${opacity > 0.55 ? "#fffdfa" : "#19172f"}" font-size="11" font-family="Avenir Next, sans-serif" pointer-events="none">${escapeHTML(shorten(child.name, Math.max(6, Math.floor(child.w / 14))))}</text>` : ""}
          </g>
        `);
        index += 1;
      });
      if (category.w > 70) {
        cells.push(`<text x="${category.x + 7}" y="${category.y + category.h - 8}" fill="#19172f" font-size="11" font-weight="700" font-family="Iowan Old Style, serif" pointer-events="none">${escapeHTML(shorten(categoryLabel(category.category), Math.max(8, Math.floor(category.w / 12))))}</text>`);
      }
    });
    host.innerHTML = `<svg class="treemap" viewBox="0 0 ${width} ${height}" role="img" aria-label="${getLang() === "zh" ? "片名策略與子模式樹狀圖" : "Treemap of title strategies and subpatterns"}">${cells.join("")}</svg>`;
    host.querySelectorAll(".treemap-cell").forEach((cell) => {
      const cat = cell.dataset.setCategory;
      const label = cell.getAttribute("aria-label");
      cell.addEventListener("click", () => setCategory(cat));
      cell.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") setCategory(cat);
      });
      cell.addEventListener("mousemove", (event) => tip.show(event, escapeHTML(label)));
      cell.addEventListener("mouseleave", tip.hide);
    });
  }

  function consolidateSmallPatterns(entries) {
    const children = entries
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
    if (children.length <= 5) return children;
    const major = children.filter((child) => child.value >= 2);
    const minor = children.filter((child) => child.value < 2);
    if (!major.length || !minor.length) return children;
    return [
      ...major,
      {
        name: getLang() === "zh" ? "其他子模式" : "Other subpatterns",
        value: minor.reduce((sum, child) => sum + child.value, 0),
      },
    ];
  }

  function layoutSlices(items, x, y, width, height, vertical) {
    const total = items.reduce((sum, item) => sum + item.value, 0) || 1;
    let offset = vertical ? x : y;
    items.forEach((item) => {
      const share = item.value / total;
      if (vertical) {
        item.x = offset;
        item.y = y;
        item.w = width * share;
        item.h = height;
        offset += item.w;
      } else {
        item.x = x;
        item.y = offset;
        item.w = width;
        item.h = height * share;
        offset += item.h;
      }
    });
  }

  function shorten(value, max) {
    return value.length > max ? `${value.slice(0, Math.max(1, max - 1))}…` : value;
  }

  function topN(map, limit) {
    return [...map.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, limit)
      .map(([name, count]) => ({ name, count }));
  }

  function sourceWords(text) {
    return [
      ...new Set(
        (text.toLocaleLowerCase().match(/[a-z][a-z'-]{3,}/g) || []).filter(
          (word) => !STOPWORDS.has(word),
        ),
      ),
    ];
  }

  function chineseTerms(text) {
    const runs = text.match(/[\u3400-\u9fff]+/g) || [];
    const terms = new Set();
    runs.forEach((run) => {
      for (let i = 0; i < run.length - 1; i += 1) terms.add(run.slice(i, i + 2));
    });
    return [...terms].filter((term) => !CJK_STOPWORDS.has(term));
  }

  function renderNetwork() {
    const host = elements.network;
    if (!filtered.length) {
      host.innerHTML = `<div class="empty-state">${getLang() === "zh" ? "沒有可顯示的片名。" : "No linked titles to display."}</div>`;
      return;
    }
    const englishCounts = new Map();
    const chineseCounts = new Map();
    filtered.forEach((record) => {
      sourceWords(record.source_text).forEach((word) => englishCounts.set(word, (englishCounts.get(word) || 0) + 1));
      chineseTerms(record.analysis_target).forEach((term) => chineseCounts.set(term, (chineseCounts.get(term) || 0) + 1));
    });
    const limit = Number(elements.networkTop.value);
    const threshold = Number(elements.networkWeight.value);
    const english = topN(englishCounts, limit);
    const chinese = topN(chineseCounts, Math.min(limit, 8));
    const edgeMap = new Map();
    filtered.forEach((record) => {
      const words = sourceWords(record.source_text);
      const chineseInTitle = chineseTerms(record.analysis_target);
      english.forEach((wordNode) => {
        if (!words.includes(wordNode.name)) return;
        chinese.forEach((chineseNode) => {
          if (!chineseInTitle.includes(chineseNode.name)) return;
          const key = `${wordNode.name}\u0000${chineseNode.name}`;
          edgeMap.set(key, (edgeMap.get(key) || 0) + 1);
        });
      });
    });
    const edges = [...edgeMap.entries()]
      .map(([key, weight]) => {
        const [englishTerm, chineseTerm] = key.split("\u0000");
        return { englishTerm, chineseTerm, weight };
      })
      .filter((edge) => edge.weight >= threshold)
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 90);
    const width = 760;
    const height = 390;
    const leftX = 110;
    const rightX = width - 110;
    const margin = 32;
    const nodeMap = new Map();
    english.forEach((node, index) => {
      nodeMap.set(node.name, {
        ...node,
        side: "english",
        x: leftX,
        y: margin + ((height - margin * 2) * (index + 0.5)) / Math.max(1, english.length),
      });
    });
    chinese.forEach((node, index) => {
      nodeMap.set(node.name, {
        ...node,
        side: "chinese",
        x: rightX,
        y: margin + ((height - margin * 2) * (index + 0.5)) / Math.max(1, chinese.length),
      });
    });
    elements.networkWeightValue.textContent = threshold;
    elements.networkTopValue.textContent = limit;
    if (!edges.length) {
      host.innerHTML = `<div class="empty-state">${getLang() === "zh" ? "提高詞彙數或降低連線門檻以顯示關係。" : "Increase top terms or lower the link threshold to reveal links."}</div>`;
      return;
    }
    const lineMarkup = edges.map((edge) => {
      const a = nodeMap.get(edge.englishTerm);
      const b = nodeMap.get(edge.chineseTerm);
      const midX = (a.x + b.x) / 2;
      const active =
        state.term &&
        (edge.englishTerm.toLocaleLowerCase() === state.term.toLocaleLowerCase() ||
          edge.chineseTerm === state.term);
      return `<path d="M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}" fill="none" stroke="${active ? "#e44762" : "#655f79"}" stroke-opacity="${active ? 0.85 : 0.22}" stroke-width="${Math.min(5, 0.7 + edge.weight * 0.55)}"><title>${escapeHTML(edge.englishTerm)} ↔ ${escapeHTML(edge.chineseTerm)}: ${edge.weight}</title></path>`;
    });
    const nodeMarkup = [...nodeMap.values()].map((node) => {
      const radius = Math.min(17, 5 + Math.log2(node.count + 1) * 2.5);
      const active = state.term && node.name.toLocaleLowerCase() === state.term.toLocaleLowerCase();
      const anchor = node.side === "english" ? "end" : "start";
      const labelX = node.side === "english" ? node.x - radius - 7 : node.x + radius + 7;
      const label = shorten(node.name, 21);
      return `
        <g class="chart-node" data-term="${escapeHTML(node.name)}" data-side="${node.side}" tabindex="0" role="button" aria-label="${escapeHTML(node.name)}: ${node.count}">
          <circle cx="${node.x}" cy="${node.y}" r="${radius}" fill="${node.side === "english" ? "#efa329" : "#2878da"}" stroke="${active ? "#e44762" : "#fffdfa"}" stroke-width="${active ? 3 : 2}"></circle>
          <text x="${labelX}" y="${node.y + 4}" text-anchor="${anchor}" fill="#19172f" font-size="10.5" font-family="Avenir Next, sans-serif">${escapeHTML(label)}</text>
        </g>`;
    });
    host.innerHTML = `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${getLang() === "zh" ? "英文片名詞彙與中文片名用語的共同出現網絡" : "Co-occurrence network linking English title words to Chinese title terms"}">
        <text x="${leftX}" y="15" text-anchor="middle" fill="#655f79" font-size="10" font-family="Avenir Next, sans-serif">${getLang() === "zh" ? "英文片名詞彙" : "English title words"}</text>
        <text x="${rightX}" y="15" text-anchor="middle" fill="#655f79" font-size="10" font-family="Avenir Next, sans-serif">${getLang() === "zh" ? "中文譯名用語" : "Chinese title terms"}</text>
        ${lineMarkup.join("")}
        ${nodeMarkup.join("")}
      </svg>
      <span class="network-hint">${getLang() === "zh" ? "點擊詞語即以此搜尋；線條粗細代表共同出現次數。" : "Click a term to search it; thicker links mean more shared titles."}</span>`;
    host.querySelectorAll(".chart-node").forEach((node) => {
      node.addEventListener("click", () => selectTerm(node.dataset.term));
      node.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") selectTerm(node.dataset.term);
      });
      node.addEventListener("mousemove", (event) => {
        const value = nodeMap.get(node.dataset.term);
        tip.show(event, `<strong>${escapeHTML(value.name)}</strong><br>${formatNumber(value.count)} ${getLang() === "zh" ? "個標題" : "titles"}`);
      });
      node.addEventListener("mouseleave", tip.hide);
    });
  }

  function renderKwic() {
    if (!filtered.length) {
      elements.kwicList.innerHTML = `<div class="empty-state">${getLang() === "zh" ? "沒有可顯示的詞彙。" : "No concordance terms available."}</div>`;
      elements.kwicTerm.innerHTML = "";
      return;
    }
    const englishCounts = new Map();
    const chineseCounts = new Map();
    filtered.forEach((record) => {
      sourceWords(record.source_text).forEach((word) => englishCounts.set(word, (englishCounts.get(word) || 0) + 1));
      chineseTerms(record.analysis_target).forEach((term) => chineseCounts.set(term, (chineseCounts.get(term) || 0) + 1));
    });
    const options = [
      ...topN(englishCounts, 18).map((item) => ({ ...item, language: "en" })),
      ...topN(chineseCounts, 18).map((item) => ({ ...item, language: "zh" })),
    ];
    if (!options.length) {
      elements.kwicList.innerHTML = `<div class="empty-state">${getLang() === "zh" ? "沒有可顯示的詞彙。" : "No concordance terms available."}</div>`;
      return;
    }
    const term =
      state.term && options.some((option) => option.name === state.term)
        ? state.term
        : options[0].name;
    elements.kwicTerm.innerHTML = options
      .map(
        (option) =>
          `<option value="${escapeHTML(option.name)}" ${option.name === term ? "selected" : ""}>${option.language === "zh" ? "中文" : "EN"} · ${escapeHTML(option.name)} (${option.count})</option>`,
      )
      .join("");
    const matches = filtered
      .filter(
        (record) =>
          record.source_text.toLocaleLowerCase().includes(term.toLocaleLowerCase()) ||
          record.target_text.toLocaleLowerCase().includes(term.toLocaleLowerCase()),
      )
      .slice(0, 30);
    elements.kwicList.innerHTML = matches.length
      ? matches
          .map(
            (record) => `
              <div class="kwic-row">
                <div class="kwic-source">${highlight(record.source_text, term)}</div>
                <div class="kwic-target">${highlight(record.target_text, term)}</div>
                ${categoryChip(record)}
              </div>`,
          )
          .join("")
      : `<div class="empty-state">${getLang() === "zh" ? "沒有符合此詞彙的片名。" : "No titles contain this term."}</div>`;
    elements.kwicList.querySelectorAll("[data-term]").forEach((mark) => {
      mark.addEventListener("click", () => selectTerm(mark.dataset.term));
    });
  }

  function highlight(text, term) {
    const escaped = escapeHTML(text);
    const safeTerm = escapeHTML(term);
    if (!safeTerm) return escaped;
    const regex = new RegExp(escapeRegExp(safeTerm), "gi");
    return escaped.replace(
      regex,
      (match) => `<mark data-term="${escapeHTML(term)}" tabindex="0" role="button">${match}</mark>`,
    );
  }

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function renderTable() {
    const rows = [...filtered].sort((a, b) => {
      const field = state.sort;
      const aValue = field === "category" ? categoryLabel(a.category) : a[field] || "";
      const bValue = field === "category" ? categoryLabel(b.category) : b[field] || "";
      return aValue.localeCompare(bValue, getLang() === "zh" ? "zh-Hant" : "en", {
        sensitivity: "base",
        numeric: true,
      }) * (state.direction === "asc" ? 1 : -1);
    });
    elements.tableCount.textContent =
      getLang() === "zh" ? `${rows.length} 筆記錄` : `${rows.length} records`;
    elements.filmsBody.innerHTML = rows
      .map(
        (record) => `
          <tr>
            <td><div class="title-en">${escapeHTML(record.source_text)}</div></td>
            <td><div class="title-zh">${escapeHTML(record.target_text)}</div></td>
            <td>${categoryChip(record)}<div class="title-zh">${escapeHTML(record.subcategory || "")}</div></td>
            <td>${record.human_checked ? "yes" : "no"}</td>
            <td><a class="source-link" href="${escapeHTML(record.source_url)}" target="_blank" rel="noreferrer">${getLang() === "zh" ? "來源 ↗" : "Source ↗"}</a></td>
          </tr>`,
      )
      .join("");
    const arrow = (field) => (state.sort === field ? (state.direction === "asc" ? " ↑" : " ↓") : "");
    elements.sortSource.textContent = `${getLang() === "zh" ? "英文片名" : "Original title"}${arrow("source_text")}`;
    elements.sortTarget.textContent = `${getLang() === "zh" ? "香港譯名" : "Hong Kong title"}${arrow("target_text")}`;
    elements.sortCategory.textContent = `${getLang() === "zh" ? "分類" : "Category"}${arrow("category")}`;
  }

  function setCategory(category) {
    state.category = category && category !== "all" ? category : "all";
    elements.category.value = state.category;
    render();
  }

  function selectTerm(term) {
    state.term = term;
    state.q = term;
    elements.search.value = term;
    render();
    document.querySelector("#explorer").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function downloadCSV() {
    const fields = [
      "id",
      "source_text",
      "target_text",
      "category",
      "subcategory",
      "human_checked",
      "source_url",
      "category_reason",
      "coding_confidence",
    ];
    const csvEscape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const lines = [fields.join(",")];
    filtered.forEach((record) => {
      lines.push(fields.map((field) => csvEscape(record[field])).join(","));
    });
    const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "hong-kong-title-translations-filtered.csv";
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(link.href);
  }

  function bindEvents() {
    elements.search.addEventListener("input", () => {
      state.q = elements.search.value.trim();
      state.term = "";
      render();
    });
    elements.category.addEventListener("change", () => {
      state.category = elements.category.value;
      render();
    });
    elements.human.addEventListener("change", () => {
      state.human = elements.human.value;
      render();
    });
    elements.reset.addEventListener("click", () => {
      state.q = "";
      state.category = "all";
      state.human = "all";
      state.term = "";
      elements.search.value = "";
      elements.category.value = "all";
      elements.human.value = "all";
      render();
    });
    elements.share.addEventListener("click", async () => {
      const button = elements.share;
      const original = button.dataset[getLang() === "zh" ? "zh" : "en"];
      try {
        await navigator.clipboard.writeText(window.location.href);
        button.textContent = getLang() === "zh" ? "已複製連結" : "Link copied";
      } catch {
        button.textContent = getLang() === "zh" ? "請複製網址" : "Copy this URL";
      }
      setTimeout(() => {
        button.textContent = original;
      }, 1600);
    });
    elements.exportCSV.addEventListener("click", downloadCSV);
    elements.networkTop.addEventListener("input", renderNetwork);
    elements.networkWeight.addEventListener("input", renderNetwork);
    elements.kwicTerm.addEventListener("change", () => {
      state.term = elements.kwicTerm.value;
      renderNetwork();
      renderKwic();
      syncURL();
    });
    [elements.sortSource, elements.sortTarget, elements.sortCategory].forEach((button) => {
      button.addEventListener("click", () => {
        const field = button.dataset.sort;
        if (state.sort === field) state.direction = state.direction === "asc" ? "desc" : "asc";
        else {
          state.sort = field;
          state.direction = "asc";
        }
        renderTable();
      });
    });
    document.addEventListener("click", (event) => {
      const categoryButton = event.target.closest("[data-set-category]");
      if (categoryButton) {
        event.preventDefault();
        setCategory(categoryButton.dataset.setCategory || "all");
      }
    });
    document.addEventListener("languagechange", () => render());
    window.addEventListener("popstate", () => {
      parseState();
      render();
    });
  }

  async function init() {
    Object.assign(elements, {
      search: document.querySelector("#search"),
      category: document.querySelector("#categoryFilter"),
      human: document.querySelector("#humanFilter"),
      reset: document.querySelector("#resetFilters"),
      share: document.querySelector("#shareView"),
      explorer: document.querySelector("#explorer"),
      resultCount: document.querySelector("#resultCount"),
      progressText: document.querySelector("#progressText"),
      kpiFiltered: document.querySelector("#kpiFiltered"),
      kpiTop: document.querySelector("#kpiTop"),
      kpiTopNote: document.querySelector("#kpiTopNote"),
      kpiDistinct: document.querySelector("#kpiDistinct"),
      kpiDistinctNote: document.querySelector("#kpiDistinctNote"),
      kpiHuman: document.querySelector("#kpiHuman"),
      kpiHumanNote: document.querySelector("#kpiHumanNote"),
      kpiConfidence: document.querySelector("#kpiConfidence"),
      donut: document.querySelector("#donutChart"),
      donutLegend: null,
      treemap: document.querySelector("#treemapChart"),
      network: document.querySelector("#networkChart"),
      networkTop: document.querySelector("#networkTop"),
      networkWeight: document.querySelector("#networkWeight"),
      networkTopValue: document.querySelector("#networkTopValue"),
      networkWeightValue: document.querySelector("#networkWeightValue"),
      kwicTerm: document.querySelector("#kwicTerm"),
      kwicList: document.querySelector("#kwicList"),
      filmsBody: document.querySelector("#filmsBody"),
      tableCount: document.querySelector("#tableCount"),
      exportCSV: document.querySelector("#exportCSV"),
      sortSource: document.querySelector('[data-sort="source_text"]'),
      sortTarget: document.querySelector('[data-sort="target_text"]'),
      sortCategory: document.querySelector('[data-sort="category"]'),
    });
    try {
      const response = await fetch("data/films.json");
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      records = await response.json();
      parseState();
      bindEvents();
      render();
    } catch (error) {
      document.querySelector("#appError").hidden = false;
      document.querySelector("#appError").textContent = `Could not load the corpus data: ${error.message}`;
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
