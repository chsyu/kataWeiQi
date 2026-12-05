#!/usr/bin/env python3
"""將 BinProp go/claude-opus-5 高 delta motifs 轉成 TypeScript（函式作用域 let + @ts-nocheck）。"""
from __future__ import annotations

import ast
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MOTIFS_JSON = ROOT / "scripts" / "binprop-top15.json"
OUT_DIR = ROOT / "src" / "features" / "moveExplain" / "motifs" / "generated"
CATALOG = ROOT / "src" / "features" / "moveExplain" / "motifs" / "catalog.ts"
RUNTIME = ROOT / "src" / "features" / "moveExplain" / "motifs" / "runtime.ts"

# 顯示給棋手的用語（勿直譯演算法術語）。tuple = (nameEn, descEn, nameZh, descZh)
PLAYER_COPY = {
    "multi-scale box-majority area lead": (
        "Better territory outlook",
        "After this move, your groups look healthier and nearby empty points are more likely to become yours; the board feels thicker in territory.",
        "實地較樂觀",
        "這手之後己方棋形較健康，近處的空也較容易算成己方；盤面實地看起來更厚。",
    ),
    "army health ledger away from territory": (
        "Healthier shape",
        "Setting territory aside: captures, liberties, eyes, and whether stones crawl on the edge. This line leaves your army healthier overall.",
        "棋形較厚",
        "先不談圍空，比誰比較健康：提子、氣、眼位、是否趴在低位。這手讓己方整體更穩。",
    ),
    "endangered-group liability advantage": (
        "Fewer weak groups",
        "You have less stone mass in atari-like or sealed eyeless trouble than the opponent, so life-and-death pressure is lighter.",
        "危棋較少",
        "己方短氣、被關在小地方幾乎沒眼的棋比較少，治孤壓力比對手輕。",
    ),
    "blocked sight-line territory lead": (
        "More effective enclosure",
        "Looking out from empty points, friendly stones tend to appear first, so more space reads as yours after this move.",
        "圍空較有效",
        "從空點看出去，先碰到的多半是己方的棋，空比較容易算己方；這手後實地更樂觀。",
    ),
    "parity-corrected prisoner material lead": (
        "Lead in captures",
        "After allowing for who is to play, you have taken at least one more prisoner than you lost — a material edge.",
        "提子較多",
        "算上行棋先後後，己方至少多提一子，子力／材料較佔優。",
    ),
    "komi-aware dilation-erosion area lead": (
        "Wider influence",
        "After resolving captures of dead-looking groups, your sphere of control still looks larger once komi is counted.",
        "勢力較大",
        "危棋吃乾淨後看勢力消長，己方可控制的範圍在貼目後仍比較大。",
    ),
    "consolidated main framework versus scattered orphan stones": (
        "More connected framework",
        "More of your stones sit in one or two big frameworks; fewer orphans. This line builds a block while the other stays scattered.",
        "棋筋集中、散子少",
        "己方子力多連成一兩個大陣，孤子散子較少；這手比較成塊，對手較散。",
    ),
    "locally besieged stone mass": (
        "Less locally surrounded",
        "Fewer of your stones are pressed or surrounded nearby; you are less often under local siege.",
        "較少被局部圍困",
        "己方在近處被壓住、圍住的子比較少，比較不會一塊一塊挨打。",
    ),
    "wall share of contested open areas": (
        "Longer wall on open space",
        "On undecided areas both sides touch, your healthy wall is longer, so you are likelier to take that space.",
        "爭議空外勢較長",
        "雙方都碰到的未定空，己方外勢（牆）較長，較有機會拿到那塊空。",
    ),
    "attacking threat initiative": (
        "Attacking initiative",
        "You have more safe forcing plays — atari, squeezing liberties, or hitting two weak groups — so the opponent answers more often.",
        "攻擊主動權",
        "己方較多可安心叫吃、緊氣、夾擊對方無眼短氣棋的手段，對手較常要應。",
    ),
    "ray-enclosure surrounded material balance": (
        "Less enclosed material",
        "A smaller share of your stones sits inside groups the opponent has wrapped; less of your army is swallowed whole.",
        "被包圍的子較少",
        "己方落在被對方包住的棋裡的子比例較低，比較不容易整塊被吞。",
    ),
    "connection integrity versus severable seams": (
        "Sounder connections",
        "More double connections, fewer single cuts the opponent can play into, and less direct contact pressure — your shape hangs together.",
        "連接較穩",
        "己方雙連較多、單關可斷處較少，也較少被貼身壓住，棋形比較連得住。",
    ),
    "ladder chase reading of two-liberty chains": (
        "Better in liberty races",
        "In forced chases of two-liberty groups, more of the opponent’s stones get caught while yours can still run.",
        "征子／緊氣較有利",
        "兩氣棋強制緊氣時，對手較容易被征住或追死，己方短氣棋比較跑得掉。",
    ),
    "chain breathing comfort share": (
        "More breathing room",
        "Your groups average more open liberties and feel less jammed; the opponent’s shape is more cramped.",
        "氣較暢",
        "己方平均氣較足、氣口較不被卡住，棋形較舒展；對手較容易擠在一起。",
    ),
    "upper hand in the hottest local fight": (
        "Winning the main fight",
        "Where the armies clash hardest, you have better stones, sente points, eyeshape and backup — you own that battlefield.",
        "主戰場佔優",
        "雙方交鋒最密的那一塊，己方子力、先手、眼位與後援較好，局部戰比較主動。",
    ),
}
# 相容舊變數名
ZH = {k: (v[2], v[3]) for k, v in PLAYER_COPY.items()}

