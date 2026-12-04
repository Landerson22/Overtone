import asyncio,subprocess,sys
from playwright.async_api import async_playwright
W,H=int(sys.argv[1]),int(sys.argv[2])
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8770'],cwd='/home/claude/overtone',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/overtone/test.wav'])
        pg=await b.new_page(viewport={'width':W,'height':H},device_scale_factor=2)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8770/index.html');await asyncio.sleep(0.4)
        if await pg.is_visible('#wOk'): await pg.click('#wOk')
        await pg.click('#micBtn');await asyncio.sleep(4)
        print('scrollH',await pg.evaluate("document.documentElement.scrollHeight"),'innerH',H)
        await pg.screenshot(path=f'/home/claude/s_one_{W}.png')
        await pg.click('#dots button >> nth=2');await asyncio.sleep(1.5);await pg.screenshot(path=f'/home/claude/s_partials_{W}.png')
        await pg.click('#tRaise');await asyncio.sleep(9);await pg.click('#dots button >> nth=0');await asyncio.sleep(1);await pg.screenshot(path=f'/home/claude/s_raise_{W}.png')
        print('ERRORS',errs)
        await b.close()
    srv.terminate()
asyncio.run(main())
