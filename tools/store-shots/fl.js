require('./flow.js')(async h=>{const p=h.p;
 const A='25KhpWVLQBX9ZJsH4ZwauQk4Dhbv4TpZBh9cYqEPd3JX',B='25KhpWVLQBX8YJrG3YwauQk4Dhbv4TpZBh9cYqEPd3JX';
 const send=async(a,pct,confirm)=>{await h.act('[data-act=panel][data-p=send]',2000);await p.locator('input[data-to]').fill(a);await h.W(1500);await h.act('[data-act=send-to] >> nth=0',2500);await h.act(`[data-act=pct][data-v="${pct}"]`,1200);await h.btn('Continue',2500);
  if(confirm){await h.btn('Confirm',1500);const s=p.locator('.slide').locator('visible=true');if(await s.count()){}await h.W(9000);await h.shot('sent');await h.btn('Done',2500)}};
 await h.open('/wallet-demo/');await h.act('[data-act=demo-quick]',2500);await h.act('[data-act=ob-hide]',800);
 await send(A,25,true);
 await send(B,25,false);await p.evaluate(()=>document.querySelector('.bad-n').scrollIntoView({block:'center'}));await h.W(800);await h.shot('look4');
 console.log(await p.evaluate(()=>{const t=document.body.innerText;const i=t.search(/Careful|never sent/);return i<0?'NO WARNING':t.slice(i,i+200)}));
});
