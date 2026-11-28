
(() => {
  if (window.__gramSaathiGuidedFrontendV1) return;
  window.__gramSaathiGuidedFrontendV1 = true;

  const STEPS = [
    {
      title: "Where is this land?",
      short: "Location",
      desc: "Start with the place. Match the village, tehsil and district exactly as printed on the paper.",
      keys: ["village", "tehsil", "district"]
    },
    {
      title: "Identify the record",
      short: "Record numbers",
      desc: "These numbers help identify the land parcel. Check every digit, slash and letter carefully.",
      keys: ["year", "khewat", "khatauni", "khasra"]
    },
    {
      title: "Land and people",
      short: "Ownership",
      desc: "Check the area, unit, recorded names and shares. Do not guess a missing name or percentage.",
      keys: ["area", "unit", "owner", "share", "landuse"]
    },
    {
      title: "Anything written in the notes?",
      short: "Remarks",
      desc: "Read the remarks exactly as shown. A pending mutation or note should be checked, not interpreted as a final decision.",
      keys: ["remark"]
    }
  ];

  const GROUPS = [
    ["village", "गाँव", "village"],
    ["tehsil", "तहसील", "tehsil"],
    ["district", "जिला", "district"],
    ["year", "record year", "वर्ष", "year"],
    ["khewat", "khata", "खाता", "khewat"],
    ["khatauni", "खतौनी", "khatauni"],
    ["khasra", "survey", "खसरा", "khasra"],
    ["area", "क्षेत्रफल", "area"],
    ["unit", "इकाई", "unit"],
    ["owner", "मालिक", "recorded owner", "owner"],
    ["share", "हिस्सा", "share"],
    ["land use", "भूमि उपयोग", "landuse"],
    ["remark", "टिप्पणी", "remarks", "remark"]
  ];

  function normalise(value) {
    return (value || "").toString().toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, " ").trim();
  }

  function getLabel(card) {
    const label = card.querySelector('span[class*="font-medium"]') ||
      card.querySelector("div.flex span");
    return normalise(label ? label.textContent : card.textContent.split(/\n/)[0]);
  }

  function fieldGroup(card) {
    const label = getLabel(card);
    for (const aliases of GROUPS) {
      const step = aliases[aliases.length - 1];
      if (aliases.slice(0, -1).some(alias => label.includes(normalise(alias)))) {
        return step;
      }
    }
    return "landuse";
  }

  function getStepIndex(card) {
    const key = card.dataset.gsGuideGroup || fieldGroup(card);
    const index = STEPS.findIndex(step => step.keys.includes(key));
    return index < 0 ? 2 : index;
  }

  function findRecordGrid(root) {
    const candidates = [...root.querySelectorAll('div[class*="md:grid-cols-2"]')];
    for (const grid of candidates) {
      const cards = [...grid.children].filter(child =>
        child.querySelector("input") &&
        child.className &&
        typeof child.className === "string" &&
        child.className.includes("rounded-2xl")
      );
      if (cards.length < 5) continue;

      let ancestor = grid.parentElement;
      let matchesTitle = false;
      for (let depth = 0; ancestor && depth < 7; depth++, ancestor = ancestor.parentElement) {
        const text = normalise(ancestor.textContent);
        if (text.includes("in your case") || text.includes("आपके केस में")) {
          matchesTitle = true;
          break;
        }
      }
      if (matchesTitle) return { grid, cards };
    }
    return null;
  }

  function isChecked(card) {
    const badge = [...card.querySelectorAll("span")].map(x => x.textContent || "").join(" ");
    return /confirmed|self entered|you entered|manually entered/i.test(badge);
  }

  function currentStep(grid) {
    const parsed = Number(grid.dataset.gsCurrentStep || "0");
    return Math.max(0, Math.min(STEPS.length - 1, Number.isFinite(parsed) ? parsed : 0));
  }

  function addGuide(grid, cards) {
    cards.forEach(card => {
      card.dataset.gsGuideGroup = fieldGroup(card);
      card.classList.add("gs-record-guide-field");
    });

    const guide = document.createElement("div");
    guide.className = "gs-record-guide";
    guide.innerHTML =
      '<div class="gs-record-guide-heading">' +
        '<div class="gs-record-guide-intro">' +
          '<span class="gs-record-guide-eyebrow">LET’S CHECK IT TOGETHER</span>' +
          '<h3>Review your land record</h3>' +
          '<p>We’ll go through it in four small steps. You can change anything that does not match your paper.</p>' +
        '</div>' +
        '<div class="gs-record-guide-progress-card">' +
          '<strong class="gs-record-guide-progress-number">01 / 04</strong>' +
          '<span>STEP</span>' +
        '</div>' +
      '</div>' +
      '<div class="gs-record-guide-track"><span></span></div>' +
      '<div class="gs-record-guide-tabs" role="tablist" aria-label="Record review steps">' +
        STEPS.map((step, index) =>
          '<button type="button" class="gs-record-guide-tab" data-step-index="' + index + '" role="tab" aria-selected="' + (index === 0 ? "true" : "false") + '">' +
            '<span class="gs-record-guide-tab-number">' + (index + 1) + '</span>' +
            '<span class="gs-record-guide-tab-label">' + step.short + '</span>' +
          '</button>'
        ).join("") +
      '</div>' +
      '<div class="gs-record-guide-instruction">' +
        '<div class="gs-record-guide-step-icon">01</div>' +
        '<div class="gs-record-guide-step-copy"><span class="gs-record-guide-step-kicker">STEP 1 · LOCATION</span><h4>Where is this land?</h4><p>Start with the place. Match the village, tehsil and district exactly as printed on the paper.</p></div>' +
      '</div>' +
      '<div class="gs-record-guide-status">' +
        '<span class="gs-record-guide-status-dot"></span>' +
        '<span class="gs-record-guide-status-text">Checking your entries…</span>' +
        '<span class="gs-record-guide-status-count">0 of 3 filled</span>' +
      '</div>' +
      '<div class="gs-record-guide-footer">' +
        '<span class="gs-record-guide-hint">Tip: Keep the original paper beside you while checking.</span>' +
        '<div class="gs-record-guide-actions">' +
          '<button type="button" class="gs-record-guide-prev" disabled>Back</button>' +
          '<button type="button" class="gs-record-guide-next">Continue <span aria-hidden="true">→</span></button>' +
        '</div>' +
      '</div>';

    guide.querySelectorAll("[data-step-index]").forEach(button => {
      button.addEventListener("click", () => setStep(grid, cards, Number(button.dataset.stepIndex)));
    });
    guide.querySelector(".gs-record-guide-prev").addEventListener("click", () => {
      setStep(grid, cards, currentStep(grid) - 1);
    });
    guide.querySelector(".gs-record-guide-next").addEventListener("click", () => {
      const index = currentStep(grid);
      if (index < STEPS.length - 1) {
        setStep(grid, cards, index + 1);
      } else {
        const docPanels = [...document.querySelectorAll("#root section")].filter(section => {
          const title = section.querySelector("header h3");
          const value = title ? (title.textContent || "").trim() : "";
          return /^(documents|दस्तावेज़)\s*\(\d+\)$/i.test(value);
        });
        const docPanel = docPanels[docPanels.length - 1];
        if (docPanel) {
          docPanel.id = "gs-document-list-panel";
          docPanel.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    });

    grid.insertAdjacentElement("beforebegin", guide);
    grid.dataset.gsGuideVersion = "1";
    grid.dataset.gsCurrentStep = "0";
    grid.classList.add("gs-record-guide-grid");

    setStep(grid, cards, 0);
  }

  function setStep(grid, cards, index) {
    index = Math.max(0, Math.min(STEPS.length - 1, index));
    grid.dataset.gsCurrentStep = String(index);
    const step = STEPS[index];
    const guide = grid.previousElementSibling && grid.previousElementSibling.classList.contains("gs-record-guide")
      ? grid.previousElementSibling : grid.parentElement.querySelector(".gs-record-guide");
    if (!guide) return;

    cards.forEach(card => {
      const visible = getStepIndex(card) === index;
      card.classList.toggle("gs-guided-hidden", !visible);
    });

    const count = cards.filter(card => getStepIndex(card) === index);
    const filled = count.filter(card => {
      const input = card.querySelector("input");
      return input && input.value.trim();
    }).length;
    const checked = count.filter(isChecked).length;

    guide.querySelector(".gs-record-guide-progress-number").textContent =
      String(index + 1).padStart(2, "0") + " / 04";
    guide.querySelector(".gs-record-guide-track span").style.width =
      ((index + 1) / STEPS.length * 100) + "%";
    guide.querySelector(".gs-record-guide-step-icon").textContent =
      String(index + 1).padStart(2, "0");
    guide.querySelector(".gs-record-guide-step-kicker").textContent =
      "STEP " + (index + 1) + " · " + step.short.toUpperCase();
    guide.querySelector(".gs-record-guide-step-copy h4").textContent = step.title;
    guide.querySelector(".gs-record-guide-step-copy p").textContent = step.desc;
    guide.querySelector(".gs-record-guide-status-text").textContent =
      checked === count.length && count.length
        ? "This section is checked"
        : (count.length - checked) + " value" + (count.length - checked === 1 ? "" : "s") + " still need your review";
    guide.querySelector(".gs-record-guide-status-count").textContent =
      filled + " of " + count.length + " filled";

    guide.querySelectorAll("[data-step-index]").forEach(button => {
      const i = Number(button.dataset.stepIndex);
      button.classList.toggle("is-current", i === index);
      button.classList.toggle("is-past", i < index);
      button.setAttribute("aria-selected", i === index ? "true" : "false");
      const number = button.querySelector(".gs-record-guide-tab-number");
      if (number) number.textContent = i < index ? "✓" : String(i + 1);
    });
    guide.querySelector(".gs-record-guide-prev").disabled = index === 0;
    const next = guide.querySelector(".gs-record-guide-next");
    next.innerHTML = index === STEPS.length - 1
      ? 'Continue to documents <span aria-hidden="true">→</span>'
      : 'Continue <span aria-hidden="true">→</span>';

    guide.setAttribute("data-current-step", String(index + 1));
  }

  function refreshRecordGuide(root) {
    const found = findRecordGrid(root);
    if (!found) return;
    const { grid, cards } = found;
    const alreadyBuilt = grid.dataset.gsGuideVersion === "1";
    if (!alreadyBuilt) {
      addGuide(grid, cards);
      return;
    }
    const needsTagging = cards.some(card => !card.dataset.gsGuideGroup);
    if (!needsTagging) {
      // Do not call setStep from the observer when the guide is already built.
      // setStep updates text nodes; re-running it here creates a MutationObserver
      // feedback loop that can stall route navigation.
      return;
    }
    cards.forEach(card => {
      card.dataset.gsGuideGroup = fieldGroup(card);
      card.classList.add("gs-record-guide-field");
    });
    grid.classList.add("gs-record-guide-grid");
    setStep(grid, cards, currentStep(grid));
  }

  function refreshCTA(root) {
    const headings = [...root.querySelectorAll("h2")];
    const heading = headings.find(el => /start with/i.test(el.textContent || ""));
    if (!heading) return;
    const card = heading.parentElement;
    if (!card) return;
    card.classList.add("gs-home-final-cta");
    const actions = [...card.children].find(el =>
      el !== heading && el.tagName === "DIV" &&
      el.querySelectorAll("a,button").length >= 2
    ) || heading.nextElementSibling;
    if (actions && actions.tagName === "DIV") {
      actions.classList.add("gs-home-final-actions");
      const layout = {
        display: "flex",
        width: "max-content",
        "max-width": "100%",
        height: "auto",
        "min-height": "0",
        padding: "0",
        margin: "28px 0 0",
        background: "transparent",
        border: "0",
        "border-radius": "0",
        "box-shadow": "none",
        overflow: "visible"
      };
      Object.entries(layout).forEach(([key, value]) => actions.style.setProperty(key, value, "important"));
    }
  }

  function refresh() {
    const root = document.getElementById("root");
    if (!root) return;
    refreshRecordGuide(root);
    refreshCTA(root);
  }

  document.addEventListener("input", event => {
    const grid = event.target && event.target.closest && event.target.closest(".gs-record-guide-grid");
    if (!grid) return;
    const found = findRecordGrid(document.getElementById("root"));
    if (found && grid.dataset.gsGuideVersion === "1") {
      setStep(grid, found.cards, currentStep(grid));
    }
  }, true);

  function start() {
    refresh();
    const root = document.getElementById("root");
    if (root) {
      let queued = false;
      const observer = new MutationObserver((records) => {
        const relevant = records.some(record => {
          const target = record.target;
          if (target && target.closest && target.closest(".gs-record-guide")) return false;
          return [...record.addedNodes, ...record.removedNodes].some(node => {
            if (node.nodeType !== 1) return false;
            return node.matches?.("#top, .gs-record-guide-grid, [class*='md:grid-cols-2']") ||
              node.querySelector?.("#top, .gs-record-guide-grid, [class*='md:grid-cols-2']");
          });
        });
        if (!relevant || queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; refresh(); });
      });
      observer.observe(root, { childList: true, subtree: true });
    }
    window.addEventListener("popstate", () => setTimeout(refresh, 100));
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
