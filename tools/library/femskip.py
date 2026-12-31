# words never feminized (3rd-person / nouns / adjectives in these texts)
GSKIP={'تحمل','تتخذ','تتجاوز','تبلغ','وتبلغ','تسمح','تتأخر','تحدث','تحدث).','تحدث.','تواجهك','توجه','أبلغنا_x'}
_S={
 'draft-s3-08-rider-r':'تكون','s8-01-rider':'تكن','s9-01-captain':'تكن','s8-06-rider':'تكن تكون','s9-07-captain':'تكن',
 's8-07-rider':'تكون','s9-08-captain':'تكون','s8-02-rider':'تكن','apol-customer-normal-2-1':'تكن','apol-customer-normal-2-2':'تكن',
 'apol-customer-normal-2-3':'تكون','s5-07-captain-unconscious':'أبلغنا','s11-13-captain':'أبلغنا',
 'p302-rider-s3':'أكد','p302-rider-s4':'أكد','p302-rider-s5':'أكد','p81-rider':'تتبع','p338-rider':'تكن','p296-rider':'كن',
 'p312-rider':'تكون','p86-rider':'ترسل','p332-rider':'ترسل','p330-rider':'ترسل','p331-rider':'ترسل','p479-captain':'تكون',
 'p745-captain':'وتكون','p657-captain':'وتكون تكون','p728-captain':'تابع','p729-captain':'تابع','p378-captain':'تكون',
 'p214-captain':'تكون','p301-rider-s6':'توضح','s5-03-rider':'توضح',
}
SKIP={k:set(v.split()) for k,v in _S.items()}
