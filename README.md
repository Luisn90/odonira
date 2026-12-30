# Odonira

Esta versión conserva los nombres provisionales Denta y Moli en la interfaz.

Prototipo de consulta odontológica en español. Incluye un odontograma 3D de 32 piezas, selección de superficies, registro de hallazgos, notas, dictado y ayuda contextual de Moli.

## Inicio local

Con Python 3, ejecuta desde la raíz del proyecto

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Abre [la consulta local](http://127.0.0.1:8000/). El código fuente y todos los recursos estáticos están en `dist/`. Para alojarlo, sirve esa carpeta por HTTPS. No requiere compilación.

## Pruebas

Ejecuta `node verify.mjs` para verificar el encuadre de las 32 piezas y las regiones seleccionables del modelo.

## Datos y voz

Usa únicamente datos ficticios. La aplicación conserva los registros en el almacenamiento local del navegador. Este prototipo carece de autenticación clínica y de sincronización entre dispositivos.

El dictado requiere un navegador compatible y permiso de micrófono. El navegador puede enviar audio a su servicio de reconocimiento de voz. Con el dictado activo, prueba «Moli, ayuda» o «Moli, cerrar ayuda». Moli ofrece guías predefinidas sobre la interfaz.

## Recursos

Las fuentes Elms Sans se distribuyen con su [licencia SIL Open Font License](dist/OFL.txt).
