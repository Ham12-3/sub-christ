"""The runner. Blender -b -P tools/blender/runner.py [-- --sheet DIR]  ->  public/models/runner.glb
Microsoft Rocketbox person m006 (MIT) with its recorded runs, plus a jump, landing, slide, stumble and fall posed here by joint angles on the same skeleton.
In this file the person faces -Y, their left is +X, Z is up, units are metres. --sheet also renders every clip from the side and behind."""
import bpy, bmesh, math, os, sys, numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")); SRC = ROOT + "/assets-src/rocketbox/"; OUT = ROOT + "/public/models/runner.glb"; TMP = bpy.app.tempdir
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []; SHEET = ARGS[ARGS.index("--sheet") + 1] if "--sheet" in ARGS else None
rad, X, Y, Z = math.radians, Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)); B = "Bip01 "
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene; scene.render.fps = 30

# ---------------------------------------------------------------- the person, at 1 unit = 1 metre with no hidden scale
bpy.ops.import_scene.fbx(filepath=SRC + "Export/Male_Adult_04.fbx")
arm = bpy.data.objects["Bip01"]; body = next(o for o in bpy.data.objects if o.type == "MESH")
if arm.animation_data: arm.animation_data_clear()
for pb in arm.pose.bones: pb.matrix_basis = Matrix()
for o in [o for o in bpy.data.objects if o.type == "EMPTY"]: bpy.data.objects.remove(o)
mw = body.matrix_world.copy(); body.parent = None; body.matrix_world = mw
bpy.ops.object.select_all(action="DESELECT"); arm.select_set(True); body.select_set(True); bpy.context.view_layer.objects.active = arm
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
arm.name = "runner-rig"; body.name = "runner-body"; bones = [b.name for b in arm.data.bones]
REST = {b.name: b.matrix_local.to_quaternion() for b in arm.data.bones}; HEAD = {b.name: b.head_local.copy() for b in arm.data.bones}; UP = {b.name: b.parent.name if b.parent else None for b in arm.data.bones}
kids = {}
for b in bones: kids.setdefault(UP[b], []).append(b)
def subtree(b, stop=()):                                       # everything a joint carries; the legs hang from the first spine bone in this rig, so bending the back skips them
    out = [b]
    for k in kids.get(b, []):
        if k not in stop: out += subtree(k, stop)
    return out
LEGS = (B + "L Thigh", B + "R Thigh"); SUB = {b: subtree(b, LEGS if "Spine" in b else ()) for b in bones}

class Pose:
    """World rotation of every bone and the place of the pelvis."""
    def __init__(s, q=None, p=None): s.q = dict(q or REST); s.p = (p or HEAD[B + "Pelvis"]).copy()
    def copy(s): return Pose(s.q, s.p)
    def turn(s, b, q):
        for k in SUB[B + b]: s.q[k] = q @ s.q[k]
        return s
    def heads(s):
        h = {}
        for b in bones: u = UP[b]; h[b] = s.p.copy() if u is None else h[u] + (s.q[u] @ REST[u].inverted()) @ (HEAD[b] - HEAD[u])
        return h
    def point(s, b, rest_point, h=None): h = h or s.heads(); return h[b] + (s.q[b] @ REST[b].inverted()) @ (rest_point - HEAD[b])
    def feet(s):                                               # heel, ball and toe tip of both shoes: L then R
        h = s.heads(); out = []
        for k in "LR":
            f, t = B + k + " Foot", B + k + " Toe0"; a, c = HEAD[f], HEAD[t]
            out.append([s.point(f, Vector((a.x, a.y + 0.045, 0)), h), s.point(f, Vector((c.x, c.y, 0)), h), s.point(t, Vector((c.x, c.y - 0.075, 0.004)), h)])
        return out
    def low(s): return min(p.z for f in s.feet() for p in f)
fwd = lambda d: Quaternion(X, -rad(d))                          # swings a hanging limb forward, bends an upright back backward
def straight():
    p = Pose()
    for k in "LR":
        for a, b in ((" UpperArm", " Forearm"), (" Forearm", " Hand")):
            h = p.heads(); d = h[B + k + b] - h[B + k + a]; p.turn(k + a, d.rotation_difference(-Z))
        for a, b in ((" Thigh", " Calf"), (" Calf", " Foot")):
            h = p.heads(); d = h[B + k + b] - h[B + k + a]; p.turn(k + a, d.rotation_difference(-Z)); f = d.rotation_difference(-Z)
            if a == " Calf": p.turn(k + " Foot", f.inverted())
        for i in range(1, 5):                                   # loosely curled fingers
            for j, c in (("", 28), ("1", 38), ("2", 22)):
                n = f"{k} Finger{i}{j}"; h = p.heads(); ax = (p.q[B + k + " Hand"] @ REST[B + k + " Hand"].inverted()) @ Y
                if B + n in p.q: p.turn(n, Quaternion(ax, rad(c if k == "L" else -c)))
    return p
