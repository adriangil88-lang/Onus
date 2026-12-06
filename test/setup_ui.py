from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and '404' not in m.text else None)
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500)
    for k in ['fort','river','linea']:
        pg.locator(f'input[data-opt={k}]').check(); pg.wait_for_timeout(300)
    pg.screenshot(path=out+'su_fort.png',full_page=True)
    print('panel fort', pg.locator('select[data-fk]').count())
    pg.select_option('select[data-fk=mat]','piedra'); pg.select_option('select[data-fk=towers]','3'); pg.wait_for_timeout(300)
    print(pg.locator('text=Defensor (Jugador 2)').first.inner_text())
    pg.click('#s-start')
    pg.wait_for_timeout(1500)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(1200)
    st=pg.evaluate("()=>{const s=window.__ONUS.s; return {ph:s.phase, fort:(s.fort||[]).length, br:(s.terrain||[]).filter(q=>q.t==='bridge').length, cfg:s.fortCfg}}")
    print(st); pg.screenshot(path=out+'su_game.png')
    print('errs',errs)
