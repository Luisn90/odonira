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

Al abrir la consulta se solicita el permiso de micrófono y se inicia el dictado continuo. Cuando veas «Voz continua», prueba «Pieza 11, selecciona mesial y anota caries». Espera la propuesta antes de confirmar.

- «Muéstrame la pieza 24», «Aísla la pieza», «Gira a la derecha», «Acércate» y «Vista completa» controlan el modelo.
- «Anota caries oclusal» usa la pieza abierta. También puedes decir «Pieza 24, caries oclusal» desde la vista general.
- «Nota» seguida de texto crea una nota libre. Las órdenes desconocidas no se guardan.
- «Corrige a distal» modifica el último hallazgo dictado en la sesión. «Quita esto» solicita eliminar un registro del borrador. Ambos cambios requieren «Confirmar» en 15 segundos. «Cancelar» descarta la petición.
- «Ayuda» muestra ejemplos. «Apaga el micrófono» termina la escucha.

El modo básico usa comandos predefinidos. Prueba «Muéstrame la 24, gírala a la derecha y anota caries oclusal» y después «Confirmar» o «Cancelar». También se pueden probar desde el menú del paciente con «Escribir una orden». Revisa los borradores antes de cerrar la consulta.

## Prueba opcional de Nira con Groq

Solo para una demo con datos ficticios y una organización Groq Free. El servidor estático de Python sirve el modo básico. La prueba con IA requiere la función de Vercel ubicada en `api/nira.mjs`.

1. En [Groq Console](https://console.groq.com/keys), comprueba que la organización esté en el plan Free y crea una clave exclusiva de prueba para Odonira.
2. En el proyecto de Vercel guarda dos variables sensibles de Production. Usa `GROQ_API_KEY` para la clave de Groq y `ODONIRA_TEST_CODE` para un código privado distinto, largo y aleatorio de 12 a 128 caracteres. No publiques los valores. Vuelve a desplegar después de cualquier cambio.
3. Abre el menú del paciente y selecciona **Nira · IA**. Elige un modo, escribe únicamente el código privado de prueba, marca la casilla y pulsa **Aplicar**. La comprobación inicial revisa la configuración y el código. La primera petición al proveedor comprueba la clave de Groq. Al recargar se olvida el código y se recupera el modo básico.
4. Pulsa «Aplicar y escuchar» y acepta el permiso si se solicita. Di «¿Me puedes mostrar la 24, girarla a la derecha y registrar caries oclusal?». Revisa la propuesta y di «Confirmar» o «Cancelar» en 15 segundos. También puedes usar «Escribir una orden» para probar la interpretación sin audio.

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
5. En el menú del paciente abre **Nira · IA**, elige **Amazon · Nova 2 Sonic** y escribe el código privado. Aplicar comprueba la conexión al rol mediante STS sin invocar el modelo. Al pulsar «Aplicar y escuchar», cada fragmento de voz enviado consume cuota de AWS, incluso si es una orden básica. Espera la respuesta antes de dictar la siguiente orden.

El límite por página y por instancia no es un límite de gasto. Desactiva el acceso retirando el permiso del rol y las variables de producción y vuelve a desplegar.

### Invitación temporal de voz

Existe una invitación privada de prueba que vence el 1 de enero de 2027 a las 06:10 UTC. Solo funciona en producción si ambas variables de Odonira están ausentes. El código aleatorio de 256 bits abre la configuración cifrada del rol. La aplicación comprueba la caducidad en cada petición y AWS verifica la identidad de Vercel. No hay credenciales de AWS en el repositorio. Antes de esa fecha se puede revocar el acceso retirando el permiso del rol. Eliminar la invitación en versiones futuras no desactiva despliegues anteriores por sí solo.

### Voz continua

En «Nira · IA», elige «Voz continua · Sin código» para usar el dictado del navegador y respuestas guiadas sin enviar solicitudes a Amazon. El navegador puede usar su servicio de reconocimiento de voz. «Voz continua + Amazon» añade interpretación por texto para las órdenes no resueltas y requiere el código de prueba. En equipos sin reconocimiento de voz del navegador, usa «Amazon · Nova 2 Sonic · Audio por frases».

Con «Responder en voz alta», Nira usa la síntesis de voz del dispositivo, que puede recurrir a un servicio externo si no hay voz local en español. La escucha se pausa mientras habla. Espera a que aparezca «Voz continua» o «Escuchando». Prueba «Anota caries oclusal», «La 24», «Perdón, era la 25», «Sí» y «¿Qué anotaste?». Solo consulta el borrador activo y descarta el contexto de la conversación al detener el micrófono. Ejecuta `node test/dialogue.mjs` para comprobar los turnos y la pausa con un reconocedor simulado.

### Pausa manos libres

Di «Silencio, Nira» y espera «En pausa». Se cancela la propuesta pendiente y se ignoran las conversaciones, sin mostrarlas ni agregarlas a la ficha. Para continuar di «Escucha, Nira» como frase independiente. También puedes invertir el orden del nombre. La pausa mantiene el micrófono activo y el navegador puede enviar audio a su proveedor de reconocimiento. En los modos de audio se descartan las muestras destinadas a Amazon o Whisper durante la pausa. Si no hay reconocimiento del navegador, se detiene el dictado. Para detener la captura por completo di «Apaga el micrófono». Después tendrás que reactivarlo manualmente.


La navegación y la selección se reflejan en pantalla sin interrumpir el dictado. La escucha del navegador se reanuda si termina de forma normal. El audio de Amazon y Whisper sigue procesándose por frases. Mientras se procesa una orden se pueden conservar en memoria hasta dos frases más. Cada envío consume cuota. Las frases en espera se descartan al pausar y no pueden confirmar propuestas. Ejecuta `node test/continuous.mjs` para probar ambos recorridos con proveedores simulados.
