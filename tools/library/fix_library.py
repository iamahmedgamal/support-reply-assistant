"""Builds a proposed library from library:v1. Never writes to Cloudflare.
usage: python3 -I fix_library.py library.json additions.json out.json report.md"""
import json,re,sys,copy,collections
src,addf,outf,repf=sys.argv[1:5]
L=json.load(open(src)); P=copy.deepcopy(L); log=collections.defaultdict(list)

# ---------- English: team voice ----------
EN_MAP=[(r'\(insert date\)','{{تاريخ الرحلة}}'),(r'the \{\{اسم الغرض\}\}','your item'),(r'\{\{اسم الغرض\}\}','your item'),(r"\bI\s+am\b","we are"),(r"\bI'm\b","we're"),(r"\bI\s+was\b","we were"),(r"\bI\s+were\b","we were"),
 (r"\bI've\b","we've"),(r"\bI'll\b","we'll"),(r"\bI'd\b","we'd"),(r"\bI\b","we"),(r"\bmyself\b","ourselves"),
 (r"\bmine\b","ours"),(r"\bmy\b","our"),(r"\bme\b","us"),
 (r"\bwe\s+has\b","we have"),(r"\bwe\s+is\b","we are")]
def team_en(t):
  parts=re.split(r'(“[^”]*”|"[^"\n]*")',t)  # leave quoted customer wording alone
  for i in range(0,len(parts),2):
    s=parts[i]
    for a,b in EN_MAP: s=re.sub(a,b,s)
    s=re.sub(r'(^|[.!?]\s+|\n\s*)(we|our|us)\b',lambda m:m.group(1)+m.group(2).capitalize(),s)
    parts[i]=s
  return ''.join(parts)

# ---------- Arabic: team voice + spelling ----------
AR_MAP=[('يمكنني','يمكننا'),('أتفهم','نتفهم'),('وأتفهم','ونتفهم'),('سأقوم','سنقوم'),('وسأقوم','وسنقوم'),('إليّ','إلينا'),
 ('تساعدني','تساعدنا'),('سيساعدني','سيساعدنا'),('لديّ','لدينا'),('أولويتي','أولويتنا'),('أتطلع','نتطلع'),('وأتطلع','ونتطلع'),
 ('واتخذت','واتخذنا'),('مراجعتي','مراجعتنا'),('تواصلك معي','تواصلك معنا'),('بلغتنا','بلغنا'),('أتعامل','نتعامل'),('أحرص','نحرص'),('وأحرص','ونحرص'),('أقدّر','نقدّر'),('وأقدّر','ونقدّر'),('أوضح','نوضح'),('وأوضح','ونوضح'),
 ('أطمئنك','نطمئنك'),('أوصي','نوصي'),('أوصيك','نوصيك'),('وأسعى','ونسعى'),('أسعى','نسعى'),('أعلمك','نعلمك'),('أذكّرك','نذكّرك'),('أذكرك','نذكرك'),
 ('أولويتي،','أولويتنا،'),('أولوياتي','أولوياتنا'),('أولوياتي،','أولوياتنا،'),('أقوم','نقوم'),('أضفت','أضفنا'),('وأعمل','ونعمل'),('أحتفظ','نحتفظ'),
 ('أسمع','نسمع'),('أردت','أردنا'),('لأحاول','لنحاول'),('وسأكون','وسنكون'),('سأكون','سنكون'),('أتوقع','نتوقع'),('أعدك','نعدك'),('سأستمر','سنستمر'),
 ('أرسلتها','أرسلناها'),('أحيلك','نحيلك'),('أصدرت','أصدرنا'),('وأدخلتها','وأدخلناها'),('وأعدت','وأعدنا'),('وسأتحقق','وسنتحقق'),('سأتخذ','سنتخذ'),
 ('أحصل','نحصل'),('أسجل','نسجل'),('أبلغتني','أبلغتنا'),('اهتمامي','اهتمامنا'),('وتقديري','وتقديرنا'),('تقديري','تقديرنا'),('إفادتي','إفادتنا'),
 ('وإفادتي','وإفادتنا'),('زودني','زودنا'),('وردتني','وردتنا'),('تهمني','تهمنا'),('تمكنني','تمكننا'),('تمكني','تمكننا'),('يهمّني','يهمّنا'),('خدماتي','خدماتنا'),
 ('مسؤوليتي','مسؤوليتنا'),('مايرضيني','ما يرضينا'),('لأنني','لأننا'),('تعطيني','تعطينا'),('تسعدني','تسعدنا'),('تزودني','تزودنا'),('ترضيني','ترضينا'),
 ('معالجتي','معالجتنا'),('يمسني','يمسنا'),('عمليتي','عمليتنا'),('تفيدني','تفيدنا'),('يسرني','يسرنا'),('مركباتي','مركباتنا'),('بي،','بنا،'),('ثقتك بي','ثقتك بنا'),
 ('أختيار','اختيار'),('فريقي','فريقنا'),('بحقي','بحقنا'),('منّي','منّا'),('عنّي','عنّا'),('أتلقَّ','نتلقَّ')]
