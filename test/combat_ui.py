from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and '404' not in m.text else None)
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500)
    pg.locator('input[data-opt=fort]').check(); pg.wait_for_timeout(300)
    pg.click('#s-start'); pg.wait_for_timeout(1200); pg.click('text=Desplegar auto'); pg.wait_for_timeout(1000)
    # humano = jugador 0 (atacante). Colocar un infante con ariete junto a la muralla, fase de combate
    pg.evaluate("""()=>{const A=window.__ONUS,s=A.s,D=A.D; s.units.forEach(x=>{x.placed=true;x.hidden=false});
      if(!s.genPlaced||!s.genPlaced.every(Boolean)){ } }""")
    ph=pg.evaluate("()=>window.__ONUS.s.phase"); print('fase',ph)
    pg.evaluate("""()=>{const A=window.__ONUS,s=A.s,D=A.D; s.phase='combat'; s.active=0; s.pending=null; s.turn=3;
      const wall=s.fort.find(q=>q.t==='wall'); const u=s.units.find(x=>x.owner===0&&x.ram)||s.units.find(x=>x.owner===0&&!D.units[x.card].mounted&&!D.units[x.card].art&&!D.units[x.card].shooter&&!x.gen);
      u.ram=true; u.x=wall.x+wall.w/2; u.y=wall.y+wall.h+0.9+0.1; u.a=-Math.PI/2; u.st='ok'; u.act=true; u.fought=false; u.ordered=true; A.ui.sel=u.id; window.__u=u.id; }""")
    pg.evaluate("()=>window.__ONUS.refresh && window.__ONUS.refresh()"); pg.wait_for_timeout(500)
    print('tools combate:', pg.evaluate("()=>[...document.querySelectorAll('#tools button')].map(b=>b.textContent)"))
    pg.screenshot(path=out+'st_combat.png')
    btn=pg.locator('#tools button', has_text='Atacar').first
    if btn.count():
        btn.click(); pg.wait_for_timeout(600); print('log:', pg.evaluate("()=>window.__ONUS.s.log.slice(-2).map(l=>l.msg)"))
    print('errs',errs); b.close()
