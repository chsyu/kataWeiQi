import { describe, expect, it } from 'vitest';
import {
  isAutoLockCornerQualityOk,
  isNearFullFrameCorners,
} from '../src/features/scanner/cornerQuality';
import type { CornerFractions } from '../src/utils/photoBoardCorners';

const insetBoard: CornerFractions = [
  { x: 0.18, y: 0.12 },
  { x: 0.82, y: 0.14 },
  { x: 0.8, y: 0.86 },
  { x: 0.16, y: 0.84 },
];

const fullFrameish: CornerFractions = [
  { x: 0.02, y: 0.02 },
  { x: 0.98, y: 0.02 },
  { x: 0.98, y: 0.98 },
  { x: 0.02, y: 0.98 },
];

const bowtie: CornerFractions = [
  { x: 0.2, y: 0.2 },
  { x: 0.8, y: 0.8 },
  { x: 0.8, y: 0.2 },
  { x: 0.2, y: 0.8 },
];

describe('cornerQuality', () => {
  it('accepts a reasonable inset board quad', () => {
    expect(isAutoLockCornerQualityOk(insetBoard)).toBe(true);
    expect(isNearFullFrameCorners(insetBoard)).toBe(false);
  });

  it('rejects near-full-frame default boxes', () => {
    expect(isNearFullFrameCorners(fullFrameish)).toBe(true);
    expect(isAutoLockCornerQualityOk(fullFrameish)).toBe(false);
  });

  it('rejects self-intersecting / unusable quads', () => {
    expect(isAutoLockCornerQualityOk(bowtie)).toBe(false);
  });

  it('rejects null', () => {
    expect(isAutoLockCornerQualityOk(null)).toBe(false);
    expect(isNearFullFrameCorners(null)).toBe(false);
  });
});
