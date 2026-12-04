# Plays speaker_off.wav as the mic and logs which note/cents Overtone shows every 0.25 s.
import asyncio,subprocess,sys,json
from playwright.async_api import async_playwright
async def main():
    srv=subprocess.Popen(['python3','-m','http.server','8776'],cwd='/home/claude/overtone',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture=/home/claude/overtone/speaker_off.wav'])
        pg=await b.new_page(viewport={'width':412,'height':860});errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8776/index.html');await asyncio.sleep(0.4)
        if await pg.is_visible('#wOk'): await pg.click('#wOk');await asyncio.sleep(0.8)
        await pg.evaluate("localStorage.clear()");await pg.reload();await asyncio.sleep(0.8)
        await pg.click('#micBtn');rows=[]
        for i in range(int(sys.argv[1]) if len(sys.argv)>1 else 170):
            await asyncio.sleep(0.25)
            rows.append(await pg.evaluate("document.getElementById('noteName').textContent+' '+document.getElementById('centsTxt').textContent"))
        print(json.dumps(rows))
        print('ERRORS',errs);await b.close()
    srv.terminate()
asyncio.run(main())
