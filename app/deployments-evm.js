// Written by the deploy-evm workflow after each deploy (evm/scripts/deploy.js). v 2 = holds tokens too; v 3 = has the deposit brake; v 4 = staking (on where staking: true); v 6 = older requests can't undo a stricter rule. prev = replaced contracts, still reachable and watched.
export const DEPLOYED = {
  "sepolia": {
    "address": "0x53B28aEB33902578fbC5d9378C85F8BAFbD9dACf",
    "fromBlock": 12411193,
    "v": 5,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0
  },
  "baseSepolia": {
    "address": "0x6459906Aa02cD2D3985A1868afAaEB6f346E3817",
    "fromBlock": 76498630,
    "v": 5,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0
  },
  "optimismSepolia": {
    "address": "0xd15046Ea835De388Be33Fdd5F0C0D777c97CD18b",
    "fromBlock": 53209714,
    "v": 5,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0
  },
  "arbitrumSepolia": {
    "address": "0xFBDFA5B6D885803c9b16Ee9Eb4070e1b60a26B97",
    "fromBlock": 340969906,
    "v": 5,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0
  },
  "polygonAmoy": {
    "address": "0x82d2828DA942eE0ECEE70aC6BB1DcC8389760be2",
    "fromBlock": 53054982,
    "v": 3
  },
  "hoodi": {
    "address": "0x47B2482A841D6360F207Cf21728936E37d07Bf4A",
    "fromBlock": 4286001,
    "v": 5,
    "staking": true,
    "args": [
      "0x3508A952176b3c15387C97BE809eaffB1982176a",
      "0x7E99eE3C66636DE415D2d7C880938F2f40f94De4",
      "0xfe56573178f1bcdf53F01A6E9977670dcBBD9186",
      500
    ],
    "feeBps": 500
  },
  "base": {
    "address": "0x32be8416aE857e7f4739F8D4a3c3643321C1eDEC",
    "fromBlock": 76445251,
    "v": 6,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0,
    "prev": [
      {
        "address": "0x27D22cEAe73eb0c70E0157849C22F3E98f538bA2",
        "fromBlock": 59309646,
        "v": 4
      }
    ]
  },
  "optimism": {
    "address": "0xEA6CbC6EFDB31192413Ed9FcD05037E129fCf40B",
    "fromBlock": 161440056,
    "v": 6,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0,
    "prev": [
      {
        "address": "0x27D22cEAe73eb0c70E0157849C22F3E98f538bA2",
        "fromBlock": 159768805,
        "v": 4
      }
    ]
  },
  "polygon": {
    "address": "0xEA6CbC6EFDB31192413Ed9FcD05037E129fCf40B",
    "fromBlock": 99849702,
    "v": 6,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0,
    "prev": [
      {
        "address": "0x27D22cEAe73eb0c70E0157849C22F3E98f538bA2",
        "fromBlock": 97620793,
        "v": 4
      }
    ]
  },
  "bsc": {
    "address": "0xEA6CbC6EFDB31192413Ed9FcD05037E129fCf40B",
    "fromBlock": 142025671,
    "v": 6,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0,
    "prev": [
      {
        "address": "0x27D22cEAe73eb0c70E0157849C22F3E98f538bA2",
        "fromBlock": 134604388,
        "v": 4
      }
    ]
  },
  "ethereum": {
    "address": "0xB4C707Cb1812Fc6C8D4d6c5847CA591b457A55D0",
    "fromBlock": 26753677,
    "v": 6,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0,
    "prev": [
      {
        "address": "0x27D22cEAe73eb0c70E0157849C22F3E98f538bA2",
        "fromBlock": 26452920,
        "v": 4
      },
      {
        "address": "0xEA6CbC6EFDB31192413Ed9FcD05037E129fCf40B",
        "fromBlock": 26753629,
        "v": 6
      }
    ]
  },
  "arbitrum": {
    "address": "0x32be8416aE857e7f4739F8D4a3c3643321C1eDEC",
    "fromBlock": 537509971,
    "v": 6,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0,
    "prev": [
      {
        "address": "0x27D22cEAe73eb0c70E0157849C22F3E98f538bA2",
        "fromBlock": 525779721,
        "v": 4
      }
    ]
  },
  "avalanche": {
    "address": "0xEA6CbC6EFDB31192413Ed9FcD05037E129fCf40B",
    "fromBlock": 104566736,
    "v": 6,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0,
    "prev": [
      {
        "address": "0x27D22cEAe73eb0c70E0157849C22F3E98f538bA2",
        "fromBlock": 100827849,
        "v": 4
      }
    ]
  },
  "hyperevm": {
    "address": "0xB4C707Cb1812Fc6C8D4d6c5847CA591b457A55D0",
    "fromBlock": 55125596,
    "v": 6,
    "staking": false,
    "args": [
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      "0x0000000000000000000000000000000000000000",
      0
    ],
    "feeBps": 0,
    "prev": [
      {
        "address": "0xEA6CbC6EFDB31192413Ed9FcD05037E129fCf40B",
        "fromBlock": 53153201,
        "v": 5
      }
    ]
  }
};
