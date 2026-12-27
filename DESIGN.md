# Diseño de Mi Caja

Tokens de la interfaz. La fuente de verdad es `src/app/globals.css`. Las fuentes
se cargan en `src/app/layout.tsx`. Los colores de marca viven en la escala
`--blue-*`. El verde queda solo para el éxito.

## Color

El ancla es el azul que ya se usaba, un azul casi negro:

`lab(2.47659% -1.11372 -3.59764)` → `#030a11`

En OKLCH ese color cae en el tono **240** (L ≈ 14%, C ≈ 0.02). Los pasos 50 a 900
comparten ese tono. El **950 no se aproxima**: es el `lab()` de arriba.

El croma sube hacia el medio de la escala para que los pasos claros se lean como
azul y no como gris. El 400 no se usa para texto chico ni para bordes sobre fondo
claro: contra `--blue-50` queda en 2.46:1.

| Token | Valor | Hex aprox. | Uso |
|---|---|---|---|
| `--blue-50` | `oklch(97.5% 0.012 240)` | `#f0f8fe` | Texto sobre el azul 950, superficies ink |
| `--blue-100` | `oklch(94.5% 0.024 240)` | `#dfeffc` | Fondo suave, hover del botón claro |
| `--blue-200` | `oklch(89% 0.042 240)` | `#c3dff4` | Botón primario en oscuro, texto de apoyo sobre 950 |
| `--blue-300` | `oklch(80% 0.062 240)` | `#9ac4e2` | Texto secundario de la barra, acento sobre tinta, enlace en oscuro |
| `--blue-400` | `oklch(70% 0.085 240)` | `#6ca6ce` | Rellenos y gráficos. No para texto chico sobre claro |
| `--blue-500` | `oklch(60% 0.1 240)` | `#4188b6` | Serie de gráfico |
| `--blue-600` | `oklch(51% 0.095 240)` | `#296c97` | Anillo de foco en claro |
| `--blue-700` | `oklch(42% 0.08 240)` | `#1b5274` | Enlaces e info en claro, serie principal de gráfico |
| `--blue-800` | `oklch(32% 0.058 240)` | `#12364d` | Hover del botón oscuro |
| `--blue-900` | `oklch(22% 0.038 240)` | `#081d2a` | Tarjetas en oscuro, bloques sobre la barra |
| `--blue-950` | `lab(2.47659% -1.11372 -3.59764)` | `#030a11` | Marca: botón primario en claro, barra en oscuro, tinta |

### Papel (modo claro)

El modo claro ya no es blanco sobre azul frío: es una hoja sobre el escritorio.
Los nombres vienen de la landing (`src/app/bienvenida/page.tsx`) y viven como
tokens en `globals.css`.

| Token | Valor | Uso |
|---|---|---|
| `--escritorio` | `oklch(97.6% 0.009 87)` | Lienzo (`--background`) |
| `--hoja` | `oklch(100% 0 0)` | Tarjeta (`--card`) |
| `--hoja-alta` | `oklch(100% 0 0)` | Popover, texto sobre primario |
| `--tinta` | `oklch(23% 0.012 250)` | Texto principal (`--foreground`) |
| `--lapiz` | `oklch(52% 0.016 250)` | Texto secundario (`--muted-foreground`) |
| `--renglon` | `oklch(90.6% 0.013 87)` | Borde suave de tarjetas (`--border`) |
| `--outgoing` | `oklch(73% 0.095 58)` | Contrapunto cálido en gráficos y leyendas |
| `--hero-surface` | `oklch(28% 0.045 250)` | Bloque del total (oscuro también en claro) |
| `--radius` | `0.5rem` | Base de radios (8px) |

### Semánticos

