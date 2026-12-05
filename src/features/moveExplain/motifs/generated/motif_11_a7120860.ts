// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：ray-enclosure surrounded material balance（顯示文案為棋手用語） */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "a712086021cc4a79",
  name: "Less enclosed material",
  nameZh: "被包圍的子較少",
  description: "A smaller share of your stones sits inside groups the opponent has wrapped; less of your army is swallowed whole.",
  descriptionZh: "己方落在被對方包住的棋裡的子比例較低，比較不容易整塊被吞。",
  delta: 0.061480000000000035,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  var N = 19;
  var cells = (board_rows as any[]).join("" as any);
  var L = __repeatFill(".", 361);
  var R = __repeatFill(".", 361);
  var U = __repeatFill(".", 361);
  var D = __repeatFill(".", 361);
  for (const r of __pyIter(range0(N))) {
    var b = (r * N);
    var lc = ".";
    var li = (-99);
    for (const c of __pyIter(range0(N))) {
      if (__truthy(((lc !== ".") && ((c - li) <= 7)))) {
        L[(b + c)] = lc;
      }
      var ch = cells[(b + c)];
      if (__truthy((ch !== "."))) {
        lc = ch;
        li = c;
      }
    }
    lc = ".";
    li = 99;
    for (const c of __pyIter(range3((N - 1), (-1), (-1)))) {
      if (__truthy(((lc !== ".") && ((li - c) <= 7)))) {
        R[(b + c)] = lc;
      }
      ch = cells[(b + c)];
      if (__truthy((ch !== "."))) {
        lc = ch;
        li = c;
      }
    }
  }
  for (const c of __pyIter(range0(N))) {
    lc = ".";
    li = (-99);
    for (const r of __pyIter(range0(N))) {
      var p = ((r * N) + c);
      if (__truthy(((lc !== ".") && ((r - li) <= 7)))) {
        U[p] = lc;
      }
      ch = cells[p];
      if (__truthy((ch !== "."))) {
        lc = ch;
        li = r;
      }
    }
    lc = ".";
    li = 99;
    for (const r of __pyIter(range3((N - 1), (-1), (-1)))) {
      p = ((r * N) + c);
      if (__truthy(((lc !== ".") && ((li - r) <= 7)))) {
        D[p] = lc;
      }
      ch = cells[p];
      if (__truthy((ch !== "."))) {
        lc = ch;
        li = r;
      }
    }
  }
  var enc = __repeatFill(0, 361);
  for (const p of __pyIter(range0(361))) {
    ch = cells[p];
    if (__truthy((ch === "."))) {
      continue;
    }
    var r = Math.floor((p) / (N));
    var c = (p - (r * N));
    var e = ((ch === "B") ? "W" : "B");
    var ne = 0;
    var nf = 0;
    var nw = 0;
    for (const [t, ed] of __pyIter([[U[p], r], [D[p], ((N - 1) - r)], [L[p], c], [R[p], ((N - 1) - c)]])) {
      if (__truthy((t === e))) {
        ne += 1;
      } else if (__truthy((t === ch))) {
        nf += 1;
      } else if (__truthy((ed <= 1))) {
        nw += 1;
      }
    }
    if (__truthy(((ne >= 3) || ((ne === 2) && (nf === 0) && (nw >= 1))))) {
      enc[p] = 1;
    }
  }
  var seen = __repeatFill(0, 361);
  var mw = 0;
  var ow = 0;
  var mn = 0;
  var on = 0;
  for (const s of __pyIter(range0(361))) {
    ch = cells[s];
    if (__truthy(((ch === ".") || seen[s]))) {
      continue;
    }
    seen[s] = 1;
    var comp = [s];
    var i = 0;
    while (__truthy((i < len(comp)))) {
      p = comp[i];
      i += 1;
      r = Math.floor((p) / (N));
      c = (p - (r * N));
      if (__truthy(((r > 0) && (seen[(p - N)] === 0) && (cells[(p - N)] === ch)))) {
        seen[(p - N)] = 1;
        comp.push((p - N));
      }
      if (__truthy(((r < (N - 1)) && (seen[(p + N)] === 0) && (cells[(p + N)] === ch)))) {
        seen[(p + N)] = 1;
        comp.push((p + N));
      }
      if (__truthy(((c > 0) && (seen[(p - 1)] === 0) && (cells[(p - 1)] === ch)))) {
        seen[(p - 1)] = 1;
        comp.push((p - 1));
      }
      if (__truthy(((c < (N - 1)) && (seen[(p + 1)] === 0) && (cells[(p + 1)] === ch)))) {
        seen[(p + 1)] = 1;
        comp.push((p + 1));
      }
    }
    var n = len(comp);
    var k = 0;
    for (const p of __pyIter(comp)) {
      k += enc[p];
    }
    var trapped = (((2 * k) >= n) ? 1 : 0);
    if (__truthy((ch === color))) {
      mn += n;
      if (__truthy(trapped)) {
        mw += n;
      }
    } else {
      on += n;
      if (__truthy(trapped)) {
        ow += n;
      }
    }
  }
  if (__truthy(((mn === 0) || (on === 0)))) {
    return false;
  }
  var d = ((ow / on) - (mw / mn));
  if (__truthy((color === "B"))) {
    return (d >= 0.02);
  }
  return (d >= 0.0);
}
