"""uv run --with pillow python tools/build_texture_sizes.py      Run after build_textures.py and the Blender runner script.
Smaller copies for the lower settings: textures/m (half size, Medium) and textures/l (quarter size, Low), and textures/l/train, and models/runner-l.glb with half-size pictures and quarter-size relief (Low)."""
import io, json, os, struct
from PIL import Image
for k in sorted(os.listdir("public/textures")):
    d = f"public/textures/{k}"
    if k in ("m", "l") or k.startswith("train") or not os.path.isdir(d): continue
    for size, div, q in (("m", 2, 82), ("l", 4, 66)):
        o = f"public/textures/{size}/{k}"; os.makedirs(o, exist_ok=True)
        for f in ("diff", "nor", "arm"):
            im = Image.open(f"{d}/{f}.webp"); im.resize((im.width // div, im.height // div), Image.LANCZOS).save(f"{o}/{f}.webp", quality=q, method=6)
for t in ("train", "train-metro", "train-crossline"):
    os.makedirs(f"public/textures/l/{t}", exist_ok=True)
    for f in ("paint", "rough"): im = Image.open(f"public/textures/{t}/{f}.webp"); im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(f"public/textures/l/{t}/{f}.webp", quality=80, method=6)
b = open("public/models/runner.glb", "rb").read(); n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); body = b[28 + n:]; pics = {i["bufferView"]: i for i in j["images"]}; out = b""
for i, v in enumerate(j["bufferViews"]):
    p = body[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]]
    if i in pics:
        im = Image.open(io.BytesIO(p)); fmt = im.format; s = io.BytesIO(); c = 4 if pics[i].get('name', '').endswith('_n') else 2; im.resize((max(1, im.width // c), max(1, im.height // c)), Image.LANCZOS).save(s, fmt, **({} if fmt == "PNG" else dict(quality=82))); p = s.getvalue()
    out += b"\0" * (-len(out) % 4); v["byteOffset"], v["byteLength"] = len(out), len(p); out += p
out += b"\0" * (-len(out) % 4); j["buffers"][0]["byteLength"] = len(out); h = json.dumps(j, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4)
open("public/models/runner-l.glb", "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(h) + len(out)) + struct.pack("<I4s", len(h), b"JSON") + h + struct.pack("<I4s", len(out), b"BIN\0") + out)
print({s: round(sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(f"public/textures/{s}") for f in fs) / 1e6, 2) for s in "ml"}, "runner-l", round(os.path.getsize("public/models/runner-l.glb") / 1e6, 2))
