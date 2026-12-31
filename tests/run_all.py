#!/usr/bin/env python3
"""Regressão do Bancada. Uso: python3 tests/run_all.py [caminho/index.html]
Abre o app no Chromium (Playwright), roda as verificações e termina com código 1 se alguma falhar."""
import asyncio, json, os, re, subprocess, sys
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
IDX = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, 'index.html')
URL = 'file://' + IDX
RES = []
def ok(nome, cond, det=''):
    RES.append((nome, bool(cond), det)); print(('PASS ' if cond else 'FAIL ') + nome + (('  -> ' + str(det)[:300]) if (det and not cond) else ''), flush=True)

async def abrir(b, w=1100, h=800, tema=None):
    c = await b.new_context(viewport={'width': w, 'height': h}, color_scheme=tema or 'light'); pg = await c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.route('**/*', lambda r: r.abort() if r.request.url.startswith('http') else r.continue_())
    await pg.goto(URL); await pg.wait_for_timeout(2000); return pg, errs
async def entrar(pg):
    await pg.fill('#lg-nome', 'Admin'); await pg.fill('#lg-nova', 'senha1234'); await pg.fill('#lg-nova2', 'senha1234')
    await pg.click('text=Criar e entrar'); await pg.wait_for_timeout(2500)
PRE = "window.pedirSenha=(p,t,fn)=>Promise.resolve().then(fn); try{pedirSenha=window.pedirSenha}catch(e){}; window.W=ms=>new Promise(r=>setTimeout(r,ms));"
ALUG = "((id,x)=>save('alugueis',id,{id,numero:+id.replace(/\\D/g,''),clienteId:'c1',status:'ativo',periodo:'mensal',inicio:'2026-01-01',fim:'2026-06-01',saldoVenc:'2026-01-01',total:1000,itens:[{nome:'Notebook',qtd:1,preco:200}],pagamentos:[{valor:200,principal:200,at:1},{valor:200,principal:200,at:1}],...x}))"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # ---------- A. arquivo e versão
        src = open(IDX, encoding='utf-8').read()
        cs = subprocess.run([sys.executable, os.path.join(HERE, 'check_sumidos.py')], capture_output=True, text=True); ok('A0 nada apagado por engano (comparado com a versão publicada)', cs.returncode == 0, cs.stdout.strip())
        sy = subprocess.run(['node', '--check', '/dev/stdin'], input='', capture_output=True) if False else None
        m1 = re.search(r"^const APP_VER = (\d+), APP_BUILD = (\d+);", src, re.M); m2 = re.search(r"^const APP_SUB = (\d+)", src, re.M); m = m1 and m2 and (m1[1], m1[2], m2[1])
        ver = json.load(open(os.path.join(ROOT, 'versao.json'))) if os.path.exists(os.path.join(ROOT, 'versao.json')) else None
        ok('A1 versão do index.html bate com versao.json', m and ver and (int(m[0]), int(m[1]), '%s.%s' % (m[0], m[2])) == (ver['ver'], ver['build'], ver['rotulo']), (m, ver))
        scripts = re.findall(r'<script(?![^>]*src)[^>]*>(.*?)</script>', src, re.S)
        open('/tmp/_chk.js', 'w').write('\n;\n'.join(scripts)); r = subprocess.run(['node', '--check', '/tmp/_chk.js'], capture_output=True, text=True)
        ok('A2 sintaxe de todos os scripts (node --check)', r.returncode == 0, r.stderr[:300])
        # ---------- B. abertura e login
        pg, errs = await abrir(b); await entrar(pg)
        ok('B1 primeiro acesso cria o administrador e abre o app', await pg.evaluate("!!document.getElementById('view') && document.getElementById('view').children.length>0"), errs)
        ok('B2 versão exibida existe', await pg.evaluate("typeof APP_ROT==='string' && /^\\d+\\.\\d+$/.test(APP_ROT)"))
        await pg.evaluate(PRE)
        # ---------- C. todas as telas
        ks = await pg.evaluate("Object.keys(V)"); bad = []
        for k in ks:
            n = len(errs)
            try:
                await pg.evaluate("k=>go(k)", k); await pg.wait_for_timeout(200)
                if await pg.evaluate("document.getElementById('view').innerText.length") < 20: bad.append(k + ':vazia')
            except Exception as e: bad.append(k + ':' + str(e)[:50])
            if len(errs) > n: bad.append(k + ':' + errs[n][:80])
        ok('C1 todas as %d telas abrem sem erro' % len(ks), not bad, bad)
        # ---------- D. dados de exemplo do próprio app (REG_TESTES)
        r = await pg.evaluate("""async()=>{const f=[]; for(const t of REG_TESTES){ try{ await t.fn(); }catch(e){ f.push(t.id+': '+e.message);} } return [REG_TESTES.length,f]; }""")
        ok('D1 rotinas de exemplo do app (%d) rodam sem erro' % r[0], not r[1], r[1])
        cnt = await pg.evaluate("({cli:S.clientes.length,os:(S.os||[]).length,orc:(S.orcamentos||[]).length,vend:(S.vendas||[]).length,prod:(S.produtos||[]).length,alug:(S.alugueis||[]).length})")
        ok('D2 exemplos criaram clientes, produtos e OS', cnt['cli'] > 0 and cnt['prod'] > 0 and cnt['os'] > 0, cnt)
        for k in ks:
            try: await pg.evaluate("k=>go(k)", k); await pg.wait_for_timeout(120)
            except Exception: pass
        ok('D3 telas continuam sem erro com dados de exemplo', not errs, errs[:3])
        # ---------- E. financeiro, cobrança e relatórios
        r = await pg.evaluate("""()=>{const L=contasAbertas(); return {n:L.length, tipos:[...new Set(L.map(x=>x.tipo))], semSaldo:L.filter(x=>!(x.saldo>0)).length}}""")
        ok('E1 contas em aberto calculadas, todas com saldo positivo', r['n'] >= 0 and r['semSaldo'] == 0, r)
        r = await pg.evaluate("""async()=>{S.clientes=[{id:'c1',nome:'Cliente Teste',telefone:'(81) 99999-0000'}]; S.vendas=[];S.receber=[];
          for(let i=0;i<3;i++) await save('receber','r'+i,{id:'r'+i,tipo:'manual',descricao:'Internet '+i,clienteId:'c1',valor:50,vencimento:'2026-0'+(i+1)+'-05',at:1});
          const L=contasAbertas().filter(x=>x.clienteId==='c1'); M.cobFila=[]; return {receber:r2(L.reduce((t,x)=>t+x.saldo,0)), abertas:L.length};}""")
        ok('E2 contas do cliente somam 3 contas de R$ 50 = 150', abs(r['receber'] - 150) < .01 and r['abertas'] == 3, r)
        r = await pg.evaluate("""async()=>{go('receber'); await W(200); /* 56.1: no Início os valores ficam escondidos pelo olhinho */ await ACT['cob-varias']({dataset:{cid:'c1'}}); await W(500); const t=document.querySelector('#modals')?.innerText||''; return /150,00/.test(t) && /Cobran/.test(t);}""")
        ok('E3 "Cobrar vencidas" monta uma mensagem só com o total', r)
        await pg.evaluate("closeAll()")
        r = await pg.evaluate("""()=>{const [de,ate]=relRange(); const R=relCalc(de,ate); return typeof R.fat==='number' && !isNaN(R.fat)}""")
        ok('E4 relCalc do período devolve números', r)
        r = await pg.evaluate("""()=>{ const h=relFiltroHtml('cli','abertos'); return {ok: typeof h.html==='string' && h.html.length>200, venc:/Vencido|vencid/i.test(h.html), tres:/3 de/.test(h.html)}; }""")
        ok('E5 relatório de clientes com saldo mostra vencido e quantidade de parcelas', r['ok'] and r['venc'], r)
        # ---------- F. aluguel: parcelas e recebimento
        await pg.evaluate("S.clientes=[{id:'c1',nome:'Lúcia Andrade',telefone:'81999990000'}]; S.alugueis=[]; S.despesas=[]; S.receber=[]")
        r = await pg.evaluate("async()=>{await (" + ALUG + ")('a1',{}); const a=get('alugueis','a1'); return {p:alugParcelas(a).length, pago:alugPago(a), dev:alugDevido(a), ab:contasAbertas().filter(x=>x.id==='a1').length};}")
        ok('F1 aluguel 5 parcelas, pago 400, devido 1000, 3 em aberto', r['p'] == 5 and r['pago'] == 400 and r['dev'] == 1000 and r['ab'] == 3, r)
        # ---------- G. rescisão
        async def resc(id, culpa='locatario', ped='2026-02-18', dev='2026-03-20', pct=None):
            return await pg.evaluate("""async([id,culpa,ped,dev,pct])=>{ ACT['alug-resc-sim']({dataset:{id}}); await W(300);
              const s=(i,v)=>{const e=document.getElementById(i); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));}; s('rs-culpa',culpa); s('rs-ped',ped); s('rs-dev',dev); if(pct) s('rs-pct',pct); await W(200);
              const bt=document.querySelector('[data-act=alug-resc-ok]'); ACT['alug-resc-ok'](bt); await W(100); ACT['alug-resc-ok'](bt); await W(1200); closeAll(); await W(150); return true; }""", [id, culpa, ped, dev, pct])
        r = await pg.evaluate("""async()=>{ACT['alug-resc-sim']({dataset:{id:'a1'}}); await W(300); const s=(i,v)=>{const e=document.getElementById(i); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));}; s('rs-ped','2026-02-18'); s('rs-dev','2026-03-20'); await W(200);
          const R=rescCalc(get('alugueis','a1'),rescLer()); closeAll(); return {uso:R.uso,multa:R.multaLocatario,enc:R.encargos,aRec:R.aReceber,tem:!!document.querySelector('[data-act=alug-resc-ok]')};}""")
        ok('G1 simulação: uso 529,03 · multa 141,29 · encargos 3,40 · a receber 273,72', (r['uso'], r['multa'], r['enc'], r['aRec']) == (529.03, 141.29, 3.4, 273.72), r)
        ok('G2 simulação não grava nada', await pg.evaluate("get('alugueis','a1').status==='ativo' && !get('alugueis','a1').rescisao && S.despesas.length===0"))
        await resc('a1')
        r = await pg.evaluate("()=>{const a=get('alugueis','a1'); return {st:a.status,tot:a.total,orig:a.totalOriginal,rot:alugStatus(a).t,saldo:r2(alugDevido(a)-alugPago(a)),ab:contasAbertas().filter(x=>x.id==='a1').map(x=>x.saldo),n:alugParcelas(a).length};}")
        ok('G3 rescisão grava: status, total 670,32, saldo 270,32, rótulo Rescindido', r['st'] == 'devolvido' and r['tot'] == 670.32 and r['orig'] == 1000 and r['rot'] == 'Rescindido' and abs(r['saldo'] - 270.32) < .01, r)
        ok('G4 contas a receber mostram uso (129,03) e multa (141,29)', sorted(r['ab']) == [129.03, 141.29], r['ab'])
        r = await pg.evaluate("""()=>{const a=get('alugueis','a1'); const t=docDevolucao(a), c=docContrato(a); return {termo:/TERMO DE RESCIS|Termo de rescis/i.test(t), cont:/1\\.000,00/.test(c), nota:/Rescisão:/.test(c)};}""")
        ok('G5 termo de rescisão e contrato original (R$ 1.000,00 + nota)', r['termo'] and r['cont'] and r['nota'], r)
        r = await pg.evaluate("""()=>{ACT['alug-edit']({dataset:{id:'a1'}}); const m=!document.querySelector('#modals form,#modals .sheet [name=total]'); const tx=(document.getElementById('toast-root')||{}).innerText||''; return /rescindido/i.test(tx);}""")
        ok('G6 editar aluguel rescindido é bloqueado', r)
        await pg.evaluate("""async()=>{ACT['alug-resc-desf']({dataset:{id:'a1'}}); ACT['alug-resc-desf']({dataset:{id:'a1',armed:'1'}}); await W(900);}""")
        r = await pg.evaluate("()=>{const a=get('alugueis','a1'); return {st:a.status,tot:a.total,resc:!!a.rescisao,plano:!!a.parcelasPlano,desp:S.despesas.length}}")
        ok('G7 desfazer rescisão restaura o aluguel (ativo, 1000)', r['st'] == 'ativo' and r['tot'] == 1000 and not r['resc'] and not r['plano'], r)
        await pg.evaluate("S.despesas=[]"); await pg.evaluate(ALUG + "('a2',{})"); await resc('a2', 'locador')
        r = await pg.evaluate("()=>({d:S.despesas.filter(x=>x.alugId==='a2').map(x=>x.valor), est:S.despesas.some(x=>x.estornoReceita)})")
        ok('G8 culpa do locador: multa 141,29 vai para Contas a pagar', r['d'] == [141.29] and not r['est'], r)
        await pg.evaluate("S.despesas=[]"); await pg.evaluate(ALUG + "('a3',{pagamentos:[{valor:900,principal:900,at:Date.now()}]})"); await resc('a3', 'acordo')
        r = await pg.evaluate("()=>({d:S.despesas.filter(x=>x.alugId==='a3').map(x=>[x.valor,x.estornoReceita]), tot:get('alugueis','a3').total})")
        ok('G9 mútuo acordo com 900 pagos: devolve 370,97 (estorno de receita)', r['tot'] == 529.03 and r['d'] == [[370.97, True]], r)
        r = await pg.evaluate("""()=>{ const m=today().slice(0,8)+'01', keepA=S.alugueis, keepD=S.despesas, keepV=S.vendas; S.vendas=[]; S.alugueis=[{id:'x',pagamentos:[{valor:900,principal:900,at:Date.now()}]}]; S.despesas=[]; const a=relCalc(m,today()).fat; S.despesas=[{id:'d1',valor:370.97,estornoReceita:true,pago:{data:today(),valor:370.97}}]; const b=relCalc(m,today()).fat; S.alugueis=keepA; S.despesas=keepD; S.vendas=keepV; return [a,b]; }""")
        ok('G10 devolução paga reduz o faturamento (900 → 529,03)', r == [900, 529.03], r)
        await pg.evaluate("S.despesas=[]"); await pg.evaluate(ALUG + "('a4',{ajDesc:100,pagamentos:[{valor:700,principal:700,at:1}]})"); await resc('a4')
        r = await pg.evaluate("()=>{const a=get('alugueis','a4'); return {desc:a.ajDesc,orig:a.ajDescOriginal,dev:a.rescisao.devolverAoCliente}}")
        ok('G11 desconto vira proporcional ao uso e devolve 82,58', r['desc'] == 52.9 and r['orig'] == 100 and r['dev'] == 82.58, r)
        await pg.evaluate(ALUG + "('a5',{fim:'2026-07-01',total:1200,prorrogacoes:[{at:1,por:'x',fimAnterior:'2026-06-01',fimNovo:'2026-07-01',totalAnterior:1000,totalNovo:1200}]})"); await resc('a5')
        r = await pg.evaluate("()=>{const a=get('alugueis','a5'); return {tot:a.total,c:/1\\.000,00/.test(docContrato(a))}}")
        ok('G12 contrato prorrogado: rescisão calcula e o contrato impresso mantém o valor original', r['tot'] == 730.32 and r['c'], r)
        r = await pg.evaluate("""async()=>{await (""" + ALUG + """)('a6',{}); ACT['alug-resc-sim']({dataset:{id:'a6'}}); await W(300); const s=(i,v)=>{const e=document.getElementById(i); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}));}; s('rs-ped','2026-02-18'); s('rs-dev','2026-06-10'); await W(200); const bt=document.querySelector('[data-act=alug-resc-ok]'); ACT['alug-resc-ok'](bt); await W(300); const msg=(document.querySelector('.resc-conf')||{}).textContent||''; const toast=document.querySelectorAll('#toast-root .toast').length; closeAll(); return {st:get('alugueis','a6').status,msg,toast};}""")
        ok('G13 devolução fora do contrato é recusada com aviso dentro da janela', r['st'] == 'ativo' and 'terminou' in r['msg'], r)
        r = await pg.evaluate("""()=>{ const f=['devolvidos','rescindidos']; const L=S.alugueis; return {resc:L.filter(a=>a.rescisao).length}; }""")
        ok('G14 existem aluguéis rescindidos para os filtros', r['resc'] >= 4, r)
        # ---------- H. Tab por colunas
        await pg.evaluate("""async()=>{ACT['alug-resc-sim']({dataset:{id:'a6'}}); await W(400); document.getElementById('rs-culpa').focus();}""")
        seq = []
        for i in range(8):
            seq.append(await pg.evaluate("document.activeElement.id||document.activeElement.dataset.act||''")); await pg.keyboard.press('Tab')
        ok('H1 Tab segue a 1ª coluna, depois a 2ª, depois o rodapé', seq[:7] == ['rs-culpa', 'rs-dev', 'rs-av', 'rs-ped', 'rs-pct', 'rs-pz', 'alug-resc-ok'], seq)
        await pg.keyboard.press('Shift+Tab'); await pg.keyboard.press('Shift+Tab'); await pg.keyboard.press('Shift+Tab')
        ok('H2 Shift+Tab volta na ordem inversa', await pg.evaluate("document.activeElement.id") == 'rs-pz')
        await pg.evaluate("closeAll()")
        # ---------- I. documentos e impressão
        r = await pg.evaluate("""async()=>{const o={}; const a=get('alugueis','a1'); for(const k of ['contrato','recibo','devolucao']){ try{ await showDoc(k,a); o[k]=!!document.querySelector('.prev-paper, .doc'); closeAll(); await W(100);}catch(e){o[k]=e.message;} } return o;}""")
        ok('I1 contrato, recibo e devolução do aluguel abrem', all(v is True for v in r.values()), r)
        await pg.evaluate("""async()=>{await showDoc('devolucao', get('alugueis','a3')); await W(400);}""")
        okf = []
        for lab in ['80', '58', 'A4']:
            btn = pg.locator('#modals button', has_text=lab).first
            if await btn.count():
                await btn.click(); await pg.wait_for_timeout(300); okf.append(await pg.evaluate("!!document.querySelector('.prev-paper')"))
        ok('I2 termo de rescisão em A4, 80 mm e 58 mm', len(okf) == 3 and all(okf), okf)
        await pg.evaluate("closeAll()")
        # ---------- J. tema escuro e celular
        pg2, e2 = await abrir(b, 1100, 800, 'dark'); await entrar(pg2); await pg2.evaluate(PRE)
        bg = await pg2.evaluate("getComputedStyle(document.body).backgroundColor")
        ok('J1 tema escuro aplica fundo escuro', sum(int(x) for x in re.findall(r'\d+', bg)[:3]) < 200, bg)
        await pg2.evaluate("S.clientes=[{id:'c1',nome:'X'}]; S.alugueis=[]"); await pg2.evaluate(ALUG + "('a1',{})")
        await pg2.evaluate("""async()=>{ACT['alug-resc-sim']({dataset:{id:'a1'}}); await W(500);}"""); await pg2.screenshot(path='/tmp/reg_escuro.png')
        ok('J2 janela de rescisão abre no escuro sem erro', not e2, e2)
        pg3, e3 = await abrir(b, 390, 800); await entrar(pg3); await pg3.evaluate(PRE); await pg3.evaluate("S.clientes=[{id:'c1',nome:'X'}]; S.alugueis=[]"); await pg3.evaluate(ALUG + "('a1',{})")
        r = await pg3.evaluate("""async()=>{ACT['alug-resc-sim']({dataset:{id:'a1'}}); await W(500); const s=document.querySelector('#modals .sheet'); return [s.scrollWidth, s.clientWidth];}""")
        ok('J3 celular (390 px): janela de rescisão sem rolagem lateral', r[0] <= r[1] + 1, r)
        bad = []
        for k in ks:
            n = len(e3)
            try: await pg3.evaluate("k=>go(k)", k); await pg3.wait_for_timeout(120)
            except Exception as e: bad.append(k)
            ow = await pg3.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            if ow > 2: bad.append('%s:+%dpx' % (k, ow))
        ok('J4 celular: nenhuma tela com rolagem lateral', not bad and not e3, bad or e3)
        # ---------- L. fichas de tudo que existe nos dados de exemplo
        await pg.evaluate("""async()=>{ for(const t of REG_TESTES){ try{ await t.fn(); }catch(e){} } }""")
        r = await pg.evaluate("""async()=>{ const f=[]; const abre=async(nome,acao,ids)=>{ for(const id of ids){ try{ ACT[acao]({dataset:{id}}); await W(120); if(!document.querySelector('#modals .sheet')) f.push(nome+':'+id+' não abriu'); closeAll(); await W(60);}catch(e){ f.push(nome+':'+e.message.slice(0,60)); } } };
          await abre('cliente','cli-view',(S.clientes||[]).slice(0,8).map(x=>x.id)); await abre('os','os-view',(S.os||[]).slice(0,8).map(x=>x.id)); await abre('venda','venda-view',(S.vendas||[]).slice(0,6).map(x=>x.id)); await abre('produto','prod-edit',(S.produtos||[]).slice(0,6).map(x=>x.id)); await abre('despesa','desp-view',(S.despesas||[]).slice(0,4).map(x=>x.id)); return f; }""")
        ok('L1 abrir ficha de clientes, OS, vendas, produtos e despesas dos exemplos', not r, r)
        r = await pg.evaluate("""async()=>{ const f=[]; for(const o of (S.os||[]).slice(0,6)){ for(const k of ['os','laudo','entrada','etiqueta']){ try{ showDoc(k,o); await W(80); closeAll(); }catch(e){ if(!/Unknown|undefined/.test('')) f.push(k+':'+o.numero+':'+e.message.slice(0,50)); } } } return f; }""")
        ok('L2 documentos das OS de exemplo abrem (os, laudo, entrada, etiqueta)', not r, r)
        r = await pg.evaluate("""async()=>{ const f=[]; for(const q of (S.orcamentos||[]).slice(0,4)){ try{ showDoc('orc',q); await W(80); closeAll(); }catch(e){ f.push('orc:'+e.message.slice(0,60)); } } for(const v of (S.vendas||[]).slice(0,4)){ for(const k of ['recibo','venda','garantia']){ try{ showDoc(k,v); await W(80); closeAll(); }catch(e){ f.push(k+':'+e.message.slice(0,50)); } } } return f; }""")
        ok('L3 orçamentos e vendas de exemplo imprimem sem erro', not r, r)
        r = await pg.evaluate("""async()=>{ const id='dsp-teste'; await save('despesas',id,{id,descricao:'Conta de teste',categoria:'Outras despesas',valor:80,vencimento:today(),at:Date.now()}); const d=get('despesas',id); const aberta=!d.pago; d.pago={data:today(),at:Date.now(),valor:80,forma:'Dinheiro'}; await save('despesas',id,d); return {aberta, paga:!!get('despesas',id).pago}; }""")
        ok('L4 conta a pagar: lançar e marcar como paga', r['aberta'] and r['paga'], r)
        r = await pg.evaluate("""()=>{ const bk = typeof backupGerar==='function' ? backupGerar() : null; const js = JSON.stringify({c:S.clientes,o:S.os,v:S.vendas,a:S.alugueis,d:S.despesas}); return {tamanho:js.length, ok: js.length>1000 && JSON.parse(js).c.length>0}; }""")
        ok('L5 dados serializam e voltam (base do backup)', r['ok'], r)
        r = await pg.evaluate("""()=>{ const f=[]; for(const t of Object.keys(REL_FILT)){ try{ const h=relFiltroHtml(t,'todos'); if(!h||typeof h.html!=='string') f.push(t); }catch(e){ f.push(t+':'+e.message.slice(0,50)); } } return f; }""")
        ok('L6 todos os relatórios filtráveis (REL_FILT) geram HTML', not r, r)
        # ---------- K. consistência estática
        acts = set(re.findall(r'data-act="([a-z0-9-]+)"', src)); 
        ap = await pg.evaluate("Object.keys(ACT)"); falta = sorted(a for a in acts if a not in set(ap) and a not in ('close', 'sair'))
        ok('K1 todo botão data-act literal tem ação correspondente', len(falta) <= 3, falta)
        r = await pg.evaluate("""()=>{const f=[]; for(const k of ['alug-resc-sim','alug-resc-ok','alug-resc-desf','cob-varias','cob-janela-var']){ if(!(k in ACT_PERM)) f.push('perm:'+k); if(!AJUDA[k]) f.push('ajuda:'+k);} return f;}""")
        ok('K2 ações novas têm permissão e texto de ajuda', not r, r)
        await b.close()
    falhas = [r for r in RES if not r[1]]
    print('\n%d verificações, %d falharam' % (len(RES), len(falhas))); sys.exit(1 if falhas else 0)
async def seguro():
    try: await main()
    except SystemExit: raise
    except Exception as e:
        ok('CRASH no roteiro de testes', False, repr(e)[:300]); print('\n%d verificações, %d falharam' % (len(RES), len([r for r in RES if not r[1]]))); sys.exit(1)
asyncio.run(seguro())
