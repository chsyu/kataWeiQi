// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：army health ledger away from territory */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "b42fe5d238470a2f",
  name: "army health ledger away from territory",
  nameZh: "軍勢健康帳領先",
  description: "Setting territory and influence aside and scoring only raw army health - prisoners taken once the turn parity is corrected, stone mass squeezed into chains with two liberties or fewer, average breathing room per stone, finished eye points, and the share of stones reduced to crawling on the first two lines - the evaluated side leads the opponent on this combined ledger once the komi White receives is allowed for.",
  descriptionZh: "不看領地、只比軍隊健康：提子、短氣棋串、平均氣、真眼與低線比例；評估方在此帳上領先。",
  delta: 0.10649999999999998,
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
  var cells = [];
  for (const row of __pyIter(board_rows)) {
    for (const ch of __pyIter(row)) {
      cells.push(ch);
    }
  }
  var NB = [];
  var DG = [];
  for (const i of __pyIter(range0(361))) {
    var r = Math.floor((i) / (19));
    var c = (i - (19 * r));
    var l = [];
    if (__truthy(r)) {
      l.push((i - 19));
    }
    if (__truthy((r < 18))) {
      l.push((i + 19));
    }
    if (__truthy(c)) {
      l.push((i - 1));
    }
    if (__truthy((c < 18))) {
      l.push((i + 1));
    }
    NB.push(l);
    var d = [];
    if (__truthy((r && c))) {
      d.push((i - 20));
    }
    if (__truthy((r && (c < 18)))) {
      d.push((i - 18));
    }
    if (__truthy(((r < 18) && c))) {
      d.push((i + 18));
    }
    if (__truthy(((r < 18) && (c < 18)))) {
      d.push((i + 20));
    }
    DG.push(d);
  }
  var ns = { ["B"]: 0, ["W"]: 0 };
  var tl = { ["B"]: 0, ["W"]: 0 };
  var tight = { ["B"]: 0.0, ["W"]: 0.0 };
  var low = { ["B"]: 0, ["W"]: 0 };
  var eyes = { ["B"]: 0, ["W"]: 0 };
  var cid = __repeatFill((-1), 361);
  var nk = 0;
  for (const i of __pyIter(range0(361))) {
    var col = cells[i];
    if (__truthy(((col === ".") || (cid[i] >= 0)))) {
      continue;
    }
    var k = nk;
    nk += 1;
    cid[i] = k;
    var stk = [i];
    var sz = 0;
    var lb = new Set();
    while (__truthy(stk)) {
      var x = stk.pop();
      sz += 1;
      for (const y of __pyIter(NB[x])) {
        var t = cells[y];
        if (__truthy((t === "."))) {
          lb.add(y);
        } else if (__truthy(((t === col) && (cid[y] < 0)))) {
          cid[y] = k;
          stk.push(y);
        }
      }
    }
    var nl = len(lb);
    ns[col] += sz;
    tl[col] += nl;
    if (__truthy((nl <= 1))) {
      tight[col] += ((2.0 * sz) + 3.0);
    } else if (__truthy((nl === 2))) {
      tight[col] += ((1.0 * sz) + 1.0);
    }
  }
  for (const i of __pyIter(range0(361))) {
    var ch = cells[i];
    r = Math.floor((i) / (19));
    c = (i - (19 * r));
    if (__truthy((ch !== "."))) {
      var m = r;
      if (__truthy((c < m))) {
        m = c;
      }
      if (__truthy(((18 - r) < m))) {
        m = (18 - r);
      }
      if (__truthy(((18 - c) < m))) {
        m = (18 - c);
      }
      if (__truthy((m <= 1))) {
        low[ch] += 1;
      }
      continue;
    }
    var nb = NB[i];
    col = cells[nb[0]];
    if (__truthy((col === "."))) {
      continue;
    }
    var ok = true;
    for (const y of __pyIter(nb)) {
      if (__truthy((cells[y] !== col))) {
        ok = false;
        break;
      }
    }
    if (__truthy((!ok))) {
      continue;
    }
    var oc = ((col === "B") ? "W" : "B");
    var dg = DG[i];
    var bad = 0;
    for (const y of __pyIter(dg)) {
      if (__truthy((cells[y] === oc))) {
        bad += 1;
      }
    }
    if (__truthy(((bad === 0) || ((bad <= 1) && (len(dg) === 4))))) {
      eyes[col] += 1;
    }
  }
  if (__truthy((((ns["B"] + ns["W"]) < 24) || (ns[color] < 6) || (ns[opp] < 6)))) {
    return false;
  }
  function cl(x: any): any {
    if (__truthy((x > 1.0))) {
      return 1.0;
    }
    if (__truthy((x < (-1.0)))) {
      return (-1.0);
    }
    return x;
  }
  if (__truthy((color === "B"))) {
    var lead = (ns["B"] - ns["W"]);
  } else {
    lead = ((ns["W"] - ns["B"]) + 1);
  }
  var s = (0.7 * cl((lead / 8.0)));
  s += (0.9 * cl(((tight[opp] - tight[color]) / 14.0)));
  s += (0.8 * cl((((tl[color] / ns[color]) - (tl[opp] / ns[opp])) / 0.5)));
  s += (0.7 * cl(((eyes[color] - eyes[opp]) / 3.0)));
  s += (0.7 * cl((((low[opp] / ns[opp]) - (low[color] / ns[color])) / 0.12)));
  if (__truthy((color === "W"))) {
    return (s > (-0.35));
  }
  return (s > 0.35);
}
