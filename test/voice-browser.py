"""Local Chrome regression. Real ElevenLabs SDK and fake microphone, no API calls."""
import base64
import json
import os
import tempfile
import time
import wave
from array import array
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
agent = os.environ['ODONIRA_AGENT']
origin = 'http://127.0.0.1:8764'
errors, channels, peaks, results, closed = [], [], [], [], []


def local(route):
    url = urlparse(route.request.url)
    if url.hostname != '127.0.0.1':
        return route.abort()
    name = 'index.html' if url.path.startswith('/voz/') else url.path.strip('/') or 'index.html'
    target = (dist / name).resolve()
    if not target.is_relative_to(dist):
        return route.abort()
    return route.fulfill(path=target)


def intercept(ws):
    # Playwright handles the socket entirely in process. No connect_to_server.
    channels.append(ws)

    def message(data):
        msg = json.loads(data)
        if msg.get('type') == 'conversation_initiation_client_data':
            event('conversation_initiation_metadata', {
                'conversation_id': 'conv_fixture',
                'agent_output_audio_format': 'pcm_16000',
                'user_input_audio_format': 'pcm_16000',
            })
        elif msg.get('user_audio_chunk'):
            samples = array('h', base64.b64decode(msg['user_audio_chunk']))
            peaks.append(max(abs(s) for s in samples))
        elif msg.get('type') == 'client_tool_result':
            results.append(msg)

    ws.on_message(message)
    if len(channels) in (2, 3):
        def ended(*args):
            closed.append(True)
            ws.on_close(None)
        ws.on_close(ended)


def event(kind, data):
    key = {'user_transcript': 'user_transcription_event', 'client_tool_call': 'client_tool_call'}
    channels[-1].send(json.dumps({'type': kind, key.get(kind, kind + '_event'): data}))


def say(text, number):
    event('user_transcript', {'user_transcript': text, 'event_id': number})


def tool(order, number):
    event('client_tool_call', {'tool_name': 'control_odonira',
                               'tool_call_id': 'call_' + str(number), 'parameters': {'orden': order}})


def wait_for(check, seconds=8):
    deadline = time.monotonic() + seconds
    while not check() and time.monotonic() < deadline:
        page.wait_for_timeout(40)
    assert check(), (page.locator('#voice').inner_text(), len(channels), len(peaks), errors)


