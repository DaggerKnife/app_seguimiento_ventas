/**
 * ============================================================================
 * APP SEGUIMIENTO DE VENTAS E INSUMOS — BACKEND GOOGLE APPS SCRIPT
 * ============================================================================
 * - Crea y mantiene 5 pestañas: Ventas, Compras_Insumos, Clientes, Catalogo y Resumen.
 * - Expone una API REST vía doPost() autenticada por token privado (ScriptProperties).
 * - Soporta sincronización bidireccional Offline-First (Last-Write-Wins por updated_at).
 * - Si alguien agrega una fila manualmente en Google Sheets sin ID, le asigna UUID automático.
 * ============================================================================
 */

const TOKEN_PROPERTY_KEY = 'API_TOKEN';

const SHEET_CONFIG = {
  ventas: {
    name: 'Ventas',
    color: '#1e3a8a',
    headers: [
      'id',
      'fecha_encargo',
      'cliente_id',
      'cliente_nombre',
      'producto',
      'cantidad',
      'precio_unitario',
      'total',
      'estado',
      'medio_pago',
      'fecha_pago',
      'notas',
      'updated_at',
      'deleted',
    ],
  },
  compras: {
    name: 'Compras_Insumos',
    color: '#065f46',
    headers: [
      'id',
      'fecha_compra',
      'insumo',
      'categoria',
      'cantidad',
      'costo_unitario',
      'total',
      'proveedor',
      'medio_pago',
      'notas',
      'updated_at',
      'deleted',
    ],
  },
  clientes: {
    name: 'Clientes',
    color: '#4c1d95',
    headers: ['id', 'nombre', 'telefono', 'contacto_extra', 'notas', 'activo', 'updated_at', 'deleted'],
  },
  catalogo: {
    name: 'Catalogo',
    color: '#9a3412',
    headers: ['id', 'nombre', 'precio_sugerido', 'categoria', 'activo', 'updated_at', 'deleted'],
  },
};

/**
 * Menú personalizado dentro de Google Sheets para inicializar o gestionar el token.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('App Seguimiento Ventas')
    .addItem('1. Inicializar / Reparar Pestañas', 'inicializarHojas')
    .addItem('2. Configurar o Ver Token Secreto', 'configurarTokenUI')
    .addToUi();
}

/**
 * Configura el token privado desde la interfaz de Google Sheets.
 */
function configurarTokenUI() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getScriptProperties();
  const current = props.getProperty(TOKEN_PROPERTY_KEY) || '';

  const prompt = ui.prompt(
    'Token Secreto de Sincronización',
    (current ? 'Token actual: ' + current + '\n\n' : '') +
      'Ingresa una clave secreta (o déjalo en blanco para generar una automática):',
    ui.ButtonSet.OK_CANCEL
  );

  if (prompt.getSelectedButton() !== ui.Button.OK) return;

  let newToken = prompt.getResponseText().trim();
  if (!newToken) {
    newToken = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
  }
  props.setProperty(TOKEN_PROPERTY_KEY, newToken);
  ui.alert('Token guardado correctamente:\n\n' + newToken + '\n\nCópialo en Ajustes de tu App Android.');
}

/**
 * Función rápida para definir el token desde el editor de Apps Script si lo prefieres.
 * Cambia el texto y ejecútala una vez.
 */
function configurarTokenManual() {
  const token = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
  PropertiesService.getScriptProperties().setProperty(TOKEN_PROPERTY_KEY, token);
  Logger.log('TU API_TOKEN ES: ' + token);
}

/**
 * Crea y formatea todas las pestañas necesarias incluyendo el Resumen solo lectura.
 */
function inicializarHojas() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  Object.keys(SHEET_CONFIG).forEach(function (entityKey) {
    const cfg = SHEET_CONFIG[entityKey];
    let sheet = ss.getSheetByName(cfg.name);
    if (!sheet) {
      sheet = ss.insertSheet(cfg.name);
    }

    const lastCol = cfg.headers.length;
    const headerRange = sheet.getRange(1, 1, 1, lastCol);
    const currentHeaders = headerRange.getValues()[0];
    const isEmpty = currentHeaders.every(function (v) {
      return v === '';
    });

    if (isEmpty || currentHeaders[0] !== 'id') {
      headerRange.setValues([cfg.headers]);
    }

    headerRange
      .setBackground(cfg.color)
      .setFontColor('#ffffff')
      .setFontWeight('bold')
      .setHorizontalAlignment('center');

    sheet.setFrozenRows(1);

    // Validaciones útiles si alguien edita directo en Google Sheets
    if (entityKey === 'ventas') {
      const estadoRule = SpreadsheetApp.newDataValidation()
        .requireValueInList(['Pendiente', 'Pagado', 'Cancelado'], true)
        .setAllowInvalid(true)
        .build();
      sheet.getRange('I2:I1000').setDataValidation(estadoRule);

      const medioRule = SpreadsheetApp.newDataValidation()
        .requireValueInList(['Efectivo', 'Transferencia', 'N/A'], true)
        .setAllowInvalid(true)
        .build();
      sheet.getRange('J2:J1000').setDataValidation(medioRule);

      sheet.getRange('G2:H1000').setNumberFormat('$#,##0');
    }

    if (entityKey === 'compras') {
      sheet.getRange('F2:G1000').setNumberFormat('$#,##0');
    }

    if (entityKey === 'catalogo') {
      sheet.getRange('C2:C1000').setNumberFormat('$#,##0');
    }
  });

  crearHojaResumen_(ss);
  return true;
}

