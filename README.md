# 🐒 Macaco Grelhado · Mapa do projeto

O "mapa mental" do projeto: **quem fala com quem**, **para onde cada rota leva** e **o que cada arquivo faz**.
Leia isto antes de mexer em qualquer coisa. O resumo da ideia e do status está em [RESUMO.md](RESUMO.md), e o prompt para continuar com outro Claude está em [PROMPT-claude-code.md](PROMPT-claude-code.md).

> Os diagramas abaixo usam **Mermaid**. Eles aparecem desenhados no GitHub e no VS Code (com a extensão "Markdown Preview Mermaid Support").

---

## 1. Visão geral: as 4 peças

```mermaid
flowchart LR
    IG([📱 Instagram<br/>bio]) --> LP

    subgraph CLIENTE["👤 Lado do cliente"]
        LP["🏠 landing-page<br/>:5180"]
        CA["🍔 cardapio<br/>:5181"]
    end

    subgraph LOJA["🏪 Lado da loja"]
        PA["🖥️ painel<br/>:5182"]
    end

    API["⚙️ back-end<br/>:4002"]
    API --- DB[("🐬 MySQL<br/>Aiven / local")]

    LP -- "Pedir agora / item" --> CA
    CA -- "logo" --> LP
    CA -- "POST /pedidos<br/>(envia pedido)" --> API
    CA -- "GET /pedidos/:id<br/>(a cada 3 s)" --> API
    PA -- "POST /painel/login" --> API
    PA -- "GET /painel/pedidos<br/>(a cada 2 s)" --> API
    PA -- "PATCH /painel/pedidos/:id<br/>(aceitar, recusar, avançar)" --> API
    PA -- "POST /dashboard/login<br/>GET /dashboard/pedidos<br/>(só gerente)" --> API
    PA -- "editar cardápio, fotos<br/>e destaques" --> API
    CA -- "GET /cardapio" --> API
    LP -- "GET /cardapio<br/>(destaques)" --> API
    API -. "cardápio e fotos" .-> BLOB[("☁️ Vercel Blob")]
    CA -. "sugestão de rua" .-> CEP([🗺️ ViaCEP<br/>reserva: OpenStreetMap])

    LP -. "Avaliar no Google<br/>WhatsApp · Maps · Instagram" .-> EXT([🌐 links externos])
```

| Peça | Pasta | Porta | Para quem | O que faz |
|---|---|---|---|---|
| Landing | `landing-page/` | 5180 | Cliente | Apresenta a loja e leva para o cardápio |
| Cardápio | `cardapio/` | 5181 | Cliente | Monta o pedido, envia e acompanha |
| Painel | `painel/` | 5182 | Loja (com login) | Recebe e gerencia os pedidos · `/dashboard` com login próprio do gerente |
| Back-end | `back-end/` | 4002 | Os dois | Guarda os pedidos e faz o login da loja |

---

## 2. Mapa mental

```mermaid
mindmap
  root((🐒 Macaco Grelhado))
    🏠 landing-page
      Destaque principal com fotos
      Os mais pedidos → item no cardápio
      Fome de gorila → burgers com nome de macaco
      Por que o Macaco?
      Nossa história
      Direto da grelha → galeria + Instagram
      Avaliar no Google
      Onde estamos → mapa, WhatsApp
    🍔 cardapio
      /cardapio → lista + favoritos
      /cardapio/item/:id → foto, obs, peça junto
      /cardapio/carrinho → revisar
      /cardapio/finalizar → dados, entrega com sugestão de rua, pagamento Pix/crédito/débito/dinheiro
      /pedido/:id → acompanhamento ao vivo
    🖥️ painel
      /login → e-mail e senha
      / → Novos, Em andamento, Finalizados
        Aceitar / Recusar com motivo
        Saiu para entrega / Pronto
        Entregue / Retirado
        Alerta sonoro (liga e desliga no botão)
      /dashboard → login do gerente
        Faturamento, vendas, ticket médio
        Gráficos por dia ou hora, mais vendidos, horários
        Pagamentos, entrega × retirada, bairros
        Filtro: hoje, 3, 7, 15, 30 dias ou datas
    ⚙️ back-end
      Pedidos e cardápio no MySQL (Sequelize)
      Login fixo do .env + JWT 12h
      Dois papéis: atendente e gerente
      Rotas públicas do cliente
      Rotas da loja com token
```

---

## 3. A jornada de um pedido

