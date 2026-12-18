const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const root=fs.realpathSync(process.argv[2]),out=process.argv[3];fs.mkdirSync(out,{recursive:true});
const types={'.js':'application/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.ttf':'font/ttf','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(file!==root&&!file.startsWith(root+path.sep))return res.writeHead(403).end();if(file===root)file=path.join(root,'index.html');if(!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);});
(async()=>{
 let browser;
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const width of [320,390,430]){
   const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
   const errors=[];page.on('pageerror',error=>errors.push(String(error)));
   // All traffic to real services is blocked, including Supabase.
   await page.route('**/*',route=>route.request().url().startsWith(url+'/')||route.request().url().startsWith('data:')?route.continue():route.abort());
   await page.goto(url,{waitUntil:'domcontentloaded'});
   await page.getByTestId('general-checkout-screen').waitFor({timeout:45000});
   const screen=page.getByTestId('general-checkout-screen');
   assert.equal(await page.getByRole('tab').count(),4);
   assert.equal(await page.getByText('Pay now',{exact:true}).count(),0);
   assert.equal(await page.getByText('Get checkout total',{exact:true}).count(),1);
   await page.getByText('Choose delivery address',{exact:true}).first().tap();
   await page.getByTestId('preview-cart-address-sheet').waitFor();
   await page.getByRole('button',{name:'Close',exact:true}).tap();
   await page.getByRole('checkbox',{name:'Store pickup',exact:true}).tap();
   await page.getByRole('button',{name:'Get checkout total',exact:true}).tap();
   await page.getByRole('checkbox',{name:'Wantiss Wallet',exact:true}).waitFor();
   assert.equal(await page.getByRole('checkbox',{name:'Credit or debit card',exact:true}).count(),0);
   assert.equal(await page.getByText('Ask a friend to pay',{exact:true}).count(),0);
   await page.getByRole('tab',{name:'Details',exact:true}).tap();
   await page.getByRole('button',{name:'Details',exact:true}).tap();
   await page.getByText('Amount payable',{exact:true}).last().waitFor();
   await page.getByRole('button',{name:'Done',exact:true}).tap();
   await page.screenshot({path:path.join(out,'checkout-'+width+'.png')});
   assert.ok(await screen.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'checkout wrapper horizontal overflow');
   await page.getByRole('button',{name:'Pay now',exact:true}).tap();
   assert.equal(await page.getByTestId('fixture-action').innerText(),'wallet');
   assert.deepEqual(errors,[]);
   console.log('PASS',width,'px: address, pickup, quote, details, wallet callback, no unsupported rails');
   await page.goto(url+'/?review=1',{waitUntil:'domcontentloaded'});
   await page.getByTestId('general-checkout-screen').waitFor({timeout:45000});
   await page.getByText('Review order',{exact:true}).first().waitFor();
   assert.equal(await page.getByText('Pay now',{exact:true}).count(),0);
   assert.equal(await page.getByText('Get checkout total',{exact:true}).count(),0);
   assert.equal(await page.getByRole('button',{name:'Payment unavailable',exact:true}).isDisabled(),true);
   await page.getByRole('checkbox',{name:'Store pickup',exact:true}).tap();
   await page.getByRole('button',{name:'Details',exact:true}).tap();
   await page.getByRole('button',{name:'Done',exact:true}).tap();
   assert.equal(await page.getByTestId('fixture-action').innerText(),'');
   assert.deepEqual(errors,[]);
   console.log('PASS',width,'px: non-payment review, pickup selection, amount review and no payment callback');
   await page.close();
  }
 }finally{await browser?.close();server.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
