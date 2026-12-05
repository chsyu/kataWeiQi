// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：multi-scale box-majority area lead */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "e143a1cbb9e0f47a",
  name: "multi-scale box-majority area lead",
  nameZh: "多尺度區域多數領先",
  description: "Every stone is weighted by the health of its chain (chains in atari, or sizeable chains with three or fewer liberties and no two eyes, are counted for the enemy instead), each empty point is then awarded to whichever colour has the larger blend of that weight inside a tight three-by-three window plus a wider seven-by-seven window around it while occupied points go to their weighted owner, and the evaluated side finishes owning clearly more points of the board than the opponent once the komi White receives is allowed for.",
  descriptionZh: "依棋串健康加權後，用 3×3 與 7×7 視窗判定空點歸屬；評估方在計入貼目後明顯領先。",
  delta: 0.12701,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  var cells = (board_rows as any[]).join("" as any);
  if (__truthy((len(cells) !== 361))) {
    return false;
  }
  var nb = [];
  for (const p of __pyIter(range0(361))) {
    var r = Math.floor((p) / (19));
    var c = (p - (r * 19));
    var L = [];
    if (__truthy((r > 0))) {
      L.push((p - 19));
    }
    if (__truthy((r < 18))) {
      L.push((p + 19));
    }
    if (__truthy((c > 0))) {
      L.push((p - 1));
    }
    if (__truthy((c < 18))) {
      L.push((p + 1));
    }
    nb.push(L);
  }
  var gid = __repeatFill((-1), 361);
  var mark = __repeatFill((-1), 361);
  var libs = [];
  var szs = [];
  var eys = [];
  for (const s of __pyIter(range0(361))) {
    var ch = cells[s];
    if (__truthy(((ch === ".") || (gid[s] >= 0)))) {
      continue;
    }
    var k = len(libs);
    gid[s] = k;
    var comp = [s];
    var i = 0;
    var nl = 0;
    var ey = 0;
    while (__truthy((i < len(comp)))) {
      var p = comp[i];
      i += 1;
      for (const q of __pyIter(nb[p])) {
        var t = cells[q];
        if (__truthy((t === "."))) {
          if (__truthy((mark[q] !== k))) {
            mark[q] = k;
            nl += 1;
            var full = true;
            for (const z of __pyIter(nb[q])) {
              if (__truthy((cells[z] !== ch))) {
                full = false;
                break;
              }
            }
            if (__truthy(full)) {
              ey += 1;
            }
          }
        } else if (__truthy(((t === ch) && (gid[q] < 0)))) {
          gid[q] = k;
          comp.push(q);
        }
      }
    }
    libs.push(nl);
    szs.push(len(comp));
    eys.push(ey);
  }
  var w = __repeatFill(0, 361);
  for (const p of __pyIter(range0(361))) {
    ch = cells[p];
    if (__truthy((ch === "."))) {
      continue;
    }
    k = gid[p];
    nl = libs[k];
    var sz = szs[k];
    if (__truthy((eys[k] >= 2))) {
      var f = 10;
    } else if (__truthy((nl <= 1))) {
      f = (-6);
    } else if (__truthy((nl === 2))) {
      if (__truthy((sz >= 5))) {
        f = (-3);
      } else {
        f = 3;
      }
    } else if (__truthy((nl === 3))) {
      if (__truthy((sz >= 9))) {
        f = (-2);
      } else {
        f = 7;
      }
    } else {
      f = 10;
    }
    if (__truthy((ch === "B"))) {
      w[p] = f;
    } else {
      w[p] = (-f);
    }
  }
  var ps = __repeatFill(0, 400);
  for (const r of __pyIter(range0(19))) {
    var b = ((r + 1) * 20);
    var a = (r * 20);
    var rw = (r * 19);
    for (const c of __pyIter(range0(19))) {
      ps[((b + c) + 1)] = (((ps[(b + c)] + ps[((a + c) + 1)]) - ps[(a + c)]) + w[(rw + c)]);
    }
  }
  var c1a = [];
  var c1b = [];
  var c2a = [];
  var c2b = [];
  for (const i of __pyIter(range0(19))) {
    var x = (i - 1);
    if (__truthy((x < 0))) {
      x = 0;
    }
    c1a.push(x);
    var y = (i + 2);
    if (__truthy((y > 19))) {
      y = 19;
    }
    c1b.push(y);
    x = (i - 3);
    if (__truthy((x < 0))) {
      x = 0;
    }
    c2a.push(x);
    y = (i + 4);
    if (__truthy((y > 19))) {
      y = 19;
    }
    c2b.push(y);
  }
  var d = 0;
  for (const r of __pyIter(range0(19))) {
    var A1 = (c1a[r] * 20);
    var B1 = (c1b[r] * 20);
    var A2 = (c2a[r] * 20);
    var B2 = (c2b[r] * 20);
    rw = (r * 19);
    for (const c of __pyIter(range0(19))) {
      p = (rw + c);
      if (__truthy((cells[p] !== "."))) {
        x = w[p];
        if (__truthy((x > 0))) {
          d += 1;
        } else if (__truthy((x < 0))) {
          d -= 1;
        }
        continue;
      }
      var u = c1a[c];
      var v = c1b[c];
      var s = (2 * (((ps[(B1 + v)] - ps[(A1 + v)]) - ps[(B1 + u)]) + ps[(A1 + u)]));
      u = c2a[c];
      v = c2b[c];
      s += (((ps[(B2 + v)] - ps[(A2 + v)]) - ps[(B2 + u)]) + ps[(A2 + u)]);
      if (__truthy((s > 0))) {
        d += 1;
      } else if (__truthy((s < 0))) {
        d -= 1;
      }
    }
  }
  if (__truthy((color === "B"))) {
    return (d > 5);
  }
  return (d < 5);
}
