import re
import pathlib

src = pathlib.Path(__file__).resolve().parents[1].joinpath(
    "android/app/src/main/java/uz/gooddrive/driver/Copy.kt"
).read_text(encoding="utf-8")
body = src.split("private val text = mapOf(", 1)[1].split("\n)\n", 1)[0]
rows = []
for key, blob in re.findall(r'"(\w+)" to listOf\((.*?)\)', body, re.S):
    parts = re.findall(r'"((?:\\.|[^"\\])*)"', blob)
    if len(parts) != 4:
        raise SystemExit(f"{key} has {len(parts)} parts")
    rows.append((key, parts))

def esc(value: str) -> str:
    return value.replace("\\", "\\\\").replace('"', '\\"')

lines = [
    "import Foundation",
    "",
    "enum Lang: Int, CaseIterable, Identifiable {",
    "    case uz, cy, ru, en",
    "    var id: Int { rawValue }",
    "    var label: String {",
    "        switch self {",
    '        case .uz: return "UZ"',
    '        case .cy: return "CY"',
    '        case .ru: return "RU"',
    '        case .en: return "EN"',
    "        }",
    "    }",
    "}",
    "",
    "private let text: [String: [String]] = [",
]
for key, parts in rows:
    vals = ", ".join(f'"{esc(part)}"' for part in parts)
    lines.append(f'    "{key}": [{vals}],')
lines += [
    "]",
    "",
    "func s(_ lang: Lang, _ key: String) -> String {",
    "    text[key]![lang.rawValue]",
    "}",
    "",
    "func moreItems(_ lang: Lang, _ n: Int) -> String {",
    "    switch lang {",
    '    case .uz: return "Yana \\(n) ta mahsulotni tekshiring"',
    '    case .cy: return "Яна \\(n) та маҳсулотни текширинг"',
    '    case .ru: return "Отметьте ещё \\(n)"',
    '    case .en: return n == 1 ? "Check 1 more item" : "Check \\(n) more items"',
    "    }",
    "}",
    "",
    "func morePoints(_ lang: Lang, _ n: Int) -> String {",
    "    switch lang {",
    '    case .uz: return "Yana \\(n) ta bandni belgilang"',
    '    case .cy: return "Яна \\(n) та бандни белгиланг"',
    '    case .ru: return "Отметьте ещё \\(n) пункта"',
    '    case .en: return "Tick \\(n) more"',
    "    }",
    "}",
    "",
]
out = pathlib.Path(__file__).resolve().parents[1].joinpath("ios/GoodDriveDriver/Copy.swift")
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("\n".join(lines), encoding="utf-8")
print(len(rows), "keys ->", out)
