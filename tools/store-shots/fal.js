require('./flow.js')(async h=>{const p=h.p;
 await h.open('/wallet-demo/');await h.act('[data-act=demo-quick]',2500);await h.act('[data-act=ob-hide]',800);
 await h.act('[data-act=settings]',2500);await h.act('[data-act=panel][data-p=notifs]',2500);await h.shot('alerts');
});
