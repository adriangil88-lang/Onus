from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500); pg.click('#sv-n button[data-v="3"]'); pg.wait_for_timeout(500)
    print('ctl', pg.evaluate("()=>window.__ONUS && 1"))
    pg.click('#s-start'); pg.wait_for_timeout(1500)
    print(pg.evaluate("()=>{const s=window.__ONUS.s; return {n:s.players.length, ai:s.players.map(p=>!!p.ai), team:s.team}}"))
    pg.evaluate("()=>{window.__ONUS.s.players[0].ai='easy'}")
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(2500)
    seen=set(); shots=0
    for i in range(300):
        info=pg.evaluate("()=>{const s=window.__ONUS.s; const A=window.__ONUS; return {act:s.active,ai:!!s.players[s.active].ai,fl:Object.keys(A.flash||{}).length,gen:s.phase==='general',over:!!s.over,by:Object.keys(s.prevMarksBy||{})}}")
        if info['gen']:
            pos=pg.evaluate("""()=>{const A=window.__ONUS; const s=A.s; const u=s.units.find(u=>u.owner===s.genTurn&&u.placed); const p=A.view.toScreen(u); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x,r.top+p.y]}""")
            pg.mouse.click(pos[0],pos[1]); pg.wait_for_timeout(1500); continue
        if info['ai'] and info['fl']>0: seen.add(info['act']); 
        if len(seen)>=2 and shots<1: pg.screenshot(path=out+'live3.png'); shots=1; print('by',info['by'])
        if len(seen)>=2 and shots: break
        if not info['ai']:
            pg.evaluate("()=>{const b=document.querySelector('[data-a=next],[data-a=endturn],[data-a=end]'); if(b) b.click()}")
        pg.wait_for_timeout(300)
    print('IAs vistas',seen,'errs',errs); b.close()
