/**
 * Header Tire Search Component
 * Neumáticos El Rey - Quilpué
 * Formato estándar de búsqueda: {ancho}/{perfil}{aro} (ej: 205/55R16)
 */

document.addEventListener('DOMContentLoaded', () => {
  const tireData = {
    "155": {
      "65": ["R13", "R14"],
      "70": ["R13"],
      "80": ["R12", "R13"]
    },
    "165": {
      "60": ["R14", "R15"],
      "65": ["R13", "R14"],
      "70": ["R13", "R14"],
      "80": ["R13", "R14"]
    },
    "175": {
      "60": ["R14", "R15"],
      "65": ["R14", "R15"],
      "70": ["R13", "R14"],
      "75": ["R14"],
      "80": ["R14"]
    },
    "185": {
      "55": ["R15", "R16"],
      "60": ["R14", "R15"],
      "65": ["R14", "R15"],
      "70": ["R13", "R14"],
      "75": ["R14", "R16"],
      "80": ["R14"]
    },
    "195": {
      "50": ["R15", "R16"],
      "55": ["R15", "R16"],
      "60": ["R15", "R16"],
      "65": ["R15", "R16"],
      "70": ["R14", "R15"],
      "75": ["R16"],
      "80": ["R14", "R15"]
    },
    "205": {
      "40": ["R17"],
      "45": ["R16", "R17", "R18"],
      "50": ["R16", "R17"],
      "55": ["R16", "R17"],
      "60": ["R15", "R16"],
      "65": ["R15", "R16"],
      "70": ["R15", "R16"],
      "75": ["R15", "R16"]
    },
    "215": {
      "45": ["R17", "R18"],
      "50": ["R17", "R18"],
      "55": ["R16", "R17", "R18"],
      "60": ["R16", "R17"],
      "65": ["R15", "R16", "R17"],
      "70": ["R15", "R16"],
      "75": ["R15", "R16"]
    },
    "225": {
      "40": ["R18", "R19"],
      "45": ["R17", "R18", "R19"],
      "50": ["R17", "R18"],
      "55": ["R17", "R18", "R19"],
      "60": ["R16", "R17", "R18"],
      "65": ["R17"],
      "70": ["R15", "R16"],
      "75": ["R15", "R16"]
    },
    "235": {
      "40": ["R18", "R19"],
      "45": ["R18", "R19"],
      "50": ["R18", "R19"],
      "55": ["R17", "R18", "R19", "R20"],
      "60": ["R16", "R17", "R18"],
      "65": ["R16", "R17", "R18"],
      "70": ["R16"],
      "75": ["R15"],
      "85": ["R16"]
    },
    "245": {
      "40": ["R18", "R19", "R20"],
      "45": ["R18", "R19", "R20"],
      "50": ["R18", "R20"],
      "65": ["R17"],
      "70": ["R16", "R17"],
      "75": ["R16"]
    },
    "255": {
      "35": ["R19", "R20"],
      "40": ["R19", "R20"],
      "50": ["R19", "R20"],
      "55": ["R18", "R19", "R20"],
      "60": ["R18"],
      "65": ["R17"],
      "70": ["R15", "R16", "R17"]
    },
    "265": {
      "35": ["R19", "R20"],
      "40": ["R20", "R21"],
      "60": ["R18"],
      "65": ["R17", "R18"],
      "70": ["R15", "R16", "R17"],
      "75": ["R16"]
    },
    "275": {
      "40": ["R20", "R21"],
      "45": ["R20", "R21"],
      "55": ["R20"],
      "60": ["R20"],
      "65": ["R18", "R20"],
      "70": ["R16", "R17", "R18"]
    },
    "285": {
      "50": ["R20"],
      "60": ["R18"],
      "65": ["R17", "R18"],
      "70": ["R17"],
      "75": ["R16"]
    }
  };

  const form = document.getElementById('HeaderTireSearch');
  if (!form) return;

  const anchoSelect = document.getElementById('HeaderSearchAncho');
  const perfilSelect = document.getElementById('HeaderSearchPerfil');
  const aroSelect = document.getElementById('HeaderSearchAro');
  const perfilWrap = document.getElementById('HeaderSearchPerfilWrap');
  const aroWrap = document.getElementById('HeaderSearchAroWrap');
  const queryInput = document.getElementById('HeaderTireQuery');

  if (!anchoSelect || !perfilSelect || !aroSelect) return;

  function resetSelect(select, placeholder, disabled, wrap) {
    select.innerHTML = `<option value="">${placeholder}</option>`;
    select.disabled = Boolean(disabled);
    if (wrap) {
      wrap.classList.toggle('is-disabled', Boolean(disabled));
    }
  }

  function buildSearchQuery() {
    const ancho = anchoSelect.value.trim();
    const perfil = perfilSelect.value.trim();
    const aro = aroSelect.value.trim();

    if (ancho && perfil && aro) {
      // Formato exacto estándar de medidas de neumáticos (ej: 205/55R16)
      const cleanAro = aro.startsWith('R') ? aro : `R${aro}`;
      return `${ancho}/${perfil}${cleanAro}`;
    } else if (ancho && perfil) {
      // Búsqueda por ancho y perfil (ej: 205/55)
      return `${ancho}/${perfil}`;
    } else if (ancho) {
      // Búsqueda solo por ancho (ej: 205)
      return ancho;
    }
    return '';
  }

  function updateHiddenQuery() {
    if (queryInput) {
      queryInput.value = buildSearchQuery();
    }
  }

  // 1. Inicializar select de Ancho
  const anchos = Object.keys(tireData).sort((a, b) => Number(a) - Number(b));
  anchos.forEach(ancho => {
    const opt = document.createElement('option');
    opt.value = ancho;
    opt.textContent = `${ancho} mm`;
    anchoSelect.appendChild(opt);
  });

  // 2. Evento Cambio en Ancho
  anchoSelect.addEventListener('change', () => {
    const val = anchoSelect.value;
    resetSelect(perfilSelect, 'Perfil', !val, perfilWrap);
    resetSelect(aroSelect, 'Aro', true, aroWrap);

    if (val && tireData[val]) {
      const perfiles = Object.keys(tireData[val]).sort((a, b) => Number(a) - Number(b));
      perfiles.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p;
        opt.textContent = p;
        perfilSelect.appendChild(opt);
      });
      perfilSelect.disabled = false;
      if (perfilWrap) perfilWrap.classList.remove('is-disabled');
    }

    updateHiddenQuery();
  });

  // 3. Evento Cambio en Perfil
  perfilSelect.addEventListener('change', () => {
    const anchoVal = anchoSelect.value;
    const perfilVal = perfilSelect.value;
    resetSelect(aroSelect, 'Aro', !perfilVal, aroWrap);

    if (anchoVal && perfilVal && tireData[anchoVal]?.[perfilVal]) {
      const aros = tireData[anchoVal][perfilVal];
      aros.forEach(aro => {
        const opt = document.createElement('option');
        opt.value = aro;
        opt.textContent = aro;
        aroSelect.appendChild(opt);
      });
      aroSelect.disabled = false;
      if (aroWrap) aroWrap.classList.remove('is-disabled');
    }

    updateHiddenQuery();
  });

  // 4. Evento Cambio en Aro
  aroSelect.addEventListener('change', () => {
    updateHiddenQuery();
  });

  // 5. Enviar formulario
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = buildSearchQuery();

    if (!query) {
      window.location.href = '/collections/all';
      return;
    }

    window.location.href = `/search?type=product&options%5Bprefix%5D=last&q=${encodeURIComponent(query)}`;
  });

  // 6. Restaurar selección previa si estamos en la página de búsqueda
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const q = urlParams.get('q');
    if (q) {
      const decoded = decodeURIComponent(q).trim();
      const match = decoded.match(/^(\d{3})(?:[\/\s-](\d{2}))?(?:[\/\s-]?[Rr]?(\d{2}))?/);
      if (match) {
        const [, matchedAncho, matchedPerfil, matchedAroNum] = match;
        if (matchedAncho && tireData[matchedAncho]) {
          anchoSelect.value = matchedAncho;
          anchoSelect.dispatchEvent(new Event('change'));

          if (matchedPerfil && tireData[matchedAncho][matchedPerfil]) {
            perfilSelect.value = matchedPerfil;
            perfilSelect.dispatchEvent(new Event('change'));

            const targetAro = `R${matchedAroNum}`;
            if (matchedAroNum && tireData[matchedAncho][matchedPerfil].includes(targetAro)) {
              aroSelect.value = targetAro;
              aroSelect.dispatchEvent(new Event('change'));
            }
          }
        }
      }
    }
  } catch (err) {
    // Fail silently
  }
});
