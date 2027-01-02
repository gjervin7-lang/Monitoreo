/**
 * Monitoreo MIP · Berry Natural S.A · Finca El Porvenir
 * Servidor de la app de monitoreo y del tablero de visualización.
 *
 * Va pegado en Extensiones > Apps Script de la hoja de cálculo "Monitoreo MIP".
 * Guía completa: INSTALACION.md en el repositorio.
 *
 * No cambie el orden ni los nombres de las columnas de las hojas: el servidor
 * las lee por posición.
 */

var VERSION = '1.0';
var DIAS_SESION = 60;          // días que dura un inicio de sesión
var MAX_INTENTOS = 8;          // intentos fallidos antes de bloquear 15 minutos
var ROLES = ['admin', 'monitor', 'visor'];

/* t = texto, n = número, d = fecha, dt = fecha y hora */
var HOJAS = {
  Usuarios: [['Usuario', 't'], ['Nombre', 't'], ['Rol', 't'], ['Activo', 't'], ['Nueva contraseña', 't'], ['Hash', 't'], ['Sal', 't'], ['Último ingreso', 'dt']],
  Pantes: [['Pante', 't'], ['Semana del pante', 'n'], ['Fecha de esa semana', 'd'], ['Plantas', 'n'], ['Etapa actual', 't'], ['Activo', 't'], ['Focos (los dibuja el tablero)', 't']],
  Monitoreos: [['ID', 't'], ['Pante', 't'], ['Fecha', 'd'], ['Año', 'n'], ['Semana', 'n'], ['Semana del pante', 'n'], ['Etapa', 't'], ['Plantas monitoreadas', 'n'], ['Plantas con incidencia', 'n'], ['% incidencia', 'n'], ['Trips promedio', 'n'], ['Hora inicio', 't'], ['Hora fin', 't'], ['Clima', 't'], ['Realizado por', 't'], ['Supervisor', 't'], ['Observaciones', 't'], ['Enviado por', 't'], ['Recibido', 'dt'], ['Datos (no editar)', 't']],
  Incidencia: [['ID monitoreo', 't'], ['Pante', 't'], ['Fecha', 'd'], ['Año', 'n'], ['Semana', 'n'], ['Código', 't'], ['Plaga o enfermedad', 't'], ['Grupo', 't'], ['Aplica', 't'], ['Plantas monitoreadas', 'n'], ['Plantas con incidencia', 'n'], ['% incidencia', 'n'], ['Foco 1', 'n'], ['Foco 2', 'n'], ['Foco 3', 'n'], ['Foco 4', 'n'], ['Foco 5', 'n']],
  Trips: [['ID monitoreo', 't'], ['Pante', 't'], ['Fecha', 'd'], ['Año', 'n'], ['Semana', 'n'], ['Planta (foco)', 'n'], ['Flor arriba', 'n'], ['Flor medio', 'n'], ['Flor abajo', 'n'], ['Promedio planta', 'n']],
  Fotos: [['ID foto', 't'], ['ID monitoreo', 't'], ['Pante', 't'], ['Fecha', 'd'], ['Año', 'n'], ['Semana', 'n'], ['Descripción', 't'], ['Archivo (Drive)', 't'], ['Enlace', 't'], ['Subida por', 't'], ['Recibida', 'dt']],
  Aplicaciones: [['ID', 't'], ['Fecha', 'd'], ['Año', 'n'], ['Semana', 'n'], ['Pante', 't'], ['Tipo', 't'], ['Producto', 't'], ['Dosis', 't'], ['Observaciones', 't'], ['Registrado por', 't'], ['Registrado', 'dt']],
  Clima: [['Fecha', 'd'], ['Lluvia (mm)', 'n'], ['T mínima (°C)', 'n'], ['T media (°C)', 'n'], ['T máxima (°C)', 'n'], ['HR media (%)', 'n'], ['Horas con HR ≥ 90 %', 'n'], ['Horas húmedas para botrytis', 'n'], ['Tipo', 't'], ['Actualizado', 'dt']],
  'Ajustes clima': [['Parámetro', 't'], ['Valor', 't'], ['Qué significa', 't']]
};
var PANTES_INICIALES = ['A', '33A', '33B', 'L,1,2', '5,7,8', '4,6,10', '11', '9,12', '3,13', '31', '32'];
var TIPOS_APLICACION = ['Fungicida', 'Insecticida', 'Foliar', 'Fertilizante', 'Estimulante', 'Acaricida', 'Herbicida', 'Otro'];

/* ===================== Menú y configuración ===================== */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Monitoreo MIP')
    .addItem('Aplicar contraseñas nuevas', 'aplicarContrasenas')
    .addItem('Preparar o reparar hojas', 'configurar')
    .addSeparator()
    .addItem('Clima: activar actualización diaria', 'activarClima')
    .addItem('Clima: actualizar ahora', 'actualizarClimaMenu')
    .addToUi();
}

