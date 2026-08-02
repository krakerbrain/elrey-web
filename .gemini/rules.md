# Guía de Estilos CSS y Reglas del Proyecto (Neumáticos El Rey)

Para mantener la calidad, limpieza y mantenibilidad del código en este tema de Shopify, todos los desarrolladores e inteligencias artificiales deben seguir estrictamente estas reglas:

## 1. 🚫 Política de CERO `!important`
- **Queda estrictamente prohibido usar `!important`** para sobrescribir estilos de la plantilla o forzar layouts.
- Si un estilo no se aplica, **NO uses `!important`**. Aumenta la especificidad de forma limpia utilizando el selector de la sección o clase contenedora (ejemplo: `.section-header .announcement-bar__message` o `.cart-drawer .drawer__footer`).
- *Única excepción permitida:* Clases utilitarias globales de accesibilidad preexistentes en Dawn (como `.visually-hidden` o `@media (prefers-reduced-motion)`).

## 2. 📏 Escala REM en el Tema (Dawn Standard)
- En este proyecto, la raíz `html` tiene `font-size: 62.5%`.
- Esto significa que **`1rem = 10px`** (NO 16px).
- **Guía rápida de conversión:**
  - `1.2rem` = 12px
  - `1.4rem` = 14px (texto secundario)
  - `1.6rem` = 16px (texto normal / body)
  - `1.8rem` = 18px (subtítulos / texto destacado)
  - `2.0rem` = 20px
  - `2.4rem` = 24px (títulos)
- **NUNCA utilices valores menores a `1.2rem`** para texto legible (evitar confusiones donde se crea que `0.8rem` es 14px).

## 3. 🧩 Separación de Responsabilidades y Arquitectura
- **Estilos del Header y Barra de Anuncios:** Deben estar exclusivamente dentro de `sections/header.liquid` o `assets/component-header.css`.
- **Estilos de Secciones Específicas:** El CSS de un componente (ej. `tire-finder.css`) **solo debe afectar a su propia sección**. Está prohibido incluir estilos para el header, footer o elementos globales dentro de archivos de secciones individuales.

## 4. 🎨 Uso de Variables de Color
- Utiliza las variables CSS definidas en el sistema (`var(--elrey-red)`, `var(--elrey-dark-bg)`, `var(--color-foreground)`, etc.) en lugar de escribir colores hexadecimales hardcodeados (`#ffffff`, `#111827`).
