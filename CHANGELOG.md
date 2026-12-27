# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/),
y este proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

## [1.3.0] - 2026-12-27

### Añadido

- Proveedores en tarjetas con compras del periodo (selector de mes en el
  topbar), conteo de gastos del periodo y pedidos pendientes, con detalle
  en `DetailSheet`.

### Corregido

- El enlace «Exportar gastos (CSV)» de `/historial` usa el parámetro
  `archivo=` que espera `/api/exportar` (antes enviaba `tipo=`).

## [1.2.0] - 2026-12-27

### Añadido

- Tabla compacta de «Cierres anteriores» (desktop y mobile) con
  `DetailSheet` para ver motivo, responsable y editar o eliminar.
- Vencimiento visible en Deudas (vencida / por vencer / en plazo) reutilizando
  `estadoVencimiento`, expuesto en `DeudaResumen.fechaVencimiento`.
- `DetailSheet` en Deudas: detalle completo con aviso de que marcar pagada no
  mueve el balance, y cierre automático si el ítem deja de existir en la lista.

### Corregido

- El detalle de una deuda pagada ya no muestra aviso de vencida.
- «Hoy» de vencimientos (Deudas y Campanita) usa el calendario de
  America/Bogota, no el UTC del servidor.

## [1.1.0] - 2026-12-27

### Añadido

- Pedidos como notas interactivas: crear, marcar recibido / volver a pendiente
  y eliminar, sin generar gasto ni deuda.
- Filtros por texto, estado y proveedor; grilla de tarjetas con detalle en
  `DetailSheet` (desktop y móvil, FAB «Crear nota»).
- Server actions con RBAC ADMIN, validación Zod y aislamiento por `tiendaId`.

## [1.0.0] - 2026-12-26

### Añadido

- Base operativa de Mi Caja: multi-tenant con RBAC (ADMIN / CAJERO).
- Navegación en 4 grupos y panel «Para resolver hoy» en el balance.
- Cierres diarios, gastos, retiros, Transferencia, deudas e ingesta por foto
  (web + bot de Telegram).
- Contraste WCAG AA en tokens de interfaz (`DESIGN.md`).
- Indicador visible de versión SemVer (`AppVersion`) en sidebar, login y
  configuración, con SHA corto de Vercel cuando está disponible.
