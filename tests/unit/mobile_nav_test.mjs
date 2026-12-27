import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

class Node {
  constructor(tag='div') { this.tagName=tag.toUpperCase();this.children=[];this.attributes={};this.listeners={};this.dataset={};this.id='';this.className='';this.textContent='';this.parentNode=null;this.href='';this.focused=false; }
  set innerHTML(value) { this._html=value;this.children=[];if(value.includes('<span>')){const s=new Node('span');s.textContent='Menu';this.appendChild(s);} }
  get innerHTML(){return this._html||'';}
  appendChild(n){n.parentNode=this;this.children.push(n);return n;}
  insertBefore(n,ref){n.parentNode=this;const i=this.children.indexOf(ref);if(i<0)this.children.push(n);else this.children.splice(i,0,n);return n;}
  setAttribute(k,v){this.attributes[k]=String(v);}
  getAttribute(k){return this.attributes[k]??null;}
  addEventListener(k,fn){(this.listeners[k] ||= []).push(fn);}
  dispatch(k,event={}){for(const fn of this.listeners[k]||[])fn({target:this,...event});}
  querySelector(sel){if(sel==='span')return this.children.find(x=>x.tagName==='SPAN')||null;if(sel==='a[href]')return this.children.find(x=>x.tagName==='A'&&x.href)||null;return null;}
  querySelectorAll(sel){if(sel==='a[href]')return this.children.filter(x=>x.tagName==='A'&&x.href);return [];}
  focus(){this.focused=true;}
}
function setup(admin=false){
 const header=new Node('header'),wrap=new Node('div'),nav=new Node('nav'),home=new Node('a'),features=new Node('a'),outside=new Node('button');
 home.href='index.html';features.href='features.html';nav.appendChild(home);nav.appendChild(features);header.appendChild(wrap);header.appendChild(nav);
 header.querySelector=sel=>sel==='.qv-wrap'?wrap:sel==='.qv-nav'?nav:null;
 header.contains=n=>n===header||n===wrap||n===nav||n===home||n===features||n?.className==='qv-menu-toggle';
 const body={classList:{contains:name=>admin&&name==='adm-x'}};
 const docListeners={};const document={body,querySelector:sel=>sel==='.qv-hdr'?header:null,createElement:tag=>new Node(tag),addEventListener:(k,fn)=>{docListeners[k]=fn;}};
 let mediaListener;const window={matchMedia:()=>({matches:false,addEventListener:(k,fn)=>{mediaListener=fn;}})};
 const location={pathname:'/features.html',href:'https://qelvyro.test/features.html'};
 return {header,wrap,nav,home,features,outside,document,window,location,docListeners,get mediaListener(){return mediaListener;},get button(){return wrap.children.find(x=>x.className==='qv-menu-toggle');}};
}
const fullSource=await readFile(new URL('../../assets/js/v6-public.js',import.meta.url),'utf8');
const source=fullSource.slice(fullSource.indexOf('/* Shared accessible mobile navigation'));
const x=setup();vm.runInNewContext(source,{document:x.document,window:x.window,location:x.location,URL});
assert.ok(x.button,'mobile menu button inserted');
assert.equal(x.features.getAttribute('aria-current'),'page','current route marked');
assert.equal(x.button.getAttribute('aria-expanded'),'false');
x.button.dispatch('click');assert.equal(x.nav.dataset.open,'true');assert.equal(x.button.getAttribute('aria-expanded'),'true');assert.equal(x.button.querySelector('span').textContent,'Close');
x.docListeners.keydown({key:'Escape'});assert.equal(x.nav.dataset.open,'false');assert.equal(x.button.focused,true,'Escape returns focus to menu button');
x.button.dispatch('click');x.docListeners.click({target:x.outside});assert.equal(x.nav.dataset.open,'false','outside click closes menu');
x.button.dispatch('click');x.mediaListener({matches:true});assert.equal(x.nav.dataset.open,'false','desktop breakpoint resets menu');
const admin=setup(true);vm.runInNewContext(source,{document:admin.document,window:admin.window,location:admin.location,URL});assert.equal(admin.button,undefined,'admin header is not given the public menu toggle');
console.log('mobile_nav_test: PASS (active route, toggle, Escape, outside click, desktop reset, admin exclusion)');
