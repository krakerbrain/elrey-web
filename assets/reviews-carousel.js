/**
 * Reviews Carousel - Neumáticos El Rey
 * Carrusel táctil, accesible y con soporte para Shopify Theme Editor.
 */

(function () {
  'use strict';

  function initReviewsCarousel(container) {
    if (!container || container.dataset.carouselInitialized === 'true') return;

    var track = container.querySelector('[data-reviews-track]');
    var slides = container.querySelectorAll('[data-reviews-slide]');
    var dots = container.querySelectorAll('[data-reviews-dot]');
    var viewport = container.querySelector('[data-reviews-viewport]');

    if (!track || slides.length <= 1) return;

    var currentIndex = 0;
    var totalSlides = slides.length;
    var autoplayInterval = null;
    var autoplayDelay = parseInt(container.dataset.autoplayDelay, 10) || 6000;
    var isAutoplayEnabled = container.dataset.autoplay === 'true';

    // Variables de arrastre táctil / mouse
    var startX = 0;
    var currentX = 0;
    var isDragging = false;
    var threshold = 50;

    function goToSlide(index) {
      if (index < 0) {
        currentIndex = totalSlides - 1;
      } else if (index >= totalSlides) {
        currentIndex = 0;
      } else {
        currentIndex = index;
      }

      var offset = -100 * currentIndex;
      track.style.transform = 'translateX(' + offset + '%)';

      dots.forEach(function (dot, i) {
        if (i === currentIndex) {
          dot.classList.add('is-active');
          dot.setAttribute('aria-current', 'true');
        } else {
          dot.classList.remove('is-active');
          dot.removeAttribute('aria-current');
        }
      });
    }

    function startAutoplay() {
      if (!isAutoplayEnabled || totalSlides <= 1) return;
      stopAutoplay();
      autoplayInterval = setInterval(function () {
        goToSlide(currentIndex + 1);
      }, autoplayDelay);
    }

    function stopAutoplay() {
      if (autoplayInterval) {
        clearInterval(autoplayInterval);
        autoplayInterval = null;
      }
    }

    // Eventos de click en los dots
    dots.forEach(function (dot) {
      dot.addEventListener('click', function () {
        var targetIndex = parseInt(dot.dataset.slideIndex, 10);
        goToSlide(targetIndex);
        startAutoplay();
      });
    });

    // Pausar autoplay al hacer hover o enfocar
    container.addEventListener('mouseenter', stopAutoplay);
    container.addEventListener('mouseleave', startAutoplay);
    container.addEventListener('focusin', stopAutoplay);
    container.addEventListener('focusout', startAutoplay);

    // Soporte táctil (Touch events)
    if (viewport) {
      viewport.addEventListener(
        'touchstart',
        function (e) {
          stopAutoplay();
          startX = e.touches[0].clientX;
          isDragging = true;
        },
        { passive: true }
      );

      viewport.addEventListener(
        'touchmove',
        function (e) {
          if (!isDragging) return;
          currentX = e.touches[0].clientX;
        },
        { passive: true }
      );

      viewport.addEventListener('touchend', function () {
        if (!isDragging) return;
        isDragging = false;
        var diffX = startX - currentX;
        if (Math.abs(diffX) > threshold && currentX !== 0) {
          if (diffX > 0) {
            goToSlide(currentIndex + 1);
          } else {
            goToSlide(currentIndex - 1);
          }
        }
        startX = 0;
        currentX = 0;
        startAutoplay();
      });
    }

    container.dataset.carouselInitialized = 'true';
    startAutoplay();

    // Soporte para editor de Shopify (resaltar bloque seleccionado)
    document.addEventListener('shopify:block:select', function (e) {
      if (!container.contains(e.target)) return;
      var slideBlock = e.target.closest('[data-reviews-slide]');
      if (slideBlock) {
        var blockIdx = Array.from(slides).indexOf(slideBlock);
        if (blockIdx !== -1) {
          goToSlide(blockIdx);
          stopAutoplay();
        }
      }
    });
  }

  function initAll() {
    var carousels = document.querySelectorAll('[data-reviews-carousel]');
    carousels.forEach(initReviewsCarousel);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', function (e) {
    var carousel = e.target.querySelector('[data-reviews-carousel]');
    if (carousel) {
      initReviewsCarousel(carousel);
    }
  });
})();
