/* ===== Account layer: join, secure sign-in, details, vault workspace, pricing helpers =====
   Preview mode: accounts, entries and recordings live in this browser only. */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
var AED=3.6725,DAY=864e5,KEY='legacy.preview.v1',INF=Infinity,FEE=4.99,XBENE=4.99;
var EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var CHK='<svg aria-hidden="true"><use href="#check"/></svg>';
var INFO='<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M10 9v5M10 6.2v.1" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
var ENV='<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="6" y="12" width="36" height="25" rx="3"/><path d="M6 15l18 13 18-13"/></svg>';

var PLANS={
  free:{name:'Free',amt:0,sum:'1 video, 10 diary days, 2 audio clips',lim:{diary:10,audio:2,audioSec:120,video:1,videoSec:120,videoTotal:120}},
  keepsake:{name:'Keepsake',amt:9.99,per:'per year',sum:'60 min of 1080p video, audio, 1 year of diary',lim:{diary:365,audio:INF,audioSec:3600,video:INF,videoSec:3600,videoTotal:3600}},
  storyteller:{name:'Storyteller',amt:19.99,per:'per year',sum:'3 hours of video, unlimited diary and audio',lim:{diary:INF,audio:INF,audioSec:3600,video:INF,videoSec:3600,videoTotal:10800}},
  forever:{name:'Forever',amt:49.99,per:'one time',sum:'20 GB of storage, for life',lim:{diary:INF,audio:INF,audioSec:3600,video:INF,videoSec:3600,videoTotal:INF,gb:20}}
};
var ORDER=['free','keepsake','storyteller','forever'];

/* ---------- helpers ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function mmss(s){s=Math.max(0,Math.round(s));return ('0'+Math.floor(s/60)).slice(-2)+':'+('0'+s%60).slice(-2)}
function fmtDate(d,o){return new Date(d).toLocaleDateString('en-GB',o||{day:'numeric',month:'long',year:'numeric'})}
function iso(d){var x=new Date(d);return x.getFullYear()+'-'+('0'+(x.getMonth()+1)).slice(-2)+'-'+('0'+x.getDate()).slice(-2)}
function tick(){return new Promise(function(r){setTimeout(r,0)})}

/* ---------- money (USD base, AED peg 3.6725) ---------- */
var R=loadRoot();
function loadRoot(){try{var j=JSON.parse(localStorage.getItem(KEY));if(j&&j.accounts)return j}catch(e){}return{v:1,cur:'USD',session:null,accounts:{}}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(R))}catch(e){}}
function parts(amt,cur){var to=R.cur,v=amt,ap=false;if(cur!==to){v=cur==='USD'?amt*AED:amt/AED;ap=true}
  var n=amt===0?'0':(ap||v%1)?v.toFixed(2):String(v);return{ap:ap,sym:to==='USD'?'$':'AED ',num:n}}
function money(amt,cur){var p=parts(amt,cur||'USD');return (p.ap?'≈ ':'')+p.sym+p.num}
function aedMoney(a){return 'AED '+a+(R.cur==='USD'?' (≈ $'+(a/AED).toFixed(2)+')':'')}
function renderPrices(){
  $$('.pr-price[data-amt]').forEach(function(el){
    if(el.dataset.cur==='AED'&&R.cur==='USD'){var q=+el.dataset.amt;el.innerHTML='<span class="pf">AED</span><b>'+q+'</b><span class="u">'+esc(el.dataset.u||'')+'</span><span class="eq">≈ $'+(q/AED).toFixed(2)+'</span>';return}
    var p=parts(+el.dataset.amt,el.dataset.cur);
    el.innerHTML='<span class="pf">'+(p.ap?'≈ ':'')+p.sym.trim()+'</span><b>'+p.num+'</b><span class="u">'+esc(el.dataset.u||'')+'</span>'});
  $$('[data-money]').forEach(function(el){el.textContent=money(+el.dataset.amt,el.dataset.cur)});
  $$('.pr-cur button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.cur===R.cur))});
  $$('.pr-calc').forEach(calcRender);
  var f=$('#prFine');if(f)f.textContent=R.cur==='USD'?'Prices in USD, except the Heirloom Box, which is AED 109 a year. Amounts marked ≈ are converted at the fixed AED rate of 3.6725 to the dollar.':'Prices in AED. Amounts marked ≈ are converted from USD at the fixed rate of 3.6725 dirhams to the dollar; the Heirloom Box is AED 109 a year.';
}

/* ---------- accounts ---------- */
function A(){return R.session?R.accounts[R.session]||null:null}
function blank(email,method){return{email:email||'',method:method,created:Date.now(),profile:{},skips:0,plan:'free',heirloom:false,diary:[],capsules:[],people:[]}}
function complete(a){var p=a.profile||{};return !!(p.name&&p.dob&&p.mobile&&a.email)}
function lim(a){return PLANS[a.plan].lim}
function daysLeft(a){return Math.max(0,Math.ceil((a.created+30*DAY-Date.now())/DAY))}
function hasSaved(a){return !!(a.diary.length||a.capsules.length||M.items.length)}

/* ---------- media store (IndexedDB, falls back to memory) ---------- */
var dbp=new Promise(function(res){try{var q=indexedDB.open('legacy-preview',1);q.onupgradeneeded=function(){q.result.createObjectStore('media',{keyPath:'id'})};q.onsuccess=function(){res(q.result)};q.onerror=function(){res(null)};q.onblocked=function(){res(null)}}catch(e){res(null)}});
var M={items:[],mem:[]};
function mLoad(){return dbp.then(function(db){return db?new Promise(function(res){try{var r=db.transaction('media').objectStore('media').getAll();r.onsuccess=function(){res(r.result||[])};r.onerror=function(){res([])}}catch(e){res([])}}):M.mem.slice()}).then(function(all){
  M.items.forEach(function(r){if(r.url)URL.revokeObjectURL(r.url)});
  M.items=all.filter(function(r){return r.acct===R.session}).sort(function(x,y){return y.created-x.created});
  M.items.forEach(function(r){r.url=URL.createObjectURL(r.blob)})})}
function mPut(rec){var c={};Object.keys(rec).forEach(function(k){if(k!=='url')c[k]=rec[k]});
  return dbp.then(function(db){if(!db){M.mem.push(c);return}return new Promise(function(res){try{var tx=db.transaction('media','readwrite');tx.objectStore('media').put(c);tx.oncomplete=res;tx.onerror=res;tx.onabort=res}catch(e){M.mem.push(c);res()}})})}
function mDel(id){M.mem=M.mem.filter(function(r){return r.id!==id});return dbp.then(function(db){if(!db)return;return new Promise(function(res){try{var tx=db.transaction('media','readwrite');tx.objectStore('media').delete(id);tx.oncomplete=res;tx.onerror=res}catch(e){res()}})})}
function mOf(kind){return M.items.filter(function(r){return r.kind===kind})}
function mSec(kind){return mOf(kind).reduce(function(t,r){return t+(r.dur||0)},0)}

/* ---------- shell: open, close, route ---------- */
var app=$('#app'),view=$('#appView'),topEl=$('#apTop'),toastEl=$('#apToast');
var ctx={},timers=[],curView='',vtab='diary',openState=false,rec=null;
var BG=['#nav','main','.foot'];
function setTimer(fn,ms){var t=setTimeout(fn,ms);timers.push(t);return t}
function teardown(){timers.forEach(clearTimeout);timers=[];recTeardown()}
function openApp(){if(openState)return;openState=true;app.hidden=false;document.body.classList.add('app-open');BG.forEach(function(s){var e=$(s);if(e)e.inert=true});requestAnimationFrame(function(){app.classList.add('on')})}
function closeApp(){if(!openState)return;teardown();openState=false;curView='';app.classList.remove('on');app.hidden=true;document.body.classList.remove('app-open');BG.forEach(function(s){var e=$(s);if(e)e.inert=false});try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}updateNav()}
function go(name,c){ctx=c||{};try{if(location.hash!=='#/'+name)history.pushState(null,'','#/'+name)}catch(e){}render(name)}
function routeFromHash(){var m=/^#\/(join|verify|secure|welcome|vault)$/.exec(location.hash);if(m)render(m[1]);else if(openState)closeApp()}
window.addEventListener('popstate',routeFromHash);window.addEventListener('hashchange',routeFromHash);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&openState&&curView!=='secure')closeApp()});
function toast(msg){toastEl.textContent=msg;toastEl.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(function(){toastEl.classList.remove('on')},2800)}
function updateNav(){var b=$('#navJoin');if(b)b.textContent=A()?'My vault':'Begin'}

