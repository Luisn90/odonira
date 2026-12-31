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

Ejecuta `node verify.mjs` para verificar el encuadre de las 32 piezas y las regiones seleccionables del modelo. Ejecuta `node verify-voice.mjs` para probar las órdenes en español y una sesión de reconocimiento simulada.

## Datos y voz

Usa únicamente datos ficticios. La aplicación conserva los registros en el almacenamiento local del navegador. Este prototipo carece de autenticación clínica y de sincronización entre dispositivos.

El dictado requiere un navegador compatible y permiso de micrófono. El navegador puede enviar audio a su servicio de reconocimiento de voz. La aplicación no almacena grabaciones. El micrófono se apaga al ocultar la pestaña, cambiar de paciente o abrir la revisión final.

Pulsa el micrófono una vez. Cuando veas «Escuchando», haz una pausa después de cada orden.

- «Muéstrame la pieza 24», «Aísla la pieza», «Gira a la derecha», «Acércate» y «Vista completa» controlan el modelo.
- «Anota caries oclusal» usa la pieza abierta. También puedes decir «Pieza 24, caries oclusal» desde la vista general.
- «Nota» seguida de texto crea una nota libre. Las órdenes desconocidas no se guardan.
- «Corrige a distal» modifica el último hallazgo dictado en la sesión. «Quita esto» solicita eliminar un registro del borrador. Ambos cambios requieren «Confirmar» en 15 segundos. «Cancelar» descarta la petición.
- «Ayuda» muestra ejemplos. «Apaga el micrófono» termina la escucha.

La interpretación se basa en comandos predefinidos. También se pueden probar desde el menú del paciente con «Escribir una orden». Revisa los borradores antes de cerrar la consulta.

## Recursos

Las fuentes Elms Sans se distribuyen con su [licencia SIL Open Font License](dist/OFL.txt).
