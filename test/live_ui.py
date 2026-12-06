from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html#demo'); pg.wait_for_timeout(1500)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(1500)
    pos=pg.evaluate("""()=>{const A=window.__ONUS; const s=A.s; const u=s.units.find(u=>u.owner===0); const p=A.view.toScreen(u); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x,r.top+p.y]}""")
    pg.mouse.click(pos[0],pos[1]); pg.wait_for_timeout(2000)
    shot=0
    for i in range(80):
        info=pg.evaluate("()=>{const s=window.__ONUS.s; const A=window.__ONUS; return {ph:s.phase,act:s.active,ai:!!s.players[s.active].ai,mv:Object.keys(s.lastMoves||{}).length,fl:Object.keys(A.flash||{}).length,over:!!s.over}}")
        if info['ai'] and (info['fl']>0) and shot<2:
            pg.screenshot(path=out+f'live{shot}.png'); shot+=1; print(info); pg.wait_for_timeout(1200)
        if shot>=2 or info['over']: break
        if not info['ai']:
            for t in ['Fin de activación','Siguiente','Terminar turno','Fin de turno']:
                if pg.locator(f'button:has-text("{t}")').count():
                    try: pg.locator(f'button:has-text("{t}")').first.click(timeout=800); break
                    except Exception: pass
            pg.evaluate("()=>{const A=window.__ONUS; if(A.s.pending) {}}")
        pg.wait_for_timeout(500)
    print('shots',shot,'errs',errs); b.close()