var VIEWS={};
function render(name){
  var a=A();
  if((name==='vault'||name==='welcome')&&!a)name='join';
  if(name==='join'&&a)name='vault';
  if(name==='verify'&&!ctx.email)name='join';
  if(name==='secure'&&!a)name='join';
  teardown();openApp();curView=name;topbar();
  var p=name==='vault'||name==='welcome'?mLoad():Promise.resolve();
  p.then(function(){if(curView!==name)return;VIEWS[name]();app.scrollTop=0;var h=$('h1',view);if(h){h.tabIndex=-1;h.focus({preventScroll:true})}});
}
function topbar(){
  var a=A(),r='<div class="ap-top-r">';
  if(a&&curView==='vault')r+='<span class="ap-chip">'+esc(PLANS[a.plan].name)+(a.plan==='free'?'<span class="x"> · '+daysLeft(a)+' days left</span>':'')+'</span><button class="ap-lnk hide-s" id="toSite" type="button">Back to site</button><button class="btn small" id="signOut" type="button">Sign out</button>';
  else r+='<button class="ap-lnk" id="toSite" type="button">Back to site</button>';
  topEl.innerHTML='<button class="brand" id="brandBtn" type="button" aria-label="Legacy, back to the site"><svg aria-hidden="true"><use href="#emblem"/></svg>Legacy</button>'+r+'</div>';
  $('#brandBtn').onclick=closeApp;$('#toSite').onclick=closeApp;
  var so=$('#signOut');if(so)so.onclick=signOut;
}
function signOut(){teardown();M.items.forEach(function(r){if(r.url)URL.revokeObjectURL(r.url)});M.items=[];R.session=null;save();closeApp();toast('You are signed out.')}

/* ---------- 1. join ---------- */
function sideHTML(){return '<aside class="ap-side"><svg class="ap-bigmark" aria-hidden="true"><use href="#emblem"/></svg><div><p class="eyebrow">Legacy</p><h2>Begin the part of your story <em>only you</em> can tell.</h2></div><ul class="ap-reasons"><li>'+CHK+'<span>Only the people you name can open your vault.</span></li><li>'+CHK+'<span>They confirm with a phone code and your 16-character key.</span></li><li>'+CHK+'<span>Free to start. Upgrade only if you want more room.</span></li></ul></aside>'}
function planChip(){var id=ctx.plan;if(!id)return '';var n=id==='heirloom'?'The Heirloom Box':PLANS[id].name+' plan';return '<p class="ap-plan">'+CHK.replace('<svg','<svg width="16" height="16"')+'<span>You chose <b>'+esc(n)+'</b>. Sign in to continue.</span></p>'}
VIEWS.join=function(){
  var mode=ctx.mode==='in'?'in':'new';
  view.innerHTML='<div class="ap-split">'+sideHTML()+'<section class="ap-main"><div class="ap-card">'+
    '<p class="eyebrow">Join Legacy</p>'+
    '<h1 class="ap-h">'+(mode==='new'?'Create your <em>vault</em>':'Welcome <em>back</em>')+'</h1>'+
    '<p class="ap-sub">'+(mode==='new'?'Join with Google or your email. It takes under a minute, and the first 30 days are free.':'Sign in to open your vault.')+'</p>'+planChip()+
    '<div class="ap-tabs" role="tablist" aria-label="Account"><button role="tab" type="button" data-m="new" aria-selected="'+(mode==='new')+'">Create account</button><button role="tab" type="button" data-m="in" aria-selected="'+(mode==='in')+'">Sign in</button></div>'+
    '<button class="ap-google" id="gBtn" type="button"><span class="ap-g" aria-hidden="true">G</span>Continue with Google</button>'+
    '<p class="ap-err" id="gErr" role="alert"></p>'+
    '<div class="ap-or"><span>or use your email</span></div>'+
    '<form class="ap-form" id="eForm" novalidate><div class="ap-fl" id="eFl"><label for="em">Email address</label><input id="em" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com" value="'+esc(ctx.email||'')+'"><p class="ap-err" id="eErr" role="alert"></p></div><button class="btn gilt ap-wide" type="submit">Send my secure code</button></form>'+
    '<p class="ap-note">We use your email to sign you in and to deliver what you choose to leave. A one-time code keeps your vault yours.</p>'+
    '<div class="ap-preview">'+INFO+'<span><b>Preview mode.</b> No account is created on a server and no email is sent. What you add stays in this browser.</span></div>'+
    '</div></section></div>';
  $$('.ap-tabs button',view).forEach(function(b){b.onclick=function(){ctx.mode=b.dataset.m;ctx.email=$('#em').value;VIEWS.join()}});
  $('#gBtn').onclick=function(){
    var ex=R.accounts['google:preview'];
    if(mode==='in'&&!ex){$('#gErr').innerHTML='There is no Google vault on this device yet. <button type="button" class="ap-lnk" id="swNew">Create one instead</button>';$('#swNew').onclick=function(){ctx.mode='new';VIEWS.join()};return}
    enter('','google',mode);go('secure',{mode:mode,method:'google',plan:ctx.plan,tab:ctx.tab});
  };
  $('#eForm').onsubmit=function(e){e.preventDefault();
    var em=$('#em').value.trim().toLowerCase(),fl=$('#eFl'),er=$('#eErr');fl.classList.remove('bad');er.textContent='';
    function bad(html){fl.classList.add('bad');er.innerHTML=html;var s=$('[data-sw]',er);if(s)s.onclick=function(){ctx.mode=s.dataset.sw;ctx.email=em;VIEWS.join()}}
    if(!EMAIL.test(em))return bad('Please enter a valid email address.');
    var ex=R.accounts[em];
    if(mode==='in'&&!ex)return bad('We can’t find a vault for that email on this device. <button type="button" class="ap-lnk" data-sw="new">Create one instead</button>');
    if(mode==='new'&&ex)return bad('That email already has a vault. <button type="button" class="ap-lnk" data-sw="in">Sign in instead</button>');
    go('verify',{email:em,mode:mode,method:'email',code:String(Math.floor(100000+Math.random()*900000)),plan:ctx.plan,tab:ctx.tab});
  };
  var em=$('#em');if(em&&!em.value&&window.innerWidth>900)em.focus({preventScroll:true});
};
function enter(email,method,mode){
  var key=email||'google:preview';
  if(mode==='new'||!R.accounts[key])R.accounts[key]=blank(email,method);
  R.session=key;
  var a=A();if(ctx.plan){if(ctx.plan==='heirloom')a.heirloom=true;else if(PLANS[ctx.plan])a.plan=ctx.plan}
  save();updateNav();
}

