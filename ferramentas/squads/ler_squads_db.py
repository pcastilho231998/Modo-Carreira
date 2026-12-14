import struct,sys
d=open('/tmp/sq/squads.bin','rb').read()
O=0x49a
nt=struct.unpack_from('<I',d,O+16)[0]
tabs=[]
p=O+24
for i in range(nt):
  nm,off=struct.unpack_from('<4sI',d,p); p+=8; tabs.append((nm.decode('latin1'),off))
base=p+4
def header(off):
  q=base+off
  h=d[q:q+40]
  return q,h
if __name__=='__main__':
  for nm,off in tabs[:6]:
    q,h=header(off)
    print(nm, h.hex(' '))
def table(nm):
  off=dict(tabs)[nm]; q=base+off
  unk,rs,nbits,csl=struct.unpack_from('<IIII',d,q)
  nrec,nval=struct.unpack_from('<HH',d,q+16)
  nf=d[q+24]
  fields=[]
  for i in range(nf):
    t,bo,fn,dep=struct.unpack_from('<II4sI',d,q+36+16*i)
    fields.append((t,bo,fn.decode('latin1'),dep))
  rstart=q+36+16*nf
  return dict(rs=rs,nbits=nbits,csl=csl,nrec=nrec,nval=nval,fields=fields,rstart=rstart)
def rows(nm):
  t=table(nm); out=[]
  for r in range(t['nval']):
    b=d[t['rstart']+r*t['rs']:t['rstart']+(r+1)*t['rs']]
    iv=int.from_bytes(b,'little'); row={}
    for ty,bo,fn,dep in t['fields']:
      if ty==0:
        s=b[bo//8:(bo+dep)//8].split(b'\0')[0]; row[fn]=s.decode('utf8','replace')
      else:
        row[fn]=(iv>>bo)&((1<<dep)-1)
    out.append(row)
  return out
