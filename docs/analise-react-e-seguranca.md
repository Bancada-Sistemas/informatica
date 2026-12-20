# Bancada Informática — Mapeamento para React e Análise de Segurança

Base analisada: versão **28.8** (build 512), branch `ccr-e8be0184-urn5qe`. Análise feita só pela leitura do código do repositório. Nada foi alterado no aplicativo.

> **O que NÃO consegui verificar** (não está no repositório): as regras do Firestore, as configurações do Cloudflare, as restrições da chave do Firebase e se o repositório é público ou privado. Os itens de segurança que dependem disso estão marcados com ⚠️ e precisam de conferência sua (instruções na Parte 3).

---

## Parte 1 — Mapa do aplicativo atual

### 1.1 Arquitetura

| Item | Situação |
|---|---|
| Arquivo principal | `index.html` — 24.029 linhas, 3,8 MB |
| CSS | linhas 1–1985 (embutido) |
| JavaScript | linhas ~1987–24028 (um único `<script>`), ~1.500 funções |
| Framework | nenhum. JavaScript puro |
| Estado | um objeto global `S` (`S.clientes`, `S.vendas`, `S.os`…) |
| Telas | funções que montam texto HTML (510 usos de `innerHTML`) e funções `esc()` (2.344 usos) para proteger o texto |
| Eventos | botões com `data-act="..."` (1.130) ligados a um dicionário `ACT['...']` (442 entradas) |
| Navegação | 18 telas (`NAV`): Início, Agenda, OS, Vendas, Caixa, Contas a receber, Contas a pagar, Faturamento, Relatórios, Orçamentos, Aluguéis, Contratos, Clientes, Fornecedores, Produtos, Empresa, Funcionários, Configurações |
| Janelas | `openModal(...)` — quase todo formulário abre numa janela |
| Dados | Firebase **Firestore** (via `fbAdapter`), com cópia local (`localStorage` + persistência offline do Firestore) |
| Login | Firebase Auth (e-mail/senha da empresa) + login de "aparelho" anônimo autorizado pelo administrador + login de operador (usuário/senha dentro do app) |
| PWA | `sw.js` (cache da casca), `manifest.webmanifest`, `empresas/<codigo>.json` com a configuração de cada empresa |
| Serviços de apoio | `ponte-ia/worker.js` (531 linhas) e `ponte-busca/worker.js` (127 linhas), Cloudflare Workers |
| Bibliotecas externas | Firebase (versão compat), html2pdf, html2canvas, xlsx, jsbarcode, qrcode-generator, zxing, tesseract.js, face-api, mammoth, pdf.js (todas por CDN) |

Coleções do banco: `clientes, fornecedores, produtos, orcamentos, vendas, alugueis, caixas, os, fotos, equipe, convites, despesas, ajustes, receber, agenda, contratos, atendimentos, lixeira, logs, checklists, autorizacoes, envios`.

### 1.2 Módulos e tamanho (linhas aproximadas) — base para a ordem da migração

**Núcleo (tem que vir primeiro, todo o resto depende dele)**

| Módulo | Linhas | Obs. |
|---|---|---|
| Utilidades (`esc`, `num`, `brl`, datas) | ~70 | fácil, vira funções TypeScript puras |
| Estado e armazenamento (`S`, `COLS`, `save`, fila offline, numeração sem repetição) | ~320 | **coração do app**; precisa de testes antes de mexer |
| Render, modais, avisos (`render`, `openModal`, `toast`) | ~350 | vira o "esqueleto" React (rotas, janelas) |
| Regras de negócio (cálculos de venda, caixa, juros) | ~160 | extrair como funções puras e **testar** |
| Conexão Firebase, login, acesso por aparelho (22531–23470) | ~900 | reescrever com cuidado (segurança) |
| Níveis de acesso e login de operador | ~300 | reescrever (ver Parte 2) |

**Telas principais (migrar uma a uma)**

| Tela / módulo | Linhas | Dificuldade |
|---|---|---|
| Clientes, Fornecedores, Produtos | ~650 | baixa — bom para começar |
| Empresa, Funcionários | ~500 | média |
| Orçamentos + linhas de itens | ~600 | média |
| Ordens de serviço (OS) | ~650 + laudo/equipamentos ~600 | **alta** (é a tela mais usada) |
| Vendas / PDV, pagamento, PIX, crediário, carnê, boleto | ~1.500 | **alta** (dinheiro) |
| Caixa (abrir/fechar, sangria, reforço) | ~500 | **alta** |
| Contas a receber / pagar, remuneração | ~1.200 | média/alta |
| Aluguéis e contratos de serviço | ~1.300 | alta |
| Relatórios e faturamento | ~900 | média |
| Agenda e aniversários | ~700 | média |
| Configurações | ~700 | média |

