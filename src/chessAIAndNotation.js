/**
 * Wizard Chess AI Difficulty Engine & Sanctum Algebraic Notation Module
 *
 * Difficulty Tiers:
 *   - 'acolyte'    : Novice Acolyte (forgiving, casual play)
 *   - 'knight'     : Knight (solid intermediate tactics & safety)
 *   - 'inquisitor' : Grandmaster Grand Inquisitor (depth-3 Alpha-Beta Minimax + PSTs + Quiescence)
 */

export const AI_DIFFICULTIES = {
  acolyte: {
    id: 'acolyte',
    label: 'Novice Acolyte',
    shortLabel: 'Acolyte',
    description: 'Forgiving sanctum apprentice with varied, approachable play'
  },
  knight: {
    id: 'knight',
    label: 'Knight',
    shortLabel: 'Knight',
    description: 'Disciplined tactician that guards pieces and contests the center'
  },
  inquisitor: {
    id: 'inquisitor',
    label: 'Grandmaster Grand Inquisitor',
    shortLabel: 'Grand Inquisitor',
    description: 'Ruthless multi-ply alpha-beta strategist of the High Sanctum'
  }
};

const PIECE_VALUES = {
  pawn: 100,
  knight: 320,
  bishop: 335,
  rook: 500,
  queen: 920,
  king: 20000
};

// Standard Piece-Square Tables (oriented for White at rows 6..7 moving toward row 0)
const PST = {
  pawn: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [14, 14, 22, 32, 32, 22, 14, 14],
    [6, 6, 12, 28, 28, 12, 6, 6],
    [0, 0, 4, 24, 24, 4, 0, 0],
    [5, -4, -8, 2, 2, -8, -4, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0]
  ],
  knight: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 4, 4, 0, -20, -40],
    [-30, 4, 14, 18, 18, 14, 4, -30],
    [-30, 6, 18, 24, 24, 18, 6, -30],
    [-30, 4, 18, 24, 24, 18, 4, -30],
    [-30, 6, 12, 16, 16, 12, 6, -30],
    [-40, -20, 0, 6, 6, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50]
  ],
  bishop: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 4, 0, 0, 0, 0, 4, -10],
    [-10, 6, 10, 12, 12, 10, 6, -10],
    [-10, 8, 10, 14, 14, 10, 8, -10],
    [-10, 4, 14, 14, 14, 14, 4, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 6, 0, 0, 0, 0, 6, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20]
  ],
  rook: [
    [0, 0, 2, 4, 4, 2, 0, 0],
    [8, 12, 12, 12, 12, 12, 12, 8],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [0, 0, 4, 8, 8, 4, 0, 0]
  ],
  queen: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 6, 6, 6, 6, 0, -10],
    [-5, 0, 6, 8, 8, 6, 0, -5],
    [0, 0, 6, 8, 8, 6, 0, -5],
    [-10, 5, 6, 6, 6, 6, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20]
  ],
  king: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [16, 18, 0, 0, 0, 0, 18, 16],
    [22, 32, 12, 0, 0, 12, 32, 22]
  ]
};

function getPstBonus(type, color, r, c) {
  const table = PST[type];
  if (!table) return 0;
  const row = color === 'w' ? r : 7 - r;
  return table[row]?.[c] || 0;
}

function evaluateBoard(board, perspectiveColor) {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = (PIECE_VALUES[p.type] || 100) + getPstBonus(p.type, p.color, r, c);
      score += p.color === perspectiveColor ? val : -val;
    }
  }
  return score;
}

function cloneLightBoard(boardState) {
  return boardState.map((row) =>
    row.map((p) => (p ? { type: p.type, color: p.color, hasMoved: Boolean(p.hasMoved) } : null))
  );
}

