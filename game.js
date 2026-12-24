/* Diagonal Chess — Legal Rules Engine, Tactical AI Bot, D-FEN / D-PGN v1.0 Codec & Play Studio
 * Works cleanly in both the browser (attaches to #view-play) and Node.js (module.exports).
 */
(function (root) {
  "use strict";

  const FILES = "abcdefgh";
  const RANKS = "12345678";
  const STARTING_DFEN = "4prbk/4pnbq/4ppnr/4pppp/PPPP4/RNPP4/BBNP4/KQRP4 w - - 0 1";

  const START_WHITE_PAWNS = new Set(["0,3", "1,3", "2,3", "3,3", "3,2", "3,1", "3,0", "2,2"]);
  const START_BLACK_PAWNS = new Set(["4,7", "4,6", "4,5", "4,4", "5,4", "6,4", "7,4", "5,5"]);

  const PIECE_VALUES = { P: 100, N: 320, B: 340, R: 500, Q: 900, K: 20000 };
  const PIECE_UNICODE = {
    wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
    bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟",
  };
  const PROMO_KINDS = ["Q", "R", "B", "N"];

  function sqKey(f, r) { return `${f},${r}`; }
  function sqName(f, r) { return FILES[f] + RANKS[r]; }
  function parseSq(s) {
    if (!s || s.length !== 2) return null;
    const f = FILES.indexOf(s[0].toLowerCase());
    const r = RANKS.indexOf(s[1]);
    if (f < 0 || r < 0) return null;
    return [f, r];
  }
  function inBounds(f, r) { return f >= 0 && f < 8 && r >= 0 && r < 8; }
  function isDark(f, r) { return (f + r) % 2 === 0; }
  function opp(color) { return color === "w" ? "b" : "w"; }

  function isPromotionSquare(color, f, r) {
    if (color === "w") return (f === 7 && r >= 4) || (r === 7 && f >= 4);
    return (f === 0 && r <= 3) || (r === 0 && f <= 3);
  }

  function pieceToChar(p) {
    if (!p) return "";
    return p.color === "w" ? p.kind.toUpperCase() : p.kind.toLowerCase();
  }

  function charToPiece(ch) {
    if (!ch || !/[kqrbnpKQRBNP]/.test(ch)) return null;
    return { color: ch === ch.toUpperCase() ? "w" : "b", kind: ch.toUpperCase() };
  }

  function cloneBoard(board) {
    return board.map((col) => col.map((cell) => (cell ? { color: cell.color, kind: cell.kind } : null)));
  }

  function createEmptyBoard() {
    return Array.from({ length: 8 }, () => Array(8).fill(null));
  }

  function cloneState(state) {
    return {
      board: cloneBoard(state.board),
      turn: state.turn,
      epState: state.epState ? { ...state.epState } : null,
      virginSquares: new Set(state.virginSquares),
      halfmoveClock: state.halfmoveClock,
      fullmoveNumber: state.fullmoveNumber,
    };
  }

  function positionSignature(state) {
    let s = "";
    for (let r = 7; r >= 0; r--) {
      for (let f = 0; f < 8; f++) {
        const p = state.board[f][r];
        s += p ? pieceToChar(p) : ".";
      }
    }
    const ep = state.epState ? `${state.epState.f},${state.epState.r}:${state.epState.pawnF},${state.epState.pawnR}` : "-";
    return `${s}|${state.turn}|${ep}`;
  }

  function loadDFEN(fenStr) {
    const raw = (fenStr || "").trim().replace(/\s+/g, " ");
    const parts = raw.split(" ");
    if (parts.length < 4 || parts.length > 6) {
      throw new Error("Invalid D-FEN: expected 4 to 6 space-separated fields.");
    }
    const [placement, active, castling, epField, halfStr = "0", fullStr = "1"] = parts;
    const ranks = placement.split("/");
    if (ranks.length !== 8) {
      throw new Error("Invalid D-FEN: board placement must have 8 ranks separated by '/'.");
    }

    const board = createEmptyBoard();
    let whiteKings = 0;
    let blackKings = 0;

    for (let idx = 0; idx < 8; idx++) {
      const r = 7 - idx;
      const rankStr = ranks[idx];
      let f = 0;
      for (let i = 0; i < rankStr.length; i++) {
        const ch = rankStr[i];
        if (ch >= "1" && ch <= "8") {
          f += Number(ch);
        } else {
          const pc = charToPiece(ch);
          if (!pc) throw new Error(`Invalid D-FEN piece character '${ch}' on rank ${r + 1}.`);
          if (f > 7) throw new Error(`Invalid D-FEN: too many squares on rank ${r + 1}.`);
          board[f][r] = pc;
          if (pc.kind === "K") {
            if (pc.color === "w") whiteKings++;
            else blackKings++;
          }
          f++;
        }
      }
      if (f !== 8) {
        throw new Error(`Invalid D-FEN: rank ${r + 1} sums to ${f} squares (expected 8).`);
      }
    }

    if (whiteKings !== 1 || blackKings !== 1) {
      throw new Error("Invalid D-FEN: position must contain exactly one White King and one Black King.");
    }
    if (active !== "w" && active !== "b") {
      throw new Error(`Invalid D-FEN active color '${active}' (expected 'w' or 'b').`);
    }
    if (castling !== "-") {
      throw new Error("Invalid D-FEN: castling field must be '-' in Diagonal Chess (no castling).");
    }

    let epState = null;
    if (epField && epField !== "-") {
      const [epSqStr, pawnSqStr] = epField.split(":");
      const epSq = parseSq(epSqStr);
      if (!epSq) throw new Error(`Invalid D-FEN en passant square '${epSqStr}'.`);
      const mover = opp(active); // color that just sprinted
      const dir = mover === "w" ? 1 : -1;
      if (pawnSqStr) {
        const pSq = parseSq(pawnSqStr);
        if (!pSq) throw new Error(`Invalid D-FEN en passant pawn square '${pawnSqStr}'.`);
        const pc = board[pSq[0]][pSq[1]];
        if (!pc || pc.color !== mover || pc.kind !== "P") {
          throw new Error(`Invalid D-FEN: expected ${mover === "w" ? "White" : "Black"} pawn on '${pawnSqStr}'.`);
        }
        epState = { f: epSq[0], r: epSq[1], pawnF: pSq[0], pawnR: pSq[1] };
      } else {
        // Infer sprinted pawn square from adjacent orthogonal destination
        const candA = [epSq[0] + dir, epSq[1]];
        const candB = [epSq[0], epSq[1] + dir];
        const hasA = inBounds(candA[0], candA[1]) && board[candA[0]][candA[1]]?.color === mover && board[candA[0]][candA[1]]?.kind === "P";
        const hasB = inBounds(candB[0], candB[1]) && board[candB[0]][candB[1]]?.color === mover && board[candB[0]][candB[1]]?.kind === "P";
        if (hasA && hasB) {
          throw new Error(`Ambiguous D-FEN en passant square '${epSqStr}': use '${epSqStr}:<pawnSq>' notation.`);
        } else if (hasA) {
          epState = { f: epSq[0], r: epSq[1], pawnF: candA[0], pawnR: candA[1] };
        } else if (hasB) {
          epState = { f: epSq[0], r: epSq[1], pawnF: candB[0], pawnR: candB[1] };
        } else {
          throw new Error(`Invalid D-FEN: no matching ${mover === "w" ? "White" : "Black"} sprinted pawn adjacent to '${epSqStr}'.`);
        }
      }
    }

    const halfmoveClock = Number.parseInt(halfStr, 10);
    const fullmoveNumber = Number.parseInt(fullStr, 10);
    if (!Number.isInteger(halfmoveClock) || halfmoveClock < 0) {
      throw new Error(`Invalid D-FEN halfmove clock '${halfStr}'.`);
    }
    if (!Number.isInteger(fullmoveNumber) || fullmoveNumber < 1) {
      throw new Error(`Invalid D-FEN fullmove number '${fullStr}'.`);
    }

    // Reconstruct virgin pawn squares for stateless D-FEN loads
    const virginSquares = new Set();
    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        const pc = board[f][r];
        if (!pc || pc.kind !== "P") continue;
        const k = sqKey(f, r);
        if (pc.color === "w" && START_WHITE_PAWNS.has(k)) virginSquares.add(k);
        if (pc.color === "b" && START_BLACK_PAWNS.has(k)) virginSquares.add(k);
      }
    }

    return { board, turn: active, epState, virginSquares, halfmoveClock, fullmoveNumber };
  }

  function toDFEN(state) {
    const ranks = [];
    for (let r = 7; r >= 0; r--) {
      let empty = 0;
      let line = "";
      for (let f = 0; f < 8; f++) {
        const pc = state.board[f][r];
        if (!pc) {
          empty++;
        } else {
          if (empty) { line += empty; empty = 0; }
          line += pieceToChar(pc);
        }
      }
      if (empty) line += empty;
      ranks.push(line);
    }

    let epField = "-";
    if (state.epState) {
      const { f, r, pawnF, pawnR } = state.epState;
      const mover = opp(state.turn);
      const dir = mover === "w" ? 1 : -1;
      const candA = [f + dir, r];
      const candB = [f, r + dir];
      const hasA = inBounds(candA[0], candA[1]) && state.board[candA[0]][candA[1]]?.color === mover && state.board[candA[0]][candA[1]]?.kind === "P";
      const hasB = inBounds(candB[0], candB[1]) && state.board[candB[0]][candB[1]]?.color === mover && state.board[candB[0]][candB[1]]?.kind === "P";
      epField = hasA && hasB ? `${sqName(f, r)}:${sqName(pawnF, pawnR)}` : sqName(f, r);
    }

    return `${ranks.join("/")} ${state.turn} - ${epField} ${state.halfmoveClock} ${state.fullmoveNumber}`;
  }

  function createInitialState() {
    return loadDFEN(STARTING_DFEN);
  }

  function findKing(board, color) {
    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        const p = board[f][r];
        if (p && p.color === color && p.kind === "K") return [f, r];
      }
    }
    return null;
  }

  function isSquareAttacked(board, tf, tr, byColor) {
    // 1. Pawn attacks: White captures (+1,+1), so attacks (tf,tr) from (tf-1,tr-1).
    //    Black captures (-1,-1), so attacks (tf,tr) from (tf+1,tr+1).
    const pDir = byColor === "w" ? -1 : 1;
    const pf = tf + pDir;
    const pr = tr + pDir;
    if (inBounds(pf, pr)) {
      const p = board[pf][pr];
      if (p && p.color === byColor && p.kind === "P") return true;
    }

    // 2. Knight leaps
    const knightDirs = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
    for (let i = 0; i < knightDirs.length; i++) {
      const nf = tf + knightDirs[i][0];
      const nr = tr + knightDirs[i][1];
      if (inBounds(nf, nr)) {
        const p = board[nf][nr];
        if (p && p.color === byColor && p.kind === "N") return true;
      }
    }

    // 3. King adjacent
    for (let df = -1; df <= 1; df++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (df === 0 && dr === 0) continue;
        const kf = tf + df;
        const kr = tr + dr;
        if (inBounds(kf, kr)) {
          const p = board[kf][kr];
          if (p && p.color === byColor && p.kind === "K") return true;
        }
      }
    }

    // 4. Sliding Bishop / Queen (diagonal corners = visual +)
    const diagDirs = [[1, 1], [-1, -1], [1, -1], [-1, 1]];
    for (let i = 0; i < diagDirs.length; i++) {
      const [df, dr] = diagDirs[i];
      let cf = tf + df;
      let cr = tr + dr;
      while (inBounds(cf, cr)) {
        const p = board[cf][cr];
        if (p) {
          if (p.color === byColor && (p.kind === "B" || p.kind === "Q")) return true;
          break;
        }
        cf += df;
        cr += dr;
      }
    }

    // 5. Sliding Rook / Queen (orthogonal edges = visual 45° ×)
    const orthoDirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let i = 0; i < orthoDirs.length; i++) {
      const [df, dr] = orthoDirs[i];
      let cf = tf + df;
      let cr = tr + dr;
      while (inBounds(cf, cr)) {
        const p = board[cf][cr];
        if (p) {
          if (p.color === byColor && (p.kind === "R" || p.kind === "Q")) return true;
          break;
        }
        cf += df;
        cr += dr;
      }
    }

    return false;
  }

  function isInCheck(board, color) {
    const k = findKing(board, color);
    if (!k) return false;
    return isSquareAttacked(board, k[0], k[1], opp(color));
  }

  function generatePseudoMoves(state) {
    const moves = [];
    const { board, turn, epState, virginSquares } = state;
    const dir = turn === "w" ? 1 : -1;

    const pushPromoOrRegular = (base) => {
      if (base.kind === "P" && isPromotionSquare(turn, base.toF, base.toR)) {
        PROMO_KINDS.forEach((promo) => moves.push({ ...base, promo }));
      } else {
        moves.push(base);
      }
    };

    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        const pc = board[f][r];
        if (!pc || pc.color !== turn) continue;

        if (pc.kind === "P") {
          // Dual-edge advance (NE/NW for White; SW/SE for Black) + optional 2-square sprint
          const edgeDirs = [[dir, 0], [0, dir]];
          const isVirgin = virginSquares.has(sqKey(f, r));
          for (let i = 0; i < edgeDirs.length; i++) {
            const [df, dr] = edgeDirs[i];
            const nf = f + df;
            const nr = r + dr;
            if (inBounds(nf, nr) && !board[nf][nr]) {
              pushPromoOrRegular({
                fromF: f, fromR: r, toF: nf, toR: nr,
                kind: "P", color: turn, capture: false, enPassant: false, doubleStep: false, promo: null,
              });
              if (isVirgin) {
                const n2f = f + 2 * df;
                const n2r = r + 2 * dr;
                if (inBounds(n2f, n2r) && !board[n2f][n2r]) {
                  pushPromoOrRegular({
                    fromF: f, fromR: r, toF: n2f, toR: n2r,
                    kind: "P", color: turn, capture: false, enPassant: false, doubleStep: true,
                    epMidF: nf, epMidR: nr, promo: null,
                  });
                }
              }
            }
          }
          // Straight-ahead forward corner capture (+1,+1 for White; -1,-1 for Black)
          const cf = f + dir;
          const cr = r + dir;
          if (inBounds(cf, cr)) {
            const target = board[cf][cr];
            if (target && target.color === opp(turn)) {
              pushPromoOrRegular({
                fromF: f, fromR: r, toF: cf, toR: cr,
                kind: "P", color: turn, capture: true, capturedKind: target.kind,
                enPassant: false, doubleStep: false, promo: null,
              });
            } else if (epState && epState.f === cf && epState.r === cr) {
              const sprinted = board[epState.pawnF]?.[epState.pawnR];
              if (sprinted && sprinted.color === opp(turn) && sprinted.kind === "P") {
                pushPromoOrRegular({
                  fromF: f, fromR: r, toF: cf, toR: cr,
                  kind: "P", color: turn, capture: true, capturedKind: "P",
                  enPassant: true, epPawnF: epState.pawnF, epPawnR: epState.pawnR,
                  doubleStep: false, promo: null,
                });
              }
            }
          }
        } else if (pc.kind === "N") {
          const leaps = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
          for (let i = 0; i < leaps.length; i++) {
            const nf = f + leaps[i][0];
            const nr = r + leaps[i][1];
            if (!inBounds(nf, nr)) continue;
            const t = board[nf][nr];
            if (!t || t.color !== turn) {
              moves.push({
                fromF: f, fromR: r, toF: nf, toR: nr,
                kind: "N", color: turn, capture: Boolean(t), capturedKind: t ? t.kind : null,
                enPassant: false, doubleStep: false, promo: null,
              });
            }
          }
        } else if (pc.kind === "K") {
          for (let df = -1; df <= 1; df++) {
            for (let dr = -1; dr <= 1; dr++) {
              if (df === 0 && dr === 0) continue;
              const nf = f + df;
              const nr = r + dr;
              if (!inBounds(nf, nr)) continue;
              const t = board[nf][nr];
              if (!t || t.color !== turn) {
                moves.push({
                  fromF: f, fromR: r, toF: nf, toR: nr,
                  kind: "K", color: turn, capture: Boolean(t), capturedKind: t ? t.kind : null,
                  enPassant: false, doubleStep: false, promo: null,
                });
              }
            }
          }
        } else {
          const dirs = [];
          if (pc.kind === "B" || pc.kind === "Q") dirs.push([1, 1], [-1, -1], [1, -1], [-1, 1]);
          if (pc.kind === "R" || pc.kind === "Q") dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
          for (let i = 0; i < dirs.length; i++) {
            const [df, dr] = dirs[i];
            let nf = f + df;
            let nr = r + dr;
            while (inBounds(nf, nr)) {
              const t = board[nf][nr];
              if (!t) {
                moves.push({
                  fromF: f, fromR: r, toF: nf, toR: nr,
                  kind: pc.kind, color: turn, capture: false, enPassant: false, doubleStep: false, promo: null,
                });
              } else {
                if (t.color !== turn) {
                  moves.push({
                    fromF: f, fromR: r, toF: nf, toR: nr,
                    kind: pc.kind, color: turn, capture: true, capturedKind: t.kind,
                    enPassant: false, doubleStep: false, promo: null,
                  });
                }
                break;
              }
              nf += df;
              nr += dr;
            }
          }
        }
      }
    }

    return moves;
  }

  function applyMoveRaw(state, move) {
    const next = cloneState(state);
    const moving = next.board[move.fromF][move.fromR];
    if (!moving) throw new Error(`No piece on ${sqName(move.fromF, move.fromR)}`);

    next.board[move.fromF][move.fromR] = null;
    if (move.enPassant) {
      next.board[move.epPawnF][move.epPawnR] = null;
      next.virginSquares.delete(sqKey(move.epPawnF, move.epPawnR));
    }
    next.board[move.toF][move.toR] = {
      color: moving.color,
      kind: move.promo ? move.promo : moving.kind,
    };

    next.virginSquares.delete(sqKey(move.fromF, move.fromR));
    next.virginSquares.delete(sqKey(move.toF, move.toR));

    next.epState = move.doubleStep
      ? { f: move.epMidF, r: move.epMidR, pawnF: move.toF, pawnR: move.toR }
      : null;

    if (moving.kind === "P" || move.capture) next.halfmoveClock = 0;
    else next.halfmoveClock += 1;

    if (state.turn === "b") next.fullmoveNumber += 1;
    next.turn = opp(state.turn);
    return next;
  }

  function generateLegalMoves(state) {
    const pseudo = generatePseudoMoves(state);
    const legal = [];
    for (let i = 0; i < pseudo.length; i++) {
      const m = pseudo[i];
      const next = applyMoveRaw(state, m);
      if (!isInCheck(next.board, state.turn)) {
        legal.push(m);
      }
    }
    return legal;
  }

  function isInsufficientMaterial(board) {
    const minors = [];
    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        const p = board[f][r];
        if (!p || p.kind === "K") continue;
        if (p.kind === "P" || p.kind === "Q" || p.kind === "R") return false;
        minors.push({ color: p.color, kind: p.kind, dark: isDark(f, r) });
      }
    }
    if (minors.length <= 1) return true; // K vs K, K+B vs K, K+N vs K
    if (minors.length === 2 && minors[0].kind === "B" && minors[1].kind === "B" && minors[0].dark === minors[1].dark) {
      return true;
    }
    return false;
  }

  function evaluateTermination(state, repetitionCounts) {
    const legal = generateLegalMoves(state);
    const inCheck = isInCheck(state.board, state.turn);
    if (legal.length === 0) {
      if (inCheck) {
        const winner = opp(state.turn);
        return {
          over: true,
          reason: "checkmate",
          result: winner === "w" ? "1-0" : "0-1",
          inCheck: true,
          legal,
        };
      }
      return { over: true, reason: "stalemate", result: "1/2-1/2", inCheck: false, legal };
    }
    if (state.halfmoveClock >= 100) {
      return { over: true, reason: "50-move rule", result: "1/2-1/2", inCheck, legal };
    }
    if (isInsufficientMaterial(state.board)) {
      return { over: true, reason: "insufficient material", result: "1/2-1/2", inCheck, legal };
    }
    if (repetitionCounts) {
      const sig = positionSignature(state);
      if ((repetitionCounts.get(sig) || 0) >= 3) {
        return { over: true, reason: "threefold repetition", result: "1/2-1/2", inCheck, legal };
      }
    }
    return { over: false, reason: null, result: "*", inCheck, legal };
  }

  function formatDSAN(stateBefore, move, legalMoves, stateAfter, termAfter) {
    const fromSq = sqName(move.fromF, move.fromR);
    const toSq = sqName(move.toF, move.toR);
    const promo = move.promo ? `=${move.promo}` : "";
    const checkSuffix = termAfter.over && termAfter.reason === "checkmate" ? "#" : (termAfter.inCheck ? "+" : "");

    if (move.kind === "P") {
      if (move.capture) {
        // Unique-vector pawn capture: <origFile>x<dest> (=P)(+|#) (e.p.)
        const epSuffix = move.enPassant ? " e.p." : "";
        return `${FILES[move.fromF]}x${toSq}${promo}${checkSuffix}${epSuffix}`;
      }
      // Mandatory full-origin non-capturing pawn push: <orig>-<dest> (=P)(+|#)
      return `${fromSq}-${toSq}${promo}${checkSuffix}`;
    }

    // Piece SAN with standard disambiguation
    const rivals = legalMoves.filter(
      (m) =>
        m.kind === move.kind &&
        m.toF === move.toF &&
        m.toR === move.toR &&
        (m.fromF !== move.fromF || m.fromR !== move.fromR)
    );
    let disambig = "";
    if (rivals.length > 0) {
      const sameFile = rivals.some((m) => m.fromF === move.fromF);
      const sameRank = rivals.some((m) => m.fromR === move.fromR);
      if (!sameFile) disambig = FILES[move.fromF];
      else if (!sameRank) disambig = RANKS[move.fromR];
      else disambig = fromSq;
    }

    return `${move.kind}${disambig}${move.capture ? "x" : ""}${toSq}${checkSuffix}`;
  }

  function createGameRecord(initialDFEN = STARTING_DFEN, headers = {}) {
    const initialState = loadDFEN(initialDFEN);
    const normalizedFen = toDFEN(initialState);
    const repCounts = new Map();
    repCounts.set(positionSignature(initialState), 1);
    const term = evaluateTermination(initialState, repCounts);
    return {
      initialDFEN: normalizedFen,
      headers: {
        Event: headers.Event || "Diagonal Chess Casual Game",
        Site: headers.Site || "Local Board",
        Date: headers.Date || new Date().toISOString().slice(0, 10).replace(/-/g, "."),
        Round: headers.Round || "1",
        White: headers.White || "White",
        Black: headers.Black || "Black",
        Result: headers.Result || term.result,
        Variant: "Diagonal Chess",
      },
      states: [initialState],
      moves: [], // array of { move, dsan, captured, color, fullmove, dfenAfter, reasonAfter, inCheckAfter }
      repCounts,
      result: term.result,
      endReason: term.reason,
    };
  }

  function applyMoveToRecord(record, move) {
    const curState = record.states[record.states.length - 1];
    const legalMoves = generateLegalMoves(curState);
    const matched = legalMoves.find(
      (m) =>
        m.fromF === move.fromF &&
        m.fromR === move.fromR &&
        m.toF === move.toF &&
        m.toR === move.toR &&
        (m.promo || null) === (move.promo || null)
    );
    if (!matched) {
      throw new Error(`Illegal move from ${sqName(move.fromF, move.fromR)} to ${sqName(move.toF, move.toR)}.`);
    }

    const nextState = applyMoveRaw(curState, matched);
    const sig = positionSignature(nextState);
    record.repCounts.set(sig, (record.repCounts.get(sig) || 0) + 1);

    const termAfter = evaluateTermination(nextState, record.repCounts);
    const dsan = formatDSAN(curState, matched, legalMoves, nextState, termAfter);

    const entry = {
      move: matched,
      dsan,
      captured: matched.capture ? { color: opp(curState.turn), kind: matched.capturedKind } : null,
      color: curState.turn,
      fullmove: curState.fullmoveNumber,
      dfenAfter: toDFEN(nextState),
      reasonAfter: termAfter.reason,
      inCheckAfter: termAfter.inCheck,
    };

    record.states.push(nextState);
    record.moves.push(entry);
    record.result = termAfter.result;
    record.endReason = termAfter.reason;
    record.headers.Result = termAfter.result;
    return entry;
  }

  /* ---------------------------------------------------------------------
   * D-PGN v1.0 SERIALIZER & PARSER
   * ------------------------------------------------------------------- */
  function exportDPGN(record, extraHeaders = {}) {
    const headers = {
      Event: record.headers.Event || "Diagonal Chess Game",
      Site: record.headers.Site || "Local Board",
      Date: record.headers.Date || "2026.12.24",
      Round: record.headers.Round || "1",
      White: record.headers.White || "White",
      Black: record.headers.Black || "Black",
      Result: record.result || "*",
      Variant: "Diagonal Chess",
      SetUp: "1",
      FEN: record.initialDFEN,
      ...extraHeaders,
    };
    const tagLines = [
      "Event", "Site", "Date", "Round", "White", "Black", "Result", "Variant", "SetUp", "FEN",
    ].map((k) => `[${k} "${String(headers[k]).replace(/"/g, '\\"')}"]`);

    const tokens = [];
    const startTurn = record.states[0].turn;
    for (let i = 0; i < record.moves.length; i++) {
      const m = record.moves[i];
      if (m.color === "w") {
        tokens.push(`${m.fullmove}. ${m.dsan}`);
      } else if (i === 0 && startTurn === "b") {
        tokens.push(`${m.fullmove}... ${m.dsan}`);
      } else {
        tokens.push(m.dsan);
      }
    }
    tokens.push(record.result || "*");

    // Wrap movetext neatly around ~78 chars
    const lines = [];
    let current = "";
    tokens.forEach((tok) => {
      if (!current) current = tok;
      else if (current.length + 1 + tok.length > 78) {
        lines.push(current);
        current = tok;
      } else {
        current += " " + tok;
      }
    });
    if (current) lines.push(current);

    return `${tagLines.join("\n")}\n\n${lines.join("\n")}\n`;
  }

  function tokenizeDPGNMovetext(movetext) {
    // Strip {...} comments and ;... line comments safely
    const cleaned = movetext
      .replace(/\{[^}]*\}/g, " ")
      .replace(/;[^\n]*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!cleaned) return [];

    const rawTokens = cleaned.split(" ").filter(Boolean);
    const out = [];
    for (let i = 0; i < rawTokens.length; i++) {
      let tok = rawTokens[i];
      // Skip move numbers like "1.", "12...", "1.d4-d5" (split stuck move number)
      if (/^\d+\.+$/.test(tok)) continue;
      if (/^\d+\.+/.test(tok)) {
        tok = tok.replace(/^\d+\.+/, "");
        if (!tok) continue;
      }
      // Result markers
      if (tok === "1-0" || tok === "0-1" || tok === "1/2-1/2" || tok === "*") {
        out.push({ type: "result", value: tok });
        continue;
      }
      // Fold standalone en passant markers ("e.p." or "ep") into preceding move token
      if (/^(e\.p\.|ep)[+#!?]*$/i.test(tok) && out.length > 0 && out[out.length - 1].type === "move") {
        out[out.length - 1].epHint = true;
        if (/[+#]/.test(tok)) out[out.length - 1].checkHint = tok.includes("#") ? "#" : "+";
        continue;
      }
      // Skip NAG glyphs like $1, $2
      if (/^\$\d+$/.test(tok)) continue;
      out.push({ type: "move", value: tok, epHint: false });
    }
    return out;
  }

  function resolveMoveToken(state, legalMoves, rawToken, epHint) {
    // Clean trailing annotations (!, ?, !?, ?!) while checking castling & e.p.
    let tok = rawToken.trim().replace(/[!?]+$/g, "");
    if (/^(O-O(-O)?|0-0(-0)?|o-o(-o)?)[+#]?$/.test(tok)) {
      throw new Error("Castling is disabled in Diagonal Chess — Kings begin pre-sheltered at a1 and h8.");
    }

    // Handle inline "ep" / "e.p." suffix without space (e.g., exd3ep or exd3e.p.)
    let hasInlineEp = epHint;
    if (/(e\.p\.|ep)[+#]?$/i.test(tok)) {
      hasInlineEp = true;
      tok = tok.replace(/(e\.p\.|ep)([+#]?)$/i, "$2");
    }
    // Strip trailing check/mate markers
    tok = tok.replace(/[+#]$/g, "");

    // Parse optional promotion (=Q, =R, =B, =N)
    let promo = null;
    const promoMatch = tok.match(/=([QRBNqrbn])$/);
    if (promoMatch) {
      promo = promoMatch[1].toUpperCase();
      tok = tok.slice(0, -2);
    }

    // 1. Explicit full-coordinate pawn/piece move: e.g., d4-d5, d4d5, d4xe5, Nc2-e3, Nb3xd4
    let m = tok.match(/^([KQRBN])?([a-h][1-8])([x-])?([a-h][1-8])$/);
    if (m) {
      const pieceKind = m[1] || "P";
      const from = parseSq(m[2]);
      const sep = m[3];
      const to = parseSq(m[4]);
      const cands = legalMoves.filter((mv) =>
        mv.kind === pieceKind &&
        mv.fromF === from[0] && mv.fromR === from[1] &&
        mv.toF === to[0] && mv.toR === to[1] &&
        (mv.promo || null) === (promo || null) &&
        (!hasInlineEp || mv.enPassant) &&
        (sep === "x" ? mv.capture : (sep === "-" ? !mv.capture : true))
      );
      if (cands.length === 1) return cands[0];
      if (cands.length === 0) throw new Error(`Illegal or mismatched move '${rawToken}'.`);
      throw new Error(`Ambiguous move '${rawToken}'.`);
    }

    // 2. Pawn capture: <file>x<dest> (e.g., dxe5, exd3 e.p.)
    m = tok.match(/^([a-h])x([a-h][1-8])$/);
    if (m) {
      const origF = FILES.indexOf(m[1]);
      const to = parseSq(m[2]);
      const cands = legalMoves.filter((mv) =>
        mv.kind === "P" && mv.capture && mv.fromF === origF &&
        mv.toF === to[0] && mv.toR === to[1] &&
        (mv.promo || null) === (promo || null) &&
        (!hasInlineEp || mv.enPassant)
      );
      if (cands.length === 1) return cands[0];
      if (cands.length === 0) throw new Error(`Illegal pawn capture '${rawToken}'.`);
      throw new Error(`Ambiguous pawn capture '${rawToken}'.`);
    }

    // 3. Piece SAN: <Piece><disambig?><x?><dest> (e.g., Ne3, Nbd4, R1c3, Bxe5)
    m = tok.match(/^([KQRBN])([a-h])?([1-8])?(x)?([a-h][1-8])$/);
    if (m) {
      const kind = m[1];
      const dFile = m[2] ? FILES.indexOf(m[2]) : null;
      const dRank = m[3] ? RANKS.indexOf(m[3]) : null;
      const isCap = Boolean(m[4]);
      const to = parseSq(m[5]);
      const cands = legalMoves.filter((mv) =>
        mv.kind === kind &&
        mv.toF === to[0] && mv.toR === to[1] &&
        (dFile === null || mv.fromF === dFile) &&
        (dRank === null || mv.fromR === dRank) &&
        (isCap ? mv.capture : !mv.capture) &&
        (mv.promo || null) === (promo || null)
      );
      if (cands.length === 1) return cands[0];
      if (cands.length === 0) throw new Error(`Illegal piece move '${rawToken}'.`);
      throw new Error(`Ambiguous move '${rawToken}' — please disambiguate origin file or rank.`);
    }

    // 4. Tolerant destination-only pawn push (e.g., d5) — errors clearly if ambiguous (2-to-1)
    m = tok.match(/^([a-h][1-8])$/);
    if (m) {
      const to = parseSq(m[1]);
      const cands = legalMoves.filter((mv) =>
        mv.kind === "P" && !mv.capture && mv.toF === to[0] && mv.toR === to[1] &&
        (mv.promo || null) === (promo || null)
      );
      if (cands.length === 1) return cands[0];
      if (cands.length > 1) {
        const opts = cands.map((c) => `${sqName(c.fromF, c.fromR)}-${sqName(c.toF, c.toR)}`).join(" or ");
        throw new Error(`Ambiguous pawn push '${rawToken}': D-PGN requires full origin (${opts}).`);
      }
      throw new Error(`Illegal pawn push '${rawToken}'.`);
    }

    throw new Error(`Unrecognized D-PGN move token '${rawToken}'.`);
  }

  function importDPGN(pgnText) {
    try {
      const text = (pgnText || "").trim();
      if (!text) return { ok: false, error: "D-PGN text is empty." };

      const headers = {};
      const lines = text.split(/\r?\n/);
      const bodyLines = [];
      let inHeaders = true;
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (inHeaders && /^\[[A-Za-z0-9_]+\s+"[^"]*"\]$/.test(line)) {
          const hm = line.match(/^\[([A-Za-z0-9_]+)\s+"([^"]*)"\]$/);
          headers[hm[1]] = hm[2];
        } else if (inHeaders && !line) {
          inHeaders = false;
        } else {
          inHeaders = false;
          bodyLines.push(lines[i]);
        }
      }

      if (headers.Variant && !/diagonal/i.test(headers.Variant)) {
        return { ok: false, error: `Unsupported variant '${headers.Variant}' (expected "Diagonal Chess").` };
      }

      const startFen = headers.FEN || STARTING_DFEN;
      const record = createGameRecord(startFen, headers);
      const tokens = tokenizeDPGNMovetext(bodyLines.join(" "));
      let declaredResult = headers.Result || "*";

      let ply = 0;
      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        if (t.type === "result") {
          declaredResult = t.value;
          break;
        }
        ply++;
        const curState = record.states[record.states.length - 1];
        const legal = generateLegalMoves(curState);
        let mv;
        try {
          mv = resolveMoveToken(curState, legal, t.value, t.epHint);
        } catch (err) {
          return {
            ok: false,
            error: `Move #${curState.fullmoveNumber} (${curState.turn === "w" ? "White" : "Black"}) '${t.value}': ${err.message}`,
          };
        }
        applyMoveToRecord(record, mv);
      }

      if (record.result === "*" && declaredResult !== "*") {
        record.result = declaredResult;
        record.headers.Result = declaredResult;
        record.endReason = declaredResult === "1/2-1/2" ? "drawn by agreement" : (declaredResult === "1-0" ? "Black resigned" : "White resigned");
      }

      return { ok: true, game: record, plies: ply };
    } catch (err) {
      return { ok: false, error: err.message || "Failed to parse D-PGN." };
    }
  }

  /* ---------------------------------------------------------------------
   * TACTICAL AI BOT (Alpha-Beta Search tailored for Diagonal Chess)
   * ------------------------------------------------------------------- */
  function evaluateState(state) {
    let score = 0;
    for (let f = 0; f < 8; f++) {
      for (let r = 0; r < 8; r++) {
        const p = state.board[f][r];
        if (!p) continue;
        const sign = p.color === "w" ? 1 : -1;
        let val = PIECE_VALUES[p.kind];

        // Positional heuristics on the 45° diamond
        const chev = f + r; // 0 (a1) .. 14 (h8)
        const centerDist = Math.abs(f - 3.5) + Math.abs(r - 3.5);
        if (p.kind === "P") {
          // Advance toward rival 7-square promotion rim
          const progress = p.color === "w" ? Math.max(f, r) : Math.max(7 - f, 7 - r);
          val += progress * 12 + (p.color === "w" ? chev : 14 - chev) * 4;
        } else if (p.kind === "N") {
          val += Math.round((7 - centerDist) * 7);
        } else if (p.kind === "B") {
          // Straight central spine & horizontal axes bonus
          val += (f === r ? 16 : 0) + (f + r === 7 ? 12 : 0) + Math.round((7 - centerDist) * 4);
        } else if (p.kind === "R") {
          val += Math.round((7 - centerDist) * 3);
        } else if (p.kind === "Q") {
          val += Math.round((7 - centerDist) * 3);
        } else if (p.kind === "K") {
          // Slightly favor keeping King sheltered early on
          const cornerDist = p.color === "w" ? f + r : (7 - f) + (7 - r);
          val -= cornerDist * 2;
        }

        score += sign * val;
      }
    }
    return score;
  }

  function orderMoves(moves) {
    return moves.slice().sort((a, b) => {
      const sa = (a.capture ? 1000 + (PIECE_VALUES[a.capturedKind] || 0) - PIECE_VALUES[a.kind] * 0.1 : 0) + (a.promo ? PIECE_VALUES[a.promo] : 0) + (a.doubleStep ? 30 : 0);
      const sb = (b.capture ? 1000 + (PIECE_VALUES[b.capturedKind] || 0) - PIECE_VALUES[b.kind] * 0.1 : 0) + (b.promo ? PIECE_VALUES[b.promo] : 0) + (b.doubleStep ? 30 : 0);
      return sb - sa;
    });
  }

  function alphaBeta(state, depth, alpha, beta, maximizing) {
    const legal = generateLegalMoves(state);
    if (legal.length === 0) {
      if (isInCheck(state.board, state.turn)) {
        return maximizing ? -50000 - depth : 50000 + depth;
      }
      return 0;
    }
    if (depth === 0) return evaluateState(state);

    const ordered = orderMoves(legal);
    if (maximizing) {
      let value = -Infinity;
      for (let i = 0; i < ordered.length; i++) {
        const next = applyMoveRaw(state, ordered[i]);
        const s = alphaBeta(next, depth - 1, alpha, beta, false);
        if (s > value) value = s;
        if (value > alpha) alpha = value;
        if (alpha >= beta) break;
      }
      return value;
    } else {
      let value = Infinity;
      for (let i = 0; i < ordered.length; i++) {
        const next = applyMoveRaw(state, ordered[i]);
        const s = alphaBeta(next, depth - 1, alpha, beta, true);
        if (s < value) value = s;
        if (value < beta) beta = value;
        if (beta <= alpha) break;
      }
      return value;
    }
  }

  function chooseBotMove(state, depth = 2) {
    const legal = generateLegalMoves(state);
    if (legal.length === 0) return null;
    const maximizing = state.turn === "w";
    const ordered = orderMoves(legal);
    let bestMove = ordered[0];
    let bestScore = maximizing ? -Infinity : Infinity;
    for (let i = 0; i < ordered.length; i++) {
      const mv = ordered[i];
      const next = applyMoveRaw(state, mv);
      const score = alphaBeta(next, depth - 1, -Infinity, Infinity, !maximizing);
      if (maximizing ? score > bestScore : score < bestScore) {
        bestScore = score;
        bestMove = mv;
      }
    }
    return bestMove;
  }

  /* ---------------------------------------------------------------------
   * 3 BUILT-IN SAMPLE D-PGN GAMES (Legally verified via Node self-test)
   * ------------------------------------------------------------------- */
  const SAMPLE_GAMES = [
    {
      id: "vanguard-clash",
      title: "1. The Vanguard Clash & Spine Tactics",
      pgn: `[Event "Vanguard Clash — Opening Study"]
[Site "Diagonal Chess Monograph"]
[Date "2026.12.24"]
[Round "1"]
[White "South Citadel"]
[Black "North Citadel"]
[Result "*"]
[Variant "Diagonal Chess"]
[SetUp "1"]
[FEN "4prbk/4pnbq/4ppnr/4pppp/PPPP4/RNPP4/BBNP4/KQRP4 w - - 0 1"]

1. dxe5 fxe5 2. d3-d4 e5-e4 3. c4-c5 e6-d6 4. Ne3 Nd8 5. Na5 Ne5 6. c3-c4
d6-d5 7. cxd5 Nc4 8. Bc3 *`,
    },
    {
      id: "west-apex-funnel",
      title: "2. West-Apex Funnel Promotion & En Passant",
      pgn: `[Event "West-Apex Funnel & En Passant Demo"]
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
1. d2-d4 exd3 e.p. 2. a8-b8 d3-c3 3. b8-c8 c3-b3 4. c8-d8 b3-b2 5. d8-e8=Q+ *`,
    },
    {
      id: "apex-checkmate",
      title: "3. Citadel Apex Checkmate Miniature",
      pgn: `[Event "Citadel Apex Mate Miniature"]
[Site "Diagonal Chess Monograph"]
[Date "2026.12.24"]
[Round "3"]
[White "Attacker"]
[Black "Corner King"]
[Result "1-0"]
[Variant "Diagonal Chess"]
[SetUp "1"]
[FEN "6rk/6pp/8/8/8/5Q2/8/K5R1 w - - 0 1"]

{ White aligns Rook and Queen along the 45-degree border file to mate on g7. }
1. Rg6 h7-h6 2. Qf7 Rf8 3. Qxg7# 1-0`,
    },
  ];

  /* ---------------------------------------------------------------------
   * EXPORTS FOR NODE.JS HEADLESS TESTING
   * ------------------------------------------------------------------- */
  const EngineAPI = {
    STARTING_DFEN,
    START_WHITE_PAWNS,
    START_BLACK_PAWNS,
    SAMPLE_GAMES,
    sqKey,
    sqName,
    parseSq,
    isDark,
    isPromotionSquare,
    createInitialState,
    loadDFEN,
    toDFEN,
    generateLegalMoves,
    applyMoveRaw,
    isInCheck,
    evaluateTermination,
    createGameRecord,
    applyMoveToRecord,
    exportDPGN,
    importDPGN,
    chooseBotMove,
    PIECE_VALUES,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = EngineAPI;
  }
  root.DiagonalChessEngine = EngineAPI;

  /* ---------------------------------------------------------------------
   * BROWSER PLAYABLE ARENA & D-PGN STUDIO CONTROLLER
   * ------------------------------------------------------------------- */
  if (typeof document === "undefined") return;

  function initPlayStudio() {
    const boardSvg = document.getElementById("play-board-svg");
    if (!boardSvg) return;

    const UI = root.DiagonalChessUI;
    if (!UI) return;

    const { PALETTE, appendPieceSilhouette } = UI;
    const SVG_NS = "http://www.w3.org/2000/svg";
    const el = (tag, attrs = {}, parent = null) => {
      const n = document.createElementNS(SVG_NS, tag);
      Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, String(v)));
      if (parent) parent.appendChild(n);
      return n;
    };

    const app = {
      record: createGameRecord(STARTING_DFEN),
      viewPly: 0, // 0 = initial position; record.moves.length = live tip
      selectedSq: null, // [f, r]
      legalForSelected: [],
      pendingPromoMoves: null,
      rotated: true, // true = 45° diamond, false = 0° square
      flipped: false, // false = White South (a1 bottom), true = Black South (h8 bottom)
      mode: "2p", // "2p" | "ai-w" | "ai-b"
      botThinking: false,
      botTimer: null,
    };

    const $ = (id) => document.getElementById(id);

    function currentAngleDeg() {
      if (app.rotated) return app.flipped ? 135 : -45;
      return app.flipped ? 180 : 0;
    }

    function setFeedback(msg, kind = "info") {
      const box = $("pgn-feedback");
      if (!box) return;
      box.textContent = msg;
      box.className = `pgn-feedback is-${kind}`;
      box.hidden = !msg;
    }

    function clearBotTimer() {
      if (app.botTimer) {
        clearTimeout(app.botTimer);
        app.botTimer = null;
      }
      app.botThinking = false;
    }

    function isAtLiveTip() {
      return app.viewPly === app.record.moves.length;
    }

    function isHumanTurn() {
      if (!isAtLiveTip()) return false;
      if (app.record.result !== "*") return false;
      if (app.botThinking) return false;
      const turn = app.record.states[app.viewPly].turn;
      if (app.mode === "ai-w") return turn === "w";
      if (app.mode === "ai-b") return turn === "b";
      return true;
    }

    function computeCapturedAndMaterial(state) {
      // Compare current pieces against initial counts of the starting position
      const baseCounts = { w: { P: 0, N: 0, B: 0, R: 0, Q: 0 }, b: { P: 0, N: 0, B: 0, R: 0, Q: 0 } };
      const curCounts = { w: { P: 0, N: 0, B: 0, R: 0, Q: 0 }, b: { P: 0, N: 0, B: 0, R: 0, Q: 0 } };
      const startBoard = app.record.states[0].board;
      for (let f = 0; f < 8; f++) {
        for (let r = 0; r < 8; r++) {
          const sp = startBoard[f][r];
          if (sp && sp.kind !== "K") baseCounts[sp.color][sp.kind]++;
          const cp = state.board[f][r];
          if (cp && cp.kind !== "K") curCounts[cp.color][cp.kind]++;
        }
      }
      const order = ["Q", "R", "B", "N", "P"];
      const capturedByWhite = [];
      const capturedByBlack = [];
      let wMat = 0;
      let bMat = 0;
      order.forEach((k) => {
        const lostB = Math.max(0, baseCounts.b[k] - curCounts.b[k]);
        const lostW = Math.max(0, baseCounts.w[k] - curCounts.w[k]);
        for (let i = 0; i < lostB; i++) capturedByWhite.push(`b${k}`);
        for (let i = 0; i < lostW; i++) capturedByBlack.push(`w${k}`);
        wMat += curCounts.w[k] * (PIECE_VALUES[k] / 100);
        bMat += curCounts.b[k] * (PIECE_VALUES[k] / 100);
      });
      return { capturedByWhite, capturedByBlack, diff: Math.round(wMat - bMat) };
    }

    function renderBoard() {
      boardSvg.innerHTML = "";
      const S = 45;
      const angle = currentAngleDeg();
      const center = el("g", { transform: "translate(325,325)" }, boardSvg);
      const rotor = el("g", { id: "play-board-rotor" }, center);
      rotor.style.transform = `rotate(${angle}deg)`;

      // Frame
      const framePad = 19;
      const h = 4 * S + framePad;
      el("rect", {
        x: -h, y: -h, width: 2 * h, height: 2 * h, rx: 5,
        fill: PALETTE.walnutDark, stroke: PALETTE.ink, "stroke-width": 1.4,
      }, rotor);
      el("rect", {
        x: -4 * S - 8, y: -4 * S - 8, width: 8 * S + 16, height: 8 * S + 16,
        fill: "none", stroke: PALETTE.brass, "stroke-width": 1.3, "stroke-opacity": 0.85,
      }, rotor);

      const sqGroup = el("g", {}, rotor);
      const hlGroup = el("g", { "pointer-events": "none" }, rotor);
      const pieceGroup = el("g", { "pointer-events": "none" }, rotor);
      const markGroup = el("g", { "pointer-events": "none" }, rotor);

      const state = app.record.states[app.viewPly];
      const lastEntry = app.viewPly > 0 ? app.record.moves[app.viewPly - 1] : null;
      const inCheckNow = isInCheck(state.board, state.turn);
      const kingSq = inCheckNow ? findKing(state.board, state.turn) : null;

      // Map targets for quick lookup
      const legalTargetSet = new Map();
      app.legalForSelected.forEach((mv) => {
        const key = sqKey(mv.toF, mv.toR);
        if (!legalTargetSet.has(key)) legalTargetSet.set(key, []);
        legalTargetSet.get(key).push(mv);
      });

      for (let f = 0; f < 8; f++) {
        for (let r = 0; r < 8; r++) {
          const x = (f - 4) * S;
          const y = (3 - r) * S;
          const cx = x + S / 2;
          const cy = y + S / 2;
          const key = sqKey(f, r);

          const rect = el("rect", {
            x, y, width: S, height: S,
            fill: isDark(f, r) ? PALETTE.walnut : PALETTE.maple,
            stroke: PALETTE.walnutDark,
            "stroke-width": 0.5,
            "stroke-opacity": 0.4,
            class: "board-svg-sq play-sq",
            "data-sq": sqName(f, r),
            role: "button",
            tabindex: 0,
            "aria-label": `Square ${sqName(f, r)}${state.board[f][r] ? ` (${state.board[f][r].color === "w" ? "White" : "Black"} ${state.board[f][r].kind})` : ""}`,
          }, sqGroup);

          rect.addEventListener("click", () => handleSquareClick(f, r));
          rect.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleSquareClick(f, r);
            }
          });

          // Last move highlight
          if (lastEntry && ((lastEntry.move.fromF === f && lastEntry.move.fromR === r) || (lastEntry.move.toF === f && lastEntry.move.toR === r))) {
            el("rect", {
              x: x + 1, y: y + 1, width: S - 2, height: S - 2,
              fill: PALETTE.gold, "fill-opacity": 0.46,
            }, hlGroup);
          }

          // Selected square highlight
          if (app.selectedSq && app.selectedSq[0] === f && app.selectedSq[1] === r) {
            el("rect", {
              x: x + 1.5, y: y + 1.5, width: S - 3, height: S - 3,
              fill: PALETTE.emeraldSoft, "fill-opacity": 0.44,
              stroke: PALETTE.emerald, "stroke-width": 2,
            }, hlGroup);
          }

          // Check halo on King in check
          if (kingSq && kingSq[0] === f && kingSq[1] === r) {
            el("rect", {
              x: x + 1, y: y + 1, width: S - 2, height: S - 2,
              fill: PALETTE.crimson, "fill-opacity": 0.56,
              stroke: "#ffdad6", "stroke-width": 2.2,
            }, hlGroup);
          }

          // Edge coordinate labels
          if (r === 0) {
            const lbl = el("g", { transform: `translate(${cx},${4 * S + 12})` }, rotor);
            const up = el("g", { class: "piece-upright" }, lbl);
            up.style.transform = `rotate(${-angle}deg)`;
            const t = el("text", {
              "text-anchor": "middle", "dominant-baseline": "central",
              "font-family": "JetBrains Mono, monospace", "font-size": 10.5, "font-weight": 600,
              fill: "#e8d9be",
            }, up);
            t.textContent = FILES[f];
          }
          if (f === 0) {
            const lbl = el("g", { transform: `translate(${-4 * S - 12},${cy})` }, rotor);
            const up = el("g", { class: "piece-upright" }, lbl);
            up.style.transform = `rotate(${-angle}deg)`;
            const t = el("text", {
              "text-anchor": "middle", "dominant-baseline": "central",
              "font-family": "JetBrains Mono, monospace", "font-size": 10.5, "font-weight": 600,
              fill: "#e8d9be",
            }, up);
            t.textContent = RANKS[r];
          }

          // Piece silhouette
          const pc = state.board[f][r];
          if (pc) {
            const pos = el("g", { transform: `translate(${cx},${cy})` }, pieceGroup);
            const up = el("g", { class: "piece-upright" }, pos);
            up.style.transform = `rotate(${-angle}deg)`;
            appendPieceSilhouette(up, pc.color, pc.kind, S * 0.88);
          }

          // Legal move dot / capture ring
          const targetMoves = legalTargetSet.get(key);
          if (targetMoves && targetMoves.length) {
            const isCap = targetMoves[0].capture;
            if (isCap) {
              el("circle", {
                cx, cy, r: S * 0.42, fill: "none",
                stroke: PALETTE.crimson, "stroke-width": 4, "stroke-opacity": 0.9,
              }, markGroup);
            } else {
              el("circle", {
                cx, cy, r: 7.5,
                fill: PALETTE.emerald, "fill-opacity": 0.86,
                stroke: PALETTE.cream, "stroke-width": 1.6,
              }, markGroup);
            }
          }
        }
      }

      // Outer corner badges (only in 45° diamond mode)
      const badgeLayer = el("g", { "pointer-events": "none" }, boardSvg);
      badgeLayer.style.transition = "opacity 0.3s ease";
      badgeLayer.style.opacity = app.rotated ? "1" : "0";
      const badges = app.flipped
        ? [
            { x: 325, y: 18, text: "a1 · S" },
            { x: 325, y: 632, text: "h8 · N" },
            { x: 18, y: 325, text: "h1" },
            { x: 632, y: 325, text: "a8" },
          ]
        : [
            { x: 325, y: 18, text: "h8 · N" },
            { x: 325, y: 632, text: "a1 · S" },
            { x: 18, y: 325, text: "a8" },
            { x: 632, y: 325, text: "h1" },
          ];
      badges.forEach((b) => {
        const w = b.text.length > 3 ? 58 : 34;
        el("rect", {
          x: b.x - w / 2, y: b.y - 11, width: w, height: 22, rx: 4,
          fill: PALETTE.walnutDark, stroke: PALETTE.brass, "stroke-width": 1,
        }, badgeLayer);
        const t = el("text", {
          x: b.x, y: b.y + 0.5, "text-anchor": "middle", "dominant-baseline": "central",
          "font-family": "JetBrains Mono, monospace", "font-size": 10.5, "font-weight": 700,
          fill: PALETTE.cream,
        }, badgeLayer);
        t.textContent = b.text;
      });
    }

    function renderUI() {
      const state = app.record.states[app.viewPly];
      const inCheck = isInCheck(state.board, state.turn);
      const banner = $("game-status-banner");
      if (banner) {
        let txt = "";
        let cls = "status-banner";
        if (!isAtLiveTip()) {
          txt = `Reviewing Ply ${app.viewPly} of ${app.record.moves.length} — click ▶| to resume live game`;
          cls += " is-review";
        } else if (app.record.result !== "*") {
          if (app.record.endReason === "checkmate") {
            const winner = app.record.result === "1-0" ? "White" : "Black";
            txt = `Checkmate! ${winner} wins (${app.record.result})`;
            cls += " is-mate";
          } else {
            txt = `Game Over (${app.record.result}) — ${app.record.endReason || "finished"}`;
            cls += " is-draw";
          }
        } else if (app.botThinking) {
          txt = `${state.turn === "w" ? "White" : "Black"} AI is calculating…`;
          cls += " is-thinking";
        } else {
          txt = `${state.turn === "w" ? "White" : "Black"} to move${inCheck ? " — CHECK!" : ""}`;
          if (inCheck) cls += " is-check";
        }
        banner.textContent = txt;
        banner.className = cls;
      }

      // Captured strips
      const { capturedByWhite, capturedByBlack, diff } = computeCapturedAndMaterial(state);
      const topSide = app.flipped ? "w" : "b";
      const botSide = app.flipped ? "b" : "w";
      const renderStrip = (side, elId) => {
        const node = $(elId);
        if (!node) return;
        const caps = side === "w" ? capturedByWhite : capturedByBlack;
        const label = side === "w" ? "White" : "Black";
        const adv = side === "w" ? (diff > 0 ? ` +${diff}` : "") : (diff < 0 ? ` +${-diff}` : "");
        const icons = caps.map((code) => PIECE_UNICODE[code] || "").join("");
        node.innerHTML = `<span class="cap-side">${label}${adv}</span><span class="cap-pieces">${icons || "—"}</span>`;
      };
      renderStrip(topSide, "captured-top");
      renderStrip(botSide, "captured-bottom");

      // Scoresheet (2-column move pairs)
      const list = $("pgn-moves-list");
      if (list) {
        if (app.record.moves.length === 0) {
          list.innerHTML = `<div class="moves-empty">No moves yet. Click a piece on the board or load a sample D-PGN above.</div>`;
        } else {
          const rows = [];
          for (let i = 0; i < app.record.moves.length; ) {
            const m = app.record.moves[i];
            if (m.color === "w") {
              const b = i + 1 < app.record.moves.length && app.record.moves[i + 1].color === "b" ? app.record.moves[i + 1] : null;
              rows.push({ num: m.fullmove, w: { idx: i + 1, txt: m.dsan }, b: b ? { idx: i + 2, txt: b.dsan } : null });
              i += b ? 2 : 1;
            } else {
              rows.push({ num: m.fullmove, w: null, b: { idx: i + 1, txt: m.dsan } });
              i += 1;
            }
          }
          list.innerHTML = rows
            .map((row) => {
              const wBtn = row.w
                ? `<button type="button" class="move-cell${app.viewPly === row.w.idx ? " is-current" : ""}" data-ply="${row.w.idx}">${row.w.txt}</button>`
                : `<span class="move-cell is-empty">…</span>`;
              const bBtn = row.b
                ? `<button type="button" class="move-cell${app.viewPly === row.b.idx ? " is-current" : ""}" data-ply="${row.b.idx}">${row.b.txt}</button>`
                : `<span class="move-cell is-empty"></span>`;
              return `<div class="move-row"><span class="move-num">${row.num}.</span>${wBtn}${bBtn}</div>`;
            })
            .join("");
          list.querySelectorAll("[data-ply]").forEach((btn) => {
            btn.addEventListener("click", () => {
              clearBotTimer();
              app.selectedSq = null;
              app.legalForSelected = [];
              app.viewPly = Number(btn.getAttribute("data-ply"));
              renderAll();
            });
          });
          // Scroll active move into view
          const active = list.querySelector(".move-cell.is-current");
          if (active) active.scrollIntoView({ block: "nearest" });
        }
      }

      // Transport buttons
      const maxPly = app.record.moves.length;
      if ($("btn-ply-first")) $("btn-ply-first").disabled = app.viewPly === 0;
      if ($("btn-ply-prev")) $("btn-ply-prev").disabled = app.viewPly === 0;
      if ($("btn-ply-next")) $("btn-ply-next").disabled = app.viewPly >= maxPly;
      if ($("btn-ply-last")) $("btn-ply-last").disabled = app.viewPly >= maxPly;
      if ($("btn-undo")) $("btn-undo").disabled = maxPly === 0;
      if ($("btn-rotate-play")) $("btn-rotate-play").textContent = app.rotated ? "0° Square" : "45° Diamond";

      // D-FEN & D-PGN textboxes
      if ($("dfen-input")) $("dfen-input").value = toDFEN(state);
      if ($("dpgn-textarea") && document.activeElement !== $("dpgn-textarea")) {
        $("dpgn-textarea").value = exportDPGN(app.record);
      }
    }

    function renderAll() {
      renderBoard();
      renderUI();
    }

    function maybeTriggerBot() {
      if (app.record.result !== "*" || !isAtLiveTip()) return;
      const turn = app.record.states[app.viewPly].turn;
      const botTurn = (app.mode === "ai-w" && turn === "b") || (app.mode === "ai-b" && turn === "w");
      if (!botTurn) return;

      clearBotTimer();
      app.botThinking = true;
      renderUI();
      app.botTimer = setTimeout(() => {
        app.botTimer = null;
        if (app.record.result !== "*" || !isAtLiveTip()) {
          app.botThinking = false;
          renderUI();
          return;
        }
        const st = app.record.states[app.record.states.length - 1];
        const mv = chooseBotMove(st, 2);
        app.botThinking = false;
        if (mv) {
          applyMoveToRecord(app.record, mv);
          app.viewPly = app.record.moves.length;
          app.selectedSq = null;
          app.legalForSelected = [];
          setFeedback("", "info");
        }
        renderAll();
      }, 280);
    }

    function executeMove(mv) {
      applyMoveToRecord(app.record, mv);
      app.viewPly = app.record.moves.length;
      app.selectedSq = null;
      app.legalForSelected = [];
      setFeedback("", "info");
      renderAll();
      maybeTriggerBot();
    }

    function showPromoModal(candidates) {
      app.pendingPromoMoves = candidates;
      const modal = $("promo-modal");
      const btns = $("promo-choices");
      if (!modal || !btns) return;
      const color = candidates[0].color;
      btns.innerHTML = "";
      candidates.forEach((mv) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "promo-choice-btn";
        b.setAttribute("data-promo", mv.promo);
        b.innerHTML = `<span class="promo-glyph">${PIECE_UNICODE[color + mv.promo]}</span><span>${mv.promo}</span>`;
        b.addEventListener("click", () => {
          modal.hidden = true;
          app.pendingPromoMoves = null;
          executeMove(mv);
        });
        btns.appendChild(b);
      });
      modal.hidden = false;
    }

    function handleSquareClick(f, r) {
      if (app.pendingPromoMoves) return;
      if (!isHumanTurn()) {
        if (!isAtLiveTip()) setFeedback("Jump to the latest move (▶|) to continue playing.", "info");
        return;
      }

      const state = app.record.states[app.viewPly];
      const pc = state.board[f][r];

      // Check if clicking a legal destination for the selected piece
      if (app.selectedSq) {
        const hits = app.legalForSelected.filter((mv) => mv.toF === f && mv.toR === r);
        if (hits.length === 1) {
          executeMove(hits[0]);
          return;
        }
        if (hits.length > 1) {
          // Promotion choices (Q, R, B, N)
          showPromoModal(hits);
          return;
        }
      }

      // Select friendly piece
      if (pc && pc.color === state.turn) {
        const allLegal = generateLegalMoves(state);
        app.selectedSq = [f, r];
        app.legalForSelected = allLegal.filter((mv) => mv.fromF === f && mv.fromR === r);
        renderBoard();
      } else {
        app.selectedSq = null;
        app.legalForSelected = [];
        renderBoard();
      }
    }

    function resetNewGame(fen = STARTING_DFEN, headers = {}) {
      clearBotTimer();
      app.pendingPromoMoves = null;
      if ($("promo-modal")) $("promo-modal").hidden = true;
      app.record = createGameRecord(fen, headers);
      app.viewPly = 0;
      app.selectedSq = null;
      app.legalForSelected = [];
      if ($("dpgn-textarea")) $("dpgn-textarea").value = exportDPGN(app.record);
      renderAll();
      maybeTriggerBot();
    }

    // Wire sample games select
    const sampleSelect = $("sample-pgn-select");
    if (sampleSelect) {
      SAMPLE_GAMES.forEach((sg) => {
        const opt = document.createElement("option");
        opt.value = sg.id;
        opt.textContent = sg.title;
        sampleSelect.appendChild(opt);
      });
    }

    // Wire control buttons
    if ($("game-mode-select")) {
      $("game-mode-select").addEventListener("change", (e) => {
        app.mode = e.target.value;
        app.flipped = app.mode === "ai-b";
        setFeedback(`Mode set to ${e.target.options[e.target.selectedIndex].text}.`, "info");
        renderAll();
        maybeTriggerBot();
      });
    }
    if ($("btn-new-game")) {
      $("btn-new-game").addEventListener("click", () => {
        resetNewGame(STARTING_DFEN);
        setFeedback("Started a fresh Diagonal Chess game.", "ok");
      });
    }
    if ($("btn-undo")) {
      $("btn-undo").addEventListener("click", () => {
        clearBotTimer();
        if (app.record.moves.length === 0) return;
        const popCount = app.mode !== "2p" && app.record.moves.length >= 2 && isHumanTurn() ? 2 : 1;
        for (let i = 0; i < popCount && app.record.moves.length > 0; i++) {
          const lastState = app.record.states.pop();
          const sig = positionSignature(lastState);
          const cnt = app.record.repCounts.get(sig) || 1;
          if (cnt <= 1) app.record.repCounts.delete(sig);
          else app.record.repCounts.set(sig, cnt - 1);
          app.record.moves.pop();
        }
        const term = evaluateTermination(app.record.states[app.record.states.length - 1], app.record.repCounts);
        app.record.result = term.result;
        app.record.endReason = term.reason;
        app.record.headers.Result = term.result;
        app.viewPly = app.record.moves.length;
        app.selectedSq = null;
        app.legalForSelected = [];
        if ($("dpgn-textarea")) $("dpgn-textarea").value = exportDPGN(app.record);
        renderAll();
        setFeedback("Reverted last move.", "info");
      });
    }
    if ($("btn-flip-board")) {
      $("btn-flip-board").addEventListener("click", () => {
        app.flipped = !app.flipped;
        renderAll();
      });
    }
    if ($("btn-rotate-play")) {
      $("btn-rotate-play").addEventListener("click", () => {
        app.rotated = !app.rotated;
        renderAll();
      });
    }
    if ($("btn-promo-cancel")) {
      $("btn-promo-cancel").addEventListener("click", () => {
        app.pendingPromoMoves = null;
        if ($("promo-modal")) $("promo-modal").hidden = true;
      });
    }

    // Replay transport
    if ($("btn-ply-first")) $("btn-ply-first").addEventListener("click", () => { clearBotTimer(); app.selectedSq = null; app.legalForSelected = []; app.viewPly = 0; renderAll(); });
    if ($("btn-ply-prev")) $("btn-ply-prev").addEventListener("click", () => { clearBotTimer(); app.selectedSq = null; app.legalForSelected = []; app.viewPly = Math.max(0, app.viewPly - 1); renderAll(); });
    if ($("btn-ply-next")) $("btn-ply-next").addEventListener("click", () => { clearBotTimer(); app.selectedSq = null; app.legalForSelected = []; app.viewPly = Math.min(app.record.moves.length, app.viewPly + 1); renderAll(); });
    if ($("btn-ply-last")) $("btn-ply-last").addEventListener("click", () => { clearBotTimer(); app.selectedSq = null; app.legalForSelected = []; app.viewPly = app.record.moves.length; renderAll(); });

    // Load sample game
    if ($("btn-load-sample")) {
      $("btn-load-sample").addEventListener("click", () => {
        const id = sampleSelect ? sampleSelect.value : SAMPLE_GAMES[0].id;
        const sample = SAMPLE_GAMES.find((s) => s.id === id) || SAMPLE_GAMES[0];
        const parsed = importDPGN(sample.pgn);
        if (!parsed.ok) {
          setFeedback(parsed.error, "error");
          return;
        }
        clearBotTimer();
        app.record = parsed.game;
        app.viewPly = parsed.game.moves.length;
        app.selectedSq = null;
        app.legalForSelected = [];
        if ($("dpgn-textarea")) $("dpgn-textarea").value = exportDPGN(app.record);
        renderAll();
        setFeedback(`Loaded "${sample.title}" (${parsed.plies} plies). Use ◀ / ▶ to replay.`, "ok");
      });
    }

    // D-FEN Load & Copy
    if ($("btn-load-fen")) {
      $("btn-load-fen").addEventListener("click", () => {
        const val = ($("dfen-input")?.value || "").trim();
        try {
          resetNewGame(val, { Event: "Custom D-FEN Position" });
          setFeedback("Loaded custom D-FEN position.", "ok");
        } catch (err) {
          setFeedback(err.message, "error");
        }
      });
    }
    if ($("btn-copy-fen")) {
      $("btn-copy-fen").addEventListener("click", () => {
        const val = $("dfen-input")?.value || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).then(() => setFeedback("Copied D-FEN to clipboard.", "ok")).catch(() => setFeedback("Select the D-FEN field to copy.", "info"));
        } else {
          $("dfen-input")?.select();
          setFeedback("D-FEN selected — press Ctrl+C to copy.", "info");
        }
      });
    }

    // D-PGN Import, Copy & Download
    if ($("btn-import-pgn")) {
      $("btn-import-pgn").addEventListener("click", () => {
        const raw = $("dpgn-textarea")?.value || "";
        const parsed = importDPGN(raw);
        if (!parsed.ok) {
          setFeedback(parsed.error, "error");
          return;
        }
        clearBotTimer();
        app.record = parsed.game;
        app.viewPly = parsed.game.moves.length;
        app.selectedSq = null;
        app.legalForSelected = [];
        if ($("dpgn-textarea")) $("dpgn-textarea").value = exportDPGN(app.record);
        renderAll();
        setFeedback(`Imported D-PGN successfully (${parsed.plies} plies).`, "ok");
      });
    }
    if ($("btn-copy-pgn")) {
      $("btn-copy-pgn").addEventListener("click", () => {
        const val = exportDPGN(app.record);
        if ($("dpgn-textarea")) $("dpgn-textarea").value = val;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(val).then(() => setFeedback("Copied D-PGN to clipboard.", "ok")).catch(() => setFeedback("D-PGN ready — select and copy manually.", "info"));
        } else {
          $("dpgn-textarea")?.select();
          setFeedback("D-PGN selected — press Ctrl+C to copy.", "info");
        }
      });
    }
    if ($("btn-download-pgn")) {
      $("btn-download-pgn").addEventListener("click", () => {
        const val = exportDPGN(app.record);
        const blob = new Blob([val], { type: "application/x-chess-pgn;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "diagonal-chess-game.pgn";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setFeedback("Downloaded diagonal-chess-game.pgn.", "ok");
      });
    }

    renderAll();
  }

  document.addEventListener("DOMContentLoaded", initPlayStudio);
})(typeof window !== "undefined" ? window : globalThis);
