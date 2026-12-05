import type { BoardState, Player } from '../../types';

/** BinProp Go 盤面列：每列 19 字元，`.` / `B` / `W`。 */
export type BinPropBoardRows = string[];
export type BinPropColor = 'B' | 'W';

export const MOVE_EXPLAIN_BOARD_SIZE = 19;

export function playerToBinPropColor(player: Player): BinPropColor {
  return player === 'black' ? 'B' : 'W';
}

/**
 * 將本機盤面轉成 BinProp `board_rows`。
 * 列序與 {@link boardToQaString} 相同：`board[0]` 為畫面上方＝GTP 路數 19。
 */
export function boardStateToBinPropRows(board: BoardState): BinPropBoardRows {
  const size = board.length;
  if (size !== MOVE_EXPLAIN_BOARD_SIZE) {
    throw new Error(`走法解釋僅支援 ${MOVE_EXPLAIN_BOARD_SIZE} 路盤面`);
  }
  const rows: string[] = [];
  for (let y = 0; y < size; y += 1) {
    const row = board[y];
    if (!row || row.length !== size) {
      throw new Error('盤面列長度不一致');
    }
    let line = '';
    for (let x = 0; x < size; x += 1) {
      const stone = row[x];
      if (stone === 'black') line += 'B';
      else if (stone === 'white') line += 'W';
      else line += '.';
    }
    rows.push(line);
  }
  return rows;
}

export function isNineteenByNineteen(board: BoardState): boolean {
  return board.length === MOVE_EXPLAIN_BOARD_SIZE && board.every((row) => row?.length === MOVE_EXPLAIN_BOARD_SIZE);
}
