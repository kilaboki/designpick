# -*- coding: utf-8 -*-
"""Generate style packs:
  packs/styles.ui-styles/pack.js   — 18 live-CSS styles (scoped) from local ui-styles (MIT, buracules)
  packs/styles.gallery/pack.js     — 52 descriptive styles from Front-end-Design-Styles (MIT, Rao)
  packs/styles.deep/pack.js        — 89 deep-data styles from ui-ux-pro-max styles.csv
Also copies template/base.css -> assets/base-demo.css.
Run: E:/Python313/python.exe -I scripts/gen_styles.py
"""
import json, io, os, re, csv, glob, shutil

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
UISTYLES = os.path.expanduser(r"~/.agents/skills-tree/design/ui-styles")
GALLERY = os.environ.get("FEDS_DIR", os.path.join(ROOT, "..", "Front-end-Design-Styles-main"))
PROMAX = os.path.expanduser(r"~/.agents/skills-tree/design/ui-ux-pro-max/data")

def scope_css(css, sid):
    """Prefix selectors with .dpdemo[data-style="sid"], rename keyframes."""
    wrap = f'.dpdemo[data-style="{sid}"]'
    kfmap = {}
    def newname(n):
        nn = f"dp-{sid}-{n}"
        kfmap[n] = nn
        return nn
    # collect @keyframes names first
    for m in re.finditer(r'@keyframes\s+([\w-]+)', css):
        newname(m.group(1))
    # rename keyframes definitions
    for old, new in kfmap.items():
        css = re.sub(r'(@keyframes\s+)' + re.escape(old) + r'\b', r'\1' + new, css)
    # rename animation refs
    def fix_anim(m):
        rest = m.group(0)[m.end() - m.start():]
        return m.group(0)
    css = re.sub(r'(animation(?:-name)?\s*:[^;{}]*?)\b(' + '|'.join(map(re.escape, kfmap)) + r')\b', lambda m: m.group(1) + kfmap[m.group(2)], css)

    out, i, n = [], 0, len(css)
    def scope_block(txt):
        # txt: "sel1, sel2 { body }" flat (bodies may contain nested {} for media)
        def prefix_sel(sel):
            sel = sel.strip()
            if not sel or sel.startswith('@'):
                return sel
            if sel in (':root', 'html', 'body') or sel.startswith(':root'):
                return wrap
            if sel == '*':
                return wrap + ' *'
            if sel.startswith('body ') or sel.startswith('html '):
                return wrap + sel[3 if sel.startswith('body') else 4:]
            if sel.startswith('.style-'):
                sel = sel.replace('.style-' + sid, wrap, 1)
                if not sel.startswith('.dpdemo'):
                    sel = wrap + ' ' + sel
                return sel
            return wrap + ' ' + sel
        parts = re.split(r',(?![^(]*\))', txt)
        return ', '.join(prefix_sel(p) for p in parts)

    while i < n:
        m = re.match(r'\s*', css[i:])
        i += m.end()
        if i >= n: break
        if css[i] == '@':
            # at-rule
            j = css.index('{', i)
            head = css[i:j]
            # find matching close
            depth, k = 1, j + 1
            while k < n and depth:
                if css[k] == '{': depth += 1
                elif css[k] == '}': depth -= 1
                k += 1
            body = css[j+1:k-1]
            if head.startswith('@media'):
                out.append(head + '{' + scope_nested(body) + '}')
            else:
                out.append(head + body[:0] + '{' + body + '}')  # @font-face etc untouched
            i = k
        else:
            j = css.index('{', i)
            sel = css[i:j]
            depth, k = 1, j + 1
            while k < n and depth:
                if css[k] == '{': depth += 1
                elif css[k] == '}': depth -= 1
                k += 1
            body = css[j+1:k-1]
            out.append(scope_block(sel) + '{' + body + '}')
            i = k
    return '\n'.join(out)

def scope_nested(body):
    """scope rules inside @media"""
    wrap = lambda m: m
    res, i, n = [], 0, len(body)
    while i < n:
        s = body.find('{', i)
        if s < 0: break
        sel = body[i:s]
        depth, k = 1, s + 1
        while k < n and depth:
            if body[k] == '{': depth += 1
            elif body[k] == '}': depth -= 1
            k += 1
        sel2 = sel.strip()
        if sel2 and not sel2.startswith('@'):
            sel2 = '.dpdemo-scope-marker ' + sel2
        res.append(sel2 + '{' + body[s+1:k-1] + '}')
        i = k
    return ''.join(res).replace('.dpdemo-scope-marker ', WRAP + ' ')

WRAP = None  # set per style before media scoping

def scope(css, sid):
    global WRAP
    WRAP = f'.dpdemo[data-style="{sid}"]'
    return scope_css(css, sid)

def strip_comments(css):
    return re.sub(r'/\*.*?\*/', '', css, flags=re.S)

