# App Seguimiento de Ventas e Insumos (PWA Android + Google Sheets)

Aplicación móvil instalable (**PWA** para Android) orientada a uso personal para gestionar pedidos a encargo, compras de insumos (bolsas, etiquetas, materiales), clientes y catálogo rápido, con arquitectura **Offline-First** y **sincronización bidireccional** con Google Sheets.

---

## Características principales
- **Ventas / Pedidos**: CRUD completo con cliente, artículo, cantidad, precio, total automático, fecha de encargo, estado (`Pendiente`, `Entregado`, `Pagado`, `Cancelado`), fecha de entrega, medio de pago (`Efectivo`, `Transferencia`, `N/A`), fecha de pago y botones rápidos **Entregar** y **Cobrar** en 1 toque.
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

## 3. Instalar como App en tu celular Android (2 opciones)

### Opción A — Instalar vía archivo `.apk` (Capacitor Android)
1. Compila el `.apk` localmente (requiere Java 17 + Android SDK):
   ```bash
   npm run cap:sync
   cd android
   .\gradlew.bat assembleDebug
   ```
   El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk` (y también se genera automáticamente en **GitHub Actions → Build Android APK** como artefacto descargable `MisVentas-APK`).
2. Pasa el `.apk` a tu celular Android y ábrelo para instalarlo (habilita "Instalar apps desconocidas" si Android lo solicita).
3. Abre **Mis Ventas** → **Ajustes** y pega tu URL `/exec` y Token del Google Sheet.

> *(Opcional)* Si creas un archivo local `.env.local` con `VITE_GSHEET_URL=...` y `VITE_GSHEET_TOKEN=...` antes de compilar, el APK saldrá ya pre-conectado a tu Google Sheet.

### Opción B — Instalar como PWA (GitHub Pages)
1. Sube este proyecto a un repositorio de GitHub (rama `main`).
2. En GitHub, ve a **Settings → Pages → Source** y elige **GitHub Actions**.
3. Al finalizar el workflow `.github/workflows/deploy.yml`, abre tu URL HTTPS en **Chrome de Android**.
4. Toca el menú `⋮` de Chrome → **Agregar a la pantalla principal / Instalar aplicación**.
5. ¡Listo! Quedará instalada con su ícono propio, pantalla completa y funcionamiento offline.

## 4. Actualizaciones automáticas (OTA + descarga de APK vía GitHub Releases)
La app verifica automáticamente al abrirse (y de forma manual desde **Ajustes → Versión de Mis Ventas → Buscar**) la última versión publicada en **GitHub Releases**:
- **Cambios web/UI (OTA automático)**: descarga `dist-bundle.zip`, valida SHA-256 y reinicia la app sola sin reinstalar APK ni perder datos.
- **Cambios nativos Android (APK)**: muestra el aviso con notas de versión y el botón para descargar e instalar el nuevo `MisVentas.apk`.

### Cómo publicar una nueva versión
1. Actualiza la versión en `package.json`, `src/config/appVersion.ts` y `android/app/build.gradle` (sube `versionCode` / `APP_NATIVE_VERSION` solo si cambias plugins o permisos Android).
2. Haz commit y sube un tag `vX.Y.Z` (o ejecuta manualmente el workflow **Release OTA + Android APK** en GitHub Actions):
   ```bash
   git tag v1.1.0
   git push origin main --tags
   ```
3. El workflow `.github/workflows/release.yml` compilará `dist-bundle.zip`, `MisVentas.apk` y `version.json`, y los publicará automáticamente en GitHub Releases.
