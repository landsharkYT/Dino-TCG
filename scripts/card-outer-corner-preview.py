"""Compare the existing corner with an inset solid backing, without changing the app."""
import copy
import pathlib
import re
import xml.etree.ElementTree as ET

root = pathlib.Path(__file__).resolve().parent.parent
source = (root / 'docs/art/card-zoom-header-preview.html').read_text()
head = re.search(r'<head>(.*?)</head>', source, re.S).group(1)
svg = ET.fromstring(re.findall(r'<svg\b.*?</svg>', source, re.S)[0])
ns = svg.tag.split('}')[0] + '}' if svg.tag.startswith('{') else ''
if ns:
    ET.register_namespace('', ns[1:-1])


def figure(proposed):
    tree = copy.deepcopy(svg)
    if proposed:
        backing = next(node for node in tree if node.tag == ns + 'rect'
                       and node.get('x') == '6' and node.get('rx') == '28'
                       and node.get('fill', '').startswith('hsl('))
        backing.attrib.update(x='12', y='12', width='726', height='1026', rx='22')
    name = 'inset-backing' if proposed else 'current'
    markup = ET.tostring(tree, encoding='unicode').replace('zoom-current', 'corner-' + name)
    return f'<figure data-treatment="{name}"><figcaption>{name}</figcaption><div class="card-wrap">{markup}</div></figure>'


output = root / 'docs/art/card-outer-corner-preview.html'
output.write_text(f'<!doctype html><html lang="en"><head>{head}</head><body><h1>Outer corner comparison</h1><p>Only the solid backing is inset. The bone frame, artwork, header and panels are unchanged. Preview only.</p><main class="cards">{figure(False)}{figure(True)}</main></body></html>')
print(f'Wrote {output.relative_to(root)}')
