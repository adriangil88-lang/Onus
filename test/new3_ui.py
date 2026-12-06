from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html#demo'); pg.wait_for_timeout(1500)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(1500)
    pg.screenshot(path=out+'m1.png')
    pg.click('#g-menu'); pg.wait_for_timeout(300); pg.click('#gm-docs'); pg.wait_for_timeout(800); pg.screenshot(path=out+'m2.png')
    print('\n'.join(errs) or 'no errors'); b.close()