/* ---------- 2. verify (email code) ---------- */
function maskEmail(e){var p=e.split('@');return p[0].charAt(0)+'***@'+p[1]}
VIEWS.verify=function(){
  var c=ctx;
  view.innerHTML='<div class="ap-split">'+sideHTML()+'<section class="ap-main"><div class="ap-card">'+
    '<p class="eyebrow">Secure sign-in</p><h1 class="ap-h">Check your <em>email</em></h1>'+
    '<p class="ap-sub">We sent a 6-digit code to <b>'+esc(maskEmail(c.email))+'</b>. Enter it to confirm it is really you.</p>'+
    '<div class="ap-otp" id="otp" role="group" aria-label="6-digit code">'+[0,1,2,3,4,5].map(function(i){return '<input inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="'+(i?'off':'one-time-code')+'" aria-label="Digit '+(i+1)+'">'}).join('')+'</div>'+
    '<p class="ap-err" id="oErr" role="alert"></p>'+
    '<button class="btn gilt ap-wide" id="vBtn" type="button">Verify and continue</button>'+
    '<div class="ap-row"><button class="ap-lnk" id="resend" type="button">Send a new code</button><button class="ap-lnk" id="diffEm" type="button">Use a different email</button></div>'+
    '<div class="ap-preview">'+INFO+'<span><b>Preview mode.</b> No email is sent from here. Your code is <b class="ap-code" id="codeShow">'+esc(c.code)+'</b></span></div>'+
    '</div></section></div>';
  var ins=$$('#otp input');
  function val(){return ins.map(function(i){return i.value}).join('')}
  function check(){var v=val();if(v.length<6)return;
    if(v===ctx.code){enter(ctx.email,'email',ctx.mode);go('secure',{mode:ctx.mode,method:'email',plan:ctx.plan,tab:ctx.tab})}
    else{$('#oErr').textContent='That code does not match. Check the email and try again.';var o=$('#otp');o.classList.remove('shake');void o.offsetWidth;o.classList.add('shake');ins.forEach(function(i){i.value=''});ins[0].focus()}}
  ins.forEach(function(inp,i){
    inp.addEventListener('input',function(){inp.value=inp.value.replace(/\D/g,'').slice(-1);$('#oErr').textContent='';if(inp.value&&i<5)ins[i+1].focus();check()});
    inp.addEventListener('keydown',function(e){if(e.key==='Backspace'&&!inp.value&&i>0){ins[i-1].focus();ins[i-1].value=''}});
    inp.addEventListener('paste',function(e){var t=(e.clipboardData||window.clipboardData).getData('text').replace(/\D/g,'').slice(0,6);if(!t)return;e.preventDefault();t.split('').forEach(function(ch,k){ins[k].value=ch});(ins[Math.min(t.length,5)]).focus();check()});
  });
  $('#vBtn').onclick=function(){if(val().length<6){$('#oErr').textContent='Enter all 6 digits.';return}check()};
  $('#resend').onclick=function(){ctx.code=String(Math.floor(100000+Math.random()*900000));$('#codeShow').textContent=ctx.code;ins.forEach(function(i){i.value=''});ins[0].focus();toast('A new code is ready.')};
  $('#diffEm').onclick=function(){go('join',{mode:ctx.mode,plan:ctx.plan,tab:ctx.tab})};
  ins[0].focus({preventScroll:true});
};

/* ---------- 3. secure sign-in interstitial ---------- */
VIEWS.secure=function(){
  var back=ctx.mode==='in',g=ctx.method==='google';
  var steps=back?['Confirming it is you','Opening your vault','Checking your plan']:['Confirming it is you','Creating your private vault','Preparing your 16-character key'];
  view.innerHTML='<div class="ap-center"><div class="ap-secure"><div class="ap-seal"><svg aria-hidden="true"><use href="#emblem"/></svg></div>'+
    '<h1>'+(back?'Welcome back':'Securing your vault')+'</h1>'+
    '<ul class="ap-steps" aria-live="polite">'+steps.map(function(s){return '<li><i>'+CHK+'</i><span>'+s+'</span></li>'}).join('')+'</ul>'+
    '<div class="ap-preview">'+INFO+'<span><b>Preview mode.</b> '+(g?'Google is not connected here, so no Google account is used.':'Nothing leaves this browser.')+'</span></div></div></div>';
  var step=RM?160:760,lis=$$('.ap-steps li',view);
  lis.forEach(function(li,i){setTimer(function(){li.classList.add('done')},step*(i+1))});
  setTimer(afterAuth,step*(lis.length+1)+260);
};
function afterAuth(){
  var a=A();if(!a)return go('join',{});
  mLoad().then(function(){
    var tab=ctx.tab;
    if(complete(a))return go('vault',{tab:tab});
    if(!hasSaved(a)&&a.skips<2)return go('welcome',{reason:a.skips===0?'new':'again',tab:tab});
    go('welcome',{reason:'required',tab:tab});
  });
}

/* ---------- 4. details page ---------- */
var CC=[['AE','+971'],['SA','+966'],['QA','+974'],['KW','+965'],['OM','+968'],['BH','+973'],['JO','+962'],['LB','+961'],['EG','+20'],['IN','+91'],['PK','+92'],['BD','+880'],['PH','+63'],['GB','+44'],['US','+1'],['AU','+61']];
function checkProfile(v,needEmail){var e={};
  if(!v.name||v.name.trim().length<2)e.name='Please enter your full name.';
  if(!v.dob)e.dob='Please add your date of birth.';
  else{var d=new Date(v.dob+'T00:00:00');if(isNaN(d)||d>new Date()||d.getFullYear()<1900)e.dob='That date does not look right.'}
  var dg=(v.mobile||'').replace(/\D/g,'');if(dg.length<6||dg.length>12)e.mobile='Enter your mobile number without the country code.';
  if(needEmail&&!EMAIL.test(v.email||''))e.email='Please enter a valid email address.';
  return e}
