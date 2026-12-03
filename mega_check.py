cd "C:/Users/AAKASH/AppData/Local/hermes/cache/scratch" && python << 'PYEOF'
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=['--no-sandbox'])
    pg = b.new_page(viewport={'width':1280,'height':800})
    pg.goto('https://aakashyadav296.github.io/wp-support-services/index.html', wait_until='networkidle', timeout=60000)
    pg.click('.mega-trigger', timeout=8000)
    pg.wait_for_timeout(900)
    pg.screenshot(path='mega_open.png')
    m = pg.evaluate("""() => {
        const inner = document.querySelector('.mega-inner');
        const ov = document.querySelector('.mega-overlay');
        return {
            overlayScrollH: ov.scrollHeight,
            overlayClientH: ov.clientHeight,
            innerH: inner ? inner.getBoundingClientRect().height : 0,
            viewport: window.innerHeight,
            needsScroll: ov.scrollHeight > ov.clientHeight + 2
        };
    }""")
    print("mega menu fit check:", m)
    b.close()
PYEOF
