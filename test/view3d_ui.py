from playwright.sync_api import sync_playwright
import time
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1800)
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500)
    pg.evaluate("()=>{const b=[...document.querySelectorAll('#sv-ter button')]; }")
    pg.click('#s-start'); pg.wait_for_timeout(1200)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(2500)
    pg.wait_for_timeout(1500); pg.screenshot(path='/tmp/sh/d_3d.png')
    t=pg.evaluate("()=>{const A=window.__ONUS; const t0=performance.now(); for(let i=0;i<5;i++) A.draw(); return (performance.now()-t0)/5}"); print('ms/frame',round(t))
    pg.wait_for_timeout(800); pg.screenshot(path='/tmp/sh/d_3d_rot.png')
    # picking: tap sobre una ficha propia
    r=pg.evaluate("()=>{const A=window.__ONUS; const v=A.view; const u=A.s.units.find(x=>x.owner===0&&x.placed); const p=v.toScreen(u); const w=v.toWorld(p.x,p.y); return {dx:Math.abs(w.x-u.x),dy:Math.abs(w.y-u.y)}}"); print('roundtrip',r)
    print('errs',errs); b.close()