**Funções transversais (cada uma vira um serviço/componente)**

| Função | Linhas | Obs. |
|---|---|---|
| Ações (`ACT`) — o maior bloco | 1.109 | vira os "manipuladores" dos componentes |
| Filtros padrão de todas as listas | 1.066 | vira **um** componente de lista reutilizável (maior ganho de simplificação) |
| Impressão / PDF / Excel / etiquetas / térmica Bluetooth | ~1.800 | media; depende de APIs do navegador |
| Câmera: código de barras, OCR, fotos, assinatura, biometria, rosto | ~1.800 | média/alta; bibliotecas pesadas |
| IA, pesquisa de produtos, base própria de produtos | ~1.600 | média; fala com os workers |
| Importar/exportar dados, lixeira, log de uso | ~800 | média |
| Planos, manual embutido, modelos de texto | ~1.300 | baixa/média |
| Alertas fora do app, WhatsApp, Agenda Google | ~1.000 | média |

### 1.3 Como cada peça atual vira React

| Hoje | Em React |
|---|---|
| `S` global + `render()` completo | store (Zustand) + componentes que só redesenham o que mudou |
| Texto HTML com `${...}` e `esc()` | JSX (o React protege contra XSS por padrão; some a necessidade de `esc()`) |
| `data-act` + `ACT[...]` | `onClick` direto nos componentes |
| `openModal(...)` | componente `<Modal>` com rotas/estado |
| 22 coleções no `fbAdapter` | camada `services/db` + hooks (`useColecao('clientes')`) |
| CSS único de 2.000 linhas | manter como está no início (arquivo `.css`), depois dividir por tela |
| Bibliotecas por CDN | `npm` (versão fixa, sem depender de CDN, com cache do PWA) |

### 1.4 Riscos específicos da migração

1. **Funciona offline e com fila de gravação.** Há lógica delicada: gravar sem internet, numeração sem repetir (`0011-B`), gravações pendentes. Se isso quebrar, aparece como dado errado em loja.
2. **Código de "remendos" acumulados** (regras como `b397`, `v345`, `27.6 REGRA`): cada uma resolve um problema real visto em campo. Em reescrita, esses detalhes se perdem. Por isso o plano recomenda **migração por etapas com comparação**, não reescrita total.
3. **Monkey-patching de `MutationObserver`/`addEventListener`** (diagnóstico de travas, linhas ~1990–2010): em React deve ser removido ou virar ferramenta de desenvolvimento.
4. **Sem testes automáticos.** Antes de migrar, é preciso criar testes das regras de negócio (juros, troco, caixa, remuneração). Sem isso não dá para provar que o novo faz o mesmo que o antigo.
5. **Cliente real em produção** (RK Informática). Nada pode ir ao ar sem passar por uma versão paralela.

### 1.5 Estimativa honesta de esforço

Não consigo prometer prazo exato. Uma estimativa com base no tamanho (≈22 mil linhas de JS):

| Etapa | Conteúdo | Sessões de trabalho (estimativa) |
|---|---|---|
| 0 | Testes das regras de negócio + congelar comportamento atual | 1–2 |
| 1 | Projeto Vite + React + TS, Firebase, PWA, login, esqueleto | 1–2 |
| 2 | Telas simples (clientes, fornecedores, produtos, empresa) | 2–3 |
| 3 | Orçamentos, OS | 3–4 |
| 4 | Vendas, caixa, contas | 3–5 |
| 5 | Aluguéis, contratos, relatórios, agenda | 3–4 |
| 6 | Câmera, impressão, IA, importações | 3–4 |
| 7 | Testes finais em paralelo com o app antigo e troca | 2 |
| **Total** | | **≈ 18–26 sessões** (faixa ampla; depende do quanto o app muda no meio do caminho) |

**Ponto importante:** o app atual continua sendo atualizado (versões 28.4 → 28.8 em poucos dias). Cada mudança nova no `index.html` precisa ser repetida no React. O ideal é **congelar novas funções** durante a migração, ou migrar só módulos que você não esteja mexendo.

### 1.6 Alternativa mais barata (recomendo considerar primeiro)

Em vez de ir direto ao React: **dividir o `index.html` em módulos** (um arquivo por bloco acima, usando Vite, ainda sem React). Isso resolve ~70% da dor de manutenção (arquivo gigante, CDN sem versão fixa/SRI, sem testes) com risco bem menor, e deixa o caminho aberto para React tela por tela depois.

