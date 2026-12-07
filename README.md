# App Seguimiento de Ventas e Insumos (PWA Android + Google Sheets)

Aplicación móvil instalable (**PWA** para Android) orientada a uso personal para gestionar pedidos a encargo, compras de insumos (bolsas, etiquetas, materiales), clientes y catálogo rápido, con arquitectura **Offline-First** y **sincronización bidireccional** con Google Sheets.

---

## Características principales
- **Ventas / Pedidos**: CRUD completo con cliente, artículo, cantidad, precio, total automático, fecha de encargo, estado (`Pendiente`, `Pagado`, `Cancelado`), medio de pago (`Efectivo`, `Transferencia`, `N/A`), fecha de pago y botón rápido **Cobrar** en 1 toque.
- **Compras de Insumos**: Registro de bolsas, etiquetas, empaques y materiales con categorías, proveedor, medio de pago y totales.
- **Clientes y Catálogo**: Agenda de clientes con historial de pedidos y deuda pendiente + catálogo de productos frecuentes con precio sugerido.
- **Offline-First (IndexedDB / Dexie)**: Funciona al instante sin internet y encola los cambios para subirlos automáticamente al reconectarse.
- **Google Sheets como respaldo y lectura externa**: Sincronización bidireccional vía Google Apps Script + pestaña `Resumen` solo lectura con fórmulas automáticas para compartir con otras personas.
- **Respaldo local**: Descarga en cualquier momento en CSV o JSON.

---

## 1. Desarrollo local (PC)
```bash
npm install
npm run dev
```

## 2. Conectar con tu Google Sheet
Sigue la guía paso a paso en [`apps-script/INSTRUCCIONES_GSHEET.md`](./apps-script/INSTRUCCIONES_GSHEET.md) usando el código de [`apps-script/Code.gs`](./apps-script/Code.gs).

## 3. Instalar como App en tu celular Android (Gratis con GitHub Pages)
1. Sube este proyecto a un repositorio de GitHub (rama `main`).
2. En GitHub, ve a **Settings → Pages → Source** y elige **GitHub Actions**.
3. Al finalizar el workflow `.github/workflows/deploy.yml`, abre tu URL HTTPS en **Chrome de Android**.
4. Toca el menú `⋮` de Chrome → **Agregar a la pantalla principal / Instalar aplicación**.
5. ¡Listo! Quedará instalada con su ícono propio, pantalla completa y funcionamiento offline.
