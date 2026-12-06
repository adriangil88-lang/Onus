from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':1280,'height':800}); errs=[]
    pg.on('pageerror',lambda e: errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1000)
    pg.click('#m-new'); pg.wait_for_timeout(500)
    pg.check('input[data-opt=fog]'); pg.click('#s-start'); pg.wait_for_timeout(1500)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(2500)
    for i in range(8):
        pg.wait_for_timeout(600)
    pg.screenshot(path=out+'fog.png')
    print(pg.evaluate("()=>{const s=window.__ONUS.s;return [s.phase,s.cfg.opts,s.units.filter(u=>u.hidden).length,s.units.length]}"))
    print(errs or 'no errors'); b.close()