---

## Parte 2 — Análise de segurança

Escala: 🔴 alta · 🟠 média · 🟡 baixa. ⚠️ = depende de algo que não está no repositório.

### 🔴 S1. Permissões e login de operador só existem no navegador ⚠️

- Ao entrar com o login da empresa, o app define `S.isAdmin = true` (linha 22691) para qualquer usuário autenticado. As 24 permissões (`PERMS`: cancelar venda, ver custos, excluir, exportar…) e o login de operador (`S.op`) são **verificados em JavaScript no aparelho**.
- Quem tiver acesso aos dados pode, com o console do navegador, ignorar essas travas, **a menos que as regras do Firestore também as imponham**. As regras não estão no repositório; o app só cita o "passo B6 do manual da nuvem".
- **Impacto:** funcionário com um aparelho autorizado poderia cancelar vendas, ver custos, exportar clientes, apagar dados.

### 🔴 S2. Senhas/PINs de operador com proteção fraca

- `hashPin()` (linha 3307): SHA-256 de `'bancada:' + PIN`, **sem sal individual e sem repetição**. Em caso de falha do `crypto.subtle`, usa um hash de 32 bits (`'x'+número`), trivial de quebrar.
- Os hashes ficam no Firestore (`equipe.senhaHash`, `pinHash` das configurações) e são **baixados para todos os aparelhos** (`contasLogin()`), onde a conferência é feita.
- PIN de 4–6 dígitos = no máximo 1 milhão de tentativas; um computador comum quebra isso em menos de 1 segundo. Qualquer pessoa que consiga ler o documento da equipe descobre as senhas de todos, inclusive do administrador ("senha geral").

### 🟠 S3. `ponte-busca` aberta para a internet

- `Access-Control-Allow-Origin: *`; a proteção é só um segredo compartilhado `X-Chave`, que o aplicativo guarda em `ajustes/busca-cfg` no Firestore (legível por todo usuário da empresa) e envia do navegador.
- Sem identificação de empresa/usuário e **sem limite de uso**. Vazou a chave → qualquer um gasta seu plano do Firecrawl/Brave/Vision e usa o worker para ler páginas.
- Em comparação, o `ponte-ia` está bem feito: aceita só a origem do GitHub Pages e confere a assinatura do login do Firebase.

### 🟠 S4. Bibliotecas de terceiros sem verificação (cadeia de suprimentos)

- 12 bibliotecas carregadas de CDN **sem `integrity` (SRI)** e **sem Content-Security-Policy**. Se uma delas for comprometida, roda dentro do app com acesso a todos os dados da empresa e ao login.
- O `sw.js` guarda essas bibliotecas em cache "primeiro do cache", o que prolonga o problema se uma cópia ruim for guardada.
- Com 510 usos de `innerHTML`, qualquer `esc()` esquecido vira XSS armazenado (um cliente com nome malicioso executando código no navegador do administrador). O padrão `esc()` é bem aplicado (2.344 usos), mas depende de disciplina humana em 22 mil linhas.

### 🟠 S5. Um segredo para tudo no `ponte-ia`

- A "senha mestre" (`MESTRE`) vale para **todas as empresas** e também serve de reserva para `BANCO_SEGREDO`, que embaralha as chaves dos bancos (boletos). Vazou um, vazam os dois.
- Há também a chave de IA por empresa (`KEY_<CODIGO>`), o que é bom.

### 🟡 S6. Outros pontos

| Item | Situação | Ação |
|---|---|---|
| Configuração Firebase no repositório (`empresas/*.json`) | A `apiKey` do Firebase é pública por natureza (não é segredo), mas **sem restrição** vira porta aberta | restringir a chave por domínio, ativar App Check ⚠️ |
| E-mail de login da empresa no repositório | exposição pequena, mas é dado da empresa | verificar se o repositório é privado ⚠️ |
| Dados completos em `localStorage` (`bancada-dados-v1`) | em computador compartilhado, o próximo usuário do navegador pode ler | opção "aparelho compartilhado" que não guarda cópia local; limpar ao sair |
| Filtro anti-SSRF do `/img/ver` | bloqueia `localhost/10./192.168./169.254.`, mas não `172.16–31.`, IPv6 nem endereços numéricos; risco baixo no Cloudflare Workers (não alcança rede interna) | trocar por validação por lista de IP privados completa |
| Autenticação anônima para aparelhos | segura só se as regras exigirem que o aparelho esteja "liberado" ⚠️ | conferir nas regras |
| Código de diagnóstico em produção (remendo de `MutationObserver`) | não é falha de segurança, é risco de estabilidade | remover/condicionar a modo de desenvolvedor |

