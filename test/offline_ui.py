from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852}); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1500)
    for i in range(40):
        st=pg.evaluate("""async()=>{const l=await fetch('precache.json',{cache:'no-store'}).then(r=>r.json()); const c=await caches.open('onus-'+l.v); return [(await c.keys()).length,l.files.length, !!navigator.serviceWorker.controller]}""")
        if st[0]>=st[1]: break
        pg.wait_for_timeout(1000)
    print('caché', st)
    pg.reload(); pg.wait_for_timeout(1500); print('controlada por SW:', pg.evaluate("()=>!!navigator.serviceWorker.controller"))
    ctx.set_offline(True)
    pg.reload(); pg.wait_for_timeout(1500)
    print('offline: título', pg.title(), '| botón Nueva partida:', pg.locator('text=Nueva partida').count())
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500); pg.click('#s-start'); pg.wait_for_timeout(1500)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(2000)
    imgs=pg.evaluate("()=>[...document.images].filter(i=>!i.complete||i.naturalWidth===0).length")
    print('fase', pg.evaluate("()=>window.__ONUS.s.phase"), '| imágenes rotas', imgs)
    pg.click('#m-rules') if pg.locator('#m-rules').count() and pg.locator('#m-rules').is_visible() else None
    r=pg.evaluate("async()=>{const d=await fetch('docs/index.json').then(r=>r.json());const b=await fetch('docs/'+d[0].id+'/pack.jpg').then(r=>r.arrayBuffer());return [d.length,b.byteLength]}")
    print('docs offline', r)
    print('errs',errs); b.close()
