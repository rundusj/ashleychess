# Ashley Chess — The Comfort Wars

*"Every Move. A Power Move."*

Two-player 3D chess in the Ashley showroom. **Ashley Heritage** (Team Orange) vs
**Ashley Contemporary** (Team White) — every piece is real Ashley furniture:

| Piece | Ashley Heritage | Ashley Contemporary |
|---|---|---|
| King | Traditional wood king bed | Modern upholstered platform bed |
| Queen | Brown leather sectional | Cream modular sectional |
| Rook | Rustic oak dresser | Sleek black six-drawer dresser |
| Bishop | Traditional bronze floor lamp | Modern LED floor lamp |
| Knight | Brown leather recliner | Contemporary gray power recliner |
| Pawn | Wooden dining chair | Upholstered modern dining chair |

## How to play
- **Launch:** double-click the **Ashley Chess** desktop shortcut — it opens the game in its own window. (Or browse to **https://rundusj.github.io/ashleychess/**, or double-click `index.html` for offline local play.)
- **From the website:** open **https://rundusj.github.io/ashleychess/** on any PC — no download needed.
- **Play on this PC** — pass & play on one computer.
- **Host an online game** — press "Copy invite link" and send it however you like
  (text, email, chat). It looks like `https://rundusj.github.io/ashleychess/#join-ABCXYZ`.
- **Join** — click the invite link: the game opens and connects automatically.
  No link? Open the game and enter the 6-character code instead.
- Online play needs internet on both sides; local play works fully offline.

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
