/**
 * Shared Accessible Experience Tabs Controller
 * Used by nosotros-experience and servicios-experience sections.
 */
(function () {
  'use strict';

  const CONFIGS = [
    {
      sectionSelector: '[data-nosotros-section]',
      initKey: 'nosotrosInit',
      tabSelector: '[data-nosotros-tab]',
      panelSelector: '[data-nosotros-panel]',
      prevSelector: '[data-nosotros-prev]',
      nextSelector: '[data-nosotros-next]',
      counterSelector: '[data-nosotros-counter]',
      tabsContainerSelector: '.nosotros-exp__tabs',
      scrollTargetSelector: '.nosotros-exp__stage-body',
      scrollMaxRatio: 0.55,
      scrollOffset: 72,
      blockIndexAttr: 'data-chapter-index'
    },
    {
      sectionSelector: '[data-servicios-section]',
      initKey: 'serviciosInit',
      tabSelector: '[data-servicios-tab]',
      panelSelector: '[data-servicios-panel]',
      prevSelector: '[data-servicios-prev]',
      nextSelector: '[data-servicios-next]',
      counterSelector: '[data-servicios-counter]',
      tabsContainerSelector: null,
      scrollTargetSelector: '.servicios-exp__console',
      scrollMaxRatio: 0.65,
      scrollOffset: 76,
      blockIndexAttr: 'data-service-index'
    }
  ];

  function initExperienceSection(section, cfg) {
    if (!section || section.dataset[cfg.initKey] === 'true') return;
    section.dataset[cfg.initKey] = 'true';

    const tabsContainer = cfg.tabsContainerSelector
      ? section.querySelector(cfg.tabsContainerSelector)
      : null;
    const scrollTarget = section.querySelector(cfg.scrollTargetSelector);
    const tabs = Array.from(section.querySelectorAll(cfg.tabSelector));
    const panels = Array.from(section.querySelectorAll(cfg.panelSelector));
    const prevBtns = Array.from(section.querySelectorAll(cfg.prevSelector));
    const nextBtns = Array.from(section.querySelectorAll(cfg.nextSelector));
    const counterEls = Array.from(section.querySelectorAll(cfg.counterSelector));

    if (!tabs.length || !panels.length) return;

    let currentIndex = 0;

    function centerTabHorizontally(tab) {
      if (!tabsContainer || !tab) return;
      const targetLeft = tab.offsetLeft - (tabsContainer.clientWidth - tab.clientWidth) / 2;
      tabsContainer.scrollTo({
        left: Math.max(0, targetLeft),
        behavior: 'smooth'
      });
    }

    function focusTargetOnMobile() {
      if (!scrollTarget || window.innerWidth >= 750) return;
      const rect = scrollTarget.getBoundingClientRect();
      if (rect.top < 60 || rect.top > window.innerHeight * cfg.scrollMaxRatio) {
        const y = window.scrollY + rect.top - cfg.scrollOffset;
        window.scrollTo({
          top: Math.max(0, y),
          behavior: 'smooth'
        });
      }
    }

    function setActive(index, userTriggered) {
      const total = panels.length;
      currentIndex = ((index % total) + total) % total;

      tabs.forEach((tab, i) => {
        const active = i === currentIndex;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
        tab.setAttribute('tabindex', active ? '0' : '-1');
        if (active && userTriggered) {
          centerTabHorizontally(tab);
        }
      });

      panels.forEach((panel, i) => {
        const active = i === currentIndex;
        panel.classList.toggle('is-active', active);
        panel.hidden = !active;
      });

      const num = String(currentIndex + 1).padStart(2, '0');
      const tot = String(total).padStart(2, '0');
      counterEls.forEach((el) => {
        el.textContent = `${num} / ${tot}`;
      });

      if (userTriggered) {
        focusTargetOnMobile();
      }
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => setActive(index, true));
      tab.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          const next = (index + 1) % tabs.length;
          setActive(next, true);
          tabs[next].focus();
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          const prev = (index - 1 + tabs.length) % tabs.length;
          setActive(prev, true);
          tabs[prev].focus();
        }
      });
    });

    prevBtns.forEach((btn) => {
      btn.addEventListener('click', () => setActive(currentIndex - 1, true));
    });

    nextBtns.forEach((btn) => {
      btn.addEventListener('click', () => setActive(currentIndex + 1, true));
    });

    section._expSetActive = setActive;
    setActive(0, false);
  }

  function initAll(root) {
    const scope = root || document;
    CONFIGS.forEach((cfg) => {
      scope.querySelectorAll(cfg.sectionSelector).forEach((section) => {
        initExperienceSection(section, cfg);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initAll(document));
  } else {
    initAll(document);
  }

  document.addEventListener('shopify:section:load', (event) => initAll(event.target));

  document.addEventListener('shopify:block:select', (event) => {
    for (const cfg of CONFIGS) {
      const panel = event.target.closest(cfg.panelSelector);
      const section = event.target.closest(cfg.sectionSelector);
      if (panel && section && typeof section._expSetActive === 'function') {
        const idx = parseInt(panel.getAttribute(cfg.blockIndexAttr), 10);
        if (!Number.isNaN(idx)) {
          section._expSetActive(idx, false);
        }
        break;
      }
    }
  });
})();
