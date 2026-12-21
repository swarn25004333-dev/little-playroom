'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const {matches,categories}=require('../catalog');
test('search ignores case and whitespace and respects category',()=>{const game={text:'Dots & Boxes Draw lines',category:'board'};assert.equal(matches(game,'  BOXES  ','all'),true);assert.equal(matches(game,'boxes','board'),true);assert.equal(matches(game,'boxes','word'),false);assert.equal(matches(game,'missing','all'),false)});
test('all seven current games have categories',()=>{assert.deepEqual(Object.keys(categories).sort(),['dots','fleet','four','memory','rps','ttt','words'])});
test('catalog filters cards and reports an empty search',()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 function el(text='',dataset={}){return {textContent:text,dataset,hidden:false,value:'',events:{},attributes:{},addEventListener(n,f){this.events[n]=f},setAttribute(k,v){this.attributes[k]=v}}}
 const search=el(),empty=el(),cards=[el('Tic Tac Toe',{game:'ttt'}),el('Word Chain',{game:'words'})],filters=[el('All',{filter:'all'}),el('Word',{filter:'word'})];
 const document={querySelector:s=>s==='#gameSearch'?search:s==='#noGames'?empty:null,querySelectorAll:s=>s==='[data-filter]'?filters:s==='.game[data-game]'?cards:[]};
 vm.runInNewContext(fs.readFileSync(require.resolve('../catalog'),'utf8'),{window:{document}});
 filters[1].events.click();assert.equal(cards[0].hidden,true);assert.equal(cards[1].hidden,false);assert.equal(filters[1].attributes['aria-pressed'],'true');
 search.value='missing';search.events.input();assert.equal(empty.hidden,false);assert.equal(cards[1].hidden,true);
});
