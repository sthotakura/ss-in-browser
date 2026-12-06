"""LOOMLIGHT world generator.

This script was used to author the world: it paints every room with a few helpers and writes
src/content/world/world.json and src/content/world/rooms/*.json.

The JSON files are the source of truth for the game. Re-running this script OVERWRITES every room
file (except gym_move.json, which it keeps), so only use it if you make your room edits here rather
than in the JSON. Run `npm test` afterwards: tests/world checks edges, spindles and progression.

    python3 tools/worldgen.py
"""
import json, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'content', 'world')
OUT = os.path.join(ROOT, 'rooms')
PREFIX = {
    'restSpindle': 'spindle', 'glimmerCache': 'cache', 'spoolFragment': 'frag', 'abilityShrine': 'shrine',
    'breakableWall': 'wall', 'bossArena': 'arena', 'movingPlatform': 'mplat', 'crumblePlatform': 'crumble',
    'fallingRock': 'rock', 'sealGate': 'seal', 'bouncePod': 'pod',
}
ROOMS = []


class G:
    def __init__(s, uw=1, uh=1):
        s.w, s.h = 30 * uw, 17 * uh
        s.t = [['#'] * s.w for _ in range(s.h)]
        s.ents = []
        s.n = {}

    def f(s, x0, y0, x1, y1, ch='#'):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                s.t[y][x] = ch
        return s

    def c(s, x0, y0, x1, y1):
        return s.f(x0, y0, x1, y1, '.')

    def p(s, x0, x1, y, ch='='):
        return s.f(x0, y, x1, y, ch)

    def e(s, type, x, y, **kw):
        pre = PREFIX.get(type, type)
        k = s.n.get(pre, 0)
        s.n[pre] = k + 1
        d = {'id': f'{pre}{k}', 'type': type, 'x': x, 'y': y}
        d.update(kw)
        s.ents.append(d)
        return d['id']

    def box(s):
        return s.c(1, 1, s.w - 2, s.h - 3)

    def dl(s, unit=0, rows=(12, 14)):
        return s.c(0, unit * 17 + rows[0], 0, unit * 17 + rows[1])

    def dr(s, unit=0, rows=(12, 14)):
        return s.c(s.w - 1, unit * 17 + rows[0], s.w - 1, unit * 17 + rows[1])

    def dip(s, x0, x1):
        """Drop-through hole in the floor: one-way ledge on the room's bottom edge."""
        s.c(x0, s.h - 2, x1, s.h - 2)
        return s.p(x0, x1, s.h - 1)

    def top(s, x0, x1, ladder=True, bottom=13):
        """Hole in the ceiling, with a ladder of one-way ledges every 2 rows up to row 1."""
        s.c(x0, 0, x1, 0)
        if ladder:
            for y in range(1, bottom + 1, 2):
                s.p(x0, x1, y)
        return s

    def secret(s, x0, y0, x1, y1, cover=None):
        # The breakable-wall entity writes the wall tiles; underneath is open floor once broken.
        # `cover` (x0, y0, x1, y1) hides the pocket behind it until the wall breaks.
        s.c(x0, y0, x1, y1)
        kw = {}
        if cover:
            cx0, cy0, cx1, cy1 = cover
            kw['cover'] = {'x': cx0, 'y': cy0, 'w': cx1 - cx0 + 1, 'h': cy1 - cy0 + 1}
        s.e('breakableWall', x0, y0, w=x1 - x0 + 1, h=y1 - y0 + 1, secret=True, **kw)

    def cache(s, x, y, amount=12):
        s.e('glimmerCache', x, y, amount=amount)

    def check(s, rid):
        for e in s.ents:
            if e['type'] in ('breakableWall', 'gate', 'bossArena', 'sealGate', 'movingPlatform', 'crumblePlatform', 'fallingRock', 'anchor'):
                continue
            ch = s.t[e['y']][e['x']]
            if ch not in '.~=D':
                sys.exit(f"{rid}: entity {e['id']} ({e['type']}) at {e['x']},{e['y']} sits on '{ch}'")


def room(rid, region, name, ux, uy, g, notes, music=None, dark=False, world=True):
    g.check(rid)
    data = {
        'id': rid, 'region': region, 'name': name, 'music': music or region, 'dark': dark,
        'background': region if region != 'gym' else 'gym', 'notes': notes,
        'tiles': [''.join(r) for r in g.t], 'entities': g.ents,
    }
    ROOMS.append((data, (ux * 30, uy * 17) if world else None))


