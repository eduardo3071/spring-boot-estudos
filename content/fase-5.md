# Fase 5 — Banco de dados e persistência

Dec 15, 2026 · @Eduardo Oliveira Rodrigues Cardoso

Esta fase troca os repositórios em memória por um banco de verdade: você aprende SQL e modelagem, depois como o Java conversa com o PostgreSQL (JDBC, JPA, Hibernate, Spring Data), versiona o esquema e acelera leituras com cache. São 15 tópicos, cada um com conceito, código, armadilhas e exercícios, mais um sistema de pedidos como projeto.

## Como estudar esta fase

Reserve de 7 a 9 semanas. A regra de ouro: **aprenda SQL antes do ORM**. Quem pula direto para JPA vira refém de "mágica" que não entende e produz sistemas lentos (o famoso problema N+1). Quem domina SQL usa o Hibernate como ferramenta e sabe quando contorná-lo.

### A grande imagem

| Camada | O que é | Tópicos |
| --- | --- | --- |
| **Banco** | Onde os dados vivem, com garantias (ACID, constraints) | 1 a 7 |
| **Driver** | Fala o protocolo do banco | 8 (JDBC) |
| **Especificação ORM** | Contrato: mapear objetos em tabelas | 9 (JPA) |
| **Implementação ORM** | Quem de fato faz: gera SQL, cache, *dirty checking* | 10 (Hibernate) |
| **Produtividade** | Repositórios prontos sobre o JPA | 11 (Spring Data JPA) |
| **Consultas** | Linguagem orientada a objetos e consultas dinâmicas | 12 (JPQL, Criteria) |
| **Evolução do esquema** | Versionar mudanças no banco | 13 (Flyway/Liquibase) |
| **Desempenho** | Cache em memória rápido | 14 e 15 (Redis, Spring Cache) |

O caminho de uma chamada: `Service → Repository (Spring Data) → JPA/Hibernate → JDBC → driver → PostgreSQL`. Cada seta é uma camada que você vai abrir.

### Mapa e tempo sugerido

| # | Tópico | Tempo | Pergunta que responde |
| --- | --- | --- | --- |
| 1 | SQL avançado | 5 dias | Como consulto e transformo dados com elegância? |
| 2 | Modelagem relacional | 4 dias | Como desenho as tabelas e relacionamentos? |
| 3 | Normalização | 2 dias | Como evito redundância e anomalias? |
| 4 | Joins e Subqueries | 4 dias | Como combino várias tabelas? |
| 5 | Índices e otimização | 5 dias | Por que a consulta está lenta e como acelero? |
| 6 | Transactions e ACID | 4 dias | Como garantir consistência com concorrência? |
| 7 | PostgreSQL | 3 dias | O que o Postgres tem de especial? |
| 8 | JDBC | 3 dias | Como o Java fala com o banco, por baixo de tudo? |
| 9 | JPA | 5 dias | Como mapear classes em tabelas? |
| 10 | Hibernate | 5 dias | O que acontece por trás do JPA? |
| 11 | Spring Data JPA | 4 dias | Como evito escrever repositórios? |
| 12 | JPQL e Criteria | 3 dias | Como faço consultas complexas e dinâmicas? |
| 13 | Migrations | 3 dias | Como versiono o esquema? |
| 14 | Redis | 3 dias | Como guardo dados quentes em memória? |
| 15 | Spring Cache | 2 dias | Como uso cache sem poluir o código? |

### Ambiente: PostgreSQL com Docker

Não instale o Postgres "na mão": use um contêiner descartável. Crie `docker-compose.yml` na raiz do projeto:

```yaml
services:
  postgres:
    image: postgres:17            # confira a versão estável atual
    environment:
      POSTGRES_DB: pedidos
      POSTGRES_USER: app
      POSTGRES_PASSWORD: app_dev   # só para desenvolvimento local!
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
  redis:
    image: redis:7
    ports:
      - "6379:6379"
volumes:
  pgdata:
```

```bash
docker compose up -d
docker compose exec postgres psql -U app -d pedidos     # abre o console SQL
```

Ferramentas útil: o `psql` (linha de comando), **DBeaver** ou o *Database* do IntelliJ (interface gráfica). Para praticar SQL sem Java, use o `psql` ou o editor SQL do IntelliJ.

### Como estudar

1. Tópicos 1 a 7: **só SQL**, no `psql`. Crie um banco de e-commerce (clientes, produtos, pedidos) e escreva dezenas de consultas.
2. Tópico 8: acesse o mesmo banco por JDBC puro, para sentir a dor que o ORM resolve.
3. Tópicos 9 a 12: mapeie o mesmo modelo com JPA, **ligando o log do SQL gerado** o tempo todo.
4. Tópicos 13 a 15: versione o esquema e adicione cache.
5. Projeto: o sistema de pedidos, no final.

**Atalho de aprendizado:** em toda configuração JPA, ative `spring.jpa.show-sql=true` (ou, melhor, o log `org.hibernate.SQL` em DEBUG). Você só domina o ORM quando consegue prever o SQL que ele gera.

### Como esta fase se liga às anteriores

A Fase 4 isolou os repositórios atrás de interfaces; agora você troca a implementação em memória pela real. Transações são aspectos (AOP) com proxy; eventos `AFTER_COMMIT` ganham sentido pleno; perfis separam H2/Postgres; as Fases 2 e 6 voltam como concorrência e segurança de dados.

## 1. SQL avançado

SQL é **declarativo**: você descreve *o que* quer, e o banco decide *como* obter. Dominar SQL é a habilidade de maior retorno desta fase, porque ela dura a carreira inteira e independe de framework.

### O esquema de estudo

Use este modelo mínimo nos exemplos (você o criará no `psql`):

```sql
CREATE TABLE cliente (
    id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome      TEXT        NOT NULL,
    email     TEXT        NOT NULL UNIQUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE produto (
    id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome    TEXT           NOT NULL,
    preco   NUMERIC(12,2)  NOT NULL CHECK (preco >= 0),
    estoque INTEGER        NOT NULL DEFAULT 0 CHECK (estoque >= 0)
);

CREATE TABLE pedido (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cliente_id BIGINT      NOT NULL REFERENCES cliente(id),
    status     TEXT        NOT NULL DEFAULT 'NOVO',
    criado_em  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE item_pedido (
    pedido_id  BIGINT        NOT NULL REFERENCES pedido(id) ON DELETE CASCADE,
    produto_id BIGINT        NOT NULL REFERENCES produto(id),
    quantidade INTEGER       NOT NULL CHECK (quantidade > 0),
    preco_unit NUMERIC(12,2) NOT NULL,
    PRIMARY KEY (pedido_id, produto_id)
);
```

Repare nas decisões: dinheiro em `NUMERIC` (nunca `FLOAT`, mesma razão do `BigDecimal`), `TIMESTAMPTZ` para instantes (fuso correto), `CHECK` e `NOT NULL` protegendo regras no próprio banco.

### Ordem lógica de execução

Você escreve `SELECT` primeiro, mas o banco processa nesta ordem, e isso explica quase todos os erros de iniciante:

`FROM/JOIN` → `WHERE` → `GROUP BY` → `HAVING` → **`SELECT`** → `DISTINCT` → `ORDER BY` → `LIMIT`

Por isso um *alias* definido no `SELECT` não pode ser usado no `WHERE` (ainda não existe), mas pode no `ORDER BY`.

### Agregação: `GROUP BY` e `HAVING`

```sql
-- faturamento por cliente, só de quem gastou mais de 1000
SELECT c.nome,
       COUNT(DISTINCT p.id)                  AS pedidos,
       SUM(i.quantidade * i.preco_unit)      AS total
FROM cliente c
JOIN pedido p       ON p.cliente_id = c.id
JOIN item_pedido i  ON i.pedido_id  = p.id
WHERE p.status <> 'CANCELADO'                -- filtra LINHAS, antes de agrupar
GROUP BY c.id, c.nome
HAVING SUM(i.quantidade * i.preco_unit) > 1000   -- filtra GRUPOS, depois de agrupar
ORDER BY total DESC;
```

`WHERE` filtra linhas antes; `HAVING` filtra grupos depois. Colunas no `SELECT` ou estão no `GROUP BY` ou estão dentro de uma função de agregação.

### CTEs (`WITH`): consultas legíveis em etapas

```sql
WITH total_pedido AS (
    SELECT pedido_id, SUM(quantidade * preco_unit) AS total
    FROM item_pedido GROUP BY pedido_id
),
gasto_cliente AS (
    SELECT p.cliente_id, SUM(t.total) AS gasto
    FROM pedido p JOIN total_pedido t ON t.pedido_id = p.id
    GROUP BY p.cliente_id
)
SELECT c.nome, g.gasto
FROM gasto_cliente g JOIN cliente c ON c.id = g.cliente_id
WHERE g.gasto > (SELECT AVG(gasto) FROM gasto_cliente);
```

CTEs organizam o raciocínio como "variáveis" de consulta. Existem também **CTEs recursivas** (`WITH RECURSIVE`), úteis para hierarquias (categorias, organogramas):

```sql
WITH RECURSIVE arvore AS (
    SELECT id, nome, pai_id, 1 AS nivel FROM categoria WHERE pai_id IS NULL
    UNION ALL
    SELECT c.id, c.nome, c.pai_id, a.nivel + 1
    FROM categoria c JOIN arvore a ON c.pai_id = a.id
)
SELECT * FROM arvore ORDER BY nivel;
```

### Funções de janela (window functions)

Calculam sobre um conjunto de linhas **sem colapsar** o resultado em um grupo. São o recurso mais poderoso do SQL moderno e muito cobradas em entrevistas.

```sql
-- ranking de produtos por categoria e total acumulado de vendas por dia
SELECT
  produto_id,
  vendido,
  RANK()       OVER (ORDER BY vendido DESC)                       AS ranking_geral,
  ROW_NUMBER() OVER (PARTITION BY categoria ORDER BY vendido DESC) AS posicao_na_categoria,
  SUM(vendido) OVER (ORDER BY dia ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS acumulado,
  LAG(vendido) OVER (ORDER BY dia)                                AS dia_anterior
FROM vendas_diarias;
```

| Função | Para quê |
| --- | --- |
| `ROW_NUMBER()` | Numera linhas (1, 2, 3...), sem empates |
| `RANK()` / `DENSE_RANK()` | Ranking com empates (com ou sem "buracos") |
| `LAG()` / `LEAD()` | Valor da linha anterior / seguinte |
| `SUM() OVER` | Soma acumulada ou móvel |
| `NTILE(n)` | Divide em n faixas (quartis etc.) |
| `FIRST_VALUE()` | Primeiro valor da janela |

`PARTITION BY` é como um `GROUP BY` que não junta as linhas; `ORDER BY` dentro do `OVER` define a ordem da janela.

**Padrão clássico:** "o último pedido de cada cliente" ou "os 3 produtos mais vendidos de cada categoria":

```sql
SELECT * FROM (
  SELECT p.*, ROW_NUMBER() OVER (PARTITION BY cliente_id ORDER BY criado_em DESC) AS rn
  FROM pedido p
) t WHERE rn = 1;
```

### Outros recursos importantes

```sql
-- CASE: lógica condicional
SELECT nome, CASE WHEN estoque = 0 THEN 'ESGOTADO' WHEN estoque < 10 THEN 'BAIXO' ELSE 'OK' END AS situacao FROM produto;

-- COALESCE: primeiro valor não nulo; NULLIF evita divisão por zero
SELECT COALESCE(telefone, 'sem telefone'), total / NULLIF(qtd, 0) FROM t;

-- Operações de conjunto
SELECT email FROM cliente UNION SELECT email FROM lead;      -- sem duplicatas (UNION ALL mantém)
SELECT id FROM produto EXCEPT SELECT produto_id FROM item_pedido;   -- produtos nunca vendidos

-- Paginação
SELECT * FROM produto ORDER BY id LIMIT 20 OFFSET 40;

-- UPSERT (Postgres)
INSERT INTO produto (id, nome, preco) VALUES (1, 'X', 10)
ON CONFLICT (id) DO UPDATE SET preco = EXCLUDED.preco;

-- RETURNING: devolve o que foi gravado
INSERT INTO cliente (nome, email) VALUES ('Ana', 'ana@x.com') RETURNING id;
```

### O cuidado com `NULL`

`NULL` significa "desconhecido" e segue lógica de três valores: `NULL = NULL` não é verdadeiro. Use `IS NULL` / `IS NOT NULL`. `NOT IN (subconsulta com NULL)` retorna **vazio** (armadilha clássica): prefira `NOT EXISTS`. `COUNT(*)` conta linhas; `COUNT(coluna)` ignora nulos.

### Paginação: OFFSET versus keyset

`OFFSET 100000` obriga o banco a ler e descartar 100 mil linhas. Para tabelas grandes use **paginação por cursor (keyset)**:

```sql
SELECT * FROM pedido WHERE id > :ultimo_id ORDER BY id LIMIT 20;   -- usa o índice, custo constante
```

### Mais exemplos na prática

Os exemplos abaixo usam um esquema pequeno de loja. Crie-o para acompanhar:

```sql
create table cliente (
  id        bigint generated always as identity primary key,
  nome      varchar(120) not null,
  estado    char(2)      not null,
  criado_em date         not null default current_date
);

create table pedido (
  id         bigint generated always as identity primary key,
  cliente_id bigint        not null references cliente(id),
  status     varchar(20)   not null,
  total      numeric(12,2) not null,
  criado_em  timestamptz   not null default now()
);

insert into cliente (nome, estado) values ('Ana','SP'),('Bruno','RJ'),('Carla','SP'),('Diego','MG');
insert into pedido (cliente_id, status, total) values
 (1,'PAGO',250.00),(1,'PAGO',120.50),(2,'CANCELADO',80.00),
 (2,'PAGO',310.90),(3,'PENDENTE',59.90),(1,'PENDENTE',20.00);
```

#### Agregação com `GROUP BY` e `HAVING`

```sql
-- faturamento por estado, só onde passou de R$ 200
select  c.estado,
        count(*)                     as qtd_pedidos,
        sum(p.total)                 as faturamento,
        round(avg(p.total), 2)       as ticket_medio,
        min(p.total)                 as menor,
        max(p.total)                 as maior
from    pedido p
join    cliente c on c.id = p.cliente_id
where   p.status = 'PAGO'                 -- WHERE filtra LINHAS (antes de agrupar)
group by c.estado
having  sum(p.total) > 200                -- HAVING filtra GRUPOS (depois de agrupar)
order by faturamento desc;
```

| estado | qtd_pedidos | faturamento | ticket_medio |
| --- | --- | --- | --- |
| SP | 2 | 370.50 | 185.25 |
| RJ | 1 | 310.90 | 310.90 |

#### `CASE`: pivô e classificação

```sql
select  c.estado,
        count(*) filter (where p.status = 'PAGO')      as pagos,       -- sintaxe PostgreSQL
        count(*) filter (where p.status = 'PENDENTE')  as pendentes,
        sum(case when p.status = 'CANCELADO' then 1 else 0 end) as cancelados,  -- SQL padrão
        case
          when sum(p.total) >= 300 then 'ouro'
          when sum(p.total) >= 100 then 'prata'
          else 'bronze'
        end as faixa
from    pedido p join cliente c on c.id = p.cliente_id
group by c.estado;
```

#### Funções de janela: o que o `GROUP BY` não faz

A diferença essencial: `GROUP BY` **colapsa** linhas; a função de janela **mantém** cada linha e calcula olhando um conjunto delas.

```sql
select  p.id,
        c.nome,
        p.total,
        sum(p.total)  over (partition by p.cliente_id)                   as total_do_cliente,
        round(100 * p.total / sum(p.total) over (partition by p.cliente_id), 1) as pct_do_cliente,
        row_number()  over (partition by p.cliente_id order by p.total desc)    as posicao,
        rank()        over (order by p.total desc)                       as rank_geral,
        lag(p.total)  over (partition by p.cliente_id order by p.criado_em)     as pedido_anterior,
        sum(p.total)  over (order by p.criado_em rows between unbounded preceding and current row)
                                                                          as acumulado
from    pedido p join cliente c on c.id = p.cliente_id
order by c.nome, p.criado_em;
```

| Função | Para quê |
| --- | --- |
| `row_number()` | Numeração sem empate (1,2,3) |
| `rank()` / `dense_rank()` | Com empate (1,1,3) / (1,1,2) |
| `lag()` / `lead()` | Valor da linha anterior / seguinte |
| `sum() over (order by …)` | Soma acumulada |
| `ntile(4)` | Divide em quartis |
| `first_value()` / `last_value()` | Primeiro/último da janela |

#### "O pedido mais caro de cada cliente"

```sql
-- com função de janela (portável)
with ranqueado as (
  select p.*, row_number() over (partition by cliente_id order by total desc, id) as rn
  from   pedido p
)
select cliente_id, id, total from ranqueado where rn = 1;
```

```sql
-- com DISTINCT ON (PostgreSQL: mais curto e costuma ser mais rápido)
select distinct on (cliente_id) cliente_id, id, total
from   pedido
order  by cliente_id, total desc, id;
```

#### CTE e CTE recursiva

```sql
with pagos as (
  select cliente_id, sum(total) as total from pedido where status = 'PAGO' group by cliente_id
),
media as (
  select avg(total) as m from pagos
)
select c.nome, p.total
from   pagos p join cliente c on c.id = p.cliente_id, media
where  p.total > media.m;
```

```sql
-- hierarquia de categorias (árvore)
with recursive arvore as (
  select id, nome, pai_id, 1 as nivel, nome::text as caminho
  from   categoria where pai_id is null
  union all
  select c.id, c.nome, c.pai_id, a.nivel + 1, a.caminho || ' > ' || c.nome
  from   categoria c join arvore a on c.pai_id = a.id
)
select repeat('  ', nivel - 1) || nome as hierarquia, caminho from arvore order by caminho;
```

#### `UPSERT`, `RETURNING` e atualização em lote

```sql
-- insere ou atualiza (ON CONFLICT é do PostgreSQL; MySQL usa ON DUPLICATE KEY)
insert into estoque (produto_id, quantidade)
values (10, 5)
on conflict (produto_id)
do update set quantidade = estoque.quantidade + excluded.quantidade
returning produto_id, quantidade;
```

```sql
-- UPDATE lendo de outra tabela
update pedido p
set    status = 'EXPIRADO'
from   cliente c
where  c.id = p.cliente_id
  and  p.status = 'PENDENTE'
  and  p.criado_em < now() - interval '7 days'
returning p.id, c.nome;
```

```sql
-- DELETE seguro: sempre rode o SELECT equivalente antes
select * from pedido where status = 'CANCELADO' and criado_em < now() - interval '1 year';
delete  from pedido where status = 'CANCELADO' and criado_em < now() - interval '1 year';
```

#### `NULL`: a fonte silenciosa de bugs

```sql
select null = null;          -- NULL (não é "true"!)
select null is null;         -- true
select count(*), count(telefone) from cliente;      -- count(coluna) IGNORA nulos
select coalesce(telefone, 'não informado') from cliente;
select nullif(divisor, 0);                           -- evita divisão por zero
select sum(total) from pedido where status = 'INEXISTENTE';   -- NULL, não 0
select coalesce(sum(total), 0) from pedido where status = 'INEXISTENTE';   -- 0
```

```sql
-- NOT IN com subconsulta que devolve NULL não retorna nada: use NOT EXISTS
select * from cliente c where not exists (select 1 from pedido p where p.cliente_id = c.id);
```

#### Datas e intervalos

```sql
select now(), current_date, current_timestamp;
select date_trunc('month', criado_em) as mes, sum(total)
from   pedido group by 1 order by 1;                          -- faturamento mensal
select criado_em + interval '30 days' as vencimento from pedido;
select age(now(), criado_em) from pedido;
select extract(dow from criado_em) as dia_da_semana from pedido;
select generate_series(date '2026-01-01', date '2026-12-01', interval '1 month');  -- calendário
```

---

### Erros comuns

- `SELECT *` em código de produção (traz colunas desnecessárias, quebra se o esquema mudar).
- Usar `FLOAT` para dinheiro.
- Filtrar agregados no `WHERE` (use `HAVING`).
- `COUNT(*)` após `JOIN` 1:N, que **multiplica** linhas (use `COUNT(DISTINCT ...)`).
- Concatenar valores na string de consulta em vez de parâmetros (**SQL Injection**, veja JDBC).
- Esquecer `ORDER BY` com `LIMIT`: sem ordem, o resultado é não determinístico.

### Exercícios

1. Liste os 5 clientes que mais gastaram, com número de pedidos e ticket médio.
2. Para cada cliente, traga o valor do **último** pedido (window function).
3. Calcule a receita diária e o acumulado do mês.
4. Encontre produtos que nunca foram vendidos de três formas (`LEFT JOIN`, `NOT EXISTS`, `EXCEPT`).
5. Escreva uma CTE recursiva para listar uma árvore de categorias com o caminho completo (`Eletrônicos > Celulares`).
6. Reescreva uma paginação com `OFFSET` para paginação por cursor.

## 2. Modelagem relacional

Um banco bem modelado faz o código ficar simples; um mal modelado cobra juros para sempre. A modelagem vem **antes** do código Java e, quase sempre, sobrevive a ele: aplicações são reescritas, dados ficam.

### Os blocos de construção

| Conceito | O que é | Exemplo |
| --- | --- | --- |
| **Tabela** (relação) | Conjunto de linhas com a mesma estrutura | `cliente` |
| **Linha** (tupla) | Um registro | Ana, ana@x.com |
| **Coluna** (atributo) | Uma propriedade com tipo | `email TEXT` |
| **Chave primária (PK)** | Identifica a linha de forma única e imutável | `id` |
| **Chave estrangeira (FK)** | Referência à PK de outra tabela; garante integridade | `pedido.cliente_id` |
| **Constraint** | Regra que o banco impõe | `UNIQUE`, `NOT NULL`, `CHECK` |

### Cardinalidade: os três tipos de relacionamento

**1:N (um para muitos), o mais comum.** O lado "muitos" guarda a FK:

```sql
-- um cliente tem muitos pedidos
CREATE TABLE pedido (
    id         BIGINT PRIMARY KEY,
    cliente_id BIGINT NOT NULL REFERENCES cliente(id)
);
```

**N:N (muitos para muitos)** exige uma **tabela associativa**, que quase sempre ganha atributos próprios:

```sql
-- um pedido tem vários produtos; um produto está em vários pedidos
CREATE TABLE item_pedido (
    pedido_id  BIGINT REFERENCES pedido(id),
    produto_id BIGINT REFERENCES produto(id),
    quantidade INT NOT NULL,
    preco_unit NUMERIC(12,2) NOT NULL,       -- preço NO MOMENTO da compra
    PRIMARY KEY (pedido_id, produto_id)
);
```

**1:1 (um para um)**: use quando uma parte é opcional, rara ou grande (perfil estendido, dados sensíveis separados). A FK recebe `UNIQUE`:

```sql
CREATE TABLE endereco_cobranca (
    cliente_id BIGINT PRIMARY KEY REFERENCES cliente(id),   -- PK = FK garante 1:1
    ...
);
```

Observe `preco_unit` em `item_pedido`: copiar o preço para o item **não é redundância ingênua**, é histórico. Se o preço do produto mudar amanhã, os pedidos antigos devem manter o valor pago.

### Chave primária: natural, substituta ou UUID?

| Opção | Prós | Contras |
| --- | --- | --- |
| **Natural** (CPF, e-mail) | Significado de negócio | Mudam, têm regras, vazam dado pessoal; **evite** como PK |
| **Substituta sequencial** (`BIGINT IDENTITY`) | Pequena, rápida, ordenada | Previsível (não a exponha como segredo), atentação em sistemas distribuídos |
| **UUID** | Única globalmente, gerada na aplicação, não enumerável | Maior (16 bytes), UUID v4 aleatório fragmenta índices; prefira versões ordenadas no tempo (UUID v7) |

Regra prática: **PK substituta** (`BIGINT`) como identidade técnica, mais uma restrição `UNIQUE` na chave natural (e-mail, CPF) para a regra de negócio.

### Escolha de tipos (PostgreSQL)

| Dado | Tipo recomendado | Evite |
| --- | --- | --- |
| Dinheiro | `NUMERIC(12,2)` ou inteiro em centavos | `FLOAT`, `MONEY` |
| Texto | `TEXT` ou `VARCHAR(n)` quando há limite real | — |
| Instante | `TIMESTAMPTZ` | `TIMESTAMP` sem fuso |
| Data civil | `DATE` | — |
| Booleano | `BOOLEAN` | `CHAR(1)` com 'S'/'N' |
| Identificador | `BIGINT`, `UUID` | `SERIAL` antigo (prefira `IDENTITY`) |
| Estados fixos | `TEXT` + `CHECK`, ou `ENUM` | Números mágicos sem significado |
| Dados semiestruturados | `JSONB` (com critério) | JSON como desculpa para não modelar |

### Integridade referencial em ação

```sql
REFERENCES cliente(id)                 -- padrão: não deixa apagar o cliente se há pedidos
REFERENCES pedido(id) ON DELETE CASCADE   -- apagar o pedido apaga seus itens
REFERENCES categoria(id) ON DELETE SET NULL
```

`CASCADE` é conveniente e perigoso: use só para **partes** de um agregado (itens do pedido), nunca entre entidades independentes (apagar um cliente e levar todos os pedidos e o financeiro junto).

### Exclusão lógica e auditoria

Sistemas reais raramente apagam dados. Duas práticas comuns:

- **Soft delete**: coluna `excluido_em TIMESTAMPTZ NULL`. Cuidado: todas as consultas precisam filtrar, e `UNIQUE` precisa ser parcial (`WHERE excluido_em IS NULL`).
- **Colunas de auditoria**: `criado_em`, `atualizado_em`, `criado_por`. Em dados sensíveis ou financeiros, uma tabela de histórico (como `transacao`).

### Do modelo ao diagrama

Antes de codificar, desenhe o **DER** (Diagrama Entidade-Relacionamento) com entidades, atributos e a notação de cardinalidade (pé de galinha). Ferramentas: dbdiagram.io, draw.io, ou o diagrama do DBeaver/IntelliJ gerado a partir do banco. Revise com a pergunta: *"que perguntas o sistema precisa responder, e este modelo as responde sem malabarismo?"*

### Mais exemplos na prática

#### Um esquema completo e comentado

```sql
create table categoria (
  id        bigint generated always as identity primary key,
  nome      varchar(80) not null,
  pai_id    bigint      references categoria(id),          -- auto-relacionamento (árvore)
  constraint uk_categoria_nome unique (nome)
);

create table produto (
  id           bigint generated always as identity primary key,
  sku          varchar(40)   not null,
  nome         varchar(160)  not null,
  preco        numeric(12,2) not null,
  categoria_id bigint        not null,
  ativo        boolean       not null default true,
  criado_em    timestamptz   not null default now(),

  constraint uk_produto_sku      unique (sku),
  constraint ck_produto_preco    check (preco >= 0),
  constraint fk_produto_categoria foreign key (categoria_id)
      references categoria(id) on delete restrict            -- não deixa apagar categoria em uso
);

create table pedido (
  id          bigint generated always as identity primary key,
  cliente_id  bigint      not null references cliente(id),
  status      varchar(20) not null default 'PENDENTE',
  criado_em   timestamptz not null default now(),
  constraint ck_pedido_status check (status in ('PENDENTE','PAGO','ENVIADO','ENTREGUE','CANCELADO'))
);

create table item_pedido (
  pedido_id      bigint        not null,
  produto_id     bigint        not null,
  quantidade     integer       not null,
  preco_unitario numeric(12,2) not null,                    -- preço CONGELADO na compra

  constraint pk_item primary key (pedido_id, produto_id),    -- chave composta
  constraint fk_item_pedido  foreign key (pedido_id)  references pedido(id) on delete cascade,
  constraint fk_item_produto foreign key (produto_id) references produto(id) on delete restrict,
  constraint ck_item_qtd     check (quantidade > 0)
);
```

> `preco_unitario` repetido no item **não** é desnormalização por descuido: é um **fato histórico**. Se o produto mudar de preço amanhã, o pedido de ontem não pode mudar junto.

#### Cardinalidades, na prática

```sql
-- 1:1 → mesma PK nas duas tabelas (ou unique na FK)
create table usuario (id bigint generated always as identity primary key, email varchar(180) not null unique);
create table perfil  (usuario_id bigint primary key references usuario(id) on delete cascade,
                      bio text, avatar_url varchar(300));

-- 1:N → a FK fica no lado "muitos"
create table endereco (id bigint generated always as identity primary key,
                       cliente_id bigint not null references cliente(id) on delete cascade,
                       logradouro varchar(200) not null, cep char(8) not null);

-- N:N → tabela de ligação, com PK composta
create table produto_tag (
  produto_id bigint not null references produto(id) on delete cascade,
  tag_id     bigint not null references tag(id)     on delete cascade,
  primary key (produto_id, tag_id)
);

-- N:N com atributos → a ligação vira entidade própria
create table matricula (
  aluno_id bigint not null references aluno(id),
  turma_id bigint not null references turma(id),
  data_matricula date not null default current_date,
  nota numeric(4,2),
  primary key (aluno_id, turma_id)
);
```

#### Escolhendo os tipos certos

| Precisa de | Use | Evite |
| --- | --- | --- |
| Dinheiro | `numeric(12,2)` | `float`, `double`, `money` |
| Texto variável | `varchar(n)` ou `text` | `char(n)` com desperdício |
| Data e hora com fuso | `timestamptz` | `timestamp` sem fuso |
| Verdadeiro/falso | `boolean` | `char(1)` com 'S'/'N' |
| Identificador | `bigint identity` ou `uuid` | `varchar` com número |
| Conjunto fixo | `varchar` + `check` (ou `enum`) | Número mágico sem documentação |
| Documento semiestruturado | `jsonb` | `text` com JSON dentro |

```sql
-- por que não usar float para dinheiro
select 0.1::float8 + 0.2::float8 = 0.3::float8;    -- false
select 0.1::numeric + 0.2::numeric = 0.3::numeric; -- true
```

#### Ações referenciais

```sql
on delete cascade     -- apagou o pedido, apagam-se os itens (relação de composição)
on delete restrict    -- impede apagar enquanto houver filhos (o padrão mais seguro)
on delete set null    -- o filho sobrevive sem o pai (ex.: produto sem categoria)
on update cascade     -- raro quando a PK é artificial e nunca muda
```

#### Chave natural × chave artificial

```sql
-- artificial (surrogate): padrão recomendado
id bigint generated always as identity primary key

-- natural: CPF como PK parece bom até o dia em que precisa mudar ou é digitado errado
cpf char(11) primary key

-- solução usual: id artificial como PK + unique na chave natural
id  bigint generated always as identity primary key,
cpf char(11) not null unique
```

```sql
-- UUID: bom para ids expostos publicamente e geração distribuída
id uuid primary key default gen_random_uuid()
```

> UUID aleatório como PK em tabelas muito grandes fragmenta índices. Um padrão comum é `bigint` como PK interna e um `uuid` público (`unique`) para a API.

#### Soft delete e auditoria

```sql
alter table produto add column excluido_em timestamptz;
create unique index uk_produto_sku_ativo on produto (sku) where excluido_em is null;  -- índice parcial

-- "apagar"
update produto set excluido_em = now() where id = 10;
-- consultar
select * from produto where excluido_em is null;
```

```sql
create table produto_auditoria (
  id          bigint generated always as identity primary key,
  produto_id  bigint      not null,
  operacao    char(1)     not null,       -- I, U, D
  dados_antes jsonb,
  dados_depois jsonb,
  usuario     varchar(120),
  em          timestamptz not null default now()
);
```

#### Modelo lógico em uma figura