/** Crea las hojas, la carpeta de fotos y la clave secreta. Se puede ejecutar más de una vez. */
function configurar() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(HOJAS).forEach(function (nombre) {
    var cols = HOJAS[nombre];
    var sh = ss.getSheetByName(nombre) || ss.insertSheet(nombre);
    sh.getRange(1, 1, 1, cols.length).setValues([cols.map(function (c) { return c[0]; })]).setFontWeight('bold').setBackground('#4b1d47').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    cols.forEach(function (c, i) {
      var r = columna_(sh, i + 1);
      if (c[1] === 't') r.setNumberFormat('@');
      else if (c[1] === 'd') r.setNumberFormat('dd/mm/yyyy');
      else if (c[1] === 'dt') r.setNumberFormat('dd/mm/yyyy hh:mm');
    });
  });
  var us = ss.getSheetByName('Usuarios');
  if (us.getLastRow() < 2) {
    us.getRange(2, 1, 5, 4).setValues([
      ['admin', 'Administrador', 'admin', 'Sí'],
      ['monitor', 'Monitor invitado', 'monitor', 'Sí'],
      ['visor1', 'Visualizador 1', 'visor', 'Sí'],
      ['visor2', 'Visualizador 2', 'visor', 'Sí'],
      ['visor3', 'Visualizador 3', 'visor', 'Sí']
    ]);
  }
  var lista = function (vals) { return SpreadsheetApp.newDataValidation().requireValueInList(vals, true).build(); };
  columna_(us, 3).setDataValidation(lista(ROLES));
  columna_(us, 4).setDataValidation(lista(['Sí', 'No']));
  us.hideColumns(6, 2);
  var ps = ss.getSheetByName('Pantes');
  if (ps.getLastRow() < 2) {
    ps.getRange(2, 1, PANTES_INICIALES.length, 6).setValues(PANTES_INICIALES.map(function (p) { return [p, '', '', 50, '', 'Sí']; }));
  }
  columna_(ps, 6).setDataValidation(lista(['Sí', 'No']));
  columna_(ss.getSheetByName('Aplicaciones'), 6).setDataValidation(lista(TIPOS_APLICACION));
  ss.getSheetByName('Monitoreos').hideColumns(20, 1);
  var aj = ss.getSheetByName('Ajustes clima');
  var hay = {};
  filas_(aj).forEach(function (r) { hay[String(r[0]).trim()] = 1; });
  var faltan = AJUSTES_CLIMA.filter(function (a) { return !hay[a[0]]; });
  if (faltan.length) agregar_(aj, faltan.map(function (a) { return [a[0], String(a[1]), a[2]]; }));
  aj.setColumnWidth(1, 210); aj.setColumnWidth(3, 520);
  var pr = PropertiesService.getScriptProperties();
  if (!pr.getProperty('SECRETO')) pr.setProperty('SECRETO', Utilities.getUuid() + Utilities.getUuid());
  carpetaFotos_();
  var hoja1 = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1') || ss.getSheetByName('Hoja1');
  if (hoja1 && hoja1.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(hoja1);
  return 'Listo';
}

/** Convierte las contraseñas escritas en "Nueva contraseña" en un código seguro y borra el texto. */
function aplicarContrasenas() {
  var sh = hoja_('Usuarios');
  var n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  var rg = sh.getRange(2, 1, n, 7);
  var v = rg.getValues();
  var hechos = 0;
  v.forEach(function (r) {
    var nueva = String(r[4] || '');
    if (nueva) {
      var sal = Utilities.getUuid();
      r[5] = hash_(nueva, sal);
      r[6] = sal;
      r[4] = '';
      hechos++;
    }
  });
  if (hechos) rg.setValues(v);
  try { if (hechos) SpreadsheetApp.getActiveSpreadsheet().toast(hechos + ' contraseña(s) aplicadas.'); } catch (e) {}
  return hechos;
}

/* ===================== Entrada web ===================== */

function doGet() {
  return json_({ ok: true, servicio: 'Monitoreo MIP', version: VERSION });
}

function doPost(e) {
  var r;
  try {
    var q = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fn = ACCIONES[q.a];
    if (!fn) throw new Error('Acción desconocida');
    var u = null;
    if (q.a !== 'login') {
      u = sesion_(q.t);
      if (!u) return json_({ ok: false, error: 'sesion', mensaje: 'La sesión venció. Vuelva a ingresar.' });
      if (fn.roles.indexOf(u.rol) < 0) throw new Error('Su usuario no tiene permiso para esta acción.');
    }
    r = fn.f(q, u);
    r.ok = true;
  } catch (err) {
    r = { ok: false, error: 'error', mensaje: String(err && err.message || err) };
  }
  return json_(r);
}

var TODOS = ['admin', 'monitor', 'visor'];
var CAMPO = ['admin', 'monitor'];
var ACCIONES = {
  login: { roles: TODOS, f: login_ },
  catalogo: { roles: TODOS, f: catalogo_ },
  guardarMonitoreo: { roles: CAMPO, f: guardarMonitoreo_ },
  borrarMonitoreo: { roles: ['admin'], f: borrarMonitoreo_ },
  subirFoto: { roles: CAMPO, f: subirFoto_ },
  foto: { roles: TODOS, f: foto_ },
  guardarAplicacion: { roles: CAMPO, f: guardarAplicacion_ },
  borrarAplicacion: { roles: CAMPO, f: borrarAplicacion_ },
  guardarFocos: { roles: ['admin'], f: guardarFocos_ },
  clima: { roles: TODOS, f: function () { return { clima: climaSeguro_(fecha_(new Date(Date.now() - 120 * 864e5))) }; } },
  tablero: { roles: TODOS, f: tablero_ }
};

/* ===================== Sesión ===================== */

function login_(q) {
  var usuario = String(q.u || '').trim().toLowerCase();
  var clave = String(q.p || '');
  if (!usuario || !clave) throw new Error('Escriba usuario y contraseña.');
  var cache = CacheService.getScriptCache();
  var kc = 'f_' + usuario;
  var fallos = Number(cache.get(kc) || 0);
  if (fallos >= MAX_INTENTOS) throw new Error('Demasiados intentos. Espere 15 minutos.');
  aplicarContrasenas();
  var sh = hoja_('Usuarios');
  var v = filas_(sh);
  for (var i = 0; i < v.length; i++) {
    var r = v[i];
    if (String(r[0]).trim().toLowerCase() !== usuario) continue;
    if (!activo_(r[3]) || !r[5] || hash_(clave, r[6]) !== r[5]) break;
    cache.remove(kc);
    sh.getRange(i + 2, 8).setValue(new Date());
    var rol = rol_(r[2]);
    var exp = Date.now() + DIAS_SESION * 864e5;
    var datos = [usuario, exp, String(r[5]).slice(0, 10)].join('|');
    var token = Utilities.base64EncodeWebSafe(datos) + '.' + firma_(datos);
    return { token: token, usuario: usuario, nombre: String(r[1] || usuario), rol: rol, vence: exp };
  }
  cache.put(kc, String(fallos + 1), 900);
  throw new Error('Usuario o contraseña incorrectos.');
}

