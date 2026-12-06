from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and '404' not in m.text else None)
    for attempt in range(8):
        pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
        pg.click('text=Nueva partida'); pg.wait_for_timeout(500)
        for k in ['atalayas','defenses']: pg.locator(f'input[data-opt={k}]').check(); pg.wait_for_timeout(200)
        pg.click('#s-start'); pg.wait_for_timeout(1200); pg.click('text=Desplegar auto'); pg.wait_for_timeout(1000)
        if pg.evaluate("()=>(window.__ONUS.s.fort||[]).length")>0: break
    print('fort', pg.evaluate("()=>(window.__ONUS.s.fort||[]).length"))
    pg.evaluate("""()=>{const A=window.__ONUS,s=A.s,D=A.D; const G=null; const q=(s.fort||[])[0]; if(!q) return;
      s.units.forEach(x=>{x.placed=true;x.hidden=false}); s.terrain=s.terrain.filter(t=>t.t!=='abrojos'); s.phase='movement'; s.active=0; s.pending=null; s.turn=3;
      const u=s.units.find(x=>x.owner===0&&!D.units[x.card].mounted&&!D.units[x.card].art&&!x.gen); s.units.forEach(x=>{ if(x!==u&&Math.abs(x.x-q.x)<5&&Math.abs(x.y-q.y)<5){x.x=-40;x.y=-40;} });
      u.x=q.x+q.w/2; u.y=q.y+q.h/2+0.65+0.635+0.2; u.a=-Math.PI/2; u.st='ok'; u.act=true; u.mode=null; u.moved=0; u.noMove=false; A.ui.sel=u.id; window.__u=u.id; }""")
    pg.evaluate("()=>window.__ONUS.refresh && window.__ONUS.refresh()"); pg.wait_for_timeout(500)
    print('tools:', pg.evaluate("()=>[...document.querySelectorAll('#tools button')].map(b=>b.textContent)"))
    pg.screenshot(path=out+'at_ui.png')
    btn=pg.locator('#tools button', has_text='Entrar en').first
    if btn.count():
        btn.click(); pg.wait_for_timeout(600); print('log:', pg.evaluate("()=>window.__ONUS.s.log.slice(-1).map(l=>l.msg)"))
    # abrojos
    pg.evaluate("""()=>{const A=window.__ONUS,s=A.s; const u=s.units.find(x=>x.id===window.__u); u.garr=null; u.x=7; u.y=14; u.a=-Math.PI/2; u.act=true; u.mode=null; u.moved=0; u.noMove=false; s.terrain.push({t:'abrojos',x:6,y:12.3,w:2.4,h:0.9}); A.ui.sel=u.id; }""")
    pos=pg.evaluate("()=>{const A=window.__ONUS; const u=A.s.units.find(x=>x.id===window.__u); const p=A.view.toScreen(u); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x, r.top+p.y]}")
    pg.mouse.click(pos[0],pos[1]); pg.wait_for_timeout(500)
    print('tools2:', pg.evaluate("()=>[...document.querySelectorAll('#tools button')].map(b=>b.textContent)"))
    print('errs',errs); b.close()
