# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/),
y este proyecto adhiere a [Semantic Versioning](https://semver.org/lang/es/).

## [1.5.0] - 2027-01-01

### Cambiado

- El nombre visible de la app queda unificado en «Mi Caja»: el bot de
  Telegram se presenta así, el subtítulo de la tienda sin dirección dice
  «Su tienda», y los comentarios y el plan de la app móvil dejan de usar
  el nombre anterior del proyecto.

## [1.4.0] - 2026-12-30

### Añadido

- Tarjeta «Contraseña» en Configuración: el administrador cambia su propia
  contraseña confirmando la actual, con errores en el formulario y límite
  de intentos.

### Seguridad

- Cambiar la contraseña cierra las demás sesiones de la cuenta; la sesión
  desde la que se hizo el cambio sigue abierta. Al desplegar esta versión,
  todos los usuarios deben iniciar sesión una vez.
- Las contraseñas nuevas de más de 72 bytes se rechazan: bcrypt ignora lo
  que pasa de ese largo.
- Solo un administrador puede cambiar su contraseña. Un cajero recibe un
  rechazo genérico y el hash no cambia.

## [1.3.2] - 2026-12-27

### Corregido

- La etiqueta de versión en la interfaz (sidebar, menú móvil, login y
  configuración) muestra solo el SemVer (`vX.Y.Z`), sin el hash del
  commit al lado.

## [1.3.1] - 2026-12-27

### Corregido

- En el menú lateral móvil, «Cerrar sesión» ya no se superpone sobre
  «Compras» ni otros ítems: el drawer usa altura `dvh`, el nav hace
  scroll interno (`min-h-0 flex-1 overflow-y-auto`) y el pie queda
  fijo con `shrink-0` y safe-area inferior.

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
