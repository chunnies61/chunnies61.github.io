#!/usr/bin/env python3
"""Installs a Figma-exported resume as public/yichun-liu-resume.pdf, minus the passcode.

The resume prints the case-study passcode after the site URL, as " (pw:0620)".
That is for the PDF Yichun sends out, not for the copy the site serves, where
the gate is right there on the page.

Figma writes that line into the PDF twice: once as glyph outlines in the page
content stream (what you see), and once as an invisible text layer (what you
select, copy and search). Cutting only one leaves the passcode on the page or
on the clipboard, so this cuts both. The URL's own link annotation gives the x
where the URL ends, and everything the outlines draw past it is the suffix; the
underline bars sit under the URL alone, so they survive the cut. The PDF's
title is reset too, since a viewer shows it in the tab.

  python3 scripts/strip-resume-passcode.py ~/Desktop/"Yichun Liu_Resume for Job seeking.pdf"
  python3 scripts/strip-resume-passcode.py in.pdf --out /tmp/check.pdf    # somewhere else

Every step asserts what it expects to find, so a re-exported resume that no
longer matches stops the script rather than quietly mangling the file. If it
stops, the simplest fix is to delete the passcode in Figma and export again.

Needs pypdf (pip install pypdf). To see the result: qlmanage -t -s 1400 -o . out.pdf
"""
import argparse
import re
import sys
import zlib
from pathlib import Path

import pypdf
from pypdf.generic import NameObject, NumberObject

URL = "https://yichuns.com/"
SUFFIX = " (pw:0620)"
DEFAULT_OUT = Path(__file__).resolve().parent.parent / "public" / "yichun-liu-resume.pdf"
DEFAULT_TITLE = "Yichun Liu Resume"


def to_unicode(font):
    """A font's code -> character map, from its /ToUnicode CMap."""
    cmap = {}
    stream = font.get("/ToUnicode")
    if stream is None:
        return cmap
    data = stream.get_object().get_data().decode("latin-1")
    for block in re.finditer(r"beginbfchar(.*?)endbfchar", data, re.S):
        for src, dst in re.findall(r"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>", block.group(1)):
            cmap[int(src, 16)] = "".join(chr(int(dst[i:i + 4], 16)) for i in range(0, len(dst), 4))
    for block in re.finditer(r"beginbfrange(.*?)endbfrange", data, re.S):
        for lo, hi, dst in re.findall(
            r"<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>", block.group(1)
        ):
            lo, hi, dst = int(lo, 16), int(hi, 16), int(dst, 16)
            for code in range(lo, hi + 1):
                cmap[code] = chr(dst + (code - lo))
    return cmap


def string_codes(literal):
    """The byte codes inside a PDF string literal, octal escapes resolved."""
    out, i = [], 0
    named = {"n": "\n", "r": "\r", "t": "\t", "b": "\b", "f": "\f"}
    while i < len(literal):
        ch = literal[i]
        if ch != "\\":
            out.append(ord(ch))
            i += 1
        elif literal[i + 1] in "01234567":
            j, digits = i + 1, ""
            while j < len(literal) and len(digits) < 3 and literal[j] in "01234567":
                digits += literal[j]
                j += 1
            out.append(int(digits, 8))
            i = j
        else:
            out.append(ord(named.get(literal[i + 1], literal[i + 1])))
            i += 2
    return out


def strip_text_layer(content, page):
    """Drop the suffix's glyphs from the invisible text run that holds the URL."""
    cmaps = {name: to_unicode(page["/Resources"]["/Font"][name].get_object())
             for name in page["/Resources"]["/Font"]}
    font, patched = None, 0
    for op in list(re.finditer(r"/(\w+)\s+[\d.]+\s+Tf|\[(.*?)\]\s*TJ", content, re.S)):
        if op.group(1):
            font = "/" + op.group(1)
            continue
        glyphs = list(re.finditer(r"\((.*?)(?<!\\)\)", op.group(2), re.S))
        cmap = cmaps.get(font, {})

        def read(items):
            return "".join(cmap.get(c, "�") for it in items for c in string_codes(it.group(1)))

        if SUFFIX not in read(glyphs):
            continue
        assert read(glyphs) == URL + SUFFIX, f"unexpected text run: {read(glyphs)!r}"
        keep = glyphs[:len(URL)]                        # this font draws one glyph per character
        assert read(keep) == URL, f"the cut landed mid-URL: {read(keep)!r}"
        # rebuilt from the kept literals alone, which drops their kerning numbers too
        rebuilt = "[ " + " ".join(f"({g.group(1)})" for g in keep) + " ] TJ"
        content = content[:op.start()] + rebuilt + content[op.end():]
        patched += 1
    assert patched == 1, f"expected one text run to patch, patched {patched}"
    print(f"  text layer: {len(SUFFIX)} characters dropped from the run holding the URL")
    return content