function sesion_(token) {
  if (!token) return null;
  var p = String(token).split('.');
  if (p.length !== 2) return null;
  var datos;
  try { datos = bytesTexto_(Utilities.base64DecodeWebSafe(p[0])); } catch (e) { return null; }
  if (firma_(datos) !== p[1]) return null;
  var d = datos.split('|');
  if (Number(d[1]) < Date.now()) return null;
  var v = filas_(hoja_('Usuarios'));
  for (var i = 0; i < v.length; i++) {
    var r = v[i];
    if (String(r[0]).trim().toLowerCase() === d[0]) {
      if (!activo_(r[3]) || String(r[5]).slice(0, 10) !== d[2]) return null;
      return { usuario: d[0], nombre: String(r[1] || d[0]), rol: rol_(r[2]) };
    }
  }
  return null;
}

function rol_(v) { v = String(v || '').trim().toLowerCase(); return ROLES.indexOf(v) >= 0 ? v : 'visor'; }
function activo_(v) { return /^(s|sí|si|x|true|1)$/i.test(String(v).trim()); }
function hash_(clave, sal) {
  var h = sal + '|' + clave;
  for (var i = 0; i < 300; i++) h = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + '|' + sal, Utilities.Charset.UTF_8));
  return h;
}
function firma_(datos) {
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(datos, PropertiesService.getScriptProperties().getProperty('SECRETO'))).replace(/=+$/, '');
}

/* ===================== Catálogo de pantes ===================== */

function catalogo_(q, u) {
  return { usuario: u, pantes: pantes_(), tipos: TIPOS_APLICACION, version: VERSION, clima: climaCorto_() };
}

function pantes_() {
  return filas_(hoja_('Pantes')).filter(function (r) { return String(r[0]).trim(); }).map(function (r) {
    var focos = null;
    try { focos = r[6] ? JSON.parse(r[6]) : null; } catch (e) { focos = null; }
    return {
      pante: String(r[0]).trim(), semana: r[1] === '' ? null : Number(r[1]), desde: r[2] ? fecha_(r[2]) : '',
      plantas: Number(r[3]) || 50, etapa: String(r[4] || ''), activo: r[5] === '' ? true : activo_(r[5]), focos: focos
    };
  });
}

function guardarFocos_(q) {
  var pante = String(q.pante || '');
  var focos = q.focos;
  if (focos !== null && (!Array.isArray(focos) || focos.length > 5)) throw new Error('Focos no válidos.');
  if (focos) focos = focos.map(function (f) { return [Math.round(Number(f[0]) * 1e7) / 1e7, Math.round(Number(f[1]) * 1e7) / 1e7]; });
  return bloqueo_(function () {
    var sh = hoja_('Pantes');
    var v = filas_(sh);
    for (var i = 0; i < v.length; i++) {
      if (String(v[i][0]).trim() === pante) {
        sh.getRange(i + 2, 7).setValue(focos && focos.length ? JSON.stringify(focos) : '');
        return { focos: focos };
      }
    }
    throw new Error('El pante ' + pante + ' no está en la hoja Pantes.');
  });
}

/* ===================== Monitoreos ===================== */

function guardarMonitoreo_(q, u) {
  var m = q.m || {};
  var id = texto_(m.id, 40);
  var pante = texto_(m.pante, 40);
  var fecha = String(m.fecha || '');
  if (!id || !pante || !/^\d{4}-\d\d-\d\d$/.test(fecha)) throw new Error('Monitoreo incompleto.');
  var n = Math.max(1, Math.min(500, parseInt(m.n, 10) || 50));
  var sw = semanaIso_(fecha);
  var tam = Math.ceil(n / 5);
  var foco = function (i) { return Math.min(5, Math.ceil(i / tam)); };
  var plantas = m.plantas || {};
  var noAplica = {};
  (m.plagas || []).forEach(function (p) { if (p.aplica === false) noAplica[String(p.id)] = 1; });
  var tot = {}, fc = {}, con = 0;
  for (var i = 1; i <= n; i++) {
    var arr = (Array.isArray(plantas[i]) ? plantas[i] : []).filter(function (p) { return !noAplica[String(p)]; });
    if (!arr.length) continue;
    con++;
    arr.forEach(function (p) {
      p = String(p);
      tot[p] = (tot[p] || 0) + 1;
      (fc[p] = fc[p] || [0, 0, 0, 0, 0])[foco(i) - 1]++;
    });
  }
  var conTrips = !!m.tripsAplica;
  var trips = conTrips ? (m.trips || []).slice(0, 5).map(function (r) { return [0, 1, 2].map(function (j) { return Math.max(0, parseInt(r && r[j], 10) || 0); }); }) : [];
  var promP = trips.map(function (r) { return Math.round((r[0] + r[1] + r[2]) / 3); });
  var promG = promP.length ? Math.round(promP.reduce(function (a, b) { return a + b; }, 0) / promP.length) : '';
  var fd = aFecha_(fecha);
  var ahora = new Date();
  var mon = [id, pante, fd, sw[0], sw[1], m.semP === '' || m.semP == null ? '' : Number(m.semP), texto_(m.etapa, 60), n, con, pct_(con, n), promG,
    texto_(m.hi, 5), texto_(m.hf, 5), texto_(m.clima, 40), texto_(m.realizado, 80), texto_(m.supervisor, 80), texto_(m.obs, 2000), u.usuario, ahora,
    JSON.stringify({ plantas: plantas, trips: trips, plagas: m.plagas || [] })];
  var inc = (m.plagas || []).map(function (p) {
    var cod = String(p.id);
    var ap = p.aplica !== false;
    var v = ap ? (tot[cod] || 0) : 0;
    var f = ap ? (fc[cod] || [0, 0, 0, 0, 0]) : [0, 0, 0, 0, 0];
    return [id, pante, fd, sw[0], sw[1], cod, texto_(p.n, 80), texto_(p.g, 40), ap ? 'Sí' : 'No', n, v, pct_(v, n)].concat(f);
  });
  var tr = trips.map(function (r, k) { return [id, pante, fd, sw[0], sw[1], k + 1, r[0], r[1], r[2], promP[k]]; });
  return bloqueo_(function () {
    borrarPorId_(hoja_('Monitoreos'), id);
    borrarPorId_(hoja_('Incidencia'), id);
    borrarPorId_(hoja_('Trips'), id);
    agregar_(hoja_('Monitoreos'), [mon]);
    agregar_(hoja_('Incidencia'), inc);
    agregar_(hoja_('Trips'), tr);
    return { id: id, semana: sw[1], anio: sw[0], con: con };
  });
}