```mermaid
sequenceDiagram
    autonumber
    actor C as 👤 Cliente (celular)
    participant CA as 🍔 cardapio
    participant API as ⚙️ back-end
    participant PA as 🖥️ painel
    actor L as 🏪 Loja

    C->>CA: escolhe "Combo com Coca", vai ao carrinho
    C->>CA: Finalizar (nome, entrega, pagamento)
    CA->>API: POST /pedidos
    API-->>CA: { id: "4821", etapa: 0 }
    CA->>C: abre /pedido/4821 ("Pedido enviado")
    loop a cada 2 s
        PA->>API: GET /painel/pedidos
    end
    API-->>PA: pedido novo 🔔 (som + "(1) Novo pedido!")
    L->>PA: Aceitar
    PA->>API: PATCH /painel/pedidos/4821 { acao: "aceitar" }
    loop a cada 3 s
        CA->>API: GET /pedidos/4821
    end
    API-->>CA: etapa 1
    CA->>C: "Pedido aceito 🔥"
    L->>PA: Saiu para entrega → Entregue
    CA->>C: "Saiu para entrega 🛵" → "Entregue 🍔"
```

### Etapas do pedido (campo `etapa`)

```mermaid
stateDiagram-v2
    [*] --> Enviado: cliente finaliza
    Enviado --> Aceito: painel · Aceitar
    Enviado --> Recusado: painel · Recusar (com motivo)
    Aceito --> Saiu: painel · Saiu para entrega / Pronto para retirar
    Saiu --> Entregue: painel · Entregue / Retirado
    Recusado --> [*]
    Entregue --> [*]

    Enviado: 0 · Enviado
    Aceito: 1 · Aceito (na grelha)
    Saiu: 2 · Saiu / Pronto
    Entregue: 3 · Entregue / Retirado
    Recusado: recusado { motivo }
```

O back-end **não deixa pular etapas**: não dá para avançar um pedido sem aceitar, nem mexer em um pedido finalizado (responde 409).

---

## 4. Cada projeto por dentro

### 🏠 `landing-page/` (porta 5180)

```
src/
├── landing/LandingPage.tsx   ← a página inteira (seções em ordem)
├── landing/landing.css        ← visual só da landing
├── components/Icones.tsx      ← ícone do WhatsApp, estrelas
├── data/loja.ts               ← telefone, endereço, link do Google, Instagram
├── data/cardapio.ts           ← CÓPIA do cardápio (usada nos destaques)
├── config.ts                  ← endereço do cardápio (VITE_URL_CARDAPIO)
└── index.css                  ← cores, fontes e botões (iguais nos 3 front-ends)
public/fotos/                  ← fotos dos burgers + logo.png
```

| Botão ou link | Leva para |
|---|---|
| Pedir agora, Ver cardápio, Começar meu pedido | `cardapio` → `/cardapio` |
| Card dos mais pedidos e chips "fome de gorila" | `cardapio` → `/cardapio/item/:id` |
| Avaliar no Google | ficha do Google Maps (botão "Escrever avaliação") |
| WhatsApp (botão verde) | `wa.me/5588992219121` |
| Abrir no Google Maps | rota até a loja |
| Seguir @macacogrelhado | Instagram |

### 🍔 `cardapio/` (porta 5181)

```
src/
├── App.tsx                         ← rotas ( / redireciona para /cardapio )
├── cardapio/
│   ├── CardapioLayout.tsx          ← envolve tudo com o carrinho
│   ├── pages/
│   │   ├── CardapioPage.tsx        ← /cardapio
│   │   ├── ItemPage.tsx            ← /cardapio/item/:id
│   │   ├── CarrinhoPage.tsx        ← /cardapio/carrinho
│   │   ├── FinalizarPage.tsx       ← /cardapio/finalizar
│   │   └── PedidoPage.tsx          ← /pedido/:id
│   ├── components/
│   │   ├── FotoItem.tsx            ← foto do item (ou ícone se não tiver foto)
│   │   ├── Topo.tsx                ← cabeçalho com botão voltar
│   │   ├── BuscaEndereco.tsx       ← campo de rua com sugestões (ViaCEP/Correios, reserva OpenStreetMap, só Sobral)
│   │   ├── BarraCarrinho.tsx       ← barra amarela "Ver carrinho"
│   │   └── Quantidade.tsx          ← botões − e +
│   ├── context/CarrinhoContext.tsx ← o carrinho (salvo no localStorage)
│   ├── pedidos.ts                  ← fala com a API + etapas do pedido
│   └── cardapio.css
├── data/cardapio.ts                ← ⭐ itens, preços, fotos (fonte principal)
├── data/entrega.ts                 ← bairros e frete, tempos de entrega
├── data/loja.ts                    ← dados da loja
└── config.ts                       ← VITE_URL_LANDING e VITE_URL_API
public/fotos/
```

