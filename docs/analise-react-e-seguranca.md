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

---

## Parte 7 — Requisitos informados: imobiliária e app pessoal

Decisões já tomadas: os apps serão **também para venda**; **um repositório único**; o app atual é a **base**.

### 7.1 O que a venda dos apps exige a mais

| Tema | O que fazer |
|---|---|
| Isolamento entre clientes | Um projeto Firebase por empresa (como hoje) + regras geradas do manifesto + App Check. É o item de segurança mais importante para quem vende. |
| LGPD | Imobiliária guarda CPF, endereço, documentos, fotos de interior de casas. O app precisa de termo de uso e política de privacidade por produto (já existem `termos.html` e `privacidade.html`; revisar por produto), registro de acesso (o log de uso já existe) e exclusão/exportação de dados do titular. |
| Entrada de clientes | Criar a empresa (Firebase + `empresas/<codigo>.json` + regras) hoje é manual. Para vender com segurança, vira um script de **provisionamento** por produto. |
| Cobrança e planos | Os planos já existem (`PLANOS_PADRAO`). Falta decidir como cobrar (assinatura mensal, por empresa) e como suspender (`suspensa` já existe no cadastro da empresa). |

### 7.2 Imobiliária

**Requisitos informados**
1. Sempre atualizada com a lei do inquilinato.
2. Reajuste pelos percentuais vigentes no mercado, mostrando 2 ou 3 modelos mais usados.
3. Em todo aluguel ou venda: cadastro de **ambientes** (nome livre) com até **5 fotos** cada.
4. Fotos com o mesmo padrão do app: editar a imagem, tocar para ampliar em tela cheia, passar com seta ou deslizando o dedo, mostrando o nome do ambiente ("Cozinha 1", "Cozinha 2"…).
5. Contratos e acompanhamento financeiro (em dia / atrasado) no padrão do app.
6. Rescisão de contrato seguindo as regras vigentes.

**1. "Sempre atualizada com a lei" — o que dá e o que não dá**
- **Não é possível** o app ficar atualizado sozinho com a legislação, e eu não consigo garantir isso. Também não posso substituir um advogado.
- **O que é possível e recomendo:** uma **tabela de regras jurídicas versionada**, separada do código. Cada regra tem fonte (artigo de lei), data de vigência e texto. Quando a lei muda, atualiza-se a tabela (e, quando preciso, um modelo de contrato) e **todos os apps vendidos recebem** pela geração automática da Parte 6.
- **Revisão por advogado**: os modelos de contrato e os cálculos de multa devem ser revisados por um advogado especializado em direito imobiliário antes de vender, e de novo a cada mudança da tabela. O app deve exibir "modelo; confirme com seu advogado".
- **Pontos de partida** (a confirmar por advogado, não são parecer): Lei do Inquilinato (Lei 8.245/1991) e a regra de reajuste com periodicidade mínima anual (Lei 10.192/2001). Os pontos que o módulo teria que tratar incluem: multa de rescisão proporcional ao tempo restante, uma única modalidade de garantia por contrato, limite da caução, direito de preferência do inquilino na venda, prazos de aviso e de desocupação, e a vistoria de entrada e de saída.
- **Mudança da lei fora do app:** acompanhar projetos e alterações costuma exigir uma pessoa (advogado ou consultoria) avisando. Posso montar o processo (tabela, testes que quebram se uma regra mudar, histórico de versões), mas **alguém precisa ser o responsável por avisar de que a lei mudou**.

**2. Reajuste**
- **Não colocar percentuais fixos no código.** Os índices mudam todo mês. O app deve **consultar a fonte oficial** (séries do Banco Central, API pública) por uma função da ponte, guardar o histórico e mostrar o acumulado dos últimos 12 meses.
- **Modelos mais usados** (a confirmar na pesquisa de mercado antes da venda): IGP-M (FGV), IPCA (IBGE) e INPC (IBGE). Cada contrato escolhe um índice, com opção de **valor ou percentual fixo** negociado. O app calcula o novo aluguel, mostra o cálculo e o aviso ao inquilino.
- Alerta antes do aniversário do contrato (já existe o mecanismo de alertas e a agenda).

