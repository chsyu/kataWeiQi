import { formatGtpMove } from '../lib/gtp';
import type { AnalysisResult, BoardState, CandidateMove, GameNode, GameSettings, Move, Player } from '../types';
import { applyCapturesInPlace, applySelfCaptureInPlace, boardsEqual, getLiberties, isValidMove } from './gameLogic';
import type { KoRule } from './goRules';
import { koReferenceBoard } from './positionHistory';
import { lineViolatesSuperko } from './treeSuperko';

/**
 * ========================================================================
 * 【不變式】停留探針 ∩ 候選著手 PV 必須並存——禁止修一邊拆另一邊
 * ========================================================================
 *
 * 真正會讓「兩邊一起死」的根因（2026-12，勿再誤判成圖層）：
 * - requestHoverProbe 走引擎 analysisGroup:'background'
 * - analyzeAbort：任何新的 interactive 會 interactiveToken++，所有 background 的
 *   shouldAbort() 變 true → 探針被取消 → hoverProbe=null
 * - 持續加深／ifIdle runAnalysis 若在探針 running 時立刻重開 interactive，
 *   等於反殺剛讓路的探針；冷門 2 秒探測與候選短 PV 補算一起掛掉
 * - 因此：hoverProbe.status==='running' 時必須暫停 continuous／拒絕 ifIdle 分析
 *   （見 shouldDeferIdleAnalysisForHoverProbe）
 *
 * 歷史迴圈（勿重蹈）：
 * - 把選點 hints 提到 PV 之上 → 候選色圈在，但「後續變化圖」被蓋住
 * - 為了讓探針分數醒目而讓探針搶走 activeHoverMove → 候選 hover 的 PV 消失
 * - 為了候選 PV 穩定而停掉／重設探針 timer → 冷門點 2 秒探針又死掉
 * - 只做 queue preempt、卻不暫停 continuous → interactiveToken 反殺 background 探針
 *
 * 正確分工（改附近程式前必讀）：
 *
 * 1) Layout `activeHoverMove` 優先權（不可對調）：
 *    候選列表 hover > 棋盤選點 hover > 停留探針
 *    同座標才用 `preferRicherCandidatePv` 把探針補到的長 PV 合併進候選
 *
 * 2) GoBoard dwell 啟動條件：
 *    只有「不在選點／熱力圖 map 內」的合法空點，停留 HOVER_PROBE_DWELL_MS 才探測
 *    游標在選點上時禁止啟動探針；不同座標的舊探針要清掉，避免搶 PV
 *
 * 3) Canvas z-index（GoBoard，數字勿對調來「修」另一邊）：
 *    - PV overlay = 20：變化圖編號必須壓過選點色圈，否則後續走法看起來「消失」
 *    - 選點 hints = 16：色圈仍在，未被 PV 石頭蓋到的候選仍看得到
 *    - Ghost 探針分數：僅 `activeHoverProbe` 時升到 22，讓單一點分數可讀
 *    ※ 禁止把 hints 提到 21 去「拯救色圈」——那是 e5e1794→7f8e0e5 已證實會藏 PV
 *
 * 4) 分析佇列／持續分析：
 *    - 進行中的 hover-probe 不可被 continuous interactive preempt 取消
 *    - 新的 hover-probe 可讓 interactive 讓路（否則短 PV 補算永遠卡在「只顯示 1」）
 *    - 探針 running 期間 continuous／ifIdle 不得重開 interactive（interactiveToken 根因）
 *    - ifIdle 的 interactive 在真正呼叫 analyze() 前必須再檢查一次 defer
 *      （否則 defer 通過後、探針才變 running 的 race 仍會 token++ 殺探針）
 *
 * 5) 兩段式延遲（UX）：
 *    - quick：停滿 dwell 後低 visits 先出勝負＋粗 PV（體感約 2 秒+亞秒級）
 *    - enrich：quick 仍短且探針仍佔同點時自動加深；畫面上保留 quick 結果勿清空
 *    - 禁止改回「單段高 visits 等 4 秒+ 才第一次顯示」
 *
 * 相關檔：Layout.tsx（合併優先權）、GoBoard.tsx（dwell／z-index）、
 * analysisQueue.ts（preempt 保護）、gameStore（continuous／runAnalysis 守衛）、
 * engine/katago/analyzeAbort.ts（background 對 interactive 讓路語意）。
 * ========================================================================
 */

/** 桌機棋盤空點停留多久後才觸發勝負／PV 探測。 */
export const HOVER_PROBE_DWELL_MS = 2000;

/** 探針被取消後，游標仍在原點時的短重試間隔（避免再等完整 dwell）。 */
export const HOVER_PROBE_RETRY_MS = 350;

/**
 * 兩段式探針（UX：停約 2 秒就要先看到東西，持續 hover 再補長）：
 * - quick：低 visits／短時限，先出勝負值＋粗略後續
 * - enrich：同點仍在游標下時加深，補足較長 PV
 */
export const HOVER_PROBE_QUICK_VISITS = 40;
export const HOVER_PROBE_QUICK_MAX_TIME_MS = 800;
export const HOVER_PROBE_QUICK_PV_LEN = 5;

