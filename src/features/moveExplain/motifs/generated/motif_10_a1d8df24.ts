// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：attacking threat initiative */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "a1d8df2475ec2fa5",
  name: "attacking threat initiative",
  nameZh: "攻擊威脅主動權",
  description: "Scanning every empty point as a possible attacking move, the evaluated side owns clearly more safe forcing plays than the opponent - points where a stone that itself keeps two or more liberties would capture, atari or squeeze an eyeless enemy chain that is short of liberties, with extra credit for points hitting two enemy chains at once - so the evaluated side holds the fighting initiative while the opponent is the one whose chains constantly need answers.",
  descriptionZh: "掃描可安全叫吃、緊氣或夾擊無眼短氣棋串的點；評估方這類強制手段明顯較多。",
  delta: 0.06342000000000003,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  if (__truthy((len(board_rows) !== 19))) {
    return false;
  }
  var pad = [("#" * 21)];
  for (const row of __pyIter(board_rows)) {
    if (__truthy((len(row) !== 19))) {
      return false;
    }
    pad.push((("#" + row) + "#"));
  }
  pad.push(("#" * 21));
  var cells = (pad as any[]).join("" as any);
  var D = [(-21), 21, (-1), 1];
  var gid = __repeatFill((-1), 441);
  var libs = [];
  var eyes = [];
  var col = [];
  for (const s of __pyIter(range0(441))) {
    var ch = cells[s];
    if (__truthy(((ch !== "B") && (ch !== "W")))) {
      continue;
    }
    if (__truthy((gid[s] >= 0))) {
      continue;
    }
    var k = len(col);
    gid[s] = k;
    var comp = [s];
    var i = 0;
    var ls = {  };
    while (__truthy((i < len(comp)))) {
      var p = comp[i];
      i += 1;
      for (const d of __pyIter(D)) {
        var q = (p + d);
        var t = cells[q];
        if (__truthy((t === "."))) {
          ls[q] = 1;
        } else if (__truthy(((t === ch) && (gid[q] < 0)))) {
          gid[q] = k;
          comp.push(q);
        }
      }
    }
    var ey = 0;
    for (const q of __pyIter(ls)) {
      var f = true;
      for (const e of __pyIter(D)) {
        var u = cells[(q + e)];
        if (__truthy(((u !== ch) && (u !== "#")))) {
          f = false;
          break;
        }
      }
      if (__truthy(f)) {
        ey += 1;
      }
    }
    libs.push(ls);
    eyes.push(ey);
    col.push(ch);
  }
  var tB = 0.0;
  var tW = 0.0;
  for (const p of __pyIter(range0(441))) {
    if (__truthy((cells[p] !== "."))) {
      continue;
    }
    var gb = [];
    var gw = [];
    for (const d of __pyIter(D)) {
      q = (p + d);
      t = cells[q];
      if (__truthy((t === "B"))) {
        k = gid[q];
        if (__truthy((!__contains(gb, k)))) {
          gb.push(k);
        }
      } else if (__truthy((t === "W"))) {
        k = gid[q];
        if (__truthy((!__contains(gw, k)))) {
          gw.push(k);
        }
      }
    }
    if (__truthy(((!gb) && (!gw)))) {
      continue;
    }
    for (const atk of __pyIter([0, 1])) {
      if (__truthy((atk === 0))) {
        var mine = gb;
        var foe = gw;
      } else {
        mine = gw;
        foe = gb;
      }
      if (__truthy((!foe))) {
        continue;
      }
      var thr = 0.0;
      var nthr = 0;
      var ncap = 0;
      for (const k of __pyIter(foe)) {
        var L = len(libs[k]);
        if (__truthy((L === 1))) {
          ncap += 1;
          continue;
        }
        if (__truthy((eyes[k] >= 2))) {
          continue;
        }
        if (__truthy((L === 2))) {
          thr += 0.9;
          nthr += 1;
        } else if (__truthy((L === 3))) {
          thr += 0.35;
          nthr += 1;
        } else if (__truthy((L === 4))) {
          thr += 0.12;
        }
      }
      if (__truthy(((ncap === 0) && (thr === 0.0)))) {
        continue;
      }
      var nl = {  };
      for (const d of __pyIter(D)) {
        q = (p + d);
        if (__truthy((cells[q] === "."))) {
          nl[q] = 1;
        }
      }
      for (const k of __pyIter(mine)) {
        for (const q of __pyIter(libs[k])) {
          if (__truthy((q !== p))) {
            nl[q] = 1;
          }
        }
      }
      var nlib = len(nl);
      var v = 0.0;
      if (__truthy((ncap > 0))) {
        if (__truthy((ncap > 2))) {
          ncap = 2;
        }
        v += (1.2 * ncap);
      }
      if (__truthy((nlib >= 3))) {
        v += thr;
      } else if (__truthy((nlib === 2))) {
        v += (0.5 * thr);
      }
      if (__truthy(((nthr >= 2) && (nlib >= 2)))) {
        v += 0.8;
      }
      if (__truthy((v <= 0.0))) {
        continue;
      }
      if (__truthy((atk === 0))) {
        tB += v;
      } else {
        tW += v;
      }
    }
  }
  if (__truthy((color === "B"))) {
    var tm = tB;
    var to = tW;
    var th = 0.04;
  } else {
    tm = tW;
    to = tB;
    th = (-0.04);
  }
  return (((tm - to) / ((tm + to) + 3.0)) > th);
}
