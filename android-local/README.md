# Odonira Local 0.1

Prueba para Android 8 o posterior con WebView actualizado. Solo pacientes ficticios. El primer inicio copia el modelo incluido en el espacio de la app. Sin permiso de Internet. Borradores e historial en localStorage de WebView, separados del sitio y sin sincronización. Borrar datos o desinstalar elimina las consultas.

Desde Linux x86_64 con Java 21, Python 3, curl, unzip, zip y openssl, ejecutar `bash android-local/build.sh /ruta/privada/de/compilacion` fuera del árbol de fuentes para los artefactos. Usar un directorio nuevo. La primera compilación descarga dependencias y verifica checksums. Conservar test.p12 y pass en privado para actualizaciones. Firma de pruebas.

La actividad nativa sirve los recursos locales de dist. adapt.py prepara una copia de app.mjs con un puente a Vosk. El micrófono se suspende al salir. En pausa se mantiene para detectar la reactivación. El vocabulario es limitado y usa aproximaciones fonéticas para palabras ausentes. No sustituye una revisión visual. La voz libre no está validada.

Prueba en modo avión con pausas entre órdenes. Decir «pieza once caries mesial», «silencio Nira», «escucha Nira», «pieza treinta y seis fractura distal», «terminar consulta». Comprobar ambos registros en historial al volver a abrir. Verificar permisos, rotación, suspensión y micrófono en un equipo físico antes de distribuir.