export const HOVER_PROBE_ENRICH_VISITS = 120;
export const HOVER_PROBE_ENRICH_MAX_TIME_MS = 2800;
export const HOVER_PROBE_ENRICH_PV_LEN = 10;

/**
 * 少於此長度視為仍需 enrich。
 * 門檻太低（例如 2）會停在兩手；quick 可先低於此門檻顯示，再背景補長。
 */
export const HOVER_PROBE_MIN_USEFUL_PV = 6;

/** @deprecated 相容舊名：等同 enrich visits */
export const HOVER_PROBE_VISITS = HOVER_PROBE_ENRICH_VISITS;
/** @deprecated 相容舊名：等同 enrich 時限 */
export const HOVER_PROBE_MAX_TIME_MS = HOVER_PROBE_ENRICH_MAX_TIME_MS;
/** @deprecated 相容舊名：等同 enrich PV 長度 */
export const HOVER_PROBE_MIN_ANALYSIS_PV_LEN = HOVER_PROBE_ENRICH_PV_LEN;

export type HoverProbeStatus = 'running' | 'ready' | 'error';

/**
 * 探針正在離樹搜索時，ifIdle／持續加深不可再開 interactive。
 * 否則 worker interactiveToken++ 會 abort 所有 background（含本探針）。
 */
export function shouldDeferIdleAnalysisForHoverProbe(
  probe: Pick<HoverProbeState, 'status'> | null | undefined
): boolean {
  return probe?.status === 'running';
}

/** 根節點候選常因淺搜只有 1 手 PV；這種資料不夠畫變化圖。 */
export function candidatePvNeedsExpansion(move: Pick<CandidateMove, 'pv'> | null | undefined): boolean {
  return (move?.pv?.length ?? 0) < HOVER_PROBE_MIN_USEFUL_PV;
}

/**
 * 同一座標時採用較長的 PV（候選列表短 PV + 探針補算長 PV）。
 */
export function preferRicherCandidatePv(
  preferred: CandidateMove | null,
  enrich: CandidateMove | null
): CandidateMove | null {
  if (!preferred) return enrich;
  if (!enrich) return preferred;
  if (preferred.x !== enrich.x || preferred.y !== enrich.y) return preferred;
  const preferredLen = preferred.pv?.length ?? 0;
  const enrichLen = enrich.pv?.length ?? 0;
  if (enrichLen <= preferredLen) return preferred;
  return {
    ...preferred,
    pv: enrich.pv,
    pvVisits: enrich.pvVisits ?? preferred.pvVisits,
    pvEdgeVisits: enrich.pvEdgeVisits ?? preferred.pvEdgeVisits,
  };
}

/** 探針階段：quick 先出結果，enrich 持續 hover 時加深。 */
export type HoverProbePhase = 'quick' | 'enrich';

/**
 * 滑鼠停留探測的短暫狀態。不掛在棋譜樹上：描述的是「若下在此」的假設局面。
 */
export type HoverProbeState = {
  nodeId: string;
  x: number;
  y: number;
  status: HoverProbeStatus;
  move: CandidateMove | null;
  error?: string;
  /** 預設 quick；enrich 表示正在／已經加深補長。 */
  phase?: HoverProbePhase;
};

/** 不掛樹的落子模擬結果，供引擎分析假設局面。 */
export type SimulatedHoverProbePosition = {
  board: BoardState;
  /** 落子後輪到的一方（對手）。 */
  currentPlayer: Player;
  moveHistory: Move[];
  /** 探測手前的盤面（= 目前盤面）。 */
  previousBoard: BoardState;
  previousPreviousBoard: BoardState | undefined;
};

/**
 * 在不修改 GameNode 樹的前提下模擬一手。非法著手回傳 null。
 */
export function simulateHoverProbeMove(args: {
  node: GameNode;
  board: BoardState;
  currentPlayer: Player;
  moveHistory: Move[];
  x: number;
  y: number;
  suicideLegal: boolean;
  koRule: KoRule;
}): SimulatedHoverProbePosition | null {
  const { node, board, currentPlayer, moveHistory, x, y, suicideLegal, koRule } = args;
  const koBoard = koReferenceBoard(node);
  if (!isValidMove(board, x, y, currentPlayer, koBoard, { multiStoneSuicideLegal: suicideLegal })) {
    return null;
  }

  const tentativeBoard = board.map((row) => [...row]);
  tentativeBoard[y]![x] = currentPlayer;
  const captured = applyCapturesInPlace(tentativeBoard, x, y, currentPlayer);
  let selfCaptured = 0;
  if (captured.length === 0) {
    const { liberties, group } = getLiberties(tentativeBoard, x, y);
    if (liberties === 0) {
      if (!suicideLegal || group.length <= 1) return null;
      selfCaptured = applySelfCaptureInPlace(tentativeBoard, x, y).length;
    }
  }
  if (koBoard && boardsEqual(tentativeBoard, koBoard)) return null;

  const nextPlayer: Player = currentPlayer === 'black' ? 'white' : 'black';
  if (lineViolatesSuperko(node, tentativeBoard, nextPlayer, koRule)) return null;

  void selfCaptured;
  const move: Move = { x, y, player: currentPlayer };
  return {
    board: tentativeBoard,
    currentPlayer: nextPlayer,
    moveHistory: [...moveHistory, move],
    previousBoard: board,
    previousPreviousBoard: koBoard,
  };
}