RESERVED = {
    "do", "if", "else", "for", "while", "break", "continue", "return", "function", "var", "let",
    "const", "class", "enum", "export", "import", "new", "this", "super", "switch", "case",
    "default", "try", "catch", "finally", "throw", "typeof", "instanceof", "void", "delete",
    "in", "of", "with", "yield", "await", "static", "public", "private", "protected",
    "interface", "implements", "package", "arguments", "eval", "undefined", "NaN", "Infinity",
    "true", "false", "null",
}


def safe(name: str) -> str:
    if name in RESERVED or not re.match(r"^[A-Za-z_$]", name):
        return "py_" + name
    return name


class Renamer(ast.NodeTransformer):
    def visit_Name(self, node: ast.Name) -> ast.Name:
        return ast.copy_location(ast.Name(id=safe(node.id), ctx=node.ctx), node)

    def visit_arg(self, node: ast.arg) -> ast.arg:
        node = self.generic_visit(node)
        assert isinstance(node, ast.arg)
        node.arg = safe(node.arg)
        return node

    def visit_FunctionDef(self, node: ast.FunctionDef) -> ast.FunctionDef:
        self.generic_visit(node)
        if node.name != "motif":
            node.name = safe(node.name)
        return node


class TsEmitter:
    def __init__(self) -> None:
        self.lines: list[str] = []
        self.indent = 0
        self.fn_declared: set[str] = set()

    def emit(self, s: str) -> None:
        self.lines.append("  " * self.indent + s)

    def visit(self, node: ast.AST) -> None:
        meth = getattr(self, "v_" + type(node).__name__, None)
        if meth is None:
            self.emit(f"/* unsupported stmt {type(node).__name__} */")
            return
        meth(node)

    def v_Module(self, node: ast.Module) -> None:
        for n in node.body:
            self.visit(n)

    def v_FunctionDef(self, node: ast.FunctionDef) -> None:
        args = ", ".join(f"{a.arg}: any" for a in node.args.args)
        prev = self.fn_declared
        self.fn_declared = set()
        if node.name == "motif":
            self.emit("export function evaluate(board_rows: string[], color: string): boolean {")
            self.fn_declared.update({"board_rows", "color"})
        else:
            self.emit(f"function {node.name}({args}): any {{")
            for a in node.args.args:
                self.fn_declared.add(a.arg)
        self.indent += 1
        for n in node.body:
            self.visit(n)
        self.indent -= 1
        self.emit("}")
        self.fn_declared = prev

    def assign_target(self, t: ast.AST, value_expr: str) -> None:
        if isinstance(t, ast.Name):
            # Python 區域變數是函式作用域；用 var 避免 for/if 區塊的 let 失效。
            if t.id not in self.fn_declared:
                self.fn_declared.add(t.id)
                self.emit(f"var {t.id} = {value_expr};")
            else:
                self.emit(f"{t.id} = {value_expr};")
            return
        if isinstance(t, ast.Tuple):
            names: list[str] = []
            for e in t.elts:
                if isinstance(e, ast.Name):
                    names.append(e.id)
                    if e.id not in self.fn_declared:
                        self.fn_declared.add(e.id)
                        self.emit(f"var {e.id};")
                else:
                    names.append(self.expr(e))
            self.emit(f"[{', '.join(names)}] = {value_expr};")
            return
        if isinstance(t, ast.Subscript):
            self.emit(f"{self.expr(t)} = {value_expr};")
            return
        self.emit(f"{self.expr(t)} = {value_expr};")

    def v_Assign(self, node: ast.Assign) -> None:
        val = self.expr(node.value)
        if len(node.targets) == 1:
            self.assign_target(node.targets[0], val)
            return
        tmp = f"__t{len(self.lines)}"
        self.emit(f"const {tmp} = {val};")
        for t in node.targets:
            self.assign_target(t, tmp)

    def v_AnnAssign(self, node: ast.AnnAssign) -> None:
        if node.value is not None:
            self.assign_target(node.target, self.expr(node.value))

    def v_AugAssign(self, node: ast.AugAssign) -> None:
        opmap = {
            ast.Add: "+",
            ast.Sub: "-",
            ast.Mult: "*",
            ast.Div: "/",
            ast.Mod: "%",
            ast.BitOr: "|",
            ast.BitAnd: "&",
            ast.BitXor: "^",
            ast.LShift: "<<",
            ast.RShift: ">>",
        }
        self.emit(f"{self.expr(node.target)} {opmap[type(node.op)]}= {self.expr(node.value)};")

    def v_Return(self, node: ast.Return) -> None:
        self.emit("return;" if node.value is None else f"return {self.expr(node.value)};")

    def v_If(self, node: ast.If) -> None:
        self.emit(f"if (__truthy({self.expr(node.test)})) {{")
        self.indent += 1
        for n in node.body:
            self.visit(n)
        self.indent -= 1
        orelse = node.orelse
        while orelse:
            if len(orelse) == 1 and isinstance(orelse[0], ast.If):
                nxt = orelse[0]
                self.emit(f"}} else if (__truthy({self.expr(nxt.test)})) {{")
                self.indent += 1
                for n in nxt.body:
                    self.visit(n)
                self.indent -= 1
                orelse = nxt.orelse
            else:
                self.emit("} else {")
                self.indent += 1
                for n in orelse:
                    self.visit(n)
                self.indent -= 1
                orelse = []
        self.emit("}")

    def v_For(self, node: ast.For) -> None:
        it = self.expr(node.iter)
        if isinstance(node.target, ast.Name):
            self.emit(f"for (const {node.target.id} of __pyIter({it})) {{")
        elif isinstance(node.target, ast.Tuple):
            names = [e.id if isinstance(e, ast.Name) else self.expr(e) for e in node.target.elts]
            self.emit(f"for (const [{', '.join(names)}] of __pyIter({it})) {{")
        else:
            self.emit(f"for (const __item of __pyIter({it})) {{")
            self.indent += 1
            self.assign_target(node.target, "__item")
            for n in node.body:
                self.visit(n)
            self.indent -= 1
            self.emit("}")
            return
        self.indent += 1
        for n in node.body:
            self.visit(n)
        self.indent -= 1
        self.emit("}")

    def v_While(self, node: ast.While) -> None:
        self.emit(f"while (__truthy({self.expr(node.test)})) {{")
        self.indent += 1
        for n in node.body:
            self.visit(n)
        self.indent -= 1
        self.emit("}")

    def v_Break(self, node: ast.Break) -> None:
        self.emit("break;")

    def v_Continue(self, node: ast.Continue) -> None:
        self.emit("continue;")

    def v_Pass(self, node: ast.Pass) -> None:
        self.emit(";")

    def v_Expr(self, node: ast.Expr) -> None:
        self.emit(self.expr(node.value) + ";")

    def expr(self, node: ast.AST) -> str:
        if isinstance(node, ast.Constant):
            v = node.value
            if v is True:
                return "true"
            if v is False:
                return "false"
            if v is None:
                return "null"
            if isinstance(v, str):
                return json.dumps(v)
            return repr(v)
        if isinstance(node, ast.Name):
            return node.id
        if isinstance(node, ast.UnaryOp):
            if isinstance(node.op, ast.Not):
                return f"(!{self.expr(node.operand)})"
            if isinstance(node.op, ast.USub):
                return f"(-{self.expr(node.operand)})"
            if isinstance(node.op, ast.UAdd):
                return f"(+{self.expr(node.operand)})"
            if isinstance(node.op, ast.Invert):
                return f"(~{self.expr(node.operand)})"
        if isinstance(node, ast.BinOp):
            if isinstance(node.op, ast.Mult):
                if isinstance(node.left, ast.List) and len(node.left.elts) == 1:
                    return f"__repeatFill({self.expr(node.left.elts[0])}, {self.expr(node.right)})"
                if isinstance(node.right, ast.List) and len(node.right.elts) == 1:
                    return f"__repeatFill({self.expr(node.right.elts[0])}, {self.expr(node.left)})"
            if isinstance(node.op, ast.FloorDiv):
                return f"Math.floor(({self.expr(node.left)}) / ({self.expr(node.right)}))"
            if isinstance(node.op, ast.Pow):
                return f"Math.pow(({self.expr(node.left)}), ({self.expr(node.right)}))"
            ops = {
                ast.Add: "+",
                ast.Sub: "-",
                ast.Mult: "*",
                ast.Div: "/",
                ast.Mod: "%",
                ast.BitOr: "|",
                ast.BitAnd: "&",
                ast.BitXor: "^",
                ast.LShift: "<<",
                ast.RShift: ">>",
            }
            return f"({self.expr(node.left)} {ops[type(node.op)]} {self.expr(node.right)})"
        if isinstance(node, ast.BoolOp):
            op = "&&" if isinstance(node.op, ast.And) else "||"
            return "(" + f" {op} ".join(self.expr(v) for v in node.values) + ")"
        if isinstance(node, ast.Compare):
            parts: list[str] = []
            cur = self.expr(node.left)
            for op, comp in zip(node.ops, node.comparators):
                right = self.expr(comp)
                if isinstance(op, ast.In):
                    parts.append(f"__contains({right}, {cur})")
                elif isinstance(op, ast.NotIn):
                    parts.append(f"(!__contains({right}, {cur}))")
                else:
                    cmap = {
                        ast.Eq: "===",
                        ast.NotEq: "!==",
                        ast.Lt: "<",
                        ast.LtE: "<=",
                        ast.Gt: ">",
                        ast.GtE: ">=",
                        ast.Is: "===",
                        ast.IsNot: "!==",
                    }
                    parts.append(f"({cur} {cmap[type(op)]} {right})")
                cur = right
            return "(" + " && ".join(parts) + ")" if len(parts) > 1 else parts[0]
        if isinstance(node, ast.Call):
            return self.call(node)
        if isinstance(node, ast.Attribute):
            return f"{self.expr(node.value)}.{node.attr}"
        if isinstance(node, ast.Subscript):
            if isinstance(node.slice, ast.Slice):
                val = self.expr(node.value)
                lo = self.expr(node.slice.lower) if node.slice.lower else "0"
                if node.slice.upper is None and node.slice.lower is None:
                    return f"[...{val}]"
                if node.slice.upper is None:
                    return f"({val}).slice({lo})"
                hi = self.expr(node.slice.upper)
                if node.slice.lower is None:
                    return f"({val}).slice(0, {hi})"
                return f"({val}).slice({lo}, {hi})"
            return f"{self.expr(node.value)}[{self.expr(node.slice)}]"
        if isinstance(node, ast.List):
            return "[" + ", ".join(self.expr(e) for e in node.elts) + "]"
        if isinstance(node, ast.Tuple):
            return "[" + ", ".join(self.expr(e) for e in node.elts) + "]"
        if isinstance(node, ast.Dict):
            items = []
            for k, v in zip(node.keys, node.values):
                items.append(f"...{self.expr(v)}" if k is None else f"[{self.expr(k)}]: {self.expr(v)}")
            return "{ " + ", ".join(items) + " }"
        if isinstance(node, ast.Set):
            return "new Set([" + ", ".join(self.expr(e) for e in node.elts) + "])"
        if isinstance(node, ast.ListComp):
            return self.listcomp(node)
        if isinstance(node, ast.IfExp):
            return f"({self.expr(node.test)} ? {self.expr(node.body)} : {self.expr(node.orelse)})"
        return "(null as any)"

    def call(self, node: ast.Call) -> str:
        args = [self.expr(a) for a in node.args]
        if isinstance(node.func, ast.Name):
            name = node.func.id
            if name == "range":
                if len(args) == 1:
                    return f"range0({args[0]})"
                if len(args) == 2:
                    return f"range2({args[0]}, {args[1]})"
                return f"range3({args[0]}, {args[1]}, {args[2]})"
            if name == "min":
                if len(args) == 1:
                    return f"Math.min(...(__pyIter({args[0]}) as number[]))"
                return f"Math.min({', '.join(args)})"
            if name == "max":
                if len(args) == 1:
                    return f"Math.max(...(__pyIter({args[0]}) as number[]))"
                return f"Math.max({', '.join(args)})"
            table = {
                "len": f"len({args[0]})" if args else "0",
                "int": f"Math.trunc({args[0]})" if args else "0",
                "float": f"Number({args[0]})" if args else "0",
                "abs": f"Math.abs({args[0]})" if args else "0",
                "sum": f"({args[0]} as number[]).reduce((a:number,b:number)=>a+b,0)" if args else "0",
                "sorted": f"[...__pyIter({args[0]})].sort((a:any,b:any)=>a===b?0:(a>b?1:-1))" if args else "[]",
                "list": f"Array.from(__pyIter({args[0]}))" if args else "[]",
                "set": f"new Set({args[0]})" if args else "new Set()",
                "dict": "{}",
                "enumerate": f"({args[0]} as any[]).map((v:any,i:number)=>[i,v])" if args else "[]",
                "zip": f"__zip({', '.join(args)})",
                "any": f"({args[0]} as any[]).some(Boolean)" if args else "false",
                "all": f"({args[0]} as any[]).every(Boolean)" if args else "true",
                "bool": f"Boolean({args[0]})" if args else "false",
                "str": f"String({args[0]})" if args else '""',
            }
            return table.get(name, f"{name}({', '.join(args)})")
        if isinstance(node.func, ast.Attribute):
            obj = self.expr(node.func.value)
            attr = node.func.attr
            if attr == "append":
                return f"{obj}.push({args[0]})"
            if attr == "pop":
                return f"{obj}.pop()" if not args else f"{obj}.splice({args[0]}, 1)[0]"
            if attr == "add":
                return f"{obj}.add({args[0]})"
            if attr == "get":
                if len(args) == 1:
                    return f"({obj} as any)[{args[0]}]"
                return (
                    f"((({obj} as any)[{args[0]}] !== undefined && ({obj} as any)[{args[0]}] !== null)"
                    f" ? ({obj} as any)[{args[0]}] : {args[1]})"
                )
            if attr == "items":
                return f"Object.entries({obj} as object)"
            if attr == "keys":
                return f"Object.keys({obj} as object)"
            if attr == "values":
                return f"Object.values({obj} as object)"
            if attr == "extend":
                return f"{obj}.push(...({args[0]} as any[]))"
            if attr == "sort":
                return f"{obj}.sort((a:any,b:any)=>a===b?0:(a>b?1:-1))"
            if attr == "reverse":
                return f"{obj}.reverse()"
            if attr == "index":
                return f"{obj}.indexOf({args[0]})"
            if attr == "count":
                return f"__count({obj}, {args[0]})" if args else "0"
            if attr == "join":
                return f"({args[0]} as any[]).join({obj} as any)"
            if attr == "copy":
                return f"(Array.isArray({obj}) ? [...({obj} as any[])] : {{...({obj} as object)}})"
            if attr == "update":
                return f"Object.assign({obj} as object, {args[0]} as object)"
            return f"({obj} as any).{attr}({', '.join(args)})"
        return "null"

    def listcomp(self, node: ast.ListComp) -> str:
        if len(node.generators) != 1 or not isinstance(node.generators[0].target, ast.Name):
            return "([] as any[])"
        gen = node.generators[0]
        t = gen.target.id
        it = self.expr(gen.iter)
        elt = self.expr(node.elt)
        code = f"__pyIter({it})"
        if gen.ifs:
            cond = " && ".join(self.expr(i) for i in gen.ifs)
            code = f"({code}).filter(({t}: any) => ({cond}))"
        return f"({code}).map(({t}: any) => ({elt}))"


