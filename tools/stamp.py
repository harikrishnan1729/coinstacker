"""Stamp index.html's own scripts and styles with a hash of their contents (js/ui.js?v=1a2b3c4d),
so a browser never keeps using an old copy after an update. Run before committing:  python tools/stamp.py"""
import hashlib, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent
page = root / 'index.html'

def stamp(match):
    path = match.group(2)
    data = (root / path).read_bytes().replace(b'\r\n', b'\n')   # same hash whatever the line endings
    return f'{match.group(1)}{path}?v={hashlib.sha1(data).hexdigest()[:8]}{match.group(3)}'

old = page.read_bytes().decode('utf-8')
new, count = re.subn(r'((?:src|href)=")((?:js|css)/[^"?]+)(?:\?v=[0-9a-f]+)?(")', stamp, old)
if new != old:
    page.write_bytes(new.encode('utf-8'))
print(f'{count} files stamped' + ('' if new != old else ', nothing changed'))
