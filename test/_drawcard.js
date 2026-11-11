function drawCard(cv,name,key){
  var W=1600,H=1000,c=cv.getContext('2d');cv.width=W;cv.height=H;
  function rr(x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
  var gg=c.createLinearGradient(0,0,W,H);gg.addColorStop(0,'#8a6420');gg.addColorStop(.28,'#d6b968');gg.addColorStop(.48,'#f4e5b2');gg.addColorStop(.7,'#bd9139');gg.addColorStop(1,'#8a6420');
  rr(0,0,W,H,44);c.fillStyle=gg;c.fill();
  var bg=c.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#fbf8f0');bg.addColorStop(1,'#efe6d1');
  rr(10,10,W-20,H-20,36);c.fillStyle=bg;c.fill();
  rr(34,34,W-68,H-68,22);c.strokeStyle='rgba(196,160,82,.75)';c.lineWidth=3;c.stroke();
  /* corner diamonds */
  [[34,34],[W-34,34],[34,H-34],[W-34,H-34]].forEach(function(p){c.save();c.translate(p[0],p[1]);c.rotate(Math.PI/4);c.fillStyle='#c4a052';c.fillRect(-8,-8,16,16);c.restore()});
  var pad=100;
  c.textBaseline='alphabetic';c.textAlign='left';
  var LS='letterSpacing' in c;
  var wg=c.createLinearGradient(pad,0,pad+560,0);wg.addColorStop(0,'#8a6420');wg.addColorStop(.5,'#d6b968');wg.addColorStop(1,'#a97b28');
  c.fillStyle=wg;c.font='600 84px Cinzel,"Times New Roman",serif';if(LS)c.letterSpacing='20px';c.fillText('LEGACY',pad,pad+96);
  c.fillStyle='#85621c';c.font='600 21px Manrope,"Avenir Next",sans-serif';if(LS)c.letterSpacing='9px';c.fillText('RECOVERY CARD',pad+4,pad+150);if(LS)c.letterSpacing='0px';
  /* emblem */
  c.save();c.translate(W-pad-80,pad-6);c.scale(2.9,2.9);c.strokeStyle='#b88a32';c.fillStyle='#b88a32';c.lineWidth=2;c.lineJoin='round';
  var p1=new Path2D('M7 54V25C7 14 18 10 24 2c6 8 17 12 17 23v29'),p2=new Path2D('M14 54V27c0-7 6-10 10-17 4 7 10 10 10 17v27'),p3=new Path2D('M18 54V38h12v16M16 38h16'),p4=new Path2D('M24 17l1.6 4.4L30 23l-4.4 1.6L24 29l-1.6-4.4L18 23l4.4-1.6z');
  c.stroke(p1);c.lineWidth=1.2;c.stroke(p2);c.lineWidth=2;c.stroke(p3);c.fill(p4);c.restore();
  /* key */
  c.fillStyle='#85621c';c.font='600 21px Manrope,"Avenir Next",sans-serif';if(LS)c.letterSpacing='9px';c.fillText('VAULT KEY',pad+4,500);if(LS)c.letterSpacing='0px';
  var kf=84,tr=12,gap=70,avail=W-pad*2-8;
  function kwid(f){c.font='600 '+f+'px Cinzel,"Times New Roman",serif';var t=0;for(var q=0;q<16;q++)t+=c.measureText(key.charAt(q)).width;return t+tr*12+gap*3}
  var kw0=kwid(kf);if(kw0>avail)kf=Math.floor(kf*avail/kw0);
  c.font='600 '+kf+'px Cinzel,"Times New Roman",serif';c.fillStyle='#111a40';
  var gx=pad+4;
  for(var g=0;g<4;g++){
    for(var i=0;i<4;i++){var ch=key.charAt(g*4+i);c.fillText(ch,gx,610);gx+=c.measureText(ch).width+(i<3?tr:0)}
    if(g<3){c.fillStyle='#b88a32';c.fillRect(gx+(gap-34)/2,578,34,3);c.fillStyle='#111a40';gx+=gap}
  }
  /* footer */
  var nf=92,nmax=W-pad*2-540;
  c.font='italic 500 '+nf+'px "Cormorant Garamond",Georgia,serif';
  var nw=c.measureText(name||'').width;if(nw>nmax){nf=Math.max(40,Math.floor(nf*nmax/nw));c.font='italic 500 '+nf+'px "Cormorant Garamond",Georgia,serif'}
  c.fillStyle='#111a40';c.fillText(name||'',pad,H-pad-14);
  c.fillStyle='#4a5478';c.font='400 25px Manrope,"Avenir Next",sans-serif';c.textAlign='right';
  c.fillText('Opens only with a one-time code',W-pad,H-pad-34);c.fillText('sent to the beneficiary’s phone.',W-pad,H-pad);
}