/**
 * Genera la pestaña Resumen con fórmulas nativas para lectores externos.
 */
function crearHojaResumen_(ss) {
  let sheet = ss.getSheetByName('Resumen');
  if (!sheet) {
    sheet = ss.insertSheet('Resumen', 0);
  } else {
    sheet.clear();
  }

  sheet.getRange('A1:D1').merge().setValue('RESUMEN DE VENTAS E INSUMOS (Solo Lectura)');
  sheet
    .getRange('A1:D1')
    .setBackground('#0f172a')
    .setFontColor('#ffffff')
    .setFontSize(13)
    .setFontWeight('bold')
    .setHorizontalAlignment('left');

  sheet.getRange('A2:D2').merge().setValue('Actualizado automáticamente desde la app móvil.');
  sheet.getRange('A2:D2').setFontColor('#475569').setFontStyle('italic');

  const kpiRows = [
    ['Indicador', 'Monto / Valor', 'Cantidad', 'Detalle'],
    [
      'Ventas Pagadas',
      '=SUMIFS(Ventas!H2:H, Ventas!I2:I, "Pagado", Ventas!N2:N, FALSE)',
      '=COUNTIFS(Ventas!I2:I, "Pagado", Ventas!N2:N, FALSE)',
      'Ingresos confirmados',
    ],
    [
      'Ventas Pendientes (Por Cobrar)',
      '=SUMIFS(Ventas!H2:H, Ventas!I2:I, "Pendiente", Ventas!N2:N, FALSE)',
      '=COUNTIFS(Ventas!I2:I, "Pendiente", Ventas!N2:N, FALSE)',
      'Pedidos pendientes de pago',
    ],
    [
      'Ventas Canceladas',
      '=SUMIFS(Ventas!H2:H, Ventas!I2:I, "Cancelado", Ventas!N2:N, FALSE)',
      '=COUNTIFS(Ventas!I2:I, "Cancelado", Ventas!N2:N, FALSE)',
      'No suman a ingresos',
    ],
    [
      'Pagado en Efectivo',
      '=SUMIFS(Ventas!H2:H, Ventas!I2:I, "Pagado", Ventas!J2:J, "Efectivo", Ventas!N2:N, FALSE)',
      '=COUNTIFS(Ventas!I2:I, "Pagado", Ventas!J2:J, "Efectivo", Ventas!N2:N, FALSE)',
      'Caja física',
    ],
    [
      'Pagado por Transferencia',
      '=SUMIFS(Ventas!H2:H, Ventas!I2:I, "Pagado", Ventas!J2:J, "Transferencia", Ventas!N2:N, FALSE)',
      '=COUNTIFS(Ventas!I2:I, "Pagado", Ventas!J2:J, "Transferencia", Ventas!N2:N, FALSE)',
      'Cuenta bancaria',
    ],
    [
      'Total Compras de Insumos',
      '=SUMIFS(Compras_Insumos!G2:G, Compras_Insumos!L2:L, FALSE)',
      '=COUNTIFS(Compras_Insumos!L2:L, FALSE, Compras_Insumos!A2:A, "<>")',
      'Bolsas, etiquetas, materiales, etc.',
    ],
    [
      'Balance Neto (Pagado - Insumos)',
      '=B5-B10',
      '',
      'Resultado neto real en caja',
    ],
  ];

  sheet.getRange(4, 1, kpiRows.length, 4).setValues(kpiRows);
  sheet
    .getRange('A4:D4')
    .setBackground('#334155')
    .setFontColor('#ffffff')
    .setFontWeight('bold');
  sheet.getRange('B5:B11').setNumberFormat('$#,##0');
  sheet.getRange('A11:D11').setBackground('#ecfdf5').setFontWeight('bold');

  // Tabla de Pedidos Pendientes para seguimiento rápido de lectores
  sheet.getRange('A13:F13').merge().setValue('PEDIDOS PENDIENTES DE PAGO');
  sheet
    .getRange('A13:F13')
    .setBackground('#b45309')
    .setFontColor('#ffffff')
    .setFontWeight('bold');

  sheet
    .getRange('A14')
    .setFormula(
      '=IFERROR(QUERY(Ventas!B1:N, "SELECT B, D, E, F, H, L WHERE I = \'Pendiente\' AND N = FALSE ORDER BY B DESC LABEL B \'Fecha\', D \'Cliente\', E \'Producto\', F \'Cant.\', H \'Total\', L \'Notas\'", 1), "Sin pedidos pendientes")'
    );

  // Últimas Compras de Insumos
  sheet.getRange('H13:M13').merge().setValue('ÚLTIMAS COMPRAS DE INSUMOS');
  sheet
    .getRange('H13:M13')
    .setBackground('#065f46')
    .setFontColor('#ffffff')
    .setFontWeight('bold');

  sheet
    .getRange('H14')
    .setFormula(
      '=IFERROR(QUERY(Compras_Insumos!B1:L, "SELECT B, C, D, E, G, H WHERE L = FALSE ORDER BY B DESC LIMIT 25 LABEL B \'Fecha\', C \'Insumo\', D \'Categoría\', E \'Cant.\', G \'Total\', H \'Proveedor\'", 1), "Sin compras registradas")'
    );

  sheet.setColumnWidth(1, 240);
  sheet.setColumnWidth(2, 150);
  sheet.setColumnWidth(3, 120);
  sheet.setColumnWidth(4, 220);
}