BASE = straight()
KEYS = "h pitch roll yaw bend side twist nod look".split()     # pelvis height above the ground (0 = put the lower foot on the ground), pelvis and back angles
LEG = ("hip", "out", "knee", "toe", "turn"); ARM = ("sh", "wide", "el", "inw", "wr")
NAMES = KEYS + [k + a for k in "LR" for a in LEG] + [k + a for k in "LR" for a in ARM]
DEF = dict(Lout=2, Rout=2, Lsh=0, Rsh=0, Lwide=9, Rwide=9, Lel=15, Rel=15)
def P(**k): d = {n: 0.0 for n in NAMES}; d.update(DEF); d.update(k); assert all(n in NAMES for n in k), k; return np.array([d[n] for n in NAMES], float)
def flip(v): d = dict(zip(NAMES, v)); o = {n: d[("R" if n[0] == "L" else "L") + n[1:]] if n[0] in "LR" else d[n] for n in NAMES}; o.update(roll=-d["roll"], yaw=-d["yaw"], side=-d["side"], twist=-d["twist"], look=-d["look"]); return np.array([o[n] for n in NAMES])
def build(v):
    d = dict(zip(NAMES, v)); p = BASE.copy()
    for k, m in (("L", 1), ("R", -1)):
        g = lambda n: d[k + n]
        p.turn(k + " Foot", fwd(g("toe"))); p.turn(k + " Calf", fwd(-g("knee")))
        p.turn(k + " Thigh", Quaternion(Z, rad(m * g("turn")))); p.turn(k + " Thigh", Quaternion(Y, -rad(m * g("out")))); p.turn(k + " Thigh", fwd(g("hip")))
        p.turn(k + " Hand", fwd(g("wr"))); p.turn(k + " Forearm", fwd(g("el"))); p.turn(k + " UpperArm", Quaternion(Z, -rad(m * g("inw")))); p.turn(k + " UpperArm", Quaternion(Y, -rad(m * g("wide")))); p.turn(k + " UpperArm", fwd(g("sh")))
    p.turn("Head", fwd(-d["nod"] * 0.6) @ Quaternion(Z, rad(d["look"]) * 0.6)); p.turn("Neck", fwd(-d["nod"] * 0.4) @ Quaternion(Z, rad(d["look"]) * 0.4))
    for b in ("Spine2", "Spine1", "Spine"): p.turn(b, Quaternion(Z, rad(d["twist"] / 3)) @ Quaternion(Y, rad(d["side"] / 3)) @ fwd(-d["bend"] / 3))
    r = Quaternion(Z, rad(d["yaw"])) @ Quaternion(Y, rad(d["roll"])) @ fwd(-d["pitch"])
    for b in bones: p.q[b] = r @ p.q[b]
    p.p = Vector((0, 0, d["h"] or 1.0))
    if not d["h"]: p.p.z -= p.low()
    return p
def clip(keys, seconds=None):                                  # keys: (time, values). Smooth curve through them, 30 frames a second
    t = np.array([k[0] for k in keys]); v = np.array([k[1] for k in keys]); m = np.zeros_like(v)
    for r in v: r[0] = r[0] or build(r).p.z                     # settle 'on the ground' heights first, so the curve runs between real heights
    for i in range(1, len(t) - 1):
        a, b = (v[i] - v[i - 1]) / (t[i] - t[i - 1]), (v[i + 1] - v[i]) / (t[i + 1] - t[i]); m[i] = np.where(a * b > 0, 2 * a * b / np.where(a + b == 0, 1, a + b), 0)
    m[0], m[-1] = (v[1] - v[0]) / (t[1] - t[0]), 0; out = []
    for x in np.arange(0, round(t[-1] * 30) + 1) / 30:
        i = int(np.clip(np.searchsorted(t, x, "right") - 1, 0, len(t) - 2)); h = t[i + 1] - t[i]; u = min(1, (x - t[i]) / h)
        out.append(build((2 * u**3 - 3 * u**2 + 1) * v[i] + (u**3 - 2 * u**2 + u) * h * m[i] + (3 * u**2 - 2 * u**3) * v[i + 1] + (u**3 - u**2) * h * m[i + 1]))
    return out

# ---------------------------------------------------------------- recorded clips
def recorded(name):
    old = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=SRC + f"all_animations_max_motextr_xy/{name}.max.fbx"); new = set(bpy.data.objects) - old
    s = next(o for o in new if o.type == "ARMATURE"); e = next(o for o in new if "MotionExtraction" in o.name); n = int(s.animation_data.action.frame_range[1]); out, way = [], []
    for f in range(1, n + 1):
        scene.frame_set(f); w = s.matrix_world; g = e.matrix_world.translation
        p = Pose({b: (w @ s.pose.bones[b].matrix).to_quaternion() if b in s.pose.bones else REST[b] for b in bones}); p.p = w @ s.pose.bones[B + "Pelvis"].head - Vector((g.x, g.y, 0)); out.append(p); way.append(-g.y)
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    return out, way
def face_still(ps):                                            # the clips carry no face or finger data worth keeping: keep the face at rest relative to the head
    hd = B + "Head"
    for p in ps:
        for b in SUB[hd]:
            if b != hd: p.q[b] = p.q[hd] @ REST[hd].inverted() @ REST[b]
    return ps
def sprint(ps, hip, knee, arms, lean):
    """The same recorded run with a longer stride: the legs swing further about their own average, the rest follows, and the feet are put back on the ground."""
    n = len(ps) - 1; out = [p.copy() for p in ps]; low0 = [p.low() for p in ps]
    ang = lambda p, a, b: (lambda d: math.degrees(math.atan2(-d.y, -d.z)))((lambda h: h[B + b] - h[B + a])(p.heads()))
    for k in "LR":
        th = [ang(p, k + " Thigh", k + " Calf") for p in ps]; mid = np.mean(th[:-1]); ua = [ang(p, k + " UpperArm", k + " Forearm") for p in ps]; am = np.mean(ua[:-1])
        for p, a, u in zip(out, th, ua):
            kn = (p.q[B + k + " Thigh"] @ REST[B + k + " Thigh"].inverted()).inverted() @ (p.q[B + k + " Calf"] @ REST[B + k + " Calf"].inverted()); bend = math.degrees(kn.angle); axis = (p.q[B + k + " Thigh"] @ REST[B + k + " Thigh"].inverted()) @ X
            p.turn(k + " Calf", Quaternion(axis, rad(knee * max(0, min(1, (bend - 45) / 45)))))
            p.turn(k + " Thigh", fwd((hip - 1) * (a - mid) + 4)); p.turn(k + " UpperArm", fwd((arms - 1) * (u - am)))
    for p in out:
        for b in ("Spine", "Spine1"): p.turn(b, fwd(-lean / 2))
        p.turn("Neck", fwd(lean * 0.7))
    off = np.array([a - p.low() for a, p in zip(low0, out)][:-1])
    for _ in range(2): off = (np.roll(off, 1) + 2 * off + np.roll(off, -1)) / 4
    for i, p in enumerate(out): p.p.z += off[i % n]
    lift = -min(p.low() for p in out)
    for p in out: p.p.z += lift
    return out
