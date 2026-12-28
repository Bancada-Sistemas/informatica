#!/usr/bin/env python3
"""Ícone e informações do programa do Windows (recurso .syso que o Go junta no .exe).
  monta.py desenha   -> refaz icone.bin a partir dos .svg (precisa de rsvg-convert e Pillow)
  monta.py syso 1.4  -> grava ../recurso_windows_amd64.syso com o ícone e a versão
  monta.py acha EXE  -> mostra em JSON a posição de cada ícone no .exe (o Bancada troca as cores ali)
Todo desenho tem tamanho fixo: assim a cor muda sem mudar o resto do arquivo."""
import struct,zlib,sys,json,os,subprocess,io
A=os.path.dirname(os.path.abspath(__file__)); NS=[16,20,24,32,40,48,64,256]; PNG=20000
tam=lambda n:PNG if n==256 else 40+n*n*4+((n+31)//32*4)*n
def dib(im,n):
    px=im.convert('RGBA').load(); L=((n+31)//32*4); o=bytearray(struct.pack('<IiiHHIIiiII',40,n,n*2,1,32,0,n*n*4+L*n,0,0,0,0)); m=bytearray()
    for y in range(n-1,-1,-1):
        l=bytearray(L)
        for x in range(n):
            r,g,b,a=px[x,y]; o+=bytes((b,g,r,a))
            if a<128: l[x>>3]|=128>>(x&7)
        m+=l
    return bytes(o+m)
def enche(p):  # completa o PNG até o tamanho fixo com um bloco que os programas ignoram
    f=PNG-len(p)-12; assert f>=0,len(p); c=b'baNc'+b'\0'*f; return p[:-12]+struct.pack('>I',f)+c+struct.pack('>I',zlib.crc32(c))+p[-12:]
def desenha():
    from PIL import Image
    o=b''
    for n in NS:
        p=subprocess.run(['rsvg-convert','-w',str(n),'-h',str(n),os.path.join(A,'pequeno.svg' if n<40 else 'grande.svg')],capture_output=True,check=True).stdout; im=Image.open(io.BytesIO(p))
        if n==256: b=io.BytesIO(); im.save(b,'PNG'); o+=enche(b.getvalue())
        else: o+=dib(im,n)
    open(os.path.join(A,'icone.bin'),'wb').write(o)
def partes():
    b=open(os.path.join(A,'icone.bin'),'rb').read(); i=0; L=[]
    for n in NS: L.append(b[i:i+tam(n)]); i+=tam(n)
    assert i==len(b); return L
def versao(v):
    n=[int(x) for x in v.split('.')]+[0]*4; n=n[:4]; u=lambda s:s.encode('utf-16-le')
    def bl(k,val,filhos=b'',tipo=1,nval=None):
        h=u(k)+b'\0\0'; h+=b'\0'*((-(6+len(h)))%4); c=h+val; c+=b'\0'*((-(6+len(c)))%4) if filhos else b''; c+=filhos; return struct.pack('<HHH',6+len(c),nval if nval is not None else len(val),tipo)+c
    def junta(L):
        o=b''
        for x in L: o+=b'\0'*((-len(o))%4)+x
        return o
    fx=struct.pack('<13I',0xFEEF04BD,0x10000,n[0]<<16|n[1],n[2]<<16|n[3],n[0]<<16|n[1],n[2]<<16|n[3],0x3f,0,0x40004,1,0,0,0)
    S=[bl(k,u(t)+b'\0\0',nval=len(t)+1) for k,t in(('CompanyName','Bancada'),('FileDescription','Bancada Impressão'),('FileVersion',v),('InternalName','BancadaImpressao'),('OriginalFilename','BancadaImpressao.exe'),('ProductName','Bancada Impressão'),('ProductVersion',v))]
    st=bl('StringFileInfo',b'',bl('041604B0',b'',junta(S))); vf=bl('VarFileInfo',b'',bl('Translation',struct.pack('<HH',0x416,1200),tipo=0))
    return bl('VS_VERSION_INFO',fx,junta([st,vf]),tipo=0)
def syso(v):
    P=partes(); grp=struct.pack('<HHH',0,1,len(NS))+b''.join(struct.pack('<BBBBHHIH',n&255,n&255,0,0,1,32,len(p),i+1) for i,(n,p) in enumerate(zip(NS,P)))
    R={3:{i+1:p for i,p in enumerate(P)},14:{1:grp},16:{1:versao(v)}}; dirs=bytearray(); ent=[]; tot=16+8*len(R)+sum(16+8*len(x)+24*len(x) for x in R.values()); n=sum(len(x) for x in R.values()); dados=tot+16*n
    D=lambda q:struct.pack('<IIHHHH',0,0,0,0,0,q); n1=b''; n2=b''; n3=b''; e4=b''; blob=b''; rel=[]
    o2=16+8*len(R); o3=o2+sum(16+8*len(x) for x in R.values()); o4=o3+24*n; i=0; n1=D(len(R))
    for t,x in R.items():
        n1+=struct.pack('<II',t,0x80000000|(o2+len(n2))); n2+=D(len(x))
        for k,b in x.items():
            n2+=struct.pack('<II',k,0x80000000|(o3+24*i)); n3+=D(1)+struct.pack('<II',0x416,o4+16*i); blob+=b'\0'*((-len(blob))%8); rel.append(o4+16*i); e4+=struct.pack('<IIII',o4+16*n+len(blob),len(b),0,0); blob+=b; i+=1
    s=n1+n2+n3+e4+blob; s+=b'\0'*((-len(s))%4); r=b''.join(struct.pack('<IIH',a,0,3) for a in rel)
    h=struct.pack('<HHIIIHH',0x8664,1,0,60+len(s)+len(r),1,0,0)+struct.pack('<8sIIIIIIHHI',b'.rsrc',0,0,len(s),60,60+len(s),0,len(rel),0,0x40000040)
    open(os.path.join(A,'..','recurso_windows_amd64.syso'),'wb').write(h+s+r+struct.pack('<8sIhHBB',b'.rsrc',0,1,0,3,0)+struct.pack('<I',4))
def acha(exe):
    b=open(exe,'rb').read(); L=[]
    for n,p in zip(NS,partes()): assert b.count(p)==1,n; L.append({'n':n,'pos':b.index(p),'tam':len(p)})
    print(json.dumps(L,separators=(',',':')))
{'desenha':lambda:desenha(),'syso':lambda:syso(sys.argv[2]),'acha':lambda:acha(sys.argv[2])}[sys.argv[1]]()