```text
cliente 1 ────< endereco
   │ 1
   └──< pedido 1 ────< item_pedido >──── 1 produto >──── 1 categoria
            │                                 │
            └ 1 ──── 1 pagamento              └──< produto_tag >──── tag
```

---

### Erros comuns

- Tabelas sem PK ou sem FK declaradas (integridade só "na aplicação").
- Guardar listas separadas por vírgula numa coluna (`'1,2,3'`), que viola a 1ª forma normal.
- Reaproveitar a mesma coluna para significados diferentes.
- Usar CPF/e-mail como PK.
- Preço apenas no produto, perdendo o histórico dos pedidos.
- `CASCADE` em todo lugar.
- Nomes inconsistentes: padronize (`snake_case`, singular ou plural, sempre o mesmo).

### Exercícios

1. Modele um sistema de biblioteca (livros, autores, exemplares, empréstimos, usuários): desenhe o DER e escreva o DDL, incluindo o N:N livro-autor.
2. Justifique, para cada tabela, a escolha da PK e das constraints `UNIQUE`/`CHECK`.
3. Decida e justifique onde usar `ON DELETE CASCADE` e onde proibir a exclusão.
4. Adicione histórico de preço do produto: tabela separada ou coluna? Compare.
5. Tente inserir dados que violem cada constraint e leia as mensagens de erro do Postgres.

## 3. Normalização

Normalizar é **organizar as tabelas para que cada fato seja guardado uma única vez**. O objetivo é evitar três anomalias que aparecem quando há redundância.

### O problema: uma tabela "tudo-em-um"

```
pedido_ruim
| pedido | cliente | email_cliente | cidade | produto   | categoria | preco | qtd |
| 1      | Ana     | ana@x.com     | SP     | Mouse     | Perifér. | 50    | 2   |
| 1      | Ana     | ana@x.com     | SP     | Teclado   | Perifér. | 120   | 1   |
| 2      | Ana     | ana@x.com     | SP     | Mouse     | Perifér. | 50    | 1   |
```

| Anomalia | O que acontece aqui |
| --- | --- |
| **Atualização** | Ana muda de e-mail: precisa atualizar 3 linhas; esquecer uma deixa dados contraditórios |
| **Inserção** | Não dá para cadastrar um cliente que ainda não fez pedido |
| **Remoção** | Apagar o único pedido do Mouse faz o produto "sumir" do sistema |

### As formas normais, com intuição

**1FN — valores atômicos, sem grupos repetidos.** Cada célula tem um único valor.

```
❌  telefones = '11999999999, 1133334444'
✅  tabela telefone (cliente_id, numero)
```

**2FN — tudo depende da chave inteira.** Só importa quando a PK é composta. Se a PK é `(pedido, produto)` e `preco_produto` depende só do `produto`, esse atributo pertence à tabela `produto` (dependência parcial).

**3FN — nada depende de atributo não-chave.** Se `cidade` determina `estado`, e `estado` não depende da chave, a dependência é transitiva: crie a tabela `cidade`. Frase para decorar: *"cada atributo depende da chave, de toda a chave, e nada além da chave"*.

**FNBC (Boyce-Codd)** é uma 3FN mais rigorosa; 4FN e 5FN tratam dependências multivaloradas. Na prática profissional, **mirar a 3FN** cobre quase tudo.

### O resultado normalizado

```
cliente(id, nome, email, cidade_id)
cidade(id, nome, uf)
produto(id, nome, categoria_id, preco)
categoria(id, nome)
pedido(id, cliente_id, criado_em)
item_pedido(pedido_id, produto_id, quantidade, preco_unit)
```

Agora o e-mail de Ana existe em **um** lugar; cadastrar um cliente ou um produto não depende de pedidos; apagar um pedido não apaga produto algum.

### Desnormalização: quebrar a regra com propósito

Normalizar é o padrão; **desnormalizar** é uma otimização consciente, feita depois de medir. Casos legítimos:

| Caso | Técnica |
| --- | --- |
| Histórico imutável (preço pago, endereço de entrega no pedido) | Copiar o valor no momento do fato |
| Leitura pesada de agregados | Coluna calculada ou *materialized view* (`total_pedido`) |
| Relatórios analíticos | Modelos em estrela/*data warehouse* (fora desta trilha) |
| Cache | Redis (tópico 14) |

Quando desnormalizar, você assume a responsabilidade de **manter a cópia consistente**. Se não dá para dizer quem atualiza a cópia e quando, não desnormalize.

### Normalização e ORM

O modelo normalizado mapeia naturalmente para entidades JPA com `@ManyToOne`, `@OneToMany` e `@ManyToMany`. Por isso este tópico antecede o JPA: o ORM é só tradutor, o desenho é seu.

### Mais exemplos na prática

#### O mesmo dado, antes e depois de normalizar

**Tabela crua (0FN):** repete cliente, mistura vários produtos em uma coluna e guarda um total que pode divergir.

| pedido_id | cliente | cliente_email | produtos | total |
| --- | --- | --- | --- | --- |
| 1 | Ana Souza | ana@x.com | Caneca; Camiseta | 79.80 |
| 2 | Ana Sousa | ana@x.com | Caneca | 19.90 |

Problemas visíveis: o nome foi digitado de duas formas, `produtos` não é consultável, e não dá para saber a quantidade nem o preço de cada item.

**1FN — um valor por célula:**

```sql
create table pedido_item_1fn (
  pedido_id   bigint not null,
  cliente     varchar(120) not null,
  cliente_email varchar(180) not null,
  produto     varchar(160) not null,
  quantidade  integer not null,
  preco       numeric(12,2) not null,
  primary key (pedido_id, produto)
);
```

**2FN — nada depende de parte da chave.** `cliente` depende só de `pedido_id`, não do par (`pedido_id`, `produto`):

```sql
create table pedido_2fn (
  id bigint primary key,
  cliente varchar(120) not null,
  cliente_email varchar(180) not null
);
create table item_2fn (
  pedido_id bigint not null references pedido_2fn(id),
  produto   varchar(160) not null,
  quantidade integer not null,
  preco numeric(12,2) not null,
  primary key (pedido_id, produto)
);
```

**3FN — nenhum campo depende de outro campo não-chave.** `cliente_email` depende do cliente, não do pedido:

```sql
create table cliente_3fn (
  id bigint generated always as identity primary key,
  nome varchar(120) not null,
  email varchar(180) not null unique
);
create table pedido_3fn (
  id bigint generated always as identity primary key,
  cliente_id bigint not null references cliente_3fn(id)
);
create table produto_3fn (
  id bigint generated always as identity primary key,
  nome varchar(160) not null,
  preco_atual numeric(12,2) not null
);
create table item_3fn (
  pedido_id bigint not null references pedido_3fn(id) on delete cascade,
  produto_id bigint not null references produto_3fn(id),
  quantidade integer not null check (quantidade > 0),
  preco_unitario numeric(12,2) not null,          -- histórico, não é redundância
  primary key (pedido_id, produto_id)
);
```

#### O total calculado, não armazenado

```sql
create view pedido_total as
select p.id, p.cliente_id, sum(i.quantidade * i.preco_unitario) as total
from   pedido_3fn p
join   item_3fn   i on i.pedido_id = p.id
group  by p.id, p.cliente_id;
```

```sql
select * from pedido_total where id = 1;     -- sempre coerente com os itens
```

#### Quando desnormalizar (e como manter a coerência)

Desnormalize **depois** de medir, não por antecipação. Casos legítimos: relatório muito lido, contador caro de calcular, dado histórico.

```sql
-- 1) coluna derivada mantida por trigger
alter table pedido_3fn add column total numeric(12,2) not null default 0;

create or replace function recalcular_total() returns trigger as $$
begin
  update pedido_3fn p
  set    total = coalesce((select sum(quantidade * preco_unitario) from item_3fn i where i.pedido_id = p.id), 0)
  where  p.id = coalesce(new.pedido_id, old.pedido_id);
  return null;
end; $$ language plpgsql;

create trigger trg_item_total
after insert or update or delete on item_3fn
for each row execute function recalcular_total();
```

```sql
-- 2) visão materializada para relatório pesado
create materialized view faturamento_mensal as
select date_trunc('month', p.criado_em) as mes, sum(i.quantidade * i.preco_unitario) as total
from   pedido_3fn p join item_3fn i on i.pedido_id = p.id
group  by 1;

create unique index on faturamento_mensal (mes);
refresh materialized view concurrently faturamento_mensal;     -- em um job noturno
```

#### Quando o JSON é a escolha certa

Atributos que variam por tipo de produto não precisam virar 40 colunas nulas:

```sql
alter table produto add column atributos jsonb not null default '{}'::jsonb;

update produto set atributos = '{"voltagem":"220v","garantiaMeses":24}'::jsonb where id = 1;

select nome, atributos->>'voltagem' as voltagem
from   produto
where  atributos @> '{"voltagem":"220v"}';

create index idx_produto_atributos on produto using gin (atributos);   -- índice para jsonb
```

Regra prática: o que você **filtra, agrupa e relaciona** merece coluna; o que é **descritivo e variável** pode ser `jsonb`.

#### Checklist rápido de modelagem

```text
[ ] Cada tabela representa UMA coisa e tem chave primária.
[ ] Nenhuma coluna guarda lista (CSV) ou vários significados.
[ ] Toda coluna depende da chave inteira e só dela.
[ ] Valores que se repetem viram tabela de referência (status, categoria).
[ ] Dado histórico (preço na compra) é copiado de propósito e documentado.
[ ] Dado calculável não é armazenado — a não ser por desempenho medido, com trigger ou view materializada.
[ ] Restrições (not null, unique, check, FK) estão no banco, não só no Java.
```

---

### Erros comuns

- Normalizar demais sem necessidade (tabelas para valores que nunca mudam nem são consultados).
- Desnormalizar por preguiça, sem mecanismo de consistência.
- Esquecer o histórico: referenciar o preço atual do produto em pedidos antigos.
- Colunas genéricas (`valor1`, `valor2`, `tipo`) que escondem entidades (o antipadrão *EAV*).
- Confundir normalização com muitas tabelas: o critério é dependência, não quantidade.

### Exercícios

1. Normalize até a 3FN a tabela de notas: `(aluno, curso, professor, sala_do_professor, nota)`, explicando cada decomposição.
2. Aponte as três anomalias numa tabela `funcionario_depto(id, nome, depto, gerente_do_depto)`.
3. Dado um cadastro de clientes com `telefones` separados por vírgula, escreva o DDL e a migração dos dados para uma tabela filha.
4. Escolha dois pontos do modelo de pedidos onde desnormalizar é correto e dois onde seria erro.
5. Escreva uma consulta que reconstrói a visão "tudo-em-um" a partir das tabelas normalizadas.

## 4. Joins e Subqueries

O modelo normalizado espalha a informação por várias tabelas; **joins** e **subqueries** são como você a reconstrói. Entender joins visualmente (e o que acontece com as linhas) evita a maior parte dos bugs de relatório.

### Dados de exemplo

```
cliente:  1 Ana | 2 Bruno | 3 Carla (nunca comprou)
pedido:   10 (cliente 1) | 11 (cliente 1) | 12 (cliente 2)
```

### Os tipos de JOIN

| Tipo | Retorna | Com os dados acima |
| --- | --- | --- |
| `INNER JOIN` | Só linhas com correspondência nos dois lados | Ana(10), Ana(11), Bruno(12). **Carla some** |
| `LEFT JOIN` | Todas da esquerda + correspondência (ou `NULL`) | Ana(10), Ana(11), Bruno(12), **Carla(NULL)** |
| `RIGHT JOIN` | O espelho do LEFT | Raramente usado: troque a ordem e use LEFT |
| `FULL JOIN` | Todas de ambos os lados | Auditorias e reconciliações |
| `CROSS JOIN` | Produto cartesiano (todas as combinações) | Gerar grades, calendários |
| `SELF JOIN` | Tabela unida com ela mesma | Funcionário e seu gerente |

```sql
-- clientes COM seus pedidos (quem não comprou não aparece)
SELECT c.nome, p.id
FROM cliente c
INNER JOIN pedido p ON p.cliente_id = c.id;

-- TODOS os clientes, inclusive quem nunca comprou
SELECT c.nome, p.id
FROM cliente c
LEFT JOIN pedido p ON p.cliente_id = c.id;

-- anti-join: clientes SEM nenhum pedido
SELECT c.nome
FROM cliente c
LEFT JOIN pedido p ON p.cliente_id = c.id
WHERE p.id IS NULL;

-- self join: funcionário e gerente
SELECT f.nome AS funcionario, g.nome AS gerente
FROM funcionario f
LEFT JOIN funcionario g ON g.id = f.gerente_id;
```

### A armadilha do `WHERE` no `LEFT JOIN`

```sql
-- ❌ vira INNER JOIN sem querer: o WHERE descarta as linhas com NULL
SELECT c.nome, p.id
FROM cliente c LEFT JOIN pedido p ON p.cliente_id = c.id
WHERE p.status = 'PAGO';

-- ✅ filtre o lado direito no ON
SELECT c.nome, p.id
FROM cliente c LEFT JOIN pedido p ON p.cliente_id = c.id AND p.status = 'PAGO';
```

Regra: num `LEFT JOIN`, condições sobre a tabela da direita ficam no `ON`; condições sobre a esquerda, no `WHERE`.

### A explosão de linhas (join 1:N)

Juntar um cliente a seus 3 pedidos devolve 3 linhas, e juntar também os itens multiplica de novo. Somar um valor do lado "um" após um join 1:N **conta-o várias vezes**:

```sql
-- ❌ o frete do pedido é somado uma vez por item!
SELECT SUM(p.frete) FROM pedido p JOIN item_pedido i ON i.pedido_id = p.id;
```

Solução: agregue **antes** de juntar (CTE/subquery) ou use `COUNT(DISTINCT ...)`.

### Subqueries (subconsultas)

Uma consulta dentro de outra. Três lugares comuns:

```sql
-- 1) no WHERE, valor escalar: produtos mais caros que a média
SELECT nome FROM produto WHERE preco > (SELECT AVG(preco) FROM produto);

-- 2) no WHERE com IN/EXISTS: clientes que compraram o produto 7
SELECT nome FROM cliente c
WHERE EXISTS (SELECT 1 FROM pedido p JOIN item_pedido i ON i.pedido_id = p.id
              WHERE p.cliente_id = c.id AND i.produto_id = 7);

-- 3) no FROM (tabela derivada)
SELECT t.cliente_id, t.total
FROM (SELECT cliente_id, SUM(total) AS total FROM pedido GROUP BY cliente_id) t
WHERE t.total > 1000;
```

Uma subquery **correlacionada** referencia a consulta externa (`c.id` acima) e, conceitualmente, executa uma vez por linha externa.

### `IN`, `EXISTS` ou `JOIN`?

| Necessidade | Melhor escolha | Por quê |
| --- | --- | --- |
| "Existe algum?" | `EXISTS` | Para na primeira correspondência; não duplica linhas |
| "Não existe nenhum" | `NOT EXISTS` | Seguro com `NULL` (ao contrário de `NOT IN`) |
| Trazer colunas das duas tabelas | `JOIN` | Precisa dos dados do outro lado |
| Lista pequena e fixa | `IN (1, 2, 3)` | Simples |

Os otimizadores modernos costumam transformar `IN`, `EXISTS` e `JOIN` em planos parecidos, mas **`NOT IN` com `NULL` é um bug de lógica**, não de desempenho, e `JOIN` que duplica linhas em consultas "existe" é um bug comum. Confirme sempre com `EXPLAIN` (próximo tópico).

### Lateral join (Postgres)

```sql
-- os 3 últimos pedidos de CADA cliente
SELECT c.nome, u.id, u.criado_em
FROM cliente c
CROSS JOIN LATERAL (
    SELECT p.id, p.criado_em FROM pedido p
    WHERE p.cliente_id = c.id ORDER BY p.criado_em DESC LIMIT 3
) u;
```

`LATERAL` permite que a subconsulta use colunas das tabelas anteriores: resolve o clássico "top N por grupo" com ótima performance quando há índice.

### Mais exemplos na prática

#### Os tipos de join, com o mesmo par de tabelas

```sql
-- INNER: só quem tem correspondência dos dois lados
select c.nome, p.id, p.total
from   cliente c
join   pedido  p on p.cliente_id = c.id;

-- LEFT: todos os clientes, mesmo sem pedido (colunas de pedido vêm NULL)
select c.nome, p.id
from   cliente c
left join pedido p on p.cliente_id = c.id;

-- clientes SEM pedido (anti-join)
select c.nome
from   cliente c
left join pedido p on p.cliente_id = c.id
where  p.id is null;

-- FULL: tudo dos dois lados
select c.nome, p.id from cliente c full join pedido p on p.cliente_id = c.id;

-- CROSS: produto cartesiano (útil para gerar combinações, perigoso por acidente)
select t.nome, s.nome from tamanho t cross join sabor s;
```

> O erro mais comum: pôr o filtro da tabela à direita no `WHERE` de um `LEFT JOIN`. Isso o transforma em `INNER JOIN` silenciosamente.

```sql
-- ERRADO: vira inner join
select c.nome, p.id from cliente c
left join pedido p on p.cliente_id = c.id
where p.status = 'PAGO';

-- CERTO: a condição vai para o ON
select c.nome, p.id from cliente c
left join pedido p on p.cliente_id = c.id and p.status = 'PAGO';
```

#### Join de várias tabelas, com agregação

```sql
select  c.nome                                   as cliente,
        cat.nome                                 as categoria,
        count(distinct p.id)                     as pedidos,
        sum(i.quantidade)                        as pecas,
        sum(i.quantidade * i.preco_unitario)     as valor
from        cliente    c
join        pedido     p   on p.cliente_id  = c.id
join        item_pedido i  on i.pedido_id   = p.id
join        produto    pr  on pr.id         = i.produto_id
join        categoria  cat on cat.id        = pr.categoria_id
left join   pagamento  pg  on pg.pedido_id  = p.id
where   p.status = 'PAGO'
  and   p.criado_em >= date_trunc('year', now())
group by c.nome, cat.nome
having  sum(i.quantidade * i.preco_unitario) > 100
order by valor desc
limit 20;
```

#### Self join

```sql
-- cada funcionário com o nome do gestor
select f.nome as funcionario, g.nome as gestor
from   funcionario f
left join funcionario g on g.id = f.gestor_id;
```

```sql
-- pares de produtos comprados juntos
select a.produto_id as produto_a, b.produto_id as produto_b, count(*) as vezes
from   item_pedido a
join   item_pedido b on b.pedido_id = a.pedido_id and b.produto_id > a.produto_id
group  by 1, 2
having count(*) >= 3
order  by vezes desc;
```

#### Subconsultas: os três lugares onde aparecem

```sql
-- 1) escalar, no SELECT (uma linha, uma coluna)
select c.nome,
       (select count(*) from pedido p where p.cliente_id = c.id)            as qtd_pedidos,
       (select max(p.criado_em) from pedido p where p.cliente_id = c.id)    as ultimo_pedido
from   cliente c;

-- 2) no WHERE, com IN / EXISTS
select * from cliente c
where  c.id in (select cliente_id from pedido where total > 300);

select * from cliente c
where  exists (select 1 from pedido p where p.cliente_id = c.id and p.total > 300);

-- 3) no FROM (tabela derivada)
select estado, round(avg(total), 2) as media
from  (select c.estado, p.total from pedido p join cliente c on c.id = p.cliente_id
       where p.status = 'PAGO') t
group by estado;
```

#### `EXISTS` × `IN` × `JOIN`

| Situação | Prefira |
| --- | --- |
| Só verificar existência | `EXISTS` (para na primeira linha encontrada) |
| Lista pequena e fixa de valores | `IN (1, 2, 3)` |
| Precisa de colunas da outra tabela | `JOIN` |
| Negação com possibilidade de `NULL` | **`NOT EXISTS`** (nunca `NOT IN`) |

```sql
-- a armadilha do NOT IN com NULL
select * from cliente where id not in (select cliente_id from pedido);
-- se QUALQUER cliente_id for NULL, o resultado é VAZIO. Use:
select * from cliente c where not exists (select 1 from pedido p where p.cliente_id = c.id);
```

#### `LATERAL`: subconsulta que enxerga a linha de fora

```sql
-- os 3 pedidos mais recentes de cada cliente
select c.nome, u.id, u.total, u.criado_em
from   cliente c
cross join lateral (
    select p.id, p.total, p.criado_em
    from   pedido p
    where  p.cliente_id = c.id             -- referencia a linha externa: só possível com LATERAL
    order  by p.criado_em desc
    limit  3
) u
order by c.nome, u.criado_em desc;
```

#### Conjuntos: `UNION`, `INTERSECT`, `EXCEPT`

```sql
select email from cliente
union                       -- remove duplicatas (mais caro)
select email from lead;

select email from cliente
union all                   -- mantém duplicatas (mais rápido; use quando sabe que não há)
select email from lead;

select email from cliente intersect select email from lead;   -- em ambos
select email from lead     except    select email from cliente; -- leads que ainda não compraram
```

#### Lendo um plano de execução de join

```sql
explain analyze
select c.nome, count(*) from cliente c join pedido p on p.cliente_id = c.id group by c.nome;
```

```text
HashAggregate  (cost=… rows=4) (actual time=0.120..0.123 rows=3 loops=1)
  ->  Hash Join  (cost=… rows=6) (actual time=0.060..0.085 rows=6 loops=1)
        Hash Cond: (p.cliente_id = c.id)
        ->  Seq Scan on pedido p
        ->  Hash
              ->  Seq Scan on cliente c
Planning Time: 0.３ ms
Execution Time: 0.２ ms
```

| Estratégia | Quando o planejador escolhe |
| --- | --- |
| **Nested Loop** | Um lado é muito pequeno, e há índice do outro lado |
| **Hash Join** | Conjuntos médios/grandes sem ordenação útil |
| **Merge Join** | Ambos já ordenados pela chave de junção |

Se aparecer `Seq Scan` em tabela grande dentro de um join frequente, falta índice na coluna de FK (tópico 5).

---

### Erros comuns

- `INNER JOIN` onde deveria ser `LEFT JOIN`, escondendo clientes sem pedidos.
- Condição de join esquecida, gerando produto cartesiano (milhões de linhas).
- Filtro do lado direito no `WHERE` de um `LEFT JOIN`.
- Somar valores após join 1:N sem cuidado.
- `NOT IN` com subconsulta que pode retornar `NULL`.
- `SELECT DISTINCT` para "consertar" duplicatas, mascarando um join mal feito.

### Exercícios

1. Liste clientes que nunca compraram, de três formas (`LEFT JOIN ... IS NULL`, `NOT EXISTS`, `NOT IN`), e explique por que o `NOT IN` quebra se houver `NULL`.
2. Calcule o total por pedido sem inflar o frete (agregue antes de juntar).
3. Traga cada produto com a quantidade vendida, incluindo os com 0 vendas.
4. Use `LATERAL` para listar os 3 últimos pedidos de cada cliente.
5. Faça um self join para listar a cadeia funcionário → gerente → diretor.
6. Reescreva uma subquery correlacionada como `JOIN` com agregação e compare os planos.

## 5. Índices e otimização de consultas

Uma consulta correta mas lenta é um bug de produção. Com 100 linhas, tudo é rápido; com 50 milhões, a diferença entre ler a tabela inteira e ir direto ao registro é a diferença entre 20 segundos e 2 milissegundos. Este tópico ensina a **medir** antes de otimizar.

### O que é um índice

Pense no índice remissivo de um livro: em vez de ler todas as páginas procurando "Spring", você consulta a lista ordenada e vai direto à página. No Postgres, o índice padrão é uma **árvore B-tree**: dados ordenados que permitem busca em tempo logarítmico.

| Sem índice | Com índice |
| --- | --- |
| **Seq Scan**: lê a tabela inteira | **Index Scan**: navega na árvore e vai às linhas |
| Custo proporcional ao tamanho da tabela | Custo cresce muito devagar |

```sql
CREATE INDEX idx_pedido_cliente ON pedido (cliente_id);
CREATE UNIQUE INDEX uk_cliente_email ON cliente (email);   -- também implícito em UNIQUE e PK
```

**Importante:** a PK e as constraints `UNIQUE` criam índice automaticamente; **chaves estrangeiras NÃO**. Esquecer o índice na FK (`pedido.cliente_id`) é um dos erros mais frequentes e deixa joins e exclusões lentíssimos.

### Lendo o plano de execução: `EXPLAIN`

```sql
EXPLAIN ANALYZE
SELECT * FROM pedido WHERE cliente_id = 42;
```

```
Index Scan using idx_pedido_cliente on pedido  (cost=0.43..8.45 rows=3 width=40)
                                               (actual time=0.025..0.030 rows=3 loops=1)
  Index Cond: (cliente_id = 42)
Planning Time: 0.1 ms   Execution Time: 0.05 ms
```

| Termo | Significado |
| --- | --- |
| `Seq Scan` | Leitura da tabela inteira |
| `Index Scan` / `Index Only Scan` | Usa índice (o *Only* nem toca na tabela) |
| `Bitmap Heap Scan` | Meio-termo: muitas linhas via índice |
| `Nested Loop` / `Hash Join` / `Merge Join` | Algoritmos de join |
| `cost` | Estimativa do planejador (unidade arbitrária) |
| `actual time` / `rows` | **Medição real**, só com `ANALYZE` |

Cuidado: `EXPLAIN ANALYZE` **executa** a consulta. Em `UPDATE`/`DELETE`, envolva em transação com `ROLLBACK`. Compare `rows` estimado e real: grande divergência indica estatísticas desatualizadas (`ANALYZE tabela`).

### Tipos de índice

| Tipo | Quando usar |
| --- | --- |
| **B-tree** (padrão) | Igualdade, faixas (`<`, `BETWEEN`), `ORDER BY`, prefixo de texto |
| **Hash** | Só igualdade (raro; B-tree costuma bastar) |
| **GIN** | `JSONB`, arrays, busca de texto completo |
| **GiST** | Geométrico, intervalos |
| **BRIN** | Tabelas enormes naturalmente ordenadas (logs por data) |

### Índices compostos e a regra do prefixo esquerdo

```sql
CREATE INDEX idx_pedido_cliente_data ON pedido (cliente_id, criado_em DESC);
```

Este índice atende:

- `WHERE cliente_id = ?` ✅
- `WHERE cliente_id = ? AND criado_em > ?` ✅
- `WHERE cliente_id = ? ORDER BY criado_em DESC` ✅ (sem ordenar!)
- `WHERE criado_em > ?` sozinho ❌ (não começa pela primeira coluna)

**A ordem das colunas importa:** coloque primeiro as de igualdade e depois as de faixa/ordenação.

### Outras técnicas

```sql
-- Índice parcial: só indexa o que interessa (menor e mais rápido)
CREATE INDEX idx_pedido_abertos ON pedido (criado_em) WHERE status = 'NOVO';

-- Índice de expressão: para consultas com função
CREATE INDEX idx_cliente_email_lower ON cliente (lower(email));

-- Covering index: o índice já tem as colunas lidas (Index Only Scan)
CREATE INDEX idx_pedido_cobertura ON pedido (cliente_id) INCLUDE (status, criado_em);

-- Criar sem travar escritas em produção
CREATE INDEX CONCURRENTLY idx_x ON tabela (coluna);
```

### Quando o índice NÃO é usado

| Causa | Exemplo | Correção |
| --- | --- | --- |
| Função sobre a coluna | `WHERE lower(email) = 'x'` | Índice de expressão |
| Curinga no início | `WHERE nome LIKE '%silva'` | `pg_trgm` + GIN, ou busca de texto |
| Tipos diferentes | `WHERE id = '10'` com cast implícito ruim | Usar o tipo certo |
| Baixa seletividade | Índice em coluna `ativo` (95% `true`) | O planejador prefere Seq Scan; índice parcial |
| Tabela pequena | Poucas linhas | Seq Scan é mais barato mesmo |
| Estatísticas velhas | Após carga em massa | `ANALYZE` |

### O custo dos índices

Índice não é grátis: ocupa disco e torna cada `INSERT`/`UPDATE`/`DELETE` mais lento (todos os índices são atualizados). **Crie índices para consultas reais**, não "por via das dúvidas". Remova os não utilizados (`pg_stat_user_indexes` mostra o uso).

### Otimização de consultas: checklist de diagnóstico

1. **Meda**: `EXPLAIN (ANALYZE, BUFFERS)`. Nunca otimize no escuro.
2. Há `Seq Scan` em tabela grande com filtro seletivo? Falta índice.
3. As estimativas de linhas estão muito erradas? Rode `ANALYZE`.
4. Selecione só as colunas necessárias (nada de `SELECT *`).
5. Pagine por cursor, não por `OFFSET` grande.
6. Evite funções sobre colunas indexadas no `WHERE`.
7. Em aplicações, **reduza o número de idas ao banco** (problema N+1, tópico 10): 1 consulta grande costuma vencer 1000 pequenas.
8. Considere cache (tópicos 14 e 15) para dados lidos muito e alterados pouco.

### Mais exemplos na prática

#### Criando os índices que faltam

```sql
-- FK quase sempre merece índice: o banco NÃO cria sozinho (o PostgreSQL só indexa a PK)
create index idx_pedido_cliente on pedido (cliente_id);

-- filtro + ordenação na mesma consulta
create index idx_pedido_status_data on pedido (status, criado_em desc);

-- unicidade de negócio (e índice de brinde)
create unique index uk_produto_sku on produto (sku);

-- índice parcial: menor e mais rápido, só para o subconjunto consultado
create index idx_pedido_abertos on pedido (criado_em) where status in ('PENDENTE','PAGO');

-- índice por expressão: necessário quando a consulta aplica função na coluna
create index idx_cliente_email_lower on cliente (lower(email));

-- coberto (index only scan): inclui colunas lidas, sem ir à tabela
create index idx_pedido_cobertura on pedido (cliente_id) include (status, total);

-- em produção, sem travar escrita
create index concurrently idx_pedido_criado_em on pedido (criado_em);
```

#### A regra da ordem em índice composto

Um índice `(a, b, c)` serve para filtros em `a`, `(a, b)` e `(a, b, c)` — mas **não** para um filtro só em `b` ou `c`. Pense em lista telefônica: ordenada por sobrenome e depois nome, ela não ajuda a achar "todos os João".

```sql
create index idx_abc on pedido (status, cliente_id, criado_em);

select … where status = 'PAGO';                                   -- usa
select … where status = 'PAGO' and cliente_id = 7;                -- usa
select … where status = 'PAGO' and cliente_id = 7 order by criado_em;  -- usa (inclusive na ordenação)
select … where cliente_id = 7;                                    -- NÃO usa bem
```

#### O que impede o índice de ser usado

```sql
-- função sobre a coluna
where lower(email) = 'ana@x.com'           -- só com índice por expressão
where date(criado_em) = '2026-12-01'       -- reescreva:
where criado_em >= '2026-12-01' and criado_em < '2026-12-02'

-- LIKE com curinga à esquerda
where nome like '%silva'                   -- não usa B-tree; considere trigramas (pg_trgm)
where nome like 'silva%'                   -- usa

-- tipos diferentes (cast implícito)
where cpf = 12345678901                    -- cpf é varchar → vira cast e ignora o índice
where cpf = '12345678901'

-- negação e OR amplo
where status <> 'PAGO'
where status = 'PAGO' or total > 1000      -- às vezes compensa UNION ALL de duas consultas
```

#### `EXPLAIN ANALYZE`: o que olhar

```sql
explain (analyze, buffers, verbose)
select * from pedido where status = 'PAGO' and criado_em > now() - interval '30 days';
```

```text
Bitmap Heap Scan on pedido  (cost=12.4..98.7 rows=420 width=64) (actual time=0.21..0.88 rows=438 loops=1)
  Recheck Cond: ((status)::text = 'PAGO'::text)
  Filter: (criado_em > (now() - '30 days'::interval))
  Buffers: shared hit=63
  ->  Bitmap Index Scan on idx_pedido_status_data  (actual time=0.09..0.09 rows=438 loops=1)
Planning Time: 0.３ ms
Execution Time: 1.１ ms
```

| Sinal no plano | O que costuma significar |
| --- | --- |
| `Seq Scan` em tabela grande | Falta índice (ou o filtro pega quase tudo) |
| `rows` estimado ≫ ou ≪ `rows` real | Estatísticas desatualizadas: rode `ANALYZE` |
| `Nested Loop` com `loops=` alto | Consulta N+1 do lado do banco |
| `Sort` com `external merge Disk` | `work_mem` pequeno para essa ordenação |
| `Index Only Scan` | Ótimo: nem foi à tabela |

```sql
analyze pedido;                                   -- atualiza estatísticas
vacuum (analyze, verbose) pedido;                 -- limpa linhas mortas e atualiza
```

#### Achando as consultas lentas

```sql
create extension if not exists pg_stat_statements;

select  round(mean_exec_time::numeric, 2) as media_ms,
        calls,
        round(total_exec_time::numeric)   as total_ms,
        left(query, 90)                   as consulta
from    pg_stat_statements
order by total_exec_time desc
limit 10;
```

```sql
-- índices que ninguém usa (ocupam espaço e deixam a escrita mais lenta)
select relname as tabela, indexrelname as indice, idx_scan as usos,
       pg_size_pretty(pg_relation_size(indexrelid)) as tamanho
from   pg_stat_user_indexes
where  idx_scan = 0
order by pg_relation_size(indexrelid) desc;
```

```sql
-- tabelas com mais leitura sequencial do que indexada
select relname, seq_scan, idx_scan, n_live_tup
from   pg_stat_user_tables
where  seq_scan > idx_scan and n_live_tup > 10000
order by seq_scan desc;
```

#### Paginação que não degrada

```sql
-- OFFSET grande é lento: o banco lê e descarta tudo que vem antes
select * from pedido order by id limit 20 offset 100000;     -- lê 100.020 linhas

-- keyset pagination (cursor): sempre rápido
select * from pedido where id > :ultimoIdVisto order by id limit 20;
```

```java
// no Spring Data (Fase 5, tópico 11)
interface PedidoRepository extends JpaRepository<Pedido, Long> {
    List<Pedido> findTop20ByIdGreaterThanOrderByIdAsc(Long ultimoId);
}
```

#### Tipos de índice do PostgreSQL

| Tipo | Para |
| --- | --- |
| **B-tree** (padrão) | Igualdade, faixa, ordenação |
| **GIN** | `jsonb`, arrays, busca textual |
| **GiST** | Geometria, intervalos |
| **BRIN** | Tabelas enormes com dados em ordem natural (data de inserção) |
| **Hash** | Só igualdade (raro usar) |

```sql
create extension if not exists pg_trgm;
create index idx_produto_nome_trgm on produto using gin (nome gin_trgm_ops);
select * from produto where nome ilike '%cane%';       -- agora usa índice
```

#### O custo de indexar demais

Cada índice é atualizado em todo `INSERT`, `UPDATE` e `DELETE`. Uma tabela com 12 índices pode ter a escrita várias vezes mais lenta. Indexe **o que as consultas reais pedem** — e remova o que `pg_stat_user_indexes` mostra sem uso.

---

### Erros comuns

- Criar índice em todas as colunas.
- Esquecer índice nas FKs.
- Ordem errada das colunas no índice composto.
- Otimizar sem `EXPLAIN` e sem volume realista de dados.
- Testar com 100 linhas e concluir que "está rápido".
- Criar índice sem `CONCURRENTLY` em tabela grande de produção.

### Exercícios

1. Gere 1 milhão de pedidos com `generate_series` e meça a consulta por `cliente_id` antes e depois do índice.
2. Interprete um `EXPLAIN ANALYZE` de um join com três tabelas: onde está o custo?
3. Crie o índice composto `(cliente_id, criado_em DESC)` e prove, pelo plano, que o `ORDER BY ... LIMIT 10` não ordena.
4. Mostre uma consulta que **ignora** o índice (`lower(email)`) e corrija com índice de expressão.
5. Crie um índice parcial para pedidos abertos e compare o tamanho com o total (`pg_relation_size`).
6. Compare paginação `OFFSET 500000` e por cursor, com tempos medidos.

## 6. Transactions e ACID

Uma **transação** agrupa várias operações numa unidade: ou **todas** acontecem, ou **nenhuma**. Sem isso, um erro no meio de uma operação deixa o sistema num estado absurdo.

### O exemplo que justifica tudo

Transferir R$ 100 da conta A para a conta B são dois `UPDATE`. Se o sistema cair entre eles, o dinheiro some:

```sql
BEGIN;
  UPDATE conta SET saldo = saldo - 100 WHERE id = 1;
  UPDATE conta SET saldo = saldo + 100 WHERE id = 2;
COMMIT;       -- torna tudo definitivo
-- ou ROLLBACK;  -- desfaz tudo
```

### ACID: as quatro garantias

| Letra | Propriedade | Significado | Exemplo |
| --- | --- | --- | --- |
| **A** | Atomicidade | Tudo ou nada | Se o 2º `UPDATE` falha, o 1º é desfeito |
| **C** | Consistência | O banco passa de um estado válido a outro, respeitando as constraints | Saldo nunca fica negativo se houver `CHECK` |
| **I** | Isolamento | Transações concorrentes não se atrapalham | Duas transferências simultâneas não corrompem o saldo |
| **D** | Durabilidade | Depois do commit, sobrevive a falhas | Queda de energia não perde o commit (WAL) |

O Postgres cumpre a durabilidade com o **WAL** (*write-ahead log*): registra a mudança em disco **antes** de confirmar o commit.

### Isolamento: o assunto delicado

Isolamento perfeito (uma transação por vez) é lento, então os bancos oferecem **níveis**, trocando segurança por desempenho. Cada nível previne certos fenômenos:

| Fenômeno | O que é |
| --- | --- |
| **Dirty read** | Ler dado de outra transação **não confirmada** |
| **Non-repeatable read** | Ler a mesma linha duas vezes e obter valores diferentes (outra transação commitou entre as leituras) |
| **Phantom read** | Reexecutar uma consulta e ver **linhas novas** que apareceram |
| **Lost update** | Duas transações leem o mesmo valor e a segunda sobrescreve a primeira |

| Nível | Dirty | Non-repeatable | Phantom | Observação |
| --- | --- | --- | --- | --- |
| `READ UNCOMMITTED` | Possível (padrão SQL) | Possível | Possível | **No Postgres equivale a READ COMMITTED** |
| `READ COMMITTED` | Não | Possível | Possível | **Padrão do PostgreSQL** |
| `REPEATABLE READ` | Não | Não | Não no Postgres (usa *snapshot*) | Pode falhar com erro de serialização |
| `SERIALIZABLE` | Não | Não | Não | Mais seguro; exige **retentativa** em caso de conflito |

O Postgres implementa isso com **MVCC** (*Multi-Version Concurrency Control*): leitores não bloqueiam escritores e vice-versa, pois cada transação vê um *snapshot* consistente. Confira o comportamento de cada nível na documentação da sua versão.

### Concorrência no mundo real: perda de atualização

O cenário da Fase 2, agora no banco. Dois clientes compram o último item ao mesmo tempo:

```
T1: lê estoque = 1        T2: lê estoque = 1
T1: grava estoque = 0      T2: grava estoque = 0     → vendeu 2, tinha 1!
```

Três soluções, da mais simples à mais sofisticada:

**1) Atualização atômica no SQL (a melhor, sempre que possível):**

```sql
UPDATE produto SET estoque = estoque - 1
WHERE id = 7 AND estoque >= 1;       -- retorna 0 linhas afetadas se não havia estoque
```

**2) Lock pessimista**: bloqueia a linha até o fim da transação.

```sql
BEGIN;
SELECT estoque FROM produto WHERE id = 7 FOR UPDATE;   -- outras transações esperam aqui
UPDATE produto SET estoque = estoque - 1 WHERE id = 7;
COMMIT;
```

**3) Lock otimista**: sem bloquear; detecta conflito pela coluna `versao` (em JPA, `@Version`, tópico 9).

```sql
UPDATE produto SET estoque = 0, versao = versao + 1
WHERE id = 7 AND versao = 3;     -- 0 linhas afetadas = outro usuário alterou antes: tentar de novo
```

|  | Pessimista | Otimista |
| --- | --- | --- |
| Conflitos frequentes | Melhor | Muitas retentativas |
| Conflitos raros | Bloqueia sem necessidade | **Melhor** (não segura locks) |
| Risco | **Deadlock**, espera longa | Precisa tratar a retentativa |

### Deadlock

T1 trava A e quer B; T2 trava B e quer A: nenhuma avança. O Postgres detecta e aborta uma delas com erro. **Prevenção:** adquira locks sempre na **mesma ordem** (ex.: ordene os ids antes de atualizar) e mantenha transações **curtas**.

### Boas práticas de transações

- **Curtas**: sem chamadas HTTP, sem esperar o usuário, sem processamento pesado dentro delas.
- Escopo no **caso de uso** (o serviço), não em cada comando.
- `SAVEPOINT` permite desfazer só uma parte.
- Trate falhas de serialização/deadlock com retentativa.
- Operações idempotentes ajudam muito (Fase 9).

### Mais exemplos na prática

#### ACID em uma transferência

```sql
begin;
  update conta set saldo = saldo - 100 where id = 1;
  update conta set saldo = saldo + 100 where id = 2;
commit;        -- ou rollback: ou os dois acontecem, ou nenhum (Atomicidade)
```

```sql
-- savepoint: desfaz só uma parte
begin;
  insert into pedido (cliente_id, status, total) values (1, 'PENDENTE', 50);
  savepoint antes_do_item;
  insert into item_pedido values (999, 1, 1, 50);     -- falha: pedido 999 não existe
  rollback to antes_do_item;                          -- desfaz só o item
  insert into item_pedido values (currval('pedido_id_seq'), 1, 1, 50);
commit;
```

#### Os níveis de isolamento e o que cada um permite

| Nível | Leitura suja | Leitura não repetível | Fantasma |
| --- | --- | --- | --- |
| READ UNCOMMITTED | Sim | Sim | Sim |
| **READ COMMITTED** (padrão no PostgreSQL) | Não | Sim | Sim |
| REPEATABLE READ | Não | Não | Não (no PostgreSQL) |
| SERIALIZABLE | Não | Não | Não |

```sql
-- sessão A
begin isolation level repeatable read;
select saldo from conta where id = 1;      -- 500

-- sessão B
update conta set saldo = 400 where id = 1; commit;

-- sessão A (mesma transação)
select saldo from conta where id = 1;      -- ainda 500: a "foto" é do início da transação
commit;
```

#### A condição de corrida clássica, e as três soluções

```java
// PROBLEMA: duas requisições leem 10 em estoque e ambas gravam 9. Uma venda sumiu.
Produto p = repo.findById(id).orElseThrow();
p.setEstoque(p.getEstoque() - 1);
repo.save(p);
```

```sql
-- 1) UPDATE atômico: o banco resolve, sem ler antes
update produto set estoque = estoque - 1 where id = :id and estoque > 0;
-- se afetou 0 linhas, não havia estoque
```

```java
// 2) bloqueio pessimista: segura a linha até o fim da transação
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select p from Produto p where p.id = :id")
Optional<Produto> buscarParaAtualizar(@Param("id") Long id);
```

```java
// 3) bloqueio otimista: ninguém espera; quem chegar atrasado recebe erro e tenta de novo
@Entity
class Produto {
    @Id Long id;
    @Version Integer versao;      // o Hibernate adiciona "and versao = ?" no UPDATE
    int estoque;
}
```

```java
@Retryable(retryFor = OptimisticLockingFailureException.class, maxAttempts = 3)
@Transactional
void baixar(Long id) { /* … */ }
```

| Abordagem | Boa quando | Custo |
| --- | --- | --- |
| `UPDATE` atômico | A regra cabe em uma instrução | Nenhum; é a primeira opção |
| Pessimista | Conflito **frequente**, operação curta | Espera e risco de deadlock |
| Otimista | Conflito **raro** | Precisa tratar a falha e repetir |

#### `@Transactional`: o que realmente importa

```java
@Service
class PedidoService {

