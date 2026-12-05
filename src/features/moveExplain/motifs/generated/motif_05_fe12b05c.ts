// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：parity-corrected prisoner material lead（顯示文案為棋手用語） */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "fe12b05cedcc88c4",
  name: "Lead in captures",
  nameZh: "提子較多",
  description: "After allowing for who is to play, you have taken at least one more prisoner than you lost \u2014 a material edge.",
  descriptionZh: "算上行棋先後後，己方至少多提一子，子力／材料較佔優。",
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