SPELL=[(r'(?<!\S)او(?!\S)','أو'),(r'(?<!\S)الى(?!\S)','إلى'),(r'(?<!\S)اذا(?!\S)','إذا'),(r'(?<!\S)اي(?!\S)','أي'),
 (r'بناءا','بناءً'),(r'(?<![\u0600-\u06FF])لان(?![\u0600-\u06FF])','لأن'),(r'نهائيا(?![\u0600-\u06FF])','نهائيًا'),(r'الشكاوي(?![\u0600-\u06FF])','الشكاوى'),(r'(?<![\u0600-\u06FF])شكاوي(?![\u0600-\u06FF])','شكاوى'),
 (r'(?<![\u0600-\u06FF])احدى(?![\u0600-\u06FF])','إحدى'),(r'(?<![\u0600-\u06FF])واخذ(?![\u0600-\u06FF])','وأخذ'),(r'(?<![\u0600-\u06FF])ان(?= (تم|كان|كانت|لم|وجد|وجدت)(?![\u0600-\u06FF]))','إن'),
 (r'(?<![\u0600-\u06FF])(ان)(ه|ك|ها|كم|نا)(?![\u0600-\u06FF])',r'أن\2'),(r'بتاريخ \{\{التاريخ\}\}','بتاريخ {{تاريخ الرحلة}}'),(r'\{\{المدة\}\}','{{مدة الحظر}}'),
 (r'لـ ?الغرض المفقود','{{الغرض المفقود}}'),(r'عثر على الغرض المفقود','عثر على {{الغرض المفقود}}'),(r'(?<![\u0600-\u06FF])و (?=[\u0600-\u06FF])','و'),(r'(?<!\S)اخذ(?!\S)','أخذ'),(r' +([،.؟!:])',r'\1'),(r'[ \t]+\n','\n'),(r'  +',' ')]
def ar_fix(t):
  for a,b in AR_MAP: t=re.sub(r'(?<![\u0600-\u06FF])'+a+r'(?![\u0600-\u06FF])',b,t)
  for a,b in SPELL: t=re.sub(a,b,t)
  return t
SIGN=re.compile(r'^فريق بولت(?: للسلامة)?\.?$')
def drop_double_sign(t):
  ls=t.rstrip().split('\n')
  if len(ls)>=4 and ls[-2].startswith('تشرفنا بخدمت') and SIGN.match(ls[-1].strip()) and SIGN.match(ls[-3].strip()):
    ls=ls[:-2]
    ls[-1]=ls[-1].rstrip('.')
  return '\n'.join(ls)
def drop_double_sign_en(t):
  ls=t.rstrip().split('\n')
  sig=lambda s: re.match(r'^(Bolt( Safety| Support)?( Team)?|The Bolt (Safety )?Team)\.?$',s.strip())
  if len(ls)>=4 and sig(ls[-1]) and re.match(r'^(Best regards|Regards|Kind regards),?$',ls[-2].strip()) and sig(ls[-3]):
    ls=ls[:-2]
  return '\n'.join(ls)

