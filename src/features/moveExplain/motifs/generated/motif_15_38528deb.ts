// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：upper hand in the hottest local fight */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "38528deb1ac3cffe",
  name: "upper hand in the hottest local fight",
  nameZh: "最熱局部戰領先",
  description: "Locating the single seven-by-seven sector where the two armies are in the heaviest direct contact, the evaluated side is the one winning that main battlefield, judged by its stones there, the empty points its stones reach first through the local gaps, the eye-shaped points only it surrounds, the healthy backup stones it owns in the surrounding ring, and a penalty for its own chains squeezed down to two liberties or fewer.",
  descriptionZh: "找出接觸最密的七路區域，綜合子力、先手空點、眼形與後援；評估方贏得主戰場。",
  delta: 0.054159999999999986,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  if (__truthy(((len(board_rows) !== 19) || ((color !== "B") && (color !== "W"))))) {
    return false;
  }
  var g = [];
  for (const row of __pyIter(board_rows)) {
    if (__truthy((len(row) !== 19))) {
      return false;
    }
    g.push(...(row as any[]));
  }
  var opp = ((color === "B") ? "W" : "B");
  var nb = [];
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
    nb.push(l);
  }
  var cid = __repeatFill((-1), 361);
  var clib = [];
  for (const p of __pyIter(range0(361))) {
    var t = g[p];
    if (__truthy(((t === ".") || (cid[p] >= 0)))) {
      continue;
    }
    var k = len(clib);
    cid[p] = k;
    var st = [p];
    var lb = {  };
    var i = 0;
    while (__truthy((i < len(st)))) {
      var q = st[i];
      i += 1;
      for (const z of __pyIter(nb[q])) {
        var u = g[z];
        if (__truthy((u === "."))) {
          lb[z] = 1;
        } else if (__truthy(((u === t) && (cid[z] < 0)))) {
          cid[z] = k;
          st.push(z);
        }
      }
    }
    clib.push(len(lb));
  }
  var heat = __repeatFill(0, 361);
  var hs = 0;
  for (const p of __pyIter(range0(361))) {
    t = g[p];
    if (__truthy((t === "."))) {
      continue;
    }
    for (const z of __pyIter(nb[p])) {
      u = g[z];
      if (__truthy(((u !== ".") && (u !== t)))) {
        heat[p] = 1;
        hs += 1;
        break;
      }
    }
  }
  if (__truthy((hs < 6))) {
    return false;
  }
  var best = (-1);
  var br = 0;
  var bc = 0;
  for (const r0 of __pyIter(range0(13))) {
    for (const c0 of __pyIter(range0(13))) {
      var s = 0;
      for (const r of __pyIter(range2(r0, (r0 + 7)))) {
        var base = (r * 19);
        for (const c of __pyIter(range2(c0, (c0 + 7)))) {
          s += heat[(base + c)];
        }
      }
      if (__truthy((s > best))) {
        best = s;
        br = r0;
        bc = c0;
      }
    }
  }
  if (__truthy((best < 4))) {
    return false;
  }
  var inW = __repeatFill(false, 361);
  for (const r of __pyIter(range2(br, (br + 7)))) {
    base = (r * 19);
    for (const c of __pyIter(range2(bc, (bc + 7)))) {
      inW[(base + c)] = true;
    }
  }
  function dmap(t: any): any {
    var d = __repeatFill(9, 361);
    var q = [];
    for (const p of __pyIter(range0(361))) {
      if (__truthy((inW[p] && (g[p] === t)))) {
        d[p] = 0;
        q.push(p);
      }
    }
    var i = 0;
    while (__truthy((i < len(q)))) {
      var x = q[i];
      i += 1;
      var dx = d[x];
      if (__truthy((dx >= 3))) {
        continue;
      }
      for (const z of __pyIter(nb[x])) {
        if (__truthy((inW[z] && (g[z] === ".") && (d[z] > (dx + 1))))) {
          d[z] = (dx + 1);
          q.push(z);
        }
      }
    }
    return d;
  }
  var dm = dmap(color);
  var py_do = dmap(opp);
  var sm = 0.0;
  var so = 0.0;
  var exm = 0.0;
  var exo = 0.0;
  var eym = 0.0;
  var eyo = 0.0;
  var tm = 0.0;
  var to = 0.0;
  for (const p of __pyIter(range0(361))) {
    if (__truthy((!inW[p]))) {
      continue;
    }
    u = g[p];
    if (__truthy((u === "."))) {
      var a = dm[p];
      var b = py_do[p];
      if (__truthy((a < b))) {
        exm += 1.0;
      } else if (__truthy((b < a))) {
        exo += 1.0;
      }
      var am = true;
      var ao = true;
      for (const z of __pyIter(nb[p])) {
        var v = g[z];
        if (__truthy((v !== color))) {
          am = false;
        }
        if (__truthy((v !== opp))) {
          ao = false;
        }
      }
      if (__truthy(am)) {
        eym += 1.0;
      } else if (__truthy(ao)) {
        eyo += 1.0;
      }
    } else {
      var L = clib[cid[p]];
      if (__truthy((L <= 1))) {
        var w = 2.5;
      } else if (__truthy((L === 2))) {
        w = 1.2;
      } else {
        w = 0.0;
      }
      if (__truthy((u === color))) {
        sm += 1.0;
        tm += w;
      } else {
        so += 1.0;
        to += w;
      }
    }
  }
  var rm = 0.0;
  var ro = 0.0;
  for (const r of __pyIter(range2((br - 3), (br + 10)))) {
    if (__truthy(((r < 0) || (r > 18)))) {
      continue;
    }
    base = (r * 19);
    for (const c of __pyIter(range2((bc - 3), (bc + 10)))) {
      if (__truthy(((c < 0) || (c > 18)))) {
        continue;
      }
      var p = (base + c);
      if (__truthy(inW[p])) {
        continue;
      }
      u = g[p];
      if (__truthy((u === "."))) {
        continue;
      }
      if (__truthy((clib[cid[p]] < 3))) {
        continue;
      }
      if (__truthy((u === color))) {
        rm += 1.0;
      } else {
        ro += 1.0;
      }
    }
  }
  var mine = ((((sm + exm) + (1.2 * eym)) - tm) + (0.35 * rm));
  var theirs = ((((so + exo) + (1.2 * eyo)) - to) + (0.35 * ro));
  var den = ((Math.abs(mine) + Math.abs(theirs)) + 8.0);
  var rel = ((mine - theirs) / den);
  if (__truthy((color === "B"))) {
    return (rel > 0.04);
  }
  return (rel > (-0.04));
}
