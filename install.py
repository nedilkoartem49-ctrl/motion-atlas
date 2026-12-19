"""Install the Motion Atlas reference library for Codex. Python 3.9+."""
from pathlib import Path
import os, shutil, hashlib, json, tempfile

root = Path(__file__).resolve().parent
src = root / "motion-atlas"
home = Path(os.environ.get("CODEX_HOME") or Path.home()/".codex").expanduser().resolve()
dst = home / "skills" / src.name
rules = home / "AGENTS.md"
start = "<!-- motion-atlas -->"
end = "<!-- /motion-atlas -->"
block = f"""{start}
## Motion Atlas
Для динамичных анимаций, интро, промо и моушн-дизайна используй навык motion-atlas из `{dst.as_posix()}/SKILL.md`. Если стиль не указан, сочетай кинематографичный свет UMBRA, физику и типографику Claude Motion Portfolio и цветовые акценты Gemini Neon. Открой карту приёмов и подходящие раскадровки. Придумай своё движение для нового сюжета. Указания пользователя по стилю приоритетны.
{end}"""
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
files = json.loads((root/"manifest.json").read_text(encoding="utf8"))
def verify(folder):
    for name, expected in files.items():
        path = folder/name
        if not path.is_file() or digest(path) != expected:
            raise SystemExit(f"Missing or modified file: {path}")
verify(src)
text = rules.read_text(encoding="utf8") if rules.exists() else ""
if start in text or end in text:
    if text.count(start)!=1 or text.count(end)!=1 or text.index(start)>text.index(end):
        raise SystemExit("Check Motion Atlas markers in AGENTS.md")
    updated = text.split(start)[0]+block+text.split(end)[1]
else:
    updated = text + ("\n\n" if text else "") + block + "\n"
if dst.exists():
    verify(dst)
else:
    dst.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dst.parent) as tmp:
        stage = Path(tmp)/src.name
        for name in files:
            (stage/name).parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(src/name, stage/name)
        verify(stage)
        stage.rename(dst)
if updated != text:
    if rules.exists():
        with (home / "AGENTS.md.motion-atlas.bak").open("xb") as backup:
            backup.write(rules.read_bytes())
    rules.write_text(updated,encoding="utf8")
print("Motion Atlas ready:",dst)