### O que está bom

- `ponte-ia` restringe a origem, valida a assinatura do token do Firebase e exige usuário aprovado.
- Chaves de IA e dos bancos ficam no servidor, nunca no navegador.
- Nenhuma chave secreta encontrada no `index.html` (a busca por padrões de chaves não achou nenhuma).
- Sem `eval`/`new Function`; `esc()` muito usado.
- Redirecionamento do Google OAuth só aceita o domínio do app.

---

## Parte 3 — Plano de ação, passo a passo (em ordem de prioridade)

### Fase 0 — Conferências sem mexer em código (você faz no console; ~1 hora)

1. **Repositório privado?** No GitHub → Settings → "Danger Zone". Se for público, os dados de `empresas/` (e-mail, IDs do Firebase) estão visíveis. Repositório privado não impede o GitHub Pages de funcionar em plano pago; se ficar público, mantenha só o necessário.
2. **Copie as regras do Firestore** (Firebase Console → Firestore Database → Regras) e me envie. Esta é a peça mais importante: só com elas consigo dizer se S1 é real.
3. **Chave de API do Firebase:** Google Cloud Console → APIs e serviços → Credenciais → abrir a "Browser key" → "Restrições de aplicativo: sites HTTP" → permitir só `https://bancada-sistemas.github.io/*`.
4. **Alertas de orçamento** no Firebase (plano Blaze, se usar) e nos workers do Cloudflare.
5. **Ativar o Firebase App Check** (reCAPTCHA Enterprise ou v3) para que só o seu aplicativo consiga falar com o banco.

### Fase 1 — Regras do Firestore (resolve S1)

1. Com as regras atuais em mãos, listar quem pode ler/gravar cada coleção.
2. Escrever regras por **papel**: uma "função de regras" lê o papel do usuário (`equipe/{uid}`) e exige a permissão certa para cada gravação (ex.: só `cancelar` altera `vendas.status`; só `excluir` apaga; `custos` para ler `despesas`).
3. Testar no **emulador do Firebase** (`firebase emulators:start`) com casos reais antes de publicar.
4. Publicar primeiro em uma empresa de teste; depois na RK Informática.

> Só vale a pena endurecer a interface depois que as regras estiverem no servidor. Sem isso, qualquer permissão no app é cosmética.

### Fase 2 — Senhas dos operadores (resolve S2)

Escolha uma das opções (recomendo A):

- **A. Sair do hash no cliente.** Cada operador passa a ter um **usuário real do Firebase Auth** (e-mail/senha ou o PIN verificado por uma função no worker). O hash nunca desce para o aparelho. As regras (Fase 1) usam o `uid` real.
- **B. Mínimo viável:** trocar por PBKDF2 (≥ 200 mil iterações) com sal individual e não baixar os hashes dos outros usuários. Mantém o desenho atual, mas ainda deixa o PIN curto frágil.

Em ambos: exigir PIN de pelo menos 6 dígitos e bloqueio após tentativas erradas (no servidor).

### Fase 3 — `ponte-busca` (resolve S3)

1. Copiar de `ponte-ia` o `usuarioOk(empresa, sistema, idToken)`.
2. Trocar `Access-Control-Allow-Origin: *` pela mesma lista `ORIGENS` do `ponte-ia`.
3. Remover o `X-Chave` guardado no banco; usar só o token do usuário.
4. Limite por empresa (por exemplo, 200 pesquisas/dia, guardado no KV).
5. Se possível, **fundir as duas pontes em uma só**, ou compartilhar um módulo de verificação.

### Fase 4 — Cadeia de suprimentos (resolve S4)

1. Curto prazo: adicionar `integrity="sha384-…"` e `crossorigin="anonymous"` nas 12 bibliotecas e um `Content-Security-Policy` por meta tag (`script-src` restrito a `'self'` + `www.gstatic.com` + os CDNs usados).
2. Longo prazo (**vem de graça com o Vite/React**): instalar as bibliotecas via `npm`, empacotar com o app, sem CDN, com `package-lock.json` e `npm audit` a cada versão.

### Fase 5 — Rotina contínua

- `npm audit` e Dependabot no GitHub.
- Separar `MESTRE` de `BANCO_SEGREDO` (Cloudflare → Variables and Secrets) e trocar a senha mestre periodicamente.
- Registro de acesso (já existe o "log de uso") enviado também para fora do banco da empresa.

---

## Parte 4 — Plano recomendado (React + segurança juntos)