function initial(a){var n=(a.profile&&a.profile.name)||a.email||'L';return n.trim().charAt(0).toUpperCase()}
VIEWS.welcome=function(){
  var a=A(),p=a.profile||{},reason=ctx.reason||'required',skippable=reason==='new'||reason==='again';
  var copy={new:['Tell us who <em>you are</em>','Your name and number let us sign your messages and confirm the people who open your vault. Not ready? You can skip this for now.'],
    again:['Almost <em>there</em>','You skipped this last time. Take a minute to finish it now, or skip once more.'],
    required:['One last <em>thing</em>','We need these details before your vault is complete.'],
    saved:['Now, who is it <em>from</em>?','Your name and number tell the people you choose that this really is from you. This part cannot be skipped.']}[reason]||['Your <em>details</em>',''];
  var emailLocked=a.method==='email';
  view.innerHTML='<div class="ap-split">'+sideHTML()+'<section class="ap-main"><div class="ap-card wide">'+
    '<div class="ap-prog" aria-label="Step 2 of 3"><b>Account</b><i class="on"></i><b class="on">Your details</b><i></i><b>Your vault</b></div>'+
    (reason==='saved'?'<div class="ap-saved">'+CHK+'<span><b>Your memory is saved.</b> One quick step and it is safely yours.</span></div>':'')+
    '<h1 class="ap-h">'+copy[0]+'</h1><p class="ap-sub">'+copy[1]+'</p>'+
    '<form class="ap-form" id="dForm" novalidate><div class="ap-grid">'+
      '<div class="ap-fl full" id="f_name"><label for="i_name">Full name</label><input id="i_name" autocomplete="name" value="'+esc(p.name||'')+'" placeholder="As you would sign a letter"><p class="ap-err" role="alert"></p></div>'+
      '<div class="ap-fl" id="f_dob"><label for="i_dob">Date of birth</label><input id="i_dob" type="date" autocomplete="bday" min="1900-01-01" max="'+iso(Date.now())+'" value="'+esc(p.dob||'')+'"><p class="ap-err" role="alert"></p></div>'+
      '<div class="ap-fl" id="f_mobile"><label for="i_mobile">Mobile number</label><div class="ap-tel"><select id="i_cc" aria-label="Country code" autocomplete="tel-country-code">'+CC.map(function(c){return '<option value="'+c[1]+'"'+((p.cc||'+971')===c[1]?' selected':'')+'>'+c[0]+' '+c[1]+'</option>'}).join('')+'</select><input id="i_mobile" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="50 123 4567" value="'+esc(p.mobile||'')+'"></div><p class="ap-err" role="alert"></p></div>'+
      '<div class="ap-fl full" id="f_email"><label for="i_email">Email'+(emailLocked?' <span class="opt">(from your sign-in)</span>':'')+'</label><input id="i_email" type="email" autocomplete="email" inputmode="email" value="'+esc(a.email||'')+'"'+(emailLocked?' readonly':'')+' placeholder="you@example.com"><p class="ap-err" role="alert"></p></div>'+
      '<div class="ap-fl full"><span class="lab">Photo <span class="opt">(optional)</span></span><div class="ap-photo"><div class="ap-av" id="av">'+(p.photo?'<img alt="" src="'+esc(p.photo)+'">':esc(initial(a)))+'</div><label class="btn small ap-up">Choose a photo<input type="file" id="i_photo" accept="image/*"></label></div></div>'+
    '</div>'+
    '<div class="ap-actions"><button class="btn gilt" type="submit">Save and continue</button>'+(skippable?'<button class="ap-lnk" id="skip" type="button">Skip for now</button>':'')+'</div>'+
    (skippable?'<p class="ap-note">You can skip this today. It becomes required once you save your first memory.</p>':'<p class="ap-note">Your details are used only to sign your messages and to confirm who opens your vault.</p>')+
    '</form></div></section></div>';
  var photo=p.photo||'';
  $('#i_photo').onchange=function(){var f=this.files&&this.files[0];if(!f)return;var rd=new FileReader();rd.onload=function(){var im=new Image();im.onload=function(){try{var c=document.createElement('canvas');c.width=c.height=240;var x=c.getContext('2d'),s=Math.min(im.width,im.height);x.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,240,240);photo=c.toDataURL('image/jpeg',.82);$('#av').innerHTML='<img alt="" src="'+photo+'">'}catch(e){}};im.src=rd.result};rd.readAsDataURL(f)};
  $('#dForm').onsubmit=function(e){e.preventDefault();
    var v={name:$('#i_name').value,dob:$('#i_dob').value,cc:$('#i_cc').value,mobile:$('#i_mobile').value,email:$('#i_email').value.trim()};
    var er=checkProfile(v,!emailLocked&&true);if(emailLocked)delete er.email;
    ['name','dob','mobile','email'].forEach(function(k){var f=$('#f_'+k);f.classList.toggle('bad',!!er[k]);$('.ap-err',f).textContent=er[k]||''});
    var first=Object.keys(er)[0];if(first){var i=$('#i_'+first);if(i)i.focus();return}
    a.profile={name:v.name.trim(),dob:v.dob,cc:v.cc,mobile:v.mobile.replace(/[^\d ]/g,'').trim(),photo:photo};
    if(!emailLocked)a.email=v.email.toLowerCase();
    save();toast('Details saved. Welcome in.');go('vault',{tab:ctx.tab});
  };
  var sk=$('#skip');if(sk)sk.onclick=function(){a.skips++;save();toast('Skipped for now. You can finish this any time.');go('vault',{tab:ctx.tab})};
};

/* data-join buttons across the page */
function openJoin(el){
  var a=A(),plan=el.dataset.plan,tab=el.dataset.tab;
  if(a){
    if(plan){if(plan==='heirloom')a.heirloom=true;else if(PLANS[plan])a.plan=plan;save();toast(plan==='heirloom'?'Heirloom Box added (preview).':PLANS[plan].name+' plan selected (preview).')}
    go('vault',{tab:tab||(plan?'plan':undefined)});
  }else go('join',{plan:plan,tab:tab,mode:el.dataset.mode});
}
document.addEventListener('click',function(e){var el=e.target.closest&&e.target.closest('[data-join]');if(el){e.preventDefault();openJoin(el)}});

/* ---------- 5. vault workspace ---------- */
var TABS=[['diary','Diary'],['audio','Audio'],['video','Video'],['capsules','Time capsules'],['people','People'],['plan','Plan']];
function greeting(){var h=new Date().getHours();return h<12?'Good morning':h<18?'Good afternoon':'Good evening'}
function usage(a){return{diary:a.diary.length,audio:mOf('audio').length,video:mOf('video').length,videoSec:mSec('video'),bytes:M.items.reduce(function(t,r){return t+(r.size||0)},0)}}
function fmtDur(s){s=Math.round(s);if(s<60)return s+' s';if(s<3600){var m=s/60;return (m%1?m.toFixed(1):m)+' min'}var h=s/3600;return (h%1?h.toFixed(1):h)+' hr'}
function meters(a){var L=lim(a),u=usage(a);
  function m(lab,val,small,pct){return '<div class="ap-meter"><span class="lab">'+lab+'</span><span class="val">'+val+' <small>'+small+'</small></span><div class="ap-bar"><i style="--w:'+Math.min(100,Math.max(0,pct))+'%"></i></div></div>'}
  var h=m('Diary',u.diary,L.diary===INF?'days, unlimited':'of '+L.diary+' days',L.diary===INF?6:u.diary/L.diary*100);
  h+=m('Audio',u.audio,L.audio===INF?'clips, unlimited':'of '+L.audio+' clips',L.audio===INF?6:u.audio/L.audio*100);
  h+=m('Video',fmtDur(u.videoSec),L.videoTotal===INF?'no cap':'of '+fmtDur(L.videoTotal)+(L.video!==INF?' · '+u.video+' of '+L.video+' clip':''),L.videoTotal===INF?6:u.videoSec/L.videoTotal*100);
  if(L.gb)h+=m('Storage',(u.bytes/1048576).toFixed(1)+' MB','of '+L.gb+' GB',u.bytes/(L.gb*1073741824)*100+(u.bytes?1:0));
  return h}
function refreshMeters(){var e=$('#meters');if(e)e.innerHTML=meters(A())}
function afterSave(msg){toast(msg||'Saved to your vault.');refreshMeters();var a=A();if(!complete(a))setTimer(function(){go('welcome',{reason:'saved',tab:vtab})},1100)}
function twoStep(btn,fn){var armed=false,t;btn.addEventListener('click',function(){if(!armed){armed=true;btn.textContent='Tap again to confirm';btn.classList.add('arm');t=setTimeout(function(){armed=false;btn.textContent=btn.dataset.l;btn.classList.remove('arm')},3000)}else{clearTimeout(t);fn()}})}

VIEWS.vault=function(){
  var a=A(),first=((a.profile&&a.profile.name)||'').split(' ')[0];
  if(ctx.tab&&TABS.some(function(t){return t[0]===ctx.tab}))vtab=ctx.tab;
  view.innerHTML='<div class="ap-vault">'+
    '<div><p class="eyebrow">Your vault</p><h1 class="ap-hello">'+greeting()+(first?', <em>'+esc(first)+'</em>':'')+'</h1></div>'+
    (complete(a)?'':'<div class="ap-banner"><p><b>Finish your details.</b> They become required the moment you save your first memory, so your messages can be signed and your people can be confirmed.</p><button class="btn small gilt" id="finish" type="button">Finish now</button></div>')+
    '<div class="ap-meters" id="meters">'+meters(a)+'</div>'+
    '<div class="ap-vt" role="tablist" aria-label="Vault sections">'+TABS.map(function(t){return '<button type="button" role="tab" id="vt-'+t[0]+'" data-t="'+t[0]+'" aria-selected="'+(t[0]===vtab)+'">'+t[1]+'</button>'}).join('')+'</div>'+
    '<div class="ap-panel" id="panel" role="tabpanel"></div>'+
    '<p class="ap-note">Preview mode. Entries and recordings stay in this browser, and no payment is taken.</p></div>';
  var f=$('#finish');if(f)f.onclick=function(){go('welcome',{reason:'required',tab:vtab})};
  $$('.ap-vt button',view).forEach(function(b){b.onclick=function(){setTab(b.dataset.t)}});
  revealTab();panel();
};
function revealTab(){var t=$('.ap-vt',view),b=t&&$('.ap-vt button[aria-selected="true"]',view);if(b)t.scrollLeft=b.offsetLeft-(t.clientWidth-b.offsetWidth)/2}
function setTab(t){recTeardown();vtab=t;$$('.ap-vt button',view).forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.t===t))});revealTab();panel()}
function clearBad(e){var t=e.target,fl=t.closest&&t.closest('.ap-fl.bad');if(fl){fl.classList.remove('bad');var er=$('.ap-err',fl);if(er)er.textContent=''}var g=$('#cpErr');if(g&&t.closest&&t.closest('#cpF'))g.textContent=''}
view.addEventListener('input',clearBad);view.addEventListener('change',clearBad);
view.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('[data-tab]');if(t&&curView==='vault')setTab(t.dataset.tab)});
function panel(){var el=$('#panel');if(!el)return;({diary:pDiary,audio:function(e){pMedia(e,'audio')},video:function(e){pMedia(e,'video')},capsules:pCapsules,people:pPeople,plan:pPlan})[vtab](el)}
function limitBox(txt){return '<div class="ap-limit"><p>'+txt+'</p><button class="btn small gilt" type="button" data-tab="plan">See plans</button></div>'}