**3 e 4. Ambientes e fotos**
- Modelo: `imóvel → ambientes (nome) → fotos (até 5)`. O rótulo exibido segue "nome + número" ("Cozinha 1, 2, 3…").
- **Reaproveita** o editor de fotos do app (`fotoEditor`: recorte, rotação, lápis, círculo, seta, brilho, contraste). A visualização em **tela cheia com passagem** por seta e deslize precisa de adaptação: o app atual tem o editor, mas não encontrei uma galeria com legenda de ambiente. Seria um componente novo, usado também em vistoria.
- **Atenção técnica:** o app **não usa Firebase Storage**; as fotos ficam no banco (coleção `fotos`), que tem **limite de 1 MiB por registro** (há até um aviso no app para isso). Para uma imobiliária com muitas fotos, é preciso decidir: manter no banco com compressão forte (cada foto em seu próprio registro) ou passar a usar o Storage (exige o plano pago Blaze do Firebase). Isso afeta custo e a apresentação ao cliente; eu avalio com testes de tamanho antes de decidir.
- A mesma estrutura serve à **vistoria de entrada e de saída**: ambiente com fotos e observações, assinada pelas partes (o app já tem assinatura desenhada) e comparação entrada × saída.

**5 e 6. Contratos, inadimplência e rescisão**
- Reaproveita: contratos de serviço (mensalidade e vencimento), contas a receber, carnê/boleto, lembrete de cobrança, ficha financeira do cliente, assinatura.
- **Novos:** contrato de locação (partes, imóvel, prazo, valor, índice, garantia, multa), repasse ao proprietário com taxa de administração, cálculo de **rescisão** (tempo restante × multa proporcional) mostrando a base legal, e aviso de atraso com multa e juros conforme o contrato.
- **Venda de imóvel:** proposta → aceite → comissão do corretor (reaproveita o cálculo de comissão da remuneração). Documentação e escritura ficam fora do app; o app guarda os arquivos e prazos.

### 7.3 App pessoal (finanças e compras da casa)

**Requisitos informados**
1. Financeiro, agenda, produtos e compras parecidos com os do app base.
2. **Entrada de compra a partir da nota** (fiscal ou não): ler preço, desconto, frete, fornecedor, data e itens; dar entrada no estoque da casa.
3. **Dar baixa** no consumo por **comando de voz** ou digitação ("consumi um saco de arroz").
4. **Estoque mínimo**, **cotação de preços** e **histórico de compras** com consumo médio e valor médio dos últimos meses.
5. **Produto genérico com várias marcas** (Arroz: Rampinelli, Tijuão, Seu Zé): a baixa e o alerta de falta valem para o genérico; é possível **marcar uma marca favorita** para a próxima compra.

**Como cada item seria feito**

| Requisito | Solução | O que já existe |
|---|---|---|
| Ler nota (foto) | Foto da nota → IA (Gemini pela `ponte-ia`) devolve os dados em campos (fornecedor, data, itens, quantidade, preço unitário, desconto, frete, total). **Sempre uma tela de conferência** antes de salvar, porque a leitura pode errar. Nota sem valor fiscal funciona do mesmo jeito. | câmera, OCR no aparelho (tesseract), leitura de código, IA pela ponte, "compras" |
| QR da NFC-e | Opcional: ler o QR do cupom abre a consulta da SEFAZ, mas o formato muda por estado e pode exigir captcha. Recomendo começar só com foto + IA e tratar o QR depois. | leitor de QR (zxing) |
| Entrada no estoque | Cada item da nota casa com um produto da casa (a IA sugere, você confirma); itens novos são criados. | estoque, ajuste, inventário |
| Baixa por voz | Reconhecimento de voz do navegador (o app já usa `SpeechRecognition`), com a frase interpretada pela IA ("acabou o arroz" → baixa 1 unidade de Arroz). Em iPhone o reconhecimento de voz do navegador é limitado; plano B: gravar o áudio e transcrever pela IA. | `SpeechRecognition` já presente |
| Baixa por digitação | Atalho rápido "consumi…" no início da tela. | ajuste de estoque |
| Estoque mínimo e alerta de falta | Alerta e **lista de compras automática** quando abaixo do mínimo, e botão "está faltando" que cria o item na lista. | lista da compra, alertas |
| Histórico e médias | Todo preço pago fica no histórico por item e por marca; relatório de consumo mensal médio, preço médio e variação. | relatórios, ficha, séries |
| Cotação | Comparar preço entre lojas (histórico por fornecedor) e, opcionalmente, pesquisa na web. | pesquisa de produtos (ponte de busca) |
| **Genérico + marcas + favorita** | **Novo**: um item "Arroz 5 kg" (genérico) com **variações** por marca; estoque, mínimo e consumo ficam no genérico; cada compra registra a marca e o preço; uma variação pode ser marcada como favorita e aparece primeiro na lista de compras. | **não existe**; é um módulo novo, o coração deste app |

