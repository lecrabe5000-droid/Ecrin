# Chrome Web Store pictures

Capture the wallet screens from the demo at popup size, then compose the store images:

    cd tools/store-shots
    VW=360 VH=780 OUT=ext2 node fext.js && VW=360 VH=780 OUT=ext2 node fl.js && VW=360 VH=780 OUT=ext2 node fal.js
    VW=360 VH=870 OUT=ext3 node fext.js
    mkdir -p cws && node cws.js   # writes cws/*.png, copy them to extension/store/

Since 0.30.204: `cap-store.js` (side panel and phone screens; WHAT=a, b, c), `cap-full.js` (the desktop wallet, uses `full.js`), then `compose-wide.js` writes `chrome/*.png` for extension/store/.
