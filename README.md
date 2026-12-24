# Diagonal Chess

**Standard 8×8 chess rotated 45° into a diamond** — transforming corner-to-corner Bishops into straight cannons, turning edge-to-edge Rooks into 45° flank sweepers, tucking both Kings into pre-sheltered `4×4` spearhead citadels, and introducing dual-edge pawn movement with a seven-square promotion rim.

This repository includes both an **illustrated rulebook** and a **playable Diagonal Chess & D-PGN v1.0 Studio** (zero build steps, zero dependencies). Open `index.html` or visit the live site to explore the geometry visualizers, play Pass & Play or against the built-in tactical AI, record/import/export **Diagonal PGN (D-PGN v1.0)** games, and inspect custom **D-FEN** positions.

![Diagonal Chess — Initial 4×4 Spearhead Citadel Setup](assets/initial-setup.svg)

---

## Contents

1. [Board Geometry & Orientation](#1-board-geometry--orientation)
2. [Initial Setup — The 4×4 Spearhead Citadel](#2-initial-setup--the-4x4-spearhead-citadel)
3. [Piece Movements & Visual Role Inversion](#3-piece-movements--visual-role-inversion)
4. [Pawn Mechanics & The 7-Square Promotion Rim](#4-pawn-mechanics--the-7-square-promotion-rim)
5. [Victory Conditions, D-FEN & Diagonal PGN (D-PGN v1.0) Rules](#5-victory-conditions-d-fen--diagonal-pgn-d-pgn-v10-rules)
6. [Classical vs. Diagonal Quick Reference](#6-classical-vs-diagonal-quick-reference)
7. [Viewing & Playing the Web App](#7-viewing--playing-the-web-app)
8. [License](#license)

---

## 1. Board Geometry & Orientation

Take a standard `8×8` chessboard (64 squares, files `a–h`, ranks `1–8`) and rotate it **45° counter-clockwise** so that the players sit facing opposite corners:

| Compass Apex | Coordinate | Color | Role |
| :--- | :---: | :---: | :--- |
| **South (Bottom)** | `a1` | Dark | White's corner citadel apex |
| **North (Top)** | `h8` | Dark | Black's corner citadel apex |
| **West (Left)** | `a8` | Light | Left flank apex (Equator endpoint) |
| **East (Right)** | `h1` | Light | Right flank apex (Equator endpoint) |

### Key Structural Axes

- **15 Single-Color Chevrons (Horizontal Bands):** Moving from `a1` to `h8`, horizontal rows widen from 1 square to 8 and taper back to 1 (`1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1`). Every square on a given Chevron shares the **exact same color**.
- **Central Spine (`a1–b2–c3–d4–e5–f6–g7–h8`):** Eight consecutive dark squares running straight vertically from White's King to Black's King.
- **Equator (`a8–b7–c6–d5–e4–f3–g2–h1`):** The widest horizontal band of eight light squares dividing White's half from Black's half.
- **Queen Corridor (`b1–h7`):** Vertical line of light squares linking both Queens directly across the arena.

---

## 2. Initial Setup — The 4×4 Spearhead Citadel

Each army occupies its `4×4` corner sub-board (`a1–d4` for White; `e5–h8` for Black) — fitting all 16 pieces symmetrically while leaving **32 open squares** between the two spearheads. Black's position is the exact mirror of White's across the `a8–h1` Equator via `(f, r) ↦ (7 − r, 7 − f)`.

| Piece | White (`a1–d4`) | Black (`e5–h8`) | Tactical Rationale |
| :--- | :--- | :--- | :--- |
| **King** (`K`/`k`) | `a1` | `h8` | Deepest dark corner apex — begins pre-sheltered. |
| **Queen** (`Q`/`q`) | `b1` | `h7` | Light square opposing the rival Queen along `b1–h7`. |
| **Bishops** (`B`/`b`) | `a2` (light), `b2` (dark) | `g8` (light), `g7` (dark) | Placed on adjacent Chevrons to guarantee **opposite-colored Bishops**. |
| **Rooks** (`R`/`r`) | `a3`, `c1` | `f8`, `h6` | Symmetric along both outer border walls. |
| **Knights** (`N`/`n`) | `b3`, `c2` | `f7`, `g6` | Symmetric behind the pawn shield, ready to leap clear. |
| **Spearhead Pawns** (`P`/`p`) | `a4, b4, c4, d4, d3, d2, d1` | `e8, e7, e6, e5, f5, g5, h5` | Seven-pawn wedge facing the center. |
| **Support Pawn** (`P`/`p`) | `c3` | `f6` | Reinforces the vanguard tip (`d4` / `e5`) directly from behind. |

---

## 3. Piece Movements & Visual Role Inversion

All sliding and leaping adjacency rules remain identical to classical chess. Because the squares are rotated 45° relative to the players, the **visual roles of Bishops and Rooks completely invert**:

![Visual Role Inversion — Bishop (+) vs Rook (×)](assets/axis-inversion.svg)

- **Bishop (`+` Visually):** Slides corner-to-corner through square vertices. From either player's chair, Bishops move **straight vertically** (citadel-to-citadel) and **straight horizontally** across Chevrons, staying locked to their starting color.
- **Rook (`×` Visually):** Slides edge-to-edge along files and ranks. Visually, Rooks carve **45° diagonals parallel to the four outer borders**, alternating square colors every step and flanking around the rival citadel.
- **Queen (`+` and `×`):** Combines Bishop and Rook rays across all 8 compass directions.
- **King (No Castling):** Steps 1 square in any of the 8 directions. **Castling is disabled** because both Kings begin pre-sheltered inside fortified corner apexes.
- **Knight:** Standard `(±1, ±2)` / `(±2, ±1)` `L`-leap in file-and-rank coordinates, jumping over intervening pieces and always landing on the opposite square color.

---

## 4. Pawn Mechanics & The 7-Square Promotion Rim

Rotating a square turns a pawn's flat front edge into a pointed apex. Diagonal Chess resolves movement, capture, *en passant*, and promotion cleanly without edge-case dead zones:

![Diagonal Chess Pawn Mechanics — Advance, Capture & En Passant](assets/pawn-mechanics.svg)

### Movement & Capture Rules

- **Dual-Edge Advance (Non-Capturing):** Pawns advance 1 unobstructed square across either forward square edge:
  - **White:** North-West (`+1 rank`, e.g., `d4 → d5`) **or** North-East (`+1 file`, e.g., `d4 → e4`).
  - **Black:** South-West (`−1 file`, e.g., `e5 → d5`) **or** South-East (`−1 rank`, e.g., `e5 → e4`).
- **Initial 2-Square Edge Sprint:** From any of its 8 starting squares, a pawn may advance **2 unobstructed squares in a single straight edge direction** (never bending mid-move):
  - Examples: White `d4 → d6`, `d4 → f4`, `a4 → a6`, `d1 → f1`; Black `e5 → c5`, `e5 → e3`, `e8 → c8`, `h5 → h3`.
- **Forward-Corner Capture:** Pawns capture 1 square **straight ahead** corner-to-corner:
  - **White:** `(+1 file, +1 rank)` (e.g., `d4 × e5`).
  - **Black:** `(−1 file, −1 rank)` (e.g., `e5 × d4`).
  - *Opening tension:* `d4` and `e5` begin in mutual direct capture range on move one, backed symmetrically by the `c3` and `f6` support pawns.
- **En Passant:** If a pawn uses its initial 2-square edge sprint and skips over a square attacked by an enemy pawn's forward-corner capture, the enemy pawn may capture it *en passant* on that skipped square on the very next turn (e.g., White pushes `d2 → d4`, passing `d3`; Black's pawn on `e4` may capture `exd3 e.p.`).

### The 7-Square Citadel Promotion Rim

![Diagonal Chess Promotion Zones — 7-Square Rims & Border Funnels](assets/promotion-zones.svg)

Rather than requiring a pawn to reach the single tip square `h8` or `a1`, **promotion triggers upon entering any of the 7 outer border squares of the opponent's `4×4` citadel**:

- **White Promotion Rim (to `Q`, `R`, `B`, or `N`):** `e8, f8, g8, h8, h7, h6, h5`.
- **Black Promotion Rim (to `q`, `r`, `b`, or `n`):** `a4, a3, a2, a1, b1, c1, d1`.
- **Zero Dead-End Corners:** A pawn driven onto the West apex (`a8`) still retains a legal `+1 file` step along the upper wall (`a8 → b8 → c8 → d8 → e8`) straight into promotion. Likewise, `h1` funnels smoothly along `+1 rank` (`h1 → h2 → h3 → h4 → h5`).

---

## 5. Victory Conditions, D-FEN & Diagonal PGN (D-PGN v1.0) Rules

- **Win:** **Checkmate** — the opponent's King is in check and has no legal move to escape, block, or capture the attacker. Tight corner apexes create distinctive smothered and cross-axis mating nets.
- **Draw:** **Stalemate**, **50-move rule** (no pawn move or capture in 50 consecutive full moves), **threefold repetition**, or **insufficient material**.

### Diagonal FEN (`D-FEN`)

`D-FEN` uses the standard six-field FEN layout over `a1–h8` with castling permanently set to `-`:

```text
4prbk/4pnbq/4ppnr/4pppp/PPPP4/RNPP4/BBNP4/KQRP4 w - - 0 1
```

When an *en passant* capture could originate from two different orthogonal sprint destinations skipping the same interior square (for example, `c4-e4` vs. `d3-d5` both passing `d4`), field 4 disambiguates using `<epSq>:<pawnSq>` (e.g., `d4:e4`).

### The 6 Formal D-PGN v1.0 Rules

| Rule | Syntax | Description |
| :--- | :--- | :--- |
| **1. Mandatory Full-Origin Pawn Pushes** | `<orig>-<dest>` (`d4-d5`, `d4-f4`) | Because two orthogonal lines converge on every square (2-to-1 topology), non-capturing pawn pushes always record both origin and destination. |
| **2. Unique-Vector Pawn Captures** | `<origFile>x<dest>` (`dxe5`, `fxe5`) | Forward-corner capture vectors are strictly 1-to-1, so file disambiguation uniquely identifies the capturing pawn in every position. |
| **3. Explicit En Passant Suffix** | `<origFile>x<epSq> e.p.` (`exd3 e.p.`) | Captures intercepting a 2-square straight-edge sprint append `e.p.` and remove the sprinted pawn on `<pawnSq>`. |
| **4. 7-Square Rim Promotion** | `=Q`, `=R`, `=B`, `=N` (`d8-e8=Q+`) | Mandatory promotion when entering White's North rim (`e8–h8–h5`) or Black's South rim (`a4–a1–d1`). |
| **5. Piece SAN & Disambiguation** | `Ne3`, `Nbd4`, `R1c3`, `Bxe5` | Standard algebraic notation for `K, Q, R, B, N`; the parser also tolerates explicit coordinate form (`Nc2-e3`, `Nb3xd4`). |
| **6. Castling Ban & Required Headers** | `[Variant "Diagonal Chess"]` | `O-O`, `0-0`, `O-O-O`, and `0-0-0` are rejected on import. Exported games include `[Variant "Diagonal Chess"]`, `[SetUp "1"]`, and `[FEN "..."]`. |

### Annotated Sample D-PGN

```pgn
[Event "West-Apex Funnel & En Passant Demo"]
[Site "Diagonal Chess Monograph"]
[Date "2026.12.24"]
[Round "2"]
[White "Flank Study"]
[Black "Defender"]
[Result "*"]
[Variant "Diagonal Chess"]
[SetUp "1"]
[FEN "P6k/8/8/8/4p3/8/3P4/2K5 w - - 0 1"]

{ A pawn stranded at the a8 apex still funnels straight into e8 promotion! }
1. d2-d4 exd3 e.p. 2. a8-b8 d3-c3 3. b8-c8 c3-b3 4. c8-d8 b3-b2 5. d8-e8=Q+ *
```

---

## 6. Classical vs. Diagonal Quick Reference

| Rule Aspect | Classical Chess (`0°`) | Diagonal Chess (`45°`) |
| :--- | :--- | :--- |
| **Board Geometry** | 8 ranks × 8 files | 15 single-color Chevrons (`1–8–1`) |
| **Starting Formation** | Flat `2×8` back ranks | Mirrored `4×4` corner citadels |
| **Bishop Visual Axis** | Diagonal (`×`) | Straight vertical & horizontal (`+`) |
| **Rook Visual Axis** | Straight (`+`) | 45° border-parallel (`×`) |
| **Pawn Advance** | 1 square straight (`+2` from rank 2/7) | 1 square across either forward edge (`+2` straight edge) |
| **Pawn Capture** | Forward-left / forward-right diagonal | Straight ahead corner-to-corner |
| **Castling** | `O-O` and `O-O-O` | Disabled (pre-sheltered corner Kings) |
| **Promotion Zone** | 8-square back rank | 7-square enemy citadel rim |
| **PGN Format** | Standard PGN / FEN | **D-PGN v1.0 / D-FEN** (full-origin pushes, `e.p.`, no castling) |

---

## 7. Viewing & Playing the Web App

This project uses plain HTML, CSS, vanilla JavaScript, and standalone SVG plates with **zero dependencies or build steps**.

### Local Preview

```bash
git clone https://github.com/tawfeekkamel/diagonal-chess.git
cd diagonal-chess
python3 -m http.server 8000
```

Then open `http://localhost:8000` (or live at [tawfeekkamel.github.io/diagonal-chess](https://tawfeekkamel.github.io/diagonal-chess/)) and switch between the two top-level tabs:
- **Rulebook & Guide:** Interactive `45° ↔ 0°` rotation toggle, Chevron/Axis/Promotion overlays, Piece Trajectory Atlas, Pawn Lifecycle Explorer, and all four standalone vector plates under [`assets/`](assets/).
- **Play & D-PGN (`#play`):** Full legal Pass & Play and alpha-beta AI play, promotion dialog, captured pieces, move-pair replay scoresheet, 3 verified sample games, live **D-FEN** loader/copier, and **D-PGN v1.0** validator/importer/exporter.

### Repository Structure

```text
diagonal-chess/
├── README.md                  # Complete English rulebook & D-PGN v1.0 spec
├── LICENSE                    # MIT License
├── index.html                 # Two-tab Rulebook & Play Studio
├── styles.css                 # Monograph editorial design system
├── script.js                  # Geometry visualizers & tab controller
├── game.js                    # Legal engine, AI bot, D-FEN / D-PGN v1.0 codec
└── assets/
    ├── initial-setup.svg      # Plate I — Starting 4×4 citadels
    ├── axis-inversion.svg     # Plate II — Bishop (+) vs Rook (×)
    ├── pawn-mechanics.svg     # Plate III — Dual-edge, capture & en passant
    └── promotion-zones.svg    # Plate IV — 7-square rims & flank funnels
```

---

## License

MIT License — © 2026 [Tawfeek Kamel](https://github.com/tawfeekkamel). See [`LICENSE`](LICENSE) for details.
