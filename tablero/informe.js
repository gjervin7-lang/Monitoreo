/* Informe semanal MIP con el diseño del formato de Berry Natural (RE-BPA-AG 005, Resumen semanal, Evidencias fotográficas).
   InformeMIP.html(D, lunes, op) devuelve un documento HTML listo para imprimir o guardar como PDF.
   D: datos del tablero (acción "tablero" del servidor). lunes: 'aaaa-mm-dd' del lunes de la semana.
   op: { logo: url, fotoSrc: f => url, fotoAttr: f => atributos extra para <img> } */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dP = f => { const [y, m, d] = f.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const dI = d => d.toISOString().slice(0, 10);
  const mas = (f, n) => { const d = dP(f); d.setUTCDate(d.getUTCDate() + n); return dI(d); };
  const lun = f => { const d = dP(f); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return dI(d); };
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const f4 = f => f ? f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(0, 4) : '';
  const f2 = f => f ? f.slice(8, 10) + '/' + f.slice(5, 7) + '/' + f.slice(2, 4) : '';
  const fM = f => +f.slice(8, 10) + '-' + MES[+f.slice(5, 7) - 1];
  const n2 = v => (Math.round(v * 100) / 100).toFixed(2);
  const pc = (c, n) => n ? Math.round(c / n * 100) : 0;

  /* Número de semana del formato: la semana (lunes a domingo) que contiene el 1 de enero es la semana 1. */
  function semFormato(w) {
    const y = +mas(w, 6).slice(0, 4);
    return Math.round((dP(w) - dP(lun(y + '-01-01'))) / 6048e5) + 1;
  }

  /* Filas del formato: códigos p01–p14 (enfermedades) y p15–p26 (plagas), con su tipo. */
  const TIPO = ['Bacteria', 'Hongo', 'Hongo', 'Hongo', 'Hongo', 'Hongo', 'Hongo', 'Hongo', 'Hongo', 'Hongo', 'Hongo', '', '', '',
    'Ácaro (Colonias)', 'Ácaro (Colonias)', 'Insecto', 'Insecto', 'Insecto', 'Insecto', 'Insecto', 'Insecto', 'Insecto', 'Insecto', 'Insecto', 'Insecto'];
  const NOMBRE = ['Agalla de la corona', 'Alga Anaranjada', 'Antracnosis', 'Fusarium', 'Roya', 'Botrytis : planta-flor-fruto',
    'Mildiu Velloso (Peronospora - hojas)', 'Mildiu Velloso (Peronospora - frutos)', 'Tizón del estambre', 'Hongo café - fruta',
    'Celda Blanca - fruta', 'Barbuda - fruta', 'Bicolor - fruta', 'Malformada - fruta', 'Araña de dos puntos', 'Acaro blanco',
    'Trips Envés de las hojas', 'Pulgón (Colonias)', 'Mosca del Vinagre', 'Gusano', 'Mosca Blanca', 'Chinche', 'Escarabajo',
    'Barrenador de la corona', 'Barrenador de tallo', 'Gallinaciega - suelo'];
  const COD = NOMBRE.map((_, i) => 'p' + String(i + 1).padStart(2, '0'));
  const TIPOS_RES = ['Fungicida', 'Insecticida', 'Foliar', 'Fertilizantes', 'Estimulantes'];
  const tipoRes = t => ({ Fungicida: 'Fungicida', Insecticida: 'Insecticida', Acaricida: 'Insecticida', Foliar: 'Foliar', Fertilizante: 'Fertilizantes', Estimulante: 'Estimulantes' }[t] || t || 'Otro');

  /* Colores: con incidencia en amarillo; desde 50 % en naranja. Trips por flor con los umbrales del formato. */
  const colInc = v => v >= 50 ? 'na' : v > 0 ? 'am' : '';
  const colTrips = v => v == null ? '' : v > 10 ? 'tr4' : v >= 3 ? 'tr3' : v >= 1 ? 'tr2' : 'tr1';

  function datos(D, w) {
    const fin = mas(w, 6);
    const enW = f => f >= w && f <= fin;
    const mons = D.mons.filter(m => enW(m.fecha)).sort((a, b) => (a.fecha + a.hi).localeCompare(b.fecha + b.hi));
    const porP = {}; mons.forEach(m => { porP[m.pante] = m; });           // el último de la semana por pante
    const inc = {}; D.inc.forEach(r => { (inc[r[0]] ??= {})[r[1]] = r[2]; });
    const trips = {}; D.trips.forEach(r => { (trips[r[0]] ??= [])[r[1] - 1] = [r[2], r[3], r[4]]; });
    const orden = D.pantes.filter(p => p.activo !== false || porP[p.pante]).map(p => p.pante);
    Object.keys(porP).forEach(p => { if (!orden.includes(p)) orden.push(p); });
    const info = {}; D.pantes.forEach(p => { info[p.pante] = p; });
    const apl = D.apl.filter(a => enW(a.fecha));
    const fotos = D.fotos.filter(f => enW(f.fecha));
    const ms = Object.values(porP);
    const ultima = ms.reduce((a, m) => m.fecha > a ? m.fecha : a, '');
    const quien = ms.map(m => m.real).filter(Boolean)[0] || '';
    const sup = ms.map(m => m.sup).filter(Boolean)[0] || '';
    let tx = null, tn = null;
    const c = D.clima;
    if (c && c.activo && c.dias) {
      const ds = c.dias.filter(d => enW(d.f) && d.f <= (ultima || c.hoy) && d.f <= c.hoy && !isNaN(d.tx));
      if (ds.length) { tx = ds.reduce((a, d) => a + d.tx, 0) / ds.length; tn = ds.reduce((a, d) => a + d.tn, 0) / ds.length; }
    }
    return { w, fin, porP, inc, trips, orden, info, apl, fotos, ultima, quien, sup, tx, tn, no: semFormato(w) };
  }

  const tripsDe = (X, m) => {
    const t = X.trips[m.id]; if (!t || !t.filter(Boolean).length) return null;
    const pp = [0, 1, 2, 3, 4].map(i => t[i] ? (t[i][0] + t[i][1] + t[i][2]) / 3 : null);
    const v = pp.filter(x => x != null);
    return { t, pp, pg: v.reduce((a, b) => a + b, 0) / v.length };
  };
  const cont = (X, m, k) => { const v = (X.inc[m.id] || {})[k]; return v > 0 ? v : 0; };

  /* ---------- Hoja 1: RE-BPA-AG 005 (registro de campo, horizontal, 6 pantes por página) ---------- */
  function hojaRE(X, ps, op) {
    const cab = `<table class="re-cab"><colgroup><col style="width:9%"><col><col style="width:9%"><col style="width:9%"></colgroup>
      <tr><td rowspan="2" class="logo"><img src="${op.logo}" alt="Berry Natural"></td><td rowspan="2" class="tit">MONITOREO DE PLAGAS - ENFERMEDADES</td><td class="k">Código:</td><td>MIP-BN</td></tr>
      <tr><td class="k">Versión: 1</td><td>Vigencia: 1 año</td></tr></table>
      <div class="re-info"><table><tr><td class="v">Producto:</td><td><b><i>Mora Tupi</i></b></td><td class="v">Hora Inicio:</td><td></td><td class="v">Realizado:</td><td>${esc(X.quien)}</td><td class="v">Ubicación</td><td>Finca El Porvenir, Barberena</td></tr>
      <tr><td class="v">Fecha:</td><td>${f4(X.ultima)}</td><td class="v">Hora Fin:</td><td></td><td class="v">Frecuencia</td><td>Semanal</td><td class="v">Supervisado:</td><td>${esc(X.sup)}</td></tr></table>
      <div class="sno"><span>S -</span><b>${X.no}</b></div></div>`;
    const cols = ps.map(p => ({ p, m: p ? X.porP[p] : null }));
    const cg = `<colgroup><col style="width:11%"><col style="width:4%">${cols.map(() => '<col style="width:4%"><col style="width:4%"><col style="width:4%">').join('')}<col style="width:13%"></colgroup>`;
    const fila = (i, ini) => {
      const k = COD[i];
      return `<tr><td class="nom">${esc(NOMBRE[i])}</td><td class="tp${TIPO[i] ? '' : ' gris'}">${esc(TIPO[i])}</td>${cols.map(({ m }) => {
        if (!m) return '<td></td><td></td><td class="pct"></td>';
        const raw = (X.inc[m.id] || {})[k]; const c = raw > 0 ? raw : 0; const v = pc(c, m.n); const cl = colInc(v);
        return `<td class="${cl}">${m.n}</td><td class="${cl}">${c}</td><td class="pct ${cl}">${v}%</td>`;
      }).join('')}${ini || ''}</tr>`;
    };
    const sub = t => `<tr class="sub"><td class="grp">${t}</td><td>Tipo</td>${cols.map(() => '<td>Plantas Revisadas</td><td>Plantas Enfermas</td><td>%</td>').join('')}</tr>`;
    const panel = `<td class="panel" rowspan="27"><div><p><b>Objetivo:</b> Monitorear existencia y presencia de las mismas en niveles críticos.</p>
      <p><b>Planta Sana:</b> libre de plagas y no presenta síntomas de enfermedades.</p>
      <p><b>Planta enferma:</b> presenta síntomas de enfermedades y se pueden observar visualmente <b>(raíces, tallos, hojas, flores, frutos).</b></p>
      <p><b>Plagas:</b> seres vivos (Insectos, Ácaros) que compiten con la plantación en la búsqueda de agua y alimentos, invadiendo las plantas <b>(raíces, tallos, hojas, flores, frutos)</b> y alrededores del cultivo. Su presencia daña las plantas y constituyen uno de los más <b>importantes diseminadores de enfermedades en la plantación.</b></p>
      <p class="par">Parámetros</p>
      <p>La planta se considera enferma si muestra <b>señales de enfermedad: 4 hojas / 2 tallos / 2 frutos / 2 flores dañada por planta.</b></p>
      <p>Insectos por planta (excepto trips): <b>3 insectos por hoja, flor.</b></p></div></td>`;
    const tabla = `<table class="re">${cg}
      <tr class="pn"><td colspan="2" class="vacio"></td>${cols.map(({ p }) => `<td colspan="3">${esc(p || '')}</td>`).join('')}<td class="vacio"></td></tr>
      <tr class="et"><td colspan="2" class="vacio"></td>${cols.map(({ p, m }) => `<td class="k">Etapa:</td><td colspan="2">${m ? esc(m.etapa) : p ? '<span class="sin">Sin monitoreo</span>' : ''}</td>`).join('')}<td class="vacio"></td></tr>
      <tr class="et"><td colspan="2" class="vacio"></td>${cols.map(({ m }) => `<td class="k">Fecha Monitoreo:</td><td colspan="2">${m ? f4(m.fecha) : ''}</td>`).join('')}<td class="vacio"></td></tr>
      <tr class="sub"><td class="grp">Enfermedades</td><td>Tipo</td>${cols.map(() => '<td>Plantas Revisadas</td><td>Plantas Enfermas</td><td>%</td>').join('')}<td class="ptit">Monitoreo de Enfermedades / Plagas</td></tr>
      ${COD.slice(0, 14).map((_, i) => fila(i, i === 0 ? panel : '')).join('')}
      ${sub('Plagas')}
      ${COD.slice(14).map((_, i) => fila(i + 14)).join('')}</table>`;
    const tcg = `<colgroup><col style="width:8%"><col style="width:7%">${cols.map(() => '<col style="width:2.4%">'.repeat(5)).join('')}<col style="width:13%"></colgroup>`;
    const td = cols.map(({ m }) => m ? tripsDe(X, m) : null);
    const tr = `<p class="ttit">Monitoreo de Trips en Flor :</p><table class="trp">${tcg}
      <tr class="pn"><td colspan="2" class="vacio"></td>${cols.map(({ p }) => `<td colspan="5">${esc(p || '')}</td>`).join('')}<td class="leg" rowspan="7">
        <div class="lt">Trips por : Flor</div><table class="sem"><tr><td class="tr1">Ideal</td><td class="tr2">Precaución</td><td class="tr3">Alerta</td><td class="tr4">Infestación</td></tr><tr><td>0</td><td>1 a 2</td><td>3 a 10</td><td>10 →</td></tr></table>
        <p>*Se debe realizar un control preventivo, tomando en cuenta la predicción de enfermedades de acuerdo a la época del año y condiciones climáticas.</p></td></tr>
      <tr class="sub"><td rowspan="6" class="tlab">Trips/ Flor<br><small>(5 plantas - 3 flores / planta)</small></td><td>Punto</td>${cols.map(() => [1, 2, 3, 4, 5].map(i => `<td>Planta ${i}</td>`).join('')).join('')}</tr>
      ${['Arriba', 'Medio', 'Abajo'].map((e, j) => `<tr><td class="k">${e}</td>${td.map(t => [0, 1, 2, 3, 4].map(i => `<td>${t && t.t[i] ? t.t[i][j] : ''}</td>`).join('')).join('')}</tr>`).join('')}
      <tr class="pp"><td class="k">Promedio Planta</td>${td.map(t => [0, 1, 2, 3, 4].map(i => `<td>${t && t.pp[i] != null ? n2(t.pp[i]) : ''}</td>`).join('')).join('')}</tr>
      <tr class="pg"><td class="k">Promedio General</td>${td.map(t => `<td colspan="5" class="${t ? colTrips(t.pg) : ''}">${t ? n2(t.pg) : ''}</td>`).join('')}</tr></table>
      <p class="obs">Observaciones: <span>${ps.map(p => p && X.porP[p] && X.porP[p].obs ? `${esc(p)}: ${esc(X.porP[p].obs)}` : '').filter(Boolean).join(' · ')}</span></p>`;
    return `<section class="hoja h-re">${cab}${tabla}${tr}</section>`;
  }

  /* ---------- Encabezado del resumen y de las evidencias ---------- */
  const cabV = (X, op, t) => `<table class="v-cab"><tr><td class="logo"><img src="${op.logo}" alt="Berry Natural"></td><td class="tit">${t}</td></tr></table>
    <table class="v-info"><colgroup><col style="width:11%"><col style="width:13%"><col style="width:8%"><col style="width:8%"><col style="width:19%"><col style="width:14%"><col style="width:12%"><col style="width:7%"><col style="width:8%"></colgroup>
    <tr><td class="k">Fecha</td><td>${f2(X.ultima)}</td><td class="k">SEMANA</td><td class="k">Del</td><td>${fM(X.w)}</td><td class="k">Al</td><td>${fM(mas(X.w, 5))}${mas(X.w, 5).slice(0, 4) !== X.w.slice(0, 4) ? '-' + mas(X.w, 5).slice(2, 4) : ''}</td><td class="k" rowspan="2">No.</td><td rowspan="2" class="no">${X.no}</td></tr>
    <tr><td class="k">Realizado por:</td><td>${esc(X.quien)}</td><td class="k" colspan="2">Promedio de temperatura alta</td><td>${X.tx == null ? '' : X.tx.toFixed(1) + ' °C'}</td><td class="k">Promedio de temperatura baja</td><td>${X.tn == null ? '' : X.tn.toFixed(1) + ' °C'}</td></tr></table>`;

  /* ---------- Hoja 2: Resumen semanal (vertical, un bloque por pante monitoreado) ---------- */
  function bloque(X, p) {
    const m = X.porP[p]; const inf = X.info[p] || {};
    const filas = [];
    const t = tripsDe(X, m);
    if (t) filas.push({ n: 'Trips por flor', prom: n2(t.pg) });
    COD.forEach((k, i) => { const c = cont(X, m, k); if (c > 0) filas.push({ n: NOMBRE[i], tot: m.n, c, v: pc(c, m.n) }); });
    const ap = X.apl.filter(a => a.pante === p).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const porT = {}; ap.forEach(a => { const tt = tipoRes(a.tipo); (porT[tt] ??= []).push(a.producto + (a.dosis ? ' (' + a.dosis + ')' : '')); });
    const tipos = [...TIPOS_RES, ...Object.keys(porT).filter(k => !TIPOS_RES.includes(k))];
    const obs = [m.obs, ...ap.map(a => a.obs)].map(s => String(s || '').trim()).filter(Boolean).filter((s, i, a) => a.indexOf(s) === i);
    const n = Math.max(filas.length, tipos.length, 1);
    let h = '';
    for (let i = 0; i < n; i++) {
      const f = filas[i];
      h += `<tr>${i === 0 ? `<td rowspan="${n}" class="pan">${esc(p)}</td><td rowspan="${n}">${inf.ext != null && inf.ext !== '' ? Number(inf.ext).toFixed(2) : ''}</td><td rowspan="${n}" class="sem">${m.semP != null ? m.semP : ''}</td><td rowspan="${n}" class="eta">${esc(m.etapa)}</td><td rowspan="${n}" class="fec">${f4(m.fecha)}</td>` : ''}
        <td class="pl">${f ? esc(f.n) : ''}</td><td>${f && f.tot != null ? f.tot : ''}</td><td>${f && f.c != null ? f.c : ''}</td><td class="prom">${f && f.prom ? `<b>${f.prom}</b>` : ''}</td><td class="pct">${f && f.v != null ? `<b>${f.v}%</b>` : ''}</td>
        <td class="at">${tipos[i] ? esc(tipos[i]) : ''}</td><td class="ap">${tipos[i] && porT[tipos[i]] ? esc(porT[tipos[i]].join(' - ')) : ''}</td>
        ${i === 0 ? `<td rowspan="${n}" class="ob">${obs.map(esc).join('<br>')}</td>` : ''}</tr>`;
    }
    return `<table class="blk"><colgroup><col style="width:6%"><col style="width:6%"><col style="width:5%"><col style="width:8%"><col style="width:8%"><col style="width:9%"><col style="width:8.5%"><col style="width:8.5%"><col style="width:5.5%"><col style="width:5%"><col style="width:8%"><col style="width:11%"><col style="width:11.5%"></colgroup>
      <thead><tr><th rowspan="2">Pante</th><th rowspan="2">Extensión</th><th rowspan="2">Semana</th><th rowspan="2">Etapa</th><th rowspan="2">Fecha de Monitoreo</th><th colspan="5">Enfermedad</th><th rowspan="2" colspan="2">Aplicaciones Realizadas</th><th rowspan="2">Observaciones</th></tr>
      <tr><th>Enfermedad o plaga</th><th>Total Muestras (Plantas, Flores, Hojas)</th><th>Plantas Enfermas o plaga</th><th>Promedio</th><th>%</th></tr></thead><tbody>${h}</tbody></table>`;
  }
  function hojaResumen(X, op) {
    const ps = X.orden.filter(p => X.porP[p]);
    const tot = X.orden.reduce((a, p) => a + (Number((X.info[p] || {}).ext) || 0), 0);
    return `<section class="hoja h-v"><table class="pg"><thead><tr><td>${cabV(X, op, 'RESUMEN DE MONITOREO DE PLAGAS Y ENFERMEDADES')}</td></tr></thead><tbody><tr><td>
      ${ps.map(p => bloque(X, p)).join('')}${tot ? `<p class="tot">Extensión total de la finca: <b>${n2(tot)} mz</b></p>` : ''}</td></tr></tbody></table></section>`;
  }

  /* ---------- Hoja 3: Evidencias fotográficas ---------- */
  function hojaFotos(X, op) {
    const g = X.orden.map(p => ({ p, fs: X.fotos.filter(f => f.pante === p).sort((a, b) => (a.fecha + a.id).localeCompare(b.fecha + b.id)) })).filter(x => x.fs.length);
    if (!g.length) return '';
    const desc = fs => { const u = []; fs.forEach(f => { const d = String(f.desc || '').trim(); if (d && !u.some(x => x.toLowerCase() === d.toLowerCase())) u.push(d); });
      return u.length ? u.map((d, i) => i ? d.toLowerCase() : d.charAt(0).toUpperCase() + d.slice(1)).join('; ') + '.' : ''; };
    const grupo = ({ p, fs }) => {
      const alto = fs.length <= 4 ? 64 : fs.length <= 8 ? 56 : 44;      // mm
      const fe = [...new Set(fs.map(f => f4(f.fecha)))].join(', ');
      return `<div class="grp-f"><div class="fotos">${fs.map(f => `<img style="height:${alto}mm" src="${esc(op.fotoSrc(f))}" ${op.fotoAttr ? op.fotoAttr(f) : ''} alt="Pante ${esc(p)}${f.desc ? ': ' + esc(f.desc) : ''}">`).join('')}</div>
        <table class="pie"><tr><td style="width:11%">PANTE ${esc(p)}</td><td style="width:20%">FECHA DE TOMA: ${fe}</td><td>DESCRIPCIÓN: ${esc(desc(fs))}</td></tr></table></div>`;
    };
    return `<section class="hoja h-v"><table class="pg"><thead><tr><td>${cabV(X, op, 'EVIDENCIAS FOTOGRAFICAS')}</td></tr></thead><tbody><tr><td>${g.map(grupo).join('')}</td></tr></tbody></table></section>`;
  }

  const CSS = `@page re{size:letter landscape;margin:7mm}@page v{size:letter portrait;margin:9mm 9mm 8mm}
  *{box-sizing:border-box}body{margin:0;font:8px/1.2 Arial,Helvetica,sans-serif;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:1px 2px;text-align:center;vertical-align:middle}
  .hoja{break-after:page}.hoja:last-child{break-after:auto}.h-re{page:re}.h-v{page:v}
  .logo{padding:2px}.logo img{max-height:34px;max-width:100%}.tit{font-weight:700;font-size:13px}
  .re-cab td{height:18px}.re-cab .k{text-align:left}.re-info{display:flex;gap:6px;margin-top:5px;align-items:stretch}.re-info table{flex:1}.re-info td{height:15px}
  .v,.k{background:#e2efda;font-weight:700}.sno{border:2px solid #000;display:flex;align-items:center;justify-content:center;gap:10px;width:13%;font-size:20px}.sno span{font-weight:700}.sno b{font-size:24px}
  .instr{color:#00b050;font-weight:700;font-size:7px;margin:2px 0 3px}
  .re td{height:15.6px;font-size:8.5px}.re .pn td{font-size:12px;font-weight:700;background:#e2efda;height:17px}.re .et td{font-size:7px;height:13px}.re .et .k{font-weight:700}
  .re .sub td{background:#e2efda;font-weight:700;font-size:6.6px;line-height:1}.re .grp{font-size:10px}.re .nom{text-align:left;font-size:7px;line-height:1.05}.re .tp{font-size:6.5px}.re .gris{background:#ddd9c4}
  .re .pct{text-align:right}.am{background:#ffff00}.na{background:#ffc000}.vacio{border:0;background:none!important}.sin{color:#777;font-style:italic}
  .re .ptit{font-size:8px;line-height:1.1}.panel{vertical-align:top;text-align:left;padding:0}.panel div{display:flex;flex-direction:column;height:100%}.panel p{margin:0;padding:3px 4px;border-bottom:1px solid #000;font-size:7.4px;line-height:1.2;flex:1}.panel p:last-child{border:0}.panel .par{flex:0;font-weight:700}
  .ttit{font-weight:700;margin:5px 0 1px;font-size:8px}.trp td{height:11.5px;font-size:7px}.trp .pn td{font-size:10px;height:13px}.trp .sub td{font-size:6px;background:#e2efda}.trp .pp td{background:#ddd9c4}.trp .pg td{font-weight:700;background:#ddd9c4}
  .tlab{font-weight:700;font-size:7.5px;background:#fff!important}.trp .k{font-size:6.5px}
  .tr1{background:#92d050!important}.tr2{background:#ffff00!important}.tr3{background:#ffc000!important}.tr4{background:#ff0000!important;color:#000}
  .leg{border:0;vertical-align:top;padding:0 0 0 8px}.leg .lt{font-weight:700;margin-bottom:2px}.sem td{font-size:6.5px;height:12px;font-weight:700}.leg p{text-align:left;font-size:6px;margin:3px 0 0}
  .obs{margin:6px 0 0;font-size:8px}.obs span{display:inline-block;min-width:70%;border-bottom:1px solid #000}
  table.pg{border:0}table.pg>thead>tr>td,table.pg>tbody>tr>td{border:0;padding:0;text-align:left}
  .v-cab td{height:30px}.v-cab .logo{width:9%}.v-cab .tit{font-size:12px}.v-info{margin:9px 0 10px;font-size:7px}.v-info td{height:21px}.v-info .no{font-size:15px;font-weight:700}
  .blk{margin-bottom:8px;break-inside:avoid;font-size:7.4px}.blk th{background:#e2efda;font-size:7px;font-weight:700;padding:2px}.blk thead tr:first-child th{height:20px}.blk td{height:20px}
  .blk .pan{background:#e2efda;font-weight:700;font-size:10px}.blk .sem{background:#ffe699;font-weight:700}.blk .eta,.blk .fec{font-weight:700}.blk .pl{font-weight:700}.blk .prom{background:#fce4d6}.blk .ob{font-size:7px}
  .blk .at{border-right:0}.blk .ap{border-left:0}
  .tot{margin:4px 0 0}.tot b{background:#00b0f0;padding:2px 8px;border:1px solid #000}
  .grp-f{break-inside:avoid;border:1.5px solid #000;margin-bottom:6px}.fotos{display:flex;flex-wrap:wrap;justify-content:center;gap:3mm;padding:3mm 2mm}.fotos img{display:block;max-width:calc(25% - 3mm);object-fit:cover;background:#eee}
  .pie{border-top:1.5px solid #000}.pie td{border:0;border-right:1px solid #000;font-weight:700;font-size:7px;height:16px}.pie td:last-child{border:0}
  .bar{position:fixed;top:0;left:0;right:0;background:#4b1d47;color:#fff;padding:10px 14px;display:flex;gap:12px;align-items:center;font:600 14px Arial,sans-serif;z-index:9}.bar button{font:inherit;padding:8px 14px;border-radius:8px;border:0;background:#fff;color:#4b1d47;cursor:pointer}
  @media screen{body{background:#888;padding:60px 0 20px}.hoja{background:#fff;margin:0 auto 16px;padding:7mm;box-shadow:0 2px 8px #0005}.h-re{width:279mm}.h-v{width:216mm;padding:9mm}}
  @media print{.bar{display:none}}`;

  function html(D, w, op) {
    const X = datos(D, w);
    const ps = X.orden.slice();
    while (ps.length % 6) ps.push(null);
    const re = []; for (let i = 0; i < ps.length; i += 6) re.push(hojaRE(X, ps.slice(i, i + 6), op));
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Control de MIP - Semana ${String(X.no).padStart(2, '0')}</title><style>${CSS}</style></head><body>
      ${op.barra ? `<div class="bar"><span id="est">${op.barra}</span><button onclick="print()">Guardar como PDF</button></div>` : ''}
      ${re.join('')}${hojaResumen(X, op)}${hojaFotos(X, op)}</body></html>`;
  }

  /* ---------- Estilo moderno: panorama de la finca + una ficha por pante (resumen y fotos juntos) ---------- */
  const CSS2 = `@page mp{size:letter landscape;margin:9mm}@page mf{size:letter portrait;margin:10mm}
  *{box-sizing:border-box}body{margin:0;font:9px/1.35 "Segoe UI",Roboto,Arial,sans-serif;color:#231b22;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .hoja{break-after:page}.hoja:last-child{break-after:auto}.h-p{page:mp}.h-f{page:mf}
  .band{display:flex;align-items:center;gap:14px;background:#4b1d47;color:#fff;border-radius:10px;padding:9px 14px}.band img{height:34px;background:#fff;border-radius:6px;padding:3px 6px}
  .band h1{margin:0;font-size:17px;letter-spacing:.2px}.band p{margin:1px 0 0;opacity:.85;font-size:9.5px}.band .no{margin-left:auto;text-align:center;background:#fff;color:#4b1d47;border-radius:8px;padding:3px 12px}.band .no b{display:block;font-size:22px;line-height:1}.band .no small{font-size:8px;font-weight:700;letter-spacing:.5px}
  .kpis{display:flex;gap:8px;margin:8px 0}.kpi{flex:1;border:1px solid #e4dbe3;border-radius:8px;padding:6px 10px}.kpi b{display:block;font-size:17px;color:#4b1d47}.kpi span{color:#6b6069}
  table{border-collapse:collapse;width:100%}
  .mx th{font-size:9.5px;color:#4b1d47;padding:3px 2px;border-bottom:2px solid #4b1d47}.mx th small{display:block;font-weight:400;color:#6b6069;font-size:7px}
  .mx td{border-bottom:1px solid #eee5ec;padding:1.5px 2px;text-align:center;height:14.6px;font-size:8px}.mx td.n{text-align:left;white-space:nowrap}.mx td.n small{color:#8a7f88;margin-left:3px}
  .mx tr.g td{background:#f6f1f5;font-weight:700;color:#4b1d47;text-align:left;font-size:8px;border-bottom:1px solid #d9cdd7}
  .c{display:inline-block;min-width:34px;border-radius:4px;padding:1px 3px}.c0{color:#c5bbc3}.c1{background:#fff3b0}.c2{background:#ffd36e}.c3{background:#ff9f68}.c4{background:#ef5b5b;color:#fff}
  .t1{background:#b7e3a1}.t2{background:#fff3b0}.t3{background:#ffb35c}.t4{background:#ef5b5b;color:#fff}.nd{color:#b3a8b1;font-style:italic;font-size:7px}
  .ley{display:flex;gap:12px;align-items:center;margin-top:6px;color:#6b6069;font-size:8px;flex-wrap:wrap}.ley i{display:inline-block;width:14px;height:9px;border-radius:2px;vertical-align:middle;margin-right:3px}
  .ficha{break-inside:avoid;border:1px solid #e4dbe3;border-radius:10px;margin:0 0 9px;overflow:hidden}
  .fh{display:flex;align-items:baseline;gap:14px;background:#f6f1f5;padding:6px 12px;border-bottom:1px solid #e4dbe3}.fh h2{margin:0;font-size:16px;color:#4b1d47}.fh span{color:#6b6069}.fh span b{color:#231b22}
  .fb{display:grid;grid-template-columns:1.25fr 1fr;gap:12px;padding:8px 12px}
  .fb h3{margin:0 0 4px;font-size:8.5px;text-transform:uppercase;letter-spacing:.6px;color:#8a7f88}
  .bar{display:grid;grid-template-columns:42% 1fr 52px;align-items:center;gap:6px;margin:2px 0}.bar .tr{height:8px;background:#f1ebf0;border-radius:4px;overflow:hidden}.bar .tr i{display:block;height:100%;border-radius:4px}.bar b{text-align:right}.bar small{color:#8a7f88;font-weight:400}
  .tps{display:flex;gap:6px;align-items:center;margin-top:6px}.tps .tv{border-radius:6px;padding:3px 8px;font-weight:700;font-size:11px}
  .ap{margin:0 0 3px}.tg{display:inline-block;min-width:62px;border-radius:10px;padding:1px 7px;margin-right:5px;font-size:7.5px;font-weight:700;color:#fff;background:#7a5a77}
  .tg.Fungicida{background:#3a7d44}.tg.Insecticida{background:#b5452c}.tg.Foliar{background:#2f6f9f}.tg.Fertilizantes{background:#8a6d1f}.tg.Estimulantes{background:#7b3f8f}
  .ob{margin-top:6px;background:#fbf8e8;border-left:3px solid #d8b72b;padding:4px 7px;border-radius:4px}
  .fts{display:grid;grid-template-columns:repeat(auto-fill,minmax(31mm,1fr));gap:2.5mm;padding:0 12px 9px}.fts figure{margin:0}.fts img{width:100%;height:40mm;object-fit:cover;border-radius:6px;display:block;background:#eee}.fts figcaption{font-size:7px;color:#6b6069;margin-top:1px;line-height:1.15}
  .pie{color:#8a7f88;font-size:7.5px;margin-top:4px}
  .barra{position:fixed;top:0;left:0;right:0;background:#4b1d47;color:#fff;padding:10px 14px;display:flex;gap:12px;align-items:center;font:600 14px Arial,sans-serif;z-index:9}.barra button{font:inherit;padding:8px 14px;border-radius:8px;border:0;background:#fff;color:#4b1d47;cursor:pointer}
  @media screen{body{background:#888;padding:60px 0 20px}.hoja{background:#fff;margin:0 auto 16px;padding:9mm;box-shadow:0 2px 8px #0005}.h-p{width:279mm}.h-f{width:216mm}}@media print{.barra{display:none}}`;
  const cInc = v => v >= 75 ? 'c4' : v >= 50 ? 'c3' : v >= 25 ? 'c2' : v > 0 ? 'c1' : 'c0';
  const cTr = v => v > 10 ? 't4' : v >= 3 ? 't3' : v >= 1 ? 't2' : 't1';
  const COLB = { c1: '#f2d64b', c2: '#f5b631', c3: '#f07c3e', c4: '#e04848' };
  const band = (X, op, t) => `<div class="band"><img src="${op.logo}" alt="Berry Natural"><div><h1>${t}</h1><p>Finca El Porvenir, Barberena · Mora Tupi · del ${fM(X.w)} al ${fM(mas(X.w, 5))} ${mas(X.w, 5).slice(0, 4)} · ${esc(X.quien)}${X.tx != null ? ` · temperatura promedio ${X.tn.toFixed(1)}–${X.tx.toFixed(1)} °C` : ''}</p></div><div class="no"><small>SEMANA</small><b>${X.no}</b></div></div>`;
  function panorama(X, op) {
    const ps = X.orden; const ms = ps.map(p => X.porP[p]);
    const tds = ms.map(m => m ? tripsDe(X, m) : null);
    const conM = ms.filter(Boolean);
    const nApl = new Set(X.apl.map(a => a.pante)).size;
    const tmax = tds.reduce((a, t, i) => t && (!a || t.pg > a.v) ? { v: t.pg, p: ps[i] } : a, null);
    const peor = []; conM.forEach(m => COD.forEach((k, i) => { const v = pc(cont(X, m, k), m.n); if (v) peor.push({ v, n: NOMBRE[i], p: m.pante }); })); peor.sort((a, b) => b.v - a.v);
    const fila = i => `<tr><td class="n">${esc(NOMBRE[i])}${TIPO[i] ? `<small>${esc(TIPO[i])}</small>` : ''}</td>${ms.map(m => { if (!m) return '<td></td>'; const c = cont(X, m, COD[i]); const v = pc(c, m.n); return `<td><span class="c ${cInc(v)}">${v ? v + '%' : '0'}</span></td>`; }).join('')}</tr>`;
    return `<section class="hoja h-p">${band(X, op, 'Control de MIP · Panorama de la finca')}
      <div class="kpis"><div class="kpi"><b>${conM.length} de ${ps.length}</b><span>pantes monitoreados</span></div><div class="kpi"><b>${nApl}</b><span>pantes con aplicaciones</span></div>
      <div class="kpi"><b>${tmax ? n2(tmax.v) : '—'}</b><span>trips por flor más alto${tmax ? ' (pante ' + esc(tmax.p) + ')' : ''}</span></div><div class="kpi"><b>${peor[0] ? peor[0].v + '%' : '—'}</b><span>${peor[0] ? esc(peor[0].n) + ' en ' + esc(peor[0].p) : 'sin incidencias'}</span></div></div>
      <table class="mx"><colgroup><col style="width:17%">${ps.map(() => '<col>').join('')}</colgroup>
      <tr><th style="text-align:left">Plaga o enfermedad</th>${ps.map((p, i) => `<th>${esc(p)}<small>${ms[i] ? f4(ms[i].fecha).slice(0, 5) + ' · ' + ms[i].n + ' pl.' : 'sin monitoreo'}</small></th>`).join('')}</tr>
      <tr class="g"><td colspan="${ps.length + 1}">Enfermedades</td></tr>${COD.slice(0, 14).map((_, i) => fila(i)).join('')}
      <tr class="g"><td colspan="${ps.length + 1}">Plagas</td></tr>${COD.slice(14).map((_, i) => fila(i + 14)).join('')}
      <tr class="g"><td colspan="${ps.length + 1}">Trips en flor (promedio de 5 plantas, 3 flores por planta)</td></tr>
      <tr><td class="n">Trips por flor</td>${tds.map((t, i) => `<td>${t ? `<span class="c ${cTr(t.pg)}">${n2(t.pg)}</span>` : ms[i] ? '<span class="nd">no aplica</span>' : ''}</td>`).join('')}</tr></table>
      <div class="ley"><span>Incidencia:</span><span><i class="c1"></i>1–24 %</span><span><i class="c2"></i>25–49 %</span><span><i class="c3"></i>50–74 %</span><span><i class="c4"></i>75 % o más</span>
      <span style="margin-left:10px">Trips por flor:</span><span><i class="t1"></i>0 ideal</span><span><i class="t2"></i>1–2 precaución</span><span><i class="t3"></i>3–10 alerta</span><span><i class="t4"></i>más de 10 infestación</span></div>
      <p class="pie">Código MIP-BN · Versión 1 · Vigencia 1 año. Planta enferma: 4 hojas / 2 tallos / 2 frutos / 2 flores dañadas por planta. Insectos por planta (excepto trips): 3 por hoja o flor.</p></section>`;
  }
  function ficha(X, p, op) {
    const m = X.porP[p]; const inf = X.info[p] || {}; const t = tripsDe(X, m);
    const inc = COD.map((k, i) => ({ n: NOMBRE[i], c: cont(X, m, k) })).filter(x => x.c > 0).map(x => ({ ...x, v: pc(x.c, m.n) })).sort((a, b) => b.v - a.v);
    const ap = X.apl.filter(a => a.pante === p).sort((a, b) => a.fecha.localeCompare(b.fecha));
    const porT = {}; ap.forEach(a => { const tt = tipoRes(a.tipo); (porT[tt] ??= []).push(a.producto + (a.dosis ? ' (' + a.dosis + ')' : '')); });
    const obs = [m.obs, ...ap.map(a => a.obs)].map(s => String(s || '').trim()).filter(Boolean).filter((s, i, a) => a.indexOf(s) === i);
    const fs = X.fotos.filter(f => f.pante === p).sort((a, b) => (a.fecha + a.id).localeCompare(b.fecha + b.id));
    return `<div class="ficha"><div class="fh"><h2>Pante ${esc(p)}</h2><span>Etapa <b>${esc(m.etapa)}</b></span><span>Monitoreo <b>${f4(m.fecha)}</b></span><span>Semana del pante <b>${m.semP != null ? m.semP : '—'}</b></span>${inf.ext ? `<span>Extensión <b>${Number(inf.ext).toFixed(2)} mz</b></span>` : ''}<span>${m.n} plantas</span></div>
      <div class="fb"><div><h3>Incidencias</h3>${inc.length ? inc.map(x => `<div class="bar"><span>${esc(x.n)}</span><span class="tr"><i style="width:${x.v}%;background:${COLB[cInc(x.v)]}"></i></span><b>${x.v}% <small>${x.c}/${m.n}</small></b></div>`).join('') : '<span class="nd">Sin incidencias</span>'}
        <div class="tps"><h3 style="margin:0">Trips por flor</h3>${t ? `<span class="tv ${cTr(t.pg)}">${n2(t.pg)}</span><span style="color:#8a7f88">plantas: ${t.pp.map(v => v == null ? '—' : n2(v)).join(' · ')}</span>` : '<span class="nd">no aplica en esta etapa</span>'}</div></div>
        <div><h3>Aplicaciones de la semana</h3>${Object.keys(porT).length ? Object.keys(porT).map(k => `<p class="ap"><span class="tg ${esc(k)}">${esc(k)}</span>${esc(porT[k].join(' - '))}</p>`).join('') : '<span class="nd">Sin aplicaciones registradas</span>'}
        ${obs.length ? `<div class="ob">${obs.map(esc).join('<br>')}</div>` : ''}</div></div>
      ${fs.length ? `<div class="fts">${fs.map(f => `<figure><img src="${esc(op.fotoSrc(f))}" ${op.fotoAttr ? op.fotoAttr(f) : ''} alt=""><figcaption>${f.desc ? esc(f.desc) : '&nbsp;'}</figcaption></figure>`).join('')}</div>` : ''}</div>`;
  }
  function htmlModerno(D, w, op) {
    const X = datos(D, w);
    const ps = X.orden.filter(p => X.porP[p]);
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Control de MIP - Semana ${String(X.no).padStart(2, '0')}</title><style>${CSS2}</style></head><body>
      ${op.barra ? `<div class="barra"><span id="est">${op.barra}</span><button onclick="print()">Guardar como PDF</button></div>` : ''}
      ${panorama(X, op)}<section class="hoja h-f"><table style="width:100%"><thead><tr><td style="padding-bottom:8px">${band(X, op, 'Control de MIP · Detalle por pante')}</td></tr></thead><tbody><tr><td>${ps.map(p => ficha(X, p, op)).join('')}</td></tr></tbody></table></section></body></html>`;
  }

  /* ---------- Estilo sencillo: para gerencia, con semáforo, mapa y decisiones ---------- */
  const SIMPLE = ['bacteria que forma bultos en la base de la planta', 'manchas anaranjadas en tallos y hojas', 'hongo que mancha tallos y frutos',
    'hongo de la raíz que marchita la planta', 'hongo que deja polvo anaranjado en las hojas', 'moho gris que pudre flores y frutos',
    'hongo que mancha y seca las hojas', 'hongo que seca y endurece la fruta', 'hongo que daña la flor', 'fruta con manchas cafés',
    'granos blancos en la fruta', 'fruta con pelos: baja su calidad', 'fruta que no madura parejo', 'fruta deforme: no sale como primera',
    'ácaro diminuto que chupa y seca las hojas', 'ácaro que deforma las hojas nuevas', 'insecto pequeño que raspa las hojas',
    'insecto que chupa la savia', 'mosca que pudre la fruta madura', 'larva que come hojas y frutos', 'insecto que chupa la savia',
    'insecto que pica la fruta', 'insecto que come hojas y flores', 'larva que perfora la base de la planta', 'larva que perfora los tallos',
    'larva del suelo que come raíces'];
  const NCORTO = ['Agalla de la corona', 'Alga anaranjada', 'Antracnosis', 'Fusarium', 'Roya', 'Botrytis', 'Mildiu en hojas', 'Mildiu en frutos',
    'Tizón del estambre', 'Hongo café en fruta', 'Celda blanca', 'Fruta barbuda', 'Fruta bicolor', 'Fruta malformada', 'Araña de dos puntos',
    'Ácaro blanco', 'Trips en hojas', 'Pulgón', 'Mosca del vinagre', 'Gusano', 'Mosca blanca', 'Chinche', 'Escarabajo', 'Barrenador de la corona',
    'Barrenador de tallo', 'Gallinaciega'];
  const NIV = ['Bien', 'Atención', 'Actuar'], NIVC = ['#2e9e5b', '#f0a020', '#d93b3b'];
  const nivInc = v => v >= 50 ? 2 : v >= 25 ? 1 : 0;
  const nivTr = v => v > 10 ? 2 : v >= 3 ? 1 : 0;
  function estado(X, D, p) {
    const m = X.porP[p]; if (!m) return null;
    const prev = D.mons.filter(x => x.pante === p && x.fecha < X.w).sort((a, b) => a.fecha.localeCompare(b.fecha)).pop();
    const pv = prev && prev.fecha >= mas(X.w, -14) ? prev : null;
    const items = [];
    COD.forEach((k, i) => { const c = cont(X, m, k); if (!c) return; const v = pc(c, m.n);
      const vp = pv ? pc(((X.inc[pv.id] || {})[k] > 0 ? X.inc[pv.id][k] : 0), pv.n) : null;
      items.push({ n: NCORTO[i], d: SIMPLE[i], v, c, vp, niv: nivInc(v), diez: Math.round(v / 10) }); });
    const t = tripsDe(X, m);
    if (t) { const tp = pv ? tripsDe(X, pv) : null; items.push({ n: 'Trips en flor', d: 'insecto en las flores: afecta que la fruta cuaje', v: t.pg, trips: 1, vp: tp ? tp.pg : null, niv: nivTr(t.pg) }); }
    items.sort((a, b) => b.niv - a.niv || (b.trips ? b.v * 5 : b.v) - (a.trips ? a.v * 5 : a.v));
    const niv = items.reduce((a, x) => Math.max(a, x.niv), 0);
    const ap = X.apl.filter(a => a.pante === p);
    const tipos = [...new Set(ap.map(a => tipoRes(a.tipo).toLowerCase()))];
    const top = items.filter(x => x.niv === niv && niv > 0).slice(0, 2).map(x => x.n.toLowerCase());
    let dec;
    if (niv === 2 && !ap.length) dec = { t: 'Decidir tratamiento', d: `${cap(top.join(' y '))} en nivel alto y no hay aplicación registrada esta semana.`, k: 2 };
    else if (niv === 2) dec = { t: 'Confirmar que el tratamiento funcione', d: `Ya se aplicó ${lista(tipos)}. Revisar en el próximo monitoreo si ${top.join(' y ')} baja${top.length > 1 ? 'n' : ''}.`, k: 1 };
    else if (niv === 1) dec = { t: 'Vigilar', d: `${cap(top.join(' y '))} en nivel medio.${ap.length ? ' Ya se aplicó ' + lista(tipos) + '.' : ''}`, k: 1 };
    else dec = { t: 'Sin acciones', d: 'Todo en nivel bajo. Seguir con el monitoreo semanal.', k: 0 };
    return { m, pv, items, niv, ap, tipos, dec };
  }
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const lista = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
  const flecha = x => { if (x.vp == null) return '<span class="tn">sin dato anterior</span>'; const d = x.v - x.vp; const u = x.trips ? 1 : 5;
    if (d >= u) return `<span class="tn up">▲ subió (antes ${x.trips ? n2(x.vp) : x.vp + '%'})</span>`; if (d <= -u) return `<span class="tn dn">▼ bajó (antes ${x.trips ? n2(x.vp) : x.vp + '%'})</span>`; return '<span class="tn">= igual que la semana anterior</span>'; };
  const puntos = n => `<span class="dots">${Array.from({ length: 10 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  function mapa(X, E) {
    const G = window.GEO || {}; const ks = X.orden.filter(p => G[p]); if (!ks.length) return '';
    const pts = ks.flatMap(p => G[p].flatMap(a => a.r)); const la = pts.map(x => x[0]), lo = pts.map(x => x[1]);
    const la0 = Math.min(...la), la1 = Math.max(...la), lo0 = Math.min(...lo), lo1 = Math.max(...lo); const kx = Math.cos(la0 * Math.PI / 180);
    const W = 520, sc = W / ((lo1 - lo0) * kx), H = (la1 - la0) * sc; const P = ([a, b]) => [((b - lo0) * kx * sc).toFixed(1), ((la1 - a) * sc).toFixed(1)];
    const shapes = ks.map(p => { const e = E[p]; const c = e ? NIVC[e.niv] : '#b9b3b8';
      const big = G[p].reduce((a, x) => x.r.length > a.r.length ? x : a); const cx = big.r.reduce((s, q) => s + q[0], 0) / big.r.length, cy = big.r.reduce((s, q) => s + q[1], 0) / big.r.length; const [x, y] = P([cx, cy]);
      return G[p].map(a => `<polygon points="${a.r.map(P).map(q => q.join(',')).join(' ')}" fill="${c}" stroke="#fff" stroke-width="1.5"/>`).join('') + `<text x="${x}" y="${y}">${esc(p)}</text>`; }).join('');
    return `<svg class="map" viewBox="-6 -6 ${W + 12} ${(H + 12).toFixed(0)}">${shapes}</svg>`;
  }
  const CSS3 = `@page s{size:letter portrait;margin:10mm}*{box-sizing:border-box}body{margin:0;font:10px/1.4 "Segoe UI",Roboto,Arial,sans-serif;color:#222;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .hoja{page:s;break-after:page}.hoja:last-child{break-after:auto}
  .hd{display:flex;align-items:center;gap:14px;border-bottom:3px solid #4b1d47;padding-bottom:8px}.hd img{height:40px}.hd h1{margin:0;font-size:19px;color:#4b1d47}.hd p{margin:0;color:#666}.hd .sm{margin-left:auto;text-align:right;color:#4b1d47;font-weight:700;font-size:12px}
  .tit{font-size:15px;margin:12px 0 6px;font-weight:700}.tit small{font-weight:400;color:#777;font-size:10px}
  .lead{font-size:13px;margin:10px 0}
  .tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.tile{border-radius:10px;padding:8px 10px;color:#fff}.tile b{font-size:26px;display:block;line-height:1.05}.tile span{font-size:10.5px;font-weight:600}.tile small{display:block;opacity:.9;font-size:8.5px}
  .two{display:grid;grid-template-columns:1.05fr 1fr;gap:12px;align-items:start}
  .map{width:100%;height:auto;max-height:95mm}.map text{font:700 11px Arial;fill:#fff;text-anchor:middle;dominant-baseline:middle;paint-order:stroke;stroke:#0006;stroke-width:2px}
  .dec{border-radius:8px;padding:6px 9px;margin:0 0 5px;border-left:6px solid}.dec b{display:block;font-size:11px}.dec span{color:#444}
  .k2{border-color:#d93b3b;background:#fdecec}.k1{border-color:#f0a020;background:#fff5e0}.k0{border-color:#2e9e5b;background:#e8f6ee}.k9{border-color:#b9b3b8;background:#f3f1f3}
  .prob{display:grid;grid-template-columns:1fr auto;gap:2px 8px;border-bottom:1px solid #eee;padding:4px 0}.prob small{color:#777;grid-column:1/-1}
  .card{break-inside:avoid;border:1px solid #ddd;border-radius:12px;margin:0 0 9px;display:grid;grid-template-columns:15mm 1fr 42mm;overflow:hidden}
  .sem{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:9px;color:#fff;font-weight:700;font-size:9px;text-align:center}.sem b{font-size:15px;display:block;margin-bottom:2px}
  .cb{padding:7px 10px}.cb h2{margin:0 0 1px;font-size:14px}.cb .meta{color:#777;font-size:8.5px;margin-bottom:5px}
  .it{display:grid;grid-template-columns:34% 1fr;gap:1px 8px;margin:0 0 4px;align-items:center}.it .nm b{display:block;font-size:10.5px}.it .nm small{color:#777;font-size:8px;line-height:1.1;display:block}
  .it .vl{font-size:9.5px}.it .vl strong{font-size:12px}
  .dots{display:inline-flex;gap:2px;vertical-align:middle;margin-right:6px}.dots i{width:7px;height:7px;border-radius:50%;background:#e4e0e3}.dots i.on{background:currentColor}
  .tn{font-size:8.5px;color:#777;margin-left:4px}.tn.up{color:#c0392b;font-weight:700}.tn.dn{color:#2e9e5b;font-weight:700}
  .cb .dec{margin-top:5px}.ph{padding:7px 7px 7px 0;display:flex;flex-direction:column;gap:4px}.ph img{width:100%;height:30mm;object-fit:cover;border-radius:7px;background:#eee}.ph small{font-size:7.5px;color:#777}
  .nota{color:#888;font-size:8px;margin-top:8px}
  .barra{position:fixed;top:0;left:0;right:0;background:#4b1d47;color:#fff;padding:10px 14px;display:flex;gap:12px;align-items:center;font:600 14px Arial,sans-serif;z-index:9}.barra button{font:inherit;padding:8px 14px;border-radius:8px;border:0;background:#fff;color:#4b1d47;cursor:pointer}
  @media screen{body{background:#888;padding:60px 0 20px}.hoja{background:#fff;margin:0 auto 16px;padding:10mm;width:216mm;box-shadow:0 2px 8px #0005}}@media print{.barra{display:none}}`;
  function htmlSimple(D, w, op) {
    const X = datos(D, w); const E = {}; X.orden.forEach(p => { E[p] = estado(X, D, p); });
    const mon = X.orden.filter(p => E[p]); const sin = X.orden.filter(p => !E[p]);
    const cnt = [0, 1, 2].map(n => mon.filter(p => E[p].niv === n).length);
    const hd = t => `<div class="hd"><img src="${op.logo}" alt="Berry Natural"><div><h1>${t}</h1><p>Finca El Porvenir · Mora Tupi · del ${fM(X.w)} al ${fM(mas(X.w, 5))} ${mas(X.w, 5).slice(0, 4)}</p></div><div class="sm">Semana ${X.no}</div></div>`;
    const decs = mon.map(p => ({ p, ...E[p].dec })).sort((a, b) => b.k - a.k || E[b.p].niv - E[a.p].niv);
    const agg = {}; mon.forEach(p => E[p].items.forEach(x => { const a = agg[x.n] ??= { n: x.n, d: x.d, ps: 0, s: 0, max: 0, trips: x.trips }; a.ps++; a.s += x.v; a.max = Math.max(a.max, x.v); }));
    const tops = Object.values(agg).sort((a, b) => b.ps - a.ps || b.s - a.s).slice(0, 4);
    const lead = `De ${mon.length} pantes revisados esta semana, <b style="color:${NIVC[2]}">${cnt[2]} necesita${cnt[2] === 1 ? '' : 'n'} acción</b>, <b style="color:#c47f00">${cnt[1]} en atención</b> y <b style="color:${NIVC[0]}">${cnt[0]} bien</b>.${sin.length ? ` ${sin.length} pante${sin.length === 1 ? '' : 's'} sin revisar.` : ''}`;
    const p1 = `<section class="hoja">${hd('Estado de la finca')}<p class="lead">${lead}</p>
      <div class="tiles"><div class="tile" style="background:${NIVC[2]}"><b>${cnt[2]}</b><span>Actuar</span><small>problema en nivel alto</small></div><div class="tile" style="background:${NIVC[1]}"><b>${cnt[1]}</b><span>Atención</span><small>nivel medio, vigilar</small></div>
      <div class="tile" style="background:${NIVC[0]}"><b>${cnt[0]}</b><span>Bien</span><small>todo en nivel bajo</small></div><div class="tile" style="background:#9a939a"><b>${sin.length}</b><span>Sin revisar</span><small>${sin.length ? esc(sin.join(' · ')) : 'se revisaron todos'}</small></div></div>
      <div class="two"><div><p class="tit">Mapa de la finca</p>${mapa(X, E)}</div>
      <div><p class="tit">Decisiones de esta semana</p>${decs.map(d => `<div class="dec k${d.k}"><b>Pante ${esc(d.p)}: ${esc(d.t)}</b><span>${esc(d.d)}</span></div>`).join('')}${sin.length ? `<div class="dec k9"><b>Programar monitoreo</b><span>Pantes ${esc(lista(sin))}: no se revisaron esta semana.</span></div>` : ''}</div></div>
      <p class="tit">Problemas más comunes en la finca</p>${tops.map(t => `<div class="prob"><span><b>${esc(t.n)}</b>: en ${t.ps} de ${mon.length} pantes</span><span>${t.trips ? 'hasta <b>' + n2(t.max) + '</b> trips por flor' : `hasta <b>${Math.round(t.max / 10)} de cada 10</b> plantas`}</span><small>${esc(cap(t.d))}</small></div>`).join('')}
      <p class="nota">Cómo se calcula el semáforo: <b>Actuar</b> si algún problema afecta a 5 o más de cada 10 plantas, o si hay más de 10 trips por flor. <b>Atención</b> si afecta a 2 o 3 de cada 10 plantas (25 a 49 %), o de 3 a 10 trips por flor. ${X.tx != null ? `Temperatura promedio de la semana: ${X.tn.toFixed(1)} a ${X.tx.toFixed(1)} °C.` : ''}</p></section>`;
    const card = p => { const e = E[p]; const m = e.m; const fs = X.fotos.filter(f => f.pante === p).slice(0, 2);
      const its = e.items.slice(0, 4); const resto = e.items.length - its.length;
      return `<div class="card"><div class="sem" style="background:${NIVC[e.niv]}"><b>●</b>${NIV[e.niv]}</div><div class="cb"><h2>Pante ${esc(p)}</h2><div class="meta">${esc(m.etapa)} · revisado el ${f4(m.fecha)} · ${m.n} plantas${X.info[p] && X.info[p].ext ? ' · ' + Number(X.info[p].ext).toFixed(2) + ' mz' : ''}</div>
        ${its.length ? its.map(x => `<div class="it"><div class="nm"><b>${esc(x.n)}</b><small>${esc(x.d)}</small></div><div class="vl" style="color:${NIVC[x.niv]}">${x.trips ? `<strong>${n2(x.v)}</strong> <span style="color:#222">trips por flor</span>` : `${puntos(x.diez)}<strong>${x.diez || '<1'} de cada 10</strong> <span style="color:#222">plantas</span>`}${flecha(x)}</div></div>`).join('') : '<p>Sin problemas encontrados.</p>'}
        ${resto > 0 ? `<div class="meta">Y ${resto} problema${resto === 1 ? '' : 's'} más en nivel bajo.</div>` : ''}
        <div class="meta" style="margin:4px 0 0;color:#222"><b>Tratamientos de la semana:</b> ${e.ap.length ? esc(e.ap.map(a => a.producto + ' (' + tipoRes(a.tipo).toLowerCase() + ')').join(', ')) : 'ninguno registrado'}</div>
        <div class="dec k${e.dec.k}"><b>${esc(e.dec.t)}</b><span>${esc(e.dec.d)}</span></div></div>
        <div class="ph">${fs.map(f => `<img src="${esc(op.fotoSrc(f))}" ${op.fotoAttr ? op.fotoAttr(f) : ''} alt=""><small>${esc(f.desc || '')}</small>`).join('')}</div></div>`; };
    const orden = mon.slice().sort((a, b) => E[b].niv - E[a].niv);
    const p2 = `<section class="hoja"><table style="width:100%;border-collapse:collapse"><thead><tr><td style="padding-bottom:8px">${hd('Detalle por pante')}</td></tr></thead><tbody><tr><td>${orden.map(card).join('')}
      <p class="nota">Ordenado de más urgente a menos urgente. Las flechas comparan con el monitoreo anterior del mismo pante.</p></td></tr></tbody></table></section>`;
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Estado de la finca - Semana ${String(X.no).padStart(2, '0')}</title><style>${CSS3}</style></head><body>
      ${op.barra ? `<div class="barra"><span id="est">${op.barra}</span><button onclick="print()">Guardar como PDF</button></div>` : ''}${p1}${p2}</body></html>`;
  }

  /* ---------- Estilo fiel: las 3 hojas del formato, mostrando muestra vs. plantas con incidencia ---------- */
  const CSS4 = `@page fl{size:letter landscape;margin:8mm}@page fv{size:letter portrait;margin:10mm 10mm 9mm}
  *{box-sizing:border-box}body{margin:0;font:8.5px/1.3 "Segoe UI",Roboto,Arial,sans-serif;color:#1f2a1f;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .hoja{break-after:page}.hoja:last-child{break-after:auto}.hl{page:fl}.hv{page:fv}table{border-collapse:collapse;width:100%}
  .ch{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:12px;border:1.5px solid #3d6b35;border-radius:8px;padding:5px 10px}.ch img{height:32px}.ch h1{margin:0;font-size:14px;text-align:center;letter-spacing:.3px}
  .ch .cod{font-size:7.5px;text-align:right;line-height:1.35;color:#555}.ch .cod b{color:#1f2a1f}
  .meta{display:grid;grid-template-columns:repeat(5,auto) 1fr 22mm;gap:0;margin:5px 0;border:1px solid #c9d8c4;border-radius:6px;overflow:hidden}
  .meta div{padding:3px 9px;border-right:1px solid #c9d8c4}.meta div small{display:block;color:#5d7a56;font-size:6.8px;text-transform:uppercase;letter-spacing:.4px;font-weight:700}.meta div b{font-size:9px}
  .meta .sn{border:0;background:#3d6b35;color:#fff;text-align:center;display:flex;flex-direction:column;justify-content:center}.meta .sn small{color:#d9ead3}.meta .sn b{font-size:17px;line-height:1}
  .ins{color:#3d6b35;font-size:7px;margin:0 0 4px}
  .mx th{background:#e6efe2;color:#2f5228;font-size:7px;padding:2px;border:1px solid #c9d8c4}.mx th.pn{font-size:11px;background:#3d6b35;color:#fff}.mx th.pn small{display:block;font-size:6.5px;font-weight:400;color:#d9ead3}
  .mx td{border:1px solid #e1e8de;padding:1px 3px;height:16.4px;font-size:7.6px}.mx td.n{font-size:7.4px;white-space:nowrap}.mx td.n small{color:#7f927b;margin-left:3px;font-size:6.2px}
  .mx tr.g td{background:#f3f7f1;font-weight:700;color:#2f5228;font-size:8px}
  .cel{display:grid;grid-template-columns:auto 1fr auto;gap:4px;align-items:center}.cel .f{font-variant-numeric:tabular-nums;color:#333}.cel .f.z{color:#b9c4b6}
  .mb{height:6px;background:#e9eee7;border-radius:3px;overflow:hidden}.mb i{display:block;height:100%}.cel .p{font-weight:700;min-width:26px;text-align:right}
  .lv1 i,.wf i.on.lv1{background:#e8c020}.lv2 i,.wf i.on.lv2{background:#f08a24}.lv3 i,.wf i.on.lv3{background:#d63c3c}
  .lv1 .p{color:#a88700}.lv2 .p{color:#c3650c}.lv3 .p{color:#c22d2d}.ze{color:#b9c4b6}
  .tw{display:grid;grid-template-columns:1fr 46mm;gap:8px;margin-top:5px}.tp th{background:#e6efe2;color:#2f5228;font-size:6.8px;border:1px solid #c9d8c4;padding:1px}.tp th.pn{background:#3d6b35;color:#fff;font-size:9px}
  .tp td{border:1px solid #e1e8de;text-align:center;height:11.5px;font-size:7px}.tp td.k{text-align:left;font-weight:700;color:#2f5228;font-size:6.8px;white-space:nowrap}.tp tr.av td{background:#f3f7f1}
  .mx tr.tq td{height:12.5px;padding:0 3px}.t5{display:grid;grid-template-columns:repeat(5,1fr);text-align:center;font-size:7.2px;font-variant-numeric:tabular-nums}.t5 span+span{border-left:1px solid #eef2ec}.t5.h{color:#2f5228;font-weight:700;font-size:6.6px}.mx tr.av td{background:#f3f7f1}.tg{font-weight:700;border-radius:4px}.t1{background:#b9e0a5}.t2{background:#fff09a}.t3{background:#ffc069}.t4{background:#f06060;color:#fff}
  .box{border:1px solid #c9d8c4;border-radius:6px;padding:4px 6px;font-size:6.9px;line-height:1.3}.box p{margin:0 0 3px}.box .sl{display:flex;gap:2px;margin:3px 0}.box .sl span{flex:1;text-align:center;padding:2px 0;border-radius:3px;font-weight:700}
  .leyb{display:flex;gap:10px;align-items:center;font-size:7px;color:#555;margin-top:3px}.leyb i{display:inline-block;width:18px;height:6px;border-radius:3px;vertical-align:middle;margin-right:3px}
  .pg{border:0}.pg>thead>tr>td,.pg>tbody>tr>td{padding:0}
  .bk{break-inside:avoid;border:1px solid #c9d8c4;border-radius:8px;margin:0 0 8px;overflow:hidden}
  .bh{display:grid;grid-template-columns:auto repeat(5,auto) 1fr;background:#e6efe2;border-bottom:1px solid #c9d8c4}.bh div{padding:4px 10px;border-right:1px solid #c9d8c4}.bh div small{display:block;color:#5d7a56;font-size:6.6px;text-transform:uppercase;font-weight:700;letter-spacing:.3px}.bh div b{font-size:9.5px}
  .bh .pn{background:#3d6b35;color:#fff;font-size:14px;font-weight:700;display:flex;align-items:center;min-width:20mm;justify-content:center}.bh .se{background:#fff2c2}
  .bb{display:grid;grid-template-columns:1.6fr 1fr;gap:0}.bb>div{padding:5px 8px}.bb>div+div{border-left:1px solid #e1e8de}
  .rs th{font-size:6.8px;color:#5d7a56;text-transform:uppercase;text-align:left;font-weight:700;padding:1px 3px;border-bottom:1px solid #c9d8c4}.rs th.r,.rs td.r{text-align:right}
  .rs td{padding:2px 3px;border-bottom:1px solid #eef2ec;font-size:8px;vertical-align:middle}.rs td.nm{font-weight:700;white-space:nowrap}
  .wf{display:flex;flex-wrap:wrap;gap:1px;width:52mm}.wf i{width:1.85mm;height:1.85mm;border-radius:1px;background:#dde5da}
  .ap{display:grid;grid-template-columns:22mm 1fr;border-bottom:1px solid #eef2ec;padding:2px 0;font-size:8px}.ap b{color:#2f5228}.ap span.v{color:#b9c4b6}
  .ob{margin-top:5px;background:#f6f9f4;border-radius:5px;padding:4px 6px;font-size:8px}.ob small{display:block;color:#5d7a56;font-weight:700;font-size:6.6px;text-transform:uppercase}
  .tot{font-size:8.5px;margin-top:2px}.tot b{background:#3d6b35;color:#fff;border-radius:4px;padding:1px 7px}
  .gf{break-inside:avoid;border:1px solid #c9d8c4;border-radius:8px;margin:0 0 7px;overflow:hidden}.gf .fs{display:flex;flex-wrap:wrap;justify-content:center;gap:2.5mm;padding:3mm}.gf img{display:block;border-radius:4px;object-fit:cover;max-width:calc(25% - 2.5mm);background:#eee}
  .gf .pe{display:grid;grid-template-columns:auto auto 1fr;background:#e6efe2;border-top:1px solid #c9d8c4;font-size:7.6px}.gf .pe div{padding:3px 9px;border-right:1px solid #c9d8c4}.gf .pe div:last-child{border:0}
  .barra{position:fixed;top:0;left:0;right:0;background:#3d6b35;color:#fff;padding:10px 14px;display:flex;gap:12px;align-items:center;font:600 14px Arial,sans-serif;z-index:9}.barra button{font:inherit;padding:8px 14px;border-radius:8px;border:0;background:#fff;color:#3d6b35;cursor:pointer}
  @media screen{body{background:#888;padding:60px 0 20px}.hoja{background:#fff;margin:0 auto 16px;padding:8mm;box-shadow:0 2px 8px #0005}.hl{width:279mm}.hv{width:216mm;padding:10mm}}@media print{.barra{display:none}}`;
  const lv = v => v >= 75 ? 3 : v >= 50 ? 2 : v > 0 ? 1 : 0;
  const tq = v => v > 10 ? 't4' : v >= 3 ? 't3' : v >= 1 ? 't2' : 't1';
  const chF = (op, t) => `<div class="ch"><img src="${op.logo}" alt="Berry Natural"><h1>${t}</h1><div class="cod">Código: <b>MIP-BN</b><br>Versión: <b>1</b> · Vigencia: <b>1 año</b></div></div>`;
  const metaF = (X, ext) => `<div class="meta"><div><small>Producto</small><b>Mora Tupi</b></div><div><small>Ubicación</small><b>Finca El Porvenir, Barberena</b></div><div><small>Semana</small><b>del ${fM(X.w)} al ${fM(mas(X.w, 5))} ${mas(X.w, 5).slice(0, 4)}</b></div>
    <div><small>Fecha</small><b>${f4(X.ultima)}</b></div><div><small>Realizado por</small><b>${esc(X.quien)}</b></div><div><small>${ext ? 'Temperatura promedio' : 'Supervisado'}</small><b>${ext ? (X.tx != null ? X.tn.toFixed(1) + ' – ' + X.tx.toFixed(1) + ' °C' : '—') : esc(X.sup) || '—'}</b></div><div class="sn"><small>No.</small><b>${X.no}</b></div></div>`;
  function regF(X, ps, op) {
    const cols = ps.map(p => ({ p, m: p ? X.porP[p] : null }));
    const fila = i => `<tr><td class="n">${esc(NOMBRE[i])}${TIPO[i] ? `<small>${esc(TIPO[i])}</small>` : ''}</td>${cols.map(({ m }) => {
      if (!m) return '<td></td>'; const c = cont(X, m, COD[i]); const v = pc(c, m.n); const l = lv(v);
      return `<td><div class="cel lv${l}"><span class="f${c ? '' : ' z'}">${c}/${m.n}</span><span class="mb"><i style="width:${v}%"></i></span><span class="p${c ? '' : ' ze'}">${v}%</span></div></td>`; }).join('')}</tr>`;
    const td = cols.map(({ m }) => m ? tripsDe(X, m) : null);
    return `<section class="hoja hl">${chF(op, 'MONITOREO DE PLAGAS - ENFERMEDADES')}${metaF(X, false)}
      <table class="mx" style="table-layout:fixed"><colgroup><col style="width:16%">${cols.map(() => `<col style="width:${(84 / cols.length).toFixed(2)}%">`).join('')}</colgroup>
      <tr><th style="text-align:left">Plaga o enfermedad</th>${cols.map(({ p, m }) => `<th class="pn">${esc(p || '')}<small>${m ? esc(m.etapa) + ' · ' + f4(m.fecha) : p ? 'sin monitoreo' : ''}</small></th>`).join('')}</tr>
      <tr class="g"><td colspan="${cols.length + 1}">Enfermedades</td></tr>${COD.slice(0, 14).map((_, i) => fila(i)).join('')}
      <tr class="g"><td colspan="${cols.length + 1}">Plagas</td></tr>${COD.slice(14).map((_, i) => fila(i + 14)).join('')}
      <tr><th style="text-align:left">Trips en flor<small style="display:block;font-weight:400">5 plantas, 3 flores por planta</small></th>${cols.map(({ p }) => `<th class="pn">${esc(p || '')}</th>`).join('')}</tr>
      <tr class="tq"><td class="n">Punto</td>${cols.map(() => `<td><div class="t5 h">${[1, 2, 3, 4, 5].map(i => `<span>P${i}</span>`).join('')}</div></td>`).join('')}</tr>
      ${['Arriba', 'Medio', 'Abajo'].map((e, j) => `<tr class="tq"><td class="n">${e}</td>${td.map(t => `<td><div class="t5">${[0, 1, 2, 3, 4].map(i => `<span>${t && t.t[i] ? t.t[i][j] : ''}</span>`).join('')}</div></td>`).join('')}</tr>`).join('')}
      <tr class="tq av"><td class="n"><b>Promedio planta</b></td>${td.map(t => `<td><div class="t5">${[0, 1, 2, 3, 4].map(i => `<span>${t && t.pp[i] != null ? n2(t.pp[i]) : ''}</span>`).join('')}</div></td>`).join('')}</tr>
      <tr class="tq av"><td class="n"><b>Promedio general</b></td>${td.map((t, i) => `<td style="text-align:center">${t ? `<span class="tg ${tq(t.pg)}">&nbsp;${n2(t.pg)}&nbsp;</span>` : cols[i].m ? '<span class="ze">no aplica</span>' : ''}</td>`).join('')}</tr></table>
      <div class="leyb"><span>Parte de la muestra con incidencia:</span><span><i style="background:#e8c020"></i>menos de 50 %</span><span><i style="background:#f08a24"></i>50 a 74 %</span><span><i style="background:#d63c3c"></i>75 % o más</span>
        <span style="margin-left:8px">Trips por flor:</span><span class="tg t1">&nbsp;Ideal 0&nbsp;</span><span class="tg t2">&nbsp;Precaución 1 a 2&nbsp;</span><span class="tg t3">&nbsp;Alerta 3 a 10&nbsp;</span><span class="tg t4">&nbsp;Infestación más de 10&nbsp;</span></div>
      <p class="ins" style="margin-top:3px"><b>Planta enferma:</b> 4 hojas / 2 tallos / 2 frutos / 2 flores dañadas por planta. <b>Insectos por planta</b> (excepto trips): 3 por hoja o flor. *Se debe realizar un control preventivo según la predicción de enfermedades por época y clima.</p></section>`;
  }
  function resF(X, op) {
    const ps = X.orden.filter(p => X.porP[p]);
    const tot = X.orden.reduce((a, p) => a + (Number((X.info[p] || {}).ext) || 0), 0);
    const bk = p => { const m = X.porP[p]; const inf = X.info[p] || {}; const t = tripsDe(X, m);
      const its = COD.map((k, i) => ({ n: NOMBRE[i], c: cont(X, m, k) })).filter(x => x.c > 0).map(x => ({ ...x, v: pc(x.c, m.n) }));
      const ap = X.apl.filter(a => a.pante === p); const porT = {}; ap.forEach(a => { const tt = tipoRes(a.tipo); (porT[tt] ??= []).push(a.producto + (a.dosis ? ' (' + a.dosis + ')' : '')); });
      const tipos = [...TIPOS_RES, ...Object.keys(porT).filter(k => !TIPOS_RES.includes(k))];
      const obs = [m.obs, ...ap.map(a => a.obs)].map(s => String(s || '').trim()).filter(Boolean).filter((s, i, a) => a.indexOf(s) === i);
      return `<div class="bk"><div class="bh"><div class="pn">${esc(p)}</div><div><small>Extensión</small><b>${inf.ext ? Number(inf.ext).toFixed(2) + ' mz' : '—'}</b></div><div class="se"><small>Semana</small><b>${m.semP != null ? m.semP : '—'}</b></div><div><small>Etapa</small><b>${esc(m.etapa)}</b></div><div><small>Fecha de monitoreo</small><b>${f4(m.fecha)}</b></div><div><small>Muestra</small><b>${m.n} plantas</b></div><div></div></div>
        <div class="bb"><div><table class="rs"><tr><th>Enfermedad o plaga</th><th class="r">Muestra</th><th class="r">Con incidencia</th><th>Muestra vs. incidencia (cada cuadro es una planta)</th><th class="r">%</th></tr>
          ${t ? `<tr><td class="nm">Trips por flor</td><td class="r">15 flores</td><td class="r">promedio</td><td><span class="tg ${tq(t.pg)}">&nbsp;${n2(t.pg)} trips por flor&nbsp;</span></td><td></td></tr>` : ''}
          ${its.length ? its.map(x => `<tr><td class="nm">${esc(x.n)}</td><td class="r">${m.n}</td><td class="r"><b>${x.c}</b></td><td><span class="wf">${Array.from({ length: m.n }, (_, i) => `<i class="${i < x.c ? 'on lv' + lv(x.v) : ''}"></i>`).join('')}</span></td><td class="r"><b class="lv${lv(x.v)}"><span class="p">${x.v}%</span></b></td></tr>`).join('') : '<tr><td colspan="5" class="ze">Sin incidencias en la muestra.</td></tr>'}</table></div>
        <div><table class="rs"><tr><th colspan="2">Aplicaciones realizadas</th></tr></table>${tipos.map(k => `<div class="ap"><b>${esc(k)}</b>${porT[k] ? esc(porT[k].join(' - ')) : '<span class="v">—</span>'}</div>`).join('')}
          ${obs.length ? `<div class="ob"><small>Observaciones</small>${obs.map(esc).join('<br>')}</div>` : ''}</div></div></div>`; };
    return `<section class="hoja hv"><table class="pg"><thead><tr><td>${chF(op, 'RESUMEN DE MONITOREO DE PLAGAS Y ENFERMEDADES')}${metaF(X, true)}</td></tr></thead><tbody><tr><td>${ps.map(bk).join('')}${tot ? `<p class="tot">Extensión total de la finca: <b>${n2(tot)} mz</b></p>` : ''}</td></tr></tbody></table></section>`;
  }
  function fotF(X, op) {
    const g = X.orden.map(p => ({ p, fs: X.fotos.filter(f => f.pante === p).sort((a, b) => (a.fecha + a.id).localeCompare(b.fecha + b.id)) })).filter(x => x.fs.length);
    if (!g.length) return '';
    const desc = fs => { const u = []; fs.forEach(f => { const d = String(f.desc || '').trim(); if (d && !u.some(x => x.toLowerCase() === d.toLowerCase())) u.push(d); }); return u.length ? u.map((d, i) => i ? d.toLowerCase() : cap(d)).join('; ') + '.' : ''; };
    return `<section class="hoja hv"><table class="pg"><thead><tr><td>${chF(op, 'EVIDENCIAS FOTOGRÁFICAS')}${metaF(X, true)}</td></tr></thead><tbody><tr><td>${g.map(({ p, fs }) => { const h = fs.length <= 4 ? 62 : fs.length <= 8 ? 54 : 42;
      return `<div class="gf"><div class="fs">${fs.map(f => `<img style="height:${h}mm" src="${esc(op.fotoSrc(f))}" ${op.fotoAttr ? op.fotoAttr(f) : ''} alt="">`).join('')}</div><div class="pe"><div><b>PANTE ${esc(p)}</b></div><div>Fecha de toma: <b>${[...new Set(fs.map(f => f4(f.fecha)))].join(', ')}</b></div><div>Descripción: <b>${esc(desc(fs))}</b></div></div></div>`; }).join('')}</td></tr></tbody></table></section>`;
  }
  function htmlFiel(D, w, op) {
    const X = datos(D, w); const ps = X.orden.slice(); while (ps.length % 6) ps.push(null);
    const re = []; for (let i = 0; i < ps.length; i += 6) re.push(regF(X, ps.slice(i, i + 6), op));
    return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Control de MIP - Semana ${String(X.no).padStart(2, '0')}</title><style>${CSS4}</style></head><body>
      ${op.barra ? `<div class="barra"><span id="est">${op.barra}</span><button onclick="print()">Guardar como PDF</button></div>` : ''}${re.join('')}${resF(X, op)}${fotF(X, op)}</body></html>`;
  }

  window.InformeMIP = { html, htmlModerno, htmlSimple, htmlFiel, datos, semFormato, NOMBRE, SIMPLE, NCORTO, COD, TIPO, TIPOS_RES, tipoRes, colInc, colTrips };
})();
