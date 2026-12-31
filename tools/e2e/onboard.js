// Imports Hardhat's funded test phrase, with the Sepolia slot pointed at the local chain (v1 and v2 contracts).
const C=JSON.parse(require('fs').readFileSync(__dirname+'/contracts.json','utf8'));
module.exports.store={netMode:'test',net:'eth',dev:{evm:{eth:{rpc:'http://127.0.0.1:8545',chainId:31337,address:C.v1,fromBlock:0,v:1,safeV2:{address:C.v2,fromBlock:0,v:6,staking:false}}}}};
module.exports.onboard=async h=>{const p=h.p;await p.goto('http://localhost:7777/wallet/');await h.W(3500);
 await h.btn('Skip');await h.text('I have a recovery phrase');
 await p.locator('[data-w="0"]').fill('test test test test test test test test test test test junk');await h.W(500);
 await p.locator('input[type=password]').first().fill('correct horse battery 9');await h.W(300);
 await h.btn('Restore wallet',6000);};
