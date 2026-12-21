'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {normalize,roomFromUrl,inviteUrl} = require('../invite');
test('invite links contain only a valid normalized room code', () => {
  const url=inviteUrl('https://example.com/little-playroom/?old=1#game',' abcd23 ');
  assert.equal(url,'https://example.com/little-playroom/?room=ABCD23');
  assert.equal(roomFromUrl(url),'ABCD23');
  assert.equal(normalize('  abcd23  '),'ABCD23');
});
test('invalid and malformed links cannot become room codes', () => {
  for (const url of ['bad','https://example.com/?room=abc','https://example.com/?room=000000','https://example.com/?room=%3Cscript%3E']) assert.equal(roomFromUrl(url),'');
  assert.throws(()=>inviteUrl('https://example.com/','bad!'));
});

test('invited player with saved name receives a prefilled room and automatic join', () => {
  const vm=require('node:vm'),fs=require('node:fs');
  class Element {constructor(){this.value='';this.textContent='';this.disabled=false;this.events={};this.clicked=0}addEventListener(n,f){this.events[n]=f}click(){this.clicked++;if(this.events.click)this.events.click()}focus(){}}
  const items=Object.fromEntries(['join','playerName','codeInput','status','copy','invite','roomCode'].map(x=>['#'+x,new Element()]));items['#copy'].disabled=true;let scheduled;
  const window={document:{querySelector:s=>items[s]},location:{href:'https://example.com/play/?room=ABCD23'},localStorage:{getItem:()=> 'Sam',setItem(){}},setTimeout:fn=>{scheduled=fn},navigator:{clipboard:{writeText:async()=>{}}}};
  class MutationObserver {observe(){}}
  vm.runInNewContext(fs.readFileSync(require.resolve('../invite'),'utf8'),{window,URL,MutationObserver});
  assert.equal(items['#codeInput'].value,'ABCD23');assert.equal(items['#playerName'].value,'Sam');scheduled();assert.equal(items['#join'].clicked,1);assert.equal(items['#invite'].disabled,true);
});
