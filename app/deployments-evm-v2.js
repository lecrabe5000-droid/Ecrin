// Safe v2 on test networks (phase 2), written by the deploy-evm-v2 workflow (evm/scripts/deploy-v2.js).
// The app opens new test Safes on these (Testnet mode); v1 Safes stay in deployments-evm.js.
export const DEPLOYED_V2 = {
  "sepolia": {
    "address": "0xc3763F3765f4967618CA052142b8ec0bA0786a66",
    "fromBlock": 12444392,
    "v": 8,
    "libraries": {
      "Wots": "0x65220B3972f0a3689ae3bD034Ec319f430bFb58C",
      "SafeStake": "0xFa6ba17dbdef1395B90F6D611d22ef33F85f6Fa6",
      "SafeRules": "0xd2e862CA173A3e7d32fA14506a38D6441515dC16"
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
    "address": "0xe2D44cd21466B395D626183749275acd6FC1cD67",
    "fromBlock": 4319645,
    "v": 8,
    "libraries": {
      "Wots": "0x69ed10ce458E91716e7f26A03402D89a6CF4C1B0",
      "SafeStake": "0x365adDFDc2F3437291d2eeDa10709DbADbEf5123",
      "SafeRules": "0x53B28aEB33902578fbC5d9378C85F8BAFbD9dACf"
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
    "address": "0x9e0CCdd129e2C6E6525E8aD8f7B6d8623CdF3146",
    "fromBlock": 78666133,
    "v": 8,
    "libraries": {
      "Wots": "0x66E959db41fd31a41CB8E0f5f8e2B20660fBcd99",
      "SafeStake": "0x96C1b49D807cD514089ea7E520A538F81aDcf864",
      "SafeRules": "0x45A8b4ED1cAfdeb994C77a78cd3E7432d2Ad280A"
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
    "address": "0xd5A8E9006389369281ed146Cbe8c3AA904DB7402",
    "fromBlock": 342564581,
    "v": 8,
    "libraries": {
      "Wots": "0xe54E419470B0a475C2ed59cDcaFC05f42b3e46e5",
      "SafeStake": "0x47B2482A841D6360F207Cf21728936E37d07Bf4A",
      "SafeRules": "0xd15046Ea835De388Be33Fdd5F0C0D777c97CD18b"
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
    "address": "0x53B28aEB33902578fbC5d9378C85F8BAFbD9dACf",
    "fromBlock": 53426289,
    "v": 8,
    "libraries": {
      "Wots": "0xfFB3f397288B89165e63138A84147f3f16742515",
      "SafeStake": "0x69ed10ce458E91716e7f26A03402D89a6CF4C1B0",
      "SafeRules": "0x365adDFDc2F3437291d2eeDa10709DbADbEf5123"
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
