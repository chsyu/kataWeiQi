// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：parity-corrected prisoner material lead */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "fe12b05cedcc88c4",
  name: "parity-corrected prisoner material lead",
  nameZh: "奇偶校正提子領先",
  description: "Correcting the on-board stone counts by the one-move offset implied by whose turn it is, the evaluated side has captured at least one more enemy stone than it has lost, so it holds a prisoner (material) lead.",
  descriptionZh: "依行棋方校正盤上子數差後，評估方至少多提一子，握有提子／材料優勢。",
  delta: 0.08257999999999999,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  var opp = ((color === "B") ? "W" : "B");
  var mine = 0;
  var theirs = 0;
  for (const row of __pyIter(board_rows)) {
    for (const ch of __pyIter(row)) {
      if (__truthy((ch === color))) {
        mine += 1;
      } else if (__truthy((ch === opp))) {
        theirs += 1;
      }
    }
  }
  var d = (mine - theirs);
  if (__truthy((color === "W"))) {
    d += 1;
  }
  return (d >= 1);
}
