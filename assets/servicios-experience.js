(function () {
  'use strict';

  function initServiciosExperience(section) {
    if (!section || section.dataset.serviciosInit === 'true') return;
    section.dataset.serviciosInit = 'true';

    const bayBtns = Array.from(section.querySelectorAll('[data-servicios-tab]'));
    const panels = Array.from(section.querySelectorAll('[data-servicios-panel]'));
    const prevBtns = Array.from(section.querySelectorAll('[data-servicios-prev]'));
    const nextBtns = Array.from(section.querySelectorAll('[data-servicios-next]'));
    const counterEls = Array.from(section.querySelectorAll('[data-servicios-counter]'));
    const consoleEl = section.querySelector('.servicios-exp__console');

    if (!bayBtns.length || !panels.length) return;

    let currentIndex = 0;

    function focusConsoleOnMobile() {
      if (!consoleEl || window.innerWidth >= 750) return;
      const rect = consoleEl.getBoundingClientRect();
      if (rect.top < 60 || rect.top > window.innerHeight * 0.65) {
        const y = window.scrollY + rect.top - 76;
        window.scrollTo({
          top: Math.max(0, y),
          behavior: 'smooth'
        });
      }
    }

    function setActive(index, userTriggered) {
      const total = panels.length;
      currentIndex = ((index % total) + total) % total;

      bayBtns.forEach(function (btn, i) {
        const active = i === currentIndex;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
        btn.setAttribute('tabindex', active ? '0' : '-1');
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
        focusConsoleOnMobile();
      }
    }

    bayBtns.forEach(function (btn, index) {
      btn.addEventListener('click', function () {
        setActive(index, true);
      });

      btn.addEventListener('keydown', function (event) {
        if (event.key === 'ArrowRight') {
          event.preventDefault();
          const next = (index + 1) % bayBtns.length;
          setActive(next, true);
          bayBtns[next].focus();
        } else if (event.key === 'ArrowLeft') {
          event.preventDefault();
          const prev = (index - 1 + bayBtns.length) % bayBtns.length;
          setActive(prev, true);
          bayBtns[prev].focus();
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

    section._serviciosSetActive = setActive;
    setActive(0, false);
  }

  function initAll(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-servicios-section]').forEach(initServiciosExperience);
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
    const panel = event.target.closest('[data-servicios-panel]');
    if (!panel) return;
    const section = panel.closest('[data-servicios-section]');
    if (!section || typeof section._serviciosSetActive !== 'function') return;
    const idx = parseInt(panel.getAttribute('data-service-index'), 10);
    if (!isNaN(idx)) {
      section._serviciosSetActive(idx, false);
    }
  });
})();
