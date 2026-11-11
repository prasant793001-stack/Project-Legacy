const { setup, chromium } = require('./shot.js');
const path = require('path'), fs = require('fs');
const [,, W='1440', H='900', dark='0', tag='d'] = process.argv;
const shots = path.join(__dirname,'..','shots'); fs.mkdirSync(shots,{recursive:true});
let fails = 0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fails++; };
(async()=>{
  const browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--use-gl=angle','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
  const ctx = await browser.newContext({viewport:{width:+W,height:+H},deviceScaleFactor:1,colorScheme:dark==='1'?'dark':'light',permissions:['camera','microphone'],hasTouch:+W<600,isMobile:+W<600});
  const page = await ctx.newPage();
  const logs=[]; page.on('console',m=>{ if(['error','warning'].includes(m.type())) logs.push(m.type()+': '+m.text()) }); page.on('requestfailed',r=>logs.push('REQFAIL '+r.url().slice(0,90)+' '+(r.failure()||{}).errorText));page.on('pageerror',e=>logs.push('PAGEERROR: '+e.message));
  await setup(page);
  await page.goto('https://legacy.test/',{waitUntil:'load'}); await page.waitForTimeout(1500);
  const shot = async n => { await page.waitForTimeout(500); await page.screenshot({path:path.join(shots,`f_${tag}_${n}.png`)}); };
  const vis = s => page.locator(s).first().isVisible();
  const txt = s => page.locator(s).first().innerText();

  // 1. join page
  await page.click('#navJoin'); await page.waitForSelector('.ap-google');
  ok(await vis('#app'),'join layer opens'); ok(await vis('.ap-google'),'Google button present');
  ok(await page.evaluate(()=>document.querySelector('main').inert&&document.querySelector('#nav').inert),'page behind is inert');
  await shot('01_join');
  // invalid email
  await page.fill('#em','nope'); await page.click('#eForm button[type=submit]');
  ok((await txt('#eErr')).includes('valid email'),'invalid email rejected');
  // sign in with unknown email
  await page.click('.ap-tabs button[data-m=in]'); await page.fill('#em','ali@example.com'); await page.click('#eForm button[type=submit]');
  ok((await txt('#eErr')).includes('can’t find'),'sign-in with unknown email says no vault');
  await page.click('[data-sw=new]'); await page.fill('#em','ali@example.com'); await page.click('#eForm button[type=submit]');
  await page.waitForSelector('#otp'); await shot('02_verify');
  // wrong code then right code
  await page.fill('#otp input:nth-child(1)','0'); for(let i=2;i<=6;i++) await page.fill(`#otp input:nth-child(${i})`,'0');
  await page.waitForTimeout(200);
  const wrong = await txt('#oErr'); ok(wrong.includes('does not match')||wrong.length>0,'wrong code rejected');
  const code = await txt('#codeShow');
  for(let i=1;i<=6;i++) await page.fill(`#otp input:nth-child(${i})`,code[i-1]);
  await page.waitForSelector('.ap-secure'); await shot('03_secure');
  await page.waitForSelector('#dForm',{timeout:8000});
  ok((await txt('#app h1')).toLowerCase().includes('who'),'details page appears after secure sign-in (first time)');
  ok(await vis('#skip'),'skip is offered the first time'); await shot('04_details');
  // 2. skip first time -> vault
  await page.click('#skip'); await page.waitForSelector('.ap-vault'); ok(true,'skipped to vault');
  await shot('05_vault_empty');
  // sign out, sign back in -> details again, skippable
  await page.click('#signOut'); await page.waitForTimeout(300);
  ok(!(await vis('#app')),'signed out closes layer');
  await page.click('#navJoin'); await page.click('.ap-tabs button[data-m=in]'); await page.fill('#em','ali@example.com'); await page.click('#eForm button[type=submit]');
  await page.waitForSelector('#otp'); const c2 = await txt('#codeShow'); for(let i=1;i<=6;i++) await page.fill(`#otp input:nth-child(${i})`,c2[i-1]);
  await page.waitForSelector('#dForm',{timeout:8000});
  ok((await txt('#app h1')).toLowerCase().includes('almost'),'second visit shows details again');
  ok(await vis('#skip'),'skip offered the second time'); await page.click('#skip'); await page.waitForSelector('.ap-vault');
  // third visit: skips used up -> details required, no skip
  await page.click('#signOut'); await page.click('#navJoin'); await page.click('.ap-tabs button[data-m=in]'); await page.fill('#em','ali@example.com'); await page.click('#eForm button[type=submit]');
  await page.waitForSelector('#otp'); const c3 = await txt('#codeShow'); for(let i=1;i<=6;i++) await page.fill(`#otp input:nth-child(${i})`,c3[i-1]);
  await page.waitForSelector('#dForm',{timeout:8000});
  ok(!(await vis('#skip')),'third visit: details now required, no skip');
  await page.click('#signOut').catch(()=>{});
  await page.click('#brandBtn'); await page.waitForTimeout(300);
  // second account: skip once, then save a diary page -> details forced
  await page.evaluate(()=>{ try{ var r=JSON.parse(localStorage.getItem('legacy.preview.v1')); r.session=null; localStorage.setItem('legacy.preview.v1',JSON.stringify(r)); }catch(e){} });
  await page.reload({waitUntil:'load'}); await page.waitForTimeout(1200);
  await page.click('#navJoin'); await page.fill('#em','bo@example.com'); await page.click('#eForm button[type=submit]');
  await page.waitForSelector('#otp'); const c4 = await txt('#codeShow'); for(let i=1;i<=6;i++) await page.fill(`#otp input:nth-child(${i})`,c4[i-1]);
  await page.waitForSelector('#dForm',{timeout:8000}); await page.click('#skip'); await page.waitForSelector('.ap-vault');
  ok(await vis('.ap-banner'),'finish-details banner visible');
  // 3. save a diary entry -> mandatory details
  await page.fill('#d_txt','Dear Maya, today I taught you to swim.'); await page.click('#dF button[type=submit]');
  await page.waitForSelector('#dForm',{timeout:6000});
  ok((await txt('#app h1')).toLowerCase().includes('from'),'details page forced after saving');
  ok(!(await vis('#skip')),'skip NOT offered after saving'); await shot('06_details_required');
  await page.click('#dForm button[type=submit]'); ok((await txt('#f_name .ap-err')).length>0,'required fields enforced');
  await page.fill('#i_name','Bo Hassan'); await page.fill('#i_dob','1984-03-12'); await page.fill('#i_mobile','50 123 4567'); await page.click('#dForm button[type=submit]');
  await page.waitForSelector('.ap-vault'); ok(!(await vis('.ap-banner')),'banner gone once details complete');
  ok((await txt('.ap-hello')).includes('Bo'),'greets by first name');
  ok((await page.locator('#dList .ap-item').count())===1,'diary entry persisted');
  await shot('07_vault_diary');
  // 4. audio recording with fake mic
  await page.click('#vt-audio'); await page.waitForSelector('#rb');
  await page.click('#rb'); await page.waitForSelector('#tm'); await page.waitForTimeout(2200); await page.click('#rb');
  await page.waitForSelector('#rSave',{timeout:6000}); await shot('08_audio_review');
  await page.click('#rSave'); await page.waitForSelector('#mList .ap-item'); ok(true,'audio clip saved');
  ok(await vis('.ap-vault'),'no details redirect once complete');
  await page.click('#rb'); await page.waitForSelector('#tm'); await page.waitForTimeout(1500); await page.click('#rb'); await page.waitForSelector('#rSave'); await page.click('#rSave'); await page.waitForSelector('#mList .ap-item:nth-child(2)');
  ok((await page.locator('#mList .ap-item').count())===2,'second audio clip saved');
  ok(await vis('.ap-limit'),'free plan stops at 2 audio clips'); await shot('09_audio_limit');
  // 5. video
  await page.click('#vt-video'); await page.waitForSelector('#rb'); await page.click('#rb'); await page.waitForSelector('#live'); await page.waitForTimeout(2000); await shot('10_video_recording');
  await page.click('#rb'); await page.waitForSelector('#rSave',{timeout:6000}); await page.click('#rSave'); await page.waitForSelector('#mList .ap-item');
  ok(await vis('.ap-limit'),'free plan stops at 1 video'); 
  // 6. capsule
  await page.click('#vt-capsules'); await page.waitForSelector('#cpF');
  await page.click('#cpReview'); ok((await txt('#c_name .ap-err')).length>0,'capsule validation shown');
  await page.fill('#cp_name','Maya'); await page.fill('#cp_email','maya@example.com'); await page.fill('#cp_msg','Happy 30th my love. Open the blue box.');
  await page.click('.ap-opt[data-trig=age]'); await page.fill('#cp_dob','2012-05-10'); await page.fill('#cp_age','30');
  await page.waitForTimeout(200); ok((await txt('#cpOpens')).includes('2042'),'age trigger computes opening year 2042');
  ok((await txt('#cpFee')).includes('4.99'),'fee shown for age capsule'); await shot('11_capsule_form');
  await page.click('#cpReview'); await page.waitForSelector('#cpGo'); await page.click('#cpGo');
  await page.waitForSelector('#cpList .ap-item'); ok(true,'capsule sealed and listed');
  await page.click('.ap-opt[data-trig=gone]'); ok((await txt('#cpFee')).toLowerCase().includes('included'),'when-I-am-gone capsule is included'); await shot('12_capsule_list');
  // 7. people
  await page.click('#vt-people'); await page.waitForSelector('#pF');
  for (const n of ['Maya','Omar','Sara']) { await page.fill('#pp_name',n); await page.fill('#pp_email',n.toLowerCase()+'@example.com'); await page.click('#pF button[type=submit]'); await page.waitForTimeout(150); }
  ok((await page.locator('#pList .ap-item').count())===3,'three people added');
  ok((await txt('#pList .ap-item:nth-child(3)')).toLowerCase().includes('extra'),'third person flagged as extra');
  await shot('13_people');
  // 8. plans + heirloom
  await page.click('#vt-plan'); await page.waitForSelector('.ap-pl'); await shot('14_plan');
  await page.click('[data-pl=keepsake]'); await page.waitForTimeout(200);
  ok((await txt('.ap-chip')).toLowerCase().includes('keepsake'),'plan chip updates to Keepsake');
  await page.click('#heir'); ok((await txt('#heir')).toLowerCase().includes('remove'),'heirloom added');
  // upgrade lifts audio limit
  await page.click('#vt-audio'); await page.waitForSelector('#rb'); ok(await vis('#rb'),'recorder available again on higher plan');
  // 9. close layer, check page
  await page.click('#brandBtn'); await page.waitForTimeout(300);
  ok(!(await vis('#app')),'back to site closes layer'); ok((await txt('#navJoin')).toLowerCase()==='my vault','nav now says My vault');
  ok(await page.evaluate(()=>!document.querySelector('main').inert),'page interactive again');
  console.log(logs.join('\n')||'no console errors/warnings');
  console.log(fails?`\n${fails} FAILED`:'\nALL PASSED');
  await browser.close();
})().catch(e=>{console.log('TEST CRASH',e.message.split('\n')[0]);process.exit(1)});
