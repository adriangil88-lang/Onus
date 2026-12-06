import sys
from playwright.sync_api import sync_playwright
w=int(sys.argv[1]) if len(sys.argv)>1 else 1280; h=int(sys.argv[2]) if len(sys.argv)>2 else 800
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':w,'height':h},has_touch=w<900,is_mobile=w<700); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and '404' not in m.text else None)
    pg.goto('http://localhost:8765/index.html#demo'); pg.wait_for_timeout(1200)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(1200)
    def clickunit(pred):
        pos=pg.evaluate("""(pred)=>{const A=window.__ONUS; const s=A.s; const u=s.units.find(u=>eval(pred)); const p=A.view.toScreen(u); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x, r.top+p.y, u.id]}""",pred)
        pg.mouse.click(pos[0],pos[1]); return pos[2]
    clickunit("u.owner===0")
    pg.wait_for_timeout(9000)
    print(pg.evaluate("()=>{const s=window.__ONUS.s; return [s.phase,s.active,s.turn]}"))
    pg.evaluate("""()=>{const A=window.__ONUS; const s=A.s; const D=A.D; const idx=D.deck.findIndex(c=>c[0]==='movilizacion-total'); s.players[0].hand.unshift(idx); A.refresh();}""")
    pg.wait_for_timeout(300)
    pg.click('#hand .acard:first-child'); pg.wait_for_timeout(300)
    pg.screenshot(path=out+'g1_card.png')
    pg.click('#cm-play'); pg.wait_for_timeout(500)
    print(pg.evaluate("()=>{const s=window.__ONUS.s; return [s.phase, s.units.filter(u=>u.owner===0&&u.act).length]}"))
    pg.click('#actions >> text=Fin de activación'); pg.wait_for_timeout(500)
    print(pg.evaluate("()=>{const s=window.__ONUS.s; return [s.phase]}"))
    # seleccionar una unidad activa (Equites)
    uid=clickunit("u.owner===0 && u.act && s.units.indexOf(u)===0")
    pg.wait_for_timeout(600); pg.screenshot(path=out+'g2_select.png')
    print(pg.evaluate("()=>{const A=window.__ONUS; return [A.ui.sel,A.ui.tool,A.ui.opts.length, A.ui.opts.filter(o=>o.kind==='move').length, A.ui.opts.filter(o=>o.kind==='charge').length]}"))
    # tocar un punto de movimiento: primera opción
    pos=pg.evaluate("""()=>{const A=window.__ONUS; const o=A.ui.opts.filter(o=>o.kind==='move').sort((a,b)=>b.cost-a.cost)[0]; const p=A.view.toScreen(o.pose); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x, r.top+p.y]}""")
    pg.mouse.click(pos[0],pos[1]); pg.wait_for_timeout(400); pg.screenshot(path=out+'g3_preview.png')
    pg.click('#tools >> text=Confirmar'); pg.wait_for_timeout(900); pg.screenshot(path=out+'g4_moved.png')
    print(pg.evaluate("()=>{const A=window.__ONUS; const s=A.s; const u=s.units.find(u=>u.id===A.ui.sel); return [u&&u.mode,u&&u.mvLeft]}"))
    print('\n'.join(errs) or 'no errors'); b.close()
