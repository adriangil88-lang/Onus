from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1200)
    pg.evaluate("()=>{localStorage.clear()}"); pg.reload(); pg.wait_for_timeout(1000)
    pg.click('text=Nueva partida'); pg.wait_for_timeout(500)
    pg.select_option('#s-level','hard') if pg.locator('#s-level').count() else None
    pg.click('#s-start'); pg.wait_for_timeout(1200)
    pg.click('text=Desplegar auto'); pg.wait_for_timeout(2500)
    r=pg.evaluate("""()=>{const A=window.__ONUS; const base=A.used.W; const e0=A.opp.eff();
      A.oppLive={charge:0,shoot:30,move:30}; const e1=A.opp.eff(); const n1=A.opp.now();
      A.oppLive={charge:40,shoot:5,move:15}; const e2=A.opp.eff();
      A.oppLive={charge:2,shoot:2,move:40}; const e3=A.opp.eff();
      A.oppLive={charge:40,shoot:5,move:15}; A.opp.commit(); const pr=A.opp.profile();
      const d=(a,b)=>Object.keys(a).filter(k=>Math.abs(a[k]-b[k])>1e-6).map(k=>k+':'+(b[k]/a[k]).toFixed(2)).join(' ');
      return {level:A.level, none:d(base,e0), shooter:d(base,e1), aggressive:d(base,e2), passive:d(base,e3), shootRatio:n1.shoot, prof:pr}}""")
    print(json.dumps(r,indent=1,ensure_ascii=False)); print('phase', pg.evaluate("()=>window.__ONUS.s.phase"), 'errs', errs); b.close()
