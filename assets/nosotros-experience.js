(function () {
  'use strict';

  function initNosotrosExperience(section) {
    if (!section || section.dataset.nosotrosInit === 'true') return;
    section.dataset.nosotrosInit = 'true';

    const tabsContainer = section.querySelector('.nosotros-exp__tabs');
    const stageBody = section.querySelector('.nosotros-exp__stage-body');
    const tabs = Array.from(section.querySelectorAll('[data-nosotros-tab]'));
    const panels = Array.from(section.querySelectorAll('[data-nosotros-panel]'));
    const prevBtns = Array.from(section.querySelectorAll('[data-nosotros-prev]'));
    const nextBtns = Array.from(section.querySelectorAll('[data-nosotros-next]'));
    const counterEls = Array.from(section.querySelectorAll('[data-nosotros-counter]'));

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

    function focusMediaAndText() {
      if (!stageBody || window.innerWidth >= 750) return;
      const rect = stageBody.getBoundingClientRect();
      if (rect.top < 60 || rect.top > window.innerHeight * 0.55) {
        const y = window.scrollY + rect.top - 72;
        window.scrollTo({
          top: Math.max(0, y),
          behavior: 'smooth'
        });
      }
    }

    function setActive(index, userTriggered) {
      const total = panels.length;
      currentIndex = ((index % total) + total) % total;

      tabs.forEach(function (tab, i) {
        const active = i === currentIndex;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
        tab.setAttribute('tabindex', active ? '0' : '-1');
        if (active && userTriggered) {
          centerTabHorizontally(tab);
        }
      });

      panels.forEach(function (panel, i) {
        const active = i === currentIndex;
        panel.classList.toggle('is-active', active);
        panel.hidden = !active;
      });

      const num = String(currentIndex + 1).padStart(2, '0');
      const tot = String(total).padStart(2, '0');
      counterEls.forEach(function (el) {
        el.textContent = num + ' / ' + tot;
      });

      if (userTriggered) {
        focusMediaAndText();
      }
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        setActive(index, true);
      });

      tab.addEventListener('keydown', function (event) {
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

    prevBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActive(currentIndex - 1, true);
      });
    });

    nextBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActive(currentIndex + 1, true);
      });
    });

    section._nosotrosSetActive = setActive;
    setActive(0, false);
  }

  function initAll(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-nosotros-section]').forEach(initNosotrosExperience);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initAll(document);
    });
  } else {
    initAll(document);
  }

  document.addEventListener('shopify:section:load', function (event) {
    initAll(event.target);
  });

  document.addEventListener('shopify:block:select', function (event) {
    const section = event.target.closest('[data-nosotros-section]');
    if (!section || typeof section._nosotrosSetActive !== 'function') return;

    const blockIndex = event.target.getAttribute('data-chapter-index');
    if (blockIndex !== null) {
      section._nosotrosSetActive(parseInt(blockIndex, 10));
    }
  });
})();
