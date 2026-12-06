from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and '404' not in m.text else None)
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500)
    pg.click('#sv-n button[data-v="4"]'); pg.wait_for_timeout(500)
    print('casillas:', pg.evaluate("()=>[...document.querySelectorAll('input[data-opt]')].map(i=>i.dataset.opt).join(',')"))
    print('general adicional selects:', pg.locator('select[data-k=gen2]').count())
    pg.locator('input[data-opt=ffa]').check(); pg.wait_for_timeout(400)
    print('botones Bando visibles en FFA:', pg.locator('[data-a=team]').count())
    pg.screenshot(path=out+'nu_setup.png', full_page=True)
    pg.click('#s-start'); pg.wait_for_timeout(1500)
    st=pg.evaluate("()=>{const s=window.__ONUS.s; return {n:s.players.length, team:s.team, side:s.side, ph:s.phase}}"); print(st)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(1500)
    pg.screenshot(path=out+'nu_ffa.png')
    print('errs',errs); b.close()
