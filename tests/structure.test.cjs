const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
test('existing games remain present and scripts load in dependency order',()=>{
 const html=fs.readFileSync('index.html','utf8');
 const games=[...html.matchAll(/data-game="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(games,['ttt','four','rps','dots','fleet','memory','words']);
 const scripts=['dictionary.js','game.js','sound.js','invite.js','catalog.js'];let previous=-1;
 for(const file of scripts){assert.ok(fs.existsSync(file));const index=html.indexOf('src="'+file+'"');assert.ok(index>previous,`${file} loads out of order`);previous=index}
});