**Decisões que mudam o desenho**
- O genérico precisa de **unidade padrão** (kg, pacote, litro) e **conversão** entre tamanhos (pacote 5 kg vs 1 kg), senão a baixa e o consumo médio saem errados. O app atual já tem medidas e fracionamento que servem de base.
- "Mesmo peso" entre marcas é o caso simples. Se uma marca vier em 5 kg e outra em 1 kg, o app deve converter para a unidade do genérico.
- Dados financeiros pessoais: Firebase próprio, regras `só o dono`, App Check.

### 7.4 Impacto no plano da Parte 6

- A etapa 1 (segurança) agora também é **requisito de venda**, não só melhoria.
- Acrescento ao plano:
  - **Galeria de fotos com legenda** como componente do núcleo (serve ao produto, ao imóvel, à vistoria e à OS).
  - Tabela de **regras jurídicas versionada** e **provedor de índices** (Banco Central) na ponte.
  - Módulo **estoque doméstico** (genérico + marcas + favorita + consumo + leitura de nota).
- Ordem dos derivados, ajustada: **material de construção** (valida a arquitetura) → **pessoal** (módulo novo menor, uso imediato) → **imobiliária** (maior, depende de revisão jurídica).

### 7.5 Perguntas em aberto

1. **Responsável jurídico:** você tem ou terá um advogado para revisar os contratos e as regras da imobiliária antes de vender?
2. **Fotos:** aceita avaliar o plano pago do Firebase (Blaze) para guardar fotos de imóveis, ou prefere manter fotos mais compactas dentro do banco?
3. **Reajuste:** quais índices as imobiliárias do seu público usam? Confirmo com pesquisa antes de fixar os 2 ou 3 modelos.
4. **App pessoal:** só você ou a família (vários usuários, estoque compartilhado)? E celular iPhone, Android ou os dois (muda a voz)?
5. **Cobrança dos apps vendidos:** assinatura mensal por empresa? Isso define o desenho do provisionamento.

---

## Parte 8 — Mais três apps: mercadinho, assistência de celulares e assistência de linha branca

Com os apps anteriores, a lista de produtos a gerar a partir da base passa a ser:

| # | App | Tipo | Módulos principais |
|---|---|---|---|
| 1 | Informática (a própria base) | assistência | OS + PDV + financeiro + aluguéis + contratos |
| 2 | **Celulares** | assistência | OS (perfil celular) + PDV (peças e acessórios) + financeiro |
| 3 | **Linha branca** | assistência em oficina e a domicílio | OS (perfil linha branca) + visita técnica + financeiro |
| 4 | **Mercadinho** | comércio | PDV + estoque + caixa + fiado + compras + financeiro |
| 5 | Material de construção | comércio | PDV + estoque + fracionar + orçamento de obra + entrega |
| 6 | Pessoal | gastos da casa | financeiro + agenda + estoque doméstico + compras |
| 7 | Imobiliária | locação e venda | locação + imóveis + contratos + vistoria + financeiro |

