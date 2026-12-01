const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),screen=fs.readFileSync(path.join(root,'src/screens/Rideza/RidezaHomeScreen.tsx'),'utf8'),data=fs.readFileSync(path.join(root,'src/screens/Rideza/previewData.ts'),'utf8'),app=fs.readFileSync(path.join(root,'App.tsx'),'utf8'),home=fs.readFileSync(path.join(root,'src/screens/Main/mainHomeScreen.tsx'),'utf8');
assert.match(app,/onRidezaPress=\{__DEV__ \? \(\) => setBuyerScreen\('rideza'\)/);
assert.match(home,/if\(label==='Rideza'\)onRidezaPress\?\.\(\)/);
assert.match(app,/buyerScreen === 'rideza'[\s\S]*?if \(!__DEV__\)/);
for(const name of ['Browse by category','Available near you','Recommended for you','Deals & offers','Browse models','Rental companies','Your vehicle','Benefits','More to discover','Recently viewed']) assert.ok(screen.includes(name),name);
assert.match(screen,/borderRadius:7,backgroundColor:'#f7f8fa',borderWidth:\.5/);
assert.match(screen,/height:65,borderRadius:18,backgroundColor:p.dock,borderWidth:\.5/);
assert.match(screen,/rgba\(255,255,255,0\.88\)/);
assert.match(screen,/rgba\(24,33,44,0\.88\)/);
assert.ok(screen.includes('FloatingQuickMenuButton'));
assert.ok(screen.includes("txt(tab==='Home'?'Rideza':tab,22,'600'"));
assert.ok(!screen.includes('quickColors'));
assert.ok(screen.includes('backgroundColor:p.chip}]}>{icon(i,24,p.ink)}'));
assert.ok(screen.includes('icon(i,28,p.ink)'));
assert.ok(data.includes("['Home','Categories','My Garage','Bookings','Hub']"));
assert.ok(screen.includes("['home','list','archive','calendar','grid']"));
assert.ok(screen.includes("profile('Rideza Hub','Wantiss account','grid')"));
assert.ok(!/BlurView|backdropFilter|WebView|Rideza Live|Rideza AI/.test(screen));
assert.match(screen,/Your car\. Your garage\./);assert.match(screen,/tab==='My Garage'\?[\s\S]*?garageCard\(\)/);
assert.ok(screen.includes('Payment does not authorize driving.'));
assert.ok(screen.includes('For sale')&&screen.includes('For rent'));
assert.ok(data.includes('Sample provider 1')&&!data.includes('Capital Rentals'));
for(const n of ['hero','economy','suv','luxury','family','corolla','rav4','glc','palisade','electric','pickup','moto','deal-rav4','deal-palisade','deal-corolla']){
 const b=fs.readFileSync(path.join(root,'src/screens/Rideza/assets',n+'.webp'));assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WEBP');assert.equal(b.readUInt32LE(4)+8,b.length);if(n.startsWith('deal-'))assert.equal(b.toString('ascii',12,16),'VP8X');
}
console.log('Rideza homepage source contracts and fixture signatures passed; device parity not certified.');
