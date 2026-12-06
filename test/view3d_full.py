from playwright.sync_api import sync_playwright
import sys
vp=(393,852) if len(sys.argv)<2 else tuple(map(int,sys.argv[1].split('x')))
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':vp[0],'height':vp[1]},has_touch=True,is_mobile=True,device_scale_factor=2); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1800)
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500)
    pg.click('text=Bosques, colinas y lagos'); pg.click('details.opts summary'); pg.wait_for_timeout(200)
    for t in ['Río con vado y puente','Zanjas, barricadas y abrojos','Fortaleza (el rival defiende)']: pg.click('text='+t)
    pg.click('#s-start'); pg.wait_for_timeout(1500)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(2500)
    pg.wait_for_timeout(1500)
    pg.screenshot(path='/tmp/sh/f_%dx%d.png'%vp)
    print('terreno',pg.evaluate("()=>[...new Set(window.__ONUS.s.terrain.map(q=>q.t))].join(',')"),'rams',pg.evaluate("()=>window.__ONUS.s.units.filter(u=>u.ram).length"))
    print(errs); b.close()
