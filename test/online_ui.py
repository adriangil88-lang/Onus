from playwright.sync_api import sync_playwright
import json, sys
with sync_playwright() as p:
    b=p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns']); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True)
    A=ctx.new_page(); B=ctx.new_page(); errs=[]
    for n,pg in (('A',A),('B',B)):
        pg.on('pageerror',lambda e,n=n: errs.append(n+' PAGEERR '+str(e))); pg.on('console',lambda m,n=n: errs.append(n+' '+m.text) if m.type=='error' and '404' not in m.text and 'STUN' not in m.text and 'ICE' not in m.text else None)
        pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    A.click('#m-online'); A.click('#ol-host'); A.wait_for_selector('#ol-off'); A.wait_for_timeout(6500)
    off=A.input_value('#ol-off'); print('oferta', len(off))
    B.click('#m-online'); B.click('#ol-join'); B.fill('#ol-off',off); B.click('#ol-go'); B.wait_for_selector('#ol-ans',timeout=15000); B.wait_for_timeout(500)
    ans=B.input_value('#ol-ans'); print('respuesta', len(ans))
    A.fill('#ol-ans',ans); A.click('#ol-go'); 
    try: A.wait_for_selector('#ol-cfg',timeout=20000); print('A conectado')
    except Exception as e: print('A no conectó', A.inner_text('#modal')[:300]); print(errs); raise SystemExit
    A.click('#ol-cfg'); A.wait_for_timeout(600); A.click('#s-start'); A.wait_for_timeout(2500)
    st=lambda pg: pg.evaluate("()=>{const s=window.__ONUS.s; return s? {seat:window.__ONUS.seat,ph:s.phase,t:s.turn,act:s.active,ai:s.players.map(p=>p.ai),log:s.log.length,rng:s.rng,n:s.units.length}:null}")
    print('A',st(A)); print('B',st(B))
    for i in range(60):
        for pg in (A,B):
            s=pg.evaluate("()=>{const s=window.__ONUS.s; const a=window.__ONUS; const w=s.phase==='deploy'?s.deployTurn:s.phase==='general'?s.genTurn:s.pending?s.pending.who:s.active; return {mine: w===a.seat, ph:s.phase}}")
            if not s['mine']: continue
            if s['ph']=='deploy' and pg.locator('text=Desplegar auto').count(): pg.click('text=Desplegar auto')
            elif s['ph']=='general':
                pos=pg.evaluate("""()=>{const A=window.__ONUS; const s=A.s; const u=s.units.find(u=>u.owner===s.genTurn&&u.placed); const p=A.view.toScreen(u); const r=document.getElementById('board').getBoundingClientRect(); return [r.left+p.x,r.top+p.y]}"""); pg.mouse.click(pos[0],pos[1])
            else:
                pg.evaluate("()=>{const b=document.querySelector('[data-a=next],[data-a=end],[data-a=fightnext]'); if(b) b.click(); const y=document.getElementById('ev-no'); if(y) y.click(); const c=document.getElementById('et-3'); if(c) c.click()}")
        A.wait_for_timeout(350)
    if len(sys.argv)>1 and sys.argv[1]=='rc':
        A.evaluate("()=>window.__ONUS.online.link.close()"); B.wait_for_timeout(2000)
        print('B ve aviso:', B.locator('#rc-go').count())
        A.evaluate("()=>window.__ONUS.reconnectModal()"); A.click('#rc-go'); A.wait_for_selector('#ol-off'); A.wait_for_timeout(6500)
        off=A.input_value('#ol-off'); B.click('#rc-go'); B.fill('#ol-off',off); B.click('#ol-go'); B.wait_for_selector('#ol-ans',timeout=15000); B.wait_for_timeout(500)
        A.fill('#ol-ans',B.input_value('#ol-ans')); A.click('#ol-go'); A.wait_for_timeout(8000)
        print('modal A oculto', A.evaluate("()=>document.getElementById('modal').hidden"), 'B', B.evaluate("()=>document.getElementById('modal').hidden"))
    sa,sb=st(A),st(B); print('A',sa); print('B',sb)
    H=lambda pg: pg.evaluate("async()=>{const m=await import('./js/net.js'); return m.hashState(window.__ONUS.s)}")
    print('hash',H(A),H(B)); print('MISMO ESTADO:', sa['ph']==sb['ph'] and sa['t']==sb['t'] and sa['log']==sb['log'] and sa['rng']==sb['rng'])
    print('errs',errs); b.close()