### 8.1 Correção ao que escrevi na Parte 7

Na Parte 7 tratei a leitura de nota fiscal como parcialmente nova. Reli o código: **já existe** a "compra pela NOTA FISCAL" (bloco v445, linha ~17026). A IA lê fornecedor, CNPJ, número, data e itens da foto, do QR da NFC-e ou do texto. Cada item é comparado com o cadastro (código de barras, referência já confirmada com aquele fornecedor, descrição). O que não for reconhecido vai para uma tela de **divergências**, e a escolha fica guardada para a próxima nota. Isso serve diretamente ao app pessoal e ao mercadinho. O que ainda falta para o pessoal é a baixa por consumo, o genérico com marcas e o favorito.

### 8.2 O app já é guiado por "tipo de equipamento"

A boa notícia para os três apps de assistência: o app atual **já varia por tipo de equipamento** em vários pontos, com a configuração da empresa podendo sobrescrever os padrões.

| O que varia por tipo | Onde está hoje |
|---|---|
| Lista de tipos (`TIPOS_EQ`: Notebook, Celular, Tablet, Impressora…) | linha 6554 |
| Testes do laudo (`TESTES_TIPO`) | linha ~17670 |
| Acessórios deixados (`ACC_PADRAO`) | linha ~17540 |
| Recomendações ao cliente (`REC_PADRAO`) | linha ~17708 |
| **Checklist de entrada** por perfil, com tipos de pergunta (opções, obrigatória…) (`CHK_PADRAO`) | linha ~17336 |
| Características do produto por tipo (`PERFIS`: tinta, toner, fonte…) | linha ~13206 |
| Senha do equipamento: texto, PIN ou desenho de 9 pontos | linha ~17764 |
| Leitura da etiqueta/foto para preencher tipo, marca, modelo e série | linha ~12222 |

O problema: os **padrões estão escritos dentro do código** em tabelas de informática. Para os novos apps, eles precisam sair do código e virar um **pacote de segmento** (um arquivo de dados por segmento).

### 8.3 Proposta: pacote de segmento

Um app de assistência = **o mesmo módulo de OS** + **um pacote de segmento**. O pacote define, sem mudar o código da OS:

- **Tipos de equipamento** do segmento.
- **Campos por tipo** (com formato e se são sensíveis): texto, número, escolha, máscara (IMEI, MAC), foto.
- **Testes do laudo** por tipo.
- **Checklist de entrada** por tipo (estado do aparelho).
- **Acessórios** que costumam ser deixados.
- **Tipos e grupos de peça** (para o cadastro e para o orçamento).
- **Recomendações ao cliente**, **prazos de garantia** padrão e **textos** do termo e do laudo.
- **Vocabulário** ("aparelho", "equipamento", "eletrodoméstico").

A empresa continua podendo ajustar tudo nas Configurações, como hoje (isso é um argumento de venda). O pacote só muda o ponto de partida.

### 8.4 Celulares — o que muda

| Item | Proposta |
|---|---|
| Identificação | IMEI 1 e IMEI 2 (com validação do dígito), nº de série, modelo, cor, capacidade, versão do sistema; endereço **MAC** (Wi-Fi e Bluetooth) |
| Contas | e-mail e conta do aparelho (Google, Apple ID, Samsung); bloqueios ativos (iCloud/Buscar iPhone, Google FRP) como pergunta obrigatória na entrada |
| Senhas | senha de tela (texto, PIN, desenho) e, se necessário, da conta |
| Entrada | estado da tela, oxidação, marcas de queda, selos de garantia, chip e cartão de memória deixados, saúde da bateria, **fotos da entrada** |
| Testes | tela e touch, câmeras, carga, áudio, sensores, biometria, Wi-Fi/Bluetooth, sinal, botões |
| Peças | tela, bateria, conector de carga, câmera, alto-falante, placa, tampa |
| Termo | autorização de acesso para teste, aviso de perda de dados e de perda de garantia por abertura |

