from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':393,'height':852},has_touch=True,is_mobile=True); pg=ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append('PAGEERR '+str(e)))
    pg.goto('http://localhost:8765/index.html'); pg.wait_for_timeout(1800)
    pg.click('#m-camp'); pg.wait_for_timeout(700)
    pg.click('[data-c=hispania][data-o="0"]'); pg.wait_for_timeout(500)
    pg.click('#cp-go'); pg.wait_for_timeout(900)
    print(pg.evaluate("()=>document.querySelector('#sv-scen').value"))
    print(pg.evaluate("()=>document.querySelector('#sv-scen').parentElement.parentElement.innerText.slice(0,600)"))
    pg.screenshot(path='/tmp/sh/tesino.png')
    pg.click('#s-start'); pg.wait_for_timeout(1000)
    pg.evaluate("()=>[...document.querySelectorAll('button')].find(x=>/Desplegar auto/.test(x.textContent))?.click()"); pg.wait_for_timeout(2500)
    print('errs',errs); b.close()