/* diary */
function pDiary(el){
  var a=A(),L=lim(a),full=a.diary.length>=L.diary;
  el.innerHTML='<div class="ap-two"><div class="ap-box"><h3>Today’s page</h3>'+
    (full?limitBox('You have used all '+L.diary+' diary days on the '+esc(PLANS[a.plan].name)+' plan.'):
    '<form class="ap-form" id="dF" novalidate><div class="ap-fl"><label for="d_date">Date</label><input id="d_date" type="date" max="'+iso(Date.now())+'" value="'+iso(Date.now())+'"></div><div class="ap-fl" id="d_fl"><label for="d_txt">What do you want them to remember?</label><textarea id="d_txt" placeholder="Write it the way you would say it to them."></textarea><p class="ap-err" role="alert"></p></div><button class="btn gilt" type="submit">Save to my vault</button></form>')+
    '</div><div class="ap-list" id="dList"></div></div>';
  var list=$('#dList');
  list.innerHTML=a.diary.length?a.diary.map(function(d){return '<article class="ap-item"><div class="ap-meta">'+esc(fmtDate(d.date))+'</div><p>'+esc(d.text)+'</p><div class="ap-row"><span></span><button class="ap-x" type="button" data-del="'+d.id+'" data-l="Delete">Delete</button></div></article>'}).join(''):'<div class="ap-empty">Nothing written yet. Your first page will appear here.</div>';
  $$('[data-del]',list).forEach(function(b){twoStep(b,function(){a.diary=a.diary.filter(function(d){return d.id!==b.dataset.del});save();pDiary(el);refreshMeters()})});
  var f=$('#dF');if(f)f.onsubmit=function(e){e.preventDefault();var t=$('#d_txt').value.trim(),fl=$('#d_fl');
    if(t.length<3){fl.classList.add('bad');$('.ap-err',fl).textContent='Write a few words first.';return}
    a.diary.unshift({id:uid(),date:$('#d_date').value||iso(Date.now()),text:t,created:Date.now()});save();pDiary(el);afterSave('Diary page saved.')};
}

/* audio + video */
function stopStream(){if(rec&&rec.stream)rec.stream.getTracks().forEach(function(t){t.stop()})}
function recTeardown(){if(!rec)return;clearInterval(rec.iv);try{if(rec.mr&&rec.mr.state!=='inactive'){rec.mr.onstop=null;rec.mr.stop()}}catch(e){}stopStream();if(rec.url)URL.revokeObjectURL(rec.url);rec=null}
function pickMime(kind){var c=kind==='audio'?['audio/webm;codecs=opus','audio/webm','audio/mp4','audio/ogg']:['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'];try{for(var i=0;i<c.length;i++)if(MediaRecorder.isTypeSupported(c[i]))return c[i]}catch(e){}return ''}
function pMedia(el,kind){
  recTeardown();
  var a=A(),L=lim(a),isA=kind==='audio',noun=isA?'voice recording':'video';
  var maxClips=isA?L.audio:L.video,n=mOf(kind).length;
  var remain=isA?INF:(L.videoTotal===INF?INF:Math.max(0,L.videoTotal-mSec('video')));
  var perTake=Math.min(isA?L.audioSec:L.videoSec,remain),blocked=n>=maxClips||perTake<=0;
  el.innerHTML='<div class="ap-two"><div class="ap-rec" id="rec"></div><div class="ap-list" id="mList"></div></div>';
  var box=$('#rec');
  function upload(){return '<label class="btn small ap-up">Upload a file instead<input type="file" id="r_file" accept="'+kind+'/*"></label>'}
  function draw(state,msg){
    if(state==='idle'){
      box.innerHTML='<h3>'+(isA?'Record a voice note':'Record a video message')+'</h3>'+
        (blocked?limitBox(n>=maxClips?'The '+esc(PLANS[a.plan].name)+' plan holds '+maxClips+' '+noun+(maxClips>1?'s':'')+'. You have used '+(maxClips>1?'them all':'it')+'.':'You have used all the video time on the '+esc(PLANS[a.plan].name)+' plan.'):
        '<p class="ap-note">Up to '+mmss(perTake)+' per recording.'+(isA?'':' Your camera shows only to you while you record.')+'</p><button class="ap-rbtn" id="rb" type="button" aria-label="Start recording"><i></i></button>'+upload())+
        '<p class="ap-err" id="rErr" role="alert">'+(msg?esc(msg):'')+'</p>';
      var rb=$('#rb');if(rb)rb.onclick=start;var fi=$('#r_file');if(fi)fi.onchange=fromFile;
    }else if(state==='recording'){
      box.innerHTML='<h3>Recording…</h3>'+(isA?'':'<video class="ap-vid" id="live" muted playsinline autoplay></video>')+'<p class="ap-time"><span id="tm">00:00</span> <small>/ '+mmss(rec.limit)+'</small></p><button class="ap-rbtn rec" id="rb" type="button" aria-label="Stop recording"><i></i></button><p class="ap-note">It stops by itself at the limit.</p>';
      $('#rb').onclick=stop;var lv=$('#live');if(lv){lv.srcObject=rec.stream;var pp=lv.play&&lv.play();if(pp&&pp.catch)pp.catch(function(){})}
    }else{
      rec.url=URL.createObjectURL(rec.blob);
      box.innerHTML='<h3>Keep this one?</h3>'+(isA?'<audio controls src="'+rec.url+'"></audio>':'<video class="ap-vid" controls playsinline src="'+rec.url+'"></video>')+'<p class="ap-note">Length '+mmss(rec.dur)+'</p>'+
        '<div class="ap-fl"><label for="r_title">Give it a name</label><input id="r_title" maxlength="80" value="'+(isA?'Voice note':'Video message')+'"></div><div class="ap-actions"><button class="btn gilt" id="rSave" type="button">Save to my vault</button><button class="ap-lnk" id="rDrop" type="button">Discard</button></div><p class="ap-err" id="rErr" role="alert"></p>';
      $('#rSave').onclick=commit;$('#rDrop').onclick=function(){recTeardown();draw('idle')};
    }
  }
  function start(){
    var md=navigator.mediaDevices;
    if(!md||!md.getUserMedia||!window.MediaRecorder)return draw('idle','Recording is not available in this browser. You can upload a file instead.');
    var hq=a.plan!=='free',c=isA?{audio:true}:{audio:true,video:{width:{ideal:hq?1920:1280},height:{ideal:hq?1080:720},facingMode:'user'}};
    md.getUserMedia(c).then(function(stream){
      var mime=pickMime(kind),mr;
      try{mr=new MediaRecorder(stream,mime?{mimeType:mime}:undefined)}catch(e){stream.getTracks().forEach(function(t){t.stop()});return draw('idle','This browser cannot record here. You can upload a file instead.')}
      rec={kind:kind,stream:stream,mr:mr,chunks:[],t0:Date.now(),limit:perTake,mime:mr.mimeType||mime||''};
      mr.ondataavailable=function(e){if(e.data&&e.data.size)rec.chunks.push(e.data)};
      mr.onstop=function(){var r=rec;if(!r)return;clearInterval(r.iv);r.dur=Math.min(r.limit,(Date.now()-r.t0)/1000);r.blob=new Blob(r.chunks,{type:r.mime||(isA?'audio/webm':'video/webm')});stopStream();r.stream=null;draw('review')};
      mr.start(250);draw('recording');
      rec.iv=setInterval(function(){if(!rec)return;var s=(Date.now()-rec.t0)/1000,t=$('#tm');if(t)t.textContent=mmss(s);if(s>=rec.limit)stop()},200);
    }).catch(function(){draw('idle',(isA?'We could not open your microphone.':'We could not open your camera.')+' Allow access in your browser, or upload a file instead.')});
  }
  function stop(){if(rec&&rec.mr&&rec.mr.state!=='inactive')rec.mr.stop()}
  function fromFile(){var f=this.files&&this.files[0];if(!f)return;
    var u=URL.createObjectURL(f),m=document.createElement(isA?'audio':'video');m.preload='metadata';
    m.onloadedmetadata=function(){var d=m.duration;URL.revokeObjectURL(u);if(!isFinite(d)||d<=0)d=1;
      if(d>perTake+.5)return draw('idle','That file is '+mmss(d)+' long. Your plan allows '+mmss(perTake)+' here.');
      rec={kind:kind,blob:f,dur:d,limit:perTake};draw('review')};
    m.onerror=function(){URL.revokeObjectURL(u);draw('idle','We could not read that file. Try an '+(isA?'MP3, M4A or WAV':'MP4 or MOV')+' file.')};m.src=u}
  function commit(){
    var t=$('#r_title').value.trim()||(isA?'Voice note':'Video message');
    var r={id:uid(),acct:R.session,kind:kind,title:t,dur:rec.dur,created:Date.now(),blob:rec.blob,mime:rec.blob.type,size:rec.blob.size};
    mPut(r).then(function(){r.url=URL.createObjectURL(r.blob);M.items.unshift(r);recTeardown();pMedia(el,kind);afterSave((isA?'Recording':'Video')+' saved to your vault.')});
  }
  draw('idle');
  var items=mOf(kind),list=$('#mList');
  list.innerHTML=items.length?items.map(function(r){return '<article class="ap-item"><h4>'+esc(r.title)+'</h4><div class="ap-meta"><span>'+esc(fmtDate(r.created))+'</span><span>'+mmss(r.dur)+'</span></div>'+(isA?'<audio controls preload="metadata" src="'+r.url+'"></audio>':'<video controls playsinline preload="metadata" src="'+r.url+'"></video>')+'<div class="ap-row"><span></span><button class="ap-x" type="button" data-del="'+r.id+'" data-l="Delete">Delete</button></div></article>'}).join(''):'<div class="ap-empty">Nothing here yet. Your first '+noun+' will appear here.</div>';
  $$('[data-del]',list).forEach(function(b){twoStep(b,function(){mDel(b.dataset.del).then(mLoad).then(function(){pMedia(el,kind);refreshMeters()})})});
}

