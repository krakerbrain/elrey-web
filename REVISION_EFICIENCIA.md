# Revisión General de Eficiencia y Arquitectura — Neumáticos El Rey

Fecha: 2026-11-26  
Tag de referencia: `v1.1.0` (`4259d2d`)

Tras revisar los archivos clave del tema (JavaScript, Liquid, CSS y pesos de assets), el código es funcional y está bien organizado por secciones, pero existen **oportunidades claras de mejora en rendimiento, mantenibilidad y UX**.

---

## 1. Rendimiento y Red (Impacto Alto)

### 1.1. Carga secuencial de páginas HTML y recalculo repetido en `assets/tires-catalog.js`
- **Qué ocurre:**
  - `snippets/tires-catalog.liquid` (línea 20) pagina de a `48` productos y `TiresCatalog.loadRemainingPages()` (`assets/tires-catalog.js#L98-L130`) descarga el resto de páginas **en serie** (una tras otra con `await fetch(...)`), parsea el HTML completo con `DOMParser` y vuelve a ejecutar `renderFilterOptions()` y `applyFiltersAndRender()` por cada página que llega.
  - En `applyFiltersAndRender()` (`assets/tires-catalog.js#L429-L454`), `getItemData(el)` se ejecuta en cada comparación de `filtered.sort()` (`O(N log N)` lecturas de `dataset`, `parseFloat` y `formatAroDisplay`).
  - El input de búsqueda de marca/modelo (`assets/tires-catalog.js#L187`) dispara todo el re-renderizado en cada tecla sin *debounce*.
- **Cómo mejorarlo:**
  - Pre-cachear los datos normalizados de cada producto una única vez al importarlo (`{ el, type, vendor, model, availability, ancho, aro, perfil, price, title, haystack, sortOrder }`).
  - Descargar las páginas restantes en paralelo con concurrencia controlada (ej. lotes de 3–4 requests) o desde un endpoint/template JSON ligero en lugar de parsear HTML entero.
  - Agregar *debounce* (150–200 ms) al buscador de marca/modelo y evitar llamar `renderFilterOptions()` en cada página intermedia si puede hacerse al final o de forma incremental.

### 1.2. Cascada de errores 404 al cargar logos de marcas (`snippets/brand-logo.liquid`)
- **Qué ocurre:**
  - En `snippets/brand-logo.liquid#L14-L43`, cada tarjeta intenta cargar `<vendor_handle>.png` y, si falla, su `onerror` inline prueba secuencialmente hasta **6 URLs distintas** (`marca-<handle>.png`, `<handle>.jpg`, `marca-<handle>.jpg`, `<clean>.png`, `marca-<clean>.png`, `<handle>.svg`).
  - Por cada marca sin logo o con otro nombre/extensión se disparan múltiples requests `404` por tarjeta.
- **Cómo mejorarlo:**
  - Estandarizar los assets de marca a una única convención (por ejemplo `<vendor_handle>.png`) o usar un mapa explícito `case vendor_clean` en Liquid para no disparar peticiones fallidas en el navegador.

### 1.3. Imágenes PNG muy pesadas y sin `srcset` responsivo
- **Qué ocurre:**
  - En `assets/` hay fotografías nuevas en PNG que superan los 1.5–2 MB cada una (más de **7.6 MB** combinados):
    - `assets/nosotros-taller.png` (**2085 KB**)
    - `assets/nosotros-fachada.png` (**2048 KB**)
    - `assets/nosotros-balanceo.png` (**1951.9 KB**)
    - `assets/nosotros-atencion-clientes.png` (**1560.9 KB**)
    - `assets/about-seguridad-inside.jpg` (**348.4 KB**)
  - Al referenciarse con `asset_url` directo (`snippets/nosotros-experience-content.liquid#L169`, `sections/about-why-us.liquid#L27`), Shopify no sirve formatos modernos (`WebP`/`AVIF`) ni `srcset` adaptativos por ancho de pantalla.
- **Cómo mejorarlo:**
  - Convertir las 4 fotos PNG de Nosotros a **WebP o JPG optimizado** (bajan de ~2 MB a ~120–250 KB cada una, ahorrando >85% de ancho de banda).
  - Usar `image_url` + `image_tag` con `widths` y `sizes` cuando las imágenes provengan del Theme Editor (`image_picker`).

### 1.4. Doble parseo del título en Liquid para extraer marca/modelo/medida
- **Qué ocurre:**
  - `snippets/tires-catalog.liquid#L98-L216` procesa `product.title` y `product.tags` con múltiples `split`/`replace`/`remove_first` por cada producto, y luego `snippets/card-product.liquid#L65-L96` vuelve a parsear el mismo título desde cero.
- **Cómo mejorarlo:**
  - Extraer el cálculo a un snippet único o pasar `tire_model` y `tire_medida` ya calculados desde `tires-catalog.liquid` a `card-product.liquid` como parámetros opcionales.
  - Apoyarse en metafields (`custom.ancho`, `custom.perfil`, `custom.aro`, `custom.modelo`) para no depender de parsing de texto libre.

---

