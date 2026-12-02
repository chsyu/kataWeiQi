import React from 'react';
import type { BoardSize, GameRules, GameSettings, Player } from '../types';
import { BOARD_SIZES, getMaxHandicap } from '../utils/boardSize';
import {
  clampSetupPositionAdvantage,
  clampSetupPositionMove,
  setupPositionSummary,
} from '../utils/setupPosition';
import { RULES_OPTIONS } from '../utils/goRules';
import { parseKomiInput } from '../utils/komiInput';
import { describeAiStrength, estimateAiRank } from '../utils/aiStrength';
import { useEscapeToClose } from '../hooks/useEscapeToClose';
import { DraftNumberInput } from './DraftNumberInput';
import { BotPersonaPicker } from './BotPersonaPicker';
import { botPersonaAiPatch, type BotPersona } from '../data/botPersonas';
import { useInitialDialogFocus } from '../hooks/useInitialDialogFocus';
import { KATAGO_HUMAN_PROFILES } from '../engine/katago/searchParams';
import { describeHumanProfile } from '../utils/humanProfileLabel';
import {
  KATRAIN_AI_STRENGTH_PRESETS,
  getActiveStrengthPresetId,
  settingsForStrengthPreset,
} from '../utils/playerSetup';
import { useGameStore } from '../store/gameStore';
import { resolveUiLanguage } from '../utils/uiText';
import { localizedRules, localizedRulesOf, tSettingsLabel } from '../utils/settingsLocale';

export type GameInfoValues = {
  blackName: string;
  whiteName: string;
  blackRank: string;
  whiteRank: string;
  event: string;
  date: string;
  place: string;
  gameName: string;
};

export type AiOpponent = 'none' | Player;

export type AiConfigValues = {
  opponent: AiOpponent;
} & Pick<
  GameSettings,
  | 'aiStrategy'
  | 'humanSlProfile'
  | 'aiRankKyu'
  | 'aiScoreLossStrength'
  | 'aiPolicyOpeningMoves'
  | 'aiWeightedPickOverride'
  | 'aiWeightedWeakenFac'
  | 'aiWeightedLowerBound'
  | 'aiPickPickOverride'
  | 'aiPickPickN'
  | 'aiPickPickFrac'
  | 'aiLocalPickOverride'
  | 'aiLocalStddev'
  | 'aiLocalPickN'
  | 'aiLocalPickFrac'
  | 'aiLocalEndgame'
  | 'aiTenukiPickOverride'
  | 'aiTenukiStddev'
  | 'aiTenukiPickN'
  | 'aiTenukiPickFrac'
  | 'aiTenukiEndgame'
  | 'aiInfluencePickOverride'
  | 'aiInfluencePickN'
  | 'aiInfluencePickFrac'
  | 'aiInfluenceThreshold'
  | 'aiInfluenceLineWeight'
  | 'aiInfluenceEndgame'
  | 'aiTerritoryPickOverride'
  | 'aiTerritoryPickN'
  | 'aiTerritoryPickFrac'
  | 'aiTerritoryThreshold'
  | 'aiTerritoryLineWeight'
  | 'aiTerritoryEndgame'
  | 'aiJigoTargetScore'
  | 'aiOwnershipMaxPointsLost'
  | 'aiOwnershipSettledWeight'
  | 'aiOwnershipOpponentFac'
  | 'aiOwnershipMinVisits'
  | 'aiOwnershipAttachPenalty'
  | 'aiOwnershipTenukiPenalty'
>;

export type SetupPositionValues = {
  enabled: boolean;
  untilMove: number;
  targetAdvantage: number;
};

export type TimerConfigValues = {
  mode: 'none' | 'byo-yomi';
  mainTimeMinutes: number;
  byoLengthSeconds: number;
  byoPeriods: number;
};

interface NewGameModalProps {
  onClose: () => void;
  onStart: (opts: {
    komi: number;
    rules: GameRules;
    boardSize: BoardSize;
    handicap: number;
    info: GameInfoValues;
    aiConfig: AiConfigValues;
    timerConfig: TimerConfigValues;
    setupPosition: SetupPositionValues;
    /** Start the game with KaTrain's teaching undo armed. */
    teachMode: boolean;
  }) => void;
  /** Whether teach mode is already on, so the box reflects the live state. */
  teachModeOn: boolean;
  defaultKomi: number;
  defaultRules: GameRules;
  defaultBoardSize: BoardSize;
  defaultHandicap: number;
  defaultInfo: GameInfoValues;
  defaultAiConfig: AiConfigValues;
  defaultTimerConfig: TimerConfigValues;
  defaultSetupPosition: SetupPositionValues;
  /** 測試或外層可選覆寫語系（預設自動讀取 store.settings.appLocale） */
  appLocaleOverride?: GameSettings['appLocale'];
}

const AI_DEFAULT_NAME = 'KataGo';