No forman parte de la marca. Cada tono tiene variante fuerte, suave y (cuando
aplica) de borde.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--success` | `oklch(42% 0.055 180)` | `oklch(72% 0.055 180)` | Cuadre a favor, estado entregado o pagado |
| `--success-soft` | `oklch(94% 0.025 170)` | `oklch(30% 0.034 182)` | Fondo tenue del éxito |
| `--danger` | `oklch(52% 0.135 31)` | `oklch(75% 0.105 30)` | Faltante, retiro personal, error |
| `--danger-soft` | `oklch(96.7% 0.021 49)` | `oklch(31% 0.048 30)` | Fondo tenue del peligro |
| `--danger-border` | `oklch(87% 0.055 46)` | `oklch(52% 0.11 30)` | Borde del peligro |
| `--pending` | `oklch(48% 0.092 75)` | `oklch(81% 0.1 82)` | Por confirmar, obligaciones |
| `--pending-soft` | `oklch(94.5% 0.045 85)` | `oklch(31% 0.038 82)` | Fondo tenue del pendiente |
| `--pending-border` | `oklch(85% 0.07 85)` | `oklch(45% 0.052 82)` | Borde del pendiente |
| `--mark` | `oklch(42% 0.14 300)` | `oklch(78% 0.09 300)` | Transferencia (no confundirla con el éxito) |
| `--mark-soft` | `oklch(94% 0.025 320)` | `oklch(32% 0.05 300)` | Fondo tenue de la marca |

### Alias de interfaz

| Token | Claro | Oscuro |
|---|---|---|
| `--background` | `--escritorio` | `--blue-950` |
| `--foreground` | `--tinta` | `--blue-50` |
| `--card` | `--hoja` | `--blue-900` |
| `--popover` | `--hoja-alta` | `--blue-900` |
| `--primary` | `--blue-950` | `--blue-200` |
| `--primary-hover` | `--blue-800` | `--blue-100` |
| `--primary-foreground` | `--hoja-alta` | `--blue-950` |
| `--muted-foreground` | `--lapiz` | `oklch(78% 0.03 240)` |
| `--link`, `--info` | `--blue-700` | `--blue-300` |
| `--border` | `--renglon` | `oklch(34% 0.02 240)` |
| `--input` | `oklch(62% 0.016 87)` | `oklch(44% 0.028 240)` |
| `--ring` | `--blue-600` | `--blue-300` |
| `--sidebar` | `--card` (hoja) | `--blue-950` |
| `--hero-surface` | `oklch(28% 0.045 250)` | `--blue-950` |
| `--ink-surface` | `--blue-950` | `--blue-950` |
| `--ink-accent` | `--blue-300` | `--blue-300` |

En oscuro el botón no puede ser el 950: el fondo ya es ese color. El botón pasa
al 200, con texto 950. La barra lateral es hoja en claro y 950 en oscuro.

## Contraste verificado

WCAG AA: 4.5:1 texto normal, 3:1 texto grande y componentes de UI no textuales
(bordes de control, iconos). Medido con la luminancia relativa de sRGB a partir
de estos mismos valores.

`--border` y `--input` cumplen roles distintos. En claro, `--border` queda en
`--renglon` (suave, decorativo en tarjetas) y `--input` es
`oklch(62% 0.016 87)` ≈ `#8a867b`: **3.64:1** sobre `--card` (`#ffffff`) y
**3.40:1** sobre `--background` (`#faf7f0`), ambos ≥ 3:1. En oscuro, los valores
actuales de borde e input quedan **por debajo de 3:1** (ver filas abajo); este
PR no toca esos tokens.

| Par | Ratio | Umbral |
|---|---|---|
| Texto tinta sobre escritorio | ≥ 4.5:1 | 4.5 |
| Texto tinta sobre hoja (blanco) | ≥ 4.5:1 | 4.5 |
| Texto lápiz sobre escritorio / hoja | ≥ 4.5:1 | 4.5 |
| Enlace 700 sobre escritorio / hoja | ≥ 4.5:1 | 4.5 |
| Texto claro sobre botón 950 | ≥ 4.5:1 | 4.5 |
| Texto 50 sobre hover 800 | ≥ 4.5:1 | 4.5 |
| Texto de la barra sobre 950 | ≥ 4.5:1 | 4.5 |
| Texto del hero sobre hero-surface | ≥ 4.5:1 | 4.5 |
| Borde de tarjeta (`--renglon`) sobre hoja | suave (decorativo) | — |
| Borde de campo (`--input`) sobre hoja / escritorio | 3.64:1 / 3.40:1 | 3 |
| Foco 600 sobre escritorio | ≥ 3:1 | 3 |
| Éxito / peligro / pendiente / marca sobre su fondo suave | ≥ 4.5:1 | 4.5 |
| Oscuro: texto 50 sobre 950 / tarjeta 900 | ≥ 4.5:1 | 4.5 |
| Oscuro: secundario y enlace sobre 950 / 900 | ≥ 4.5:1 | 4.5 |
| Oscuro: `--input` (`#455561`) sobre 950 / 900 | 2.58:1 / 2.23:1 (bajo 3:1) | 3 |
| Oscuro: `--border` (`#2f3a41`) sobre 950 / 900 | 1.70:1 / 1.47:1 (bajo 3:1) | 3 |
| Oscuro: semánticos sobre su suave | ≥ 4.5:1 | 4.5 |

El estado deshabilitado baja la opacidad a la mitad. WCAG no le exige el mismo
ratio al control inactivo.

## Tipografía

Se cargan tres familias en `src/app/layout.tsx` (variables CSS) y una pila de
sistema para código:

