import asyncio,subprocess
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8768'],cwd='/home/claude/overtone',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/overtone/test.wav','--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8768/index.html');await asyncio.sleep(0.4)
        if await pg.is_visible('#wOk'): await pg.click('#wOk')
        # setup structure
        await pg.click('nav button[data-v=setup]')
        await pg.select_option('#brk','28');await pg.select_option('#plain','32');await pg.select_option('.strut[data-i="0"]','61')
        await asyncio.sleep(0.5);await pg.screenshot(path='/home/claude/s_setup.png',full_page=True)
        await pg.click('nav button[data-v=tune]');await pg.click('#micBtn')
        await asyncio.sleep(3)
        # exclude a partial on A4
        print('chips',await pg.evaluate("document.getElementById('chips').textContent"))
        await pg.click('#chips .chip >> nth=1');await asyncio.sleep(1.5)
        print('chips after',await pg.evaluate("document.getElementById('chips').textContent"))
        await pg.click('#nUp');await asyncio.sleep(0.3);print(await pg.evaluate("document.getElementById('nudgeTxt').textContent+' | '+document.getElementById('noteMeta').textContent"))
        await pg.click('#tRaise')
        await asyncio.sleep(8)
        print('raise meta',await pg.evaluate("document.getElementById('noteMeta').textContent"))
        await pg.screenshot(path='/home/claude/s_tune.png',full_page=True)
        await pg.click('#tFs');await asyncio.sleep(1);await pg.screenshot(path='/home/claude/s_fs.png');await pg.click('#fs')
        await pg.click('#tTone');await asyncio.sleep(1);print('tone',await pg.evaluate("document.getElementById('hintTxt').textContent"));await pg.click('#tTone')
        await pg.click('nav button[data-v=curve]');await asyncio.sleep(0.8);await pg.screenshot(path='/home/claude/s_curve.png',full_page=True)
        await pg.click('nav button[data-v=measure]');await asyncio.sleep(0.8);await pg.screenshot(path='/home/claude/s_measure.png',full_page=True)
        print('ERRORS',errs)
        await b.close()
    srv.terminate()
asyncio.run(main())
