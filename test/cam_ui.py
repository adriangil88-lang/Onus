from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True); pg=c.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1500); pg.click('text=Nueva partida'); pg.click('#s-start'); pg.wait_for_timeout(1000); pg.click('text=Desplegar auto'); pg.wait_for_timeout(2000)
    drag="""([dx,dy])=>{const cv=document.querySelector('#board'),bb=cv.getBoundingClientRect(),v=window.__ONUS.view;cv.setPointerCapture=()=>{};const ev=(t,x,y)=>cv.dispatchEvent(new PointerEvent(t,{pointerId:1,clientX:bb.left+x,clientY:bb.top+y,bubbles:true,pointerType:'touch'}));const x=bb.width/2,y=bb.height/2,a={px:v.px,py:v.py,pitch:v.pitch};ev('pointerdown',x,y);for(let i=1;i<=6;i++)ev('pointermove',x+dx*i/6,y+dy*i/6);ev('pointerup',x+dx,y+dy);return {dpx:v.px-a.px,dpy:v.py-a.py,dpitch:v.pitch-a.pitch}}"""
    print('ninguno',pg.evaluate(drag,[40,40]))
    pg.click('#b-pan'); print('pan',pg.evaluate(drag,[40,40]))
    pg.click('#b-tilt'); print('exclusivos',pg.evaluate("()=>[document.querySelector('#b-pan').classList.contains('on'),document.querySelector('#b-tilt').classList.contains('on')]"))
    print('tilt+giro',pg.evaluate(drag,[40,40]), pg.evaluate('()=>window.__ONUS.view.yaw'))
    pg.click('#b-tilt'); print('off',pg.evaluate(drag,[40,40]),errs); b.close()