    @Transactional                                     // abre, faz commit no fim, rollback em RuntimeException
    public Pedido criar(PedidoRequest req) { /* … */ }

    @Transactional(readOnly = true)                    // otimiza: sem dirty checking, pode ir a réplica
    public Pedido porId(Long id) { /* … */ }

    @Transactional(rollbackFor = Exception.class)      // também desfaz em exceção VERIFICADA
    public void importar() throws IOException { /* … */ }

    @Transactional(timeout = 5)                        // segundos
    public void relatorioPesado() { /* … */ }

    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public void conciliar() { /* … */ }
}
```

> Por padrão o Spring faz rollback em `RuntimeException` e `Error`, **mas não** em exceções verificadas (`checked`). Se o seu código lança `IOException` e você espera rollback, declare `rollbackFor`.

#### Propagação

```java
@Transactional(propagation = Propagation.REQUIRED)       // padrão: entra na transação existente
@Transactional(propagation = Propagation.REQUIRES_NEW)   // suspende a atual e abre outra
@Transactional(propagation = Propagation.NESTED)         // savepoint dentro da atual
@Transactional(propagation = Propagation.SUPPORTS)       // usa se houver, senão roda sem
@Transactional(propagation = Propagation.NOT_SUPPORTED)  // suspende a transação
@Transactional(propagation = Propagation.MANDATORY)      // exige uma existente, senão erro
@Transactional(propagation = Propagation.NEVER)          // erro se houver transação
```

Caso clássico de `REQUIRES_NEW`: gravar a auditoria **mesmo quando** a operação principal falha.

```java
@Service
class AuditoriaService {
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void registrar(String acao) { repo.save(new Auditoria(acao)); }   // commit independente
}
```

#### Erros que anulam a transação

```java
@Service
class Armadilhas {

    @Transactional
    public void metodoPublico() { metodoInterno(); }     // 1) auto-invocação: o proxy não participa

    @Transactional                                       // ignorado quando chamado de dentro da classe
    public void metodoInterno() { }

    @Transactional
    private void privado() { }                           // 2) private: o proxy CGLIB não intercepta

    @Transactional
    public void engolindo() {
        try { repo.save(x); } catch (Exception e) { log.error("erro", e); }   // 3) sem relançar: commit!
    }
}
```

```java
// 4) transação aberta durante uma chamada HTTP lenta: segura conexão e lock
@Transactional
public void ruim(Long id) {
    Pedido p = repo.buscar(id);
    gateway.cobrar(p);           // 5 segundos de rede com a transação aberta
    p.pagar();
}

// melhor: cobre FORA e grave depois, em transação curta
public void bom(Long id) {
    Pedido p = service.buscar(id);
    Recibo r = gateway.cobrar(p);         // sem transação
    service.registrarPagamento(id, r);    // @Transactional curto
}
```

#### Deadlock: causa e prevenção

```sql
-- sessão A                        -- sessão B
begin;                             begin;
update conta set … where id = 1;   update conta set … where id = 2;
update conta set … where id = 2;   update conta set … where id = 1;   -- deadlock
```

Prevenção: **acesse os recursos sempre na mesma ordem** (por exemplo, sempre do menor id para o maior), mantenha transações curtas e trate `DeadlockLoserDataAccessException` com nova tentativa.

```java
Long primeiro = Math.min(origemId, destinoId);
Long segundo  = Math.max(origemId, destinoId);
repo.bloquear(primeiro); repo.bloquear(segundo);
```

#### Controle programático, quando a anotação não cabe

```java
@Service
class ImportacaoService {

    private final TransactionTemplate tx;
    ImportacaoService(PlatformTransactionManager tm) { this.tx = new TransactionTemplate(tm); }

    void importarEmLotes(List<Registro> registros) {
        for (List<Registro> lote : Lists.partition(registros, 500)) {
            tx.executeWithoutResult(status -> {        // uma transação por lote
                try { repo.saveAll(lote); }
                catch (Exception e) { status.setRollbackOnly(); throw e; }
            });
        }
    }
}
```

---

### Erros comuns

- Achar que `autocommit` está desligado (no `psql` e no JDBC o padrão é **ligado**: cada comando comita sozinho).
- Transação longa segurando locks e bloqueando todo mundo.
- Ler-modificar-gravar na aplicação, em vez de `UPDATE` atômico.
- Ignorar o nível de isolamento padrão e assumir que é `SERIALIZABLE`.
- Chamar API externa dentro da transação (se ela falhar ou demorar, tudo fica preso).

### Exercícios

1. No `psql`, abra **duas sessões** e reproduza dirty read (não ocorre no Postgres), non-repeatable read e lost update, observando o resultado.
2. Corrija o lost update das três formas (`UPDATE` atômico, `FOR UPDATE`, coluna `versao`).
3. Provoque um deadlock com duas sessões e leia o erro; depois evite-o ordenando os locks.
4. Implemente a transferência bancária e prove que o `ROLLBACK` devolve o saldo.
5. Compare, numa tabela sua, `READ COMMITTED` e `REPEATABLE READ` para a mesma sequência de comandos.

## 7. PostgreSQL

O PostgreSQL ("Postgres") é o banco relacional de código aberto mais respeitado e o padrão de fato para novos sistemas Java: robusto, aderente ao SQL, extensível e com recursos que dispensam bancos especializados em muitos casos.

### Por que Postgres

| Característica | Por que importa |
| --- | --- |
| Conformidade ACID e MVCC | Concorrência segura, leitores não bloqueiam escritores |
| Tipos ricos | `JSONB`, arrays, `UUID`, intervalos, `ENUM`, geométricos |
| Extensibilidade | PostGIS (geoespacial), `pg_trgm` (busca por similaridade), pgvector |
| SQL moderno | CTEs, window functions, `LATERAL`, `RETURNING`, `ON CONFLICT` |
| Open source | Sem licença; disponível gerenciado em todas as nuvens |

### O console `psql`

```
psql -h localhost -U app -d pedidos

\l            lista bancos            \dt          lista tabelas
\d cliente    descreve uma tabela     \di          lista índices
\dn           lista schemas           \du          lista usuários/papéis
\x            alterna saída expandida \timing      mostra o tempo de cada comando
\i arquivo.sql executa um script       \q           sai
```

### Organização lógica

`Cluster (instância)` → `Database` → `Schema` → `Tabelas, views, funções`. O schema padrão é `public`. Schemas separam domínios (`vendas`, `auditoria`) e permissões. Cada conexão abre **um** database.

### Tipos que valem conhecer

```sql
-- JSONB: documento semiestruturado, indexado
CREATE TABLE evento (
    id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tipo    TEXT  NOT NULL,
    payload JSONB NOT NULL
);
CREATE INDEX idx_evento_payload ON evento USING GIN (payload);

SELECT payload->>'cliente' AS cliente
FROM evento WHERE payload @> '{"status":"PAGO"}';

-- Array
CREATE TABLE artigo (id BIGINT PRIMARY KEY, tags TEXT[]);
SELECT * FROM artigo WHERE 'java' = ANY(tags);

-- UUID (gen_random_uuid() é nativa nas versões atuais)
id UUID PRIMARY KEY DEFAULT gen_random_uuid()

-- ENUM
CREATE TYPE status_pedido AS ENUM ('NOVO','PAGO','ENVIADO','CANCELADO');
```

`JSONB` é poderoso para dados genuinamente variáveis (atributos de produto, *payloads* de eventos). Não o use para fugir da modelagem: perde-se integridade, tipos e clareza.

### Sequences e identidade

`GENERATED ALWAYS AS IDENTITY` cria uma *sequence* oculta. **Sequences não são transacionais:** um `ROLLBACK` não devolve o número, então a numeração pode ter **buracos**. Isso é normal; nunca dependa de ids sequenciais sem lacunas (número de nota fiscal exige outra estratégia).

### Views, views materializadas e funções

```sql
-- View: uma consulta com nome (não guarda dados)
CREATE VIEW vw_total_pedido AS
SELECT pedido_id, SUM(quantidade * preco_unit) AS total FROM item_pedido GROUP BY pedido_id;

-- Materialized view: guarda o resultado; atualize quando quiser
CREATE MATERIALIZED VIEW mv_vendas_dia AS
SELECT date_trunc('day', criado_em) AS dia, COUNT(*) AS pedidos FROM pedido GROUP BY 1;
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_vendas_dia;   -- exige índice único na view
```

Stored procedures e *triggers* existem, mas regra de negócio no banco dificulta testes e versionamento: prefira a aplicação, e use triggers com parcimônia (auditoria, `atualizado_em`).

### Usuários, papéis e segurança

```sql
CREATE ROLE app_rw LOGIN PASSWORD '...';               -- usuário da aplicação
GRANT CONNECT ON DATABASE pedidos TO app_rw;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_rw;
```

Princípio do **menor privilégio**: a aplicação não usa o superusuário `postgres`. Uma conta para a aplicação e outra, com mais poder, apenas para *migrations* (tópico 13). Senhas vêm de variáveis de ambiente (Fase 4).

### Manutenção e operação (visão geral)

| Tema | O que saber |
| --- | --- |
| **VACUUM / autovacuum** | O MVCC deixa linhas "mortas"; o autovacuum as limpa. Mantenha-o ligado |
| **Backup** | `pg_dump` (lógico) e backup contínuo com WAL (físico); **teste a restauração** |
| **Pool de conexões** | Cada conexão Postgres é cara; use pool (HikariCP, tópico 8) ou PgBouncer |
| **Monitoramento** | `pg_stat_activity` (quem executa o quê), `pg_stat_statements` (consultas mais pesadas) |
| **Replicação** | Réplicas de leitura para escalar consultas (Fase 11) |

### Configuração básica no Spring Boot

```yaml
spring:
  datasource:
    url: jdbc:postgresql://${DB_HOST:localhost}:5432/${DB_NAME:pedidos}
    username: ${DB_USER:app}
    password: ${DB_PASSWORD:app_dev}      # só o padrão local; em prod vem do ambiente
```

O driver é a dependência `org.postgresql:postgresql` (escopo `runtime`).

### Testes com Postgres de verdade

Testar com H2 "em modo Postgres" engana: o comportamento de tipos, `JSONB`, locks e SQL específico diverge. A prática recomendada é o **Testcontainers**: sobe um Postgres real em Docker durante o teste (Fase 7). H2 serve para demonstrações rápidas, não como prova de que seu SQL funciona em produção.

### Mais exemplos na prática

#### Subindo e conectando

```yaml
# docker-compose.yml
services:
  db:
    image: postgres:17-alpine
    environment:
      POSTGRES_DB: loja
      POSTGRES_USER: loja
      POSTGRES_PASSWORD: loja
    ports: ["5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U loja"]
      interval: 5s
volumes: { pgdata: }
```

```bash
docker compose up -d
docker compose exec db psql -U loja -d loja
```

```text
\l                 lista bancos          \d tabela      descreve a tabela
\dt                lista tabelas         \d+ tabela     com tamanhos e índices
\di                lista índices         \du            lista usuários/roles
\dn                lista schemas         \x             saída vertical (ótimo para linhas largas)
\timing            mostra o tempo        \e             abre o editor
\copy (select …) to 'saida.csv' csv header
```

#### Tipos que só o PostgreSQL tem (e valem a pena)

```sql
-- JSONB
alter table produto add column atributos jsonb not null default '{}';
select * from produto where atributos @> '{"cor":"azul"}';
select atributos->>'cor' as cor, atributos#>>'{dimensoes,altura}' as altura from produto;
update produto set atributos = atributos || '{"promocao":true}'::jsonb where id = 1;
create index idx_produto_attrs on produto using gin (atributos);

-- ARRAY
alter table produto add column tags text[] default '{}';
update produto set tags = array['oferta','novo'] where id = 1;
select * from produto where 'oferta' = any(tags);
select * from produto where tags && array['novo','usado'];     -- interseção
create index idx_produto_tags on produto using gin (tags);

-- ENUM
create type status_pedido as enum ('PENDENTE','PAGO','ENVIADO','ENTREGUE','CANCELADO');
alter table pedido alter column status type status_pedido using status::status_pedido;

-- RANGE
create table reserva (sala_id bigint, periodo tstzrange,
  exclude using gist (sala_id with =, periodo with &&));       -- impede sobreposição no banco!

-- UUID e geração
create extension if not exists "pgcrypto";
select gen_random_uuid();

-- full-text search
alter table produto add column busca tsvector
  generated always as (to_tsvector('portuguese', nome || ' ' || coalesce(descricao,''))) stored;
create index idx_produto_busca on produto using gin (busca);
select nome from produto where busca @@ plainto_tsquery('portuguese', 'caneca térmica');
```

#### MVCC, bloat e manutenção

O PostgreSQL não sobrescreve a linha ao atualizar: cria uma nova versão e marca a antiga como morta. Isso é o que permite leitura sem bloqueio, e é por isso que o `VACUUM` existe.

```sql
select relname,
       n_live_tup as vivas, n_dead_tup as mortas,
       round(100.0 * n_dead_tup / nullif(n_live_tup + n_dead_tup, 0), 1) as pct_morta,
       last_autovacuum
from   pg_stat_user_tables
order by n_dead_tup desc limit 10;

vacuum (analyze) pedido;
reindex index concurrently idx_pedido_cliente;
```

```sql
-- tamanho de tudo
select relname,
       pg_size_pretty(pg_total_relation_size(relid)) as total,
       pg_size_pretty(pg_relation_size(relid))       as dados,
       pg_size_pretty(pg_indexes_size(relid))        as indices
from   pg_catalog.pg_statio_user_tables
order by pg_total_relation_size(relid) desc limit 10;
```

#### Diagnóstico ao vivo

```sql
-- quem está rodando agora
select pid, state, wait_event_type, now() - query_start as duracao, left(query, 80)
from   pg_stat_activity
where  state <> 'idle' and pid <> pg_backend_pid()
order by duracao desc;

-- quem está bloqueando quem
select blocked.pid as bloqueado, blocking.pid as bloqueador,
       left(blocked.query, 60) as consulta_bloqueada
from   pg_stat_activity blocked
join   pg_stat_activity blocking on blocking.pid = any(pg_blocking_pids(blocked.pid));

-- matar uma consulta travada (com cuidado)
select pg_cancel_backend(12345);      -- educado
select pg_terminate_backend(12345);   -- força
```

#### Usuário da aplicação com menor privilégio

```sql
create role loja_app login password 'trocar';
grant connect on database loja to loja_app;
grant usage on schema public to loja_app;
grant select, insert, update, delete on all tables in schema public to loja_app;
grant usage, select on all sequences in schema public to loja_app;
alter default privileges in schema public
  grant select, insert, update, delete on tables to loja_app;
-- NÃO conceda: superuser, create, drop
```

#### Configuração do pool no Spring (HikariCP)

```yaml
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/loja?ApplicationName=loja-api
    username: ${DB_USER}
    password: ${DB_PASSWORD}
    hikari:
      maximum-pool-size: 10          # regra prática: comece baixo; mais não é melhor
      minimum-idle: 2
      connection-timeout: 3000       # falha rápido quando o pool esgota
      idle-timeout: 600000
      max-lifetime: 1700000          # menor que o timeout do banco/proxy
      pool-name: loja-pool
  jpa:
    properties:
      hibernate.jdbc.batch_size: 50
      hibernate.order_inserts: true
```

> Dimensionamento: o limite real costuma ser o **banco**, não a aplicação. Se `max_connections` do PostgreSQL é 100 e você tem 8 instâncias, 10 conexões por instância já consomem 80.

#### Backup e restauração

```bash
pg_dump -U loja -Fc loja > loja.dump                 # formato custom (recomendado)
pg_restore -U loja -d loja_restore --clean loja.dump
pg_dump -U loja --schema-only loja > esquema.sql     # só a estrutura
psql -U loja -d loja -c "\copy pedido to 'pedidos.csv' csv header"
```

---

### Erros comuns

- Rodar a aplicação com o superusuário do banco.
- Dados "fixos" como `ENUM` do Postgres em colunas que mudam muito (alterar `ENUM` é chato; `TEXT` + `CHECK` é mais flexível).
- Usar `JSONB` para tudo.
- Esquecer de testar a restauração dos backups.
- Testar só em H2.
- Confundir *schema* do Postgres com o "esquema" (estrutura) do banco.

### Exercícios

1. Suba o Postgres via Docker Compose, conecte pelo `psql` e crie o esquema do tópico 1.
2. Crie uma tabela com coluna `JSONB`, um índice GIN e consultas por `@>` e `->>`.
3. Crie uma *materialized view* de vendas por dia e atualize-a.
4. Crie um usuário de leitura (`SELECT` apenas) e prove que ele não consegue `DELETE`.
5. Use `pg_stat_activity` para ver uma consulta lenta rodando em outra sessão.
6. Faça um backup com `pg_dump`, apague o banco e restaure-o.

## 8. JDBC

**JDBC** (*Java Database Connectivity*) é a API padrão do Java para falar com bancos relacionais. É a base de **tudo**: JPA, Hibernate e Spring Data rodam em cima dele. Escrever JDBC à mão raramente é o objetivo hoje, mas entendê-lo explica o que o ORM esconde, resolve problemas de conexão e dá a base para consultas de alto desempenho.

### Como funciona

```
Sua aplicação → API JDBC (java.sql) → Driver (org.postgresql) → Rede/TCP → PostgreSQL
```

O **driver** implementa as interfaces padronizadas (`Connection`, `Statement`, `PreparedStatement`, `ResultSet`) para cada banco: trocar de banco é, em princípio, trocar o driver e a URL (o SQL específico ainda pode diferir).

### O ciclo básico

```java
String url = "jdbc:postgresql://localhost:5432/pedidos";

try (Connection con = DriverManager.getConnection(url, "app", "app_dev");
     PreparedStatement ps = con.prepareStatement(
             "SELECT id, nome, email FROM cliente WHERE email = ?")) {

    ps.setString(1, "ana@x.com");                    // parâmetro: nunca concatene!

    try (ResultSet rs = ps.executeQuery()) {
        while (rs.next()) {
            long id = rs.getLong("id");
            String nome = rs.getString("nome");
            System.out.println(id + " - " + nome);
        }
    }
}   // o try-with-resources fecha tudo (Fase 1), mesmo com exceção
```

Três interfaces de execução:

| Método | Uso | Retorna |
| --- | --- | --- |
| `executeQuery()` | `SELECT` | `ResultSet` |
| `executeUpdate()` | `INSERT`/`UPDATE`/`DELETE`/DDL | número de linhas afetadas |
| `execute()` | Genérico | `boolean` |

### SQL Injection: a razão de existir o `PreparedStatement`

```java
// ❌ VULNERÁVEL: concatenar entrada do usuário
String sql = "SELECT * FROM cliente WHERE email = '" + email + "'";
// se email = "' OR '1'='1"  →  retorna TODOS os clientes
// se email = "'; DROP TABLE cliente; --"  →  destrói dados

