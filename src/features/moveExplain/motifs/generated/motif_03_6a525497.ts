// @ts-nocheck
/** 自動轉寫自 BinProp go/claude-opus-5：endangered-group liability advantage */
import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } from '../runtime';

export const motifMeta = {
  id: "6a525497e2eab082",
  name: "endangered-group liability advantage",
  nameZh: "危棋負擔較輕",
  description: "The evaluated side has less stone material in trouble than the opponent, counting groups down to two or fewer liberties plus groups sealed inside a small enclosed area with at most one eye.",
  descriptionZh: "評估方處於兩氣以下或小塊封閉無眼的棋串石數較對手少，危棋負擔較輕。",
  delta: 0.09903999999999996,
} as const;

export function evaluate(board_rows: string[], color: string): boolean {
  var N = 19;
  var opp = ((color === "B") ? "W" : "B");
  var g = board_rows;
  function nbs(r: any, c: any): any {
    var out = [];
    if (__truthy((r > 0))) {
      out.push([(r - 1), c]);
    }
    if (__truthy((r < (N - 1)))) {
      out.push([(r + 1), c]);
    }
    if (__truthy((c > 0))) {
      out.push([r, (c - 1)]);
    }
    if (__truthy((c < (N - 1)))) {
      out.push([r, (c + 1)]);
    }
    return out;
  }
  var seen = (__pyIter(range0(N))).map((_: any) => (__repeatFill(0, N)));
  var penm = 0;
  var peno = 0;
  for (const r0 of __pyIter(range0(N))) {
    for (const c0 of __pyIter(range0(N))) {
      var s = g[r0][c0];
      if (__truthy(((s === ".") || seen[r0][c0]))) {
        continue;
      }
      var stack = [[r0, c0]];
      seen[r0][c0] = 1;
      var sz = 0;
      var libs = new Set();
      while (__truthy(stack)) {
        var r;
        var c;
        [r, c] = stack.pop();
        sz += 1;
        for (const [nr, nc] of __pyIter(nbs(r, c))) {
          var t = g[nr][nc];
          if (__truthy((t === "."))) {
            libs.add(((nr * N) + nc));
          } else if (__truthy(((t === s) && (seen[nr][nc] === 0)))) {
            seen[nr][nc] = 1;
            stack.push([nr, nc]);
          }
        }
      }
      var L = len(libs);
      if (__truthy((L <= 1))) {
        var p = ((3 * sz) + 3);
      } else if (__truthy((L === 2))) {
        p = (2 * sz);
      } else if (__truthy(((L === 3) && (sz >= 4)))) {
        p = sz;
      } else {
        p = 0;
      }
      if (__truthy((s === color))) {
        penm += p;
      } else {
        peno += p;
      }
    }
  }
  function dead_area(att: any): any {
    var tot = 0;
    var vis = (__pyIter(range0(N))).map((_: any) => (__repeatFill(0, N)));
    for (const r0 of __pyIter(range0(N))) {
      for (const c0 of __pyIter(range0(N))) {
        if (__truthy((vis[r0][c0] || (g[r0][c0] === att)))) {
          continue;
        }
        var comp = [[r0, c0]];
        vis[r0][c0] = 1;
        var i = 0;
        while (__truthy((i < len(comp)))) {
          var r;
          var c;
          [r, c] = comp[i];
          i += 1;
          for (const [nr, nc] of __pyIter(nbs(r, c))) {
            if (__truthy(((vis[nr][nc] === 0) && (g[nr][nc] !== att)))) {
              vis[nr][nc] = 1;
              comp.push([nr, nc]);
            }
          }
        }
        if (__truthy((len(comp) > 20))) {
          continue;
        }
        var ns = 0;
        var ems = [];
        for (const [r, c] of __pyIter(comp)) {
          if (__truthy((g[r][c] === "."))) {
            ems.push([r, c]);
          } else {
            ns += 1;
          }
        }
        if (__truthy(((ns === 0) || (len(ems) > 5)))) {
          continue;
        }
        var es = new Set();
        for (const [r, c] of __pyIter(ems)) {
          es.add(((r * N) + c));
        }
        var done = new Set();
        var eyes = 0;
        for (const [r, c] of __pyIter(ems)) {
          var k = ((r * N) + c);
          if (__truthy(__contains(done, k))) {
            continue;
          }
          eyes += 1;
          var st = [[r, c]];
          done.add(k);
          while (__truthy(st)) {
            var rr;
            var cc;
            [rr, cc] = st.pop();
            for (const [nr, nc] of __pyIter(nbs(rr, cc))) {
              var kk = ((nr * N) + nc);
              if (__truthy((__contains(es, kk) && (!__contains(done, kk))))) {
                done.add(kk);
                st.push([nr, nc]);
              }
            }
          }
        }
        if (__truthy((eyes >= 2))) {
          continue;
        }
        tot += (len(comp) + ns);
      }
    }
    return tot;
  }
  penm += dead_area(opp);
  peno += dead_area(color);
  return (penm < peno);
}
