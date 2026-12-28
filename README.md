# Ashley Chess — The Comfort Wars

*"Every Move. A Power Move."*

Two-player 3D chess in the Ashley showroom. Team Orange vs Team White —
furniture-themed armies (recliner King, delivery-truck Knight, distribution-center
Rook, Design-Master Bishop, Queen of Comfort, and red-shirted Ashley associates as pawns).

## How to play
1. Double-click `index.html` (any modern browser, no install).
2. **Play on this PC** — pass & play on one computer.
3. **Host an online game** — get a 6-character code, share it.
4. **Join with a game code** — enter the code, play from anywhere.
   (Online play needs internet on both sides; local play works fully offline.)

White moves first. Drag to rotate the board, wheel/pinch to zoom, click a piece
to see its legal moves. Captures play a short cinematic (toggle 🎬 to turn off,
or press Skip). Checkmate dims the showroom, the losing king's recliner tips
back, and the SOLD! sign drops.

## Tech
- Single-page app: `index.html` + `game.js`, Three.js r128, PeerJS 1.5.4 (P2P WebRTC).
- Chess engine: full rules — castling, en passant, promotion, check/checkmate/stalemate,
  insufficient material. Verified with perft (depths 1–4 = 20 / 400 / 8,902 / 197,281):
  run `node game.js`.
- Online play is peer-to-peer; only the free PeerJS matchmaking broker is used —
  no game data or accounts involved.
