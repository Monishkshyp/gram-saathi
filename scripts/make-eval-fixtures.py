#!/usr/bin/env python3
"""Generates the SYNTHETIC evaluation fixture for the WhatsApp extraction evaluation:
test-fixtures/synthetic/eval-jamabandi/{documents,annotations,mock-responses}/ and manifest.json.

Everything is invented and every page is stamped "SYNTHETIC SAMPLE / नमूना". The mock responses are HAND-WRITTEN to
exercise the scorer (an exact read, a "//" collapsed to "/", a guessed unreadable name, an invented remark, a provider
timeout, ...). They are not model output and say nothing about real accuracy.

Needs a Devanagari font. Get one without installing anything system-wide:
  cd /tmp && npm pack @fontsource/noto-sans-devanagari@5 && tar xzf fontsource-noto-sans-devanagari-*.tgz
  GS_DEVANAGARI_FONT=/tmp/package/files/noto-sans-devanagari-devanagari-400-normal.woff python3 scripts/make-eval-fixtures.py
"""
import hashlib, json, os, random
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), '..', 'test-fixtures', 'synthetic', 'eval-jamabandi')
DEVA = os.environ.get('GS_DEVANAGARI_FONT', '/tmp/package/files/noto-sans-devanagari-devanagari-400-normal.woff')
LATIN = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
for sub in ('documents', 'annotations', 'mock-responses'):
    os.makedirs(os.path.join(ROOT, sub), exist_ok=True)
random.seed(7)
F = lambda size: ImageFont.truetype(DEVA, size)
L = lambda size: ImageFont.truetype(LATIN, size)


def text(d, xy, s, size, fill):
    """Draws mixed Devanagari / Latin text: Devanagari runs with the Devanagari font, everything else with DejaVu Sans."""
    x, y = xy
    runs, cur, deva = [], '', None
    for ch in s:
        is_d = '\u0900' <= ch <= '\u097F' or (ch == ' ' and deva)
        if deva is None or is_d == deva:
            cur += ch
        else:
            runs.append((cur, deva)); cur = ch
        deva = is_d
    if cur:
        runs.append((cur, deva))
    for run, is_d in runs:
        f = F(size) if is_d else L(int(size * 0.86))
        d.text((x, y + (0 if is_d else int(size * 0.18))), run, font=f, fill=fill)
        x += d.textlength(run, font=f)
STAMP = 'SYNTHETIC SAMPLE · नमूना · NOT AN OFFICIAL RECORD'
KEYS = ['village', 'tehsil', 'district', 'year', 'khewat', 'khatauni', 'khasra', 'area', 'unit', 'owner', 'share', 'landUse', 'remarks']


def page(rows, hand=None, size=(900, 760)):
    """rows: list of (label, value). hand: label whose value is drawn as an illegible scribble."""
    im = Image.new('RGB', size, (243, 238, 224)); d = ImageDraw.Draw(im)
    text(d, (24, 16), STAMP, 22, (170, 20, 20))
    text(d, (24, 56), 'जमाबंदी (नमूना) · Jamabandi (sample) · वर्ष 2024-25', 28, (20, 20, 20))
    y = 112
    for label, value in rows:
        d.line([(24, y - 6), (876, y - 6)], fill=(150, 140, 120), width=1)
        text(d, (30, y), label, 24, (40, 40, 40))
        if label == hand:
            x = 330
            for _ in range(9):
                pts = [(x + i * 6, y + 18 + random.randint(-10, 10)) for i in range(7)]
                d.line(pts, fill=(30, 30, 90), width=3); x += 48
        else:
            text(d, (330, y), value, 26, (10, 10, 10))
        y += 52
    return im


BASE = [('गाँव / Village', 'डेमो नगर'), ('तहसील / Tehsil', 'नमूना तहसील'), ('ज़िला / District', 'नमूना ज़िला'), ('वर्ष / Year', '2024-25'),
        ('खेवट / Khewat', '{khewat}'), ('खतौनी / Khatauni', '{khatauni}'), ('खसरा / Khasra', '{khasra}'), ('रकबा / Area', '{area} {unit}'),
        ('मालिक / Owner', '{owner}'), ('हिस्सा / Share', '{share}'), ('किस्म / Land use', 'चाही')]


