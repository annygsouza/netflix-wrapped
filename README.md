# Netflix Wrapped

Aplicação web que transforma o histórico de visualização da Netflix em uma retrospectiva personalizada.

## Objetivo

Desenvolver uma aplicação capaz de importar um arquivo CSV com o histórico de episódios assistidos e apresentar estatísticas sobre os hábitos de visualização do usuário.

## Funcionalidades

- Importação de histórico em CSV.
- Validação dos registros importados.
- Histórico de importações.
- Ranking de séries mais assistidas.
- Estatísticas de atividade mensal.
- Destaque das séries mais assistidas em cada mês.
- Identificação do dia da semana com maior atividade.
- Visualização de retrospectivas de importações anteriores.
- Interface responsiva para diferentes tamanhos de tela.

## 🛠️ Tecnologias utilizadas

| Área | Tecnologias |
|---|---|
| Frontend | React, TypeScript, Vite, HTML e CSS |
| Backend | Node.js, Express e TypeScript |
| Banco de dados | PostgreSQL e Supabase |
| Gráficos | Chart.js e react-chartjs-2 |
| Comunicação | API REST e Fetch API |

## 🗄️ Engenharia de Dados

O projeto utiliza um fluxo de processamento de dados (ETL):

**CSV → Extração → Transformação → PostgreSQL → Consultas SQL → Dashboard**

Os dados são organizados e processados para gerar as estatísticas apresentadas na retrospectiva.

## Backend

A API em `backend/` cobre importação, consulta de importações e estatísticas. O CSV aceito tem uma linha por episódio e estas colunas:

```csv
watched_at,series_title,season_number
2025-01-03,Dark,1
2025-01-04,Dark,
```

`watched_at` deve usar `AAAA-MM-DD`; `season_number` é opcional e, quando informado, deve ser um inteiro positivo. Linhas inválidas são contabilizadas como rejeitadas, enquanto as válidas são armazenadas como episódios. O arquivo pode ter até 5 MB.

Para iniciar a API localmente:

1. Aplique `migrations/001_create_initial_tables.sql` no banco PostgreSQL/Supabase.
2. Entre em `backend/`, instale as dependências e crie um `.env` com base em `.env.example`.
3. Configure `DATABASE_URL` e, para uma conexão PostgreSQL com TLS, `DATABASE_SSL=true`. Se em desenvolvimento o Node rejeitar a cadeia de certificados, use `DATABASE_SSL_REJECT_UNAUTHORIZED=false` somente localmente e com dados de teste; isso desativa a verificação do certificado e não deve ser usado em produção.
4. Execute `npm run dev`.

O contrato de endpoints e respostas está em [docs/api-contract.md](docs/api-contract.md). A API aceita origem frontend `http://localhost:5173` por padrão; configure `CORS_ORIGIN` para mudar a origem permitida.

Testes, verificação de tipos e build ficam disponíveis por `npm test`, `npm run typecheck` e `npm run build`, dentro de `backend/`.

---

## Frontend

O frontend foi desenvolvido com React, TypeScript e Vite. Ele permite selecionar e importar arquivos CSV, consultar o histórico de importações e visualizar retrospectivas com estatísticas e gráficos.

A interface possui ajustes responsivos para diferentes tamanhos de tela.

### Visualização da retrospectiva

O dashboard apresenta informações sobre os hábitos de visualização do usuário, incluindo:

- Total de episódios assistidos.
- Quantidade de séries diferentes.
- Ranking de séries mais assistidas.
- Atividade de visualização por mês.
- Série destaque de cada mês.
- Dia da semana com maior atividade.

O usuário também pode selecionar uma importação anterior no histórico para visualizar sua retrospectiva correspondente.

## Status do projeto

O projeto conta com frontend, backend e banco de dados integrados. A importação de CSV e a consulta das estatísticas foram testadas durante o desenvolvimento.

### Como executar o frontend

1. Entre na pasta `frontend/`.
2. Instale as dependências:
   ```bash
   npm install
   ```
3. Configure o arquivo `.env` com a URL da API:
   ```env
   VITE_API_URL=http://localhost:3001
   ```
4. Inicie o frontend:
   ```bash
   npm run dev
   ```

O frontend estará disponível em `http://localhost:5173`.

---

*Transformando seu histórico de streaming em boas lembranças! 🍿*