RUNTIME_SRC = r'''/** 機械轉寫用執行期輔助（對齊 BinProp Go motif 的 Python 語意） */
export function range0(n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(i);
  return out;
}
export function range2(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i < b; i++) out.push(i);
  return out;
}
export function range3(a: number, b: number, step: number): number[] {
  const out: number[] = [];
  if (step > 0) for (let i = a; i < b; i += step) out.push(i);
  else for (let i = a; i > b; i += step) out.push(i);
  return out;
}
export function len(x: unknown): number {
  if (x == null) return 0;
  if (typeof x === 'string') return x.length;
  if (Array.isArray(x)) return x.length;
  if (x instanceof Set || x instanceof Map) return x.size;
  if (typeof x === 'object') return Object.keys(x as object).length;
  return 0;
}
export function __contains(container: unknown, item: unknown): boolean {
  if (container == null) return false;
  if (typeof container === 'string') return container.includes(String(item));
  if (Array.isArray(container)) return container.includes(item);
  if (container instanceof Set) return container.has(item);
  if (container instanceof Map) return container.has(item);
  if (typeof container === 'object') return Object.prototype.hasOwnProperty.call(container, item as PropertyKey);
  return false;
}
export function __count(obj: unknown, item: unknown): number {
  if (typeof obj === 'string') {
    const s = String(item);
    if (!s) return 0;
    let n = 0;
    let i = 0;
    while (true) {
      const j = obj.indexOf(s, i);
      if (j < 0) break;
      n++;
      i = j + s.length;
    }
    return n;
  }
  if (Array.isArray(obj)) return obj.reduce((a: number, b: unknown) => a + (b === item ? 1 : 0), 0);
  return 0;
}
export function __zip(...arrs: unknown[][]): unknown[][] {
  const n = Math.min(...arrs.map((a) => a.length));
  const out: unknown[][] = [];
  for (let i = 0; i < n; i++) out.push(arrs.map((a) => a[i]));
  return out;
}
export function __repeatFill<T>(value: T, n: number): T[] {
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(value);
  return out;
}
export function __pyIter(x: unknown): any[] {
  if (x == null) return [];
  if (typeof x === 'string') return [...x];
  if (Array.isArray(x)) return x;
  if (x instanceof Set || x instanceof Map) return [...x];
  if (typeof x === 'object') return Object.keys(x as object);
  return [];
}
/** 對齊 Python 真值：空 list/set/dict/字串為 false。 */
export function __truthy(x: unknown): boolean {
  if (x == null || x === false) return false;
  if (x === 0 || x === 0n) return false;
  if (typeof x === 'string') return x.length > 0;
  if (Array.isArray(x)) return x.length > 0;
  if (x instanceof Set || x instanceof Map) return x.size > 0;
  if (typeof x === 'object') return Object.keys(x as object).length > 0;
  return Boolean(x);
}
'''