## 2. Mantenibilidad y Arquitectura (Impacto Medio)

### 2.1. Diccionario de medidas hardcodeado en `assets/header-tire-search.js`
- **Qué ocurre:**
  - `tireData` (`assets/header-tire-search.js#L8-L124`) es un objeto estático en JS. Si se agrega a la tienda una medida no listada ahí, no aparece en los selectores; y si una medida del diccionario no tiene stock, igualmente lleva a una búsqueda vacía.
- **Cómo mejorarlo:**
  - Construir o actualizar el árbol `ancho -> perfil -> aro` dinámicamente desde el catálogo real de la tienda (por ejemplo, generando un bloque JSON en Liquid o desde metafields/tags de productos disponibles), o incluir un fallback de búsqueda libre.

### 2.2. Duplicación entre `nosotros-experience` y `servicios-experience`
- **Qué ocurre:**
  - `assets/nosotros-experience.js` (134 líneas) y `assets/servicios-experience.js` (122 líneas) repiten la misma lógica de tabs accesibles, teclado (`ArrowLeft`/`ArrowRight`), contador y scroll en móvil.
  - `assets/nosotros-experience.css` (795 líneas) y `assets/servicios-experience.css` (937 líneas) duplican estilos base (`.ribbon-wrapper`, `.metric-card`, `.watermark`, `.arrow-btn`, grillas de fondo).
  - En `snippets/nosotros-experience-content.liquid` y `snippets/servicios-experience-content.liquid` se duplica todo el HTML del visor para el caso con `exp_blocks` frente al fallback por defecto.
- **Cómo mejorarlo:**
  - Unificar la lógica de pestañas en un único controlador JS reutilizable.
  - Extraer estilos compartidos a una hoja base común.
  - Unificar el marcado Liquid para usar una sola estructura de renderizado tanto para `exp_blocks` como para el fallback por defecto.

### 2.3. Lógica de navegación y enlaces activos repetida en 4 archivos
- **Qué ocurre:**
  - La normalización de rutas (`NOSOTROS -> /pages/nosotros`, `SERVICIO -> /pages/servicios`, `CONTACTO -> /pages/contacto`) y el estado activo está duplicado en Liquid en:
    - `sections/header.liquid#L189-L249`
    - `sections/navigation-bar.liquid#L18-L61`
    - `snippets/header-drawer.liquid#L124-L144`
  - Además, vuelve a recalcularse en cliente en `assets/global.js#L1463-L1564` (`updateActiveNavLinks()`).
- **Cómo mejorarlo:**
  - Configurar las URLs reales directamente en el menú de **Shopify Admin → Navegación** y centralizar el render/lógica activa en un único snippet compartido.

### 2.4. Settings de sección desconectados y traducciones hardcodeadas
- **Qué ocurre:**
  - `sections/main-collection-product-grid.liquid` y `sections/main-list-collections.liquid` conservan en su `{% schema %}` settings como `products_per_page`, `columns_desktop`, `columns_mobile` o `enable_filtering`, pero renderizan `tires-catalog` con valores fijos (`paginate by 48`, `PAGE_SIZE = 24`, grilla de 3 columnas), por lo que editar esos ajustes en el Theme Editor no surte efecto.
  - En `snippets/facets.liquid` y `sections/main-search.liquid#L169-L189` se traducen `sort_options` con `case`/`if` en Liquid y se tradujo `locales/en.default.json#L196-L226` al español.
- **Cómo mejorarlo:**
  - Conectar los settings del schema al snippet `tires-catalog` o limpiar los settings no utilizados del schema.
  - Mantener `es.json` como idioma principal de la tienda y usar Shopify Search & Discovery para etiquetar los filtros nativos en español.

---

## 3. Comportamiento y UX (Detalles Técnicos)

- **Persistencia de filtros al volver atrás (`assets/tires-catalog.js`):**
  - `readInitialUrlParams()` (`assets/tires-catalog.js#L132`) lee filtros desde la URL al cargar, pero al marcar checkboxes o cambiar página no actualiza la URL (`history.replaceState`). Si el usuario entra a ver un neumático y presiona "Atrás", pierde los filtros y la página en la que estaba.
- **Conteos de filtros no cruzados (`assets/tires-catalog.js#L285-L332`):**
  - Los contadores de cada filtro reflejan siempre el total de la colección y no se recalculan según los filtros activos, por lo que pueden mostrarse opciones con número `> 0` que al combinarlas dan `0` resultados.
- **Orden "disponibles primero" en búsqueda paginada (`sections/main-search.liquid#L284-L380`):**
  - Al hacerse dentro del bloque `{% paginate search.results by 24 %}`, solo reordena disponibles vs agotados **dentro de cada página de 24 resultados** (si hay página 2, volverán a salir disponibles después de los agotados de la página 1).
- **Dependencia de CSS en catálogo (`sections/main-collection-product-grid.liquid#L1-L4`):**
  - Carga `featured-tires.css` entero para estilizar `.tire-card`. Conviene mover los estilos exclusivos de `.tire-card` a un `component-tire-card.css` compartido.
