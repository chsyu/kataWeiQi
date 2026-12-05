/** BinProp Opus-5 高 delta Go motifs（自動轉寫） */
import type { BinPropBoardRows, BinPropColor } from '../boardRows';

import { motifMeta as meta0, evaluate as eval0 } from './generated/motif_01_e143a1cb';
import { motifMeta as meta1, evaluate as eval1 } from './generated/motif_02_b42fe5d2';
import { motifMeta as meta2, evaluate as eval2 } from './generated/motif_03_6a525497';
import { motifMeta as meta3, evaluate as eval3 } from './generated/motif_04_4e48e58d';
import { motifMeta as meta4, evaluate as eval4 } from './generated/motif_05_fe12b05c';
import { motifMeta as meta5, evaluate as eval5 } from './generated/motif_06_f6c93637';
import { motifMeta as meta6, evaluate as eval6 } from './generated/motif_07_59c088e4';
import { motifMeta as meta7, evaluate as eval7 } from './generated/motif_08_1477ae5f';
import { motifMeta as meta8, evaluate as eval8 } from './generated/motif_09_9c4e9fee';
import { motifMeta as meta9, evaluate as eval9 } from './generated/motif_10_a1d8df24';
import { motifMeta as meta10, evaluate as eval10 } from './generated/motif_11_a7120860';
import { motifMeta as meta11, evaluate as eval11 } from './generated/motif_12_83cedb6f';
import { motifMeta as meta12, evaluate as eval12 } from './generated/motif_13_848c7479';
import { motifMeta as meta13, evaluate as eval13 } from './generated/motif_14_42fb80ec';
import { motifMeta as meta14, evaluate as eval14 } from './generated/motif_15_38528deb';

export type MotifDefinition = {
  id: string;
  name: string;
  nameZh: string;
  description: string;
  descriptionZh: string;
  delta: number;
  evaluate: (boardRows: BinPropBoardRows, color: BinPropColor) => boolean;
};

export const BINPROP_GO_MOTIFS: MotifDefinition[] = [
  { ...meta0, evaluate: (boardRows, color) => Boolean(eval0(boardRows, color)) },
  { ...meta1, evaluate: (boardRows, color) => Boolean(eval1(boardRows, color)) },
  { ...meta2, evaluate: (boardRows, color) => Boolean(eval2(boardRows, color)) },
  { ...meta3, evaluate: (boardRows, color) => Boolean(eval3(boardRows, color)) },
  { ...meta4, evaluate: (boardRows, color) => Boolean(eval4(boardRows, color)) },
  { ...meta5, evaluate: (boardRows, color) => Boolean(eval5(boardRows, color)) },
  { ...meta6, evaluate: (boardRows, color) => Boolean(eval6(boardRows, color)) },
  { ...meta7, evaluate: (boardRows, color) => Boolean(eval7(boardRows, color)) },
  { ...meta8, evaluate: (boardRows, color) => Boolean(eval8(boardRows, color)) },
  { ...meta9, evaluate: (boardRows, color) => Boolean(eval9(boardRows, color)) },
  { ...meta10, evaluate: (boardRows, color) => Boolean(eval10(boardRows, color)) },
  { ...meta11, evaluate: (boardRows, color) => Boolean(eval11(boardRows, color)) },
  { ...meta12, evaluate: (boardRows, color) => Boolean(eval12(boardRows, color)) },
  { ...meta13, evaluate: (boardRows, color) => Boolean(eval13(boardRows, color)) },
  { ...meta14, evaluate: (boardRows, color) => Boolean(eval14(boardRows, color)) },
];