// ✅ SEGURO: parâmetros vinculados
PreparedStatement ps = con.prepareStatement("SELECT * FROM cliente WHERE email = ?");
ps.setString(1, email);       // o valor viaja separado do SQL: nunca é interpretado como código
```

**Regra inegociável:** valores vindos de fora **sempre** por parâmetro (`?`). Isso também permite ao banco reaproveitar o plano de execução. Nomes de tabela/coluna não podem ser parâmetros: se precisar variá-los (ordenação dinâmica), valide contra uma **lista permitida** fixa.

### Inserindo e recuperando a chave gerada

```java
try (PreparedStatement ps = con.prepareStatement(
        "INSERT INTO cliente (nome, email) VALUES (?, ?)",
        Statement.RETURN_GENERATED_KEYS)) {
    ps.setString(1, nome);
    ps.setString(2, email);
    ps.executeUpdate();
    try (ResultSet keys = ps.getGeneratedKeys()) {
        if (keys.next()) return keys.getLong(1);
    }
}
```

### Mapeando tipos Java ↔ SQL

| SQL | Java moderno | Observação |
| --- | --- | --- |
| `BIGINT` | `long` / `Long` | `rs.wasNull()` para nulos de tipos primitivos |
| `NUMERIC` | `BigDecimal` | `rs.getBigDecimal(...)` |
| `TEXT` / `VARCHAR` | `String` | — |
| `TIMESTAMPTZ` | `OffsetDateTime` / `Instant` | `rs.getObject(col, OffsetDateTime.class)` (use `java.time`, não `java.sql.Date`) |
| `DATE` | `LocalDate` | — |
| `BOOLEAN` | `boolean` | — |
| `UUID` | `UUID` | `rs.getObject(col, UUID.class)` |

### Transações manuais em JDBC

```java
try (Connection con = dataSource.getConnection()) {
    con.setAutoCommit(false);                 // inicia a transação
    try {
        debitar(con, 1L, valor);
        creditar(con, 2L, valor);
        con.commit();
    } catch (Exception e) {
        con.rollback();                       // desfaz tudo
        throw e;
    }
}
```

O padrão do JDBC é **autocommit ligado**. Note que as duas operações recebem a **mesma** `Connection`: é isso que as coloca na mesma transação. Gerenciar isso à mão em toda a aplicação é o motivo do `@Transactional` existir.

### Batch: muitas inserções de uma vez

```java
try (PreparedStatement ps = con.prepareStatement("INSERT INTO produto (nome, preco) VALUES (?, ?)")) {
    for (Produto p : produtos) {
        ps.setString(1, p.nome());
        ps.setBigDecimal(2, p.preco());
        ps.addBatch();
    }
    ps.executeBatch();        // uma viagem de rede em vez de milhares
}
```

No driver do Postgres, a propriedade `reWriteBatchedInserts=true` na URL acelera ainda mais (confira na documentação do driver).

### Pool de conexões: DataSource e HikariCP

Abrir uma conexão é **caro** (TCP, autenticação, processo no servidor). Por isso aplicações usam um **pool**: um conjunto de conexões abertas, emprestadas e devolvidas. O padrão do Spring Boot é o **HikariCP**.

```yaml
spring:
  datasource:
    hikari:
      maximum-pool-size: 10          # não aumente "na fé"; veja abaixo
      minimum-idle: 2
      connection-timeout: 3000       # ms esperando uma conexão livre
      max-lifetime: 1800000          # recicla conexões (antes dos limites de rede/banco)
```

**Pool maior NÃO é melhor.** O banco tem núcleos e disco limitados; centenas de conexões ativas disputam recursos e pioram tudo. Pools pequenos (dezenas, no máximo) costumam vencer. Some o total de **todas as instâncias** da aplicação e compare ao `max_connections` do Postgres. Sintoma clássico de pool esgotado: requisições travadas e `Connection is not available, request timed out`, geralmente causado por **vazamento** (conexão não devolvida) ou por transações longas.

Com threads virtuais (Fase 2), as threads sobram, mas o pool continua sendo o gargalo: dimensione o pool pelo banco, não pelo número de requisições.

### `JdbcTemplate`: JDBC sem a cerimônia

O Spring oferece `JdbcTemplate` (e `JdbcClient`, em versões recentes) que cuida de abrir/fechar recursos e traduz exceções:

```java
@Repository
class ClienteJdbcRepository {
    private final JdbcClient jdbc;
    ClienteJdbcRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    Optional<Cliente> buscarPorEmail(String email) {
        return jdbc.sql("SELECT id, nome, email FROM cliente WHERE email = :email")
                   .param("email", email)
                   .query((rs, n) -> new Cliente(rs.getLong("id"), rs.getString("nome"), rs.getString("email")))
                   .optional();
    }
}
```

(`JdbcClient` existe a partir do Spring 6.1; confira na sua versão.) É uma excelente opção para **consultas de relatório** e SQL complexo dentro de um projeto que, no resto, usa JPA.

### Limitações do JDBC puro (o que o ORM resolve)

- Mapeamento manual `ResultSet` → objeto, linha a linha.
- SQL em `String` (sem checagem na compilação).
- Relacionamentos (`pedido` + `itens`) montados à mão.
- Gerenciamento manual de transações e recursos.
- Código repetitivo para CRUD.

### Mais exemplos na prática

#### JDBC puro: todos os passos (e por que não se faz mais assim)

```java
String sql = "select id, nome, preco from produto where categoria_id = ? and ativo = true";

try (Connection conn = dataSource.getConnection();
     PreparedStatement ps = conn.prepareStatement(sql)) {

    ps.setLong(1, categoriaId);

    try (ResultSet rs = ps.executeQuery()) {
        List<Produto> produtos = new ArrayList<>();
        while (rs.next()) {
            produtos.add(new Produto(rs.getLong("id"), rs.getString("nome"), rs.getBigDecimal("preco")));
        }
        return produtos;
    }
} catch (SQLException e) {
    throw new DataAccessResourceFailureException("falha ao listar produtos", e);
}
```

São 15 linhas para uma consulta trivial, e qualquer esquecimento no `try-with-resources` vaza conexão. Daí o `JdbcClient`.

#### `JdbcClient`: a forma atual

```java
@Repository
class ProdutoJdbcRepository {

    private final JdbcClient jdbc;
    ProdutoJdbcRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    List<Produto> porCategoria(Long categoriaId) {
        return jdbc.sql("select id, nome, preco from produto where categoria_id = :cat and ativo")
                   .param("cat", categoriaId)
                   .query(Produto.class)                 // mapeia por nome de coluna → record
                   .list();
    }

    Optional<Produto> porId(Long id) {
        return jdbc.sql("select id, nome, preco from produto where id = :id")
                   .param("id", id)
                   .query(Produto.class)
                   .optional();
    }

    long contarAtivos() {
        return jdbc.sql("select count(*) from produto where ativo").query(Long.class).single();
    }

    int inativar(Long id) {
        return jdbc.sql("update produto set ativo = false where id = :id").param("id", id).update();
    }
}
```

> `JdbcClient` chegou no Spring Framework 6.1. Em bases mais antigas, o equivalente é `NamedParameterJdbcTemplate`.

#### `RowMapper` quando o mapeamento não é direto

```java
private static final RowMapper<PedidoResumo> RESUMO = (rs, i) -> new PedidoResumo(
    rs.getLong("id"),
    rs.getString("cliente"),
    StatusPedido.valueOf(rs.getString("status")),
    rs.getBigDecimal("total"),
    rs.getObject("criado_em", OffsetDateTime.class).toInstant());

List<PedidoResumo> resumo() {
    return jdbc.sql("""
            select p.id, c.nome as cliente, p.status, p.total, p.criado_em
            from   pedido p join cliente c on c.id = p.cliente_id
            order  by p.criado_em desc
            limit  50
            """)
        .query(RESUMO)
        .list();
}
```

#### Recuperando a chave gerada

```java
Long inserir(Produto p) {
    var keys = new GeneratedKeyHolder();
    jdbc.sql("insert into produto (sku, nome, preco, categoria_id) values (:sku, :nome, :preco, :cat)")
        .param("sku", p.sku()).param("nome", p.nome())
        .param("preco", p.preco()).param("cat", p.categoriaId())
        .update(keys);
    return keys.getKeyAs(Long.class);
}
```

```java
// alternativa em PostgreSQL: RETURNING
Long inserirComReturning(Produto p) {
    return jdbc.sql("insert into produto (sku, nome, preco) values (:sku, :nome, :preco) returning id")
               .param("sku", p.sku()).param("nome", p.nome()).param("preco", p.preco())
               .query(Long.class).single();
}
```

#### Lote: a diferença entre 10 segundos e 200 milissegundos

```java
@Repository
class CargaRepository {

    private final JdbcTemplate jdbcTemplate;
    CargaRepository(JdbcTemplate jdbcTemplate) { this.jdbcTemplate = jdbcTemplate; }

    void inserirTodos(List<Produto> produtos) {
        jdbcTemplate.batchUpdate(
            "insert into produto (sku, nome, preco, categoria_id) values (?, ?, ?, ?)",
            produtos, 500,                                   // tamanho do lote
            (ps, p) -> {
                ps.setString(1, p.sku());
                ps.setString(2, p.nome());
                ps.setBigDecimal(3, p.preco());
                ps.setLong(4, p.categoriaId());
            });
    }
}
```

```text
jdbc:postgresql://localhost:5432/loja?reWriteBatchedInserts=true
```

Esse parâmetro faz o driver transformar vários `INSERT` em um só, com várias tuplas, e costuma dar um ganho grande em carga.

#### Streaming de resultado grande, sem estourar a memória

```java
void exportar(Writer saida) {
    jdbcTemplate.setFetchSize(500);                       // não traz tudo de uma vez
    jdbcTemplate.query("select id, nome, preco from produto", rs -> {
        while (rs.next()) {
            saida.write("%d;%s;%s%n".formatted(rs.getLong(1), rs.getString(2), rs.getBigDecimal(3)));
        }
        return null;
    });
}
```

#### Hierarquia de exceções (sem `SQLException` espalhada)

```java
try {
    repo.inserir(produto);
} catch (DuplicateKeyException e) {            // viola unique
    throw new SkuJaCadastrado(produto.sku());
} catch (DataIntegrityViolationException e) {  // viola FK, check, not null
    throw new DadosInvalidos("verifique categoria e preço");
} catch (CannotAcquireLockException e) {       // deadlock/timeout de lock
    throw new TenteNovamente();
} catch (DataAccessException e) {              // raiz de todas: unchecked
    throw new FalhaDePersistencia(e);
}
```

O Spring traduz os códigos de erro de cada banco para essa hierarquia: o seu código fica independente do fornecedor.

#### Quando usar JDBC em vez de JPA

| Caso | Escolha |
| --- | --- |
| CRUD por entidade, com relacionamentos | **JPA/Spring Data** |
| Relatório com joins, janelas e agregações | **JDBC** (ou view no banco) |
| Carga em lote de milhares de linhas | **JDBC** em lote |
| Recursos específicos do banco (`jsonb`, CTE, `LATERAL`) | **JDBC** ou query nativa |
| Consulta de leitura muito sensível a desempenho | **JDBC** com projeção enxuta |

Os dois convivem no mesmo projeto: use JPA para o domínio e JDBC para relatório e carga.

---

### Erros comuns

- Concatenar entrada do usuário no SQL (**SQL Injection**).
- Não fechar `Connection`/`ResultSet` (vazamento; use *try-with-resources*).
- Abrir uma conexão por requisição sem pool.
- Pool gigante "para escalar".
- Usar `java.util.Date` / `java.sql.Date` em vez de `java.time`.
- Ler milhões de linhas para a memória sem *streaming* (`setFetchSize`).
- Misturar duas conexões numa operação que deveria ser transacional.

### Exercícios

1. Escreva um CRUD completo de `cliente` em JDBC puro (sem Spring), com *try-with-resources*.
2. Demonstre a SQL Injection com uma consulta concatenada, depois corrija com `PreparedStatement`.
3. Faça a transferência bancária com `commit`/`rollback` e force uma falha no meio.
4. Insira 100 mil produtos de duas formas (um a um e em *batch*) e compare os tempos.
5. Configure o HikariCP com `maximum-pool-size: 2`, dispare 10 requisições lentas e observe o *timeout*.
6. Reescreva o CRUD com `JdbcClient` e compare o tamanho do código.

## 9. JPA

A **JPA** (*Jakarta Persistence API*, antes "Java Persistence API") é a **especificação** padrão de mapeamento objeto-relacional (ORM): ela define as anotações e as interfaces para tratar linhas de tabelas como objetos Java. Importante: JPA é um **contrato**; o Hibernate (próximo tópico) é quem o implementa.

### A ideia e o custo dela

O ORM resolve o **descompasso objeto-relacional**: objetos têm herança e referências; tabelas têm chaves e joins. Em troca, você abre mão de parte do controle do SQL. A regra para não se arrepender: **conheça o SQL que o JPA gera**.

### Pacotes

Desde a Jakarta EE 9 (Spring Boot 3 em diante), os imports são `jakarta.persistence.*` (antes, `javax.persistence.*`).

### A entidade básica

```java
@Entity
@Table(name = "cliente")
public class Cliente {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String nome;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private OffsetDateTime criadoEm = OffsetDateTime.now();

    @Version
    private Long versao;              // lock otimista automático (tópico 6)

    protected Cliente() {}            // exigido pelo JPA (construtor sem argumentos)

    public Cliente(String nome, String email) {
        this.nome = nome;
        this.email = email;
    }
    // getters; setters apenas onde fizer sentido para o domínio
}
```

Regras da entidade: classe **não `final`**, com construtor sem argumentos (pode ser `protected`), campo `@Id`. **Records não servem como entidades** (são imutáveis e finais); use-os para DTOs.

### Estratégias de geração de id

| Estratégia | Como funciona | Quando |
| --- | --- | --- |
| `IDENTITY` | Coluna `IDENTITY`/`SERIAL` do banco; o id volta após o `INSERT` | Simples, comum; **desativa o batch de inserts** do Hibernate |
| `SEQUENCE` | Pede ids a uma *sequence* antes de inserir | **Melhor para volume** (permite agrupar inserts) |
| `UUID` | Gerado na aplicação (`@GeneratedValue` com `UUID` ou `@UuidGenerator`) | Ids não sequenciais, geração distribuída |
| `AUTO` | Deixa o provedor decidir | Evite: o comportamento varia |

### Mapeando tipos

```java
@Enumerated(EnumType.STRING)      // NUNCA ORDINAL: reordenar o enum corrompe os dados
private StatusPedido status;

@Column(precision = 12, scale = 2)
private BigDecimal total;

@Lob @Basic(fetch = FetchType.LAZY) // textos/binários grandes
private String observacoes;

@Convert(converter = CpfConverter.class)   // objeto de valor ↔ coluna
private Cpf cpf;

@Embedded                           // value object sem tabela própria
private Endereco endereco;

@Embeddable
public record Endereco(String rua, String cidade, String cep) {}   // records podem ser @Embeddable em versões recentes do Hibernate; confira
```

### Relacionamentos

**`@ManyToOne` (N:1): o lado da FK.** O mais comum e o mais barato.

```java
@Entity
public class Pedido {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cliente_id")
    private Cliente cliente;

    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ItemPedido> itens = new ArrayList<>();

    // método auxiliar mantém os DOIS lados sincronizados
    public void adicionarItem(ItemPedido item) {
        itens.add(item);
        item.setPedido(this);
    }
}

@Entity
public class ItemPedido {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "pedido_id")
    private Pedido pedido;                // lado DONO da relação (tem a FK)

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    private Produto produto;

    private int quantidade;
    private BigDecimal precoUnit;
}
```

| Conceito | Significado |
| --- | --- |
| **Lado dono** (*owning side*) | O lado que tem a FK (`ItemPedido.pedido`). É ele que o JPA grava |
| **`mappedBy`** | No lado inverso (`Pedido.itens`), aponta o campo dono: **não cria coluna** |
| **`cascade`** | Propaga operações (`PERSIST`, `REMOVE`, `ALL`) do pai ao filho |
| **`orphanRemoval`** | Remove o filho tirado da coleção |
| **`fetch`** | `LAZY` (carrega sob demanda) ou `EAGER` (sempre carrega) |

**Regras de ouro dos relacionamentos:**

1. **`LAZY` em tudo** (`@ManyToOne` e `@OneToOne` vêm `EAGER` por padrão, e isso causa muitos problemas). Carregue o que precisa por consulta (JOIN FETCH, entity graph).
2. Prefira **unidirecional** (`@ManyToOne` apenas no filho) quando não precisar navegar nos dois sentidos; menos coisa para manter sincronizada.
3. `cascade` e `orphanRemoval` só para **agregados** (pedido → itens), nunca entre entidades independentes (cliente → pedidos).
4. Mantenha os dois lados sincronizados com métodos auxiliares.

**`@ManyToMany`**: evite o direto; modele a **tabela de associação como entidade** (`ItemPedido`), porque ela quase sempre ganha atributos (quantidade, preço).

```java
// útil apenas quando a tabela de junção não tem atributos (tags, papéis)
@ManyToMany
@JoinTable(name = "usuario_papel",
           joinColumns = @JoinColumn(name = "usuario_id"),
           inverseJoinColumns = @JoinColumn(name = "papel_id"))
private Set<Papel> papeis = new HashSet<>();     // Set, não List, evita deletes e reinserts desnecessários
```

### Chave composta

```java
@Embeddable
public record ItemId(Long pedidoId, Long produtoId) implements Serializable {}

@Entity
public class ItemPedido {
    @EmbeddedId private ItemId id;
    ...
}
```

Na prática, uma **PK substituta** (`id` próprio) com `UNIQUE (pedido_id, produto_id)` simplifica bastante.

### Herança

| Estratégia | Resultado | Observação |
| --- | --- | --- |
| `SINGLE_TABLE` | Uma tabela para a hierarquia, com coluna discriminadora | Rápida; colunas anuláveis |
| `JOINED` | Uma tabela por classe, ligadas por join | Normalizada; mais joins |
| `TABLE_PER_CLASS` | Uma tabela por classe concreta | Evite |

Use herança de entidades com parcimônia; **composição** costuma ser mais simples (Fase 1).

### `equals` e `hashCode` em entidades

Armadilha frequente: baseie a igualdade em um identificador estável (chave natural, ou `id` com cuidado de que é `null` antes de persistir), nunca em todos os campos nem em coleções. Uma fórmula segura é comparar pelo `id` quando não nulo e devolver um `hashCode` constante (`getClass().hashCode()`). Evite `@Data` do Lombok em entidades: gera `toString`/`equals` que percorrem relacionamentos e disparam carregamentos ou ciclos infinitos.

### Auditoria automática

```java
@EntityListeners(AuditingEntityListener.class)
@MappedSuperclass
public abstract class Auditavel {
    @CreatedDate  @Column(updatable = false) private Instant criadoEm;
    @LastModifiedDate                           private Instant atualizadoEm;
}
// habilite com @EnableJpaAuditing numa classe @Configuration
```

### Entidade não é DTO

Não devolva entidades na API REST: vazam campos, disparam carregamento preguiçoso fora da transação (`LazyInitializationException`) e acoplam o contrato ao banco. Converta para **records** (Fase 3), de preferência já na consulta (projeções, tópico 11).

### Mais exemplos na prática

#### Entidade completa, anotação por anotação

```java
@Entity
@Table(name = "produto",
       uniqueConstraints = @UniqueConstraint(name = "uk_produto_sku", columnNames = "sku"),
       indexes = @Index(name = "idx_produto_categoria", columnList = "categoria_id"))
public class Produto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 40, unique = true)
    private String sku;

    @Column(nullable = false, length = 160)
    private String nome;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal preco;                       // NUNCA double para dinheiro

    @Enumerated(EnumType.STRING)                    // STRING, nunca ORDINAL
    @Column(nullable = false, length = 20)
    private Situacao situacao = Situacao.ATIVO;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    @Lob @Basic(fetch = FetchType.LAZY)
    private String descricao;

    @Transient                                      // não vai para o banco
    private BigDecimal precoComDesconto;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "categoria_id", nullable = false,
                foreignKey = @ForeignKey(name = "fk_produto_categoria"))
    private Categoria categoria;

    protected Produto() {}                          // exigido pela JPA
    public Produto(String sku, String nome, BigDecimal preco, Categoria categoria) { /* … */ }

    @PrePersist void aoCriar() { this.criadoEm = Instant.now(); }
}
```

#### Estratégias de geração de id

| Estratégia | Como funciona | Observação |
| --- | --- | --- |
| `IDENTITY` | Coluna auto-incremento do banco | Simples; **desabilita o batch de inserts** |
| `SEQUENCE` | Sequence do banco, com cache | **Melhor desempenho** em carga; recomendada no PostgreSQL |
| `TABLE` | Tabela de contadores | Portável e lento; evite |
| `AUTO` | O provedor escolhe | Imprevisível entre bancos |

```java
@Id
@GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "produto_seq")
@SequenceGenerator(name = "produto_seq", sequenceName = "produto_id_seq", allocationSize = 50)
private Long id;
```

#### Relacionamentos, com os dois lados corretos

```java
@Entity
class Pedido {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cliente_id")
    private Cliente cliente;

    @OneToMany(mappedBy = "pedido",                  // mappedBy: o DONO é o outro lado
               cascade = CascadeType.ALL,
               orphanRemoval = true)                 // item removido da lista é apagado
    private List<ItemPedido> itens = new ArrayList<>();

    @OneToOne(mappedBy = "pedido", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private Pagamento pagamento;

    @ManyToMany
    @JoinTable(name = "pedido_cupom",
        joinColumns = @JoinColumn(name = "pedido_id"),
        inverseJoinColumns = @JoinColumn(name = "cupom_id"))
    private Set<Cupom> cupons = new HashSet<>();

    // métodos de conveniência: mantêm os DOIS lados em sincronia
    public void adicionar(ItemPedido item) { itens.add(item); item.setPedido(this); }
    public void remover(ItemPedido item)   { itens.remove(item); item.setPedido(null); }
}
```

> Em `@ManyToOne` o padrão é **EAGER** — e é quase sempre errado. Marque `LAZY` em todos e carregue sob demanda com `join fetch` (tópico 12).

#### Chave composta

```java
@Embeddable
public record ItemPedidoId(Long pedidoId, Long produtoId) implements Serializable {}
```

```java
@Entity
class ItemPedido {
    @EmbeddedId private ItemPedidoId id;

    @MapsId("pedidoId") @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pedido_id") private Pedido pedido;

    @MapsId("produtoId") @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "produto_id") private Produto produto;

    private int quantidade;
    @Column(name = "preco_unitario") private BigDecimal precoUnitario;
}
```

#### `@Embeddable`: agrupando colunas sem criar tabela

```java
@Embeddable
public record Endereco(String logradouro, String numero, String cidade,
                       @Column(length = 2) String uf, @Column(length = 8) String cep) {}
```

```java
@Entity
class Cliente {
    @Embedded private Endereco cobranca;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "logradouro", column = @Column(name = "entrega_logradouro")),
        @AttributeOverride(name = "cep",        column = @Column(name = "entrega_cep"))
    })
    private Endereco entrega;
}
```

#### `equals` e `hashCode` em entidade

```java
@Entity
class Produto {
    @Id @GeneratedValue private Long id;

    @Override public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof Produto outro)) return false;          // cuidado com proxies: use instanceof
        return id != null && id.equals(outro.id);
    }

    @Override public int hashCode() { return getClass().hashCode(); }   // constante: seguro antes do id existir
}
```

Nunca use `@Data` do Lombok em entidade: o `equals`/`hashCode` gerado percorre relacionamentos e dispara carregamentos (ou `StackOverflowError` em relação bidirecional).

#### Herança

```java
@Entity
@Inheritance(strategy = InheritanceType.SINGLE_TABLE)      // 1 tabela, coluna discriminadora (rápido)
@DiscriminatorColumn(name = "tipo")
abstract class Pagamento { @Id @GeneratedValue Long id; BigDecimal valor; }

@Entity @DiscriminatorValue("CARTAO")
class PagamentoCartao extends Pagamento { String bandeira; int parcelas; }

@Entity @DiscriminatorValue("PIX")
class PagamentoPix extends Pagamento { String chave; }
```

| Estratégia | Tabelas | Prós | Contras |
| --- | --- | --- | --- |
| `SINGLE_TABLE` | 1 | Rápida, sem join | Colunas das subclasses precisam aceitar nulo |
| `JOINED` | 1 por classe | Normalizada | Join em toda consulta |
| `TABLE_PER_CLASS` | 1 por concreta | Sem join na subclasse | Consulta polimórfica usa `UNION` |

#### Auditoria automática

```java
@MappedSuperclass
@EntityListeners(AuditingEntityListener.class)
public abstract class EntidadeAuditavel {
    @CreatedDate   @Column(updatable = false) private Instant criadoEm;
    @LastModifiedDate private Instant atualizadoEm;
    @CreatedBy     @Column(updatable = false) private String criadoPor;
    @LastModifiedBy private String atualizadoPor;
}
```

```java
@Configuration
@EnableJpaAuditing
class AuditoriaConfig {
    @Bean AuditorAware<String> auditor() {
        return () -> Optional.ofNullable(SecurityContextHolder.getContext().getAuthentication())
                             .map(Authentication::getName);          // integra com a Fase 6
    }
}
```

#### Entidade não é DTO

```java
// a entidade pertence ao domínio e ao banco
@Entity class Cliente { Long id; String nome; String cpf; String senhaHash; List<Pedido> pedidos; }

// o DTO pertence ao contrato da API
public record ClienteResposta(Long id, String nome) {
    static ClienteResposta de(Cliente c) { return new ClienteResposta(c.getId(), c.getNome()); }
}
```

Expor a entidade vaza `senhaHash`, dispara *lazy loading* na serialização (`LazyInitializationException`) e prende o JSON ao esquema do banco.

---

### Erros comuns

- Deixar `@ManyToOne` e `@OneToOne` como `EAGER`.
- `@Enumerated(ORDINAL)`.
- `@OneToMany` bidirecional sem manter os dois lados sincronizados (ou sem `mappedBy`, que gera uma tabela de junção inesperada).
- `cascade = ALL` em relacionamentos entre entidades independentes.
- Usar `List` em `@ManyToMany` (reinserções em massa).
- `@Data` do Lombok em entidades; `equals/hashCode` por todos os campos.
- Expor entidades diretamente nos controllers.
- Entidade sem construtor padrão ou marcada `final`.

### Exercícios

1. Mapeie `Cliente`, `Produto`, `Pedido` e `ItemPedido` com os relacionamentos corretos e `LAZY`.
2. Troque `IDENTITY` por `SEQUENCE` e observe a diferença nos logs do SQL.
3. Remova o método auxiliar `adicionarItem` e mostre o que fica inconsistente.
4. Reproduza `LazyInitializationException` lendo uma coleção fora da transação e depois corrija de duas formas.
5. Troque `EnumType.STRING` por `ORDINAL`, reordene o enum e veja o desastre (em ambiente de teste).
6. Mapeie `Endereco` como `@Embeddable` e confira as colunas geradas.

## 10. Hibernate

O **Hibernate** é a implementação de JPA usada pelo Spring Boot por padrão. Se o JPA é o contrato, o Hibernate é o motor: ele gera SQL, gerencia o estado dos objetos e faz cache. **Este é o tópico que separa quem "usa" JPA de quem o entende**, e a causa de quase todos os problemas de desempenho com ORM.

### Ver o que o Hibernate faz

Antes de tudo, ligue o log:

```yaml
spring:
  jpa:
    open-in-view: false            # veja a seção OSIV abaixo
    properties:
      hibernate:
        format_sql: true
        generate_statistics: true  # só em dev: contagem de consultas por requisição
logging:
  level:
    org.hibernate.SQL: DEBUG                       # o SQL gerado
    org.hibernate.orm.jdbc.bind: TRACE             # valores dos parâmetros (nome do logger varia por versão; confira)
```

### O Persistence Context: o conceito central

O `EntityManager` mantém uma área de memória, o **contexto de persistência** ("cache de primeiro nível"), que rastreia todas as entidades carregadas **dentro de uma transação**.

```
Transação → [ Persistence Context ]  id=1 → Cliente@A   id=2 → Pedido@B ...
                      ↓ no flush/commit: compara com o estado original e gera os UPDATEs
                   Banco
```

Consequências práticas:

```java
@Transactional
public void exemplo() {
    Cliente a = em.find(Cliente.class, 1L);   // SELECT
    Cliente b = em.find(Cliente.class, 1L);   // sem SELECT: vem do contexto
    System.out.println(a == b);               // true: a MESMA instância (identidade garantida)

    a.setNome("Novo nome");                   // não chama save()!
}   // no commit: Hibernate detecta a mudança e executa UPDATE sozinho
```

Isso é o **dirty checking**: dentro da transação, qualquer alteração em uma entidade gerenciada vira `UPDATE` automaticamente. É elegante e, ao mesmo tempo, uma pegadinha: modificar uma entidade "só para exibir" grava no banco.

### Ciclo de vida de uma entidade

| Estado | Significado | Como chega |
| --- | --- | --- |
| **Transient** (nova) | Objeto criado com `new`, desconhecido do Hibernate | `new Cliente()` |
| **Managed** (gerenciada) | Rastreada pelo contexto; mudanças vão ao banco | `persist()`, `find()`, resultado de consulta |
| **Detached** (destacada) | Existiu no contexto, mas ele foi fechado; não é mais rastreada | Após o fim da transação |
| **Removed** | Marcada para exclusão no commit | `remove()` |

Operações: `persist(entidade)` (nova → gerenciada), `merge(entidade)` (copia o estado de uma detached para uma gerenciada e **devolve a gerenciada**; use o retorno!), `remove`, `refresh`, `detach`.

### Flush: quando o SQL é realmente enviado

O Hibernate **adia** o SQL e o envia no *flush*: antes de uma consulta que possa ser afetada, e no commit. Então `save()` não significa "`INSERT` agora". Com `IDENTITY` o `INSERT` sai logo (o id é necessário); com `SEQUENCE` pode ser agrupado. Isso explica erros de constraint que aparecem **no commit**, longe da linha que os causou.

### Lazy loading e o problema do N+1

`LAZY` significa que a associação só é carregada quando você a acessa. O Hibernate usa **proxies** para isso (a mesma ideia do AOP, Fase 4). Dois problemas clássicos nascem disso.

**1) `LazyInitializationException`**: acessar uma associação preguiçosa depois que o contexto foi fechado (fora da transação), típico ao serializar uma entidade no controller.

**2) N+1 consultas: o maior vilão de desempenho em aplicações JPA.**

```java
List<Pedido> pedidos = repo.findAll();          // 1 consulta
for (Pedido p : pedidos) {
    System.out.println(p.getCliente().getNome()); // +1 consulta POR pedido (lazy)
}
// 100 pedidos = 101 consultas ao banco!
```

Com 1.000 pedidos são 1.001 idas ao banco, onde 1 `JOIN` bastaria. Detecte olhando o log do SQL ou as estatísticas.

### Soluções para N+1 e carregamento

| Técnica | Como | Quando |
| --- | --- | --- |
| **`JOIN FETCH`** | `SELECT p FROM Pedido p JOIN FETCH p.cliente` | Carrega a associação na mesma consulta |
| **`@EntityGraph`** | Declara o que carregar, sem mexer na consulta | Repositórios Spring Data |
| **Projeção/DTO** | Seleciona só as colunas necessárias | **A melhor para leitura/listagens** |
| **`@BatchSize` / batch fetching** | Carrega em lotes (`IN (...)`) | Coleções acessadas em laço |

```java
// JOIN FETCH
@Query("SELECT p FROM Pedido p JOIN FETCH p.cliente WHERE p.status = :status")
List<Pedido> abertosComCliente(StatusPedido status);

