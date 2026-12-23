"""Generate an offline experiment without touching Advisor or Proposal."""
import json, re, subprocess
from pathlib import Path
here = Path(__file__).resolve().parent
def load(name):
    return json.loads((here/'data'/f'{name}.json').read_text())
db, links = load('catalog'), load('pairs')
careers = {}
for line in (here/'careers.txt').read_text().splitlines():
    page, _, fields = line.partition(' ')
    careers[int(page)] = fields.split('|') if fields else []
nodes = {}
for name, college, page, _ in db['tracks']:
    if not page:
        continue
    text = db['refs']['252'][2][page-1][1]
    desc = re.split(r'교\s*육\s*목\s*표|비교\s*소개', re.split(r'졸업\s*후\s*진로',text)[1])[0]
    jobs = careers[page]
    for job in jobs:
        assert ''.join(job.split()) in ''.join(desc.split()), (page,job)
    rows = [c for c in db['courses'] if c[1] == name and c[3] == 252]
    regular = [c for c in rows if '교수진' not in c[2]]
    entries = {c[0]:c[4] for c in regular or rows}
    nodes[name] = dict(college=college, page=page, courses=list(entries),
                       coursePages=entries, faculty=not regular, jobs=jobs)
assert all(a in nodes and b in nodes and a != b for a in links for b in links[a])
data = json.dumps(dict(nodes=nodes,links=links), ensure_ascii=False).replace('<',r'\u003c')
positions = subprocess.check_output(['node',here/'layout.cjs'],input=data,text=True)
data = data[:-1] + ',"positions":' + positions.strip() + '}'
web = (here/'network.js').read_text()
html = (here/'template.html').read_text().replace('@@DATA@@',data).replace('@@JS@@',(here/'map.js').read_text().replace('/*NETWORK*/',web))
(here/'내다부기-전공지도.html').write_text(html)
