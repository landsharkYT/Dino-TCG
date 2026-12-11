"""Isolate biomass-rim filtering while preserving its size, texture and location."""
import copy
import pathlib
import re
import sys
import xml.etree.ElementTree as ET

root = pathlib.Path(__file__).resolve().parent.parent
source = pathlib.Path(sys.argv[1]).read_text()
head = re.search(r'<head>(.*?)</head>', source, re.S).group(1)
svg = ET.fromstring(re.findall(r'<svg\b.*?</svg>', source, re.S)[0])
ns = svg.tag.split('}')[0] + '}' if svg.tag.startswith('{') else ''
if ns:
    ET.register_namespace('', ns[1:-1])


def figure(mode):
    tree = copy.deepcopy(svg)
    defs = tree.find(ns + 'defs')
    rim = next(node for node in tree.iter() if node.get('data-card-biomass') == 'rim')
    if mode == 'material-first':
        pattern = next(node for node in defs if node.tag == ns + 'pattern' and node.get('id', '').startswith('bone-material-'))
        material = copy.deepcopy(pattern)
        material.set('id', 'badge-material')
        group = ET.Element(ns + 'g', {'filter': rim.get('filter')})
        group.extend(list(material))
        for node in list(material):
            material.remove(node)
        material.append(group)
        defs.append(material)
        rim.set('fill', 'url(#badge-material)')
        del rim.attrib['filter']
    elif mode == 'clip-last':
        clip = ET.SubElement(defs, ns + 'clipPath', {'id': 'badge-clip'})
        ET.SubElement(clip, ns + 'circle', {key: rim.get(key) for key in ['cx', 'cy', 'r']})
        group = ET.Element(ns + 'g', {'clip-path': 'url(#badge-clip)', 'data-card-biomass': 'rim'})
        ET.SubElement(group, ns + 'rect', {'width': '750', 'height': '1050', 'fill': rim.get('fill'), 'filter': rim.get('filter')})
        parent = next(node for node in tree.iter() if rim in list(node))
        parent.insert(list(parent).index(rim), group)
        parent.remove(rim)
    elif mode == 'flat-control':
        rim.set('fill', '#7e648f')
        del rim.attrib['filter']
    markup = ET.tostring(tree, encoding='unicode').replace('zoom-current', 'badge-' + mode).replace('badge-material)', 'badge-material-' + mode + ')').replace('id="badge-material"', 'id="badge-material-' + mode + '"').replace('badge-clip)', 'badge-clip-' + mode + ')').replace('id="badge-clip"', 'id="badge-clip-' + mode + '"')
    return f'<figure data-treatment="{mode}"><figcaption>{mode}</figcaption><div class="card-wrap">{markup}</div></figure>'


output = root / 'docs/art/card-biomass-experiments.html'
output.write_text(f'<!doctype html><html lang="en"><head>{head}</head><body><h1>Biomass rim experiments</h1><p>Only the rim paint method varies. No application or database changes.</p><main class="cards">{"".join(figure(mode) for mode in ["current", "material-first", "clip-last", "flat-control"])}</main></body></html>')
print(f'Wrote {output.relative_to(root)}')