function borrarMonitoreo_(q) {
  var id = String(q.id || '');
  if (!id) throw new Error('Falta el monitoreo.');
  return bloqueo_(function () {
    var n = borrarPorId_(hoja_('Monitoreos'), id);
    borrarPorId_(hoja_('Incidencia'), id);
    borrarPorId_(hoja_('Trips'), id);
    var fs = hoja_('Fotos');
    filas_(fs).forEach(function (r) {
      if (String(r[1]) === id && r[7]) { try { DriveApp.getFileById(String(r[7])).setTrashed(true); } catch (e) {} }
    });
    borrarPorId_(fs, id, 2);
    return { borrados: n };
  });
}

/* ===================== Fotos ===================== */

function subirFoto_(q, u) {
  var f = q.f || {};
  var id = texto_(f.id, 60);
  if (!id) throw new Error('Foto sin identificador.');
  var fecha = /^\d{4}-\d\d-\d\d$/.test(f.fecha || '') ? f.fecha : fecha_(new Date());
  var sw = semanaIso_(fecha);
  var desc = texto_(f.desc, 300);
  return bloqueo_(function () {
    var sh = hoja_('Fotos');
    var v = filas_(sh);
    for (var i = 0; i < v.length; i++) {
      if (String(v[i][0]) === id) {
        sh.getRange(i + 2, 7).setValue(desc);
        return { id: id, archivo: String(v[i][7]), existente: true };
      }
    }
    if (!q.data) throw new Error('La foto no llegó completa.');
    var pante = texto_(f.pante, 40);
    var nombre = pante.replace(/[^A-Za-z0-9]+/g, '-') + '_' + fecha + '_' + id.slice(-6) + '.jpg';
    var blob = Utilities.newBlob(Utilities.base64Decode(String(q.data)), String(f.mime || 'image/jpeg'), nombre);
    var carpeta = subcarpeta_(sw[0] + '-S' + (sw[1] < 10 ? '0' : '') + sw[1]);
    var file = carpeta.createFile(blob);
    try { file.setDescription(('Pante ' + pante + ' · ' + fecha + (desc ? ' · ' + desc : '')).slice(0, 500)); } catch (e) {}
    var publico = true;
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { publico = false; }
    agregar_(sh, [[id, texto_(f.mon, 40), pante, aFecha_(fecha), sw[0], sw[1], desc, file.getId(), file.getUrl(), u.usuario, new Date()]]);
    return { id: id, archivo: file.getId(), publico: publico };
  });
}

