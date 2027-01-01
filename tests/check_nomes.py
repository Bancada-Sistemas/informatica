#!/usr/bin/env python3
"""Trava de nomes repetidos (01/01/2027): duas funcoes com o mesmo nome no index.html = a ultima apaga a primeira sem avisar.
Aconteceu na 57.0: fxAbrir do extrato do cartao tomou o lugar da fxAbrir dos filtros, e o botao Filtrar parou em todas as listas."""
import re, sys, os, collections
P = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'index.html')
C = collections.defaultdict(list)
for i, l in enumerate(open(P, encoding='utf-8'), 1):
    m = re.match(r'(?:async )?function\s*\*?\s*(\w+)\s*\(', l) or re.match(r'(?:const|let|var) (\w+)\s*=', l)
    if m: C[m[1]].append(i)
D = {k: v for k, v in C.items() if len(v) > 1}
if D:
    print('FALHOU: nomes repetidos (o segundo apaga o primeiro):', '; '.join(f'{k} nas linhas {v}' for k, v in D.items())); sys.exit(1)
print(f'OK: nenhum nome repetido ({len(C)} conferidos).')