# =====================================================================================
# HOLLOW LOOM (hub region) - x 0..4, y 0..1
# =====================================================================================
L = 'hollowLoom'

g = G().box()
g.f(1, 1, 2, 14)
g.f(3, 1, 8, 2).f(20, 1, 28, 1)
g.dr()
g.p(9, 12, 12)
g.cache(10, 11, 8)
g.p(14, 17, 10)
g.c(1, 13, 2, 14)
g.secret(3, 13, 3, 14, cover=(1, 13, 2, 14))
g.cache(1, 14, 20)
g.e('sign', 5, 14, dialogue='sign_wake')
g.e('sign', 17, 14, dialogue='sign_attack')
g.e('crawler', 24, 14)
room('loom_01', L, 'Unspun Hollow', 0, 0, g,
     'Start room. Teaches walking, jumping and attacking. Secret: the left wall at the floor is fake (cache behind it).')

g = G().box().dl().dr()
g.f(12, 15, 14, 15, '^')
g.e('sign', 9, 14, dialogue='sign_pogo')
g.e('crawler', 6, 14)
g.e('hopper', 21, 14)
g.f(20, 11, 28, 11)
g.p(16, 18, 13)
g.cache(26, 10, 15)
g.p(6, 8, 13)
g.p(3, 5, 9)
g.e('spoolFragment', 4, 8)
g.e('lamp', 14, 4)
room('loom_02', L, 'Threadbare Walk', 1, 0, g,
     'First spikes and first hopper. Shelf cache over the door. Spool fragment on the high-left ledge needs Double Weave (4 rows up).')

g = G(2, 1).box().dl().dr()
g.dip(13, 16)
g.f(1, 7, 13, 7).f(1, 1, 13, 4)
g.p(15, 18, 13).p(14, 17, 11).p(15, 18, 9)
g.c(1, 5, 2, 6)
g.secret(3, 5, 3, 6, cover=(1, 5, 2, 6))
g.e('spoolFragment', 1, 6)
g.cache(9, 6, 15)
g.e('sign', 8, 14, dialogue='sign_hub')
g.e('sign', 11, 14, dialogue='sign_drop')
g.e('sign', 21, 14, dialogue='sign_rest')
g.e('restSpindle', 24, 14)
g.e('npc', 30, 14, dialogue='merchant_intro', shop=True, look='merchant')
g.e('npc', 35, 14, dialogue='lore_loom', look='lorekeeper')
# Spire shaft behind the seal gate.
g.f(41, 1, 42, 14).f(47, 1, 48, 14)
g.c(43, 0, 46, 0)
g.c(41, 11, 42, 14)
g.e('sealGate', 41, 11, w=2, h=4)
g.p(43, 44, 12).p(45, 46, 9).p(43, 44, 6).p(45, 46, 3).p(43, 46, 1)
g.e('sign', 38, 14, dialogue='sign_spire')
g.e('lamp', 26, 5)
g.e('lamp', 53, 5)
g.cache(55, 14, 10)
room('loom_03', L, 'Loomheart', 2, 0, g,
     'Hub. Spindle, merchant and lorekeeper. Drop through the floor dip to Weaver\'s Drop. The seal gate (3 seals) opens the shaft up to the Weftspire. Secret: fake wall at the end of the upper-left tunnel hides a spool fragment.')

g = G().box().dl().dr().top(13, 16)
g.e('crawler', 6, 14)
g.e('hopper', 22, 14)
g.p(8, 11, 9)
g.cache(9, 8, 12)
g.e('sign', 25, 14, dialogue='sign_warden')
room('loom_04', L, "Weaver's Drop", 2, 1, g,
     'Below the hub; the ladder climbs back up. West to the Tangle Gallery, east to the Warden.')

g = G().box().dl().dr().dip(13, 16)
g.f(25, 1, 28, 11)
g.f(26, 12, 26, 14, 'X')
g.e('hopper', 8, 14)
g.e('flier', 20, 6)
g.f(2, 10, 8, 10)
g.e('spoolFragment', 4, 9)
g.e('anchor', 9, 8)
g.p(15, 17, 13)
g.e('lamp', 20, 3)
room('loom_05', L, 'Bobbin Gallery', 4, 0, g,
     'East of the hub. Thorn hedge (Shear) blocks the way to Glasswater. Spool fragment on the left shelf needs the Thread Line (anchor) or Double Weave + Dash.')

