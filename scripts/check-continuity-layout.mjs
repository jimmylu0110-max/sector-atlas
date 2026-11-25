import fs from 'node:fs';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';
const html=fs.readFileSync('dist/client/index.html','utf8').replace(/<link\b[^>]*href="([^"]+\.css)(?:\?[^"]*)?"[^>]*>/g,(_,path)=>'<style>'+fs.readFileSync('dist/client/'+path.replace(/^\//,''),'utf8')+'</style>');
const dom=new JSDOM(html),d=dom.window.document;
d.body.insertAdjacentHTML('beforeend','<table class="momentum-table ranking-two-rows"><tbody><tr><td class="continuity-cell"><small class="rank-metric-label">延續性</small><details><summary><b>延續 56｜轉弱觀察</b></summary>明細</details><small>強勢 2/10 日 · 回檔 1.2 ATR</small></td></tr></tbody></table>');
const css=el=>dom.window.getComputedStyle(el);
assert.equal(css(d.querySelector('.continuity-cell details')).marginTop,'0px');
assert.equal(css(d.querySelector('.continuity-cell summary')).paddingTop,'0px');
assert.match(css(d.querySelector('tr:has(.continuity-cell)')).gridTemplateRows,/minmax\(64px,auto\)/);
console.log('Continuity cell overrides global disclosure spacing and fixed 60px rows');dom.window.close();
