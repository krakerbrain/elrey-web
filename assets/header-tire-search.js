/**
 * Header Tire Search Component
 * Neumáticos El Rey - Quilpué
 * Construye el árbol Ancho -> Perfil -> Aro desde el catálogo real de la tienda
 * y redirige al filtro exacto del catálogo (/collections/all?ancho=...&perfil=...&aro=...).
 */

(function () {
  'use strict';

  const CACHE_KEY = 'elrey_tire_matrix_v1';
  const CACHE_TTL_MS = 10 * 60 * 1000;
  const FETCH_BATCH_SIZE = 4;

  function normalizeText(value) {
    return (value || '').toString().trim();
  }

  function normalizeAro(value) {
    const clean = normalizeText(value).toUpperCase().replace(/^R+/, '');
    return clean ? `R${clean}` : '';
  }

  function numericValue(value) {
    const match = normalizeText(value).match(/(\d+(?:\.\d+)?)/);
    return match ? parseFloat(match[1]) : Number.MAX_SAFE_INTEGER;
  }

  function buildMatrixFromItems(items) {
    const matrix = {};
    items.forEach((item) => {
      const ancho = normalizeText(item.w);
      const perfil = normalizeText(item.p);
      const aro = normalizeAro(item.r);
      if (!ancho || !perfil || !aro) return;

      if (!matrix[ancho]) matrix[ancho] = {};
      if (!matrix[ancho][perfil]) matrix[ancho][perfil] = {};
      const prevAvail = Boolean(matrix[ancho][perfil][aro]);
      matrix[ancho][perfil][aro] = prevAvail || Boolean(item.a);
    });
    return matrix;
  }

  function readCachedMatrix(expectedTotal) {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        !parsed.matrix ||
        typeof parsed.ts !== 'number' ||
        Date.now() - parsed.ts > CACHE_TTL_MS ||
        (expectedTotal > 0 && parsed.totalCount !== expectedTotal)
      ) {
        return null;
      }
      return parsed.matrix;
    } catch (err) {
      return null;
    }
  }

  function writeCachedMatrix(totalCount, matrix) {
    try {
      sessionStorage.setItem(
        CACHE_KEY,
        JSON.stringify({
          totalCount,
          ts: Date.now(),
          matrix
        })
      );
    } catch (err) {
      // Ignore storage quota / private mode errors
    }
  }

  function extractItemsFromDocument(doc) {
    return Array.from(doc.querySelectorAll('.tires-catalog__item')).map((el) => ({
      w: el.dataset.ancho,
      p: el.dataset.perfil,
      r: el.dataset.aro,
      a: el.dataset.available === '1'
    }));
  }

  async function fetchAllCatalogMatrix(collectionUrl) {
    const baseUrl = (collectionUrl || '/collections/all').split('?')[0];
    const firstResp = await fetch(`${baseUrl}?page=1`);
    if (!firstResp.ok) return null;

    const firstHtml = await firstResp.text();
    const firstDoc = new DOMParser().parseFromString(firstHtml, 'text/html');
    const catalogRoot = firstDoc.querySelector('[data-tires-catalog]');
    const totalPages = parseInt(catalogRoot?.dataset.totalPages || '1', 10);
    const items = extractItemsFromDocument(firstDoc);

    for (let start = 2; start <= totalPages; start += FETCH_BATCH_SIZE) {
      const pages = [];
      for (let p = start; p < start + FETCH_BATCH_SIZE && p <= totalPages; p++) {
        pages.push(p);
      }

      const batchItems = await Promise.all(
        pages.map(async (page) => {
          try {
            const resp = await fetch(`${baseUrl}?page=${page}`);
            if (!resp.ok) return [];
            const html = await resp.text();
            const doc = new DOMParser().parseFromString(html, 'text/html');
            return extractItemsFromDocument(doc);
          } catch (err) {
            return [];
          }
        })
      );

      batchItems.forEach((list) => items.push(...list));
    }

    return buildMatrixFromItems(items);
  }

  function parseUrlSelection() {
    try {
      const params = new URLSearchParams(window.location.search);
      const rawAncho = normalizeText(params.get('ancho'));
      const rawPerfil = normalizeText(params.get('perfil'));
      const rawAro = normalizeText(params.get('aro'));

      // Only restore exact single-measure selection from catalog URL params
      if (rawAncho && !rawAncho.includes(',')) {
        return {
          ancho: rawAncho,
          perfil: rawPerfil && !rawPerfil.includes(',') ? rawPerfil : '',
          aro: rawAro && !rawAro.includes(',') ? normalizeAro(rawAro) : ''
        };
      }

      // Backwards-compatible fallback for ?q=235/45R18
      const q = params.get('q');
      if (q) {
        const decoded = decodeURIComponent(q).trim();
        const match = decoded.match(/^(\d{3})(?:[\/\s-](\d{2}))?(?:[\/\s-]?[Rr]?(\d{2}))?/);
        if (match) {
          return {
            ancho: match[1] || '',
            perfil: match[2] || '',
            aro: match[3] ? `R${match[3]}` : ''
          };
        }
      }
    } catch (err) {
      // Fail silently
    }
    return { ancho: '', perfil: '', aro: '' };
  }

  function initHeaderTireSearch() {
    const form = document.getElementById('HeaderTireSearch');
    if (!form || form.dataset.initialized === 'true') return;
    form.dataset.initialized = 'true';

    const anchoSelect = document.getElementById('HeaderSearchAncho');
    const perfilSelect = document.getElementById('HeaderSearchPerfil');
    const aroSelect = document.getElementById('HeaderSearchAro');
    const perfilWrap = document.getElementById('HeaderSearchPerfilWrap');
    const aroWrap = document.getElementById('HeaderSearchAroWrap');
    const queryInput = document.getElementById('HeaderTireQuery');

    if (!anchoSelect || !perfilSelect || !aroSelect) return;

    const dataEl = document.getElementById('ElreyHeaderTireData');
    const collectionUrl = (dataEl?.dataset.collectionUrl || '/collections/all').split('?')[0];
    const totalCount = parseInt(dataEl?.dataset.totalCount || '0', 10);

    let initialItems = [];
    if (dataEl) {
      try {
        initialItems = JSON.parse(dataEl.textContent || '[]');
      } catch (err) {
        initialItems = [];
      }
    }

    let tireData = buildMatrixFromItems(initialItems);
    let userInteracted = false;

    const cached = readCachedMatrix(totalCount);
    if (cached) {
      tireData = cached;
    }

    window.ElreyTireMatrix = tireData;

    function resetSelect(select, placeholder, disabled, wrap) {
      select.innerHTML = `<option value="">${placeholder}</option>`;
      select.disabled = Boolean(disabled);
      if (wrap) {
        wrap.classList.toggle('is-disabled', Boolean(disabled));
      }
    }

    function buildSearchQuery() {
      const ancho = normalizeText(anchoSelect.value);
      const perfil = normalizeText(perfilSelect.value);
      const aro = normalizeAro(aroSelect.value);

      if (ancho && perfil && aro) return `${ancho}/${perfil}${aro}`;
      if (ancho && perfil) return `${ancho}/${perfil}`;
      if (ancho) return ancho;
      return '';
    }

    function updateHiddenQuery() {
      if (queryInput) {
        queryInput.value = buildSearchQuery();
      }
    }

    function populatePerfiles(anchoVal) {
      resetSelect(perfilSelect, 'Perfil', !anchoVal, perfilWrap);
      resetSelect(aroSelect, 'Aro', true, aroWrap);

      if (anchoVal && tireData[anchoVal]) {
        const perfiles = Object.keys(tireData[anchoVal]).sort((a, b) => numericValue(a) - numericValue(b));
        perfiles.forEach((p) => {
          const opt = document.createElement('option');
          opt.value = p;
          opt.textContent = p;
          perfilSelect.appendChild(opt);
        });
        perfilSelect.disabled = perfiles.length === 0;
        if (perfilWrap) perfilWrap.classList.toggle('is-disabled', perfiles.length === 0);
      }
    }

    function populateAros(anchoVal, perfilVal) {
      resetSelect(aroSelect, 'Aro', !perfilVal, aroWrap);

      const aroMap = anchoVal && perfilVal ? tireData[anchoVal]?.[perfilVal] : null;
      if (aroMap) {
        const aros = Object.keys(aroMap).sort((a, b) => numericValue(a) - numericValue(b));
        aros.forEach((aro) => {
          const opt = document.createElement('option');
          opt.value = aro;
          opt.textContent = aroMap[aro] ? aro : `${aro} (Sin stock)`;
          aroSelect.appendChild(opt);
        });
        aroSelect.disabled = aros.length === 0;
        if (aroWrap) aroWrap.classList.toggle('is-disabled', aros.length === 0);
      }
    }

    function applySelection(sel) {
      if (sel.ancho && tireData[sel.ancho]) {
        anchoSelect.value = sel.ancho;
        populatePerfiles(sel.ancho);

        if (sel.perfil && tireData[sel.ancho][sel.perfil]) {
          perfilSelect.value = sel.perfil;
          populateAros(sel.ancho, sel.perfil);

          const targetAro = normalizeAro(sel.aro);
          if (targetAro && Object.prototype.hasOwnProperty.call(tireData[sel.ancho][sel.perfil], targetAro)) {
            aroSelect.value = targetAro;
          }
        }
      }
      updateHiddenQuery();
    }

    function renderAnchos(preserveCurrent) {
      const current = preserveCurrent
        ? {
            ancho: normalizeText(anchoSelect.value),
            perfil: normalizeText(perfilSelect.value),
            aro: normalizeText(aroSelect.value)
          }
        : null;

      resetSelect(anchoSelect, 'Ancho', false);
      resetSelect(perfilSelect, 'Perfil', true, perfilWrap);
      resetSelect(aroSelect, 'Aro', true, aroWrap);

      const anchos = Object.keys(tireData).sort((a, b) => numericValue(a) - numericValue(b));
      anchos.forEach((ancho) => {
        const opt = document.createElement('option');
        opt.value = ancho;
        opt.textContent = `${ancho} mm`;
        anchoSelect.appendChild(opt);
      });

      if (current && current.ancho) {
        applySelection(current);
      } else if (!userInteracted) {
        applySelection(parseUrlSelection());
      }
    }

    function updateMatrix(newMatrix) {
      if (!newMatrix || !Object.keys(newMatrix).length) return;
      tireData = newMatrix;
      window.ElreyTireMatrix = tireData;
      renderAnchos(userInteracted);
      window.dispatchEvent(new CustomEvent('elrey:tire-data-updated', { detail: { matrix: tireData } }));
    }

    anchoSelect.addEventListener('change', () => {
      userInteracted = true;
      populatePerfiles(normalizeText(anchoSelect.value));
      updateHiddenQuery();
    });

    perfilSelect.addEventListener('change', () => {
      userInteracted = true;
      populateAros(normalizeText(anchoSelect.value), normalizeText(perfilSelect.value));
      updateHiddenQuery();
    });

    aroSelect.addEventListener('change', () => {
      userInteracted = true;
      updateHiddenQuery();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ancho = normalizeText(anchoSelect.value);
      const perfil = normalizeText(perfilSelect.value);
      const aro = normalizeAro(aroSelect.value);

      const params = new URLSearchParams();
      if (ancho) params.set('ancho', ancho);
      if (perfil) params.set('perfil', perfil);
      if (aro) params.set('aro', aro);

      const qs = params.toString();
      window.location.href = qs ? `${collectionUrl}?${qs}` : collectionUrl;
    });

    // Initial render from inline catalog seed (or session cache)
    renderAnchos(false);

    // If catalog has > 50 products and wasn't cached yet, hydrate complete matrix
    if (!cached && totalCount > 50) {
      const hasCatalogOnPage = Boolean(document.querySelector('[data-tires-catalog]'));

      if (hasCatalogOnPage) {
        document.addEventListener('tires-catalog:loaded', (e) => {
          if (!e.detail?.isComplete || !Array.isArray(e.detail.records)) return;
          const items = e.detail.records.map((rec) => ({
            w: rec.ancho,
            p: rec.perfil,
            r: rec.aro,
            a: rec.availability === '1'
          }));
          const fullMatrix = buildMatrixFromItems(items);
          writeCachedMatrix(totalCount, fullMatrix);
          updateMatrix(fullMatrix);
        });
      } else {
        fetchAllCatalogMatrix(collectionUrl)
          .then((fullMatrix) => {
            if (!fullMatrix) return;
            writeCachedMatrix(totalCount, fullMatrix);
            updateMatrix(fullMatrix);
          })
          .catch(() => {
            // Keep initial 50-item seed if background fetch fails
          });
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initHeaderTireSearch);
  } else {
    initHeaderTireSearch();
  }
  document.addEventListener('shopify:section:load', initHeaderTireSearch);
})();
