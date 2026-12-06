import sys
from playwright.sync_api import sync_playwright
n=int(sys.argv[1]) if len(sys.argv)>1 else 4; w=int(sys.argv[2]) if len(sys.argv)>2 else 1280; h=int(sys.argv[3]) if len(sys.argv)>3 else 800
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':w,'height':h},has_touch=w<900,is_mobile=w<700); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' and '404' not in m.text else None)
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1000)
    pg.click('#m-new'); pg.wait_for_timeout(500)
    pg.click(f'#sv-n button[data-v="{n}"]'); pg.wait_for_timeout(500)
    pg.screenshot(path=out+f'multi_setup{n}.png')
    pg.click('#s-start'); pg.wait_for_timeout(1500)
    pg.evaluate("()=>{const A=window.__ONUS; A.s.players.forEach(p=>{p.ai=p.ai||'medium'}); A.settings.speed=0.05;}")
    pg.evaluate("()=>{window.__ONUS.tick&&window.__ONUS.tick()}")
    for i in range(90):
        pg.wait_for_timeout(1000)
        st=pg.evaluate("()=>{const s=window.__ONUS.s; return {ph:s.phase,act:s.active,turn:s.turn,over:s.over&&s.over.why,np:s.players.length}}")
        if st['over']: break
        if i%15==0: pg.screenshot(path=out+f'multi_play{n}_{i}.png')
    print(st); pg.screenshot(path=out+f'multi_end{n}.png'); print('\n'.join(errs) or 'no errors'); b.close()