g = G().box().dl().dr()
g.f(17, 15, 21, 15, '^')
g.dip(9, 11)
g.e('crawler', 25, 14)
g.e('flier', 12, 6)
g.p(3, 6, 12)
g.cache(4, 11, 12)
room('loom_06', L, 'Tangle Gallery', 1, 1, g,
     'Dash gate: a 5-tile spike pit. Beyond it: west to Mossbriar, and a floor dip down into the Spindle Mines.')

g = G().box().dl().top(13, 16)
g.f(20, 1, 20, 14)
g.c(20, 12, 20, 14)
g.e('gate', 20, 12, h=3)
g.dip(22, 24)
g.e('lever', 26, 14, targetId='gate0')
g.e('restSpindle', 7, 14)
g.e('sign', 10, 14, dialogue='sign_heal')
g.e('crawler', 16, 14)
g.cache(4, 14, 10)
room('loom_07', L, 'Spool Store', 4, 1, g,
     'Spindle next to the Warden. The gated closet on the right is a shortcut up from the Ore Sorting room in the mines (lever inside).')

g = G().box().dl().dr()
g.e('gate', 1, 12, h=3, arena=True)
g.e('gate', 28, 12, h=3, arena=True)
g.p(5, 8, 11).p(21, 24, 11)
g.e('bossArena', 3, 3, w=24, h=12, boss='bobbinWarden', bx=15, by=14)
room('loom_08', L, "Warden's Reel", 3, 1, g, 'Boss: the Bobbin Warden. Grants the Dash Weave.')

# =====================================================================================
# MOSSBRIAR - west, x -4..0, y 1..2
# =====================================================================================
M = 'mossbriar'

g = G().box().dl().dr().dip(13, 16)
g.e('sign', 24, 14, dialogue='sign_moss')
g.e('crawler', 8, 14)
g.e('flier', 18, 6)
g.f(1, 9, 9, 9).f(1, 1, 9, 5)
g.f(7, 6, 7, 8, 'x')
g.cache(3, 8, 20)
g.p(11, 13, 13).p(11, 13, 11)
room('moss_01', M, 'Briar Gate', 0, 1, g,
     'Entrance to the gardens. Cracked bark (3 hits) hides a cache up-left. The floor dip drops to the Thorn Thicket.')

g = G().box().dl().dr()
g.e('restSpindle', 20, 14)
g.e('hopper', 8, 14)
g.e('flier', 14, 5)
g.p(5, 8, 12)
g.cache(6, 11, 12)
room('moss_02', M, 'Mossy Run', -1, 1, g, 'Spindle. Leads west to the Root Shaft.')

g = G(1, 2).box()
g.dr(0).dr(1).dl(1).dl(0)
g.f(18, 15, 28, 16)
g.f(1, 1, 7, 11)
g.f(1, 15, 4, 28)
g.f(8, 1, 9, 28)
g.c(0, 29, 4, 31)
for y in range(16, 31, 2):
    g.p(15, 17, y)
g.cache(2, 14, 15)
g.e('flier', 12, 8)
g.e('flier', 12, 22)
g.e('crawler', 20, 31)
g.e('hopper', 25, 31)
g.e('sign', 22, 31, dialogue='sign_grip')
room('moss_03', M, 'Root Shaft', -2, 1, g,
     'Tall shaft. Drop from the east ledge; ladder climbs back. The narrow chimney on the left needs Wall Grip and leads to the Gardener\'s Rest.')

g = G().box().dl().dr()
g.e('restSpindle', 20, 14)
g.e('npc', 12, 14, dialogue='lore_moss', look='gardener')
g.p(4, 7, 12)
g.cache(5, 11, 15)
room('moss_04', M, "Gardener's Rest", -3, 1, g, 'Spindle and Sister Bramble before the Thornmother.')

g = G().box().dr()
g.e('gate', 28, 12, h=3, arena=True)
g.p(5, 8, 11).p(13, 16, 8).p(21, 24, 11)
g.e('bossArena', 2, 3, w=24, h=12, boss='thornmother', bx=10, by=14)
room('moss_08', M, 'Thornmother\'s Bower', -4, 1, g, 'Boss: the Thornmother. Grants the Thread Line and the first seal.')

