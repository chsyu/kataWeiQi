// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：komi-aware dilation-erosion area lead */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "f6c93637a3a86ca1",
  name: "komi-aware dilation-erosion area lead",
  nameZh: "貼目感知膨脹侵蝕領先",
  description: "After turning groups in atari and eyeless sealed-in groups into captures, a dilation/erosion influence map shows the evaluated side holding enough board area to be ahead once the komi White receives is accounted for.",
  descriptionZh: "先處理被吃與無眼封閉棋串，再以膨脹／侵蝕勢力圖計算；評估方在貼目後領先。",
  delta: 0.07949,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  var N = 19;
  var g = (__pyIter(board_rows)).map((row: any) => (Array.from(__pyIter(row))));
  var nb = [];
  for (const r of __pyIter(range0(N))) {
    for (const c of __pyIter(range0(N))) {
      var t = [];
      if (__truthy((r > 0))) {
        t.push((((r - 1) * N) + c));
      }
      if (__truthy((r < (N - 1)))) {
        t.push((((r + 1) * N) + c));
      }
      if (__truthy((c > 0))) {
        t.push((((r * N) + c) - 1));
      }
      if (__truthy((c < (N - 1)))) {
        t.push((((r * N) + c) + 1));
      }
      nb.push(t);
    }
  }
  function gv(p: any): any {
    return g[Math.floor((p) / (N))][(p % N)];
  }
  var flips = [];
  var seen = __repeatFill(0, 361);
  for (const s of __pyIter(range0(361))) {
    var ch = gv(s);
    if (__truthy(((ch === ".") || seen[s]))) {
      continue;
    }
    var comp = [s];
    seen[s] = 1;
    var libs = new Set();
    var i = 0;
    while (__truthy((i < len(comp)))) {
      var p = comp[i];
      i += 1;
      for (const q of __pyIter(nb[p])) {
        t = gv(q);
        if (__truthy((t === "."))) {
          libs.add(q);
        } else if (__truthy(((t === ch) && (!seen[q])))) {
          seen[q] = 1;
          comp.push(q);
        }
      }
    }
    if (__truthy((len(libs) <= 1))) {
      var o = ((ch === "B") ? "W" : "B");
      for (const p of __pyIter(comp)) {
        flips.push([p, o]);
      }
    }
  }
  for (const att of __pyIter(["B", "W"])) {
    var vis = __repeatFill(0, 361);
    for (const s of __pyIter(range0(361))) {
      if (__truthy((vis[s] || (gv(s) === att)))) {
        continue;
      }
      comp = [s];
      vis[s] = 1;
      i = 0;
      while (__truthy((i < len(comp)))) {
        p = comp[i];
        i += 1;
        for (const q of __pyIter(nb[p])) {
          if (__truthy(((!vis[q]) && (gv(q) !== att)))) {
            vis[q] = 1;
            comp.push(q);
          }
        }
      }
      if (__truthy((len(comp) > 22))) {
        continue;
      }
      var st = [];
      var em = [];
      for (const p of __pyIter(comp)) {
        if (__truthy((gv(p) === "."))) {
          em.push(p);
        } else {
          st.push(p);
        }
      }
      if (__truthy(((!st) || (len(em) > 5)))) {
        continue;
      }
      var es = new Set(em);
      var done = new Set();
      var eyes = 0;
      for (const p of __pyIter(em)) {
        if (__truthy(__contains(done, p))) {
          continue;
        }
        eyes += 1;
        var stk = [p];
        done.add(p);
        while (__truthy(stk)) {
          var x = stk.pop();
          for (const q of __pyIter(nb[x])) {
            if (__truthy((__contains(es, q) && (!__contains(done, q))))) {
              done.add(q);
              stk.push(q);
            }
          }
        }
      }
      if (__truthy((eyes >= 2))) {
        continue;
      }
      for (const p of __pyIter(st)) {
        flips.push([p, att]);
      }
    }
  }
  for (const [p, ch] of __pyIter(flips)) {
    g[Math.floor((p) / (N))][(p % N)] = ch;
  }
  var v = __repeatFill(0, 361);
  for (const p of __pyIter(range0(361))) {
    ch = gv(p);
    if (__truthy((ch === "B"))) {
      v[p] = 64;
    } else if (__truthy((ch === "W"))) {
      v[p] = (-64);
    }
  }
  for (const _ of __pyIter(range0(5))) {
    var nv = [...v];
    for (const p of __pyIter(range0(361))) {
      var cur = v[p];
      var pos = 0;
      var neg = 0;
      for (const q of __pyIter(nb[p])) {
        x = v[q];
        if (__truthy((x > 0))) {
          pos += 1;
        } else if (__truthy((x < 0))) {
          neg += 1;
        }
      }
      if (__truthy(((cur >= 0) && (neg === 0)))) {
        nv[p] = (cur + pos);
      } else if (__truthy(((cur <= 0) && (pos === 0)))) {
        nv[p] = (cur - neg);
      }
    }
    v = nv;
  }
  for (const _ of __pyIter(range0(21))) {
    nv = [...v];
    var moved = 0;
    for (const p of __pyIter(range0(361))) {
      cur = v[p];
      if (__truthy((cur === 0))) {
        continue;
      }
      var k = 0;
      if (__truthy((cur > 0))) {
        for (const q of __pyIter(nb[p])) {
          if (__truthy((v[q] <= 0))) {
            k += 1;
          }
        }
        if (__truthy((cur > k))) {
          nv[p] = (cur - k);
        } else {
          nv[p] = 0;
        }
      } else {
        for (const q of __pyIter(nb[p])) {
          if (__truthy((v[q] >= 0))) {
            k += 1;
          }
        }
        if (__truthy(((-cur) > k))) {
          nv[p] = (cur + k);
        } else {
          nv[p] = 0;
        }
      }
      if (__truthy((nv[p] !== cur))) {
        moved = 1;
      }
    }
    v = nv;
    if (__truthy((!moved))) {
      break;
    }
  }
  var bp = 0;
  var wp = 0;
  for (const x of __pyIter(v)) {
    if (__truthy((x > 0))) {
      bp += 1;
    } else if (__truthy((x < 0))) {
      wp += 1;
    }
  }
  var lead = (bp - wp);
  if (__truthy((color === "B"))) {
    return (lead > 5);
  }
  return (lead < 5);
}
