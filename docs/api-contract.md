# Contrato HTTP do backend

Base URL local: `http://localhost:3001`. Os endpoints retornam JSON, exceto o upload, que recebe `multipart/form-data`. O backend é destinado ao protótipo local e ainda não tem autenticação.

## `GET /health`

Verifica se o processo da API está ativo. Não verifica a conexão com o banco.

```json
{ "status": "ok" }
```

## `POST /api/imports`

Recebe um arquivo no campo `file` do formulário multipart. Limite de 5 MB.

CSV esperado, em UTF-8:

```csv
watched_at,series_title,season_number
2025-01-03,Dark,1
2025-01-04,Dark,
```

`watched_at` usa `AAAA-MM-DD`; `season_number` pode ficar vazio ou ser um inteiro positivo. As colunas `watched_at` e `series_title` são obrigatórias; `season_number` é a única coluna opcional reconhecida. Títulos são agrupados ignorando diferenças entre maiúsculas e minúsculas e espaços nas extremidades.

Sucesso (`201`):

```json
{
  "id": "a9c20366-6bd5-4db8-ae41-9b6a8f4cd771",
  "fileName": "history.csv",
  "totalRecords": 2,
  "validRecords": 2,
  "rejectedRecords": 0,
  "rejectionDetails": []
}
```

Linhas inválidas são rejeitadas individualmente; as válidas são gravadas numa transação e ficam associadas à importação. `rejectionDetails` contém no máximo 50 ocorrências e não é persistido no banco. CSV malformado ou com cabeçalho inválido retorna `400`; arquivo acima do limite retorna `413`.

## `GET /api/imports`

Lista importações mais recentes primeiro.

Parâmetros opcionais: `limit` (padrão 20, máximo 100) e `offset` (padrão 0).

```json
{
  "items": [
    {
      "id": "a9c20366-6bd5-4db8-ae41-9b6a8f4cd771",
      "fileName": "history.csv",
      "status": "completed",
      "totalRecords": 2,
      "validRecords": 2,
      "rejectedRecords": 0,
      "createdAt": "2025-01-05T12:00:00.000Z"
    }
  ],
  "limit": 20,
  "offset": 0
}
```

## `GET /api/imports/:id`

Retorna os mesmos campos de uma importação individual. UUID inválido retorna `400`; ID inexistente retorna `404`.

## `GET /api/analytics`

Calcula o conjunto de estatísticas usado pelo dashboard e PDF.

Parâmetros opcionais: `importId` (UUID de uma importação concluída) e `limit` para o ranking (padrão 10, máximo 50). Sem `importId`, agrega todas as importações concluídas. Um ID inválido retorna `400`; importação inexistente ou não concluída retorna `404`.

```json
{
  "importId": null,
  "totalEpisodes": 3,
  "dateRange": { "from": "2025-01-03", "to": "2025-02-02" },
  "ranking": [
    { "title": "Dark", "episodeCount": 2 }
  ],
  "monthlyActivity": [
    { "month": "2025-01", "episodeCount": 2 },
    { "month": "2025-02", "episodeCount": 1 }
  ],
  "monthlyLeaders": [
    { "month": "2025-01", "title": "Dark", "episodeCount": 2 }
  ],
  "favoriteWeekday": {
    "weekday": 1,
    "label": "segunda-feira",
    "episodeCount": 2
  }
}
```

`ranking` contém até `limit` séries, ordenadas por episódios decrescentes e título normalizado crescente em caso de empate. `monthlyActivity` inclui meses sem episódios entre a primeira e a última visualização. `monthlyLeaders` retorna uma série por mês; empates também são resolvidos pelo título normalizado. `favoriteWeekday.weekday` usa ISO-8601 (segunda-feira `1` a domingo `7`); empate favorece o primeiro dia da semana. Sem dados, arrays ficam vazios, `totalEpisodes` é `0`, datas são `null` e `favoriteWeekday` é `null`.

Importações são cumulativas: importar o mesmo histórico novamente duplica sua contribuição quando analytics são consultadas sem `importId`. Para mostrar uma importação específica, use o ID retornado no upload.