class MainSearch extends SearchForm {
  constructor() {
    super();
    this.allSearchInputs = document.querySelectorAll('input[type="search"]');
    this.setupEventListeners();
  }

  setupEventListeners() {
    let allSearchForms = [];
    this.allSearchInputs.forEach((input) => allSearchForms.push(input.form));
    this.input.addEventListener('focus', this.onInputFocus.bind(this));
    if (allSearchForms.length < 2) return;
    allSearchForms.forEach((form) => form.addEventListener('reset', this.onFormReset.bind(this)));
    this.allSearchInputs.forEach((input) => input.addEventListener('input', this.onInput.bind(this)));
  }

  onFormReset(event) {
    super.onFormReset(event);
    if (super.shouldResetForm()) {
      this.keepInSync('', this.input);
    }
  }

  onInput(event) {
    const target = event.target;
    this.keepInSync(target.value, target);
  }

  onInputFocus() {
    const isSmallScreen = window.innerWidth < 750;
    if (isSmallScreen) {
      this.scrollIntoView({ behavior: 'smooth' });
    }
  }

  keepInSync(value, target) {
    this.allSearchInputs.forEach((input) => {
      if (input !== target) {
        input.value = value;
      }
    });
  }
}

customElements.define('main-search', MainSearch);

(function () {
  const MAX_CONSOLIDATE_PAGES = 10;
  const BATCH_SIZE = 4;
  let activeController = null;
  let observer = null;

  async function fetchSearchPageItems(page, sectionId, signal) {
    try {
      const params = new URLSearchParams(window.location.search);
      params.set('page', String(page));
      if (sectionId) params.set('section_id', sectionId);
      const resp = await fetch(`${window.location.pathname}?${params.toString()}`, { signal });
      if (!resp.ok) return [];
      const html = await resp.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      return Array.from(doc.querySelectorAll('#product-grid .grid__item'));
    } catch (err) {
      return [];
    }
  }

  async function reorderSearchResultsGlobally() {
    const gridWrapper = document.querySelector('#ProductGridContainer #product-grid');
    if (!gridWrapper || gridWrapper.dataset.reordered === 'true') return;

    const totalPages = parseInt(gridWrapper.dataset.totalPages || '1', 10);
    const currentPage = parseInt(gridWrapper.dataset.currentPage || '1', 10);
    const pageSize = parseInt(gridWrapper.dataset.pageSize || '24', 10);
    const sectionId = gridWrapper.dataset.id || '';
    const ul = gridWrapper.querySelector('ul.product-grid');

    if (!ul || totalPages <= 1) return;

    if (activeController) activeController.abort();
    activeController = typeof AbortController === 'function' ? new AbortController() : null;
    const signal = activeController ? activeController.signal : undefined;

    const effectivePages = Math.min(totalPages, MAX_CONSOLIDATE_PAGES);
    const currentItems = Array.from(ul.querySelectorAll(':scope > .grid__item'));
    const pagesMap = new Map();
    pagesMap.set(currentPage, currentItems);

    const pagesToFetch = [];
    for (let p = 1; p <= effectivePages; p++) {
      if (p !== currentPage) pagesToFetch.push(p);
    }

    for (let i = 0; i < pagesToFetch.length; i += BATCH_SIZE) {
      const batch = pagesToFetch.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map((p) => fetchSearchPageItems(p, sectionId, signal))
      );
      if (signal && signal.aborted) return;
      batch.forEach((p, idx) => {
        pagesMap.set(p, results[idx]);
      });
    }

    const available = [];
    const soldout = [];
    for (let p = 1; p <= effectivePages; p++) {
      const items = pagesMap.get(p) || [];
      items.forEach((el) => {
        const node = el.ownerDocument === document ? el : document.importNode(el, true);
        node.classList.remove('scroll-trigger');
        if (node.classList.contains('product-grid__item--soldout')) {
          soldout.push(node);
        } else {
          available.push(node);
        }
      });
    }

    const combined = [...available, ...soldout];
    const startIdx = (currentPage - 1) * pageSize;
    const pageSlice = combined.slice(startIdx, startIdx + pageSize);
    if (!pageSlice.length) return;

    if (observer) observer.disconnect();
    gridWrapper.dataset.reordered = 'true';
    const fragment = document.createDocumentFragment();
    pageSlice.forEach((el) => fragment.appendChild(el));
    ul.replaceChildren(fragment);
    observeGridContainer();
  }

  function observeGridContainer() {
    const container = document.getElementById('ProductGridContainer');
    if (!container || typeof MutationObserver !== 'function') return;
    if (!observer) {
      observer = new MutationObserver(() => {
        reorderSearchResultsGlobally();
      });
    }
    observer.observe(container, { childList: true });
  }

  function initGlobalSearchOrder() {
    observeGridContainer();
    reorderSearchResultsGlobally();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGlobalSearchOrder);
  } else {
    initGlobalSearchOrder();
  }
})();
