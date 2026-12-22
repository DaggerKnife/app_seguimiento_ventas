/**
 * ============================================================================
 * APP SEGUIMIENTO DE VENTAS E INSUMOS — BACKEND GOOGLE APPS SCRIPT (v2 con Stock)
 * ============================================================================
 * Pestañas gestionadas automáticamente:
 *  - Resumen         : Dashboard financiero solo lectura (fórmulas nativas)
 *  - Stock_Resumen   : Balance en vivo de kilos/unidades por insumo con alertas
 *  - Ventas          : Pedidos (soporta carrito multi-artículo y consumo)
 *  - Compras_Insumos : Compras a granel/empaques vinculadas a stock
 *  - Insumos         : Maestro de insumos (unidad, stock inicial, stock mínimo)
 *  - Clientes        : Agenda de clientes
 *  - Catalogo        : Productos vendibles con receta/fraccionamiento de insumos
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
      'items_json',
      'consumo_json',
      'fecha_entrega',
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
      'insumo_id',
      'contenido_por_empaque',
      'unidad_stock',
      'cantidad_stock',
    ],
  },
  insumos: {
    name: 'Insumos',
    color: '#0f766e',
    headers: [
      'id',
      'nombre',
      'categoria',
      'unidad',
      'stock_inicial',
      'stock_minimo',
      'costo_referencia',
      'notas',
      'activo',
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
    headers: [
      'id',
      'nombre',
      'precio_sugerido',
      'categoria',
      'activo',
      'updated_at',
      'deleted',
      'receta_json',
    ],
  },
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('App Seguimiento Ventas')
    .addItem('1. Inicializar / Actualizar Pestañas', 'inicializarHojas')
    .addItem('2. Configurar o Ver Token Secreto', 'configurarTokenUI')
    .addToUi();
}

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

function configurarTokenManual() {
  const token = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
  PropertiesService.getScriptProperties().setProperty(TOKEN_PROPERTY_KEY, token);
  Logger.log('TU API_TOKEN ES: ' + token);
}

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
    headerRange.setValues([cfg.headers]);

    headerRange
      .setBackground(cfg.color)
      .setFontColor('#ffffff')
      .setFontWeight('bold')
      .setHorizontalAlignment('center');

    sheet.setFrozenRows(1);

    if (entityKey === 'ventas') {
      const estadoRule = SpreadsheetApp.newDataValidation()
        .requireValueInList(['Pendiente', 'Entregado', 'Pagado', 'Cancelado'], true)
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

    if (entityKey === 'insumos') {
      sheet.getRange('G2:G1000').setNumberFormat('$#,##0');
    }
  });

  crearHojaResumen_(ss);
  actualizarHojaStockResumen_(ss, null, null, null);
  return true;
}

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
      'Ventas Entregadas (Por Cobrar)',
      '=SUMIFS(Ventas!H2:H, Ventas!I2:I, "Entregado", Ventas!N2:N, FALSE)',
      '=COUNTIFS(Ventas!I2:I, "Entregado", Ventas!N2:N, FALSE)',
      'Entregados al cliente, pago pendiente',
    ],
    [
      'Ventas Pendientes (Por Entregar)',
      '=SUMIFS(Ventas!H2:H, Ventas!I2:I, "Pendiente", Ventas!N2:N, FALSE)',
      '=COUNTIFS(Ventas!I2:I, "Pendiente", Ventas!N2:N, FALSE)',
      'Pedidos aún sin entregar ni pagar',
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
      'Materia prima, bolsas, etiquetas, etc.',
    ],
    ['Balance Neto (Pagado - Insumos)', '=B5-B11', '', 'Resultado neto real en caja'],
  ];

  sheet.getRange(4, 1, kpiRows.length, 4).setValues(kpiRows);
  sheet.getRange('A4:D4').setBackground('#334155').setFontColor('#ffffff').setFontWeight('bold');
  sheet.getRange('B5:B12').setNumberFormat('$#,##0');
  sheet.getRange('A12:D12').setBackground('#ecfdf5').setFontWeight('bold');

  sheet.getRange('A14:G14').merge().setValue('PEDIDOS POR COBRAR (ENTREGADOS Y PENDIENTES)');
  sheet.getRange('A14:G14').setBackground('#b45309').setFontColor('#ffffff').setFontWeight('bold');
  sheet
    .getRange('A15')
    .setFormula(
      '=IFERROR(QUERY(Ventas!B1:N, "SELECT B, I, D, E, F, H, L WHERE (I = \'Entregado\' OR I = \'Pendiente\') AND N = FALSE ORDER BY I ASC, B DESC LABEL B \'Fecha\', I \'Estado\', D \'Cliente\', E \'Producto\', F \'Cant.\', H \'Total\', L \'Notas\'", 1), "Sin pedidos por cobrar")'
    );

  sheet.getRange('I14:N14').merge().setValue('ÚLTIMAS COMPRAS DE INSUMOS');
  sheet.getRange('I14:N14').setBackground('#065f46').setFontColor('#ffffff').setFontWeight('bold');
  sheet
    .getRange('I15')
    .setFormula(
      '=IFERROR(QUERY(Compras_Insumos!B1:L, "SELECT B, C, D, E, G, H WHERE L = FALSE ORDER BY B DESC LIMIT 25 LABEL B \'Fecha\', C \'Insumo\', D \'Categoría\', E \'Cant.\', G \'Total\', H \'Proveedor\'", 1), "Sin compras registradas")'
    );

  sheet.setColumnWidth(1, 240);
  sheet.setColumnWidth(2, 150);
  sheet.setColumnWidth(3, 120);
  sheet.setColumnWidth(4, 220);
}

function convertUnit_(qty, fromUnit, toUnit) {
  if (fromUnit === toUnit) return qty;
  if (fromUnit === 'g' && toUnit === 'kg') return qty / 1000;
  if (fromUnit === 'kg' && toUnit === 'g') return qty * 1000;
  if (fromUnit === 'ml' && toUnit === 'L') return qty / 1000;
  if (fromUnit === 'L' && toUnit === 'ml') return qty * 1000;
  return qty;
}

/**
 * Actualiza la pestaña Stock_Resumen para lectura directa en Google Sheets.
 */
