"""Build a single offline HTML page, without network calls or third-party packages."""
import argparse
import base64
import json
import re
import struct
from pathlib import Path
from urllib.parse import urlsplit

ASSETS = Path(__file__).resolve().parents[1] / "assets"


def expect(condition, message):
    if not condition:
        raise ValueError(message)


def unique(items):
    obj = {}
    for key, value in items:
        expect(key not in obj, f"Duplicate JSON key: {key}")
        obj[key] = value
    return obj


def image_size(data):
    if data.startswith(b"\x89PNG\r\n\x1a\n") and data[12:16] == b"IHDR" and b"IEND" in data[-48:]:
        return "png", *struct.unpack(">II", data[16:24])
    if data.startswith(b"\xff\xd8") and b"\xff\xd9" in data[-128:]:
        i = 2
        while i + 9 < len(data) and data[i] == 255:
            if data[i + 1] == 255:
                i += 1
                continue
            marker = data[i+1]
            if marker in (192,193,194,195,197,198,199,201,202,203,205,206,207):
                h,w = struct.unpack(">HH", data[i+5:i+9])
                return "jpeg", w, h
            if marker in (217,218):
                break
            i += 2 + int.from_bytes(data[i+2:i+4], "big")
    raise ValueError("Expected a complete PNG or JPEG figure")


def validate(data, base):
    ids = set()
    used, cited = set(), set()

    def fields(item, required, optional="", path="entry"):
        expect(isinstance(item, dict), f"Expected object at {path}")
        extra = set(item) - set((required+" "+optional).split())
        expect(not extra, f"Unexpected fields {extra} at {path}. Keep private notes outside the manifest.")
        for key in required.split():
            v = item.get(key)
            expect(isinstance(v, str) and v.strip(), f"Missing {path}.{key}")

    def register(key):
        expect(isinstance(key,str) and re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]*",key)
               and key not in ids, f"Invalid or duplicate ID {key}")
        ids.add(key)
        return key

    def seq(item, key, required=True):
        values = item.get(key, [])
        expect(isinstance(values, list) and (not required or values), f"Invalid or empty list: {key}")
        return values

    def refs(item, key, existing, seen, required=False):
        values = seq(item, key, required)
        local = set()
        for value in values:
            expect(isinstance(value,str) and value in existing and value not in local,
                   f"Unknown or repeated {key} reference: {value}")
            seen.add(value)
            local.add(value)

    fields(data, "title subtitle", "chapters papers figures", "atlas")
    photos = data.setdefault("figures", {})
    expect(isinstance(photos,dict), "figures must be an object")
    for key, fig in photos.items():
        register(key)
        fields(fig,"fig title read source file",path=key)
        file = Path(fig["file"])
        expect(not file.is_absolute() and not file.drive and ".." not in file.parts and
               not any(c in fig["file"] for c in (":","\\")), f"Unsafe relative filename in {key}")
        path = (base / file).resolve()
        expect(base in path.parents and path.is_file(), f"Missing or external figure in {key}")
        raw = path.read_bytes()
        mime, w, h = image_size(raw)
        expect(0 < w and 0 < h and w*h <= 100_000_000, f"Invalid image dimensions: {key}")
        del fig["file"]
        fig.update(src=f"data:image/{mime};base64," + base64.b64encode(raw).decode("ascii"), w=w, h=h)

    inventory = set()
    for p in seq(data,"papers"):
        fields(p, "id title citation lead why source", "why_title url changes details figures limit", "paper")
        if "why_title" in p:
            expect(isinstance(p["why_title"], str) and p["why_title"].strip(),
                   "Expected nonempty text in paper.why_title")
        # Old manifests store a separate scope note. Keep it out of the reader.
        if "limit" in p:
            expect(isinstance(p.pop("limit"), str), "Expected text in paper.limit")
        inventory.add(register(p["id"]))
        if "url" in p:
            url = p["url"]
            expect(isinstance(url,str), "Expected a URL")
            uri = urlsplit(url)
            expect(uri.scheme in ("https","http") and uri.hostname and not uri.username and
                   not uri.password and not any(ch.isspace() or ch in '<>"\\' for ch in url),
                   "Use an HTTP(S) source URL without credentials")
        for key, count in (("changes",2),("details",3)):
            for row in seq(p, key, key=="changes"):
                expect(isinstance(row,list) and len(row)==count and
                       all(isinstance(s,str) and s.strip() for s in row),
                       f"{p['id']}: {key} rows need {count} nonempty strings")
        refs(p,"figures",photos,used)

    for ch in seq(data,"chapters"):
        fields(ch, "id title", "lessons", "chapter")
        register(ch["id"])
        for lesson in seq(ch,"lessons"):
            fields(lesson, "id title lead", "sections papers", "lesson")
            register(lesson["id"])
            refs(lesson, "papers", inventory, cited)
            for section in seq(lesson, "sections"):
                fields(section,"title text","figures","section")
                refs(section,"figures",photos,used)
    expect(inventory == cited, f"Papers outside the learning path: {inventory-cited}")
    expect(set(photos) == used, f"Unused images: {set(photos)-used}")
    return data


def build(manifest):
    data = validate(json.loads(manifest.read_text(encoding="utf-8-sig"),
                               object_pairs_hook=unique), manifest.resolve().parent)
    def asset(name):
        return (ASSETS / name).read_text(encoding="utf-8")
    payload = json.dumps(data, ensure_ascii=False, separators=(",",":")).replace("<",r"\u003c")
    parts = {"STYLE":asset("reader.css"), "PLATE_STYLE":asset("plates.css"),
             "DATA":payload, "PLATE_SCRIPT":asset("plates.js"), "SCRIPT":asset("reader.js")}
    tpl = asset("reader.html")
    for key in parts:
        expect(tpl.count(f"<!--{key}-->")==1, "Wrong template slot: "+key)
    return re.sub(r"<!--(STYLE|PLATE_STYLE|DATA|PLATE_SCRIPT|SCRIPT)-->",
                  lambda m: parts[m[1]],tpl)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("out", nargs="?", type=Path, help="Omit the output to check inputs only")
    opt = parser.parse_args()
    try:
        html = build(opt.manifest).encode("utf-8")
        if opt.out is not None:
            expect(opt.out.suffix.lower()==".html","Use an .html output path")
            opt.out.parent.mkdir(parents=True,exist_ok=True)
            if not opt.out.exists() or opt.out.read_bytes()!=html:
                with opt.out.open("xb") as target:
                    target.write(html)
        print("OK",opt.out or "validation only",len(html),"bytes")
    except (ValueError, OSError, struct.error) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
