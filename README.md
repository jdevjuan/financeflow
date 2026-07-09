# FinanceFlow — Gerenciador de Finanças Pessoais

Aplicação full-stack para controle de entradas e saídas, com autenticação, categorias
personalizadas, dashboard com gráficos (Chart.js), relatórios por mês/ano e filtros/busca.

**Stack:** Node.js + Express + TypeScript no backend, SQLite via `node:sqlite` (módulo
nativo embutido no Node, sem necessidade de compilação) como banco de dados, JWT para
autenticação, e frontend em HTML/CSS/JS puro com Chart.js.

> **Requisito de versão:** o projeto usa o módulo `node:sqlite`, embutido no Node.js a
> partir da versão 22.5 (estável, sem flag, a partir da 23.4). Rode `node -v` e garanta
> Node **22.5 ou superior** — de preferência a versão LTS mais recente. Isso evita
> depender do pacote `better-sqlite3`, que exige compilar um binário nativo (Python +
> build tools) e costuma falhar em máquinas Windows sem esse ambiente configurado.

## Estrutura do projeto

```
financeflow/
├── src/                    # Backend TypeScript
│   ├── server.ts           # Servidor Express
│   ├── db.ts                # Conexão e schema do SQLite
│   ├── types.ts              # Tipos compartilhados
│   ├── middleware/auth.ts    # Middleware JWT
│   └── routes/
│       ├── auth.routes.ts        # Registro, login, /me
│       ├── categories.routes.ts  # CRUD de categorias
│       ├── transactions.routes.ts# CRUD de lançamentos + filtros
│       └── reports.routes.ts     # Resumo, por categoria, tendência mensal
├── public/                  # Frontend estático
│   ├── index.html            # Dashboard (SPA)
│   ├── login.html / register.html
│   ├── css/style.css
│   └── js/ (api.js, auth.js, dashboard.js)
├── package.json
├── tsconfig.json
└── .env.example
```

## Como rodar

**Pré-requisitos:** Node.js 18+ instalado.

```bash
# 1. Entre na pasta do projeto
cd financeflow

# 2. Instale as dependências
npm install

# 3. Copie o arquivo de ambiente e ajuste o segredo do JWT
cp .env.example .env
# edite o .env e troque JWT_SECRET por um valor aleatório forte

# 4. Rode em modo desenvolvimento (recarrega automaticamente)
npm run dev

# ou, para produção:
npm run build
npm start
```

A aplicação sobe em **http://localhost:3000**. O banco SQLite (`finance.db`) é criado
automaticamente na primeira execução, na raiz do projeto.

## Fluxo de uso

1. Acesse `/register.html` e crie uma conta (algumas categorias padrão de receita/despesa
   são criadas automaticamente).
2. Faça login em `/login.html`.
3. No **Dashboard**, veja o resumo do mês, o gráfico de receitas x despesas dos últimos
   6 meses e a distribuição de despesas por categoria.
4. Em **Lançamentos**, adicione, edite, exclua e filtre entradas/saídas por mês, ano,
   tipo, categoria e busca textual na descrição.
5. Em **Categorias**, crie categorias personalizadas com nome, tipo e cor.
6. Em **Relatórios**, veja a distribuição de receitas e despesas por categoria em
   qualquer mês/ano, com tabela detalhada.

## API — principais endpoints

| Método | Rota | Descrição |
|---|---|---|
| POST | `/api/auth/register` | Cria conta (nome, email, senha) |
| POST | `/api/auth/login` | Autentica e retorna JWT |
| GET | `/api/auth/me` | Dados do usuário logado |
| GET/POST | `/api/categories` | Lista / cria categorias |
| PUT/DELETE | `/api/categories/:id` | Atualiza / remove categoria |
| GET/POST | `/api/transactions` | Lista (com filtros) / cria lançamento |
| PUT/DELETE | `/api/transactions/:id` | Atualiza / remove lançamento |
| GET | `/api/reports/summary` | Total de receitas, despesas e saldo |
| GET | `/api/reports/by-category` | Totais agrupados por categoria |
| GET | `/api/reports/trend` | Série mensal de receitas/despesas |

Filtros de `/api/transactions` e `/api/reports/*`: `month`, `year`, `type`, `categoryId`, `search`.

Todas as rotas (exceto `/api/auth/register` e `/api/auth/login`) exigem o header
`Authorization: Bearer <token>`.

## Segurança

- Senhas com hash `bcrypt`.
- Autenticação via JWT (expira em 7 dias).
- Todos os dados são isolados por `user_id` — cada usuário só acessa seus próprios
  lançamentos e categorias.

## Próximos passos sugeridos

- Exportação de relatórios em PDF/CSV.
- Metas de gastos por categoria com alertas.
- Suporte a múltiplas contas/carteiras.
- Deploy (Render, Railway, Fly.io) trocando o SQLite por Postgres se necessário escalar.