/** Para el tablero, cuando Drive no deja ver la foto por enlace. */
function foto_(q) {
  var id = String(q.archivo || '');
  var ok = filas_(hoja_('Fotos')).some(function (r) { return String(r[7]) === id; });
  if (!ok) throw new Error('Foto no encontrada.');
  var b = DriveApp.getFileById(id).getBlob();
  return { mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
}

function carpetaFotos_() {
  var pr = PropertiesService.getScriptProperties();
  var id = pr.getProperty('CARPETA');
  if (id) { try { var c = DriveApp.getFolderById(id); if (!c.isTrashed()) return c; } catch (e) {} }
  var nueva = DriveApp.createFolder('Monitoreo MIP - Fotos');
  pr.setProperty('CARPETA', nueva.getId());
  return nueva;
}
function subcarpeta_(nombre) {
  var c = carpetaFotos_();
  var it = c.getFoldersByName(nombre);
  return it.hasNext() ? it.next() : c.createFolder(nombre);
}

/* ===================== Aplicaciones ===================== */

function guardarAplicacion_(q, u) {
  var a = q.ap || {};
  var id = texto_(a.id, 40);
  var fecha = String(a.fecha || '');
  var pantes = (Array.isArray(a.pantes) ? a.pantes : [a.pante]).map(function (p) { return texto_(p, 40); }).filter(String);
  if (!id || !/^\d{4}-\d\d-\d\d$/.test(fecha) || !pantes.length || !texto_(a.producto, 1)) throw new Error('Aplicación incompleta: falta fecha, pante o producto.');
  var sw = semanaIso_(fecha);
  var fd = aFecha_(fecha);
  var filas = pantes.map(function (p) {
    return [id + '~' + p, fd, sw[0], sw[1], p, texto_(a.tipo, 30), texto_(a.producto, 120), texto_(a.dosis, 80), texto_(a.obs, 500), u.nombre || u.usuario, new Date()];
  });
  return bloqueo_(function () {
    var sh = hoja_('Aplicaciones');
    borrarPorId_(sh, id, 1, true);
    agregar_(sh, filas);
    return { id: id, filas: filas.length, semana: sw[1] };
  });
}

function borrarAplicacion_(q, u) {
  var id = String(q.id || '');
  if (!id) throw new Error('Falta la aplicación.');
  return bloqueo_(function () { return { borrados: borrarPorId_(hoja_('Aplicaciones'), id, 1, true) }; });
}

/* ===================== Tablero ===================== */

function tablero_(q, u) {
  var semanas = Math.max(4, Math.min(160, parseInt(q.semanas, 10) || 60));
  var d0 = new Date(Date.now() - semanas * 7 * 864e5);
  var desde = fecha_(d0);
  var mons = filas_(hoja_('Monitoreos')).filter(function (r) { return r[0] && fecha_(r[2]) >= desde; }).map(function (r) {
    return { id: String(r[0]), pante: String(r[1]).trim(), fecha: fecha_(r[2]), anio: Number(r[3]), sem: Number(r[4]), semP: r[5] === '' ? null : Number(r[5]),
      etapa: String(r[6]), n: Number(r[7]), con: Number(r[8]), tp: r[10] === '' ? null : Number(r[10]), hi: String(r[11]), hf: String(r[12]),
      clima: String(r[13]), real: String(r[14]), sup: String(r[15]), obs: String(r[16]), por: String(r[17]) };
  });
  var ids = {};
  mons.forEach(function (m) { ids[m.id] = 1; });
  var plagas = {};
  var inc = [];
  filas_(hoja_('Incidencia')).forEach(function (r) {
    var cod = String(r[5]);
    if (!plagas[cod]) plagas[cod] = { id: cod, n: String(r[6]), g: String(r[7]) };
    if (!ids[r[0]]) return;
    var con = Number(r[10]) || 0;
    if (con > 0 || r[8] === 'No') inc.push([String(r[0]), cod, r[8] === 'No' ? -1 : con, Number(r[12]) || 0, Number(r[13]) || 0, Number(r[14]) || 0, Number(r[15]) || 0, Number(r[16]) || 0]);
  });
  var trips = filas_(hoja_('Trips')).filter(function (r) { return ids[r[0]]; }).map(function (r) {
    return [String(r[0]), Number(r[5]), Number(r[6]) || 0, Number(r[7]) || 0, Number(r[8]) || 0];
  });
  var fotos = filas_(hoja_('Fotos')).filter(function (r) { return r[0] && fecha_(r[3]) >= desde; }).map(function (r) {
    return { id: String(r[0]), mon: String(r[1]), pante: String(r[2]).trim(), fecha: fecha_(r[3]), desc: String(r[6]), archivo: String(r[7]) };
  });
  var apl = filas_(hoja_('Aplicaciones')).filter(function (r) { return r[0]; }).map(function (r) {
    return { id: String(r[0]), fecha: fecha_(r[1]), anio: Number(r[2]), sem: Number(r[3]), pante: String(r[4]).trim(), tipo: String(r[5]), producto: String(r[6]),
      dosis: String(r[7]), obs: String(r[8]), por: String(r[9]) };
  });
  return { usuario: u, pantes: pantes_(), mons: mons, inc: inc, trips: trips, plagas: Object.keys(plagas).map(function (k) { return plagas[k]; }),
    fotos: fotos, apl: apl, tipos: TIPOS_APLICACION, hoy: fecha_(new Date()), clima: climaSeguro_(desde) };
}

/* ===================== Clima y riesgo ===================== */
/* Datos de Open-Meteo (open-meteo.com): modelo meteorológico para la zona, no una estación en la finca.
   La hoja "Clima" guarda un resumen por día; la hoja "Ajustes clima" tiene los umbrales, que se pueden cambiar. */

var AJUSTES_CLIMA = [
  ['LATITUD', 14.297, 'Ubicación de la finca (grados decimales).'],
  ['LONGITUD', -90.347, 'Ubicación de la finca (grados decimales, negativo al oeste).'],
  ['BOTRYTIS_T_MIN', 15, 'Botrytis: una hora cuenta como húmeda si la humedad es de 90 % o más y la temperatura está entre este mínimo...'],
  ['BOTRYTIS_T_MAX', 25, '...y este máximo (°C).'],
  ['BOTRYTIS_HORAS_MEDIO', 6, 'Botrytis: horas húmedas en el día para riesgo medio.'],
  ['BOTRYTIS_HORAS_ALTO', 10, 'Botrytis: horas húmedas en el día para riesgo alto.'],
  ['BOTRYTIS_LLUVIA_MM', 5, 'Botrytis: si llueve esta cantidad (mm) o más, el riesgo sube un nivel.'],
  ['ACAROS_T_MAX', 27, 'Ácaros: un día cuenta como favorable si la máxima llega a esta temperatura (°C)...'],
  ['ACAROS_HR_MAX', 65, '...la humedad media no pasa de este valor (%) y el día es seco.'],
  ['ACAROS_DIAS_MEDIO', 2, 'Ácaros: días favorables en los últimos 5 para riesgo medio.'],
  ['ACAROS_DIAS_ALTO', 4, 'Ácaros: días favorables en los últimos 5 para riesgo alto.'],
  ['TRIPS_T_MAX', 26, 'Trips: un día cuenta como favorable si la máxima llega a esta temperatura (°C) y el día es seco.'],
  ['TRIPS_DIAS_MEDIO', 3, 'Trips: días favorables en los últimos 7 para riesgo medio.'],
  ['TRIPS_DIAS_ALTO', 5, 'Trips: días favorables en los últimos 7 para riesgo alto.'],
  ['DIA_SECO_MM', 1, 'Un día es seco si llueve menos de esta cantidad (mm).'],
  ['LAVADO_MM', 5, 'Aviso de lluvia: mm esperados en las próximas horas que pueden lavar una aplicación.'],
  ['VIENTO_MIN', 3, 'Viento para aplicar: por debajo de esta velocidad (km/h) la gota puede quedar flotando (aire quieto).'],
  ['VIENTO_BUENO', 10, 'Viento para aplicar: hasta esta velocidad (km/h) es bueno para aplicar.'],
  ['VIENTO_MAX', 15, 'Viento para aplicar: desde esta velocidad (km/h) no conviene aplicar (deriva).'],
  ['APL_T_MAX', 30, 'Mejor momento para aplicar: temperatura máxima (°C); con más calor la gota se evapora.'],
  ['APL_HR_MIN', 50, 'Mejor momento para aplicar: humedad mínima (%); con el aire muy seco la gota se evapora.'],
  ['APL_SECO_HORAS', 4, 'Mejor momento para aplicar: horas sin lluvia que se necesitan después de aplicar.'],
  ['APL_HORA_INI', 5, 'Mejor momento para aplicar: primera hora del día en que se aplica (0 a 23).'],
  ['APL_HORA_FIN', 17, 'Mejor momento para aplicar: última hora del día en que se aplica (0 a 23).'],
  ['LAVADO_HORAS', 12, 'Aviso de lluvia: cuántas horas hacia adelante se revisan.'],
  ['CLAVE_API', '', 'Solo con plan comercial de Open-Meteo: la clave (apikey). Vacío = servicio gratuito.']
];
var CLIMA_FRESCO_H = 3;      // horas antes de volver a consultar Open-Meteo
var CLIMA_REINTENTO_MIN = 30; // espera tras un error antes de reintentar

/** Menú: crea la actualización diaria (5 a. m.) y carga los últimos 92 días. */
function activarClima() {
  configurar();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'actualizarClima') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('actualizarClima').timeBased().everyDays(1).atHour(5).create();
  var r = actualizarClima(92);
  aviso_('Clima activado: ' + r.dias + ' días guardados. Se actualizará cada día a las 5 a. m.');
  return r;
}
function actualizarClimaMenu() {
  var r = actualizarClima(14);
  aviso_('Clima actualizado: ' + r.dias + ' días.');
  return r;
}
function aviso_(t) { try { SpreadsheetApp.getActiveSpreadsheet().toast(t, 'Monitoreo MIP', 8); } catch (e) {} }

