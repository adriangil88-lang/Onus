from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':1280,'height':800}); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and '404' not in m.text else None)
    pg.goto('http://localhost:8765/index.html#demo'); pg.wait_for_timeout(1500)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(1500)
    pos=pg.evaluate("""()=>{const A=window.__ONUS; const u=A.s.units.find(u=>u.owner===0); const p=A.view.toScreen(u); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x,r.top+p.y]}""")
    pg.mouse.click(pos[0],pos[1]); pg.wait_for_timeout(2500)
    # esperar a que la IA juegue y vuelva a tocar al humano
    for i in range(40):
        pg.wait_for_timeout(1500)
        st=pg.evaluate("()=>{const A=window.__ONUS;const s=A.s;return [s.phase,s.active,s.turn,!!(A.lastRec||A.recCur&&A.recCur.items.length), A.recCur&&A.recCur.items.length]}")
        if st[2]>=2 and st[1]==0 and st[3]: break
    print('estado',st)
    pg.click('#b-replay'); pg.wait_for_timeout(1000); print('replayOn',pg.evaluate("()=>window.__ONUS.replayOn")); pg.screenshot(path=out+'rep1.png')
    for i in range(60):
        pg.wait_for_timeout(1000)
        if not pg.evaluate("()=>window.__ONUS.replayOn"): break
    print('replay terminó',not pg.evaluate("()=>window.__ONUS.replayOn"))
    pg.click('#b-slow'); print(pg.inner_text('#b-slow')); pg.click('#b-slow')
    pg.click('#b-undo'); pg.wait_for_timeout(500); print('undo modal:', pg.evaluate("()=>document.getElementById('modal').innerText.slice(0,120)")); pg.screenshot(path=out+'undo1.png')
    pg.keyboard.press('Escape')
    pg.evaluate("()=>{document.getElementById('modal').hidden=true}")
    pg.click('#g-menu'); pg.wait_for_timeout(300); pg.screenshot(path=out+'menu1.png'); print(pg.evaluate("()=>document.getElementById('modal').innerText.slice(0,200)"))
    pg.click('#gm-docs'); pg.wait_for_timeout(800); pg.fill('#dc-q','falange'); pg.click('#dc-go'); pg.wait_for_timeout(800); pg.screenshot(path=out+'docs1.png')
    print('docimg', pg.evaluate("()=>{const i=document.getElementById('dc-img');return i&&i.naturalWidth}"))
    print(pg.evaluate("()=>document.getElementById('modal').innerText.slice(0,300)"))
    print('\n'.join(errs) or 'no errors'); b.close()
