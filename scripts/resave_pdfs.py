"""Re-save every PDF in the built site losslessly (object streams, better Flate). CI runs it on
_site after the Jekyll build, so the repo's own PDFs never change and history doesn't grow.

    python3 scripts/resave_pdfs.py _site

A file is replaced only when the new copy is smaller and still has the same number of pages.
Don't add remove_unreferenced_resources(): it changed how some pages drew (audit, 23 Dec 2026).
"""
import os
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import pikepdf


def resave(path):
    before = path.stat().st_size
    tmp = path.with_suffix(".resave")
    try:
        with pikepdf.open(path) as pdf:
            pages = len(pdf.pages)
            pdf.save(tmp, object_stream_mode=pikepdf.ObjectStreamMode.generate,
                     compress_streams=True, recompress_flate=True)
        with pikepdf.open(tmp) as check:
            same = len(check.pages) == pages
        after = tmp.stat().st_size
        if same and after < before:
            os.replace(tmp, path)
            return before, after, None
        return before, before, None if same else f"{path}: page count changed, original kept"
    except Exception as e:  # one odd PDF must not stop a deploy; its original stays
        return before, before, f"{path}: {e}, original kept"
    finally:
        tmp.unlink(missing_ok=True)


def main():
    root = Path(sys.argv[1])
    files = sorted(p for p in root.rglob("*") if p.suffix.lower() == ".pdf")
    if not files:
        sys.exit(f"No PDFs under {root}")
    with ProcessPoolExecutor() as ex:
        rows = list(ex.map(resave, files, chunksize=4))
    for _, _, problem in rows:
        if problem:
            print(f"::warning::{problem}")
    before, after = sum(r[0] for r in rows), sum(r[1] for r in rows)
    print(f"{len(files)} PDFs: {before / 2**20:.0f} MB to {after / 2**20:.0f} MB")


if __name__ == "__main__":
    main()