function ajustesClima_() {
  var P = {};
  AJUSTES_CLIMA.forEach(function (a) { P[a[0]] = a[1]; });
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Ajustes clima');
  if (sh) filas_(sh).forEach(function (r) {
    var k = String(r[0]).trim();
    if (!(k in P) || String(r[1]).trim() === '') return;
    if (k === 'CLAVE_API') { P[k] = String(r[1]).trim(); return; }
    var n = Number(String(r[1]).trim().replace(',', '.'));
    if (!isNaN(n)) P[k] = n;
  });
  return P;
}

/** Trae el clima de Open-Meteo y lo guarda. El activador diario la llama con un objeto de evento. */
function actualizarClima(pasados) {
  pasados = typeof pasados === 'number' ? Math.max(1, Math.min(92, pasados)) : 14;
  var pr = PropertiesService.getScriptProperties();
  pr.setProperty('CLIMA_INTENTO', String(Date.now()));
  try {
    var P = ajustesClima_();
    var tz = Session.getScriptTimeZone();
    var url = (P.CLAVE_API ? 'https://customer-api.open-meteo.com' : 'https://api.open-meteo.com') + '/v1/forecast?latitude=' + P.LATITUD + '&longitude=' + P.LONGITUD +
      '&hourly=temperature_2m,relative_humidity_2m,precipitation,precipitation_probability,wind_speed_10m,wind_direction_10m,wind_gusts_10m&wind_speed_unit=kmh&past_days=' + pasados + '&forecast_days=7&timezone=' + encodeURIComponent(tz) +
      (P.CLAVE_API ? '&apikey=' + encodeURIComponent(P.CLAVE_API) : '');
    var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    var j;
    try { j = JSON.parse(resp.getContentText()); } catch (e) { j = {}; }
    if (resp.getResponseCode() !== 200 || j.error || !j.hourly) throw new Error('Open-Meteo no respondió bien' + (j.reason ? ': ' + j.reason : ' (código ' + resp.getResponseCode() + ')'));
    var h = j.hourly, hoy = fecha_(new Date()), dias = {}, orden = [];
    for (var i = 0; i < h.time.length; i++) {
      var f = String(h.time[i]).slice(0, 10);
      if (!dias[f]) { dias[f] = { ll: 0, t: [], hr: [], h90: 0, hm: 0 }; orden.push(f); }
      var d = dias[f], t = Number(h.temperature_2m[i]), hr = Number(h.relative_humidity_2m[i]), ll = Number(h.precipitation[i]) || 0;
      if (h.temperature_2m[i] == null || h.relative_humidity_2m[i] == null) continue;
      d.ll += ll; d.t.push(t); d.hr.push(hr);
      if (hr >= 90) { d.h90++; if (t >= P.BOTRYTIS_T_MIN && t <= P.BOTRYTIS_T_MAX) d.hm++; }
    }
    var ahora = new Date(), nuevas = {};
    orden.forEach(function (f) {
      var d = dias[f];
      if (d.t.length < 20) return; // día incompleto
      var suma = function (a) { return a.reduce(function (x, y) { return x + y; }, 0); };
      nuevas[f] = [aFecha_(f), r1_(d.ll), r1_(Math.min.apply(null, d.t)), r1_(suma(d.t) / d.t.length), r1_(Math.max.apply(null, d.t)),
        Math.round(suma(d.hr) / d.hr.length), d.h90, d.hm, f < hoy ? 'Registrado' : 'Pronóstico', ahora];
    });
    // próximas 48 horas, para el aviso de lluvia
    var ini = fecha_(ahora) + 'T' + Utilities.formatDate(ahora, tz, 'HH') + ':00', prox = [];
    for (var k = 0; k < h.time.length && prox.length < 48; k++) {
      if (String(h.time[k]) >= ini) prox.push([String(h.time[k]), r1_(Number(h.precipitation[k]) || 0), h.precipitation_probability ? h.precipitation_probability[k] : null]);
    }
    var n = bloqueo_(function () {
      var sh = hoja_('Clima');
      var todas = {};
      filas_(sh).forEach(function (r) { if (r[0]) todas[fecha_(r[0])] = r; });
      Object.keys(nuevas).forEach(function (f) { todas[f] = nuevas[f]; });
      var filas = Object.keys(todas).sort().map(function (f) { return todas[f]; });
      var falta = filas.length + 1 - sh.getMaxRows();
      if (falta > 0) sh.insertRowsAfter(sh.getMaxRows(), falta + 100);
      if (filas.length) sh.getRange(2, 1, filas.length, 10).setValues(filas);
      return Object.keys(nuevas).length;
    });
    pr.setProperty('CLIMA_PROX', JSON.stringify(prox));
    try { pr.setProperty('CLIMA_VIENTO', JSON.stringify(viento_(h, ini, hoy))); } catch (e) {}
    pr.setProperty('CLIMA_ACT', String(Date.now()));
    pr.setProperty('CLIMA_ERR', '');
    return { dias: n };
  } catch (e) {
    pr.setProperty('CLIMA_ERR', String(e && e.message || e).slice(0, 300));
    throw e;
  }
}

