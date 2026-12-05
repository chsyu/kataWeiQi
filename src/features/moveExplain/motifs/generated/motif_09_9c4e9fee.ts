// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：wall share of contested open areas */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "9c4e9fee0db6b2e2",
  name: "wall share of contested open areas",
  nameZh: "爭議空區牆長領先",
  description: "Looking only at the still-undecided empty regions that both colours border, the evaluated side owns the longer healthy wall around them, so weighting each region by its size times the imbalance of the two walls the evaluated side is set to take the larger part of the open space.",
  descriptionZh: "只看雙方都觸及的未定空區，評估方健康牆較長，因而較可能取得該空。",
  delta: 0.06380000000000002,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  var N = 19;
  var cells = (board_rows as any[]).join("" as any);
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
      var r = Math.floor((p) / (N));
      var c = (p - (r * N));
      if (__truthy((r > 0))) {
        var q = (p - N);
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
      if (__truthy((r < 18))) {
        q = (p + N);
        t = cells[q];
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
      if (__truthy((c > 0))) {
        q = (p - 1);
        t = cells[q];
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
      if (__truthy((c < 18))) {
        q = (p + 1);
        t = cells[q];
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
  for (const p of __pyIter(range0(361))) {
    if (__truthy((cells[p] !== "."))) {
      var L = libs[gid[p]];
      if (__truthy((L >= 3))) {
        wt[p] = 1.0;
      } else if (__truthy((L === 2))) {
        wt[p] = 0.5;
      } else {
        wt[p] = 0.2;
      }
    }
  }
  var seen = __repeatFill(0, 361);
  var tot = 0.0;
  for (const s of __pyIter(range0(361))) {
    if (__truthy((seen[s] || (cells[s] !== ".")))) {
      continue;
    }
    seen[s] = 1;
    comp = [s];
    i = 0;
    var wm = 0.0;
    var wo = 0.0;
    while (__truthy((i < len(comp)))) {
      p = comp[i];
      i += 1;
      r = Math.floor((p) / (N));
      c = (p - (r * N));
      if (__truthy((r > 0))) {
        q = (p - N);
        t = cells[q];
        if (__truthy((t === "."))) {
          if (__truthy((!seen[q]))) {
            seen[q] = 1;
            comp.push(q);
          }
        } else if (__truthy((t === color))) {
          wm += wt[q];
        } else {
          wo += wt[q];
        }
      }
      if (__truthy((r < 18))) {
        q = (p + N);
        t = cells[q];
        if (__truthy((t === "."))) {
          if (__truthy((!seen[q]))) {
            seen[q] = 1;
            comp.push(q);
          }
        } else if (__truthy((t === color))) {
          wm += wt[q];
        } else {
          wo += wt[q];
        }
      }
      if (__truthy((c > 0))) {
        q = (p - 1);
        t = cells[q];
        if (__truthy((t === "."))) {
          if (__truthy((!seen[q]))) {
            seen[q] = 1;
            comp.push(q);
          }
        } else if (__truthy((t === color))) {
          wm += wt[q];
        } else {
          wo += wt[q];
        }
      }
      if (__truthy((c < 18))) {
        q = (p + 1);
        t = cells[q];
        if (__truthy((t === "."))) {
          if (__truthy((!seen[q]))) {
            seen[q] = 1;
            comp.push(q);
          }
        } else if (__truthy((t === color))) {
          wm += wt[q];
        } else {
          wo += wt[q];
        }
      }
    }
    if (__truthy(((wm <= 0.0) || (wo <= 0.0)))) {
      continue;
    }
    var f = ((1.5 * (wm - wo)) / (wm + wo));
    if (__truthy((f > 1.0))) {
      f = 1.0;
    } else if (__truthy((f < (-1.0)))) {
      f = (-1.0);
    }
    tot += (len(comp) * f);
  }
  return (tot > 0.5);
}
