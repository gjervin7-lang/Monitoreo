# Instalación del servidor (Google Sheets + Drive)

Esto se hace **una sola vez** desde una computadora, con la cuenta de Google que será la dueña de los datos (el perfil principal). Toma unos 20 minutos.

Al terminar vas a tener:

- Una hoja de cálculo **Monitoreo MIP** con todos los monitoreos, trips, fotos y aplicaciones.
- Una carpeta **Monitoreo MIP - Fotos** en tu Google Drive, con una subcarpeta por semana.
- La app de campo enviando cada monitoreo al finalizarlo.
- El tablero para los visualizadores: https://gjervin7-lang.github.io/Monitoreo/tablero/

Los visualizadores **no necesitan cuenta de Google**: entran con el usuario y la contraseña que les asignes.

---

## 1. Crear la hoja de cálculo

1. Entrá a https://sheets.google.com con tu cuenta y creá una hoja en blanco.
2. Ponele de nombre **Monitoreo MIP**.

## 2. Pegar el código del servidor

1. En la hoja: menú **Extensiones → Apps Script**. Se abre el editor en otra pestaña.
2. Borrá todo lo que aparece en `Código.gs`.
3. Abrí este archivo, copiá **todo** su contenido y pegalo en el editor:
   https://raw.githubusercontent.com/gjervin7-lang/Monitoreo/main/apps-script/Codigo.gs
4. Arriba, cambiá el nombre del proyecto (dice “Proyecto sin título”) a **Monitoreo MIP**.
5. Guardá con el ícono del disquete (o `Ctrl + S`).

## 3. Preparar las hojas (y autorizar)

1. En la barra superior del editor, en la lista de funciones, elegí **configurar** y tocá **Ejecutar**.
2. Google pide permisos. Tocá **Revisar permisos** y elegí tu cuenta.
3. Va a aparecer “Google no verificó esta app”. Es normal: el código es tuyo y solo vos lo usás. Tocá **Configuración avanzada → Ir a Monitoreo MIP (no seguro) → Permitir**.
   Los permisos son para escribir en esta hoja y guardar las fotos en tu Drive.
4. Cuando diga “Ejecución completada”, volvé a la pestaña de la hoja. Vas a ver estas pestañas:

| Hoja | Para qué sirve | ¿La editás vos? |
|---|---|---|
| **Usuarios** | Quién puede entrar y con qué rol | Sí |
| **Pantes** | Lista de pantes, semana del pante, plantas, etapa | Sí |
| Monitoreos | Un renglón por monitoreo (lo llena la app) | No |
| Incidencia | Un renglón por plaga y monitoreo, con los 5 focos | No |
| Trips | Las 5 plantas × 3 flores de cada monitoreo | No |
| Fotos | Descripción y enlace a cada foto en Drive | Solo la descripción |
| Aplicaciones | Productos aplicados por pante | Podés corregir |

> No cambies el orden ni el nombre de las columnas: el servidor las lee por posición.

## 4. Usuarios y contraseñas

La hoja **Usuarios** ya trae 5 usuarios de ejemplo:

| Usuario | Rol | Puede |
|---|---|---|
| admin | admin | Todo: app, tablero, dibujar focos, borrar monitoreos |
| monitor | monitor | Enviar monitoreos, fotos y aplicaciones desde la app; ver el tablero |
| visor1, visor2, visor3 | visor | Solo ver el tablero |

Para cada usuario:

1. Cambiá el **Usuario** y el **Nombre** si querés (por ejemplo `gerencia`, `Ing. Pérez`). El usuario va sin espacios.
2. Escribí su contraseña en la columna **Nueva contraseña**.
3. Menú **Monitoreo MIP → Aplicar contraseñas nuevas** (si no ves el menú, recargá la página).
   La contraseña se guarda como un código que no se puede leer y la columna queda vacía.

Para agregar más visualizadores, agregá un renglón con rol `visor` y **Activo** en `Sí`.
Para quitarle el acceso a alguien, poné **Activo** en `No`: se le cierra la sesión de inmediato.
Para cambiar una contraseña, escribí la nueva y aplicala: las sesiones abiertas con la anterior se cierran.

## 5. Pantes y semana del pante

En la hoja **Pantes**:

- **Pante**: el nombre igual que en la fila 8 del formato MIP (`L,1,2`, `9,12`, `A`…).
- **Semana del pante** y **Fecha de esa semana**: escribí la semana que tiene el pante y una fecha de esa semana. La app la va sumando sola cada lunes. Cuando el pante reinicia el ciclo, actualizá los dos valores.
- **Plantas**: 50 o 35. La app lo propone al elegir el pante y el monitor lo puede cambiar.
- **Etapa actual**: opcional. Si coincide con una etapa de la app, se propone al crear el monitoreo.
- **Activo**: `No` lo oculta de la app sin borrar su historial.
- **Focos**: no lo llenes a mano. Se completa cuando dibujás los focos en el tablero (paso 8).

## 6. Publicar el servidor

1. En el editor de Apps Script: botón azul **Implementar → Nueva implementación**.
2. En “Seleccionar tipo” (el engranaje) elegí **Aplicación web**.
3. Completá:
   - **Descripción**: `Monitoreo MIP`
   - **Ejecutar como**: **Yo** (tu cuenta)
   - **Quién tiene acceso**: **Cualquier usuario** (en inglés, *Anyone*)
4. Tocá **Implementar** y copiá la **URL de la aplicación web**. Termina en `/exec`.