1. **Agora (sem risco):** Fase 0 e Fase 1. Resolvem o mais grave sem tocar no app.
2. **Em seguida:** Fases 2 e 3 (mudanças pequenas e isoladas).
3. **Decisão:** modularizar com Vite (1.6) primeiro ou ir direto ao React (Parte 1). Eu recomendo modularizar primeiro; ele cobre SRI/CSP e abre espaço para testes automáticos.
4. **Migração React tela por tela**, na ordem da tabela 1.2, sempre com o app antigo funcionando em paralelo.

## Próximo passo sugerido

Me envie as **regras do Firestore atuais** (cole aqui). Com elas eu confirmo ou descarto o risco S1 e escrevo as regras novas.

---

## Parte 5 — Derivar outros aplicativos (pessoal, imobiliária, material de construção…)

Este objetivo muda a recomendação das partes 1 e 4: com **um único** aplicativo, migrar para React compensa pouco; com **vários aplicativos que compartilham 70–80% das funções**, a organização em módulos passa a ser a decisão mais importante do projeto.

### 5.1 O que o app atual já tem a favor

| Já existe | Onde | Por que ajuda |
|---|---|---|
| Campo `sistema` na configuração de cada empresa (`"sistema": "informatica"`) | `empresas/*.json` | os workers já aceitam vários sistemas |
| Planos que ligam e desligam telas (`PLANOS_PADRAO`, `planoTem`) | linha ~21753 | já é um "liga/desliga de módulos", mas só escolhe entre as 18 telas fixas do `NAV` |
| Uma base Firebase por empresa | `firebaseConfig` | dados de cada cliente já ficam separados |
| `ponte-ia` e `ponte-busca` independentes do app | `ponte-*/worker.js` | podem servir todos os derivados |
| Módulos de dinheiro prontos: contas a pagar/receber, caixa, séries repetidas, comissão e remuneração, crediário/carnê, boleto, relatórios | blocos 9290, 12857, 12995, 10094… | base do financeiro dos três exemplos |
| Venda fracionada, medidas, atacado, etiquetas, inventário, lista de compra | blocos 13096, 13362, 7640 | já servem material de construção e a lista de mercado |

### 5.2 O que atrapalha hoje

1. **Tudo é um arquivo só.** Para tirar a OS do app de imobiliária seria preciso esconder telas (como os planos fazem) ou copiar o arquivo e apagar à mão. Esconder deixa o código da OS dentro do app (mais tamanho, mais superfície de ataque). Copiar triplica a manutenção: cada correção de segurança teria que ser repetida em 4 cópias.
2. **Vocabulário fixo de informática.** "OS", "laudo", "equipamento", "técnico", "cliente", "produto" aparecem no texto, nas mensagens de WhatsApp, nos documentos, no manual embutido e nos nomes das coleções. Em imobiliária, "cliente" seria proprietário/inquilino/comprador e "produto" seria imóvel.
3. **As telas "Aluguéis" e "Contratos" são pensadas para equipamentos** (checklist de visita dos equipamentos alugados, aditivo, parque de equipamentos). Imóvel precisa de outra coisa: reajuste anual (IGP-M/IPCA), repasse ao proprietário, taxa de administração, IPTU/condomínio, vistoria de entrada/saída, garantia (fiador, caução).
4. **Modelo de dados e regras de segurança** ficam presos a uma lista fixa (`COLS`) e a regras do Firestore escritas para essa lista.

### 5.3 Arquitetura recomendada: núcleo + módulos + aplicativo

Em vez de copiar o app, um repositório (monorepo) com três camadas:

```
bancada/
  packages/
    nucleo/            ← igual para todos os apps
      dados/             Firebase, fila offline, numeração, lixeira, log de uso
      acesso/            login, papéis, permissões (aplicadas nas REGRAS do servidor)
      ui/                modal, lista com filtro, formulário, campo com busca, impressão/PDF/Excel
      financeiro/        contas a pagar/receber, séries repetidas, caixa, relatórios, remuneração
      agenda/            agenda, aniversários, alertas
      cadastros/         pessoas (clientes/fornecedores), itens (produtos/imóveis)
    modulos/           ← cada um pode ser ligado ou não
      os/                ordens de serviço, laudo, equipamentos         (informática)
      pdv/               vendas, caixa, fracionar, atacado, etiquetas   (loja, material de construção)
      locacao/           aluguéis e contratos                           (equipamentos e imóveis)
      imoveis/           imóvel, proprietário, vistoria, repasse, reajuste, comissão   (novo)
      compras-pessoais/  lista de mercado, categorias, orçamento mensal, metas        (novo)
      orcamentos/ contratos-servico/ ...
  apps/
    informatica/       manifesto + tema + vocabulário
    pessoal/
    imobiliaria/
    materiais/
```