def main() -> None:
    motifs = json.loads(MOTIFS_JSON.read_text(encoding="utf-8"))
    RUNTIME.write_text(RUNTIME_SRC, encoding="utf-8")
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for old in OUT_DIR.glob("*.ts"):
        old.unlink()

    imports = (
        "import { range0, range2, range3, len, __contains, __count, __zip, __repeatFill, __pyIter, __truthy } "
        "from '../runtime';"
    )
    for i, m in enumerate(motifs):
        src = m["source"]
        idx = src.find("def motif")
        tree = ast.parse(src[idx:])
        tree = Renamer().visit(tree)
        ast.fix_missing_locations(tree)
        em = TsEmitter()
        em.visit(tree)
        name_en, desc_en, zh_name, zh_desc = PLAYER_COPY[m["name"]]
        fname = f"motif_{i + 1:02d}_{m['id'][:8]}.ts"
        content = (
            f"// @ts-nocheck\n"
            f"/** 自動轉寫自 BinProp go/claude-opus-5：{m['name']}（顯示文案為棋手用語） */\n"
            f"{imports}\n\n"
            f"export const motifMeta = {{\n"
            f"  id: {json.dumps(m['id'])},\n"
            f"  name: {json.dumps(name_en)},\n"
            f"  nameZh: {json.dumps(zh_name, ensure_ascii=False)},\n"
            f"  description: {json.dumps(desc_en)},\n"
            f"  descriptionZh: {json.dumps(zh_desc, ensure_ascii=False)},\n"
            f"  delta: {m['delta']},\n"
            f"}} as const;\n\n"
            + "\n".join(em.lines)
            + "\n"
        )
        (OUT_DIR / fname).write_text(content, encoding="utf-8")

    lines = [
        "/** BinProp Opus-5 高 delta Go motifs（自動轉寫） */",
        "import type { BinPropBoardRows, BinPropColor } from '../boardRows';",
        "",
    ]
    for i, m in enumerate(motifs):
        mod = f"motif_{i + 1:02d}_{m['id'][:8]}"
        lines.append(f"import {{ motifMeta as meta{i}, evaluate as eval{i} }} from './generated/{mod}';")
    lines += [
        "",
        "export type MotifDefinition = {",
        "  id: string;",
        "  name: string;",
        "  nameZh: string;",
        "  description: string;",
        "  descriptionZh: string;",
        "  delta: number;",
        "  evaluate: (boardRows: BinPropBoardRows, color: BinPropColor) => boolean;",
        "};",
        "",
        "export const BINPROP_GO_MOTIFS: MotifDefinition[] = [",
    ]
    for i, _m in enumerate(motifs):
        lines.append(f"  {{ ...meta{i}, evaluate: (boardRows, color) => Boolean(eval{i}(boardRows, color)) }},")
    lines.append("];")
    CATALOG.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"generated {len(motifs)} motifs")


if __name__ == "__main__":
    main()
