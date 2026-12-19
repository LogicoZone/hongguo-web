const { chromium } = require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  page.on('console',m=>console.log('browser:',m.text()));
  page.on('pageerror',e=>console.error('browser error:',e));
  page.on('requestfailed',r=>console.error('request failed:',r.url(),r.failure()));
  await page.goto('http://127.0.0.1:8765/',{waitUntil:'load'});
  await page.waitForFunction(()=>document.querySelector('#result')?.textContent?.startsWith('WASM_METADATA_BROWSER='),{},{timeout:60000});
  const text=await page.locator('#result').textContent();
  console.log(text);
  if(!text.startsWith('WASM_METADATA_BROWSER=PASS'))throw Error('Browser fixture failed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