CLIPS, SPEED = {}, {}
raw, way = recorded("m_run_fast_02"); face_still(raw); CLIPS["sprint"] = sprint(raw, 1.24, 12, 1.12, 0); SPEED["sprint"] = way[-1] / ((len(raw) - 1) / 30) * 1.24
raw, way = recorded("m_run_stop"); CLIPS["stop"] = face_still(raw); STOP = way[-1]
CLIPS["idle"] = [CLIPS["stop"][-1].copy(), CLIPS["stop"][-1].copy()]

# ---------------------------------------------------------------- posed clips. "Lead" leg is the left; every one is also saved mirrored
arms = lambda f, b, **k: dict(Rsh=f, Rel=88, Rinw=18, Lsh=b, Lel=72, Linw=8, **k)
leap = [(0.00, P(h=0.93, pitch=6, bend=5, twist=-8, nod=-6, Lhip=84, Lknee=100, Ltoe=4, Rhip=-22, Rknee=12, Rtoe=-38, Lsh=-46, Lel=76, Lwide=16, Rsh=58, Rel=94, Rwide=10, Rinw=22)),
        (0.16, P(h=0.97, pitch=4, bend=8, twist=-10, nod=-2, Lhip=88, Lknee=72, Ltoe=0, Rhip=-24, Rknee=46, Rtoe=-34, Lsh=-40, Lel=62, Lwide=26, Rsh=66, Rel=76, Rwide=16, Rinw=18)),
        (0.33, P(h=0.98, pitch=5, bend=14, twist=-6, nod=2, Lhip=82, Lknee=50, Ltoe=4, Rhip=-14, Rknee=84, Rtoe=-28, Lsh=-22, Lel=52, Lwide=38, Rsh=50, Rel=58, Rwide=28, Rinw=10)),
        (0.48, P(h=0.96, pitch=6, bend=16, twist=2, nod=6, Lhip=62, Lknee=30, Ltoe=8, Rhip=6, Rknee=98, Rtoe=-20, Lsh=4, Lel=54, Lwide=40, Rsh=22, Rel=56, Rwide=36, Rinw=6)),
        (0.60, P(h=0.93, pitch=7, bend=13, twist=6, nod=8, Lhip=38, Lknee=15, Ltoe=8, Rhip=26, Rknee=100, Rtoe=-12, Lsh=26, Lel=68, Lwide=30, Rsh=-8, Rel=60, Rwide=30, Rinw=6)),
        (0.67, P(h=0.90, pitch=8, bend=12, twist=8, nod=8, Lhip=26, Lknee=16, Ltoe=6, Rhip=34, Rknee=98, Rtoe=-8, Lsh=36, Lel=78, Lwide=22, Rsh=-22, Rel=66, Rwide=24, Rinw=8))]
# landing: heel to flat, knee and hip take the weight, then the other leg drives through into the next stride
land = [(0.00, leap[-1][1]),
        (0.07, P(pitch=12, bend=20, twist=8, nod=14, Lhip=40, Lknee=50, Ltoe=10, Rhip=40, Rknee=104, Rtoe=-6, Lsh=30, Lel=76, Lwide=24, Rsh=-26, Rel=68, Rwide=26, Rinw=8)),
        (0.15, P(pitch=16, bend=22, twist=4, nod=16, Lhip=30, Lknee=62, Ltoe=22, Rhip=62, Rknee=100, Rtoe=0, Lsh=10, Lel=76, Lwide=20, Rsh=-6, Rel=74, Rwide=20, Rinw=10)),
        (0.25, P(pitch=12, bend=12, twist=-6, nod=8, Lhip=-2, Lknee=24, Ltoe=0, Rhip=80, Rknee=94, Rtoe=4, Lsh=-34, Lel=80, Lwide=14, Rsh=38, Rel=92, Rwide=12, Rinw=18, Lout=2)),
        (0.32, P(h=0.90, pitch=9, bend=8, twist=-8, nod=2, Lhip=-26, Lknee=16, Ltoe=-30, Rhip=74, Rknee=76, Rtoe=4, Lsh=-46, Lel=78, Lwide=14, Rsh=52, Rel=94, Rwide=10, Rinw=20))]
# feet-first slide on the left hip: left leg folded under, right leg out in front, leaning back on the left hand
down = P(h=0.235, pitch=-34, roll=16, yaw=10, bend=4, side=6, twist=6, nod=30, look=-6, Lhip=50, Lout=22, Lknee=104, Lturn=78, Ltoe=-30, Rhip=55, Rout=4, Rknee=20, Rtoe=6, Lsh=-42, Lwide=30, Lel=26, Lwr=-34, Rsh=34, Rwide=26, Rel=62, Rinw=4)
slide = [(0.00, P(h=0.86, pitch=8, bend=8, Lhip=20, Lknee=30, Rhip=60, Rknee=80, Lsh=-30, Lel=80, Rsh=40, Rel=90)),
         (0.10, P(h=0.50, pitch=-14, roll=10, yaw=6, bend=10, nod=18, Lhip=60, Lout=18, Lknee=118, Lturn=40, Ltoe=-16, Rhip=74, Rout=4, Rknee=44, Rtoe=10, Lsh=-44, Lwide=36, Lel=34, Lwr=-20, Rsh=48, Rwide=30, Rel=60)),
         (0.20, down), (0.45, down + P(h=0.005, pitch=-2, bend=2, nod=1, Rknee=-3, Rsh=8) - P()), (0.70, down)]