def strip_outlines(content, page):
    """Drop the suffix's glyph outlines from the block that draws the URL line."""
    rect = next((
        [float(v) for v in a.get_object()["/Rect"]]
        for a in (page.get("/Annots") or [])
        if (a.get_object().get("/A") or {}).get("/URI") == URL
    ), None)
    assert rect, f"no link annotation for {URL}"
    left, baseline, right = rect[0], rect[1], rect[2]
    url_width = right - left                            # how far the URL itself runs

    def is_outline_block(op):
        if abs(float(op.group(5)) - left) > 1 or abs(float(op.group(6)) - baseline) > 6:
            return False                                # not positioned on the URL line
        body = content[op.end():content.index("\nQ\n", op.end())]
        return "BT" not in body and re.search(r"[-\d.]+ [-\d.]+ m\n", body)

    blocks = [op for op in re.finditer(
        r"([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) cm", content)
        if is_outline_block(op)]
    assert len(blocks) == 1, f"expected one drawing block on the URL line, found {len(blocks)}"
    start, end = blocks[0].start(), content.index("\nQ\n", blocks[0].start())
    block = content[start:end]

    # Subpaths run left to right: the URL's glyphs, then the suffix's, then the
    # underline bars, which stay inside the URL's own width.
    subpaths = [m.start() for m in re.finditer(r"[-\d.]+ [-\d.]+ m\n", block)]
    pairs = re.compile(r"([-\d.]+) ([-\d.]+)")

    def x_range(i):
        stop = subpaths[i + 1] if i + 1 < len(subpaths) else len(block)
        xs = [float(x) for x, _ in pairs.findall(block[subpaths[i]:stop])]
        return min(xs), max(xs)

    first = next(i for i in range(len(subpaths)) if x_range(i)[0] > url_width)
    after = next(i for i in range(first, len(subpaths)) if x_range(i)[1] < url_width)
    print(f"  outlines:   subpaths {first}-{after - 1} dropped, x {x_range(first)[0]:.1f} "
          f"to {x_range(after - 1)[1]:.1f}; underline kept from x {x_range(after)[0]:.1f}")
    block = block[:subpaths[first]] + block[subpaths[after]:]
    return content[:start] + block + content[end:]


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("source", type=Path, help="the PDF exported from Figma")
    ap.add_argument("--out", type=Path, default=DEFAULT_OUT, help=f"default: {DEFAULT_OUT}")
    ap.add_argument("--title", default=DEFAULT_TITLE, help=f"default: {DEFAULT_TITLE!r}")
    args = ap.parse_args()

    reader = pypdf.PdfReader(args.source)
    assert len(reader.pages) == 1, f"expected a one-page resume, got {len(reader.pages)}"
    assert SUFFIX in reader.pages[0].extract_text(), f"no {SUFFIX.strip()!r} in {args.source.name}"

    writer = pypdf.PdfWriter(clone_from=str(args.source))
    page = writer.pages[0]
    stream = page["/Contents"].get_object()
    content = stream.get_data().decode("latin-1")

    print(f"{args.source.name}:")
    content = strip_text_layer(content, page)
    content = strip_outlines(content, page)

    # Back into the stream that is already there — adding a second one would
    # leave the original in the file, at roughly a megabyte.
    packed = zlib.compress(content.encode("latin-1"), 9)
    stream._data = packed
    stream[NameObject("/Filter")] = NameObject("/FlateDecode")
    stream[NameObject("/Length")] = NumberObject(len(packed))

    metadata = dict(reader.metadata or {})
    metadata["/Title"] = args.title
    writer.add_metadata(metadata)

    args.out.parent.mkdir(parents=True, exist_ok=True)
    with open(args.out, "wb") as f:
        writer.write(f)

    check = pypdf.PdfReader(args.out)
    text = check.pages[0].extract_text()
    assert "0620" not in text and "pw" not in text.split("yichuns.com")[1][:20], "passcode still there"
    assert URL in [(a.get_object().get("/A") or {}).get("/URI") for a in check.pages[0]["/Annots"]], \
        "the site link did not survive"
    print(f"  wrote {args.out} ({args.out.stat().st_size / 1e6:.2f} MB), "
          f"titled {check.metadata.get('/Title')!r}")
    print("  look it over: qlmanage -t -s 1400 -o /tmp " + str(args.out))


if __name__ == "__main__":
    sys.exit(main())