/**
 * GET simple para verificar que el Web App está activo (sin exponer datos).
 */
function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'App Seguimiento Ventas API',
    message: 'Endpoint activo. Usa POST con token válido.',
    serverTime: new Date().toISOString(),
  });
}

/**
 * POST principal: ping | init | sync
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (err) {
    return jsonResponse_({ ok: false, error: 'El servidor está ocupado. Intenta nuevamente en unos segundos.' });
  }

  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);

    const expectedToken = PropertiesService.getScriptProperties().getProperty(TOKEN_PROPERTY_KEY);
    if (!expectedToken) {
      return jsonResponse_({
        ok: false,
        error: 'No hay API_TOKEN configurado en el Google Sheet. Ejecuta "Configurar Token Secreto" en el menú.',
      });
    }

    if (!body.token || String(body.token).trim() !== String(expectedToken).trim()) {
      return jsonResponse_({ ok: false, error: 'Token de acceso inválido.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const action = body.action || 'sync';

    if (action === 'ping') {
      return jsonResponse_({
        ok: true,
        sheetName: ss.getName(),
        serverTime: new Date().toISOString(),
      });
    }

    if (action === 'init') {
      inicializarHojas();
      return jsonResponse_({
        ok: true,
        sheetName: ss.getName(),
        serverTime: new Date().toISOString(),
      });
    }

    if (action === 'sync') {
      ensureDataSheetsExist_(ss);
      const push = body.push || {};
      let pushedCount = 0;

      const ventas = mergeEntitySheet_(ss, 'ventas', push.ventas || []);
      pushedCount += (push.ventas || []).length;

      const compras = mergeEntitySheet_(ss, 'compras', push.compras || []);
      pushedCount += (push.compras || []).length;

      const clientes = mergeEntitySheet_(ss, 'clientes', push.clientes || []);
      pushedCount += (push.clientes || []).length;

      const catalogo = mergeEntitySheet_(ss, 'catalogo', push.catalogo || []);
      pushedCount += (push.catalogo || []).length;

      return jsonResponse_({
        ok: true,
        serverTime: new Date().toISOString(),
        sheetName: ss.getName(),
        data: {
          ventas: ventas,
          compras: compras,
          clientes: clientes,
          catalogo: catalogo,
        },
        stats: {
          pushed: pushedCount,
          pulled: ventas.length + compras.length + clientes.length + catalogo.length,
        },
      });
    }

    return jsonResponse_({ ok: false, error: 'Acción no reconocida: ' + action });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: 'Error en Apps Script: ' + (err && err.message ? err.message : String(err)),
    });
  } finally {
    lock.releaseLock();
  }
}

function ensureDataSheetsExist_(ss) {
  let missing = false;
  Object.keys(SHEET_CONFIG).forEach(function (key) {
    if (!ss.getSheetByName(SHEET_CONFIG[key].name)) {
      missing = true;
    }
  });
  if (missing) {
    inicializarHojas();
  }
}

/**
 * Fusiona registros entrantes con una pestaña usando Last-Write-Wins por updated_at.
 * También normaliza filas creadas a mano directamente en Google Sheets.
 */