rise = [(0.00, down),
        (0.10, P(pitch=-6, roll=12, yaw=8, bend=30, nod=18, Lhip=62, Lout=20, Lknee=126, Lturn=34, Ltoe=0, Rhip=70, Rout=3, Rknee=66, Rtoe=10, Lsh=-30, Lwide=28, Lel=18, Lwr=-40, Rsh=58, Rwide=18, Rel=50)),
        (0.21, P(pitch=22, roll=4, yaw=4, bend=30, nod=30, Lhip=30, Lout=8, Lknee=98, Ltoe=0, Rhip=82, Rout=3, Rknee=104, Rtoe=14, Lsh=36, Lwide=16, Lel=70, Rsh=-20, Rwide=18, Rel=60)),
        (0.32, P(pitch=20, bend=16, nod=20, Lhip=52, Lknee=100, Ltoe=0, Rhip=18, Rknee=42, Rtoe=10, Lsh=44, Lel=86, Linw=14, Rsh=-40, Rel=74)),
        (0.40, P(h=0.88, pitch=12, bend=8, nod=8, twist=8, Lhip=78, Lknee=88, Ltoe=4, Rhip=-22, Rknee=16, Rtoe=-28, Lsh=50, Lel=92, Linw=18, Rsh=-44, Rel=78))]
# stumble: the right toe catches, the body goes over it, two long low steps save it with the arms out
trip = [(0.00, P(h=0.88, pitch=10, bend=8, Lhip=40, Lknee=40, Rhip=-14, Rknee=30, Rtoe=-20, Lsh=-20, Lel=80, Rsh=30, Rel=88)),
        (0.10, P(h=0.84, pitch=26, roll=5, bend=24, nod=-8, twist=-10, Lhip=66, Lknee=62, Rhip=-22, Rknee=72, Rtoe=-34, Lsh=50, Lwide=44, Lel=40, Rsh=74, Rwide=36, Rel=34)),
        (0.24, P(pitch=32, roll=7, side=6, bend=30, nod=10, twist=-6, look=8, Lhip=74, Lknee=70, Ltoe=16, Rhip=-6, Rknee=78, Rtoe=-20, Lsh=70, Lwide=60, Lel=24, Rsh=34, Rwide=72, Rel=22)),
        (0.40, P(pitch=30, roll=-6, side=-6, bend=26, nod=16, twist=8, Lhip=10, Lknee=52, Ltoe=0, Rhip=78, Rknee=68, Rtoe=6, Lsh=8, Lwide=74, Lel=26, Rsh=58, Rwide=48, Rel=36)),
        (0.54, P(pitch=24, roll=-3, bend=20, nod=16, Lhip=20, Lknee=96, Ltoe=-14, Rhip=54, Rknee=62, Rtoe=20, Lsh=26, Lwide=48, Lel=50, Rsh=10, Rwide=40, Rel=50)),
        (0.70, P(h=0.86, pitch=14, bend=10, nod=10, Lhip=74, Lknee=86, Rhip=-20, Rknee=16, Rtoe=-26, Lsh=-30, Lel=78, Lwide=18, Rsh=46, Rel=88, Rwide=14))]
# hit something face on: hands up, thrown back, sits down hard, ends propped on the hands
fall = [(0.00, P(h=0.88, pitch=8, bend=6, Lhip=50, Lknee=60, Rhip=-10, Rknee=24, Rtoe=-14, Lsh=50, Lel=80, Rsh=60, Rel=84)),
        (0.09, P(h=0.90, pitch=-4, bend=-4, nod=-14, look=26, Lhip=46, Lknee=74, Rhip=6, Rknee=16, Rtoe=-6, Lsh=84, Lwide=24, Lel=70, Linw=20, Rsh=88, Rwide=26, Rel=74, Rinw=24)),
        (0.26, P(h=0.84, pitch=-22, bend=10, nod=14, look=16, Lhip=52, Lknee=46, Ltoe=10, Rhip=14, Rknee=48, Rtoe=10, Lsh=58, Lwide=56, Lel=36, Rsh=48, Rwide=62, Rel=34)),
        (0.46, P(pitch=-24, bend=26, nod=20, look=6, Lhip=78, Lknee=66, Ltoe=14, Rhip=74, Rknee=94, Rtoe=16, Lsh=6, Lwide=48, Lel=28, Lwr=-20, Rsh=0, Rwide=50, Rel=26, Rwr=-20)),
        (0.64, P(h=0.145, pitch=-30, bend=14, nod=24, look=0, Lhip=80, Lout=8, Lknee=48, Ltoe=-30, Rhip=91, Rout=10, Rknee=70, Rtoe=-30, Lsh=-34, Lwide=24, Lel=14, Lwr=-56, Rsh=-36, Rwide=26, Rel=14, Rwr=-56)),
        (0.78, P(h=0.150, pitch=-36, bend=18, nod=10, look=-8, Lhip=75, Lout=10, Lknee=46, Ltoe=-30, Rhip=88, Rout=12, Rknee=74, Rtoe=-30, Lsh=-32, Lwide=26, Lel=22, Lwr=-54, Rsh=-34, Rwide=28, Rel=20, Rwr=-54)),
        (1.20, P(h=0.145, pitch=-30, bend=22, nod=26, look=-14, Lhip=79, Lout=10, Lknee=46, Ltoe=-32, Rhip=93, Rout=12, Rknee=74, Rtoe=-30, Lsh=-36, Lwide=24, Lel=18, Lwr=-56, Rsh=-38, Rwide=26, Rel=16, Rwr=-56))]
for n, k in dict(leap=leap, land=land, slide=slide, rise=rise, trip=trip).items(): CLIPS[n + "L"] = clip(k); CLIPS[n + "R"] = clip([(t, flip(v)) for t, v in k])
CLIPS["fall"] = clip(fall)