/* Viento: próximas 168 horas (7 días) y resumen por día (velocidad máxima, ráfaga máxima y dirección dominante).
   La dirección es de dónde VIENE el viento, en grados (0 = norte, 90 = este). */
function viento_(h, ini, hoy) {
  if (!h.wind_speed_10m) return null;
  var horas = [], dias = {}, orden = [];
  for (var i = 0; i < h.time.length; i++) {
    var t = String(h.time[i]), v = h.wind_speed_10m[i], d = h.wind_direction_10m[i], g = h.wind_gusts_10m ? h.wind_gusts_10m[i] : null;
    if (v == null || d == null) continue;
    if (t >= ini && horas.length < 168) horas.push([t, r1_(v), Math.round(d), g == null ? null : r1_(g),
      h.temperature_2m && h.temperature_2m[i] != null ? r1_(h.temperature_2m[i]) : null,
      h.relative_humidity_2m && h.relative_humidity_2m[i] != null ? Math.round(h.relative_humidity_2m[i]) : null,
      h.precipitation ? r1_(Number(h.precipitation[i]) || 0) : null]);
    var f = t.slice(0, 10); if (f < hoy) continue;
    var x = dias[f]; if (!x) { x = dias[f] = { v: 0, g: 0, sx: 0, sy: 0 }; orden.push(f); }
    var hr = Number(t.slice(11, 13)), pe = hr >= 6 && hr <= 18 ? v : v / 3; // pesa más el día, cuando se aplica
    x.v = Math.max(x.v, v); if (g != null) x.g = Math.max(x.g, g);
    x.sx += pe * Math.sin(d * Math.PI / 180); x.sy += pe * Math.cos(d * Math.PI / 180);
  }
  return {
    horas: horas,
    dias: orden.slice(0, 7).map(function (f) { var x = dias[f]; var d = Math.round((Math.atan2(x.sx, x.sy) * 180 / Math.PI + 360) % 360); return { f: f, v: r1_(x.v), g: r1_(x.g), d: d }; })
  };
}

/** Clima para el tablero (desde una fecha). Nunca falla: si algo sale mal devuelve el motivo. */
function climaSeguro_(desde) {
  try { return clima_(desde); } catch (e) { return { activo: false, error: String(e && e.message || e) }; }
}

