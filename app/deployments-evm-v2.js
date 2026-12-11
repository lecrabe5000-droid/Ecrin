// Safe v2 on test networks (phase 2), written by the deploy-evm-v2 workflow (evm/scripts/deploy-v2.js).
// The app doesn't read this yet; v1 Safes stay in deployments-evm.js.
export const DEPLOYED_V2 = {
  "sepolia": {
    "address": "0x96C1b49D807cD514089ea7E520A538F81aDcf864",
    "fromBlock": 12318359,
    "v": 6,
    "libraries": {
      "Wots": "0x6459906Aa02cD2D3985A1868afAaEB6f346E3817",
      "SafeStake": "0x66E959db41fd31a41CB8E0f5f8e2B20660fBcd99"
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
    "address": "0xe27059C6954544907408070BEBb71123168264Fb",
    "fromBlock": 4194308,
    "v": 6,
    "libraries": {
      "Wots": "0xA6A4aDad8Fb34Afc0F46Cb42b000058C92c722cf",
      "SafeStake": "0xADfA45D7Fbf0896345c77C79585A334f37bbC254"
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
    "address": "0x2710Ee4237ff141137bAbDC24e296d6716832FE1",
    "fromBlock": 70532185,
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
  },
  "arbitrumSepolia": {
    "address": "0xe27059C6954544907408070BEBb71123168264Fb",
    "fromBlock": 336971866,
    "v": 6,
    "libraries": {
      "Wots": "0xA6A4aDad8Fb34Afc0F46Cb42b000058C92c722cf",
      "SafeStake": "0xADfA45D7Fbf0896345c77C79585A334f37bbC254"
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