# ---------------------------------------------------------------- pictures
def pixels(path): i = bpy.data.images.load(path); a = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(a); r = a.reshape(i.size[1], i.size[0], 4)[::-1].copy(); bpy.data.images.remove(i); return r   # row 0 at the top
def image(name, a, data=False):
    if a.shape[2] == 3: a = np.dstack([a, np.ones(a.shape[:2])])
    i = bpy.data.images.new(name, a.shape[1], a.shape[0], alpha=True); i.pixels.foreach_set(np.clip(a[::-1], 0, 1).astype(np.float32).ravel()); i.filepath_raw = os.path.join(TMP, name + ".png"); i.file_format = "PNG"; i.save(); bpy.data.images.remove(i)
    r = bpy.data.images.load(os.path.join(TMP, name + ".png")); r.name = name; r.colorspace_settings.name = "Non-Color" if data else "sRGB"; return r
half = lambda a: (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
T = SRC + "Textures/m006_"; col = pixels(T + "body_color.tga")[..., :3]; n = col.shape[0]; yy, xx = np.mgrid[0:n, 0:n] / n; r, g, b = col[..., 0], col[..., 1], col[..., 2]; lum = col.mean(-1)
# the lettering on the T-shirt goes, and its bright cyan becomes a quiet slate blue
pink = (xx > .44) & (xx < .56) & (yy > .44) & (yy < .62) & (r > g * 1.15) & (r > .25); shirt = (xx > .44) & (xx < .56) & (yy > .44) & (yy < .62) & (b > r * 1.8)
col[pink] = col[shirt].mean(0)
cyan = ((b > r * 1.7) & (g > r * 1.25) & ~((yy > .84) & ((xx < .34) | (xx > .64)))) | pink; l = col.mean(-1, keepdims=True); col = np.where(cyan[..., None], l * np.array([.62, .78, .98]) * .8, col)
jacket = (((xx > .29) & (xx < .71) & (yy < .37)) | ((xx > .30) & (xx < .69) & (yy > .43) & (yy < .80)) | (((xx < .30) | (xx > .69)) & (yy > .43) & (yy < .835))) & (lum < .34) & ~cyan
col = np.where(jacket[..., None], np.clip(l * np.array([.86, .98, 1.14]) * 1.75 + .012, 0, 1), col)          # faded navy, so the runner reads against dark ballast
spec = pixels(T + "body_specular.tga")[..., :3].mean(-1); skin = (yy > .83) & ((xx < .25) | (xx > .75)) & (r > b * 1.25)
rough = np.where(skin, .58 - spec * .4, np.where(jacket, .74 - spec, .9 - spec * .8)); orm = lambda q: np.dstack([np.ones_like(q), np.clip(q, .38, 1), np.zeros_like(q)])
IM = dict(body=image("body", col), body_n=image("body_n", pixels(T + "body_normal.tga")[..., :3], True), body_r=image("body_r", half(half(orm(rough))), True))
hs = pixels(T + "head_specular.tga")[..., :3].mean(-1); hc = pixels(T + "head_color.tga")[..., :3]; hy = np.mgrid[0:n, 0:n][0] / n
# tight curls over the scalp: worms of noise about 8 mm across, dark in the gaps, catching light on top
def blur(a, s): f = np.fft.fftfreq(a.shape[0]); return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (f[:, None] ** 2 + f[None, :] ** 2))).real
rnd = np.random.default_rng(9); worm = blur(rnd.normal(0, 1, (1024, 1024)), 3.4); worm = 1 - np.abs(worm) / worm.std() * .75; tuft = blur(rnd.normal(0, 1, (1024, 1024)), 13); tuft /= tuft.std(); curl = np.clip(worm, -.6, 1) * .8 + tuft * .3
hh = half(hc); hn = half(pixels(T + "head_normal.tga")[..., :3]) * 2 - 1; hv = np.mgrid[0:1024, 0:1024][0] / 1024
scalp = np.clip(blur(((hh.mean(-1) < .25) & (hv < .45)).astype(float), 5) * 1.8 - .5, 0, 1)[..., None]      # hair above the brows, faded at the hairline
hh = hh * (1 - scalp) + np.clip(np.array([.150, .112, .090]) * (.55 + .85 * np.clip(curl, 0, 1.2)[..., None]), 0, 1) * scalp
gx, gy = (np.roll(curl, -1, 1) - np.roll(curl, 1, 1)) * 1.5, (np.roll(curl, 1, 0) - np.roll(curl, -1, 0)) * 1.5; hn = hn + np.dstack([-gx, -gy, np.zeros_like(gx)]) * scalp; hn /= np.linalg.norm(hn, axis=2, keepdims=True)
IM.update(head=image("head", hh), head_n=image("head_n", hn * .5 + .5, True), head_r=image("head_r", half(half(orm(np.where(hc.mean(-1) < .22, .85, .62 - hs * .55)))), True), hair=image("hair", half(pixels(T + "opacity_color.tga"))))
# knitted wool: rows of V stitches; and a tight canvas weave
m = 256; v, u = np.mgrid[0:m, 0:m] / m; rng = np.random.default_rng(4); fuzz = rng.normal(0, 1, (m, m)); fuzz = (fuzz + np.roll(fuzz, 1, 0) + np.roll(fuzz, 1, 1)) / 2
cu = (u * 8) % 1; h = np.abs(np.sin(np.pi * ((v * 12 + np.abs(cu - .5) * 1.1) % 1))) ** .7 * np.sin(np.pi * ((cu * 2) % 1)) ** .5 + fuzz * .035
def bump(h, k): gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * k; q = np.dstack([-gx, -gy, np.ones_like(h)]); return q / np.linalg.norm(q, axis=2, keepdims=True) * .5 + .5
stripe = ((v * 4) % 1 > .80)[..., None]; wool = np.where(stripe, np.array([.80, .76, .68]), np.array([.60, .085, .075])) * (.45 + .6 * h[..., None])
weave = np.sin(u * m * np.pi / 4) * np.sin(v * m * np.pi / 4) * .5 + fuzz * .25; canvas = np.array([.62, .42, .15]) * (1 + weave[..., None] * .10 + np.repeat(np.repeat(rng.normal(0, .035, (32, 32)), 8, 0), 8, 1)[..., None])
IM.update(wool=image("wool", wool), wool_n=image("wool_n", bump(h, 1.6), True), canvas=image("canvas", canvas), canvas_n=image("canvas_n", bump(weave, .35), True))
def material(name, base=None, nor=None, rgh=None, colour=(.02, .02, .022), rough=.8, mask=False, strength=1):
    k = bpy.data.materials.new(name); k.use_nodes = True; t = k.node_tree; q = t.nodes["Principled BSDF"]; q.inputs["Roughness"].default_value = rough; q.inputs["Base Color"].default_value = (*colour, 1); q.inputs["Specular IOR Level"].default_value = .5
    def tex(i): z = t.nodes.new("ShaderNodeTexImage"); z.image = i; return z
    if base: z = tex(base); t.links.new(z.outputs["Color"], q.inputs["Base Color"]); mask and t.links.new(z.outputs["Alpha"], q.inputs["Alpha"])
    if nor: z = t.nodes.new("ShaderNodeNormalMap"); z.inputs["Strength"].default_value = strength; t.links.new(tex(nor).outputs["Color"], z.inputs["Color"]); t.links.new(z.outputs["Normal"], q.inputs["Normal"])
    if rgh: z = t.nodes.new("ShaderNodeSeparateColor"); t.links.new(tex(rgh).outputs["Color"], z.inputs["Color"]); t.links.new(z.outputs["Green"], q.inputs["Roughness"]); t.links.new(z.outputs["Blue"], q.inputs["Metallic"])
    k.use_backface_culling = not mask; k.diffuse_color = (*colour, 1); return k
