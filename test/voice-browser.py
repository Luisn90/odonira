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
    if len(channels) > 1:
        ws.on_close(lambda *args: closed.append(True))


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
    wait_for(lambda: 'Confirmar' in heard.text_content())
    assert '11 Caries Mesial' in heard.text_content()
    tool('confirmar', 6)
    wait_for(lambda: len(results) == 3)
    assert page.locator('#count').text_content() == '3'
    say('Confirmar.', 7)
    wait_for(lambda: page.locator('#count').text_content() == '4')
    assert 'CariesMesial' in page.locator('#entries .entry').first.text_content()
    say('Silencio Nira.', 8)
    wait_for(lambda: 'En pausa' in page.locator('#micText').text_content())
    page.evaluate("""window.wake.onresult({results:[
        Object.assign([{transcript:"Escucha Nira"}],{isFinal:true})
    ]})""")
    wait_for(lambda: len(channels) == 3 and 'Escuchando' in page.locator('#micText').text_content())
    page.locator('#stopVoice').click()
    wait_for(lambda: len(closed) == 2)
    assert not errors, errors
    print('OK · confirmación solo por la transcripción del usuario, pausa, regreso y apagado')
    browser.close()
