import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync('dist/client/terminal-workspace.js','utf8');
class Node {
 constructor(){this.children=[];this.hidden=false;this.expanded=false;this.classList={contains:()=>this.expanded};}
 append(child){child.parentElement?.detach(child);this.children.push(child);child.parentElement=this;}
 detach(child){this.children=this.children.filter(n=>n!==child);}
 prepend(child){child.parentElement?.detach(child);this.children.unshift(child);child.parentElement=this;}
 insertBefore(child,before){child.parentElement?.detach(child);this.children.splice(this.children.indexOf(before),0,child);child.parentElement=this;}
}
const terminal=new Node(),price=new Node(),scroll=new Node(),section=new Node();
terminal.append(scroll);scroll.append(price);price.append(section);
terminal.querySelector=s=>({'.broker-price-pane':price,'.broker-charts-scroll':scroll,'.research-chart':section,'.terminal-price-dock':terminal.children.find(n=>n.className==='terminal-price-dock')}[s]);
const ctx=vm.createContext({terminalPricePinned:true,matchMedia:()=>({matches:false}),document:{createElement:()=>new Node()}});
vm.runInContext(source.slice(source.indexOf('function updateTerminalPriceDock('),source.indexOf('const dockSetTerminalExpanded=')),ctx);
ctx.updateTerminalPriceDock(terminal);const dock=terminal.querySelector('.terminal-price-dock');
assert.equal(section.parentElement,dock,'Compact pinned chart is outside the scrolling data');assert.equal(dock.hidden,false);
ctx.updateTerminalPriceDock(terminal);assert.equal(dock.children.length,1,'Repeated cursor updates never duplicate the chart');
terminal.expanded=true;ctx.updateTerminalPriceDock(terminal);assert.equal(section.parentElement,price,'Expanded chart returns to the resizable left pane');assert.equal(dock.hidden,true);
ctx.matchMedia=()=>({matches:true});ctx.updateTerminalPriceDock(terminal);assert.equal(section.parentElement,dock,'Expanded mobile pin remains outside data scrolling');assert.equal(dock.hidden,false);terminal.expanded=false;ctx.updateTerminalPriceDock(terminal);assert.equal(section.parentElement,dock);
ctx.terminalPricePinned=false;ctx.updateTerminalPriceDock(terminal);assert.equal(section.parentElement,price,'Unpinned chart scrolls with data');assert.equal(dock.hidden,true);
const research=fs.readFileSync('dist/client/research.js','utf8');
const factor=vm.createContext({finite:Number.isFinite,avgLast:(a,n)=>a.slice(-n).reduce((x,y)=>x+y,0)/n,decimal:n=>n.toFixed(2),signed:n=>n.toFixed(2)+'%'});
vm.runInContext(research.slice(research.indexOf('function quantifiedCompanyFactors('),research.indexOf('function factorGroups(')),factor);
const facts=factor.quantifiedCompanyFactors({}, {price:80,date:'2026-10-01'}, Array.from({length:60},()=>({c:100})));
assert.ok(facts.some(f=>!f.good&&f.critical&&f.head.includes('跌破季線')));
assert.ok(!research.includes('class="volume-axis-status"'),'No stray green volume-axis status');
console.log('Compact pin/unpin, expansion restoration, single chart instance and season-line risk factors passed.');
