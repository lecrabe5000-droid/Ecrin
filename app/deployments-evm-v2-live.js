// Safe v2 contracts the phase 2 live run is testing (the earlier, 3-day rescue-key version). Delete this file once the run reports "complete"; the live run then uses deployments-evm-v2.js.
// The app doesn't read this yet; v1 Safes stay in deployments-evm.js.
export const DEPLOYED_V2 = {
  "sepolia": {
    "address": "0xa338195C6B8d67CDB6abc7ef2ED3e7b3abd76196",
    "fromBlock": 12312905,
    "v": 6,
    "libraries": {
      "Wots": "0xe27059C6954544907408070BEBb71123168264Fb",
      "SafeStake": "0x138f863c5E1A58f1d37845fc8706615D3540Fb9d"
    },
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "staking": false
  },
  "hoodi": {
    "address": "0x04E92FC6b1521cEd6A3d61141DE8823142552Af3",
    "fromBlock": 4188894,
    "v": 6,
    "libraries": {
      "Wots": "0x3e651897985A443c0d584c2a194FA6912a2AaAF6",
      "SafeStake": "0xbA9E5a02F20644c5a7F67d507c39e7E9A10E67A9"
    },
    "args": [
      "0x3508A952176b3c15387C97BE809eaffB1982176a",
      "0x7E99eE3C66636DE415D2d7C880938F2f40f94De4",
      "0xfe56573178f1bcdf53F01A6E9977670dcBBD9186",
      500
    ],
    "staking": true
  },
  "baseSepolia": {
    "address": "0x84D31826BAC67E89225B52A820017f34728Da9e8",
    "fromBlock": 70174929,
    "v": 6,
    "libraries": {
      "Wots": "0xbA9E5a02F20644c5a7F67d507c39e7E9A10E67A9",
      "SafeStake": "0x04E92FC6b1521cEd6A3d61141DE8823142552Af3"
    },
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "staking": false
  },
  "arbitrumSepolia": {
    "address": "0x04E92FC6b1521cEd6A3d61141DE8823142552Af3",
    "fromBlock": 336744189,
    "v": 6,
    "libraries": {
      "Wots": "0x3e651897985A443c0d584c2a194FA6912a2AaAF6",
      "SafeStake": "0xbA9E5a02F20644c5a7F67d507c39e7E9A10E67A9"
    },
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "staking": false
  },
  "optimismSepolia": {
    "address": "0x3476AeE0E20c94F757765731c63BaF1dF540BaFB",
    "fromBlock": 52578991,
    "v": 6,
    "libraries": {
      "Wots": "0x84D31826BAC67E89225B52A820017f34728Da9e8",
      "SafeStake": "0x147305C4d4Bab9b03A10e798f3d8f4B8bDE51e46"
    },
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "staking": false
  },
  "polygonAmoy": {
    "address": "0x2710Ee4237ff141137bAbDC24e296d6716832FE1",
    "fromBlock": 55141444,
    "v": 6,
    "libraries": {
      "Wots": "0x147305C4d4Bab9b03A10e798f3d8f4B8bDE51e46",
      "SafeStake": "0x3476AeE0E20c94F757765731c63BaF1dF540BaFB"
    },
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "staking": false
  }
};