body.data.materials[0] = material("body", IM["body"], IM["body_n"], IM["body_r"]); body.data.materials[1] = material("head", IM["head"], IM["head_n"], IM["head_r"]); body.data.materials[2] = material("hair", IM["hair"], rough=.88, mask=True)
M_WOOL, M_PACK, M_TRIM, M_BAND = material("wool", IM["wool"], IM["wool_n"], rough=.96), material("canvas", IM["canvas"], IM["canvas_n"], rough=.82), material("trim", colour=(.022, .021, .024), rough=.7), material("band", colour=(.62, .62, .58), rough=.35)

# ---------------------------------------------------------------- scarf and backpack, built on the standing body
bpy.ops.object.select_all(action="DESELECT"); mesh = body.data; W = [v.co.copy() for v in mesh.vertices]
skin_tree = BVHTree.FromPolygons(W, [tuple(p.vertices) for p in mesh.polygons]); names = [g.name for g in body.vertex_groups]
from mathutils.kdtree import KDTree
kd = KDTree(len(W)); [kd.insert(c, i) for i, c in enumerate(W)]; kd.balance()
def weights_at(p): _, i, _ = kd.find(p); return {names[g.group]: g.weight for g in mesh.vertices[i].groups if g.weight > .01}
PARTS = []
def grid(rows, mat, weigh, closed_u=False, caps=False, uv=(1, 1)):    # rows of points -> smooth surface; u runs along a row, v from row to row
    bm = bmesh.new(); L = bm.loops.layers.uv.new("UVMap"); vs = [[bm.verts.new(p) for p in r] for r in rows]; w = len(rows[0]); n = len(rows)
    for i in range(n - 1):
        for j in range(w if closed_u else w - 1):
            k = (j + 1) % w; f = bm.faces.new((vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j])); f.smooth = True
            for l, (a, c) in zip(f.loops, ((j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1))): l[L].uv = (a / (w if closed_u else w - 1) * uv[0], c / (n - 1) * uv[1])
    if caps: bm.faces.new(vs[0][::-1]); bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new("part"); bm.to_mesh(me); bm.free(); me.materials.append(mat); o = bpy.data.objects.new("part", me); scene.collection.objects.link(o)
    for v in me.vertices:
        for g, x in weigh(v.co).items(): (o.vertex_groups.get(g) or o.vertex_groups.new(name=g)).add([v.index], x, "REPLACE")
    PARTS.append(o); return o
def tube(path, rad_a, mat, weigh, closed=False, seg=8, rad_b=None, uv=(1, 1), up=Z):
    rows = []; n = len(path)
    for i, p in enumerate(path):
        t = (path[(i + 1) % n] - path[i - 1]) if closed else (path[min(n - 1, i + 1)] - path[max(0, i - 1)]); t.normalize(); a = t.cross(up); a = a.normalized() if a.length > .05 else t.cross(X).normalized(); c = a.cross(t)
        rows.append([p + a * math.cos(q) * rad_a + c * math.sin(q) * (rad_b or rad_a) for q in np.linspace(0, 2 * math.pi, seg, endpoint=False)])
    if closed: rows.append(rows[0])
    return grid(rows, mat, weigh, True, not closed, uv)
S2, NK = B + "Spine2", B + "Neck"; onpack = lambda p: {S2: 1.0}
neck = lambda z, a: (lambda c: skin_tree.ray_cast(c + Vector((math.sin(a), -math.cos(a), 0)) * .4, -Vector((math.sin(a), -math.cos(a), 0))))(Vector((0, .01, z)))
def wrap(z0, tilt, r, gap, phase, thick):                       # one turn of scarf resting on whatever is under it
    pts = []
    for a in np.linspace(0, 2 * math.pi, 40, endpoint=False):
        z = z0 - math.cos(a) * tilt + math.sin(a * 3 + phase) * .006; hit = neck(z, a)[0]; d = Vector((math.sin(a), -math.cos(a), 0)); k = min(.135, ((hit - Vector((0, .01, z))).length if hit else .09)); pts.append(Vector((0, .01, z)) + d * (k + gap + .004 * math.sin(a * 5 + phase)))
    for _ in range(3): pts = [(pts[i - 1] + pts[i] * 2 + pts[(i + 1) % len(pts)]) / 4 for i in range(len(pts))]
    return tube(pts, r, M_WOOL, lambda p: {S2: .45, NK: .55}, True, 14, thick, (2, 7))
