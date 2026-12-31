import json,sys,re,hashlib,collections
sys.path.insert(0,'tools'); sys.path.insert(0,'review')
from fem import fem
from edits_safety import E
from femskip import SKIP, GSKIP
from edits_global import W, AN_AFTER, P as GP
L=json.load(open('live.json'))
WRX=re.compile(r'(?<![\u0621-\u064A])('+'|'.join(map(re.escape,sorted(W,key=len,reverse=True)))+r')(?![\u0621-\u064A])')
ANRX=re.compile(r'(?<![\u0621-\u064A])('+'|'.join(AN_AFTER)+r') ان(?![\u0621-\u064A])')
END=re.compile(r'[.؟!:،)»"”…\-–*🏆🏅]\s*$|\}\}$')
def endp(t):
    ls=t.split('\n');o=[]
    for k,l in enumerate(ls):
        s=l.rstrip()
        if 0<k<len(ls)-2 and len(s)>25 and not END.search(s) and not re.match(r'^\s*([0-9٠-٩]+[.)-]|[•●▪◦\-*–])',s) and not s.startswith(('معك أحمد','شكرًا لتواصلك','تشرفنا','فريق بولت')):
            s+='.'
        o.append(s)
    return '\n'.join(o)
def ed(rid,t):
    t=WRX.sub(lambda m:W[m.group(1)],t)
    t=ANRX.sub(lambda m:m.group(1)+' أن',t)
    t=re.sub(r'([\u0621-\u064A])اً(?![\u0621-\u064A])',r'\1ًا',t)
    for i,o,n in GP:
        if i in ('*',rid): t=t.replace(o,n)
    t=endp(t)
    for i,o,n in E:
        if i in ('*',rid): t=t.replace(o,n)
    t=re.sub(r'(?<!\.)\.\.(?!\.)','.',t)
    return t
log=collections.Counter(); femdiff=collections.OrderedDict()
for c in L['cases']:
  for r in c['replies']:
    rd=r['ready']; m0,f0=rd['m'],rd['f']
    m1=ed(r['id'],m0)
    same=m0.split('\n')[1:]==f0.split('\n')[1:] or r['id'] in ('s3-02-captain','s5-03-rider','draft-s9-04-rider-r','p521-rider','s9-02-captain','s8-04-captain')
    if same:
        base=f0.split('\n')[:1]+m1.split('\n')[1:]
    else:
        base=ed(r['id'],f0).split('\n')
    f1='\n'.join(base[:1]+[fem(x,skip=GSKIP|SKIP.get(r['id'],set())) for x in base[1:]])
    for a,b in zip(base[1:],f1.split('\n')[1:]):
        if a!=b: femdiff.setdefault((a,b),[]).append(r['id'])
    if m1!=m0: log['m']+=1
    if f1!=f0: log['f']+=1
    rd['m'],rd['f']=m1,f1
OUT=set("draft-s4-01-captain-r s11-12-captain draft-s7-02-captain-r s6-07-captain s9-06-rider s9-05-rider-accused s11-10-captain s11-17-captain p65-captain p605-captain p670-captain p709-captain p604-captain p679-captain p671-captain p608-captain p680-captain p606-captain p708-captain p717-captain".split())
ENE=[('s11-10-captain','We wish you a good day.\n',''),
 ('draft-s9-04-rider-r',"We received a report concerning the driver’s belongings. Please share your account of what happened and any relevant details.","Your account has been temporarily suspended, and we are contacting you about a trip on {{تاريخ الرحلة}} to verify a report we received. The report states that you took, or tried to take, belongings that belong to the captain, and we need you to explain what happened from your side. Please note that we cannot share the full details of the reporting party, to protect privacy and everyone's safety.")]
for c in L['cases']:
  for r in c['replies']:
    rd=r['ready']
    if r['id'] in ('s3-03-captain-1','s3-03-captain-2'):
      for k in ('m','f'): rd[k]=re.sub(r'الرسالة (الأولى|الثانية) \([^)]*\):\n','',rd[k])
      r['fields']=[x for x in r['fields'] if x!='مدة الحظر']
    if r['id']=='s3-03-captain-2':
      r['direction']='outbound'
      for k in ('m','f'): rd[k]=rd[k].replace('شكرًا لتواصلك معنا.\n','')
      for k in ('en','en_f'): rd[k]=rd[k].replace('Thank you for contacting us.\n','')
    if r['id']=='s4-05-captain':
      for k in ('m','f'):
        rd[k]=rd[k].replace('للسلامة.\nشكرًا لإبلاغنا بهذا الأمر. نرجو','للسلامة.\nشكرًا لتواصلك معنا.\nنقدّر إبلاغك لنا بهذا الأمر، ونرجو')
for c in L['cases']:
  for r in c['replies']:
    rd=r['ready']
    for i,o,n in ENE:
      if i==r['id']: rd['en']=rd['en'].replace(o,n); rd['en_f']=rd['en_f'].replace(o,n)
    if r['id'] in OUT:
      for k in ('m','f'): rd[k]=rd[k].replace('شكرًا لتواصلك معنا.\n','')
      for k in ('en','en_f'): rd[k]=re.sub(r'Thank you for (contacting|reaching out to) us\.\n','',rd[k])
      r['direction']='outbound'; log['out']+=1
json.dump(L,open('patched4.json','w'),ensure_ascii=False)
print(log,len(femdiff))
with open('review/femdiff.txt','w') as fo:
  for (a,b),ids in femdiff.items():
    wa=a.split();wb=b.split()
    ch=[f'{x}→{y}' for x,y in zip(wa,wb) if x!=y]
    fo.write(f"{ids[0]}({len(ids)}) | {' '.join(ch)} || {a[:160]}\n")