```mermaid
flowchart LR
    L["/cardapio<br/>lista + favoritos"] -- toca no item --> I["/cardapio/item/:id<br/>foto, obs, peça junto"]
    L -- "+ rápido" --> L
    I -- Adicionar --> L
    L -- barra Ver carrinho --> C["/cardapio/carrinho"]
    C -- Continuar --> F["/cardapio/finalizar"]
    F -- "Fazer pedido<br/>(POST /pedidos)" --> P["/pedido/:id<br/>atualiza sozinho"]
    P -- Fazer outro pedido --> L
    C -- Adicionar mais itens --> L
```

### 🖥️ `painel/` (porta 5182)

```
src/
├── App.tsx                        ← /login, /, /dashboard/login e /dashboard
├── pages/LoginPage.tsx            ← e-mail + senha (serve para o painel e para o dashboard)
├── pages/PedidosPage.tsx          ← 3 colunas, busca a cada 2 s, som, botão "Ver dashboard"
├── pages/DashboardPage.tsx        ← números, filtros de período e gráficos (só gerente)
├── pages/EquipePage.tsx           ← /dashboard/equipe: contas da equipe e histórico de alterações
├── components/ModalSenha.tsx      ← "Minha senha" (painel e equipe)
├── pages/CardapioEditorPage.tsx   ← /cardapio e /dashboard/cardapio: itens, fotos, preços e até 5 destaques
├── components/FormItem.tsx        ← formulário do item, com envio de foto e prévia
├── foto.ts                        ← reduz a foto no navegador antes de enviar (até 1200 px, WEBP)
├── components/GraficoBarras.tsx   ← gráfico de barras em HTML/CSS (vertical e horizontal)
├── dashboard.ts                   ← períodos e cálculos (faturamento, mais vendidos...)
├── planilha.ts                    ← gera a planilha do Excel do período (ExcelJS, carregado só no clique)
├── dashboard.css
├── components/PedidoCard.tsx      ← um pedido + botões de ação
├── components/ModalRecusa.tsx     ← escolher o motivo da recusa
├── components/RotaProtegida.tsx   ← sem token → /login (ou /dashboard/login)
├── api.ts                         ← chamadas à API + 2 tokens separados (painel e dashboard)
├── som.ts                         ← "ding-dong" gerado pelo navegador
└── painel.css
public/logo.png
```

- **Login do atendente (pedidos):** `PAINEL_USUARIO` e `PAINEL_SENHA`, no `back-end/.env`. Hoje são `vitor.teste@gmail.com` e a senha de teste.
- **Login do gerente (dashboard):** `GERENTE_USUARIO` e `GERENTE_SENHA`, no `back-end/.env`. Hoje é `gerente.teste@gmail.com` (senha de teste no `.env`).
- **Os dois logins são separados.** O botão "📊 Ver dashboard" no painel pede o login do gerente. O token do atendente é **recusado** pela API do dashboard (401), então o atendente não vê o financeiro nem sabendo o endereço.
- **Planilha do Excel:** o botão "📥 Baixar planilha" no dashboard gera um `.xlsx` do período escolhido, com 5 abas: **Resumo** (números, categorias, pagamentos, entrega × retirada, bairros), **Por dia**, **Produtos**, **Pedidos** e **Horários**.
- **Dashboard:** conta como venda só o pedido **aceito e não recusado**. O faturamento inclui a taxa de entrega. Cada número é comparado com o período anterior do mesmo tamanho, e a tela se atualiza sozinha a cada 15 s.
- **Token vencido ou inválido:** a API responde 401 e a tela volta sozinha para o login correspondente.

### ⚙️ `back-end/` (porta 4002)

