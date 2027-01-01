# Odonira

Esta versión conserva los nombres provisionales Denta y Moli en la interfaz.

Prototipo de consulta odontológica en español. Incluye un odontograma 3D de 32 piezas, selección de superficies, registro de hallazgos, notas, dictado y ayuda contextual de Moli.

## Inicio local

Con Node.js 24 y Python 3, ejecuta desde la raíz del proyecto

```sh
npm ci
npm run build
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Abre [la consulta local](http://127.0.0.1:8000/). El código fuente y todos los recursos estáticos están en `dist/`. Para alojarlo, sirve esa carpeta por HTTPS. El paso de compilación genera el módulo web de ElevenLabs y comprueba su acceso a la API de micrófono.

## Pruebas

Ejecuta `node verify.mjs` para verificar el encuadre de las 32 piezas y las regiones seleccionables del modelo. Ejecuta `node verify-voice.mjs` para probar las órdenes en español y una sesión de reconocimiento simulada.

## Voz de Nira con ElevenLabs

El enlace de prueba `/voz/<agent_id>` vincula un navegador al agente de demostración. Desde la portada se reutiliza el identificador comprobado. No publiques credenciales. La verificación del identificador evita cambiar el agente desde un enlace ajeno, pero no protege el saldo de un agente público. El SDK transmite audio por WebSocket y cada sesión de prueba tiene un límite local de dos minutos. Usa solo datos ficticios. El dictado del navegador se usa en dispositivos sin vincular y para detectar la frase de reactivación durante la pausa.

La barra mide los paquetes de audio salientes, incluso cuando el agente no envía eventos de actividad de voz. Las transcripciones de órdenes reconocibles se aplican localmente y la herramienta `control_odonira` recibe el resultado de ese turno. El parámetro de la herramienta es `orden`, de tipo texto. Los hallazgos reconocidos se añaden directamente al borrador local. La respuesta del agente a ese registro queda silenciada para que puedas seguir dictando.

Prueba «Pieza 36, caries mesial y oclusal, restauración distal y pieza 11, fractura incisal». Para un mismo hallazgo en varias piezas, di «Caries oclusal en las piezas 36 y 37». También puedes decir «Pieza 36», «Mesial» y «Caries» en turnos separados. Si falta el número y no hay una pieza abierta, Nira lo pregunta. Puedes completar el último registro con «Y oclusal» o corregirlo con «No, era distal». Si alguna parte de una serie resulta ambigua, repite los hallazgos de esa serie. Los registros idénticos se omiten.

Di «Terminar consulta» para guardar la visita en el historial del paciente y detener el dictado. La herramienta del agente no tiene permiso para cerrar la consulta. También puedes revisar el resumen con el botón «Finalizar consulta». Si falla el guardado local, el borrador sigue abierto. La prueba `node test/dictation.mjs` comprueba el dictado múltiple y el cierre. La prueba `python test/hover.py` mide la posición de las etiquetas en Chromium al pasar el puntero.

Cada hallazgo se guarda por paciente, visita, pieza y conjunto de superficies. La lista conserva varios hallazgos, incluso si comparten una cara. La superficie muestra el color del hallazgo más reciente en esa cara y el número muestra el del último registro de la pieza. «Ausente» corresponde a la pieza completa. Ejecuta `node test/findings.mjs` para comprobar los tipos de registro y las caras disponibles en las 32 piezas.

Ejecuta `node test/eleven.mjs`, `node test/voice-stream.mjs` y `node test/handsfree.mjs`. Para la prueba completa instala Playwright para Python con Chromium y ejecuta `python test/voice-browser.py` con `ODONIRA_AGENT` definido en el entorno de pruebas. Usa el ID del agente de prueba, sin la ruta. El navegador recibe audio sintético y Playwright intercepta todas las conexiones de la prueba sin llamar al agente real.

## Datos y voz

Usa únicamente datos ficticios. La aplicación conserva los registros en el almacenamiento local del navegador. Este prototipo carece de autenticación clínica y de sincronización entre dispositivos.

El dictado requiere un navegador compatible y permiso de micrófono. El navegador puede enviar audio a su servicio de reconocimiento de voz. La aplicación no almacena grabaciones. El micrófono se suspende al ocultar la pestaña o abrir una ventana de revisión y se reanuda al volver. Se conserva la pausa verbal. Apagar el micrófono o finalizar la consulta detiene la escucha. Prueba el inicio sin clic con `node test/handsfree.mjs` (micrófono simulado).

Al abrir la consulta se solicita el permiso de micrófono y se inicia el dictado continuo. Cuando se active la escucha, prueba «Pieza 11, selecciona mesial y anota caries». Continúa dictando los hallazgos siguientes.

- «Muéstrame la pieza 24», «Aísla la pieza», «Gira a la derecha», «Acércate» y «Vista completa» controlan el modelo.
- «Anota caries oclusal» usa la pieza abierta. También puedes decir «Pieza 24, caries oclusal» desde la vista general.
- «Nota» seguida de texto crea una nota libre. Las órdenes desconocidas no se guardan.
- «Corrige a distal» modifica el último hallazgo dictado en la sesión. «Quita esto» solicita eliminar un registro del borrador. La eliminación requiere «Confirmar» en 15 segundos. «Cancelar» descarta la petición.
- «Ayuda» muestra ejemplos. «Apaga el micrófono» termina la escucha.

El modo básico usa comandos predefinidos. Prueba «Muéstrame la 24, gírala a la derecha y anota caries oclusal» y después «Terminar consulta». También se pueden probar desde el menú del paciente con «Escribir una orden». Revisa los borradores antes de cerrar la consulta.

## Prueba opcional de Nira con Groq

Solo para una demo con datos ficticios y una organización Groq Free. El servidor estático de Python sirve el modo básico. La prueba con IA requiere la función de Vercel ubicada en `api/nira.mjs`.

1. En [Groq Console](https://console.groq.com/keys), comprueba que la organización esté en el plan Free y crea una clave exclusiva de prueba para Odonira.
2. En el proyecto de Vercel guarda dos variables sensibles de Production. Usa `GROQ_API_KEY` para la clave de Groq y `ODONIRA_TEST_CODE` para un código privado distinto, largo y aleatorio de 12 a 128 caracteres. No publiques los valores. Vuelve a desplegar después de cualquier cambio.
Estas pruebas son internas. La consulta sin vincular inicia la voz del navegador y no ofrece configuración de proveedores ni solicita claves.

El modo híbrido usa la transcripción del navegador. Whisper envía a Groq fragmentos de audio tras las pausas, incluso si se trata de una conversación cercana. Haz una pausa antes de 12 segundos y espera la respuesta antes de la siguiente orden. Usa «Apaga el micrófono» o el botón de parada al terminar.

Ambos modos intentan resolver las órdenes conocidas con reglas locales. Para el resto, el servidor envía la frase y, si existen, la pieza activa y el último hallazgo dictado (pieza, tipo y superficies) a Groq. Las notas libres pueden contener datos sensibles. Evita cualquier información real. La IA propone acciones limitadas y no puede confirmar cambios ni cerrar la consulta. Las notas explícitas se añaden al borrador directamente.

La demo admite 20 solicitudes de transcripción y 20 de interpretación por carga, y hasta ocho por tipo por minuto en cada instancia del servidor. Son límites de prueba, no un control de facturación. La aplicación no puede verificar el plan contratado. Los límites de Groq también aplican. El código compartido no reemplaza la autenticación de usuarios. Para desactivar la integración elimina la clave en Vercel, despliega de nuevo y revoca la clave en Groq.

Ejecuta `node verify-nira.mjs` con Node 22 o superior para verificar el flujo con un proveedor simulado, sin claves ni tráfico externo.

## Recursos

Las fuentes Elms Sans se distribuyen con su [licencia SIL Open Font License](dist/OFL.txt).

## Prueba de voz con Amazon Nova 2 Sonic

La integración opcional usa el modelo `amazon.nova-2-sonic-v1:0` en Virginia (`us-east-1`). Cada pausa cierra una orden de hasta 12 segundos. El servidor envía el fragmento, la pieza activa y el último hallazgo dictado a Bedrock. Las respuestas habladas opcionales se generan en el dispositivo. Esta versión no mantiene una conversación continua ni reproduce la voz generada por Amazon. Evita las conversaciones de fondo y usa exclusivamente datos ficticios.

### Comprobación antes de configurar IAM

En Node 22 o superior, ejecuta `npm ci --ignore-scripts` y luego `node test/sonic.mjs` para probar sin red con respuestas simuladas. El archivo de audio de prueba contiene «Muéstrame la pieza veinticuatro», sintetizado con meSpeak en español latinoamericano.

Solo si has confirmado la cobertura de los créditos y aceptas el consumo, ejecuta `node test/sonic.mjs --live` en AWS CloudShell. Esto hace una solicitud de inferencia real con el audio sintético y la identidad de la consola. No crea roles ni modifica políticas. Una respuesta correcta confirma que el usuario de CloudShell puede consultar el modelo. El rol de producción se verifica por separado.

### Configuración del proyecto alojado

1. Activa los tokens OIDC en Vercel con emisor de equipo. Verifica que el equipo sea `luisn90s-projects` y el proyecto sea `odonira`.
2. Registra el proveedor OIDC de IAM con emisor `https://oidc.vercel.com/luisn90s-projects` y audiencia `https://vercel.com/luisn90s-projects`. Sigue la [guía de Vercel para AWS](https://vercel.com/docs/oidc/aws).
3. El rol `OdoniraSonic` debe permitir solo `sts:AssumeRoleWithWebIdentity` desde ese proveedor y exigir coincidencia exacta de la audiencia y del sujeto `owner:luisn90s-projects:project:odonira:environment:production`. Concede únicamente `bedrock:InvokeModel` para `arn:aws:bedrock:us-east-1::foundation-model/amazon.nova-2-sonic-v1:0`. No uses claves de acceso permanentes.
4. En Vercel Production, configura `ODONIRA_AWS_ROLE` con el ARN del rol y `ODONIRA_TEST_CODE` con un código aleatorio privado de 12 a 128 caracteres. Vuelve a desplegar. No se requiere la clave de Groq.
5. Para una prueba del servidor, sigue el procedimiento de CloudShell descrito arriba. La interfaz pública no invoca Bedrock.