// EntityGraph
@EntityGraph(attributePaths = {"cliente", "itens", "itens.produto"})
Optional<Pedido> findDetalhadoById(Long id);
```

**Cuidado com `JOIN FETCH` de coleções + paginação:** o Hibernate avisa (`HHH000104`) e pagina **em memória**, carregando tudo. Alternativa: pagine os ids numa consulta e busque as entidades numa segunda. Buscar duas coleções no mesmo `JOIN FETCH` gera produto cartesiano (`MultipleBagFetchException`); use consultas separadas.

### Open Session In View (OSIV)

Por padrão, o Spring Boot mantém o `EntityManager` aberto durante toda a requisição web (`spring.jpa.open-in-view=true`), o que "esconde" a `LazyInitializationException` mas permite consultas inesperadas na camada de view, **segura a conexão do pool** por mais tempo e esconde N+1. **A recomendação é desligar (`false`)** e carregar explicitamente o que cada caso de uso precisa. Você vai ver erros de lazy loading no início: eles apontam consultas mal planejadas.

### Cache

| Nível | Escopo | Padrão |
| --- | --- | --- |
| **1º nível** | Um `EntityManager` (uma transação) | Sempre ligado |
| **2º nível** | Compartilhado entre transações (Ehcache, Infinispan) | Desligado; use com cautela |
| **Cache de consultas** | Resultado de consultas | Desligado; raramente compensa |

Para a maior parte dos casos, prefira cache **de aplicação** com Spring Cache + Redis (tópicos 14 e 15), que você controla.

### Operações em lote

```yaml
spring.jpa.properties.hibernate:
  jdbc.batch_size: 50
  order_inserts: true
  order_updates: true
```

Com `batch_size`, o Hibernate agrupa inserts (precisa de `SEQUENCE`, não `IDENTITY`). Em cargas grandes, faça `flush()` e `clear()` do contexto a cada lote para não estourar a memória, ou use `JdbcTemplate` para a importação.

### Geração de esquema: `ddl-auto`

| Valor | Efeito | Uso |
| --- | --- | --- |
| `none` | Nada | **Produção** |
| `validate` | Confere se o esquema bate com as entidades | Produção e testes (com migrations) |
| `update` | Altera o esquema automaticamente | **Evite**: imprevisível |
| `create` / `create-drop` | Recria tudo | Só testes descartáveis |

O esquema de verdade é versionado por **migrations** (tópico 13); o Hibernate fica no máximo em `validate`. Nunca use `update` ou `create` em produção: pode apagar ou deformar dados.

### Concorrência: `@Version` na prática

Com `@Version`, o Hibernate acrescenta `AND versao = ?` nos `UPDATE`s e lança `OptimisticLockException` (no Spring, `ObjectOptimisticLockingFailureException`) se outra transação alterou antes. Trate-a com mensagem clara ao usuário ou com retentativa. Para bloqueio pessimista: `@Lock(LockModeType.PESSIMISTIC_WRITE)` no repositório (gera `SELECT ... FOR UPDATE`).

### Boas práticas de desempenho

- Ligue o log do SQL e **conte as consultas** por caso de uso.
- `LAZY` por padrão; carregue explicitamente (`JOIN FETCH`, `@EntityGraph`, projeções).
- Projeções/DTOs para leituras; entidades para escrever.
- Transações `readOnly = true` nas leituras (menos *dirty checking*).
- Paginação sempre; nunca `findAll()` sem limite em tabelas grandes.
- OSIV desligado.
- Para relatórios pesados, SQL nativo ou `JdbcClient`.

### Mais exemplos na prática

#### Os quatro estados de uma entidade

```java
Produto p = new Produto("SKU-1", "Caneca", new BigDecimal("19.90"), categoria);  // TRANSIENT
em.persist(p);                                   // MANAGED: na persistence context
em.detach(p);                                    // DETACHED: fora do contexto; mudanças não são salvas
Produto q = em.merge(p);                         // volta a ser gerenciada (q é gerenciada, p não!)
em.remove(q);                                    // REMOVED: será apagada no flush
```

```java
@Transactional
void aumentarPreco(Long id) {
    Produto p = repo.findById(id).orElseThrow();
    p.setPreco(p.getPreco().multiply(new BigDecimal("1.10")));
    // não existe repo.save(): o DIRTY CHECKING detecta a mudança e emite o UPDATE no commit
}
```

#### Ver o SQL que o Hibernate gera

```yaml
spring:
  jpa:
    properties:
      hibernate:
        format_sql: true
        highlight_sql: true
logging:
  level:
    org.hibernate.SQL: DEBUG
    org.hibernate.orm.jdbc.bind: TRACE      # valores dos parâmetros (nome varia por versão: confira)
    org.hibernate.stat: DEBUG
```

```yaml
spring.jpa.properties.hibernate.generate_statistics: true
```

```text
Session Metrics { 3 JDBC statements, 1 L2C hit, 0 L2C miss, 12 entities loaded }
```

Ferramentas como **datasource-proxy** ou **p6spy** mostram o SQL com os parâmetros já substituídos e contam consultas por requisição — excelente para flagrar N+1 em teste.

#### O problema N+1, visto no log

```java
List<Pedido> pedidos = repo.findAll();                    // 1 consulta
pedidos.forEach(p -> System.out.println(p.getCliente().getNome()));   // + N consultas
```

```text
select * from pedido
select * from cliente where id = 1
select * from cliente where id = 2
select * from cliente where id = 3     ← uma por pedido
```

Quatro soluções, da mais simples à mais específica:

```java
// 1) join fetch
@Query("select p from Pedido p join fetch p.cliente")
List<Pedido> todosComCliente();

// 2) EntityGraph (declarativo)
@EntityGraph(attributePaths = {"cliente", "itens"})
List<Pedido> findAll();

// 3) projeção: traga só o que precisa (nem carrega entidade)
@Query("select new br.com.loja.dto.PedidoResumo(p.id, c.nome, p.total) from Pedido p join p.cliente c")
List<PedidoResumo> resumo();

// 4) batch fetch: o Hibernate agrupa as N consultas em poucas (in (?, ?, ?…))
```

```yaml
spring.jpa.properties.hibernate.default_batch_fetch_size: 32
```

> `join fetch` com **duas coleções** ao mesmo tempo gera produto cartesiano. Faça uma coleção por consulta, ou use `default_batch_fetch_size`.

#### Paginação com `join fetch` de coleção

```java
// PROBLEMA: "firstResult/maxResults specified with collection fetch; applying in memory"
@Query("select p from Pedido p join fetch p.itens")
Page<Pedido> ruim(Pageable pageable);          // traz TUDO para a memória e pagina lá
```

```java
// SOLUÇÃO em dois passos
@Query("select p.id from Pedido p where p.status = :s")
Page<Long> idsPaginados(@Param("s") StatusPedido status, Pageable pageable);

@Query("select distinct p from Pedido p join fetch p.itens where p.id in :ids")
List<Pedido> comItens(@Param("ids") List<Long> ids);
```

#### `ddl-auto`: o que usar em cada ambiente

| Valor | Efeito | Onde |
| --- | --- | --- |
| `none` | Não mexe no esquema | **Produção** (com Flyway) |
| `validate` | Confere se o esquema bate com as entidades | **Produção e homologação** |
| `update` | Tenta alterar o esquema | Protótipo local, nunca em produção |
| `create` / `create-drop` | Recria do zero | Testes |

```yaml
spring:
  jpa:
    hibernate.ddl-auto: validate      # Flyway (tópico 13) é quem cria e altera
    open-in-view: false               # DESLIGUE: evita consultas durante a serialização
```

`open-in-view` ligado (padrão histórico do Boot) mantém a sessão aberta até a resposta ser escrita. Isso esconde N+1 e segura a conexão do pool por mais tempo.

#### Bloqueio otimista com `@Version`

```java
@Entity
class Produto {
    @Id @GeneratedValue private Long id;
    @Version private Integer versao;
    private int estoque;
}
```

```sql
-- o Hibernate emite:
update produto set estoque = ?, versao = 4 where id = ? and versao = 3;
-- 0 linhas afetadas → OptimisticLockException
```

```java
@Transactional
void baixarEstoque(Long id, int qtd) {
    try {
        Produto p = repo.findById(id).orElseThrow();
        p.baixar(qtd);
    } catch (OptimisticLockingFailureException e) {
        throw new ConflitoDeConcorrencia("o produto foi alterado por outra operação; tente de novo");
    }
}
```

#### Carga e escrita em lote

```yaml
spring:
  jpa:
    properties:
      hibernate:
        jdbc.batch_size: 50
        order_inserts: true
        order_updates: true
        batch_versioned_data: true
```

```java
@Transactional
void importar(List<Produto> produtos) {
    for (int i = 0; i < produtos.size(); i++) {
        em.persist(produtos.get(i));
        if (i % 50 == 0) { em.flush(); em.clear(); }    // sem isso, a memória cresce sem parar
    }
}
```

Lembre: com `GenerationType.IDENTITY` o Hibernate **não consegue** agrupar inserts, porque precisa do id de cada linha imediatamente. Use `SEQUENCE` com `allocationSize`.

#### Soft delete e filtros

```java
@Entity
@SQLDelete(sql = "update produto set excluido_em = now() where id = ?")
@SQLRestriction("excluido_em is null")              // nas versões anteriores: @Where(clause = …)
class Produto {
    private Instant excluidoEm;
}
```

> A anotação de filtro mudou de nome entre versões do Hibernate (`@Where` → `@SQLRestriction`). Confira a da sua versão.

#### Cache de segundo nível (quando vale)

```yaml
spring:
  jpa:
    properties:
      hibernate:
        cache.use_second_level_cache: true
        cache.region.factory_class: org.hibernate.cache.jcache.JCacheRegionFactory
```

```java
@Entity
@Cacheable
@org.hibernate.annotations.Cache(usage = CacheConcurrencyStrategy.READ_WRITE)
class Categoria { }          // dados de referência, que mudam pouco e são lidos muito
```

Vale para tabelas de referência (categoria, estado, configuração). **Não** vale para dados que mudam a todo momento: a invalidação vira o problema.

---

### Erros comuns

- N+1 despercebido por não olhar o log do SQL.
- `LazyInitializationException` "resolvida" com `EAGER` em tudo.
- Modificar entidades gerenciadas sem querer e gravar no banco.
- Esquecer de usar o retorno de `merge()`.
- `ddl-auto=update` em produção.
- `JOIN FETCH` de coleção junto com paginação.
- Carregar milhares de entidades no mesmo contexto (memória).

### Exercícios

1. Reproduza o **N+1** listando pedidos com o nome do cliente, conte as consultas no log e corrija com `JOIN FETCH` e depois com projeção.
2. Demonstre o **dirty checking**: altere um campo dentro de `@Transactional` sem chamar `save()` e veja o `UPDATE`.
3. Reproduza e corrija `LazyInitializationException` de três formas.
4. Mostre, com `find` duas vezes, que a segunda leitura não vai ao banco, e depois que `clear()` força nova consulta.
5. Provoque `OptimisticLockException` com duas transações e `@Version`.
6. Importe 50 mil registros com `batch_size` e compare com a importação sem lote.

## 11. Spring Data JPA

O **Spring Data JPA** elimina o código repetitivo de acesso a dados: você declara uma **interface** e o Spring gera a implementação em tempo de execução (um proxy, como na Fase 4). É por isso que a Fase 4 insistiu em repositórios como interfaces: agora a troca é quase gratuita.

### Dependências

`spring-boot-starter-data-jpa` (traz Hibernate e Spring Data) e o driver `org.postgresql:postgresql`. Nos nomes de starters do Boot 4, **confira no Initializr**.

### O repositório básico

```java
public interface ClienteRepository extends JpaRepository<Cliente, Long> {
}
```

Sem nenhuma implementação, você já tem:

| Método | Faz |
| --- | --- |
| `save(entidade)` | Insere ou atualiza (`persist` se nova, `merge` se existente) |
| `findById(id)` | `Optional<Cliente>` |
| `findAll()` / `findAll(Pageable)` | Lista tudo / página |
| `existsById(id)` / `count()` | Verificações |
| `deleteById(id)` / `delete(e)` | Remove |
| `saveAll(...)` / `flush()` / `saveAndFlush(...)` | Lote e sincronização |
| `getReferenceById(id)` | Proxy sem consultar (para associar por id) |

A hierarquia: `Repository` → `CrudRepository` → `PagingAndSortingRepository` → `JpaRepository`. Quanto mais abaixo, mais métodos; exponha o mínimo necessário (você pode estender só `Repository` e declarar apenas o que quer permitir).

### Consultas derivadas do nome do método

O Spring interpreta o **nome** do método e monta a consulta:

```java
public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    List<Pedido> findByClienteId(Long clienteId);
    List<Pedido> findByStatusAndCriadoEmAfter(StatusPedido status, OffsetDateTime depois);
    Optional<Pedido> findFirstByClienteIdOrderByCriadoEmDesc(Long clienteId);
    boolean existsByClienteIdAndStatus(Long clienteId, StatusPedido status);
    long countByStatus(StatusPedido status);
    void deleteByStatusAndCriadoEmBefore(StatusPedido s, OffsetDateTime antes);
    Page<Pedido> findByStatus(StatusPedido status, Pageable pageable);
}
```

| Palavra-chave | Efeito |
| --- | --- |
| `findBy`, `existsBy`, `countBy`, `deleteBy` | Tipo da operação |
| `And`, `Or` | Combina condições |
| `Between`, `LessThan`, `GreaterThanEqual`, `After`, `Before` | Comparações |
| `Like`, `Containing`, `StartingWith`, `IgnoreCase` | Texto |
| `In`, `IsNull`, `IsNotNull`, `True` | Conjuntos e nulos |
| `OrderBy...Asc/Desc`, `First`, `Top3` | Ordenação e limite |

**Limite:** nomes longos viram ilegíveis (`findByClienteNomeContainingAndStatusInAndCriadoEmBetween...`). Passou de duas ou três condições, use `@Query`.

### `@Query`: JPQL e SQL nativo

```java
@Query("SELECT p FROM Pedido p WHERE p.cliente.id = :clienteId AND p.total > :minimo")
List<Pedido> grandesDoCliente(@Param("clienteId") Long clienteId, @Param("minimo") BigDecimal minimo);

@Query(value = "SELECT * FROM pedido WHERE status = :s ORDER BY criado_em DESC LIMIT 10", nativeQuery = true)
List<Pedido> ultimosNativo(@Param("s") String status);

@Modifying(clearAutomatically = true)
@Query("UPDATE Produto p SET p.estoque = p.estoque - :qtd WHERE p.id = :id AND p.estoque >= :qtd")
int baixarEstoque(@Param("id") Long id, @Param("qtd") int qtd);       // retorna linhas afetadas
```

`@Modifying` é obrigatório em `UPDATE`/`DELETE`. Essas consultas em massa **ignoram** o contexto de persistência (por isso `clearAutomatically`). A baixa de estoque acima é a solução atômica do tópico 6 em forma JPA.

### Paginação e ordenação

```java
Pageable pagina = PageRequest.of(0, 20, Sort.by("criadoEm").descending());
Page<Pedido> resultado = repo.findByStatus(StatusPedido.NOVO, pagina);

resultado.getContent();        // os itens da página
resultado.getTotalElements();  // total (exige um COUNT extra!)
resultado.getTotalPages();
resultado.hasNext();
```

| Retorno | Custo |
| --- | --- |
| `Page<T>` | Faz uma consulta **extra de `COUNT`**: caro em tabelas grandes |
| `Slice<T>` | Só sabe se há próxima página; **sem COUNT** |
| `List<T>` com `Pageable` | Sem metadados |
| `Window<T>` (keyset) | Paginação por cursor nas versões recentes (confira) |

**Na API**, não devolva `Page` da entidade; converta para seu DTO de paginação (`itens`, `pagina`, `tamanho`, `total`). Em versões recentes, a serialização direta de `PageImpl` gera aviso; confira o comportamento (`PagedModel`).

### Projeções: ler só o necessário

```java
// 1) Interface (leitura): o Spring seleciona só essas colunas
public interface PedidoResumo {
    Long getId();
    OffsetDateTime getCriadoEm();
    String getClienteNome();            // acessa p.cliente.nome
}
List<PedidoResumo> findByStatus(StatusPedido status);

// 2) Record DTO (recomendado): tipado e imutável
public record PedidoResumoDto(Long id, String cliente, BigDecimal total) {}

@Query("SELECT new br.com.exemplo.PedidoResumoDto(p.id, c.nome, p.total) " +
       "FROM Pedido p JOIN p.cliente c WHERE p.status = :status")
List<PedidoResumoDto> resumos(@Param("status") StatusPedido status);
```

Projeções evitam carregar entidades inteiras (e suas associações), são a **melhor defesa contra o N+1** e retornam exatamente o que a tela precisa. Interfaces com propriedades aninhadas ou calculadas (SpEL) podem carregar mais do que parece: confira o SQL gerado.

### `@Transactional` com Spring Data

Os métodos do `JpaRepository` já são transacionais. **Mas a transação do caso de uso deve ficar no serviço**, para que várias chamadas ao repositório componham uma única unidade:

```java
@Service
public class PedidoService {
    private final PedidoRepository pedidos;
    private final ProdutoRepository produtos;
    private final ApplicationEventPublisher eventos;
    // construtor...

    @Transactional                      // abre a transação: tudo abaixo é atomico
    public PedidoResponse criar(CriarPedido dto) {
        Pedido pedido = new Pedido(dto.clienteId());
        for (var item : dto.itens()) {
            int baixou = produtos.baixarEstoque(item.produtoId(), item.quantidade());
            if (baixou == 0) throw new EstoqueInsuficiente(item.produtoId());   // desfaz TUDO
            pedido.adicionarItem(/* item com preço atual */);
        }
        pedidos.save(pedido);
        eventos.publishEvent(new PedidoCriado(pedido.getId()));   // listener AFTER_COMMIT (Fase 4)
        return PedidoResponse.de(pedido);
    }

    @Transactional(readOnly = true)     // leitura: menos custo, sem dirty checking
    public PedidoResponse buscar(Long id) { ... }
}
```

Regras do `@Transactional` (um aspecto/proxy, Fase 4!):

| Regra | Detalhe |
| --- | --- |
| **Rollback padrão** | Só em `RuntimeException` e `Error`. **Exceções verificadas (*checked*) NÃO desfazem**: use `rollbackFor = Exception.class` |
| **Auto-invocação** | Chamar um método `@Transactional` da mesma classe **ignora** o proxy: sem transação |
| **Visibilidade** | Funciona em métodos públicos de beans do Spring |
| **`propagation`** | `REQUIRED` (padrão: participa da existente ou cria); `REQUIRES_NEW` (nova, independente); `MANDATORY`, `SUPPORTS`, `NOT_SUPPORTED`, `NEVER`, `NESTED` |
| **`isolation`** | Define o nível de isolamento (padrão: o do banco) |
| **`readOnly`** | Dica de otimização para leituras |
| **`timeout`** | Limite de duração |

Cuidado com **transações longas**: não chame APIs externas dentro delas (tópico 6). Eventos externos à transação usam `AFTER_COMMIT` (Fase 4).

### Especificações (consultas dinâmicas)

Para filtros opcionais combináveis (`nome`, `status`, `período`), o repositório estende `JpaSpecificationExecutor<T>` e você compõe critérios (veja o próximo tópico). Outra alternativa é o *Query by Example* para casos simples.

### Auditoria e eventos de domínio

`@EnableJpaAuditing` preenche `@CreatedDate`/`@LastModifiedDate`/`@CreatedBy`. Entidades que estendem `AbstractAggregateRoot` podem registrar eventos (`registerEvent(...)`) publicados ao salvar.

### Mais exemplos na prática

#### Query methods: o nome do método vira a consulta

```java
public interface ProdutoRepository extends JpaRepository<Produto, Long> {

    Optional<Produto> findBySku(String sku);
    List<Produto> findByCategoriaIdAndAtivoTrue(Long categoriaId);
    List<Produto> findByNomeContainingIgnoreCase(String termo);
    List<Produto> findByPrecoBetween(BigDecimal min, BigDecimal max);
    List<Produto> findByPrecoLessThanEqualOrderByPrecoAsc(BigDecimal teto);
    List<Produto> findByCriadoEmAfter(Instant desde);
    List<Produto> findByCategoriaNomeIgnoreCase(String nomeCategoria);     // navega o relacionamento
    List<Produto> findTop10ByOrderByCriadoEmDesc();
    List<Produto> findByIdIn(Collection<Long> ids);
    List<Produto> findByDescricaoIsNull();

    boolean existsBySku(String sku);
    long countByCategoriaId(Long categoriaId);
    void deleteBySku(String sku);

    Page<Produto> findByAtivoTrue(Pageable pageable);
    Slice<Produto> findByCategoriaId(Long id, Pageable pageable);          // sem count: mais barato
    Stream<Produto> streamAllByAtivoTrue();                                 // use com try-with-resources
}
```

| Palavra-chave | Vira |
| --- | --- |
| `And`, `Or` | `and`, `or` |
| `Between`, `LessThan`, `GreaterThanEqual` | Comparações |
| `Like`, `Containing`, `StartingWith` | `like` |
| `IgnoreCase` | `lower(…) = lower(…)` |
| `In`, `NotIn` | `in (…)` |
| `IsNull`, `IsNotNull` | `is null` |
| `OrderBy…Asc/Desc` | `order by` |
| `Top`/`First` + número | `limit` |
| `Distinct` | `select distinct` |

> Nome de método é ótimo até três condições. A partir daí ele vira ilegível (`findByCategoriaIdAndAtivoTrueAndPrecoBetweenOrderByNomeAsc`): passe para `@Query` ou `Specification`.

#### `@Query`: JPQL e SQL nativo

```java
public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    @Query("""
           select p from Pedido p
           join fetch p.cliente c
           where p.status = :status and p.criadoEm >= :desde
           order by p.criadoEm desc
           """)
    List<Pedido> buscar(@Param("status") StatusPedido status, @Param("desde") Instant desde);

    @Query("select coalesce(sum(p.total), 0) from Pedido p where p.cliente.id = :id and p.status = 'PAGO'")
    BigDecimal totalPagoDoCliente(@Param("id") Long clienteId);

    @Query(value = """
            select c.estado, sum(p.total) as total
            from   pedido p join cliente c on c.id = p.cliente_id
            where  p.status = 'PAGO'
            group  by c.estado
            order  by total desc
            """, nativeQuery = true)
    List<FaturamentoPorEstado> faturamentoPorEstado();        // projeção por interface

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("update Pedido p set p.status = 'EXPIRADO' where p.status = 'PENDENTE' and p.criadoEm < :limite")
    int expirar(@Param("limite") Instant limite);
}
```

`@Modifying` passa **por cima** do contexto de persistência: entidades já carregadas ficam desatualizadas. Por isso `clearAutomatically = true`.

#### Projeções: traga só o necessário

```java
// 1) por interface (fechada): o Spring Data gera o proxy
public interface ProdutoResumo {
    Long getId();
    String getNome();
    BigDecimal getPreco();
    @Value("#{target.nome + ' (' + target.sku + ')'}") String getRotulo();   // aberta
}

List<ProdutoResumo> findByAtivoTrue();
```

```java
// 2) por record (DTO), com construtor no JPQL
public record ProdutoDto(Long id, String nome, BigDecimal preco) {}

@Query("select new br.com.loja.dto.ProdutoDto(p.id, p.nome, p.preco) from Produto p where p.ativo")
List<ProdutoDto> listarResumo();
```

```java
// 3) dinâmica: o mesmo método serve a vários formatos
<T> List<T> findByCategoriaId(Long id, Class<T> tipo);

List<ProdutoDto> dtos = repo.findByCategoriaId(1L, ProdutoDto.class);
List<Produto>   todos = repo.findByCategoriaId(1L, Produto.class);
```

Uma projeção evita carregar colunas pesadas (`@Lob`), não ativa *lazy loading* e reduz muito o tráfego com o banco.

#### `Specification`: filtros que se combinam

```java
public final class ProdutoSpecs {

    public static Specification<Produto> nomeContem(String termo) {
        return (root, q, cb) -> termo == null ? null
            : cb.like(cb.lower(root.get("nome")), "%" + termo.toLowerCase() + "%");
    }

    public static Specification<Produto> daCategoria(Long id) {
        return (root, q, cb) -> id == null ? null : cb.equal(root.get("categoria").get("id"), id);
    }

    public static Specification<Produto> precoAte(BigDecimal teto) {
        return (root, q, cb) -> teto == null ? null : cb.lessThanOrEqualTo(root.get("preco"), teto);
    }

    public static Specification<Produto> ativo() {
        return (root, q, cb) -> cb.isTrue(root.get("ativo"));
    }
}
```

```java
public interface ProdutoRepository extends JpaRepository<Produto, Long>,
                                           JpaSpecificationExecutor<Produto> {}
```

```java
Page<Produto> buscar(FiltroProduto f, Pageable pageable) {
    Specification<Produto> spec = ProdutoSpecs.ativo()
        .and(ProdutoSpecs.nomeContem(f.termo()))
        .and(ProdutoSpecs.daCategoria(f.categoriaId()))
        .and(ProdutoSpecs.precoAte(f.precoMaximo()));
    return repo.findAll(spec, pageable);
}
```

> A forma de compor (`Specification.where(...)`, métodos estáticos `allOf`/`anyOf`) mudou entre versões do Spring Data. Confira a documentação da sua versão.

#### Paginação e ordenação

```java
Pageable p = PageRequest.of(0, 20, Sort.by("nome").ascending().and(Sort.by("preco").descending()));
Page<Produto> pagina = repo.findByAtivoTrue(p);

pagina.getContent();        // os 20 itens
pagina.getTotalElements();  // total geral (faz um count: custa uma consulta a mais)
pagina.getTotalPages();
pagina.hasNext();
```

```java
// Slice evita o count quando você só precisa de "tem próxima?"
Slice<Produto> slice = repo.findByCategoriaId(1L, PageRequest.of(0, 20));
```

#### Repositório com implementação própria

```java
public interface ProdutoRepositoryCustom {
    List<Produto> buscaComplexa(FiltroProduto filtro);
}
```

```java
class ProdutoRepositoryImpl implements ProdutoRepositoryCustom {    // sufixo Impl é obrigatório

    @PersistenceContext private EntityManager em;

    @Override public List<Produto> buscaComplexa(FiltroProduto f) {
        var sb = new StringBuilder("select p from Produto p where 1 = 1");
        var params = new HashMap<String, Object>();
        if (f.termo() != null) { sb.append(" and lower(p.nome) like :t"); params.put("t", "%" + f.termo().toLowerCase() + "%"); }
        if (f.categoriaId() != null) { sb.append(" and p.categoria.id = :c"); params.put("c", f.categoriaId()); }
        var query = em.createQuery(sb.toString(), Produto.class);
        params.forEach(query::setParameter);
        return query.getResultList();
    }
}
```

```java
public interface ProdutoRepository extends JpaRepository<Produto, Long>, ProdutoRepositoryCustom {}
```

#### `EntityGraph` por método

```java
@EntityGraph(attributePaths = {"cliente", "itens", "itens.produto"})
@Query("select p from Pedido p where p.id = :id")
Optional<Pedido> carregarCompleto(@Param("id") Long id);
```

#### Bloqueio e timeout no repositório

```java
@Lock(LockModeType.PESSIMISTIC_WRITE)
@QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))
@Query("select p from Produto p where p.id = :id")
Optional<Produto> bloquearParaAtualizar(@Param("id") Long id);
```

---

### Erros comuns

- Achar que `save()` é necessário para persistir alterações numa entidade gerenciada (dirty checking cuida disso) e, ao contrário, **esquecer** de salvar uma entidade detached.
- `@Transactional` só no repositório, e não no serviço: várias operações do caso de uso ficam em transações distintas.
- Esperar rollback de exceção *checked*.
- `@Transactional` em chamada interna da mesma classe.
- `findAll()` sem paginação.
- `Page<T>` em tabelas enormes (COUNT caro): considere `Slice`.
- Consultas derivadas com nomes gigantes.
- Devolver a entidade ao controller.
- Esquecer `@Modifying` ou o `clearAutomatically` em atualizações em massa.

### Exercícios

1. Crie os repositórios de `Cliente`, `Produto` e `Pedido` e implemente `findByEmail`, `existsByEmail` e `findByClienteId` com paginação.
2. Escreva uma projeção em record para a listagem de pedidos e prove, pelo log, que não há N+1.
3. Implemente `criar pedido` transacional que baixa o estoque atomicamente e faça falhar o 2º item para provar o rollback do 1º.
4. Demonstre que uma exceção *checked* não faz rollback e corrija com `rollbackFor`.
5. Reproduza a auto-invocação de `@Transactional` e corrija movendo o método para outro bean.
6. Compare `Page` e `Slice` num milhão de linhas, medindo o tempo.

## 12. JPQL e Criteria API

Quando as consultas derivadas do nome não bastam, você escreve consultas explícitas. A JPA oferece duas linguagens: **JPQL** (texto, orientada a objetos) e **Criteria API** (código Java, tipada e dinâmica). Mais o escape para o **SQL nativo**.

### JPQL: SQL sobre objetos

A JPQL (*Jakarta Persistence Query Language*) parece SQL, mas fala de **entidades e atributos**, não de tabelas e colunas. O Hibernate a traduz para o SQL do banco.

```java
// SQL:   SELECT * FROM pedido p JOIN cliente c ON c.id = p.cliente_id WHERE c.email = ?
// JPQL:
"SELECT p FROM Pedido p JOIN p.cliente c WHERE c.email = :email"
```

Diferenças essenciais:

| SQL | JPQL |
| --- | --- |
| Nomes de tabelas e colunas | **Nomes de classes e atributos** Java (`Pedido`, `p.criadoEm`) |
| `JOIN ... ON chave = chave` | `JOIN p.cliente c` (a associação já sabe a chave) |
| `SELECT *` | `SELECT p` (a entidade) ou campos/DTO |
| Sensível a maiúsculas nos identificadores | Nomes de entidade e atributos **diferenciam** maiúsculas |

### Exemplos essenciais

```java
// Parâmetros nomeados: sempre (nunca concatenar)
em.createQuery("SELECT c FROM Cliente c WHERE c.nome LIKE :nome", Cliente.class)
  .setParameter("nome", "%" + termo + "%")
  .setFirstResult(0).setMaxResults(20)       // paginação
  .getResultList();

// Agregação com GROUP BY e DTO (constructor expression)
em.createQuery("""
    SELECT new br.com.exemplo.TotalPorCliente(c.id, c.nome, SUM(i.quantidade * i.precoUnit))
    FROM Pedido p
    JOIN p.cliente c
    JOIN p.itens i
    WHERE p.status <> :cancelado
    GROUP BY c.id, c.nome
    HAVING SUM(i.quantidade * i.precoUnit) > :minimo
    ORDER BY SUM(i.quantidade * i.precoUnit) DESC
    """, TotalPorCliente.class)
  .setParameter("cancelado", StatusPedido.CANCELADO)
  .setParameter("minimo", new BigDecimal("1000"))
  .getResultList();
