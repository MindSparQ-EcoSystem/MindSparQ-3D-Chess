import { useEffect, useRef, useState } from 'react';
import { initWizardChess } from './wizardChessEngine.js';
import { AI_DIFFICULTIES, PIECE_GLYPHS } from './chessAIAndNotation.js';

interface MoveLedgerEntry {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  pieceType: string;
  from: string;
  to: string;
  notation: string;
  capturedType: string | null;
  capturedColor: 'w' | 'b' | null;
  isCheck: boolean;
  isCheckmate: boolean;
  promotedTo: string | null;
}

interface CapturedPieceEntry {
  ply: number;
  moveNumber: number;
  capturedType: string;
  capturedColor: 'w' | 'b';
  capturedBy: 'w' | 'b';
  byPieceType: string;
  square: string;
}

interface WizardChessAPI {
  toggleUI?: (force?: boolean) => void;
  toggleLightingPreset?: () => string;
  setLightingPreset?: (mode: 'midnight' | 'crimson') => string;
  setAIDifficulty?: (level: 'acolyte' | 'knight' | 'inquisitor') => string;
  toggleAudioMute?: () => boolean;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const PIECE_LABELS: Record<string, string> = {
  king: 'King',
  queen: 'Queen',
  rook: 'Elephant (Rook)',
  bishop: 'Camel (Bishop)',
  knight: 'Horse (Knight)',
  pawn: 'Pawn'
};

export default function App() {
  const initializedRef = useRef(false);
  const ledgerScrollRef = useRef<HTMLDivElement | null>(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [lightingMode, setLightingMode] = useState<'midnight' | 'crimson'>('midnight');
  const [aiDifficulty, setAiDifficulty] = useState<'acolyte' | 'knight' | 'inquisitor'>('knight');
  const [audioMuted, setAudioMuted] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth > 900 : true
  );
  const [moveLedger, setMoveLedger] = useState<MoveLedgerEntry[]>([]);
  const [capturedLog, setCapturedLog] = useState<CapturedPieceEntry[]>([]);
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledStandalone, setIsInstalledStandalone] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia?.('(display-mode: standalone)').matches || false
      : false
  );
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    initWizardChess();
  }, []);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsInstalledStandalone(true);
      setInstallGuideOpen(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    const handleEngineState = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail) return;
      if (detail.lightingMode === 'midnight' || detail.lightingMode === 'crimson') {
        setLightingMode(detail.lightingMode);
      }
      if (
        detail.aiDifficulty === 'acolyte' ||
        detail.aiDifficulty === 'knight' ||
        detail.aiDifficulty === 'inquisitor'
      ) {
        setAiDifficulty(detail.aiDifficulty);
      }
      if (typeof detail.audioMuted === 'boolean') {
        setAudioMuted(detail.audioMuted);
      }
      if (Array.isArray(detail.moveLedger)) {
        setMoveLedger(detail.moveLedger);
      }
      if (Array.isArray(detail.capturedPiecesLog)) {
        setCapturedLog(detail.capturedPiecesLog);
      }
    };
    window.addEventListener('wizard-chess:state', handleEngineState);
    return () => window.removeEventListener('wizard-chess:state', handleEngineState);
  }, []);

  useEffect(() => {
    if (ledgerScrollRef.current) {
      ledgerScrollRef.current.scrollTop = ledgerScrollRef.current.scrollHeight;
    }
  }, [moveLedger.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileSheetOpen(false);
        setInstallGuideOpen(false);
      }
    };
    const handleResize = () => {
      if (window.innerWidth > 768) {
        setMobileSheetOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const getApi = (): WizardChessAPI | undefined =>
    (window as unknown as { wizardChess?: WizardChessAPI }).wizardChess;

  const handleRestoreUI = () => {
    const api = getApi();
    if (api?.toggleUI) {
      api.toggleUI(false);
    } else {
      document.body.classList.remove('cinematic-ui-hidden');
      const btnHide = document.getElementById('btn-hide-ui');
      if (btnHide) btnHide.textContent = 'Hide UI [H]';
    }
  };

  const handleToggleLighting = () => {
    const next = getApi()?.toggleLightingPreset?.();
    if (next === 'midnight' || next === 'crimson') {
      setLightingMode(next);
    }
  };

  const handleToggleAudio = () => {
    const muted = getApi()?.toggleAudioMute?.();
    if (typeof muted === 'boolean') {
      setAudioMuted(muted);
    }
  };

  const handleDifficultyChange = (level: 'acolyte' | 'knight' | 'inquisitor') => {
    setAiDifficulty(level);
    getApi()?.setAIDifficulty?.(level);
  };

  const handleInstallClick = async () => {
    setMobileSheetOpen(false);
    if (deferredInstallPrompt) {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredInstallPrompt(null);
      }
    } else {
      setLinkCopied(false);
      setInstallGuideOpen(true);
    }
  };

  const handleCopyInstallUrl = () => {
    const url = window.location.href;
    navigator.clipboard?.writeText(url).then(() => {
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
    }).catch(() => {});
  };

  const getGlyph = (color: 'w' | 'b', pieceType: string) =>
    PIECE_GLYPHS[color]?.[pieceType as keyof typeof PIECE_GLYPHS.w] || '♟';

  return (
    <>
      <div id="loading-overlay">
        <div className="loader-title">Wizard Chess</div>
        <div className="loader-bar-wrap">
          <div className="loader-bar" id="loader-bar"></div>
        </div>
        <div id="loader-text">Summoning Sanctum Architecture &amp; Sculpted Pieces...</div>
      </div>

      <div id="canvas-container"></div>

      <button
        type="button"
        className="hud-btn mobile-only-restore-ui"
        id="btn-mobile-show-ui"
        onClick={handleRestoreUI}
        title="Show HUD Controls"
      >
        Show UI
      </button>

      <div id="hud-top">
        <div className="hud-group" id="hud-left">
          <div className="brand-pill">
            <span className="brand-title">Wizard Chess</span>
          </div>
          <div className="status-pill" id="status-pill">
            <span className="turn-dot" id="turn-dot"></span>
            <span id="turn-text">White to Move</span>
            <span className="mode-badge" id="mode-badge">Playing as White</span>
          </div>
        </div>

        <button
          type="button"
          className={`hud-btn mobile-controls-trigger ${mobileSheetOpen ? 'active' : ''}`}
          id="btn-mobile-controls"
          aria-expanded={mobileSheetOpen}
          aria-controls="hud-right"
          onClick={() => setMobileSheetOpen((prev) => !prev)}
        >
          {mobileSheetOpen ? 'Close' : 'Controls'}
        </button>

        <div
          className={`mobile-sheet-backdrop ${mobileSheetOpen ? 'open' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            setMobileSheetOpen(false);
          }}
          aria-hidden="true"
        ></div>

        <div
          className={`hud-group ${mobileSheetOpen ? 'mobile-sheet-open' : ''}`}
          id="hud-right"
        >
          <div
            className="mobile-sheet-handle-wrap"
            onClick={(e) => {
              e.stopPropagation();
              setMobileSheetOpen(false);
            }}
            aria-hidden="true"
          >
            <div className="mobile-sheet-handle"></div>
          </div>

          <div className="mobile-sheet-header">
            <span className="mobile-sheet-title">Controls</span>
            <button
              type="button"
              className="mobile-sheet-close"
              id="btn-mobile-sheet-close"
              onClick={(e) => {
                e.stopPropagation();
                setMobileSheetOpen(false);
              }}
              aria-label="Close Controls"
            >
              Close ✕
            </button>
          </div>

          <div className="mobile-sheet-section-label">Game Actions &amp; AI Rank</div>

          <label className="hud-select-wrap" htmlFor="ai-difficulty-select" title="Select AI opponent difficulty">
            <span className="hud-select-label">AI</span>
            <select
              id="ai-difficulty-select"
              className="hud-select"
              value={aiDifficulty}
              onChange={(e) =>
                handleDifficultyChange(e.target.value as 'acolyte' | 'knight' | 'inquisitor')
              }
              aria-label="AI Difficulty Level"
            >
              <option value="acolyte">{AI_DIFFICULTIES.acolyte.label}</option>
              <option value="knight">{AI_DIFFICULTIES.knight.label}</option>
              <option value="inquisitor">{AI_DIFFICULTIES.inquisitor.label}</option>
            </select>
          </label>

          <button
            className="hud-btn"
            id="btn-side-toggle"
            title="Switch between Playing as White and Playing as Black"
            onClick={() => setMobileSheetOpen(false)}
          >
            Play as Black
          </button>
          <button
            className="hud-btn"
            id="btn-ai-move"
            title="Let the AI make the next move immediately"
            onClick={() => setMobileSheetOpen(false)}
          >
            AI Move
          </button>
          <button
            className="hud-btn"
            id="btn-reset"
            title="Start a fresh game on the altar"
            onClick={() => setMobileSheetOpen(false)}
          >
            New Game
          </button>

          <div className="hud-divider" aria-hidden="true"></div>
          <div className="mobile-sheet-section-label">
            <span>Atmosphere &amp; Sanctum</span>
            <span className="mobile-sheet-section-sub">Lighting, Audio &amp; Ledger</span>
          </div>

          <button
            type="button"
            className={`hud-btn lighting-btn ${lightingMode === 'crimson' ? 'crimson-active' : 'midnight-active'}`}
            id="btn-lighting-toggle"
            title="Toggle Time-of-Day Stained Glass Lighting (Shortcut: L)"
            onClick={handleToggleLighting}
          >
            {lightingMode === 'crimson' ? '☀ Crimson Sunset' : '☾ Midnight'}
          </button>

          <button
            type="button"
            className={`hud-btn ${audioMuted ? '' : 'active'}`}
            id="btn-audio-toggle"
            title="Toggle Cathedral Ambient Audio & Stone Shatter SFX (Shortcut: M)"
            onClick={handleToggleAudio}
          >
            {audioMuted ? '🔇 Muted' : '🔊 Audio'}
          </button>

          <button
            type="button"
            className={`hud-btn ${historyOpen ? 'active' : ''}`}
            id="btn-history-toggle"
            title="Show or hide the Sanctum Move History Ledger"
            onClick={() => {
              setHistoryOpen((prev) => !prev);
              setMobileSheetOpen(false);
            }}
          >
            📜 Ledger{moveLedger.length > 0 ? ` (${moveLedger.length})` : ''}
          </button>

          <div className="hud-divider" aria-hidden="true"></div>
          <div className="mobile-sheet-section-label">
            <span>Camera Views</span>
            <span className="mobile-sheet-section-sub">Tap active view to flip</span>
          </div>

          <button
            className="hud-btn active"
            id="btn-cam-player"
            title="Player Camera (Click again to flip White / Black view)"
          >
            Player Cam
          </button>
          <button
            className="hud-btn"
            id="btn-cam-top"
            title="Overhead Board View (Click again to flip White / Black orientation)"
          >
            Overhead
          </button>
          <button
            className="hud-btn"
            id="btn-cam-side"
            title="Side Profile View (Click again to switch East / West side)"
          >
            Side
          </button>
          <button
            className="hud-btn"
            id="btn-cam-wide"
            title="Wide Cathedral View (Click again to switch North Rose / South Narthex)"
          >
            Cathedral
          </button>

          <div className="hud-divider" aria-hidden="true"></div>
          <div className="mobile-sheet-section-label">Display &amp; App</div>

          {!isInstalledStandalone && (
            <button
              type="button"
              className="hud-btn primary"
              id="btn-install-app"
              title="Install Wizard Chess 3D on Android"
              onClick={handleInstallClick}
            >
              ⬇ Install App
            </button>
          )}

          <button
            className="hud-btn"
            id="btn-hide-ui"
            title="Toggle HUD visibility (Shortcut: H)"
            onClick={() => setMobileSheetOpen(false)}
          >
            Hide UI [H]
          </button>

          <div className="mobile-sheet-hint">
            <strong>Touch:</strong> Tap Piece to Move &nbsp;•&nbsp; 1-Finger Drag: Orbit &nbsp;•&nbsp; 2-Finger Drag: Pan &nbsp;•&nbsp; Pinch: Zoom
          </div>
        </div>
      </div>

      {/* Floating Sanctum Move History & Chronological Captured Pieces Panel */}
      <aside
        id="move-history-panel"
        className={`sanctum-ledger ${historyOpen ? 'open' : 'collapsed'}`}
        aria-label="Sanctum Move History and Captured Pieces"
      >
        <div className="ledger-header">
          <div className="ledger-title-group">
            <span className="ledger-ornament">✦</span>
            <span className="ledger-title">Sanctum Ledger</span>
            <span className="ledger-count">{moveLedger.length}</span>
          </div>
          <button
            type="button"
            className="ledger-close-btn"
            onClick={() => setHistoryOpen(false)}
            aria-label="Collapse Sanctum Ledger"
            title="Collapse Move History"
          >
            ✕
          </button>
        </div>

        <div className="ledger-moves-list" ref={ledgerScrollRef}>
          {moveLedger.length === 0 ? (
            <div className="ledger-empty">
              Awaiting opening move on the Obsidian Altar...
            </div>
          ) : (
            moveLedger.map((entry) => (
              <div
                key={entry.ply}
                className={`ledger-row ${entry.color === 'w' ? 'white-move' : 'black-move'} ${
                  entry.capturedType ? 'capture-move' : ''
                } ${entry.isCheckmate ? 'mate-move' : entry.isCheck ? 'check-move' : ''}`}
              >
                <span className="ledger-ply">
                  {entry.color === 'w' ? `${entry.moveNumber}.` : `${entry.moveNumber}…`}
                </span>
                <span className={`ledger-side-dot ${entry.color === 'b' ? 'black' : 'white'}`} />
                <span
                  className="ledger-piece-glyph"
                  title={PIECE_LABELS[entry.pieceType] || entry.pieceType}
                >
                  {getGlyph(entry.color, entry.pieceType)}
                </span>
                <span className="ledger-san">{entry.notation}</span>
                {entry.capturedType && entry.capturedColor && (
                  <span
                    className="ledger-capture-tag"
                    title={`Shattered ${entry.capturedColor === 'w' ? 'White' : 'Black'} ${
                      PIECE_LABELS[entry.capturedType] || entry.capturedType
                    }`}
                  >
                    ⚔ {getGlyph(entry.capturedColor, entry.capturedType)}
                  </span>
                )}
              </div>
            ))
          )}
        </div>

        <div className="ledger-captured-section">
          <div className="ledger-section-title">
            <span>Fallen Pieces (Chronological)</span>
            <span className="ledger-cap-count">{capturedLog.length}</span>
          </div>
          <div className="ledger-captured-chips">
            {capturedLog.length === 0 ? (
              <span className="ledger-cap-empty">No stone pieces shattered yet</span>
            ) : (
              capturedLog.map((cap, idx) => (
                <span
                  key={`${cap.ply}-${idx}`}
                  className={`fallen-chip ${cap.capturedColor === 'w' ? 'fallen-white' : 'fallen-black'}`}
                  title={`Move ${cap.moveNumber}: ${
                    cap.capturedColor === 'w' ? 'White' : 'Black'
                  } ${PIECE_LABELS[cap.capturedType] || cap.capturedType} shattered on ${cap.square}`}
                >
                  <span className="fallen-order">#{idx + 1}</span>
                  <span className="fallen-glyph">
                    {getGlyph(cap.capturedColor, cap.capturedType)}
                  </span>
                </span>
              ))
            )}
          </div>
        </div>
      </aside>

      <div id="hud-bottom">
        <div className="hint-pill" id="controls-hint">
          <strong>Controls:</strong> Click Piece to Move &nbsp;•&nbsp; Left-Drag: Orbit &nbsp;•&nbsp; Right-Drag: Pan &nbsp;•&nbsp; Scroll: Zoom &nbsp;•&nbsp; L: Lighting &nbsp;•&nbsp; M: Audio &nbsp;•&nbsp; H: Hide UI
        </div>
        <div className="captured-pill" id="captured-tray"></div>
      </div>

      {installGuideOpen && (
        <div
          className="install-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-modal-title"
          onClick={() => setInstallGuideOpen(false)}
        >
          <div className="install-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="install-modal-header">
              <img
                src="/icons/icon-192.png"
                alt="Wizard Chess 3D icon"
                className="install-modal-icon"
              />
              <div>
                <h2 id="install-modal-title" className="install-modal-title">
                  Install on Android
                </h2>
                <p className="install-modal-sub">
                  Full-screen standalone app with offline 3D asset cache
                </p>
              </div>
            </div>
            <ol className="install-modal-steps">
              <li>
                Open this app link in <strong>Google Chrome</strong> on your Android phone.
              </li>
              <li>
                Tap the <strong>⋮ Menu</strong> button in the top-right corner of Chrome.
              </li>
              <li>
                Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) and confirm.
              </li>
            </ol>
            <div className="install-modal-actions">
              <button
                type="button"
                className="checkmate-btn"
                id="btn-copy-install-link"
                onClick={handleCopyInstallUrl}
              >
                {linkCopied ? 'Link Copied ✓' : 'Copy App Link'}
              </button>
              <button
                type="button"
                className="checkmate-btn secondary"
                onClick={() => setInstallGuideOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <div id="checkmate-overlay" role="status" aria-live="polite">
        <div className="checkmate-banner">
          <div className="checkmate-ornament">✦ &nbsp; Sanctum Judgment &nbsp; ✦</div>
          <div className="checkmate-crown" id="checkmate-crown">♔</div>
          <div className="checkmate-title" id="checkmate-title">Checkmate</div>
          <div className="checkmate-rule"></div>
          <div className="checkmate-subtitle" id="checkmate-subtitle">
            White Triumphs • The Black King Has Fallen
          </div>
          <div className="checkmate-actions">
            <button className="checkmate-btn" id="btn-checkmate-replay">
              Replay King Fall
            </button>
            <button className="checkmate-btn" id="btn-checkmate-newgame">
              New Game
            </button>
            <button className="checkmate-btn secondary" id="btn-checkmate-dismiss">
              Dismiss
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
