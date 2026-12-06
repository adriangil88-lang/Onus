from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    pg.click('#m-settings'); pg.check('#st-confirm'); pg.click('#st-ok')
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500); pg.click('#s-start'); pg.wait_for_timeout(1200)
    pg.click('#b-faq'); pg.wait_for_timeout(500); print('FAQ despliegue:', pg.inner_text('#modal h3')); pg.click('#fq-ok')
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(500); pg.click('#cf-faq'); pg.wait_for_timeout(500); print('FAQ desde confirmar:', pg.inner_text('#modal h3')); pg.click('#fq-ok'); print('vuelve a confirmar:', pg.locator('#cf-yes').count()); pg.click('#cf-yes'); pg.wait_for_timeout(800)
    # forzar fase de movimiento por estado para probar contextos
    for ph in ['movement','shooting','combat','activation']:
        pg.evaluate(f"()=>{{window.__ONUS.s.phase='{ph}'}}"); pg.click('#b-faq'); pg.wait_for_timeout(400)
        print(ph,'->',pg.inner_text('#modal h3'),'| secciones:',pg.locator('#modal [data-pg]').count(), '| chars', len(pg.inner_text('#modal')))
        if ph=='movement': pg.screenshot(path=out+'faq.png')
        pg.click('#fq-ok')
    print('errs',errs); b.close()