*Entendi "Mac" como **endereço MAC**. Se você quis dizer outra coisa (por exemplo, aparelhos da Apple), avise.*

**Cuidado com senhas de clientes.** Senha de conta (iCloud, Google) é dado muito sensível. Recomendo:
1. Guardar **só o necessário** e só se o cliente autorizar por escrito no termo (o app já tem assinatura).
2. Campo visível apenas a quem tem a permissão específica (já existe `remoto`) e **apagado automaticamente na entrega** do aparelho.
3. Guardar **cifrado**, não em texto aberto. Isso é diferente do hash das senhas de operador (S2): aqui a senha precisa ser recuperável, então a proteção vem de **regras do servidor + cifragem do campo**.
4. Registro de cada vez que a senha foi vista (o log de uso já existe).

### 8.5 Linha branca — o que muda

| Item | Proposta |
|---|---|
| Tipos | geladeira, freezer, fogão, micro-ondas, máquina de lavar, secadora, lava-louças, ar-condicionado, forno elétrico, purificador… |
| Identificação | marca, modelo, **nº de série** (foto da etiqueta, o app já lê etiqueta), voltagem, capacidade (litros/kg), tipo de gás (fogão: GLP/GN), data de compra, garantia de fábrica |
| Defeito | **código de erro** mostrado, tempo de uso, relato do cliente, fotos do defeito |
| Atendimento | **oficina ou domicílio**. Em domicílio: endereço, janela de horário, técnico, **taxa de visita** e deslocamento, e confirmação por WhatsApp. Reaproveita a agenda e as regras de deslocamento dos contratos. |
| Testes e checklists | por tipo: geladeira (compressor, termostato, vedação, degelo, ventilador, gás), micro-ondas (aquecimento, magnetron, porta, prato), máquina de lavar (drenagem, centrífuga, bomba, trava da porta), fogão (acendimento, queimadores, forno, registro de gás) |
| Peças | compressor, termostato, placa eletrônica, resistência, bomba, motor, magnetron, válvula, mangueira… |
| Termo | **segurança com gás e eletricidade**, garantia do serviço e da peça, orçamento recusado (taxa de visita) |

A **visita a domicílio** é o maior ponto novo em relação ao app base: precisa de roteiro do dia do técnico e comprovante de visita com assinatura do cliente na hora (o app já tem assinatura desenhada e checklist de visita).

### 8.6 Mercadinho — o que muda

| Já existe e serve | Falta ou preciso confirmar |
|---|---|
| PDV, caixa, sangria/reforço, formas de pagamento, Pix com QR, **fiado** (crediário/carnê), fracionar e venda por medida, atacado, etiquetas e código de barras, impressão térmica Bluetooth, fornecedores, contas a pagar/receber, compra pela nota fiscal, equipe com permissões | **Balança**: não encontrei suporte a código de balança (EAN que carrega peso/preço) nem leitura de peso por balança conectada. Em mercadinho é essencial para frios, hortifruti e açougue. |
| | **Validade e lote** dos produtos, com alerta de vencimento e perda. Não encontrei. |
| | **Emissão fiscal (NFC-e)**. O app **lê** notas de compra, mas **não emite** nota de venda. Vender como sistema de mercadinho exige decidir: integrar com um emissor fiscal (serviço terceirizado, com certificado digital e cadastro da empresa; tem custo mensal por cliente) ou declarar claramente que o sistema é de **controle interno, sem emissão fiscal**. Esta decisão muda produto, preço e responsabilidade. |
| | Promoções e combos, curva ABC, giro e **ruptura**, preço por unidade de medida, inventário rápido |
| | Integração com maquininha (TEF/POS): aparece pouco no código |

### 8.7 Impacto no plano