```
app.js                          ← sobe o Express: helmet, CORS restrito, limites, /health, rotas, erros
src/config.js                   ← lê e confere o .env (o servidor não sobe se faltar variável)
src/esquemas.js                 ← validação de entrada de todas as rotas (Zod)
src/seguranca.js                ← comparação de senha em tempo constante + chave secreta do pedido
src/middlewares/validar.js      ← aplica os esquemas do Zod em body, params e query
src/middlewares/limites.js      ← rate limiting (geral, login e novos pedidos)
src/routes/pedidoRoutes.js      ← rotas públicas (cliente)
src/routes/painelRoutes.js      ← login + rotas da loja (atendente)
src/routes/dashboardRoutes.js   ← login do gerente + pedidos por período
src/routes/cardapioRoutes.js    ← cardápio público + edição pela equipe + envio de foto
src/cardapioInicial.json        ← cardápio de partida (gerado do cardapio.ts)
src/middlewares/autenticar.js   ← confere o token JWT e o papel (atendente ou gerente)
scripts/demo-vendas.js          ← gera ou apaga vendas de demonstração
src/app.js                      ← monta o Express (separado do app.js da raiz, para os testes)
src/database.js                 ← conexão Sequelize com o MySQL (SSL com o certificado da Aiven)
src/models/pedido.js            ← tabela "pedidos" (número sequencial + chave secreta)
src/models/itemCardapio.js      ← tabela "itens_cardapio"
src/fotos.js                    ← fotos enviadas: Vercel Blob (ou data/fotos no computador)
src/tratar.js                   ← erros de regra de negócio (ErroApi) das rotas assíncronas
scripts/criarTabelas.js         ← npm run db:criar: tabelas, cardápio inicial e as primeiras contas
src/models/usuario.js           ← tabela "usuarios" (senha com bcrypt, papel, ativo, versaoToken)
src/models/registro.js          ← tabela "registros": histórico de quem fez o quê
src/contas.js                   ← login (bcrypt), token e gravação do histórico
src/routes/contaRoutes.js       ← /painel/login, /dashboard/login, /conta e /conta/senha
src/routes/equipeRoutes.js      ← contas da equipe e histórico (só gerente)
.env / .env.example             ← logins do painel e do gerente, JWT_SECRET, PORT
```

| Método | Rota | Quem usa | Precisa de login? | O que faz |
|---|---|---|---|---|
| POST | `/pedidos` | cardápio | ❌ | Cria o pedido e devolve o `id` |
| GET | `/pedidos/:id?chave=` | cardápio | 🔑 chave do pedido | Mostra o pedido (acompanhamento). Sem a chave secreta, responde 404 |
| GET | `/cardapio` | cardápio e landing | ❌ | Itens disponíveis (os pausados não aparecem) e destaques |
| GET | `/painel/cardapio` | painel | ✅ atendente ou gerente | Todos os itens, inclusive os pausados |
| POST / PUT / DELETE | `/painel/cardapio/itens[/:id]` | painel | ✅ atendente ou gerente | Criar, editar e excluir item (máximo de 5 destaques) |
| POST | `/painel/cardapio/foto` | painel | ✅ atendente ou gerente | Foto JPG, PNG ou WEBP de até 3 MB. O tipo real é conferido pelos bytes do arquivo |
| GET | `/conta` · POST `/conta/senha` | painel e dashboard | ✅ qualquer conta | Quem está logado · trocar a própria senha (derruba os outros logins) |
| GET / POST / PATCH | `/dashboard/usuarios[/:id]` | equipe | ✅ gerente | Listar, criar, desativar, trocar senha e papel |
| GET | `/dashboard/registros` | equipe | ✅ gerente | Histórico de alterações (cardápio, pedidos, contas, logins) |
| GET | `/health` | monitoramento | ❌ | `{ status: "ok" }` (UptimeRobot e para "acordar" o servidor) |
| POST | `/painel/login` | painel | ❌ | Confere e-mail e senha e devolve o token (12 h) |
| GET | `/painel/pedidos` | painel | ✅ | Lista todos os pedidos |
| PATCH | `/painel/pedidos/:id` | painel | ✅ | `{ acao: "aceitar" \| "recusar" \| "avancar", motivo? }` |
| POST | `/dashboard/login` | dashboard | ❌ | Confere o login do gerente e devolve o token (12 h) |
| GET | `/dashboard/pedidos?de=&ate=` | dashboard | ✅ gerente | Pedidos criados no período (datas em milissegundos) |

### 🔒 Segurança do back-end

