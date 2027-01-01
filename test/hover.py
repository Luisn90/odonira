"""Measure label motion in an actual browser while the pointer stays still."""
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'dist'


def local(route):
    url = urlparse(route.request.url)
    target = (dist / (url.path.lstrip('/') or 'index.html')).resolve()
    if url.hostname == '127.0.0.1' and target.is_relative_to(dist):
        return route.fulfill(path=target)
    return route.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 1440, 'height': 850})
    page.route('**/*', local)
    page.route_web_socket('**/*', lambda ws: ws.close())
    page.add_init_script('window.SpeechRecognition=window.webkitSpeechRecognition=undefined')
    page.goto('http://127.0.0.1:8765/')
    page.locator('#labels .num.mark').first.wait_for()
    page.wait_for_timeout(750)
    for tooth in (36, 11, 26, 16):
        label = page.locator(f'.num[data-id="{tooth}"]')
        label.evaluate('''b => {
           window.crossings=0
           b.addEventListener('mouseleave',()=>window.crossings++)
        }''')
        box = label.bounding_box()
        page.mouse.move(box['x'] + box['width']/2, box['y'] + box['height']/2)
        drift, leaves = label.evaluate('''async (b,start) => {
          let d=0
          const end=performance.now()+520
          while(performance.now()<end){
            const r=b.getBoundingClientRect()
            d=Math.max(d, Math.hypot(start.x-r.x,start.y-r.y))
            await new Promise(resolve=>requestAnimationFrame(resolve))
          }
          return [d,window.crossings]
        }''', box)
        print(f'Pieza {tooth} · desplazamiento {drift:.2f} px · salidas {leaves}')
        assert drift < 0.1 and leaves == 0
        if tooth in (16, 36):
            assert page.locator(f'.entry.linked[data-piece="{tooth}"]').count()
        page.mouse.move(0, 0)
    label.click()
    page.wait_for_function('document.querySelector("#number").textContent==="16"')
    browser.close()
