import asyncio,subprocess,os
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8765'],cwd='/home/claude/overtone',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/overtone/test.wav','--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
        await pg.goto('http://localhost:8765/index.html');await asyncio.sleep(0.4)
        if await pg.is_visible('#wOk'): await pg.click('#wOk')
        await pg.click('#micBtn')
        for i in range(10):
            await asyncio.sleep(1)
            t=await pg.evaluate("document.getElementById('noteName').textContent+' | '+document.getElementById('centsTxt').textContent+' | '+document.getElementById('chips').textContent")
            print(i,t)
        await pg.screenshot(path='/home/claude/shot_tune.png',full_page=True)
        await pg.click('nav button[data-v=measure]');await asyncio.sleep(6)
        print(await pg.evaluate("document.getElementById('mStatus').textContent+' '+JSON.stringify(JSON.parse(localStorage.getItem('overtone.v1.current')).measured)"))
        await pg.screenshot(path='/home/claude/shot_measure.png',full_page=True)
        await pg.click('nav button[data-v=curve]');await asyncio.sleep(1)
        await pg.screenshot(path='/home/claude/shot_curve.png',full_page=True)
        print('ERRORS',errs)
        await b.close()
    srv.terminate()
asyncio.run(main())
