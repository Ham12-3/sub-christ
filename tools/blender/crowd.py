"""People waiting on platforms and standing in the square. Blender -b -P tools/blender/crowd.py  ->  public/models/crowd.bin
The same Rocketbox person as the runner (MIT), posed standing with the runner's joint tools, dressed in long coats and hats, and simplified to about 2,000 triangles.
Each point carries a colour and a zone (0 skin, 1 coat, 2 trousers, 3 hat or hair, 4 shoes, 5 scarf or bag) so the game can dress everybody differently."""
import json, os, struct, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.argv = sys.argv[:1]
exec(open(HERE + "/runner.py").read().split("# ---------------------------------------------------------------- recorded clips")[0].replace("os.path.dirname(__file__)", "HERE"))
def pixels(path): i = bpy.data.images.load(path); a = np.empty(i.size[0] * i.size[1] * 4, np.float32); i.pixels.foreach_get(a); return a.reshape(i.size[1], i.size[0], 4)
TEX = [pixels(SRC + "Textures/m006_" + n + "_color.tga")[..., :3] for n in ("body", "head", "opacity")]
for pb in arm.pose.bones: pb.rotation_mode = "QUATERNION"
def pose(p):
    for b in bones:                                            # parents come first in this list
        bpy.context.view_layer.update()
        q = (p.q[b]).to_matrix().to_4x4(); h = p.heads()[b]; arm.pose.bones[b].matrix = Matrix.Translation(h) @ q
    bpy.context.view_layer.update()
def coat(rings, seg=16, folds=0):                              # `folds` ripples the lower rings, as heavy cloth hangs. Tube through elliptical rings (x, y, z, rx, ry), open at the bottom
    bm = bmesh.new(); n_ = len(rings); w = lambda i, t: 1 + folds * (i / (n_ - 1)) ** 1.4 * (math.sin(5 * t + .7) * .6 + math.sin(3 * t + 2 + i * .25) * .4)
    vs = [[bm.verts.new((x + rx * w(i, t) * math.cos(t), y + ry * w(i, t) * math.sin(t), z)) for t in np.linspace(0, 2 * math.pi, seg, endpoint=False)] for i, (x, y, z, rx, ry) in enumerate(rings)]
    for a, b in zip(vs, vs[1:]):
        for j in range(seg): bm.faces.new((a[j], b[j], b[(j + 1) % seg], a[(j + 1) % seg])).smooth = True
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
def reach(p, k, target, pole):                                 # bend one arm so that the wrist arrives at a point
    h = p.heads(); a, b, c = (h[B + k + n] for n in (" UpperArm", " Forearm", " Hand")); la, lb = (b - a).length, (c - b).length; d = target - a; D = min(d.length, la + lb - .004); u = d.normalized()
    ca = max(-1, min(1, (la * la + D * D - lb * lb) / (2 * la * D))); q = Vector(pole); q = (q - u * q.dot(u)).normalized(); elbow = a + u * la * ca + q * la * math.sqrt(1 - ca * ca)
    p.turn(k + " UpperArm", (b - a).rotation_difference(elbow - a)); h = p.heads(); p.turn(k + " Forearm", (h[B + k + " Hand"] - h[B + k + " Forearm"]).rotation_difference(a + u * D - h[B + k + " Forearm"]))
def lean(k, a, **more):                                       # weight on one leg: that hip is high, the other knee gives, the back curves the other way
    a = min(a * 1.7, 8); s = 1 if k == "L" else -1; o = "R" if k == "L" else "L"; d = dict(roll=s * -a, side=s * a * 1.5, Lout=2 - a, Rout=2 + a) if s > 0 else dict(roll=a, side=-a * 1.5, Lout=2 + a, Rout=2 - a)
    d[o + "out"] += 5; d[o + "hip"] = 15; d[o + "knee"] = 23; d[o + "turn"] = 24; d[k + "turn"] = 5; d.update(more); return P(**d)
