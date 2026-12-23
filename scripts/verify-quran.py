"""Compare every ayah in src/content.json, codepoint by codepoint (Unicode NFC), with quran-json's quran.json.
Usage: python3 -I scripts/verify-quran.py path/to/quran.json"""
import json, sys, difflib, unicodedata
from pathlib import Path
root = Path(__file__).resolve().parent.parent
c = json.loads((root / "src/content.json").read_text("utf-8"))
q = {s["id"]: {v["id"]: v["text"] for v in s["verses"]} for s in json.loads(Path(sys.argv[1]).read_text("utf-8"))}
pairs = [("basmala", c["basmala"], q[1][1])]
for i in c["items"]:
    if i.get("type") == "ayah": pairs.append((f'{i["surah"]}:{i["ayah"]}', i["text"], q[i["surah"]][i["ayah"]]))
    for s in i.get("surahs", []):
        assert len(s["ayat"]) == len(q[s["surah"]])
        pairs += [(f'{s["surah"]}:{k}', t, q[s["surah"]][k]) for k, t in enumerate(s["ayat"], 1)]
bad = 0
name = lambda t: [f"U+{ord(ch):04X} {unicodedata.name(ch, '?')}" for ch in t]
for ref, a, b in pairs:
    # NFC only fixes mark order and precomposed letters; it never changes what is written.
    raw = a == b
    a, b = unicodedata.normalize("NFC", a), unicodedata.normalize("NFC", b)
    ok = a == b; bad += not ok
    print("OK   " if ok else "DIFF ", ref, "" if raw or not ok else "(identical after NFC; mark order only)")
    if not ok:
        for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, False).get_opcodes():
            if op != "equal": print("   ", op, "@", i1, "| ours:", name(a[i1:i2]), "| ref:", name(b[j1:j2]))
sys.exit(bool(bad))
