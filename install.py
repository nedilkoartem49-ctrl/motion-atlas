"""Install the Motion Atlas reference library for Codex. Python 3.9+."""
from pathlib import Path
import argparse, os, shutil, hashlib, json, tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--all-assistants", action="store_true", help="Also configure Claude Code and Gemini/Antigravity user instructions")
args = parser.parse_args()
root = Path(__file__).resolve().parent
src = root / "motion-atlas"
home = Path(os.environ.get("CODEX_HOME") or Path.home()/".codex").expanduser().resolve()
dst = home / "skills" / src.name
rules = home / "AGENTS.md"
start = "<!-- motion-atlas -->"
end = "<!-- /motion-atlas -->"
block = f"""{start}
## Motion Atlas
При создании анимации используй навык motion-atlas из `{dst.as_posix()}/SKILL.md`. Прочитай MODELS.md рядом с навыком. В первом ответе предложи модель и уровень рассуждения с учётом сложности и стиля, объясни выбор и укажи варианты для GPT, Claude и Gemini. Не меняй настройки без указания пользователя. Если стиль открыт, сначала спроси о предпочтениях, предложи наиболее подходящий вариант с объяснением, обсуди альтернативы и дождись выбора. Прежние предпочтения помогают дать рекомендацию. Последнее слово за пользователем. Если стиль уже задан или выбор прямо доверен тебе, приступай без повторного вопроса.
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
def configure(rules):
    rules.parent.mkdir(parents=True, exist_ok=True)
    text = rules.read_text(encoding="utf8") if rules.exists() else ""
    if start in text or end in text:
        if text.count(start)!=1 or text.count(end)!=1 or text.index(start)>text.index(end):
            raise SystemExit("Check Motion Atlas markers in AGENTS.md")
        updated = text.split(start)[0]+block+text.split(end)[1]
    else:
        updated = text + ("\n\n" if text else "") + block + "\n"
    if updated != text:
        if rules.exists():
            target = rules.with_name(rules.name + ".motion-atlas.bak")
            i = 0
            while target.exists():
                i += 1
                target = rules.with_name(rules.name + f".motion-atlas.bak.{i}")
            with target.open("xb") as backup:
                backup.write(rules.read_bytes())
        rules.write_text(updated,encoding="utf8")
if dst.exists():
    # Only migrate known unmodified releases.
    previous = "9c3c0ec25f6e7543a547e9e26c74db701990f77a071c3b392c2a4be412e6dfc0"
    entry = dst / "SKILL.md"
    upgrade = entry.is_file() and digest(entry) in {previous, "ddf1a88240376560c3ca627205e1ee560f8a997d7b56bf44ad4a5af8c7b5f47a"}
    if upgrade:
        for name, expected in files.items():
            if name == "MODELS.md" and not (dst/name).exists():
                continue
            if name != "SKILL.md" and digest(dst/name) != expected:
                raise SystemExit(f"Modified file: {name}")
        with tempfile.TemporaryDirectory(dir=dst) as tmp:
            guide = Path(tmp)/"MODELS.md"
            shutil.copy2(src/guide.name, guide)
            guide.replace(dst/guide.name)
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
configure(rules)
if args.all_assistants:
    configure(Path.home()/".claude"/"CLAUDE.md")
    configure(Path.home()/".gemini"/"GEMINI.md")
print("Motion Atlas ready:",dst)
