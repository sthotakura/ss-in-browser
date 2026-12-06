#!/usr/bin/env python3
"""Tiny helper for authoring rooms: python3 tools/room.py check <file.json> prints the grid with coordinates."""
import json, sys

def show(path):
    r = json.load(open(path))
    t = r["tiles"]
    w = len(t[0])
    print("    " + "".join(str((x // 10) % 10) for x in range(w)))
    print("    " + "".join(str(x % 10) for x in range(w)))
    grid = [list(row) for row in t]
    for e in r.get("entities", []):
        x, y = int(e["x"]), int(e["y"])
        if 0 <= y < len(grid) and 0 <= x < w:
            grid[y][x] = "@"
    for y, row in enumerate(grid):
        print(f"{y:3d} " + "".join(row))

if __name__ == "__main__":
    show(sys.argv[2] if len(sys.argv) > 2 else sys.argv[1])
