import os,sys,json,time,asyncio,http.server,threading,functools,os
from playwright.sync_api import sync_playwright
# usage: shot.py out_prefix '<js returning after setup>' ... pairs name::js
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..'));os.makedirs('out',exist_ok=True)
W,H=int(os.environ.get('W',1280)),int(os.environ.get('H',720))
h=functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT)
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k): super().__init__(*a,directory=ROOT,**k)
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q);threading.Thread(target=srv.serve_forever,daemon=True).start();port=srv.server_port
three=open(os.environ['THREE_JS']).read()   # three@0.128.0 build/three.min.js
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':W,'height':H})
    pg.on('console',lambda m:print('LOG',m.text[:600]) if m.type in('error','log','warning') and 'GPU stall' not in m.text else None);pg.on('pageerror',lambda e:print('ERR',str(e)[:900]))
    pg.route('**/three.min.js',lambda r:r.fulfill(body=three,content_type='text/javascript'));pg.route('**/fonts.g*/**',lambda r:r.abort())
    pg.add_init_script("window.__TEST=1;"+("try{localStorage.setItem('tokyo3dq','%s')}catch(e){}"%os.environ.get('Q','1')))
    t=time.time();pg.goto(f'http://127.0.0.1:{port}/index.html');
    try: pg.wait_for_function("(!document.querySelector('#go').disabled)||document.querySelector('.err')",timeout=560000)
    except Exception as e: print('timeout',str(e)[:100]); print(pg.evaluate("document.querySelector('#loadTxt').textContent"))
    print('ready',round(time.time()-t,1))
    for a in sys.argv[1:]:
        n,js=a.split('::',1);t=time.time()
        try:
            r=pg.evaluate("async()=>{const N=(k=3)=>{for(let i=0;i<k;i++){window.__nd=i<k-1;tick(performance.now()+i*40)}window.__nd=false};const W=async()=>{for(let i=0;i<4000&&paused;i++)await new Promise(r=>setTimeout(r,20))};const D0=(s)=>{$('#start').hidden=true;document.body.classList.remove('pre');started=true;paused=false};"+js+"}")
            if r is not None: print(n,json.dumps(r,ensure_ascii=False)[:1500])
            if not n.startswith('_'): pg.screenshot(path=f'out/{n}.png',timeout=120000)
            print(n,round(time.time()-t,1),'s')
        except Exception as e: print('FAIL',n,str(e)[:600])
    b.close()
