// Ponte única da Bancada Sistemas (IA, senha mestre e agenda Google das empresas).
// Versão 7.24 (31/12/2026): RELATÓRIO PARA O SUPORTE também com o e-mail da própria conta do Drive (o dono do arquivo já o lê: nada é compartilhado, e o acesso de outra conta é retirado).
// Versão 7.23 (31/12/2026): RELATÓRIO PARA O SUPORTE (rota /relatorio). Guarda no Google Drive da empresa um arquivo pequeno de texto com os defeitos anotados pelo aplicativo
// e compartilha SÓ ESSE ARQUIVO, para leitura, com um e-mail escolhido pelo administrador. O arquivo fica fora da pasta das cópias: quem recebe não vê cópia nem dados da empresa.
// Trocar o e-mail tira o acesso do anterior.
// Versão 7.22 (29/12/2026): PROTEÇÃO DAS CHAVES. (1) Guardar, trocar ou apagar a chave de um banco ou do Mercado Pago exige a senha mestre, conferida AQUI na ponte
// (todos da loja usam o mesmo login da empresa, então o login sozinho não diz quem é a pessoa); 5 senhas erradas bloqueiam por 30 minutos. (2) A chave da maquininha
// (conta “mppoint”) só serve para a consulta: a ponte recusa gerar cobrança, cancelar ou qualquer outra ação com ela. (3) A senha mestre da área do desenvolvedor também bloqueia depois de 5 erros.
// Versão 7.21 (29/12/2026): CORREÇÃO. As chaves de banco e do Mercado Pago (/banco/api) não eram guardadas nem consultadas: a ponte parava antes de responder, porque a conferência
// do nome do sistema só existia na parte da agenda. Agora vale para a ponte toda. E, se qualquer parte falhar, a ponte responde com o motivo em vez de ficar muda.
// Versão 7.20 (29/12/2026): consulta do Mercado Pago (ação “point” em /banco/api), SÓ DE LEITURA: conta, maquininhas (terminais) e modo de cada uma, e as vendas aprovadas
// dos últimos 7 dias (valor, parcelas, quanto o cliente pagou e quanto entrou). Não cobra, não estorna e não muda nada; dados do cliente não são devolvidos.
// Versão 7.19 (29/12/2026): ordem dos modelos. Se um modelo demorar demais, ou depois de dois sobrecarregados, a ponte passa logo para os modelos leves (“lite”).
// Antes tentava todos os normais primeiro e o prazo acabava sem tentar nenhum leve.
// Versão 7.18 (28/12/2026): cota da IA e opção paga. Modelo sem cota não é mais tentado à toa; quando nada responde, a ponte diz o que aconteceu com cada
// modelo; chave paga separada (segredo KEY_<CODIGO>_PAGA), usada só quando a pessoa confirma e até o limite do mês; rota /ia/uso mostra o uso do dia e do mês.
// Versão 7.17 (28/12/2026): imprimir de fora da loja (rotas /imp/…). O celular manda o documento já embaralhado, a ponte guarda por até 1 hora no KV AGENDA
// e o programa “Bancada Impressão” do computador da loja busca e imprime. A ponte não consegue ler o documento: a chave é só do computador e dos aparelhos da empresa.
// Versão 7.16 (15/12/2026): quando o Google fica em silêncio, a troca de modelo é rápida — pedido sem foto espera no máximo 15 s por modelo
// (com foto, 35 s; antes eram 40 s em qualquer caso) e o modelo que funcionou fica guardado por 6 horas (antes, 1 hora).
// Versão 7.15 (13/12/2026): a rota /backup devolve o endereço da pasta da cópia no Google Drive e o da cópia de hoje (pasta e arquivo),
// para o aplicativo mostrar os links “Abrir a pasta” e “Abrir a cópia de hoje”. Só ver/abrir: nada é restaurado.
// Versão 7.14 (12/12/2026): confere se a página achada é MESMO do produto (o título precisa trazer o modelo, ex.: SD-638D); página de outro produto
// (ex.: endereço do Mercado Livre inventado que cai num anúncio de lavadora) é recusada — sem link, sem fotos e sem preço dela.
// Também: além das páginas achadas, faz uma BUSCA DE IMAGENS pelo nome/modelo (Bing Imagens; DuckDuckGo se o Bing falhar)
// quando as páginas não deram fotos. Só aceita imagem cujo título/endereço traz o modelo do produto (ex.: SD-638D), para não trazer foto de outro produto.
// Versão 7.13 (12/12/2026): fotos do produto pela página achada — pula a página inicial do site (que só tem a logomarca) e, no Mercado Livre,
// pega TODAS as fotos da galeria do anúncio (não só a principal); em outros sites também pega as fotos ampliadas (data-zoom / data-old-hires).
// Versão 7.12: junta a 7.11 com as mudanças feitas só na cópia 7.8 (resposta “parcpronto” da devolução pela parceira e pergunta do motivo quando o cliente não aprova).
// Versão 7.11: cópia de segurança diária no Google Drive (rota /backup), pedido do acesso ao Drive na ligação do Google, e mensagem que explica a recusa do Drive ao criar a pasta.
// Atende todos os sistemas e todas as empresas: cada empresa tem a sua chave
// guardada como segredo KEY_<CODIGO> (ex.: KEY_RKINFORMATICA).
// A senha mestre do desenvolvedor fica no segredo MESTRE (vale para todas as empresas).
// Agenda Google: segredos GOOGLE_ID e GOOGLE_SECRET (cliente OAuth do Google Cloud da Bancada)
// e o armazenamento KV ligado com o nome AGENDA (guarda, embaralhada, a autorização de cada empresa).
// Documentos por link (27/10/2026): o mesmo KV AGENDA guarda os PDFs enviados pelo WhatsApp por 90 dias,
// com código aleatório no link (só quem recebe o link abre).
// Boleto bancário (30/10/2026, v6): as chaves de cada banco/serviço ficam guardadas embaralhadas no KV AGENDA
// (segredo BANCO_SEGREDO; se não existir, usa MESTRE). Só usuários logados da empresa usam; o aplicativo nunca recebe as chaves de volta.
// Prontos para usar: Asaas e Mercado Pago (só a chave). Bancos que exigem certificado digital (BB, Itaú, Bradesco, Santander,
// Caixa, Inter, Sicoob, Sicredi, Efí) ficam cadastrados e são ativados quando o certificado for instalado nesta ponte.
// Modelo da IA (03/11/2026, v7): usa a variável MODELO (se não existir, "gemini-flash-latest", que o Google aponta
// sempre para o Flash mais novo). Se o Google responder que o modelo não existe mais ou não está liberado para a chave,
// a ponte pergunta ao Google quais modelos a chave da empresa pode usar, escolhe o Flash mais novo, guarda a escolha
// por 7 dias no KV AGENDA (depois tenta de novo o da variável) e responde normalmente. Ninguém precisa mexer em nada.
// v7.1 (03/11/2026): se o modelo estiver sobrecarregado no Google (erro 503) ou o limite grátis dele acabar (erro 429),
// a ponte tenta na hora outro modelo Flash da mesma chave (cada modelo tem o seu limite) e usa esse por 1 hora.
// v7.2 (03/11/2026): se o limite grátis diário de leituras do Firebase da empresa acabar (erro 429), a ponte não
// bloqueia mais quem já entrou antes: confere a assinatura do login (chaves públicas do Google) e se esse usuário já
// foi aprovado pelo Firebase nos últimos 30 dias (anotado no KV AGENDA). Assim o link do PDF e a agenda continuam funcionando.
const ORIGENS = ['https://bancada-sistemas.github.io'];
const PONTE_VERSAO = '7.24';
const sistemaOk = s => /^[a-z0-9-]{2,30}$/.test(s || '');
/* 7.18 (28/12/2026): COTA DA IA E OPÇÃO PAGA. (1) Modelo sem cota fica anotado até a hora em que o Google renova (meia-noite do Pacífico) e não é
   mais tentado à toa; (2) quando nada responde, a ponte devolve o que aconteceu com CADA modelo (sem cota, demorou, ocupado), não só o erro do primeiro;
   (3) pesquisa no Google (google_search) na chave grátis só tenta os modelos que têm isso de graça (2.5); sem eles, responde na hora;
   (4) chave paga separada, no segredo KEY_<CODIGO>_PAGA: só é usada quando o aplicativo pede (a pessoa confirmou), com o login conferido e até o limite do mês;
   (5) /ia/uso mostra os pedidos do dia, os modelos sem cota e o gasto do mês na chave paga. */
/* 7.17: assinatura que identifica cada computador que imprime (não precisa gravar nada por computador) */
let IMP_CHAVE = null;
/* v7.9 (27/11/2026): NAVEGADOR DA EQUIPE. Um usuário logado no aplicativo pode marcar o navegador dele como “da equipe”
   (/eq/codigo → abre /eq/m/<código> nesse navegador; a ponte grava um cookie assinado só desta ponte, por 1 ano).
   Quando um link de resposta (/r/…) é aberto nesse navegador, a página avisa “Você é da equipe — está respondendo em nome do cliente?”
   e a resposta vai com o nome de quem respondeu (porEquipe / navEquipe). A chave da assinatura fica guardada no KV AGENDA (eqkey). */
/* v7.8 (20/11/2026): pesquisa em segundo plano. O aplicativo manda ?job=<código> (resumo do pedido). Mesmo que o celular feche o
   aplicativo no meio da pesquisa, a ponte termina a pergunta à IA e guarda a resposta por 1 hora no KV AGENDA ('job:EMPRESA:código').
   Ao refazer a mesma pesquisa, o aplicativo pergunta antes em /job/ver e usa a resposta guardada, sem gastar a IA de novo.
   Só guarda resposta que deu certo; não guarda nada além do que a própria IA respondeu. */
/* v7.4 (06/11/2026): três níveis de pesquisa pedidos pelo aplicativo (bancadaNivel): 1 = o Gemini pensa pouco (rápido), 2 = pensa mais,
   3 = pensa o máximo (e o aplicativo também pede a pesquisa no Google). Se o modelo não aceitar o ajuste de “pensar”, repete sem ele. */
/* v7.3 (06/11/2026): a ponte responde sempre em até ~85 s. A Cloudflare corta respostas que passam de 100 s sem a
   autorização do navegador, e o aplicativo achava que estava sem internet. Cada chamada ao Gemini tem prazo de 40 s. */
const IA_PRAZO_TOTAL = 85000, IA_PRAZO_CHAMADA = 40000;
let ENV_ATUAL = null;
/* confere a assinatura do login do Firebase (sem gastar leitura do banco da empresa) */
let JWK_CACHE = null;
const b64uDec = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)), c => c.charCodeAt(0));
async function tokenValido(idToken, pid) {
  try {
    const [h, p, sig] = idToken.split('.'); const H = JSON.parse(new TextDecoder().decode(b64uDec(h))), P = JSON.parse(new TextDecoder().decode(b64uDec(p)));
    const agora = Date.now() / 1000; if (P.aud !== pid || P.iss !== 'https://securetoken.google.com/' + pid || !P.sub || !(P.exp > agora) || !(P.iat < agora + 300)) return null;
    if (!JWK_CACHE || Date.now() - JWK_CACHE.t > 3600e3) { const r = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'); JWK_CACHE = { t: Date.now(), k: (await r.json()).keys || [] }; }
    const jwk = JWK_CACHE.k.find(k => k.kid === H.kid); if (!jwk || H.alg !== 'RS256') return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64uDec(sig), new TextEncoder().encode(h + '.' + p))) ? P.sub : null;
  } catch { return null; }
}
const MODELO_PADRAO = 'gemini-flash-latest';
const MODELO_RESERVA = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash'];
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/models';
const MODELO_OCUPADO = (st, t) => st === 503 || st === 429 || st === 500 || /UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded/i.test(st >= 400 ? t : '');
const MODELO_SUMIU = (st, t) => st === 404 || (st === 400 && /not.found|no longer available|is not supported|unknown model|invalid model/i.test(t));
/* modelos Flash que a chave da empresa pode usar, do mais novo para o mais antigo (primeiro os normais, depois os "lite") */
async function modelosDaChave(chave) {
  try {
    const r = await fetch(GEMINI + '?pageSize=1000', { headers: { 'x-goog-api-key': chave } }); if (!r.ok) return [];
    const L = ((await r.json()).models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => String(m.name || '').replace(/^models\//, ''));
    const ver = n => parseFloat((n.match(/^gemini-(\d+(?:\.\d+)?)/) || [])[1] || '0');
    const ord = a => a.sort((x, y) => ver(y) - ver(x));
    return [...ord(L.filter(n => /^gemini-\d+(\.\d+)?-flash$/.test(n))), ...ord(L.filter(n => /^gemini-\d+(\.\d+)?-flash-lite$/.test(n)))];
  } catch { return []; }
}
/* ---- 7.18: cota por modelo ---- */
const COTA_MEM = new Map(), MODELOS_MEM = new Map();
/* a cota do dia do Google renova à meia-noite do horário do Pacífico */
function cotaRenova() { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date()).map(x => [x.type, +x.value])); return Date.now() + (86400 - (p.hour * 3600 + p.minute * 60 + p.second)) * 1000; }
const diaGoogle = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const mesBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 7);
async function lerKV(env, k, pad) { try { return env.AGENDA ? JSON.parse((await env.AGENDA.get(k)) || 'null') || pad : pad; } catch { return pad; } }
async function cotaLer(env, ek) { const v = await lerKV(env, 'cota:' + ek, {}), m = COTA_MEM.get(ek) || {}, o = {}; for (const [k, x] of [...Object.entries(v), ...Object.entries(m)]) if (x && x.ate > Date.now()) o[k] = x; return o; }
async function cotaAnotar(env, ek, nomes, por, ate) {
  const m = COTA_MEM.get(ek) || {}; nomes.forEach(n => { m[n] = { por, ate }; }); COTA_MEM.set(ek, m);
  if ((por === 'dia' || por === 'sem') && env.AGENDA) { try { const v = await lerKV(env, 'cota:' + ek, {}); for (const k in v) if (!(v[k].ate > Date.now())) delete v[k]; nomes.forEach(n => { v[n] = { por, ate }; }); await env.AGENDA.put('cota:' + ek, JSON.stringify(v), { expirationTtl: 2 * 86400 }); } catch { } }
}
/* o que o erro 429 do Google quer dizer: dia (acabou a cota do dia), sem (modelo sem cota grátis), min (limite por minuto) */
function cotaTipo(t) { t = String(t || ''); if (/limit:\s*0\b/i.test(t) || /"quotaValue":\s*"0"/i.test(t)) return 'sem'; if (/PerDay/i.test(t)) return 'dia'; if (/PerMinute|per.minute|retryDelay|retry in/i.test(t)) return 'min'; return 'conta'; }
const espera429 = t => { const m = /retry in\s*([\d.]+)s/i.exec(t) || /"retryDelay":\s*"(\d+)s"/i.exec(t); return Math.min(120, Math.max(5, m ? Math.ceil(+m[1]) + 1 : 60)); };
/* preço por 1 milhão de tokens em dólar (tabela do Google consultada em 28/12/2026; os Flash 3.6 e 3.8 dobram em 01/01/2027). Modelo fora da tabela usa o preço mais alto, para nunca mostrar menos do que foi gasto */
function precoIA(m) { const novo = Date.now() >= Date.UTC(2027, 0, 1); if (/3\.5-flash-lite/.test(m)) return [0.30, 2.50]; if (/3\.1-flash-lite/.test(m)) return [0.25, 1.50]; if (/2\.5-flash-lite/.test(m)) return [0.10, 0.40]; return novo ? [1.50, 7.50] : [0.75, 3.75]; }
function custoIA(m, t) { try { const u = JSON.parse(t).usageMetadata || {}, [e, s] = precoIA(m); return ((u.promptTokenCount || 0) * e + ((u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0)) * s) / 1e6; } catch { return 0; } }
async function modelosLista(chave, ek) { const c = MODELOS_MEM.get(ek); if (c && Date.now() - c.t < 3600e3) return c.v; const v = await modelosDaChave(chave); if (v.length) MODELOS_MEM.set(ek, { t: Date.now(), v }); return v.length ? v : MODELO_RESERVA; }
async function usoAnotar(env, empresa, modelo) { if (!env.AGENDA) return; try { const k = 'iauso:' + empresa + ':' + diaGoogle(), v = await lerKV(env, k, { n: 0, por: {} }); v.n++; v.por[modelo] = (v.por[modelo] || 0) + 1; await env.AGENDA.put(k, JSON.stringify(v), { expirationTtl: 3 * 86400 }); } catch { } }
async function pagoAnotar(env, empresa, usd) { if (!env.AGENDA) return; try { const k = 'iapago:' + empresa + ':' + mesBR(), v = await lerKV(env, k, { n: 0, usd: 0 }); v.n++; v.usd = Math.round((v.usd + usd) * 1e6) / 1e6; await env.AGENDA.put(k, JSON.stringify(v), { expirationTtl: 400 * 86400 }); } catch { } }