function clima_(desde) {
  if (!SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Clima')) return { activo: false };
  var pr = PropertiesService.getScriptProperties();
  var act = Number(pr.getProperty('CLIMA_ACT') || 0), intento = Number(pr.getProperty('CLIMA_INTENTO') || 0);
  if (!act && !intento && hoja_('Clima').getLastRow() < 2) return { activo: false };
  if (Date.now() - act > CLIMA_FRESCO_H * 36e5 && Date.now() - intento > CLIMA_REINTENTO_MIN * 6e4) {
    try { actualizarClima(14); act = Date.now(); } catch (e) {}
  }
  var P = ajustesClima_();
  var hoy = fecha_(new Date());
  var dias = filas_(hoja_('Clima')).filter(function (r) { return r[0]; }).map(function (r) {
    var f = fecha_(r[0]);
    return { f: f, ll: Number(r[1]) || 0, tn: Number(r[2]), tm: Number(r[3]), tx: Number(r[4]), hr: Number(r[5]), h90: Number(r[6]) || 0, hm: Number(r[7]) || 0, pr: f >= hoy ? 1 : 0 };
  }).sort(function (a, b) { return a.f < b.f ? -1 : 1; });
  riesgos_(dias, P);
  var inicio = fecha_(new Date(aFecha_(desde).getTime() - 6 * 864e5));
  var prox = [];
  try { prox = JSON.parse(pr.getProperty('CLIMA_PROX') || '[]'); } catch (e) {}
  var ahora = new Date();
  var ini = hoy + 'T' + Utilities.formatDate(ahora, Session.getScriptTimeZone(), 'HH') + ':00';
  prox = prox.filter(function (x) { return x[0] >= ini; }).slice(0, P.LAVADO_HORAS);
  var mm = r1_(prox.reduce(function (a, x) { return a + x[1]; }, 0));
  var prob = prox.reduce(function (a, x) { return x[2] == null ? a : Math.max(a, x[2]); }, -1);
  var primera = null;
  for (var i = 0; i < prox.length; i++) if (prox[i][1] >= 0.5) { primera = prox[i][0].slice(11, 16); break; }
  var p = {};
  AJUSTES_CLIMA.forEach(function (a) { if (a[0] !== 'CLAVE_API') p[a[0]] = P[a[0]]; });
  var vto = null;
  try { vto = JSON.parse(pr.getProperty('CLIMA_VIENTO') || 'null'); } catch (e) {}
  if (vto) { vto.horas = (vto.horas || []).filter(function (x) { return x[0] >= ini; }); vto.dias = (vto.dias || []).filter(function (d) { return d.f >= hoy; }); }
  return {
    activo: true, act: act || null, error: pr.getProperty('CLIMA_ERR') || '', hoy: hoy,
    dias: dias.filter(function (d) { return d.f >= inicio; }),
    lluvia: { horas: prox.length, mm: mm, prob: prob < 0 ? null : prob, desde: primera, aviso: mm >= P.LAVADO_MM },
    viento: vto,
    p: p
  };
}

/** Versión corta para la app de campo: hoy y los próximos días. */
function climaCorto_() {
  var c = climaSeguro_(fecha_(new Date()));
  if (!c.activo) return null;
  c.dias = c.dias.filter(function (d) { return d.f >= c.hoy; }).slice(0, 4);
  delete c.p;
  return c;
}

/** Nivel de riesgo por día: r = [botrytis, ácaros, trips], 0 bajo, 1 medio, 2 alto. */
function riesgos_(dias, P) {
  var por = {};
  dias.forEach(function (d) { por[d.f] = d; });
  var cuenta = function (f, n, ok) {
    var c = 0, base = aFecha_(f).getTime();
    for (var i = 0; i < n; i++) { var d = por[fecha_(new Date(base - i * 864e5))]; if (d && ok(d)) c++; }
    return c;
  };
  var nivel = function (v, medio, alto) { return v >= alto ? 2 : v >= medio ? 1 : 0; };
  dias.forEach(function (d) {
    var b = nivel(d.hm, P.BOTRYTIS_HORAS_MEDIO, P.BOTRYTIS_HORAS_ALTO);
    if (d.ll >= P.BOTRYTIS_LLUVIA_MM) b = Math.min(2, b + 1);
    var seco = function (x) { return x.ll < P.DIA_SECO_MM; };
    var a = cuenta(d.f, 5, function (x) { return seco(x) && x.tx >= P.ACAROS_T_MAX && x.hr <= P.ACAROS_HR_MAX; });
    var t = cuenta(d.f, 7, function (x) { return seco(x) && x.tx >= P.TRIPS_T_MAX; });
    d.ra = a; d.rt = t;
    d.r = [b, nivel(a, P.ACAROS_DIAS_MEDIO, P.ACAROS_DIAS_ALTO), nivel(t, P.TRIPS_DIAS_MEDIO, P.TRIPS_DIAS_ALTO)];
  });
}
function r1_(v) { return Math.round(v * 10) / 10; }

/* ===================== Utilidades ===================== */

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function hoja_(n) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(n);
  if (!sh) throw new Error('Falta la hoja "' + n + '". Ejecute Monitoreo MIP > Preparar o reparar hojas.');
  return sh;
}
function filas_(sh) {
  var n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, HOJAS[sh.getName()].length).getValues();
}
function agregar_(sh, filas) {
  if (!filas.length) return;
  var ini = sh.getLastRow() + 1;
  var falta = ini + filas.length - 1 - sh.getMaxRows();
  if (falta > 0) sh.insertRowsAfter(sh.getMaxRows(), Math.max(falta, 500));
  sh.getRange(ini, 1, filas.length, filas[0].length).setValues(filas);
}
function columna_(sh, c) { return sh.getRange(2, c, Math.max(1, sh.getMaxRows() - 1), 1); }
/** Borra las filas cuyo ID (columna col) coincide. Con prefijo, también "id~algo". */
function borrarPorId_(sh, id, col, prefijo) {
  col = col || 1;
  var n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  var v = sh.getRange(2, col, n, 1).getValues();
  var filas = [];
  for (var i = 0; i < n; i++) {
    var x = String(v[i][0]);
    if (x === id || (prefijo && x.indexOf(id + '~') === 0)) filas.push(i + 2);
  }
  for (var k = filas.length - 1; k >= 0;) {
    var fin = filas[k], ini = fin;
    while (k > 0 && filas[k - 1] === ini - 1) { ini--; k--; }
    sh.deleteRows(ini, fin - ini + 1);
    k--;
  }
  return filas.length;
}
function bloqueo_(fn) {
  var l = LockService.getScriptLock();
  l.waitLock(30000);
  try { return fn(); } finally { l.releaseLock(); }
}
function texto_(v, max) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200); }
function pct_(a, b) { return b ? Math.round(a / b * 1000) / 10 : 0; }
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
function bytesTexto_(b) { return Utilities.newBlob(b).getDataAsString('UTF-8'); }
function esFecha_(v) { return Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v); }
function fecha_(v) {
  if (esFecha_(v)) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  var s = String(v || '');
  var m = /^(\d\d)\/(\d\d)\/(\d{4})/.exec(s);
  return m ? m[3] + '-' + m[2] + '-' + m[1] : s.slice(0, 10);
}
function aFecha_(s) { var p = s.split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12); }
function semanaIso_(s) {
  var p = s.split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7) + 3);
  var y = d.getUTCFullYear();
  var j4 = new Date(Date.UTC(y, 0, 4));
  return [y, 1 + Math.round(((d - j4) / 864e5 - 3 + ((j4.getUTCDay() + 6) % 7)) / 7)];
}
