"""Side-by-side pictures: our render on the left, a real photo on the right. uv run --with pillow python tools/pairs.py <round>
Writes shots/compare/<place>/round<N>.jpg"""
import glob, os, sys
from PIL import Image
PAIRS = {"shard": ("london-bridge-depart", "shard/125297123"), "waterloo-east": ("waterloo-east", "waterloo-east/116016637"), "london-eye": ("hungerford-west", "london-eye/*"), "hungerford-bridge": ("hungerford-east", "hungerford-bridge/*"),
         "charing-cross": ("charing-cross-arrive", "charing-cross/16315994"), "trafalgar-square": ("trafalgar-finish", "trafalgar-square/148902010"), "southwark-cathedral": ("borough-viaduct", "southwark-cathedral/*"), "london-bridge-station": ("london-bridge-depart", "london-bridge-station/143571292")}
n = sys.argv[1]; L = os.environ.get("STAGE", "6")   # STAGE=2 or 4 compares that line's pictures, kept in shots/stage2 and shots/stage4
if L == "2": PAIRS = {"abbey-wood": ("abbey-wood", "abbey-wood-line/118550521"), "plumstead-ramp": ("plumstead-ramp", "elizabeth-portal/19179138"), "elizabeth-station": ("elizabeth-station", "elizabeth-woolwich/157621224")}
if L == "4": PAIRS = {"district-cutting": ("district-cutting", "subsurface-tunnel/201895532"), "cannon-street": ("cannon-street", "district-tunnel/4712159"), "blackfriars": ("blackfriars", "subsurface-tunnel/148323776")}
SHOTS = "shots" if L == "6" else f"shots/stage{L}"
for place, (shot, ref) in PAIRS.items():
    r = sorted(glob.glob(f"refs/{ref}.jpg")); a = Image.open(f"{SHOTS}/{shot}.png").convert("RGB"); b = Image.open(r[0]).convert("RGB"); H = 900; W = Image.new("RGB", (round(a.width * H / a.height) + round(b.width * H / b.height) + 12, H), "white")
    W.paste(a.resize((round(a.width * H / a.height), H)), (0, 0)); W.paste(b.resize((round(b.width * H / b.height), H)), (round(a.width * H / a.height) + 12, 0)); os.makedirs(f"shots/compare/{place}", exist_ok=True); W.save(f"shots/compare/{place}/round{n}.jpg", quality=88); print(place, r[0])
os.makedirs(f"shots/rounds/{n}{"" if L == "6" else "-stage" + L}", exist_ok=True)
for p in glob.glob(f"{SHOTS}/*.png"): Image.open(p).convert("RGB").save(f"shots/rounds/{n}{"" if L == "6" else "-stage" + L}/{os.path.basename(p)[:-4]}.jpg", quality=92)
