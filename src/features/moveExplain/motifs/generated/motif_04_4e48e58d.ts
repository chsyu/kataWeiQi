// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：blocked sight-line territory lead */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "4e48e58d2a1dbbae",
  name: "blocked sight-line territory lead",
  nameZh: "視線封鎖領地領先",
  description: "Casting eight sight lines from every empty point so that only the first stone met in each direction votes, with a weight that fades with distance and shrinks for stones short of liberties, the evaluated side ends up owning clearly more points of the board than the opponent once the komi White receives is allowed for.",
  descriptionZh: "從每個空點向八方投射視線，以遇第一子投票並依距離與氣衰減；評估方領地領先。",
  delta: 0.08593,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  var N = 19;
  var cells = (board_rows as any[]).join("" as any);
  var nbrs = [];
  for (const p of __pyIter(range0(361))) {
    var r = Math.floor((p) / (N));
    var c = (p - (r * N));
    var L = [];
    if (__truthy((r > 0))) {
      L.push((p - N));
    }
    if (__truthy((r < 18))) {
      L.push((p + N));
    }
    if (__truthy((c > 0))) {
      L.push((p - 1));
    }
    if (__truthy((c < 18))) {
      L.push((p + 1));
    }
    nbrs.push(L);
  }
  var gid = __repeatFill((-1), 361);
  var mark = __repeatFill((-1), 361);
  var libs = [];
  for (const s of __pyIter(range0(361))) {
    var ch = cells[s];
    if (__truthy(((ch === ".") || (gid[s] >= 0)))) {
      continue;
    }
    var k = len(libs);
    gid[s] = k;
    var comp = [s];
    var n = 0;
    var i = 0;
    while (__truthy((i < len(comp)))) {
      var p = comp[i];
      i += 1;
      for (const q of __pyIter(nbrs[p])) {
        var t = cells[q];
        if (__truthy((t === "."))) {
          if (__truthy((mark[q] !== k))) {
            mark[q] = k;
            n += 1;
          }
        } else if (__truthy(((t === ch) && (gid[q] < 0)))) {
          gid[q] = k;
          comp.push(q);
        }
      }
    }
    libs.push(n);
  }
  var wt = __repeatFill(0.0, 361);
  var mine = 0.0;
  var theirs = 0.0;
  for (const p of __pyIter(range0(361))) {
    ch = cells[p];
    if (__truthy((ch === "."))) {
      continue;
    }
    L = libs[gid[p]];
    if (__truthy((L >= 3))) {
      wt[p] = 1.0;
      var v = 1.0;
    } else if (__truthy((L === 2))) {
      wt[p] = 0.65;
      v = 1.0;
    } else {
      wt[p] = 0.2;
      v = (-0.5);
    }
    if (__truthy((ch === color))) {
      mine += v;
    } else {
      theirs += v;
    }
  }
  var drs = [(-1), 1, 0, 0, (-1), (-1), 1, 1];
  var dcs = [0, 0, (-1), 1, (-1), 1, (-1), 1];
  var dws = [1.0, 1.0, 1.0, 1.0, 0.62, 0.62, 0.62, 0.62];
  for (const p of __pyIter(range0(361))) {
    if (__truthy((cells[p] !== "."))) {
      continue;
    }
    var r0 = Math.floor((p) / (N));
    var c0 = (p - (r0 * N));
    var fm = 0.0;
    var fo = 0.0;
    for (const k of __pyIter(range0(8))) {
      var dr = drs[k];
      var dc = dcs[k];
      var rr = (r0 + dr);
      var cc = (c0 + dc);
      var d = 1;
      while (__truthy((((0 <= rr) && (rr < N)) && ((0 <= cc) && (cc < N))))) {
        var q = ((rr * N) + cc);
        t = cells[q];
        if (__truthy((t !== "."))) {
          var val = ((dws[k] * wt[q]) / (d + 0.6));
          if (__truthy((t === color))) {
            fm += val;
          } else {
            fo += val;
          }
          break;
        }
        rr += dr;
        cc += dc;
        d += 1;
      }
    }
    var tot = (fm + fo);
    if (__truthy((tot < 0.02))) {
      continue;
    }
    if (__truthy(((fm - fo) > (0.22 * tot)))) {
      mine += 1.0;
    } else if (__truthy(((fo - fm) > (0.22 * tot)))) {
      theirs += 1.0;
    }
  }
  var diff = (mine - theirs);
  if (__truthy((color === "B"))) {
    return (diff > 5.0);
  }
  return (diff > (-5.0));
}
