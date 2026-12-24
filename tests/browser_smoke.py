"""Exercise the published app at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.wait_for_selector('#certs article')
                page.select_option('#from','2023-11-20')
                page.select_option('#mode','All')
                page.fill('#query','Agriculture and Agri-Food')
                assert page.locator('#rows tr').count()>=1
                page.fill('#query','zzzzmissinglongphrase')
                assert page.locator('#rows tr').count()==0
                page.fill('#query','')
                page.select_option('#mode','Hostname changed')
                with page.expect_download() as dl:page.click('#csv')
                assert dl.value.suggested_filename.endswith('.csv')
                assert page.locator('#sources a').count()==2
                page.screenshot(path=str(screenshots/'desktop.png'))
                page.set_viewport_size({'width':390,'height':844})
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                page.screenshot(path=str(screenshots/'mobile.png'))
                page.set_viewport_size({'width':320,'height':900})
                page.goto(f'http://127.0.0.1:{server.server_port}/example-tool/?follow=Bank+of+Canada#history')
                page.wait_for_selector('#trail mark')
                assert page.locator('#trail mark').first.inner_text()=='s'
                page.locator('#trail button').nth(1).press('Enter')
                assert page.locator('#rows tr').count()==1
                assert page.locator('.scroll').evaluate('e=>e.scrollWidth<=e.clientWidth')
                cells=page.locator('#rows td.wrap')
                assert cells.first.bounding_box()['y'] < cells.last.bounding_box()['y']
                assert page.locator('#rows td.wrap').all_inner_texts()==['http://www.bankofcanada.ca/','https://www.bankofcanada.ca/']
                page.locator('#breakdown button[value="Protocol only"]').click()
                assert page.locator('#rows tr').count()==17
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                page.locator('#picks button[value="Canada Post"]').click()
                page.reload()
                page.wait_for_selector('#trail li')
                assert page.input_value('#institution')=='Canada Post'
                page.select_option('#institution','Passport Program')
                assert 'No entry' in page.locator('#trail li').first.inner_text()
                page.select_option('#institution','Canada Revenue Agency')
                assert 'same address' in page.inner_text('#meaning')
                page.locator('#rows button').first.click()
                assert page.input_value('#institution')==page.locator('#rows button').first.inner_text()
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, filters, source evidence, export and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