g = G().box().dl().dr()
g.e('abilityShrine', 15, 14, ability='wallGrip')
g.e('crawler', 22, 14)
g.e('hopper', 25, 14)
g.f(1, 1, 4, 11).f(8, 4, 9, 11)
g.c(1, 2, 3, 3)
g.secret(4, 2, 4, 3, cover=(1, 2, 3, 3))
g.cache(2, 3, 25)
g.e('spoolFragment', 9, 3)
room('moss_05', M, 'Sunken Grove', -1, 2, g,
     'Wall Grip shrine. Practise on the chimney at the left: a spool fragment sits on top, and a fake wall up there hides a cache.')

g = G().box().dl().top(13, 16)
g.f(22, 1, 28, 14)
g.c(24, 12, 28, 14)
g.f(22, 12, 23, 14, 'X')
g.e('spoolFragment', 26, 14)
g.p(4, 7, 12)
g.cache(5, 11, 12)
g.e('crawler', 8, 14)
g.e('spitter', 19, 14)
room('moss_06', M, 'Thorn Thicket', 0, 2, g,
     'Ladder up to the Briar Gate. A thorn hedge (Shear) guards a spool fragment.')

g = G().box().dr()
g.f(1, 1, 6, 14)
g.c(1, 12, 5, 14)
g.secret(6, 12, 6, 14, cover=(1, 12, 5, 14))
g.cache(3, 14, 30)
g.p(10, 12, 12)
g.e('anchor', 15, 6)
g.f(17, 8, 28, 8)
g.e('spoolFragment', 21, 7)
g.e('hopper', 12, 14)
g.e('crawler', 20, 14)
room('moss_07', M, 'Bramble Hollow', -3, 2, g,
     'Dead end with a fake wall on the left (cache). The upper shelf needs the Thread Line (anchor) or Double Weave.')

# =====================================================================================
# SPINDLE MINES - below, x 1..4, y 2..3
# =====================================================================================
N = 'spindleMines'

g = G().box().dr().top(9, 11)
g.f(8, 1, 8, 11).f(12, 1, 12, 11)
g.f(12, 15, 21, 15, '^')
g.dip(24, 26)
g.e('anchor', 15, 10)
g.e('anchor', 19, 10)
g.e('lore', 4, 14, dialogue='lore_mines')
g.cache(6, 14, 15)
g.e('lamp', 4, 6)
g.e('lamp', 26, 6)
room('mine_01', N, 'Mine Mouth', 1, 2, g,
     'Ladder down from the Tangle Gallery. A 10-tile spike chasm needs the Thread Line (two anchors). Far side: east to the Cart Tunnels, dip down to the shrine.')

g = G().box().dl().dr()
g.f(1, 1, 28, 3)
g.e('restSpindle', 6, 14)
g.e('npc', 10, 14, dialogue='lore_miner', look='miner')
g.e('burrower', 18, 14)
g.e('charger', 24, 14)
g.e('fallingRock', 15, 4)
g.p(15, 17, 12).p(20, 23, 8)
g.e('spoolFragment', 21, 7)
g.e('lamp', 3, 5)
room('mine_02', N, 'Cart Tunnels', 2, 2, g, 'Spindle and Grit the miner. Falling rock over the middle. High ledge fragment.')

g = G().box().dl().dr()
g.f(22, 1, 28, 8).f(18, 8, 21, 8)
g.c(23, 6, 27, 7)
g.secret(22, 6, 22, 7, cover=(23, 6, 27, 7))
g.e('abilityShrine', 25, 7, ability='lantern')
g.e('lore', 27, 7, dialogue='lore_lantern')
g.p(13, 15, 12).p(15, 17, 9)
g.e('lamp', 6, 10, style='crystal', radius=48)
g.e('lamp', 16, 5, style='crystal', radius=48)
g.e('lamp', 10, 14, style='crystal', radius=40)
g.e('flier', 10, 6)
g.e('crawler', 8, 14)
g.e('burrower', 20, 14)
room('mine_03', N, 'Glowworm Gallery', 3, 2, g,
     'Dark room lit by crystals. Secret: the wall at the end of the upper-right ledge is fake and hides the Lantern Wick shrine.', dark=True)

