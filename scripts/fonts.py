"""Prepare src/fonts from unpacked @fontsource packages. Usage: python3 scripts/fonts.py DIR
DIR holds amiri-quran, amiri and ibm-plex-sans-arabic 'files' somewhere below it.

The ayat use the KFGQPC encoding, where U+065E, U+0656 and U+0657 mean open dammatan, kasratan
and fathatan. Amiri Quran draws those code points as other marks (or not at all) and keeps the
right glyphs at U+08F1, U+08F2 and U+08F0. We point the code points at those glyphs, so the
text itself stays untouched."""
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset
src, out = Path(sys.argv[1]), Path(__file__).resolve().parent.parent / "src/fonts"
find = lambda n: next(src.rglob(n + ".woff2"))
f = TTFont(find("amiri-quran-arabic-400-normal"))
for t in f["cmap"].tables:
    if t.isUnicode():
        for a, b in ((0x065E, 0x08F1), (0x0656, 0x08F2), (0x0657, 0x08F0)): t.cmap[a] = t.cmap[b]
f.flavor = "woff2"; f.save(out / "quran.woff2")
for n, o in (("amiri-arabic-400-normal", "amiri"), ("ibm-plex-sans-arabic-arabic-400-normal", "plex400"), ("ibm-plex-sans-arabic-arabic-600-normal", "plex600")):
    (out / (o + ".woff2")).write_bytes(find(n).read_bytes())
for n, o in (("amiri-latin-400-normal", "amiri-latin"), ("ibm-plex-sans-arabic-latin-400-normal", "plex400-latin"), ("ibm-plex-sans-arabic-latin-600-normal", "plex600-latin")):
    f = TTFont(find(n)); s = subset.Subsetter(); s.populate(text="0123456789().:-+/%"); s.subset(f)
    f.flavor = "woff2"; f.save(out / (o + ".woff2"))