/* chama o Gemini: pula os modelos sem cota, troca sozinho quando um está ocupado, demora ou foi desligado, e conta o que tentou */
async function chamarIA(env, empresa, chave, corpo, pago) {
  const ek = empresa + (pago ? ':paga' : ''), principal = String(env.MODELO || MODELO_PADRAO).trim(), kk = 'modelo:' + ek;
  let auto = await lerKV(env, kk, null); if (auto && auto.de !== principal) auto = null; /* a variável MODELO mudou: volta a tentar a escolhida */
  const nivel = Math.max(1, Math.min(3, +corpo.bancadaNivel || 1)); delete corpo.bancadaNivel;
  const ini = Date.now(), resta = () => IA_PRAZO_TOTAL - (Date.now() - ini), busca = (corpo.tools || []).some(x => x && x.google_search), suf = busca ? '|busca' : '';
  let tam = 0; try { tam = JSON.stringify(corpo).length; } catch { }
  /* 7.18: nenhum modelo gasta o prazo todo sozinho — sempre sobra tempo para o seguinte */
  const prazoModelo = nivel === 3 ? 50000 : nivel === 2 ? 42000 : tam < 20000 ? 15000 : 32000;
  const tenta = async m => { const ac = new AbortController(), to = setTimeout(() => ac.abort(), Math.max(3000, Math.min(prazoModelo, resta() - 3000)));
    try {
      const gc = corpo.generationConfig || {}, rapido = gc.thinkingConfig ? corpo : { ...corpo, generationConfig: { ...gc, thinkingConfig: /gemini-2\.5/.test(m) ? { thinkingBudget: nivel === 1 ? (/pro/.test(m) ? 128 : 0) : nivel === 2 ? 4096 : -1 } : { thinkingLevel: nivel === 1 ? 'low' : nivel === 2 ? 'medium' : 'high' } } };
      const pede = b => fetch(GEMINI + '/' + m + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': chave }, body: JSON.stringify(b), signal: ac.signal });
      let r = await pede(rapido), t = await r.text();
      if (r.status === 400 && rapido !== corpo && /thinking/i.test(t)) { r = await pede(corpo); t = await r.text(); }
      return { r, t };
    }
    catch { return { r: new Response('', { status: 503 }), t: JSON.stringify({ error: { code: 504, status: 'DEADLINE_EXCEEDED', message: 'O modelo ' + m + ' demorou demais para responder.' } }), lento: true }; }
    finally { clearTimeout(to); } };
  const primeiro = auto ? auto.nome : principal, da = await modelosLista(chave, ek);
  let lista = [...new Set([primeiro, ...da])]; if (busca && !pago) lista = lista.filter(m => /gemini-2\.5-flash/.test(m));
  const cota = await cotaLer(env, ek), tent = []; let ult = null, sumiuP = false, n = 0, normais = 0, lentos = 0;
  if (!lista.length) return falhaIA(tent, null, { semBusca: true, pago });
  /* 7.19: um modelo que demora gasta até 32 s do prazo de 85 s; depois de um lento ou de dois ocupados, os leves passam na frente dos outros normais */
  const fila = [...lista], leve = m => /-lite/.test(m);
  while (fila.length) {
    const il = lentos >= 1 || normais >= 2 ? fila.findIndex(x => leve(x) && !cota[x + suf]) : -1, m = fila.splice(il > 0 ? il : 0, 1)[0];
    const q = cota[m + suf]; if (q) { tent.push({ m, por: q.por, ate: q.ate, antes: true }); continue; }
    if (n >= 6 || resta() < 9000) { tent.push({ m, por: 'tempo' }); continue; } n++; if (!leve(m)) normais++;
    const t0 = Date.now(), { r, t, lento } = await tenta(m), seg = Math.round((Date.now() - t0) / 1000); if (lento) lentos++;
    if (MODELO_SUMIU(r.status, t)) { if (!leve(m)) normais--; if (m === primeiro) sumiuP = true; tent.push({ m, por: 'desligado', seg }); ult = ult || { r, t, m }; continue; }
    if (MODELO_OCUPADO(r.status, t)) {
      const real = (/"model":\s*"(gemini-[\w.\-]+)"/i.exec(t) || /model:\s*(gemini-[\w.\-]+)/i.exec(t) || [])[1], nomes = [...new Set([m, real].filter(Boolean))].map(x => x + suf);
      const por = lento ? 'lento' : r.status === 429 ? cotaTipo(t) : 'ocupado', ate = por === 'dia' || por === 'sem' ? cotaRenova() : por === 'min' ? Date.now() + espera429(t) * 1000 : por === 'conta' ? Date.now() + 3600e3 : Date.now() + (lento ? 180e3 : 90e3);
      await cotaAnotar(env, ek, nomes, por, ate); nomes.forEach(x => { cota[x] = { por, ate }; }); tent.push({ m, por, ate, seg }); if (!ult || (r.status === 429 && ult.r.status !== 429)) ult = { r, t, m }; continue; }
    if (r.ok && m !== primeiro && sumiuP && env.AGENDA) { try { await env.AGENDA.put(kk, JSON.stringify({ nome: m, de: principal, em: Date.now(), motivo: 'desligado' }), { expirationTtl: 7 * 24 * 3600 }); } catch { } }
    const usd = r.ok && pago ? custoIA(m, t) : 0; if (r.ok) { if (pago) await pagoAnotar(env, empresa, usd); else await usoAnotar(env, empresa, m); }
    return { r, t, modelo: m, auto: m !== principal, usd };
  }
  return falhaIA(tent, ult, { pago });
}
/* nada respondeu: a resposta do Google vai junto, mais o que aconteceu com cada modelo. Só é “cota” (429) quando TODOS estão sem cota */
function falhaIA(tent, ult, x) {
  const cotas = ['dia', 'sem', 'min', 'conta'], v = tent.filter(q => q.por !== 'desligado'), todos = !!x.semBusca || (v.length > 0 && v.every(q => cotas.includes(q.por))), at = v.filter(q => q.ate).map(q => q.ate), diario = v.length > 0 && v.every(q => q.por === 'dia' || q.por === 'sem');
  let g = {}; try { g = JSON.parse(ult.t); } catch { } if (!g || typeof g !== 'object' || Array.isArray(g)) g = {};
  const st = ult && !v.length ? ult.r.status : todos ? 429 : 503;
  if (!g.error || (g.error.code !== st && v.length) || !ult) g.error = { code: st, status: st === 429 ? 'RESOURCE_EXHAUSTED' : 'UNAVAILABLE', message: x.semBusca ? 'A pesquisa no Google não está no plano grátis desta chave (PerDay, limit: 0).' : diario ? 'Acabou a cota gratuita do dia em todos os modelos (PerDay).' : st === 429 ? 'Todos os modelos estão no limite de uso agora. Please retry in ' + Math.max(5, Math.ceil(((at.length ? Math.min(...at) : Date.now() + 60e3) - Date.now()) / 1000)) + 's.' : 'Nenhum modelo de IA respondeu a tempo.' };
  g.bancada = { v: 1, tent, pago: !!x.pago, semBusca: !!x.semBusca, volta: at.length ? Math.min(...at) : 0 };
  return { r: new Response('', { status: st }), t: JSON.stringify(g), modelo: (ult && ult.m) || '', auto: false, usd: 0 };
}

async function iguais(a, b) {
  const h = async t => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(t))));
  const x = await h(a), y = await h(b);
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
async function assinar(txt, segredo) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return b64u(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(txt))); }
async function chaveCofre(segredo) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(segredo + ':agenda')); return crypto.subtle.importKey('raw', h, 'AES-GCM', false, ['encrypt', 'decrypt']); }
async function cifrar(txt, segredo) { const iv = crypto.getRandomValues(new Uint8Array(12)); const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await chaveCofre(segredo), new TextEncoder().encode(txt)); return b64u(iv) + '.' + b64u(c); }
async function decifrar(s, segredo) { const [iv, c] = s.split('.'); return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: de64u(iv) }, await chaveCofre(segredo), de64u(c))); }
// Quem chama precisa estar logado no sistema da empresa: a ponte tenta ler um documento do Firebase da
// empresa com o login de quem chamou; as regras do Firebase decidem (login da empresa, suporte ou aparelho autorizado).
const CACHE_USU = new Map(), CACHE_TOK = new Map(), CACHE_EMP = new Map();
async function empresaCfg(cod, sistema) {
  const k = sistema + '/' + cod; const c = CACHE_EMP.get(k); if (c && Date.now() - c.t < 10 * 60e3) return c.v;
  const r = await fetch('https://bancada-sistemas.github.io/' + sistema + '/empresas/' + cod.toLowerCase() + '.json?v=' + Date.now());
  if (!r.ok) throw new Error('empresa não encontrada'); const v = await r.json(); CACHE_EMP.set(k, { v, t: Date.now() }); return v;
}
// v5 (30/10/2026): quando nega, guarda o MOTIVO (aparece no aplicativo) para achar o problema sem adivinhar
let MOTIVO_USU = '';
async function usuarioOk(cod, sistema, idToken) {
  MOTIVO_USU = '';
  if (!idToken) { MOTIVO_USU = 'o aplicativo não mandou o login (entre de novo no sistema)'; return false; }
  const k = cod + ':' + idToken.slice(-24); const c = CACHE_USU.get(k); if (c && Date.now() - c < 5 * 60e3) return true;
  let e; try { e = await empresaCfg(cod, sistema); } catch (x) { MOTIVO_USU = 'a ponte não conseguiu ler o cadastro da empresa ' + cod.toLowerCase() + ' no GitHub (' + (x.message || x) + ')'; return false; }
  const pid = e.firebaseConfig && e.firebaseConfig.projectId; if (!pid) { MOTIVO_USU = 'o cadastro da empresa no GitHub está sem o projectId do Firebase'; return false; }
  let r; try { r = await fetch('https://firestore.googleapis.com/v1/projects/' + pid + '/databases/(default)/documents/config/empresa', { headers: { Authorization: 'Bearer ' + idToken } }); } catch (x) { MOTIVO_USU = 'a ponte não conseguiu falar com o Firebase (' + (x.message || x) + ')'; return false; }
  const ok = r.status === 200 || r.status === 404;
  if (ok) { CACHE_USU.set(k, Date.now()); try { const uid = await tokenValido(idToken, pid); if (uid && ENV_ATUAL && ENV_ATUAL.AGENDA) await ENV_ATUAL.AGENDA.put('usu:' + cod + ':' + uid, String(Date.now()), { expirationTtl: 30 * 24 * 3600 }); } catch { } return true; }
  /* limite do Firebase esgotado ou Firebase fora do ar: vale quem já foi aprovado antes, com login de assinatura válida */
  if ((r.status === 429 || r.status >= 500) && ENV_ATUAL && ENV_ATUAL.AGENDA) { const uid = await tokenValido(idToken, pid); if (uid && await ENV_ATUAL.AGENDA.get('usu:' + cod + ':' + uid)) { CACHE_USU.set(k, Date.now()); return true; } }
  let m = ''; try { const j = await r.json(); m = (j.error && (j.error.status + ' ' + (j.error.message || ''))) || ''; } catch { }
  MOTIVO_USU = 'o Firebase recusou o login (' + r.status + (m ? ' ' + m.slice(0, 160) : '') + ')' + (r.status === 429 ? ' — acabou o limite grátis de leituras do dia no Firebase da empresa (volta por volta das 5h)' : '') + (r.status === 401 ? ' — o login venceu: saia e entre de novo no sistema' : r.status === 403 ? ' — confira as regras do Firestore ou se este aparelho/usuário ainda está autorizado' : '');
  return false;
}
async function tokenGoogle(env, cod) {
  const c = CACHE_TOK.get(cod); if (c && c.exp > Date.now() + 60e3) return c.tok;
  const guardado = await env.AGENDA.get('rt:' + cod); if (!guardado) return null;
  const rt = await decifrar(JSON.parse(guardado).rt, env.GOOGLE_SECRET);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: env.GOOGLE_ID, client_secret: env.GOOGLE_SECRET, refresh_token: rt, grant_type: 'refresh_token' }) });
  const j = await r.json(); if (!j.access_token) return null;
  CACHE_TOK.set(cod, { tok: j.access_token, exp: Date.now() + (j.expires_in || 3000) * 1000 }); return j.access_token;
}
const CORPO_CONTATO = d => {
  const o = {};
  if (d.nome != null) o.names = [{ givenName: String(d.nome || '').slice(0, 120) }];
  if (d.tels) o.phoneNumbers = d.tels.slice(0, 6).map(v => ({ value: String(v), type: 'mobile' }));
  if (d.email != null && d.email) o.emailAddresses = [{ value: String(d.email).slice(0, 200) }];
  if (d.endereco && (d.endereco.rua || d.endereco.cidade)) o.addresses = [{ streetAddress: String(d.endereco.rua || '').slice(0, 300), extendedAddress: String(d.endereco.bairro || '').slice(0, 120), city: String(d.endereco.cidade || '').slice(0, 120), region: String(d.endereco.uf || '').slice(0, 40), postalCode: String(d.endereco.cep || '').slice(0, 20), country: 'Brasil', type: 'home' }];
  if (d.nota) o.biographies = [{ value: String(d.nota).slice(0, 1000), contentType: 'TEXT_PLAIN' }];
  if (d.empresa) o.organizations = [{ name: String(d.empresa).slice(0, 200) }];
  if (/^\d{4}-\d{2}-\d{2}$/.test(d.nasc || '')) { const [y, m, dd] = d.nasc.split('-').map(Number); o.birthdays = [{ date: { year: y, month: m, day: dd } }]; }
  return o;
};
const CAMPOS_PF = { names: 'names', phoneNumbers: 'phoneNumbers', emailAddresses: 'emailAddresses', addresses: 'addresses', biographies: 'biographies', organizations: 'organizations', birthdays: 'birthdays' };
/* 7.5: a lista também traz endereço e aniversário (para o Bancada trazer de volta o que foi mudado direto na agenda do Google) */
const PESSOA = p => { const a = (p.addresses || [])[0], b = ((p.birthdays || [])[0] || {}).date, o = { id: p.resourceName, etag: p.etag, nome: ((p.names || [])[0] || {}).displayName || '', tels: (p.phoneNumbers || []).map(t => t.value).filter(Boolean), email: ((p.emailAddresses || [])[0] || {}).value || '' }; if (p.addresses) o.end = a ? { rua: a.streetAddress || '', bairro: a.extendedAddress || '', cidade: a.city || '', uf: a.region || '', cep: a.postalCode || '' } : null; if (p.birthdays) o.nasc = b && b.year && b.month && b.day ? `${b.year}-${String(b.month).padStart(2, '0')}-${String(b.day).padStart(2, '0')}` : ''; return o; };
async function agenda(env, cod, acao, d) {
  const tok = await tokenGoogle(env, cod);
  if (acao === 'estado') { if (!tok) return { ligado: false, code: 'desligada', erro: 'A agenda do Google ainda não foi ligada nesta empresa.' }; const g = JSON.parse(await env.AGENDA.get('rt:' + cod)); return { ligado: true, email: g.email || '' }; }
  if (!tok) return { erro: 'A agenda do Google não está ligada. Toque em Ligar agenda do Google.', code: 'desligada' };
  const G = (u, o = {}) => fetch('https://people.googleapis.com/v1/' + u, { ...o, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' } }).then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error((j.error && j.error.message) || 'Google ' + r.status); return j; });
  if (acao === 'listar') { const L = []; let pt = ''; do { const j = await G('people/me/connections?personFields=names,phoneNumbers,emailAddresses,addresses,birthdays&pageSize=1000' + (pt ? '&pageToken=' + pt : '')); (j.connections || []).forEach(p => L.push(PESSOA(p))); pt = j.nextPageToken || ''; } while (pt); return { contatos: L }; }
  if (acao === 'criar') { const p = await G('people:createContact?personFields=names,phoneNumbers,emailAddresses', { method: 'POST', body: JSON.stringify(CORPO_CONTATO({ ...d, tels: d.tels || [] })) }); return { contato: PESSOA(p) }; }
  if (acao === 'nome' || acao === 'tels') {
    const id = String(d.id || ''); if (!/^people\/c\d+$/.test(id)) return { erro: 'contato inválido' };
    const atual = await G(id + '?personFields=names,phoneNumbers,emailAddresses');
    const corpo = acao === 'nome' ? { etag: atual.etag, names: [{ givenName: String(d.nome || '').slice(0, 120) }] } : { etag: atual.etag, phoneNumbers: (d.tels || []).slice(0, 5).map(v => ({ value: String(v), type: 'mobile' })) };
    const p = await G(id + ':updateContact?updatePersonFields=' + (acao === 'nome' ? 'names' : 'phoneNumbers') + '&personFields=names,phoneNumbers,emailAddresses', { method: 'PATCH', body: JSON.stringify(corpo) });
    await env.AGENDA.put('log:' + cod + ':' + Date.now(), JSON.stringify({ acao, id, por: d.autorizadoPor || '' }), { expirationTtl: 60 * 60 * 24 * 365 });
    return { contato: PESSOA(p) };
  }
  /* cria vários contatos de uma vez (até 200), para enviar os clientes antigos rápido */
  if (acao === 'criarLote') {
    const L = (d.contatos || []).slice(0, 200); if (!L.length) return { contatos: [] };
    const j = await G('people:batchCreateContacts', { method: 'POST', body: JSON.stringify({ contacts: L.map(x => ({ contactPerson: CORPO_CONTATO({ ...x, tels: x.tels || [] }) })), readMask: 'names,phoneNumbers,emailAddresses' }) });
    return { contatos: (j.createdPeople || []).map(r => r && r.person ? PESSOA(r.person) : null) };
  }
  /* atualiza os dados do contato (nome, telefones, e-mail, endereço, empresa, observação, aniversário) — só os campos enviados */
  if (acao === 'atualizar') {
    const id = String(d.id || ''); if (!/^people\/c\d+$/.test(id)) return { erro: 'contato inválido' };
    const atual = await G(id + '?personFields=names,phoneNumbers,emailAddresses');
    const corpo = CORPO_CONTATO(d), campos = Object.keys(corpo).map(k => CAMPOS_PF[k]).filter(Boolean); if (!campos.length) return { contato: PESSOA(atual) };
    const p = await G(id + ':updateContact?updatePersonFields=' + campos.join(',') + '&personFields=names,phoneNumbers,emailAddresses', { method: 'PATCH', body: JSON.stringify({ etag: atual.etag, ...corpo }) });
    if (d.tels) await env.AGENDA.put('log:' + cod + ':' + Date.now(), JSON.stringify({ acao, id, por: d.autorizadoPor || '' }), { expirationTtl: 60 * 60 * 24 * 365 });
    return { contato: PESSOA(p) };
  }
  if (acao === 'desligar') { const g = JSON.parse(await env.AGENDA.get('rt:' + cod)); try { await fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(await decifrar(g.rt, env.GOOGLE_SECRET)), { method: 'POST' }); } catch { } await env.AGENDA.delete('rt:' + cod); CACHE_TOK.delete(cod); return { ok: true }; }
  return { erro: 'ação desconhecida' };
}

const BANCO_SEM_CERT = ['asaas', 'mercadopago'];
const segBanco = env => env.BANCO_SEGREDO || env.MESTRE || '';
async function credBanco(env, cod, conta) { const g = await env.AGENDA.get('banco:' + cod + ':' + conta); if (!g) return null; const x = JSON.parse(g); return { ...x, cred: JSON.parse(await decifrar(x.cred, segBanco(env))) }; }
const soDig = v => String(v || '').replace(/\D/g, '');
async function asaas(C, metodo, caminho, corpo) {
  const base = C.modo === 'producao' ? 'https://api.asaas.com/v3' : 'https://sandbox.asaas.com/api/v3';
  const r = await fetch(base + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', 'access_token': C.cred.chave, 'User-Agent': 'BancadaSistemas' }, body: corpo ? JSON.stringify(corpo) : undefined });
  let j = null; try { j = await r.json(); } catch { } if (!r.ok) throw new Error('Asaas: ' + ((j && j.errors && j.errors.map(e => e.description).join('; ')) || r.status)); return j;
}
async function mpago(C, metodo, caminho, corpo, idem) {
  const r = await fetch('https://api.mercadopago.com' + caminho, { method: metodo, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + C.cred.chave, ...(idem ? { 'X-Idempotency-Key': idem } : {}) }, body: corpo ? JSON.stringify(corpo) : undefined });
  let j = null; try { j = await r.json(); } catch { } if (!r.ok) throw new Error('Mercado Pago: ' + ((j && (j.message || (j.cause && j.cause[0] && j.cause[0].description))) || r.status)); return j;
}
/* 7.22: senha mestre conferida na ponte, com bloqueio de 30 min depois de 5 erros (contagem na memória e no KV) */
const MF_MEM = new Map(), MF_MAX = 5, MF_MS = 30 * 60e3;
async function senhaMestre(env, quem, senha) {
  if (!env.MESTRE) throw new Error('Falta o segredo MESTRE nesta ponte (manual da nuvem, passo A4.4).');
  const k = 'mfalha:' + quem, g = await lerKV(env, k, null), m = MF_MEM.get(k); let f = [g, m].filter(x => x && x.ate > Date.now()).sort((a, b) => b.n - a.n)[0] || { n: 0 };
  if (f.n >= MF_MAX) return { ok: false, bloqueado: true, min: Math.max(1, Math.ceil((f.ate - Date.now()) / 60e3)) };
  if (String(senha || '') && await iguais(String(senha), env.MESTRE)) { if (f.n) { MF_MEM.delete(k); try { await env.AGENDA.delete(k); } catch { } } return { ok: true }; }
  f = { n: f.n + 1, ate: Date.now() + MF_MS }; MF_MEM.set(k, f); try { if (env.AGENDA) await env.AGENDA.put(k, JSON.stringify(f), { expirationTtl: 3600 }); } catch { }
  await new Promise(ok => setTimeout(ok, 1500)); return { ok: false, restam: MF_MAX - f.n };
}
async function exigeMestre(env, cod, senha) {
  if (!senha) throw new Error('Para guardar ou apagar uma chave, a ponte pede a senha mestre. Atualize o aplicativo.');
  const x = await senhaMestre(env, 'b:' + cod, senha); if (x.ok) return;
  throw new Error(x.bloqueado || !x.restam ? 'Muitas senhas erradas. Espere ' + (x.min || 30) + ' minutos para tentar de novo.' : 'Senha mestre incorreta. Ainda dá para tentar ' + x.restam + (x.restam === 1 ? ' vez.' : ' vezes.'));
}
const SO_CONSULTA = 'mppoint', SO_CONSULTA_ACOES = ['salvarCred', 'apagarCred', 'temCred', 'point'];
async function banco(env, cod, acao, d, origem) {
  if (!env.AGENDA) throw new Error('Falta ligar o KV AGENDA nesta ponte.');
  if (acao === 'eventos') { const L = await env.AGENDA.list({ prefix: 'bev:' + cod + ':' }); const out = []; for (const k of L.keys) { const v = await env.AGENDA.get(k.name); if (v) out.push(JSON.parse(v)); await env.AGENDA.delete(k.name); } return { eventos: out }; }
  const conta = String(d.conta || '').replace(/[^\w-]/g, '').slice(0, 40); if (!conta) throw new Error('Conta bancária não informada.');
  if (conta === SO_CONSULTA && !SO_CONSULTA_ACOES.includes(acao)) throw new Error('A chave da maquininha só serve para consulta.');
  if (acao === 'salvarCred' || acao === 'apagarCred') await exigeMestre(env, cod, d.mestre);
  if (acao === 'salvarCred') { if (!segBanco(env)) throw new Error('Falta o segredo BANCO_SEGREDO (ou MESTRE) nesta ponte.'); const tok = crypto.randomUUID().replace(/-/g, '');
    await env.AGENDA.put('banco:' + cod + ':' + conta, JSON.stringify({ provedor: d.provedor, modo: d.modo === 'producao' ? 'producao' : 'teste', cred: await cifrar(JSON.stringify(d.cred || {}), segBanco(env)), tok, em: Date.now(), por: d.por || '' }));
    return { ok: true, webhook: origem + '/banco/webhook/' + cod + '/' + conta + '?t=' + tok }; }
  if (acao === 'apagarCred') { await env.AGENDA.delete('banco:' + cod + ':' + conta); return { ok: true }; }
  const C = await credBanco(env, cod, conta);
  if (acao === 'temCred') return C ? { tem: true, provedor: C.provedor, modo: C.modo, em: C.em, webhook: origem + '/banco/webhook/' + cod + '/' + conta + '?t=' + C.tok } : { tem: false };
  if (!C) throw new Error('Esta conta ainda não tem as chaves do banco guardadas na ponte.');
  if (!BANCO_SEM_CERT.includes(C.provedor)) throw new Error('Integração com este banco precisa do certificado digital instalado na ponte (Cloudflare → mTLS). As chaves já estão guardadas; o resto é ativado no primeiro teste com o banco.');
  if (C.provedor === 'asaas') {
    if (acao === 'testar') { const b = await asaas(C, 'GET', '/finance/balance'); return { ok: true, msg: 'Conectado ao Asaas (' + (C.modo === 'producao' ? 'produção' : 'teste') + '). Saldo: R$ ' + Number(b.balance || 0).toFixed(2).replace('.', ',') }; }
    if (acao === 'emitir') { const p = d.pagador || {}, doc = soDig(p.doc); if (!doc) throw new Error('O cliente precisa ter CPF ou CNPJ para gerar boleto.');
      let cli = (await asaas(C, 'GET', '/customers?cpfCnpj=' + doc)).data?.[0]; if (!cli) cli = await asaas(C, 'POST', '/customers', { name: p.nome, cpfCnpj: doc, email: p.email || undefined, mobilePhone: soDig(p.tel) || undefined, postalCode: soDig(p.cep) || undefined, address: p.rua || undefined, addressNumber: p.numero || undefined, province: p.bairro || undefined, notificationDisabled: true });
      const pg = await asaas(C, 'POST', '/payments', { customer: cli.id, billingType: 'BOLETO', value: Number(d.valor), dueDate: d.venc, description: String(d.desc || '').slice(0, 500), externalReference: d.ref || undefined, fine: { value: Number(d.multa || 0) }, interest: { value: Number(d.mora || 0) } });
      let lin = {}; try { lin = await asaas(C, 'GET', '/payments/' + pg.id + '/identificationField'); } catch { } let pix = {}; try { pix = await asaas(C, 'GET', '/payments/' + pg.id + '/pixQrCode'); } catch { }
      return { boleto: { id: pg.id, provedor: 'asaas', linha: lin.identificationField || '', codigo: lin.barCode || '', nosso: lin.nossoNumero || pg.nossoNumero || '', pdf: pg.bankSlipUrl || '', link: pg.invoiceUrl || '', pix: pix.payload || '', status: pg.status } }; }
    if (acao === 'consultar') { const pg = await asaas(C, 'GET', '/payments/' + encodeURIComponent(d.id)); return { status: pg.status, pago: ['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'].includes(pg.status), valorPago: pg.value, data: pg.paymentDate || pg.clientPaymentDate || '' }; }
    if (acao === 'cancelar') { await asaas(C, 'DELETE', '/payments/' + encodeURIComponent(d.id)); return { ok: true }; }
  }
  if (C.provedor === 'mercadopago') {
    if (acao === 'testar') { const u = await mpago(C, 'GET', '/users/me'); return { ok: true, msg: 'Conectado ao Mercado Pago: ' + (u.nickname || u.email || u.id) }; }
    /* 7.20: só GET — cada parte responde ou diz o motivo, uma não derruba a outra */
    if (acao === 'point') { const P = async f => { try { return { ok: true, v: await f() }; } catch (x) { return { ok: false, erro: String(x.message || x) }; } };
      const [u, t, v] = await Promise.all([P(() => mpago(C, 'GET', '/users/me')), P(() => mpago(C, 'GET', '/terminals/v1/list?limit=50&offset=0')), P(() => mpago(C, 'GET', '/v1/payments/search?sort=date_created&criteria=desc&range=date_created&begin_date=NOW-7DAYS&end_date=NOW'))]);
      const nn = x => x == null || x === '' ? null : Number(x);
      return { ok: true, versao: PONTE_VERSAO, conta: u.ok ? { ok: true, nome: u.v.nickname || String(u.v.id || '') } : u,
        terminais: t.ok ? { ok: true, lista: (((t.v.data || {}).terminals) || []).slice(0, 50).map(x => ({ id: String(x.id || ''), modo: String(x.operating_mode || '') })) } : t,
        vendas: v.ok ? { ok: true, lista: (v.v.results || []).filter(x => x.status === 'approved').slice(0, 15).map(x => { const q = x.transaction_details || {}, i = x.point_of_interaction || {}; return { em: x.date_approved || x.date_created || '', valor: nn(x.transaction_amount), parcelas: nn(x.installments), pago: nn(q.total_paid_amount), entrou: nn(q.net_received_amount), tipo: x.payment_type_id || '', origem: String(i.type || x.operation_type || ''), devolvido: nn(x.transaction_amount_refunded) || 0 }; }) } : v }; }
    if (acao === 'emitir') { const p = d.pagador || {}, doc = soDig(p.doc); if (!doc) throw new Error('O cliente precisa ter CPF ou CNPJ para gerar boleto.'); const nm = String(p.nome || '').trim().split(/\s+/);
      const pg = await mpago(C, 'POST', '/v1/payments', { transaction_amount: Number(d.valor), description: String(d.desc || 'Cobrança').slice(0, 200), payment_method_id: 'bolbradesco', date_of_expiration: d.venc + 'T23:59:59.000-03:00', external_reference: d.ref || undefined,
        payer: { email: p.email || ('cliente' + doc + '@sememail.com.br'), first_name: nm[0] || 'Cliente', last_name: nm.slice(1).join(' ') || '-', identification: { type: doc.length > 11 ? 'CNPJ' : 'CPF', number: doc }, address: { zip_code: soDig(p.cep) || '00000000', street_name: p.rua || '-', street_number: p.numero || 's/n', neighborhood: p.bairro || '-', city: p.cidade || '-', federal_unit: p.uf || 'PE' } } }, crypto.randomUUID());
      return { boleto: { id: String(pg.id), provedor: 'mercadopago', linha: (pg.transaction_details && pg.transaction_details.digitable_line) || '', codigo: (pg.barcode && pg.barcode.content) || '', pdf: (pg.transaction_details && pg.transaction_details.external_resource_url) || '', status: pg.status } }; }
    if (acao === 'consultar') { const pg = await mpago(C, 'GET', '/v1/payments/' + encodeURIComponent(d.id)); return { status: pg.status, pago: pg.status === 'approved', valorPago: pg.transaction_amount, data: (pg.date_approved || '').slice(0, 10) }; }
    if (acao === 'cancelar') { await mpago(C, 'PUT', '/v1/payments/' + encodeURIComponent(d.id), { status: 'cancelled' }); return { ok: true }; }
  }
  throw new Error('Ação desconhecida: ' + acao);
}

/* 7.10: backup diário no Google Drive — data de hoje no horário de Recife */
const diaBR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
/* 7.11: explica a recusa do Google ao criar a pasta da cópia (antes a mensagem não dizia o motivo) */
function explicaDrive(j, status) {
  const e = (j && j.error) || {}, motivo = JSON.stringify(e.errors || []) + ' ' + (e.message || '') + ' ' + (e.status || '');
  if (/accessNotConfigured|has not been used|is disabled/i.test(motivo)) return 'O Google Drive não está ligado no projeto do Google desta empresa. Ligue a “Google Drive API” nesse projeto e tente de novo.';
  if (/storageQuotaExceeded|quotaExceeded|rateLimitExceeded|userRateLimitExceeded/i.test(motivo)) return 'O Google Drive da empresa está sem espaço ou com o limite de uso estourado. Libere espaço no Drive ou tente mais tarde.';
  if (/insufficientPermissions|insufficient authentication scopes|PERMISSION_DENIED/i.test(motivo) || status === 401 || status === 403) return 'Falta permissão para o Drive. Toque em Ligar agenda do Google e marque também o Drive.';
  return 'Não consegui criar a pasta no Drive.';
}
const PONTE = {
  async fetch(req, env, ctx) {
    ENV_ATUAL = env;
    const url = new URL(req.url);
    const empresa = (url.searchParams.get('empresa') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const chave = empresa ? env['KEY_' + empresa] : '';
    const origem = req.headers.get('Origin') || '';
    const liberada = ORIGENS.includes(origem);
    const cors = {
      'Access-Control-Allow-Origin': liberada ? origem : ORIGENS[0],
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Expose-Headers': 'X-Bancada-Modelo, X-Bancada-Modelo-Auto, X-Bancada-Usd',
      'Vary': 'Origin'
    };
    const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

    const rota = url.pathname.replace(/\/+$/, '');

    // Boleto bancário: chaves guardadas na ponte; o banco avisa o pagamento pelo webhook
    if (rota.startsWith('/banco/')) {
      if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
      const wh = /^\/banco\/webhook\/([A-Z0-9]+)\/([\w-]+)$/.exec(rota);
      if (wh && req.method === 'POST') {
        if (!env.AGENDA) return new Response('sem KV', { status: 500 });
        const g = await env.AGENDA.get('banco:' + wh[1] + ':' + wh[2]); if (!g || JSON.parse(g).tok !== url.searchParams.get('t')) return new Response('negado', { status: 403 });
        let b = {}; try { b = await req.json(); } catch { } const pay = b.payment || b.data || {};
        await env.AGENDA.put('bev:' + wh[1] + ':' + Date.now() + ':' + Math.random().toString(36).slice(2, 8), JSON.stringify({ conta: wh[2], evento: b.event || b.action || b.type || '', id: String(pay.id || b.id || ''), status: pay.status || '', valor: pay.value || pay.transaction_amount || 0, data: pay.paymentDate || pay.clientPaymentDate || '', em: Date.now() }), { expirationTtl: 60 * 60 * 24 * 60 });
        return new Response('ok');
      }
      if (rota === '/banco/api' && req.method === 'POST' && liberada) {
        let b = {}; try { b = await req.json(); } catch { }
        if (!empresa || !sistemaOk(b.sistema) || !(await usuarioOk(empresa, b.sistema, b.idToken))) return json({ erro: 'Sem permissão: entre no sistema da empresa.', detalhe: MOTIVO_USU }, 403);
        try { return json(await banco(env, empresa, String(b.acao || ''), b.dados || {}, url.origin)); } catch (x) { return json({ erro: String(x.message || x) }, 502); }
      }
      if (rota === '/banco/ping') return json({ banco: true, versao: 6 });
      return json({ erro: 'rota inválida' }, 404);
    }

    // Documentos por link (PDF do WhatsApp): guarda 90 dias no KV AGENDA
    /* 7.10: cópia de segurança do sistema no Google Drive (uma por dia, pasta da empresa, últimas 30) */
    if (rota === '/backup' && req.method === 'POST' && liberada) {
      let b = {}; try { b = await req.json(); } catch { }
      if (!empresa || !/^[a-z0-9-]{2,30}$/.test(b.sistema || '') || !(await usuarioOk(empresa, b.sistema, b.idToken))) return json({ bkp: true, erro: 'Sem permissão: entre no sistema da empresa.', detalhe: MOTIVO_USU }, 403);
      if (!env.AGENDA) return json({ bkp: true, erro: 'Falta ligar o KV AGENDA nesta ponte.' }, 500);
      const hoje = diaBR();
      const autorizado = !!((JSON.parse((await env.AGENDA.get('rt:' + empresa)) || 'null') || {}).drive);
      /* 7.15: endereço da pasta e da cópia de hoje (o id do arquivo fica guardado; cópia feita antes da 7.15 é procurada pelo nome na pasta) */
      const links = async ja => { const pasta = await env.AGENDA.get('bkp:pasta:' + empresa); if (!pasta) return {}; const o = { pasta, pastaUrl: 'https://drive.google.com/drive/folders/' + pasta };
        if (!ja) return o; let a = null; try { a = JSON.parse((await env.AGENDA.get('bkp:arq:' + empresa)) || 'null'); } catch { }
        if (!a || a.dia !== hoje) { try { const tk = await tokenGoogle(env, empresa); if (tk) { const nm = 'bancada-' + empresa.toLowerCase() + '-' + hoje + '.json'; const r = await fetch('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent("'" + pasta + "' in parents and trashed = false and name = '" + nm + "'") + '&fields=files(id,name)&pageSize=1', { headers: { Authorization: 'Bearer ' + tk } }); const j = r.ok ? await r.json() : null; const f = j && j.files && j.files[0]; if (f) { a = { dia: hoje, id: f.id, nome: f.name }; await env.AGENDA.put('bkp:arq:' + empresa, JSON.stringify(a)); } } } catch { } }
        if (a && a.dia === hoje && a.id) { o.arquivoId = a.id; o.arquivoUrl = 'https://drive.google.com/file/d/' + a.id + '/view'; o.arquivo = a.nome || ''; }
        return o; };
      if (b.apenasVer) { const ja = (await env.AGENDA.get('bkp:dia:' + empresa)) === hoje; return json({ bkp: true, ja, autorizado, dia: hoje, ...(await links(ja)) }); }
      if ((await env.AGENDA.get('bkp:dia:' + empresa)) === hoje) return json({ bkp: true, ok: true, ja: true, dia: hoje, ...(await links(true)) });
      const rec = JSON.parse((await env.AGENDA.get('rt:' + empresa)) || 'null');
      if (!rec || !rec.drive) return json({ bkp: true, erro: 'O Google Drive ainda não foi autorizado. Toque em Ligar agenda do Google e autorize também o Drive.' }, 412);
      const tok = await tokenGoogle(env, empresa);
      if (!tok) return json({ bkp: true, erro: 'Não consegui acessar o Google. Ligue a agenda do Google de novo.' }, 412);
      const txt = String(b.dados || ''); if (!txt || txt.length > 60e6) return json({ bkp: true, erro: 'Cópia vazia ou grande demais.' }, 400);
      const G = (u, o = {}) => fetch('https://www.googleapis.com/drive/v3/' + u, { ...o, headers: { Authorization: 'Bearer ' + tok, ...(o.headers || {}) } });
      let pasta = await env.AGENDA.get('bkp:pasta:' + empresa);
      if (pasta) { const r = await G('files/' + pasta + '?fields=id,trashed'); const j = r.ok ? await r.json() : null; /* só recria se a pasta sumiu (404) ou foi para a lixeira; erro passageiro não cria pasta nova */ if (r.status === 404 || (j && j.trashed)) pasta = null; }
      if (!pasta) {
        const r = await G('files', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Backup Bancada - ' + empresa, mimeType: 'application/vnd.google-apps.folder' }) });
        const j = await r.json().catch(() => null); if (!j || !j.id) return json({ bkp: true, erro: explicaDrive(j, r.status), detalhe: ((j && j.error && j.error.message) || '') }, 502);
        pasta = j.id; await env.AGENDA.put('bkp:pasta:' + empresa, pasta);
      }
      const sup = String(b.supervisor || '').trim().toLowerCase();
      if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(sup) && (await env.AGENDA.get('bkp:sup:' + empresa + ':' + sup)) !== '1') {
        const r = await G('files/' + pasta + '/permissions?sendNotificationEmail=false', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'user', role: 'reader', emailAddress: sup }) });
        if (r.ok) await env.AGENDA.put('bkp:sup:' + empresa + ':' + sup, '1');
      }
      const nome = 'bancada-' + empresa.toLowerCase() + '-' + hoje + '.json';
      const fr = 'bkp' + b64u(crypto.getRandomValues(new Uint8Array(12)));
      const corpo = '--' + fr + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: nome, parents: [pasta] }) + '\r\n--' + fr + '\r\nContent-Type: application/json\r\n\r\n' + txt + '\r\n--' + fr + '--';
      const up = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'multipart/related; boundary=' + fr }, body: corpo });
      const uj = await up.json().catch(() => null);
      if (!uj || !uj.id) return json({ bkp: true, erro: 'O Drive não aceitou o arquivo.', detalhe: (uj && uj.error && uj.error.message) || '' }, 502);
      await env.AGENDA.put('bkp:dia:' + empresa, hoje);
      await env.AGENDA.put('bkp:arq:' + empresa, JSON.stringify({ dia: hoje, id: uj.id, nome }));
      const L = await (await G('files?q=' + encodeURIComponent("'" + pasta + "' in parents and trashed = false") + '&orderBy=createdTime%20desc&fields=files(id,name)&pageSize=200')).json().catch(() => ({ files: [] }));
      for (const f of (L.files || []).slice(30)) await G('files/' + f.id, { method: 'DELETE' });
      return json({ bkp: true, ok: true, dia: hoje, arquivo: nome, pasta, pastaUrl: 'https://drive.google.com/drive/folders/' + pasta, arquivoId: uj.id, arquivoUrl: 'https://drive.google.com/file/d/' + uj.id + '/view' });
    }
    /* 7.23: relatório de defeitos: um arquivo só, atualizado no lugar, compartilhado para leitura com o e-mail escolhido */
    if (rota === '/relatorio/ping') return json({ rel: true, versao: 1 });
    if (rota === '/relatorio' && req.method === 'POST' && liberada) {
      let b = {}; try { b = await req.json(); } catch { }
      if (!empresa || !/^[a-z0-9-]{2,30}$/.test(b.sistema || '') || !(await usuarioOk(empresa, b.sistema, b.idToken))) return json({ rel: true, erro: 'Sem permissão: entre no sistema da empresa.', detalhe: MOTIVO_USU }, 403);
      if (!env.AGENDA) return json({ rel: true, erro: 'Falta ligar o KV AGENDA nesta ponte.' }, 500);
      const txt = String(b.texto || ''), para = String(b.email || '').trim().toLowerCase();
      if (!txt || txt.length > 200000) return json({ rel: true, erro: 'Relatório vazio ou grande demais.' }, 400);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(para)) return json({ rel: true, erro: 'E-mail inválido.' }, 400);
      const aut = JSON.parse((await env.AGENDA.get('rt:' + empresa)) || 'null');
      if (!aut || !aut.drive) return json({ rel: true, erro: 'O Google Drive ainda não foi autorizado. Toque em Ligar agenda do Google e autorize também o Drive.' }, 412);
      const tk = await tokenGoogle(env, empresa); if (!tk) return json({ rel: true, erro: 'Não consegui acessar o Google. Ligue a agenda do Google de novo.' }, 412);
      const D = (u, o = {}) => fetch('https://www.googleapis.com/' + u, { ...o, headers: { Authorization: 'Bearer ' + tk, ...(o.headers || {}) } });
      let g = null; try { g = JSON.parse((await env.AGENDA.get('rel:arq:' + empresa)) || 'null'); } catch { }
      if (g && g.id) { const r = await D('upload/drive/v3/files/' + g.id + '?uploadType=media&fields=id,trashed', { method: 'PATCH', headers: { 'Content-Type': 'text/plain; charset=UTF-8' }, body: txt }); const j = await r.json().catch(() => null); if (r.status === 404 || (r.ok && j && j.trashed)) g = null; else if (!r.ok) return json({ rel: true, erro: 'O Drive não aceitou o relatório.', detalhe: (j && j.error && j.error.message) || '' }, 502); }
      if (!g || !g.id) {
        const fr = 'rel' + b64u(crypto.getRandomValues(new Uint8Array(12)));
        const r = await D('upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + fr }, body: '--' + fr + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: 'Relatorio do Bancada para o Claude - ' + empresa + '.txt', mimeType: 'text/plain' }) + '\r\n--' + fr + '\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n' + txt + '\r\n--' + fr + '--' });
        const j = await r.json().catch(() => null); if (!j || !j.id) return json({ rel: true, erro: 'O Drive não aceitou o relatório.', detalhe: (j && j.error && j.error.message) || '' }, 502);
        g = { id: j.id }; await env.AGENDA.put('rel:arq:' + empresa, JSON.stringify(g));
      }
      if (g.email !== para) {
        /* 7.24: o e-mail é o da própria conta do Drive? O Gmail ignora os pontos e o que vem depois de + */
        const nE = e => { const [u, d] = String(e || '').toLowerCase().split('@'); return /^(gmail|googlemail)\.com$/.test(d || '') ? u.split('+')[0].replace(/\./g, '') + '@gmail.com' : u + '@' + d; };
        const eu = await D('drive/v3/about?fields=user(emailAddress)').then(r => r.json()).catch(() => null), dono = (eu && eu.user && eu.user.emailAddress) || '';
        if (dono && nE(dono) === nE(para)) {
          if (g.perm) { const d = await D('drive/v3/files/' + g.id + '/permissions/' + g.perm, { method: 'DELETE' }); if (!d.ok && d.status !== 404) return json({ rel: true, erro: 'O relatório foi guardado, mas o acesso da conta anterior não foi retirado. Tire no Google Drive.' }, 502); }
          await env.AGENDA.put('rel:arq:' + empresa, JSON.stringify({ id: g.id, email: para })); return json({ rel: true, ok: true, com: para, dono: true });
        }
        const r = await D('drive/v3/files/' + g.id + '/permissions?sendNotificationEmail=false&fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'user', role: 'reader', emailAddress: para }) });
        const j = await r.json().catch(() => null); if (!r.ok || !j || !j.id) return json({ rel: true, erro: 'O relatório foi guardado, mas o Google não deixou compartilhar com esse e-mail.', detalhe: (j && j.error && j.error.message) || '' }, 502);
        let sobra = g.perm && g.perm !== j.id ? g.perm : ''; if (sobra) { const d = await D('drive/v3/files/' + g.id + '/permissions/' + sobra, { method: 'DELETE' }); if (d.ok || d.status === 404) sobra = ''; }
        g = { id: g.id, email: para, perm: j.id }; await env.AGENDA.put('rel:arq:' + empresa, JSON.stringify(g));
        if (sobra) return json({ rel: true, erro: 'Compartilhado com o novo e-mail, mas o acesso do anterior não foi retirado. Tire no Google Drive.' }, 502);
      }
      return json({ rel: true, ok: true, com: para });
    }
    if (rota === '/doc/ping') return json({ doc: true, kv: !!env.AGENDA, versao: 6 });
    if (rota === '/doc') {
      if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (req.method !== 'POST' || !liberada) return json({ doc: true, erro: 'acesso negado' }, 403);
      if (!env.AGENDA) return json({ doc: true, erro: 'Falta ligar o KV AGENDA nesta ponte.' }, 500);
      let b = {}; try { b = await req.json(); } catch { }
      if (!empresa || !/^[a-z0-9-]{2,30}$/.test(b.sistema || '') || !(await usuarioOk(empresa, b.sistema, b.idToken))) return json({ doc: true, erro: 'Sem permissão: entre no sistema da empresa.', detalhe: MOTIVO_USU }, 403);
      const txt = String(b.pdf || ''); if (!txt || txt.length > 12e6) return json({ doc: true, erro: 'PDF vazio ou grande demais (máximo 9 MB).' }, 400);
      let bytes; try { bytes = Uint8Array.from(atob(txt), c => c.charCodeAt(0)); } catch { return json({ doc: true, erro: 'PDF inválido' }, 400); }
      if (String.fromCharCode(...bytes.slice(0, 4)) !== '%PDF') return json({ doc: true, erro: 'O arquivo não é um PDF.' }, 400);
      const id = b64u(crypto.getRandomValues(new Uint8Array(18)));
      const nome = String(b.nome || 'documento.pdf').replace(/[^\w.\- ]+/g, '').slice(0, 80) || 'documento.pdf';
      await env.AGENDA.put('doc:' + id, bytes, { expirationTtl: 60 * 60 * 24 * 90, metadata: { nome, empresa, em: Date.now() } });
      return json({ doc: true, url: url.origin + '/d/' + id + '/' + encodeURIComponent(nome) });
    }
    if (rota.startsWith('/d/') && req.method === 'GET') {
      const id = rota.split('/')[2] || '';
      const r = /^[A-Za-z0-9_-]{20,40}$/.test(id) && env.AGENDA ? await env.AGENDA.getWithMetadata('doc:' + id, { type: 'arrayBuffer' }) : null;
      if (!r || !r.value) return new Response('Este documento não está mais disponível (o link vale por 90 dias). Peça um novo à empresa.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      const nome = (r.metadata && r.metadata.nome) || 'documento.pdf';
      return new Response(r.value, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="' + nome + '"', 'Cache-Control': 'private, max-age=3600', 'X-Robots-Tag': 'noindex' } });
    }

    // 7.5 — Resposta do cliente por link (retirada, aprovação, preventiva): página simples servida pela própria ponte; o app busca as respostas novas
    // 7.7 — Fotos do produto: acha as fotos oficiais nas páginas onde o produto foi encontrado (fabricante, lojas) e entrega a foto para o app (o navegador sozinho é bloqueado pelos sites)
    if (rota === '/img/ping') return json({ img: true, versao: 1 });
    if (rota === '/img/achar' || rota === '/img/ver') {
      if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (req.method !== 'POST' || !liberada) return json({ erro: 'acesso negado' }, 403);
      let b = {}; try { b = await req.json(); } catch { }
      if (!empresa || !/^[a-z0-9-]{2,30}$/.test(b.sistema || '') || !(await usuarioOk(empresa, b.sistema, b.idToken))) return json({ erro: 'Sem permissão: entre no sistema da empresa.', detalhe: MOTIVO_USU }, 403);
      const okUrl = u => { try { const x = new URL(String(u)); return /^https?:$/.test(x.protocol) && !/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(x.hostname) ? x.href : ''; } catch { return ''; } };
      const UA = { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Mobile Safari/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9' };
      const comTempo = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tempo')), ms))]);
      if (rota === '/img/ver') {
        const u = okUrl(b.url); if (!u) return json({ erro: 'endereço inválido' }, 400);
        try { const r = await comTempo(fetch(u, { headers: { ...UA, Accept: 'image/*,*/*;q=0.5', Referer: new URL(u).origin + '/' }, redirect: 'follow' }), 12000);
          const ct = r.headers.get('content-type') || ''; if (!r.ok || !/^image\//.test(ct)) return json({ erro: 'não é imagem' }, 415);
          const buf = await r.arrayBuffer(); if (buf.byteLength > 8e6 || buf.byteLength < 800) return json({ erro: 'tamanho' }, 413);
          return new Response(buf, { headers: { ...cors, 'Content-Type': ct, 'Cache-Control': 'private, max-age=600' } }); } catch (e) { return json({ erro: 'falhou: ' + (e && e.message || e) }, 502); }
      }
      /* 7.13: página inicial de site (sem caminho) não tem fotos do produto — só a logomarca */
      const ehPagina = u => { try { const x = new URL(u); return x.pathname.replace(/\/+$/, '').length > 1 || x.search.length > 3; } catch { return false; } };
      const qRel = String(b.q || '').trim().length >= 3 ? imgRelevante(String(b.q)) : null;
      const pags = (Array.isArray(b.paginas) ? b.paginas : []).map(okUrl).filter(Boolean).filter(ehPagina).slice(0, 6), achadas = [], vistos = new Set(), precos = [], pinfo = [];
      const preco = (v, moeda, loja, url) => { const n = typeof v === 'number' ? v : parseFloat(String(v || '').replace(/[^\d.,]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); if (!(n > 0.5 && n < 1e6) || (moeda && !/BRL|R\$/i.test(moeda))) return; if (!precos.some(x => x.loja === loja)) precos.push({ loja, preco: Math.round(n * 100) / 100, url }); };
      const add = (u, base, origem) => { try { const x = new URL(String(u).replace(/&amp;/g, '&').trim(), base).href; if (!okUrl(x) || vistos.has(x) || /\.(svg|gif)(\?|$)|logo|sprite|icon|favicon|placeholder|banner/i.test(x)) return; vistos.add(x); achadas.push({ url: x, origem }); } catch { } };
      (Array.isArray(b.imagens) ? b.imagens : []).slice(0, 8).forEach(u => add(u, undefined, 'pesquisa'));
      await Promise.all(pags.map(async p => { try { const r = await comTempo(fetch(p, { headers: { ...UA, Accept: 'text/html' }, redirect: 'follow' }), 8000);
        /* 7.13: conta ao aplicativo se a página existe e para onde ela foi (endereço inventado costuma cair na página inicial ou na busca do site) */
        const fim = r.url || p, mlFim = /mercadoli[vb]re/.test(fim), okP = r.ok && ehPagina(fim) && (!mlFim || /ML[A-Z]-?\d{6,}/i.test(fim)) && !/\/(?:busca|search|s)\?|lista\.mercadoli/i.test(fim); pinfo.push({ u: p, final: fim, ok: okP });
        if (!r.ok || !okP) return; const h = (await r.text()).slice(0, 600000), base = r.url || p, host = new URL(base).hostname.replace(/^www\./, '');
        /* 7.14: a página precisa ser do produto pesquisado — o título (og:title / <title> / h1) tem que trazer o modelo */
        if (qRel) { const tit = [(/<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i.exec(h) || [])[1], (/<title[^>]*>([^<]{3,300})<\/title>/i.exec(h) || [])[1], (/<h1[^>]*>([\s\S]{3,400}?)<\/h1>/i.exec(h) || [])[1]].filter(Boolean).join(' ').replace(/<[^>]+>/g, ' ');
          if (!qRel(tit, '', fim)) { const pi = pinfo.find(x => x.u === p); if (pi) { pi.ok = false; pi.outro = tit.replace(/\s+/g, ' ').trim().slice(0, 120); } return; } }
        for (const m of h.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]*>/gi)) { const c = /content=["']([^"']+)["']/i.exec(m[0]); if (c) add(c[1], base, host); }
        for (const m of h.matchAll(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/gi)) add(m[1], base, host);
        /* 7.13: Mercado Livre — todas as fotos da galeria do anúncio (cada foto uma vez, no tamanho grande “-O”) */
        if (/mercadoli[vb]re|mlstatic/.test(host + ' ' + base)) { const ids = new Set(), gi = h.indexOf('ui-pdp-gallery'), hg = gi >= 0 ? h.slice(gi, gi + 120000) : h.slice(0, 250000); /* só a galeria do anúncio (não as recomendações de outros produtos mais abaixo) */ for (const m of hg.matchAll(/https?:\\?\/\\?\/http2\.mlstatic\.com\\?\/D_(?:NQ_NP_|Q_NP_|NP_)?(?:2X_)?([0-9]{5,}-[A-Z]{3}[0-9]+_[0-9]+)-[A-Z]\.(?:webp|jpg|jpeg|png)/gi)) { const id = m[1]; if (ids.has(id) || ids.size >= 10) continue; ids.add(id); add(`https://http2.mlstatic.com/D_NQ_NP_${id}-O.webp`, base, host); } }
        /* 7.13: outros sites — fotos ampliadas da galeria */
        for (const m of h.matchAll(/(?:data-zoom(?:-image)?|data-old-hires|data-large(?:-image)?|data-full(?:size)?)=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)["']/gi)) { if (achadas.length >= 12) break; add(m[1], base, host); }
        for (const m of h.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { const pega = o => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(pega); if (/Product/i.test(String(o['@type'] || ''))) { const of = [].concat(o.offers || []); for (const f of of) { if (!f) continue; preco(f.price != null ? f.price : f.lowPrice, f.priceCurrency, host, base); } const im = o.image; (Array.isArray(im) ? im : [im]).slice(0, 6).forEach(i => add(typeof i === 'string' ? i : i && (i.url || i.contentUrl), base, host)); } if (o['@graph']) pega(o['@graph']); }; pega(JSON.parse(m[1].trim())); } catch { } }
        if (!precos.some(x => x.loja === host)) { const a = /<meta[^>]+(?:property|itemprop)=["'](?:product:price:amount|og:price:amount|price)["'][^>]*content=["']([^"']+)["']/i.exec(h) || /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|itemprop)=["'](?:product:price:amount|og:price:amount|price)["']/i.exec(h); if (a) preco(a[1], '', host, base); }
      } catch { } }));
      /* 7.14: busca de imagens pelo nome/modelo quando as páginas não deram fotos suficientes */
      const q = String(b.q || '').replace(/\s+/g, ' ').trim().slice(0, 120); let busca = '';
      if (q.length >= 3 && achadas.length < 4) { try { const R = await imgBuscar(q, UA, comTempo); busca = R.fonte; for (const x of R.L) { if (achadas.length >= 16) break; add(x.url, undefined, x.origem || 'busca de imagens'); } } catch (e) { busca = 'falhou: ' + (e && e.message || e); } }
      return json({ imagens: achadas.slice(0, 16), precos: precos.slice(0, 8), paginas: pinfo, busca });
    }

    // 7.6 — Laudo pela empresa parceira: link para quem vai CONSERTAR preencher diagnóstico, solução, peças/serviços com valores e prazo.
    // A página mostra só o equipamento e o nº da nossa OS (nada do cliente). O app busca os laudos preenchidos.
    if (rota === '/lp/ping') return json({ lp: true, kv: !!env.AGENDA, versao: 1 });
    if (rota === '/lp/criar' || rota === '/lp/novas' || rota === '/lp/lidas') {
      if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (req.method !== 'POST' || !liberada) return json({ erro: 'acesso negado' }, 403);
      if (!env.AGENDA) return json({ erro: 'Falta ligar o KV AGENDA nesta ponte.' }, 500);
      let b = {}; try { b = await req.json(); } catch { }
      if (!empresa || !/^[a-z0-9-]{2,30}$/.test(b.sistema || '') || !(await usuarioOk(empresa, b.sistema, b.idToken))) return json({ erro: 'Sem permissão: entre no sistema da empresa.', detalhe: MOTIVO_USU }, 403);
      const cut = (v, n) => String(v || '').slice(0, n);
      if (rota === '/lp/criar') {
        const id = b64u(crypto.getRandomValues(new Uint8Array(18))), dias = Math.min(90, Math.max(1, +b.dias || 60)), e = b.equip || {};
        const r = { empresa, ref: cut(b.ref, 60), osNum: cut(b.osNum, 20), parcNome: cut(b.parcNome, 80), parcOs: cut(b.parcOs, 30), empNome: cut(b.empNome, 80), empTel: cut(b.empTel, 30),
          equip: { tipo: cut(e.tipo, 60), marca: cut(e.marca, 60), modelo: cut(e.modelo, 80), serie: cut(e.serie, 60), defeito: cut(e.defeito, 600), acessorios: cut(e.acessorios, 300), diag: cut(e.diag, 600) },
          servicos: (Array.isArray(b.servicos) ? b.servicos : []).map(x => cut(x, 120)).filter(Boolean).slice(0, 400),
          pre: (Array.isArray(b.pre) ? b.pre : []).slice(0, 40).map(i => ({ nome: cut(i.nome, 120), qtd: Math.max(1, +i.qtd || 1), valor: Math.max(0, Math.round((+i.valor || 0) * 100) / 100), ult: !!i.ult })).filter(i => i.nome),
          sug: Object.fromEntries(Object.entries(b.sug && typeof b.sug === 'object' ? b.sug : {}).slice(0, 400).map(([k, v]) => [cut(k, 120), Math.max(0, Math.round((+v || 0) * 100) / 100)]).filter(([k, v]) => k && v)), em: Date.now(), expira: Date.now() + dias * 864e5, laudo: null };
        await env.AGENDA.put('lp:' + id, JSON.stringify(r), { expirationTtl: dias * 86400 });
        return json({ id, url: url.origin + '/l/' + id });
      }
      if (rota === '/lp/novas') {
        const L = await env.AGENDA.list({ prefix: 'lpn:' + empresa + ':', limit: 100 }), out = [];
        for (const k of L.keys) { const id = k.name.split(':').pop(); const v = await env.AGENDA.get('lp:' + id); if (v) { const r = JSON.parse(v); if (r.laudo) out.push({ id, chave: k.name, ref: r.ref, laudo: r.laudo }); } else await env.AGENDA.delete(k.name); }
        return json({ laudos: out });
      }
      if (rota === '/lp/lidas') { for (const k of (b.chaves || []).slice(0, 100)) if (String(k).startsWith('lpn:' + empresa + ':')) await env.AGENDA.delete(String(k)); return json({ ok: true }); }
    }
    if (rota.startsWith('/l/')) {
      const id = rota.split('/')[2] || '', H = (t, s = 200) => new Response(t, { status: s, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' } });
      const v = /^[A-Za-z0-9_-]{20,40}$/.test(id) && env.AGENDA ? await env.AGENDA.get('lp:' + id) : null;
      const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const pagina = (tit, corpo) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(tit || 'Laudo')}</title><style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f4f5f7;color:#16181d;margin:0;padding:14px}main{max-width:620px;margin:0 auto;background:#fff;border-radius:14px;padding:18px;box-shadow:0 2px 10px rgba(0,0,0,.08)}h1{font-size:1.15rem;margin:0 0 4px}h2{font-size:1rem;margin:18px 0 6px}p{line-height:1.5}.m{color:#5b6270;font-size:.9rem}.box{background:#f4f6f9;border-radius:10px;padding:10px 12px;font-size:.92rem;line-height:1.5}label{display:block;font-size:.88rem;font-weight:600;margin:10px 0 4px}input,textarea,select{width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1px solid #d7dbe2;border-radius:10px}.it{display:grid;grid-template-columns:minmax(0,1fr) 62px 104px 36px;gap:6px;margin-bottom:6px;align-items:center}.it button{height:40px;border:1px solid #d7dbe2;background:#fff;border-radius:10px;font-size:1.1rem}.add{margin-top:4px;padding:10px 14px;border:1px dashed #9aa3b2;background:#fff;border-radius:10px;font:inherit;width:auto}.it .ul{grid-column:1/-1;color:#5b6270;font-size:.8rem;margin:-2px 0 4px}.tot{text-align:right;font-weight:700;margin-top:6px}button.env{width:100%;margin-top:16px;padding:14px;border:0;border-radius:10px;background:#1d4ed8;color:#fff;font-size:1rem;font-weight:600}.ok{background:#e8f6ee;border-radius:10px;padding:14px}@media(max-width:420px){.it{grid-template-columns:minmax(0,1fr) 52px 88px 34px}}</style></head><body><main>${corpo}</main></body></html>`;
      if (!v) return H(pagina('', '<h1>Link expirado</h1><p>Este link de laudo não vale mais. Fale com a empresa que enviou o equipamento.</p>'), 404);
      const r = JSON.parse(v), E = r.equip || {};
      if (req.method === 'POST') {
        let f; try { f = await req.formData(); } catch { f = new FormData(); }
        const g = (k, n) => String(f.get(k) || '').slice(0, n), nomes = f.getAll('in').map(x => String(x).slice(0, 120)), qs = f.getAll('iq'), vs = f.getAll('iv');
        const num = x => { const s = String(x || '').trim().replace(/[^\d,.-]/g, ''); const n = s.includes(',') ? +s.replace(/\./g, '').replace(',', '.') : +s; return isFinite(n) ? Math.round(n * 100) / 100 : 0; };
        const itens = nomes.map((n, i) => ({ nome: n.trim(), qtd: Math.max(1, num(qs[i]) || 1), valor: num(vs[i]) })).filter(i => i.nome).slice(0, 40);
        const conc = g('conclusao', 20);
        r.laudo = { diagnostico: g('diagnostico', 1500), solucao: g('solucao', 1500), conclusao: ['viavel', 'inviavel', 'semdefeito', 'aguardando'].includes(conc) ? conc : 'viavel', itens, prazo: /^\d{4}-\d{2}-\d{2}$/.test(g('prazo', 10)) ? g('prazo', 10) : '', obs: g('obs', 1000), por: g('por', 80), em: Date.now() };
        await env.AGENDA.put('lp:' + id, JSON.stringify(r), { expirationTtl: Math.max(60, Math.round((r.expira - Date.now()) / 1000)) });
        await env.AGENDA.put('lpn:' + r.empresa + ':' + Date.now() + ':' + id, '1', { expirationTtl: 60 * 60 * 24 * 30 });
        const tot = itens.reduce((s, i) => s + i.qtd * i.valor, 0);
        return H(pagina(r.empNome, `<h1>Laudo enviado. Obrigado!</h1><div class="ok"><b>${esc(r.empNome || 'A empresa')}</b> recebeu o laudo da OS nº <b>${esc(r.osNum)}</b>${itens.length ? ` · total ${tot.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}` : ''}.</div><p class="m">Se precisar corrigir, abra este link de novo, ajuste e envie outra vez.</p>`));
      }
      const L = r.laudo || {}, hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
      const SV = r.servicos || [], linha = (i = {}) => `<div class="it"><input name="in"${SV.length ? ' list="sv"' : ''} placeholder="${SV.length ? 'Serviço' : 'Peça ou serviço'}" value="${esc(i.nome)}"><input name="iq" inputmode="decimal" placeholder="Qtd" value="${esc(i.qtd || 1)}"><input name="iv" inputmode="decimal" placeholder="Valor R$" value="${i.valor ? esc(Number(i.valor).toFixed(2).replace('.', ',')) : ''}"><button type="button" onclick="this.parentNode.remove();t()" aria-label="Tirar">×</button>${i.ult ? '<small class="ul">Último valor cobrado</small>' : ''}</div>`;
      const eq = [E.tipo, E.marca, E.modelo].filter(Boolean).join(' ');
      return H(pagina(r.empNome, `<h1>Laudo do equipamento</h1><p class="m">${esc(r.empNome || '')} · <b>OS nº ${esc(r.osNum)}</b>${r.parcOs ? ` · sua OS nº ${esc(r.parcOs)}` : ''}</p>
        <div class="box"><b>${esc(eq || 'Equipamento')}</b>${E.serie ? `<br>Nº de série: ${esc(E.serie)}` : ''}${E.defeito ? `<br>Defeito relatado: ${esc(E.defeito)}` : ''}${E.acessorios ? `<br>Acessórios: ${esc(E.acessorios)}` : ''}${E.diag ? `<br>Nosso diagnóstico: ${esc(E.diag)}` : ''}</div>
        ${r.laudo ? '<p class="m">Você já enviou este laudo. Pode corrigir abaixo e enviar de novo.</p>' : ''}
        <form method="post"><h2>O que foi encontrado</h2><label>Diagnóstico</label><textarea name="diagnostico" rows="3" maxlength="1500">${esc(L.diagnostico)}</textarea>
        <label>Solução / serviço a fazer</label><textarea name="solucao" rows="3" maxlength="1500">${esc(L.solucao)}</textarea>
        <label>Conclusão</label><select name="conclusao">${[['viavel', 'Reparo viável'], ['inviavel', 'Reparo inviável'], ['semdefeito', 'Sem defeito encontrado'], ['aguardando', 'Aguardando peça']].map(([k, t]) => `<option value="${k}"${(L.conclusao || 'viavel') === k ? ' selected' : ''}>${t}</option>`).join('')}</select>
        <h2>Peças e serviços (seus valores)</h2>${SV.length ? `<p class="m" style="margin:0 0 8px">Toque no campo e escolha um serviço da lista; se não estiver nela, escreva o nome (entra como avulso).${Object.keys(r.sug || {}).length ? ' Os valores já preenchidos são os últimos que você nos cobrou: se não mudou, é só manter; se mudou, altere.' : ''}</p><datalist id="sv">${SV.map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : ''}<div id="its">${(L.itens && L.itens.length ? L.itens : (r.pre && r.pre.length ? r.pre : [{}])).map(linha).join('')}</div><button type="button" class="add" onclick="document.getElementById('its').insertAdjacentHTML('beforeend',L1);t()">＋ Adicionar item</button><div class="tot" id="tot"></div>
        <label>Prazo para ficar pronto</label><input type="date" name="prazo" min="${hoje}" value="${esc(L.prazo)}">
        <label>Observações (opcional)</label><textarea name="obs" rows="2" maxlength="1000">${esc(L.obs)}</textarea>
        <label>Quem preencheu</label><input name="por" maxlength="80" value="${esc(L.por)}" placeholder="Seu nome">
        <button class="env" type="submit">Enviar laudo</button></form>${r.empTel ? `<p class="m">Dúvidas: ${esc(r.empTel)} · cite a OS nº ${esc(r.osNum)}</p>` : ''}
        <script>var L1=${JSON.stringify(linha())};function n(x){x=String(x||'').trim();if(x.indexOf(',')>=0)x=x.replace(/\\./g,'').replace(',','.');x=parseFloat(x);return isFinite(x)?x:0}function t(){var s=0;document.querySelectorAll('#its .it').forEach(function(d){var i=d.querySelectorAll('input');s+=(n(i[1].value)||1)*n(i[2].value)});document.getElementById('tot').textContent=s?'Total: '+s.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):''}var SUG=${JSON.stringify(r.sug || {}).replace(/</g, '\\u003c')};document.getElementById('its').addEventListener('input',t);document.getElementById('its').addEventListener('change',function(e){var x=e.target;if(x.name!=='in')return;var v=x.parentNode.querySelectorAll('input')[2];var s=SUG[x.value.trim()];if(s&&!v.value){v.value=s.toFixed(2).replace('.',',');v.title='Último valor cobrado';var u=x.parentNode.querySelector('.ul');if(!u)x.parentNode.insertAdjacentHTML('beforeend','<small class="ul">Último valor cobrado</small>');t()}});t()</script>`));
    }

    if (rota === '/resp/ping') return json({ resp: true, kv: !!env.AGENDA, versao: 1 });
    if (rota === '/resp/criar' || rota === '/resp/novas' || rota === '/resp/lidas') {
      if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (req.method !== 'POST' || !liberada) return json({ erro: 'acesso negado' }, 403);
      if (!env.AGENDA) return json({ erro: 'Falta ligar o KV AGENDA nesta ponte.' }, 500);
      let b = {}; try { b = await req.json(); } catch { }
      if (!empresa || !/^[a-z0-9-]{2,30}$/.test(b.sistema || '') || !(await usuarioOk(empresa, b.sistema, b.idToken))) return json({ erro: 'Sem permissão: entre no sistema da empresa.', detalhe: MOTIVO_USU }, 403);
      if (rota === '/resp/criar') {
        const tipo = String(b.tipo || ''); if (!['retirada', 'aprovacao', 'preventiva', 'parcpronto'].includes(tipo)) return json({ erro: 'tipo inválido' }, 400);
        const id = b64u(crypto.getRandomValues(new Uint8Array(18))), dias = Math.min(60, Math.max(1, +b.dias || 30));
        const r = { empresa, tipo, ref: String(b.ref || '').slice(0, 60), col: b.col === 'orcamentos' ? 'orcamentos' : 'os', titulo: String(b.titulo || '').slice(0, 160), cliente: String(b.cliente || '').slice(0, 80), empNome: String(b.empNome || '').slice(0, 80), empTel: String(b.empTel || '').slice(0, 30), em: Date.now(), expira: Date.now() + dias * 864e5, resposta: null };
        await env.AGENDA.put('rsp:' + id, JSON.stringify(r), { expirationTtl: dias * 86400 });
        return json({ id, url: url.origin + '/r/' + id });
      }
      if (rota === '/resp/novas') {
        const L = await env.AGENDA.list({ prefix: 'rspn:' + empresa + ':', limit: 100 }), out = [];
        for (const k of L.keys) { const id = k.name.split(':').pop(); const v = await env.AGENDA.get('rsp:' + id); if (v) { const r = JSON.parse(v); if (r.resposta) out.push({ id, chave: k.name, tipo: r.tipo, ref: r.ref, col: r.col, resposta: r.resposta }); } else await env.AGENDA.delete(k.name); }
        return json({ respostas: out });
      }
      if (rota === '/resp/lidas') { for (const k of (b.chaves || []).slice(0, 100)) if (String(k).startsWith('rspn:' + empresa + ':')) await env.AGENDA.delete(String(k)); return json({ ok: true }); }
    }
    /* v7.9: navegador da equipe */
    const eqChave = async () => { let k = await env.AGENDA.get('eqkey'); if (!k) { k = b64u(crypto.getRandomValues(new Uint8Array(32))); await env.AGENDA.put('eqkey', k); } return crypto.subtle.importKey('raw', new TextEncoder().encode(k), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); };
    const eqAssina = async t => b64u(await crypto.subtle.sign('HMAC', await eqChave(), new TextEncoder().encode(t)));
    const eqLer = async (emp) => { try { const ck = req.headers.get('Cookie') || '', m = ck.match(new RegExp('(?:^|;\\s*)beq_' + emp + '=([^;]+)')); if (!m) return ''; const [p, sg] = m[1].split('.'); if (!p || !sg || (await eqAssina(p)) !== sg) return ''; const o = JSON.parse(new TextDecoder().decode(b64uDec(p))); return o && o.e === emp && o.x > Date.now() ? String(o.n || 'Equipe') : ''; } catch { return ''; } };
    if (rota === '/eq/codigo') {
      if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (req.method !== 'POST' || !liberada) return json({ erro: 'acesso negado' }, 403);
      if (!env.AGENDA) return json({ erro: 'Falta ligar o KV AGENDA nesta ponte.' }, 500);
      let b = {}; try { b = await req.json(); } catch { }
      if (!empresa || !/^[a-z0-9-]{2,30}$/.test(b.sistema || '') || !(await usuarioOk(empresa, b.sistema, b.idToken))) return json({ erro: 'Sem permissão: entre no sistema da empresa.', detalhe: MOTIVO_USU }, 403);
      const cod = b64u(crypto.getRandomValues(new Uint8Array(15))); await env.AGENDA.put('eqc:' + cod, JSON.stringify({ e: empresa, n: String(b.nome || 'Equipe').slice(0, 60), emp: String(b.empNome || '').slice(0, 80) }), { expirationTtl: 300 });
      return json({ url: url.origin + '/eq/m/' + cod });
    }
    if (rota === '/eq/ping') return json({ eq: true, versao: 1 });
    if (rota.startsWith('/eq/m/')) {
      const cod = rota.split('/')[3] || '', H = (t, s = 200, ex = {}) => new Response(t, { status: s, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store', ...ex } });
      const pg = c => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Navegador da equipe</title><style>body{font-family:system-ui,sans-serif;background:#f4f5f7;color:#16181d;margin:0;padding:16px}main{max-width:460px;margin:0 auto;background:#fff;border-radius:14px;padding:20px;box-shadow:0 2px 10px rgba(0,0,0,.06)}.ok{background:#e8f6ee;border:1px solid #9fd8b5;border-radius:10px;padding:12px}</style></head><body><main>${c}</main></body></html>`;
      const v = /^[A-Za-z0-9_-]{15,30}$/.test(cod) && env.AGENDA ? await env.AGENDA.get('eqc:' + cod) : null;
      if (!v) return H(pg('<h1>Código vencido</h1><p>Volte ao aplicativo e toque de novo em “Marcar este navegador”.</p>'), 404);
      await env.AGENDA.delete('eqc:' + cod); const o = JSON.parse(v), p = b64u(new TextEncoder().encode(JSON.stringify({ e: o.e, n: o.n, x: Date.now() + 365 * 864e5 }))), sg = await eqAssina(p);
      const es = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      return H(pg(`<h1>Pronto!</h1><div class="ok">Este navegador ficou marcado como da equipe${o.emp ? ' de <b>' + es(o.emp) + '</b>' : ''} (<b>${es(o.n)}</b>).</div><p>Quando um link de resposta (aprovação, retirada…) for aberto <b>neste navegador</b>, a página vai perguntar se você está respondendo em nome do cliente, e o aplicativo registra o seu nome.</p><p style="color:#666;font-size:.9em">Pode fechar esta aba.</p>`), 200, { 'Set-Cookie': `beq_${o.e}=${p}.${sg}; Path=/; Max-Age=${365 * 86400}; Secure; HttpOnly; SameSite=Lax` });
    }
    if (rota.startsWith('/r/')) {
      const id = rota.split('/')[2] || '', H = (t, s = 200) => new Response(t, { status: s, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' } });
      const v = /^[A-Za-z0-9_-]{20,40}$/.test(id) && env.AGENDA ? await env.AGENDA.get('rsp:' + id) : null;
      const esc = t => String(t || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const pagina = (emp, corpo) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(emp || 'Resposta')}</title><style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f4f5f7;color:#16181d;margin:0;padding:16px}main{max-width:460px;margin:0 auto;background:#fff;border-radius:14px;padding:20px;box-shadow:0 2px 10px rgba(0,0,0,.08)}h1{font-size:1.15rem;margin:0 0 4px}p{line-height:1.5}.m{color:#5b6270;font-size:.92rem}label{display:flex;gap:10px;align-items:center;border:1px solid #d7dbe2;border-radius:10px;padding:12px;margin:8px 0;font-size:1rem;cursor:pointer}input[type=date],textarea{width:100%;box-sizing:border-box;font:inherit;padding:10px;border:1px solid #d7dbe2;border-radius:10px;margin-top:6px}button{width:100%;margin-top:14px;padding:14px;border:0;border-radius:10px;background:#1d4ed8;color:#fff;font-size:1rem;font-weight:600}.ok{background:#e8f6ee;border-radius:10px;padding:14px}</style></head><body><main>${corpo}</main></body></html>`;
      if (!v) return H(pagina('', '<h1>Link expirado</h1><p>Este link de resposta não vale mais. Responda pelo WhatsApp da empresa, por favor.</p>'), 404);
      const r = JSON.parse(v), eqNome = await eqLer(r.empresa);
      const OPC = { retirada: [['data', 'Vou buscar no dia:'], ['ja', 'Já busquei'], ['falar', 'Preciso falar com vocês']], aprovacao: [['aprova', 'Aprovo o serviço'], ['nao', 'Não aprovo'], ['duvida', 'Tenho uma dúvida']], preventiva: [['data', 'Quero agendar para o dia:'], ['nao', 'Agora não'], ['falar', 'Quero falar com vocês']], parcpronto: [['pronto', 'Equipamento pronto para devolução'], ['duvida', 'Tenho uma dúvida']] }[r.tipo] || [];
      const PERG = { retirada: 'Quando você vem buscar o seu equipamento?', aprovacao: 'Você aprova o serviço?', preventiva: 'Vamos agendar a manutenção preventiva?', parcpronto: 'O equipamento já está pronto para devolução?' }[r.tipo] || 'Sua resposta';
      if (req.method === 'POST') {
        let f; try { f = await req.formData(); } catch { f = new FormData(); }
        const esc1 = String(f.get('escolha') || ''), data = String(f.get('data') || ''), texto = String(f.get('texto') || '').slice(0, 600);
        if (!OPC.some(o => o[0] === esc1)) return H(pagina(r.empNome, '<h1>Escolha uma opção</h1><p><a href="">Voltar</a></p>'), 400);
        if (esc1 === 'data' && !/^\d{4}-\d{2}-\d{2}$/.test(data)) return H(pagina(r.empNome, '<h1>Escolha a data</h1><p>Toque em voltar e escolha o dia no calendário.</p>'), 400);
        r.resposta = { escolha: esc1, data: esc1 === 'data' ? data : '', texto, em: Date.now(), ...(eqNome ? { navEquipe: eqNome, ...(f.get('emnome') === '1' ? { porEquipe: eqNome } : {}) } : {}) };
        await env.AGENDA.put('rsp:' + id, JSON.stringify(r), { expirationTtl: Math.max(60, Math.round((r.expira - Date.now()) / 1000)) });
        await env.AGENDA.put('rspn:' + r.empresa + ':' + Date.now() + ':' + id, '1', { expirationTtl: 60 * 60 * 24 * 30 });
        const txt = OPC.find(o => o[0] === esc1)[1].replace(/:$/, '') + (esc1 === 'data' ? ' ' + data.split('-').reverse().join('/') : '');
        if (r.resposta.porEquipe) return H(pagina(r.empNome, `<h1>Registrado</h1><div class="ok">Resposta <b>${esc(txt)}</b> registrada em nome do cliente por <b>${esc(eqNome)}</b>.</div>`));
        return H(pagina(r.empNome, `<h1>Obrigado${r.cliente ? ', ' + esc(r.cliente.split(' ')[0]) : ''}!</h1><div class="ok"><b>${esc(r.empNome || 'A empresa')}</b> recebeu a sua resposta: <b>${esc(txt)}</b>.</div><p class="m">Se mudar de ideia, abra este link de novo e responda outra vez.</p>`));
      }
      const hoje = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10), ja = r.resposta;
      return H(pagina(r.empNome, `<h1>${esc(r.empNome || 'Resposta')}</h1><p class="m">${esc(r.titulo)}</p><p><b>${esc(PERG)}</b></p>${ja ? '<p class="m">Você já respondeu. Pode mudar a resposta abaixo.</p>' : ''}<form method="post">${eqNome ? `<div style="background:#fff7e0;border:1px solid #f0c96a;border-radius:10px;padding:10px 12px;margin:0 0 12px">🔒 Este navegador é da <b>equipe</b> (${esc(eqNome)}).<br><label style="margin-top:6px"><input type="checkbox" name="emnome" value="1" checked> Estou respondendo <b>em nome do cliente</b> (fica registrado o meu nome)</label></div>` : ''}${OPC.map(([k, t], i) => `<label><input type="radio" name="escolha" value="${k}"${i === 0 ? ' checked' : ''}> ${esc(t)}</label>${k === 'data' ? `<input type="date" name="data" min="${hoje}">` : ''}`).join('')}<p class="m" id="rot" style="margin-bottom:0">Quer deixar um recado? (opcional)</p><textarea id="txt" name="texto" rows="3" maxlength="600"></textarea><button type="submit">Enviar resposta</button></form><script>(function(){var t=document.getElementById("txt"),p=document.getElementById("rot");function f(){var n=document.querySelector("input[name=escolha]:checked");var c=!!n&&n.value==="nao";p.textContent=c?"Por que você vai cancelar? Conte o motivo para nós.":"Quer deixar um recado? (opcional)";t.required=c;}document.querySelectorAll("input[name=escolha]").forEach(function(x){x.addEventListener("change",f)});f();})();</script>${r.empTel ? `<p class="m">Dúvidas: ${esc(r.empTel)}</p>` : ''}`));
    }

    // Agenda Google da empresa
    if (rota.startsWith('/google/')) {
      if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (!env.GOOGLE_ID || !env.GOOGLE_SECRET || !env.AGENDA) return json({ erro: 'Falta configurar a agenda Google na ponte (segredos GOOGLE_ID e GOOGLE_SECRET e o KV AGENDA — manual da nuvem, passo A5).', code: 'sem-google' });
      if (rota === '/google/inicio' && req.method === 'POST' && liberada) {
        let b = {}; try { b = await req.json(); } catch { }
        if (!empresa || !sistemaOk(b.sistema) || !(await usuarioOk(empresa, b.sistema, b.idToken))) return json({ erro: 'Entre no sistema da empresa antes de ligar a agenda.', detalhe: MOTIVO_USU }, 403);
        const volta = String(b.volta || ''); if (!volta.startsWith(ORIGENS[0] + '/')) return json({ erro: 'endereço de volta inválido' }, 400);
        const est = b64u(new TextEncoder().encode(JSON.stringify({ e: empresa, s: b.sistema, v: volta, t: Date.now() })));
        const state = est + '.' + await assinar(est, env.GOOGLE_SECRET);
        const p = new URLSearchParams({ client_id: env.GOOGLE_ID, redirect_uri: url.origin + '/google/retorno', response_type: 'code', scope: 'https://www.googleapis.com/auth/contacts https://www.googleapis.com/auth/drive.file openid email', access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state });
        const e = await empresaCfg(empresa, b.sistema); if (e.login) p.set('login_hint', e.login);
        return json({ url: 'https://accounts.google.com/o/oauth2/v2/auth?' + p });
      }
      if (rota === '/google/retorno' && req.method === 'GET') {
        const [est, sig] = String(url.searchParams.get('state') || '').split('.');
        let st = null; try { if (est && sig === await assinar(est, env.GOOGLE_SECRET)) st = JSON.parse(new TextDecoder().decode(de64u(est))); } catch { }
        if (!st || Date.now() - st.t > 15 * 60e3) return new Response('Pedido vencido. Volte ao sistema e toque de novo em Ligar agenda do Google.', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        const volta = (ok, msg) => Response.redirect(st.v + '#google=' + (ok ? 'ok' : 'erro') + (msg ? '&msg=' + encodeURIComponent(msg) : ''), 302);
        if (!url.searchParams.get('code')) return volta(false, 'autorização cancelada');
        const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: env.GOOGLE_ID, client_secret: env.GOOGLE_SECRET, redirect_uri: url.origin + '/google/retorno', grant_type: 'authorization_code' }) });
        const j = await r.json(); if (!j.refresh_token) return volta(false, 'o Google não liberou o acesso permanente; tente de novo');
        let email = ''; try { email = JSON.parse(new TextDecoder().decode(de64u(j.id_token.split('.')[1]))).email || ''; } catch { }
        const e = await empresaCfg(st.e, st.s);
        if (e.login && email && email.toLowerCase() !== String(e.login).toLowerCase()) return volta(false, 'entre com o Gmail da empresa (' + e.login + '), não com ' + email);
        await env.AGENDA.put('rt:' + st.e, JSON.stringify({ rt: await cifrar(j.refresh_token, env.GOOGLE_SECRET), email, em: Date.now(), drive: /drive\.file/.test(j.scope || '') }));
        CACHE_TOK.delete(st.e); return volta(true);
      }
      if (rota === '/google/api' && req.method === 'POST' && liberada) {
        let b = {}; try { b = await req.json(); } catch { }
        if (!empresa || !sistemaOk(b.sistema) || !(await usuarioOk(empresa, b.sistema, b.idToken))) return json({ erro: 'Sem permissão: entre no sistema da empresa.', detalhe: MOTIVO_USU }, 403);
        try { return json(await agenda(env, empresa, String(b.acao || ''), b.dados || {})); } catch (x) { return json({ erro: String(x.message || x) }, 502); }
      }
      return json({ erro: 'rota inválida' }, 404);
    }

    // Senha mestre do desenvolvedor: confere aqui, sem a senha ir para o código do aplicativo
    if (url.pathname.replace(/\/+$/, '') === '/mestre') {
      if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (req.method !== 'POST' || !liberada) return json({ mestre: true, ok: false }, 403);
      if (!env.MESTRE) return json({ mestre: true, ok: false, falta: true });
      let senha = '';
      try { senha = String((await req.json()).senha || ''); } catch { }
      const x = await senhaMestre(env, 'ip:' + (req.headers.get('CF-Connecting-IP') || 'sem'), senha);
      return json({ mestre: true, ok: x.ok, bloqueado: !!x.bloqueado || x.restam === 0, min: x.min || 30 });
    }

    // v7.17 — Imprimir de fora da loja. impd:EMPRESA:pc:id = documento embaralhado · imps:EMPRESA:pc = sinal de “tem pedido novo” · impr:EMPRESA:id = resultado
    if (rota === '/imp/ping') return json({ imp: true, kv: !!env.AGENDA, versao: 1 });
    if (rota.startsWith('/imp/')) {
      const corsI = { ...cors, 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Max-Age': '86400' };
      const jsonI = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { ...corsI, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
      if (req.method === 'OPTIONS') return new Response(null, { headers: corsI });
      if (!env.AGENDA) return jsonI({ erro: 'Falta ligar o KV AGENDA nesta ponte.' }, 500);
      const q = k => url.searchParams.get(k) || '', pc = q('pc'), id = q('id'), pcOk = /^[0-9a-f]{16}$/.test(pc), idOk = /^[0-9a-f]{32}$/.test(id), sis = q('sistema');
      if (!empresa) return jsonI({ erro: 'empresa inválida' }, 400);
      if (!(segBanco(env) || env.GOOGLE_SECRET || chave)) return jsonI({ erro: 'Falta o segredo MESTRE nesta ponte.' }, 500);
      const assinaPc = async () => { if (!IMP_CHAVE) { const seg = segBanco(env) || env.GOOGLE_SECRET || chave; if (!seg) throw new Error('sem segredo'); IMP_CHAVE = await crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('bancada-imp|' + seg)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']); } return b64u(await crypto.subtle.sign('HMAC', IMP_CHAVE, new TextEncoder().encode('imp|' + empresa + '|' + pc))); };
      /* aparelhos da empresa: precisam estar dentro do sistema */
      if (rota === '/imp/registrar' || rota === '/imp/enviar' || rota === '/imp/cancelar') {
        if (req.method !== 'POST' || !liberada) return jsonI({ erro: 'acesso negado' }, 403);
        if (!pcOk || (rota !== '/imp/registrar' && !idOk)) return jsonI({ erro: 'pedido inválido' }, 400);
        const tk = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
        if (!/^[a-z0-9-]{2,30}$/.test(sis) || !(await usuarioOk(empresa, sis, tk))) return jsonI({ erro: 'Sem permissão: entre no sistema da empresa.', detalhe: MOTIVO_USU }, 403);
        if (rota === '/imp/registrar') return jsonI({ ok: true, tok: await assinaPc() });
        const kd = 'impd:' + empresa + ':' + pc + ':' + id;
        if (rota === '/imp/cancelar') { await env.AGENDA.delete(kd); return jsonI({ ok: true }); }
        const doc = await req.arrayBuffer(); if (doc.byteLength < 30 || doc.byteLength > 8e6) return jsonI({ erro: 'documento vazio ou grande demais' }, 400);
        await env.AGENDA.put(kd, doc, { expirationTtl: 3600 });
        const ks = 'imps:' + empresa + ':' + pc; let ids = []; try { ids = JSON.parse((await env.AGENDA.get(ks, { cacheTtl: 30 })) || '{}').ids || []; } catch { }
        ids = [...ids.filter(x => x && x[0] !== id && Date.now() - x[1] < 40 * 60e3), [id, Date.now()]].slice(-20);
        await env.AGENDA.put(ks, JSON.stringify({ s: Date.now().toString(36) + id.slice(0, 6), ids }), { expirationTtl: 3600 });
        return jsonI({ ok: true });
      }
      /* resultado: o código do pedido é aleatório, só quem mandou sabe */
      if (rota === '/imp/res' && req.method === 'GET') { if (!idOk) return jsonI({ erro: 'pedido inválido' }, 400); const v = await env.AGENDA.get('impr:' + empresa + ':' + id, { cacheTtl: 30 }); return jsonI(v ? { pronto: true, ...JSON.parse(v) } : { pronto: false }); }
      /* programa do computador da loja */
      if (!pcOk || !(await iguais(String(req.headers.get('X-Bancada-Pc') || ''), await assinaPc()))) return jsonI({ erro: 'computador não reconhecido', code: 'pc' }, 403);
      if (rota === '/imp/ver' && req.method === 'GET') {
        const g = JSON.parse((await env.AGENDA.get('imps:' + empresa + ':' + pc, { cacheTtl: 30 })) || '{}'), s = g.s || '-';
        if (q('s') && q('s') === s) return jsonI({ s, ids: [] });
        const pre = 'impd:' + empresa + ':' + pc + ':', L = await env.AGENDA.list({ prefix: pre, limit: 50 });
        return jsonI({ s, ids: [...new Set([...(g.ids || []).map(x => x[0]), ...L.keys.map(k => k.name.slice(pre.length))])] });
      }
      if (rota === '/imp/doc' && req.method === 'GET' && idOk) { const v = await env.AGENDA.get('impd:' + empresa + ':' + pc + ':' + id, { type: 'arrayBuffer', cacheTtl: 30 }); return v ? new Response(v, { headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' } }) : jsonI({ erro: 'não achei' }, 404); }
      if (rota === '/imp/feito' && req.method === 'POST' && idOk) { let b = {}; try { b = await req.json(); } catch { }
        await env.AGENDA.put('impr:' + empresa + ':' + id, JSON.stringify({ ok: !!b.ok, erro: String(b.erro || '').slice(0, 200), em: Date.now() }), { expirationTtl: 3600 }); await env.AGENDA.delete('impd:' + empresa + ':' + pc + ':' + id); return jsonI({ ok: true }); }
      return jsonI({ erro: 'rota inválida' }, 404);
    }

    // v7.8 — Pesquisa em segundo plano: o aplicativo busca a resposta que a ponte terminou e guardou
    if (rota === '/job/ping') return json({ job: true, kv: !!env.AGENDA, versao: 1 });
    if (rota === '/job/ver') {
      if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (req.method !== 'POST' || !liberada || !chave || !env.AGENDA) return json({ job: true, ok: false }, 403);
      let b = {}; try { b = await req.json(); } catch { }
      const id = String(b.job || ''); if (!/^[A-Za-z0-9_-]{16,64}$/.test(id)) return json({ job: true, ok: false }, 400);
      const v = await env.AGENDA.get('job:' + empresa + ':' + id); if (!v) return json({ job: true, ok: false });
      try { return json({ job: true, ok: true, ...JSON.parse(v) }); } catch { return json({ job: true, ok: false }); }
    }

    // v7.18 — Uso da IA: pedidos do dia, modelos sem cota e gasto do mês na chave paga (só números; nenhuma chave sai daqui)
    if (rota === '/ia/uso') {
      if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
      if (!liberada || !chave) return json({ ok: false }, 403);
      const cota = await cotaLer(env, empresa), ms = [...new Set((await modelosLista(chave, empresa)))], uso = await lerKV(env, 'iauso:' + empresa + ':' + diaGoogle(), { n: 0, por: {} }), pg = await lerKV(env, 'iapago:' + empresa + ':' + mesBR(), { n: 0, usd: 0 });
      return json({ ok: true, versao: PONTE_VERSAO, kv: !!env.AGENDA, hoje: uso.n, por: uso.por, renova: cotaRenova(), modelos: ms.map(m => ({ m, por: cota[m] ? cota[m].por : '', ate: cota[m] ? cota[m].ate : 0 })), paga: { ligada: !!env['KEY_' + empresa + '_PAGA'], n: pg.n, usd: pg.usd } });
    }

    // Teste: abra o endereço da ponte no navegador, com ?empresa=CODIGO no final
    if (req.method === 'GET') {
      const txt = (!empresa
        ? 'Ponte funcionando. Para testar uma empresa, acrescente ?empresa=CODIGO ao endereço.'
        : chave
          ? 'Ponte funcionando: chave da empresa ' + empresa + ' configurada.'
          : 'FALTA o segredo KEY_' + empresa + ' nesta ponte.')
        + '\n' + await (async () => { const p = String(env.MODELO || MODELO_PADRAO); let a = null; try { a = empresa && env.AGENDA ? JSON.parse((await env.AGENDA.get('modelo:' + empresa)) || 'null') : null; } catch { } return 'Modelo da IA: ' + p + (env.MODELO ? '' : ' (automático: sempre o Flash mais novo)') + (a && a.de === p ? ' — trocado sozinho para ' + a.nome + ' em ' + new Date(a.em).toLocaleDateString('pt-BR') : '') + await (async () => { let t = null; try { t = empresa && env.AGENDA ? JSON.parse((await env.AGENDA.get('modelo-tmp:' + empresa)) || 'null') : null; } catch { } return t && t.de === p ? ' — por 1 hora usando ' + t.nome + ' (o principal estava sobrecarregado ou sem limite)' : ''; })() + ' · ponte versão ' + PONTE_VERSAO + '.'; })()
        + '\n' + (empresa ? (env['KEY_' + empresa + '_PAGA'] ? 'Opção paga da IA: chave configurada (só é usada quando a pessoa confirma).' : 'Opção paga da IA: não configurada (segredo KEY_' + empresa + '_PAGA).') : 'Opção paga da IA: acrescente ?empresa=CODIGO para ver.')
        + '\n' + (env.MESTRE ? 'Senha mestre: configurada.' : 'Senha mestre: FALTA o segredo MESTRE.')
        + '\n' + (env.AGENDA ? 'Pesquisa em segundo plano: ok (versão 7.12).' : 'Pesquisa em segundo plano: FALTA o KV AGENDA.')
        + '\n' + (env.AGENDA ? 'Imprimir de fora da loja: ok (versão 7.17).' : 'Imprimir de fora da loja: FALTA o KV AGENDA.')
        + '\n' + (env.AGENDA ? 'Documentos por link (PDF no WhatsApp): ok.' : 'Documentos por link: FALTA o KV AGENDA.')
        + '\n' + (env.AGENDA && (env.BANCO_SEGREDO || env.MESTRE) ? 'Boleto bancário: pronto para guardar as chaves dos bancos (versão 6).' : 'Boleto bancário: FALTA o KV AGENDA ou o segredo BANCO_SEGREDO/MESTRE.')
        + '\n' + (env.GOOGLE_ID && env.GOOGLE_SECRET && env.AGENDA ? 'Agenda Google: configurada.' : 'Agenda Google: FALTA ' + [!env.GOOGLE_ID && 'GOOGLE_ID', !env.GOOGLE_SECRET && 'GOOGLE_SECRET', !env.AGENDA && 'o KV AGENDA'].filter(Boolean).join(', ') + '.');
      return new Response(txt, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (req.method !== 'POST' || !liberada || !chave) {
      return new Response('Acesso negado', { status: 403, headers: cors });
    }

    let corpo;
    try { corpo = await req.json(); }
    catch { return new Response('Pedido inválido', { status: 400, headers: cors }); }

    /* v7.8: com ?job=, a resposta também fica guardada (1 hora) — e a ponte termina a pergunta mesmo se o aplicativo for fechado */
    const job = url.searchParams.get('job') || '', guardar = /^[A-Za-z0-9_-]{16,64}$/.test(job) && env.AGENDA;
    /* 7.18: chave paga — só com o pedido expresso do aplicativo, o login da empresa conferido e dentro do limite do mês */
    const pgto = corpo.bancadaPago, login = corpo.bancadaLogin || {}; delete corpo.bancadaPago; delete corpo.bancadaLogin; let chaveUso = chave;
    if (pgto) {
      chaveUso = env['KEY_' + empresa + '_PAGA'] || ''; if (!chaveUso) return json({ error: { code: 402, status: 'SEM_PAGA', message: 'A chave paga (KEY_' + empresa + '_PAGA) não está nesta ponte.' } }, 402);
      if (!env.AGENDA) return json({ error: { code: 402, status: 'SEM_CONTROLE', message: 'Sem o KV AGENDA não dá para controlar o gasto do mês.' } }, 402);
      if (!/^[a-z0-9-]{2,30}$/.test(login.sistema || '') || !(await usuarioOk(empresa, login.sistema, login.idToken))) return json({ error: { code: 401, status: 'LOGIN', message: 'Entre no sistema da empresa para usar a opção paga. ' + MOTIVO_USU } }, 401);
      const max = +pgto.max || 0, g = await lerKV(env, 'iapago:' + empresa + ':' + mesBR(), { usd: 0 }); if (!(max > 0) || g.usd >= max) return json({ error: { code: 402, status: 'LIMITE', message: 'O limite do mês da opção paga foi atingido.' } }, 402);
    }
    const pIA = chamarIA(env, empresa, chaveUso, corpo, !!pgto);
    if (guardar && ctx && ctx.waitUntil) ctx.waitUntil(pIA.then(ia => ia && ia.r && ia.r.status === 200 ? env.AGENDA.put('job:' + empresa + ':' + job, JSON.stringify({ st: 200, t: ia.t, modelo: ia.modelo || '', auto: !!ia.auto, usd: ia.usd || 0, em: Date.now() }), { expirationTtl: 3600 }) : null).catch(() => { }));
    const ia = await pIA;
    return new Response(ia.t, {
      status: ia.r.status,
      headers: { ...cors, 'Content-Type': 'application/json', 'X-Bancada-Modelo': ia.modelo, 'X-Bancada-Modelo-Auto': ia.auto ? '1' : '0', 'X-Bancada-Usd': String(ia.usd || 0) }
    });
  }
};

/* 7.14: busca de imagens do produto pelo nome/modelo. Bing Imagens (cada resultado traz murl = foto, purl = página, t = título);
   se falhar, DuckDuckGo Imagens. Só fica a imagem cujo título/foto/página traz o código do modelo (palavra com letra e número, ex.: SD-638D);
   sem código no nome, pelo menos metade das palavras do nome precisam estar no título. */
function imgRelevante(q) {
  const nz = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const pal = nz(q).split(/[^a-z0-9-]+/).filter(Boolean);
  const cods = [...new Set(pal.filter(w => /[a-z]/.test(w) && /\d/.test(w) && w.replace(/-/g, '').length >= 3).map(w => w.replace(/-/g, '')))];
  const fortes = pal.filter(w => w.length >= 4 && !/^(com|para|sem|tipo|modelo|produto)$/.test(w));
  return (titulo, url, pag) => { const t = nz(titulo) + ' ' + nz(decodeURIComponent(String(url || ''))) + ' ' + nz(decodeURIComponent(String(pag || ''))), tj = t.replace(/[^a-z0-9]/g, '');
    if (cods.length) return cods.some(c => tj.includes(c));
    if (!fortes.length) return false; return fortes.filter(w => t.includes(w)).length >= Math.ceil(fortes.length / 2); };
}
function imgDeBing(h) {
  const L = []; const des = s => s.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  for (const m of h.matchAll(/\sm=("|')(\{[^"']*?murl[^"']*?\})\1/g)) { try { const o = JSON.parse(des(m[2])); if (o && o.murl) L.push({ url: o.murl, pag: o.purl || '', titulo: o.t || o.desc || '' }); } catch { } }
  return L;
}
async function imgBuscar(q, UA, comTempo) {
  const ok = imgRelevante(q), dom = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const filtra = L => { const vistos = new Set(), R = []; for (const x of L) { if (!/^https:\/\//i.test(x.url) || /\.(svg|gif)(\?|$)/i.test(x.url) || vistos.has(x.url) || !ok(x.titulo, x.url, x.pag)) continue; vistos.add(x.url); R.push({ url: x.url, origem: dom(x.pag) || dom(x.url) }); if (R.length >= 12) break; } return R; };
  try { const r = await comTempo(fetch('https://www.bing.com/images/search?q=' + encodeURIComponent(q) + '&form=HDRSC2&first=1&setlang=pt-BR&cc=BR', { headers: { ...UA, Accept: 'text/html' } }), 9000);
    if (r.ok) { const R = filtra(imgDeBing(await r.text())); if (R.length) return { fonte: 'bing', L: R }; } } catch { }
  try { const p = await comTempo(fetch('https://duckduckgo.com/?q=' + encodeURIComponent(q) + '&iax=images&ia=images', { headers: { ...UA, Accept: 'text/html' } }), 8000); const h = await p.text(); const v = /vqd=["']?([\d-]+)["']?/.exec(h);
    if (v) { const j = await comTempo(fetch('https://duckduckgo.com/i.js?l=br-pt&o=json&q=' + encodeURIComponent(q) + '&vqd=' + v[1] + '&f=,,,,,&p=1', { headers: { ...UA, Accept: 'application/json', Referer: 'https://duckduckgo.com/' } }), 8000).then(x => x.json()).catch(() => null);
      const R = filtra(((j && j.results) || []).map(x => ({ url: x.image, pag: x.url, titulo: x.title }))); if (R.length) return { fonte: 'duckduckgo', L: R }; } } catch { }
  return { fonte: 'nada', L: [] };
}
/* 7.21: nenhuma falha interna deixa o aplicativo sem resposta (antes aparecia “Sem internet ou a ponte não respondeu”) */
export default {
  async fetch(req, env, ctx) {
    try { return await PONTE.fetch(req, env, ctx); }
    catch (x) { const o = req.headers.get('Origin') || ''; console.error('falha interna', new URL(req.url).pathname, x);
      return new Response(JSON.stringify({ erro: 'Falha interna da ponte ' + PONTE_VERSAO + ': ' + String((x && x.message) || x).slice(0, 200), interno: true }), { status: 500, headers: { 'Access-Control-Allow-Origin': ORIGENS.includes(o) ? o : ORIGENS[0], 'Vary': 'Origin', 'Content-Type': 'application/json' } }); }
  }
};
