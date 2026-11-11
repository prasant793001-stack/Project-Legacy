const {setup,chromium}=require('./shot.js');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();await setup(p);
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('https://legacy.test/',{waitUntil:'load'});await p.waitForTimeout(1500);
const src=fs.readFileSync(__dirname+'/_drawcard.js','utf8');
const out=await p.evaluate(async(src)=>{
 await Promise.all([document.fonts.load('600 84px Cinzel'),document.fonts.load('italic 500 92px "Cormorant Garamond"'),document.fonts.load('600 21px Manrope'),document.fonts.load('400 25px Manrope')]);
 var isDark=function(){return false};
 var f=new Function('isDark',src+';return drawCard;')(isDark);
 var cv=document.createElement('canvas');f(cv,'Amira Rahman Whitfield','PYFW6JWEQ24EWRRJ');return cv.toDataURL('image/png')+'|'+cv.width+'x'+cv.height;
},src);
const [d,dim]=out.split('|');fs.writeFileSync(__dirname+'/../shots/card.png',Buffer.from(d.split(',')[1],'base64'));console.log('card',dim,errs);await b.close()})();