Cada aplicativo é só um **manifesto** (arquivo de configuração) com: nome, ícone, cores, lista de módulos ligados, vocabulário (`cliente → inquilino`, `produto → imóvel`), coleções do banco e projeto Firebase. O `build` de cada app inclui **apenas** os módulos que ele usa: o app imobiliária nem recebe o código da OS.

Consequências boas:
- Uma correção no núcleo (por exemplo, a de senhas da Fase 2 de segurança) vale para todos os apps na mesma hora.
- Um app novo de um "tipo" já conhecido vira um manifesto e um tema. O trabalho de verdade fica nos módulos novos.
- Cada módulo é testado uma vez.

### 5.4 Mapa: quais funções cada app aproveita

Legenda: ✅ usa como está · 🔧 usa com adaptação · 🆕 precisa ser criado · — não tem

| Função do app atual | Pessoal (gastos/mercado) | Imobiliária | Material de construção |
|---|---|---|---|
| Início / Agenda | ✅ | ✅ (visitas, vistorias) | ✅ (entregas) |
| Contas a pagar | ✅ (contas da casa, cartão) | ✅ (repasses, comissões, despesas) | ✅ |
| Contas a receber | 🔧 (salário, outras rendas) | ✅ (aluguéis do mês) | ✅ (crediário, carnê) |
| Séries repetidas | ✅ (aluguel, luz, assinaturas) | ✅ (aluguel mensal) | ✅ |
| Relatórios / faturamento | 🔧 (por categoria/mês) | ✅ | ✅ |
| Caixa (abrir/fechar) | — | 🔧 | ✅ |
| PDV / vendas | — | 🔧 (venda de imóvel: proposta → escritura) | ✅ |
| Produtos / estoque | 🔧 (itens de compra, preços, estoque da despensa) | 🔧 vira **Imóveis** 🆕 | ✅ |
| Fracionar, medidas, atacado | — | — | ✅ (já tem) |
| Etiquetas, código de barras | 🔧 (ler código no mercado) | — | ✅ |
| Orçamentos | — | 🔧 (propostas) | ✅ |
| Aluguéis | — | 🔧 (locação de imóvel) | 🔧 (aluguel de ferramenta) |
| Contratos | — | 🔧 (contrato de locação, reajuste) 🆕 | 🔧 |
| Clientes / Fornecedores | 🔧 (só lojas/estabelecimentos) | 🔧 (proprietários, inquilinos, compradores, fiadores) | ✅ |
| Funcionários + comissão | — | ✅ (corretores) | ✅ |
| Ordem de serviço | — | — | — |
| Câmera: foto, OCR, leitor de código | ✅ (nota fiscal, produto) | ✅ (fotos do imóvel, vistoria) | ✅ |
| Pesquisa de produto na web + IA | ✅ (comparar preços) | 🔧 | ✅ |
| WhatsApp / PDF / impressão | 🔧 | ✅ (contrato, recibo) | ✅ |
| Controle de acesso por papel | 🔧 (usuário único ou família) | ✅ | ✅ |
| **Novos para o app** | lista de mercado por categoria, orçamento mensal, metas, comparação de preços, ler cupom fiscal | cadastro de imóvel (fotos, características), vistoria com fotos, reajuste IGP-M/IPCA, repasse ao proprietário, taxa de administração, boleto/PIX do aluguel, comissão de venda | orçamento de obra (lista de materiais), entregas, cálculo de cobertura/m², cliente construtora |

Leitura rápida:
- **Material de construção** é o mais próximo do app atual. Quase tudo já existe; a maior parte do trabalho é separar a OS e ajustar vocabulário.
- **Imobiliária** reaproveita bastante o financeiro, mas o **módulo de imóveis/locação é novo** (reajuste, repasse, vistoria). É o que mais exige trabalho de domínio.
- **Pessoal** é o mais simples em dados (uma pessoa, uma conta), mas muda o uso: celular primeiro, lançamento rápido, sem caixa nem OS. Vale ter um app bem enxuto, não o app inteiro escondido.

### 5.5 Segurança quando há vários apps