POCKET = {"L": ((.158, -.105, .035), (1, 1.1, 0)), "R": ((-.158, -.105, .035), (-1, 1.1, 0))}
# name: pose, top, cut, woman, where each wrist goes (from the pelvis) or None, hands out of sight in pockets
KIT = {
 "pockets": (lean("L", 4, bend=4, nod=5, look=12), "beanie", "puffer", 0, dict(POCKET), "LR"),
 "phone":   (lean("R", 4, bend=7, nod=30), "bob", "puffer", 1, {"R": ((-.045, -.27, .36), (-1, .2, -.8)), "L": POCKET["L"]}, "L"),
 "folded":  (lean("L", 3, bend=2, nod=2, look=28, Lsh=20, Rsh=26, Lel=98, Rel=94, Lwide=4, Rwide=4, Linw=62, Rinw=58), "bobble", "long", 0, {}, ""),
 "photo":   (lean("R", 3, bend=-3, nod=-8, Lsh=58, Rsh=60, Lel=80, Rel=82, Lwide=6, Rwide=6, Linw=26, Rinw=26), "long hair", "short", 1, {}, ""),
 "bags":    (lean("R", 4, bend=3, look=-35, Lsh=0, Rsh=-4, Lel=7, Rel=10, Lwide=6, Rwide=6), "hair", "short", 0, {}, ""),
 "walk":    (P(bend=5, nod=3, Lsh=2, Rsh=2, Lel=22, Rel=26, Lwide=6, Rwide=6, Lout=2, Rout=2), "beanie", "puffer", 0, {}, ""),
 "walk2":   (P(bend=4, nod=6, Lsh=2, Rsh=4, Lel=16, Rel=24, Lwide=6, Rwide=6, Lout=1, Rout=1), "long hair", "short", 1, {}, ""),
 "talk":    (lean("L", 5, bend=4, nod=6, look=22), "bob", "long", 1, {"R": ((-.09, -.28, .30), (-1, .3, -.7)), "L": POCKET["L"]}, "L"),
 "case":    (lean("R", 3, bend=2, nod=-3, look=-18, Lsh=-24, Lel=6, Lwide=9), "beanie", "long", 0, {"R": POCKET["R"]}, "R"),
 "tote":    (lean("R", 5, bend=1, nod=2, look=48, twist=10), "long hair", "long", 1, {"L": ((.17, -.16, .33), (1, .6, -.6)), "R": POCKET["R"]}, "R"),
 "sit":     (P(bend=20, nod=24, pitch=-6, Lhip=84, Rhip=80, Lknee=80, Rknee=70, Lout=9, Rout=8, Lturn=6, Rturn=8), "beanie", "puffer", 0, {"L": ((.05, -.32, .20), (1, .5, -.5)), "R": ((-.05, -.32, .20), (-1, .5, -.5))}, ""),
 "sit2":    (P(bend=5, nod=6, look=-30, pitch=-4, Lhip=84, Rhip=86, Lknee=84, Rknee=86, Lout=1, Rout=1), "bob", "puffer", 1, {"L": ((.07, -.25, .13), (1, .8, 0)), "R": ((-.07, -.27, .14), (-1, .8, 0))}, ""),
}
LIGHT = bool(os.environ.get("LIGHT"))                            # the Low setting gets its own, simpler file
head, blob = [], b""
for name, (v, top, cut, woman, wrists, hidden) in KIT.items():
    p = build(v); sit = name.startswith("sit"); pl_ = p.heads()[B + "Pelvis"]
    for k_, (at_, pole_) in wrists.items(): reach(p, k_, pl_ + Vector(at_), pole_)
    pose(p); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(body.evaluated_get(dg)); o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    uv = me.uv_layers[0].data; zone = me.attributes.new("zone", "FLOAT_COLOR", "CORNER"); h = p.heads(); hd, pel = h[B + "Head"], h[B + "Pelvis"]; hands = [h[B + k + " Hand"] for k in "LR"]; feet = [h[B + k + " Foot"] for k in "LR"]
    fwd_ = p.q[B + "Head"] @ REST[B + "Head"].inverted() @ -Y
    names_ = [g.name for g in body.vertex_groups]
    def limb(f):                                               # which bone moves this face most
        w = {}
        for i in f.vertices:
            for g in me.vertices[i].groups: w[names_[g.group]] = w.get(names_[g.group], 0) + g.weight
        return max(w, key=w.get) if w else ''
    drop = []; shaved = woman or name in ('folded', 'case'); SKINTONE = np.array([.62, .44, .34], np.float32)
    for f in me.polygons:
        t = TEX[min(2, f.material_index)]; c = np.mean([t[int(min(.999, uv[l].uv.y % 1) * t.shape[0]), int(min(.999, uv[l].uv.x % 1) * t.shape[1])] for l in f.loop_indices], 0); q = f.center
        bone = limb(f); near_hand = ('Hand' in bone or 'Finger' in bone) and min(((q - x).length for x in hands)) < .25
        z = (3 if c.mean() < .17 and q.z > hd.z + .05 else 0) if f.material_index else 0 if near_hand else 4 if q.z < .1 else 2 if (sit or q.z < pel.z + .04) and any(k in bone for k in ('Thigh', 'Calf', 'Pelvis', 'Foot')) else 1
        if f.material_index == 2: z = 3
        if z == 3: z = 6                                       # hair, as against a hat
        if z == 0 and f.material_index and shaved and c.mean() < .3 and q.z < hd.z + .075: c = SKINTONE       # no beard
        col = c if z == 0 else np.array([(.78 if z in (1, 2) else .6) + (.3 if z in (1, 2) else .9) * min(.5, c.mean())] * 3)
        if z == 1: col = np.array([col[0], 1.0 if any(k in bone for k in ('Arm', 'Forearm', 'Hand', 'Finger')) else 0.0, 0.0])      # second colour: this is a sleeve, so it swings
        if any(k + ' Hand' in bone or k + ' Finger' in bone for k in hidden) or f.material_index == 2 or (z == 6 and top in ("beanie", "bobble") and q.z > hd.z + .085): drop.append(f.index)       # loose hair cards look like a beret once simplified: a fitted cut replaces them
        for l in f.loop_indices: zone.data[l].color = (*[min(1, float(x)) for x in col], z / 8)
    if drop: bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in drop], context='FACES'); bm.to_mesh(me); bm.free()      # hair under a hat
    add = []
    waist = pel + Vector((0, .0, .14)); hem = .42 if cut == "long" else .78
    if cut == "puffer": rows = [(waist.z + .1 - .06 * i / 2, .192 + (.007 if i % 2 else 0) + .0015 * i, .153 + (.007 if i % 2 else 0) + .0015 * i) for i in range(12)]; add.append((coat([(pel.x + (waist.x - pel.x) * max(0, 1 - i / 6), pel.y + .004, z, a, b) for i, (z, a, b) in enumerate(rows[:7] if sit else rows)]), 1)); cut = "done"
    if cut != "done": add.append((coat([(waist.x, waist.y + .005, waist.z, .178, .135), (pel.x, pel.y - .004, pel.z, .2, .176), (pel.x, pel.y - .022, pel.z - .2, .216, .206), *([(pel.x, pel.y - .025, .62, .225, .205)] if cut == "long" else []), (pel.x, pel.y - (.03 if cut == "long" else .008), hem, .236 if cut == "long" else .21, .215 if cut == "long" else .18)], 26, .085), 1))
    nk = h[B + "Neck"]; add.append((coat([(nk.x, nk.y - .012, nk.z - .035, .115, .105), (nk.x, nk.y - .02, nk.z + .015, .105, .108), (nk.x, nk.y - .025, nk.z + .06, .088, .098)], 12), 5))
    c = hd + Vector((0, 0, .098)) + fwd_ * .012; R = p.q[B + "Head"] @ REST[B + "Head"].inverted()
    if top in ("beanie", "bobble"):
        bm = coat([(0, 0, z, r * .088, r * .112) for z, r in ((-.03, 1.02), (-.005, 1.1), (.0, 1.03), (.03, 1.07), (.07, .98), (.105, .74), (.128, .4), (.136, .05))], 14); bm.transform(Matrix.Translation(c) @ R.to_matrix().to_4x4()); add.append((bm, 3))
        if top == "bobble": bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.034); bm.transform(Matrix.Translation(c + R @ Vector((0, 0, .145)))); add.append((bm, 5))
    if top == "long hair":
        bm = coat([(0, .012, .118, .03, .035), (0, .012, .10, .075, .09), (0, .02, .05, .092, .108), (0, .035, -.02, .094, .098), (0, .05, -.09, .098, .082), (0, .06, -.17, .09, .06), (0, .06, -.2, .05, .03)], 16)
        for x in [x for x in bm.faces if x.calc_center_median().y < -.045 and x.calc_center_median().z < .055]: bm.faces.remove(x)
        bm.transform(Matrix.Translation(c) @ R.to_matrix().to_4x4()); add.append((bm, 6))
    if top in ("hair", "bob"):                                         # short hair, close to the head, higher at the brow and trimmed at the nape
        bm = coat([(0, .004, .127, .02, .03), (0, .002, .118, .056, .07), (0, .004, .088, .081, .1), (0, .008, .045, .087, .107), (0, .016, .0, .086, .1), (0, .032, -.045, .076, .078), (0, .04, -.075, .062, .055)], 18)
        for x in [x for x in bm.faces if x.calc_center_median().z < .052 - .9 * (x.calc_center_median().y + .012) and x.calc_center_median().y < .012 and x.calc_center_median().z < .075]: bm.faces.remove(x)
        for i, x in enumerate(bm.verts): x.co *= 1 + .035 * math.sin(i * 2.4) * math.sin(i * .7)
        bm.transform(Matrix.Translation(c) @ R.to_matrix().to_4x4()); add.append((bm, 6))
    if top == "bob":                                          # chin-length hair hanging round the back and sides
        bm = coat([(0, .012, .06, .09, .104), (0, .02, .0, .099, .108), (0, .028, -.05, .104, .1), (0, .034, -.1, .1, .09), (0, .038, -.118, .084, .074)], 20)
        for x in [x for x in bm.faces if x.calc_center_median().y < -.03]: bm.faces.remove(x)
        for i, x in enumerate(bm.verts): x.co *= 1 + .03 * math.sin(i * 2.9)
        bm.transform(Matrix.Translation(c) @ R.to_matrix().to_4x4()); add.append((bm, 6))
    def grip(k): return sum((h[B + k + n] for n in (" Finger1", " Finger3", " Finger11", " Finger31")), Vector()) / 4   # the middle of a closed hand
    def rod_(a, b, w, zone_): d = b - a; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Translation((a + b) / 2) @ Z.rotation_difference(d).to_matrix().to_4x4() @ Matrix.Diagonal((w, w * .5, d.length, 1))); add.append((bm, zone_))
    if name in ("phone", "sit"):
        g_ = grip("R") if name == "phone" else (grip("R") + grip("L")) / 2; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Translation(g_ + Vector((.0, -.012, .035))) @ Quaternion(X, rad(28)).to_matrix().to_4x4() @ Matrix.Diagonal((.072, .01, .146, 1))); add.append((bm, 4))
    if name == "talk": g_ = grip("R") + Vector((.015, -.02, .0)); bm = coat([(0, 0, -.055, .028, .028), (0, 0, .05, .039, .039), (0, 0, .052, .042, .042), (0, 0, .064, .04, .04), (0, 0, .066, .002, .002)], 12); bm.transform(Matrix.Translation(g_)); add.append((bm, 7))      # paper cup with a lid
    if name == "tote":                                        # a soft bag under the arm, its straps over the shoulder
        sh = h[B + "L UpperArm"]; a_ = pel + Vector((.25, .05, -.02)); add.append((coat([(a_.x, a_.y, a_.z + .2, .045, .15), (a_.x, a_.y, a_.z + .05, .07, .175), (a_.x, a_.y, a_.z - .14, .065, .17), (a_.x, a_.y, a_.z - .17, .01, .1)], 14), 5))
        for y_ in (-.07, .07): rod_(Vector((a_.x, a_.y + y_, a_.z + .2)), Vector((sh.x - .02, sh.y + y_ * .5, sh.z + .065)), .024, 5)
    if name == "sit2": add.append((coat([(pel.x, pel.y - .3, pel.z + .29, .11, .035), (pel.x, pel.y - .3, pel.z + .2, .14, .06), (pel.x, pel.y - .3, pel.z + .09, .145, .065)], 14), 5))      # handbag on the knees
    if name == "photo": bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Translation((hands[0] + hands[1]) / 2 + Vector((0, -.06, .07))) @ Matrix.Diagonal((.15, .012, .075, 1))); add.append((bm, 4))
    if name == "bags":
        for x in hands:                                      # a paper carrier in each hand, hanging from two cord handles
            for at_, sz, zone_ in ((x + Vector((0, 0, -.36)), (.1, .27, .3), 5), *((x + Vector((q, y, -.115)), (.012, .012, .2), 4) for q in (-.035, .035) for y in (-.045, .045)), (x + Vector((0, 0, -.02)), (.085, .1, .014), 4)):
                bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Translation(at_) @ Matrix.Diagonal((*sz, 1))); add.append((bm, zone_))
    if name == "case":                                       # a cabin case pulled along by its handle
        for at_, sz in ((hands[0] + Vector((0, .2, -.42)), (.36, .22, .52)), (hands[0] + Vector((-.1, .1, -.08)), (.014, .014, .3)), (hands[0] + Vector((.1, .1, -.08)), (.014, .014, .3)), (hands[0] + Vector((0, .1, .06)), (.22, .02, .02))): bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.transform(Matrix.Translation(at_) @ Matrix.Diagonal((*sz, 1))); add.append((bm, 5 if sz[2] == .52 else 4))
    d = o.modifiers.new("d", "DECIMATE")
    for size, budget in (("", 1000 if LIGHT else 2300), ("_far", 160 if LIGHT else 210)):
      d.ratio = min(1, budget / sum(len(f.vertices) - 2 for f in me.polygons)); dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); bm.from_mesh(o.evaluated_get(dg).to_mesh()); L = bm.loops.layers.float_color["zone"]
      pos, nor, col = [], [], []
      def take(bm, layer, z):
        bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update()
        for f in bm.faces:
            zf = round(sorted(l[layer][3] for l in f.loops)[1] * 8) / 8 if layer else 0      # one material to a face: a blend of two numbers would be a third
            for l in f.loops: n = l.vert.normal; w = l.vert.co; pos.append((w.x, w.z, -w.y)); nor.append((n.x, n.z, -n.y)); col.append((*l[layer][:3], zf) if layer else (.8, 0 if z == 1 else .8, .8, z / 8))
      take(bm, L, 0)
      for b, z in add:
        if size: b = b.copy(); bmesh.ops.triangulate(b, faces=b.faces); m_ = bpy.data.meshes.new('x'); b.to_mesh(m_); q_ = bpy.data.objects.new('x', m_); scene.collection.objects.link(q_); w_ = q_.modifiers.new('d', 'DECIMATE'); w_.ratio = .28; dg = bpy.context.evaluated_depsgraph_get(); b = bmesh.new(); b.from_mesh(q_.evaluated_get(dg).to_mesh())
        take(b, None, z)
      P_, N_, C_ = np.array(pos, np.float32), np.array(nor, np.float32), np.array(col, np.float32); P_[:, 1] -= P_[:, 1].min()
      if woman:                                               # narrower shoulders, ribs, neck and head over the same hips
        up_ = np.clip((P_[:, 1] - pel.z) / .28, 0, 1); hi_ = np.clip((P_[:, 1] - nk.z) / .06, 0, 1); cx_ = pel.x + (hd.x - pel.x) * up_; cz_ = -(pel.y + (hd.y - pel.y) * up_)
        P_[:, 0] = cx_ + (P_[:, 0] - cx_) * (1 - .12 * up_ + .04 * hi_); P_[:, 2] = cz_ + (P_[:, 2] - cz_) * (1 - .08 * up_ + .04 * hi_)
      parts = [(np.round(P_ * 1000) * 12).astype("<i2"), (np.round(N_ * 21) * 6).astype("i1"), np.c_[np.round(np.clip(C_[:, :3], 0, 1) * 51) * 5, np.round(np.clip(C_[:, 3:], 0, 1) * 255)].astype("u1")]
      whole = np.c_[parts[0].astype(np.int32), parts[1].astype(np.int32), parts[2].astype(np.int32)]; _, first, back = np.unique(whole, axis=0, return_index=True, return_inverse=True); rank = np.argsort(np.argsort(first)); back = rank[back.ravel()]; first = np.sort(first); parts = [a[first] for a in parts] + [back.astype("<u2")]
      head.append(dict(name=name + size, n=len(first), i=len(back), o=len(blob)))
      for a in parts:
        blob += a.tobytes(); blob += b"\0" * (-len(blob) % 4)
      print(name + size, len(P_) // 3, "triangles", P_.min(0).round(2), P_.max(0).round(2))
j = json.dumps(head).encode(); j += b" " * (-len(j) % 4); open(ROOT + "/public/models/crowd" + ("-l" if LIGHT else "") + ".bin", "wb").write(struct.pack("<I", len(j)) + j + blob); print("crowd.bin", (len(j) + len(blob)) // 1024, "KB")

if os.environ.get("PREVIEW"):                                  # a line-up to look at
    for x in list(scene.objects): x.hide_render = True
    off = 0
    for k in head:
        if k["name"].endswith("_far"): continue
        n = k["n"]; ni = k["i"]; o0 = k["o"]; P_ = np.frombuffer(blob, "<i2", n * 3, o0).reshape(-1, 3) / 12000; a = o0 + n * 6; a += -a % 4; c0 = a + n * 3; c0 += -c0 % 4; C_ = np.frombuffer(blob, "u1", n * 4, c0).reshape(-1, 4) / 255; I_ = np.frombuffer(blob, "<u2", ni, c0 + n * 4); P_, C_, n = P_[I_], C_[I_], ni
        for turn in (0, 1):
            Q = np.c_[P_[:, 0] * (1 - 2 * turn) + off, -P_[:, 2] * (1 - 2 * turn) + 0 * turn, P_[:, 1] - 2.0 * turn]; me = bpy.data.meshes.new("pv"); me.from_pydata(Q.tolist(), [], [(3 * i, 3 * i + 1, 3 * i + 2) for i in range(n // 3)]); L = me.color_attributes.new("c", "FLOAT_COLOR", "CORNER"); pal = {0: (1, .9, .8), 1: (.35, .42, .55), 2: (.2, .2, .22), 3: (.5, .2, .15), 4: (.05, .05, .05), 5: (.8, .2, .15), 6: (.12, .07, .04), 7: (.9, .88, .82)}
            for i, l in enumerate(L.data): z = round(C_[i, 3] * 8); l.color = (*[float(C_[i, j]) * pal.get(z, (1, 0, 1))[j] for j in range(3)], 1)
            ob = bpy.data.objects.new("pv", me); scene.collection.objects.link(ob)
        off += 1.0
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); scene.collection.objects.link(cam); cam.data.type = "ORTHO"; cam.data.ortho_scale = off + .3; cam.location = (off / 2 - .5, -9, -.05); cam.rotation_euler = (math.pi / 2, 0, 0); scene.camera = cam
    scene.render.engine = "BLENDER_WORKBENCH"; scene.display.shading.color_type = "VERTEX"; scene.display.shading.light = "STUDIO"; scene.display.shading.show_cavity = True; scene.render.resolution_x, scene.render.resolution_y = 2400, 860; scene.render.filepath = os.environ["PREVIEW"]; bpy.ops.render.render(write_still=True)