/* time capsules */
var cpS={trig:'date'};
function openDate(f){
  if(f.trig==='date')return f.date?new Date(f.date+'T09:00:00'):null;
  if(f.trig==='age'){var n=+f.age;if(!f.dob||!n)return null;var d=new Date(f.dob+'T09:00:00');if(isNaN(d))return null;d.setFullYear(d.getFullYear()+n);return d}
  return null}
function opensText(f){if(f.trig==='gone')return 'when you are no longer here';var d=openDate(f);return d&&!isNaN(d)?fmtDate(d):'a date you choose'}
function pCapsules(el){
  var a=A(),groups=[];
  var att='<option value="">No attachment</option>'+a.diary.map(function(d){return '<option value="d:'+d.id+'">Diary · '+esc(fmtDate(d.date))+'</option>'}).join('')+M.items.map(function(r){return '<option value="m:'+r.id+'">'+(r.kind==='audio'?'Audio':'Video')+' · '+esc(r.title)+'</option>'}).join('');
  var chips=a.people.length?'<div class="ap-chips" aria-label="Your people">'+a.people.map(function(p){return '<button type="button" data-pp="'+p.id+'">'+esc(p.name)+'</button>'}).join('')+'</div>':'';
  var O=[['date','On a date','A day you choose'],['age','At an age','When they turn…'],['gone','When I’m gone','After your people confirm']];
  el.innerHTML='<div class="ap-two"><div class="ap-box"><h3>Write a capsule</h3>'+
    '<form class="ap-form" id="cpF" novalidate>'+chips+
    '<div class="ap-grid"><div class="ap-fl" id="c_name"><label for="cp_name">Their name</label><input id="cp_name" autocomplete="off" placeholder="Maya"><p class="ap-err" role="alert"></p></div>'+
    '<div class="ap-fl" id="c_email"><label for="cp_email">Their email</label><input id="cp_email" type="email" autocomplete="off" inputmode="email" placeholder="maya@example.com"><p class="ap-err" role="alert"></p></div>'+
    '<div class="ap-fl full"><label for="cp_title">Subject <span class="opt">(optional)</span></label><input id="cp_title" maxlength="90" placeholder="A surprise for your 30th"></div>'+
    '<div class="ap-fl full" id="c_msg"><label for="cp_msg">Your message</label><textarea id="cp_msg" placeholder="Say it the way you would say it in person."></textarea><p class="ap-err" role="alert"></p></div>'+
    '<div class="ap-fl full"><label for="cp_att">Attach a memory <span class="opt">(optional)</span></label><select id="cp_att">'+att+'</select></div>'+
    '<div class="ap-fl full"><span class="lab">When should it open?</span><div class="ap-opts" role="radiogroup" aria-label="When should it open?">'+O.map(function(o){return '<button type="button" class="ap-opt" role="radio" data-trig="'+o[0]+'" aria-checked="'+(cpS.trig===o[0])+'"><b>'+o[1]+'</b><span>'+o[2]+'</span></button>'}).join('')+'</div></div>'+
    '<div class="ap-fl full" id="cpDate"><label for="cp_date">Opens on</label><input id="cp_date" type="date" min="'+iso(Date.now()+DAY)+'"></div>'+
    '<div class="ap-fl" id="cpDob"><label for="cp_dob">Their date of birth</label><input id="cp_dob" type="date" max="'+iso(Date.now())+'"></div>'+
    '<div class="ap-fl" id="cpAge"><label for="cp_age">Opens when they turn</label><input id="cp_age" type="number" min="1" max="120" inputmode="numeric" placeholder="30"></div>'+
    '</div>'+
    '<p class="ap-opens" id="cpOpens" aria-live="polite"></p>'+
    '<div class="ap-fee"><span id="cpFeeL"></span><b id="cpFee"></b></div>'+
    '<p class="ap-err" id="cpErr" role="alert"></p>'+
    '<div id="cpAct"><button class="btn gilt" id="cpReview" type="submit">Review and seal</button></div>'+
    '</form></div>'+
    '<div class="ap-list"><div class="ap-mailwrap"><p class="ap-meta" style="margin-bottom:10px">What they will receive</p><div id="cpMail"></div></div></div></div>'+
    '<div><p class="eyebrow" style="margin-bottom:14px">Sealed capsules</p><div class="ap-list" id="cpList"></div></div>';
  var F=$('#cpF');
  function read(){return{trig:cpS.trig,name:$('#cp_name').value.trim(),email:$('#cp_email').value.trim(),title:$('#cp_title').value.trim(),msg:$('#cp_msg').value.trim(),date:$('#cp_date').value,dob:$('#cp_dob').value,age:$('#cp_age').value,att:$('#cp_att').value}}
  function attLabel(v){if(!v)return '';var k=v.split(':');if(k[0]==='d'){var d=a.diary.filter(function(x){return x.id===k[1]})[0];return d?'Diary · '+fmtDate(d.date):''}var r=M.items.filter(function(x){return x.id===k[1]})[0];return r?(r.kind==='audio'?'Audio':'Video')+' · '+r.title:''}
  function mail(f){
    var nm=(a.profile&&a.profile.name)||'',who=nm||'Someone who loves you',fn=nm?nm.split(' ')[0]:'They';
    var intro=f.trig==='gone'?esc(fn)+' left this for you.':f.trig==='age'?esc(fn)+' asked us to keep this until you turned '+esc(f.age||'…')+'.':esc(fn)+' wanted you to have this today.';
    var al=attLabel(f.att);
    return '<div class="mail"><div class="mail-bar"><span>From <b>Legacy</b>, on behalf of '+esc(who)+'</span><span>To <b>'+esc(f.name||'…')+'</b> · '+esc(f.email||'email address')+'</span><span>Subject <b>'+esc(f.title||'A message for you')+'</b></span></div><div class="mail-body"><p>'+intro+'</p><div class="qt">'+esc(f.msg||'Your message appears here.')+'</div>'+(al?'<p class="ap-meta">Includes · '+esc(al)+'</p>':'')+'<span class="fakebtn">Open your message</span><p class="ap-note">To open it you confirm a one-time code sent to your phone and enter the key '+esc(fn)+' gave you.</p></div></div>'}
  function upd(){
    var f=read();
    $('#cpDate').hidden=f.trig!=='date';$('#cpDob').hidden=$('#cpAge').hidden=f.trig!=='age';
    $$('.ap-opt',F).forEach(function(b){b.setAttribute('aria-checked',String(b.dataset.trig===f.trig))});
    $('#cpOpens').textContent=f.trig==='gone'?'Opens when you are no longer here.':'Opens '+opensText(f)+'.';
    $('#cpFeeL').textContent=f.trig==='gone'?'Messages for when you are gone':'Special-day delivery, one time';
    $('#cpFee').textContent=f.trig==='gone'?'Included':money(FEE,'USD');
    $('#cpMail').innerHTML=mail(f);
  }
  function valid(f){
    var e={};
    if(!f.name)e.name='Add the name of the person it is for.';
    if(!EMAIL.test(f.email))e.email='Add a valid email address.';
    if(f.msg.length<3)e.msg='Write a few words for them.';
    var gen='';
    if(f.trig==='date'){if(!f.date)gen='Choose the day it should open.';else if(new Date(f.date+'T09:00:00')<=new Date())gen='Pick a day in the future.'}
    if(f.trig==='age'){var n=+f.age;if(!f.dob)gen='Add their date of birth so we can count the years.';else if(!(n>=1&&n<=120))gen='Enter the age they will turn, from 1 to 120.';else{var d=openDate(f);if(!d||d<=new Date())gen='They have already passed that age. Choose an older one.'}}
    return{e:e,g:gen}}
  $$('.ap-opt',F).forEach(function(b){b.onclick=function(){cpS.trig=b.dataset.trig;upd()}});
  $$('[data-pp]',F).forEach(function(b){b.onclick=function(){var p=a.people.filter(function(x){return x.id===b.dataset.pp})[0];if(p){$('#cp_name').value=p.name;$('#cp_email').value=p.email||'';upd()}}});
  F.addEventListener('input',upd);F.addEventListener('change',upd);
  F.onsubmit=function(e){e.preventDefault();
    var f=read(),v=valid(f);
    ['name','email','msg'].forEach(function(k){var fl=$('#c_'+k);fl.classList.toggle('bad',!!v.e[k]);$('.ap-err',fl).textContent=v.e[k]||''});
    $('#cpErr').textContent=v.g;
    if(Object.keys(v.e).length||v.g){var k=Object.keys(v.e)[0];if(k)$('#cp_'+k).focus();return}
    var d=openDate(f),gone=f.trig==='gone';
    $('#cpAct').innerHTML='<div class="ap-confirm"><dl><dt>For</dt><dd>'+esc(f.name)+' · '+esc(f.email)+'</dd><dt>Opens</dt><dd>'+esc(gone?'When you are no longer here':fmtDate(d))+'</dd><dt>Cost</dt><dd>'+(gone?'Included':esc(money(FEE,'USD'))+', one time')+'</dd></dl>'+(gone?'':'<p class="ap-note">Preview: no payment is taken here.</p>')+'<div class="ap-actions"><button class="btn gilt" id="cpGo" type="button">Confirm and seal</button><button class="ap-lnk" id="cpBack" type="button">Edit</button></div></div>';
    $('#cpBack').onclick=function(){$('#cpAct').innerHTML='<button class="btn gilt" id="cpReview" type="submit">Review and seal</button>'};
    $('#cpGo').onclick=function(){
      a.capsules.unshift({id:uid(),to:f.name,email:f.email,title:f.title||'A message for you',msg:f.msg,trig:f.trig,date:d?iso(d):null,age:f.age||null,att:attLabel(f.att),fee:gone?0:FEE,created:Date.now()});
      save();cpS={trig:f.trig};pCapsules(el);afterSave('Capsule sealed.')};
  };
  var L=$('#cpList');
  L.innerHTML=a.capsules.length?a.capsules.map(function(c){var gone=c.trig==='gone',days=c.date?Math.ceil((new Date(c.date+'T09:00:00')-Date.now())/DAY):0;
    return '<article class="ap-item"><div class="ap-env">'+ENV+'<div><h4>'+esc(c.title)+'</h4><div class="ap-meta" style="margin-top:6px"><span>For '+esc(c.to)+'</span><span class="tag">Sealed</span></div></div></div><p>'+esc(c.msg)+'</p><div class="ap-meta"><span>'+(gone?'Opens when you are gone':'Opens '+esc(fmtDate(c.date))+(days>0?' · in '+days.toLocaleString('en-GB')+' days':''))+'</span>'+(c.fee?'<span>'+esc(money(c.fee,'USD'))+'</span>':'')+(c.att?'<span>'+esc(c.att)+'</span>':'')+'</div><div class="ap-row"><span></span><button class="ap-x" type="button" data-del="'+c.id+'" data-l="Unseal">Unseal</button></div></article>'}).join(''):'<div class="ap-empty">No capsules yet. Seal your first message above.</div>';
  $$('[data-del]',L).forEach(function(b){twoStep(b,function(){a.capsules=a.capsules.filter(function(c){return c.id!==b.dataset.del});save();pCapsules(el)})});
  upd();
}