/** 從既有根節點候選清單取出同座標著手（快路徑）。 */
export function findHoverProbeCandidate(
  moves: readonly CandidateMove[] | null | undefined,
  x: number,
  y: number
): CandidateMove | null {
  if (!moves) return null;
  return moves.find((m) => m.x === x && m.y === y) ?? null;
}

/**
 * 以「落子後局面」的分析結果合成一筆 CandidateMove，供棋盤顯示分數與 PV。
 * PV 以本手 GTP 起頭，接上對手最佳應手變化。
 */
export function synthesizeHoverProbeMove(args: {
  x: number;
  y: number;
  boardSize: number;
  sideToMove: Player;
  afterMove: Pick<AnalysisResult, 'rootWinRate' | 'rootScoreLead' | 'rootVisits' | 'moves'>;
  rootBefore?: Pick<AnalysisResult, 'rootWinRate' | 'rootScoreLead'> | null;
}): CandidateMove {
  const { x, y, boardSize, sideToMove, afterMove, rootBefore } = args;
  const ourGtp = formatGtpMove(x, y, boardSize);
  const best = afterMove.moves.find((m) => m.order === 0) ?? afterMove.moves[0] ?? null;
  const followPv =
    best?.pv && best.pv.length > 0
      ? best.pv
      : best && best.x >= 0 && best.y >= 0
        ? [formatGtpMove(best.x, best.y, boardSize)]
        : best
          ? ['pass']
          : [];

  const scoreLead = afterMove.rootScoreLead;
  const winRate = afterMove.rootWinRate;
  const sign = sideToMove === 'black' ? 1 : -1;
  let pointsLost = 0;
  if (rootBefore && Number.isFinite(rootBefore.rootScoreLead)) {
    pointsLost = Math.max(0, sign * (rootBefore.rootScoreLead - scoreLead));
  }
  let winRateLost: number | undefined;
  if (rootBefore && Number.isFinite(rootBefore.rootWinRate)) {
    winRateLost = Math.max(0, sign * (rootBefore.rootWinRate - winRate));
  }

  return {
    x,
    y,
    winRate,
    winRateLost,
    scoreLead,
    visits: afterMove.rootVisits ?? best?.visits ?? 0,
    pointsLost,
    order: 0,
    prior: best?.prior,
    pv: [ourGtp, ...followPv],
  };
}

function formatVisits(n: number): string {
  if (n < 1000) return String(n);
  if (n < 100_000) return `${(n / 1000).toFixed(1)}k`;
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
  return `${Math.round(n / 1_000_000)}M`;
}

function formatLoss(x: number, extraPrecision: boolean): string {
  if (extraPrecision) {
    if (Math.abs(x) < 0.005) return '0.0';
    if (0 < x && x <= 0.995) return `+${x.toFixed(2).slice(1)}`;
    if (-0.995 <= x && x < 0) return `-${x.toFixed(2).slice(2)}`;
  }
  const v = x.toFixed(1);
  return x >= 0 ? `+${v}` : v;
}

function formatScore(x: number): string {
  return x.toFixed(1);
}

function formatWinrate(x: number): string {
  return (x * 100).toFixed(1);
}

function formatDeltaWinrate(x: number): string {
  const pct = x * 100;
  const sign = pct >= 0 ? '+' : '-';
  return `${sign}${Math.abs(pct).toFixed(1)}%`;
}

/** 預覽子上的勝負標籤，格式對齊選點提示的主指標。 */
export function formatHoverProbeLabel(args: {
  move: CandidateMove;
  metric: GameSettings['trainerTopMovesShow'];
  currentPlayer: Player;
  rootWinRate?: number;
  extraPrecision?: boolean;
}): string {
  const { move, metric, currentPlayer, rootWinRate, extraPrecision = false } = args;
  const sign = currentPlayer === 'black' ? 1 : -1;
  switch (metric) {
    case 'top_move_delta_score':
      return formatLoss(-move.pointsLost, extraPrecision);
    case 'top_move_score':
      return formatScore(sign * move.scoreLead);
    case 'top_move_winrate': {
      const playerWinRate = currentPlayer === 'black' ? move.winRate : 1 - move.winRate;
      return formatWinrate(playerWinRate);
    }
    case 'top_move_delta_winrate': {
      const winRateLost =
        move.winRateLost ??
        (typeof rootWinRate === 'number' ? sign * (rootWinRate - move.winRate) : 0);
      return formatDeltaWinrate(-winRateLost);
    }
    case 'top_move_visits':
      return formatVisits(move.visits);
    case 'top_move_nothing':
      return '';
    default:
      return formatScore(sign * move.scoreLead);
  }
}
