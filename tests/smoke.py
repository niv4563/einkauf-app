#!/usr/bin/env python3
"""Kurzprüfung der gebauten App im Browser. Aufruf: python3 tests/smoke.py www"""
import functools, http.server, os, socketserver, sys, threading
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
s = socketserver.ThreadingTCPServer(('127.0.0.1', 0), functools.partial(Q, directory=sys.argv[1])); threading.Thread(target=s.serve_forever, daemon=True).start(); errs = []
with sync_playwright() as p:
    exe = '/usr/bin/google-chrome'; b = p.chromium.launch(**({'executable_path': exe} if os.path.exists(exe) else {}))
    for w, h in ((390, 844), (1280, 850)):
        g = b.new_context(viewport={'width': w, 'height': h}, service_workers='block').new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.goto(f'http://127.0.0.1:{s.server_address[1]}/index.html'); g.wait_for_timeout(500)
        g.fill('#suche', '2 l Milch'); g.press('#suche', 'Enter'); assert g.locator('#liste .auf').count() == 1; g.click('.karte [data-a=verb]'); g.click('[data-a=verb1]'); assert g.evaluate("$('nh') && $('nc') ? true : false"); g.click('[data-a=zu]'); g.click('[data-a=mehr]'); assert 'Version' in g.inner_text('#dlg'); g.click('[data-a=zu]'); g.click('#liste .auf'); assert g.locator('#liste .auf').count() == 0; assert g.evaluate('document.documentElement.scrollWidth') <= w
    b.close()
assert not errs, errs; print('Kurzprüfung bestanden')
