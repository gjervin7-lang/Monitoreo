# Monitoreo de plagas y enfermedades

Aplicación web instalable (PWA) para registrar el monitoreo de plagas y enfermedades por pante (formato BPA 18).
Funciona sin internet después de abrirla la primera vez y guarda los datos en el teléfono.

- Abrir: https://gjervin7-lang.github.io/Monitoreo/
- Instalar en Android: Chrome → menú ⋮ → "Instalar aplicación".
- Instalar en iPhone: Safari → Compartir → "Agregar a inicio".

## Pasar los monitoreos al formato MIP (Excel con macros)

1. En la app, sección **Formato MIP**, elija una fecha de la semana y toque **Excel de la semana para MIP**. Se genera un archivo con una hoja por pante.
2. Una sola vez: en el formato MIP (`.xlsm`) presione `Alt + F11`, menú **Archivo → Importar archivo…**, elija `macro/modImportarApp.bas` y guarde.
3. Ejecute la macro **ImportarDesdeApp** (Vista → Macros, o un botón asignado a ella) y seleccione el Excel exportado.

La macro busca cada pante por su nombre en la fila 8 y llena etapa, fecha, plantas revisadas y enfermas, trips en flor y observaciones.
