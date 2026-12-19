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
При создании анимации используй навык motion-atlas из `{dst.as_posix()}/SKILL.md`. Если стиль открыт, сначала спроси о предпочтениях, предложи наиболее подходящий вариант с объяснением, обсуди альтернативы и дождись выбора. Прежние предпочтения помогают дать рекомендацию. Последнее слово за пользователем. Если стиль уже задан или выбор прямо доверен тебе, приступай без повторного вопроса.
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
    # The initial release differs only in SKILL.md. Preserve local edits.
    previous = "9c3c0ec25f6e7543a547e9e26c74db701990f77a071c3b392c2a4be412e6dfc0"
    entry = dst / "SKILL.md"
    upgrade = entry.is_file() and digest(entry) == previous
    if upgrade:
        for name, expected in files.items():
            if name != "SKILL.md" and digest(dst/name) != expected:
                raise SystemExit(f"Modified file: {name}")
        with tempfile.TemporaryDirectory(dir=dst) as tmp:
            replacement = Path(tmp)/entry.name
            shutil.copy2(src/entry.name, replacement)
            replacement.replace(entry)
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
        target = home / "AGENTS.md.motion-atlas.bak"
        i = 0
        while target.exists():
            i += 1
            target = home / f"AGENTS.md.motion-atlas.bak.{i}"
        with target.open("xb") as backup:
            backup.write(rules.read_bytes())
    rules.write_text(updated,encoding="utf8")
print("Motion Atlas ready:",dst)