def greet_fix(r):
  if r['kind']!='captain': return
  for k,new in (('m','حياك الله شريكنا'),('f','حياك الله شريكتنا')):
    t=r['ready'].get(k,'')
    if t.startswith('حياك الله عزيز'):
      r['ready'][k]=re.sub(r'^حياك الله عزيز(?:ي|تي)(?:\s*/\s*عزيزتي)?',new,t); log['greeting'].append(r['id'])

def title_fix(s):
  s2=re.sub(r'^\s*\d+\s*[-–.]\s*','',s); s2=re.sub(r'\s+([.،])\s*$','',s2).strip(' .')
  return s2
for sec in P['sections']:
  n=title_fix(sec['name'])
  if n!=sec['name']: log['section_name'].append(f"{sec['name']} → {n}"); sec['name']=n

for c in P['cases']:
  nt=title_fix(c['title'])
  if nt!=c['title']: log['title'].append(f"{c['id']}: {c['title']} → {nt}"); c['title']=nt
  for r in c['replies']:
    rd=r['ready']
    for k in ('m','f'):
      if rd.get(k):
        t0=rd[k]; t=drop_double_sign(ar_fix(t0))
        if t!=t0:
          rd[k]=t
          if k=='m': log['arabic'].append(r['id'])
    for k in ('en','en_f'):
      if rd.get(k):
        t0=rd[k]; t=drop_double_sign_en(team_en(t0))
        if t!=t0:
          rd[k]=t
          if k=='en': log['english_voice'].append(r['id'])
    greet_fix(r)

# ---------- content fixes + additions (hand-written, from the Word file) ----------
A=json.load(open(addf))
idx={r['id']:(c,r) for c in P['cases'] for r in c['replies']}
for rid,patch in A.get('replace',{}).items():
  c,r=idx[rid]; r['ready'].update(patch['ready']); r['review']=True
  if 'en' in patch['ready'] and 'en_f' not in patch['ready']: r['ready']['en_f']=patch['ready']['en']
  r['edited']={'at':A['at'],'by':'owner','note':'PROPOSED: '+patch['why']}; log['content'].append(f"{rid}: {patch['why']}")
for ar in A.get('add_reply',[]):
  c=next(x for x in P['cases'] if x['id']==ar['case']); r=ar['reply']
  if not r['ready'].get('en_f'): r['ready']['en_f']=r['ready']['en']
  c['replies'].append(r); log['added'].append(f"{c['id']} + {r['id']}: {r['title']}")
for nc in A.get('add',[]):
  P['cases'].append(nc); log['added'].append(f"{nc['id']}: {nc['title']}")
P['counts']={'hubs':len(P['hubs']),'sections':len(P['sections']),'cases':len(P['cases']),'replies':sum(len(c['replies']) for c in P['cases'])}
P['generated_at']=A['at']
json.dump(P,open(outf,'w'),ensure_ascii=False)
with open(repf,'w') as f:
  f.write('# Proposed library changes\n\n')
  for k,v in log.items():
    v=sorted(set(v)); f.write(f'## {k} ({len(v)})\n\n'+''.join(f'- {x}\n' for x in v)+'\n')
print({k:len(set(v)) for k,v in log.items()}, P['counts'])

# ---------- frame: one opening and one closing for every reply (Jimmy's rules, 2026-12-30) ----------
AR_TOP=re.compile(r'^(معك أحمد.*|معك فريق السلامة.*|نتواصل معك من (قسم|فريق) السلامة( في بولت)?\.?|سعداء بتواصلك.*|شكرًا لتواصلك معنا\.?|نشكرك لتواصلك مع فريق السلامة\.?)$')
AR_END=re.compile(r'^(تشرفنا بخدمتكِ?[،.]?|فريق بولت( للسلامة)?\.?|مع (خالص )?التحية،?|مع التحية\.?)$')
EN_TOP=re.compile(r'^(This is Ahmed from.*|This is the Bolt Safety Team\.?|We are contacting you from the Bolt Safety [Tt]eam[.!]?|Thank you for contacting us\.?|We are happy to hear from you.*)$')
EN_END=re.compile(r'^(Best regards,?|Kind regards,?|Regards,?|It was a pleasure serving you,?|We are happy to have served you,?|(The )?Bolt( Safety| Support)?( Team)?\.?)$')
def body_of(lines,top,end,greet):
  ls=[l.strip() for l in lines]
  while ls and not ls[0]: ls.pop(0)
  if ls and greet(ls[0]): ls.pop(0)
  for _ in range(4):
    while ls and not ls[0]: ls.pop(0)
    if ls and top.match(ls[0]): ls.pop(0)
  while ls and (not ls[-1] or end.match(ls[-1])): ls.pop()
  if ls and ls[-1].endswith(('،',',')): ls[-1]=ls[-1][:-1].rstrip()+'.'
  if ls and not re.search(r'[.!?؟:)\]}”"]$',ls[-1]): ls[-1]+='.'
  return ls
