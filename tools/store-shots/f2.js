require('./flow.js')(async h=>{
 await h.open('/wallet/');await h.W(2500);await h.shot('tour0');
 for(let i=1;i<4;i++){await h.act('[data-act=tour-next]',3200);await h.shot('tour'+i)}
});
