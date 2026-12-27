# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/),
y este proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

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
