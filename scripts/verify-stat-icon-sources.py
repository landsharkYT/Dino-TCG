"""Compare local icon geometry with the credited Game-icons originals."""
import json
import pathlib
import re
import urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOKEN = re.compile(r"[A-Za-z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:[eE][-+]?\d+)?")


def paths(data):
    return [TOKEN.findall(node.attrib["d"]) for node in ET.fromstring(data).iter()
            if node.tag.endswith("}path")]


for source in json.loads((ROOT / "public/card-svg credits/sources.json").read_text()):
    original = urllib.request.urlopen(source["svgUrl"], timeout=30).read()
    local_paths = paths((ROOT / source["localAsset"]).read_bytes())
    original_paths = paths(original)
    if not local_paths or not all(shape in original_paths for shape in local_paths):
        raise SystemExit(f"Geometry mismatch: {source['localAsset']}")
    print(f"Verified {source['localAsset']}: {source['title']} ({source['sourceUrl']})")
