// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：chain breathing comfort share */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "42fb80ecf576b812",
  name: "chain breathing comfort share",
  nameZh: "棋串呼吸空間較佳",
  description: "Each chain is rated for how freely it breathes by adding its liberty count to the number of those liberties that no enemy stone touches and comparing that against twice its stone count, and the evaluated side has the higher stone-weighted average of this comfort rating, so its material stands in loose open shapes while more of the opponent material is jammed into cramped, enemy-pressed chains.",
  descriptionZh: "以氣數與未被敵子觸及的氣來評舒適度；評估方石權重平均舒適度較高。",
  delta: 0.055820000000000036,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  if (__truthy((len(board_rows) !== 19))) {
    return false;
  }
  for (const row of __pyIter(board_rows)) {
    if (__truthy((len(row) !== 19))) {
      return false;
    }
  }
  var cells = (board_rows as any[]).join("" as any);
  if (__truthy((len(cells) !== 361))) {
    return false;
  }
  var nb = [];
  for (const p of __pyIter(range0(361))) {
    var r = Math.floor((p) / (19));
    var c = (p - (r * 19));
    var lst = [];
    if (__truthy((r > 0))) {
      lst.push((p - 19));
    }
    if (__truthy((r < 18))) {
      lst.push((p + 19));
    }
    if (__truthy((c > 0))) {
      lst.push((p - 1));
    }
    if (__truthy((c < 18))) {
      lst.push((p + 1));
    }
    nb.push(lst);
  }
  var seen = __repeatFill(0, 361);
  var accB = 0.0;
  var accW = 0.0;
  var szB = 0;
  var szW = 0;
  for (const s0 of __pyIter(range0(361))) {
    var ch = cells[s0];
    if (__truthy(((ch !== "B") && (ch !== "W")))) {
      continue;
    }
    if (__truthy(seen[s0])) {
      continue;
    }
    if (__truthy((ch === "B"))) {
      var en = "W";
    } else {
      en = "B";
    }
    seen[s0] = 1;
    var comp = [s0];
    var i = 0;
    var libs = {  };
    while (__truthy((i < len(comp)))) {
      var p = comp[i];
      i += 1;
      for (const q of __pyIter(nb[p])) {
        var t = cells[q];
        if (__truthy((t === "."))) {
          libs[q] = 1;
        } else if (__truthy(((t === ch) && (seen[q] === 0)))) {
          seen[q] = 1;
          comp.push(q);
        }
      }
    }
    var s = len(comp);
    var nl = len(libs);
    var fr = 0;
    for (const q of __pyIter(libs)) {
      var ok = 1;
      for (const z of __pyIter(nb[q])) {
        if (__truthy((cells[z] === en))) {
          ok = 0;
          break;
        }
      }
      fr += ok;
    }
    var cf = ((nl + fr) / ((2.0 * s) + 4.0));
    if (__truthy((cf > 1.0))) {
      cf = 1.0;
    }
    if (__truthy((ch === "B"))) {
      accB += (s * cf);
      szB += s;
    } else {
      accW += (s * cf);
      szW += s;
    }
  }
  if (__truthy(((szB < 3) || (szW < 3)))) {
    return false;
  }
  var fB = (accB / szB);
  var fW = (accW / szW);
  if (__truthy((color === "B"))) {
    return ((fB - fW) > 0.025);
  }
  return ((fW - fB) > (-0.025));
}
