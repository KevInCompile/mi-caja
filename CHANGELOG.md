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

## [1.0.0] - 2026-12-26

### Añadido

- Base operativa de Mi Caja: multi-tenant con RBAC (ADMIN / CAJERO).
- Navegación en 4 grupos y panel «Para resolver hoy» en el balance.
- Cierres diarios, gastos, retiros, Transferencia, deudas e ingesta por foto
  (web + bot de Telegram).
- Contraste WCAG AA en tokens de interfaz (`DESIGN.md`).
- Indicador visible de versión SemVer (`AppVersion`) en sidebar, login y
  configuración, con SHA corto de Vercel cuando está disponible.
