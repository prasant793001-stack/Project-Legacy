const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const root = __dirname, nm = path.join(root,'node_modules');
const html = fs.readFileSync(path.join(root,'..','index.html'),'utf8');
const wrapped = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>'+html+'</body></html>';
const FONT_DEFS=[];
function addF(pkg,fam,weights,styles){weights.forEach(w=>styles.forEach(st=>FONT_DEFS.push({key:`${pkg}-${w}-${st}`,fam,w,st,file:path.join(nm,'@fontsource',pkg,'files',`${pkg}-latin-${w}-${st}.woff2`)})))}
addF('cinzel','Cinzel',[400,500,600],['normal']);
addF('cormorant-garamond','Cormorant Garamond',[300,400,500,600],['normal']);
addF('cormorant-garamond','Cormorant Garamond',[300,400,500],['italic']);
addF('manrope','Manrope',[300,400,500,600],['normal']);
const fonts={};FONT_DEFS.forEach(d=>fonts[d.key]=d.file);
const css=FONT_DEFS.map(d=>`@font-face{font-family:'${d.fam}';font-weight:${d.w};font-style:${d.st};src:url(https://fonts.gstatic.com/l/${d.key}.woff2) format('woff2')}`).join('\n');
async function setup(page){
  await page.route('**/*', route => {
    const u = route.request().url();
    if (u==='https://legacy.test/') return route.fulfill({contentType:'text/html',body:wrapped});
    if (u.includes('three.min.js')) return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(nm,'three/build/three.min.js'))});
    if (u.endsWith('/gsap.min.js')) return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(nm,'gsap/dist/gsap.min.js'))});
    if (u.endsWith('/ScrollTrigger.min.js')) return route.fulfill({contentType:'text/javascript',body:fs.readFileSync(path.join(nm,'gsap/dist/ScrollTrigger.min.js'))});
    if (u.startsWith('https://fonts.googleapis.com')) return route.fulfill({contentType:'text/css',body:css});
    if (u.startsWith('https://fonts.gstatic.com/l/')) {
      const k = u.split('/l/')[1].replace('.woff2','');
      return route.fulfill({contentType:'font/woff2',headers:{'access-control-allow-origin':'*'},body:fs.readFileSync(fonts[k])});
    }
    return route.abort();
  });
}
module.exports = { setup, chromium };
if (require.main === module) (async()=>{
  const [,, name='d', w='1440', h='900', dark='0', fracs='0,.12,.25,.38,.5,.62,.8,1', mode=''] = process.argv;
  const browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl','--use-gl=angle']});
  const ctx = await browser.newContext({viewport:{width:+w,height:+h},deviceScaleFactor:1,colorScheme:dark==='1'?'dark':'light',reducedMotion:mode==='rm'?'reduce':'no-preference',hasTouch:+w<600,isMobile:+w<600});
  const page = await ctx.newPage();
  const logs=[]; page.on('console',m=>{ if(['error','warning'].includes(m.type())) logs.push(m.type()+': '+m.text()) }); page.on('pageerror',e=>logs.push('PAGEERROR: '+e.message));
  await setup(page);
  await page.goto('https://legacy.test/',{waitUntil:'load'});
  await page.waitForTimeout(2500);
  const L = await page.evaluate(()=>Math.round(innerHeight*6.2));
  console.log('docHeight', await page.evaluate(()=>document.documentElement.scrollHeight), 'L', L, 'webgl', await page.evaluate(()=>!document.getElementById('stage').classList.contains('nogl')), 'live', await page.evaluate(()=>document.getElementById('stage').classList.contains('live')));
  fs.mkdirSync(path.join(root,'..','shots'),{recursive:true});
  for (const f of fracs.split(',')) {
    const y = Math.round(L*parseFloat(f));
    await page.evaluate(y=>window.scrollTo(0,y), y);
    await page.waitForTimeout(2200);
    await page.screenshot({path:path.join(root,'..','shots',`${name}_${f}.png`)});
  }
  console.log(logs.join('\n')||'no console errors/warnings');
  await browser.close();
})();
