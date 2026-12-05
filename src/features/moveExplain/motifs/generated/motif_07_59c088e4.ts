// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：consolidated main framework versus scattered orphan stones */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "59c088e4cee94633",
  name: "consolidated main framework versus scattered orphan stones",
  nameZh: "主架構集中、散子較少",
  description: "Welding each side stones into loose groups through contacts, diagonals, one-space jumps and knight moves that no enemy stone severs, the evaluated side keeps a larger share of its whole army inside one or two big main frameworks and a smaller share stranded in orphan groups of one or two stones than the opponent does.",
  descriptionZh: "以接觸、斜、小飛與飛連結成鬆散群；評估方更多子力集中在一兩個主架構，散子比例較低。",
  delta: 0.06675999999999999,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  if (__truthy(((len(board_rows) !== 19) || ((color !== "B") && (color !== "W"))))) {
    return false;
  }
  for (const row of __pyIter(board_rows)) {
    if (__truthy((len(row) !== 19))) {
      return false;
    }
  }
  var g = [];
  for (const r of __pyIter(range0(19))) {
    g.push(...(board_rows[r] as any[]));
  }
  var LINKS = [[[0, 1], []], [[1, 0], []], [[1, 1], [[1, 0], [0, 1]]], [[1, (-1)], [[1, 0], [0, (-1)]]], [[0, 2], [[0, 1]]], [[2, 0], [[1, 0]]], [[1, 2], [[0, 1], [1, 1]]], [[2, 1], [[1, 0], [1, 1]]], [[1, (-2)], [[0, (-1)], [1, (-1)]]], [[2, (-1)], [[1, 0], [1, (-1)]]]];
  var par = Array.from(__pyIter(range0(361)));
  function find(x: any): any {
    while (__truthy((par[x] !== x))) {
      par[x] = par[par[x]];
      x = par[x];
    }
    return x;
  }
  for (const r of __pyIter(range0(19))) {
    for (const c of __pyIter(range0(19))) {
      var p = ((r * 19) + c);
      var t = g[p];
      if (__truthy((t === "."))) {
        continue;
      }
      var o = ((t === "B") ? "W" : "B");
      for (const [off, gap] of __pyIter(LINKS)) {
        var ar = (r + off[0]);
        var ac = (c + off[1]);
        if (__truthy(((ar < 0) || (ar > 18) || (ac < 0) || (ac > 18)))) {
          continue;
        }
        var q = ((ar * 19) + ac);
        if (__truthy((g[q] !== t))) {
          continue;
        }
        var cut = (gap ? 1 : 0);
        for (const [dr, dc] of __pyIter(gap)) {
          var br = (r + dr);
          var bc = (c + dc);
          if (__truthy(((br < 0) || (br > 18) || (bc < 0) || (bc > 18)))) {
            cut = 0;
            break;
          }
          if (__truthy((g[((br * 19) + bc)] !== o))) {
            cut = 0;
            break;
          }
        }
        if (__truthy(cut)) {
          continue;
        }
        var a = find(p);
        var b = find(q);
        if (__truthy((a !== b))) {
          par[a] = b;
        }
      }
    }
  }
  var cnt = { ["B"]: {  }, ["W"]: {  } };
  for (const p of __pyIter(range0(361))) {
    t = g[p];
    if (__truthy((t === "."))) {
      continue;
    }
    var d = cnt[t];
    var k = find(p);
    d[k] = ((((d as any)[k] !== undefined && (d as any)[k] !== null) ? (d as any)[k] : 0) + 1);
  }
  var vals = {  };
  for (const t of __pyIter(["B", "W"])) {
    var sizes = Array.from(__pyIter(Object.values(cnt[t] as object)));
    if (__truthy((!sizes))) {
      return false;
    }
    var N = 0;
    var lone = 0;
    for (const s of __pyIter(sizes)) {
      N += s;
      if (__truthy((s <= 2))) {
        lone += s;
      }
    }
    if (__truthy((N < 12))) {
      return false;
    }
    sizes.sort((a:any,b:any)=>a===b?0:(a>b?1:-1));
    sizes.reverse();
    var b1 = sizes[0];
    var b2 = ((len(sizes) > 1) ? sizes[1] : 0);
    vals[t] = (((b1 + (0.6 * b2)) - (1.4 * lone)) / Number(N));
  }
  var opp = ((color === "B") ? "W" : "B");
  return (vals[color] > (vals[opp] + 1e-09));
}