function mergeEntitySheet_(ss, entityKey, incomingList) {
  const cfg = SHEET_CONFIG[entityKey];
  const sheet = ss.getSheetByName(cfg.name);
  const headers = cfg.headers;
  const numCols = headers.length;
  const lastRow = sheet.getLastRow();

  const existingRows = [];
  const rowIndexById = {};
  let sheetNeedsWrite = false;

  if (lastRow >= 2) {
    const values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
    for (let i = 0; i < values.length; i++) {
      const rowValues = values[i];
      const isRowCompletelyBlank = rowValues.every(function (cell) {
        return cell === '' || cell === null;
      });
      if (isRowCompletelyBlank) continue;

      const obj = rowArrayToObject_(entityKey, headers, rowValues);

      // Si una fila fue agregada manualmente en Google Sheets sin ID o updated_at, la completamos
      if (!obj.id) {
        obj.id = Utilities.getUuid();
        sheetNeedsWrite = true;
      }
      if (!obj.updated_at) {
        obj.updated_at = new Date().toISOString();
        sheetNeedsWrite = true;
      }

      rowIndexById[obj.id] = existingRows.length;
      existingRows.push(obj);
    }
  }

  // Aplicar registros entrantes desde la app
  for (let j = 0; j < incomingList.length; j++) {
    const incoming = sanitizeIncomingObject_(entityKey, incomingList[j]);
    if (!incoming.id) continue;

    const existingIdx = rowIndexById[incoming.id];
    if (existingIdx === undefined) {
      rowIndexById[incoming.id] = existingRows.length;
      existingRows.push(incoming);
      sheetNeedsWrite = true;
    } else {
      const current = existingRows[existingIdx];
      if (!current.updated_at || String(incoming.updated_at) >= String(current.updated_at)) {
        existingRows[existingIdx] = incoming;
        sheetNeedsWrite = true;
      }
    }
  }

  // Reescribir bloque de datos limpio solo si hubo cambios
  if (sheetNeedsWrite) {
    const outputMatrix = existingRows.map(function (obj) {
      return headers.map(function (h) {
        return obj[h] !== undefined && obj[h] !== null ? obj[h] : '';
      });
    });

    if (lastRow >= 2) {
      sheet.getRange(2, 1, lastRow - 1, numCols).clearContent();
    }
    if (outputMatrix.length > 0) {
      sheet.getRange(2, 1, outputMatrix.length, numCols).setValues(outputMatrix);
    }
  }

  return existingRows;
}

function rowArrayToObject_(entityKey, headers, row) {
  const obj = {};
  for (let i = 0; i < headers.length; i++) {
    const key = headers[i];
    let val = row[i];

    if (val instanceof Date) {
      if (key === 'updated_at') {
        val = val.toISOString();
      } else {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      }
    }

    if (key === 'cantidad' || key === 'precio_unitario' || key === 'costo_unitario' || key === 'total' || key === 'precio_sugerido') {
      obj[key] = Number(val) || 0;
    } else if (key === 'deleted') {
      obj[key] = val === true || String(val).toUpperCase() === 'TRUE';
    } else if (key === 'activo') {
      obj[key] = val === '' ? true : val === true || String(val).toUpperCase() === 'TRUE';
    } else {
      obj[key] = val === null || val === undefined ? '' : String(val);
    }
  }

  // Recalcular total si se llenó manualmente en el Sheet sin fórmula
  if ((entityKey === 'ventas' || entityKey === 'compras') && obj.total === 0) {
    const unit = entityKey === 'ventas' ? obj.precio_unitario : obj.costo_unitario;
    if (obj.cantidad > 0 && unit > 0) {
      obj.total = obj.cantidad * unit;
    }
  }

  return obj;
}

function sanitizeIncomingObject_(entityKey, raw) {
  const cfg = SHEET_CONFIG[entityKey];
  const obj = {};
  cfg.headers.forEach(function (key) {
    const val = raw[key];
    if (key === 'cantidad' || key === 'precio_unitario' || key === 'costo_unitario' || key === 'total' || key === 'precio_sugerido') {
      obj[key] = Number(val) || 0;
    } else if (key === 'deleted') {
      obj[key] = Boolean(val);
    } else if (key === 'activo') {
      obj[key] = val === undefined ? true : Boolean(val);
    } else {
      obj[key] = val === null || val === undefined ? '' : String(val);
    }
  });
  return obj;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
