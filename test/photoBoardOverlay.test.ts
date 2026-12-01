import { describe, expect, it } from 'vitest';
import type { CornerFractions } from '../src/utils/photoBoardCorners';
import {
  buildPerspectiveGridLines,
  hitTestBoardIntersection,
  projectStoneMarkers,
} from '../src/utils/photoBoardOverlay';

const squareCorners: CornerFractions = [
  { x: 0.1, y: 0.1 },
  { x: 0.9, y: 0.1 },
  { x: 0.9, y: 0.9 },
  { x: 0.1, y: 0.9 },
];

describe('photoBoardOverlay', () => {
  it('builds boardSize horizontal and vertical grid lines', () => {
    const lines = buildPerspectiveGridLines(squareCorners, 9, 100, 100, 100, 100);
    expect(lines).toHaveLength(18);
  });

  it('projects occupied intersections onto the photo', () => {
    const stones = Array.from({ length: 81 }, () => null as 'black' | 'white' | null);
    stones[0] = 'black';
    stones[80] = 'white';
    const markers = projectStoneMarkers(stones, squareCorners, 9, 100, 100, 100, 100);
    expect(markers).toHaveLength(2);
    expect(markers[0]?.color).toBe('black');
    expect(markers[1]?.color).toBe('white');
  });

  it('hit-tests the nearest intersection from a photo fraction', () => {
    expect(hitTestBoardIntersection({ x: 0.1, y: 0.1 }, squareCorners, 9)).toBe(0);
    expect(hitTestBoardIntersection({ x: 0.9, y: 0.9 }, squareCorners, 9)).toBe(80);
    expect(hitTestBoardIntersection({ x: 0.5, y: 0.5 }, squareCorners, 9)).toBe(40);
  });
});