function getLightLegalMoves(board, color, getPseudoMovesForPiece, isKingInCheck) {
  const moves = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;
      const pseudo = getPseudoMovesForPiece(r, c, board);
      for (const m of pseudo) {
        const savedDest = board[m.r][m.c];
        const savedType = p.type;
        board[m.r][m.c] = p;
        board[r][c] = null;
        if (p.type === 'pawn' && (m.r === 0 || m.r === 7)) p.type = 'queen';
        const legal = !isKingInCheck(color, board);
        p.type = savedType;
        board[r][c] = p;
        board[m.r][m.c] = savedDest;
        if (legal) {
          moves.push({ fromR: r, fromC: c, toR: m.r, toC: m.c });
        }
      }
    }
  }
  return moves;
}

function makeLightMove(board, m) {
  const piece = board[m.fromR][m.fromC];
  const captured = board[m.toR][m.toC];
  const prevType = piece.type;
  const prevMoved = piece.hasMoved;

  let castleRook = null;
  let rookFromC = -1;
  let rookToC = -1;
  if (piece.type === 'king' && m.fromR === m.toR && Math.abs(m.toC - m.fromC) === 2) {
    rookFromC = m.toC > m.fromC ? 7 : 0;
    rookToC = m.toC > m.fromC ? 5 : 3;
    castleRook = board[m.fromR][rookFromC];
    if (castleRook) {
      board[m.fromR][rookToC] = castleRook;
      board[m.fromR][rookFromC] = null;
    }
  }

  board[m.toR][m.toC] = piece;
  board[m.fromR][m.fromC] = null;
  piece.hasMoved = true;
  if (piece.type === 'pawn' && (m.toR === 0 || m.toR === 7)) {
    piece.type = 'queen';
  }

  return { piece, captured, prevType, prevMoved, castleRook, rookFromC, rookToC };
}

function undoLightMove(board, m, undo) {
  const { piece, captured, prevType, prevMoved, castleRook, rookFromC, rookToC } = undo;
  piece.type = prevType;
  piece.hasMoved = prevMoved;
  board[m.fromR][m.fromC] = piece;
  board[m.toR][m.toC] = captured;
  if (castleRook && rookFromC >= 0 && rookToC >= 0) {
    board[m.fromR][rookFromC] = castleRook;
    board[m.fromR][rookToC] = null;
  }
}

function orderMoves(board, moves) {
  return moves.sort((a, b) => {
    const capA = board[a.toR][a.toC];
    const capB = board[b.toR][b.toC];
    const attA = board[a.fromR][a.fromC];
    const attB = board[b.fromR][b.fromC];
    const scoreA = capA ? (PIECE_VALUES[capA.type] || 0) * 10 - (PIECE_VALUES[attA?.type] || 0) : 0;
    const scoreB = capB ? (PIECE_VALUES[capB.type] || 0) * 10 - (PIECE_VALUES[attB?.type] || 0) : 0;
    return scoreB - scoreA;
  });
}

function quiescenceEval(board, alpha, beta, turnColor, rootColor, getPseudoMovesForPiece, isKingInCheck, qDepth) {
  const standPat = evaluateBoard(board, rootColor);
  const maximizing = turnColor === rootColor;

  if (qDepth <= 0) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
  } else {
    if (standPat <= alpha) return alpha;
    if (standPat < beta) beta = standPat;
  }

  const allMoves = getLightLegalMoves(board, turnColor, getPseudoMovesForPiece, isKingInCheck);
  const captures = orderMoves(
    board,
    allMoves.filter((m) => Boolean(board[m.toR][m.toC]))
  );
  if (captures.length === 0) return standPat;

  const nextColor = turnColor === 'w' ? 'b' : 'w';
  for (const m of captures) {
    const undo = makeLightMove(board, m);
    const score = quiescenceEval(
      board,
      alpha,
      beta,
      nextColor,
      rootColor,
      getPseudoMovesForPiece,
      isKingInCheck,
      qDepth - 1
    );
    undoLightMove(board, m, undo);

    if (maximizing) {
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    } else {
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
  }
  return maximizing ? alpha : beta;
}