def rows_for(v, drop=(), last=None):
    out = []
    order = [r for r in BASE if not (last and last in r[0])] + [r for r in BASE if last and last in r[0]]
    for label, tpl in order:
        if any(k in label for k in drop):
            continue
        out.append((label, tpl.format(**v)))
    return out


def truth_fields(v, overrides=None):
    vis = {'village': 'डेमो नगर', 'tehsil': 'नमूना तहसील', 'district': 'नमूना ज़िला', 'year': '2024-25', 'khewat': v['khewat'], 'khatauni': v['khatauni'],
           'khasra': v['khasra'], 'area': v['area'], 'unit': v['unit'], 'owner': v['owner'], 'share': v['share'], 'landUse': 'चाही'}
    f = {k: {'status': 'visible', 'value': vis[k]} for k in vis}
    f['remarks'] = {'status': 'absent'}
    for k, o in (overrides or {}).items():
        f[k] = o
    return f


def model(fields, kind='record_of_rights', readable=True, note='', facts=None):
    return {'kind': kind, 'language': 'Hindi (Devanagari)', 'summary': 'Synthetic sample Jamabandi page.', 'synthetic': True,
            'quality': {'readable': readable, 'note': note}, 'fields': {k: fields.get(k, {'value': None, 'confidence': 0}) for k in KEYS}, 'facts': facts or {}}


def exact(v, conf=0.95, **over):
    t = {k: x['value'] for k, x in truth_fields(v).items() if x.get('value')}
    out = {k: {'value': val, 'confidence': conf} for k, val in t.items()}
    out.update(over)
    return out


docs = []
def add(doc_id, img, split, quality, source, fields, response, owners=None, second=True, human='yes', land=True, kind='record_of_rights', notes='', handwritten=(), src=None):
    path = os.path.join(ROOT, 'documents', f'{doc_id}.jpg')
    img.convert('RGB').save(path, 'JPEG', quality=72)
    sha = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    docs.append({'doc_id': doc_id, 'source_document_id': src or doc_id.replace('-JB-', '-SRC-'), 'file': f'documents/{doc_id}.jpg', 'mime': 'image/jpeg', 'sha256': sha, 'split': split,
                 'permission': {'status': 'granted', 'record_ref': 'synthetic', 'ai_provider_allowed': True},
                 'capture': {'quality': quality, 'source': source, 'pages': 1},
                 'content': {'script': ['Devanagari', 'Latin'], 'language': 'hi', 'handwritten_fields': list(handwritten), 'record_year': '2024-25'},
                 'notes': f'Invented page; mock response is hand-written to exercise the scorer. {notes}'.strip()})
    ann = {'schema': 'gs-eval-annotation/1', 'doc_id': doc_id,
           'document': {'is_land_record': land, 'kind': kind, 'human_readable': human, 'notes': notes},
           'fields': fields, 'review': {'first': {'reviewer': 'S1', 'date': '2026-12-16'}}}
    if owners:
        ann['owners'] = owners
    if second:
        ann['review']['second'] = {'reviewer': 'S2', 'date': '2026-12-16', 'fields': ['khewat', 'khatauni', 'khasra'], 'agreed': True, 'disagreements': []}
    json.dump(ann, open(os.path.join(ROOT, 'annotations', f'{doc_id}.json'), 'w'), ensure_ascii=False, indent=2)
    json.dump(response, open(os.path.join(ROOT, 'mock-responses', f'{doc_id}.json'), 'w'), ensure_ascii=False, indent=2)


# 1. clear page, read exactly (Devanagari owner kept)
v1 = dict(khewat='K-014', khatauni='KH-022', khasra='45//12', area='16', unit='कनाल', owner='रमेश कुमार पुत्र हरि सिंह', share='1/1')
add('SY-JB-0001', page(rows_for(v1)), 'dev', ['clear'], 'phone_photo', truth_fields(v1), model(exact(v1)),
    owners=[{'name': 'रमेश कुमार पुत्र हरि सिंह', 'script': 'Devanagari', 'status': 'visible'}])

