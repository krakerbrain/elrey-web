/**
 * Wishlist Ágil (LocalStorage) - Neumáticos El Rey
 * Permite guardar y recuperar favoritos sin fricción de login.
 */

class ElReyWishlist {
  constructor() {
    this.storageKey = 'elrey_wishlist';
    this.init();
  }

  getWishlist() {
    try {
      const items = localStorage.getItem(this.storageKey);
      return items ? JSON.parse(items) : [];
    } catch (e) {
      return [];
    }
  }

  saveWishlist(items) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(items));
      window.dispatchEvent(new CustomEvent('elrey:wishlist-updated', { detail: { items } }));
    } catch (e) {
      console.warn('No se pudo guardar en localStorage', e);
    }
  }

  toggle(productId, buttonElement) {
    if (!productId) return;
    const strId = String(productId);
    let items = this.getWishlist();

    if (items.includes(strId)) {
      items = items.filter(id => id !== strId);
      if (buttonElement) buttonElement.classList.remove('is-active');
    } else {
      items.push(strId);
      if (buttonElement) buttonElement.classList.add('is-active');
    }

    this.saveWishlist(items);
  }

  syncUI() {
    const items = this.getWishlist();
    const buttons = document.querySelectorAll('.tire-card__wishlist-btn');

    buttons.forEach(btn => {
      const pId = String(btn.dataset.productId);
      if (items.includes(pId)) {
        btn.classList.add('is-active');
      } else {
        btn.classList.remove('is-active');
      }
    });
  }

  init() {
    document.addEventListener('DOMContentLoaded', () => {
      this.syncUI();

      // Delegación de eventos para clicks en botones de wishlist
      document.addEventListener('click', (e) => {
        const btn = e.target.closest('.tire-card__wishlist-btn');
        if (btn) {
          e.preventDefault();
          e.stopPropagation();
          const pId = btn.dataset.productId;
          this.toggle(pId, btn);
        }
      });
    });
  }
}

// Inicializar singleton
if (!window.elReyWishlist) {
  window.elReyWishlist = new ElReyWishlist();
}
