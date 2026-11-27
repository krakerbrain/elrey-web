/**
 * Tires Catalog & Right-Sidebar Filters
 * Neumáticos El Rey
 */
(function () {
  const DEFAULT_PAGE_SIZE = 24;
  const FILTER_GROUPS = ['type', 'vendor', 'model', 'availability', 'ancho', 'aro', 'perfil'];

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
      this.pageSize = Math.max(1, parseInt(root.dataset.pageSize || String(DEFAULT_PAGE_SIZE), 10) || DEFAULT_PAGE_SIZE);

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

      this.records = [];
      this.seenIds = new Set();
      this._searchDebounceTimer = null;
      this.isLoadingPages = this.totalPages > 1;
      this._lastTotalFiltered = 0;

      this.emptyTitleEl = this.emptyEl ? this.emptyEl.querySelector('[data-empty-title]') : null;
      this.emptyTextEl = this.emptyEl ? this.emptyEl.querySelector('[data-empty-text]') : null;
      this.emptyWhatsappEl = this.emptyEl ? this.emptyEl.querySelector('[data-empty-whatsapp]') : null;
      this.emptyWhatsappLabelEl = this.emptyEl ? this.emptyEl.querySelector('[data-empty-whatsapp-label]') : null;
      this.whatsappPhone = (this.emptyEl && this.emptyEl.dataset.whatsappPhone) || '56927078803';

      this.collectInitialItems();
      this.readInitialUrlParams();
      this.bindEvents();
      this.renderFilterOptions();
      this.applyFiltersAndRender({ skipUrlSync: true });
      this.emitCatalogLoaded(this.totalPages <= 1);

      if (this.totalPages > 1) {
        this.loadRemainingPages();
      }
    }

    emitCatalogLoaded(isComplete) {
      if (typeof CustomEvent !== 'function' || typeof document.dispatchEvent !== 'function') return;
      document.dispatchEvent(
        new CustomEvent('tires-catalog:loaded', {
          detail: {
            collectionUrl: this.collectionUrl,
            isComplete: Boolean(isComplete),
            records: this.records
          }
        })
      );
    }

    buildItemRecord(el, sortOrder) {
      el.dataset.sortOrder = String(sortOrder);
      const type = normalizeText(el.dataset.type);
      const vendor = normalizeText(el.dataset.vendor);
      const model = normalizeText(el.dataset.model);
      const availability = el.dataset.available === '1' ? '1' : '0';
      const ancho = normalizeText(el.dataset.ancho);
      const aro = formatAroDisplay(el.dataset.aro);
      const perfil = normalizeText(el.dataset.perfil);
      const price = parseFloat(el.dataset.price || '0') || 0;
      const title = normalizeText(el.dataset.title);
      const haystack = normalizeLower(`${vendor} ${model} ${title}`);

      return {
        el,
        type,
        vendor,
        model,
        availability,
        ancho,
        aro,
        perfil,
        price,
        title,
        haystack,
        sortOrder
      };
    }

    collectInitialItems() {
      if (!this.gridEl) return;
      const domItems = Array.from(this.gridEl.querySelectorAll('.tires-catalog__item'));
      domItems.forEach((el, idx) => {
        const pid = el.dataset.productId || `idx-${idx}`;
        if (this.seenIds.has(pid)) return;
        this.seenIds.add(pid);
        this.records.push(this.buildItemRecord(el, this.records.length));
      });
    }

    async fetchPageItems(page) {
      const baseUrl = this.collectionUrl.split('?')[0] || '/collections/all';
      try {
        const url = `${baseUrl}?page=${page}&section_id=${encodeURIComponent(this.sectionId)}`;
        const response = await fetch(url);
        if (!response.ok) return [];
        const html = await response.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        return Array.from(doc.querySelectorAll('.tires-catalog__item'));
      } catch (err) {
        return [];
      }
    }

    async loadRemainingPages() {
      const BATCH_SIZE = 4;

      for (let start = 2; start <= this.totalPages; start += BATCH_SIZE) {
        const pages = [];
        for (let page = start; page < start + BATCH_SIZE && page <= this.totalPages; page++) {
          pages.push(page);
        }

        const batchResults = await Promise.all(pages.map((page) => this.fetchPageItems(page)));
        let added = false;

        batchResults.forEach((newItems) => {
          newItems.forEach((el) => {
            const pid = el.dataset.productId;
            if (pid && this.seenIds.has(pid)) return;
            if (pid) this.seenIds.add(pid);
            const adopted = document.importNode(el, true);
            this.records.push(this.buildItemRecord(adopted, this.records.length));
            added = true;
          });
        });

        if (added) {
          this.renderFilterOptions();
          this.applyFiltersAndRender({ skipUrlSync: true });
        }
      }

      this.isLoadingPages = false;
      this.applyFiltersAndRender({ skipUrlSync: true });
      this.emitCatalogLoaded(true);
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
      mapParam('availability', 'availability');
      mapParam('disponibilidad', 'availability');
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

      const sortParam = normalizeText(params.get('sort'));
      const validSorts = new Set(['featured', 'price-asc', 'price-desc', 'title-asc', 'title-desc']);
      if (sortParam && validSorts.has(sortParam)) {
        this.state.sort = sortParam;
        if (this.sortSelect) {
          this.sortSelect.value = sortParam;
        }
      }

      const pageParam = parseInt(params.get('pagina') || '1', 10);
      if (Number.isFinite(pageParam) && pageParam > 1) {
        this.state.page = pageParam;
      }
    }

    syncUrlParams() {
      if (typeof window === 'undefined' || !window.history || typeof window.history.replaceState !== 'function') {
        return;
      }
      try {
        const params = new URLSearchParams(window.location.search);
        const managedKeys = [
          'type',
          'vendor',
          'marca',
          'model',
          'modelo',
          'availability',
          'disponibilidad',
          'ancho',
          'perfil',
          'aro',
          'q',
          'sort',
          'pagina'
        ];
        managedKeys.forEach((k) => params.delete(k));

        FILTER_GROUPS.forEach((group) => {
          if (this.state[group].size > 0) {
            params.set(group, Array.from(this.state[group]).join(','));
          }
        });

        if (this.state.searchQuery) {
          params.set('q', this.state.searchQuery);
        }
        if (this.state.sort && this.state.sort !== 'featured') {
          params.set('sort', this.state.sort);
        }
        if (this.state.page > 1) {
          params.set('pagina', String(this.state.page));
        }

        const qs = params.toString();
        const pathname = window.location.pathname || this.collectionUrl;
        const hash = window.location.hash || '';
        const nextUrl = qs ? `${pathname}?${qs}${hash}` : `${pathname}${hash}`;
        window.history.replaceState(null, '', nextUrl);
      } catch (err) {
        // Ignore history API restrictions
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
          clearTimeout(this._searchDebounceTimer);
          this._searchDebounceTimer = setTimeout(() => {
            this.applyFiltersAndRender();
          }, 180);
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
            clearTimeout(this._searchDebounceTimer);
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
      clearTimeout(this._searchDebounceTimer);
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

    computeCrossCounts() {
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

      // Seed all known option keys with 0 so options stay visible across selections
      this.records.forEach((d) => {
        if (d.type && !counts.type.has(d.type)) counts.type.set(d.type, 0);
        if (d.vendor && !counts.vendor.has(d.vendor)) counts.vendor.set(d.vendor, 0);
        if (d.model && !counts.model.has(d.model)) counts.model.set(d.model, 0);
        if (d.ancho && !counts.ancho.has(d.ancho)) counts.ancho.set(d.ancho, 0);
        if (d.aro && !counts.aro.has(d.aro)) counts.aro.set(d.aro, 0);
        if (d.perfil && !counts.perfil.has(d.perfil)) counts.perfil.set(d.perfil, 0);
      });

      const queryLower = normalizeLower(this.state.searchQuery);

      this.records.forEach((d) => {
        if (queryLower && !d.haystack.includes(queryLower)) return;

        let failedGroup = null;
        let failedCount = 0;

        for (let i = 0; i < FILTER_GROUPS.length; i++) {
          const g = FILTER_GROUPS[i];
          if (this.state[g].size && !this.state[g].has(d[g])) {
            failedCount += 1;
            failedGroup = g;
            if (failedCount > 1) break;
          }
        }

        if (failedCount > 1) return;

        if (failedCount === 0) {
          if (d.type) counts.type.set(d.type, (counts.type.get(d.type) || 0) + 1);
          if (d.vendor) counts.vendor.set(d.vendor, (counts.vendor.get(d.vendor) || 0) + 1);
          if (d.model) counts.model.set(d.model, (counts.model.get(d.model) || 0) + 1);
          counts.availability.set(d.availability, (counts.availability.get(d.availability) || 0) + 1);
          if (d.ancho) counts.ancho.set(d.ancho, (counts.ancho.get(d.ancho) || 0) + 1);
          if (d.aro) counts.aro.set(d.aro, (counts.aro.get(d.aro) || 0) + 1);
          if (d.perfil) counts.perfil.set(d.perfil, (counts.perfil.get(d.perfil) || 0) + 1);
        } else if (failedGroup) {
          const val = d[failedGroup];
          if (val) {
            counts[failedGroup].set(val, (counts[failedGroup].get(val) || 0) + 1);
          }
        }
      });

      return counts;
    }

    renderFilterOptions() {
      const counts = this.computeCrossCounts();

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

    updateFilterCounts() {
      const counts = this.computeCrossCounts();

      ['type', 'vendor', 'model', 'availability'].forEach((group) => {
        const container = this.filterContainers[group];
        if (!container) return;
        container.querySelectorAll('.tires-filter-option').forEach((optEl) => {
          const input = optEl.querySelector('[data-filter-group]');
          const countEl = optEl.querySelector('.tires-filter-option__count');
          if (!input || !countEl) return;
          const val = input.value;
          const count = counts[group].get(val) || 0;
          countEl.textContent = String(count);
          optEl.classList.toggle('is-zero-count', count === 0 && !input.checked);
        });
      });

      ['ancho', 'aro', 'perfil'].forEach((group) => {
        const container = this.filterContainers[group];
        if (!container) return;
        container.querySelectorAll('.tires-filter-pill').forEach((pillEl) => {
          const input = pillEl.querySelector('[data-filter-group]');
          if (!input) return;
          const val = input.value;
          const count = counts[group].get(val) || 0;
          pillEl.title = `${val} (${count})`;
          pillEl.classList.toggle('is-zero-count', count === 0 && !input.checked);
        });
      });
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
          const isChecked = this.state[group].has(value);
          const checked = isChecked ? 'checked' : '';
          const zeroClass = count === 0 && !isChecked ? ' is-zero-count' : '';
          const escapedVal = this.escapeHtml(value);
          const escapedLabel = this.escapeHtml(label);
          return `
            <label class="tires-filter-option${zeroClass}" data-option-label="${this.escapeHtml(normalizeLower(label))}">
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
          const isChecked = this.state[group].has(value);
          const checked = isChecked ? 'checked' : '';
          const zeroClass = count === 0 && !isChecked ? ' is-zero-count' : '';
          const escapedVal = this.escapeHtml(value);
          return `
            <label class="tires-filter-pill${zeroClass}" title="${escapedVal} (${count})">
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

    matchesFilters(d, queryLower) {
      if (this.state.type.size && !this.state.type.has(d.type)) return false;
      if (this.state.vendor.size && !this.state.vendor.has(d.vendor)) return false;
      if (this.state.model.size && !this.state.model.has(d.model)) return false;
      if (this.state.availability.size && !this.state.availability.has(d.availability)) return false;
      if (this.state.ancho.size && !this.state.ancho.has(d.ancho)) return false;
      if (this.state.aro.size && !this.state.aro.has(d.aro)) return false;
      if (this.state.perfil.size && !this.state.perfil.has(d.perfil)) return false;

      if (queryLower && !d.haystack.includes(queryLower)) return false;

      return true;
    }

    applyFiltersAndRender(options = {}) {
      if (!this.gridEl) return;

      const queryLower = normalizeLower(this.state.searchQuery);
      const filtered = this.records.filter((rec) => this.matchesFilters(rec, queryLower));

      filtered.sort((da, db) => {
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
              return da.availability === '1' ? -1 : 1;
            }
            return da.sortOrder - db.sortOrder;
        }
      });

      const totalFiltered = filtered.length;
      this._lastTotalFiltered = totalFiltered;
      const totalPages = Math.max(1, Math.ceil(totalFiltered / this.pageSize));
      const effectivePage = Math.min(this.state.page, totalPages);
      if (!this.isLoadingPages) {
        this.state.page = effectivePage;
      }

      const startIdx = (effectivePage - 1) * this.pageSize;
      const endIdx = startIdx + this.pageSize;
      const pageItems = filtered.slice(startIdx, endIdx);

      // Reordenar y mostrar solo los items de la página actual
      const fragment = document.createDocumentFragment();
      pageItems.forEach((rec) => {
        rec.el.hidden = false;
        fragment.appendChild(rec.el);
      });
      this.gridEl.replaceChildren(fragment);

      this.updateEmptyState(totalFiltered);

      if (this.countEl) {
        if (totalFiltered === 0) {
          this.countEl.textContent = this.isLoadingPages
            ? 'Buscando neumáticos en el catálogo...'
            : '0 neumáticos encontrados';
        } else {
          const from = startIdx + 1;
          const to = Math.min(endIdx, totalFiltered);
          this.countEl.textContent = `Mostrando ${from}–${to} de ${totalFiltered} neumáticos`;
        }
      }

      this.updateFilterCounts();
      this.renderActiveChips();
      this.renderPagination(totalPages);
      if (!options.skipUrlSync) {
        this.syncUrlParams();
      }
    }

    formatSelectedMeasure() {
      const anchos = Array.from(this.state.ancho);
      const perfiles = Array.from(this.state.perfil);
      const aros = Array.from(this.state.aro);

      if (anchos.length === 1 && perfiles.length === 1 && aros.length === 1) {
        return `${anchos[0]}/${perfiles[0]}${aros[0]}`;
      }
      if (anchos.length === 1 && perfiles.length === 1 && !aros.length) {
        return `${anchos[0]}/${perfiles[0]}`;
      }

      const parts = [];
      if (anchos.length) parts.push(`Ancho ${anchos.join(', ')} mm`);
      if (perfiles.length) parts.push(`Perfil ${perfiles.join(', ')}`);
      if (aros.length) parts.push(`Aro ${aros.join(', ')}`);
      return parts.join(' · ');
    }

    updateEmptyState(totalFiltered) {
      if (!this.emptyEl) return;

      if (totalFiltered > 0) {
        this.emptyEl.hidden = true;
        return;
      }

      this.emptyEl.hidden = false;

      if (this.isLoadingPages) {
        if (this.emptyTitleEl) {
          this.emptyTitleEl.textContent = 'Buscando en el catálogo...';
        }
        if (this.emptyTextEl) {
          this.emptyTextEl.textContent = 'Estamos revisando todas las medidas disponibles en la tienda.';
        }
        if (this.emptyWhatsappEl) {
          this.emptyWhatsappEl.hidden = true;
        }
        return;
      }

      const measureText = this.formatSelectedMeasure();
      const phone = this.whatsappPhone.replace(/\D/g, '') || '56927078803';

      if (measureText) {
        if (this.emptyTitleEl) {
          this.emptyTitleEl.textContent = `No tenemos existencias en ${measureText}`;
        }
        if (this.emptyTextEl) {
          this.emptyTextEl.textContent =
            'Actualmente no hay neumáticos disponibles con esa medida exacta en stock. Escríbenos por WhatsApp para cotizarla a pedido o limpia los filtros para explorar el catálogo.';
        }
        if (this.emptyWhatsappEl) {
          const msg = `Hola, busco neumáticos en medida ${measureText}. ¿Tienen disponibilidad o posibilidad de encargo?`;
          this.emptyWhatsappEl.href = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
          this.emptyWhatsappEl.hidden = false;
        }
        if (this.emptyWhatsappLabelEl) {
          this.emptyWhatsappLabelEl.textContent = `Cotizar ${measureText} por WhatsApp`;
        }
      } else {
        if (this.emptyTitleEl) {
          this.emptyTitleEl.textContent = 'No encontramos neumáticos con esos filtros';
        }
        if (this.emptyTextEl) {
          this.emptyTextEl.textContent =
            'Prueba limpiando algunos filtros o consúltanos por WhatsApp si buscas una medida o modelo específico.';
        }
        if (this.emptyWhatsappEl) {
          const msg = 'Hola, estoy buscando un neumático en su catálogo y necesito asesoría.';
          this.emptyWhatsappEl.href = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
          this.emptyWhatsappEl.hidden = false;
        }
        if (this.emptyWhatsappLabelEl) {
          this.emptyWhatsappLabelEl.textContent = 'Consultar por WhatsApp';
        }
      }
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
      const current = Math.min(this.state.page, totalPages);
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