export const NewGameModal: React.FC<NewGameModalProps> = ({
  onClose,
  onStart,
  defaultKomi,
  defaultRules,
  defaultBoardSize,
  defaultHandicap,
  defaultInfo,
  defaultAiConfig,
  defaultTimerConfig,
  defaultSetupPosition,
  teachModeOn,
  appLocaleOverride,
}) => {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const uiLang = resolveUiLanguage(appLocaleOverride ?? appLocale);
  const isEn = uiLang === 'en';
  const isZh = !isEn;
  useEscapeToClose(onClose);
  const dialogRef = useInitialDialogFocus<HTMLDivElement>();
  // Held as typed: a number state turned a cleared field into 0, which is a
  // legal komi, so the game quietly started at 0 instead of the value the
  // player was about to type.
  const [komiText, setKomiText] = React.useState(() => String(defaultKomi));
  const komi = parseKomiInput(komiText);
  const [rules, setRules] = React.useState<GameRules>(() => defaultRules);
  const [boardSize, setBoardSize] = React.useState<BoardSize>(() => defaultBoardSize);
  const [handicap, setHandicap] = React.useState(() => defaultHandicap);
  const [gameInfo, setGameInfo] = React.useState<GameInfoValues>(() => defaultInfo);
  const [aiConfig, setAiConfig] = React.useState<AiConfigValues>(() => defaultAiConfig);
  const [teachMode, setTeachMode] = React.useState(teachModeOn);
  const [timerConfig, setTimerConfig] = React.useState<TimerConfigValues>(() => defaultTimerConfig);
  const [setupPosition, setSetupPosition] = React.useState<SetupPositionValues>(() => defaultSetupPosition);
  const maxHandicap = React.useMemo(() => getMaxHandicap(boardSize), [boardSize]);

  const showAiOptions = aiConfig.opponent !== 'none';
  // The AI panel only edits the ai* fields; a handful of table lookups is far
  // cheaper than memoising it.
  const aiStrength = estimateAiRank(aiConfig.aiStrategy, aiConfig as unknown as GameSettings);
  const [personaId, setPersonaId] = React.useState<string | null>(null);
  const [showAdvancedAi, setShowAdvancedAi] = React.useState(false);
  const updateAiConfig = (patch: Partial<AiConfigValues>) =>
    setAiConfig((prev) => ({ ...prev, ...patch }));
  const selectPersona = (persona: BotPersona) => {
    setPersonaId(persona.id);
    updateAiConfig(botPersonaAiPatch(persona) as Partial<AiConfigValues>);
  };
  const updateTimerConfig = (patch: Partial<TimerConfigValues>) =>
    setTimerConfig((prev) => ({ ...prev, ...patch }));
  const aiColor = aiConfig.opponent === 'none' ? null : aiConfig.opponent;
  const humanColor = aiColor === 'black' ? 'white' : aiColor === 'white' ? 'black' : null;
  const timerSummary = timerConfig.mode === 'none'
    ? (isZh ? '不計時' : 'No timer')
    : isZh
      ? `${timerConfig.mainTimeMinutes > 0 ? `${timerConfig.mainTimeMinutes} 分 + ` : ''}${timerConfig.byoPeriods} × ${timerConfig.byoLengthSeconds}秒`
      : `${timerConfig.mainTimeMinutes > 0 ? `${timerConfig.mainTimeMinutes} min + ` : ''}${timerConfig.byoPeriods} × ${timerConfig.byoLengthSeconds}s`;

  React.useEffect(() => {
    setHandicap((prev) => Math.max(0, Math.min(prev, maxHandicap)));
  }, [maxHandicap]);

  // The AI's side is named for it, and the name goes when the AI changes
  // sides. Left behind, AI as White then AI as Black -- or Human (local) --
  // started a game with both players called KataGo.
  React.useEffect(() => {
    setGameInfo((prev) => {
      const aiNameKey = aiColor === 'black' ? 'blackName' : aiColor === 'white' ? 'whiteName' : null;
      const next = { ...prev };
      for (const key of ['blackName', 'whiteName'] as const) {
        if (key !== aiNameKey && prev[key] === AI_DEFAULT_NAME) next[key] = '';
      }
      if (aiNameKey && !prev[aiNameKey].trim()) next[aiNameKey] = AI_DEFAULT_NAME;
      return next.blackName === prev.blackName && next.whiteName === prev.whiteName ? prev : next;
    });
  }, [aiColor]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-2 sm:p-4">
      <div
        className="new-game-modal ui-panel rounded-lg shadow-xl w-full max-w-2xl max-h-[90dvh] overflow-hidden border flex flex-col"
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-game-title"
      >
        <div className="new-game-modal-header flex items-center justify-between px-4 py-3 border-b border-[var(--ui-border)] ui-bar">
          <h2 id="new-game-title" className="text-lg font-semibold text-[var(--ui-text)]">
            {isEn ? 'New Game' : '開始新棋局'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="ui-control grid shrink-0 place-items-center rounded-lg text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
            aria-label="Close new game"
          >
            ✕
          </button>
        </div>
        <div className="new-game-modal-body p-4 space-y-4 overflow-y-auto flex-1 min-h-0">
          {/* 棋盤大小與貼目置頂，讓建立新對局時第一眼即可快速設定 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-new-game-board-and-rules="true">
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="new-game-board-size" className="text-[var(--ui-text-muted)] text-sm font-medium">{isZh ? '棋盤大小' : 'Board Size'}</label>
                {isEn ? <span className="text-xs ui-text-faint">棋盤大小</span> : null}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([9, 13, 19] as BoardSize[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={boardSize === size}
                    onClick={() => setBoardSize(size)}
                    className={[
                      'min-h-8 rounded-md px-2.5 py-1 text-xs font-medium border transition-colors',
                      boardSize === size
                        ? 'bg-[var(--ui-accent)] text-white border-transparent'
                        : 'bg-[var(--ui-surface-2)] text-[var(--ui-text)] border-[var(--ui-border)]',
                    ].join(' ')}
                  >
                    {size}×{size}
                  </button>
                ))}
              </div>
              <select
                id="new-game-board-size"
                value={boardSize}
                onChange={(e) => setBoardSize(Number(e.target.value) as BoardSize)}
                className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
              >
                {BOARD_SIZES.map((size) => (
                  <option key={size} value={size}>{size}×{size}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="new-game-rules" className="text-[var(--ui-text-muted)] text-sm font-medium">{isZh ? '對局規則' : 'Rules'}</label>
                {isEn ? <span className="text-xs ui-text-faint">規則</span> : null}
              </div>
              <select
                id="new-game-rules"
                value={rules}
                onChange={(e) => setRules(e.target.value as GameRules)}
                className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
              >
                {RULES_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {localizedRules(option, uiLang).label}
                  </option>
                ))}
              </select>
              <p className="text-xs ui-text-faint">{localizedRulesOf(rules, uiLang).summary}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3" data-new-game-komi-and-handicap="true">
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="new-game-komi" className="text-[var(--ui-text-muted)] text-sm font-medium">{isZh ? '貼目' : 'Komi'}</label>
                {isEn ? <span className="text-xs ui-text-faint">貼目</span> : null}
              </div>
              <input
                id="new-game-komi"
                type="number"
                step="0.5"
                value={komiText}
                onChange={(e) => setKomiText(e.target.value)}
                aria-invalid={komi === null}
                aria-describedby={komi === null ? 'new-game-komi-error' : undefined}
                className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
              />
              <div className="flex flex-wrap gap-1">
                {[0, 5.5, 6.5, 7.5].map((presetKomi) => {
                  const selected = komi !== null && Math.abs(komi - presetKomi) < 0.01;
                  return (
                    <button
                      key={presetKomi}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setKomiText(String(presetKomi))}
                      className={[
                        'rounded px-1.5 py-0.5 text-[11px] font-medium border transition-colors tabular-nums',
                        selected
                          ? 'bg-[var(--ui-accent)] text-white border-transparent'
                          : 'bg-[var(--ui-surface-2)] text-[var(--ui-text-muted)] border-[var(--ui-border)]',
                      ].join(' ')}
                    >
                      {presetKomi}
                    </button>
                  );
                })}
              </div>
              {komi === null && (
                <div id="new-game-komi-error" className="text-[0.6875rem] text-[var(--ui-danger)]">
                  {isZh ? '請輸入貼目，例如 6.5。' : 'Enter a komi, such as 6.5.'}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="new-game-handicap" className="text-[var(--ui-text-muted)] text-sm font-medium">{isZh ? '讓子數' : 'Handicap Stones'}</label>
                {isEn ? <span className="text-xs ui-text-faint">讓子</span> : null}
              </div>
              <DraftNumberInput
                id="new-game-handicap"
                min={0}
                max={maxHandicap}
                step={1}
                value={handicap}
                onChange={(e) => {
                  const next = Number.parseInt(e.target.value || '0', 10);
                  setHandicap(Math.max(0, Math.min(Number.isFinite(next) ? next : 0, maxHandicap)));
                }}
                className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
              />
              <div className="text-[0.6875rem] ui-text-faint">
                {handicap > 0
                  ? (isZh ? '放在星位；白方先行。' : 'Placed on star points; White plays first.')
                  : (isZh ? '黑方先行。' : 'Black plays first.')}
              </div>
            </div>
          </div>

          <details
            className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3"
            data-new-game-info-details="true"
          >
            <summary className="min-h-11 cursor-pointer select-none py-3 text-sm font-semibold text-[var(--ui-text)]">
              {isZh ? '對局雙方與資訊' : 'Players & game info'}
              <span className="float-right text-xs font-normal ui-text-faint">{isZh ? '選填' : 'Optional'}</span>
            </summary>
            <div className="space-y-3 pb-3 pt-1">
            {showAiOptions && humanColor ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="new-game-human-name" className="text-[var(--ui-text-muted)] text-sm">
                      {isZh
                        ? `你的名稱（${humanColor === 'black' ? '黑' : '白'}）`
                        : `Your name (${humanColor === 'black' ? 'Black' : 'White'})`}
                    </label>
                    <input
                      id="new-game-human-name"
                      value={humanColor === 'black' ? gameInfo.blackName : gameInfo.whiteName}
                      onChange={(e) =>
                        setGameInfo((prev) => ({
                          ...prev,
                          [humanColor === 'black' ? 'blackName' : 'whiteName']: e.target.value,
                        }))
                      }
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                      placeholder={isZh ? '你的名稱' : 'Your name'}
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="new-game-ai-name" className="text-[var(--ui-text-muted)] text-sm">
                      {isZh
                        ? `AI 名稱（${aiColor === 'black' ? '黑' : '白'}）`
                        : `AI name (${aiColor === 'black' ? 'Black' : 'White'})`}
                    </label>
                    <input
                      id="new-game-ai-name"
                      value={aiColor === 'black' ? gameInfo.blackName : gameInfo.whiteName}
                      onChange={(e) =>
                        setGameInfo((prev) => ({
                          ...prev,
                          [aiColor === 'black' ? 'blackName' : 'whiteName']: e.target.value,
                        }))
                      }
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                      placeholder="KataGo"
                    />
                  </div>
                  <div className="space-y-1 col-span-2">
                    <label htmlFor="new-game-human-rank" className="text-[var(--ui-text-muted)] text-sm">
                      {isZh ? '你的段級位（選填）' : 'Your rank (optional)'}
                    </label>
                    <input
                      id="new-game-human-rank"
                      value={humanColor === 'black' ? gameInfo.blackRank : gameInfo.whiteRank}
                      onChange={(e) =>
                        setGameInfo((prev) => ({
                          ...prev,
                          [humanColor === 'black' ? 'blackRank' : 'whiteRank']: e.target.value,
                        }))
                      }
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                      placeholder={isZh ? '例如 3d' : 'e.g. 3d'}
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="new-game-black-name" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '黑方' : 'Black'}</label>
                  <input
                    id="new-game-black-name"
                    value={gameInfo.blackName}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, blackName: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={isZh ? '黑方名稱' : 'Black player'}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-white-name" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '白方' : 'White'}</label>
                  <input
                    id="new-game-white-name"
                    value={gameInfo.whiteName}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, whiteName: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={isZh ? '白方名稱' : 'White player'}
                  />
                </div>
                <div className="space-y-1">
                  {/* "Rank" alone reads fine under the Black/White column heads (and
                      matches GameInfoPanel's edit form); aria-label keeps the two
                      fields distinguishable out of visual context. */}
                  <label htmlFor="new-game-black-rank" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '段級位' : 'Rank'}</label>
                  <input
                    id="new-game-black-rank"
                    aria-label={isZh ? '黑方段級位' : 'Black rank'}
                    value={gameInfo.blackRank}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, blackRank: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={isZh ? '例如 3d' : 'e.g. 3d'}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-white-rank" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '段級位' : 'Rank'}</label>
                  <input
                    id="new-game-white-rank"
                    aria-label={isZh ? '白方段級位' : 'White rank'}
                    value={gameInfo.whiteRank}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, whiteRank: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={isZh ? '例如 3d' : 'e.g. 3d'}
                  />
                </div>
              </div>
            )}
            <details className="rounded-lg border border-[var(--ui-border)] ui-panel px-3 py-2">
              <summary className="text-sm text-[var(--ui-text)] cursor-pointer select-none">
                {isZh ? '賽事詳情（選填）' : 'Event details (optional)'}
              </summary>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="new-game-event" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '賽事' : 'Event'}</label>
                  <input
                    id="new-game-event"
                    value={gameInfo.event}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, event: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-date" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '日期' : 'Date'}</label>
                  <input
                    id="new-game-date"
                    value={gameInfo.date}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, date: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder="YYYY-MM-DD"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-place" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '地點' : 'Place'}</label>
                  <input
                    id="new-game-place"
                    value={gameInfo.place}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, place: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    placeholder={isZh ? '地點' : 'Location'}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-name" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '棋局名稱' : 'Game Name'}</label>
                  <input
                    id="new-game-name"
                    value={gameInfo.gameName}
                    onChange={(e) => setGameInfo((prev) => ({ ...prev, gameName: e.target.value }))}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                  />
                </div>
              </div>
            </details>
            </div>
          </details>
          <div className="space-y-3" data-new-game-opponent-section="true">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-xs uppercase tracking-wide ui-text-faint">{isZh ? '對戰' : 'Opponent'}</div>
              {isZh ? <span className="text-xs ui-text-faint">黑白執子與 AI 棋力</span> : null}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                { value: 'none', label: isZh ? '雙人對弈' : 'Human vs Human' },
                { value: 'white', label: isZh ? '人執黑 / AI執白' : 'You Black / AI White' },
                { value: 'black', label: isZh ? 'AI執黑 / 人執白' : 'AI Black / You White' },
              ] as const).map((choice) => {
                const selected = aiConfig.opponent === choice.value;
                return (
                  <button
                    key={choice.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateAiConfig({ opponent: choice.value })}
                    className={[
                      'min-h-9 rounded-md border px-2 py-1 text-xs font-medium transition-colors',
                      selected
                        ? 'bg-[var(--ui-accent)] text-white border-transparent'
                        : 'bg-[var(--ui-surface-2)] text-[var(--ui-text)] border-[var(--ui-border)]',
                    ].join(' ')}
                  >
                    {choice.label}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1 col-span-2">
                <label htmlFor="new-game-opponent" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '對戰對象' : 'Play against'}</label>
                <select
                  id="new-game-opponent"
                  value={aiConfig.opponent}
                  onChange={(e) => updateAiConfig({ opponent: e.target.value as AiOpponent })}
                  className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                >
                  <option value="none">{isZh ? '雙人對弈（本機）' : 'Human (local)'}</option>
                  <option value="black">{isZh ? 'AI 執黑' : 'AI as Black'}</option>
                  <option value="white">{isZh ? 'AI 執白' : 'AI as White'}</option>
                </select>
              </div>
            </div>
            {showAiOptions && (
              <>
                <div className="text-xs ui-text-faint">
                  {isZh
                    ? `你執${humanColor === 'black' ? '黑' : '白'}。`
                    : `You play as ${humanColor === 'black' ? 'Black' : 'White'}.`}
                </div>
                <div className="space-y-1.5" data-new-game-ai-strength="true">
                  <div className="text-[var(--ui-text-muted)] text-sm font-medium">
                    AI 棋力（KaTrain 段級位校準）
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {KATRAIN_AI_STRENGTH_PRESETS.map((preset) => {
                      const activePresetId = getActiveStrengthPresetId(aiConfig.aiStrategy, aiConfig.aiRankKyu);
                      const selected = activePresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            setPersonaId(null);
                            updateAiConfig(settingsForStrengthPreset(preset) as Partial<AiConfigValues>);
                          }}
                          className={[
                            'min-h-8 rounded-md px-2.5 py-1 text-xs font-medium border transition-colors',
                            selected
                              ? 'bg-[var(--ui-accent)] text-white border-transparent'
                              : 'bg-[var(--ui-surface-2)] text-[var(--ui-text)] border-[var(--ui-border)]',
                          ].join(' ')}
                        >
                          {preset.labelZh}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="text-[var(--ui-text-muted)] text-sm">Choose a bot</div>
                  <BotPersonaPicker selectedId={personaId} onSelect={selectPersona} />
                </div>
                {/* Offered here because this is the moment it is wanted: the
                    chip on the board is only findable by someone who already
                    knows the feature exists. */}
                <label className="flex items-start gap-2 text-sm text-[var(--ui-text)]">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={teachMode}
                    onChange={(e) => setTeachMode(e.target.checked)}
                    data-new-game-teach-mode="true"
                  />
                  <span>
                    Teach me as I play
                    <span className="block text-xs ui-text-faint">
                      Offers to take back a move that costs too much, and says what it cost.
                    </span>
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowAdvancedAi((prev) => !prev)}
                  className="text-xs font-semibold text-[var(--ui-accent)] hover:underline"
                  aria-expanded={showAdvancedAi}
                >
                  {showAdvancedAi ? 'Hide advanced strategy options' : 'Advanced strategy options'}
                </button>
                <div className={showAdvancedAi ? 'space-y-1' : 'hidden'}>
                  <label htmlFor="new-game-ai-strategy" className="text-[var(--ui-text-muted)] text-sm">Strategy</label>
                  <select
                    id="new-game-ai-strategy"
                    value={aiConfig.aiStrategy}
                    onChange={(e) => {
                      setPersonaId(null);
                      updateAiConfig({ aiStrategy: e.target.value as GameSettings['aiStrategy'] });
                    }}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                  >
                    <option value="default">Default (engine top move)</option>
                    <option value="human">Human (KataGo human net)</option>
                    <option value="handicap">KataHandicap (KaTrain)</option>
                    <option value="antimirror">KataAntiMirror (KaTrain)</option>
                    <option value="rank">Rank (KaTrain)</option>
                    <option value="simple">Simple Ownership</option>
                    <option value="settle">Settle Stones</option>
                    <option value="scoreloss">ScoreLoss (weaker)</option>
                    <option value="policy">Policy</option>
                    <option value="weighted">Policy Weighted</option>
                    <option value="jigo">Jigo</option>
                    <option value="pick">Pick</option>
                    <option value="local">Local</option>
                    <option value="tenuki">Tenuki</option>
                    <option value="territory">Territory</option>
                    <option value="influence">Influence</option>
                  </select>
                  <p className="text-xs ui-text-faint" data-new-game-ai-strength={aiStrength.label ?? 'none'}>
                    {describeAiStrength(aiStrength, uiLang)}
                  </p>
                </div>
                {aiConfig.aiStrategy === 'human' && (
                  <div className="space-y-1">
                    <label htmlFor="new-game-human-profile" className="text-[var(--ui-text-muted)] text-sm">Plays like</label>
                    <select
                      id="new-game-human-profile"
                      value={aiConfig.humanSlProfile}
                      onChange={(e) => updateAiConfig({ humanSlProfile: e.target.value })}
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    >
                      {KATAGO_HUMAN_PROFILES.map((profile) => (
                        <option key={profile} value={profile}>
                          {describeHumanProfile(profile, uiLang)}
                        </option>
                      ))}
                    </select>
                    <div className="text-xs ui-text-faint">
                      Needs KataGo's human network, set up under Settings → AI/Engine.
                    </div>
                  </div>
                )}
                {aiConfig.aiStrategy === 'rank' && (
                  <div className="space-y-1">
                    <label htmlFor="new-game-ai-rank-target" className="text-[var(--ui-text-muted)] text-sm">Strength (rank target)</label>
                    <DraftNumberInput
                      id="new-game-ai-rank-target"
                      min={-5}
                      max={20}
                      step={0.5}
                      value={aiConfig.aiRankKyu}
                      onChange={(e) => {
                        const raw = parseFloat(e.target.value || '0');
                        const clamped = Number.isNaN(raw) ? 0 : Math.min(20, Math.max(-5, raw));
                        updateAiConfig({ aiRankKyu: clamped });
                      }}
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    />
                    <div className="text-xs ui-text-faint">Calibrated 20k → 6d. Higher = weaker. Example: 20 ≈ 20k, 4 ≈ 4k, 0 ≈ 1d, −5 ≈ 6d.</div>
                  </div>
                )}
                {aiConfig.aiStrategy === 'scoreloss' && (
                  <div className="space-y-1">
                    <label htmlFor="new-game-ai-scoreloss-strength" className="text-[var(--ui-text-muted)] text-sm">Strength (c)</label>
                    <DraftNumberInput
                      id="new-game-ai-scoreloss-strength"
                      min={0}
                      step={0.05}
                      value={aiConfig.aiScoreLossStrength}
                      onChange={(e) => updateAiConfig({ aiScoreLossStrength: Math.max(0, parseFloat(e.target.value || '0')) })}
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    />
                    <div className="text-xs ui-text-faint">Higher = stronger, lower = more random.</div>
                  </div>
                )}
                {aiConfig.aiStrategy === 'jigo' && (
                  <div className="space-y-1">
                    <label htmlFor="new-game-ai-target-score" className="text-[var(--ui-text-muted)] text-sm">Target Score</label>
                    <DraftNumberInput
                      id="new-game-ai-target-score"
                      step={0.1}
                      value={aiConfig.aiJigoTargetScore}
                      onChange={(e) => updateAiConfig({ aiJigoTargetScore: parseFloat(e.target.value || '0') })}
                      className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                    />
                    <div className="text-xs ui-text-faint">AI aims for this score lead (for the side to play).</div>
                  </div>
                )}
                {aiConfig.aiStrategy === 'default' && (
                  <div className="text-xs ui-text-faint">
                    Strength is fixed by the engine for this strategy.
                  </div>
                )}
                {(aiConfig.aiStrategy === 'policy' ||
                  aiConfig.aiStrategy === 'weighted' ||
                  aiConfig.aiStrategy === 'pick' ||
                  aiConfig.aiStrategy === 'local' ||
                  aiConfig.aiStrategy === 'tenuki' ||
                  aiConfig.aiStrategy === 'territory' ||
                  aiConfig.aiStrategy === 'influence' ||
                  aiConfig.aiStrategy === 'simple' ||
                  aiConfig.aiStrategy === 'settle') && (
                  <div className="text-xs ui-text-faint">
                    Strength depends on strategy settings below.
                  </div>
                )}
                {(aiConfig.aiStrategy === 'simple' ||
                  aiConfig.aiStrategy === 'settle' ||
                  aiConfig.aiStrategy === 'policy' ||
                  aiConfig.aiStrategy === 'weighted' ||
                  aiConfig.aiStrategy === 'pick' ||
                  aiConfig.aiStrategy === 'local' ||
                  aiConfig.aiStrategy === 'tenuki' ||
                  aiConfig.aiStrategy === 'territory' ||
                  aiConfig.aiStrategy === 'influence') && (
                  <details className="rounded-lg border border-[var(--ui-border)] ui-panel px-3 py-2">
                    <summary className="text-sm text-[var(--ui-text)] cursor-pointer select-none">
                      Advanced AI settings
                    </summary>
                    <div className="mt-3 space-y-3">
                      {(aiConfig.aiStrategy === 'simple' || aiConfig.aiStrategy === 'settle') && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-max-points-lost" className="text-[var(--ui-text-muted)] text-sm">Max Pt Lost</label>
                            <DraftNumberInput
                              id="new-game-ai-ownership-max-points-lost"
                              min={0}
                              step={0.25}
                              value={aiConfig.aiOwnershipMaxPointsLost}
                              onChange={(e) => updateAiConfig({ aiOwnershipMaxPointsLost: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-settled-weight" className="text-[var(--ui-text-muted)] text-sm">Settled Wt</label>
                            <DraftNumberInput
                              id="new-game-ai-ownership-settled-weight"
                              min={0}
                              step={0.25}
                              value={aiConfig.aiOwnershipSettledWeight}
                              onChange={(e) => updateAiConfig({ aiOwnershipSettledWeight: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-opponent-factor" className="text-[var(--ui-text-muted)] text-sm">Opp Fac</label>
                            <DraftNumberInput
                              id="new-game-ai-ownership-opponent-factor"
                              min={0}
                              step={0.1}
                              value={aiConfig.aiOwnershipOpponentFac}
                              onChange={(e) => updateAiConfig({ aiOwnershipOpponentFac: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-min-visits" className="text-[var(--ui-text-muted)] text-sm">Min Visits</label>
                            <DraftNumberInput
                              id="new-game-ai-ownership-min-visits"
                              min={0}
                              step={1}
                              value={aiConfig.aiOwnershipMinVisits}
                              onChange={(e) => updateAiConfig({ aiOwnershipMinVisits: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-attach-penalty" className="text-[var(--ui-text-muted)] text-sm">Attach Pen</label>
                            <DraftNumberInput
                              id="new-game-ai-ownership-attach-penalty"
                              min={0}
                              step={0.25}
                              value={aiConfig.aiOwnershipAttachPenalty}
                              onChange={(e) => updateAiConfig({ aiOwnershipAttachPenalty: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-ownership-tenuki-penalty" className="text-[var(--ui-text-muted)] text-sm">Tenuki Pen</label>
                            <DraftNumberInput
                              id="new-game-ai-ownership-tenuki-penalty"
                              min={0}
                              step={0.25}
                              value={aiConfig.aiOwnershipTenukiPenalty}
                              onChange={(e) => updateAiConfig({ aiOwnershipTenukiPenalty: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                      {aiConfig.aiStrategy === 'policy' && (
                        <div className="space-y-1">
                          <label htmlFor="new-game-ai-policy-opening-moves" className="text-[var(--ui-text-muted)] text-sm">Opening Moves</label>
                          <DraftNumberInput
                            id="new-game-ai-policy-opening-moves"
                            min={0}
                            step={1}
                            value={aiConfig.aiPolicyOpeningMoves}
                            onChange={(e) => updateAiConfig({ aiPolicyOpeningMoves: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                            className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                          />
                        </div>
                      )}
                      {aiConfig.aiStrategy === 'weighted' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-weighted-override" className="text-[var(--ui-text-muted)] text-sm">Override</label>
                            <DraftNumberInput
                              id="new-game-ai-weighted-override"
                              min={0}
                              max={1}
                              step={0.01}
                              value={aiConfig.aiWeightedPickOverride}
                              onChange={(e) => updateAiConfig({ aiWeightedPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-weighted-weaken" className="text-[var(--ui-text-muted)] text-sm">Weaken</label>
                            <DraftNumberInput
                              id="new-game-ai-weighted-weaken"
                              min={0.01}
                              step={0.05}
                              value={aiConfig.aiWeightedWeakenFac}
                              onChange={(e) => updateAiConfig({ aiWeightedWeakenFac: Math.max(0.01, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-weighted-lower" className="text-[var(--ui-text-muted)] text-sm">Lower</label>
                            <DraftNumberInput
                              id="new-game-ai-weighted-lower"
                              min={0}
                              step={0.001}
                              value={aiConfig.aiWeightedLowerBound}
                              onChange={(e) => updateAiConfig({ aiWeightedLowerBound: Math.max(0, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                      {aiConfig.aiStrategy === 'pick' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-pick-override" className="text-[var(--ui-text-muted)] text-sm">Override</label>
                            <DraftNumberInput
                              id="new-game-ai-pick-override"
                              min={0}
                              max={1}
                              step={0.01}
                              value={aiConfig.aiPickPickOverride}
                              onChange={(e) => updateAiConfig({ aiPickPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-pick-n" className="text-[var(--ui-text-muted)] text-sm">Pick N</label>
                            <DraftNumberInput
                              id="new-game-ai-pick-n"
                              min={0}
                              step={1}
                              value={aiConfig.aiPickPickN}
                              onChange={(e) => updateAiConfig({ aiPickPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-pick-frac" className="text-[var(--ui-text-muted)] text-sm">Pick Frac</label>
                            <DraftNumberInput
                              id="new-game-ai-pick-frac"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiPickPickFrac}
                              onChange={(e) => updateAiConfig({ aiPickPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                      {aiConfig.aiStrategy === 'local' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-local-override" className="text-[var(--ui-text-muted)] text-sm">Override</label>
                            <DraftNumberInput
                              id="new-game-ai-local-override"
                              min={0}
                              max={1}
                              step={0.01}
                              value={aiConfig.aiLocalPickOverride}
                              onChange={(e) => updateAiConfig({ aiLocalPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-local-stddev" className="text-[var(--ui-text-muted)] text-sm">Stddev</label>
                            <DraftNumberInput
                              id="new-game-ai-local-stddev"
                              min={0.1}
                              step={0.5}
                              value={aiConfig.aiLocalStddev}
                              onChange={(e) => updateAiConfig({ aiLocalStddev: Math.max(0.1, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-local-endgame" className="text-[var(--ui-text-muted)] text-sm">Endgame</label>
                            <DraftNumberInput
                              id="new-game-ai-local-endgame"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiLocalEndgame}
                              onChange={(e) => updateAiConfig({ aiLocalEndgame: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-local-pick-n" className="text-[var(--ui-text-muted)] text-sm">Pick N</label>
                            <DraftNumberInput
                              id="new-game-ai-local-pick-n"
                              min={0}
                              step={1}
                              value={aiConfig.aiLocalPickN}
                              onChange={(e) => updateAiConfig({ aiLocalPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-local-pick-frac" className="text-[var(--ui-text-muted)] text-sm">Pick Frac</label>
                            <DraftNumberInput
                              id="new-game-ai-local-pick-frac"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiLocalPickFrac}
                              onChange={(e) => updateAiConfig({ aiLocalPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                      {aiConfig.aiStrategy === 'tenuki' && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-tenuki-override" className="text-[var(--ui-text-muted)] text-sm">Override</label>
                            <DraftNumberInput
                              id="new-game-ai-tenuki-override"
                              min={0}
                              max={1}
                              step={0.01}
                              value={aiConfig.aiTenukiPickOverride}
                              onChange={(e) => updateAiConfig({ aiTenukiPickOverride: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-tenuki-stddev" className="text-[var(--ui-text-muted)] text-sm">Stddev</label>
                            <DraftNumberInput
                              id="new-game-ai-tenuki-stddev"
                              min={0.1}
                              step={0.5}
                              value={aiConfig.aiTenukiStddev}
                              onChange={(e) => updateAiConfig({ aiTenukiStddev: Math.max(0.1, parseFloat(e.target.value || '0')) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-tenuki-endgame" className="text-[var(--ui-text-muted)] text-sm">Endgame</label>
                            <DraftNumberInput
                              id="new-game-ai-tenuki-endgame"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiTenukiEndgame}
                              onChange={(e) => updateAiConfig({ aiTenukiEndgame: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-tenuki-pick-n" className="text-[var(--ui-text-muted)] text-sm">Pick N</label>
                            <DraftNumberInput
                              id="new-game-ai-tenuki-pick-n"
                              min={0}
                              step={1}
                              value={aiConfig.aiTenukiPickN}
                              onChange={(e) => updateAiConfig({ aiTenukiPickN: Math.max(0, parseInt(e.target.value || '0', 10)) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-tenuki-pick-frac" className="text-[var(--ui-text-muted)] text-sm">Pick Frac</label>
                            <DraftNumberInput
                              id="new-game-ai-tenuki-pick-frac"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiTenukiPickFrac}
                              onChange={(e) => updateAiConfig({ aiTenukiPickFrac: Math.max(0, Math.min(1, parseFloat(e.target.value || '0'))) })}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                      {(aiConfig.aiStrategy === 'territory' || aiConfig.aiStrategy === 'influence') && (
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-override" className="text-[var(--ui-text-muted)] text-sm">Override</label>
                            <DraftNumberInput
                              id="new-game-ai-edge-override"
                              min={0}
                              max={1}
                              step={0.01}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluencePickOverride : aiConfig.aiTerritoryPickOverride}
                              onChange={(e) => {
                                const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluencePickOverride: v }
                                    : { aiTerritoryPickOverride: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-threshold" className="text-[var(--ui-text-muted)] text-sm">Threshold</label>
                            <DraftNumberInput
                              id="new-game-ai-edge-threshold"
                              min={0}
                              step={0.5}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluenceThreshold : aiConfig.aiTerritoryThreshold}
                              onChange={(e) => {
                                const v = Math.max(0, parseFloat(e.target.value || '0'));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluenceThreshold: v }
                                    : { aiTerritoryThreshold: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-line-weight" className="text-[var(--ui-text-muted)] text-sm">Line Wt</label>
                            <DraftNumberInput
                              id="new-game-ai-edge-line-weight"
                              min={0}
                              step={1}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluenceLineWeight : aiConfig.aiTerritoryLineWeight}
                              onChange={(e) => {
                                const v = Math.max(0, parseInt(e.target.value || '0', 10));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluenceLineWeight: v }
                                    : { aiTerritoryLineWeight: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-pick-n" className="text-[var(--ui-text-muted)] text-sm">Pick N</label>
                            <DraftNumberInput
                              id="new-game-ai-edge-pick-n"
                              min={0}
                              step={1}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluencePickN : aiConfig.aiTerritoryPickN}
                              onChange={(e) => {
                                const v = Math.max(0, parseInt(e.target.value || '0', 10));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluencePickN: v }
                                    : { aiTerritoryPickN: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-pick-frac" className="text-[var(--ui-text-muted)] text-sm">Pick Frac</label>
                            <DraftNumberInput
                              id="new-game-ai-edge-pick-frac"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluencePickFrac : aiConfig.aiTerritoryPickFrac}
                              onChange={(e) => {
                                const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluencePickFrac: v }
                                    : { aiTerritoryPickFrac: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="new-game-ai-edge-endgame" className="text-[var(--ui-text-muted)] text-sm">Endgame</label>
                            <DraftNumberInput
                              id="new-game-ai-edge-endgame"
                              min={0}
                              max={1}
                              step={0.05}
                              value={aiConfig.aiStrategy === 'influence' ? aiConfig.aiInfluenceEndgame : aiConfig.aiTerritoryEndgame}
                              onChange={(e) => {
                                const v = Math.max(0, Math.min(1, parseFloat(e.target.value || '0')));
                                updateAiConfig(
                                  aiConfig.aiStrategy === 'influence'
                                    ? { aiInfluenceEndgame: v }
                                    : { aiTerritoryEndgame: v }
                                );
                              }}
                              className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </details>
                )}
              </>
            )}
          </div>
          <details
            className="rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] px-3"
            data-new-game-clock-details="true"
          >
            <summary className="min-h-11 cursor-pointer select-none py-3 text-sm font-semibold text-[var(--ui-text)]">
              {isZh ? '計時' : 'Clock'}
              <span className="float-right text-xs font-normal ui-text-faint">{timerSummary}</span>
            </summary>
            <div className="space-y-3 pb-3 pt-1">
              <div className="space-y-1">
                <label htmlFor="new-game-time-system" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '計時方式' : 'Time system'}</label>
                <select
                  id="new-game-time-system"
                  value={timerConfig.mode}
                  onChange={(e) => {
                    const mode = e.target.value as TimerConfigValues['mode'];
                    setTimerConfig((prev) => {
                      if (mode !== 'byo-yomi') return { ...prev, mode };
                      return {
                        ...prev,
                        mode,
                        mainTimeMinutes: Math.max(0, prev.mainTimeMinutes),
                        byoLengthSeconds: prev.byoLengthSeconds > 0 ? prev.byoLengthSeconds : 30,
                        byoPeriods: prev.byoPeriods > 0 ? prev.byoPeriods : 5,
                      };
                    });
                  }}
                  className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                >
                  <option value="none">{isZh ? '不計時' : 'No timer'}</option>
                  <option value="byo-yomi">{isZh ? '讀秒（日本）' : 'Byo-yomi (Japanese)'}</option>
                </select>
              </div>
              {timerConfig.mode === 'byo-yomi' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="new-game-main-time" className="text-[var(--ui-text-muted)] text-sm">{tSettingsLabel('Main Time (min)', uiLang)}</label>
                      <DraftNumberInput
                        id="new-game-main-time"
                        min={0}
                        step={1}
                        value={timerConfig.mainTimeMinutes}
                        onChange={(e) =>
                          updateTimerConfig({
                            mainTimeMinutes: Math.max(0, parseFloat(e.target.value || '0')),
                          })
                        }
                        className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="new-game-byo-yomi" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '讀秒時長（秒）' : 'Byo-yomi (sec)'}</label>
                      <DraftNumberInput
                        id="new-game-byo-yomi"
                        min={1}
                        step={1}
                        value={timerConfig.byoLengthSeconds}
                        onChange={(e) =>
                          updateTimerConfig({
                            byoLengthSeconds: Math.max(1, parseInt(e.target.value || '1', 10)),
                          })
                        }
                        className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="new-game-byo-periods" className="text-[var(--ui-text-muted)] text-sm">{isZh ? '讀秒次數' : 'Periods'}</label>
                      <DraftNumberInput
                        id="new-game-byo-periods"
                        min={1}
                        step={1}
                        value={timerConfig.byoPeriods}
                        onChange={(e) =>
                          updateTimerConfig({
                            byoPeriods: Math.max(1, parseInt(e.target.value || '1', 10)),
                          })
                        }
                        className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                      />
                    </div>
                  </div>
                  <div className="text-xs ui-text-faint">
                    {isZh
                      ? `先基本時間，再進入 ${timerConfig.byoPeriods} 次、每次 ${timerConfig.byoLengthSeconds} 秒的讀秒。`
                      : `Main time then ${timerConfig.byoPeriods} periods of ${timerConfig.byoLengthSeconds} seconds.`}
                  </div>
                </>
              )}
            </div>
          </details>
          <div className="new-game-setup-position space-y-3 border-t border-[var(--ui-border)] pt-3">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="new-game-setup-position" className="text-sm font-semibold text-[var(--ui-text)]">
                {isZh ? '從產生的盤面開始' : 'Start from a generated position'}
              </label>
              <input
                id="new-game-setup-position"
                type="checkbox"
                checked={setupPosition.enabled}
                onChange={(e) => setSetupPosition((prev) => ({ ...prev, enabled: e.target.checked }))}
                className="toggle"
              />
            </div>
            <p className="text-xs ui-text-faint">
              {isZh
                ? '引擎會雙方自戰到接近中盤的真實局面，並朝你指定的目差前進——從有意義的局面開始練習，而不是空盤。'
                : 'The engine plays both sides to a realistic middlegame, aiming for the score you pick — practice from a position that matters instead of an empty board.'}
            </p>
            {setupPosition.enabled && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="new-game-setup-until" className="text-[var(--ui-text-muted)] text-sm">
                    {isZh ? '產生至第幾手' : 'Generate until move'}
                  </label>
                  <DraftNumberInput
                    id="new-game-setup-until"
                    min={2}
                    max={400}
                    step={1}
                    value={setupPosition.untilMove}
                    onChange={(e) =>
                      setSetupPosition((prev) => ({
                        ...prev,
                        untilMove: clampSetupPositionMove(parseInt(e.target.value || '2', 10)),
                      }))
                    }
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="new-game-setup-advantage" className="text-[var(--ui-text-muted)] text-sm">
                    {isZh ? '目標黑方目差' : 'Target score for Black'}
                  </label>
                  <DraftNumberInput
                    id="new-game-setup-advantage"
                    min={-100}
                    max={100}
                    step={0.5}
                    value={setupPosition.targetAdvantage}
                    onChange={(e) => {
                      setSetupPosition((prev) => ({
                        ...prev,
                        targetAdvantage: clampSetupPositionAdvantage(parseFloat(e.target.value || '0')),
                      }));
                    }}
                    className="w-full ui-input text-[var(--ui-text)] rounded px-2 py-2 text-sm border"
                  />
                </div>
                <div className="text-xs ui-text-faint sm:col-span-2">
                  {setupPositionSummary(setupPosition, uiLang === 'zh-TW' ? 'zh-TW' : 'en')}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="new-game-modal-footer shrink-0 px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] border-t border-[var(--ui-border)] flex justify-end gap-2 ui-bar">
          <button type="button"
            className="min-h-10 px-4 py-2 rounded bg-[var(--ui-surface-2)] text-[var(--ui-text)] hover:brightness-110 touch-manipulation"
            onClick={onClose}
          >
            {isEn ? 'Cancel' : '取消'}
          </button>
          <button type="button"
            data-new-game-start-button="true"
            className="min-h-10 px-4 py-2 rounded ui-accent-bg font-semibold not-disabled:hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed touch-manipulation"
            disabled={komi === null}
            title={komi === null ? 'Enter a komi first' : undefined}
            onClick={() =>
              komi !== null &&
              onStart({
                komi,
                rules,
                boardSize,
                handicap,
                info: gameInfo,
                aiConfig,
                teachMode: aiConfig.opponent === 'none' ? teachModeOn : teachMode,
                timerConfig,
                setupPosition,
              })
            }
          >
            {setupPosition.enabled ? (isEn ? 'Generate' : '產生盤面') : (isEn ? 'Start' : '開始對局')}
          </button>
        </div>
      </div>
    </div>
  );
};