function actualizarHojaStockResumen_(ss, insumosList, comprasList, ventasList) {
  let sheet = ss.getSheetByName('Stock_Resumen');
  if (!sheet) {
    sheet = ss.insertSheet('Stock_Resumen', 1);
  }
  sheet.clear();

  sheet.getRange('A1:I1').merge().setValue('BALANCE DE STOCK DE INSUMOS (Actualizado automáticamente)');
  sheet
    .getRange('A1:I1')
    .setBackground('#0f766e')
    .setFontColor('#ffffff')
    .setFontSize(12)
    .setFontWeight('bold');

  const headers = [
    'Insumo',
    'Categoría',
    'Unidad',
    'Stock Inicial',
    'Comprado (+)',
    'Usado Ventas (-)',
    'Stock Actual',
    'Stock Mínimo',
    'Estado',
  ];
  sheet.getRange(3, 1, 1, headers.length).setValues([headers]);
  sheet.getRange('A3:I3').setBackground('#1e293b').setFontColor('#ffffff').setFontWeight('bold');
  sheet.setFrozenRows(3);

  const insumos = (insumosList || []).filter(function (i) {
    return !i.deleted && i.activo !== false;
  });
  if (insumos.length === 0) {
    sheet.getRange('A4').setValue('Aún no hay insumos sincronizados.');
    return;
  }

  const compras = (comprasList || []).filter(function (c) {
    return !c.deleted && c.insumo_id;
  });
  const ventas = (ventasList || []).filter(function (v) {
    return !v.deleted && v.estado !== 'Cancelado';
  });

  const rows = [];
  const statusColors = [];

  insumos.forEach(function (ins) {
    let comprado = 0;
    compras.forEach(function (c) {
      if (c.insumo_id === ins.id) {
        const rawQty = Number(c.cantidad_stock) || Number(c.cantidad) || 0;
        comprado += convertUnit_(rawQty, c.unidad_stock || ins.unidad, ins.unidad);
      }
    });

    let usado = 0;
    ventas.forEach(function (v) {
      let consumos = [];
      if (v.consumo_json && String(v.consumo_json).trim().charAt(0) === '[') {
        try {
          consumos = JSON.parse(v.consumo_json);
        } catch (err) {
          consumos = [];
        }
      }
      consumos.forEach(function (cons) {
        if (cons.insumo_id === ins.id) {
          usado += convertUnit_(Number(cons.cantidad) || 0, cons.unidad || ins.unidad, ins.unidad);
        }
      });
    });

    const inicial = Number(ins.stock_inicial) || 0;
    const minimo = Number(ins.stock_minimo) || 0;
    const actual = Math.round((inicial + comprado - usado) * 1000) / 1000;

    let estado = 'OK';
    let bg = '#dcfce7';
    if (actual <= 0 || (minimo > 0 && actual <= minimo)) {
      estado = 'COMPRAR YA';
      bg = '#fee2e2';
    } else if (minimo > 0 && actual <= minimo * 1.35) {
      estado = 'JUSTO';
      bg = '#fef3c7';
    }

    rows.push([
      ins.nombre,
      ins.categoria,
      ins.unidad,
      inicial,
      Math.round(comprado * 1000) / 1000,
      Math.round(usado * 1000) / 1000,
      actual,
      minimo,
      estado,
    ]);
    statusColors.push([bg]);
  });

  sheet.getRange(4, 1, rows.length, headers.length).setValues(rows);
  sheet.getRange(4, 9, rows.length, 1).setBackgrounds(statusColors).setFontWeight('bold');
  sheet.setColumnWidth(1, 210);
  sheet.setColumnWidth(2, 140);
  sheet.setColumnWidth(9, 130);
}

