import re,sys
base=open('legacy_v2_base.html',encoding='utf-8').read()
rd=lambda p:open('src/'+p,encoding='utf-8').read()
css,js,cap,pri,ovl=rd('app.css'),rd('app.js'),rd('capsules.html'),rd('pricing.html'),rd('overlay.html')
h=base
def sub1(old,new,label):
    global h
    n=h.count(old)
    if n!=1: sys.exit('FAIL %s: %d matches'%(label,n))
    h=h.replace(old,new)

# 1. replace the old pricing section with capsules + new pricing
m=re.search(r'<section class="chapter" id="pricing">.*?</section>\n',h,re.S)
if not m: sys.exit('FAIL: old pricing section not found')
h=h[:m.start()]+cap.rstrip()+'\n\n'+pri.rstrip()+'\n'+h[m.end():]

# 2. nav: capsules link + Begin opens the join flow
sub1('<li><a href="#delivery" data-go>Delivery</a></li>\n','<li><a href="#delivery" data-go>Delivery</a></li>\n    <li><a href="#capsules" data-go>Capsules</a></li>\n','nav link')
sub1('<a class="btn small solid" href="#key" data-go>Begin</a>','<button class="btn small solid" id="navJoin" type="button" data-join>Begin</button>','nav begin')

# 3. closing band CTA opens the join flow
sub1('<a class="btn gilt" href="#key" data-go>Begin your legacy</a>\n  </div>\n</section>\n</main>','<button class="btn gilt" type="button" data-join>Begin your legacy</button>\n  </div>\n</section>\n</main>','band cta')

# 4. overlay after footer
sub1('</footer>\n','</footer>\n\n'+ovl.rstrip()+'\n','overlay')

# 5. css before the last </style>
i=h.rfind('</style>')
if i<0: sys.exit('FAIL: no </style>')
h=h[:i]+'\n/* ===== Account layer, capsules, membership ===== */\n'+css+'\n'+h[i:]

# 6. pause the 3D loop while the account layer is open
sub1("function loop(){\n  raf=requestAnimationFrame(loop);\n  if(!active){cancelAnimationFrame(raf);raf=0;return}\n",
     "function loop(){\n  raf=requestAnimationFrame(loop);\n  if(!active){cancelAnimationFrame(raf);raf=0;return}\n  if(document.body.classList.contains('app-open')){lastT=0;return}\n",'loop pause')

# 7. app script last
j=h.rfind('</script>')
h=h[:j+9]+'\n\n<script>\n'+js+'\n</script>'+h[j+9:]

open('index.html','w',encoding='utf-8').write(h)
print('built index.html: %d KB'%(len(h.encode())//1024))