```

O texto multilinha (`"""`) vem do Java 15+ (Fase 1) e deixa a JPQL legível.

```java
// JOIN FETCH: traz a associação junto, matando o N+1
"SELECT DISTINCT p FROM Pedido p JOIN FETCH p.itens WHERE p.id = :id"

// Subconsulta e EXISTS
"SELECT c FROM Cliente c WHERE EXISTS (SELECT 1 FROM Pedido p WHERE p.cliente = c AND p.status = 'PAGO')"

// Funções e CASE
"SELECT CASE WHEN p.estoque = 0 THEN 'ESGOTADO' ELSE 'OK' END FROM Produto p"
```

Recursos do JPQL no Hibernate 6 (Spring Boot 3+) incluem *window functions*, CTEs e outras no HQL; **confira a documentação da sua versão**, pois a cobertura cresceu bastante.

### Consultas nomeadas e `@Query`

```java
@Entity
@NamedQuery(name = "Pedido.abertos", query = "SELECT p FROM Pedido p WHERE p.status = 'NOVO'")
public class Pedido { ... }
```

Na prática com Spring Data, `@Query` direto na interface do repositório (tópico 11) é o mais comum. A JPQL em `@Query` é validada **na inicialização**: um erro de digitação derruba a subida em vez de falhar em produção.

### SQL nativo: quando e como

Use `nativeQuery = true` (ou `JdbcClient`) quando a JPQL não alcança: recursos específicos do Postgres (`JSONB`, `LATERAL`, `ON CONFLICT`), relatórios complexos, desempenho extremo. O preço: perde portabilidade e a paginação automática fica mais trabalhosa. **Mapeie resultados para DTOs**, não entidades, em relatórios.

### Criteria API: consultas montadas em Java

A Criteria API constrói a consulta por **objetos**, em vez de texto. Seu valor está nas consultas **dinâmicas**: filtros opcionais e combináveis, onde concatenar strings JPQL seria frágil.

```java
CriteriaBuilder cb = em.getCriteriaBuilder();
CriteriaQuery<Pedido> cq = cb.createQuery(Pedido.class);
Root<Pedido> pedido = cq.from(Pedido.class);
Join<Pedido, Cliente> cliente = pedido.join("cliente");

List<Predicate> filtros = new ArrayList<>();
if (status != null)
    filtros.add(cb.equal(pedido.get("status"), status));
if (nomeCliente != null)
    filtros.add(cb.like(cb.lower(cliente.get("nome")), "%" + nomeCliente.toLowerCase() + "%"));
if (de != null)
    filtros.add(cb.greaterThanOrEqualTo(pedido.get("criadoEm"), de));

cq.select(pedido)
  .where(filtros.toArray(new Predicate[0]))
  .orderBy(cb.desc(pedido.get("criadoEm")));

List<Pedido> resultado = em.createQuery(cq).setMaxResults(50).getResultList();
```

A versão básica usa `String` nos atributos (`"status"`), sem checagem na compilação. O **metamodelo estático** (`Pedido_.status`, gerado pelo `hibernate-jpamodelgen`) torna isso **tipado e refatorável**.

### Specifications do Spring Data: o jeito prático

Na prática, você raramente usa o `CriteriaBuilder` cru. O Spring Data embrulha a Criteria em **`Specification`**, pequenos filtros reutilizáveis e combináveis:

```java
public interface PedidoRepository extends JpaRepository<Pedido, Long>, JpaSpecificationExecutor<Pedido> {}

public final class PedidoSpecs {
    private PedidoSpecs() {}

    public static Specification<Pedido> comStatus(StatusPedido status) {
        return (root, query, cb) -> status == null ? null : cb.equal(root.get("status"), status);
    }
    public static Specification<Pedido> doCliente(String nome) {
        return (root, query, cb) -> nome == null ? null
                : cb.like(cb.lower(root.join("cliente").get("nome")), "%" + nome.toLowerCase() + "%");
    }
    public static Specification<Pedido> criadoDepoisDe(OffsetDateTime data) {
        return (root, query, cb) -> data == null ? null : cb.greaterThanOrEqualTo(root.get("criadoEm"), data);
    }
}

// uso: critério nulo é ignorado; o resto é combinado com AND
var spec = Specification.where(comStatus(f.status()))
                        .and(doCliente(f.cliente()))
                        .and(criadoDepoisDe(f.de()));
Page<Pedido> pagina = repo.findAll(spec, PageRequest.of(0, 20, Sort.by("criadoEm").descending()));
```

O método da `Specification` que devolve `null` é simplesmente ignorado (comportamento atual; confira se a sua versão mudou a ordem de `where`, que foi alterada em versões recentes), o que torna os filtros opcionais naturais.

### Qual usar?

| Situação | Ferramenta |
| --- | --- |
| Consulta simples por campo | Método derivado (`findByEmail`) |
| Consulta fixa e mais elaborada | **JPQL** com `@Query` |
| Filtros opcionais combináveis | **Specification** (Criteria) |
| Relatório complexo, SQL específico do Postgres | **SQL nativo** / `JdbcClient` |
| Leitura em massa, performance máxima | Projeção DTO + SQL nativo ou JDBC |

### Mais exemplos na prática

#### JPQL pensa em objetos, não em tabelas

```sql
-- SQL: tabelas e colunas
select p.* from pedido p join cliente c on c.id = p.cliente_id where c.estado = 'SP';
```

```java
// JPQL: entidades e atributos
select p from Pedido p join p.cliente c where c.estado = 'SP'
```

#### Receituário de JPQL

```java
// parâmetros nomeados (prefira) e posicionais
em.createQuery("select p from Produto p where p.preco > :min", Produto.class)
  .setParameter("min", new BigDecimal("100"))
  .getResultList();

// join fetch: evita N+1
select distinct p from Pedido p join fetch p.itens i join fetch i.produto where p.id = :id

// left join com condição extra
select c from Cliente c left join c.pedidos p with p.status = 'PAGO'

// agregação e group by
select c.estado, count(p), sum(p.total) from Pedido p join p.cliente c group by c.estado having sum(p.total) > 1000

// subconsulta
select p from Produto p where p.preco > (select avg(p2.preco) from Produto p2)

// exists
select c from Cliente c where exists (select 1 from Pedido p where p.cliente = c and p.total > 500)

// funções
select upper(p.nome), length(p.nome), concat(p.sku, '-', p.nome), coalesce(p.descricao, 'sem descrição'),
       size(ped.itens), index(i), current_timestamp
from Produto p

// construtor (projeção)
select new br.com.loja.dto.ProdutoDto(p.id, p.nome, p.preco) from Produto p

// case
select case when p.preco > 100 then 'caro' when p.preco > 50 then 'medio' else 'barato' end from Produto p

// tratamento de herança
select p from Pagamento p where type(p) = PagamentoPix
select treat(p as PagamentoCartao).bandeira from Pagamento p where type(p) = PagamentoCartao
```

#### Consulta nomeada, validada na subida

```java
@Entity
@NamedQuery(name = "Produto.ativosPorCategoria",
            query = "select p from Produto p where p.ativo and p.categoria.id = :id")
class Produto { }
```

```java
List<Produto> lista = em.createNamedQuery("Produto.ativosPorCategoria", Produto.class)
                        .setParameter("id", 1L).getResultList();
```

Vantagem: um erro de sintaxe aparece **ao iniciar a aplicação**, não na primeira chamada em produção.

#### Criteria API: filtros dinâmicos com segurança de tipos

```java
@Repository
class ProdutoCriteriaRepository {

    @PersistenceContext private EntityManager em;

    List<Produto> buscar(FiltroProduto f) {
        CriteriaBuilder cb = em.getCriteriaBuilder();
        CriteriaQuery<Produto> cq = cb.createQuery(Produto.class);
        Root<Produto> produto = cq.from(Produto.class);

        List<Predicate> filtros = new ArrayList<>();
        filtros.add(cb.isTrue(produto.get("ativo")));

        if (f.termo() != null && !f.termo().isBlank()) {
            filtros.add(cb.like(cb.lower(produto.get("nome")), "%" + f.termo().toLowerCase() + "%"));
        }
        if (f.categoriaId() != null) {
            Join<Produto, Categoria> cat = produto.join("categoria");
            filtros.add(cb.equal(cat.get("id"), f.categoriaId()));
        }
        if (f.precoMinimo() != null) {
            filtros.add(cb.greaterThanOrEqualTo(produto.get("preco"), f.precoMinimo()));
        }

        cq.where(cb.and(filtros.toArray(Predicate[]::new)))
          .orderBy(cb.asc(produto.get("nome")));

        return em.createQuery(cq)
                 .setFirstResult(f.pagina() * f.tamanho())
                 .setMaxResults(f.tamanho())
                 .getResultList();
    }
}
```

#### Contando o total para paginar

```java
long contar(FiltroProduto f) {
    CriteriaBuilder cb = em.getCriteriaBuilder();
    CriteriaQuery<Long> cq = cb.createQuery(Long.class);
    Root<Produto> produto = cq.from(Produto.class);
    cq.select(cb.count(produto)).where(/* os mesmos predicados */);
    return em.createQuery(cq).getSingleResult();
}
```

#### Metamodel: strings viram constantes verificadas na compilação

```xml
<dependency>
    <groupId>org.hibernate.orm</groupId>
    <artifactId>hibernate-jpamodelgen</artifactId>
    <scope>provided</scope>
</dependency>
```

```java
// gerado automaticamente: Produto_
filtros.add(cb.equal(produto.get(Produto_.categoria).get(Categoria_.id), f.categoriaId()));
// se o atributo for renomeado, isso NÃO compila mais (ótimo)
```

#### Projeção e agregação com Criteria

```java
CriteriaQuery<ProdutoDto> cq = cb.createQuery(ProdutoDto.class);
Root<Produto> p = cq.from(Produto.class);
cq.select(cb.construct(ProdutoDto.class, p.get("id"), p.get("nome"), p.get("preco")));
```

```java
CriteriaQuery<Object[]> cq = cb.createQuery(Object[].class);
Root<Pedido> ped = cq.from(Pedido.class);
Join<Pedido, Cliente> c = ped.join("cliente");
cq.multiselect(c.get("estado"), cb.sum(ped.get("total")))
  .groupBy(c.get("estado"))
  .having(cb.gt(cb.sum(ped.get("total")), 1000));
```

#### Consulta nativa com mapeamento

```java
@Query(value = """
        select p.id, p.nome, p.preco,
               rank() over (partition by p.categoria_id order by p.preco desc) as posicao
        from   produto p where p.ativo
        """, nativeQuery = true)
List<ProdutoRankeado> ranking();          // funções de janela não existem em JPQL: vá de nativo
```

```java
public interface ProdutoRankeado {
    Long getId(); String getNome(); BigDecimal getPreco(); Integer getPosicao();
}
```

#### Qual usar?

| Precisa de | Use |
| --- | --- |
| Consulta fixa e simples | **Query method** (nome do método) |
| Consulta fixa, mais elaborada | **`@Query` com JPQL** |
| Filtro **dinâmico** (busca com vários campos opcionais) | **Specification** ou **Criteria** |
| Recurso do banco (janela, CTE, `jsonb`) | **SQL nativo** |
| Relatório pesado | **JDBC** (tópico 8) ou view no banco |

---

### Erros comuns

- Concatenar entrada do usuário na JPQL (injeção de JPQL): use parâmetros.
- Confundir nome de tabela com nome de entidade.
- `JOIN FETCH` de coleção com paginação (tópico 10).
- Usar Criteria para consultas simples e fixas (complexidade à toa).
- Esquecer o `DISTINCT` ao fazer `JOIN FETCH` de coleções.
- Ordenação dinâmica por campo vindo do cliente sem lista permitida.
- Carregar entidades inteiras para relatórios.

### Exercícios

1. Escreva em JPQL: clientes que mais gastaram, com o total (DTO), e compare o SQL gerado.
2. Reproduza um erro de JPQL (atributo inexistente) e veja que a aplicação falha **na subida**.
3. Crie `Specification`s para `status`, `cliente` e `período` e um endpoint de busca com filtros opcionais.
4. Gere o metamodelo estático e troque as `String` por `Pedido_.status`.
5. Implemente ordenação dinâmica segura (`?ordem=criadoEm,desc`) validada contra uma lista permitida.
6. Escreva o mesmo relatório em JPQL e em SQL nativo com window functions e compare.

## 13. Migrations com Flyway ou Liquibase

O código vive no Git, com histórico e revisão. O **esquema do banco** também precisa disso. Sem controle, surgem os clássicos: "funciona na minha máquina", produção diferente de homologação, alguém altera uma coluna à mão e ninguém sabe. **Migrations** são scripts versionados que levam o banco de uma versão à próxima, de forma repetível e auditada.

### Como funciona (o mesmo princípio nas duas ferramentas)

1. Você escreve scripts numerados/identificados, em ordem.
2. Ao subir, a ferramenta compara com uma **tabela de controle** no banco (`flyway_schema_history` ou `databasechangelog`).
3. Executa **apenas os que ainda não rodaram**, em ordem, e registra cada um (com *checksum*).
4. Se um script já aplicado foi alterado, a ferramenta **recusa** subir (proteção contra divergência).

O resultado: qualquer ambiente, em qualquer momento, chega ao mesmo esquema.

### Flyway (o mais simples)

Dependências: `org.flywaydb:flyway-core` e, para o PostgreSQL em versões recentes, o módulo `flyway-database-postgresql` (confira nas notas da sua versão). O Spring Boot executa as migrations automaticamente na inicialização, antes do Hibernate.

```
src/main/resources/db/migration/
 ├─ V1__criar_tabelas_basicas.sql
 ├─ V2__adicionar_indice_pedido_cliente.sql
 ├─ V3__criar_tabela_pagamento.sql
 └─ R__view_total_pedido.sql          ← "repeatable": reaplicada quando muda
```

```sql
-- V1__criar_tabelas_basicas.sql
CREATE TABLE cliente (
    id        BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nome      TEXT        NOT NULL,
    email     TEXT        NOT NULL UNIQUE,
    criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- ...

-- V2__adicionar_indice_pedido_cliente.sql
CREATE INDEX idx_pedido_cliente ON pedido (cliente_id);
```

| Nome do arquivo | Significado |
| --- | --- |
| `V<versão>__<descrição>.sql` | Migração **versionada**, executada uma única vez (dois `_` após a versão) |
| `R__<descrição>.sql` | **Repetível**: reaplicada sempre que o conteúdo muda (views, funções) |
| `U<versão>__...` | *Undo* (recurso de edições pagas) |
| Migrações em Java | `V4__Algo.java` para transformações complexas de dados |

Configuração típica:

```yaml
spring:
  flyway:
    enabled: true
    baseline-on-migrate: false       # true só ao adotar Flyway num banco já existente
  jpa:
    hibernate:
      ddl-auto: validate             # o Hibernate só CONFERE; quem cria é o Flyway
```

### Liquibase (mais declarativo)

O Liquibase descreve mudanças em **changelogs** (YAML, XML, JSON ou SQL) com *changesets* identificados por `id` + `author`:

```yaml
# db/changelog/db.changelog-master.yaml
databaseChangeLog:
  - changeSet:
      id: 1
      author: eduardo
      changes:
        - createTable:
            tableName: cliente
            columns:
              - column: { name: id, type: BIGINT, autoIncrement: true, constraints: { primaryKey: true } }
              - column: { name: nome, type: TEXT, constraints: { nullable: false } }
      rollback:
        - dropTable: { tableName: cliente }
```

Dependência: `org.liquibase:liquibase-core`; o Spring Boot executa o changelog configurado em `spring.liquibase.change-log`.

### Flyway ou Liquibase?

|  | **Flyway** | **Liquibase** |
| --- | --- | --- |
| Estilo | SQL puro, por versão | Changelog declarativo (ou SQL) |
| Curva de aprendizado | **Baixa** | Média |
| Portabilidade entre bancos | Menor (você escreve SQL do banco) | Maior (abstrai o dialeto) |
| Rollback | Pago (edição Teams); na prática, migração "para frente" | Suporta `rollback` por changeset |
| Quando escolher | Projeto com um único banco, time que domina SQL | Multi-banco, necessidade de contextos/labels e rollback |

Para esta trilha, **Flyway** é a escolha prática: SQL puro que você já domina. Conhecer o Liquibase importa porque aparece em muitas empresas.

### Regras de ouro das migrations

1. **Nunca edite uma migration já aplicada** (fora do seu ambiente local). Corrija com uma **nova** migration.
2. Uma migration, **uma mudança coesa**, com nome descritivo.
3. Migrations são **código**: vão para o Git, passam por revisão.
4. **Compatíveis com a versão anterior da aplicação** (veja abaixo), para deploys sem parada.
5. Teste as migrations num banco real (Testcontainers), partindo do zero **e** de uma cópia dos dados de produção quando possível.
6. Em produção, use um usuário com permissão de DDL **só para migrations**; a aplicação usa outro, sem esse poder (tópico 7).
7. Dados sensíveis e carga de dados de teste ficam **fora** do caminho das migrations de produção (use perfis, Fase 4).

### Mudanças destrutivas e deploy sem parada: *expand and contract*

Renomear ou remover uma coluna em um passo quebra a versão antiga da aplicação, que ainda está rodando durante o deploy. O padrão seguro é em fases:

| Fase | Migração / deploy | Estado |
| --- | --- | --- |
| 1. **Expandir** | Adicionar a coluna nova (`nome_completo`), nula | App antiga ignora |
| 2. **Migrar** | Nova versão do app grava nas duas; copiar dados antigos | Ambas funcionam |
| 3. **Trocar** | App passa a ler só a nova | — |
| 4. **Contrair** | Remover a coluna antiga (migration posterior) | Limpeza |

Algumas operações são perigosas em tabelas grandes: adicionar coluna `NOT NULL` com valor padrão calculado, criar índice sem `CONCURRENTLY` (que trava escritas), alterar tipo de coluna (reescreve a tabela). Planeje com cuidado e teste o tempo.

### Migrations e o ciclo de desenvolvimento

- Em dev, ao mudar uma entidade, escreva a migration correspondente e rode com `ddl-auto: validate`: o Hibernate avisa se esqueceu algo.
- Ferramentas (Hibernate/IntelliJ) podem **gerar** um rascunho de DDL; **revise sempre** antes de versionar.
- `spring.flyway.clean-disabled=true` (padrão nas versões recentes): o comando `clean` apaga tudo; nunca habilite em produção.

### Mais exemplos na prática

#### Estrutura e configuração do Flyway

```text
src/main/resources/db/migration/
├── V1__cria_tabela_cliente.sql
├── V2__cria_tabela_produto.sql
├── V3__adiciona_coluna_status_em_pedido.sql
├── V4__cria_indices.sql
└── R__view_faturamento.sql          # repeatable: roda sempre que o conteúdo muda
```

```yaml
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true        # para banco que já existia antes do Flyway
    validate-on-migrate: true
    out-of-order: false
  jpa:
    hibernate.ddl-auto: validate     # o Hibernate só CONFERE; quem cria é o Flyway
```

```xml
<dependency>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-core</artifactId>
</dependency>
<dependency>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-database-postgresql</artifactId>   <!-- confira se é necessária na sua versão -->
</dependency>
```

#### Regra de ouro: migration aplicada nunca é editada

```text
V3__adiciona_coluna.sql   ← já rodou em produção
```

Editar esse arquivo quebra o `checksum` e o Flyway recusa subir:

```text
FlywayException: Validate failed: Migration checksum mismatch for migration version 3
```

A correção é **sempre** uma nova migration:

```sql
-- V5__corrige_tipo_da_coluna.sql
alter table pedido alter column total type numeric(14,2);
```

#### Migration de esquema e de dados

```sql
-- V6__cria_tabela_cupom.sql
create table cupom (
  id        bigint generated always as identity primary key,
  codigo    varchar(30)   not null,
  desconto  numeric(5,2)  not null check (desconto > 0 and desconto <= 100),
  validade  date          not null,
  constraint uk_cupom_codigo unique (codigo)
);

create index idx_cupom_validade on cupom (validade) where validade >= current_date;
```

```sql
-- V7__popula_status_padrao.sql  (migration de DADOS, idempotente quando possível)
update pedido set status = 'PENDENTE' where status is null;
alter table pedido alter column status set not null;

insert into papel (nome)
select 'ADMIN' where not exists (select 1 from papel where nome = 'ADMIN');
```

#### Mudanças sem derrubar a aplicação (expand/contract)

Renomear uma coluna em um só passo quebra a versão da aplicação que ainda está no ar. O padrão em três fases:

```sql
-- V10__expand.sql — adiciona o novo, mantendo o antigo
alter table cliente add column nome_completo varchar(160);
update cliente set nome_completo = nome where nome_completo is null;
```

```java
// a aplicação passa a escrever nos DOIS campos e ler do novo
```

```sql
-- V12__contract.sql — só depois que nenhuma instância usa mais o antigo
alter table cliente drop column nome;
```

A mesma lógica vale para: tornar coluna `not null` (primeiro preencher, depois restringir), trocar tipo e quebrar tabela em duas.

#### Migrations grandes, sem travar a tabela

```sql
-- índice sem bloquear escrita (fora de transação: precisa desabilitar a transação do Flyway)
create index concurrently idx_pedido_criado_em on pedido (criado_em);
```

```text
-- V11__indice_concorrente.sql
-- para o Flyway não abrir transação neste arquivo, use a configuração/convenção
-- da sua versão (ex.: flyway.postgresql.transactional.lock=false ou script separado)
```

```sql
-- adicionar coluna com default em tabela gigante: no PostgreSQL 11+ é barato,
-- mas em bancos antigos reescreve a tabela inteira. Alternativa em passos:
alter table pedido add column origem varchar(20);            -- rápido
update pedido set origem = 'WEB' where origem is null;       -- em lotes, se for enorme
alter table pedido alter column origem set default 'WEB';
alter table pedido alter column origem set not null;
```

#### Comandos e inspeção

```bash
./mvnw flyway:info      -Dflyway.url=jdbc:postgresql://localhost:5432/loja -Dflyway.user=loja
./mvnw flyway:validate  …
./mvnw flyway:repair    …      # conserta o histórico (checksum) sem reexecutar
./mvnw flyway:clean     …      # APAGA TUDO: jamais em produção (desabilite com cleanDisabled)
```

```sql
select installed_rank, version, description, success, execution_time, installed_on
from   flyway_schema_history order by installed_rank;
```

```yaml
spring.flyway.clean-disabled: true     # trave isso em qualquer ambiente real
```

#### Flyway em testes com Testcontainers

```java
@SpringBootTest
@Testcontainers
class PedidoRepositoryIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired PedidoRepository repo;

    @Test void migrationsAplicamENaoQuebram() {
        assertThat(repo.count()).isZero();     // o Flyway rodou no container antes do teste
    }
}
```

Isso valida as migrations **de verdade**, no mesmo banco da produção. A Fase 7 aprofunda os testes.

#### Liquibase: a alternativa

```xml
<dependency>
    <groupId>org.liquibase</groupId>
    <artifactId>liquibase-core</artifactId>
</dependency>
```

```yaml
spring:
  liquibase:
    change-log: classpath:db/changelog/db.changelog-master.yaml
```

```yaml
# db/changelog/db.changelog-master.yaml
databaseChangeLog:
  - include: { file: db/changelog/001-cliente.yaml }
  - include: { file: db/changelog/002-produto.yaml }
```

```yaml
# 001-cliente.yaml
databaseChangeLog:
  - changeSet:
      id: 001-cria-cliente
      author: eduardo
      changes:
        - createTable:
            tableName: cliente
            columns:
              - column: { name: id,    type: bigint, autoIncrement: true,
                          constraints: { primaryKey: true, nullable: false } }
              - column: { name: nome,  type: varchar(120), constraints: { nullable: false } }
              - column: { name: email, type: varchar(180), constraints: { nullable: false, unique: true } }
      rollback:
        - dropTable: { tableName: cliente }
```

| | Flyway | Liquibase |
| --- | --- | --- |
| Formato | SQL puro (e Java) | XML, YAML, JSON, SQL |
| Curva de aprendizado | **Menor** | Maior |
| Rollback declarativo | Limitado (pago) | **Sim** |
| Independência de banco | Menor (SQL específico) | **Maior** (abstrai DDL) |
| Adoção em projetos Spring | Muito alta | Alta |

Para a maioria dos projetos com um único banco, **Flyway com SQL puro** é mais simples e mais transparente.

---

### Erros comuns

- Editar migration já aplicada e ver o erro de *checksum*.
- Usar `ddl-auto=update` em vez de migrations.
- Dados de teste dentro de `V*` de produção.
- Dois desenvolvedores criando `V5` ao mesmo tempo (conflito de versionamento: combine uma convenção, como timestamp).
- Migration longa e bloqueante rodando no start e atrasando o deploy.
- Esquecer que a migration roda **antes** do app subir: se falhar, a aplicação não inicia.
- Mudança destrutiva num único passo.

### Exercícios

1. Crie `V1` (esquema inicial), `V2` (índices) e `V3` (tabela `pagamento`) e suba o app, observando `flyway_schema_history`.
2. Altere o `V1` já aplicado e leia o erro; corrija criando uma nova migration.
3. Faça o *expand and contract* para renomear `nome` em `nome_completo`, em três migrations.
4. Configure `ddl-auto: validate` e provoque uma divergência entidade ↔ esquema para ver o aviso.
5. Escreva uma migration repetível para a view `vw_total_pedido`.
6. Reescreva `V1` em Liquibase (YAML) e compare a experiência.

## 14. Redis para cache

O **Redis** é um armazenamento de dados **em memória**, de estrutura chave-valor, extremamente rápido (microssegundos). Seu uso mais comum em backends Java é como **cache**: guardar resultados caros ou muito lidos para não recalculá-los nem consultar o banco toda vez.

### Por que cache?

O banco é duravél e consistente, mas cada consulta custa tempo e recurso (e conexões do pool, tópico 8). Se milhares de usuários pedem a mesma lista de produtos, consultá-la milhares de vezes é desperdício. O cache a guarda na memória: ler leva micro/milissegundos e alivia o banco.

|  | Banco (PostgreSQL) | Cache (Redis) |
| --- | --- | --- |
| Armazenamento | Disco, duravél | Memória (com persistência opcional) |
| Latência | Milissegundos | Sub-milissegundo |
| Papel | **Fonte da verdade** | Cópia **descartável** e rápida |
| Consultas | SQL rico | Por chave (e estruturas) |

A regra de ouro: **o cache nunca pode ser a única cópia de um dado importante** (a menos que o negócio aceite perdê-lo). Se o Redis for apagado, o sistema deve continuar correto, só mais lento.

### O que o Redis oferece

| Estrutura | Comandos típicos | Usos |
| --- | --- | --- |
| **String** | `SET`, `GET`, `INCR`, `EXPIRE` | Cache de objetos serializados, contadores |
| **Hash** | `HSET`, `HGET` | Objetos com campos |
| **List** | `LPUSH`, `RPOP` | Filas simples |
| **Set** | `SADD`, `SISMEMBER` | Conjuntos únicos, tags |
| **Sorted Set** | `ZADD`, `ZRANGE` | Rankings, leaderboards |
| **Pub/Sub, Streams** | `PUBLISH`, `XADD` | Mensageria leve (Fase 9) |

Uso prático no terminal (com o contêiner do Compose):

```bash
docker compose exec redis redis-cli
> SET produto:7 '{"nome":"Mouse","preco":50}' EX 300    # expira em 300 segundos
OK
> GET produto:7
> TTL produto:7        # tempo restante
> INCR visitas:home    # contador atômico
> KEYS produto:*       # SÓ para estudo: bloqueia o servidor; use SCAN em produção
```

### TTL (tempo de vida): a chave do cache

Todo item de cache deve **expirar** (`EXPIRE`/`EX`). Isso limita o tempo em que um dado pode ficar desatualizado e evita que a memória cresça para sempre. Quando a memória enche, a política de despejo (*eviction*) decide o que remover (`maxmemory-policy`, ex.: `allkeys-lru`, que remove o menos usado recentemente).

### Padrões de cache

| Padrão | Como funciona | Observação |
| --- | --- | --- |
| **Cache-aside** (lazy loading) | App consulta o cache; no *miss*, lê do banco e preenche o cache | **O mais comum**, e o que o Spring Cache implementa |
| **Write-through** | Grava no banco e no cache juntos | Cache sempre atualizado; escrita mais lenta |
| **Write-behind** | Grava no cache e persiste no banco depois | Rápido, mas arriscado (perda de dados) |
| **Refresh-ahead** | Renova antes de expirar | Para dados quentes |

```
Leitura (cache-aside):
  1. busca no Redis           → HIT?  devolve (rápido)
  2. MISS: busca no PostgreSQL
  3. grava no Redis (com TTL) → devolve

Escrita:
  1. atualiza o PostgreSQL
  2. INVALIDA (ou atualiza) a chave no Redis
```

### "Há apenas dois problemas difíceis...": invalidação

O desafio real do cache é **não servir dado velho** sem perder o benefício. Estratégias: TTL curto, invalidar na escrita, ou aceitar consistência eventual. Decida, por dado, **quanto atraso é aceitável**: o catálogo de produtos tolera 5 minutos; o **saldo da conta, não**.

### Problemas clássicos (e defesas)

| Problema | O que é | Defesa |
| --- | --- | --- |
| **Cache stampede** (*thundering herd*) | Item popular expira e centenas de requisições vão ao banco ao mesmo tempo | Lock/*single flight* na recarga, TTL com variação aleatória (*jitter*), `sync = true` no Spring |
| **Cache penetration** | Consultas por chaves que **não existem** sempre passam pelo cache | Cachear também o "não encontrado" (TTL curto) ou usar filtro de Bloom |
| **Cache avalanche** | Muitas chaves expiram juntas | Jitter nos TTLs |
| **Dado desatualizado** | Cache diverge do banco | Invalidar na escrita, TTL, versão na chave |
| **Hot key** | Uma chave concentra o tráfego | Réplicas, cache local adicional |

### Conectando o Redis à aplicação Spring

Dependência `spring-boot-starter-data-redis` (nome a confirmar no Initializr) e a configuração:

```yaml
spring:
  data:
    redis:
      host: ${REDIS_HOST:localhost}
      port: 6379
      password: ${REDIS_PASSWORD:}
      timeout: 2s
```

(Nas versões anteriores ao Boot 3.2, a propriedade era `spring.redis.*`; confira a sua versão.)

```java
@Service
class ContadorService {
    private final StringRedisTemplate redis;
    ContadorService(StringRedisTemplate redis) { this.redis = redis; }

    long registrarVisita(String pagina) {
        return redis.opsForValue().increment("visitas:" + pagina);    // INCR atômico
    }

    void guardarComTtl(String chave, String valor) {
        redis.opsForValue().set(chave, valor, Duration.ofMinutes(5));
    }
}
```

`StringRedisTemplate` trabalha com texto; `RedisTemplate<String, Object>` com serialização configurável. **Prefira serializar em JSON** (legível, interoperável) em vez da serialização Java padrão (opaca, frágil entre versões e **insegura** contra dados não confiáveis).

### Outros usos além do cache

- **Sessões compartilhadas** entre instâncias (Spring Session).
- **Rate limiting** com `INCR` + `EXPIRE`.
- **Locks distribuídos** (cuidado: não são triviais; use bibliotecas consolidadas como o Redisson).
- **Filas/streams leves**, **rankings** com Sorted Sets.

### Segurança e operação

| Cuidado | Detalhe |
| --- | --- |
| **Nunca exponha o Redis à internet** | Rede privada, senha/ACL, TLS |
| Dados sensíveis | Evite cachear dados pessoais sem necessidade; defina TTLs curtos |
| Persistência | RDB/AOF opcionais; **cache não precisa**, mas sessões e contadores podem precisar |
| Alta disponibilidade | Sentinel/Cluster em produção (Fase 11) |
| Memória | Defina `maxmemory` e a política de despejo |

### Mais exemplos na prática

#### Subindo e explorando

```yaml
services:
  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes", "--maxmemory", "256mb",
              "--maxmemory-policy", "allkeys-lru"]
    ports: ["6379:6379"]
```

```bash
docker compose exec redis redis-cli
```

```text
SET produto:7 '{"nome":"Mouse"}' EX 300      # com expiração de 300 s
GET produto:7
TTL produto:7                                 # tempo restante
EXPIRE produto:7 600
DEL produto:7
EXISTS produto:7
INCR visitas:home                             # contador atômico
SCAN 0 MATCH produto:* COUNT 100              # use SCAN, nunca KEYS, em produção
INFO memory
DBSIZE
```

#### Estruturas de dados e para que servem

```text
String   SET sessao:abc "dados" EX 1800              cache simples, contador, lock
Hash     HSET produto:7 nome "Mouse" preco "89.90"   objeto com campos atualizáveis
List     LPUSH fila:emails "msg"  /  BRPOP           fila simples
Set      SADD tags:7 "oferta" "novo"  /  SINTER      conjuntos, deduplicação
ZSet     ZADD ranking 150 "ana"  /  ZREVRANGE        ranking, fila com prioridade
Stream   XADD eventos * tipo pedido id 42            log de eventos (alternativa leve a Kafka)
```

#### `RedisTemplate` no Spring

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-data-redis</artifactId>
</dependency>
```

```yaml
spring:
  data:
    redis:
      host: ${REDIS_HOST:localhost}
      port: 6379
      timeout: 2s
      lettuce:
        pool: { max-active: 16, max-idle: 8, min-idle: 2 }
```

```java
@Configuration
class RedisConfig {

    @Bean
    RedisTemplate<String, Object> redisTemplate(RedisConnectionFactory factory, ObjectMapper mapper) {
        var template = new RedisTemplate<String, Object>();
        template.setConnectionFactory(factory);
        template.setKeySerializer(new StringRedisSerializer());
        template.setHashKeySerializer(new StringRedisSerializer());
        var json = new GenericJackson2JsonRedisSerializer(mapper);     // nome/classe variam por versão
        template.setValueSerializer(json);
        template.setHashValueSerializer(json);
        return template;
    }
}
```

> O serializador padrão é o JDK (binário e ilegível no `redis-cli`). Troque por JSON. No Spring Boot 4 com Jackson 3, confira o nome da classe de serialização na documentação.

```java
@Service
class ProdutoCacheService {

    private final RedisTemplate<String, Object> redis;
    ProdutoCacheService(RedisTemplate<String, Object> redis) { this.redis = redis; }

    void guardar(Produto p) {
        redis.opsForValue().set("produto:" + p.getId(), p, Duration.ofMinutes(10));
    }

    Optional<Produto> buscar(Long id) {
        return Optional.ofNullable((Produto) redis.opsForValue().get("produto:" + id));
    }

    long incrementarVisitas(Long id) {
        return redis.opsForValue().increment("produto:visitas:" + id);
    }

    void ranking(String usuario, double pontos) {
        redis.opsForZSet().incrementScore("ranking:mensal", usuario, pontos);
    }

    Set<Object> top10() {
        return redis.opsForZSet().reverseRange("ranking:mensal", 0, 9);
    }
}
```

#### Padrões de cache

```java
// cache-aside (o mais comum): a aplicação controla
Produto porId(Long id) {
    return cache.buscar(id).orElseGet(() -> {
        Produto p = repo.findById(id).orElseThrow();
        cache.guardar(p);
        return p;
    });
}

// write-through: escreve no banco e no cache juntos
@Transactional
Produto salvar(Produto p) { Produto salvo = repo.save(p); cache.guardar(salvo); return salvo; }

// write-behind/invalidate: escreve no banco e INVALIDA o cache (mais seguro que atualizar)
@Transactional
Produto atualizar(Produto p) { Produto salvo = repo.save(p); cache.remover(p.getId()); return salvo; }
```

#### Chaves, TTL e nomes

```text
app:ambiente:entidade:identificador[:variação]

loja:prod:produto:7
loja:prod:produto:lista:categoria=3:pagina=0
loja:prod:usuario:42:permissoes
```

| Tipo de dado | TTL sugerido |
| --- | --- |
| Catálogo que muda pouco | 1 a 24 horas |
| Resultado de busca | 1 a 5 minutos |
| Sessão | Igual à sessão |
| Preço/estoque | Segundos, ou nada |

**Sempre** defina TTL. Cache sem expiração é um vazamento de memória com dado velho dentro.

#### Os três problemas clássicos

```java
// 1) CACHE PENETRATION: id inexistente consultado em massa vai ao banco toda vez
//    solução: cachear o "não encontrado" por pouco tempo
redis.opsForValue().set("produto:" + id, NULO, Duration.ofSeconds(30));

// 2) CACHE STAMPEDE: a chave expira e 500 requisições vão ao banco juntas
//    solução: lock curto para que só uma recalcule
Boolean meu = redis.opsForValue().setIfAbsent("lock:produto:" + id, "1", Duration.ofSeconds(5));
if (Boolean.TRUE.equals(meu)) { /* recalcula e grava */ } else { /* espera e relê */ }

// 3) AVALANCHE: tudo expira no mesmo instante
//    solução: TTL com variação aleatória
Duration ttl = Duration.ofMinutes(10).plusSeconds(ThreadLocalRandom.current().nextInt(120));
```

#### Lock distribuído simples

```java
boolean tentarExecutar(String recurso, Runnable acao) {
    String chave = "lock:" + recurso;
    String token = UUID.randomUUID().toString();
    Boolean obteve = redis.opsForValue().setIfAbsent(chave, token, Duration.ofSeconds(30));
    if (!Boolean.TRUE.equals(obteve)) return false;
    try { acao.run(); return true; }
    finally {
        // só libera se o lock ainda for MEU (idealmente com script Lua, de forma atômica)
        if (token.equals(redis.opsForValue().get(chave))) redis.delete(chave);
    }
}
```

Para produção, prefira uma implementação madura (por exemplo, a do **Redisson**), que trata renovação e falhas.

#### Rate limit com Redis

```java
boolean permitir(String ip, int limite, Duration janela) {
    String chave = "rl:" + ip + ":" + (Instant.now().getEpochSecond() / janela.toSeconds());
    Long atual = redis.opsForValue().increment(chave);
    if (atual != null && atual == 1L) redis.expire(chave, janela);
    return atual != null && atual <= limite;
}
```

#### Sessão compartilhada entre instâncias

```xml
<dependency>
    <groupId>org.springframework.session</groupId>
    <artifactId>spring-session-data-redis</artifactId>
</dependency>
```

```yaml
spring:
  session:
    store-type: redis
    timeout: 30m
```

Útil em aplicação web com sessão; em API **stateless** com JWT (Fase 6), não é necessário.

---

### Erros comuns

- Cache sem TTL e sem limite de memória.
- Tratar o Redis como fonte da verdade.
- Esquecer de **invalidar** na escrita (usuário altera o dado e continua vendo o antigo).
- Cachear tudo, inclusive o que é barato ou raramente lido.
- `KEYS *` em produção.
- Serialização Java em vez de JSON.
- Chaves sem convenção (`produto:7:detalhe`, com prefixo de aplicação e versão).
- Não tratar a queda do Redis: a aplicação deve **degradar** para o banco, não ficar fora do ar.

### Exercícios

1. Suba o Redis pelo Compose e pratique `SET`/`GET`/`EXPIRE`/`TTL`/`INCR` no `redis-cli`.
2. Implemente "cache-aside" **à mão** com `StringRedisTemplate` para `GET /produtos/{id}` e compare os tempos com e sem cache.
3. Implemente um *rate limiter* simples (máx. 10 req/min por IP) com `INCR` + `EXPIRE`.
4. Simule um *cache stampede*: 200 requisições simultâneas a uma chave expirada, e proteja com *lock*.
5. Derrube o Redis e faça a aplicação continuar funcionando só com o banco.
6. Defina chaves com convenção (`pedidos:v1:produto:{id}`) e explique por que a versão na chave ajuda em mudanças de formato.

## 15. Spring Cache Abstraction

No tópico anterior você fez cache à mão com `RedisTemplate`. Funciona, mas espalha lógica de cache por todo o código de negócio. A **Spring Cache Abstraction** resolve isso: você **anota** os métodos e o Spring cuida de consultar, preencher e invalidar o cache, via **proxy AOP** (Fase 4). O mesmo código funciona com Redis, Caffeine ou outro provedor, trocando só a configuração.

### Habilitando

```java
@SpringBootApplication
@EnableCaching
public class PedidosApplication { ... }
```

Dependência `spring-boot-starter-cache` (e o provedor: Redis, ou Caffeine para cache local em memória da própria JVM). Sem provedor configurado, o Spring usa um mapa simples em memória, apenas para testes.

### As anotações

| Anotação | O que faz |
| --- | --- |
| `@Cacheable` | Antes de executar, consulta o cache; no *hit* **não executa o método**; no *miss* executa e guarda o retorno |
| `@CachePut` | **Sempre** executa e atualiza o cache com o retorno |
| `@CacheEvict` | Remove entradas do cache |
| `@Caching` | Combina várias operações de cache num método |
| `@CacheConfig` | Valores comuns da classe (nome do cache) |

```java
@Service
@CacheConfig(cacheNames = "produtos")
public class ProdutoService {

    private final ProdutoRepository repo;
    public ProdutoService(ProdutoRepository repo) { this.repo = repo; }

    @Cacheable(key = "#id")                          // chave: o argumento id
    public ProdutoResponse buscar(Long id) {
        return repo.findById(id).map(ProdutoResponse::de).orElseThrow(() -> new NaoEncontrado(id));
    }

    @CachePut(key = "#result.id()")                 // atualiza o cache com o novo estado
    @Transactional
    public ProdutoResponse atualizar(Long id, AtualizarProduto dto) { ... }

    @CacheEvict(key = "#id")                        // remove do cache ao excluir
    @Transactional
    public void remover(Long id) { repo.deleteById(id); }

    @CacheEvict(allEntries = true)                  // esvazia o cache inteiro
    public void limparTudo() {}
}
```

Um `buscar(7)` na primeira vez vai ao banco; da segunda em diante, o corpo do método nem executa: o valor vem do cache.

### Chaves e condições (SpEL)

```java
@Cacheable(cacheNames = "pedidos-cliente",
           key = "#clienteId + ':' + #status",           // chave composta
           condition = "#clienteId != null",             // só cacheia se for verdade (avaliada ANTES)
           unless = "#result == null || #result.isEmpty()") // não cacheia se verdade (avaliada DEPOIS)
public List<PedidoResumo> listar(Long clienteId, StatusPedido status) { ... }
```

| Atributo | Quando avalia | Uso |
| --- | --- | --- |
| `key` | Antes | Define a chave (padrão: combina todos os argumentos) |
| `condition` | **Antes** da execução | Decide se usa o cache |
| `unless` | **Depois**, com `#result` | Veta o armazenamento do resultado |
| `sync = true` | — | Apenas uma thread recalcula no *miss* (**mitiga cache stampede**) |

Uma chave **mal desenhada** gera bugs graves: se a chave não incluir um parâmetro que muda o resultado (ex.: o usuário, o idioma), uma pessoa recebe os dados de outra. Inclua na chave tudo que altera a resposta.

### Configurando o Redis como provedor, com TTL

```java
@Configuration
@EnableCaching
class CacheConfig {

    @Bean
    RedisCacheManager cacheManager(RedisConnectionFactory cf) {
        var base = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(Duration.ofMinutes(10))                  // TTL padrão
                .disableCachingNullValues()
                .serializeValuesWith(RedisSerializationContext.SerializationPair
                        .fromSerializer(new GenericJackson2JsonRedisSerializer()))   // JSON, não serialização Java
                .prefixCacheNameWith("pedidos:v1:");                 // prefixo de app e versão

        return RedisCacheManager.builder(cf)
                .cacheDefaults(base)
                .withCacheConfiguration("produtos", base.entryTtl(Duration.ofMinutes(30)))
                .withCacheConfiguration("pedidos-cliente", base.entryTtl(Duration.ofSeconds(60)))
                .build();
    }
}
```

Os nomes das classes de serialização variam com a versão do Spring Data Redis e do Jackson (no Boot 4, com Jackson 3, há serializadores correspondentes): **confira a documentação da sua versão**. Para os valores guardados, prefira **records/DTOs simples** (serializáveis em JSON), nunca entidades JPA com proxies e coleções preguiçosas.

Um atalho em `application.yml`, quando basta o básico:

```yaml
spring:
  cache:
    type: redis
    redis:
      time-to-live: 10m
      key-prefix: "pedidos:v1:"
      use-key-prefix: true
```

### Cache local (Caffeine) versus distribuído (Redis)

|  | **Caffeine** (local) | **Redis** (distribuído) |
| --- | --- | --- |
| Onde fica | Memória da própria JVM | Servidor externo compartilhado |
| Velocidade | **Nanossegundos** | Sub-milissegundo + rede |
| Entre instâncias | Cada uma tem o seu (**pode divergir**) | **Uma visão única** |
| Invalidação | Local; difícil propagar | Central |
| Sobrevive a restart | Não | Sim |
| Uso típico | Dados pequenos, estáveis, tolerantes a atraso | Dados compartilhados, consistência entre instâncias |

Padrão avançado: **cache em dois níveis** (Caffeine na frente do Redis).

### As armadilhas do Spring Cache (leia com atenção)

Como tudo é feito por **proxy**, valem as mesmas regras de `@Transactional` (Fase 4):

1. **Auto-invocação:** chamar um método `@Cacheable` de dentro da **mesma classe** ignora o proxy: sem cache.
2. Só métodos **públicos** de beans do Spring; `private` e `final` não são interceptados.
3. **Invalidação esquecida:** se uma operação altera o dado por outro caminho (outro serviço, SQL manual, outro sistema), o cache fica desatualizado.
4. **Ordem com `@Transactional`:** o cache pode ser atualizado e a transação depois falhar (*rollback*), deixando o cache com um valor que não existe. Para dados críticos, invalide **após o commit** (`@TransactionalEventListener(AFTER_COMMIT)`, Fase 4).
5. **Retornar objeto mutável:** se o cache devolve a **mesma instância** (cache local), quem a altera corrompe o cache para todos. Cache valores imutáveis (records).
6. **`null` e coleções vazias:** decida conscientemente se cacheia o "não encontrado".
7. **Chaves incompletas:** o bug de dados trocados entre usuários.

### Quando NÃO cachear

| Dado | Motivo |
| --- | --- |
| Saldo, estoque crítico, autorização | Precisa de consistência forte |
| Dados únicos por usuário e pouco reutilizados | Taxa de acerto baixa |
| Consultas já baratas | O cache só acrescenta complexidade |
| Resultados que mudam a cada requisição | Nunca dá *hit* |

**Meca antes:** cache sem medição é chute. Observe a **taxa de acerto** (*hit ratio*) pelo Actuator (métricas `cache.gets` com tag `result=hit/miss`, Fase 4): taxa baixa significa cache inútil; alta, cache valioso.

### Boas práticas

- Defina **TTL em todo cache** e um limite de tamanho (Caffeine `maximumSize`).
- Padronize nomes de cache e chaves; **versione** o prefixo ao mudar o formato dos dados.
- Cache de **leituras caras e frequentes** de dados pouco alterados.
- Encapsule a lógica de cache na camada de serviço, e não no controller.
- Trate falha do Redis: a aplicação deve **continuar** consultando o banco (configure um `CacheErrorHandler` que registre e ignore o erro).
- Teste o comportamento: um teste que chama duas vezes e verifica que o repositório foi consultado **uma vez**.

### Mais exemplos na prática

#### Ligando o cache

```java
@Configuration
@EnableCaching
class CacheConfig {

    @Bean
    CacheManager cacheManager(RedisConnectionFactory factory) {
        RedisCacheConfiguration padrao = RedisCacheConfiguration.defaultCacheConfig()
            .entryTtl(Duration.ofMinutes(10))
            .disableCachingNullValues()
            .prefixCacheNameWith("loja:");

        Map<String, RedisCacheConfiguration> porCache = Map.of(
            "produtos",   padrao.entryTtl(Duration.ofHours(1)),
            "categorias", padrao.entryTtl(Duration.ofHours(12)),
            "busca",      padrao.entryTtl(Duration.ofMinutes(2)));

        return RedisCacheManager.builder(factory)
            .cacheDefaults(padrao)
            .withInitialCacheConfigurations(porCache)
            .build();
    }
}
```

```yaml
spring:
  cache:
    type: redis            # ou simple (ConcurrentHashMap) em dev; caffeine para cache local
    redis:
      time-to-live: 10m
      cache-null-values: false
```

#### As quatro anotações

```java
@Service
class ProdutoService {

    @Cacheable(value = "produtos", key = "#id")
    public Produto porId(Long id) {
        return repo.findById(id).orElseThrow(() -> new ProdutoNaoEncontrado(id));
    }

    @Cacheable(value = "busca", key = "#termo + ':' + #pagina", condition = "#termo.length() >= 3",
               unless = "#result.isEmpty()")
    public List<Produto> buscar(String termo, int pagina) { /* … */ }

    @CachePut(value = "produtos", key = "#result.id")       // SEMPRE executa e atualiza o cache
    public Produto salvar(Produto p) { return repo.save(p); }

    @CacheEvict(value = "produtos", key = "#id")            // remove uma entrada
    public void excluir(Long id) { repo.deleteById(id); }

    @CacheEvict(value = {"produtos", "busca"}, allEntries = true)   // limpa tudo
    public void reindexar() { /* … */ }

    @Caching(evict = {
        @CacheEvict(value = "produtos", key = "#p.id"),
        @CacheEvict(value = "busca", allEntries = true)
    })
    public Produto atualizar(Produto p) { return repo.save(p); }
}
```

| Anotação | Executa o método? | Efeito |
| --- | --- | --- |
| `@Cacheable` | Só se não houver no cache | Lê e popula |
| `@CachePut` | **Sempre** | Atualiza a entrada |
| `@CacheEvict` | Sempre | Remove entrada(s) |
| `@Caching` | — | Agrupa várias anotações |

#### Chaves: o detalhe que mais causa bug

```java
// padrão: todos os parâmetros compõem a chave
@Cacheable("produtos")
Produto buscar(Long id, boolean incluirInativos) { }     // chave = SimpleKey[id, incluirInativos]

// explícita (recomendado)
@Cacheable(value = "produtos", key = "#id")
@Cacheable(value = "produtos", key = "#filtro.categoriaId + '-' + #filtro.termo")
@Cacheable(value = "permissoes", key = "#usuario.email")
@Cacheable(value = "relatorio", key = "T(java.time.LocalDate).now().toString()")

// gerador próprio, para chaves complexas
@Bean("chavePorUsuario")
KeyGenerator chavePorUsuario() {
    return (target, method, params) -> method.getName() + ":" +
        SecurityContextHolder.getContext().getAuthentication().getName();
}

@Cacheable(value = "meusPedidos", keyGenerator = "chavePorUsuario")
List<Pedido> meusPedidos() { }
```

> Cache de dado **por usuário** sem o usuário na chave é uma falha de segurança: um cliente recebe os dados de outro.

#### Invalidar na hora certa (transação)

```java
@Service
class PedidoService {

    @Transactional
    @CacheEvict(value = "pedidos", key = "#id")
    public void cancelar(Long id) { /* … */ }
    // ATENÇÃO: o evict acontece ao sair do método. Se a transação der rollback DEPOIS,
    // o cache foi limpo à toa (ruim, porém seguro).
}
```

```java
// o contrário é perigoso: popular o cache antes do commit
@Transactional
@CachePut(value = "pedidos", key = "#result.id")
public Pedido criar(PedidoRequest r) { /* se a transação falhar, o cache fica com dado fantasma */ }
```

Para casos sensíveis, invalide em um listener `AFTER_COMMIT` (Fase 4, tópico 10):

```java
@TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
void aoAtualizar(PedidoAtualizado e) { cacheManager.getCache("pedidos").evict(e.id()); }
```

#### A armadilha da auto-invocação (de novo)

```java
@Service
class RelatorioService {
    public List<Linha> mensal() { return pesado(); }      // NÃO passa pelo proxy: cache ignorado

    @Cacheable("relatorio")
    public List<Linha> pesado() { /* … */ }
}
```

#### Cache local × distribuído

| | Local (Caffeine) | Distribuído (Redis) |
| --- | --- | --- |
| Latência | Nanossegundos | Milissegundo de rede |
| Compartilhado entre instâncias | **Não** | **Sim** |
| Invalidação | Só na instância | Global |
| Bom para | Dado pequeno e imutável | Dado compartilhado, sessão, rate limit |

```java
// cache em dois níveis: local rápido, Redis como fonte comum
@Bean
CacheManager cacheManager(RedisConnectionFactory f) {
    var local = new CaffeineCacheManager("categorias");
    local.setCaffeine(Caffeine.newBuilder().maximumSize(1000).expireAfterWrite(Duration.ofMinutes(5)));
    var remoto = RedisCacheManager.builder(f).build();
    return new CompositeCacheManager(local, remoto);
}
```

#### Medindo: cache que ninguém acerta é só latência a mais

```java
@Bean
CacheMetricsRegistrar metricas() { /* o Boot registra métricas de cache automaticamente */ }
```

```promql
cache_gets_total{cache="produtos",result="hit"}
cache_gets_total{cache="produtos",result="miss"}
# taxa de acerto
sum(rate(cache_gets_total{result="hit"}[5m])) / sum(rate(cache_gets_total[5m]))
```

Se a taxa de acerto é baixa, ou a chave está errada, ou o TTL é curto demais, ou o dado simplesmente não se repete.

#### O que NÃO cachear

```text
✗ Dados que mudam a cada requisição (saldo, estoque em tempo real)
✗ Resultado que depende do usuário, sem o usuário na chave
✗ Consultas já instantâneas (cache custa serialização e rede)
✗ Dados sensíveis sem considerar onde o cache vive e quem o lê
✓ Catálogo, configurações, tabelas de referência, resultado caro e repetido
```

---

### Erros comuns

- Cache sem TTL (dado velho para sempre).
- Chave que não inclui um parâmetro relevante.
- Cachear entidade JPA (proxies e `LazyInitializationException`).
- Auto-invocação e métodos privados.
- Não invalidar na escrita.
- Serialização Java padrão no Redis.
- Não medir a taxa de acerto.
- Assumir que o Redis nunca cai.

### Exercícios

1. Anote `buscar(id)` com `@Cacheable`, prove (por log ou contador) que o 2º acesso não executa o método e meça os tempos.
2. Implemente `@CachePut` na atualização e `@CacheEvict` na exclusão, e demonstre o comportamento correto após cada operação.
3. Configure TTLs diferentes por cache no Redis e confira os `TTL` das chaves no `redis-cli`.
4. Reproduza o bug de **chave incompleta** (dados de um cliente aparecendo para outro) e corrija.
5. Reproduza a **auto-invocação** e corrija movendo o método para outro bean.
6. Use `sync = true` e simule 100 requisições simultâneas a uma chave expirada: o banco deve ser consultado uma vez.
7. Exponha `cache.gets` no Actuator e calcule a taxa de acerto.

## Prática guiada: do primeiro SELECT ao cache distribuído

Doze exercícios **resolvidos**, em dificuldade crescente, todos sobre o mesmo domínio de loja. Cada um traz objetivo, código pronto, como verificar e uma variação. Faça na ordem.

| Nível | O que você pratica | Exercícios | Tempo |
| --- | --- | --- | --- |
| 1 — Primeiros passos | Subir o Postgres, consultar, mapear a primeira entidade | 1.1 a 1.3 | ~2 h |
| 2 — Fundamentos aplicados | Spring Data, relacionamentos, Flyway | 2.1 a 2.3 | ~4 h |
| 3 — Intermediário | N+1, projeções, índices e `EXPLAIN` | 3.1 a 3.3 | ~5 h |
| 4 — Avançado | Transações, concorrência, filtros dinâmicos | 4.1 a 4.2 | ~4 h |
| 5 — Desafio | Cache com Redis, sem solução pronta | 5.1 | ~3 h |

**Ambiente base** (use em todos):

```yaml
# docker-compose.yml
services:
  db:
    image: postgres:17-alpine
    environment: { POSTGRES_DB: loja, POSTGRES_USER: loja, POSTGRES_PASSWORD: loja }
    ports: ["5432:5432"]
  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]
```

```yaml
# application.yml
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/loja
    username: loja
    password: loja
  jpa:
    hibernate.ddl-auto: validate
    open-in-view: false
    properties.hibernate.format_sql: true
logging.level.org.hibernate.SQL: DEBUG
```

---

### Nível 1 — Primeiros passos

#### 1.1 Criar e consultar, no SQL puro

**Objetivo:** ter dados reais antes de falar de ORM.
**Usa:** tópicos 1, 2 e 7.

```bash
docker compose up -d
docker compose exec db psql -U loja -d loja
```

```sql
create table categoria (
  id   bigint generated always as identity primary key,
  nome varchar(80) not null unique
);

create table produto (
  id           bigint generated always as identity primary key,
  sku          varchar(40)   not null unique,
  nome         varchar(160)  not null,
  preco        numeric(12,2) not null check (preco > 0),
  categoria_id bigint        not null references categoria(id),
  ativo        boolean       not null default true,
  criado_em    timestamptz   not null default now()
);

insert into categoria (nome) values ('Canecas'), ('Camisetas'), ('Livros');

insert into produto (sku, nome, preco, categoria_id) values
 ('CAN-01','Caneca branca',   19.90, 1), ('CAN-02','Caneca térmica',  59.90, 1),
 ('CAM-01','Camiseta preta',  49.90, 2), ('CAM-02','Camiseta branca', 44.90, 2),
 ('LIV-01','Java moderno',    89.90, 3), ('LIV-02','SQL na prática',  74.50, 3);
```

```sql
-- consultas de aquecimento
select nome, preco from produto order by preco desc limit 3;

select c.nome as categoria, count(*) as itens, round(avg(p.preco), 2) as preco_medio
from   produto p join categoria c on c.id = p.categoria_id
group  by c.nome
having count(*) > 1
order  by preco_medio desc;
```

**Verifique:** `\dt` lista as duas tabelas, e a segunda consulta devolve três linhas (Livros, Camisetas, Canecas). Rode `\d produto` e confirme que o `check` e a chave estrangeira estão lá — **as regras moram no banco**, não só no Java.

---

#### 1.2 Filtros, nulos e datas

**Objetivo:** treinar o SQL que você vai ler em todo log do Hibernate.
**Usa:** tópicos 1 e 4.

```sql
-- 1) produtos de uma categoria, mais caros que a média geral
select p.nome, p.preco
from   produto p
where  p.preco > (select avg(preco) from produto)
order  by p.preco desc;

-- 2) categorias SEM produto (anti-join) — crie uma categoria vazia antes
insert into categoria (nome) values ('Adesivos');

select c.nome
from   categoria c
left join produto p on p.categoria_id = c.id
where  p.id is null;

-- 3) a armadilha do NOT IN com NULL
update produto set categoria_id = null where false;        -- não muda nada (a coluna é not null)
select c.nome from categoria c
where  not exists (select 1 from produto p where p.categoria_id = c.id);   -- forma segura

-- 4) faixa de preço com CASE e contagem condicional
select
  count(*) filter (where preco < 50)                as ate_50,
  count(*) filter (where preco between 50 and 80)   as de_50_a_80,
  count(*) filter (where preco > 80)                as acima_80
from produto;

-- 5) cadastrados nos últimos 7 dias
select nome, criado_em from produto
where  criado_em >= now() - interval '7 days'
order  by criado_em desc;
```

**Verifique:** a consulta 2 devolve `Adesivos`. A 4 devolve `3 | 2 | 1`. Se não bater, confira se você inseriu os seis produtos do 1.1.

---

#### 1.3 A primeira entidade

**Objetivo:** mapear a tabela existente e ler do Java, sem o Hibernate criar nada.
**Usa:** tópicos 9 e 11.

```java
package br.com.loja.pratica.catalogo;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "categoria")
public class Categoria {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true) private String nome;

    protected Categoria() {}
    public Long getId() { return id; }
    public String getNome() { return nome; }
}

@Entity
@Table(name = "produto")
public class Produto {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true) private String sku;
    @Column(nullable = false) private String nome;
    @Column(nullable = false, precision = 12, scale = 2) private BigDecimal preco;
    @Column(nullable = false) private boolean ativo = true;
    @Column(name = "criado_em", nullable = false, updatable = false) private Instant criadoEm;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)      // LAZY sempre
    @JoinColumn(name = "categoria_id")
    private Categoria categoria;

    protected Produto() {}
    @PrePersist void aoCriar() { if (criadoEm == null) criadoEm = Instant.now(); }

    public Long getId() { return id; }
    public String getNome() { return nome; }
    public BigDecimal getPreco() { return preco; }
    public Categoria getCategoria() { return categoria; }
}
```

```java
public interface ProdutoRepository extends org.springframework.data.jpa.repository.JpaRepository<Produto, Long> {}
```

```java
@Component
class PrimeiraLeitura implements CommandLineRunner {
    private final ProdutoRepository repo;
    PrimeiraLeitura(ProdutoRepository repo) { this.repo = repo; }

    @Override public void run(String... args) {
        System.out.println("total no banco: " + repo.count());
        repo.findAll().forEach(p -> System.out.println(p.getNome() + " = " + p.getPreco()));
    }
}
```

**Verifique:** suba a aplicação. Com `ddl-auto: validate`, se você errar um nome de coluna, ela **não sobe** — e a mensagem diz exatamente qual. Teste isso de propósito: renomeie `preco` para `valor` na entidade e leia o erro.

---

### Nível 2 — Fundamentos aplicados

#### 2.1 Repositório, paginação e consultas derivadas

**Objetivo:** cobrir 90% das consultas do dia a dia sem escrever SQL.
**Usa:** tópico 11.

```java
public interface ProdutoRepository extends JpaRepository<Produto, Long> {

    Optional<Produto> findBySku(String sku);
    List<Produto> findByNomeContainingIgnoreCase(String termo);
    List<Produto> findByPrecoBetweenOrderByPrecoAsc(BigDecimal min, BigDecimal max);
    Page<Produto> findByAtivoTrue(Pageable pageable);
    List<Produto> findTop3ByOrderByPrecoDesc();
    long countByCategoriaId(Long categoriaId);
    boolean existsBySku(String sku);
}
```

```java
@RestController
@RequestMapping("/api/produtos")
class ProdutoController {

    private final ProdutoRepository repo;
    ProdutoController(ProdutoRepository repo) { this.repo = repo; }

    @GetMapping
    Page<ProdutoDto> listar(@RequestParam(required = false) String termo,
                            @PageableDefault(size = 5, sort = "nome") Pageable pageable) {
        Page<Produto> pagina = (termo == null || termo.isBlank())
            ? repo.findByAtivoTrue(pageable)
            : new PageImpl<>(repo.findByNomeContainingIgnoreCase(termo));
        return pagina.map(ProdutoDto::de);
    }

    @GetMapping("/mais-caros")
    List<ProdutoDto> maisCaros() { return repo.findTop3ByOrderByPrecoDesc().stream().map(ProdutoDto::de).toList(); }
}

record ProdutoDto(Long id, String nome, BigDecimal preco) {
    static ProdutoDto de(Produto p) { return new ProdutoDto(p.getId(), p.getNome(), p.getPreco()); }
}
```

```yaml
spring.data.web.pageable.max-page-size: 100     # teto: ninguém pede ?size=999999
```

**Verifique:**

```bash
curl -s "localhost:8080/api/produtos?page=0&size=2&sort=preco,desc" | jq '.content, .totalElements'
curl -s "localhost:8080/api/produtos?termo=caneca" | jq '.content | length'    # 2
curl -s "localhost:8080/api/produtos/mais-caros" | jq '.[].nome'
```

Abra o log e leia o SQL que o Spring Data gerou para `findTop3ByOrderByPrecoDesc`. Confirme que há um `limit ?`.

---

#### 2.2 Relacionamento 1:N com cascata

**Objetivo:** pedido com itens, salvos em uma transação, com o preço congelado.
**Usa:** tópicos 2, 6 e 9.

```sql
create table pedido (
  id         bigint generated always as identity primary key,
  cliente    varchar(120) not null,
  status     varchar(20)  not null default 'PENDENTE',
  criado_em  timestamptz  not null default now()
);

create table item_pedido (
  id             bigint generated always as identity primary key,
  pedido_id      bigint        not null references pedido(id) on delete cascade,
  produto_id     bigint        not null references produto(id),
  quantidade     integer       not null check (quantidade > 0),
  preco_unitario numeric(12,2) not null,
  constraint uk_item unique (pedido_id, produto_id)
);
```

```java
@Entity
@Table(name = "pedido")
public class Pedido {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false) private String cliente;
    @Enumerated(EnumType.STRING) @Column(nullable = false) private StatusPedido status = StatusPedido.PENDENTE;
    @Column(name = "criado_em", nullable = false, updatable = false) private Instant criadoEm;

    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<ItemPedido> itens = new ArrayList<>();

    protected Pedido() {}
    public Pedido(String cliente) { this.cliente = cliente; this.criadoEm = Instant.now(); }

    public void adicionar(Produto produto, int quantidade) {        // mantém os DOIS lados
        ItemPedido item = new ItemPedido(this, produto, quantidade, produto.getPreco());
        itens.add(item);
    }

    public BigDecimal total() {
        return itens.stream().map(ItemPedido::subtotal).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    public List<ItemPedido> getItens() { return List.copyOf(itens); }
    public Long getId() { return id; }
}
```

```java
@Entity
@Table(name = "item_pedido")
public class ItemPedido {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "pedido_id")
    private Pedido pedido;

    @ManyToOne(fetch = FetchType.LAZY, optional = false) @JoinColumn(name = "produto_id")
    private Produto produto;

    private int quantidade;

    @Column(name = "preco_unitario", nullable = false, precision = 12, scale = 2)
    private BigDecimal precoUnitario;                 // congelado: o pedido de ontem não muda hoje

    protected ItemPedido() {}
    ItemPedido(Pedido pedido, Produto produto, int quantidade, BigDecimal preco) {
        this.pedido = pedido; this.produto = produto; this.quantidade = quantidade; this.precoUnitario = preco;
    }

    public BigDecimal subtotal() { return precoUnitario.multiply(BigDecimal.valueOf(quantidade)); }
}
```

```java
@Service
class PedidoService {

    private final PedidoRepository pedidos;
    private final ProdutoRepository produtos;

    @Transactional
    public Long criar(String cliente, Map<String, Integer> skusEQuantidades) {
        Pedido pedido = new Pedido(cliente);
        skusEQuantidades.forEach((sku, qtd) -> {
            Produto p = produtos.findBySku(sku).orElseThrow(() -> new IllegalArgumentException("SKU " + sku));
            pedido.adicionar(p, qtd);
        });
        return pedidos.save(pedido).getId();          // cascade ALL salva os itens junto
    }
}
```

**Verifique:**

```bash
curl -s -X POST localhost:8080/api/pedidos -H 'Content-Type: application/json' \
     -d '{"cliente":"Ana","itens":{"CAN-01":2,"LIV-01":1}}' | jq
```

```sql
select p.id, p.cliente, count(i.id) as itens, sum(i.quantidade * i.preco_unitario) as total
from pedido p join item_pedido i on i.pedido_id = p.id group by p.id, p.cliente;
```

**O exercício de verdade:** mude o preço de `CAN-01` para `99.90` e confirme que o total do pedido antigo **não mudou**. É isso que `preco_unitario` protege.

---

#### 2.3 Colocando o esquema sob controle de versão

**Objetivo:** parar de rodar DDL na mão.
**Usa:** tópico 13.

```xml
<dependency>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-core</artifactId>
</dependency>
<dependency>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-database-postgresql</artifactId>
</dependency>
```

```text
src/main/resources/db/migration/
├── V1__esquema_inicial.sql      (categoria, produto)
├── V2__pedidos.sql              (pedido, item_pedido)
└── V3__indices.sql
```

```sql
-- V3__indices.sql
create index idx_produto_categoria on produto (categoria_id);
create index idx_produto_nome_lower on produto (lower(nome));
create index idx_pedido_criado_em on pedido (criado_em desc);
create index idx_item_pedido on item_pedido (pedido_id);
```

```yaml
spring:
  flyway:
    enabled: true
    baseline-on-migrate: true      # o banco do 1.1 já tem tabelas
    clean-disabled: true
  jpa.hibernate.ddl-auto: validate
```

**Verifique:**

```sql
select version, description, success, installed_on from flyway_schema_history order by installed_rank;
```

**Agora o exercício central.** Edite `V3__indices.sql` (acrescente um espaço) e suba de novo:

```text
FlywayException: Validate failed: Migration checksum mismatch for migration version 3
```

Desfaça a edição e crie `V4__indice_sku.sql` com o índice novo. **Migration aplicada nunca se edita** — essa regra, aprendida assim, não se esquece.

---

### Nível 3 — Intermediário

#### 3.1 Caçando o N+1

**Objetivo:** ver o problema, medir, corrigir e provar a correção.
**Usa:** tópico 10.

```java
// passo 1: reproduza
@GetMapping("/api/produtos/com-categoria")
List<Map<String, String>> comCategoria() {
    return repo.findAll().stream()                                   // 1 consulta
        .map(p -> Map.of("produto", p.getNome(),
                         "categoria", p.getCategoria().getNome()))   // + N consultas
        .toList();
}
```

```yaml
spring.jpa.properties.hibernate.generate_statistics: true
logging.level.org.hibernate.stat: DEBUG
```

```text
Session Metrics { 7 JDBC statements }      ← 1 + 6 produtos
select p1_0.id, ... from produto p1_0
select c1_0.id, c1_0.nome from categoria c1_0 where c1_0.id=?
select c1_0.id, c1_0.nome from categoria c1_0 where c1_0.id=?
...
```

```java
// passo 2: três correções, do mais simples ao mais eficiente
public interface ProdutoRepository extends JpaRepository<Produto, Long> {

    @Query("select p from Produto p join fetch p.categoria")
    List<Produto> todosComCategoria();                                  // 1 consulta

    @EntityGraph(attributePaths = "categoria")
    List<Produto> findByAtivoTrue();                                    // 1 consulta, declarativo

    @Query("select new br.com.loja.pratica.catalogo.ProdutoCategoriaDto(p.nome, c.nome) "
         + "from Produto p join p.categoria c")
    List<ProdutoCategoriaDto> resumo();                                 // 1 consulta, sem entidade
}

public record ProdutoCategoriaDto(String produto, String categoria) {}
```

```yaml
# passo 3: rede de segurança para o resto do projeto
spring.jpa.properties.hibernate.default_batch_fetch_size: 32
```

**Verifique:** com qualquer das três correções, o contador cai de 7 para **1**:

```text
Session Metrics { 1 JDBC statements }
```

**Vá além:** tente `join fetch` em **duas** coleções ao mesmo tempo (`itens` e `cupons` de um pedido) e observe o produto cartesiano. Depois resolva com uma consulta por coleção.

---

#### 3.2 Projeções: traga só o que precisa

**Objetivo:** comparar o custo de carregar entidade inteira e de projetar.
**Usa:** tópicos 11 e 12.

```java
// 1) interface fechada
public interface ProdutoResumo {
    Long getId();
    String getNome();
    BigDecimal getPreco();
}

// 2) record com construtor no JPQL
public record ProdutoComCategoria(Long id, String nome, BigDecimal preco, String categoria) {}

// 3) dinâmica: o mesmo método serve a vários formatos
public interface ProdutoRepository extends JpaRepository<Produto, Long> {

    List<ProdutoResumo> findByAtivoTrue();

    @Query("""
           select new br.com.loja.pratica.catalogo.ProdutoComCategoria(p.id, p.nome, p.preco, c.nome)
           from Produto p join p.categoria c
           where p.preco <= :teto
           order by p.preco
           """)
    List<ProdutoComCategoria> ate(@Param("teto") BigDecimal teto);

    <T> List<T> findByCategoriaId(Long categoriaId, Class<T> tipo);
}
```

```java
List<ProdutoResumo> leves = repo.findByCategoriaId(1L, ProdutoResumo.class);
List<Produto>      cheios = repo.findByCategoriaId(1L, Produto.class);
```

**Verifique no log** o SQL de cada um:

```sql
-- projeção: só três colunas
select p1_0.id, p1_0.nome, p1_0.preco from produto p1_0 where p1_0.categoria_id=?

-- entidade: todas as colunas, e o objeto fica gerenciado (dirty checking, memória)
select p1_0.id, p1_0.ativo, p1_0.categoria_id, p1_0.criado_em, p1_0.nome, p1_0.preco, p1_0.sku from produto p1_0 where p1_0.categoria_id=?
```

**Vá além:** acrescente uma coluna `descricao text` grande ao produto e repita. A diferença de tráfego fica evidente.

---

#### 3.3 Índice, `EXPLAIN` e a prova do ganho

**Objetivo:** medir antes e depois, em vez de "achar" que ficou mais rápido.
**Usa:** tópico 5.

```sql
-- 1) volume suficiente para o planejador levar a sério
insert into produto (sku, nome, preco, categoria_id)
select 'GEN-' || g, 'Produto ' || g, (random() * 500 + 10)::numeric(12,2), 1 + (g % 3)
from generate_series(1, 200000) g;

analyze produto;
```

```sql
-- 2) ANTES
explain (analyze, buffers)
select * from produto where lower(nome) = 'produto 150000';
```

```text
Seq Scan on produto  (cost=0.00..5281.00 rows=1000 width=72) (actual time=28.1..52.4 rows=1 loops=1)
  Filter: (lower((nome)::text) = 'produto 150000'::text)
  Rows Removed by Filter: 200005
Execution Time: 52.6 ms
```

```sql
-- 3) o índice certo para ESTA consulta (expressão, porque há função na coluna)
create index idx_produto_nome_lower on produto (lower(nome));
analyze produto;

explain (analyze, buffers)
select * from produto where lower(nome) = 'produto 150000';
```

```text
Index Scan using idx_produto_nome_lower on produto  (actual time=0.05..0.06 rows=1 loops=1)
  Index Cond: (lower((nome)::text) = 'produto 150000'::text)
Execution Time: 0.09 ms
```

```sql
-- 4) índice composto: filtro + ordenação na mesma consulta
create index idx_produto_cat_preco on produto (categoria_id, preco desc);

explain analyze
select * from produto where categoria_id = 2 order by preco desc limit 20;
```

```sql
-- 5) paginação: OFFSET grande versus keyset
explain analyze select * from produto order by id limit 20 offset 150000;   -- lê 150.020 linhas
explain analyze select * from produto where id > 150000 order by id limit 20;  -- lê 20
```

**Verifique:** anote os `Execution Time` dos cinco passos. O 3 deve ser centenas de vezes mais rápido que o 2, e o keyset do 5 praticamente constante.

**Vá além:** veja o preço do índice. Meça `insert` de 10.000 linhas antes e depois de criar cinco índices na tabela.

---

### Nível 4 — Avançado

#### 4.1 Concorrência: a venda que some

**Objetivo:** reproduzir uma condição de corrida real e corrigir de três formas.
**Usa:** tópico 6.

```sql
alter table produto add column estoque integer not null default 100;
alter table produto add column versao integer not null default 0;
```

```java
// VERSÃO INGÊNUA (quebra)
@Transactional
public void baixarIngenuo(Long id, int qtd) {
    Produto p = repo.findById(id).orElseThrow();
    p.setEstoque(p.getEstoque() - qtd);          // lê 100, lê 100, grava 99, grava 99
}
```

```java
@SpringBootTest
class ConcorrenciaTest {

    @Autowired EstoqueService service;
    @Autowired ProdutoRepository repo;

    @Test void cemThreadsBaixandoUmaUnidade() throws Exception {
        Long id = repo.findBySku("CAN-01").orElseThrow().getId();
        repo.definirEstoque(id, 100);

        var pool = Executors.newFixedThreadPool(20);
        var latch = new CountDownLatch(100);
        for (int i = 0; i < 100; i++) {
            pool.submit(() -> { try { service.baixar(id, 1); } catch (Exception ignored) {} finally { latch.countDown(); } });
        }
        latch.await(30, TimeUnit.SECONDS);
        pool.shutdown();

        assertThat(repo.findById(id).orElseThrow().getEstoque()).isZero();   // falha na versão ingênua
    }
}
```

```java
// CORREÇÃO 1 — UPDATE atômico (mais simples e mais rápida)
public interface ProdutoRepository extends JpaRepository<Produto, Long> {
    @Modifying(clearAutomatically = true)
    @Query("update Produto p set p.estoque = p.estoque - :qtd where p.id = :id and p.estoque >= :qtd")
    int baixarEstoque(@Param("id") Long id, @Param("qtd") int qtd);
}

@Transactional
public void baixar(Long id, int qtd) {
    if (repo.baixarEstoque(id, qtd) == 0) throw new EstoqueInsuficiente(id);
}
```

```java
// CORREÇÃO 2 — bloqueio pessimista (quando a regra não cabe em um UPDATE)
@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select p from Produto p where p.id = :id")
Optional<Produto> bloquear(@Param("id") Long id);
```

```java
// CORREÇÃO 3 — bloqueio otimista (conflito raro)
@Entity class Produto { @Version private Integer versao; }

@Retryable(retryFor = OptimisticLockingFailureException.class, maxAttempts = 5,
           backoff = @Backoff(delay = 50))
@Transactional
public void baixarOtimista(Long id, int qtd) { /* findById + setEstoque */ }
```

**Verifique:** o teste passa com qualquer das três correções e falha com a ingênua. Com a correção 3, ligue o log do SQL e veja o `and versao=?` no `update`, mais as tentativas repetidas.

---

#### 4.2 Busca com filtros opcionais

**Objetivo:** um endpoint de busca com seis filtros, sem `if` concatenando SQL.
**Usa:** tópicos 11 e 12.

```java
public record FiltroProduto(String termo, Long categoriaId, BigDecimal precoMin,
                            BigDecimal precoMax, Boolean ativo, Integer estoqueMinimo) {}
```

```java
public final class ProdutoSpecs {

    private ProdutoSpecs() {}

    public static Specification<Produto> nomeOuSkuContem(String termo) {
        return (root, q, cb) -> (termo == null || termo.isBlank()) ? null : cb.or(
            cb.like(cb.lower(root.get("nome")), "%" + termo.toLowerCase() + "%"),
            cb.like(cb.lower(root.get("sku")),  "%" + termo.toLowerCase() + "%"));
    }

    public static Specification<Produto> daCategoria(Long id) {
        return (root, q, cb) -> id == null ? null : cb.equal(root.get("categoria").get("id"), id);
    }

    public static Specification<Produto> precoEntre(BigDecimal min, BigDecimal max) {
        return (root, q, cb) -> {
            if (min == null && max == null) return null;
            if (min == null) return cb.lessThanOrEqualTo(root.get("preco"), max);
            if (max == null) return cb.greaterThanOrEqualTo(root.get("preco"), min);
            return cb.between(root.get("preco"), min, max);
        };
    }

    public static Specification<Produto> ativo(Boolean ativo) {
        return (root, q, cb) -> ativo == null ? null : cb.equal(root.get("ativo"), ativo);
    }

    public static Specification<Produto> estoqueAcimaDe(Integer minimo) {
        return (root, q, cb) -> minimo == null ? null : cb.ge(root.get("estoque"), minimo);
    }
}
```

```java
public interface ProdutoRepository extends JpaRepository<Produto, Long>,
                                           JpaSpecificationExecutor<Produto> {}
```

```java
@GetMapping("/api/produtos/busca")
Page<ProdutoDto> buscar(FiltroProduto f, @PageableDefault(size = 20) Pageable pageable) {
    Specification<Produto> spec = ProdutoSpecs.nomeOuSkuContem(f.termo())
        .and(ProdutoSpecs.daCategoria(f.categoriaId()))
        .and(ProdutoSpecs.precoEntre(f.precoMin(), f.precoMax()))
        .and(ProdutoSpecs.ativo(f.ativo()))
        .and(ProdutoSpecs.estoqueAcimaDe(f.estoqueMinimo()));
    return repo.findAll(spec, pageable).map(ProdutoDto::de);
}
```

**Verifique** que cada combinação gera um `where` diferente, e que nenhum filtro ausente aparece na consulta:

```bash
curl -s "localhost:8080/api/produtos/busca?termo=caneca" | jq .totalElements
curl -s "localhost:8080/api/produtos/busca?categoriaId=1&precoMin=20&precoMax=80" | jq .totalElements
curl -s "localhost:8080/api/produtos/busca?ativo=true&estoqueMinimo=50&sort=preco,desc" | jq '.content[0]'
curl -s "localhost:8080/api/produtos/busca" | jq .totalElements          # sem filtro: tudo
```

---

### Nível 5 — Desafio

#### 5.1 Cache que você consegue justificar

**Objetivo:** juntar persistência, cache e medição. Sem solução pronta: só critérios.
**Usa:** tópicos 14 e 15.

**O que construir:**

1. `@Cacheable` no catálogo por categoria (TTL 10 minutos) e nos detalhes do produto (TTL 1 hora), usando Redis.
2. Invalidação correta: alterar ou excluir um produto derruba a entrada dele **e** a listagem da categoria.
3. TTL com variação aleatória de até 2 minutos, para evitar avalanche.
4. Um contador no Redis de visualizações por produto, incrementado a cada `GET`, e um endpoint com o *ranking* dos dez mais vistos (`ZSet`).
5. Métricas de acerto e erro do cache expostas no Actuator.

**Critérios de aceite:**

```text
[ ] O segundo GET do mesmo produto NÃO gera SQL no log
[ ] PUT no produto invalida a entrada: o próximo GET volta a gerar SQL
[ ] redis-cli KEYS 'loja:*' mostra as chaves com prefixo e TTL (TTL != -1)
[ ] Dois produtos cacheados no mesmo segundo têm TTLs diferentes (jitter)
[ ] GET /actuator/metrics/cache.gets mostra hit e miss separados
[ ] A taxa de acerto passa de 80% depois de 20 requisições repetidas
[ ] Derrubar o Redis (docker compose stop redis) NÃO derruba a API: ela volta a consultar o banco
```

O último critério é o mais difícil e o mais importante: **cache é otimização, não dependência**. Procure por `RedisCacheManager` com tratamento de erro (`CacheErrorHandler`).

**Ponto de partida:**

```java
@Bean
CacheErrorHandler cacheErrorHandler() {
    return new SimpleCacheErrorHandler() {
        @Override public void handleCacheGetError(RuntimeException ex, Cache cache, Object key) {
            LoggerFactory.getLogger("CACHE").warn("cache indisponível ({}); seguindo para o banco", ex.toString());
        }
    };
}
```

Quando os sete critérios passarem, você fechou a Fase 5 na prática.

---

## Projeto integrador: sistema de pedidos

Construa um **sistema de pedidos** com clientes, produtos, pagamentos e histórico de transações, usando PostgreSQL de verdade. Ele troca os repositórios em memória da Fase 4 por persistência real, com esquema versionado, consultas eficientes e cache. A meta é que **cada tópico da fase tenha um lugar com motivo concreto**.

### Domínio e modelo de dados

| Tabela | Colunas principais | Observações |
| --- | --- | --- |
| `cliente` | id, nome, email (UNIQUE), documento (UNIQUE), criado\_em | Soft delete opcional |
| `endereco` | id, cliente\_id (FK), cep, logradouro, cidade, uf, principal | 1:N com cliente |
| `categoria` | id, nome, pai\_id (FK, autorrelacionamento) | Hierarquia |
| `produto` | id, nome, categoria\_id, preco, estoque (CHECK >= 0), versao | `@Version` |
| `pedido` | id, cliente\_id, status, total, criado\_em, atualizado\_em | Status com CHECK |
| `item_pedido` | id, pedido\_id, produto\_id, quantidade, preco\_unit | `UNIQUE (pedido_id, produto_id)`; preço congelado |
| `pagamento` | id, pedido\_id, metodo, valor, status, codigo\_externo, criado\_em | Um pedido pode ter tentativas |
| `transacao` | id, tipo, referencia\_id, valor, descricao, criado\_em | **Histórico imutável** (apenas INSERT) |

Fluxo de status do pedido: `NOVO → AGUARDANDO_PAGAMENTO → PAGO → ENVIADO → ENTREGUE`, com `CANCELADO` possível antes do envio. Transições inválidas (ex.: `ENTREGUE → NOVO`) são rejeitadas pela regra de negócio.

### Requisitos funcionais

1. CRUD de clientes, endereços, categorias e produtos, com paginação e filtros.
2. **Criar pedido** com vários itens: valida estoque, congela o preço, calcula o total e baixa o estoque **atomicamente**.
3. **Pagar pedido:** registra o pagamento (simulado), muda o status e grava a transação no histórico.
4. **Cancelar pedido:** devolve o estoque, registra o estorno e a transação.
5. Consultar o **histórico de transações** de um cliente por período, com paginação.
6. Relatórios: faturamento por dia, top produtos, clientes que mais compraram, último pedido de cada cliente.

### Requisitos técnicos (mapeados aos tópicos)

| Tópico | O que implementar |
| --- | --- |
| 1 SQL avançado | Relatórios em SQL (CTE, window functions, `GROUP BY/HAVING`) rodando no `psql` e depois via `JdbcClient` |
| 2 Modelagem | DER do sistema, PKs, FKs, `CHECK`s, `UNIQUE`s, `ON DELETE` justificados num documento (ADR) |
| 3 Normalização | Modelo em 3FN; lista das **desnormalizações conscientes** (`preco_unit`, `total`) e quem as mantém |
| 4 Joins/Subqueries | Consulta "clientes sem pedidos" (`NOT EXISTS`), "top 3 pedidos por cliente" (`LATERAL`) |
| 5 Índices | Índices nas FKs e em `(cliente_id, criado_em DESC)`; `EXPLAIN ANALYZE` antes/depois com **1 milhão de pedidos** gerados |
| 6 Transações | Criação de pedido atomica; baixa de estoque com `UPDATE ... WHERE estoque >= ?`; teste de concorrência (100 compras do último item: só 1 vence) |
| 7 PostgreSQL | Docker Compose, usuário da aplicação sem superpoderes, `JSONB` para `atributos` do produto, uma *materialized view* de vendas |
| 8 JDBC | Pool HikariCP dimensionado e justificado; importação em lote de produtos via `JdbcClient`/`batch` |
| 9 JPA | Entidades com `LAZY`, `@Version`, `@Enumerated(STRING)`, `@Embeddable` de endereço, agregado `Pedido → ItemPedido` |
| 10 Hibernate | `open-in-view: false`; log do SQL; **N+1 reproduzido e corrigido** (relatório antes/depois com contagem de consultas) |
| 11 Spring Data | Repositórios, consultas derivadas e `@Query`, projeções em records, paginação (`Slice` onde couber), serviços com `@Transactional` |
| 12 JPQL/Criteria | `JOIN FETCH` e `@EntityGraph` no detalhe do pedido; **busca com filtros opcionais** via `Specification` |
| 13 Migrations | Todo o esquema em Flyway (`V1...Vn`), `ddl-auto: validate`; uma migração *expand and contract* documentada |
| 14 Redis | Redis no Compose; contador de visitas e *rate limit* simples por IP |
| 15 Spring Cache | `@Cacheable` no catálogo de produtos/categorias com TTL; `@CacheEvict` na atualização; métrica de *hit ratio* |

### Arquitetura sugerida

```
pedidos/
 ├─ docker-compose.yml          ← Postgres + Redis
 ├─ src/main/resources/
 │    ├─ application.yml (+ -dev, -prod)
 │    └─ db/migration/  V1__esquema_inicial.sql ... Vn__...
 └─ src/main/java/br/com/exemplo/pedidos/
      ├─ cliente/      Cliente, ClienteRepository, ClienteService, ClienteController, dto/
      ├─ produto/      (cache aqui)
      ├─ pedido/       Pedido, ItemPedido, PedidoService (@Transactional), eventos, Specs
      ├─ pagamento/    Pagamento, PagamentoService
      ├─ transacao/    Transacao (histórico, só INSERT)
      ├─ relatorio/    consultas em SQL (JdbcClient) e projeções
      └─ config/       CacheConfig, JpaConfig
```

### Roteiro (7 etapas)

1. **Banco primeiro:** modele, escreva o SQL no `psql`, popule com `generate_series` e faça os relatórios só em SQL.
2. **Migrations:** transforme o esquema em `V1..Vn` com Flyway e suba o app com `validate`.
3. **Persistência básica:** entidades, repositórios e CRUD (`cliente`, `produto`), DTOs em records.
4. **Núcleo transacional:** criar/pagar/cancelar pedido, baixa de estoque atômica, histórico de transações, eventos `AFTER_COMMIT` (Fase 4).
5. **Consultas e desempenho:** `JOIN FETCH`, projeções, `Specification`, índices e `EXPLAIN`; corrija o N+1.
6. **Cache:** Redis + `@Cacheable` no catálogo, TTL, invalidação e métrica de acerto.
7. **Fechamento:** testes com Testcontainers (Fase 7 em paralelo), README e ADRs.

### Critérios de aceitação

- Subir do zero com `docker compose up` e `./mvnw spring-boot:run` cria o esquema sozinho (Flyway) e a aplicação funciona.
- **Nenhuma venda além do estoque**, mesmo com 100 requisições concorrentes ao último item (teste automatizado).
- Falha no meio da criação do pedido **não deixa rastro**: estoque, pedido e histórico voltam ao estado anterior.
- Listagem de 20 pedidos executa **um número fixo de consultas** (não cresce com o tamanho da página).
- Consultas dos relatórios usam índice (provado por `EXPLAIN ANALYZE`) e respondem em milissegundos com 1 milhão de pedidos.
- A aplicação **não usa** o superusuário do banco e nenhum segredo está no repositório.
- Catálogo cacheado: o 2º acesso não toca o banco; atualizar um produto invalida a entrada; a queda do Redis **não derruba** a API.
- O histórico de transações é **imutável** (sem UPDATE/DELETE pela aplicação) e auditável.
- README com como rodar, variáveis de ambiente, diagrama do modelo e decisões (ADRs).

### Desafios extras

- **Idempotência** no `POST /pedidos` e no pagamento, com a chave `Idempotency-Key` guardada com `UNIQUE`.
- **Outbox pattern:** gravar o evento na mesma transação do pedido, numa tabela `outbox`, e publicar depois (prepara a Fase 9).
- **Soft delete** com `UNIQUE` parcial e filtro automático (`@SQLRestriction`; confira o nome na sua versão do Hibernate).
- **Particionamento** da tabela `transacao` por mês.
- **Paginação por cursor** (keyset) no histórico de transações.
- **Cache em dois níveis** (Caffeine + Redis).
- **Multi-tenant** simples por coluna `empresa_id`.

### Como saber que terminou

Sem olhar o código, explique o caminho completo de um `POST /api/pedidos`: validação → serviço transacional → baixa de estoque atômica → `INSERT`s gerados pelo Hibernate (e **quando** são enviados) → commit → evento pós-commit → invalidação do cache. E mostre, com `EXPLAIN` e o log de SQL, por que a listagem de pedidos é rápida. Se consegue, a camada de dados deixou de ser mágica.

## Checklist de domínio

Marque apenas o que você consegue **explicar e demonstrar de memória**, sem consultar.

### SQL e modelagem

- [ ] Escrevo `GROUP BY`/`HAVING`, CTEs e window functions (`ROW_NUMBER`, `RANK`, `LAG`, soma acumulada).
- [ ] Conheço a ordem lógica de execução de uma consulta e o comportamento de `NULL`.
- [ ] Modelo 1:N, N:N (tabela associativa) e 1:1 com PKs, FKs e constraints.
- [ ] Escolho tipos corretos (dinheiro em `NUMERIC`, instantes em `TIMESTAMPTZ`).
- [ ] Normalizo até a 3FN e sei justificar uma desnormalização.
- [ ] Diferencio `INNER`, `LEFT`, `FULL`, `CROSS` e self join, e evito a explosão de linhas.
- [ ] Escolho entre `IN`, `EXISTS` e `JOIN`, e sei por que `NOT IN` com `NULL` falha.

### Índices e transações

- [ ] Leio um `EXPLAIN ANALYZE` e identifico `Seq Scan`, `Index Scan` e o gargalo.
- [ ] Crio índices compostos com a ordem certa e sei quando o índice é ignorado.
- [ ] Lembro que FKs não ganham índice automaticamente.
- [ ] Explico ACID e os níveis de isolamento, incluindo o padrão do PostgreSQL.
- [ ] Resolvo *lost update* com `UPDATE` atômico, lock pessimista e lock otimista.
- [ ] Evito e diagnostico deadlocks.

### PostgreSQL e JDBC

- [ ] Subo o Postgres no Docker e uso o `psql`.
- [ ] Uso `JSONB`, views e *materialized views* com critério.
- [ ] Aplico o menor privilégio: a aplicação não usa o superusuário.
- [ ] Escrevo JDBC com `PreparedStatement` e explico a SQL Injection.
- [ ] Dimensiono o pool (HikariCP) e diagnostico esgotamento de conexões.

### JPA, Hibernate e Spring Data

- [ ] Mapeio entidades e relacionamentos com `LAZY`, sem `EAGER` desnecessário.
- [ ] Mantenho os dois lados de um relacionamento bidirecional sincronizados.
- [ ] Explico o persistence context, o dirty checking e os estados da entidade.
- [ ] Reproduzo e corrijo `N+1` e `LazyInitializationException`.
- [ ] Explico por que desligar o *Open Session In View*.
- [ ] Uso repositórios, consultas derivadas, `@Query`, projeções e paginação.
- [ ] Aplico `@Transactional` no serviço, com as regras de rollback e a armadilha da auto-invocação.
- [ ] Escrevo JPQL, uso `JOIN FETCH` e compõe filtros dinâmicos com `Specification`.
- [ ] Sei quando recorrer ao SQL nativo.

### Migrations, Redis e cache

- [ ] Versiono todo o esquema com Flyway (ou Liquibase) e uso `ddl-auto: validate`.
- [ ] Nunca edito uma migration já aplicada e conheço o padrão *expand and contract*.
- [ ] Uso o Redis e seus comandos básicos, com TTL.
- [ ] Explico cache-aside e os problemas de *stampede*, penetração e invalidação.
- [ ] Aplico `@Cacheable`, `@CachePut` e `@CacheEvict` com chaves completas.
- [ ] Meço a taxa de acerto do cache e sei quando **não** cachear.

### Projeto integrador

- [ ] Sistema de pedidos rodando com Postgres, Redis e esquema versionado.
- [ ] Venda concorrente do último item: apenas uma tem sucesso (teste automatizado).
- [ ] N+1 corrigido, com contagem de consultas antes e depois.
- [ ] Consultas pesadas com índice comprovado por `EXPLAIN`.
- [ ] Histórico de transações imutável e auditável.
- [ ] README com como rodar, variáveis de ambiente, modelo e decisões.

### Teste final: você consegue responder?

1. Por que `WHERE` não enxerga o alias definido no `SELECT`?
2. O que muda entre `RANK()` e `ROW_NUMBER()`?
3. Por que uma FK sem índice deixa joins e exclusões lentos?
4. Qual o nível de isolamento padrão do PostgreSQL e que fenômeno ele ainda permite?
5. Por que `UPDATE produto SET estoque = estoque - 1 WHERE ... AND estoque >= 1` resolve a corrida?
6. O que é o *dirty checking* e por que modificar uma entidade "só para exibir" pode gravar no banco?
7. Como surge o N+1 e quais as três formas de eliminá-lo?
8. Por que uma exceção *checked* não faz `@Transactional` dar rollback por padrão?
9. Por que nunca editar uma migration já aplicada?
10. Por que o Redis não pode ser a fonte da verdade, e o que acontece se ele cair?

### Próximo passo

Com os dados persistidos e protegidos pelas transações, a **Fase 6 — Segurança de aplicações** protege o acesso a eles: autenticação e autorização com Spring Security, JWT, OAuth 2.0, hash de senhas com BCrypt, RBAC e as vulnerabilidades do OWASP, aplicados à mesma API.