g = G().box().dl().top(22, 24)
g.e('charger', 16, 14)
g.e('spitter', 27, 14)
g.f(1, 8, 8, 8)
g.e('anchor', 9, 7)
g.p(13, 15, 12)
g.e('spoolFragment', 4, 7)
g.cache(18, 14, 12)
room('mine_06', N, 'Ore Sorting', 4, 2, g,
     'Ladder up to the Spool Store closet (pull the lever up there for a shortcut). Fragment shelf needs the Thread Line.')

g = G().box().dr().top(24, 26)
g.e('abilityShrine', 8, 14, ability='doubleJump')
g.e('crawler', 14, 14)
g.e('hopper', 18, 14)
g.p(2, 5, 11)
g.e('spoolFragment', 3, 10)
g.e('fallingRock', 12, 1)
g.e('lamp', 8, 6)
room('mine_04', N, 'Collapsed Seam', 1, 3, g, 'Double Weave shrine. Try it on the ledge to the left (fragment).')

g = G().box().dl().dr(rows=(8, 10))
g.f(20, 11, 28, 16)
g.f(20, 11, 20, 14, 'g')
g.f(1, 1, 7, 11)
g.c(2, 9, 6, 10)
g.secret(7, 9, 7, 10, cover=(2, 9, 6, 10))
g.e('spoolFragment', 4, 10)
g.p(8, 10, 11).p(11, 13, 13)
g.e('burrower', 10, 14)
g.e('charger', 15, 14)
g.e('lamp', 24, 4)
room('mine_05', N, 'Deep Shaft', 2, 3, g,
     'Double Weave gate: a 4-row ledge with a slick (ungrippable) face. Secret: the fake wall on the left ledge hides a fragment.')

g = G().box().dl(rows=(8, 10)).dr()
g.f(1, 11, 6, 16)
g.e('restSpindle', 14, 14)
g.e('shield', 22, 14)
g.cache(25, 14, 20)
g.e('lamp', 10, 5)
room('mine_07', N, 'Furnace Antechamber', 3, 3, g, 'Spindle before Foreman Gearjaw.')

g = G().box().dl()
g.e('gate', 1, 12, h=3, arena=True)
g.p(6, 9, 11).p(20, 23, 11)
g.e('bossArena', 3, 3, w=24, h=12, boss='gearjaw', bx=18, by=14)
room('mine_08', N, 'Gearjaw Foundry', 4, 3, g, 'Boss: Foreman Gearjaw. Grants the Shear Weave and the second seal.')

# =====================================================================================
# GLASSWATER - east, x 5..7, y -1..1
# =====================================================================================
W = 'glasswater'

g = G().box().dl().dr().top(13, 16)
g.f(6, 14, 9, 14, '~')
g.e('sign', 4, 14, dialogue='sign_glass')
g.e('flier', 20, 6)
g.e('shield', 21, 14)
g.p(23, 26, 12)
g.cache(24, 11, 15)
room('glass_01', W, 'Glass Shore', 5, 0, g, 'Entrance from the Bobbin Gallery thorn hedge. Ladder up to the Reflecting Pools.')

g = G().box().dl().dr().dip(13, 16).top(20, 23)
g.e('restSpindle', 5, 14)
g.e('npc', 9, 14, dialogue='lore_glass', look='diver')
g.e('charger', 26, 14)
g.f(25, 14, 28, 14, '~')
g.e('lamp', 16, 4)
room('glass_02', W, 'Drowned Arcade', 6, 0, g, 'Spindle and Mere. Ladder up to the chapel, dip down to the Undertow.')

g = G().box().dl().top(3, 6)
g.f(12, 15, 21, 15, '^')
g.e('anchor', 15, 10)
g.e('anchor', 19, 10)
g.e('spoolFragment', 26, 14)
g.cache(24, 14, 20)
g.e('flier', 9, 6)
g.p(24, 27, 10)
g.e('spitter', 25, 9)
room('glass_04', W, 'Stillwater Hall', 7, 0, g, 'Spike chasm crossed with the Thread Line; fragment on the far side. Ladder up to the Bellglass Climb.')

g = G().box().dl().dr().dip(20, 23)
g.e('shield', 10, 14)
g.e('flier', 15, 5)
g.p(4, 7, 12)
g.cache(5, 11, 15)
g.e('lamp', 14, 3)
room('glass_05', W, 'Bell Chapel', 6, -1, g, 'Crossroads above the arcade.')

