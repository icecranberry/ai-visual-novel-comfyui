"""Read launcher and Android resources without starting PySide or Gradle."""
import ast
import re
from pathlib import Path
from string import Formatter
from xml.etree import ElementTree

root = Path(__file__).resolve().parents[2]
launcher = root / "launcher"
res = root / "android-shell/app/src/main/res"
languages = {"zh", "en", "ja", "ko", "de", "fr", "ru"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def strings(folder):
    file = res / folder / "strings.xml"
    table = {}
    for node in ElementTree.parse(file).findall("string"):
        if node.get("translatable") == "false" and folder == "values":
            continue
        name = node.get("name")
        text = "".join(node.itertext()).strip()
        require(text and name and name not in table, f"{file} · {name} missing or duplicate")
        table[name] = sorted(re.findall(r"%(?:\d+\$)?[sdif]", text))
    return table


default = strings("values")
for lang in sorted(languages - {"en"}):
    translated = strings("values-" + lang)
    for name in default.keys() | translated.keys():
        require(default.get(name) == translated.get(name), f"Android {lang} · {name} missing or invalid placeholders")

source = launcher / "launcher/languages.py"
tree = ast.parse(source.read_text(encoding="utf-8"))
tables = {n.targets[0].id: ast.literal_eval(n.value) for n in tree.body
          if isinstance(n, ast.Assign) and isinstance(n.targets[0], ast.Name)
          and n.targets[0].id in {"_LANGUAGES", "_TEXT"}}
require(set(tables["_LANGUAGES"]) == languages and len(tables["_LANGUAGES"]) == 7, "Launcher languages")
labels = tables["_TEXT"]
for key, row in labels.items():
    require(len(row) == 7 and all(s.strip() for s in row), f"Launcher · {key} missing translations")
    fields = {tuple(sorted(k for _, k, _, _ in Formatter().parse(s) if k is not None)) for s in row}
    require(len(fields) == 1, f"Launcher · {key} invalid placeholders")
for file in [launcher / "main.py", *(launcher / "launcher").glob("*.py")]:
    for call in ast.walk(ast.parse(file.read_text(encoding="utf-8-sig"))):
        if (isinstance(call, ast.Call) and isinstance(call.func, ast.Name) and call.func.id == "ui_text"
                and call.args and isinstance(call.args[0], ast.Constant)):
            require(call.args[0].value in labels, f"{file}:{call.lineno} missing {call.args[0].value}")
print(f"7 locales · {len(labels)} launcher messages · {len(default)} Android strings")