1. **Dados financeiros pessoais** são mais sensíveis do que os de uma loja. O app pessoal deve ter Firebase próprio, regras simples (`só o dono do uid lê e grava`) e App Check desde o primeiro dia.
2. **Um projeto Firebase por empresa** (como hoje) continua sendo o modelo mais seguro, mas multiplica o trabalho de configurar regras. Com o núcleo compartilhado, as **regras viram um arquivo único gerado a partir do manifesto** (cada app diz quais coleções tem e quem as acessa) e publicado por script. Hoje isso é um passo manual do manual (passo B6).
3. **Workers:** manter `ponte-ia` e `ponte-busca` como serviços comuns, com a verificação de login do Firebase **para todos os sistemas**, e uma lista de projetos Firebase permitidos por sistema.
4. **Senhas:** resolver a Fase 2 (senha de operador) **uma vez no núcleo**, antes de criar os derivados. Se for copiada, o problema se espalha.
5. **Bibliotecas:** com `npm` e um `package-lock` por monorepo, `npm audit` e Dependabot cobrem todos os apps juntos.

### 5.6 Plano revisado (substitui a Parte 4)

| Passo | O que | Resultado |
|---|---|---|
| 1 | Fases 0 e 1 de segurança (conferências + regras do Firestore) | o app atual protegido; regras viram modelo para os próximos |
| 2 | Testes das regras de negócio do app atual | rede de segurança para refatorar |
| 3 | Criar o monorepo (Vite + TypeScript), mover o `index.html` para módulos **sem mudar o comportamento** | mesmo app, código dividido |
| 4 | Extrair o **núcleo** (dados, acesso, UI, financeiro, agenda, cadastros) e a camada de **manifesto/vocabulário** | base reutilizável |
| 5 | Separar o módulo **OS** do núcleo; o app `informatica` passa a ser núcleo + módulos | prova de que "sem OS" funciona |
| 6 | Primeiro derivado: **material de construção** (o mais próximo) | valida a arquitetura |
| 7 | Segundo derivado: **pessoal** (enxuto, fácil de testar na prática) | uso real e rápido de feedback |
| 8 | Terceiro derivado: **imobiliária** (exige o módulo novo de imóveis/locação) | maior investimento de domínio |
| 9 | Aos poucos, converter telas para React dentro do núcleo | modernização sem parar produto |

Aqui o React deixa de ser "reescrever tudo": entra no passo 9 como forma de organizar a interface, depois que a divisão em módulos já está feita e testada.

**Estimativa para os passos 2 a 6** (núcleo + app informática + materiais de construção): 14 a 20 sessões. Cada derivado seguinte: 4 a 6 sessões para o pessoal; 8 a 14 para a imobiliária, por causa do domínio novo. São estimativas amplas e devem ser revistas depois do passo 3, quando eu souber o quanto o código se separa sem atrito.

### 5.7 Decisões que preciso de você

1. **Os derivados serão só seus ou também vendidos a clientes?** Isso define se cada cliente terá Firebase próprio (como hoje), e quanto investir em onboarding automático.
2. **Um repositório (monorepo) ou repositórios separados?** Recomendo um monorepo. Hoje o repositório `informatica` publica direto no GitHub Pages; o monorepo precisaria de uma publicação automática (GitHub Actions) por app.
3. **Imobiliária:** loja ou imobiliária completa? Quais pontos são indispensáveis desde o início (reajuste, repasse, boleto, vistoria com fotos)?
4. **App pessoal:** só para você ou para a família (vários usuários)? Precisa ler cupom/nota fiscal (QR da NFC-e)?
5. **Posso congelar novas funções no app atual** enquanto o núcleo é extraído? Cada função nova no `index.html` durante a migração é trabalho dobrado.

---

## Parte 6 — O app atual como base única: derivados gerados, não copiados

Pedido: usar este aplicativo como **base**; para criar outro, indicar o que se quer e receber as ferramentas necessárias **sem distorcer** layout, configurações e forma de trabalhar; e uma alteração feita na base (por exemplo, no layout de fotos dos produtos) **chegar automaticamente** a todos os derivados, sem causar problemas.

### 6.1 Isto é possível, com uma condição

O modelo certo é **gerar** cada derivado a partir da base, nunca **copiar** o arquivo. Uma cópia feita à mão vira um app independente: a alteração futura na base não chega nela. No modelo gerado:

- Um derivado é só uma **pasta pequena** com o manifesto (módulos ligados, vocabulário, cores, projeto Firebase) e, se houver, os módulos exclusivos dele (por exemplo, "imóveis").
- Todo o resto vem da base **a cada geração**. Mudou a tela de fotos na base → na próxima geração todos os derivados a têm igual.
- O comando seria algo como: "novo app *materiais*, com PDV, estoque, orçamentos, crediário e comissão, sem OS, vocabulário X". Eu crio o manifesto e gero o app.

### 6.2 O que impede isso hoje (medido)

