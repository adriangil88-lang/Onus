#!/usr/bin/env python3
# Genera precache.json (todos los archivos de la app) y actualiza la versión de caché en sw.js según el contenido.
import os, json, hashlib, re
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
files = []
for d, _, fs in os.walk(root):
    rel = os.path.relpath(d, root)
    if rel.split(os.sep)[0] in ('test', 'tools', 'node_modules', '.git'): continue
    for f in fs:
        p = os.path.normpath(os.path.join(rel, f))
        if p in ('sw.js', 'precache.json', 'PROGRESS.md', 'package.json') or f.startswith('.'): continue
        if p.startswith('data' + os.sep) and ('rejected' in f or 'candidate' in f or 'champion' in f): continue
        files.append(p.replace(os.sep, '/'))
files.sort()
h = hashlib.sha1()
for p in files: h.update(p.encode()); h.update(open(os.path.join(root, p), 'rb').read())
ver = h.hexdigest()[:8]
json.dump({'v': ver, 'files': files}, open(os.path.join(root, 'precache.json'), 'w'))
s = open(os.path.join(root, 'sw.js')).read()
s = re.sub(r"const V = '[^']*';", f"const V = 'onus-{ver}';", s, count=1)
open(os.path.join(root, 'sw.js'), 'w').write(s)
print(len(files), 'archivos, versión', ver, sum(os.path.getsize(os.path.join(root, p)) for p in files) // 1024, 'KB')
