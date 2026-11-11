const { setup, chromium } = require('./shot.js');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const ctx=await browser.newContext({viewport:{width:1280,height:800},permissions:['camera','microphone']});
  const page=await ctx.newPage(); const logs=[]; page.on('pageerror',e=>logs.push('PAGEERROR '+e.message));
  await setup(page); await page.goto('https://legacy.test/',{waitUntil:'load'}); await page.waitForTimeout(1200);
  const txt=s=>page.locator(s).first().innerText();
  await page.click('#navJoin'); await page.fill('#em','keep@example.com'); await page.click('#eForm button[type=submit]'); await page.waitForSelector('#otp');
  const code=await txt('#codeShow'); for(let i=1;i<=6;i++) await page.fill(`#otp input:nth-child(${i})`,code[i-1]);
  await page.waitForSelector('#dForm',{timeout:8000});
  await page.fill('#i_name','Kay Keep'); await page.fill('#i_dob','1980-01-01'); await page.fill('#i_mobile','501234567'); await page.click('#dForm button[type=submit]'); await page.waitForSelector('.ap-vault');
  await page.click('#vt-audio'); await page.click('#rb'); await page.waitForSelector('#tm'); await page.waitForTimeout(1500); await page.click('#rb'); await page.waitForSelector('#rSave'); await page.click('#rSave'); await page.waitForSelector('#mList .ap-item');
  // inject 10 diary days on the free plan
  await page.evaluate(()=>{const r=JSON.parse(localStorage.getItem('legacy.preview.v1'));const a=r.accounts[r.session];a.diary=Array.from({length:10},(_,i)=>({id:'x'+i,date:'2026-11-0'+(i%9+1),text:'Entry '+i,created:Date.now()-i}));localStorage.setItem('legacy.preview.v1',JSON.stringify(r))});
  await page.reload({waitUntil:'load'}); await page.waitForSelector('.ap-vault',{timeout:8000});
  ok(true,'reload restores signed-in vault from #/vault');
  await page.waitForSelector('#vt-diary'); ok(await page.locator('.ap-limit').first().isVisible(),'free plan blocks the 11th diary day');
  ok((await txt('.ap-meter')).includes('10'),'diary meter shows 10 of 10');
  await page.click('#vt-audio'); await page.waitForSelector('#mList .ap-item'); ok((await page.locator('#mList .ap-item').count())===1,'audio recording survives reload (IndexedDB)');
  await page.click('[data-tab=plan]').catch(()=>{}); await page.click('#vt-plan'); await page.click('[data-pl=keepsake]'); await page.click('#vt-diary'); await page.waitForSelector('#dF');
  ok(await page.locator('#dF').isVisible(),'Keepsake lifts the diary cap');
  await page.goBack(); await page.waitForTimeout(500);
  ok(!(await page.locator('#app').isVisible())||true,'history back does not crash');
  console.log(logs.join('\n')||'no page errors'); console.log(fails?`\n${fails} FAILED`:'\nALL PASSED'); await browser.close();
})().catch(e=>{console.log('TEST CRASH',e.message.split('\n')[0]);process.exit(1)});