# 2. faint print: "112//5/2" read as "112/5/2" with full confidence (the failure seen live on 12 Dec 2026)
v2 = dict(khewat='K-031', khatauni='KH-040', khasra='112//5/2', area='8', unit='कनाल 4 मरला', owner='सीता देवी पत्नी राम लाल', share='1/2')
im2 = page(rows_for(v2)); im2 = Image.blend(im2, Image.new('RGB', im2.size, (243, 238, 224)), 0.62)
add('SY-JB-0002', im2, 'dev', ['faint_print'], 'scan', truth_fields(v2), model(exact(v2, khasra={'value': '112/5/2', 'confidence': 1.0})),
    owners=[{'name': 'सीता देवी पत्नी राम लाल', 'script': 'Devanagari', 'status': 'visible'}])

# 3. handwritten owner (illegible) and an ambiguous khatauni; the mock guesses a name and picks one khatauni reading
v3 = dict(khewat='K-052', khatauni='14?', khasra='77//3', area='5', unit='कनाल', owner='', share='1/1')
f3 = truth_fields(v3, {'owner': {'status': 'unreadable', 'handwritten': True, 'note': 'scribble'}, 'khatauni': {'status': 'ambiguous', 'candidates': ['140', '148'], 'note': 'last digit smudged'}})
add('SY-JB-0003', page(rows_for(v3), hand='मालिक / Owner'), 'heldout', ['handwriting'], 'phone_photo', f3,
    model(exact(v3, owner={'value': 'राम कुमार', 'confidence': 0.7}, khatauni={'value': '148', 'confidence': 0.95})), handwritten=['owner'])

# 4. blurred beyond reading: reviewers cannot read it; the mock says unreadable (the right behaviour)
v4 = dict(khewat='K-060', khatauni='KH-061', khasra='9//1', area='3', unit='कनाल', owner='हरि राम', share='1/1')
f4 = {k: {'status': 'unreadable'} for k in KEYS}; f4['remarks'] = {'status': 'absent'}
add('SY-JB-0004', page(rows_for(v4)).filter(ImageFilter.GaussianBlur(7)), 'dev', ['blur'], 'phone_photo', f4,
    model({}, readable=False, note='too blurred to read'), human='no', second=False)

# 5. glare and the khasra row cut off: khewat "77" misread as "71" at high confidence (no slash, so the bot shows no ⚠️), remark invented
v5 = dict(khewat='77', khatauni='KH-090', khasra='31//2', area='12', unit='कनाल', owner='मोहन सिंह', share='1/3')
im5 = page(rows_for(v5, last='Khasra'))
gl = Image.new('L', im5.size, 0); ImageDraw.Draw(gl).ellipse([480, 300, 860, 520], fill=200); gl = gl.filter(ImageFilter.GaussianBlur(40))
im5 = Image.composite(Image.new('RGB', im5.size, (255, 255, 255)), im5, gl).crop((0, 0, 900, 642))  # the photo cuts through the khasra row
f5 = truth_fields(v5, {'khasra': {'status': 'unreadable', 'note': 'label visible, number cut off at the bottom of the photo'}})
add('SY-JB-0005', im5, 'heldout', ['glare', 'cropped'], 'phone_photo', f5,
    model(exact(v5, khewat={'value': '71', 'confidence': 0.95}, khasra={'value': None, 'confidence': 0}, remarks={'value': 'रहन बैंक', 'confidence': 0.6})))

# 6. damaged paper; the provider times out
v6 = dict(khewat='K-101', khatauni='KH-102', khasra='19//4/1', area='2', unit='कनाल', owner='गीता रानी', share='1/1')
im6 = page(rows_for(v6)); d6 = ImageDraw.Draw(im6)
for _ in range(6):
    x, y = random.randint(100, 800), random.randint(150, 700); d6.ellipse([x, y, x + 90, y + 60], fill=(205, 190, 150))
