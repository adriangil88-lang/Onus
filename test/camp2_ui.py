import sys
from playwright.sync_api import sync_playwright
cid=sys.argv[1] if len(sys.argv)>1 else 'medicas'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1800)
    pg.click('#m-camp'); pg.wait_for_timeout(700)
    pg.click(f'[data-o2="{cid}"]'); pg.wait_for_timeout(600)
    for i in range(3):
        print('campaign-new?', pg.evaluate("()=>!!document.querySelector('#ca-ok')"))
        if pg.evaluate("()=>!!document.querySelector('#ca-ok')"): pg.click('#ca-ok'); pg.wait_for_timeout(700)
    pg.screenshot(path=f'/tmp/sh/c2_{cid}_hub.png')
    pg.click('#ch-go'); pg.wait_for_timeout(700)
    if pg.evaluate("()=>!!document.querySelector('#gr-ok')"): print('refuerzos'); pg.click('#gr-ok'); pg.wait_for_timeout(500)
    pg.screenshot(path=f'/tmp/sh/c2_{cid}_prep.png')
    print('prep', pg.evaluate("()=>!!document.querySelector('#cp-go')"), pg.evaluate("()=>document.querySelector('#modal')?.innerText.slice(0,220)"))
    pg.click('#cp-go'); pg.wait_for_timeout(1500)
    print('toast/modal', pg.evaluate("()=>document.querySelector('#modal')?.innerText.slice(0,160)"))
    pg.screenshot(path=f'/tmp/sh/c2_{cid}_game.png')
    print('errs',errs); b.close()
