import sys
from playwright.sync_api import sync_playwright
w=int(sys.argv[1]) if len(sys.argv)>1 else 1280; h=int(sys.argv[2]) if len(sys.argv)>2 else 800
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':w,'height':h},has_touch=w<900,is_mobile=w<700); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and '404' not in m.text else None)
    pg.goto('http://localhost:8765/index.html#demo'); pg.wait_for_timeout(1200)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(800)
    pos=pg.evaluate("""()=>{const A=window.__ONUS; const s=A.s; const u=s.units.find(u=>u.owner===0); const p=A.view.toScreen(u); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x, r.top+p.y]}""")
    pg.mouse.click(pos[0],pos[1])
    seen=set()
    for i in range(160):
        pg.wait_for_timeout(450)
        st=pg.evaluate("()=>{const A=window.__ONUS; const s=A.s; return {ph:s.phase,act:s.active,turn:s.turn,over:!!s.over,pend:s.pending?s.pending.who:null,modal:!document.getElementById('modal').hidden,mt:document.querySelector('#modal h3')?.textContent||''}}")
        key=(st['turn'],st['ph'])
        if st['over']: print('OVER',st); break
        if st['modal']:
            t=st['mt']
            if 'Combate' in t or 'Disparo' in t or '⚔' in t or '🏹' in t:
                if ('ev', st['turn']) not in seen: pg.screenshot(path=out+'h_event.png'); seen.add(('ev',st['turn']))
                if pg.locator('#ev-h .acard').count()>0 and i%3==0:
                    pg.locator('#ev-h .acard').first.click(); pg.click('#ev-yes')
                else: pg.click('#ev-no')
            elif 'Fin de turno' in t:
                pg.screenshot(path=out+'h_end.png'); pg.click('#et-3')
            elif 'Descartar' in t:
                pg.screenshot(path=out+'h_discard.png')
                need=pg.evaluate("()=>{const m=document.querySelector('#dm-ok'); return m?m.textContent:''}")
                import re
                n=re.search(r'/(\d+)',need); n=int(n.group(1)) if n else 1
                cards=pg.locator('#dm-h .acard')
                for k in range(n): cards.nth(k).click()
                pg.click('#dm-ok')
            elif 'Elige el combate' in t:
                pg.locator('#modal [data-i]').first.click()
            elif 'Disparar' in t:
                pg.click('#sh-y')
            else:
                print('modal?',t); pg.evaluate("document.getElementById('modal').hidden=true")
            continue
        if st['act']==0 and st['pend'] in (None,0):
            ph=st['ph']
            if ph=='activation' and ('a',st['turn']) not in seen:
                seen.add(('a',st['turn']))
                # jugar una orden de activación si la hay
                ok=pg.evaluate("""()=>{const A=window.__ONUS; const s=A.s; const D=A.D; const h=s.players[0].hand; const i=h.findIndex(c=>['movilizacion-total','movilizacion-general','movilizacion','tanteo','escaramuza','avance-caballeria'].includes(D.deck[c][0])); if(i<0) return null; return h[i];}""")
                if ok is not None:
                    pg.evaluate("(c)=>{const A=window.__ONUS; const D=A.D; const s=A.s; const ord=D.deck[c][0]; const el=[...document.querySelectorAll('#hand .acard')].find(e=>e.dataset.c==c); el.click();}", ok)
                    pg.wait_for_timeout(200)
                    if pg.locator('#cm-play').count(): pg.click('#cm-play'); pg.wait_for_timeout(300)
                    # si está en modo orden, elegir primeras unidades y confirmar
                    tool=pg.evaluate("()=>window.__ONUS.ui.tool")
                    if tool=='order':
                        els=pg.evaluate("()=>window.__ONUS.ui.orderElig")
                        for uid in els[:3]:
                            pos=pg.evaluate("""(id)=>{const A=window.__ONUS; const u=A.s.units.find(u=>u.id===id); const p=A.view.toScreen(u); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x, r.top+p.y]}""",uid)
                            pg.mouse.click(pos[0],pos[1]); pg.wait_for_timeout(100)
                        pg.click('#tools >> text=Confirmar'); pg.wait_for_timeout(300)
            btn=pg.locator('#actions .btn')
            if btn.count():
                t=btn.first.text_content()
                try: btn.first.click(timeout=1500)
                except Exception as e: print('clickfail',t)
        # IA o espera
    print(pg.evaluate("()=>{const s=window.__ONUS.s; return [s.phase,s.active,s.turn,s.over&&s.over.why]}"))
    pg.screenshot(path=out+'h_final.png')
    print('\n'.join(errs) or 'no errors'); b.close()
