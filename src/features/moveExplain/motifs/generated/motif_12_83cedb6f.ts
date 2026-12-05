// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：connection integrity versus severable seams */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "83cedb6ff4ca47ab",
  name: "connection integrity versus severable seams",
  nameZh: "連接完整度較佳",
  description: "Stone for stone the evaluated side hangs together better than the opponent: more pairs of its separate chains are welded by two or more shared connecting points that no single enemy move can sever, fewer of its chain pairs (especially short-of-liberty ones) hang on a single seam where an enemy stone could safely wedge in and split them, and fewer of its stones are squeezed with two or more enemy stones in direct contact.",
  descriptionZh: "評估方雙連點較多、單縫可切斷處較少，且直接接觸受壓的子較少。",
  delta: 0.05862999999999996,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  if (__truthy(((len(board_rows) !== 19) || ((color !== "B") && (color !== "W"))))) {
    return false;
  }
  var S = 23;
  var cells = __repeatFill("#", (S * S));
  var pts = [];
  for (const r of __pyIter(range0(19))) {
    var row = board_rows[r];
    if (__truthy((len(row) !== 19))) {
      return false;
    }
    var b = (((r + 2) * S) + 2);
    for (const c of __pyIter(range0(19))) {
      cells[(b + c)] = row[c];
      pts.push((b + c));
    }
  }
  var D = [(-S), S, (-1), 1];
  var gid = __repeatFill((-1), (S * S));
  var glib = [];
  var gsz = [];
  for (const p of __pyIter(pts)) {
    var ch = cells[p];
    if (__truthy(((ch === ".") || (gid[p] >= 0)))) {
      continue;
    }
    var k = len(glib);
    gid[p] = k;
    var st = [p];
    var i = 0;
    var lb = {  };
    while (__truthy((i < len(st)))) {
      var q = st[i];
      i += 1;
      for (const d of __pyIter(D)) {
        var z = (q + d);
        var t = cells[z];
        if (__truthy((t === "."))) {
          lb[z] = 1;
        } else if (__truthy(((t === ch) && (gid[z] < 0)))) {
          gid[z] = k;
          st.push(z);
        }
      }
    }
    glib.push(len(lb));
    gsz.push(len(st));
  }
  var pb = {  };
  var pw = {  };
  var nB = 0;
  var nW = 0;
  var preB = 0;
  var preW = 0;
  for (const p of __pyIter(pts)) {
    t = cells[p];
    if (__truthy((t === "."))) {
      var gb = [];
      var gw = [];
      for (const d of __pyIter(D)) {
        z = (p + d);
        var u = cells[z];
        if (__truthy((u === "B"))) {
          k = gid[z];
          if (__truthy((!__contains(gb, k)))) {
            gb.push(k);
          }
        } else if (__truthy((u === "W"))) {
          k = gid[z];
          if (__truthy((!__contains(gw, k)))) {
            gw.push(k);
          }
        }
      }
      for (const [lst, dd] of __pyIter([[gb, pb], [gw, pw]])) {
        var m = len(lst);
        if (__truthy((m < 2))) {
          continue;
        }
        for (const a of __pyIter(range0((m - 1)))) {
          for (const b2 of __pyIter(range2((a + 1), m))) {
            var x = lst[a];
            var y = lst[b2];
            if (__truthy((x > y))) {
              [x, y] = [y, x];
            }
            var key = ((x * 400) + y);
            var e = (dd as any)[key];
            if (__truthy((e === null))) {
              dd[key] = [1, p];
            } else {
              e[0] += 1;
            }
          }
        }
      }
    } else if (__truthy((t === "B"))) {
      nB += 1;
      e = 0;
      for (const d of __pyIter(D)) {
        if (__truthy((cells[(p + d)] === "W"))) {
          e += 1;
        }
      }
      if (__truthy((e >= 2))) {
        preB += 1;
      }
    } else if (__truthy((t === "W"))) {
      nW += 1;
      e = 0;
      for (const d of __pyIter(D)) {
        if (__truthy((cells[(p + d)] === "B"))) {
          e += 1;
        }
      }
      if (__truthy((e >= 2))) {
        preW += 1;
      }
    }
  }
  if (__truthy(((nB < 10) || (nW < 10)))) {
    return false;
  }
  var res = [];
  for (const [dd, foe] of __pyIter([[pb, "W"], [pw, "B"]])) {
    var link = 0.0;
    var cut = 0.0;
    for (const key of __pyIter(dd)) {
      e = dd[key];
      var a = Math.floor((key) / (400));
      var b3 = (key - (a * 400));
      var lo = ((glib[a] < glib[b3]) ? glib[a] : glib[b3]);
      var sm = ((gsz[a] < gsz[b3]) ? gsz[a] : gsz[b3]);
      if (__truthy((e[0] >= 2))) {
        link += 1.0;
        continue;
      }
      var p = e[1];
      var emp = 0;
      var mx = 0;
      var hf = 0;
      for (const d of __pyIter(D)) {
        u = cells[(p + d)];
        if (__truthy((u === "."))) {
          emp += 1;
        } else if (__truthy((u === foe))) {
          hf = 1;
          var lb2 = glib[gid[(p + d)]];
          if (__truthy((lb2 > mx))) {
            mx = lb2;
          }
        }
      }
      if (__truthy(((hf === 0) || (((emp + mx) - 1) < 2)))) {
        link += 0.5;
        continue;
      }
      if (__truthy((lo <= 2))) {
        var w = 2.0;
      } else if (__truthy((lo === 3))) {
        w = 1.4;
      } else {
        w = 0.6;
      }
      if (__truthy((sm === 1))) {
        w *= 0.7;
      }
      cut += w;
    }
    res.push([link, cut]);
  }
  var lB;
  var cB;
  [lB, cB] = res[0];
  var lW;
  var cW;
  [lW, cW] = res[1];
  var vB = (((lB - (1.4 * cB)) - (0.5 * preB)) / nB);
  var vW = (((lW - (1.4 * cW)) - (0.5 * preW)) / nW);
  if (__truthy((color === "B"))) {
    return (vB > vW);
  }
  return (vW > vB);
}
