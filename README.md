# Monitoreo de plagas y enfermedades · Berry Natural S.A

Sistema de monitoreo MIP de la Finca El Porvenir (Mora Tupi):

| Parte | Dónde | Para quién |
|---|---|---|
| **App de campo** (PWA instalable) | https://gjervin7-lang.github.io/Monitoreo/ | Perfil principal y monitor invitado |
| **Tablero** | https://gjervin7-lang.github.io/Monitoreo/tablero/ | Visualizadores (usuario y contraseña, sin cuenta de Google) |
| **Servidor** | Google Sheets + Apps Script + Drive (`apps-script/Codigo.gs`) | Guarda monitoreos, fotos y aplicaciones |

Instalación del servidor paso a paso: **[INSTALACION.md](INSTALACION.md)**.

## App de campo

- Pantes desde la hoja Pantes del servidor, con la semana del pante calculada sola.
- 50 o 35 plantas en 5 focos fijos (10 o 7 plantas por foco), etapa seleccionable.
- Incidencia general por plaga (sin desglose fijo / variable / perimetral).
- Trips: 5 plantas (una por foco) × 3 flores; promedio por planta y promedio general en números enteros.
- Fotos con nombre del pante y descripción opcional; se reducen y, al enviarlas, quedan en Google Drive.
- Registro de aplicaciones (fumigaciones) en uno o varios pantes.
- Funciona sin señal: lo pendiente se envía solo cuando vuelve la conexión.
- Instalar en Android: Chrome → menú ⋮ → “Instalar aplicación”. En iPhone: Safari → Compartir → “Agregar a inicio”.

## Tablero

- Mapa satelital de la finca con cada pante coloreado por la plaga elegida.
- Por pante: mapa de calor a partir de los 5 focos, evolución semana a semana, plagas más sobresalientes, resumen, observaciones, fotos, aplicaciones de la semana e historial de aplicaciones.
- El administrador dibuja los focos de cada pante sobre el mapa.
- Excel de la semana para el formato MIP.
- Clima y riesgo: pronóstico de 6 días de Open-Meteo con riesgo de botrytis, ácaros y trips, aviso de lluvia antes de aplicar y lluvia semanal en la gráfica de cada pante (ver INSTALACION.md, sección 9).

## Pasar los monitoreos al formato MIP (Excel con macros)

1. En el tablero (o en la app, solo con los monitoreos de ese teléfono) descargue **Excel MIP de la semana**.
2. Una sola vez: en el formato MIP (`.xlsm`) presione `Alt + F11`, menú **Archivo → Importar archivo…**, elija `macro/modImportarApp.bas` y guarde.
3. Ejecute la macro **ImportarDesdeApp** y seleccione el Excel descargado.

## Desarrollo

`herramientas/simulador-servidor.js` ejecuta `Codigo.gs` en Node con imitaciones de los servicios de Google, para probar la app y el tablero sin desplegar:

```
TZ=America/Guatemala node herramientas/simulador-servidor.js 8787 estado.json
```

Leaflet 1.9.4 (licencia BSD-2) está incluido en `tablero/leaflet/`. Imagen satelital: Esri World Imagery.