wrap(1.500, .022, .026, .025, 0, .043); wrap(1.548, .012, .023, .021, 2.1, .036)
back = lambda x, z: skin_tree.ray_cast(Vector((x, .6, z)), -Y)[0].y
# tail: four extra bones, streaming back over the pack; the game moves them
TAIL = [Vector((.055, .118 + .13 * i * .93, 1.50 - .13 * i * .30)) for i in range(5)]
bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode="EDIT"); prev = arm.data.edit_bones[S2]
for i in range(4): e = arm.data.edit_bones.new(f"scarf{i}"); e.head, e.tail = TAIL[i], TAIL[i + 1]; e.parent = prev; prev = e
bpy.ops.object.mode_set(mode="OBJECT")
def tail_weight(p):
    t = max(0, min(3.999, (p.y - TAIL[0].y) / (.13 * .93) - .5)); i = int(t); return {f"scarf{i}": 1 - (t - i), f"scarf{min(3, i + 1)}": t - i} if i < 3 else {"scarf3": 1.0}
rows = []; N = 22
for i in range(N + 1):
    f = i / N * 4; k = min(3, int(f)); c = TAIL[k].lerp(TAIL[k + 1], f - k); w = .046 + .018 * min(1, i / 5); th = .008; fold = .012 * math.sin(i * .9)
    rows.append([c + Vector((x * w, 0, s * th + fold * x + .006 * math.cos(x * 5))) for x, s in [(-1, -.4), (-.5, -1), (0, -1), (.5, -1), (1, -.4), (1, .4), (.5, 1), (0, 1), (-.5, 1), (-1, .4)]])
grid(rows, M_WOOL, tail_weight, True, True, (1.6, 4))
for j in range(9): x = (j - 4) / 4.4 * .064; p = TAIL[4] + Vector((x, -.004, 0)); tube([p, p + Vector((x * .06, .03, -.008)), p + Vector((x * .15 + .004 * (j % 3 - 1), .062, -.022))], .0045, M_WOOL, tail_weight, seg=5, uv=(.2, .3))
# backpack: puffed box, pocket, zips, reflective strip, handle and shoulder straps lying on the jacket
BY = max(back(x, z) for x in (-.08, 0, .08) for z in (1.12, 1.25, 1.38)); sgnp = lambda c, e: math.copysign(abs(c) ** e, c)
from mathutils import noise
sag = lambda p: Vector((p.x, p.y, p.z)) + Vector((noise.noise(p * 13), noise.noise(p * 13 + Vector((7, 3, 1))), noise.noise(p * 9 + Vector((2, 9, 4))))) * .0065 + Vector((0, 0, -.012 * max(0, 1 - abs(p.z - 1.10) / .12) * (p.y - BY) * 6))   # soft, half full
def puff(c, a, e1=.38, e2=.42, nu=44, nv=26): return [[sag(c + Vector((a[0] * sgnp(math.cos(t), e1) * sgnp(math.cos(u), e2), a[1] * sgnp(math.cos(t), e1) * sgnp(math.sin(u), e2), a[2] * sgnp(math.sin(t), e1)))) for u in np.linspace(0, 2 * math.pi, nu, endpoint=False)] for t in np.linspace(-math.pi / 2 + .02, math.pi / 2 - .02, nv)]
C = Vector((0, BY + .078, 1.235)); grid(puff(C, (.148, .082, .215)), M_PACK, onpack, True, True, (5, 5)); grid(puff(C + Vector((0, .082, -.075)), (.118, .038, .105)), M_PACK, onpack, True, True, (4, 3))
ring = lambda c, a, z, e=.42, off=.003: [c + Vector(((a[0] + off) * sgnp(math.cos(u), e), (a[1] + off) * sgnp(math.sin(u), e), z)) for u in np.linspace(0, 2 * math.pi, 48, endpoint=False)]
arch = [C + Vector((.139 * math.cos(q), .083, .02 + .155 * sgnp(math.sin(q), .5))) for q in np.linspace(-.25, math.pi + .25, 30)]; tube(arch, .0048, M_TRIM, onpack, seg=6)
pk = C + Vector((0, .082, -.075)); tube([p for p in ring(pk, (.118, .038), .078) if p.y > pk.y - .002], .0045, M_TRIM, onpack, seg=6)
band = [p for p in ring(pk, (.118, .038), .0, off=.0025) if p.y > pk.y + .001]; tube(band, .002, M_BAND, onpack, seg=6, rad_b=.012)
tube([C + Vector((x, -.045 + .012 * math.sin(math.pi * k), .205 + .05 * math.sin(math.pi * k))) for k, x in zip(np.linspace(0, 1, 9), np.linspace(-.05, .05, 9))], .006, M_TRIM, onpack, seg=6, rad_b=.009, up=Y)
for m_ in (1, -1):
    ctl = [Vector((m_ * a, y, z)) for a, y, z in ((.065, BY + .02, 1.40), (.075, BY - .01, 1.455), (.095, .05, 1.52), (.108, -.02, 1.52), (.115, -.09, 1.46), (.118, -.14, 1.36), (.128, -.14, 1.26), (.150, -.10, 1.17), (.168, -.02, 1.11), (.150, .07, 1.07), (.120, BY + .02, 1.06))]; pts = []
    for i in range(len(ctl) - 1):
        a, b_, c, d = ctl[max(0, i - 1)], ctl[i], ctl[i + 1], ctl[min(len(ctl) - 1, i + 2)]
        for t in np.linspace(0, 1, 6, endpoint=False).tolist(): pts.append(b_ + .5 * t * (c - a + t * (2 * a - 5 * b_ + 4 * c - d + t * (3 * (b_ - c) + d - a))))
    pts.append(ctl[-1]); lay = []
    for i, p in enumerate(pts):
        q, nrm, _, _ = skin_tree.find_nearest(p); lay.append((q + nrm * .010 if 2 < i < len(pts) - 3 else p, nrm))
    for _ in range(2): lay = [lay[0]] + [((lay[i - 1][0] + lay[i][0] * 2 + lay[i + 1][0]) / 4, (lay[i - 1][1] + lay[i][1] + lay[i + 1][1]).normalized()) for i in range(1, len(lay) - 1)] + [lay[-1]]
    rows = []
    for i, (p, nrm) in enumerate(lay):
        t = (lay[min(len(lay) - 1, i + 1)][0] - lay[max(0, i - 1)][0]).normalized(); side = t.cross(nrm).normalized(); w = .029 if i < 34 else .014; rows.append([p + side * w * x + nrm * h for x, h in ((-1, -.003), (-.8, .005), (0, .008), (.8, .005), (1, -.003), (0, -.006))])
    grid(rows, M_TRIM, weights_at, True, True)
