(() => {
  if (window.__gramSaathiHomepageRefresh) return;
  window.__gramSaathiHomepageRefresh = true;
  const ROOT_ID = "root";

  function installHero(root) {
    const top = root.querySelector("#top");
    if (!top) return;
    top.classList.add("gs-home-hero");

    const heading = top.querySelector("h1");
    const content = heading ? heading.closest("div.relative.mx-auto") : null;
    let lead = null;
    if (content) {
      content.classList.add("gs-home-content");
      const kicker = content.querySelector("p");
      if (kicker) kicker.classList.add("gs-home-kicker");
      lead = content.querySelector("div.mt-12.grid");
      if (lead) lead.classList.add("gs-home-lead");
    }

    const grid = heading && heading.parentElement;
    if (grid && grid.children.length > 1) grid.children[1].classList.add("gs-home-source-stat");

    let art = top.querySelector(".gs-home-hero-art");
    if (!art) {
      art = document.createElement("div");
      art.className = "gs-home-hero-art";
      art.setAttribute("role", "group");
      art.setAttribute("aria-label", "India state network connected to the Gसाह logo");
      art.innerHTML =
        '<div class="gs-india-hero-stage" aria-label="India network map">' +
          '<div class="gs-india-hero-loading"></div>' +
        '</div>';
    }

    const mobile = window.matchMedia && window.matchMedia("(max-width: 760px)").matches;
    if (mobile && content && grid) {
      if (grid.nextElementSibling !== art) grid.insertAdjacentElement("afterend", art);
    } else if (art.parentElement !== top) {
      top.appendChild(art);
    } else if (!art.parentElement) {
      top.appendChild(art);
    }
  }


  function installPrivacyCards(root) {
    const copy = [
      "Nothing is asked before you agree.",
      "No Aadhaar by default. Skip any field.",
      "No title, approval or certified valuation claims.",
      "Clear your case from this device in one tap."
    ];
    const descriptions = [...root.querySelectorAll("p")];
    const sample = descriptions.find(node => copy.includes((node.textContent || "").trim()));
    if (!sample) return;
    const section = sample.closest("section");
    if (!section || !copy.every(text => (section.textContent || "").includes(text))) return;

    section.classList.add("gs-home-privacy-section");
    const grid = section.querySelector(":scope > div");
    if (!grid) return;
    grid.classList.add("gs-home-privacy-grid");
    [...grid.children].forEach(card => {
      if (!card.querySelector("p")) return;
      card.classList.add("gs-home-privacy-card");
      const paragraphs = card.querySelectorAll("p");
      if (paragraphs[0]) paragraphs[0].classList.add("gs-home-privacy-title");
      if (paragraphs[1]) paragraphs[1].classList.add("gs-home-privacy-copy");
      const number = card.querySelector("span");
      if (number) number.classList.add("gs-home-privacy-number");
    });
  }

  function syncSurface(root) {
    const isHome = Boolean(root.querySelector("#top"));
    const isLogin = Boolean(root.querySelector(".gs-auth-page"));
    document.body.classList.toggle("gs-app-polish", !isHome && !isLogin && Boolean(root.firstElementChild));
    document.body.classList.toggle("gs-home-surface", isHome);
    if (isHome) { installHero(root); installPrivacyCards(root); }
  }

  let scrollBound = false;
  function bindScroll() {
    if (scrollBound) return;
    scrollBound = true;
    const sync = () => document.body.classList.toggle("gs-home-scrolled", window.scrollY > 28);
    sync();
    window.addEventListener("scroll", sync, { passive: true });
  }

  function start() {
    const root = document.getElementById(ROOT_ID);
    if (!root || !document.body) return;
    const refresh = () => {
      syncSurface(root);
      if (root.querySelector("#top")) bindScroll();
    };
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(root, { childList: true, subtree: true });
    window.addEventListener("popstate", () => window.setTimeout(refresh, 80));
    window.addEventListener("resize", () => window.setTimeout(refresh, 100), { passive: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();