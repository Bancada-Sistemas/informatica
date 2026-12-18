#!/usr/bin/env python3
"""Trava contra apagar por engano (criada na 48.4).

Compara o index.html de agora com o da última versão publicada (o que está no git, HEAD)
e FALHA se alguma função, constante do topo ou ação (ACT['...']) que existia sumiu
sem estar registrada em tests/removidos.txt (uma por linha, com o motivo depois de #).

Também falha se alguma função é chamada no código e não está definida em lugar nenhum
(o erro que passou na 48.2: tintaOrdemModelo e tintaAplicaOrdemModelo).

Uso: python3 tests/check_sumidos.py   (código 1 = bloqueado)
"""
import os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
IDX = os.path.join(ROOT, 'index.html')

def nomes(src):
    fn = set(re.findall(r'^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)', src, re.M))
    fn |= set(re.findall(r'^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=', src, re.M))
    act = set(re.findall(r"ACT\['([\w-]+)'\]\s*=", src))
    act |= set(re.findall(r"^\s+'([\w-]+)':\s*(?:async\s*)?\(?\s*(?:el|e|\))", src, re.M))
    return fn, act

def main():
    agora = open(IDX, encoding='utf-8').read()
    try:
        antes = subprocess.run(['git', '-C', ROOT, 'show', 'HEAD:index.html'], capture_output=True, text=True, check=True).stdout
    except Exception as e:
        print('AVISO: não consegui ler a versão publicada (git):', e); antes = ''
    perm = set()
    rp = os.path.join(HERE, 'removidos.txt')
    if os.path.exists(rp):
        for l in open(rp, encoding='utf-8'):
            l = l.split('#')[0].strip()
            if l: perm.add(l)
    f0, a0 = nomes(antes); f1, a1 = nomes(agora)
    sumiu_f = sorted(x for x in f0 - f1 if x not in perm)
    sumiu_a = sorted(x for x in a0 - a1 if x not in perm)
    # funções chamadas que não existem: nome que já foi função definida (agora ou na versão publicada) e é chamado, mas não está definido agora
    conhecidas = f0 | f1
    chamadas = set(re.findall(r'(?<![\w$.\'"])([A-Za-z_$][\w$]*)\s*\(', agora))
    defin = f1 | set(re.findall(r'(?:function\s+|[,{(]\s*|\b(?:const|let|var)\s+)([A-Za-z_$][\w$]*)\s*(?:=|\()', agora))
    faltam = sorted(x for x in chamadas if x in conhecidas and x not in f1 and x not in defin)
    ok = True
    if sumiu_f: ok = False; print('BLOQUEADO — funções/constantes que sumiram sem registro:', ', '.join(sumiu_f))
    if sumiu_a: ok = False; print('BLOQUEADO — ações (botões) que sumiram sem registro:', ', '.join(sumiu_a))
    if faltam: ok = False; print('BLOQUEADO — funções chamadas que não existem mais:', ', '.join(faltam))
    if ok: print(f'OK — nada sumiu por engano ({len(f1)} funções/constantes e {len(a1)} ações conferidas contra a versão publicada).')
    sys.exit(0 if ok else 1)

if __name__ == '__main__':
    main()
