import sys
from playwright.sync_api import sync_playwright
w=int(sys.argv[1]) if len(sys.argv)>1 else 1280; h=int(sys.argv[2]) if len(sys.argv)>2 else 800
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':w,'height':h},has_touch=w<900,is_mobile=w<700); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and '404' not in m.text else None)
    pg.goto('http://localhost:8765/index.html#demo'); pg.wait_for_timeout(1500)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(1500)
    pg.screenshot(path=out+'f1_general.png')
    # elegir general: tocar una unidad propia
    pos=pg.evaluate("""()=>{const A=window.__ONUS; const s=A.s; const u=s.units.find(u=>u.owner===0); const v=A.view; const p=v.toScreen(u); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x, r.top+p.y, s.phase]}""")
    print(pos)
    pg.mouse.click(pos[0],pos[1]); pg.wait_for_timeout(2500)
    print(pg.evaluate("()=>{const s=window.__ONUS.s; return [s.phase,s.active,s.turn]}"))
    pg.screenshot(path=out+'f2_start.png')
    # esperar turno IA si procede
    pg.wait_for_timeout(6000)
    print(pg.evaluate("()=>{const s=window.__ONUS.s; return [s.phase,s.active,s.turn,s.log.length, s.pending&&s.pending.who]}"))
    pg.screenshot(path=out+'f3_after.png')
    print('\n'.join(errs) or 'no errors'); b.close()
