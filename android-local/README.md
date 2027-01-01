# Odonira Voz 0.2

Demostración offline para Android ARM64, API 26 o posterior y WebView actualizado. Solo pacientes ficticios. Instala en paralelo con la versión 0.1. El borrador y las visitas se guardan en localStorage privado de esta aplicación, sin sincronización ni migración. No hay permiso de Internet. Borrar datos o desinstalar elimina las visitas locales.

En primer plano Vosk detecta los turnos y resuelve órdenes de vocabulario limitado. Si detecta palabras desconocidas o baja confianza se intenta transcribir el audio con Whisper Tiny multilingüe Q5_1. La precisión depende del ruido, el dispositivo y la pronunciación. Las aproximaciones fonéticas pueden fallar. En pausa se mantiene el micrófono para reconocer «escucha Nira». Durante la respuesta de voz se ignora la entrada para evitar eco. Se necesita una voz española instalada sin conexión en Android.

Qwen2.5 0.5B Q3_K_M clasifica las preguntas y órdenes ambiguas en un conjunto limitado de intenciones. No es chat abierto. Las respuestas son plantillas y datos del borrador. El clasificador no autoriza cambios clínicos. El texto se procesa con las reglas de la aplicación y puede contener errores de transcripción. Revisar la ficha antes del cierre.

Para ampliar, descargar [Qwen2.5 1.5B Q4_K_M](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf) y elegir el archivo desde el menú del paciente en Ampliar Nira. Se verifica SHA-256 antes de instalar. Se vuelve al modelo pequeño si la inferencia tarda más de 5,5 segundos, hay pocos recursos al inicio o falla el modelo grande.

## Compilación

Linux x86_64 con Java 21, CMake 3.31, Ninja, Android NDK r27c, Python 3, curl, unzip, zip y openssl. Ejecutar `NDK=/ruta/absoluta/android-ndk-r27c bash android-local/prepare.sh /ruta/privada/nueva`. La compilación descarga dependencias y verifica los modelos. Conservar test.p12 y pass en privado. Firma de pruebas. No subir artefactos ni credenciales al repositorio.

Ejecutar `node android-local/test.mjs` para comprobar los turnos simulados. Validar en modo avión los permisos, eco, precisión de las piezas y superficies, consumo, pausa, reanudación, cambio de paciente y cierre antes de distribuir.
