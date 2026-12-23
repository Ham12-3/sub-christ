"""Where doors and windows sit on our own two-door commuter car (metres). Used by the model and by its paint."""
LEN = 9.75; CAB = 8.95; SILL, CANT = .98, 3.15
DOORS = [-4.6, 4.6]; DOOR_W, DOOR_Y0, DOOR_Y1 = 1.32, 1.04, 3.0
LEAF_WIN = (.34, 1.74, 2.88)                    # width, bottom, top of each door window, centred on its leaf
WIN_Y = (1.86, 2.64); BAND = (1.74, 2.76)
def windows(cab):
    w = [(-8.05, 1.5), (-6.25, 1.5), (-2.7, 1.5), (-.9, 1.5), (.9, 1.5), (2.7, 1.5), (6.25, 1.5)]
    return w + ([(7.5, .42)] if cab else [(8.05, 1.5)])
CAB_DOOR = (8.42, .62, 1.16, 2.98); CAB_WIN = (.4, 1.62, 2.78)
# paint sheet: 4096 x 2560
W, H = 4096, 2560; PX = 200; ROW = dict(mid=0, cab=480, roof=960); ROOF_HALF = 1.72; FRONT = (8, 1650, 330); SW = dict(white=(1300, 1700), yellow=(1900, 1700), dark=(2500, 1700), door=(3100, 1700))
NAME = (1000, 2320, 1200, 150); DEST = (2260, 2320, 640, 120); NUM = (2960, 2320, 420, 110); SIGN = (3440, 2310, 150, 190)
def side_uv(row, z, y): return ((z + LEN) * PX + 60) / W, (ROW[row] + 12 + (3.17 - y) * PX) / H
def roof_uv(z, a): return ((z + LEN + .2) * PX + 20) / W, (ROW['roof'] + 336 + a * PX * .96) / H
def front_uv(x, y): return (FRONT[0] + (x + 1.42) * FRONT[2]) / W, (FRONT[1] + (3.45 - y) * FRONT[2]) / H