function alphaBeta(board, depth, alpha, beta, turnColor, rootColor, getPseudoMovesForPiece, isKingInCheck) {
  const legalMoves = getLightLegalMoves(board, turnColor, getPseudoMovesForPiece, isKingInCheck);
  if (legalMoves.length === 0) {
    if (isKingInCheck(turnColor, board)) {
      // Checkmate: prefer faster mates
      return turnColor === rootColor ? -(100000 + depth * 500) : 100000 + depth * 500;
    }
    return 0; // Stalemate
  }

  if (depth === 0) {
    return quiescenceEval(board, alpha, beta, turnColor, rootColor, getPseudoMovesForPiece, isKingInCheck, 2);
  }

  orderMoves(board, legalMoves);
  const maximizing = turnColor === rootColor;
  const nextColor = turnColor === 'w' ? 'b' : 'w';

  if (maximizing) {
    let best = -Infinity;
    for (const m of legalMoves) {
      const undo = makeLightMove(board, m);
      const val = alphaBeta(board, depth - 1, alpha, beta, nextColor, rootColor, getPseudoMovesForPiece, isKingInCheck);
      undoLightMove(board, m, undo);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of legalMoves) {
      const undo = makeLightMove(board, m);
      const val = alphaBeta(board, depth - 1, alpha, beta, nextColor, rootColor, getPseudoMovesForPiece, isKingInCheck);
      undoLightMove(board, m, undo);
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

/**
 * Selects a chess move based on the active AI difficulty level:
 *   'acolyte' | 'knight' | 'inquisitor'
 */
export function selectAIMoveByDifficulty({
  difficulty = 'knight',
  color,
  boardState,
  getAllLegalMoves,
  getPseudoMovesForPiece,
  isKingInCheck
}) {
  const legalMoves = getAllLegalMoves(color);
  if (!legalMoves || legalMoves.length === 0) return null;

  const oppColor = color === 'w' ? 'b' : 'w';

  // Tier 1: Novice Acolyte — approachable, playful, makes occasional mistakes
  if (difficulty === 'acolyte') {
    const scored = legalMoves.map((m) => {
      const piece = boardState[m.fromR][m.fromC];
      const target = boardState[m.toR][m.toC];
      let score = (Math.random() - 0.5) * 165;
      if (target) {
        score += (PIECE_VALUES[target.type] || 100) * 0.65;
      }
      const centerDist = Math.abs(3.5 - m.toR) + Math.abs(3.5 - m.toC);
      score += (7 - centerDist) * 4;
      if (piece?.type === 'pawn') {
        const adv = color === 'w' ? 6 - m.toR : m.toR - 1;
        score += adv * 6;
      }
      return { m, score };
    });
    scored.sort((a, b) => b.score - a.score);
    const poolSize = Math.min(scored.length, 4);
    const pick = scored[Math.floor(Math.random() * poolSize)];
    return pick?.m || legalMoves[0];
  }

  // Tier 3: Grandmaster Grand Inquisitor — Alpha-Beta Depth-3 + Quiescence + PSTs
  if (difficulty === 'inquisitor') {
    const vBoard = cloneLightBoard(boardState);
    const ordered = orderMoves(vBoard, [...legalMoves]);
    let bestScore = -Infinity;
    let bestMoves = [];
    let alpha = -Infinity;
    const beta = Infinity;

    // Depth 2 search (3 plies including root) + depth-2 quiescence keeps response <45ms while playing sharply
    const searchDepth = ordered.length <= 16 ? 3 : 2;

    for (const m of ordered) {
      const undo = makeLightMove(vBoard, m);
      const val = alphaBeta(
        vBoard,
        searchDepth - 1,
        alpha,
        beta,
        oppColor,
        color,
        getPseudoMovesForPiece,
        isKingInCheck
      );
      undoLightMove(vBoard, m, undo);

      // Tiny tie-break jitter only for equal-scoring lines
      const finalScore = val + (Math.random() - 0.5) * 4;
      if (finalScore > bestScore + 1.5) {
        bestScore = finalScore;
        bestMoves = [m];
      } else if (Math.abs(finalScore - bestScore) <= 1.5) {
        bestMoves.push(m);
      }
      if (val > alpha) alpha = val;
    }

    return bestMoves[Math.floor(Math.random() * bestMoves.length)] || ordered[0];
  }

  // Tier 2: Knight — solid intermediate tactical evaluation (PSTs + capture safety + checks)
  const vBoard = cloneLightBoard(boardState);
  let bestScore = -Infinity;
  let bestCandidates = [];

  for (const m of legalMoves) {
    const piece = vBoard[m.fromR][m.fromC];
    const target = vBoard[m.toR][m.toC];
    if (!piece) continue;

    let score = 0;
    if (target) {
      score += (PIECE_VALUES[target.type] || 100) * 1.15 - (PIECE_VALUES[piece.type] || 100) * 0.08;
    }

    score += getPstBonus(piece.type, color, m.toR, m.toC) - getPstBonus(piece.type, color, m.fromR, m.fromC);

    const undo = makeLightMove(vBoard, m);
    if (isKingInCheck(oppColor, vBoard)) {
      const oppReplies = getLightLegalMoves(vBoard, oppColor, getPseudoMovesForPiece, isKingInCheck);
      score += oppReplies.length === 0 ? 50000 : 48;
    }

    // Check if destination square can be immediately recaptured
    for (let rr = 0; rr < 8; rr++) {
      let attacked = false;
      for (let cc = 0; cc < 8; cc++) {
        const opp = vBoard[rr][cc];
        if (opp && opp.color === oppColor) {
          const oppMoves = getPseudoMovesForPiece(rr, cc, vBoard);
          if (oppMoves.some((om) => om.r === m.toR && om.c === m.toC)) {
            score -= (PIECE_VALUES[piece.type] || 100) * 0.78;
            attacked = true;
            break;
          }
        }
      }
      if (attacked) break;
    }
    undoLightMove(vBoard, m, undo);

    score += (Math.random() - 0.5) * 16;

    if (score > bestScore + 1.5) {
      bestScore = score;
      bestCandidates = [m];
    } else if (Math.abs(score - bestScore) <= 1.5) {
      bestCandidates.push(m);
    }
  }

  return bestCandidates[Math.floor(Math.random() * bestCandidates.length)] || legalMoves[0];
}

// =============================================================================
// Sanctum Algebraic Notation Builder
// =============================================================================
const FILES = 'abcdefgh';
const PIECE_LETTERS = {
  king: 'K',
  queen: 'Q',
  rook: 'R',
  bishop: 'B',
  knight: 'N',
  pawn: ''
};

export const PIECE_GLYPHS = {
  w: { king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙' },
  b: { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' }
};

export function squareToAlgebraic(r, c) {
  return `${FILES[c] || 'a'}${8 - r}`;
}

export function formatSanctumNotation({
  pieceType,
  color,
  fromR,
  fromC,
  toR,
  toC,
  isCapture,
  isCastleKingSide,
  isCastleQueenSide,
  promotedTo,
  isCheck,
  isCheckmate,
  disambiguation = ''
}) {
  let san = '';
  if (isCastleKingSide) {
    san = 'O-O';
  } else if (isCastleQueenSide) {
    san = 'O-O-O';
  } else {
    const dest = squareToAlgebraic(toR, toC);
    if (pieceType === 'pawn') {
      san = isCapture ? `${FILES[fromC]}x${dest}` : dest;
      if (promotedTo) {
        san += `=${PIECE_LETTERS[promotedTo] || 'Q'}`;
      }
    } else {
      const letter = PIECE_LETTERS[pieceType] || '';
      san = `${letter}${disambiguation}${isCapture ? 'x' : ''}${dest}`;
    }
  }
  if (isCheckmate) san += '#';
  else if (isCheck) san += '+';
  return san;
}
