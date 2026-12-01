import React from 'react';
import { FaSearch, FaTimes } from 'react-icons/fa';
import { useGameStore } from '../store/gameStore';
import type { GameSettings } from '../types';
import { resolveUiLanguage } from '../utils/uiText';
import {
  bindingToDisplay,
  createShortcutCollisionReplacement,
  eventToShortcutBinding,
  filterShortcutGroups,
  filterShortcutGroupsByStatus,
  findShortcutCollision,
  findShortcutResetCollision,
  getShortcutBindings,
  getShortcutGroups,
  isShortcutRecordingCancelKey,
  loadShortcutOverrides,
  replaceShortcutCollisionOverride,
  resetAllShortcutOverrides,
  resetShortcutOverride,
  setShortcutOverride,
  shortcutDisplay,
  type ShortcutBinding,
  type ShortcutCategory,
  type ShortcutStatusFilter,
} from '../utils/shortcuts';

const SHORTCUT_CATEGORY_ZH: Record<ShortcutCategory, string> = {
  Navigation: '導覽與手數',
  'Game Control': '對局控制',
  Visualization: '棋盤視覺化',
  Analysis: 'AI 分析',
  Edit: '編輯與標記',
  'File Operations': '檔案與棋譜',
  Modals: '視窗與工具',
  View: '檢視與版面',
};

const SHORTCUT_LABEL_ZH: Record<string, string> = {
  'nav-back': '前一手',
  'nav-forward': '下一手',
  'nav-back-10': '倒退 10 手',
  'nav-forward-10': '前進 10 手',
  'nav-start': '回到開局',
  'nav-end': '跳至最後一手',
  'branch-prev': '上一個分支',
  'branch-next': '下一個分支',
  'make-main-branch': '設為主分支',
  'toggle-branch-collapse': '收合／展開分支',
  'undo-branch-point': '回到分支起點',
  'undo-main-branch': '回到主分支',
  'center-move-tree': '在變化樹中置中目前手數',
  'toggle-move-tree-layout': '切換變化樹排版',
  'toggle-move-tree-map': '切換變化樹縮覽圖',
  'edit-undo': '復原編輯',
  'edit-redo': '重做編輯',
  'edit-note': '編輯目前手數備註',
  'edit-tool-setup-black': '選擇擺放黑子',
  'edit-tool-setup-white': '選擇擺放白子',
  'edit-tool-setup-alternate': '選擇交替擺子',
  'edit-tool-setup-erase': '選擇清除棋子',
  'edit-tool-marker-triangle': '選擇三角形標記',
  'edit-tool-marker-square': '選擇方形標記',
  'edit-tool-marker-circle': '選擇圓形標記',
  'edit-tool-marker-cross': '選擇叉號標記',
  'edit-tool-label-alpha': '選擇英文字母標記',
  'edit-tool-label-number': '選擇數字標記',
  'edit-tool-marker-erase': '選擇清除標記',
  'edit-tool-markup-arrow': '選擇箭頭工具',
  'edit-tool-markup-line': '選擇直線工具',
  'edit-tool-draw-pen': '選擇手繪畫筆',
  'edit-tool-draw-highlight': '選擇螢光筆',
  'edit-tool-region-count': '選擇區域棋子計數',
  'edit-tool-region-score': '選擇區域 AI 點目',
  pass: '虛手（Pass）',
  'ai-move': 'AI 走一步',
  selfplay: 'AI 自我對弈至終局',
  'rotate-board': '旋轉棋盤',
  'toggle-sound': '切換音效',
  'toggle-scoring': '點目估分',
  'toggle-edit-mode': '切換編輯模式',
  'toggle-insert': '切換插入模式',
  'toggle-children': '切換分支子節點顯示',
  'toggle-eval': '切換評估圓點',
  'toggle-hints': '切換 AI 推薦選點',
  'toggle-policy': '切換策略熱力圖',
  'cycle-policy-metric': '切換熱力圖指標',
  'toggle-territory': '切換領地歸屬圖',
  'toggle-next-move-preview': '切換下一手預覽',
  'toggle-coordinates': '切換棋盤座標',
  'toggle-move-numbers': '切換手數顯示',
  'toggle-analysis': '切換 AI 分析模式',
  'continuous-analysis': '持續分析',
  'analysis-extra': '加長計算（Extra）',
  'analysis-equalize': '均衡計算（Equalize）',
  'analysis-sweep': '全盤掃描（Sweep）',
  'analysis-alternative': '另尋變化（Alternative）',
  'select-region': '框選分析區域',
  'reset-analysis': '重置目前分析',
  'next-mistake': '下一個失誤',
  'prev-mistake': '上一個失誤',
  'new-game': '新建對局',
  'save-sgf': '儲存 SGF',
  'save-library': '另存副本至棋譜庫',
  'open-sgf': '載入 SGF／照片／模型',
  'toggle-library': '切換棋譜庫',
  'toggle-sidebar': '切換側邊欄',
  'copy-sgf': '複製 SGF',
  'paste-sgf': '貼上 SGF／OGS 網址',
  'command-palette': '開啟指令面板',
  'keyboard-help': '快捷鍵說明',
  'game-analysis-modal': '全盤重新分析',
  'game-report-modal': '對局報告',
  'tsumego-frame-modal': '加上死活題圍框',
  'settings-modal': '開啟設定',
  escape: '關閉／取消',
  'toggle-focus-mode': '切換專注模式',
  'toggle-top-bar': '切換頂部工具列',
  'toggle-bottom-bar': '切換底部控制列',
  fullscreen: '切換全螢幕',
};

