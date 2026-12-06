from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    pg.click('#m-rules'); pg.wait_for_timeout(600)
    print('titulo', pg.inner_text('#modal h3'), '| libros', pg.locator('#rl-b button').count(), '| toc', pg.locator('#rl-toc option').count())
    pg.click('#rl-next'); pg.wait_for_timeout(200); print(pg.inner_text('.btns span'))
    pg.fill('#rl-q','marcha forzada'); pg.dispatch_event('#rl-q','change'); pg.wait_for_timeout(400)
    print('resultados', pg.locator('.rres').count(), pg.locator('mark').count())
    pg.screenshot(path='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/rules_search.png')
    pg.locator('.rres').first.click(); pg.wait_for_timeout(300)
    print(pg.inner_text('.btns span')); pg.click('#rl-quick'); print(pg.inner_text('#modal h3'))
    print('errs',errs); b.close()
