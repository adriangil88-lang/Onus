from playwright.sync_api import sync_playwright
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and '404' not in m.text else None)
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500)
    for k in ['fort','river']: pg.locator(f'input[data-opt={k}]').check(); pg.wait_for_timeout(200)
    pg.click('#s-start'); pg.wait_for_timeout(1200); pg.click('text=Desplegar auto'); pg.wait_for_timeout(1000)
    # saltar a disparo con un cañón artificial junto al puente
    r=pg.evaluate("""()=>{const A=window.__ONUS,s=A.s,D=A.D; const br=s.terrain.find(q=>q.t==='bridge'); const u=s.units.find(x=>x.owner===0);
      D.units[u.card? u.card : Object.keys(D.units)[0]]; const key=Object.keys(D.units).find(k=>D.units[k].art); 
      return {key, ph:s.phase, uid:u.id, brx:br.x, bry:br.y}}""")
    print(r)
    pg.evaluate("""()=>{const A=window.__ONUS,s=A.s,D=A.D; const br=s.terrain.find(q=>q.t==='bridge'); const u=s.units.find(x=>x.owner===0); const art=Object.values(D.units).find(k=>k.art);
      s.units.forEach(x=>{x.placed=true;x.hidden=false}); s.phase='shooting'; s.active=0; s.pending=null; u.card=art.id; u.x=br.x+1.2; u.y=br.y+br.h+3.5; u.a=-Math.PI/2; u.st='ok'; u.shot=false; u.noShoot=false; u.act=true;
      window.__tmp={id:u.id}; if(A.ui) A.ui.sel=u.id; }""")
    print(pg.evaluate("()=>{const A=window.__ONUS; return Object.keys(A.D.units).slice(0,3)+''}"))
    pg.evaluate("()=>{window.__ONUS.refresh&&window.__ONUS.refresh()}"); pg.wait_for_timeout(500)
    print('tools:', pg.evaluate("()=>[...document.querySelectorAll('#tools button')].map(b=>b.textContent)"))
    pg.screenshot(path=out+'st_bridge.png')
    pg.locator('#tools button').first.click(); pg.wait_for_timeout(600)
    print('log:', pg.evaluate("()=>{const s=window.__ONUS.s; return s.log.slice(-2).map(l=>l.msg)}"))
    pg.screenshot(path=out+'st_bridge2.png')
    errs and print(errs)
    b.close()