“Cualquier usuario” es necesario para que los visualizadores entren sin cuenta de Google. Igual nadie ve datos sin un usuario y contraseña de la hoja Usuarios.

## 7. Conectar la app y el tablero

Hay dos formas. Elegí una:

- **Recomendada**: mandame la URL `/exec` en el chat y la dejo configurada en `config.js`. Así nadie tiene que pegarla.
- **Por tu cuenta**: en GitHub abrí `config.js`, tocá el lápiz y poné la URL entre las comillas:
  `window.MIP_SERVIDOR = 'https://script.google.com/macros/s/…/exec';`
  Luego **Commit changes**.

También se puede pegar la URL a mano: en la app, en **Configuración → Servidor → Dirección del servidor**, y en el tablero, en la pantalla de ingreso.

## 8. Primer uso

**En cada celular de monitoreo**

1. Abrí la app (https://gjervin7-lang.github.io/Monitoreo/) y recargala una vez para que tome la versión nueva.
2. **Configuración → Servidor**: ingresá con el usuario y la contraseña.
3. Al crear un monitoreo, el pante se elige de la lista y la semana del pante sale sola.
4. Al tocar **Finalizar y enviar**, el monitoreo y sus fotos suben al servidor. Si no hay señal, quedan pendientes y se envían solos cuando vuelve la conexión. En la pantalla de inicio se ve qué falta enviar.
5. Las fumigaciones se registran en **Aplicaciones de productos**: fecha, tipo, producto, dosis y uno o varios pantes.

**En el tablero (computadora)**

1. Entrá a https://gjervin7-lang.github.io/Monitoreo/tablero/ con el usuario `admin`.
2. Abrí cada pante y tocá **Dibujar focos**. Tocá el mapa en el orden del recorrido: foco 1, 2, 3, 4 y 5. Podés arrastrarlos para ajustarlos. Luego **Guardar focos**.
   Hasta que un pante tenga sus 5 focos, el mapa muestra el pante pintado con el valor general.
3. Compartí el enlace del tablero con los visualizadores, cada uno con su usuario.

**Formato MIP**: en el tablero, **Excel MIP de la semana** genera el archivo con los pantes de todos los monitores. Se importa con la misma macro de siempre (**Importar desde la app**).

---

## 9. Clima y riesgo (opcional)

El servidor consulta el clima de la finca en [Open-Meteo](https://open-meteo.com), lo guarda en la hoja **Clima** y calcula un riesgo diario (bajo, medio o alto) de botrytis, ácaros y trips. El tablero muestra el pronóstico de 6 días y la lluvia semanal; la app de campo, un aviso con el clima de hoy.

1. Con el código nuevo pegado, recargá la hoja de cálculo y usá **Monitoreo MIP → Clima: activar actualización diaria**.
2. La primera vez Google pide autorizar **"Conectarse a un servicio externo"**: aceptalo (es la consulta a Open-Meteo).
3. Se crean las hojas **Clima** (un renglón por día, con los últimos 92 días) y **Ajustes clima** (ubicación y umbrales), y una actualización automática cada día a las 5 a. m.
4. Publicá una versión nueva del servidor (sección siguiente) para que el tablero y la app reciban el clima.

**Ajustes clima**: cada umbral tiene su explicación. Cambiá el valor en la columna **Valor** y el tablero lo usa en la siguiente carga, también para los días pasados. Los valores iniciales son de referencia: conviene ajustarlos comparando con lo que se ve en campo.

**Límites**: son datos de un modelo meteorológico para la zona, no de una estación en la finca. El servicio gratuito de Open-Meteo es para uso no comercial; para uso comercial tiene un plan de pago, y su clave se pone en **CLAVE_API**. Si Open-Meteo no responde (por ejemplo, porque se agotó el límite diario de consultas), el tablero sigue mostrando los últimos datos guardados y vuelve a intentar más tarde.

---

## Cuando haya una versión nueva del código del servidor

1. Pegá el código nuevo en el editor de Apps Script y guardá.
2. **Implementar → Administrar implementaciones → lápiz (editar)**.
3. En **Versión** elegí **Nueva versión** y tocá **Implementar**.

Así la URL `/exec` no cambia y no hay que reconfigurar nada. Si en cambio creás una “Nueva implementación”, la URL cambia.

## Preguntas frecuentes

**¿Las fotos son públicas?** Cada foto queda en tu Drive con permiso “cualquier persona con el enlace”. Así el tablero puede mostrarla sin cuenta de Google. El enlace es un código largo que solo reciben los usuarios que ingresan al tablero. Si tu cuenta no permite compartir por enlace, el tablero igual muestra las fotos, a través del servidor.

**¿Se llena el teléfono?** Las fotos se guardan reducidas. Cuando se envían, en el teléfono queda solo una copia pequeña. Si aun así aparece “sin espacio”, enviá los pendientes.

**¿Cuánto aguanta?** La cuenta gratuita de Google alcanza de sobra para 11 pantes por semana. La hoja Incidencia crece unos 15 000 renglones por año.

**¿Puedo editar datos en la hoja?** Sí, con cuidado. Si corregís un monitoreo en la app y lo volvés a enviar, sus renglones se reemplazan sin duplicarse. Para borrar un monitoreo completo, usá el botón **Eliminar** del tablero (usuario admin): borra sus renglones en todas las hojas y sus fotos.

**¿Qué pasa si el monitor no tiene usuario?** La app funciona igual que antes, sin enviar nada, y se puede exportar cada pante como ZIP.
