# The Safe card (0.30.182)

The Safe's balance sits on an engraved card. The person picks its look (tap the card, or Settings → Appearance → Safe card). The choice stays on the device.

- Code: `extension/src/card.js` (finishes, engraving, living art), `cardView` and `vtCard` in `extension/src/popup.js`, the "Safe card" block at the end of `extension/popup.css`.
- Pictures: `extension/cards/*.webp`, copied by `build.mjs` to the extension, the phone wallet and the demo.
- Colours: Navy (default), Black, Silver, Champagne, Emerald, Burgundy. Designs: Summit, Silk, Orbit. Paintings and engraved art: below.
- Home shows the same card as a strip, one tap from the Safe.

## Rules
- One main (filled) button at a time. When a withdrawal is ready, Release is the main one and Protect becomes outlined.
- Below the card: thin lines, no boxes, except for warnings.
- The status line says one thing: frozen, then ready, then waiting, then the delay. The engraving turns gold while a withdrawal waits (colours only).
- Text always sits on the calm left side. Long amounts get smaller and, on pictures, a shade behind them.
- Living art plays once when the Safe opens, then rests. Reduce Motion, no WebGL or a slow phone: the still picture.
- Dark is graphite with white main buttons; Light is cool paper with navy main buttons. Blue is an accent in both. Every page uses the same background.

## Art sources (public domain, from Wikimedia Commons, redrawn as line engravings)
Mona Lisa, Leonardo da Vinci, about 1503 · Girl with a Pearl Earring, Johannes Vermeer, about 1665 · Self-portrait, Vincent van Gogh, 1887 · The Great Wave off Kanagawa, Katsushika Hokusai, about 1831 · The Rhinoceros, Albrecht Dürer, 1515.

## Paintings (0.30.204, public domain or CC0, from Wikimedia Commons, repainted in Ecrin's blue and gold)
Torn Paper: Benjamin Franklin, after Joseph-Siffred Duplessis, engraved behind paper drawn in code · The Coronation of Napoleon, Jacques-Louis David, 1807 · The Creation of Adam, Michelangelo, about 1512, set in Interior of Saint Peter's, Rome, Giovanni Paolo Panini, about 1754 (National Gallery of Art, CC0) · The Starry Night, Vincent van Gogh, 1889 · The School of Athens, Raphael, about 1511.
They are not engraved and use no WebGL: the picture moves a little closer once when the Safe opens.

## Originals (0.30.186)

Astronaut, Hourglass, Vault door, King, Jellyfish and Moon are Ecrin's own: modelled in code, no photograph and no third-party
picture. In `tools/`: `originals.py` holds the 3D scenes, `pack.py` writes `<id>-src.webp` (light, depth, outline and second ink
side by side) and the numbers `FORM` in `extension/src/card.js`, and `stills.mjs` draws every still picture with the same shader
that moves the card, so the two always match. After a change: pack, copy the sources to `extension/cards/`, then stills.
