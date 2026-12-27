/* Independent feature demos. Every value is illustrative and stays in this page only. */
(function(){
  'use strict';
  var host=document.querySelector('main');
  if(!host||!document.body.classList.contains('v-features'))return;
  function el(tag,cls,txt){var n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;}
  function money(n){return 'Rs '+Math.max(0,Math.round(n)).toLocaleString('en-PK');}
  function pair(dl,label,value){dl.append(el('dt','',label),el('dd','',value));}
  function range(controls,dl,id,label,min,max,step,value,format,update){
    var lab=el('label','',label);lab.htmlFor=id;
    var out=el('output','demo-output',format(value));out.id=id+'-value';out.setAttribute('aria-live','polite');
    var input=el('input');input.id=id;input.type='range';input.min=String(min);input.max=String(max);input.step=String(step);input.value=String(value);input.setAttribute('aria-describedby',out.id);
    input.addEventListener('input',function(){out.textContent=format(+input.value);update(+input.value);});
    controls.append(lab,out,input);
  }
  function action(controls,label,fn){var b=el('button','demo-action',label);b.type='button';fn(b);controls.appendChild(b);return b;}
  function card(title,intro,build){
    var c=el('section','demo-feature');c.setAttribute('aria-labelledby','demo-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-'));
    var h=el('h3','',title);h.id='demo-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-');c.append(h,el('p','demo-intro',intro));
    var dl=el('dl','demo-values');dl.setAttribute('aria-live','polite');dl.setAttribute('aria-atomic','true');c.appendChild(dl);
    var controls=el('div','demo-controls');build(dl,controls,c);if(controls.children.length)c.appendChild(controls);
    c.appendChild(el('p','demo-foot','Illustrative preview only · nothing is saved to a workspace.'));
    return c;
  }
  var section=el('section','qv-feature-demo');section.setAttribute('aria-labelledby','demo-title');
  var heading=el('h2','', 'Try each feature');heading.id='demo-title';
  section.append(heading,el('p','demo-note','Nine independent mini-previews. All figures, records and states below are sample-only; no real customer or business data is used.'));
  var grid=el('div','qv-feature-demo-grid');section.appendChild(grid);

  grid.appendChild(card('Billing','Adjust the number of rice packs and watch the sample bill total update.',function(dl,controls){
    pair(dl,'Chai patti',money(1450));pair(dl,'Cooking oil',money(2890));pair(dl,'Rice packs','1');pair(dl,'Sample total',money(7940));
    range(controls,dl,'demo-bill-qty','Rice packs',1,5,1,1,function(v){return v+' pack'+(v===1?'':'s');},function(v){dl.children[7].textContent=money(4340+3600*v);});
  }));
  grid.appendChild(card('Udhaar','Change the received amount to see the remaining customer balance.',function(dl,controls){
    pair(dl,'Bill total',money(7940));pair(dl,'Amount received',money(5000));pair(dl,'Amount still due',money(2940));
    range(controls,dl,'demo-udhaar-paid','Amount received',0,7940,100,5000,money,function(v){dl.children[5].textContent=money(7940-v);});
  }));
  grid.appendChild(card('Inventory','Adjust units sold to see how the remaining stock changes.',function(dl,controls){
    pair(dl,'Opening stock','20 units');pair(dl,'Units sold','3 units');pair(dl,'Stock remaining','17 units');
    range(controls,dl,'demo-stock-sold','Units sold',0,20,1,3,function(v){return v+' units';},function(v){dl.children[5].textContent=(20-v)+' units';});
  }));
  grid.appendChild(card('Expenses','Adjust one sample expense and see its recorded amount change.',function(dl,controls){
    pair(dl,'Category','Electricity');pair(dl,'Expense amount',money(500));
    range(controls,dl,'demo-expense-amount','Expense amount',0,5000,100,500,money,function(v){dl.children[3].textContent=money(v);});
  }));
  grid.appendChild(card('Profit','Adjust operating expenses to see the sample net result change.',function(dl,controls){
    pair(dl,'Sales',money(7940));pair(dl,'Item cost',money(6200));pair(dl,'Operating expenses',money(500));pair(dl,'Illustrative net result',money(1240));
    range(controls,dl,'demo-profit-expenses','Operating expenses',0,3000,100,500,money,function(v){dl.children[7].textContent=money(7940-6200-v);});
  }));
  grid.appendChild(card('Quotations','Move a sample quotation between waiting and accepted states.',function(dl,controls){
    pair(dl,'Quotation','QT-0001');pair(dl,'Status','Awaiting customer');
    action(controls,'Mark as accepted',function(b){b.setAttribute('aria-pressed','false');b.addEventListener('click',function(){var yes=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(yes));b.textContent=yes?'Reset sample status':'Mark as accepted';dl.children[3].textContent=yes?'Accepted · ready to convert':'Awaiting customer';});});
  }));
  grid.appendChild(card('Team roles','Choose a role label. Actual access depends on workspace membership and role rules.',function(dl,controls){
    pair(dl,'Member','Sample teammate');pair(dl,'Role','Viewer');
    var label=el('label','','Sample member role');label.htmlFor='demo-team-role';var select=el('select');select.id='demo-team-role';['Owner','Admin','Manager','Staff','Accountant','Viewer'].forEach(function(v){var o=el('option','',v);o.value=v.toLowerCase();select.appendChild(o);});select.value='viewer';select.addEventListener('change',function(){dl.children[3].textContent=select.options[select.selectedIndex].text;});controls.append(label,select);
  }));
  grid.appendChild(card('Backup & export','Preview the shape of a CSV export. This is not a real workspace backup.',function(dl,controls,c){
    pair(dl,'File type','CSV');pair(dl,'Rows','3 sample records');
    action(controls,'Preview sample CSV',function(b){b.setAttribute('aria-expanded','false');var pre=null;b.addEventListener('click',function(){var open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));b.textContent=open?'Hide sample CSV':'Preview sample CSV';if(open){pre=el('pre','demo-csv','date,customer,total\n2026-12-01,Sample customer,1450\n2026-12-02,Sample customer,2890\n2026-12-03,Sample customer,3600');c.insertBefore(pre,c.querySelector('.demo-foot'));}else if(pre){pre.remove();pre=null;}});});
  }));
  grid.appendChild(card('Offline copy','Preview the offline status message without disconnecting your device.',function(dl,controls){
    pair(dl,'Connection','Online');pair(dl,'Local copy','Available on this device');
    action(controls,'Preview offline state',function(b){b.setAttribute('aria-pressed','false');b.addEventListener('click',function(){var offline=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(offline));b.textContent=offline?'Return to online preview':'Preview offline state';dl.children[1].textContent=offline?'Offline · waiting to sync':'Online';});});
  }));

  var script=document.currentScript;if(script&&script.parentNode)script.parentNode.insertBefore(section,script);else host.insertBefore(section,host.firstChild);
})();
