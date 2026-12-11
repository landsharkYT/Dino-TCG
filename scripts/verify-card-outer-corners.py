"""Compare the real renderer with the approved corner or header at Firefox page zoom."""
import argparse
import io
import json
import os
import pathlib
import shutil
import socket
import subprocess
import sys
import time
import urllib.request

from PIL import Image, ImageChops, ImageDraw

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('actual', type=pathlib.Path, help='HTML rendered from the current FaceLayer')
parser.add_argument('--approved', type=pathlib.Path, default=pathlib.Path('docs/art/card-outer-corner-preview.html'))
parser.add_argument('--output', type=pathlib.Path, default=pathlib.Path('/tmp/dinotcg-corner-check'))
parser.add_argument('--width', type=int, default=360)
parser.add_argument('--biomass', action='store_true', help='Compare the whole card with the approved backing, header and biomass rim')
args = parser.parse_args()

if os.environ.get('DINO_CORNER_VIRTUAL_DISPLAY') != '1':
    env = {**os.environ, 'DINO_CORNER_VIRTUAL_DISPLAY': '1', 'GDK_BACKEND': 'x11', 'MOZ_ENABLE_WAYLAND': '0'}
    env.pop('MOZ_HEADLESS', None)
    env.pop('WAYLAND_DISPLAY', None)
    sys.exit(subprocess.run(['xvfb-run', '-a', '-s', '-screen 0 1600x1200x24', sys.executable, __file__, *sys.argv[1:]], env=env).returncode)

driver_path = os.environ.get('GECKODRIVER_BIN') or shutil.which('geckodriver')
if not driver_path:
    raise SystemExit('Set GECKODRIVER_BIN to an existing geckodriver. No installation is performed.')
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
driver = subprocess.Popen([driver_path, '--port', str(port), '--allow-system-access', '--profile-root', '/tmp', '--log', 'error'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
base = f'http://127.0.0.1:{port}'
session = None


def request(method, path, data=None):
    req = urllib.request.Request(base + path, data=None if data is None else json.dumps(data).encode(), headers={'Content-Type': 'application/json'}, method=method)
    with urllib.request.urlopen(req, timeout=45) as response:
        return json.load(response)['value']


def execute(script, values=None):
    return request('POST', session + '/execute/sync', {'script': script, 'args': values or []})


try:
    for attempt in range(100):
        try:
            request('GET', '/status')
            break
        except OSError:
            time.sleep(0.1)
    session = '/session/' + request('POST', '/session', {'capabilities': {'alwaysMatch': {'browserName': 'firefox', 'moz:firefoxOptions': {'binary': os.environ.get('FIREFOX_BIN', '/usr/bin/firefox'), 'prefs': {'browser.shell.checkDefaultBrowser': False}}}}})['sessionId']
    request('POST', session + '/window/rect', {'width': 1400, 'height': 1100})
    variants = []
    if args.biomass:
        approved_path = pathlib.Path('docs/art/card-biomass-experiments.html')
        approved_selector = '[data-treatment="material-first"] .card-wrap'
    else:
        approved_path = args.approved
        approved_selector = '[data-treatment="inset-backing"] .card-wrap'
    for name, path, selector in [('approved', approved_path, approved_selector), ('actual', args.actual, '[data-treatment="current"] .card-wrap')]:
        request('POST', session + '/url', {'url': path.resolve().as_uri()})
        variants.append((name, execute('return document.querySelector(arguments[0]).outerHTML', [selector])))
    execute("document.body.innerHTML='<div id=target></div>';document.getElementById('target').style.cssText='position:fixed;left:42px;top:16px;width:'+arguments[0]+'px';", [args.width])
    args.output.mkdir(parents=True, exist_ok=True)
    for zoom in [0.6, 1, 1.2, 1.4, 1.5, 1.6]:
        request('POST', session + '/moz/context', {'context': 'chrome'})
        actual_zoom = execute('gBrowser.selectedBrowser.fullZoom=arguments[0];return gBrowser.selectedBrowser.fullZoom', [zoom])
        assert abs(actual_zoom - zoom) < 0.03, f'Firefox did not apply page zoom {zoom}'
        request('POST', session + '/moz/context', {'context': 'content'})
        captures = {}
        for name, markup in variants:
            execute("document.getElementById('target').innerHTML=arguments[0]", [markup])
            request('POST', session + '/execute/async', {'script': 'const done=arguments[arguments.length-1];document.fonts.ready.then(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))));', 'args': []})
            time.sleep(0.25)
            geometry = execute("let r=document.querySelector('svg').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,dpr:devicePixelRatio,sx:mozInnerScreenX,sy:mozInnerScreenY}")
            bitmap = subprocess.check_output(['import', '-window', 'root', 'png:-'])
            image = Image.open(io.BytesIO(bitmap)).convert('RGB')
            image.save(args.output / f'{name}-{zoom}-screen.png')
            dpr = geometry['dpr']
            x = round((geometry['sx'] + geometry['x']) * dpr)
            y = round((geometry['sy'] + geometry['y']) * dpr)
            width, height = round(geometry['width'] * dpr), round(geometry['height'] * dpr)
            assert x + width <= image.width and y + height <= image.height, 'Card is clipped by the virtual screen'
            capture = image.crop((x, y, x + width, y + height))
            assert len(capture.getcolors(width * height) or []) > 100, 'Card screenshot is blank; check the isolated Firefox display'
            capture.save(args.output / f'{name}-{zoom}.png')
            captures[name] = capture
        difference = ImageChops.difference(captures['approved'], captures['actual'])
        if not args.biomass:
            band = round(20 * args.width / 750 * geometry['dpr'])
            edges = Image.new('L', difference.size, 255)
            ImageDraw.Draw(edges).rectangle((band, band, difference.width - band - 1, difference.height - band - 1), fill=0)
            difference = Image.composite(difference, Image.new('RGB', difference.size), edges)
        difference.save(args.output / f'difference-{zoom}.png')
        error = max(high for low, high in difference.getextrema())
        assert error <= 1, f'Renderer differs from approved corner at {zoom * 100:g}% zoom (maximum channel error {error}); see {args.output}'
        print(f'PASS: actual renderer matches approved card at width {args.width}, Firefox {zoom * 100:g}% page zoom', flush=True)
finally:
    try:
        if session:
            request('DELETE', session)
    finally:
        driver.terminate()
        driver.wait(timeout=10)
