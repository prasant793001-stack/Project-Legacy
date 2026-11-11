const {setup,chromium}=require('./shot.js');
const path=require('path'),fs=require('fs');
(async()=>{
  const [,, name='s', w='1440', h='900', dark='0']=process.argv;
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--use-gl=angle']});
  const ctx=await browser.newContext({viewport:{width:+w,height:+h},colorScheme:dark==='1'?'dark':'light',hasTouch:+w<600,isMobile:+w<600});
  const page=await ctx.newPage();
  const logs=[];page.on('console',m=>{if(m.type()==='error')logs.push(m.text())});page.on('pageerror',e=>logs.push('PAGEERROR '+e.message));
  await setup(page);
  await page.goto('https://legacy.test/',{waitUntil:'load'});
  await page.waitForTimeout(2000);
  const out=path.join(__dirname,'..','shots');
  async function snap(label,sel,full){
    await page.evaluate(sel=>{const e=document.querySelector(sel);window.scrollTo(0,e.getBoundingClientRect().top+scrollY-(sel==='.band'?0:0))},sel);
    await page.waitForTimeout(2600);
    if(full){const el=await page.$(sel);await el.screenshot({path:path.join(out,`${name}_${label}.png`)})}
    else await page.screenshot({path:path.join(out,`${name}_${label}.png`)});
  }
  await snap('vaults0','#vaults',true);
  for(const i of [1,2,3]){await page.click('#tab-'+i);await page.waitForTimeout(300);await snap('vaults'+i,'#vaults',true)}
  await page.click('#tab-1');await page.click('#playBtn');await page.waitForTimeout(1200);await snap('audioplay','#vaults',true);
  await snap('key','#key',true);
  await snap('delivery','#delivery',true);
  await snap('updates','#updates',true);
  await snap('capsules','#capsules',true);
  await snap('pricing','#pricing',true);
  await snap('band','.band',true);
  console.log('docWidth',await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]));
  console.log(logs.join('\n')||'no errors');
  await browser.close();
})();
