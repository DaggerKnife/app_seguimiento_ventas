# Guía de Configuración: Google Sheet + Apps Script (3 minutos)

Sigue estos pasos **una sola vez** para conectar tu App Android con tu Google Sheet.

---

## Paso 1 — Crear tu Google Sheet
1. Entra a [Google Sheets](https://sheets.new) y crea una hoja nueva (ej. `Seguimiento Ventas e Insumos`).
2. En el menú superior, ve a **Extensiones → Apps Script**.

## Paso 2 — Pegar el código del Backend
1. Borra el contenido inicial del editor (`function myFunction() {}`).
2. Copia **todo** el contenido del archivo `apps-script/Code.gs` de este proyecto y pégalo en el editor.
3. Haz clic en **Guardar** (ícono de disquete o `Ctrl + S`).

## Paso 3 — Inicializar las Pestañas y Crear tu Token Privado
1. Recarga la pestaña de tu **Google Sheet** (presiona `F5`).
2. Verás un nuevo menú arriba llamado **App Seguimiento Ventas**.
3. Haz clic en **App Seguimiento Ventas → 1. Inicializar / Reparar Pestañas**.
   - La primera vez Google te pedirá permisos: elige tu cuenta → **Configuración avanzada** → **Ir a ... (no seguro)** → **Permitir** (es tu propio script).
   - Esto creará automáticamente las pestañas `Resumen`, `Stock_Resumen`, `Ventas`, `Compras_Insumos`, `Insumos`, `Clientes` y `Catalogo`.
4. Haz clic en **App Seguimiento Ventas → 2. Configurar o Ver Token Secreto**.
   - Ingresa una contraseña larga o déjalo vacío para que genere un token seguro automáticamente.
   - **Copia y guarda ese Token**.

## Paso 4 — Desplegar como Web App (API)
1. Vuelve al editor de **Apps Script**.
2. Arriba a la derecha, haz clic en **Implementar → Nueva implementación**.
3. En tipo (ícono de engranaje), selecciona **Aplicación web**.
4. Configura exactamente así:
   - **Descripción**: `API Seguimiento Ventas v1`
   - **Ejecutar como**: `Yo (tu correo)`
   - **Quién tiene acceso**: `Cualquier usuario` *(No te preocupes: el acceso está protegido por tu Token Secreto; nadie puede leer ni escribir sin el token)*.
5. Haz clic en **Implementar** y copia la **URL de la aplicación web** (termina en `/exec`).

## Paso 5 — Conectar desde tu App Android
1. Abre la App en tu celular (o navegador).
2. Ve a la pestaña **Ajustes**.
3. Pega la **URL del Web App** y tu **Token Secreto**.
4. Toca **Probar conexión** y luego **Sincronizar ahora**.

---

## Cómo compartir la información con otras personas
- Comparte tu Google Sheet usando el botón **Compartir** en modo **Lector (Solo ver)** para que las demás personas puedan consultar la pestaña **`Resumen`**, **`Ventas`** y **`Compras_Insumos`** sin modificar tus registros.
- Si tú (o alguien con permiso de editor) agrega una fila manualmente en `Ventas` o `Compras_Insumos`, en la próxima sincronización la app le asignará un `id` automáticamente y la bajará a tu celular.
