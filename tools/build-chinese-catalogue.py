"""Reproducible Chinese asterism import. Never infer HIP identities from similar names."""
from pathlib import Path
import ast
import csv
import json
import re
import shutil

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'data-sources/chinese'
OUT = ROOT / 'dist/data'

def read_po(path):
    result, entry, field = {}, {}, None
    for line in path.read_text(encoding='utf-8').splitlines() + ['']:
        if not line.strip():
            if entry.get('msgid') and entry.get('msgstr'):
                result[entry['msgid']] = entry['msgstr']
            entry, field = {}, None
        elif line.startswith(('msgid ', 'msgstr ')):
            field, value = line.split(' ', 1)
            entry[field] = ast.literal_eval(value)
        elif line.startswith('"') and field:
            entry[field] += ast.literal_eval(line)
    return result

def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

def chinese_number(roman):
    vals = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100, 'D': 500, 'M': 1000}
    n = sum(-vals[c] if i+1 < len(roman) and vals[c] < vals[roman[i+1]] else vals[c] for i, c in enumerate(roman))
    digits = '零一二三四五六七八九'
    if n < 10:
        return digits[n]
    if n < 100:
        return (digits[n//10] if n >= 20 else '') + '十' + (digits[n%10] if n%10 else '')
    return str(n)

def main():
    OUT.mkdir(exist_ok=True)
    raw = json.loads((SRC / 'index.json').read_text(encoding='utf-8'))
    tr = read_po(SRC / 'zh_CN.po')
    matches = json.loads((SRC / 'engine-matches.json').read_text())['stars']
    revision = (SRC / 'revision.txt').read_text().strip()
    stars, groups = {}, []
    def star(key):
        if key not in stars:
            match = matches.get(key)
            stars[key] = {'id': key, 'names': [], 'englishNames': [], 'groups': [], 'nameGroups': [],
                          'matched': bool(match), 'modernNames': match['designations'] if match else [key],
                          'magnitude': match['magnitude'] if match else None}
        return stars[key]
    for g in raw['constellations']:
        members = list(dict.fromkeys(f'HIP {h}' for h in sum(g['lines'], [])))
        name = g['common_name']
        group = {'id': g['id'], 'name': name.get('native') or tr.get(name['english'], name['english']),
                 'englishName': name['english'], 'pronunciation': name.get('pronounce', ''),
                 'kind': 'unmapped' if not members else ('single' if len(members) == 1 else 'multiple'), 'members': members,
                 'lines': g['lines'], 'missingMembers': [k for k in members if k not in matches]}
        groups.append(group)
        # Preserve only original edges with both endpoints present. Do not bridge gaps.
        runtime = [[a, b] for line in g['lines'] for a, b in zip(line, line[1:])
                   if f'HIP {a}' in matches and f'HIP {b}' in matches]
        connected = {h for edge in runtime for h in edge}
        runtime += [[int(k[4:]), int(k[4:])] for k in members if k in matches and int(k[4:]) not in connected]
        group['runtimeLines'] = runtime
        for key in members:
            star(key)['groups'].append(g['id'])
    # Naming associations (including Added stars) are kept separate from drawn membership.
    prefixes = sorted(groups, key=lambda g: len(g['englishName']), reverse=True)
    clean = lambda s: re.sub(r'\s+', ' ', re.sub(r'\s*[（(].*?[）)]', '', s)).strip()
    # Resolve shortened English labels only when unique, or when direct HIP membership
    # disambiguates homonyms such as the two Pestle asterisms.
    short_groups = {}
    for g in groups:
        short_groups.setdefault(clean(g['englishName']), []).append(g)
    for key, names in raw['common_names'].items():
        s = star(key)
        for n in names:
            en = n.get('english', '')
            if not en:
                continue
            s['englishNames'].append(en)
            native = n.get('native') or tr.get(en)
            if native and native not in s['names']:
                s['names'].append(native)
            parts = re.fullmatch(r'(.*?)\s+(Added\s+)?([IVXLCDM]+)', en.strip())
            base_en = re.sub(r'\s+', ' ', parts[1]).strip() if parts else en.strip()
            candidates = short_groups.get(base_en, [])
            candidates = candidates if len(candidates) <= 1 else [g for g in candidates if g['id'] in s['groups']]
            base_native = tr.get(base_en) or (candidates[0]['name'] if len(candidates) == 1 else None)
            if not native and base_native:
                derived = clean(base_native) + (('增' if parts[2] else '') + chinese_number(parts[3]) if parts else '')
                if derived not in s['names']:
                    s['names'].append(derived)
                    s.setdefault('derivedNames', []).append({'name': derived, 'from': en, 'rule': '资料中文译名 + 原资料序号；Added 译为增'})
            for candidate in candidates:
                if candidate['id'] not in s['groups'] and candidate['id'] not in s['nameGroups']:
                    s['nameGroups'].append(candidate['id'])
            for g in prefixes:
                suffix = en.removeprefix(g['englishName'])
                numbered = re.fullmatch(r' (Added )?([IVXLCDM]+)', suffix) if suffix != en else None
                if en == g['englishName'] or numbered:
                    if not native:
                        base_name = re.sub(r'\s*[（(].*?[）)]', '', g['name'])
                        derived = base_name + (('增' if numbered[1] else '') + chinese_number(numbered[2]) if numbered else '')
                        if derived not in s['names']:
                            s['names'].append(derived)
                            s.setdefault('derivedNames', []).append({'name': derived, 'from': en, 'rule': '星官中文名 + 原资料罗马数字序号；Added 译为增'})
                    if g['id'] not in s['groups'] and g['id'] not in s['nameGroups']:
                        s['nameGroups'].append(g['id'])
                    break
    # Named additions such as "The Celestial Pivot Added I" inherit the named
    # primary star's group only when that base name identifies a unique source object.
    named = {}
    for s in stars.values():
        for en in s['englishNames']:
            named.setdefault(en.strip(), []).append(s)
    for s in stars.values():
        for en in s['englishNames']:
            added = re.fullmatch(r'(.*?)\s+Added\s+[IVXLCDM]+', en.strip())
            bases = named.get(added[1].strip(), []) if added else []
            if len(bases) == 1:
                for gid in bases[0]['groups']:
                    if gid not in s['groups'] and gid not in s['nameGroups']:
                        s['nameGroups'].append(gid)
    # Familiar spellings are search aliases, not replacements for the source names.
    star('HIP 67301')['aliases'] = ['摇光', '瑶光']
    for s in stars.values():
        derived = {n['name'] for n in s.get('derivedNames', [])}
        s['displayName'] = next((n for n in s['names'] if n not in derived), next(iter(s['names']), s['id']))
    source = {'name': 'Stellarium Chinese sky culture', 'revision': revision,
              'url': f'https://github.com/Stellarium/stellarium-skycultures/tree/{revision}/chinese',
              'license': 'Text and line: CC BY-SA (upstream does not specify a version)',
              'scope': '中国星官综合整理版本，包含后世增补；并非单一朝代复原，也不代表所有历史版本。',
              'modernNaming': 'HIP 是匹配主键；其他现代名称保留本地引擎星表原始标识。星官不与现代88星座一一对应。'}
    stats = {'asterisms': len(groups), 'singleStarAsterisms': sum(g['kind'] == 'single' for g in groups),
             'lineStars': len({k for g in groups for k in g['members']}), 'objects': len(stars),
             'matchedObjects': sum(s['matched'] for s in stars.values()),
             'completeAsterisms': sum(bool(g['members']) and not g['missingMembers'] for g in groups),
             'partialAsterisms': sum(bool(g['missingMembers']) for g in groups),
             'unmappedAsterisms': sum(not g['members'] for g in groups),
             'drawableAsterisms': sum(bool(g['runtimeLines']) for g in groups)}
    catalogue = {'schemaVersion': 1, 'source': source, 'stats': stats, 'asterisms': groups, 'objects': stars}
    write(OUT / 'chinese-asterisms.json', catalogue)
    (OUT / 'chinese-asterisms.js').write_text('/* Generated by tools/build-chinese-catalogue.py. See data/chinese-source. */\nwindow.ChineseSkyData=' + json.dumps(catalogue, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    write(OUT / 'chinese-match-report.json', {'stats': stats,
          'unmatchedObjects': [s for s in stars.values() if not s['matched']],
          'incompleteAsterisms': [g for g in groups if g['missingMembers'] or not g['members']]})
    with (OUT / 'chinese-star-mapping.csv').open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['现代目录标识', '中国星名', '英文星名', '现代名称', '图形成员所属星官ID', '命名关联星官ID', '本地匹配'])
        for s in stars.values():
            writer.writerow([s['id'], ' / '.join(s['names']), ' / '.join(s['englishNames']), ' / '.join(s['modernNames']), ' / '.join(s['groups']), ' / '.join(s['nameGroups']), s['matched']])
    with (OUT / 'chinese-asterism-list.csv').open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['星官ID', '中文名', '英文名', '拼音', '图形类型', '图形成员数', '现代目录成员', '本地缺项', '资料版本'])
        for g in groups:
            writer.writerow([g['id'], g['name'], g['englishName'], g['pronunciation'], g['kind'], len(g['members']) if g['members'] else '原资料未提供', ' / '.join(g['members']), ' / '.join(g['missingMembers']), revision])
    # The original data is retained in full above. Runtime culture has no forced highlight,
    # images or untranslated engine labels. Missing endpoints never create new edges.
    culture = {'id': 'guantian', 'region': 'China', 'fallback_to_international_names': False,
               'common_names': {s['id']: [{'native': s['displayName'], 'english': s['displayName']}] for s in stars.values()},
               'constellations': [{'id': g['id'], 'lines': g['runtimeLines'], 'common_name': {'native': g['name'], 'english': g['englishName']}}
                                  for g in groups if g['runtimeLines']]}
    write(ROOT / 'dist/vendor/stellarium/skydata/skycultures/guantian/index.json', culture)
    (ROOT / 'dist/vendor/stellarium/skydata/skycultures/guantian/description.md').write_text(
        (SRC / 'description.md').read_text(encoding='utf-8').replace('\n## Extras\n', '\n### Extras\n') +
        '\n\n### Local adaptation / 观天知时\n\n'
        '本运行图层由观天知时从固定来源版本转换：移除默认高亮与未使用的图片，'
        '保留已匹配恒星的原始边；缺失成员不跨接，单星使用圆环。'
        '完整原始数据与中文译表位于 dist/data/chinese-source，配对报告位于 dist/data。'
        '文字与连线继续依上述原许可提供；本段记录转换修改，不替换上游署名。\n', encoding='utf-8', newline='\n')
    attribution = OUT / 'chinese-source'
    attribution.mkdir(exist_ok=True)
    for name in ['index.json', 'description.md', 'zh_CN.po', 'revision.txt']:
        shutil.copyfile(SRC / name, attribution / name)
    print(json.dumps(stats))

if __name__ == '__main__':
    main()