El límite por página y por instancia no es un límite de gasto. Desactiva el acceso retirando el permiso del rol y las variables de producción y vuelve a desplegar.

### Invitación temporal de voz

Existe una invitación privada de prueba que vence el 1 de enero de 2027 a las 06:10 UTC. Solo funciona en producción si ambas variables de Odonira están ausentes. El código aleatorio de 256 bits abre la configuración cifrada del rol. La aplicación comprueba la caducidad en cada petición y AWS verifica la identidad de Vercel. No hay credenciales de AWS en el repositorio. Antes de esa fecha se puede revocar el acceso retirando el permiso del rol. Eliminar la invitación en versiones futuras no desactiva despliegues anteriores por sí solo.

### Voz continua

La consulta arranca directamente con el dictado continuo del navegador. La primera vez puede solicitar permiso para acceder al micrófono. Si el dictado no está disponible, se puede escribir una orden. El navegador puede enviar audio a su proveedor de reconocimiento. Usa únicamente datos ficticios.

Nira usa la síntesis de voz del dispositivo, que puede recurrir a un servicio externo si no hay voz local en español. La escucha se pausa mientras habla. Espera a que aparezca «Nira · Escuchando». Prueba «Anota caries oclusal», «La 24», «Perdón, era la 25» y «¿Qué anotaste?». Solo consulta el borrador activo y descarta el contexto de la conversación al detener el micrófono. Ejecuta `node test/dialogue.mjs` para comprobar los turnos y la pausa con un reconocedor simulado.

### Pausa manos libres

Di «Silencio, Nira» y espera «En pausa». Se cancela la eliminación pendiente y se ignoran las conversaciones, sin mostrarlas ni agregarlas a la ficha. Para continuar di «Escucha, Nira» como frase independiente. También puedes invertir el orden del nombre. La pausa mantiene el micrófono activo y el navegador puede enviar audio a su proveedor de reconocimiento. En los modos de audio se descartan las muestras destinadas a Amazon o Whisper durante la pausa. Si no hay reconocimiento del navegador, se detiene el dictado. Para detener la captura por completo di «Apaga el micrófono». Después tendrás que reactivarlo manualmente.


La navegación y la selección se reflejan en pantalla sin interrumpir el dictado. La escucha del navegador se reanuda si termina de forma normal. El audio de Amazon y Whisper sigue procesándose por frases. Mientras se procesa una orden se pueden conservar en memoria hasta dos frases más. Cada envío consume cuota. Las frases en espera se descartan al pausar y no pueden confirmar eliminaciones. Ejecuta `node test/continuous.mjs` para probar ambos recorridos con proveedores simulados.