for o in PARTS: o.parent = arm; o.modifiers.new("Armature", "ARMATURE").object = arm
bpy.ops.object.select_all(action="DESELECT"); [o.select_set(True) for o in PARTS]; body.select_set(True); bpy.context.view_layer.objects.active = body
for o in PARTS: o.data.uv_layers[0].name = body.data.uv_layers[0].name
bpy.ops.object.join(); body.parent = arm
if not any(q.type == "ARMATURE" for q in body.modifiers): body.modifiers.new("Armature", "ARMATURE").object = arm
print("TRIS", sum(len(p.vertices) - 2 for p in body.data.polygons), "MATERIALS", [q.name for q in body.data.materials])

# ---------------------------------------------------------------- write the clips onto the rig
FACE = set(SUB[B + "Head"]) - {B + "Head"}; arm.animation_data_create(); acts = {}; [bpy.data.actions.remove(a) for a in list(bpy.data.actions)]
for pb in arm.pose.bones: pb.rotation_mode = "QUATERNION"
for name, ps in CLIPS.items():
    act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act; acts[name] = act; last = {}
    for i, p in enumerate(ps):
        for b_ in bones:
            if b_ in FACE: continue
            u = UP[b_]; local = p.q[b_] if u is None else p.q[u].inverted() @ p.q[b_]; rest = REST[b_] if u is None else REST[u].inverted() @ REST[b_]; q = rest.inverted() @ local; q.normalize()
            if b_ in last and last[b_].dot(q) < 0: q.negate()
            last[b_] = q; pb = arm.pose.bones[b_]; pb.rotation_quaternion = q; pb.keyframe_insert("rotation_quaternion", frame=i)
        pb = arm.pose.bones[B + "Pelvis"]; pb.location = REST[B + "Pelvis"].inverted() @ (p.p - HEAD[B + "Pelvis"]); pb.keyframe_insert("location", frame=i)
    print("CLIP", name, len(ps), "frames, lowest foot %.3f to %.3f" % (min(p.low() for p in ps), max(p.low() for p in ps)))
def contacts(ps): return [["%.2f" % min(q.z for q in f) for f in p.feet()] for p in ps]
print("SPRINT", SPEED, contacts(CLIPS["sprint"])); print("STOP travels %.2f m" % STOP)
if SHEET:
    os.makedirs(SHEET, exist_ok=True); cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); scene.collection.objects.link(cam); scene.camera = cam; cam.data.lens = 60; scene.render.engine = "BLENDER_WORKBENCH"; sh = scene.display.shading; sh.light = "STUDIO"; sh.color_type = "TEXTURE"; sh.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = 260, 320; scene.render.film_transparent = False; scene.world = bpy.data.worlds.new("w"); fl = bpy.data.meshes.new("f"); fl.from_pydata([(-3, -3, 0), (3, -3, 0), (3, 3, 0), (-3, 3, 0)], [], [(0, 1, 2, 3)]); scene.collection.objects.link(bpy.data.objects.new("f", fl))
    only = ARGS[ARGS.index("--only") + 1].split(",") if "--only" in ARGS else ["sprint", "leapL", "landL", "slideL", "riseL", "tripL", "fall", "idle"]
    for name in only:
        arm.animation_data.action = acts[name]; n = len(CLIPS[name]) - 1
        for i in range(8):
            scene.frame_set(round(i / 7 * n) if name != "sprint" else i * 2)
            for v, at in (("side", (5.2, 0, 1.0)), ("back", (1.1, 5.0, 2.3)), ("front", (-2.0, -4.8, 1.3))): cam.location = at; cam.rotation_euler = (Vector((0, 0, .85)) - cam.location).to_track_quat("-Z", "Y").to_euler(); scene.render.filepath = f"{SHEET}/{name}-{v}-{i}.png"; bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)
    for o in [o for o in bpy.data.objects if o.name == "f"]: bpy.data.objects.remove(o)
arm.animation_data.action = acts["idle"]; bpy.ops.object.select_all(action="DESELECT"); arm.select_set(True); body.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_animation_mode="ACTIONS", export_image_format="WEBP", export_image_quality=82, export_force_sampling=True, export_optimize_animation_size=True, export_def_bones=False, export_skins=True, export_morph=False, export_yup=True)
print("WROTE", OUT, "%.2f MB" % (os.path.getsize(OUT) / 1e6))