1. **Ordem dos derivados**, ajustada: primeiro **celulares** (menor distância do app base, valida o pacote de segmento) e **mercadinho** (valida a geração sem OS), depois linha branca, materiais de construção, pessoal e imobiliária.
2. **Prioridade na separação do código:** o módulo de OS deve nascer **já dirigido por pacote de segmento**. Fazer isso na Parte 6, etapa 4, evita refazer depois.
3. **Estimativa** (ampla, a revisar depois da etapa 4): celulares 3 a 5 sessões; linha branca 5 a 8 (visita a domicílio); mercadinho 5 a 9 sem fiscal, mais o que a integração fiscal exigir.
4. **Revisão por quem trabalha no ramo.** Testes, checklists e peças dos pacotes devem ser revisados por técnico de celular e de linha branca, para o app falar a língua do balcão.

### 8.8 Perguntas em aberto

1. "Mac" é o **endereço MAC** do aparelho, ou outra coisa?
2. Celulares: o app deve guardar **senhas de conta** do cliente (iCloud/Google) ou só e-mail e aviso de bloqueio ativo? Eu recomendo a segunda opção como padrão, com a primeira só com termo assinado.
3. Linha branca: o atendimento é só em oficina, ou **também a domicílio**? (Muda bastante o app.)
4. Mercadinho: vai emitir **nota fiscal** ou será controle interno? Em caso de emissão, qual regime (MEI, Simples) e em quais estados?
5. Mercadinho: usa **balança**? Qual modelo (etiqueta com código de balança, ou balança ligada ao computador)?

---

## Parte 9 — Viabilidade, tempo e consumo (plano de US$ 20/mês)

Premissa deste estudo: o app atual está **congelado**.

### 9.1 Volume de trabalho (medido)

| Item | Medida |
|---|---|
| Código do app | 3,85 MB; JavaScript ≈ 3,57 MB, CSS ≈ 0,28 MB |
| Equivalente em texto para a IA | ≈ **1 milhão de tokens** (estimativa por tamanho; não cabe de uma vez na memória de uma conversa, então é lido em fatias) |
| Maior bloco isolado | uma linha de 230 KB (o manual embutido) |
| Workers | ≈ 80 KB (ponte-ia + ponte-busca) |
| Referências à OS espalhadas fora do bloco da OS | ≈ 620 |

### 9.2 Viabilidade (resumo)

| Objetivo | Viável? | Observação |
|---|---|---|
| Endurecer a segurança do app atual | **Sim**, baixo risco | depende das regras do Firestore, que ainda não vi |
| Rede de proteção (fotos das telas e testes das contas) | **Sim** | trabalho bem delimitado; é a melhor medição do consumo |
| Dividir em módulos mantendo o resultado idêntico | **Sim, com esforço médio-alto** | o acoplamento da OS é o principal obstáculo |
| Gerar derivados automaticamente a partir da base | **Sim**, depois da etapa anterior | só funciona se o núcleo não citar módulos |
| Celulares, linha branca, material de construção | **Sim**, próximos da base | dependem do pacote de segmento |
| Mercadinho | **Sim**, com decisão fiscal e balança | emissão de nota é decisão de negócio |
| Pessoal | **Sim** | módulo novo (genérico, marcas, consumo, voz) |
| Imobiliária | **Sim**, mas é o maior | domínio novo, conteúdo jurídico, revisão de advogado |
| Reescrever tudo em React | **Possível, caro** | deixar por último e só nas telas que justificarem |

### 9.3 Estimativa em "blocos de trabalho"

Um **bloco** = uma sessão focada que entrega algo verificado (código + testes + enviado ao repositório). Não é horas nem tokens exatos.

| Etapa | Blocos (faixa) |
|---|---|
| Segurança: regras, senhas, ponte de busca, SRI/CSP | 4 a 6 |
| Rede de proteção (fotos das telas + testes das contas) | 2 a 3 |
| Módulos + núcleo + registro de módulos + gerador + publicação automática | 10 a 14 |
| Pacote de segmento da OS + informática gerada idêntica | 2 a 3 |
| App celulares | 3 a 5 |
| App linha branca | 5 a 8 |
| App mercadinho (sem fiscal) | 5 a 9 |
| App material de construção | 4 a 7 |
| App pessoal | 6 a 10 |
| App imobiliária | 12 a 18 |
| **Total (7 apps + base)** | **≈ 53 a 83 blocos** |
| Conversão opcional de telas para React (depois) | + 18 a 26 |