with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    wav = Path(tmp) / 'piece24.wav'
    with wave.open(str(wav), 'wb') as fp:
        fp.setnchannels(1)
        fp.setsampwidth(2)
        fp.setframerate(16000)
        fp.writeframes(bytes(12000) + (root / 'test/pieza24.pcm').read_bytes() + bytes(30000))
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=[
        '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream',
        '--use-fake-device-for-media-stream', '--use-file-for-fake-audio-capture=' + str(wav),
        '--autoplay-policy=document-user-activation-required',
    ])
    page = browser.new_page(viewport={'width': 1772, 'height': 902})
    page.set_default_timeout(8500)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', local)
    page.route_web_socket('**/*', intercept)
    page.add_init_script('''
      window.SpeechRecognition=class {
       start(){window.wake=this;this.onstart()}
       abort(){}
      };
      window.addEventListener('pointerdown',()=>window.touched=true);
    ''')
    page.goto(origin + '/voz/' + agent)
    wait_for(lambda: len(peaks) > 15 and max(peaks) > 1000)
    wait_for(lambda: 'Enviando audio' in page.locator('#micText').text_content())
    assert not page.evaluate('!!(window.wake || window.touched)')
    before = len(peaks)
    page.goto(origin + '/')
    wait_for(lambda: len(channels) == 2 and len(peaks) > before + 15)
    assert not page.evaluate('!!(window.wake || window.touched)')
    print('OK · audio de Chromium sin clic desde enlace y portada, sin eventos vad_score')

    # Replay caller transcript followed by the tool request for the same turn.
    event('agent_response', {'agent_response': 'Hola, soy Nira.', 'event_id': 0})
    event('audio', {'event_id': 0, 'audio_base_64': base64.b64encode(bytes(6400)).decode()})
    wait_for(lambda: 'Hola' in page.locator('#heard').text_content())
    say('Muéstrame la pieza 24.', 1)
    page.locator('#number').get_by_text('24', exact=True).wait_for(state='visible')
    tool('selecciona la pieza 24', 1)
    wait_for(lambda: results)
    assert 'Pieza 24' in results[-1]['result']
    say('Hola, Nira, muéstrame la pieza once.', 2)
    page.wait_for_function('document.querySelector("#number").textContent==="11"')
    say('Selección a mesial.', 3)
    checked = 'document.querySelector(".faces input:checked")?.value==="Mesial"'
    page.wait_for_function(checked)
    say('Acerca el modelo.', 4)
    heard = page.locator('#heard')
    wait_for(lambda: 'Zoom' in heard.text_content())
    zoom = heard.text_content()
    tool('acércate', 4)
    wait_for(lambda: len(results) == 2)
    assert results[-1]['result'] == zoom
    say('Acerca el modelo.', 5)
    wait_for(lambda: zoom != heard.text_content())
    print('OK · selección de 24 y 11, mesial, zoom sin duplicar, segunda orden de zoom')

    say('Anota caries.', 6)
    wait_for(lambda: '11 Caries Mesial' in heard.text_content())
    assert page.locator('#count').text_content() == '4'
    assert 'CariesMesial' in page.locator('#entries .entry').first.text_content()
    assert not page.locator('#voice.pending').count()
    tool('Anota caries mesial', 6)
    wait_for(lambda: len(results) == 3)
    assert 'Guardado' in results[-1]['result']
    event('agent_response', {'agent_response': '¿Lo guardo?', 'event_id': 6})
    page.wait_for_timeout(120)
    assert '11 Caries Mesial' in heard.text_content()

    def patient():
        return page.evaluate('''() => {
          const db = JSON.parse(localStorage.getItem('denta.demo.v1'));
          return db.list[db.active]
        }''')

    def records(entries, tooth):
        return [(e['kind'], e['face']) for e in entries if e.get('id') == tooth]

    def check_voice(text):
        wait_for(lambda: text in heard.text_content())

    # Spoken text and the tool can refer to the same entry in different words.
    say('Nira, guarda una carie en mesia de la muela treinta y seis.', 8)
    check_voice('36 Caries Mesial')
    tool('Guarda una caries mesial en la pieza 36', 8)
    wait_for(lambda: len(results) == 4)
    assert 'Guardado' in results[-1]['result']
    assert records(patient()['draft'], 36) == [('Caries', 'Mesial'), ('Fractura', '')]
    say('Guarda una caries mesial.', 10)
    check_voice('ya está en el borrador')
    assert page.locator('#dialog .entry').count() == 2

    # An unparsed utterance leaves the agent free to send a normalized command.
    say('En esa misma muelita deja la resina por el lado distal.', 11)
    check_voice('Oí')
    tool('Guarda una restauración en la cara distal de la 36', 11)
    check_voice('Guardado en borrador · 36 Restauración Distal')
    say('No anotes carie oclusal.', 13)
    check_voice('Sin cambios')
    say('Guarda una caries en la cara incisal de la pieza 36.', 15)
    check_voice('no está disponible')
    say('Guarda fractura en mesial.', 16)
    check_voice('Guardado en borrador · 36 Fractura Mesial')
    on_36 = [('Fractura', 'Mesial'), ('Restauración', 'Distal'), ('Caries', 'Mesial'), ('Fractura', '')]
    assert records(patient()['draft'], 36) == on_36
    assert page.locator('#dialog .entry').count() == 4
    print('OK · carie en mesia, orden de la herramienta, duplicados, cancelación y varios hallazgos por pieza')

    say('Vista completa.', 18)
    check_voice('Vista completa')
    say('Guarda una carie en mesia de una muela.', 19)
    check_voice('En qué pieza')
    say('La veintiséis.', 20)
    check_voice('26 Caries Mesial')
    say('No, era oclusal.', 21)
    check_voice('Corregido · Pieza 26 · Caries · Oclusal')
    assert records(patient()['draft'], 26) == [('Caries', 'Oclusal')]
    assert not page.evaluate('!!window.touched')
    say('Muéstrame la pieza 17.', 23)
    page.locator('.faces label').get_by_text('Mesial', exact=True).first.click()
    say('Guarda una carie.', 24)
    check_voice('Guardado en borrador · 17 Caries Mesial')
    assert records(patient()['draft'], 17) == [('Caries', 'Mesial')]
    say('Muéstrame la pieza 18.', 26)
    page.locator('#kind').select_option(label='Fractura')
    page.locator('#note').fill('Prueba local')
    say('Selecciona distal.', 27)
    check_voice('Distal · 18')
    say('Guarda otra carie en la 11.', 28)
    check_voice('Termina la edición')
    say('Terminar consulta.', 281)
    check_voice('antes de cerrar')
    assert not patient()['visits']
    say('Guardar.', 29)
    check_voice('Guardado en borrador · 18 Fractura Distal')
    assert patient()['draft'][0]['note'] == 'Prueba local'
    assert records(patient()['draft'], 18) == [('Fractura', 'Distal')]
    print('OK · pedir pieza, rectificar la cara, selección táctil, guardado de formulario por voz')
    say('Anota una caries en la 37.', 30)
    check_voice('37 Caries pieza completa')
    say('En mesia.', 31)
    check_voice('37 · Caries · Mesial')
    say('Y oclusal.', 32)
    check_voice('37 · Caries · Mesial, Oclusal')
    assert records(patient()['draft'], 37) == [('Caries', 'Mesial, Oclusal')]
    say('Silencio Nira.', 34)
    wait_for(lambda: 'En pausa' in page.locator('#micText').text_content())
    page.evaluate("""window.wake.onresult({results:[
        Object.assign([{transcript:"Escucha Nira"}],{isFinal:true})
    ]})""")
    wait_for(lambda: len(channels) == 3 and 'Escuchando' in page.locator('#micText').text_content())
    page.locator('#stopVoice').click()
    wait_for(lambda: len(closed) == 2)
    assert not errors, errors
    print('OK · caras dictadas por partes sin confirmar, pausa, regreso y apagado')

    page.reload()
    wait_for(lambda: len(channels) == 4 and 'Escuchando' in page.locator('#micText').text_content())
    assert records(patient()['draft'], 36) == on_36
    assert page.locator('#entries [data-piece="36"]').count() == 4
    before = len(patient()['draft'])
    say('Pieza 46 caries mesial y oclusal, restauración distal y pieza once fractura incisal.', 35)
    check_voice('3 registros')
    assert records(patient()['draft'], 46) == [('Restauración', 'Distal'), ('Caries', 'Mesial, Oclusal')]
    assert records(patient()['draft'], 11) == [('Fractura', 'Incisal'), ('Caries', 'Mesial')]
    say('Pieza 46 caries mesial y oclusal, pieza 21 caries distal.', 36)
    check_voice('21 Caries Distal')
    assert len(patient()['draft']) == before + 4
    say('Pieza 45 caries mesial y pieza 11 caries oclusal.', 37)
    check_voice('No se anotó la serie')
    assert len(patient()['draft']) == before + 4
    say('Nota, control de prueba.', 38)
    wait_for(lambda: len(patient()['draft']) == before + 5)
    assert 'control de prueba' in patient()['draft'][0]['note']
    say('No quiero terminar consulta.', 39)
    check_voice('Sin cambios')
    say('Muy bien.', 40)
    check_voice('Oí')
    tool('terminar consulta', 40)
    check_voice('No entendí')
    assert not patient()['visits']
    page.evaluate("() => {window.originalSet = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw Error('full') }}")
    say('Terminar consulta.', 41)
    check_voice('El borrador sigue abierto')
    assert not patient()['visits'] and len(patient()['draft']) == before + 5
    page.evaluate('() => {Storage.prototype.setItem=window.originalSet}')
    say('Nira, terminar consulta.', 42)
    wait_for(lambda: len(patient()['visits']) == 1)
    assert patient()['draft'] == []
    assert not page.evaluate('!!window.touched')
    assert len(patient()['visits'][0]['entries']) == before + 5
    assert page.locator('#voice').get_attribute('data-mode') == 'off'
    assert records(patient()['visits'][0]['entries'], 36) == on_36
    page.locator('dialog').wait_for(state='hidden')
    page.locator('.num[data-id="36"]').click()
    assert 'Mesial' in page.locator('dialog details').inner_text()
    assert 'Distal' in page.locator('dialog details').inner_text()
    page.locator('#close').click()
    page.locator('dialog').wait_for(state='hidden')
    page.locator('#profile').click()
    page.locator('#history').click()
    page.locator('canvas.snapshot[data-ready="1"]').wait_for()
    page.locator('#close').click()
    page.locator('dialog').wait_for(state='hidden')
    page.locator('#profile').click()
    page.locator('#patients').click()
    page.locator('[data-person="1"]').click()
    assert patient()['draft'] == [] and patient()['visits'] == []
    assert not errors, errors
    print('OK · recarga, cierre de visita, historial, odontograma y separación de pacientes')
    # Native continuous recognition can deliver the whole visit in one callback.
    page.evaluate("localStorage.removeItem('odonira.nira.v1')")
    page.reload()
    page.wait_for_function('!!window.wake')
    page.evaluate("""() => window.wake.onresult({results:[
        'Pieza 35 caries mesial', 'Fractura distal',
        'Pieza 12 caries incisal, pieza 24 restauración oclusal',
        'Terminar consulta', 'Caries mesial en la 16'
    ].map(transcript => Object.assign([{transcript}],{isFinal:true}))})""")
    wait_for(lambda: len(patient()['visits']) == 1)
    closed_visit = patient()['visits'][0]['entries']
    assert len(closed_visit) == 4 and not patient()['draft']
    assert records(closed_visit, 35) == [('Fractura', 'Distal'), ('Caries', 'Mesial')]
    assert records(closed_visit, 12) == [('Caries', 'Incisal')]
    assert records(closed_visit, 24) == [('Restauración', 'Oclusal')]
    assert not page.evaluate('!!window.touched') and not errors, errors
    print('OK · dictado continuo del navegador, cuatro registros y cierre sin clic')
    browser.close()