A OS não está isolada. Há cerca de **620 referências** a OS, laudo e equipamento espalhadas pelo `index.html` fora dos blocos da própria OS: alertas, pesquisa, relatórios, permissões, planos, início, manual e as pontes. Concentram-se nas linhas 15000 a 17999.

Por isso, **recortar o texto** do arquivo atual para tirar a OS quebraria o app (botões que chamam funções que não existem). Antes de gerar derivados é preciso um trabalho único de preparação:

1. Cada módulo passa a **se registrar** no núcleo (`registrarModulo({ telas, acoes, permissoes, cartoesDoInicio, relatorios, alertas, colecoes, textosDoManual })`).
2. O núcleo **nunca cita** um módulo pelo nome. Quem tem OS, tem OS; quem não tem, não tem rastro dela.
3. Esse trabalho **não muda comportamento**: só reorganiza onde o código mora.

### 6.3 Como garantir "sem distorcer" e "sem dar problema"

Promessa honesta: **nenhuma mudança chega a um app em uso se alguma verificação automática falhar.** Não posso prometer ausência absoluta de problemas; prometo que eles aparecem num relatório, não no app do cliente.

| Garantia | Como |
|---|---|
| Layout idêntico ao original | Antes de mexer em qualquer coisa, tirar fotos de **todas as telas** do app atual (Playwright/Chromium, já disponível no ambiente) como referência. Após cada etapa, comparar pixel a pixel. Diferença = a etapa não passa. |
| Mesmas contas | Testes automáticos das regras de negócio (venda, juros, caixa, carnê, remuneração, estoque) com resultados do app atual como "gabarito". |
| Derivado = base nas telas comuns | A cada geração, comparar as telas que o derivado e a base têm em comum. Se divergirem sem estar declarado no manifesto, bloqueia. |
| Dados compatíveis | Cada mudança no formato dos dados (por exemplo, o campo de fotos) exige **migração versionada**, porque cada empresa tem o seu Firebase e aparelhos antigos continuam abertos. Já existe controle de versão (`versao.json`, `APP_VER`); passa a valer para o formato dos dados também. |
| Regras de segurança | Geradas do manifesto e testadas no emulador do Firebase em cada geração. |
| Volta atrás | Cada publicação guarda a versão anterior; voltar é um clique. |

### 6.4 Onde "automático" precisa de um freio

A alteração da base **sobe sozinha** para todos os derivados até uma **versão de teste** de cada um. Para chegar à versão em uso (loja, imobiliária, finanças pessoais), recomendo **um clique seu de aprovação**: são sistemas com dinheiro, e uma regressão num deles não deve chegar a todos de uma vez. Se você preferir 100% automático, é só uma opção do processo, mas não a recomendo.

Um caso a tratar: se um derivado **substitui** de propósito algo da base (por exemplo, a tela de "produtos" vira "imóveis" com campos próprios), uma mudança na base nessa mesma tela pode conflitar. Regra: derivado só personaliza por **pontos de extensão** (campos extras, vocabulário, módulos), nunca editando arquivos do núcleo. Assim os conflitos ficam raros e, quando ocorrem, a geração acusa em qual tela.

### 6.5 Ordem de execução (ajustada)

| # | Etapa | Verificação de "sem distorção" |
|---|---|---|
| 1 | Segurança: conferências e regras do Firestore | — |
| 2 | **Rede de proteção:** fotos de todas as telas + testes das contas do app atual | cria o gabarito |
| 3 | Separar `index.html` em módulos com Vite, **mesmo resultado** | telas idênticas ao gabarito |
| 4 | Criar o **registro de módulos** e tirar do núcleo as citações a OS, PDV, etc. | telas idênticas ao gabarito |
| 5 | **Gerador**: manifesto → app. Primeiro, o manifesto "informática" (tudo ligado) deve gerar um app idêntico ao original | idêntico ao gabarito |
| 6 | Manifesto "informática **sem** OS" → prova que a retirada funciona | sem OS, sem erro, telas comuns idênticas |
| 7 | Publicação automática por app (teste automático, produção com aprovação) | — |
| 8 | Primeiro derivado real: material de construção | — |

Os passos 2 a 5 são o investimento que dá o que você quer. Depois deles, criar um derivado passa a ser um manifesto + módulos novos, e uma alteração na base chega a todos.

### 6.6 Pergunta de fundo

O app atual **pode continuar publicado como está** durante todo esse trabalho: eu trabalho numa estrutura nova ao lado e só troco a publicação quando a versão gerada for idêntica ao original. Para isso, preciso do seu OK em manter novas funções no app atual fora do período das etapas 3 a 5 (ou aceitar que cada função nova será repetida na estrutura nova).