Esses números são **estimativas de ordem de grandeza** e vão mudar. A faixa se estreita depois da etapa de módulos.

### 9.4 O que consome mais "crédito"

1. **Ler o código.** Ler as 24 mil linhas inteiras custa cerca de 1 milhão de tokens de entrada. Releituras e conversas longas repetem esse custo.
2. **Escrever código novo à mão.** Digitar de novo trechos grandes custa muito mais do que transformá-los por **script** (dividir por módulos, trocar nomes, mover blocos). O plano de módulos usa scripts sempre que possível, de propósito.
3. **Voltar atrás.** Mudar de ideia no meio de uma etapa duplica o custo. Por isso a ordem recomendada (segurança → rede de proteção → módulos → derivados) e o congelamento do app.
4. **Execução de testes e capturas de tela** acontece no ambiente de trabalho e **não consome tokens**, só a leitura dos relatórios.

### 9.5 Sobre o plano de US$ 20

- Não consigo ver o seu medidor de uso, e **não encontrei um número oficial confiável** de limites do plano Pro: as páginas oficiais voltaram sem conteúdo na pesquisa, e as fontes de terceiros divergem e podem estar defasadas.
- O que as fontes concordam: o uso tem **uma janela de 5 horas** e **um limite semanal**, compartilhados entre o chat e o Claude Code; os limites mudaram várias vezes em 2025 e 2026.
- Consequência prática: um bloco **pesado** (como o de dividir o código em módulos) pode consumir uma janela inteira de 5 horas; blocos leves (um app derivado pequeno) consomem menos.

**Cenários de tempo, sem prometer** (dependem do limite real do plano):

| Se o plano comportar | 53 a 83 blocos levariam |
|---|---|
| ~4 blocos por semana | 13 a 21 semanas (3 a 5 meses) |
| ~2 blocos por semana | 27 a 42 semanas (6 a 10 meses) |
| ~1 bloco por semana | 53 a 83 semanas (1 a 1,5 ano) |

### 9.6 Como saber o que cabe no seu plano, sem apostar

1. **Piloto**: fazer a etapa de "rede de proteção" (2 a 3 blocos). Antes e depois, olhar o medidor em *Configurações → Uso* na sua conta. Isso dá o consumo real de um bloco e permite calcular o resto.
2. **Pontos de parada** com valor por si só:
   - depois da segurança, o app atual está mais seguro;
   - depois da rede de proteção, qualquer mudança futura tem teste;
   - depois dos módulos, o app atual tem manutenção mais fácil;
   - depois do primeiro derivado, existe um segundo produto.
   Qualquer um desses pontos é um bom lugar para parar se o consumo estiver alto.
3. **Alternativas se o plano apertar nas fases pesadas** (dividir o código, criar o núcleo): usar temporariamente um plano superior ou o pagamento por uso, e voltar ao de US$ 20 depois. Confirmar preços e limites atuais antes de decidir.

### 9.7 Recomendação

1. Começar pelo **piloto** (rede de proteção) e medir.
2. Em paralelo, você me envia as **regras do Firestore** para a etapa de segurança.
3. Só depois do piloto decidir o ritmo e se compensa um plano maior nas etapas de módulos e núcleo.

Fontes consultadas (terceiros e não oficiais; confirme no site oficial): [Anthropic — about Claude's Pro plan usage](https://support.claude.com/en/articles/8324991-about-claude-s-pro-plan-usage), [DataCamp — Claude Code usage limits](https://www.datacamp.com/tutorial/claude-code-usage-limits), [TechCrunch — new rate limits](https://techcrunch.com/2025/07/28/anthropic-unveils-new-rate-limits-to-curb-claude-code-power-users/), [Portkey — everything we know about Claude Code limits](https://blog.portkey.ai/blog/claude-code-limits).
