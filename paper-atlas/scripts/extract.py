"""Render pages or rectangular PDF plates. Uses Poppler, never redraws the data."""
import argparse
import json
import math
import shutil
import struct
import subprocess
from pathlib import Path


def render(pdf, page, box, dpi, dest):
    if not pdf.is_file() or pdf.suffix.lower() != ".pdf":
        raise ValueError("Missing PDF: " + str(pdf))
    if type(page) is not int or page < 1 or type(dpi) is not int or not 36 <= dpi <= 600:
        raise ValueError("Use 1-based page numbers and a DPI between 36 and 600")
    exe = shutil.which("pdftoppm")
    if not exe:
        raise SystemExit("Poppler pdftoppm is required to extract PDF figures. The HTML builder works without it.")
    args = [exe, "-f", str(page), "-l", str(page), "-singlefile", "-r", str(dpi), "-png"]
    size = None
    if box is not None:
        if len(box) != 4 or not all(type(n) in (int, float) and math.isfinite(n) for n in box):
            raise ValueError("box must be [left, top, right, bottom] in 72 dpi preview pixels")
        x, y, r, b = [round(v * dpi / 72) for v in box]
        if min(x, y) < 0 or x >= r or y >= b:
            raise ValueError("Empty or negative PDF region")
        size = (r-x, b-y)
        args += ["-x", str(x), "-y", str(y), "-W", str(r-x), "-H", str(b-y)]
    proc = subprocess.run([*args, str(pdf)], capture_output=True, timeout=120)
    png = proc.stdout
    if proc.returncode or png[:8] != b"\x89PNG\r\n\x1a\n":
        raise RuntimeError(str(pdf) + " page " + str(page) + ": " + proc.stderr.decode(errors="replace"))
    width, height = struct.unpack(">II", png[16:24])
    if size and (abs(width-size[0]) > 1 or abs(height-size[1]) > 1):
        raise ValueError(f"{dest.name} region extends outside the page ({width} x {height} vs {size})")
    if dest.exists() and dest.read_bytes() == png:
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open("xb") as f:
        f.write(png)
    print(f"{dest.name}   {width} x {height}   p.{page}")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("plan", type=Path, help="JSON array, relative PDF paths are resolved next to this plan")
    cli.add_argument("out", type=Path)
    opt = cli.parse_args()
    rows = json.loads(opt.plan.read_text(encoding="utf-8-sig"))
    seen = set()
    for row in rows:
        name = row["file"]
        if "/" in name or "\\" in name or ":" in name or not name.lower().endswith(".png") or name.lower() in seen:
            raise ValueError("Choose unique PNG basenames for outputs: " + name)
        seen.add(name.lower())
        render(opt.plan.parent / row["pdf"], row["page"], row.get("box"),
               row.get("dpi", 288 if row.get("box") else 72), opt.out / name)


if __name__ == "__main__":
    main()
