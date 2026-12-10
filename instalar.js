/* Ayuda para instalar la app o el tablero en el teléfono o la computadora.
   Cualquier elemento con data-instalar abre la instalación o, si el navegador
   no la ofrece, los pasos según el teléfono y el navegador. */
(function(){
  let aviso=null;
  const ua=navigator.userAgent;
  const ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const android=/Android/.test(ua);
  const dentroDeApp=/FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Line\/|Telegram|; wv\)|GSA\//.test(ua);
  const samsung=/SamsungBrowser/.test(ua);
  const iosOtro=ios&&/CriOS|FxiOS|EdgiOS/.test(ua);
  const firefox=/Firefox\//.test(ua)&&!android;
  const instalada=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;

  addEventListener('beforeinstallprompt',e=>{e.preventDefault();aviso=e;mostrar()});
  addEventListener('appinstalled',()=>{aviso=null;mostrar();cerrar()});
  function mostrar(){document.querySelectorAll('[data-instalar]').forEach(b=>{b.hidden=instalada()})}
  new MutationObserver(mostrar).observe(document.documentElement,{childList:true,subtree:true});

  const css=`.ins-fondo{position:fixed;inset:0;background:rgba(20,10,20,.55);z-index:9999;display:flex;align-items:flex-end;justify-content:center}
  .ins{background:#fff;color:#1d171c;width:100%;max-width:460px;border-radius:18px 18px 0 0;padding:20px 20px calc(20px + env(safe-area-inset-bottom));font:16px/1.45 Barlow,system-ui,sans-serif;box-shadow:0 -8px 30px rgba(0,0,0,.25);max-height:90vh;overflow:auto}
  @media(min-width:600px){.ins-fondo{align-items:center}.ins{border-radius:18px}}
  .ins h3{font:700 22px "Barlow Semi Condensed",system-ui,sans-serif;margin:0 0 4px;color:#4b1d47}
  .ins .sub{color:#6b6169;margin:0 0 14px;font-size:15px}
  .ins ol{margin:0 0 14px;padding:0;list-style:none;counter-reset:p}
  .ins li{counter-increment:p;display:flex;gap:12px;align-items:flex-start;padding:8px 0;border-top:1px solid #eee}
  .ins li:before{content:counter(p);flex:none;width:28px;height:28px;border-radius:50%;background:#4b1d47;color:#fff;display:grid;place-items:center;font-weight:700;font-size:14px}
  .ins b.k{background:#f1ecf0;border-radius:6px;padding:0 6px;white-space:nowrap}
  .ins .bt{display:flex;gap:8px;flex-wrap:wrap}
  .ins button,.ins a.bo{flex:1;min-height:48px;border-radius:12px;border:1px solid #ddd;background:#fff;font:600 16px Barlow,system-ui,sans-serif;color:#4b1d47;cursor:pointer;text-decoration:none;display:grid;place-items:center;padding:0 12px}
  .ins .pri{background:#4b1d47;border-color:#4b1d47;color:#fff}`;
  function cerrar(){const f=document.querySelector('.ins-fondo');if(f)f.remove()}
  const compartir='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/></svg>';
  function pasos(){
    const url=location.href.split('#')[0];
    if(dentroDeApp){
      if(android){const intent='intent://'+url.replace(/^https?:\/\//,'')+'#Intent;scheme=https;package=com.android.chrome;end';
        return {t:'Abra el enlace en Chrome',s:'Este enlace se abrió dentro de otra aplicación (por ejemplo WhatsApp), y ahí no se puede instalar.',
          l:['Toque <b>Abrir en Chrome</b>.','En Chrome toque <b>Instalar</b> otra vez.'],a:`<a class="bo pri" href="${intent}">Abrir en Chrome</a>`};}
      return {t:'Abra el enlace en Safari',s:'Este enlace se abrió dentro de otra aplicación (por ejemplo WhatsApp), y ahí no se puede instalar.',
        l:['Toque el menú <b class="k">···</b> o el ícono de brújula y elija <b>Abrir en Safari</b>.','Si no aparece, toque <b>Copiar enlace</b> y péguelo en Safari.','En Safari toque <b>Instalar</b> otra vez.'],a:''};
    }
    if(ios)return {t:'Agregar a la pantalla de inicio',s:iosOtro?'Si no aparece la opción, abra este enlace en Safari.':'En iPhone se instala desde Safari.',
      l:[`Toque <b class="k">${compartir} Compartir</b> en la barra de abajo (o arriba en iPad).`,'Deslice hacia abajo y toque <b>Agregar a inicio</b>.','Toque <b>Agregar</b>. El ícono aparece junto a las demás aplicaciones.'],a:''};
    if(samsung)return {t:'Agregar a la pantalla de inicio',s:'En Samsung Internet:',
      l:['Toque el menú <b class="k">≡</b> abajo a la derecha.','Toque <b>Agregar página a</b> y luego <b>Pantalla de inicio</b>.'],a:''};
    if(android)return {t:'Instalar en este teléfono',s:'En Chrome:',
      l:['Toque el menú <b class="k">⋮</b> arriba a la derecha.','Toque <b>Agregar a la pantalla principal</b> (o <b>Instalar aplicación</b>).','Si pregunta, elija <b>Instalar</b>. Si solo ofrece <b>Crear acceso directo</b>, también sirve.'],a:''};
    if(firefox)return {t:'Use Chrome o Edge',s:'Firefox en computadora no instala aplicaciones web.',
      l:['Abra este mismo enlace en Google Chrome o Microsoft Edge.','Toque <b>Instalar</b> otra vez.'],a:''};
    return {t:'Instalar en esta computadora',s:'En Chrome o Edge:',
      l:['Busque el ícono de instalar <b class="k">⊕</b> a la derecha de la barra de direcciones y haga clic.','Si no aparece: en Chrome, menú <b class="k">⋮</b> → <b>Transmitir, guardar y compartir</b> → <b>Instalar página como aplicación</b>. En Edge, menú <b class="k">···</b> → <b>Aplicaciones</b> → <b>Instalar este sitio como aplicación</b>.'],a:''};
  }
  function hoja(){
    cerrar();const p=pasos();
    if(!document.getElementById('ins-css')){const st=document.createElement('style');st.id='ins-css';st.textContent=css;document.head.appendChild(st)}
    const f=document.createElement('div');f.className='ins-fondo';
    f.innerHTML=`<div class="ins" role="dialog" aria-modal="true" aria-labelledby="ins-t"><h3 id="ins-t">${p.t}</h3><p class="sub">${p.s}</p><ol>${p.l.map(x=>`<li><span>${x}</span></li>`).join('')}</ol>
      <div class="bt">${p.a}<button type="button" data-ins="copiar">Copiar enlace</button><button type="button" data-ins="cerrar">Cerrar</button></div></div>`;
    f.addEventListener('click',async e=>{const b=e.target.closest('[data-ins]');if(e.target===f||(b&&b.dataset.ins==='cerrar'))return cerrar();
      if(b&&b.dataset.ins==='copiar'){const u=location.href.split('#')[0];try{await navigator.clipboard.writeText(u);b.textContent='Enlace copiado'}catch(_){prompt('Copie este enlace:',u)}}});
    document.body.appendChild(f);
  }
  document.addEventListener('click',async e=>{const b=e.target.closest('[data-instalar]');if(!b)return;e.preventDefault();
    if(aviso){aviso.prompt();const r=await aviso.userChoice.catch(()=>null);if(r&&r.outcome==='accepted')aviso=null;return}
    hoja()});
  window.MIP_INSTALADA=instalada;
})();