g = G().box().dr().dip(13, 16)
g.f(1, 1, 5, 14)
g.c(1, 12, 4, 14)
g.secret(5, 12, 5, 14, cover=(1, 12, 4, 14))
g.e('spoolFragment', 2, 14)
g.f(8, 15, 11, 15, '~')
g.e('flier', 18, 7)
g.e('crawler', 22, 14)
g.p(22, 25, 11)
g.cache(23, 10, 12)
room('glass_03', W, 'Reflecting Pools', 5, -1, g,
     'Dip down to the Glass Shore (loop). Secret: the left wall at the floor hides a fragment. High ledge needs Double Weave.')

g = G().box().dl().dip(3, 6)
g.f(21, 1, 28, 14)
g.f(16, 4, 17, 11)
g.c(22, 12, 28, 14)
g.secret(21, 12, 21, 14, cover=(22, 12, 28, 14))
g.cache(26, 14, 30)
g.e('spoolFragment', 16, 3)
g.e('flier', 8, 6)
g.e('hopper', 10, 14)
room('glass_06', W, 'Bellglass Climb', 7, -1, g,
     'Wall Grip chimney between the pillar and the east wall; a fragment sits on the pillar. Secret: fake wall at the chimney foot (cache).')

g = G().box().dr().top(13, 16)
g.e('restSpindle', 6, 14)
g.e('charger', 20, 14)
g.e('flier', 9, 5)
g.p(22, 25, 11)
g.e('spoolFragment', 23, 10)
room('glass_07', W, 'Undertow', 6, 1, g, 'Spindle before the Drowned Chorister. Double Weave ledge with a fragment.')

g = G().box().dl()
g.e('gate', 1, 12, h=3, arena=True)
g.p(5, 8, 10).p(13, 16, 7).p(21, 24, 10)
g.e('bossArena', 3, 3, w=24, h=12, boss='chorister', bx=15, by=8)
room('glass_08', W, 'Choir Basin', 7, 1, g, 'Boss: the Drowned Chorister. Grants +1 health and the third seal.')

# =====================================================================================
# WEFTSPIRE - above the hub, x 2..3, y -4..-1
# =====================================================================================
S = 'weftspire'

g = G().box().dip(13, 16).top(22, 25)
g.e('restSpindle', 6, 14)
g.e('lamp', 10, 4)
g.e('lamp', 20, 4)
room('spire_01', S, 'Spire Foot', 3, -1, g, 'Above the seal gate. Spindle. Ladder up.')

g = G().box().dl().dip(22, 25)
g.f(6, 15, 15, 15, '^')
g.e('anchor', 9, 10)
g.e('anchor', 13, 10)
g.e('shield', 20, 14)
g.e('flier', 11, 5)
g.cache(3, 14, 20)
room('spire_02', S, 'Warp Stair', 3, -2, g, 'Thread Line chasm (two anchors) on the way west.')

g = G().box().dr().top(5, 8)
g.f(1, 1, 4, 14)
g.c(1, 12, 3, 14)
g.secret(4, 12, 4, 14, cover=(1, 12, 3, 14))
g.e('spoolFragment', 2, 14)
g.e('lore', 16, 14, dialogue='lore_archive')
g.e('spitter', 24, 14)
g.e('flier', 18, 5)
room('spire_03', S, "Weavers' Archive", 2, -2, g, 'Lore tablet. Secret: fake wall at the floor beside the ladder hides a fragment.')

g = G().box().dr().dip(5, 8)
g.c(10, 15, 22, 15)
g.f(10, 16, 22, 16, '^')
g.e('crumblePlatform', 12, 15, w=2)
g.e('crumblePlatform', 16, 15, w=2)
g.e('crumblePlatform', 20, 15, w=2)
g.e('flier', 16, 6)
g.e('flier', 24, 5)
g.p(14, 18, 7)
g.e('anchor', 16, 8)
g.e('spoolFragment', 16, 6)
room('spire_04', S, 'Frayed Bridge', 2, -3, g, 'Crumbling stepping stones over spikes. A high fragment hangs above the anchor.')

g = G().box().dl().top(13, 16)
g.e('restSpindle', 6, 14)
g.e('npc', 22, 14, dialogue='lore_spire', look='weaver')
g.e('lamp', 10, 4)
room('spire_05', S, 'Last Spindle', 3, -3, g, 'Spindle and the Last Weaver. Ladder up to the Unraveler.')

