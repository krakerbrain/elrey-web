(function () {
  'use strict';

  function initOurServices(section) {
    if (!section) return;

    const slider = section.querySelector('[data-services-slider]');
    const dotsContainer = section.querySelector('[data-services-dots]');
    if (!slider) return;

    const cards = slider.querySelectorAll('.services-card');
    if (!cards.length) return;

    const dots = dotsContainer ? dotsContainer.querySelectorAll('.our-services__dot') : [];

    function updateActiveDot() {
      if (!dots.length) return;
      const scrollLeft = slider.scrollLeft;
      const maxScroll = slider.scrollWidth - slider.clientWidth;

      let activeIndex = 0;
      if (maxScroll > 0) {
        if (scrollLeft >= maxScroll - 10) {
          activeIndex = dots.length - 1;
        } else {
          let closestDistance = Infinity;
          cards.forEach(function (card, index) {
            const distance = Math.abs(card.offsetLeft - slider.offsetLeft - scrollLeft);
            if (distance < closestDistance) {
              closestDistance = distance;
              activeIndex = Math.min(index, dots.length - 1);
            }
          });
        }
      }

      dots.forEach(function (dot, index) {
        const isActive = index === activeIndex;
        dot.classList.toggle('is-active', isActive);
        dot.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
    }

    dots.forEach(function (dot, index) {
      dot.addEventListener('click', function () {
        if (cards[index]) {
          const targetOffset = cards[index].offsetLeft - slider.offsetLeft;
          slider.scrollTo({
            left: targetOffset,
            behavior: 'smooth'
          });
        }
        dots.forEach(function (d, i) {
          const active = i === index;
          d.classList.toggle('is-active', active);
          d.setAttribute('aria-selected', active ? 'true' : 'false');
        });
      });
    });

    let scrollTimeout;
    slider.addEventListener(
      'scroll',
      function () {
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(updateActiveDot, 50);
      },
      { passive: true }
    );

    // Initial check
    updateActiveDot();
  }

  function init() {
    document.querySelectorAll('.our-services').forEach(initOurServices);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  document.addEventListener('shopify:section:load', function (event) {
    if (event.target.classList && event.target.classList.contains('our-services')) {
      initOurServices(event.target);
    } else {
      const section = event.target.querySelector('.our-services');
      if (section) initOurServices(section);
    }
  });
})();
