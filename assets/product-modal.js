if (!customElements.get('product-modal')) {
  customElements.define(
    'product-modal',
    class ProductModal extends ModalDialog {
      constructor() {
        super();
        this.content = this.querySelector('[role="document"]');
        this.prevBtn = this.querySelector('[data-modal-prev]');
        this.nextBtn = this.querySelector('[data-modal-next]');
        this.counter = this.querySelector('[data-modal-counter]');
        this.touchStartX = 0;

        [this.prevBtn, this.nextBtn].forEach((btn, idx) => {
          if (!btn) return;
          const delta = idx === 0 ? -1 : 1;
          btn.addEventListener('pointerup', (event) => event.stopPropagation());
          btn.addEventListener('click', (event) => {
            event.stopPropagation();
            this.step(delta);
          });
        });

        this.addEventListener('keydown', (event) => {
          if (!this.hasAttribute('open')) return;
          if (event.key === 'ArrowLeft') {
            event.preventDefault();
            this.step(-1);
          } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            this.step(1);
          }
        });

        if (this.content) {
          this.content.addEventListener(
            'touchstart',
            (event) => {
              this.touchStartX = event.changedTouches[0].clientX;
            },
            { passive: true }
          );
          this.content.addEventListener(
            'touchend',
            (event) => {
              const deltaX = event.changedTouches[0].clientX - this.touchStartX;
              if (Math.abs(deltaX) > 40) {
                this.step(deltaX > 0 ? -1 : 1);
              }
            },
            { passive: true }
          );
        }
      }

      hide() {
        super.hide();
      }

      show(opener) {
        super.show(opener);
        this.showActiveMedia();
      }

      getItems() {
        return Array.from(this.querySelectorAll('.product-media-modal__content > [data-media-id]')).filter(
          (el, idx) => !el.classList.contains('product__media-item--variant') || idx === 0
        );
      }

      activateMedia(activeMedia) {
        if (!activeMedia) return;
        const items = this.getItems();
        items.forEach((element) => {
          element.classList.toggle('active', element === activeMedia);
        });

        if (this.counter && items.length > 1) {
          const index = Math.max(0, items.indexOf(activeMedia));
          this.counter.textContent = `${index + 1} / ${items.length}`;
        }

        const activeMediaTemplate = activeMedia.querySelector('template');
        const activeMediaContent = activeMediaTemplate ? activeMediaTemplate.content : null;
        if (
          activeMedia.nodeName == 'DEFERRED-MEDIA' &&
          activeMediaContent &&
          activeMediaContent.querySelector('.js-youtube')
        ) {
          activeMedia.loadContent();
        }
      }

      step(delta) {
        const items = this.getItems();
        if (items.length <= 1) return;
        const currentIndex = Math.max(
          0,
          items.findIndex((el) => el.classList.contains('active'))
        );
        const nextIndex = (currentIndex + delta + items.length) % items.length;
        this.activateMedia(items[nextIndex]);
      }

      showActiveMedia() {
        const mediaId = this.openedBy?.getAttribute('data-media-id');
        const activeMedia = (mediaId && this.querySelector(`[data-media-id="${mediaId}"]`)) || this.getItems()[0];
        this.activateMedia(activeMedia);
      }
    }
  );
}
