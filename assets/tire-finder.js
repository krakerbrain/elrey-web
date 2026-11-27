/**
 * Tire Finder Web Component / Script for Shopify Dawn
 * Neumáticos El Rey - Quilpué
 */

if (!customElements.get('tire-finder')) {
  class TireFinder extends HTMLElement {
    constructor() {
      super();
      
      // Default common tire dimensions matrix for Chile/LatAm market
      // Ancho -> Perfil -> Array of Aros
      this.tireData = {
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
    }

    connectedCallback() {
      this.anchoSelect = this.querySelector('[name="ancho"]');
      this.perfilSelect = this.querySelector('[name="perfil"]');
      this.aroSelect = this.querySelector('[name="aro"]');
      this.submitBtn = this.querySelector('.tire-finder-btn');
      this.helpBtn = this.querySelector('.tire-finder-card__help-btn');
      this.modal = document.getElementById('TireHelperModal');
      this.collectionUrl = '/collections/all';

      if (!this.anchoSelect || !this.perfilSelect || !this.aroSelect) return;

      const dataEl = document.getElementById('ElreyHeaderTireData');
      if (dataEl?.dataset.collectionUrl) {
        this.collectionUrl = dataEl.dataset.collectionUrl.split('?')[0] || '/collections/all';
      }

      if (window.ElreyTireMatrix && Object.keys(window.ElreyTireMatrix).length) {
        this.tireData = window.ElreyTireMatrix;
      }

      this.initEvents();
      this.populateAncho();

      window.addEventListener('elrey:tire-data-updated', (e) => {
        if (e.detail?.matrix && Object.keys(e.detail.matrix).length) {
          this.tireData = e.detail.matrix;
          this.populateAncho();
        }
      });
    }

    initEvents() {
      this.anchoSelect.addEventListener('change', () => this.handleAnchoChange());
      this.perfilSelect.addEventListener('change', () => this.handlePerfilChange());
      this.aroSelect.addEventListener('change', () => this.handleAroChange());

      if (this.submitBtn) {
        this.submitBtn.addEventListener('click', (e) => this.handleSubmit(e));
      }

      if (this.helpBtn && this.modal) {
        this.helpBtn.addEventListener('click', () => this.openModal());
        const closeBtn = this.modal.querySelector('.tire-helper-modal__close');
        if (closeBtn) {
          closeBtn.addEventListener('click', () => this.closeModal());
        }
        this.modal.addEventListener('click', (e) => {
          if (e.target === this.modal) this.closeModal();
        });
      }
    }

    populateAncho() {
      const anchos = Object.keys(this.tireData).sort((a, b) => Number(a) - Number(b));
      this.resetSelect(this.anchoSelect, 'Selecciona Ancho');
      this.resetSelect(this.perfilSelect, 'Selecciona Perfil', true);
      this.resetSelect(this.aroSelect, 'Selecciona Aro', true);

      anchos.forEach(ancho => {
        const option = document.createElement('option');
        option.value = ancho;
        option.textContent = `${ancho} mm`;
        this.anchoSelect.appendChild(option);
      });

      this.updateSubmitState();
    }

    handleAnchoChange() {
      const selectedAncho = this.anchoSelect.value;
      this.resetSelect(this.perfilSelect, 'Selecciona Perfil', !selectedAncho);
      this.resetSelect(this.aroSelect, 'Selecciona Aro', true);

      if (selectedAncho && this.tireData[selectedAncho]) {
        const perfiles = Object.keys(this.tireData[selectedAncho]).sort((a, b) => Number(a) - Number(b));
        perfiles.forEach(perfil => {
          const option = document.createElement('option');
          option.value = perfil;
          option.textContent = perfil;
          this.perfilSelect.appendChild(option);
        });
      }

      this.updateSubmitState();
    }

    handlePerfilChange() {
      const selectedAncho = this.anchoSelect.value;
      const selectedPerfil = this.perfilSelect.value;

      this.resetSelect(this.aroSelect, 'Selecciona Aro', !selectedPerfil);

      if (selectedAncho && selectedPerfil && this.tireData[selectedAncho]?.[selectedPerfil]) {
        const rawAros = this.tireData[selectedAncho][selectedPerfil];
        const aros = Array.isArray(rawAros)
          ? rawAros
          : Object.keys(rawAros).sort((a, b) => parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10));
        aros.forEach(aro => {
          const option = document.createElement('option');
          option.value = aro;
          const isAvail = Array.isArray(rawAros) ? true : Boolean(rawAros[aro]);
          option.textContent = isAvail ? aro : `${aro} (Sin stock)`;
          this.aroSelect.appendChild(option);
        });
      }

      this.updateSubmitState();
    }

    handleAroChange() {
      this.updateSubmitState();
    }

    resetSelect(selectElement, placeholderText, disabled = false) {
      selectElement.innerHTML = `<option value="">${placeholderText}</option>`;
      selectElement.disabled = disabled;
    }

    updateSubmitState() {
      if (!this.submitBtn) return;
      const isValid = Boolean(this.anchoSelect.value && this.perfilSelect.value && this.aroSelect.value);
      this.submitBtn.disabled = !isValid;
    }

    handleSubmit(e) {
      e.preventDefault();
      const ancho = this.anchoSelect.value;
      const perfil = this.perfilSelect.value;
      const aro = this.aroSelect.value;

      if (!ancho || !perfil || !aro) return;

      const cleanAro = aro.startsWith('R') ? aro : `R${aro}`;
      const params = new URLSearchParams({ ancho, perfil, aro: cleanAro });
      window.location.href = `${this.collectionUrl}?${params.toString()}`;
    }

    openModal() {
      if (this.modal) this.modal.classList.add('is-open');
    }

    closeModal() {
      if (this.modal) this.modal.classList.remove('is-open');
    }
  }

  customElements.define('tire-finder', TireFinder);
}
