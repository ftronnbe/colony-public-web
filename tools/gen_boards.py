#!/usr/bin/env python3
"""Prints the demo boards for assets/js/main.js (the BOARDS table) from the game's real solved boards in
   tools/levels/N.txt (dumped with the `-dumpcolors N` launch flag, see README).
   Run from the repo root: python3 tools/gen_boards.py   and paste the line between the gen:boards markers."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
def board(n):
    rows = [l.split() for l in open(os.path.join(HERE, 'levels', '%d.txt' % n)) if l.startswith('COL')]
    cells = [[int(r[1]), int(r[2]), '#%02x%02x%02x' % tuple(round(float(v) * 255) for v in r[3:6]), int(r[6])] for r in rows]
    return {'level': n, 'cols': max(c[0] for c in cells) + 1, 'rows': max(c[1] for c in cells) + 1, 'cells': cells}
print('  const BOARDS = ' + json.dumps({'swap': board(30), 'tray': board(2), 'cube': [board(30), board(54)]}, separators=(',', ':')) + ';')
