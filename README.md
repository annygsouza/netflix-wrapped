# 🎬 Netflix Wrapped

O **Netflix Wrapped** é um projeto acadêmico de Engenharia de Dados que transforma o histórico de visualizações da Netflix em uma retrospectiva personalizada! ✨



## 💡 Funcionalidades previstas

- 📂 Importação do histórico de visualizações por arquivo CSV.
- 📊 Ranking das séries mais assistidas.
- 📅 Visualizações organizadas por mês.
- 🏆 Identificação da série mais assistida em cada mês.
- 💗 Descoberta do dia da semana favorito para assistir.
- 📄 Geração de uma retrospectiva em PDF.



## 🛠️ Tecnologias planejadas

| Área                 | Tecnologias                   |
| -------------------- | ----------------------------- |
| Frontend             | React, TypeScript, HTML e CSS |
| Backend              | Node.js, Express e TypeScript |
| Banco de dados       | PostgreSQL e Supabase         |
| Processamento de CSV | Papa Parse                    |
| Validação de dados   | Zod                           |
| Gráficos             | Chart.js                      |
| Geração de PDF       | jsPDF                         |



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

Testes, verificação de tipos e build ficam disponíveis por `npm test`, `npm run typecheck` e `npm run build`, dentro de `backend/`. Frontend e geração de PDF ainda estão pendentes.

---

*Transformando seu histórico de streaming em boas lembranças! 🍿*

