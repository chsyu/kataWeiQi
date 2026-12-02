/**
 * 判定目前是否為「對局進行中」：已有著手，或已開啟 AI 對局，且尚未終局。
 * 開局第 0 手但已對 AI 開局時也視為進行中，避免誤顯示「開始新棋局」等非對局控件。
 */
export function isGameInProgress(options: {
  moveCount: number;
  isAiPlaying: boolean;
  isGameEnded: boolean;
}): boolean {
  const { moveCount, isAiPlaying, isGameEnded } = options;
  return (moveCount > 0 || isAiPlaying) && !isGameEnded;
}
