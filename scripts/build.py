"""Build the single-file page: python3 scripts/build.py [content.json] [out.html]"""
import base64, json, sys
from pathlib import Path
root = Path(__file__).resolve().parent.parent
content = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "src/content.json"
out = Path(sys.argv[2]) if len(sys.argv) > 2 else root / "index.html"
AR = "U+0020,U+0028-0029,U+00AB,U+00BB,U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200F,U+25CC,U+FB50-FDFF,U+FE70-FEFF"
LAT = "U+0025,U+0028-0029,U+002B,U+002D-003A"
def face(family, file, weight=400, rng=AR):
    b = base64.b64encode((root / "src/fonts" / f"{file}.woff2").read_bytes()).decode()
    return f'@font-face{{font-family:"{family}";font-weight:{weight};font-display:block;unicode-range:{rng};src:url(data:font/woff2;base64,{b}) format("woff2")}}'
fonts = "\n".join([face("Amiri Quran Ar", "quran"), face("Amiri Ar", "amiri"), face("Amiri Ar", "amiri-latin", rng=LAT),
    face("Plex Ar", "plex400"), face("Plex Ar", "plex400-latin", rng=LAT), face("Plex Ar", "plex600", 600), face("Plex Ar", "plex600-latin", 600, LAT)])
share = (root / "src/share-url.txt")
html = (root / "src/page.html").read_text("utf-8")
data = json.dumps(json.loads(content.read_text("utf-8")), ensure_ascii=False, indent=1).replace("<", "\\u003c")
for k, v in (("/*FONTS*/", fonts), ("/*CONTENT*/", data), ("/*SHARE_URL*/", share.read_text().strip() if share.exists() else "")):
    assert html.count(k) == 1, k
    html = html.replace(k, v)
out.write_text(html, "utf-8"); print(out, len(html) // 1024, "KB")