/* people */
function pPeople(el){
  var a=A(),n=a.people.length,extra=n>=2;
  el.innerHTML='<div class="ap-two"><div class="ap-box"><h3>Add a beneficiary</h3><p class="ap-note">Two people are included on every plan. Each extra person is '+esc(money(XBENE,'USD'))+'. They open your vault with a phone code and your key.</p>'+
    '<form class="ap-form" id="pF" novalidate><div class="ap-grid">'+
    '<div class="ap-fl" id="p_name"><label for="pp_name">Name</label><input id="pp_name" autocomplete="off"><p class="ap-err" role="alert"></p></div>'+
    '<div class="ap-fl"><label for="pp_rel">Relationship</label><select id="pp_rel">'+['Partner','Daughter','Son','Parent','Sibling','Friend','Other'].map(function(r){return '<option>'+r+'</option>'}).join('')+'</select></div>'+
    '<div class="ap-fl" id="p_email"><label for="pp_email">Email</label><input id="pp_email" type="email" autocomplete="off" inputmode="email"><p class="ap-err" role="alert"></p></div>'+
    '<div class="ap-fl" id="p_mob"><label for="pp_mob">Mobile <span class="opt">(for the code)</span></label><input id="pp_mob" type="tel" autocomplete="off" inputmode="tel" placeholder="+971 50 123 4567"><p class="ap-err" role="alert"></p></div></div>'+
    '<button class="btn gilt" type="submit">'+(extra?'Add for '+esc(money(XBENE,'USD')):'Add person')+'</button></form></div>'+
    '<div class="ap-list"><p class="ap-meta">'+Math.min(n,2)+' of 2 included'+(n>2?' · '+(n-2)+' extra':'')+'</p><div class="ap-list" id="pList"></div></div></div>';
  var L=$('#pList');
  L.innerHTML=n?a.people.map(function(p){return '<article class="ap-item"><h4>'+esc(p.name)+'</h4><div class="ap-meta"><span>'+esc(p.rel)+'</span>'+(p.extra?'<span class="tag">Extra · '+esc(money(XBENE,'USD'))+'</span>':'<span class="tag">Included</span>')+'</div><p>'+esc([p.email,p.mobile].filter(Boolean).join(' · '))+'</p><div class="ap-row"><span></span><button class="ap-x" type="button" data-del="'+p.id+'" data-l="Remove">Remove</button></div></article>'}).join(''):'<div class="ap-empty">No one added yet. Add the people who should receive your vault.</div>';
  $$('[data-del]',L).forEach(function(b){twoStep(b,function(){a.people=a.people.filter(function(p){return p.id!==b.dataset.del});a.people.forEach(function(p,i){p.extra=i>=2});save();pPeople(el)})});
  $('#pF').onsubmit=function(e){e.preventDefault();
    var nm=$('#pp_name').value.trim(),em=$('#pp_email').value.trim(),mb=$('#pp_mob').value.trim(),er={};
    if(!nm)er.name='Add their name.';
    if(!em&&mb.replace(/\D/g,'').length<7)er.email='Add an email or a mobile number.';
    else if(em&&!EMAIL.test(em))er.email='That email does not look right.';
    ['name','email'].forEach(function(k){var fl=$('#p_'+k);fl.classList.toggle('bad',!!er[k]);$('.ap-err',fl).textContent=er[k]||''});
    if(er.name||er.email)return;
    a.people.push({id:uid(),name:nm,rel:$('#pp_rel').value,email:em,mobile:mb,extra:a.people.length>=2});save();pPeople(el);toast(nm+' added.');
  };
}