def frame(c,r):
  if r['kind'] not in('rider','captain'): return
  rd=r['ready']; m=rd.get('m','')
  if not m.strip(): return
  safety=('للسلامة' in '\n'.join(m.split('\n')[:3])) or c.get('hub')=='hub-safety'
  inbound=('شكرًا لتواصلك معنا' in m) if r.get('direction') not in('inbound','outbound') else r['direction']=='inbound'
  team_ar='فريق بولت للسلامة' if safety else 'فريق بولت'
  for k,fem in (('m',False),('f',True)):
    t=rd.get(k)
    if not t: continue
    g=('حياك الله شريكتنا' if fem else 'حياك الله شريكنا') if r['kind']=='captain' else ('حياك الله عزيزتي' if fem else 'حياك الله عزيزي')
    b=body_of(t.split('\n'),AR_TOP,AR_END,lambda s:s.startswith(('حياك الله','مرحب','أهلا','اهلا')))
    out=[g+' {{اسم العميل}}،','معك أحمد من '+team_ar+'.']+(['شكرًا لتواصلك معنا.'] if inbound else [])+b+['تشرفنا بخدمتك،',team_ar]
    rd[k]='\n'.join(out)
  for k in ('en','en_f'):
    t=rd.get(k)
    if not t: continue
    b=body_of(t.split('\n'),EN_TOP,EN_END,lambda s:s.startswith(('Dear','Hello','Hi ')))
    while b and not b[-1]: b.pop()
    out=['Dear {{اسم العميل}},','This is Ahmed from the Bolt '+('Safety team.' if safety else 'team.')]+(['Thank you for contacting us.'] if inbound else [])+['']+b+['','Best regards,','Bolt Safety Team' if safety else 'Bolt Support Team']
    rd[k]=re.sub(r'\n{3,}','\n\n','\n'.join(out))
before={r['id']:(r['ready'].get('m'),r['ready'].get('en')) for c in P['cases'] for r in c['replies']}
for c in P['cases']:
  for r in c['replies']:
    if r['id'] not in A.get('replace',{}) and not r['id'].startswith(('s3-05-captain-final','s5-07-captain-unconscious')): frame(c,r)
fr=[r['id'] for c in P['cases'] for r in c['replies'] if (r['ready'].get('m'),r['ready'].get('en'))!=before[r['id']]]
log['frame']=fr
json.dump(P,open(outf,'w'),ensure_ascii=False)
with open(repf,'a') as f: f.write(f'## frame ({len(fr)})\n\n'+''.join(f'- {x}\n' for x in fr)+'\n')
print('frame',len(fr))

# ---------- placeholders: English uses the same field names as the Arabic ----------
SYN=[('التاريخ','تاريخ الرحلة'),('المدة','مدة الحظر'),('الوقت','وقت الرحلة')]
n=0
for c in P['cases']:
  for r in c['replies']:
    rd=r['ready'];a=set(re.findall(r'\{\{([^}]*)\}\}',rd.get('m','')))
    for k in ('en','en_f'):
      t=rd.get(k) or ''
      for x,y in SYN:
        for old,new in ((x,y),(y,x)):
          if '{{'+old+'}}' in t and old not in a and new in a: t=t.replace('{{'+old+'}}','{{'+new+'}}')
      if t!=(rd.get(k) or ''): rd[k]=t; n+=1
json.dump(P,open(outf,'w'),ensure_ascii=False)
print('placeholder renames',n)
