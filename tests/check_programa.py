#!/usr/bin/env python3
"""Trava do Bancada Impressão: o arquivo publicado, o programa.json e a versão que o aplicativo espera têm de ser os mesmos.
Se não forem, a atualização automática dos computadores falha. Rodar antes de publicar."""
import json,hashlib,re,os,sys
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P=lambda *a:os.path.join(R,*a)
j=json.load(open(P('impressao','programa.json'))); b=open(P('impressao','BancadaImpressao.exe'),'rb').read()
v=re.search(r'^var versao = "(.*)"$',open(P('impressao','programa','main.go'),encoding='utf-8').read(),re.M).group(1)
a=re.search(r"PRG_NOVA = '([\d.]+)'",open(P('index.html'),encoding='utf-8').read()).group(1)
E=[m for m,ok in(('sha256',j['sha256']==hashlib.sha256(b).hexdigest()),('bytes',j['bytes']==len(b)),('versao do codigo',j['versao']==v),('versao no aplicativo',j['versao']==a)) if not ok]
print('ERRO: '+', '.join(E) if E else f'OK — Bancada Impressão {v}: arquivo, programa.json e aplicativo conferem.'); sys.exit(bool(E))