/* plan */
function planLine(id){var p=PLANS[id];return id==='free'?'Free for 30 days':money(p.amt,'USD')+' '+p.per}
function pPlan(el){
  var a=A();
  el.innerHTML='<div class="ap-box"><h3>Your plan</h3><div class="ap-plans" role="radiogroup" aria-label="Plan">'+ORDER.map(function(id){return '<button type="button" class="ap-pl" role="radio" aria-checked="'+(a.plan===id)+'" data-pl="'+id+'"><b>'+PLANS[id].name+'</b><span class="p">'+esc(planLine(id))+'</span><span class="s">'+esc(PLANS[id].sum)+'</span></button>'}).join('')+'</div>'+
    '<p class="ap-note">Preview: no payment is taken, so switching changes your limits straight away.'+(a.plan==='free'?' Your free plan is valid for '+daysLeft(a)+' more days.':'')+'</p></div>'+
    '<div class="ap-box"><h3>The Heirloom Box</h3><p class="ap-sub">We send your family a digital copy of your memories, presented in a VIP keepsake box. '+esc(aedMoney(109))+' a year.</p><div class="ap-actions"><button class="btn'+(a.heirloom?'':' gilt')+'" id="heir" type="button">'+(a.heirloom?'Remove the Heirloom Box':'Add the Heirloom Box')+'</button>'+(a.heirloom?'<span class="ap-meta"><span class="tag">Added · preview</span></span>':'')+'<button class="ap-lnk" id="seeAdd" type="button">See add-ons on the site</button></div></div>';
  $$('[data-pl]',el).forEach(function(b){b.onclick=function(){a.plan=b.dataset.pl;save();topbar();refreshMeters();pPlan(el);toast(PLANS[a.plan].name+' plan selected (preview).')}});
  $('#heir').onclick=function(){a.heirloom=!a.heirloom;save();pPlan(el);toast(a.heirloom?'Heirloom Box added (preview).':'Heirloom Box removed.')};
  $('#seeAdd').onclick=function(){closeApp();setTimeout(function(){var t=$('#pricing');if(t)window.scrollTo({top:t.getBoundingClientRect().top+window.scrollY,behavior:RM?'auto':'smooth'})},80)};
}

/* ---------- 6. landing page: calculators, currency, capsule demo ---------- */
function calcRender(el){
  var u=+el.dataset.unit,min=+el.dataset.min,max=+el.dataset.max,noun=el.dataset.noun||'';
  if(el._n==null)el._n=+el.dataset.start;
  var n=el._n,out=$('output',el),minus=$('[data-d="-1"]',el),plus=$('[data-d="1"]',el);
  out.textContent=noun==='GB'?n+' GB':n+' '+(noun==='message'?(n===1?'message':'messages'):noun);
  $('.t',el).textContent=money(u*n,'USD');
  $('small',el).textContent=el.dataset.per||'';
  minus.disabled=n<=min;plus.disabled=n>=max;
}
document.addEventListener('click',function(e){
  var t=e.target,b=t.closest&&t.closest('.pr-step button[data-d]');
  if(b){var c=b.closest('.pr-calc'),st=+c.dataset.step||1,n=(c._n==null?+c.dataset.start:c._n)+(+b.dataset.d)*st;c._n=Math.max(+c.dataset.min,Math.min(+c.dataset.max,n));calcRender(c);return}
  var cu=t.closest&&t.closest('.pr-cur button[data-cur]');
  if(cu){R.cur=cu.dataset.cur;save();renderPrices();return}
  var o=t.closest&&t.closest('.cp-opt[data-cp]');
  if(o)capsuleDemo(o.dataset.cp);
});

var CPD={
  date:{l:'Happy wedding day, my darling. Be gentle with each other.',f:'For Maya',o:'Opens on 14 June 2041'},
  age:{l:'Thirty already. I am so proud of you. Open the little blue box first.',f:'For Maya',o:'Opens the day she turns 30'},
  gone:{l:'If you are reading this, I could not be there to say it, so I wrote it down. I love you.',f:'For Maya',o:'Opens when I am gone'}
};
function capsuleDemo(k){
  var d=CPD[k];if(!d)return;
  $$('.cp-opt[data-cp]').forEach(function(b){b.setAttribute('aria-checked',String(b.dataset.cp===k))});
  var L=$('#cpLetter');
  function set(){var p=$('#cpLine');if(p)p.textContent=d.l;var f=$('#cpFor');if(f)f.textContent=d.f;var o=$('#cpOpen');if(o)o.textContent=d.o;if(L)L.classList.remove('swap')}
  if(L&&!RM){L.classList.add('swap');setTimeout(set,260)}else set();
}

/* arrow keys inside radio groups and tab lists */
document.addEventListener('keydown',function(e){
  var k=e.key;if(k!=='ArrowRight'&&k!=='ArrowLeft'&&k!=='ArrowDown'&&k!=='ArrowUp')return;
  var el=e.target.closest&&e.target.closest('[role="radio"],[role="tab"]');if(!el)return;
  var g=el.parentElement,items=$$('[role="'+el.getAttribute('role')+'"]',g);if(items.length<2)return;
  var i=items.indexOf(el),n=(k==='ArrowRight'||k==='ArrowDown')?(i+1)%items.length:(i-1+items.length)%items.length;
  e.preventDefault();items[n].focus();items[n].click();
});

/* ---------- start ---------- */
renderPrices();updateNav();routeFromHash();
})();
