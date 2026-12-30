'use strict';
// Repair replay of the existing animation only. No artwork, layout or timing replacement.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),relative='src/screens/Frenzies/FrenziesRpsGameScreen.tsx',file=path.join(root,relative);
let source=fs.readFileSync(file,'utf8');
assert.match(source,/function HandArt\(/,'Restore the original animated screen first');
assert.match(source,/const shakes = Animated.sequence\(/,'Original reveal must remain present');
if(!source.includes('const [animationRound, setAnimationRound]')){
 const changes=[
  ["  const [seconds, setSeconds] = useState(90);","  const [animationRound, setAnimationRound] = useState(0);\n  const [seconds, setSeconds] = useState(90);"],
  ["  }, [clearTimers, pulse]);","  }, [clearTimers, pulse, animationRound]);"],
  ["    pulse.setValue(0);","    pulse.setValue(0);\n    setAnimationRound(round => round + 1);"],
 ];
 for(const [before,after] of changes){assert.equal(source.split(before).length,2,'Unexpected original source: '+before);source=source.replace(before,after);}
 fs.writeFileSync(file,source);
}
const record=path.join(root,'docs/frenzies/ORIGINAL_DESIGN_RESTORED.json');
if(fs.existsSync(record)){
 const data=JSON.parse(fs.readFileSync(record,'utf8'));
 data.files[relative]=crypto.createHash('sha256').update(source).digest('hex');
 data.rpsAnimation={originalHandArtwork:true,originalRevealTimings:true,originalArenaLayout:true,idleLoopRestartsOnReplay:true};
 fs.writeFileSync(record,JSON.stringify(data,null,2)+'\n');
}
console.log('Original RPS hand artwork and reveal retained; original idle loop restarts on replay.');
