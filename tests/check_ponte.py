#!/usr/bin/env python3
"""Trava da ponte da IA: antes de entregar ou publicar, a versão tem que ser a MESMA na constante, na primeira anotação do cabeçalho
e no arquivo .txt entregue; se o conteúdo mudou em relação à cópia publicada, a versão tem que ter aumentado.
Uso: python3 tests/check_ponte.py [arquivo-entregue.txt]"""
import re,subprocess,sys,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); t=open(R+'/ponte-ia/worker.js',encoding='utf-8').read(); E=[]
c=re.search(r"PONTE_VERSAO = '([\d.]+)'",t)[1]; a=re.search(r'^// Versão ([\d.]+)',t,re.M)[1]
if a!=c: E.append(f'a primeira anotação do cabeçalho diz {a}, mas a ponte é {c}')
p=subprocess.run(['git','-C',R,'show','origin/main:ponte-ia/worker.js'],capture_output=True,text=True).stdout
if p:
    v=re.search(r"PONTE_VERSAO = '([\d.]+)'",p)[1]; cod=lambda x:re.sub(r'^//.*$','',x,flags=re.M).strip()
    if cod(p)!=cod(t) and v==c: E.append(f'o código mudou, mas a versão continua {c}')
for f in sys.argv[1:]:
    if open(f,encoding='utf-8').read()!=t: E.append(f'{f} é diferente da cópia do repositório')
    if c not in os.path.basename(f): E.append(f'o nome do arquivo não traz a versão {c}')
# 7.21: chama todas as rotas pelo caminho real (a 7.20 foi entregue com /banco/api quebrada porque so a funcao de dentro tinha sido testada)
r=subprocess.run(['node',R+'/tests/ponte_rotas.mjs'],capture_output=True,text=True,timeout=120)
if r.returncode: E.append('teste das rotas: '+(r.stdout or r.stderr)[:600])
print('BLOQUEADO — '+'; '.join(E) if E else f'OK — ponte {c}: cabeçalho, versão e arquivo entregue conferem.'); sys.exit(bool(E))
