// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：ladder chase reading of two-liberty chains */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "848c7479a3fa22f5",
  name: "ladder chase reading of two-liberty chains",
  nameZh: "兩氣征子追逐較優",
  description: "Playing out a forced capture chase for every chain that stands on exactly two liberties - repeated atari, forced extension, intervening captures and nearby friendly stones acting as ladder breakers all simulated - a larger share of the opponent two-liberty stone mass is caught by force than of the evaluated side own, so it is the evaluated side pressed chains that can still run out.",
  descriptionZh: "模擬兩氣棋串的強制緊氣追逐；對手被征住的兩氣石數比例高於己方。",
  delta: 0.055969999999999964,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  if (__truthy(((len(board_rows) !== 19) || ((color !== "B") && (color !== "W"))))) {
    return false;
  }
  var base = [];
  for (const r of __pyIter(range0(19))) {
    var row = board_rows[r];
    if (__truthy((len(row) !== 19))) {
      return false;
    }
    base.push(...(row as any[]));
  }
  var NB = [];
  for (const p of __pyIter(range0(361))) {
    var r = Math.floor((p) / (19));
    var c = (p - (r * 19));
    var l = [];
    if (__truthy((r > 0))) {
      l.push((p - 19));
    }
    if (__truthy((r < 18))) {
      l.push((p + 19));
    }
    if (__truthy((c > 0))) {
      l.push((p - 1));
    }
    if (__truthy((c < 18))) {
      l.push((p + 1));
    }
    NB.push(l);
  }
  function chain(bd: any, p: any): any {
    var t = bd[p];
    var st = [p];
    var mk = { [p]: 1 };
    var lb = {  };
    var i = 0;
    while (__truthy((i < len(st)))) {
      var q = st[i];
      i += 1;
      for (const z of __pyIter(NB[q])) {
        var u = bd[z];
        if (__truthy((u === "."))) {
          lb[z] = 1;
        } else if (__truthy(((u === t) && (!__contains(mk, z))))) {
          mk[z] = 1;
          st.push(z);
        }
      }
    }
    return [st, Array.from(__pyIter(lb)), mk];
  }
  function place(bd: any, p: any, t: any): any {
    var o = ((t === "W") ? "B" : "W");
    bd[p] = t;
    var cap = 0;
    for (const z of __pyIter(NB[p])) {
      if (__truthy((bd[z] !== o))) {
        continue;
      }
      var free = 0;
      for (const y of __pyIter(NB[z])) {
        if (__truthy((bd[y] === "."))) {
          free = 1;
          break;
        }
      }
      if (__truthy(free)) {
        continue;
      }
      var st;
      var lb;
      var mk;
      [st, lb, mk] = chain(bd, z);
      if (__truthy((!lb))) {
        for (const q of __pyIter(st)) {
          bd[q] = ".";
        }
        cap += len(st);
      }
    }
    for (const y of __pyIter(NB[p])) {
      if (__truthy((bd[y] === "."))) {
        return cap;
      }
    }
    [st, lb, mk] = chain(bd, p);
    if (__truthy((!lb))) {
      bd[p] = ".";
      return (-1);
    }
    return cap;
  }
  function esc(bd: any, dp: any, D: any, mk: any): any {
    var v = 0;
    for (const z of __pyIter(NB[dp])) {
      var u = bd[z];
      if (__truthy((u === "."))) {
        v += 1;
      } else if (__truthy(((u === D) && (!__contains(mk, z))))) {
        v += 3;
      }
    }
    return v;
  }
  function caught(p: any, A: any, D: any): any {
    var bd = [...base];
    for (const step of __pyIter(range0(18))) {
      var st;
      var lb;
      var mk;
      [st, lb, mk] = chain(bd, p);
      var n = len(lb);
      if (__truthy((n === 0))) {
        return 1;
      }
      if (__truthy((n >= 3))) {
        return 0;
      }
      if (__truthy((n === 1))) {
        if (__truthy((place(bd, lb[0], A) < 0))) {
          return 0;
        }
        return 1;
      }
      var a = lb[0];
      var b = lb[1];
      if (__truthy((esc(bd, b, D, mk) <= esc(bd, a, D, mk)))) {
        var ap = a;
        var other = b;
      } else {
        ap = b;
        other = a;
      }
      var c = place(bd, ap, A);
      if (__truthy((c < 0))) {
        ap = other;
        c = place(bd, ap, A);
        if (__truthy((c < 0))) {
          return 0;
        }
      }
      if (__truthy((c > 0))) {
        continue;
      }
      var ast;
      var alb;
      var amk;
      [ast, alb, amk] = chain(bd, ap);
      if (__truthy((len(alb) <= 1))) {
        return 0;
      }
      var st2;
      var lb2;
      var mk2;
      [st2, lb2, mk2] = chain(bd, p);
      if (__truthy((len(lb2) === 0))) {
        return 1;
      }
      if (__truthy((len(lb2) >= 2))) {
        continue;
      }
      var c2 = place(bd, lb2[0], D);
      if (__truthy((c2 < 0))) {
        return 1;
      }
      if (__truthy((c2 > 0))) {
        return 0;
      }
    }
    return 0;
  }
  var tg = { ["B"]: [], ["W"]: [] };
  var seen = __repeatFill(0, 361);
  for (const p of __pyIter(range0(361))) {
    var t = base[p];
    if (__truthy(((t === ".") || seen[p]))) {
      continue;
    }
    var st;
    var lb;
    var mk;
    [st, lb, mk] = chain(base, p);
    for (const q of __pyIter(st)) {
      seen[q] = 1;
    }
    if (__truthy((len(lb) !== 2))) {
      continue;
    }
    var ne = 0;
    for (const z of __pyIter(lb)) {
      var solid = 1;
      for (const y of __pyIter(NB[z])) {
        if (__truthy((base[y] !== t))) {
          solid = 0;
          break;
        }
      }
      if (__truthy(solid)) {
        ne += 1;
      }
    }
    if (__truthy((ne >= 2))) {
      continue;
    }
    var sz = len(st);
    if (__truthy((sz > 12))) {
      sz = 12;
    }
    tg[t].push([sz, p]);
  }
  var res = {  };
  for (const D of __pyIter(["B", "W"])) {
    var A = ((D === "B") ? "W" : "B");
    var lst = tg[D];
    lst.sort((a:any,b:any)=>a===b?0:(a>b?1:-1));
    lst.reverse();
    var m = 0;
    var d = 0;
    var cnt = 0;
    for (const [sz, p] of __pyIter(lst)) {
      if (__truthy((cnt >= 6))) {
        break;
      }
      cnt += 1;
      m += sz;
      if (__truthy(caught(p, A, D))) {
        d += sz;
      }
    }
    res[D] = [m, d];
  }
  var opp = ((color === "B") ? "W" : "B");
  var mMe;
  var dMe;
  [mMe, dMe] = res[color];
  var mOp;
  var dOp;
  [mOp, dOp] = res[opp];
  if (__truthy(((mMe <= 0) || (mOp <= 0)))) {
    return false;
  }
  return ((dOp * mMe) > (dMe * mOp));
}