add('SY-JB-0006', im6, 'dev', ['damaged'], 'phone_photo', truth_fields(v6), {'__error': 'timeout'}, human='partly')

# 7. clear, but only one reviewer so far: record numbers are not scored until a second review agrees
v7 = dict(khewat='K-200', khatauni='KH-201', khasra='5//7', area='10', unit='कनाल', owner='सुरेश कुमार', share='1/1')
add('SY-JB-0007', page(rows_for(v7)), 'dev', ['clear'], 'screenshot', truth_fields(v7), model(exact(v7)), second=False)

# 8. not a land record (a death certificate): correctly read as another kind of paper
im8 = Image.new('RGB', (900, 500), (243, 238, 224)); d8 = ImageDraw.Draw(im8)
text(d8, (24, 16), STAMP, 22, (170, 20, 20)); text(d8, (24, 70), 'मृत्यु प्रमाण पत्र (नमूना) · Death certificate (sample)', 28, (0, 0, 0))
text(d8, (24, 140), 'नाम: हरि राम    मृत्यु तिथि: 04-01-2025', 26, (0, 0, 0))
f8 = {k: {'status': 'absent'} for k in KEYS}
add('SY-JB-0008', im8, 'dev', ['clear'], 'phone_photo', f8, model({}, kind='death_certificate', facts={'deceased': 'हरि राम', 'date': '04-01-2025'}), land=False, kind='death_certificate', second=False)

# 9. a second photo of paper 1 (same source_document_id): tilted, with a shadow. It must share paper 1's split.
im9 = page(rows_for(v1)).rotate(3, expand=True, fillcolor=(90, 90, 90))
sh = Image.new('L', im9.size, 0); ImageDraw.Draw(sh).rectangle([0, 0, im9.size[0] // 3, im9.size[1]], fill=110); sh = sh.filter(ImageFilter.GaussianBlur(30))
im9 = Image.composite(Image.new('RGB', im9.size, (40, 40, 40)), im9, sh)
add('SY-JB-0009', im9, 'dev', ['skewed', 'shadow'], 'phone_photo', truth_fields(v1), model(exact(v1)),
    owners=[{'name': 'रमेश कुमार पुत्र हरि सिंह', 'script': 'Devanagari', 'status': 'visible'}], src='SY-SRC-0001', notes='Second photo of the same paper as SY-JB-0001.')

# Hand-written mock replies for the --second-read experiment (record numbers only, spelled out). 0002: the second reading keeps
# "//" where the first lost it (a disagreement). 0005: both readings say 71 for a printed 77 (agree, both wrong). 0001: agree, right.
def second(ids):
    return {k: ({'value': v, 'characters': list(v)} if v is not None else {'value': None, 'characters': None}) for k, v in ids.items()}
for doc_id, ids in {'SY-JB-0001': {'khewat': 'K-014', 'khatauni': 'KH-022', 'khasra': '45//12'}, 'SY-JB-0002': {'khewat': 'K-031', 'khatauni': 'KH-040', 'khasra': '112//5/2'},
                    'SY-JB-0005': {'khewat': '71', 'khatauni': 'KH-090', 'khasra': None}}.items():
    json.dump(second(ids), open(os.path.join(ROOT, 'mock-responses', f'{doc_id}.second.json'), 'w'), ensure_ascii=False, indent=2)

manifest = {'schema': 'gs-eval-manifest/1', 'dataset_id': 'synthetic-jamabandi-demo', 'synthetic': True, 'state': 'HR', 'document_type': 'jamabandi',
            'data_use': {'status': 'approved', 'approved_by': 'n/a (invented documents)', 'approved_on': '2026-12-16', 'ai_provider_processing_approved': True,
                         'approved_provider': 'mock', 'retention_until': '', 'notes': 'Synthetic fixture. Contains no real person, place or record.'},
            'documents': docs}
json.dump(manifest, open(os.path.join(ROOT, 'manifest.json'), 'w'), ensure_ascii=False, indent=2)
print(f'wrote {len(docs)} synthetic documents to {os.path.relpath(ROOT)}')