const isBindingEmpty = (binding: ShortcutBinding | null): binding is null => !binding || !binding.key;

type ShortcutCollisionState = {
  binding: ShortcutBinding;
  conflictId: string;
  conflictLabel: string;
  message: string;
  targetId: string;
};

interface ShortcutSettingsPanelProps {
  appLocaleOverride?: GameSettings['appLocale'];
}

export const ShortcutSettingsPanel: React.FC<ShortcutSettingsPanelProps> = ({ appLocaleOverride }) => {
  const appLocale = useGameStore((state) => state.settings.appLocale);
  const isZh = resolveUiLanguage(appLocaleOverride ?? appLocale) === 'zh-TW';
  const [overrides, setOverrides] = React.useState(() => loadShortcutOverrides());
  const [recordingId, setRecordingId] = React.useState<string | null>(null);
  const [collision, setCollision] = React.useState<ShortcutCollisionState | null>(null);
  const [confirmResetAll, setConfirmResetAll] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<ShortcutStatusFilter>('all');

  const getShortcutLabel = React.useCallback(
    (id: string, fallback: string) => (isZh ? (SHORTCUT_LABEL_ZH[id] ?? fallback) : fallback),
    [isZh]
  );
  const getCategoryTitle = React.useCallback(
    (title: ShortcutCategory) => (isZh ? (SHORTCUT_CATEGORY_ZH[title] ?? title) : title),
    [isZh]
  );

  const refresh = React.useCallback(() => setOverrides(loadShortcutOverrides()), []);
  const hasCustomizations = Object.keys(overrides).length > 0;
  const shortcutGroups = React.useMemo(() => getShortcutGroups(overrides), [overrides]);
  const normalizedQuery = query.trim().toLowerCase();
  const queryFilteredShortcutGroups = React.useMemo(
    () => {
      if (!normalizedQuery) return shortcutGroups;
      if (!isZh) return filterShortcutGroups(shortcutGroups, normalizedQuery);
      return shortcutGroups
        .map((group) => ({
          ...group,
          shortcuts: group.shortcuts.filter((shortcut) => {
            const zhLabel = (SHORTCUT_LABEL_ZH[shortcut.id] ?? '').toLowerCase();
            const zhCat = (SHORTCUT_CATEGORY_ZH[group.title] ?? '').toLowerCase();
            const enLabel = shortcut.label.toLowerCase();
            const enCat = group.title.toLowerCase();
            return (
              zhLabel.includes(normalizedQuery) ||
              zhCat.includes(normalizedQuery) ||
              enLabel.includes(normalizedQuery) ||
              enCat.includes(normalizedQuery)
            );
          }),
        }))
        .filter((group) => group.shortcuts.length > 0);
    },
    [isZh, normalizedQuery, shortcutGroups]
  );
  const visibleShortcutGroups = React.useMemo(
    () => filterShortcutGroupsByStatus(queryFilteredShortcutGroups, statusFilter, overrides),
    [overrides, queryFilteredShortcutGroups, statusFilter]
  );
  const visibleShortcutCount = visibleShortcutGroups.reduce((count, group) => count + group.shortcuts.length, 0);
  const totalShortcutCount = shortcutGroups.reduce((count, group) => count + group.shortcuts.length, 0);
  const customShortcutCount = Object.keys(overrides).length;
  const disabledShortcutCount = Object.values(overrides).filter((binding) => binding === null).length;
  const filterOptions: Array<{ id: ShortcutStatusFilter; label: string; count: number }> = [
    { id: 'all', label: isZh ? '全部' : 'All', count: totalShortcutCount },
    { id: 'custom', label: isZh ? '已修改' : 'Edited', count: customShortcutCount },
    { id: 'disabled', label: isZh ? '已停用' : 'Disabled', count: disabledShortcutCount },
  ];

  React.useEffect(() => {
    if (!hasCustomizations) setConfirmResetAll(false);
  }, [hasCustomizations]);

  React.useEffect(() => {
    if (statusFilter === 'custom' && customShortcutCount === 0) setStatusFilter('all');
    if (statusFilter === 'disabled' && disabledShortcutCount === 0) setStatusFilter('all');
  }, [customShortcutCount, disabledShortcutCount, statusFilter]);

  const handleRecordEvent = React.useCallback((event: KeyboardEvent | React.KeyboardEvent) => {
    const id = recordingId;
    if (!id) return;
    event.preventDefault();
    event.stopPropagation();
    if (isShortcutRecordingCancelKey(event)) {
      setRecordingId(null);
      setCollision(null);
      setConfirmResetAll(false);
      return;
    }
    const binding = eventToShortcutBinding(event);
    if (isBindingEmpty(binding)) return;
    const conflict = findShortcutCollision(binding, id, overrides);
    if (conflict) {
      const conflictLabel = getShortcutLabel(conflict.id, conflict.label);
      setRecordingId(null);
      setCollision({
        binding,
        conflictId: conflict.id,
        conflictLabel,
        message: isZh
          ? `${bindingToDisplay(binding)} 已指派給「${conflictLabel}」。`
          : `${bindingToDisplay(binding)} is already assigned to ${conflict.label}.`,
        targetId: id,
      });
      return;
    }
    setShortcutOverride(id, [binding]);
    setRecordingId(null);
    setCollision(null);
    setConfirmResetAll(false);
    refresh();
  }, [getShortcutLabel, isZh, overrides, recordingId, refresh]);

  React.useEffect(() => {
    if (!recordingId) return;
    const handleKeyDown = (event: KeyboardEvent) => handleRecordEvent(event);
    // Recording takes every key on the page, so it ends when the player moves
    // elsewhere. Left armed, a click into the search box and "undo" bound U to
    // the command and typed "ndo".
    const handleElsewhere = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-shortcut-recording="true"]')) return;
      setRecordingId(null);
    };
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('pointerdown', handleElsewhere, true);
    window.addEventListener('focusin', handleElsewhere, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('pointerdown', handleElsewhere, true);
      window.removeEventListener('focusin', handleElsewhere, true);
    };
  }, [handleRecordEvent, recordingId]);

  const handleDisable = (id: string) => {
    setShortcutOverride(id, null);
    setCollision(null);
    setConfirmResetAll(false);
    refresh();
  };

  const handleReset = (id: string) => {
    const clash = findShortcutResetCollision(id, overrides);
    if (clash) {
      const conflictLabel = getShortcutLabel(clash.conflict.id, clash.conflict.label);
      setRecordingId(null);
      setConfirmResetAll(false);
      setCollision({
        binding: clash.binding,
        conflictId: clash.conflict.id,
        conflictLabel,
        message: isZh
          ? `預設按鍵 ${bindingToDisplay(clash.binding)} 目前已指派給「${conflictLabel}」。`
          : `Its default, ${bindingToDisplay(clash.binding)}, is now assigned to ${clash.conflict.label}.`,
        targetId: id,
      });
      return;
    }
    resetShortcutOverride(id);
    setCollision(null);
    setConfirmResetAll(false);
    refresh();
  };

  const requestResetAll = () => {
    if (!hasCustomizations) return;
    setRecordingId(null);
    setCollision(null);
    setConfirmResetAll(true);
  };

  const handleResetAll = () => {
    resetAllShortcutOverrides();
    setCollision(null);
    setRecordingId(null);
    setConfirmResetAll(false);
    refresh();
  };

  const handleReplaceCollision = () => {
    if (!collision) return;
    replaceShortcutCollisionOverride(collision.targetId, collision.conflictId, collision.binding);
    setRecordingId(null);
    setCollision(null);
    setConfirmResetAll(false);
    refresh();
  };

  const previewReplacement = React.useMemo(() => {
    if (!collision) return null;
    return createShortcutCollisionReplacement(
      overrides,
      collision.targetId,
      collision.conflictId,
      collision.binding
    );
  }, [collision, overrides]);

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="rounded-xl border ui-surface p-3 sm:p-4">
        <div className={hasCustomizations ? 'flex items-center justify-end gap-3 sm:justify-between' : 'hidden sm:flex sm:items-center sm:justify-between sm:gap-3'}>
          <div className="hidden sm:block">
            <div className="text-xs font-semibold ui-text-muted tracking-[0.12em] uppercase">{isZh ? '快捷鍵編輯器' : 'Shortcut Editor'}</div>
            <div className="mt-1 text-sm ui-text-faint">{isZh ? '可為每個指令錄製單一按鍵、停用不需要的指令，並在儲存前解決按鍵衝突。' : 'Record one binding per command, disable commands you do not use, and resolve collisions before saving.'}</div>
          </div>
          {hasCustomizations && (
            <button
              type="button"
              className="whitespace-nowrap px-3 py-2 rounded-lg ui-surface-2 border text-xs font-semibold text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
              onClick={requestResetAll}
              data-shortcut-reset-all="true"
              title={isZh ? '重設所有自訂快捷鍵' : 'Reset custom shortcuts'}
            >
              {isZh ? '全部重設' : 'Reset all'}
            </button>
          )}
        </div>
        {confirmResetAll && (
          <div
            className="mt-3 rounded-lg border border-[var(--ui-warning)] bg-[var(--ui-warning-soft)] px-3 py-2 text-sm text-[var(--ui-warning)]"
            data-shortcut-reset-confirm="true"
          >
            <div className="font-semibold">{isZh ? '確定要重設所有自訂快捷鍵？' : 'Reset custom shortcuts?'}</div>
            <div className="mt-1 text-xs">{isZh ? '所有自訂按鍵與已停用的指令都會恢復為預設值。' : 'Custom bindings and disabled commands will return to their defaults.'}</div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="px-3 py-2 rounded-lg border border-[var(--ui-warning)] bg-[var(--ui-warning)] text-xs font-semibold text-black"
                onClick={handleResetAll}
              >
                {isZh ? '恢復預設' : 'Reset defaults'}
              </button>
              <button
                type="button"
                className="px-3 py-2 rounded-lg border ui-surface-2 text-xs font-semibold text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                onClick={() => setConfirmResetAll(false)}
              >
                {isZh ? '取消' : 'Cancel'}
              </button>
            </div>
          </div>
        )}
        {collision && (
          <div
            className="mt-3 rounded-lg border border-[var(--ui-warning)] bg-[var(--ui-warning-soft)] px-3 py-2 text-sm text-[var(--ui-warning)]"
            data-shortcut-collision="true"
          >
            <div className="font-semibold">{isZh ? '快捷鍵衝突' : 'Shortcut conflict'}</div>
            <div className="mt-1">{collision.message}</div>
            <div className="mt-1 text-xs">
              {isZh
                ? `點擊「取代」會將 ${bindingToDisplay(collision.binding)} 指派至此指令，並將「${collision.conflictLabel}」設為 ${shortcutDisplay(getShortcutBindings(collision.conflictId, previewReplacement ?? overrides))}。`
                : `Replace will assign ${bindingToDisplay(collision.binding)} here and leave ${collision.conflictLabel} ${shortcutDisplay(getShortcutBindings(collision.conflictId, previewReplacement ?? overrides)).toLowerCase()}.`}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="px-3 py-2 rounded-lg border border-[var(--ui-warning)] bg-[var(--ui-warning)] text-xs font-semibold text-black"
                onClick={handleReplaceCollision}
              >
                {isZh ? '取代' : 'Replace'}
              </button>
              <button
                type="button"
                className="px-3 py-2 rounded-lg border ui-surface-2 text-xs font-semibold text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
                onClick={() => {
                  setCollision(null);
                  setRecordingId(null);
                }}
              >
                {isZh ? '取消' : 'Cancel'}
              </button>
            </div>
          </div>
        )}
        <div className={`${hasCustomizations ? 'mt-3' : ''} flex flex-col gap-2 sm:mt-4 sm:flex-row sm:items-center`}>
          <label className="relative flex-1 min-w-0">
            <FaSearch
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ui-text-faint)]"
              aria-hidden="true"
              size={12}
            />
            <input
              type="search"
              value={query}
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => setQuery(event.currentTarget.value)}
              className="ui-input h-10 w-full rounded-lg border py-2 pl-8 pr-9 text-sm text-[var(--ui-text)]"
              placeholder={isZh ? '搜尋快捷鍵' : 'Search shortcuts'}
              aria-label={isZh ? '搜尋快捷鍵' : 'Search shortcuts'}
              data-shortcut-search="true"
            />
            {query && (
              <button
                type="button"
                className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-[var(--ui-text-muted)] hover:bg-[var(--ui-surface-2)] hover:text-[var(--ui-text)]"
                onClick={() => setQuery('')}
                aria-label={isZh ? '清除快捷鍵搜尋' : 'Clear shortcut search'}
              >
                <FaTimes aria-hidden="true" size={11} />
              </button>
            )}
          </label>
          <div className="text-xs font-semibold ui-text-muted" aria-live="polite" data-shortcut-search-count="true">
            {isZh ? `共 ${visibleShortcutCount} 個指令` : `${visibleShortcutCount} command${visibleShortcutCount === 1 ? '' : 's'}`}
          </div>
        </div>
        {hasCustomizations && (
          <div className="mt-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap gap-2" aria-label={isZh ? '快捷鍵篩選' : 'Shortcut filter'}>
              {filterOptions.map((option) => {
                const isActive = statusFilter === option.id;
                const isUnavailable = option.id !== 'all' && option.count === 0;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={[
                      'rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45',
                      isActive
                        ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)]'
                        : 'ui-surface-2 text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]',
                    ].join(' ')}
                    aria-pressed={isActive}
                    data-shortcut-filter={option.id}
                    disabled={isUnavailable}
                    onClick={() => setStatusFilter(option.id)}
                  >
                    {option.label}
                    <span className="ml-2 font-mono ui-text-faint">{option.count}</span>
                  </button>
                );
              })}
            </div>
            <div className="text-xs ui-text-muted" aria-live="polite" data-shortcut-custom-summary="true">
              {isZh ? `${customShortcutCount} 已修改 / ${disabledShortcutCount} 已停用` : `${customShortcutCount} edited / ${disabledShortcutCount} disabled`}
            </div>
          </div>
        )}
      </div>

      {visibleShortcutGroups.map((group) => (
        <div key={group.title} className="rounded-xl border ui-surface overflow-hidden">
          <div className="px-4 py-2 border-b border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-xs font-semibold ui-text-muted tracking-[0.12em] uppercase">
            {getCategoryTitle(group.title)}
          </div>
          <div className="divide-y divide-[var(--ui-border)]">
            {group.shortcuts.map((shortcut) => {
              const activeBindings = getShortcutBindings(shortcut.id, overrides);
              const isCustom = Object.prototype.hasOwnProperty.call(overrides, shortcut.id);
              const isRecording = recordingId === shortcut.id;
              const isDisabled = activeBindings === null;
              const localizedLabel = getShortcutLabel(shortcut.id, shortcut.label);
              return (
                <div key={shortcut.id} className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 p-3 items-center">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[var(--ui-text)]">{localizedLabel}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <kbd className="px-2 py-0.5 rounded ui-input border font-mono text-[var(--ui-text)]">
                        {shortcutDisplay(activeBindings)}
                      </kbd>
                      {isCustom && (
                        <span className="px-1.5 py-0.5 rounded border border-[var(--ui-accent)] text-[var(--ui-accent)] bg-[var(--ui-accent-soft)]">
                          {activeBindings === null ? (isZh ? '已停用' : 'disabled') : (isZh ? '自訂' : 'custom')}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className={[
                        'px-3 py-2 rounded-lg border text-xs font-semibold',
                        isRecording
                          ? 'border-[var(--ui-accent)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent)]'
                          : 'ui-surface-2 text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]',
                      ].join(' ')}
                      onClick={() => {
                        setRecordingId(shortcut.id);
                        setCollision(null);
                        setConfirmResetAll(false);
                      }}
                      aria-pressed={isRecording}
                      data-shortcut-recording={isRecording ? 'true' : undefined}
                      aria-label={isRecording ? (isZh ? `請按下「${localizedLabel}」的新快捷鍵` : `Press keys for ${shortcut.label}`) : (isZh ? `錄製「${localizedLabel}」快捷鍵` : `Record shortcut for ${shortcut.label}`)}
                    >
                      {isRecording ? (isZh ? '請按按鍵' : 'Press keys') : (isZh ? '錄製' : 'Record')}
                    </button>
                    <button
                      type="button"
                      className="px-3 py-2 rounded-lg border ui-surface-2 text-xs font-semibold text-[var(--ui-text-muted)] not-disabled:hover:text-[var(--ui-text)] disabled:opacity-40 disabled:cursor-not-allowed"
                      onClick={() => handleDisable(shortcut.id)}
                      disabled={isDisabled}
                      title={isDisabled ? (isZh ? '此快捷鍵已停用' : 'Shortcut is already disabled') : (isZh ? `停用「${localizedLabel}」` : `Disable ${shortcut.label}`)}
                    >
                      {isZh ? '停用' : 'Disable'}
                    </button>
                    <button
                      type="button"
                      className="px-3 py-2 rounded-lg border ui-surface-2 text-xs font-semibold text-[var(--ui-text-muted)] not-disabled:hover:text-[var(--ui-text)] disabled:opacity-40 disabled:cursor-not-allowed"
                      onClick={() => handleReset(shortcut.id)}
                      disabled={!isCustom}
                      title={isCustom ? (isZh ? `重設「${localizedLabel}」` : `Reset ${shortcut.label}`) : (isZh ? '此快捷鍵已是預設值' : 'Shortcut is already using the default')}
                    >
                      {isZh ? '重設' : 'Reset'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {(normalizedQuery || statusFilter !== 'all') && visibleShortcutGroups.length === 0 && (
        <div className="rounded-xl border ui-surface p-4 text-sm ui-text-muted" data-shortcut-search-empty="true">
          {isZh
            ? (normalizedQuery
                ? `找不到符合「${query.trim()}」的快捷鍵。`
                : `目前沒有${statusFilter === 'custom' ? '已修改' : '已停用'}的快捷鍵。`)
            : (normalizedQuery
                ? `No shortcuts match "${query.trim()}"${statusFilter === 'all' ? '' : ` in ${statusFilter === 'custom' ? 'edited' : 'disabled'} shortcuts`}.`
                : `No ${statusFilter === 'custom' ? 'edited' : 'disabled'} shortcuts yet.`)}
        </div>
      )}
    </div>
  );
};
