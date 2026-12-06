import sys, json
from playwright.sync_api import sync_playwright
name=sys.argv[1] if len(sys.argv)>1 else 'menu'; w=int(sys.argv[2]) if len(sys.argv)>2 else 1280; h=int(sys.argv[3]) if len(sys.argv)>3 else 800
hsh=sys.argv[4] if len(sys.argv)>4 else ''; wait=int(sys.argv[5]) if len(sys.argv)>5 else 1500; js=sys.argv[6] if len(sys.argv)>6 else ''
out='/tmp/claude-0/-home-claude/8b23523f-a892-5e75-b493-d60bb1a1d55e/scratchpad/'
with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,has_touch=w<900,is_mobile=w<700)
    pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e))); pg.on('console',lambda m: errs.append('CONSOLE '+m.text) if m.type=='error' else None)
    pg.goto('http://localhost:8765/index.html'+hsh); pg.wait_for_timeout(wait)
    if js:
        r=pg.evaluate(js); print('JS:',r); pg.wait_for_timeout(800)
    pg.screenshot(path=out+name+'.png')
    print('\n'.join(errs) or 'no errors')
    b.close()
