/**
 * Header Tire Search Component
 * Neumáticos El Rey - Quilpué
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
      "70": ["R13", "R14"]
    },
    "175": {
      "60": ["R14", "R15"],
      "65": ["R14", "R15"],
      "70": ["R13", "R14"]
    },
    "185": {
      "55": ["R15", "R16"],
      "60": ["R14", "R15"],
      "65": ["R14", "R15"]
    },
    "195": {
      "50": ["R15", "R16"],
      "55": ["R15", "R16"],
      "60": ["R15", "R16"],
      "65": ["R15"]
    },
    "205": {
      "45": ["R17", "R18"],
      "50": ["R16", "R17"],
      "55": ["R16", "R17"],
      "60": ["R15", "R16"],
      "65": ["R15", "R16"]
    },
    "215": {
      "45": ["R17", "R18"],
      "50": ["R17", "R18"],
      "55": ["R16", "R17", "R18"],
      "60": ["R16", "R17"],
      "65": ["R16", "R17"]
    },
    "225": {
      "40": ["R18", "R19"],
      "45": ["R17", "R18", "R19"],
      "50": ["R17", "R18"],
      "55": ["R17", "R18", "R19"],
      "60": ["R16", "R17", "R18"],
      "65": ["R17"]
    },
    "235": {
      "40": ["R18", "R19"],
      "45": ["R18", "R19"],
      "50": ["R18", "R19"],
      "55": ["R17", "R18", "R19"],
      "60": ["R16", "R17", "R18"],
      "65": ["R16", "R17"]
    },
    "245": {
      "40": ["R18", "R19", "R20"],
      "45": ["R18", "R19", "R20"],
      "50": ["R18", "R20"],
      "70": ["R16", "R17"]
    },
    "255": {
      "35": ["R19", "R20"],
      "40": ["R19", "R20"],
      "55": ["R18", "R19", "R20"],
      "60": ["R18"],
      "70": ["R16", "R17"]
    },
    "265": {
      "35": ["R19", "R20"],
      "40": ["R20", "R21"],
      "60": ["R18"],
      "65": ["R17", "R18"],
      "70": ["R16", "R17"]
    },
    "275": {
      "40": ["R20", "R21"],
      "45": ["R20", "R21"],
      "65": ["R18", "R20"],
      "70": ["R16", "R17", "R18"]
    }
  };

  const form = document.getElementById('HeaderTireSearch');
  if (!form) return;

  const anchoSelect = document.getElementById('HeaderSearchAncho');
  const perfilSelect = document.getElementById('HeaderSearchPerfil');
  const aroSelect = document.getElementById('HeaderSearchAro');
  const queryInput = document.getElementById('HeaderTireQuery');

  // Inicializar select de Ancho
  const anchos = Object.keys(tireData).sort((a, b) => Number(a) - Number(b));
  anchos.forEach(ancho => {
    const opt = document.createElement('option');
    opt.value = ancho;
    opt.textContent = ancho;
    anchoSelect.appendChild(opt);
  });

  function resetSelect(select, placeholder) {
    select.innerHTML = `<option value="">${placeholder}</option>`;
  }

  anchoSelect.addEventListener('change', () => {
    const val = anchoSelect.value;
    resetSelect(perfilSelect, 'Perfil');
    resetSelect(aroSelect, 'Aro');

    if (val && tireData[val]) {
      const perfiles = Object.keys(tireData[val]).sort((a, b) => Number(a) - Number(b));
      perfiles.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p;
        opt.textContent = p;
        perfilSelect.appendChild(opt);
      });
    }
  });

  perfilSelect.addEventListener('change', () => {
    const anchoVal = anchoSelect.value;
    const perfilVal = perfilSelect.value;
    resetSelect(aroSelect, 'Aro');

    if (anchoVal && perfilVal && tireData[anchoVal]?.[perfilVal]) {
      const aros = tireData[anchoVal][perfilVal];
      aros.forEach(aro => {
        const opt = document.createElement('option');
        opt.value = aro;
        opt.textContent = aro;
        aroSelect.appendChild(opt);
      });
    }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ancho = anchoSelect.value.trim();
    const perfil = perfilSelect.value.trim();
    const aro = aroSelect.value.trim();

    const parts = [ancho, perfil, aro].filter(Boolean);
    if (parts.length === 0) {
      window.location.href = '/collections/all';
      return;
    }

    const searchQuery = parts.join(' ');
    window.location.href = `/search?type=product&options%5Bprefix%5D=last&q=${encodeURIComponent(searchQuery)}`;
  });
});
