import collections
import json
import re
import subprocess
import sys

REPO = sys.argv[1] if len(sys.argv) > 1 else '../MultiSlice'
BRANCH = sys.argv[2] if len(sys.argv) > 2 else 'dev'
OUTPUT = 'data/changelog.json'
log=subprocess.run(['git', '-C', REPO, 'log', '--no-merges', '--format=%ad|%s', '--date=short', BRANCH],capture_output=True,text=True).stdout.splitlines()
skip=re.compile(r'^(Update |Merge |Bump |Revert |wip|WIP|Initial commit|test$|Test$|fix$|update$|\.)|^Update$', re.I)
months=collections.OrderedDict()
for line in log:
    date,subj=line.split('|',1)
    subj=subj.strip()
    if skip.match(subj) or len(subj)<8: continue
    m=date[:7]
    months.setdefault(m,{'date':date,'items':[]})
    if subj not in months[m]['items']: months[m]['items'].append(subj)
names=['January','February','March','April','May','June','July','August','September','October','November','December']
out=[]
months=collections.OrderedDict(sorted(months.items(), reverse=True))
for m,data in months.items():
    y,mo=m.split('-')
    items=data['items']
    groups={'New':[],'Fixes':[],'Changes':[]}
    for s in items:
        k='New' if re.match(r'^(Add|Support|Introduce|Create|Implement|Allow|Show|Let)\b',s) else 'Fixes' if re.match(r'^(Fix|Stop|Prevent|Avoid|Correct|Keep|Handle)\b',s) else 'Changes'
        groups[k].append(s)
    body=[]
    for k,v in groups.items():
        if not v: continue
        body.append(f'## {k}')
        cap=40
        body += ['- '+x for x in v[:cap]]
        if len(v)>cap: body.append(f'- …and {len(v)-cap} more')
        body.append('')
    out.append({'version':f'{names[int(mo)-1]} {y}','tag':m,'date':data['date'],'notes':'\n'.join(body).strip(),'commits':len(items)})
json.dump({'generated':log[0].split('|')[0],'entries':out},open(OUTPUT, 'w'),ensure_ascii=False,indent=1)
print(f'{len(out)} months written to {OUTPUT}')
