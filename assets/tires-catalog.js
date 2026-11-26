/**
 * Tires Catalog & Right-Sidebar Filters
 * Neumáticos El Rey
 */
(function () {
  const PAGE_SIZE = 24;

  function normalizeText(value) {
    return (value || '').toString().trim();
  }

  function normalizeLower(value) {
    return normalizeText(value)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function formatAroDisplay(aroVal) {
    const clean = normalizeText(aroVal).toUpperCase().replace(/^R+/, '');
    if (!clean) return '';
    return `R${clean}`;
  }

  function numericSortValue(val) {
    const match = normalizeText(val).match(/(\d+(?:\.\d+)?)/);
    return match ? parseFloat(match[1]) : Number.MAX_SAFE_INTEGER;
  }

  class TiresCatalog {
    constructor(root) {
      this.root = root;
      this.sectionId = root.dataset.sectionId || '';
      this.collectionUrl = root.dataset.collectionUrl || '/collections/all';
      this.totalPages = parseInt(root.dataset.totalPages || '1', 10);

      this.gridEl = root.querySelector('[data-catalog-grid]');
      this.countEl = root.querySelector('[data-catalog-count]');
      this.emptyEl = root.querySelector('[data-catalog-empty]');
      this.paginationEl = root.querySelector('[data-catalog-pagination]');
      this.activeFiltersEl = root.querySelector('[data-active-filters]');
      this.sortSelect = root.querySelector('[data-catalog-sort]');

      this.sidebarEl = root.querySelector('[data-catalog-sidebar]');
      this.backdropEl = root.querySelector('[data-catalog-backdrop]');
      this.openFilterBtn = root.querySelector('[data-open-filters]');
      this.closeFilterBtn = root.querySelector('[data-close-filters]');
      this.brandModelSearchInput = root.querySelector('[data-brand-model-search]');

      this.filterContainers = {
        type: root.querySelector('[data-filter-options="type"]'),
        vendor: root.querySelector('[data-filter-options="vendor"]'),
        model: root.querySelector('[data-filter-options="model"]'),
        availability: root.querySelector('[data-filter-options="availability"]'),
        ancho: root.querySelector('[data-filter-options="ancho"]'),
        aro: root.querySelector('[data-filter-options="aro"]'),
        perfil: root.querySelector('[data-filter-options="perfil"]')
      };

      this.state = {
        type: new Set(),
        vendor: new Set(),
        model: new Set(),
        availability: new Set(),
        ancho: new Set(),
        aro: new Set(),
        perfil: new Set(),
        searchQuery: '',
        sort: 'featured',
        page: 1
      };

      this.items = [];
      this.collectInitialItems();
      this.readInitialUrlParams();
      this.bindEvents();
      this.renderFilterOptions();
      this.applyFiltersAndRender();

      if (this.totalPages > 1) {
        this.loadRemainingPages();
      }
    }

    collectInitialItems() {
      if (!this.gridEl) return;
      const seenIds = new Set();
      const domItems = Array.from(this.gridEl.querySelectorAll('.tires-catalog__item'));
      domItems.forEach((el, idx) => {
        const pid = el.dataset.productId || `idx-${idx}`;
        if (seenIds.has(pid)) return;
        seenIds.add(pid);
        el.dataset.sortOrder = String(idx);
        this.items.push(el);
      });
    }

    async loadRemainingPages() {
      const seenIds = new Set(this.items.map((el) => el.dataset.productId));
      const baseUrl = this.collectionUrl.split('?')[0] || '/collections/all';

      for (let page = 2; page <= this.totalPages; page++) {
        try {
          const url = `${baseUrl}?page=${page}&section_id=${encodeURIComponent(this.sectionId)}`;
          const response = await fetch(url);
          if (!response.ok) continue;
          const html = await response.text();
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const newItems = Array.from(doc.querySelectorAll('.tires-catalog__item'));

          let added = false;
          newItems.forEach((el) => {
            const pid = el.dataset.productId;
            if (pid && seenIds.has(pid)) return;
            if (pid) seenIds.add(pid);
            el.dataset.sortOrder = String(this.items.length);
            const adopted = document.importNode(el, true);
            this.items.push(adopted);
            added = true;
          });

          if (added) {
            this.renderFilterOptions();
            this.applyFiltersAndRender();
          }
        } catch (err) {
          // Silently ignore background page fetch errors so initial page stays functional
        }
      }
    }

    readInitialUrlParams() {
      const params = new URLSearchParams(window.location.search);
      const mapParam = (paramName, stateKey, transform) => {
        const val = params.get(paramName);
        if (!val) return;
        val.split(',').forEach((v) => {
          const cleaned = transform ? transform(v) : normalizeText(v);
          if (cleaned) this.state[stateKey].add(cleaned);
        });
      };

      mapParam('type', 'type');
      mapParam('vendor', 'vendor');
      mapParam('marca', 'vendor');
      mapParam('model', 'model');
      mapParam('modelo', 'model');
      mapParam('ancho', 'ancho');
      mapParam('perfil', 'perfil');
      mapParam('aro', 'aro', formatAroDisplay);

      const q = params.get('q');
      if (q) {
        this.state.searchQuery = normalizeText(q);
        if (this.brandModelSearchInput) {
          this.brandModelSearchInput.value = this.state.searchQuery;
        }
      }
    }

    bindEvents() {
      if (this.sortSelect) {
        this.sortSelect.addEventListener('change', () => {
          this.state.sort = this.sortSelect.value;
          this.state.page = 1;
          this.applyFiltersAndRender();
        });
      }

      this.root.addEventListener('change', (e) => {
        const input = e.target.closest('[data-filter-group]');
        if (!input) return;
        const group = input.dataset.filterGroup;
        const value = input.value;
        if (!this.state[group]) return;

        if (input.checked) {
          this.state[group].add(value);
        } else {
          this.state[group].delete(value);
        }
        this.state.page = 1;
        this.applyFiltersAndRender();
      });

      if (this.brandModelSearchInput) {
        this.brandModelSearchInput.addEventListener('input', () => {
          this.state.searchQuery = normalizeText(this.brandModelSearchInput.value);
          this.filterBrandModelOptionList();
          this.state.page = 1;
          this.applyFiltersAndRender();
        });
      }

      this.root.addEventListener('click', (e) => {
        if (e.target.closest('[data-clear-filters]')) {
          this.clearAllFilters();
          return;
        }

        const chip = e.target.closest('[data-remove-filter]');
        if (chip) {
          const group = chip.dataset.removeGroup;
          const value = chip.dataset.removeValue;
          if (group === 'searchQuery') {
            this.state.searchQuery = '';
            if (this.brandModelSearchInput) this.brandModelSearchInput.value = '';
            this.filterBrandModelOptionList();
          } else if (this.state[group]) {
            this.state[group].delete(value);
            const checkbox = this.root.querySelector(
              `[data-filter-group="${group}"][value="${CSS.escape(value)}"]`
            );
            if (checkbox) checkbox.checked = false;
          }
          this.state.page = 1;
          this.applyFiltersAndRender();
          return;
        }

        const pageBtn = e.target.closest('[data-page-target]');
        if (pageBtn && !pageBtn.disabled) {
          this.state.page = parseInt(pageBtn.dataset.pageTarget, 10) || 1;
          this.applyFiltersAndRender();
          this.root.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });

      if (this.openFilterBtn) {
        this.openFilterBtn.addEventListener('click', () => this.toggleDrawer(true));
      }
      if (this.closeFilterBtn) {
        this.closeFilterBtn.addEventListener('click', () => this.toggleDrawer(false));
      }
      if (this.backdropEl) {
        this.backdropEl.addEventListener('click', () => this.toggleDrawer(false));
      }
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.sidebarEl && this.sidebarEl.classList.contains('is-open')) {
          this.toggleDrawer(false);
        }
      });
    }

    toggleDrawer(open) {
      if (!this.sidebarEl) return;
      this.sidebarEl.classList.toggle('is-open', open);
      if (this.backdropEl) this.backdropEl.classList.toggle('is-open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    }

    clearAllFilters() {
      Object.keys(this.state).forEach((key) => {
        if (this.state[key] instanceof Set) {
          this.state[key].clear();
        }
      });
      this.state.searchQuery = '';
      this.state.page = 1;
      if (this.brandModelSearchInput) {
        this.brandModelSearchInput.value = '';
        this.filterBrandModelOptionList();
      }
      this.root.querySelectorAll('[data-filter-group]').forEach((cb) => {
        cb.checked = false;
      });
      this.applyFiltersAndRender();
    }

    getItemData(el) {
      return {
        type: normalizeText(el.dataset.type),
        vendor: normalizeText(el.dataset.vendor),
        model: normalizeText(el.dataset.model),
        availability: el.dataset.available === '1' ? '1' : '0',
        ancho: normalizeText(el.dataset.ancho),
        aro: formatAroDisplay(el.dataset.aro),
        perfil: normalizeText(el.dataset.perfil),
        price: parseFloat(el.dataset.price || '0'),
        title: normalizeText(el.dataset.title),
        sortOrder: parseInt(el.dataset.sortOrder || '0', 10)
      };
    }

    renderFilterOptions() {
      const counts = {
        type: new Map(),
        vendor: new Map(),
        model: new Map(),
        availability: new Map([
          ['1', 0],
          ['0', 0]
        ]),
        ancho: new Map(),
        aro: new Map(),
        perfil: new Map()
      };

      this.items.forEach((el) => {
        const d = this.getItemData(el);
        if (d.type) counts.type.set(d.type, (counts.type.get(d.type) || 0) + 1);
        if (d.vendor) counts.vendor.set(d.vendor, (counts.vendor.get(d.vendor) || 0) + 1);
        if (d.model) counts.model.set(d.model, (counts.model.get(d.model) || 0) + 1);
        counts.availability.set(d.availability, (counts.availability.get(d.availability) || 0) + 1);
        if (d.ancho) counts.ancho.set(d.ancho, (counts.ancho.get(d.ancho) || 0) + 1);
        if (d.aro) counts.aro.set(d.aro, (counts.aro.get(d.aro) || 0) + 1);
        if (d.perfil) counts.perfil.set(d.perfil, (counts.perfil.get(d.perfil) || 0) + 1);
      });

      this.renderCheckboxList('type', Array.from(counts.type.entries()).sort((a, b) => a[0].localeCompare(b[0])));
      this.renderCheckboxList('vendor', Array.from(counts.vendor.entries()).sort((a, b) => a[0].localeCompare(b[0])));
      this.renderCheckboxList('model', Array.from(counts.model.entries()).sort((a, b) => a[0].localeCompare(b[0])));
      this.renderCheckboxList('availability', [
        ['1', counts.availability.get('1') || 0, 'En stock'],
        ['0', counts.availability.get('0') || 0, 'Agotado']
      ]);

      this.renderPillList(
        'ancho',
        Array.from(counts.ancho.entries()).sort((a, b) => numericSortValue(a[0]) - numericSortValue(b[0]))
      );
      this.renderPillList(
        'aro',
        Array.from(counts.aro.entries()).sort((a, b) => numericSortValue(a[0]) - numericSortValue(b[0]))
      );
      this.renderPillList(
        'perfil',
        Array.from(counts.perfil.entries()).sort((a, b) => numericSortValue(a[0]) - numericSortValue(b[0]))
      );

      this.filterBrandModelOptionList();
    }

    renderCheckboxList(group, entries) {
      const container = this.filterContainers[group];
      if (!container) return;

      if (!entries.length) {
        container.innerHTML = '<p class="tires-filter-empty-msg">Sin opciones disponibles</p>';
        return;
      }

      container.innerHTML = entries
        .map(([value, count, customLabel]) => {
          const label = customLabel || value;
          const checked = this.state[group].has(value) ? 'checked' : '';
          const escapedVal = this.escapeHtml(value);
          const escapedLabel = this.escapeHtml(label);
          return `
            <label class="tires-filter-option" data-option-label="${this.escapeHtml(normalizeLower(label))}">
              <span class="tires-filter-option__left">
                <input
                  type="checkbox"
                  class="tires-filter-option__checkbox"
                  data-filter-group="${group}"
                  value="${escapedVal}"
                  ${checked}
                >
                <span class="tires-filter-option__text" title="${escapedLabel}">${escapedLabel}</span>
              </span>
              <span class="tires-filter-option__count">${count}</span>
            </label>
          `;
        })
        .join('');
    }

    renderPillList(group, entries) {
      const container = this.filterContainers[group];
      if (!container) return;

      if (!entries.length) {
        container.innerHTML = '<p class="tires-filter-empty-msg">Sin opciones disponibles</p>';
        return;
      }

      container.innerHTML = entries
        .map(([value, count]) => {
          const checked = this.state[group].has(value) ? 'checked' : '';
          const escapedVal = this.escapeHtml(value);
          return `
            <label class="tires-filter-pill" title="${escapedVal} (${count})">
              <input
                type="checkbox"
                class="tires-filter-pill__input"
                data-filter-group="${group}"
                value="${escapedVal}"
                ${checked}
              >
              <span class="tires-filter-pill__label">${escapedVal}</span>
            </label>
          `;
        })
        .join('');
    }

    filterBrandModelOptionList() {
      const q = normalizeLower(this.state.searchQuery);
      ['vendor', 'model'].forEach((group) => {
        const container = this.filterContainers[group];
        if (!container) return;
        container.querySelectorAll('.tires-filter-option').forEach((opt) => {
          const label = opt.dataset.optionLabel || '';
          opt.hidden = Boolean(q && !label.includes(q));
        });
      });
    }

    matchesFilters(el) {
      const d = this.getItemData(el);

      if (this.state.type.size && !this.state.type.has(d.type)) return false;
      if (this.state.vendor.size && !this.state.vendor.has(d.vendor)) return false;
      if (this.state.model.size && !this.state.model.has(d.model)) return false;
      if (this.state.availability.size && !this.state.availability.has(d.availability)) return false;
      if (this.state.ancho.size && !this.state.ancho.has(d.ancho)) return false;
      if (this.state.aro.size && !this.state.aro.has(d.aro)) return false;
      if (this.state.perfil.size && !this.state.perfil.has(d.perfil)) return false;

      if (this.state.searchQuery) {
        const q = normalizeLower(this.state.searchQuery);
        const haystack = normalizeLower(`${d.vendor} ${d.model} ${d.title}`);
        if (!haystack.includes(q)) return false;
      }

      return true;
    }

    applyFiltersAndRender() {
      if (!this.gridEl) return;

      const filtered = this.items.filter((el) => this.matchesFilters(el));

      filtered.sort((a, b) => {
        const da = this.getItemData(a);
        const db = this.getItemData(b);

        switch (this.state.sort) {
          case 'price-asc':
            return da.price - db.price;
          case 'price-desc':
            return db.price - da.price;
          case 'title-asc':
            return da.title.localeCompare(db.title);
          case 'title-desc':
            return db.title.localeCompare(da.title);
          default:
            // Disponibles primero, luego orden original
            if (da.availability !== db.availability) {
              return db.availability.localeCompare(da.availability);
            }
            return da.sortOrder - db.sortOrder;
        }
      });

      const totalFiltered = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalFiltered / PAGE_SIZE));
      if (this.state.page > totalPages) this.state.page = totalPages;

      const startIdx = (this.state.page - 1) * PAGE_SIZE;
      const endIdx = startIdx + PAGE_SIZE;
      const pageItems = filtered.slice(startIdx, endIdx);

      // Reordenar y mostrar solo los items de la página actual
      const fragment = document.createDocumentFragment();
      this.items.forEach((el) => {
        el.hidden = true;
      });
      pageItems.forEach((el) => {
        el.hidden = false;
        fragment.appendChild(el);
      });
      this.gridEl.innerHTML = '';
      this.gridEl.appendChild(fragment);

      if (this.emptyEl) {
        this.emptyEl.hidden = totalFiltered > 0;
      }

      if (this.countEl) {
        if (totalFiltered === 0) {
          this.countEl.textContent = '0 neumáticos encontrados';
        } else {
          const from = startIdx + 1;
          const to = Math.min(endIdx, totalFiltered);
          this.countEl.textContent = `Mostrando ${from}–${to} de ${totalFiltered} neumáticos`;
        }
      }

      this.renderActiveChips();
      this.renderPagination(totalPages);
    }

    renderActiveChips() {
      if (!this.activeFiltersEl) return;

      const groupLabels = {
        type: 'Tipo',
        vendor: 'Marca',
        model: 'Modelo',
        availability: 'Disponibilidad',
        ancho: 'Ancho',
        aro: 'Aro',
        perfil: 'Perfil'
      };

      const chips = [];
      Object.keys(groupLabels).forEach((group) => {
        this.state[group].forEach((val) => {
          let displayVal = val;
          if (group === 'availability') {
            displayVal = val === '1' ? 'En stock' : 'Agotado';
          }
          chips.push({ group, value: val, label: `${groupLabels[group]}: ${displayVal}` });
        });
      });

      if (this.state.searchQuery) {
        chips.push({
          group: 'searchQuery',
          value: this.state.searchQuery,
          label: `Búsqueda: "${this.state.searchQuery}"`
        });
      }

      if (!chips.length) {
        this.activeFiltersEl.hidden = true;
        this.activeFiltersEl.innerHTML = '';
        return;
      }

      this.activeFiltersEl.hidden = false;
      this.activeFiltersEl.innerHTML =
        chips
          .map(
            (c) => `
          <button
            type="button"
            class="tires-catalog__chip"
            data-remove-filter
            data-remove-group="${c.group}"
            data-remove-value="${this.escapeHtml(c.value)}"
          >
            <span>${this.escapeHtml(c.label)}</span>
            <svg viewBox="0 0 24 24" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        `
          )
          .join('') +
        `<button type="button" class="tires-catalog__clear-all" data-clear-filters>Limpiar todo</button>`;
    }

    renderPagination(totalPages) {
      if (!this.paginationEl) return;
      if (totalPages <= 1) {
        this.paginationEl.hidden = true;
        this.paginationEl.innerHTML = '';
        return;
      }

      this.paginationEl.hidden = false;
      const current = this.state.page;
      let html = `
        <button type="button" class="tires-catalog__page-btn" data-page-target="${current - 1}" ${current <= 1 ? 'disabled' : ''}>
          Anterior
        </button>
      `;

      for (let p = 1; p <= totalPages; p++) {
        html += `
          <button
            type="button"
            class="tires-catalog__page-btn${p === current ? ' is-active' : ''}"
            data-page-target="${p}"
          >
            ${p}
          </button>
        `;
      }

      html += `
        <button type="button" class="tires-catalog__page-btn" data-page-target="${current + 1}" ${current >= totalPages ? 'disabled' : ''}>
          Siguiente
        </button>
      `;

      this.paginationEl.innerHTML = html;
    }

    escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }
  }

  function initTiresCatalogs() {
    document.querySelectorAll('[data-tires-catalog]').forEach((el) => {
      if (!el.dataset.initialized) {
        el.dataset.initialized = 'true';
        new TiresCatalog(el);
      }
    });
  }

  document.addEventListener('DOMContentLoaded', initTiresCatalogs);
  document.addEventListener('shopify:section:load', initTiresCatalogs);
})();