| Rol | Familia | Variable / token | Dónde |
|---|---|---|---|
| Texto y UI | [Inter](https://fonts.google.com/specimen/Inter) | `--font-ui` → `--font-sans` | Formularios, tablas, botones, cuerpo |
| Montos | [Manrope](https://fonts.google.com/specimen/Manrope) | `--font-num` → `--font-numeric` | Precios y cantidades (`tabular-nums` + `lining-nums`) |
| Títulos | [Newsreader](https://fonts.google.com/specimen/Newsreader) | `--font-display` → `--font-heading` | Títulos, marca y cifras grandes |
| Código | Pila del sistema (`ui-monospace`) | `--font-mono` | Solo el código de Telegram. No es una fuente web |

Manrope lleva `font-variant-numeric: tabular-nums lining-nums` y tracking
cerrado (`-0.6px`) vía la clase `.font-numeric`. Newsreader es la serif de
lectura para el nombre y los montos grandes. Inter lleva el resto de la caja.

### Escala

| Paso | Tamaño | Interlineado | Uso |
|---|---|---|---|
| xs | 0.75rem | 1rem | Etiquetas, ayuda, pie |
| sm | 0.875rem | 1.25rem | Tablas, botones, texto de apoyo |
| base | 1rem | 1.5rem | Párrafos |
| lg | 1.125rem | 1.75rem | Introducciones |
| xl | 1.25rem | 1.75rem | Subtítulos de tarjeta |
| 2xl | 1.5rem | 2rem | Títulos de grupo |
| 3xl | 1.875rem | 2.25rem | Título de página en el teléfono |
| 4xl | 2.25rem | 2.5rem | Título de página en escritorio |
| 5xl | 3rem | 1.15 | — |
| 6xl | 3.75rem | 1.1 | Título de la portada en escritorio |

La barra y algunas celdas todavía usan 13px en el rótulo del ítem, heredado de
la maqueta. El piso de la escala, para etiquetas nuevas, es `xs` (12px).

## Espaciado

Base de 4px, la escala de Tailwind (`1` = 0.25rem).

| Uso | Valor |
|---|---|
| Hueco mínimo entre icono y texto | 8px (`gap-2`) |
| Relleno de tarjeta | 20px (`p-5`) |
| Relleno de página | 16px en teléfono, 40px en escritorio |
| Alto mínimo de un control tocable en la portada y en la barra | 44px (`min-h-11`) |

## Radios

`--radius` es `0.5rem` (8px). Con esa base, `--radius-md` cae en ~6.4px y
`--radius-lg` en 8px, el rango de la maqueta.

| Token | Cálculo | Uso |
|---|---|---|
| `sm` | × 0.6 | Controles chicos |
| `md` | × 0.8 | |
| `lg` | × 1 | Botones, campos |
| `xl` | × 1.4 | Tarjetas |
| `2xl` | × 1.8 | Marca, portada |
| `3xl`, `4xl` | × 2.2, × 2.6 | Reservados |

## Sombras

Sombras cortas. En claro, `--shadow-panel` tiñe con tinta azulada; en oscuro,
con negro.

| Uso | Valor |
|---|---|
| Panel (token) | `--shadow-panel` |
| Tarjeta | `shadow-sm` |
| Botón flotante | `shadow-lg` |
| Vista de la portada | `0 24px 60px rgb(3 10 17 / 0.35)` |

## Estados de componentes

| Estado | Cómo se ve |
|---|---|
| Reposo | Botón primario en `--primary`. Campo con borde `--input` (3.64:1 sobre hoja / 3.40:1 sobre escritorio en claro) |
| Hover | `--primary-hover`. En claro es el 800, para que el botón oscuro deje ver el azul |
| Foco | Borde `--ring` y anillo del mismo color. Enlaces y `<summary>` llevan un contorno sólido de 2px |
| Activo | El ítem de la barra usa `--sidebar-accent` con texto `--sidebar-accent-foreground` |
| Deshabilitado | Opacidad 50%, sin puntero |
| Inválido | Borde y anillo `--destructive` |
| Éxito / alerta / error | Fondos suaves `--success-soft`, `--pending-soft`, `--danger-soft` con su texto. No usan la escala de marca |

La barra lateral es hoja (`--card`) en claro y `--blue-950` en oscuro. El área
de trabajo es escritorio de día y 950 de noche, con tarjetas hoja / 900.

## Regla de color en la app autenticada

Dentro de `src/app/(app)/` no se usan clases ad hoc de la paleta Tailwind para
estado o acento. Están prohibidos, entre otros:

`amber-*`, `rose-*`, `orange-*`, `pink-*`, `yellow-*`, `emerald-*`, `purple-*`

Hoy quedan **15 usos legados** (`amber-*`, `rose-*`, `orange-*`) en
`src/app/(app)/`; su limpieza está programada para el Bloque 7.

Los estados salen de los tokens semánticos (`--success`, `--danger`,
`--pending`, `--mark` y sus variantes `-soft` / `-border`). La marca sale de
`--blue-*` y de los alias de interfaz. Si hace falta un tono nuevo, se agrega
como token en `globals.css` y se documenta aquí.