| Proteção | Como funciona |
|---|---|
| **Rate limiting** | Geral: 1000 requisições/15 min por IP (o painel consulta a cada 2 s). Login: 10 tentativas erradas/15 min, um contador para o painel e outro para o dashboard. Novos pedidos: 15/15 min por IP |
| **Helmet** | Cabeçalhos de segurança na API e sem `X-Powered-By`. Os 3 sites têm cabeçalhos equivalentes no `vercel.json` |
| **CORS restrito** | Só os endereços de `CORS_ORIGINS` podem chamar a API, com os métodos GET, POST, PUT, PATCH e DELETE. Em produção é obrigatório |
| **Validação (Zod)** | Body, params e query de todas as rotas, com tamanho máximo nos textos, preço e quantidade com limite, e pagamento só com os valores conhecidos |
| **Pedido de outra pessoa** | Cada pedido tem uma `chave` secreta de 32 caracteres, que vai só no link de quem pediu. Trocar o número na URL não mostra o pedido dos outros |
| **Login** | E-mail e senha comparados em tempo constante. O token do atendente vale 8 h e o do gerente 2 h. O gerente não acessa o painel e o atendente não acessa o dashboard |
| **Erros** | O cliente recebe só "Erro interno"/"Requisição inválida"; o detalhe fica no log do servidor |
| **Corpo** | Até 10 kb por requisição |

### 🔒 Privacidade (LGPD)

| O quê | Como funciona |
|---|---|
| **Política de privacidade** | Página `/privacidade` no cardápio, com link no rodapé da landing, no cardápio, no checkout e na tela do pedido |
| **Aviso no checkout** | Antes de "Fazer pedido": para que os dados servem e que são apagados em 90 dias. Caixa "Lembrar meus dados neste aparelho" (desmarcada = nada fica salvo no navegador) |
| **Apagar sozinho** | A cada 6 h (e ao ligar o servidor), pedidos com mais de `RETENCAO_DIAS` (padrão 90) perdem nome, telefone, endereço, referência e observações. Itens e valores ficam, para o dashboard. O histórico da equipe é apagado depois de 1 ano. Na hora: `npm run lgpd:limpar` |
| **Cliente pede exclusão** | Botão "Apagar meus dados" na tela do pedido já entregue (`DELETE /pedidos/:id?chave=`). Apaga os dados de todos os pedidos finalizados do mesmo telefone e fica no histórico (filtro 🔒 Privacidade), sem guardar o dado apagado |
| **Quem vê** | O dashboard do gerente não recebe telefone nem endereço |

**Pagamento** (campo `pagamento` do pedido): `pix`, `credito`, `debito` ou `dinheiro`. Pedidos antigos podem ter `cartao`, que continua aparecendo como "Cartão na entrega".

**Vendas de demonstração** (para o dashboard não ficar vazio na apresentação): `npm run demo:vendas` gera os últimos 60 dias, marcados com `demo: true`, e `npm run demo:limpar` apaga só esses. Os pedidos de verdade não são tocados.

---

## 5. Onde mudar o quê

| Quero mudar… | Arquivo |
|---|---|
| Itens, preços, fotos, descrições e destaques | **Painel → 🍔 Cardápio** (o `cardapio.ts` agora é só o cardápio inicial e a reserva se a API cair) |
| Bairros, frete e tempo de entrega | `cardapio/src/data/entrega.ts` |
| Telefone, endereço, Instagram, link do Google | `src/data/loja.ts` (landing **e** cardápio) |
| Login do painel ou do gerente | `back-end/.env` → reiniciar o back-end |
| Sugestão de rua (cidade, quantidade) | `cardapio/src/cardapio/components/BuscaEndereco.tsx` |
| Formas de pagamento | `cardapio/src/cardapio/pedidos.ts` + `painel/src/components/PedidoCard.tsx` |
| Períodos e cálculos do dashboard | `painel/src/dashboard.ts` |
| Motivos de recusa | `painel/src/components/ModalRecusa.tsx` |
| Cores e fontes | `src/index.css` dos 3 front-ends |
| Fotos | `public/fotos/` (originais em `imagens/`, recortes em `imagens/site/`) |
| Enquadramento de uma foto com texto | campo `posicaoFoto` do item (ex.: Abu = `center 12%`) |
| Endereços em produção | variáveis `VITE_URL_*` no Vercel (ver `src/config.ts`) |

---

## 6. Como rodar

```bash
cd back-end && npm run dev
cd landing-page && npm run dev -- --host
cd cardapio && npm run dev -- --host
cd painel && npm run dev -- --host
```

| | Computador | Celular (mesmo Wi-Fi) |
|---|---|---|
| Landing | http://localhost:5180 | http://IP-DO-PC:5180 |
| Cardápio | http://localhost:5181/cardapio | http://IP-DO-PC:5181/cardapio |
| Painel | http://localhost:5182 | http://IP-DO-PC:5182 |
| Dashboard | http://localhost:5182/dashboard | http://IP-DO-PC:5182/dashboard |

O IP do computador aparece com `ipconfig`, na linha IPv4 do Wi-Fi (ex.: 192.168.0.14).
