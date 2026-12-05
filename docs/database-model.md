# Modelagem do Banco de Dados — Netflix Wrapped

## 1. Visão geral

O banco de dados do projeto Netflix Wrapped será utilizado para armazenar o histórico de visualizações da Netflix enviado pelo usuário por meio de um arquivo CSV, e a estrutura foi planejada para permitir consultas SQL e gerar as estatísticas da retrospectiva.

O banco será composto por duas tabelas: `imports` e `viewing_history`.

A tabela `imports` armazenará informações sobre cada arquivo importado, enquanto a tabela `viewing_history` armazenará os registros individuais de visualizações presentes nesses arquivos.

## 2. Tabela `imports`

A tabela `imports` será responsável por registrar cada importação de arquivo CSV realizada na aplicação.

| Campo            | Tipo      | Descrição                                                   |
| ---------------- | --------- | ----------------------------------------------------------- |
| id               | UUID      | Identificador único da importação (chave primária).         |
| file_name        | VARCHAR   | Nome do arquivo CSV enviado.                                |
| status           | VARCHAR   | Situação da importação: processing, completed ou failed.    |
| total_records    | INTEGER   | Quantidade total de registros encontrados no arquivo.       |
| valid_records    | INTEGER   | Quantidade de registros válidos processados.                |
| rejected_records | INTEGER   | Quantidade de registros rejeitados durante o processamento. |
| created_at       | TIMESTAMP | Data e horário em que a importação foi realizada.           |

## 3. Tabela `viewing_history`

A tabela `viewing_history` armazenará os registros de visualizações extraídos do CSV da Netflix.

| Campo            | Tipo    | Descrição                                                                   |
| ---------------- | ------- | --------------------------------------------------------------------------- |
| id               | BIGINT  | Identificador único do registro (chave primária).                           |
| import_id        | UUID    | Identificador da importação à qual o registro pertence (chave estrangeira). |
| original_title   | VARCHAR | Título original do conteúdo conforme aparece no CSV.                        |
| normalized_title | VARCHAR | Título padronizado para agrupar episódios de uma mesma série.               |
| content_type     | VARCHAR | Tipo de conteúdo: series_episode, movie ou unknown.                         |
| season_number    | INTEGER | Número da temporada, quando identificável. Pode ser nulo.                   |
| watched_at       | DATE    | Data em que o conteúdo foi assistido.                                       |

## 4. Relacionamento de um para muitos (1\:N)

`imports (1) ───────── (N) viewing_history`

Isso significa que uma única importação pode possuir vários registros de visualização, pois um arquivo CSV pode conter diversas linhas com conteúdos assistidos.