def gen_ui_styles():
    items = []
    for d in sorted(glob.glob(os.path.join(UISTYLES, 'styles', '*'))):
        mj = os.path.join(d, 'meta.json')
        if not os.path.exists(mj): continue
        meta = json.load(io.open(mj, encoding='utf-8'))
        css = io.open(os.path.join(d, 'style.css'), encoding='utf-8').read()
        sid = os.path.basename(d)
        scoped = scope(strip_comments(css), sid)
        tokens = {}
        rootblock = re.search(r'\.dpdemo\[data-style="' + re.escape(sid) + r'"\]\s*\{([^}]*)\}', scoped)
        if rootblock:
            for m in re.finditer(r'(--[\w-]+)\s*:\s*([^;]+);', rootblock.group(1)):
                tokens[m.group(1)] = m.group(2).strip()
        fonts = re.findall(r'family=([\w+]+)', meta.get('fonts', ''))
        items.append(dict(
            id=sid, name=meta['name'], aka=meta.get('aka', []), era=meta.get('era', ''),
            tagline=meta.get('tagline', ''), description=meta.get('description', ''),
            use=meta.get('use', []), avoid=meta.get('avoid', []),
            recipe=meta.get('recipe', ''),
            fonts=[f.replace('+', ' ') for f in fonts],
            tokens=tokens,
            preview=dict(type='live-css', css=scoped),
        ))
    write_pack('styles.ui-styles', dict(
        id='styles.ui-styles', group='style', groupLabel='视觉风格', select='single',
        description='18 种流行 UI 风格，同一组件集实时渲染（源自 buracules/ui-styles, MIT）',
        attribution='Derived from github.com/buracules/ui-styles (MIT)',
        version='1'), items)
    shutil.copy(os.path.join(UISTYLES, 'template', 'base.css'), os.path.join(ROOT, 'assets', 'base-demo.css'))
    print(f'ui-styles: {len(items)} items')

def gen_gallery():
    items = []
    for f in sorted(glob.glob(os.path.join(GALLERY, '*.html'))):
        sid = os.path.basename(f)[:-5]
        if sid in ('index', 'overview'): continue
        h = io.open(f, encoding='utf-8').read()
        tm = re.search(r'<title>(.*?)</title>', h)
        if not tm: continue
        zh, _, en = tm.group(1).partition(' — ')
        sub = re.search(r'class="sub"[^>]*>(.*?)<', h)
        feats = re.findall(r'class="num"[^>]*>.*?</span>\s*<h3[^>]*>(.*?)</h3>\s*<p[^>]*>(.*?)</p>', h, re.S)
        if not feats:
            feats = re.findall(r'<h3[^>]*>(.*?)</h3>\s*<p[^>]*>(.*?)</p>', h, re.S)
        pal = re.findall(r'class="c" style="background:(#[0-9a-fA-F]{3,8})"[^>]*></div><span>[^<]*<br>([^<]*)</span>', h)
        palette = [dict(hex=p[0], label=p[1].strip()) for p in pal][:8]
        items.append(dict(
            id='g-' + sid, name=f'{zh.strip()} {en.strip()}', slug=sid,
            tagline=sub.group(1).strip() if sub else '',
            features=[dict(t=re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', a)).strip(), d=re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', b)).strip()) for a, b in feats[:8]],
            palette=palette,
            preview=dict(type='swatch'),
        ))
    write_pack('styles.gallery', dict(
        id='styles.gallery', group='style', groupLabel='视觉风格', select='single',
        description='52 种风格详情卡（中文特征说明+色板，源自 Front-end-Design-Styles, MIT）',
        attribution='Derived from Front-end-Design-Styles (MIT, Rao)', version='1'), items)
    print(f'gallery: {len(items)} items')

def gen_deep():
    rows = list(csv.DictReader(io.open(os.path.join(PROMAX, 'styles.csv'), encoding='utf-8')))
    items = []
    for r in rows:
        if not r.get('Style ID'): continue
        items.append(dict(
            id='d-' + r['Style ID'], name=r['Style Category'], styleId=r['Style ID'],
            type=r.get('Type', ''), era=r.get('Era/Origin', ''), complexity=r.get('Complexity', ''),
            keywords=r.get('Keywords', ''), primaryColors=r.get('Primary Colors', ''),
            secondaryColors=r.get('Secondary Colors', ''), effects=r.get('Effects & Animation', ''),
            bestFor=r.get('Best For', ''), avoid=r.get('Do Not Use For', ''),
            lightMode=r.get('Light Mode ✓', ''), darkMode=r.get('Dark Mode ✓', ''),
            mobile=r.get('Mobile-Friendly', ''), accessibility=r.get('Accessibility', ''),
            performance=r.get('Performance', ''), conversion=r.get('Conversion-Focused', ''),
            frameworks=r.get('Framework Compatibility', ''),
            promptKeywords=r.get('AI Prompt Keywords', ''),
            cssKeywords=r.get('CSS/Technical Keywords', ''),
            checklist=r.get('Implementation Checklist', ''),
            designVars=r.get('Design System Variables', ''),
            preview=dict(type='swatch'),
        ))
    write_pack('styles.deep', dict(
        id='styles.deep', group='style', groupLabel='视觉风格', select='single',
        description='89 种风格深数据（AI prompt 关键词+CSS 技术词+实现清单+设计变量，源自 ui-ux-pro-max 数据集）',
        attribution='Derived from nextlevelbuilder/ui-ux-pro-max-skill data (verified 2026-11-04)',
        version='1'), items)
    print(f'deep: {len(items)} items')

def write_pack(name, meta, items):
    d = os.path.join(ROOT, 'packs', name)
    os.makedirs(d, exist_ok=True)
    with io.open(os.path.join(d, 'pack.js'), 'w', encoding='utf-8') as f:
        f.write(f'// AUTO-GENERATED by scripts/{os.path.basename(__file__)} — do not edit by hand.\n')
        f.write('DP.registerPack(' + json.dumps(meta, ensure_ascii=False) + ',\n[\n')
        f.write(',\n'.join(json.dumps(it, ensure_ascii=False) for it in items))
        f.write('\n]);\n')

if __name__ == '__main__':
    gen_ui_styles()
    gen_deep()
