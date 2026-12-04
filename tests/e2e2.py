import asyncio,subprocess
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8766'],cwd='/home/claude/overtone',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/overtone/test2.wav'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8766/index.html');await asyncio.sleep(0.4)
        if await pg.is_visible('#wOk'): await pg.click('#wOk')
        await pg.click('#micBtn')
        uni=False
        for i in range(44):
            await asyncio.sleep(0.5)
            if i==11 and not uni: await pg.click('#tUni'); uni=True
            if i==20: await pg.click('#tUni'); uni=False
            t=await pg.evaluate("[document.getElementById('noteName').textContent,document.getElementById('muteTxt').textContent,document.getElementById('centsTxt').textContent,document.getElementById('hintTxt').textContent,document.getElementById('beatTxt').textContent+' '+document.getElementById('beatSub').textContent,document.querySelector('.learnTxt').textContent.slice(0,40)].join(' | ')")
            print(round(i*0.5,1),'U' if uni else ' ',t)
            if i==16: await pg.screenshot(path='/home/claude/shot_uni.png')
        print('ERRORS',errs)
        await b.close()
    srv.terminate()
asyncio.run(main())
