(function () {
  function initFeaturedTiresCarousel(section) {
    if (!section) return;
    const slider = section.querySelector('[data-slider]');
    const dotsContainer = section.querySelector('[data-slider-dots]');
    if (!slider || !dotsContainer) return;

    const items = slider.querySelectorAll('.featured-tires__item');
    if (!items.length) return;

    let isDown = false;
    let startX = 0;
    let scrollStart = 0;
    let isDragging = false;

    function buildDots() {
      const maxScroll = slider.scrollWidth - slider.clientWidth;
      if (maxScroll <= 4) {
        dotsContainer.innerHTML = '';
        dotsContainer.style.display = 'none';
        return;
      }
      dotsContainer.style.display = 'flex';

      const firstItem = items[0];
      const itemWidth = firstItem ? firstItem.getBoundingClientRect().width : 280;
      const visibleCount = Math.max(1, Math.round(slider.clientWidth / (itemWidth || 1)));
      const totalPages = Math.max(2, Math.ceil(items.length / visibleCount));

      // Rebuild dots only if count changes
      if (dotsContainer.children.length !== totalPages) {
        dotsContainer.innerHTML = '';
        for (let i = 0; i < totalPages; i++) {
          const dot = document.createElement('button');
          dot.type = 'button';
          dot.className = 'featured-tires__dot' + (i === 0 ? ' is-active' : '');
          dot.setAttribute('role', 'tab');
          dot.setAttribute('aria-label', 'Diapositiva ' + (i + 1) + ' de ' + totalPages);
          dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
          (function (index) {
            dot.addEventListener('click', function () {
              const currentMax = slider.scrollWidth - slider.clientWidth;
              let targetScroll = 0;
              if (index === 0) {
                targetScroll = 0;
              } else if (index === totalPages - 1) {
                targetScroll = currentMax;
              } else {
                const targetIndex = Math.min(items.length - 1, Math.round(index * visibleCount));
                targetScroll = Math.min(currentMax, Math.max(0, items[targetIndex].offsetLeft - items[0].offsetLeft));
              }
              slider.scrollTo({ left: targetScroll, behavior: 'smooth' });
            });
          })(i);
          dotsContainer.appendChild(dot);
        }
      }
      syncActiveDot();
    }

    function syncActiveDot() {
      const dots = dotsContainer.querySelectorAll('.featured-tires__dot');
      if (!dots.length) return;
      const maxScroll = slider.scrollWidth - slider.clientWidth;
      if (maxScroll <= 0) return;

      const progress = Math.max(0, Math.min(1, slider.scrollLeft / maxScroll));
      const activeIndex = Math.min(dots.length - 1, Math.max(0, Math.round(progress * (dots.length - 1))));

      dots.forEach(function (dot, idx) {
        const isActive = idx === activeIndex;
        dot.classList.toggle('is-active', isActive);
        dot.setAttribute('aria-selected', isActive ? 'true' : 'false');
      });
    }

    // Scroll listener with requestAnimationFrame
    let ticking = false;
    slider.addEventListener(
      'scroll',
      function () {
        if (!ticking) {
          window.requestAnimationFrame(function () {
            syncActiveDot();
            ticking = false;
          });
          ticking = true;
        }
      },
      { passive: true }
    );

    // Mouse drag-to-scroll support for desktop
    slider.addEventListener('mousedown', function (e) {
      if (e.button !== 0) return;
      isDown = true;
      startX = e.pageX - slider.offsetLeft;
      scrollStart = slider.scrollLeft;
      isDragging = false;
    });

    window.addEventListener('mousemove', function (e) {
      if (!isDown) return;
      const x = e.pageX - slider.offsetLeft;
      const walk = x - startX;
      if (Math.abs(walk) > 4) {
        isDragging = true;
        slider.classList.add('is-dragging');
        slider.scrollLeft = scrollStart - walk;
      }
    });

    window.addEventListener('mouseup', function () {
      if (!isDown) return;
      isDown = false;
      setTimeout(function () {
        slider.classList.remove('is-dragging');
        isDragging = false;
      }, 50);
    });

    // Prevent clicking links/buttons if dragging
    slider.addEventListener(
      'click',
      function (e) {
        if (isDragging) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );

    // Resize observer or window resize to recalculate dots
    if (window.ResizeObserver) {
      const resizeObserver = new ResizeObserver(function () {
        buildDots();
      });
      resizeObserver.observe(slider);
    } else {
      window.addEventListener('resize', buildDots);
    }

    // Initial build
    buildDots();
  }

  function init() {
    document.querySelectorAll('.featured-tires').forEach(initFeaturedTiresCarousel);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  document.addEventListener('shopify:section:load', function (event) {
    if (event.target.classList && event.target.classList.contains('featured-tires')) {
      initFeaturedTiresCarousel(event.target);
    } else {
      const section = event.target.querySelector('.featured-tires');
      if (section) initFeaturedTiresCarousel(section);
    }
  });
})();
