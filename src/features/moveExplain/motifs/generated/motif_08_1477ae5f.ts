// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：locally besieged stone mass */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "1477ae5f12d9af89",
  name: "locally besieged stone mass",
  nameZh: "局部被圍石數較少",
  description: "Rating every stone by how heavily enemy stones outweigh friendly ones inside its seven-by-seven neighbourhood (closer stones counting more) and by how far away its nearest friendly stone stands, the evaluated side has clearly less of its own material stranded under local siege than the opponent has of its own.",
  descriptionZh: "依七路鄰域敵我比重與最近己方距離評分；評估方被局部圍困的石數明顯少於對手。",
  delta: 0.06547999999999998,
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
  var opp = ((color === "B") ? "W" : "B");
  var g = board_rows;
  var sieged = { ["B"]: 0.0, ["W"]: 0.0 };
  var stones = 0;
  for (const r of __pyIter(range0(19))) {
    var base = g[r];
    for (const c of __pyIter(range0(19))) {
      var s = base[c];
      if (__truthy((s === "."))) {
        continue;
      }
      stones += 1;
      var f = 0;
      var e = 0;
      var near = 9;
      var lo = (r - 3);
      if (__truthy((lo < 0))) {
        lo = 0;
      }
      var hi = (r + 3);
      if (__truthy((hi > 18))) {
        hi = 18;
      }
      var cl = (c - 3);
      if (__truthy((cl < 0))) {
        cl = 0;
      }
      var ch = (c + 3);
      if (__truthy((ch > 18))) {
        ch = 18;
      }
      for (const rr of __pyIter(range2(lo, (hi + 1)))) {
        var rw = g[rr];
        var ar = (rr - r);
        if (__truthy((ar < 0))) {
          ar = (-ar);
        }
        for (const cc of __pyIter(range2(cl, (ch + 1)))) {
          if (__truthy(((rr === r) && (cc === c)))) {
            continue;
          }
          var t = rw[cc];
          if (__truthy((t === "."))) {
            continue;
          }
          var ac = (cc - c);
          if (__truthy((ac < 0))) {
            ac = (-ac);
          }
          var d = ((ar > ac) ? ar : ac);
          if (__truthy((d === 1))) {
            var w = 4;
          } else if (__truthy((d === 2))) {
            w = 2;
          } else {
            w = 1;
          }
          if (__truthy((t === s))) {
            f += w;
            if (__truthy((d < near))) {
              near = d;
            }
          } else {
            e += w;
          }
        }
      }
      if (__truthy(((e - f) >= 6))) {
        if (__truthy((near > 3))) {
          var dep = 2.5;
        } else {
          dep = (1.0 + (0.5 * (near - 1)));
        }
        sieged[s] += dep;
      }
    }
  }
  if (__truthy((stones < 16))) {
    return false;
  }
  var m = sieged[color];
  var o = sieged[opp];
  var tot = (m + o);
  if (__truthy((tot <= 0.0))) {
    return false;
  }
  var k = (0.1 * tot);
  if (__truthy((color === "B"))) {
    return ((o - m) > k);
  }
  return ((o - m) > (-k));
}
