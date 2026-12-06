from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':852,'height':393},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html#demo'); pg.wait_for_timeout(1500)
    print('land:', pg.evaluate("()=>document.body.classList.contains('land')"))
    pg.click('#am-btn') if pg.locator('#am-btn').is_visible() else print('am-btn oculto (menú)')
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(1500)
    pos=pg.evaluate("""()=>{const A=window.__ONUS; const s=A.s; const u=s.units.find(u=>u.owner===s.genTurn&&u.placed); const p=A.view.toScreen(u); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x,r.top+p.y]}""")
    pg.mouse.click(pos[0],pos[1]); pg.wait_for_timeout(2500)
    print('board', pg.evaluate("()=>{const r=document.getElementById('board').getBoundingClientRect(); return [r.width,r.height]}"), 'dock visible', pg.locator('#dock').is_visible())
    pg.screenshot(path=out+'land1.png')
    pg.click('#am-btn'); pg.wait_for_timeout(300); print('items', pg.locator('.am-it').count()); pg.screenshot(path=out+'land2.png')
    pg.click('.am-it >> nth=0'); pg.wait_for_timeout(300)
    pg.set_viewport_size({'width':393,'height':852}); pg.wait_for_timeout(600)
    print('portrait land class:', pg.evaluate("()=>document.body.classList.contains('land')"), 'dock', pg.locator('#dock').is_visible())
    print('errs',errs); b.close()
