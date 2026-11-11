const { setup, chromium } = require('./shot.js');
const path=require('path'),fs=require('fs');
const [,, W='1440', H='900', dark='0', tag='l', rm=''] = process.argv;
const shots=path.join(__dirname,'..','shots');
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++;};
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--use-gl=angle']});
  const ctx=await browser.newContext({viewport:{width:+W,height:+H},colorScheme:dark==='1'?'dark':'light',reducedMotion:rm==='rm'?'reduce':'no-preference',hasTouch:+W<600,isMobile:+W<600});
  const page=await ctx.newPage(); const logs=[];
  page.on('console',m=>{if(m.type()==='error')logs.push(m.text())}); page.on('pageerror',e=>logs.push('PAGEERROR '+e.message));
  await setup(page); await page.goto('https://legacy.test/',{waitUntil:'load'}); await page.waitForTimeout(1500);
  const txt=s=>page.locator(s).first().innerText();
  const go=async sel=>{await page.evaluate(sel=>{const e=document.querySelector(sel);window.scrollTo(0,e.getBoundingClientRect().top+scrollY)},sel);await page.waitForTimeout(900)};
  // pricing: currency + calculators
  await go('#pricing');
  const usd=await txt('.pr-tier:nth-child(2) .pr-price');
  await page.click('.pr-cur button[data-cur=AED]'); await page.waitForTimeout(200);
  const aed=await txt('.pr-tier:nth-child(2) .pr-price');
  ok(usd.includes('9.99')&&aed.includes('36.69')&&aed.includes('≈'),'currency toggle converts Keepsake ($9.99 -> ≈ AED 36.69): '+aed.replace(/\n/g,' '));
  const heirAed=await txt('.pr-heir .pr-price'); ok(heirAed.includes('109')&&!heirAed.includes('≈'),'Heirloom shows plain AED 109 in AED mode');
  await page.click('.pr-cur button[data-cur=USD]'); await page.waitForTimeout(200);
  const heirUsd=await txt('.pr-heir .pr-price'); ok(heirUsd.includes('AED')&&heirUsd.includes('109')&&heirUsd.includes('29.68'),'Heirloom keeps AED 109 primary in USD mode: '+heirUsd.replace(/\n/g,' '));
  const st=page.locator('.pr-calc').first();
  await st.locator('[data-d="1"]').click(); await st.locator('[data-d="1"]').click();
  ok((await st.locator('output').innerText()).includes('20')&&(await st.locator('.t').innerText()).includes('39.80'),'extra storage 20 GB -> $39.80/month');
  for(let i=0;i<4;i++) await st.locator('[data-d="-1"]').click();
  ok(await st.locator('[data-d="-1"]').isDisabled(),'stepper stops at zero');
  // capsule demo
  await go('#capsules'); await page.click('.cp-opt[data-cp=gone]'); await page.waitForTimeout(700);
  ok((await txt('#cpOpen')).toLowerCase().includes('gone')&&(await txt('#cpLine')).includes('wrote it down'),'capsule demo swaps to "when I am gone"');
  await page.click('.cp-opt[data-cp=age]'); await page.waitForTimeout(700); ok((await txt('#cpOpen')).includes('turns 30'),'capsule demo swaps to age');
  // plan intent carries through sign-in (email)
  await go('#pricing'); await page.click('.pr-tier [data-plan=storyteller]'); await page.waitForSelector('.ap-plan');
  ok((await txt('.ap-plan')).includes('Storyteller'),'plan chip shown on join page');
  await page.fill('#em','plan@example.com'); await page.click('#eForm button[type=submit]'); await page.waitForSelector('#otp');
  const code=await txt('#codeShow'); for(let i=1;i<=6;i++) await page.fill(`#otp input:nth-child(${i})`,code[i-1]);
  await page.waitForSelector('#dForm',{timeout:8000}); await page.click('#skip'); await page.waitForSelector('.ap-vault');
  ok((await txt('.ap-chip')).toLowerCase().includes('storyteller'),'chosen plan applied after sign-in');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok(!(await page.locator('#app').isVisible()),'Escape closes the layer'); ok((await txt('#navJoin')).toLowerCase()==='my vault','nav says My vault');
  // signed in: choosing heirloom from landing goes straight to the vault plan tab
  await go('#pricing'); await page.click('.pr-heir [data-plan=heirloom]'); await page.waitForSelector('#heir',{timeout:5000});
  ok((await txt('#heir')).toLowerCase().includes('remove'),'Heirloom added directly when signed in');
  // sign out, google path
  await page.click('#signOut'); await page.waitForTimeout(300);
  await page.click('#navJoin'); await page.waitForSelector('#gBtn'); await page.click('#gBtn');
  await page.waitForSelector('.ap-secure'); await page.waitForSelector('#dForm',{timeout:8000}); ok(true,'Google (demo) path reaches secure sign-in then details');
  ok((await txt('#i_email'))===''&&await page.locator('#i_email').isEditable(),'email editable for Google preview account');
  await page.screenshot({path:path.join(shots,`l_${tag}_google_details.png`)});
  // tab through browser history
  await page.goBack(); await page.waitForTimeout(500);
  console.log(logs.join('\n')||'no console errors'); console.log(fails?`\n${fails} FAILED`:'\nALL PASSED');
  await browser.close();
})().catch(e=>{console.log('TEST CRASH',e.message.split('\n')[0]);process.exit(1)});