function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'App Seguimiento Ventas API v2',
    message: 'Endpoint activo. Usa POST con token válido.',
    serverTime: new Date().toISOString(),
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
  } catch (err) {
    return jsonResponse_({ ok: false, error: 'El servidor está ocupado. Intenta nuevamente.' });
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

      const insumos = mergeEntitySheet_(ss, 'insumos', push.insumos || []);
      pushedCount += (push.insumos || []).length;

      const clientes = mergeEntitySheet_(ss, 'clientes', push.clientes || []);
      pushedCount += (push.clientes || []).length;

      const catalogo = mergeEntitySheet_(ss, 'catalogo', push.catalogo || []);
      pushedCount += (push.catalogo || []).length;

      actualizarHojaStockResumen_(ss, insumos, compras, ventas);

      return jsonResponse_({
        ok: true,
        serverTime: new Date().toISOString(),
        sheetName: ss.getName(),
        data: {
          ventas: ventas,
          compras: compras,
          insumos: insumos,
          clientes: clientes,
          catalogo: catalogo,
        },
        stats: {
          pushed: pushedCount,
          pulled: ventas.length + compras.length + insumos.length + clientes.length + catalogo.length,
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
    const cfg = SHEET_CONFIG[key];
    const sheet = ss.getSheetByName(cfg.name);
    if (!sheet) {
      missing = true;
    } else {
      // Asegurar que columnas nuevas de v2 existan en el header si la hoja ya existía en v1
      const currentCols = sheet.getLastColumn();
      if (currentCols < cfg.headers.length) {
        sheet.getRange(1, 1, 1, cfg.headers.length).setValues([cfg.headers]);
      }
    }
  });
  if (missing) {
    inicializarHojas();
  }
}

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

const NUMERIC_FIELDS = [
  'cantidad',
  'precio_unitario',
  'costo_unitario',
  'total',
  'precio_sugerido',
  'stock_inicial',
  'stock_minimo',
  'costo_referencia',
  'contenido_por_empaque',
  'cantidad_stock',
];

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

    if (NUMERIC_FIELDS.indexOf(key) !== -1) {
      obj[key] = Number(val) || 0;
    } else if (key === 'deleted') {
      obj[key] = val === true || String(val).toUpperCase() === 'TRUE';
    } else if (key === 'activo') {
      obj[key] = val === '' ? true : val === true || String(val).toUpperCase() === 'TRUE';
    } else {
      obj[key] = val === null || val === undefined ? '' : String(val);
    }
  }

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
    let val = raw[key];

    // Mapear arrays complejos de la app hacia columnas *_json en Google Sheets
    if (key === 'items_json') {
      val = raw.items ? JSON.stringify(raw.items) : raw.items_json || '[]';
    } else if (key === 'consumo_json') {
      val = raw.consumo_insumos ? JSON.stringify(raw.consumo_insumos) : raw.consumo_json || '[]';
    } else if (key === 'receta_json') {
      val = raw.receta ? JSON.stringify(raw.receta) : raw.receta_json || '[]';
    }

    if (NUMERIC_FIELDS.indexOf(key) !== -1) {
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