g = G(2, 1).box().dip(43, 46)
g.f(39, 1, 40, 11)
g.e('gate', 39, 12, h=3, arena=True)
g.p(6, 9, 11).p(16, 20, 8).p(27, 30, 11)
g.e('bossArena', 2, 3, w=35, h=12, boss='unraveler', bx=18, by=8)
room('spire_06', S, 'The Unravelling', 2, -4, g, 'Final boss: the Unraveler.')

# =====================================================================================
# GYM ROOMS (isolated; ?room=gym_<name>)
# =====================================================================================
Y = 'gym'


def gym(rid, name, build, notes):
    g = G(2, 1).box()
    g.e('sign', 3, 14, dialogue='gym_info')
    build(g)
    room(rid, Y, name, 0, 0, g, notes, music='none', world=False)


def b_dash(g):
    g.f(30, 15, 34, 15, '^')
    g.p(44, 47, 11)


def b_wall(g):
    g.f(20, 3, 21, 14).f(25, 3, 26, 14)
    g.c(22, 3, 24, 3)
    g.f(40, 4, 40, 14, 'g')
    g.p(22, 24, 2)


def b_thread(g):
    g.f(15, 15, 44, 15, '^')
    for x in (19, 25, 31, 37):
        g.e('anchor', x, 9)
    g.e('anchor', 50, 4)
    g.p(48, 52, 3)


def b_double(g):
    g.f(20, 11, 24, 16).f(20, 11, 20, 14, 'g')
    g.f(34, 10, 40, 16).f(34, 10, 34, 14, 'g')


def b_shear(g):
    g.f(20, 12, 20, 14, 'X')
    g.f(30, 12, 31, 14, 'x')
    g.e('crawler', 40, 14)
    g.e('shield', 48, 14)


gym('gym_dash', 'Practice: Dash', b_dash, 'Dash runway with a 5-tile spike strip to clear and a ledge to dash onto.')
gym('gym_wall', 'Practice: Grip', b_wall, 'A Wall Grip chimney, and a slick wall that cannot be gripped.')
gym('gym_thread', 'Practice: Thread', b_thread, 'Anchor chain across a long spike floor.')
gym('gym_double', 'Practice: Double', b_double, 'Two slick 4-row and 5-row ledges for the Double Weave.')
gym('gym_shear', 'Practice: Shear', b_shear, 'A thorn hedge, a cracked wall and a shielded foe for the Shear Weave.')


# Keep the old movement sandbox.
def keep_gym_move():
    p = os.path.join(OUT, 'gym_move.json')
    with open(p) as fh:
        return json.load(fh)


# =====================================================================================
def dump_room(d):
    keys = ['id', 'region', 'name', 'music', 'dark', 'background', 'notes']
    out = ['{']
    for k in keys:
        if k in d:
            out.append(f'  {json.dumps(k)}: {json.dumps(d[k])},')
    out.append('  "tiles": [')
    out.append(',\n'.join('    ' + json.dumps(r) for r in d['tiles']))
    out.append('  ],')
    out.append('  "entities": [')
    out.append(',\n'.join('    ' + json.dumps(e) for e in d.get('entities', [])))
    out.append('  ]')
    out.append('}')
    return '\n'.join(out) + '\n'


def main():
    gm = keep_gym_move()
    gm.setdefault('notes', 'Movement sandbox: every surface type and two enemies.')
    gm.setdefault('background', 'gym')
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith('.json'):
            os.remove(os.path.join(OUT, f))
    with open(os.path.join(OUT, 'gym_move.json'), 'w') as fh:
        fh.write(dump_room(gm))
    world = []
    for d, pos in ROOMS:
        with open(os.path.join(OUT, d['id'] + '.json'), 'w') as fh:
            fh.write(dump_room(d))
        if pos:
            world.append({'id': d['id'], 'wx': pos[0], 'wy': pos[1]})
    with open(os.path.join(ROOT, 'world.json'), 'w') as fh:
        fh.write('{\n  "startRoom": "loom_01",\n  "startPos": { "x": 6, "y": 14 },\n  "rooms": [\n')
        fh.write(',\n'.join('    ' + json.dumps(r) for r in world))
        fh.write('\n  ]\n}\n')
    print(f'{len(ROOMS) + 1} rooms, {len(world)} in the world')


main()
