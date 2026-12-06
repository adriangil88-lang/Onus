from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    pg.click('#m-settings'); pg.check('#st-confirm'); pg.click('#st-ok')
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500)
    pg.click('#s-start'); pg.wait_for_timeout(1200)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(1200)
    print('modal tras despliegue auto:', pg.locator('#cf-yes').count())
    if pg.locator('#cf-no').count():
        pg.click('#cf-no'); print('fase tras cancelar:', pg.evaluate("()=>window.__ONUS.s.phase"))
        pg.click('text=Desplegar auto'); pg.wait_for_timeout(500); pg.click('#cf-yes'); pg.wait_for_timeout(1500)
        print('fase tras confirmar:', pg.evaluate("()=>window.__ONUS.s.phase"))
    print('errs',errs); b.close()
