"""Regenerate the small ChatGPT bundle with Python 3.9+."""
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

here = Path(__file__).resolve().parent
library = here.parent / "motion-atlas"
names = {"umbra": "UMBRA.jpg", "portfolio": "Claude-Portfolio.jpg", "neon": "Gemini-Neon.jpg"}
motion = (library / "MOTION.md").read_text(encoding="utf8")
for key, name in names.items():
    motion, count = re.subn(r"^.*assets/" + key + r"/frames[.]jpg.*$", name, motion, flags=re.M)
    assert count == 1
motion = motion.replace("Для переходов смотри видео в движении.",
    "В комплекте только кадры и описания. Видео и исходники доступны отдельно в репозитории.")
models = (library / "MODELS.md").read_text(encoding="utf8")
atlas = motion + chr(10) + models
files = {"instructions.txt": (here / "instructions.txt").read_bytes(),
         "materials/Atlas.txt": atlas.encode("utf8")}
for key, name in names.items():
    files["materials/" + name] = (library / "assets" / key / "frames.jpg").read_bytes()
with ZipFile(here / "Motion-Atlas-ChatGPT.zip", "w") as bundle:
    for name, data in files.items():
        bundle.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
