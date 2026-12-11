"""Build isolated artwork-rim experiments from the approved header preview."""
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


def rectangle(x, y, width, height, radius=0):
    if not radius:
        return f'M{x} {y}h{width}v{height}h{-width}Z'
    r = radius
    return (f'M{x+r} {y}H{x+width-r}A{r} {r} 0 0 1 {x+width} {y+r}'
            f'V{y+height-r}A{r} {r} 0 0 1 {x+width-r} {y+height}'
            f'H{x+r}A{r} {r} 0 0 1 {x} {y+height-r}'
            f'V{y+r}A{r} {r} 0 0 1 {x+r} {y}Z')


def experiment(name, thickness, direct):
    tree = copy.deepcopy(svg)
    mask = next(node for node in tree.iter(ns + 'mask') if node.get('id', '').startswith('bone-mask-'))
    inner = list(mask)[-1]
    inset = thickness - 4
    opening = dict(x=str(28+inset), y=str(172+inset), width=str(694-2*inset), height=str(380-2*inset))
    inner.attrib.update(opening)
    if direct:
        frame = next(node for node in tree.iter(ns + 'rect') if node.get('data-card-frame') == 'bone')
        parent = next(node for node in tree.iter() if frame in list(node))
        path = ET.Element(ns + 'path', {
            'data-card-frame': 'bone', 'fill': frame.get('fill'), 'filter': frame.get('filter'),
            'fill-rule': 'evenodd',
            'd': rectangle(6, 6, 738, 1038, 28) + rectangle(16, 16, 718, 1018, 18)
                 + rectangle(24, 168, 702, 388)
                 + rectangle(28+inset, 172+inset, 694-2*inset, 380-2*inset),
        })
        parent.insert(list(parent).index(frame), path)
        parent.remove(frame)
    markup = ET.tostring(tree, encoding='unicode').replace('zoom-current', 'border-' + name)
    return f'<figure data-treatment="{name}"><figcaption>{name}</figcaption><div class="card-wrap">{markup}</div></figure>'


figures = [experiment('current', 4, False), experiment('direct4', 4, True),
           experiment('mask8', 8, False), experiment('direct8', 8, True)]
output = root / 'docs/art/card-border-experiments.html'
output.write_text(f'<!doctype html><html lang="en"><head>{head}</head><body><h1>Artwork rim experiments</h1><p>Only artwork rim rendering varies. Application code is unchanged.</p><main class="cards">{"".join(figures)}</main></body></html>')
print(f'Wrote {output.relative_to(root)}')
