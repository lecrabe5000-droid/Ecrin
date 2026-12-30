// Safe v2 on test networks (phase 2), written by the deploy-evm-v2 workflow (evm/scripts/deploy-v2.js).
// The app opens new test Safes on these (Testnet mode); v1 Safes stay in deployments-evm.js.
export const DEPLOYED_V2 = {
  "sepolia": {
    "address": "0x365adDFDc2F3437291d2eeDa10709DbADbEf5123",
    "fromBlock": 12411142,
    "v": 7,
    "libraries": {
      "Wots": "0xfFB3f397288B89165e63138A84147f3f16742515",
      "SafeStake": "0x69ed10ce458E91716e7f26A03402D89a6CF4C1B0"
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
    "address": "0xe54E419470B0a475C2ed59cDcaFC05f42b3e46e5",
    "fromBlock": 4285879,
    "v": 7,
    "libraries": {
      "Wots": "0xbb893B62105768c9CDC8fCbF8b2Dd4c2338aaEf2",
      "SafeStake": "0xEdb1341cEeE08F8f99dc581EbB5375572A390D33"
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
    "address": "0xE28EDCfC28778f69CB9eddA48d59e7506Ac496ed",
    "fromBlock": 76494905,
    "v": 7,
    "libraries": {
      "Wots": "0x1A9F8F696732719395961B1158f769B68e358857",
      "SafeStake": "0x213e52025E44324A14A76e7c7dD282938680255a"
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
    "address": "0x05Dcb26cf69eFa2bC8F57bafc98Fe863925020C7",
    "fromBlock": 340966698,
    "v": 7,
    "libraries": {
      "Wots": "0x602f71aC0c522bd9631eD52e4A0D5ae22aC3654c",
      "SafeStake": "0xB6d96D8713f6bB57F5ecB647995E689512C00Cbc"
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
    "address": "0x47B2482A841D6360F207Cf21728936E37d07Bf4A",
    "fromBlock": 53209164,
    "v": 7,
    "libraries": {
      "Wots": "0xEdb1341cEeE08F8f99dc581EbB5375572A390D33",
      "SafeStake": "0xe54E419470B0a475C2ed59cDcaFC05f42b3e46e5"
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
