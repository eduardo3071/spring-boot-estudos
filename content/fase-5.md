# Fase 5 — Banco de dados e persistência

Dec 15, 2026 · @Eduardo Oliveira Rodrigues Cardoso

Esta fase troca os repositórios em memória por um banco de verdade: você aprende SQL e modelagem, depois como o Java conversa com o PostgreSQL (JDBC, JPA, Hibernate, Spring Data), versiona o esquema e acelera leituras com cache. São 20 aulas com teoria, código comentado linha a linha, armadilhas reais e um quiz ao fim de cada uma, mais uma prática guiada e um sistema de pedidos como projeto.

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

| # | Aula | Pergunta que responde | Tempo |
| --- | --- | --- | --- |
| 1 | Modelagem relacional | Quais tabelas, com quais chaves e restrições? | 3 dias |
| 2 | Normalização | Onde está a redundância que vai me machucar? | 2 dias |
| 3 | SQL do dia a dia | Como agrego, classifico e acumulo? | 4 dias |
| 4 | Joins e subconsultas | Como junto tabelas sem perder linhas? | 3 dias |
| 5 | Índices e leitura de planos | Por que esta consulta está lenta? | 4 dias |
| 6 | Transações e ACID | O que o banco garante, e o que eu preciso pedir? | 3 dias |
| 7 | Concorrência | Dois clientes, uma unidade em estoque. E agora? | 3 dias |
| 8 | PostgreSQL por dentro | O que este banco tem de próprio? | 3 dias |
| 9 | Pool de conexões | Por que a aplicação trava sob carga? | 2 dias |
| 10 | JDBC e `JdbcClient` | Como rodo SQL direto, com segurança? | 3 dias |
| 11 | JPA: entidades e mapeamento | Como a classe vira tabela? | 4 dias |
| 12 | Relacionamentos na JPA | Quem é o dono, e o que é cascata? | 4 dias |
| 13 | Hibernate por dentro | Por que o `UPDATE` saiu sem eu chamar `save`? | 3 dias |
| 14 | O problema N+1 | Por que 20 itens viraram 21 consultas? | 3 dias |
| 15 | Spring Data JPA | Como escrevo menos e consulto melhor? | 4 dias |
| 16 | Projeções | Como trago só o que preciso? | 2 dias |
| 17 | JPQL e Criteria API | E quando o filtro só existe em tempo de execução? | 3 dias |
| 18 | Migrations com Flyway | Como versiono o esquema? | 3 dias |
| 19 | Redis | Onde guardo o que é caro de recalcular? | 3 dias |
| 20 | Spring Cache Abstraction | Como uso cache sem espalhar código? | 3 dias |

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

## 1. Modelagem relacional: as tabelas antes do código

Antes de qualquer anotação JPA, o banco. Um modelo bem feito evita meses de contorno no Java; um modelo torto não há ORM que salve.

:::analogia Analogia — a planta da casa
Entidades são cômodos, relacionamentos são portas, e restrições são as paredes. Dá para derrubar uma parede depois, mas é obra. Desenhar antes custa uma tarde; refazer custa um trimestre.
:::

### O esquema que acompanha toda a fase

```sql title="db/migration/V1__esquema_inicial.sql"
create table categoria (
  id     bigint generated always as identity primary key,
  nome   varchar(80) not null,
  pai_id bigint references categoria(id),                     -- ① auto-relacionamento (árvore)
  constraint uk_categoria_nome unique (nome)
);

create table produto (
  id           bigint        generated always as identity primary key,
  sku          varchar(40)   not null,
  nome         varchar(160)  not null,
  preco        numeric(12,2) not null,                        -- ② dinheiro é numeric, nunca float
  categoria_id bigint        not null,
  ativo        boolean       not null default true,
  criado_em    timestamptz   not null default now(),          -- ③ com fuso horário

  constraint uk_produto_sku       unique (sku),
  constraint ck_produto_preco     check (preco > 0),
  constraint fk_produto_categoria foreign key (categoria_id)
      references categoria(id) on delete restrict             -- ④ não deixa apagar categoria em uso
);

create table cliente (
  id        bigint generated always as identity primary key,
  nome      varchar(120) not null,
  email     varchar(180) not null,
  estado    char(2)      not null,
  criado_em timestamptz  not null default now(),
  constraint uk_cliente_email unique (email)
);

create table pedido (
  id         bigint      generated always as identity primary key,
  cliente_id bigint      not null references cliente(id),
  status     varchar(20) not null default 'PENDENTE',
  criado_em  timestamptz not null default now(),
  constraint ck_pedido_status check (status in
      ('PENDENTE','PAGO','ENVIADO','ENTREGUE','CANCELADO'))
);

create table item_pedido (
  pedido_id      bigint        not null,
  produto_id     bigint        not null,
  quantidade     integer       not null,
  preco_unitario numeric(12,2) not null,                      -- ⑤ preço CONGELADO na compra

  constraint pk_item primary key (pedido_id, produto_id),     -- ⑥ chave composta
  constraint fk_item_pedido  foreign key (pedido_id)  references pedido(id) on delete cascade,
  constraint fk_item_produto foreign key (produto_id) references produto(id) on delete restrict,
  constraint ck_item_qtd     check (quantidade > 0)
);
```

```anotacao
4: uma categoria pode ter categoria-pai. O mesmo padrão serve para menu, organograma e comentários aninhados.
13: `numeric(12,2)` guarda valor exato. `float` e `double` erram centavos, e o erro acumula.
17: `timestamptz` guarda o instante com fuso. `timestamp` sem fuso vira ambiguidade no horário de verão.
23-24: `on delete restrict` impede apagar uma categoria que ainda tem produtos. É o padrão mais seguro.
54: o preço do item é cópia proposital, não redundância: o pedido de ontem não muda quando o produto sobe de preço hoje.
56: a chave primária composta garante que o mesmo produto não entre duas vezes no mesmo pedido.
```

### Cardinalidades

:::fluxo Como cada relação vira tabela
1:1 | mesma PK nas duas
1:N | FK no lado "muitos"
N:N | tabela de ligação
N:N com dados | ligação vira entidade
:::

```sql title="db/migration/V2__cardinalidades.sql"
-- 1:1 — a PK do filho é também FK
create table perfil (
  usuario_id bigint primary key references usuario(id) on delete cascade,
  bio        text,
  avatar_url varchar(300)
);

-- 1:N — a FK fica no lado "muitos"
create table endereco (
  id         bigint generated always as identity primary key,
  cliente_id bigint not null references cliente(id) on delete cascade,
  logradouro varchar(200) not null,
  cep        char(8)      not null
);

-- N:N — tabela de ligação com PK composta
create table produto_tag (
  produto_id bigint not null references produto(id) on delete cascade,
  tag_id     bigint not null references tag(id)     on delete cascade,
  primary key (produto_id, tag_id)
);

-- N:N com atributos — a ligação tem dados próprios e vira entidade
create table matricula (
  aluno_id       bigint not null references aluno(id),
  turma_id       bigint not null references turma(id),
  data_matricula date   not null default current_date,
  nota           numeric(4,2),
  primary key (aluno_id, turma_id)
);
```

### Escolhendo tipos

| Precisa de | Use | Evite |
| --- | --- | --- |
| Dinheiro | `numeric(12,2)` | `float`, `double`, `money` |
| Texto variável | `varchar(n)` ou `text` | `char(n)` com desperdício |
| Data e hora | `timestamptz` | `timestamp` sem fuso |
| Verdadeiro/falso | `boolean` | `char(1)` com 'S'/'N' |
| Identificador | `bigint identity` ou `uuid` | `varchar` guardando número |
| Conjunto fixo | `varchar` + `check` (ou `enum`) | Número mágico sem documentação |
| Documento variável | `jsonb` | `text` com JSON dentro |

```sql title="psql — por que não float para dinheiro"
select 0.1::float8 + 0.2::float8 = 0.3::float8;    -- false
select 0.1::numeric + 0.2::numeric = 0.3::numeric; -- true
```

### Chave natural ou artificial?

```sql
-- artificial (surrogate): o padrão recomendado
id bigint generated always as identity primary key

-- natural: o CPF parece bom até o dia em que foi digitado errado e precisa mudar
cpf char(11) primary key

-- a combinação usual: id artificial como PK, chave natural como unique
id  bigint generated always as identity primary key,
cpf char(11) not null unique
```

:::dica UUID público, `bigint` interno
Expor ids sequenciais na API permite adivinhar quantos clientes você tem e tentar acessar o vizinho (Fase 6). Um padrão comum é `bigint` como chave interna e um `uuid unique` para a API.
:::

### Restrições são regra de negócio no lugar certo

| Restrição | Garante |
| --- | --- |
| `not null` | O dado existe |
| `unique` | Não há duplicata |
| `check` | O valor faz sentido |
| `foreign key` | A referência existe |
| `on delete` | O que acontece com os filhos |

:::aviso Validar só no Java não basta
Dois processos concorrentes, um script de correção, uma carga em massa: todos passam por fora da sua validação. O banco é a última linha de defesa, e é a única que ninguém contorna.
:::

:::mapa Mapa mental
Modele **o domínio**, não as telas. Cada tabela representa uma coisa, com chave primária.
Cardinalidade decide onde fica a FK: 1:N põe no "muitos", N:N cria tabela de ligação.
Dado histórico (preço na compra) é cópia proposital e documentada.
Restrições no banco; validação no Java é conveniência para o usuário, não garantia.
:::

```quiz
P: Por que o item do pedido guarda `preco_unitario` em vez de só referenciar o produto?
+ Para o pedido antigo preservar o preço vigente na data da compra
- Para evitar um join e melhorar o desempenho
- Porque a JPA exige o preço no item
- Porque o produto pode ser excluído
> É um fato histórico. Buscar o preço atual do produto mudaria o valor de pedidos já fechados.

P: Qual é o efeito de `on delete restrict` na FK de `produto.categoria_id`?
+ Impede apagar uma categoria que ainda tenha produtos
- Apaga os produtos junto com a categoria
- Deixa `categoria_id` nulo nos produtos
- Não tem efeito prático
> `cascade` apagaria os filhos e `set null` os deixaria órfãos. `restrict` é o padrão conservador.

P: Por que `timestamptz` em vez de `timestamp`?
- Porque ocupa menos espaço
+ Porque guarda o instante com fuso, evitando ambiguidade no horário de verão
- Porque é o único aceito pela JPA
- Porque permite índices mais rápidos
> Um `timestamp` sem fuso representa horários diferentes dependendo de quem lê.

P: Uma tabela N:N precisa registrar a data da associação e uma nota. O que fazer?
- Guardar os dados em uma coluna `jsonb` na tabela de ligação
+ Tratar a ligação como entidade própria, com colunas e chave composta
- Criar duas tabelas 1:N e abandonar o N:N
- Usar um array na tabela principal
> É o caso de `matricula`: a relação passou a ter identidade e atributos próprios.
```

---

## 2. Normalização: 1FN, 2FN e 3FN na prática

Normalizar é tirar redundância para que o mesmo fato não possa estar gravado de dois jeitos diferentes. Três formas normais resolvem quase todos os casos reais.

### O ponto de partida: tudo em uma tabela

| pedido_id | cliente | cliente_email | produtos | total |
| --- | --- | --- | --- | --- |
| 1 | Ana Souza | ana@x.com | Caneca; Camiseta | 79.80 |
| 2 | Ana Sousa | ana@x.com | Caneca | 19.90 |

Três problemas visíveis: o nome foi digitado de dois jeitos, `produtos` não é consultável (como somar quantidades?) e `total` pode divergir dos itens.

### 1FN — um valor por célula

```sql title="db/exemplo/1fn.sql"
create table pedido_item_1fn (
  pedido_id     bigint       not null,
  cliente       varchar(120) not null,
  cliente_email varchar(180) not null,
  produto       varchar(160) not null,
  quantidade    integer      not null,
  preco         numeric(12,2) not null,
  primary key (pedido_id, produto)
);
```

Agora dá para consultar por produto. Mas o cliente se repete em cada linha.

### 2FN — nada depende de parte da chave

A chave é (`pedido_id`, `produto`). O cliente depende só de `pedido_id`:

```sql title="db/exemplo/2fn.sql"
create table pedido_2fn (
  id            bigint primary key,
  cliente       varchar(120) not null,
  cliente_email varchar(180) not null
);

create table item_2fn (
  pedido_id  bigint        not null references pedido_2fn(id),
  produto    varchar(160)  not null,
  quantidade integer       not null,
  preco      numeric(12,2) not null,
  primary key (pedido_id, produto)
);
```

### 3FN — nenhum campo depende de outro campo não-chave

`cliente_email` depende do cliente, não do pedido:

```sql title="db/exemplo/3fn.sql"
create table cliente_3fn (
  id    bigint generated always as identity primary key,
  nome  varchar(120) not null,
  email varchar(180) not null unique
);

create table pedido_3fn (
  id         bigint generated always as identity primary key,
  cliente_id bigint not null references cliente_3fn(id)
);

create table item_3fn (
  pedido_id      bigint not null references pedido_3fn(id) on delete cascade,
  produto_id     bigint not null references produto_3fn(id),
  quantidade     integer not null check (quantidade > 0),
  preco_unitario numeric(12,2) not null,          -- histórico: não é violação
  primary key (pedido_id, produto_id)
);
```

:::definicao As três em uma frase
**1FN:** cada célula tem um valor único e atômico.
**2FN:** 1FN + todo atributo depende da chave **inteira**.
**3FN:** 2FN + nenhum atributo depende de outro atributo não-chave.
:::

### O total não é armazenado: é calculado

```sql title="db/migration/V3__view_total.sql"
create view pedido_total as
select p.id, p.cliente_id, coalesce(sum(i.quantidade * i.preco_unitario), 0) as total
from   pedido_3fn p
left join item_3fn i on i.pedido_id = p.id
group  by p.id, p.cliente_id;
```

```sql
select * from pedido_total where id = 1;     -- sempre coerente com os itens
```

### Quando desnormalizar (e como não se arrepender)

Desnormalize **depois de medir**, nunca por antecipação. Três formas legítimas:

```sql title="db/migration/V4__total_materializado.sql"
-- 1) coluna derivada, mantida por trigger
alter table pedido_3fn add column total numeric(12,2) not null default 0;

create or replace function recalcular_total() returns trigger as $$
begin
  update pedido_3fn p
  set    total = coalesce(
           (select sum(quantidade * preco_unitario) from item_3fn i where i.pedido_id = p.id), 0)
  where  p.id = coalesce(new.pedido_id, old.pedido_id);
  return null;
end; $$ language plpgsql;

create trigger trg_item_total
after insert or update or delete on item_3fn
for each row execute function recalcular_total();
```

```sql title="db/migration/V5__faturamento_mensal.sql"
-- 2) visão materializada, atualizada por um job
create materialized view faturamento_mensal as
select date_trunc('month', p.criado_em) as mes,
       sum(i.quantidade * i.preco_unitario) as total
from   pedido_3fn p join item_3fn i on i.pedido_id = p.id
group  by 1;

create unique index on faturamento_mensal (mes);
refresh materialized view concurrently faturamento_mensal;
```

```sql title="db/migration/V6__atributos_jsonb.sql"
-- 3) jsonb para atributos que variam por tipo de produto
alter table produto add column atributos jsonb not null default '{}'::jsonb;
create index idx_produto_atributos on produto using gin (atributos);

select nome, atributos->>'voltagem' as voltagem
from   produto
where  atributos @> '{"voltagem":"220v"}';
```

:::dica A regra para decidir entre coluna e `jsonb`
O que você **filtra, agrupa e relaciona** merece coluna. O que é **descritivo e varia por item** pode ser `jsonb`.
:::

:::mapa Mapa mental
Normalizar evita que o mesmo fato exista em dois lugares — e, portanto, em duas versões.
3FN resolve quase tudo. Formas mais altas são raras na prática.
Dado histórico e desnormalização medida são exceções **documentadas**, não descuido.
O que é calculável vira view; o que é caro de calcular vira view materializada ou coluna com trigger.
:::

```quiz
P: Uma tabela guarda `cep`, `cidade` e `estado` do cliente. Qual forma normal isso viola?
+ A 3FN, porque cidade e estado dependem do CEP, que não é chave
- A 1FN, porque há três colunas de endereço
- A 2FN, porque a chave é simples
- Nenhuma: é um modelo correto
> Na prática muita gente aceita essa violação de propósito, para evitar um join em toda consulta de endereço.

P: Guardar `preco_unitario` no item do pedido viola a 3FN?
- Sim, porque o preço já está no produto
+ Não, porque é um valor histórico diferente do preço atual
- Sim, mas é tolerável
- Depende do banco usado
> Não é o mesmo fato: um é "o preço de hoje", o outro é "o preço cobrado naquela compra".

P: Quando uma visão materializada é a melhor escolha?
+ Quando o cálculo é caro, muito lido e pode ficar alguns minutos desatualizado
- Quando os dados mudam a cada segundo e precisam estar sempre exatos
- Para substituir índices
- Para normalizar uma tabela
> `refresh materialized view concurrently` permite atualizar sem bloquear leituras, em um job periódico.

P: Qual é o critério para guardar um atributo em `jsonb` em vez de coluna?
- Ser um texto longo
+ Ser descritivo e variável, sem participar de filtros, agrupamentos ou joins frequentes
- Ser opcional
- Ser numérico
> Assim que você precisa filtrar por ele com frequência, o atributo quer virar coluna com índice.
```

---

## 3. SQL que você vai usar todo dia

Agregação, `CASE`, janelas e CTEs resolvem a maior parte dos relatórios. Esta aula é de SQL puro: tudo que vem depois (JPA, Spring Data) gera exatamente isso.

### Dados para acompanhar

```sql title="psql"
insert into cliente (nome, email, estado) values
 ('Ana','ana@x.com','SP'),('Bruno','bruno@x.com','RJ'),
 ('Carla','carla@x.com','SP'),('Diego','diego@x.com','MG');

insert into pedido (cliente_id, status) values (1,'PAGO'),(1,'PAGO'),(2,'CANCELADO'),
                                               (2,'PAGO'),(3,'PENDENTE'),(1,'PENDENTE');
```

### Agregação: `WHERE` filtra linhas, `HAVING` filtra grupos

```sql title="psql"
select  c.estado,
        count(*)               as qtd_pedidos,
        sum(t.total)           as faturamento,
        round(avg(t.total), 2) as ticket_medio,
        max(t.total)           as maior
from    pedido p
join    cliente c      on c.id = p.cliente_id
join    pedido_total t on t.id = p.id
where   p.status = 'PAGO'            -- ① antes de agrupar: escolhe LINHAS
group by c.estado
having  sum(t.total) > 200           -- ② depois de agrupar: escolhe GRUPOS
order by faturamento desc;
```

:::fluxo A ordem real de execução
FROM | tabelas e joins
WHERE | filtra linhas
GROUP BY | agrupa
HAVING | filtra grupos
SELECT | calcula colunas
ORDER BY | ordena
LIMIT | corta
:::

É por isso que um apelido criado no `SELECT` não pode ser usado no `WHERE`: quando o `WHERE` roda, o `SELECT` ainda não aconteceu.

### `CASE` e contagem condicional

```sql title="psql"
select  c.estado,
        count(*) filter (where p.status = 'PAGO')     as pagos,        -- PostgreSQL
        sum(case when p.status = 'PENDENTE' then 1 else 0 end) as pendentes,  -- SQL padrão
        case
          when count(*) >= 3 then 'alto volume'
          when count(*) = 2  then 'médio'
          else 'baixo'
        end as faixa
from    pedido p join cliente c on c.id = p.cliente_id
group by c.estado;
```

### Funções de janela: agrupar sem colapsar

```sql title="psql"
select  p.id,
        c.nome,
        t.total,
        sum(t.total) over (partition by p.cliente_id)                       as total_do_cliente,
        round(100 * t.total / sum(t.total) over (partition by p.cliente_id), 1) as pct,
        row_number() over (partition by p.cliente_id order by t.total desc) as posicao,
        rank()       over (order by t.total desc)                           as rank_geral,
        lag(t.total) over (partition by p.cliente_id order by p.criado_em)  as pedido_anterior,
        sum(t.total) over (order by p.criado_em
                           rows between unbounded preceding and current row) as acumulado
from    pedido p
join    cliente c      on c.id = p.cliente_id
join    pedido_total t on t.id = p.id
order by c.nome, p.criado_em;
```

| Função | Para quê |
| --- | --- |
| `row_number()` | Numeração sem empate (1, 2, 3) |
| `rank()` / `dense_rank()` | Com empate (1, 1, 3) / (1, 1, 2) |
| `lag()` / `lead()` | Linha anterior / seguinte |
| `sum() over (order by …)` | Soma acumulada |
| `ntile(4)` | Quartis |

:::definicao `GROUP BY` versus janela
`GROUP BY` **colapsa** várias linhas em uma. A função de janela **mantém** cada linha e calcula olhando um conjunto delas. Por isso dá para ter, na mesma linha, o valor do pedido e o total do cliente.
:::

### "O maior de cada grupo"

```sql title="psql — portável, com janela"
with ranqueado as (
  select p.*, t.total, row_number() over (partition by p.cliente_id order by t.total desc, p.id) as rn
  from   pedido p join pedido_total t on t.id = p.id
)
select cliente_id, id, total from ranqueado where rn = 1;
```

```sql title="psql — DISTINCT ON, específico do PostgreSQL"
select distinct on (p.cliente_id) p.cliente_id, p.id, t.total
from   pedido p join pedido_total t on t.id = p.id
order  by p.cliente_id, t.total desc, p.id;
```

### CTE e CTE recursiva

```sql title="psql"
with pagos as (
  select p.cliente_id, sum(t.total) as total
  from   pedido p join pedido_total t on t.id = p.id
  where  p.status = 'PAGO'
  group  by p.cliente_id
), media as (
  select avg(total) as m from pagos
)
select c.nome, pg.total
from   pagos pg join cliente c on c.id = pg.cliente_id, media
where  pg.total > media.m;
```

```sql title="psql — árvore de categorias"
with recursive arvore as (
  select id, nome, pai_id, 1 as nivel, nome::text as caminho
  from   categoria where pai_id is null
  union all
  select c.id, c.nome, c.pai_id, a.nivel + 1, a.caminho || ' > ' || c.nome
  from   categoria c join arvore a on c.pai_id = a.id
)
select repeat('  ', nivel - 1) || nome as hierarquia, caminho
from   arvore order by caminho;
```

### `NULL`: a fonte silenciosa de bugs

```sql title="psql"
select null = null;                        -- NULL, não "true"
select null is null;                       -- true
select count(*), count(telefone) from cliente;   -- count(coluna) IGNORA nulos
select coalesce(sum(t.total), 0) from pedido_total t where false;   -- 0, não NULL
select nullif(divisor, 0);                 -- evita divisão por zero
```

:::erro `NOT IN` com subconsulta que devolve `NULL`
```sql
select * from cliente c where c.id not in (select cliente_id from pedido);
-- se QUALQUER cliente_id for NULL, o resultado é VAZIO
select * from cliente c where not exists (select 1 from pedido p where p.cliente_id = c.id);
-- forma segura
```
:::

### `UPSERT`, `RETURNING` e datas

```sql title="psql"
insert into estoque (produto_id, quantidade) values (10, 5)
on conflict (produto_id)
do update set quantidade = estoque.quantidade + excluded.quantidade
returning produto_id, quantidade;
```

```sql title="psql"
update pedido p
set    status = 'EXPIRADO'
from   cliente c
where  c.id = p.cliente_id
  and  p.status = 'PENDENTE'
  and  p.criado_em < now() - interval '7 days'
returning p.id, c.nome;
```

```sql title="psql — datas"
select date_trunc('month', criado_em) as mes, count(*) from pedido group by 1 order by 1;
select criado_em + interval '30 days' as vencimento from pedido;
select generate_series(date '2026-01-01', date '2026-12-01', interval '1 month');
```

:::mapa Mapa mental
A ordem lógica (`FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY`) explica quase todo erro de SQL.
`WHERE` filtra linha, `HAVING` filtra grupo.
Janela calcula **sem colapsar**: é o que `GROUP BY` não faz.
CTE organiza em etapas legíveis; a recursiva percorre árvores.
`NULL` não se compara com `=`, e `NOT IN` com nulo é armadilha: use `NOT EXISTS`.
:::

```quiz
P: Por que não é possível usar um apelido criado no `SELECT` dentro do `WHERE`?
+ Porque o `WHERE` é avaliado antes do `SELECT` na ordem lógica da consulta
- Porque apelidos só valem em subconsultas
- Porque o PostgreSQL não permite apelidos em filtros
- Porque o apelido precisa estar entre aspas
> No `ORDER BY`, que roda depois do `SELECT`, o apelido funciona normalmente.

P: Qual é a diferença entre `GROUP BY` e uma função de janela?
- Nenhuma: são sintaxes diferentes para o mesmo resultado
+ `GROUP BY` colapsa as linhas em uma por grupo; a janela mantém todas e calcula sobre um conjunto
- A janela é sempre mais lenta
- `GROUP BY` não aceita `sum()`
> Por isso a janela permite mostrar, na mesma linha, o valor individual e o total do grupo.

P: `select * from cliente where id not in (select cliente_id from pedido)` devolve vazio mesmo havendo clientes sem pedido. Por quê?
+ Porque algum `cliente_id` da subconsulta é `NULL`, e a comparação vira desconhecida
- Porque falta um `group by`
- Porque `not in` não aceita subconsulta
- Porque a tabela `pedido` está vazia
> `NOT EXISTS` não tem esse problema e costuma ter plano melhor.

P: O que `count(telefone)` devolve em uma tabela com 10 linhas, 4 delas com telefone nulo?
- 10
+ 6
- 4
- NULL
> `count(*)` conta linhas; `count(coluna)` conta valores não nulos.
```

---

## 4. Joins e subconsultas

Join é o que torna um banco relacional relacional. Esta aula cobre os tipos, as armadilhas e quando uma subconsulta é melhor.

### Os tipos, com o mesmo par de tabelas

```sql title="psql"
-- INNER: só quem tem correspondência dos dois lados
select c.nome, p.id from cliente c join pedido p on p.cliente_id = c.id;

-- LEFT: todos os clientes, mesmo sem pedido
select c.nome, p.id from cliente c left join pedido p on p.cliente_id = c.id;

-- anti-join: clientes SEM pedido
select c.nome
from   cliente c
left join pedido p on p.cliente_id = c.id
where  p.id is null;

-- FULL: tudo dos dois lados
select c.nome, p.id from cliente c full join pedido p on p.cliente_id = c.id;

-- CROSS: todas as combinações (útil para gerar grade, perigoso por acidente)
select t.nome, s.nome from tamanho t cross join sabor s;
```

:::erro O erro que transforma `LEFT JOIN` em `INNER JOIN`
```sql
-- ERRADO: o filtro no WHERE elimina as linhas em que p.* é NULL
select c.nome, p.id from cliente c
left join pedido p on p.cliente_id = c.id
where p.status = 'PAGO';

-- CERTO: a condição faz parte da junção
select c.nome, p.id from cliente c
left join pedido p on p.cliente_id = c.id and p.status = 'PAGO';
```
:::

### Join de várias tabelas com agregação

```sql title="psql"
select  c.nome                               as cliente,
        cat.nome                             as categoria,
        count(distinct p.id)                 as pedidos,
        sum(i.quantidade)                    as pecas,
        sum(i.quantidade * i.preco_unitario) as valor
from       cliente     c
join       pedido      p   on p.cliente_id  = c.id
join       item_pedido i   on i.pedido_id   = p.id
join       produto     pr  on pr.id         = i.produto_id
join       categoria   cat on cat.id        = pr.categoria_id
left join  pagamento   pg  on pg.pedido_id  = p.id
where   p.status = 'PAGO'
  and   p.criado_em >= date_trunc('year', now())
group by c.nome, cat.nome
having  sum(i.quantidade * i.preco_unitario) > 100
order by valor desc
limit 20;
```

```anotacao
count(distinct p.id): sem o distinct, cada item do pedido contaria o pedido de novo.
left join pagamento: pedidos pagos sem registro de pagamento ainda aparecem.
having: filtra o resultado agregado, não as linhas de origem.
limit 20: relatório sem limite é um incidente esperando acontecer.
```

### Self join

```sql title="psql"
-- cada funcionário com o nome do gestor
select f.nome as funcionario, g.nome as gestor
from   funcionario f
left join funcionario g on g.id = f.gestor_id;

-- produtos comprados juntos
select a.produto_id as produto_a, b.produto_id as produto_b, count(*) as vezes
from   item_pedido a
join   item_pedido b on b.pedido_id = a.pedido_id and b.produto_id > a.produto_id
group  by 1, 2
having count(*) >= 3
order  by vezes desc;
```

### Subconsultas: os três lugares

```sql title="psql"
-- 1) escalar, no SELECT
select c.nome,
       (select count(*) from pedido p where p.cliente_id = c.id)         as qtd,
       (select max(p.criado_em) from pedido p where p.cliente_id = c.id) as ultimo
from   cliente c;

-- 2) no WHERE
select * from cliente c where exists (select 1 from pedido p where p.cliente_id = c.id);

-- 3) no FROM (tabela derivada)
select estado, round(avg(total), 2) as media
from  (select c.estado, t.total
       from pedido p join cliente c on c.id = p.cliente_id
       join pedido_total t on t.id = p.id
       where p.status = 'PAGO') x
group by estado;
```

| Situação | Prefira |
| --- | --- |
| Só verificar existência | `EXISTS` (para na primeira linha) |
| Lista pequena e fixa | `IN (1, 2, 3)` |
| Precisa de colunas da outra tabela | `JOIN` |
| Negação com possibilidade de nulo | **`NOT EXISTS`** |

### `LATERAL`: subconsulta que enxerga a linha de fora

```sql title="psql"
-- os 3 pedidos mais recentes de cada cliente
select c.nome, u.id, u.criado_em
from   cliente c
cross join lateral (
    select p.id, p.criado_em
    from   pedido p
    where  p.cliente_id = c.id        -- ① referencia a linha externa
    order  by p.criado_em desc
    limit  3
) u
order by c.nome, u.criado_em desc;
```

### Operações de conjunto

```sql title="psql"
select email from cliente union     select email from lead;   -- sem duplicatas (mais caro)
select email from cliente union all select email from lead;   -- com duplicatas (mais rápido)
select email from cliente intersect select email from lead;   -- em ambos
select email from lead    except    select email from cliente;-- leads que ainda não compraram
```

### Lendo o plano de um join

```sql title="psql"
explain analyze
select c.nome, count(*) from cliente c join pedido p on p.cliente_id = c.id group by c.nome;
```

| Estratégia | O planejador escolhe quando |
| --- | --- |
| **Nested Loop** | Um lado é pequeno e há índice do outro |
| **Hash Join** | Conjuntos médios ou grandes, sem ordenação útil |
| **Merge Join** | Ambos já ordenados pela chave |

:::dica `Seq Scan` dentro de um join frequente
Quase sempre significa índice faltando na coluna de chave estrangeira. O PostgreSQL indexa a chave primária automaticamente, mas **não** as FKs.
:::

:::mapa Mapa mental
`INNER` só o que casa; `LEFT` tudo da esquerda; condição do lado direito vai no **`ON`**, não no `WHERE`.
`EXISTS` para existência, `JOIN` quando precisa das colunas, `NOT EXISTS` sempre que houver negação.
`LATERAL` resolve "os N de cada grupo" com `LIMIT` por linha.
Todo join frequente merece índice na FK.
:::

```quiz
P: Por que `left join pedido p on … where p.status = 'PAGO'` se comporta como `inner join`?
+ Porque linhas sem pedido têm `p.status` nulo e são descartadas pelo `WHERE`
- Porque `LEFT JOIN` não aceita filtros
- Porque o planejador reescreve a consulta
- Porque falta `group by`
> Mover a condição para o `ON` preserva as linhas da esquerda.

P: Você só precisa saber se existe pelo menos um pedido do cliente. Qual é a melhor forma?
- `count(*) > 0` em uma subconsulta
+ `EXISTS`, que para na primeira linha encontrada
- `JOIN` com `DISTINCT`
- `IN` com subconsulta
> `count` percorre todas as linhas correspondentes mesmo quando a primeira já respondeu a pergunta.

P: Para que serve `CROSS JOIN LATERAL`?
+ Para uma subconsulta poder referenciar colunas da linha externa, permitindo `LIMIT` por linha
- Para fazer produto cartesiano otimizado
- Para substituir `UNION ALL`
- Para forçar o uso de índice
> É a forma idiomática de "os três mais recentes de cada cliente" no PostgreSQL.

P: Qual é a diferença de custo entre `UNION` e `UNION ALL`?
+ `UNION` remove duplicatas, o que exige ordenação ou hash; `UNION ALL` apenas concatena
- `UNION ALL` remove duplicatas
- Nenhuma
- `UNION` só funciona com duas tabelas
> Quando você sabe que não há duplicatas, `UNION ALL` é sempre preferível.
```

---

## 5. Índices e leitura de planos

Índice é a diferença entre 50 milissegundos e 5 segundos. Esta aula mostra quais criar, quais evitar e como provar o ganho em vez de supor.

### Os índices que quase sempre faltam

```sql title="db/migration/V7__indices.sql"
-- FK merece índice: o PostgreSQL indexa a PK, mas NÃO as chaves estrangeiras
create index idx_pedido_cliente on pedido (cliente_id);
create index idx_item_pedido    on item_pedido (pedido_id);

-- filtro + ordenação na mesma consulta
create index idx_pedido_status_data on pedido (status, criado_em desc);

-- índice parcial: menor e mais rápido, só para o subconjunto consultado
create index idx_pedido_abertos on pedido (criado_em) where status in ('PENDENTE','PAGO');

-- índice por expressão: necessário quando há função na coluna
create index idx_cliente_email_lower on cliente (lower(email));

-- índice coberto: evita ir à tabela
create index idx_pedido_cobertura on pedido (cliente_id) include (status, criado_em);

-- em produção, sem travar escrita
create index concurrently idx_pedido_criado_em on pedido (criado_em);
```

### A regra da ordem em índice composto

:::analogia Analogia — a lista telefônica
Uma lista ordenada por sobrenome e depois nome serve para achar "Silva", e "Silva, João". Não serve para achar "todos os João". Um índice `(a, b, c)` funciona igual.
:::

```sql title="psql"
create index idx_abc on pedido (status, cliente_id, criado_em);

select … where status = 'PAGO';                                       -- usa
select … where status = 'PAGO' and cliente_id = 7;                    -- usa
select … where status = 'PAGO' and cliente_id = 7 order by criado_em; -- usa, inclusive na ordenação
select … where cliente_id = 7;                                        -- NÃO usa bem
```

### O que impede o índice de ser usado

```sql title="psql"
-- função sobre a coluna
where lower(email) = 'ana@x.com'           -- só com índice por expressão
where date(criado_em) = '2026-12-01'       -- reescreva como faixa:
where criado_em >= '2026-12-01' and criado_em < '2026-12-02'

-- curinga à esquerda
where nome like '%silva'                   -- B-tree não serve; considere pg_trgm
where nome like 'silva%'                   -- usa

-- tipos diferentes
where cpf = 12345678901                    -- cpf é varchar: cast implícito ignora o índice
where cpf = '12345678901'
```

### `EXPLAIN ANALYZE`: antes e depois

```sql title="psql — preparando volume"
insert into produto (sku, nome, preco, categoria_id)
select 'GEN-' || g, 'Produto ' || g, (random() * 500 + 10)::numeric(12,2), 1 + (g % 3)
from generate_series(1, 200000) g;

analyze produto;
```

```sql title="psql — antes"
explain (analyze, buffers)
select * from produto where lower(nome) = 'produto 150000';
```

```text title="saída"
Seq Scan on produto  (cost=0.00..5281.00 rows=1000 width=72)
                     (actual time=28.1..52.4 rows=1 loops=1)
  Filter: (lower((nome)::text) = 'produto 150000'::text)
  Rows Removed by Filter: 200005
Execution Time: 52.6 ms
```

```sql title="psql — depois"
create index idx_produto_nome_lower on produto (lower(nome));
analyze produto;

explain (analyze, buffers)
select * from produto where lower(nome) = 'produto 150000';
```

```text title="saída"
Index Scan using idx_produto_nome_lower on produto (actual time=0.05..0.06 rows=1 loops=1)
  Index Cond: (lower((nome)::text) = 'produto 150000'::text)
Execution Time: 0.09 ms
```

| Sinal no plano | Costuma significar |
| --- | --- |
| `Seq Scan` em tabela grande | Falta índice, ou o filtro pega quase tudo |
| `rows` estimado muito diferente do real | Estatísticas velhas: rode `ANALYZE` |
| `Nested Loop` com `loops` alto | N+1 do lado do banco |
| `Sort` com `external merge Disk` | `work_mem` pequeno para essa ordenação |
| `Index Only Scan` | Ótimo: nem foi à tabela |

### Achando as consultas lentas

```sql title="psql"
create extension if not exists pg_stat_statements;

select round(mean_exec_time::numeric, 2) as media_ms,
       calls,
       round(total_exec_time::numeric)   as total_ms,
       left(query, 90)                   as consulta
from   pg_stat_statements
order by total_exec_time desc
limit 10;
```

```sql title="psql — índices que ninguém usa"
select relname as tabela, indexrelname as indice, idx_scan as usos,
       pg_size_pretty(pg_relation_size(indexrelid)) as tamanho
from   pg_stat_user_indexes
where  idx_scan = 0
order by pg_relation_size(indexrelid) desc;
```

:::aviso Todo índice tem custo de escrita
Cada `INSERT`, `UPDATE` e `DELETE` atualiza todos os índices da tabela. Doze índices podem deixar a escrita várias vezes mais lenta. Indexe o que as consultas reais pedem e remova o que `idx_scan = 0` aponta.
:::

### Paginação que não degrada

```sql title="psql"
-- OFFSET grande lê e descarta tudo que vem antes
select * from pedido order by id limit 20 offset 100000;     -- lê 100.020 linhas

-- keyset pagination: sempre rápido
select * from pedido where id > :ultimoIdVisto order by id limit 20;
```

### Tipos de índice

| Tipo | Para |
| --- | --- |
| **B-tree** (padrão) | Igualdade, faixa, ordenação |
| **GIN** | `jsonb`, arrays, busca textual |
| **GiST** | Geometria, intervalos |
| **BRIN** | Tabelas enormes em ordem natural (data de inserção) |

```sql title="psql — busca por trecho"
create extension if not exists pg_trgm;
create index idx_produto_nome_trgm on produto using gin (nome gin_trgm_ops);
select * from produto where nome ilike '%cane%';       -- agora usa índice
```

:::mapa Mapa mental
Indexe **FK**, colunas de filtro frequente e as usadas em ordenação.
Índice composto segue a ordem das colunas, como lista telefônica.
Função na coluna, curinga à esquerda e tipo diferente **anulam** o índice.
Meça com `EXPLAIN ANALYZE` antes e depois; confie no plano, não na intuição.
Índice demais é lentidão na escrita: remova os que `idx_scan = 0`.
:::

```quiz
P: Um índice em `(status, cliente_id, criado_em)` ajuda em `where cliente_id = 7`?
+ Não de forma eficiente: a primeira coluna do índice não aparece no filtro
- Sim, sempre
- Sim, se houver `order by`
- Depende do número de linhas na tabela
> A analogia da lista telefônica: ordenada por sobrenome, ela não ajuda a achar todos os "João".

P: Por que `where date(criado_em) = '2026-12-01'` costuma ignorar o índice?
+ Porque a função é aplicada na coluna, e o índice guarda o valor original
- Porque datas não podem ser indexadas
- Porque falta `analyze`
- Porque `date()` não existe no PostgreSQL
> A solução é reescrever como faixa, ou criar um índice por expressão.

P: No plano, `rows` estimado é 1.000 e o real é 200.000. O que fazer primeiro?
- Criar um índice novo
+ Rodar `ANALYZE` na tabela: as estatísticas estão desatualizadas
- Aumentar `work_mem`
- Reescrever a consulta com CTE
> Com estatísticas erradas, o planejador escolhe estratégias ruins, e nenhum índice conserta isso.

P: Por que `OFFSET 100000` é lento mesmo com índice?
+ Porque o banco precisa ler e descartar as 100.000 linhas anteriores
- Porque `OFFSET` desativa o índice
- Porque o limite máximo de `OFFSET` é 10.000
- Porque falta `order by`
> Keyset pagination (`where id > :ultimo`) mantém o custo constante, independentemente da página.
```

---

## 6. Transações e ACID

Uma transação é um acordo: ou tudo acontece, ou nada acontece. Esta aula cobre o que o banco garante, o que você precisa pedir e onde o `@Transactional` silenciosamente não funciona.

:::definicao ACID
**Atomicidade:** todas as operações ou nenhuma. **Consistência:** o banco sai de um estado válido para outro. **Isolamento:** transações concorrentes não se atrapalham (no grau configurado). **Durabilidade:** o que foi confirmado sobrevive a uma queda de energia.
:::

### No SQL, antes do Java

```sql title="psql"
begin;
  update conta set saldo = saldo - 100 where id = 1;
  update conta set saldo = saldo + 100 where id = 2;
commit;                        -- ou rollback: os dois, ou nenhum
```

```sql title="psql — savepoint"
begin;
  insert into pedido (cliente_id, status) values (1, 'PENDENTE');
  savepoint antes_do_item;
  insert into item_pedido values (999, 1, 1, 50);   -- falha: pedido 999 não existe
  rollback to antes_do_item;                        -- desfaz só o item
  insert into item_pedido values (currval('pedido_id_seq'), 1, 1, 50);
commit;
```

### Níveis de isolamento

| Nível | Leitura suja | Leitura não repetível | Fantasma |
| --- | --- | --- | --- |
| READ UNCOMMITTED | Sim | Sim | Sim |
| **READ COMMITTED** (padrão no PostgreSQL) | Não | Sim | Sim |
| REPEATABLE READ | Não | Não | Não (no PostgreSQL) |
| SERIALIZABLE | Não | Não | Não |

```sql title="psql — duas sessões"
-- sessão A
begin isolation level repeatable read;
select saldo from conta where id = 1;      -- 500

-- sessão B
update conta set saldo = 400 where id = 1; commit;

-- sessão A, mesma transação
select saldo from conta where id = 1;      -- ainda 500: a "foto" é do início da transação
commit;
```

### `@Transactional` no Spring

```java title="src/main/java/br/com/loja/pedido/PedidoService.java"
@Service
public class PedidoService {

    @Transactional                                     // ① abre, confirma no fim, desfaz em RuntimeException
    public Pedido criar(PedidoRequest req) { /* … */ }

    @Transactional(readOnly = true)                    // ② sem dirty checking; pode ir para réplica
    public Pedido porId(Long id) { /* … */ }

    @Transactional(rollbackFor = Exception.class)      // ③ desfaz também em exceção verificada
    public void importar() throws IOException { /* … */ }

    @Transactional(timeout = 5)                        // ④ segundos
    public void relatorioPesado() { /* … */ }

    @Transactional(isolation = Isolation.REPEATABLE_READ)
    public void conciliar() { /* … */ }
}
```

:::aviso Rollback só em exceção não verificada
Por padrão o Spring desfaz em `RuntimeException` e `Error`, **mas não** em exceções verificadas. Se o seu código lança `IOException` e você espera rollback, declare `rollbackFor`.
:::

### Propagação

| Valor | Comportamento |
| --- | --- |
| `REQUIRED` (padrão) | Entra na transação existente, ou abre uma |
| `REQUIRES_NEW` | Suspende a atual e abre outra, independente |
| `NESTED` | Savepoint dentro da atual |
| `SUPPORTS` | Usa se houver; roda sem, se não houver |
| `NOT_SUPPORTED` | Suspende a transação |
| `MANDATORY` | Exige uma existente; erro se não houver |
| `NEVER` | Erro se houver transação |

```java title="src/main/java/br/com/loja/auditoria/AuditoriaService.java"
@Service
class AuditoriaService {

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void registrar(String acao) {
        repo.save(new Auditoria(acao));      // grava mesmo que a operação principal falhe
    }
}
```

### Os quatro jeitos de perder a transação

```java title="src/main/java/br/com/loja/exemplo/Armadilhas.java"
@Service
class Armadilhas {

    // ① auto-invocação: a chamada não passa pelo proxy (Fase 4, aula 16)
    public void externo() { interno(); }
    @Transactional public void interno() { }

    // ② método não público: o proxy CGLIB não intercepta
    @Transactional private void privado() { }

    // ③ exceção engolida: sem exceção, há commit
    @Transactional
    public void engolindo() {
        try { repo.save(x); } catch (Exception e) { log.error("erro", e); }
    }

    // ④ chamada remota dentro da transação: segura conexão e locks
    @Transactional
    public void lento(Long id) {
        Pedido p = repo.buscar(id);
        gateway.cobrar(p);                   // 5 segundos de rede com a transação aberta
        p.pagar();
    }
}
```

```java title="src/main/java/br/com/loja/pedido/PagamentoFluxo.java"
// ✅ correção do caso ④: chamada externa FORA, gravação em transação curta
public void pagar(Long id) {
    Pedido p = service.buscar(id);           // leitura
    Recibo r = gateway.cobrar(p);            // rede, sem transação
    service.registrarPagamento(id, r);       // @Transactional curto
}
```

### Deadlock

```sql title="psql — como acontece"
-- sessão A                        -- sessão B
begin;                             begin;
update conta set … where id = 1;   update conta set … where id = 2;
update conta set … where id = 2;   update conta set … where id = 1;   -- deadlock
```

```java title="src/main/java/br/com/loja/conta/TransferenciaService.java"
// prevenção: acesse sempre na mesma ordem
Long primeiro = Math.min(origemId, destinoId);
Long segundo  = Math.max(origemId, destinoId);
repo.bloquear(primeiro);
repo.bloquear(segundo);
```

### Controle programático

```java title="src/main/java/br/com/loja/importacao/ImportacaoService.java"
@Service
class ImportacaoService {

    private final TransactionTemplate tx;
    ImportacaoService(PlatformTransactionManager tm) { this.tx = new TransactionTemplate(tm); }

    void importarEmLotes(List<Registro> registros) {
        for (List<Registro> lote : particionar(registros, 500)) {
            tx.executeWithoutResult(status -> {          // uma transação por lote
                try { repo.saveAll(lote); }
                catch (Exception e) { status.setRollbackOnly(); throw e; }
            });
        }
    }
}
```

:::mapa Mapa mental
Transação curta, com escopo no **serviço**, nunca no controller nem no repositório.
`readOnly = true` em toda leitura: é mais rápido e documenta a intenção.
Rollback automático só em exceção não verificada.
Nada de rede dentro de transação.
Auto-invocação, método privado e exceção engolida são as três formas silenciosas de perder a transação.
:::

```quiz
P: Um método `@Transactional` captura a exceção, registra no log e não a relança. O que acontece?
+ A transação é confirmada, porque nenhuma exceção chegou ao proxy
- A transação é desfeita de qualquer forma
- O Spring relança a exceção automaticamente
- A transação fica pendente até o timeout
> Engolir exceção dentro de método transacional é uma das causas mais comuns de dados gravados pela metade.

P: Por que `readOnly = true` não é só documentação?
+ Porque desliga o *dirty checking* do Hibernate e permite roteamento para réplica de leitura
- Porque impede qualquer `select`
- Porque aumenta o nível de isolamento
- Porque força o uso de índice
> Em consultas que carregam muitas entidades, a economia do *dirty checking* é perceptível.

P: Quando `REQUIRES_NEW` é a escolha certa?
- Sempre que o método for chamado por outro transacional
+ Quando o efeito precisa ser gravado mesmo que a operação principal falhe, como auditoria
- Para evitar deadlocks
- Para acelerar inserções em lote
> Ele suspende a transação atual e abre outra, com commit independente.

P: Como prevenir deadlock entre duas transferências simultâneas entre as mesmas contas?
+ Bloquear sempre na mesma ordem, por exemplo do menor id para o maior
- Aumentar o timeout da transação
- Usar `READ UNCOMMITTED`
- Fazer as duas operações em transações separadas
> Ordem consistente de aquisição de locks elimina o ciclo que caracteriza o deadlock.
```

---

## 7. Concorrência: a venda que some

Dois clientes compram a última unidade ao mesmo tempo. Sem cuidado, os dois conseguem. Esta aula mostra o problema acontecendo e três formas de resolver.

### O problema, em código

```java title="src/main/java/br/com/loja/estoque/EstoqueService.java"
@Transactional
public void baixarIngenuo(Long produtoId, int qtd) {
    Produto p = repo.findById(produtoId).orElseThrow();
    p.setEstoque(p.getEstoque() - qtd);          // lê 10, lê 10, grava 9, grava 9
}
```

:::fluxo A corrida
T1 lê | estoque = 10
T2 lê | estoque = 10
T1 grava | 9
T2 grava | 9
Resultado | duas vendas, uma baixa
:::

### O teste que prova

```java title="src/test/java/br/com/loja/estoque/ConcorrenciaTest.java"
@SpringBootTest
class ConcorrenciaTest {

    @Autowired EstoqueService service;
    @Autowired ProdutoRepository repo;

    @Test
    void cemThreadsBaixandoUmaUnidade() throws Exception {
        Long id = repo.findBySku("CAN-01").orElseThrow().getId();
        repo.definirEstoque(id, 100);

        var pool = Executors.newFixedThreadPool(20);
        var latch = new CountDownLatch(100);
        for (int i = 0; i < 100; i++) {
            pool.submit(() -> {
                try { service.baixar(id, 1); }
                catch (Exception ignorada) { }
                finally { latch.countDown(); }
            });
        }
        latch.await(30, TimeUnit.SECONDS);
        pool.shutdown();

        assertThat(repo.findById(id).orElseThrow().getEstoque()).isZero();   // falha na versão ingênua
    }
}
```

### Solução 1 — `UPDATE` atômico

```java title="src/main/java/br/com/loja/produto/ProdutoRepository.java"
public interface ProdutoRepository extends JpaRepository<Produto, Long> {

    @Modifying(clearAutomatically = true)
    @Query("update Produto p set p.estoque = p.estoque - :qtd where p.id = :id and p.estoque >= :qtd")
    int baixarEstoque(@Param("id") Long id, @Param("qtd") int qtd);
}
```

```java title="src/main/java/br/com/loja/estoque/EstoqueService.java"
@Transactional
public void baixar(Long id, int qtd) {
    if (repo.baixarEstoque(id, qtd) == 0) {      // 0 linhas afetadas = não havia estoque
        throw new EstoqueInsuficiente(id);
    }
}
```

```anotacao
@Modifying: avisa o Spring Data que a consulta altera dados.
clearAutomatically: limpa o contexto de persistência, que ficou com a versão velha da entidade.
and p.estoque >= :qtd: a condição faz parte do UPDATE, então o banco resolve tudo atomicamente.
== 0: nenhuma linha afetada é a resposta "não deu", sem precisar ler antes.
```

É a solução mais simples e mais rápida. Sempre que a regra couber em uma instrução, prefira esta.

### Solução 2 — bloqueio pessimista

```java title="src/main/java/br/com/loja/produto/ProdutoRepository.java"
@Lock(LockModeType.PESSIMISTIC_WRITE)
@QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))
@Query("select p from Produto p where p.id = :id")
Optional<Produto> bloquearParaAtualizar(@Param("id") Long id);
```

```sql title="SQL gerado"
select … from produto where id = ? for update
```

A segunda transação **espera** até a primeira terminar. Bom quando o conflito é frequente e a operação é curta; ruim quando a transação é longa, porque vira fila.

### Solução 3 — bloqueio otimista

```java title="src/main/java/br/com/loja/produto/Produto.java"
@Entity
public class Produto {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Version
    private Integer versao;              // ① o Hibernate cuida deste campo

    private int estoque;
}
```

```sql title="SQL gerado"
update produto set estoque = ?, versao = 4 where id = ? and versao = 3;
-- 0 linhas afetadas → OptimisticLockException
```

```java title="src/main/java/br/com/loja/estoque/EstoqueService.java"
@Retryable(retryFor = OptimisticLockingFailureException.class,
           maxAttempts = 5, backoff = @Backoff(delay = 50, multiplier = 2))
@Transactional
public void baixarOtimista(Long id, int qtd) {
    Produto p = repo.findById(id).orElseThrow();
    p.baixar(qtd);
}

@Recover
public void falhou(OptimisticLockingFailureException e, Long id, int qtd) {
    throw new ConflitoDeConcorrencia("produto muito disputado; tente novamente");
}
```

| Abordagem | Boa quando | Custo |
| --- | --- | --- |
| `UPDATE` atômico | A regra cabe em uma instrução | Nenhum; primeira opção |
| Pessimista | Conflito **frequente**, operação curta | Espera, risco de deadlock |
| Otimista | Conflito **raro** | Precisa tratar a falha e repetir |

:::aviso Bloqueio otimista sem retry é só um erro bonito
`@Version` detecta o conflito, mas quem resolve é a política de nova tentativa. Sem ela, o usuário recebe erro em vez de ter a operação concluída.
:::

### Idempotência: o outro lado da moeda

```java title="src/main/java/br/com/loja/pagamento/PagamentoController.java"
@PostMapping("/api/pagamentos")
ResponseEntity<PagamentoDto> pagar(@RequestHeader("Idempotency-Key") @NotBlank String chave,
                                   @Valid @RequestBody PagamentoRequest req) {
    return idempotencia.executar(chave, () -> service.pagar(req));
}
```

Se o cliente reenviar a mesma requisição (rede instável, botão clicado duas vezes), a mesma chave devolve o mesmo resultado, sem cobrar duas vezes.

:::mapa Mapa mental
Ler, decidir e gravar em passos separados é uma corrida esperando acontecer.
Primeira escolha: deixar o **banco** decidir com um `UPDATE` condicional.
Conflito raro → otimista com `@Version` **e retry**. Conflito frequente → pessimista, com transação curta.
Operações de escrita expostas na internet precisam de idempotência.
:::

```quiz
P: Por que `update produto set estoque = estoque - 1 where id = ? and estoque > 0` resolve a corrida?
+ Porque leitura e escrita acontecem em uma única instrução atômica no banco
- Porque o Spring sincroniza o método
- Porque o nível de isolamento muda automaticamente
- Porque o Hibernate faz cache da entidade
> Nenhuma outra transação consegue se intrometer entre a leitura e a gravação, pois elas são a mesma operação.

P: O que acontece quando duas transações alteram a mesma entidade com `@Version`?
- A segunda espera a primeira terminar
+ A segunda falha com erro de lock otimista, porque a versão no `where` não casa mais
- As duas gravam, e vence a última
- O Hibernate mescla as alterações
> A detecção é barata justamente porque ninguém espera: o preço é ter de repetir a operação.

P: Quando o bloqueio pessimista é preferível ao otimista?
+ Quando o conflito é frequente e a operação é curta, para evitar muitas tentativas desperdiçadas
- Sempre, por ser mais seguro
- Em leituras de relatório
- Quando a tabela não tem chave primária
> Com conflito frequente, o otimista vira um ciclo de falhas e repetições que custa mais que a espera.

P: Para que serve um cabeçalho `Idempotency-Key` em um endpoint de pagamento?
+ Para que o reenvio da mesma requisição devolva o mesmo resultado, sem cobrar de novo
- Para autenticar o cliente
- Para ordenar as requisições
- Para habilitar o cache HTTP
> É a defesa contra duplo clique, retry automático de cliente e instabilidade de rede.
```

---

## 8. PostgreSQL: o banco por dentro

Saber SQL é uma coisa; conhecer o banco que executa esse SQL é outra. Esta aula cobre o que o PostgreSQL tem de próprio e o que você precisa olhar quando algo vai mal.

### Subindo e explorando

```yaml title="docker-compose.yml"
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
volumes:
  pgdata:
```

```text title="comandos do psql que valem decorar"
\l            lista bancos          \d tabela     descreve a tabela
\dt           lista tabelas         \d+ tabela    com tamanhos e índices
\di           lista índices         \du           lista usuários
\x            saída vertical        \timing       mostra o tempo de cada consulta
\e            abre o editor         \copy (select …) to 'saida.csv' csv header
```

### Tipos que valem a pena

```sql title="psql — jsonb"
alter table produto add column atributos jsonb not null default '{}';

update produto set atributos = '{"voltagem":"220v","garantiaMeses":24}' where id = 1;

select nome, atributos->>'voltagem' as voltagem,
       atributos#>>'{dimensoes,altura}' as altura
from   produto
where  atributos @> '{"voltagem":"220v"}';

create index idx_produto_attrs on produto using gin (atributos);
```

```sql title="psql — array"
alter table produto add column tags text[] default '{}';
update produto set tags = array['oferta','novo'] where id = 1;
select * from produto where 'oferta' = any(tags);
select * from produto where tags && array['novo','usado'];     -- interseção
```

```sql title="psql — range com exclusão"
create table reserva (
  sala_id bigint,
  periodo tstzrange,
  exclude using gist (sala_id with =, periodo with &&)    -- impede sobreposição NO BANCO
);
```

```sql title="psql — busca textual"
alter table produto add column busca tsvector
  generated always as (to_tsvector('portuguese', nome || ' ' || coalesce(descricao, ''))) stored;
create index idx_produto_busca on produto using gin (busca);

select nome from produto where busca @@ plainto_tsquery('portuguese', 'caneca térmica');
```

### MVCC: por que existe o `VACUUM`

:::definicao MVCC
*Multiversion Concurrency Control*. Ao atualizar uma linha, o PostgreSQL **não** sobrescreve: cria uma versão nova e marca a antiga como morta. Isso permite leitura sem bloqueio — leitores nunca esperam escritores —, e é por isso que as versões mortas precisam ser recolhidas depois.
:::

```sql title="psql — quanto lixo há"
select relname,
       n_live_tup as vivas,
       n_dead_tup as mortas,
       round(100.0 * n_dead_tup / nullif(n_live_tup + n_dead_tup, 0), 1) as pct_morta,
       last_autovacuum
from   pg_stat_user_tables
order by n_dead_tup desc
limit 10;

vacuum (analyze) pedido;
reindex index concurrently idx_pedido_cliente;
```

### Diagnóstico ao vivo

```sql title="psql — o que está rodando agora"
select pid, state, wait_event_type, now() - query_start as duracao, left(query, 80)
from   pg_stat_activity
where  state <> 'idle' and pid <> pg_backend_pid()
order by duracao desc;
```

```sql title="psql — quem bloqueia quem"
select bloqueado.pid as bloqueado, bloqueador.pid as bloqueador,
       left(bloqueado.query, 60) as consulta_bloqueada
from   pg_stat_activity bloqueado
join   pg_stat_activity bloqueador on bloqueador.pid = any(pg_blocking_pids(bloqueado.pid));
```

```sql title="psql — tamanhos"
select relname,
       pg_size_pretty(pg_total_relation_size(relid)) as total,
       pg_size_pretty(pg_relation_size(relid))       as dados,
       pg_size_pretty(pg_indexes_size(relid))        as indices
from   pg_catalog.pg_statio_user_tables
order by pg_total_relation_size(relid) desc
limit 10;
```

:::aviso `pg_terminate_backend` é a última opção
`pg_cancel_backend(pid)` pede educadamente que a consulta pare. `pg_terminate_backend(pid)` derruba a conexão. Antes de qualquer um dos dois, entenda **por que** a consulta está lenta.
:::

### Usuário da aplicação com menor privilégio

```sql title="db/setup/usuario_app.sql"
create role loja_app login password 'trocar-em-producao';

grant connect on database loja to loja_app;
grant usage   on schema public to loja_app;
grant select, insert, update, delete on all tables    in schema public to loja_app;
grant usage, select                  on all sequences in schema public to loja_app;

alter default privileges in schema public
  grant select, insert, update, delete on tables to loja_app;

-- NÃO conceda: superuser, create, drop
```

### Backup

```bash title="terminal"
pg_dump -U loja -Fc loja > loja.dump                 # formato custom (recomendado)
pg_restore -U loja -d loja_restore --clean loja.dump
pg_dump -U loja --schema-only loja > esquema.sql     # só a estrutura
```

:::mapa Mapa mental
`jsonb`, arrays, ranges e busca textual resolvem no banco o que muita gente resolve mal no Java.
MVCC dá leitura sem bloqueio e exige `VACUUM`: acompanhe `n_dead_tup`.
`pg_stat_activity` e `pg_blocking_pids` respondem "o que está travado agora".
O usuário da aplicação **não** é superusuário.
:::

```quiz
P: Por que o PostgreSQL precisa de `VACUUM`?
+ Porque um `UPDATE` cria uma versão nova da linha e deixa a antiga morta, que precisa ser recolhida
- Porque o índice fica desordenado
- Porque o cache precisa ser limpo periodicamente
- Porque as estatísticas expiram
> É consequência direta do MVCC. O `autovacuum` faz isso sozinho, mas tabelas muito escritas podem precisar de ajuste.

P: Qual recurso impede, no próprio banco, que duas reservas da mesma sala se sobreponham?
- Uma `check` constraint
+ Uma restrição de exclusão com `exclude using gist` e o tipo `tstzrange`
- Um índice único em `(sala_id, periodo)`
- Um trigger `before insert`
> Índice único só detectaria períodos idênticos, não sobreposições parciais.

P: Você precisa saber qual consulta está bloqueando as outras agora. Onde olhar?
+ `pg_stat_activity` combinado com `pg_blocking_pids()`
- `pg_stat_statements`
- `EXPLAIN ANALYZE`
- O log da aplicação
> `pg_stat_statements` mostra o histórico agregado; para o instante atual, é `pg_stat_activity`.

P: Por que o usuário da aplicação não deve ser superusuário?
+ Porque uma falha de injeção ou um erro de código ganharia poder para apagar ou alterar o banco inteiro
- Porque superusuários são mais lentos
- Porque o Hibernate não funciona com superusuário
- Porque o pool de conexões limita privilégios
> É o princípio do menor privilégio: a conta tem exatamente as permissões de que precisa, e nada além.
```

---

## 9. Pool de conexões: o recurso mais escasso

Abrir uma conexão com o banco custa caro. O pool mantém algumas abertas e as empresta. Configurá-lo errado é uma das causas mais comuns de lentidão inexplicável.

:::analogia Analogia — os caixas do banco
Conexões são caixas abertos. Abrir um caixa novo demora. O pool mantém alguns prontos e forma uma fila quando todos estão ocupados. Mais caixas do que o gerente (o banco de dados) aguenta não acelera nada: só muda o lugar da fila.
:::

### Configuração do HikariCP

```yaml title="src/main/resources/application.yml"
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/loja?ApplicationName=loja-api
    username: ${DB_USER}
    password: ${DB_PASSWORD}
    hikari:
      maximum-pool-size: 10          # ① comece baixo
      minimum-idle: 2
      connection-timeout: 3000       # ② falha rápido quando o pool esgota
      idle-timeout: 600000
      max-lifetime: 1700000          # ③ menor que o timeout do banco ou do proxy
      leak-detection-threshold: 20000
      pool-name: loja-pool
```

```anotacao
maximum-pool-size: o limite real é o BANCO, não a aplicação. Oito instâncias com 10 conexões já são 80.
connection-timeout: esperar 30 s por conexão é pior que falhar em 3 s e devolver 503.
max-lifetime: conexões recicladas evitam o erro "connection closed" quando o banco ou o proxy derruba conexões antigas.
leak-detection-threshold: avisa no log quando alguém segura uma conexão por mais tempo que isso.
```

### Dimensionando

```sql title="psql"
show max_connections;                                  -- limite do servidor
select count(*) from pg_stat_activity;                 -- em uso agora
select usename, count(*) from pg_stat_activity group by 1;
```

:::aviso Pool grande deixa mais lento, não mais rápido
Um banco com 4 vCPUs não executa 200 consultas ao mesmo tempo: ele alterna entre elas, e a troca de contexto custa. Pools pequenos com fila costumam dar **mais** vazão do que pools grandes.
:::

### O sintoma clássico de vazamento

```text title="log"
HikariPool-1 - Connection is not available, request timed out after 3000ms.
HikariPool-1 - Pool stats (total=10, active=10, idle=0, waiting=7)
```

```java title="src/main/java/br/com/loja/exemplo/VazamentoDeConexao.java"
// ❌ chamada de rede dentro da transação: segura a conexão por segundos
@Transactional
public void ruim(Long id) {
    Pedido p = repo.buscar(id);
    gateway.cobrar(p);                       // a conexão fica presa aqui
    p.pagar();
}

// ❌ stream não fechado: a conexão nunca volta ao pool
public void tambemRuim() {
    Stream<Produto> s = repo.streamAllByAtivoTrue();
    s.forEach(this::processar);              // sem try-with-resources
}
```

```java title="src/main/java/br/com/loja/exemplo/Correto.java"
@Transactional(readOnly = true)
public void bom() {
    try (Stream<Produto> s = repo.streamAllByAtivoTrue()) {
        s.forEach(this::processar);
    }
}
```

### Métricas do pool

```yaml title="src/main/resources/application.yml"
management:
  endpoints.web.exposure.include: health,metrics,prometheus
```

```text title="métricas que importam"
hikaricp_connections_active     quantas estão em uso
hikaricp_connections_idle       quantas estão livres
hikaricp_connections_pending    quantas threads estão ESPERANDO  ← o sinal de alerta
hikaricp_connections_timeout_total  quantas desistiram
hikaricp_connections_usage_seconds  por quanto tempo cada uma fica emprestada
```

:::dica A métrica que diz tudo
`hikaricp_connections_pending` acima de zero de forma constante significa uma de duas coisas: o pool está pequeno **ou** as transações estão longas demais. Antes de aumentar o pool, olhe o tempo de uso.
:::

### Configuração em lote e no Hibernate

```yaml title="src/main/resources/application.yml"
spring:
  jpa:
    properties:
      hibernate:
        jdbc.batch_size: 50
        order_inserts: true
        order_updates: true
    open-in-view: false        # DESLIGUE: senão a conexão fica presa até a resposta ser escrita
```

:::erro `open-in-view` ligado
É o padrão histórico do Boot. Com ele, a sessão (e a conexão) permanece aberta até a serialização da resposta terminar. Isso **esconde** problemas de N+1 e segura o recurso mais escasso do sistema por mais tempo que o necessário.
:::

:::mapa Mapa mental
Conexão é caro e escasso: o pool existe para reaproveitar, não para multiplicar.
Pool pequeno com fila costuma render mais que pool grande.
Nada de rede dentro de transação; todo `Stream` em `try-with-resources`.
Acompanhe `pending` e `usage`: eles dizem se o problema é tamanho ou duração.
`open-in-view: false`, sempre.
:::

```quiz
P: `hikaricp_connections_pending` está constantemente em 8. Qual é a primeira investigação?
+ Quanto tempo cada conexão fica emprestada: transações longas são a causa mais comum
- Aumentar `maximum-pool-size` imediatamente
- Reiniciar o banco
- Trocar o driver JDBC
> Aumentar o pool sem entender a duração apenas transfere a fila para dentro do banco.

P: Por que `max-lifetime` deve ser menor que o tempo limite de conexão do banco ou do proxy?
+ Para o pool reciclar a conexão antes que o outro lado a derrube, evitando erros intermitentes
- Para liberar memória da aplicação
- Para forçar reconexão a cada requisição
- Porque o HikariCP exige esse valor
> O sintoma típico é "connection reset" esporádico em horários de baixo tráfego.

P: Qual é o efeito de `open-in-view: true`?
- Melhora o desempenho das consultas
+ Mantém a sessão e a conexão abertas até a resposta ser serializada, escondendo N+1
- Habilita o cache de segundo nível
- Permite transações distribuídas
> Com ele desligado, um acesso preguiçoso fora da transação falha explicitamente — o que é melhor do que falhar silenciosamente em desempenho.

P: Por que um pool muito grande pode reduzir a vazão?
+ Porque o banco tem CPU e disco limitados, e excesso de concorrência aumenta troca de contexto e contenção
- Porque o HikariCP limita o número de threads
- Porque o driver JDBC serializa as chamadas
- Porque o Spring sincroniza o acesso ao pool
> Esse é o raciocínio por trás das recomendações de pools pequenos mesmo em aplicações grandes.
```

---

## 10. JDBC e `JdbcClient`

Antes do ORM, o acesso direto. Vale conhecer porque é o que roda por baixo de tudo, e porque para relatório e carga em lote ele continua sendo a melhor ferramenta.

### JDBC puro: por que ninguém escreve mais assim

```java title="src/main/java/br/com/loja/legado/ProdutoJdbcPuro.java"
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

Quinze linhas para uma consulta trivial, e um `try-with-resources` esquecido vaza conexão.

### `JdbcClient`: a forma atual

```java title="src/main/java/br/com/loja/produto/ProdutoJdbcRepository.java"
@Repository
public class ProdutoJdbcRepository {

    private final JdbcClient jdbc;

    public ProdutoJdbcRepository(JdbcClient jdbc) { this.jdbc = jdbc; }

    public List<Produto> porCategoria(Long categoriaId) {
        return jdbc.sql("select id, nome, preco from produto where categoria_id = :cat and ativo")
                   .param("cat", categoriaId)
                   .query(Produto.class)                  // ① mapeia coluna → componente do record
                   .list();
    }

    public Optional<Produto> porId(Long id) {
        return jdbc.sql("select id, nome, preco from produto where id = :id")
                   .param("id", id)
                   .query(Produto.class)
                   .optional();                           // ② vazio em vez de exceção
    }

    public long contarAtivos() {
        return jdbc.sql("select count(*) from produto where ativo").query(Long.class).single();
    }

    public int inativar(Long id) {
        return jdbc.sql("update produto set ativo = false where id = :id").param("id", id).update();
    }
}
```

:::nota Disponibilidade
`JdbcClient` chegou no Spring Framework 6.1. Em bases anteriores, o equivalente é `NamedParameterJdbcTemplate`.
:::

### Mapeamento manual quando as colunas não batem

```java title="src/main/java/br/com/loja/pedido/PedidoJdbcRepository.java"
private static final RowMapper<PedidoResumo> RESUMO = (rs, i) -> new PedidoResumo(
    rs.getLong("id"),
    rs.getString("cliente"),
    StatusPedido.valueOf(rs.getString("status")),
    rs.getBigDecimal("total"),
    rs.getObject("criado_em", OffsetDateTime.class).toInstant());

public List<PedidoResumo> resumo() {
    return jdbc.sql("""
            select p.id, c.nome as cliente, p.status, t.total, p.criado_em
            from   pedido p
            join   cliente c      on c.id = p.cliente_id
            join   pedido_total t on t.id = p.id
            order  by p.criado_em desc
            limit  50
            """)
        .query(RESUMO)
        .list();
}
```

### Chave gerada e `RETURNING`

```java title="src/main/java/br/com/loja/produto/ProdutoJdbcRepository.java"
public Long inserir(Produto p) {
    var keys = new GeneratedKeyHolder();
    jdbc.sql("insert into produto (sku, nome, preco, categoria_id) values (:sku, :nome, :preco, :cat)")
        .param("sku", p.sku()).param("nome", p.nome())
        .param("preco", p.preco()).param("cat", p.categoriaId())
        .update(keys);
    return keys.getKeyAs(Long.class);
}

public Long inserirComReturning(Produto p) {          // PostgreSQL: mais simples
    return jdbc.sql("""
            insert into produto (sku, nome, preco, categoria_id)
            values (:sku, :nome, :preco, :cat)
            returning id
            """)
        .param("sku", p.sku()).param("nome", p.nome())
        .param("preco", p.preco()).param("cat", p.categoriaId())
        .query(Long.class).single();
}
```

### Lote: de 10 segundos para 200 milissegundos

```java title="src/main/java/br/com/loja/carga/CargaRepository.java"
@Repository
public class CargaRepository {

    private final JdbcTemplate jdbcTemplate;
    public CargaRepository(JdbcTemplate jdbcTemplate) { this.jdbcTemplate = jdbcTemplate; }

    public void inserirTodos(List<Produto> produtos) {
        jdbcTemplate.batchUpdate(
            "insert into produto (sku, nome, preco, categoria_id) values (?, ?, ?, ?)",
            produtos,
            500,                                                   // tamanho do lote
            (ps, p) -> {
                ps.setString(1, p.sku());
                ps.setString(2, p.nome());
                ps.setBigDecimal(3, p.preco());
                ps.setLong(4, p.categoriaId());
            });
    }
}
```

```text title="jdbc url"
jdbc:postgresql://localhost:5432/loja?reWriteBatchedInserts=true
```

Esse parâmetro faz o driver juntar vários `INSERT` em um só comando com várias tuplas. O ganho em carga costuma ser grande.

### Resultado grande sem estourar a memória

```java title="src/main/java/br/com/loja/exportacao/ExportacaoRepository.java"
public void exportar(Writer saida) {
    jdbcTemplate.setFetchSize(500);                   // não traz tudo de uma vez
    jdbcTemplate.query("select id, nome, preco from produto", rs -> {
        while (rs.next()) {
            saida.write("%d;%s;%s%n".formatted(rs.getLong(1), rs.getString(2), rs.getBigDecimal(3)));
        }
        return null;
    });
}
```

### A hierarquia de exceções

```java title="src/main/java/br/com/loja/produto/ProdutoService.java"
try {
    repo.inserir(produto);
} catch (DuplicateKeyException e) {            // violou unique
    throw new SkuJaCadastrado(produto.sku());
} catch (DataIntegrityViolationException e) {  // violou FK, check ou not null
    throw new DadosInvalidos("verifique categoria e preço");
} catch (CannotAcquireLockException e) {       // deadlock ou timeout de lock
    throw new TenteNovamente();
} catch (DataAccessException e) {              // raiz de todas, não verificada
    throw new FalhaDePersistencia(e);
}
```

O Spring traduz os códigos de erro de cada banco para essa hierarquia: o seu código não depende do fornecedor.

### Quando preferir JDBC ao ORM

| Caso | Escolha |
| --- | --- |
| CRUD por entidade, com relacionamentos | **JPA / Spring Data** |
| Relatório com joins, janelas e agregações | **JDBC** (ou view no banco) |
| Carga de milhares de linhas | **JDBC em lote** |
| Recursos específicos do banco (`jsonb`, CTE, `LATERAL`) | **JDBC** ou query nativa |
| Leitura muito sensível a desempenho | **JDBC** com projeção enxuta |

Os dois convivem no mesmo projeto: JPA para o domínio, JDBC para relatório e carga.

:::mapa Mapa mental
`JdbcClient` é SQL explícito com segurança: parâmetros nomeados, mapeamento automático, recursos fechados.
Lote mais `reWriteBatchedInserts` é a diferença entre segundos e minutos em carga.
`fetchSize` evita trazer um milhão de linhas para a memória.
`DataAccessException` isola o seu código das particularidades de cada banco.
:::

```quiz
P: Qual é a vantagem central de `JdbcClient` sobre JDBC puro?
+ Fecha recursos, usa parâmetros nomeados e mapeia o resultado, sem abrir mão do SQL explícito
- Gera o SQL automaticamente a partir das entidades
- Dispensa transações
- Faz cache das consultas
> É a opção certa quando você quer controlar o SQL e não quer repetir o cerimonial do JDBC.

P: O que `reWriteBatchedInserts=true` faz no driver do PostgreSQL?
+ Junta vários `INSERT` do lote em um único comando com várias tuplas
- Ativa o commit automático
- Reordena as colunas
- Comprime os dados em trânsito
> É uma das otimizações de maior impacto em cargas em massa, e custa apenas um parâmetro na URL.

P: Para que serve `setFetchSize(500)` em uma exportação de milhões de linhas?
- Limita o resultado a 500 linhas
+ Faz o driver trazer as linhas em blocos, em vez de carregar tudo na memória
- Divide a consulta em 500 transações
- Define o tamanho do lote de escrita
> Sem isso, o driver pode materializar o resultado inteiro antes de devolver a primeira linha.

P: Qual exceção o Spring lança quando um `insert` viola um índice `unique`?
- `SQLException`
+ `DuplicateKeyException`, subclasse de `DataIntegrityViolationException`
- `IllegalStateException`
- `OptimisticLockingFailureException`
> A tradução para essa hierarquia é o que torna o código independente do banco usado.
```

---

## 11. JPA: entidades e mapeamento

Agora o mapeamento objeto-relacional. A JPA é a especificação; o Hibernate é a implementação que o Boot usa. Esta aula cobre o mapeamento de uma entidade bem feita.

### Entidade completa, anotação por anotação

```java title="src/main/java/br/com/loja/produto/Produto.java"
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
    private BigDecimal preco;                        // ① nunca double para dinheiro

    @Enumerated(EnumType.STRING)                     // ② STRING, nunca ORDINAL
    @Column(nullable = false, length = 20)
    private Situacao situacao = Situacao.ATIVO;

    @Column(name = "criado_em", nullable = false, updatable = false)
    private Instant criadoEm;

    @Lob @Basic(fetch = FetchType.LAZY)
    private String descricao;                        // ③ texto grande só quando pedido

    @Transient
    private BigDecimal precoComDesconto;             // ④ não vai para o banco

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "categoria_id", nullable = false,
                foreignKey = @ForeignKey(name = "fk_produto_categoria"))
    private Categoria categoria;

    protected Produto() {}                           // ⑤ exigido pela JPA

    public Produto(String sku, String nome, BigDecimal preco, Categoria categoria) {
        this.sku = sku; this.nome = nome; this.preco = preco; this.categoria = categoria;
    }

    @PrePersist
    void aoCriar() { this.criadoEm = Instant.now(); }
}
```

:::erro `@Enumerated(EnumType.ORDINAL)` é uma bomba-relógio
O padrão da JPA grava o **índice** do enum. Inserir um valor novo no meio da enumeração muda o significado de todas as linhas já gravadas. Sempre `EnumType.STRING`.
:::

### Estratégias de geração de id

| Estratégia | Como funciona | Observação |
| --- | --- | --- |
| `IDENTITY` | Auto-incremento do banco | Simples; **desabilita batch de inserts** |
| `SEQUENCE` | Sequence com cache | **Melhor desempenho** em carga; recomendada no PostgreSQL |
| `TABLE` | Tabela de contadores | Portável e lento; evite |
| `AUTO` | O provedor escolhe | Imprevisível entre bancos |

```java title="src/main/java/br/com/loja/produto/Produto.java"
@Id
@GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "produto_seq")
@SequenceGenerator(name = "produto_seq", sequenceName = "produto_id_seq", allocationSize = 50)
private Long id;
```

:::bastidor Por que `IDENTITY` impede o lote
Com auto-incremento, o Hibernate precisa do id **imediatamente** depois de cada `insert` — e, para isso, precisa executá-los um a um. Com `SEQUENCE` e `allocationSize`, ele reserva 50 ids de uma vez e pode agrupar as instruções.
:::

### `equals` e `hashCode`

```java title="src/main/java/br/com/loja/produto/Produto.java"
@Override
public boolean equals(Object o) {
    if (this == o) return true;
    if (!(o instanceof Produto outro)) return false;    // instanceof lida bem com proxies
    return id != null && id.equals(outro.id);
}

@Override
public int hashCode() {
    return getClass().hashCode();                        // constante: seguro antes de o id existir
}
```

:::erro Nunca use `@Data` do Lombok em entidade
O `equals`/`hashCode` gerado percorre todos os campos, inclusive relacionamentos. Em relação bidirecional isso dá `StackOverflowError`; em relação preguiçosa, dispara consultas inesperadas.
:::

### `@Embeddable`: agrupar colunas sem criar tabela

```java title="src/main/java/br/com/loja/cliente/Endereco.java"
@Embeddable
public record Endereco(String logradouro,
                       String numero,
                       String cidade,
                       @Column(length = 2) String uf,
                       @Column(length = 8) String cep) {}
```

```java title="src/main/java/br/com/loja/cliente/Cliente.java"
@Entity
public class Cliente {

    @Embedded
    private Endereco cobranca;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "logradouro", column = @Column(name = "entrega_logradouro")),
        @AttributeOverride(name = "cep",        column = @Column(name = "entrega_cep"))
    })
    private Endereco entrega;
}
```

### Herança

```java title="src/main/java/br/com/loja/pagamento/Pagamento.java"
@Entity
@Inheritance(strategy = InheritanceType.SINGLE_TABLE)
@DiscriminatorColumn(name = "tipo")
public abstract class Pagamento {
    @Id @GeneratedValue private Long id;
    private BigDecimal valor;
}

@Entity @DiscriminatorValue("CARTAO")
class PagamentoCartao extends Pagamento { private String bandeira; private int parcelas; }

@Entity @DiscriminatorValue("PIX")
class PagamentoPix extends Pagamento { private String chave; }
```

| Estratégia | Tabelas | Prós | Contras |
| --- | --- | --- | --- |
| `SINGLE_TABLE` | 1 | Rápida, sem join | Colunas das subclasses aceitam nulo |
| `JOINED` | 1 por classe | Normalizada | Join em toda consulta |
| `TABLE_PER_CLASS` | 1 por concreta | Sem join na subclasse | Consulta polimórfica usa `UNION` |

### Auditoria automática

```java title="src/main/java/br/com/loja/comum/EntidadeAuditavel.java"
@MappedSuperclass
@EntityListeners(AuditingEntityListener.class)
public abstract class EntidadeAuditavel {

    @CreatedDate     @Column(updatable = false) private Instant criadoEm;
    @LastModifiedDate                            private Instant atualizadoEm;
    @CreatedBy       @Column(updatable = false) private String criadoPor;
    @LastModifiedBy                              private String atualizadoPor;
}
```

```java title="src/main/java/br/com/loja/config/AuditoriaConfig.java"
@Configuration
@EnableJpaAuditing
class AuditoriaConfig {

    @Bean
    AuditorAware<String> auditor() {
        return () -> Optional.ofNullable(SecurityContextHolder.getContext().getAuthentication())
                             .map(Authentication::getName);          // integra com a Fase 6
    }
}
```

:::mapa Mapa mental
`@Entity` descreve a tabela; `@Column` descreve a coluna; o banco continua sendo a fonte da verdade (`ddl-auto: validate`).
`EnumType.STRING`, `BigDecimal` para dinheiro, `Instant` para tempo.
`equals`/`hashCode` por id, com `hashCode` constante — e nunca `@Data`.
`SEQUENCE` em vez de `IDENTITY` quando houver carga em lote.
:::

```quiz
P: Por que `@Enumerated(EnumType.STRING)` em vez do padrão?
+ Porque o padrão grava o índice, e inserir um valor no meio do enum muda o significado dos dados já gravados
- Porque `STRING` ocupa menos espaço
- Porque `ORDINAL` não funciona no PostgreSQL
- Porque o Hibernate exige
> É um erro que só aparece meses depois, quando alguém acrescenta um status no meio da lista.

P: Por que `GenerationType.IDENTITY` impede o agrupamento de inserts?
+ Porque o Hibernate precisa do id gerado logo após cada insert, o que o obriga a executá-los um a um
- Porque o PostgreSQL não suporta lote
- Porque o pool de conexões limita o lote
- Porque `IDENTITY` abre uma transação por linha
> Com `SEQUENCE` e `allocationSize`, os ids são reservados antecipadamente e o lote funciona.

P: Qual é o problema de `@Data` do Lombok em uma entidade?
- Ele não gera getters para campos `private`
+ O `equals`/`hashCode` gerado percorre relacionamentos, causando recursão ou consultas inesperadas
- Ele conflita com `@Entity`
- Ele impede o uso de `@Id`
> Em entidades, prefira `equals`/`hashCode` escritos à mão, baseados no identificador.

P: Para que serve `@Transient` em um campo de entidade?
+ Para o campo existir no objeto mas não ser mapeado para nenhuma coluna
- Para marcar o campo como somente leitura
- Para carregar o campo preguiçosamente
- Para criptografar o valor
> É útil para valores calculados que só fazem sentido em memória, como um preço com desconto aplicado.
```

---

## 12. Relacionamentos na JPA

Relacionamento mal mapeado é a origem de consultas misteriosas, memória alta e dados órfãos. Esta aula cobre os quatro tipos, o lado dono e os métodos de conveniência.

### `@ManyToOne`: o mais comum

```java title="src/main/java/br/com/loja/pedido/Pedido.java"
@Entity
@Table(name = "pedido")
public class Pedido {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)     // ① LAZY sempre
    @JoinColumn(name = "cliente_id")
    private Cliente cliente;
}
```

:::erro O padrão de `@ManyToOne` é EAGER, e isso é quase sempre errado
Carregar um pedido traz o cliente junto, mesmo quando você só queria o total. Em uma lista de 100 pedidos, são 100 consultas extras. **Marque `LAZY` em todo `@ManyToOne` e `@OneToOne`** e carregue sob demanda com `join fetch`.
:::

| Anotação | Padrão de carregamento | O que usar |
| --- | --- | --- |
| `@ManyToOne` | EAGER | **LAZY** |
| `@OneToOne` | EAGER | **LAZY** |
| `@OneToMany` | LAZY | LAZY (já correto) |
| `@ManyToMany` | LAZY | LAZY (já correto) |

### `@OneToMany` com cascata e remoção de órfãos

```java title="src/main/java/br/com/loja/pedido/Pedido.java"
@OneToMany(mappedBy = "pedido",                   // ① o DONO é o outro lado
           cascade = CascadeType.ALL,             // ② salvar o pedido salva os itens
           orphanRemoval = true)                  // ③ item removido da lista é apagado
private List<ItemPedido> itens = new ArrayList<>();

// métodos de conveniência: mantêm os DOIS lados em sincronia
public void adicionar(Produto produto, int quantidade) {
    ItemPedido item = new ItemPedido(this, produto, quantidade, produto.getPreco());
    itens.add(item);
}

public void remover(ItemPedido item) {
    itens.remove(item);
    item.setPedido(null);
}

public List<ItemPedido> getItens() { return Collections.unmodifiableList(itens); }
```

```anotacao
mappedBy: diz que a FK está na tabela do outro lado. Sem isso, o Hibernate criaria uma tabela de ligação.
cascade = ALL: inclui PERSIST, MERGE, REMOVE, REFRESH e DETACH. Use com cuidado em relações que não são de composição.
orphanRemoval: diferente de cascade REMOVE — apaga o filho quando ele sai da coleção, não só quando o pai é apagado.
getItens: devolver a lista interna permite que alguém a altere por fora, furando os métodos de conveniência.
```

:::definicao Lado dono
O lado dono é o que tem a coluna de chave estrangeira. **Só ele** é considerado na hora de gravar. Alterar apenas o lado inverso (a coleção) sem ajustar o dono resulta em mudança que não vai para o banco — daí os métodos de conveniência.
:::

### `@OneToOne`

```java title="src/main/java/br/com/loja/usuario/Perfil.java"
@Entity
public class Perfil {

    @Id
    private Long id;                     // mesma PK do usuário

    @MapsId                              // ① a PK é também FK
    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    private String bio;
}
```

:::aviso `@OneToOne` com LAZY no lado inverso não funciona bem
Se o `Usuario` tem `@OneToOne(mappedBy = "usuario", fetch = LAZY) Perfil perfil`, o Hibernate precisa saber se existe perfil para decidir entre proxy e `null` — e acaba consultando mesmo assim. Com `@MapsId` no lado dono, como acima, o problema desaparece.
:::

### `@ManyToMany` e quando evitá-lo

```java title="src/main/java/br/com/loja/produto/Produto.java"
@ManyToMany
@JoinTable(name = "produto_tag",
    joinColumns = @JoinColumn(name = "produto_id"),
    inverseJoinColumns = @JoinColumn(name = "tag_id"))
private Set<Tag> tags = new HashSet<>();          // Set, não List
```

```java title="src/main/java/br/com/loja/matricula/Matricula.java"
// quando a relação tem atributos, ela vira entidade
@Entity
public class Matricula {

    @EmbeddedId
    private MatriculaId id;

    @MapsId("alunoId") @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "aluno_id") private Aluno aluno;

    @MapsId("turmaId") @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "turma_id") private Turma turma;

    private LocalDate dataMatricula;
    private BigDecimal nota;
}
```

```java title="src/main/java/br/com/loja/matricula/MatriculaId.java"
@Embeddable
public record MatriculaId(Long alunoId, Long turmaId) implements Serializable {}
```

:::dica `Set` em vez de `List` em `@ManyToMany`
Com `List`, o Hibernate apaga todas as linhas da tabela de ligação e reinsere a cada alteração. Com `Set`, ele faz apenas o `delete` ou `insert` necessário.
:::

### Chave composta em relação 1:N

```java title="src/main/java/br/com/loja/pedido/ItemPedido.java"
@Entity
@Table(name = "item_pedido")
public class ItemPedido {

    @EmbeddedId
    private ItemPedidoId id;

    @MapsId("pedidoId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pedido_id")
    private Pedido pedido;

    @MapsId("produtoId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "produto_id")
    private Produto produto;

    private int quantidade;

    @Column(name = "preco_unitario", nullable = false, precision = 12, scale = 2)
    private BigDecimal precoUnitario;

    protected ItemPedido() {}

    ItemPedido(Pedido pedido, Produto produto, int quantidade, BigDecimal preco) {
        this.id = new ItemPedidoId(pedido.getId(), produto.getId());
        this.pedido = pedido;
        this.produto = produto;
        this.quantidade = quantidade;
        this.precoUnitario = preco;
    }

    public BigDecimal subtotal() {
        return precoUnitario.multiply(BigDecimal.valueOf(quantidade));
    }
}
```

### Cascata: o que cada valor faz

| Valor | Efeito |
| --- | --- |
| `PERSIST` | Salvar o pai salva os filhos novos |
| `MERGE` | Atualizar o pai atualiza os filhos |
| `REMOVE` | Apagar o pai apaga os filhos |
| `REFRESH` | Recarregar o pai recarrega os filhos |
| `DETACH` | Desanexar o pai desanexa os filhos |
| `ALL` | Todos os acima |

:::aviso Cascata só em composição
Pedido e itens: o item não existe sem o pedido, então `ALL` faz sentido. Produto e categoria: a categoria existe sozinha, e `CascadeType.REMOVE` ali apagaria a categoria ao apagar um produto.
:::

:::mapa Mapa mental
Todo `@ManyToOne` e `@OneToOne` em **LAZY**.
`mappedBy` marca o lado inverso; quem grava é o **dono** (quem tem a FK).
Métodos de conveniência mantêm os dois lados coerentes — e a coleção exposta é imutável.
`cascade` e `orphanRemoval` só onde há composição real.
`Set` em `@ManyToMany`; relação com atributos vira entidade.
:::

```quiz
P: Você adiciona um item à lista `pedido.getItens()` e salva o pedido, mas o item não aparece no banco. Qual é a causa provável?
+ O lado dono (`item.pedido`) não foi preenchido: a FK está na tabela do item
- Faltou `@Transactional`
- Faltou `flush()`
- A cascata está configurada errada
> É exatamente o problema que os métodos de conveniência resolvem, preenchendo os dois lados.

P: Por que marcar `@ManyToOne(fetch = LAZY)` se o padrão já funciona?
+ Porque o padrão é EAGER e carrega o relacionamento em toda consulta, mesmo quando não é usado
- Porque LAZY é mais seguro em transações
- Porque EAGER não funciona com `@JoinColumn`
- Porque LAZY evita `NullPointerException`
> Em listas, o EAGER se transforma em uma consulta extra por linha.

P: Qual é a diferença entre `CascadeType.REMOVE` e `orphanRemoval = true`?
+ `REMOVE` apaga os filhos quando o pai é apagado; `orphanRemoval` também apaga quando o filho sai da coleção
- São sinônimos
- `orphanRemoval` só funciona em `@ManyToMany`
- `REMOVE` não apaga nada no banco
> `orphanRemoval` é o que permite `pedido.getItens().remove(item)` resultar em `delete`.

P: Por que preferir `Set` a `List` em `@ManyToMany`?
+ Porque com `List` o Hibernate reescreve todas as linhas da tabela de ligação a cada alteração
- Porque `List` não aceita `@JoinTable`
- Porque `Set` preserva a ordem
- Porque `List` exige `@OrderColumn` obrigatoriamente
> Em uma relação com centenas de associações, a diferença é visível.
```

---

## 13. Hibernate: contexto de persistência e dirty checking

O Hibernate não é "um gerador de SQL": ele mantém um cache de objetos durante a transação e decide sozinho o que gravar. Entender esse mecanismo explica comportamentos que parecem mágica.

:::definicao Contexto de persistência
Um mapa de entidades gerenciadas, vivo durante a transação. Cada entidade carregada entra nele; ao confirmar, o Hibernate compara o estado atual com o original e emite os `UPDATE` necessários. É o **cache de primeiro nível**.
:::

### Os quatro estados

:::fluxo O ciclo de vida de uma entidade
Transient | new, sem id
Managed | persist ou find
Detached | fora da transação
Removed | remove
Gone | após o commit
:::

```java title="src/main/java/br/com/loja/exemplo/EstadosDaEntidade.java"
Produto p = new Produto("SKU-1", "Caneca", new BigDecimal("19.90"), categoria);  // TRANSIENT
em.persist(p);                                   // MANAGED: agora está no contexto
em.detach(p);                                    // DETACHED: mudanças não são mais salvas
Produto q = em.merge(p);                         // volta a ser gerenciada — q é gerenciada, p NÃO
em.remove(q);                                    // REMOVED: será apagada no flush
```

### Dirty checking: o `save` que você não precisa chamar

```java title="src/main/java/br/com/loja/produto/ProdutoService.java"
@Transactional
public void aumentarPreco(Long id, BigDecimal percentual) {
    Produto p = repo.findById(id).orElseThrow();        // ① entra no contexto
    p.setPreco(p.getPreco().multiply(percentual));      // ② só mudou o objeto em memória
    // ③ não existe repo.save(): o UPDATE sai no commit
}
```

```text title="log do Hibernate"
select p1_0.id, p1_0.nome, p1_0.preco … from produto p1_0 where p1_0.id=?
update produto set preco=? where id=?
```

:::bastidor Como o Hibernate sabe o que mudou
Ao carregar a entidade, ele guarda uma cópia dos valores (*snapshot*). No `flush`, compara campo a campo. Por isso entidades com dezenas de campos e coleções grandes tornam o `flush` mais caro — e por isso `readOnly = true` ajuda: ele pula essa comparação.
:::

### `flush` e ordem das instruções

```java title="src/main/java/br/com/loja/exemplo/Flush.java"
@Transactional
public void exemplo() {
    Produto p = repo.findById(1L).orElseThrow();
    p.setNome("novo nome");

    long total = repo.count();     // ① o Hibernate dá FLUSH antes da consulta, para ela ver a mudança

    em.flush();                    // ② forçar manualmente: raramente necessário
    em.clear();                    // ③ esvazia o contexto (útil em lote)
}
```

### Vendo o SQL

```yaml title="src/main/resources/application.yml"
spring:
  jpa:
    properties:
      hibernate:
        format_sql: true
        highlight_sql: true
        generate_statistics: true
logging:
  level:
    org.hibernate.SQL: DEBUG
    org.hibernate.orm.jdbc.bind: TRACE      # valores dos parâmetros (o nome varia por versão)
    org.hibernate.stat: DEBUG
```

```text title="estatísticas de uma requisição"
Session Metrics { 7 JDBC statements, 0 L2C hit, 12 entities loaded, 3 entities updated }
```

:::dica O número que importa
`JDBC statements` por requisição é a métrica de ouro. Se uma listagem de 20 itens dispara 21 instruções, você achou um N+1 (próxima aula).
:::

### `ddl-auto`: o que usar onde

| Valor | Efeito | Onde |
| --- | --- | --- |
| `none` | Não mexe no esquema | **Produção** (com Flyway) |
| `validate` | Confere se o esquema bate com as entidades | **Produção e homologação** |
| `update` | Tenta alterar o esquema | Protótipo local, nunca em produção |
| `create` / `create-drop` | Recria do zero | Testes |

```yaml title="src/main/resources/application.yml"
spring:
  jpa:
    hibernate.ddl-auto: validate      # o Flyway cria; o Hibernate apenas confere
    open-in-view: false
```

:::erro `ddl-auto: update` em produção
Ele nunca apaga nem renomeia nada, então o esquema acumula colunas mortas e divergências silenciosas entre ambientes. Pior: a alteração acontece na subida, sem revisão e sem registro.
:::

### Carga em lote

```yaml title="src/main/resources/application.yml"
spring:
  jpa:
    properties:
      hibernate:
        jdbc.batch_size: 50
        order_inserts: true
        order_updates: true
        batch_versioned_data: true
```

```java title="src/main/java/br/com/loja/carga/ImportacaoJpaService.java"
@Transactional
public void importar(List<Produto> produtos) {
    for (int i = 0; i < produtos.size(); i++) {
        em.persist(produtos.get(i));
        if (i % 50 == 0) {
            em.flush();      // envia o lote
            em.clear();      // ① sem isto, o contexto cresce até estourar a memória
        }
    }
}
```

Lembre: com `GenerationType.IDENTITY`, o lote **não** funciona (aula 11).

### Soft delete

```java title="src/main/java/br/com/loja/produto/Produto.java"
@Entity
@SQLDelete(sql = "update produto set excluido_em = now() where id = ?")
@SQLRestriction("excluido_em is null")        // em versões anteriores: @Where(clause = …)
public class Produto {
    private Instant excluidoEm;
}
```

:::nota O nome da anotação mudou
`@Where` foi substituída por `@SQLRestriction` em versões recentes do Hibernate. Confira qual vale na sua.
:::

:::mapa Mapa mental
O contexto de persistência é um cache por transação; entidade carregada é entidade vigiada.
Alterar um objeto gerenciado **é** o update: `save` é redundante.
`generate_statistics` e a contagem de instruções por requisição revelam quase todo problema de desempenho.
`validate` em produção, `create-drop` em teste, `update` nunca.
:::

```quiz
P: Por que alterar um objeto carregado dentro de `@Transactional` grava no banco sem chamar `save`?
+ Porque a entidade está gerenciada, e o Hibernate compara o estado atual com o original no commit
- Porque o Spring Data chama `save` automaticamente
- Porque o setter dispara um `UPDATE` imediato
- Porque o objeto está em cache de segundo nível
> É o *dirty checking*. Ele também explica por que alterar uma entidade "por acidente" grava sem querer.

P: Em uma carga de 100.000 registros, por que `em.clear()` periódico é necessário?
+ Porque o contexto de persistência guarda todas as entidades gerenciadas e consome memória sem parar
- Porque o banco limita o número de inserts por transação
- Porque `flush` não funciona sem `clear`
- Porque o lote exige contexto vazio
> Sem `clear`, o *dirty checking* também passa a comparar dezenas de milhares de objetos a cada flush.

P: Qual é o valor correto de `ddl-auto` em produção quando se usa Flyway?
- `update`
+ `validate` (ou `none`)
- `create`
- `create-drop`
> `validate` ainda dá um ganho: a aplicação não sobe se o esquema divergir das entidades.

P: Para que serve `readOnly = true` do ponto de vista do Hibernate?
+ Ele desliga o *dirty checking*, evitando a comparação de estado no flush
- Ele impede a abertura de transação
- Ele ativa o cache de segundo nível
- Ele força o uso de projeções
> Em consultas que carregam muitas entidades, a diferença aparece no tempo de resposta.
```

---

## 14. O problema N+1: diagnóstico e correção

É o problema de desempenho mais comum em aplicações com ORM, e o mais fácil de não perceber: tudo funciona, só fica lento quando os dados crescem.

### Reproduzindo

```java title="src/main/java/br/com/loja/pedido/PedidoController.java"
@GetMapping("/api/pedidos")
List<Map<String, String>> listar() {
    return repo.findAll().stream()                                  // ① 1 consulta
        .map(p -> Map.of("pedido", p.getId().toString(),
                         "cliente", p.getCliente().getNome()))      // ② + N consultas
        .toList();
}
```

```text title="log"
select p1_0.id, p1_0.cliente_id, p1_0.status … from pedido p1_0
select c1_0.id, c1_0.nome … from cliente c1_0 where c1_0.id=?
select c1_0.id, c1_0.nome … from cliente c1_0 where c1_0.id=?
select c1_0.id, c1_0.nome … from cliente c1_0 where c1_0.id=?
…
Session Metrics { 21 JDBC statements }
```

:::definicao N+1
Uma consulta para trazer a lista (1) e mais uma consulta para cada item da lista (N), em vez de uma consulta só. Com 20 pedidos são 21 idas ao banco; com 2.000, são 2.001.
:::

### Como detectar antes do cliente

```yaml title="src/main/resources/application.yml"
spring:
  jpa:
    properties:
      hibernate.generate_statistics: true
logging.level.org.hibernate.stat: DEBUG
```

```java title="src/test/java/br/com/loja/pedido/NMaisUmTest.java"
@DataJpaTest
class NMaisUmTest {

    @Autowired PedidoRepository repo;
    @Autowired EntityManagerFactory emf;

    @Test
    void listagemNaoDeveDispararConsultaPorLinha() {
        Statistics stats = emf.unwrap(SessionFactory.class).getStatistics();
        stats.clear();

        repo.todosComCliente().forEach(p -> p.getCliente().getNome());

        assertThat(stats.getPrepareStatementCount())
            .as("consultas disparadas")
            .isLessThanOrEqualTo(2);              // trava o N+1 no CI
    }
}
```

:::dica Um teste que conta consultas vale mais que uma revisão de código
Ele falha no CI assim que alguém introduzir um acesso preguiçoso dentro de um laço.
:::

### Correção 1 — `join fetch`

```java title="src/main/java/br/com/loja/pedido/PedidoRepository.java"
@Query("select p from Pedido p join fetch p.cliente")
List<Pedido> todosComCliente();
```

```text title="log"
select p1_0.id, …, c1_0.id, c1_0.nome … from pedido p1_0 join cliente c1_0 on c1_0.id = p1_0.cliente_id
Session Metrics { 1 JDBC statements }
```

### Correção 2 — `@EntityGraph`

```java title="src/main/java/br/com/loja/pedido/PedidoRepository.java"
@EntityGraph(attributePaths = { "cliente", "itens", "itens.produto" })
@Query("select p from Pedido p where p.id = :id")
Optional<Pedido> carregarCompleto(@Param("id") Long id);

@EntityGraph(attributePaths = "cliente")
List<Pedido> findByStatus(StatusPedido status);        // funciona em query method também
```

### Correção 3 — projeção

```java title="src/main/java/br/com/loja/pedido/PedidoResumo.java"
public record PedidoResumo(Long id, String cliente, BigDecimal total) {}
```

```java title="src/main/java/br/com/loja/pedido/PedidoRepository.java"
@Query("""
       select new br.com.loja.pedido.PedidoResumo(p.id, c.nome, sum(i.quantidade * i.precoUnitario))
       from Pedido p
       join p.cliente c
       join p.itens i
       group by p.id, c.nome
       """)
List<PedidoResumo> resumo();
```

A projeção é a opção mais eficiente: traz só as colunas necessárias e não cria entidades gerenciadas.

### Correção 4 — `batch_fetch_size` como rede de segurança

```yaml title="src/main/resources/application.yml"
spring:
  jpa:
    properties:
      hibernate.default_batch_fetch_size: 32
```

Em vez de uma consulta por item, o Hibernate agrupa: `where id in (?, ?, ?, …)`. Não substitui `join fetch`, mas limita o estrago no resto da aplicação.

### A armadilha: paginação com `join fetch` de coleção

```java title="src/main/java/br/com/loja/pedido/PedidoRepository.java"
// ❌ warning: firstResult/maxResults specified with collection fetch; applying in memory
@Query("select p from Pedido p join fetch p.itens")
Page<Pedido> ruim(Pageable pageable);
```

O Hibernate traz **tudo** e pagina na memória. Com 100.000 pedidos, é um incidente.

```java title="src/main/java/br/com/loja/pedido/PedidoRepository.java"
// ✅ duas etapas: pagina os ids, depois carrega as coleções
@Query("select p.id from Pedido p where p.status = :s")
Page<Long> idsPaginados(@Param("s") StatusPedido status, Pageable pageable);

@Query("select distinct p from Pedido p join fetch p.itens where p.id in :ids")
List<Pedido> comItens(@Param("ids") List<Long> ids);
```

```java title="src/main/java/br/com/loja/pedido/PedidoService.java"
@Transactional(readOnly = true)
public Page<PedidoDto> listar(StatusPedido status, Pageable pageable) {
    Page<Long> ids = repo.idsPaginados(status, pageable);
    List<Pedido> pedidos = repo.comItens(ids.getContent());
    return new PageImpl<>(pedidos.stream().map(PedidoDto::de).toList(), pageable, ids.getTotalElements());
}
```

:::erro Duas coleções no mesmo `join fetch`
`join fetch p.itens join fetch p.cupons` gera produto cartesiano: 10 itens × 3 cupons = 30 linhas por pedido. Faça uma coleção por consulta, ou confie no `batch_fetch_size`.
:::

:::mapa Mapa mental
N+1 é silencioso em desenvolvimento e caro em produção.
Diagnóstico: contar instruções por requisição, com `generate_statistics` e um teste que falha no CI.
Correção por caso: `join fetch` (consulta específica), `@EntityGraph` (declarativo), **projeção** (mais eficiente), `batch_fetch_size` (rede de segurança).
Paginar coleção com `join fetch` exige duas etapas.
:::

```quiz
P: Qual é a forma mais confiável de detectar N+1 antes de chegar à produção?
+ Um teste que conta as instruções JDBC disparadas e falha se passarem de um limite
- Revisar o código em busca de `getCliente()`
- Ativar `show-sql` em produção
- Monitorar o tempo de resposta
> Monitorar ajuda a descobrir depois; o teste impede que entre.

P: Por que paginar com `join fetch` de uma coleção é perigoso?
+ Porque o Hibernate carrega todos os registros e aplica a paginação em memória
- Porque a consulta falha com erro de sintaxe
- Porque a coleção vem vazia
- Porque o banco ignora o `limit`
> O aviso aparece no log, mas a aplicação continua funcionando — até o volume crescer.

P: Qual correção traz menos dados do banco?
- `join fetch`
- `@EntityGraph`
+ Projeção para um record com apenas as colunas necessárias
- `default_batch_fetch_size`
> As três primeiras carregam entidades completas; a projeção seleciona apenas as colunas pedidas.

P: O que `default_batch_fetch_size: 32` faz?
+ Agrupa os carregamentos preguiçosos em consultas com `in (?, ?, …)`, reduzindo N para N/32
- Limita o número de linhas por consulta
- Ativa o cache de segundo nível
- Define o tamanho do lote de inserts
> É uma rede de segurança global, não um substituto para `join fetch` nas consultas críticas.
```

---

## 15. Spring Data JPA: repositórios

Com a entidade mapeada, o repositório elimina o código repetitivo. Esta aula cobre consultas derivadas, `@Query`, paginação e quando partir para implementação própria.

### A interface que já nasce pronta

```java title="src/main/java/br/com/loja/produto/ProdutoRepository.java"
public interface ProdutoRepository extends JpaRepository<Produto, Long> {
}
```

Só isso já entrega `save`, `findById`, `findAll`, `count`, `delete`, paginação e ordenação. O Spring Data gera a implementação em tempo de execução.

### Consultas derivadas do nome

```java title="src/main/java/br/com/loja/produto/ProdutoRepository.java"
public interface ProdutoRepository extends JpaRepository<Produto, Long> {

    Optional<Produto> findBySku(String sku);
    List<Produto> findByCategoriaIdAndAtivoTrue(Long categoriaId);
    List<Produto> findByNomeContainingIgnoreCase(String termo);
    List<Produto> findByPrecoBetween(BigDecimal min, BigDecimal max);
    List<Produto> findByPrecoLessThanEqualOrderByPrecoAsc(BigDecimal teto);
    List<Produto> findByCriadoEmAfter(Instant desde);
    List<Produto> findByCategoriaNomeIgnoreCase(String nomeCategoria);   // navega o relacionamento
    List<Produto> findTop10ByOrderByCriadoEmDesc();
    List<Produto> findByIdIn(Collection<Long> ids);
    List<Produto> findByDescricaoIsNull();

    boolean existsBySku(String sku);
    long countByCategoriaId(Long categoriaId);
    void deleteBySku(String sku);

    Page<Produto> findByAtivoTrue(Pageable pageable);
    Slice<Produto> findByCategoriaId(Long id, Pageable pageable);        // sem count: mais barato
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

:::dica O limite do nome do método
Até três condições, o nome é mais legível que o SQL. A partir daí (`findByCategoriaIdAndAtivoTrueAndPrecoBetweenOrderByNomeAsc`), passe para `@Query` ou `Specification`.
:::

### `@Query`: JPQL e SQL nativo

```java title="src/main/java/br/com/loja/pedido/PedidoRepository.java"
public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    @Query("""
           select p from Pedido p
           join fetch p.cliente c
           where p.status = :status and p.criadoEm >= :desde
           order by p.criadoEm desc
           """)
    List<Pedido> buscar(@Param("status") StatusPedido status, @Param("desde") Instant desde);

    @Query("select coalesce(sum(i.quantidade * i.precoUnitario), 0) from ItemPedido i "
         + "where i.pedido.cliente.id = :id and i.pedido.status = 'PAGO'")
    BigDecimal totalPagoDoCliente(@Param("id") Long clienteId);

    @Query(value = """
            select c.estado, sum(i.quantidade * i.preco_unitario) as total
            from   pedido p
            join   cliente c     on c.id = p.cliente_id
            join   item_pedido i on i.pedido_id = p.id
            where  p.status = 'PAGO'
            group  by c.estado
            order  by total desc
            """, nativeQuery = true)
    List<FaturamentoPorEstado> faturamentoPorEstado();

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("update Pedido p set p.status = 'EXPIRADO' "
         + "where p.status = 'PENDENTE' and p.criadoEm < :limite")
    int expirar(@Param("limite") Instant limite);
}
```

```anotacao
@Query com texto em bloco: mantém o JPQL legível e fácil de colar no console do banco.
nativeQuery = true: SQL do banco, útil para funções de janela e CTE, que o JPQL não tem.
@Modifying: obrigatório em update e delete; sem ele, o Spring Data tenta executar como select.
clearAutomatically: limpa o contexto, que ficou com entidades desatualizadas depois do update em massa.
```

:::aviso `@Modifying` passa por cima do contexto
A atualização em massa não dispara *dirty checking* nem atualiza as entidades já carregadas. Daí `clearAutomatically = true` — e o cuidado de não misturar esse tipo de operação com lógica que depende das entidades em memória.
:::

### Paginação e ordenação

```java title="src/main/java/br/com/loja/produto/ProdutoService.java"
Pageable p = PageRequest.of(0, 20, Sort.by("nome").ascending().and(Sort.by("preco").descending()));
Page<Produto> pagina = repo.findByAtivoTrue(p);

pagina.getContent();         // os 20 itens
pagina.getTotalElements();   // total geral — faz um count a mais
pagina.hasNext();
```

```java
Slice<Produto> slice = repo.findByCategoriaId(1L, PageRequest.of(0, 20));   // sem count
```

### Implementação própria

```java title="src/main/java/br/com/loja/produto/ProdutoRepositoryCustom.java"
public interface ProdutoRepositoryCustom {
    List<Produto> buscaComplexa(FiltroProduto filtro);
}
```

```java title="src/main/java/br/com/loja/produto/ProdutoRepositoryImpl.java"
class ProdutoRepositoryImpl implements ProdutoRepositoryCustom {    // sufixo Impl é obrigatório

    @PersistenceContext
    private EntityManager em;

    @Override
    public List<Produto> buscaComplexa(FiltroProduto f) {
        var jpql = new StringBuilder("select p from Produto p where 1 = 1");
        var params = new HashMap<String, Object>();

        if (f.termo() != null) {
            jpql.append(" and lower(p.nome) like :t");
            params.put("t", "%" + f.termo().toLowerCase() + "%");
        }
        if (f.categoriaId() != null) {
            jpql.append(" and p.categoria.id = :c");
            params.put("c", f.categoriaId());
        }

        var query = em.createQuery(jpql.toString(), Produto.class);
        params.forEach(query::setParameter);
        return query.getResultList();
    }
}
```

```java title="src/main/java/br/com/loja/produto/ProdutoRepository.java"
public interface ProdutoRepository extends JpaRepository<Produto, Long>, ProdutoRepositoryCustom {}
```

### Bloqueio no repositório

```java title="src/main/java/br/com/loja/produto/ProdutoRepository.java"
@Lock(LockModeType.PESSIMISTIC_WRITE)
@QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "3000"))
@Query("select p from Produto p where p.id = :id")
Optional<Produto> bloquearParaAtualizar(@Param("id") Long id);
```

:::mapa Mapa mental
Herdar `JpaRepository` já entrega o CRUD; o nome do método resolve as consultas simples.
`@Query` para o que o nome não expressa; `nativeQuery` para recursos do banco.
`@Modifying` exige cuidado com o contexto de persistência.
`Slice` quando não precisa do total; `Page` quando precisa — e aí custa um `count`.
`Impl` ao lado da interface `Custom` é o caminho oficial para código próprio.
:::

```quiz
P: Qual é o limite prático de uma consulta derivada do nome do método?
+ Umas três condições: acima disso o nome fica ilegível e `@Query` é melhor
- Duas condições, limite técnico do Spring Data
- Não há limite: o nome sempre é preferível
- Cinco condições, por causa do tamanho do identificador
> O nome é documentação; quando deixa de ser legível, perdeu a função.

P: Por que `@Modifying` precisa normalmente de `clearAutomatically = true`?
+ Porque a atualização em massa não atualiza as entidades já carregadas no contexto
- Porque o Spring Data exige
- Porque sem ele a transação não é confirmada
- Porque limpa o cache de segundo nível
> Sem isso, você pode ler em seguida uma versão desatualizada da entidade.

P: Quando usar `Slice` em vez de `Page`?
+ Quando basta saber se existe próxima página, evitando a consulta de contagem
- Quando a tabela é pequena
- Quando não há ordenação
- Quando se usa SQL nativo
> O `count` de uma tabela grande com filtro pode custar tanto quanto a consulta principal.

P: Qual é a convenção para uma implementação própria de repositório?
- Uma classe anotada com `@Repository` e mesmo nome da interface
+ Uma interface `…Custom` e uma classe `…Impl` com o sufixo exato
- Um bean declarado com `@Bean` na configuração
- Estender `SimpleJpaRepository`
> O sufixo `Impl` é o que faz o Spring Data juntar a implementação ao repositório gerado.
```

---

## 16. Projeções: trazer só o necessário

Carregar a entidade inteira para mostrar três campos é desperdício de rede, memória e CPU. Projeções resolvem isso, e são a otimização de melhor custo-benefício da camada de dados.

### Três formas

```java title="src/main/java/br/com/loja/produto/Projecoes.java"
// 1) interface fechada: o Spring Data gera um proxy com só estes campos
public interface ProdutoResumo {
    Long getId();
    String getNome();
    BigDecimal getPreco();
}

// 2) interface aberta: calcula a partir da entidade (carrega a entidade inteira!)
public interface ProdutoRotulo {
    @Value("#{target.nome + ' (' + target.sku + ')'}")
    String getRotulo();
}

// 3) record (DTO), com construtor no JPQL
public record ProdutoComCategoria(Long id, String nome, BigDecimal preco, String categoria) {}
```

```java title="src/main/java/br/com/loja/produto/ProdutoRepository.java"
public interface ProdutoRepository extends JpaRepository<Produto, Long> {

    List<ProdutoResumo> findByAtivoTrue();                       // ① projeção por interface

    @Query("""
           select new br.com.loja.produto.ProdutoComCategoria(p.id, p.nome, p.preco, c.nome)
           from Produto p join p.categoria c
           where p.preco <= :teto
           """)
    List<ProdutoComCategoria> ate(@Param("teto") BigDecimal teto);   // ② DTO no JPQL

    <T> List<T> findByCategoriaId(Long categoriaId, Class<T> tipo);  // ③ dinâmica
}
```

```java title="src/main/java/br/com/loja/produto/ProdutoService.java"
List<ProdutoResumo> leves  = repo.findByCategoriaId(1L, ProdutoResumo.class);
List<Produto>       cheios = repo.findByCategoriaId(1L, Produto.class);     // o mesmo método!
```

### A diferença no SQL

```sql title="projeção"
select p1_0.id, p1_0.nome, p1_0.preco from produto p1_0 where p1_0.categoria_id=?
```

```sql title="entidade"
select p1_0.id, p1_0.ativo, p1_0.categoria_id, p1_0.criado_em, p1_0.descricao,
       p1_0.nome, p1_0.preco, p1_0.situacao, p1_0.sku
from   produto p1_0 where p1_0.categoria_id=?
```

| | Projeção | Entidade |
| --- | --- | --- |
| Colunas trazidas | Só as pedidas | Todas |
| Entra no contexto de persistência | Não | Sim |
| *Dirty checking* | Não | Sim |
| Dispara *lazy loading* | Não | Sim |
| Pode ser alterada e salva | Não | Sim |

:::dica A regra prática
**Leitura** usa projeção; **escrita** usa entidade. Uma tela de listagem quase nunca precisa de entidade.
:::

### Projeção aninhada

```java title="src/main/java/br/com/loja/pedido/PedidoProjecao.java"
public interface PedidoProjecao {
    Long getId();
    StatusPedido getStatus();
    ClienteProjecao getCliente();          // aninhada

    interface ClienteProjecao {
        String getNome();
        String getEmail();
    }
}
```

```java
List<PedidoProjecao> findByStatus(StatusPedido status);
```

### Projeção com SQL nativo

```java title="src/main/java/br/com/loja/produto/ProdutoRepository.java"
@Query(value = """
        select p.id, p.nome, p.preco,
               rank() over (partition by p.categoria_id order by p.preco desc) as posicao
        from   produto p
        where  p.ativo
        """, nativeQuery = true)
List<ProdutoRankeado> ranking();          // funções de janela não existem em JPQL
```

```java title="src/main/java/br/com/loja/produto/ProdutoRankeado.java"
public interface ProdutoRankeado {
    Long getId();
    String getNome();
    BigDecimal getPreco();
    Integer getPosicao();
}
```

:::aviso Nome da coluna e nome do getter precisam casar
Em projeção com SQL nativo, `preco_unitario` casa com `getPrecoUnitario()`. Se o apelido no SQL for diferente, o getter devolve `null` sem erro nenhum. Use apelidos explícitos.
:::

### Projeção e a camada de API

```java title="src/main/java/br/com/loja/produto/ProdutoController.java"
@GetMapping
Page<ProdutoResumo> listar(@PageableDefault(size = 20) Pageable p) {
    return repo.findByAtivoTrue(p);        // a projeção já é o DTO de saída
}
```

:::nota Projeção é DTO?
Pode ser, em leituras simples: evita uma conversão a mais. Mas quando o formato da API precisa divergir do banco (nomes, agrupamentos, campos calculados), mantenha um DTO próprio e converta.
:::

:::mapa Mapa mental
Projeção = trazer só as colunas necessárias, sem entidade gerenciada.
Interface fechada para o caso simples; record com construtor no JPQL quando há join; `Class<T>` para reusar o mesmo método.
Em SQL nativo, cuide dos apelidos: incompatibilidade vira `null` silencioso.
Leitura projeta, escrita usa entidade.
:::

```quiz
P: Qual é a diferença central entre carregar uma entidade e usar uma projeção?
+ A projeção traz só as colunas pedidas e não entra no contexto de persistência
- A projeção é somente leitura, mas carrega todas as colunas
- A projeção não permite `join`
- Não há diferença de SQL gerado
> Por isso ela economiza rede, memória e o custo do *dirty checking*.

P: `<T> List<T> findByCategoriaId(Long id, Class<T> tipo)` serve para quê?
+ Reutilizar a mesma consulta devolvendo formatos diferentes conforme o tipo pedido
- Fazer cache por tipo
- Converter entre entidades e DTOs automaticamente
- Paginar sem `Pageable`
> É a projeção dinâmica: o mesmo método atende a listagem enxuta e a tela de detalhe.

P: Em projeção por interface com SQL nativo, o getter devolve `null` inesperadamente. Qual é a causa mais provável?
+ O apelido da coluna no SQL não corresponde ao nome do getter
- A projeção precisa de `@Entity`
- Falta `@Transactional`
- O tipo do getter precisa ser `String`
> Não há erro de compilação nem de execução: por isso apelidos explícitos são obrigatórios.

P: Quando a projeção **não** é adequada?
+ Quando você precisa alterar e salvar o objeto, porque ela não é gerenciada
- Em listagens grandes
- Em consultas com join
- Quando há paginação
> Escrita precisa de entidade; leitura quase sempre fica melhor com projeção.
```

---

## 17. JPQL e Criteria API

JPQL é SQL que pensa em objetos. A Criteria API é a mesma consulta montada em Java, útil quando os filtros só existem em tempo de execução.

### JPQL pensa em entidades

```sql title="SQL — tabelas e colunas"
select p.* from pedido p join cliente c on c.id = p.cliente_id where c.estado = 'SP';
```

```java title="JPQL — entidades e atributos"
select p from Pedido p join p.cliente c where c.estado = 'SP'
```

### Receituário

```java title="src/main/java/br/com/loja/exemplo/ReceituarioJpql.java"
// parâmetros nomeados
em.createQuery("select p from Produto p where p.preco > :min", Produto.class)
  .setParameter("min", new BigDecimal("100"))
  .getResultList();

// join fetch — evita N+1
select distinct p from Pedido p join fetch p.itens i join fetch i.produto where p.id = :id

// left join com condição extra
select c from Cliente c left join c.pedidos p with p.status = 'PAGO'

// agregação
select c.estado, count(p), sum(p.total) from Pedido p join p.cliente c
group by c.estado having sum(p.total) > 1000

// subconsulta
select p from Produto p where p.preco > (select avg(p2.preco) from Produto p2)

// exists
select c from Cliente c where exists (select 1 from Pedido p where p.cliente = c and p.total > 500)

// funções
select upper(p.nome), length(p.nome), concat(p.sku, '-', p.nome),
       coalesce(p.descricao, 'sem descrição'), size(ped.itens), current_timestamp
from Produto p

// construtor (projeção)
select new br.com.loja.produto.ProdutoDto(p.id, p.nome, p.preco) from Produto p

// case
select case when p.preco > 100 then 'caro' when p.preco > 50 then 'medio' else 'barato' end
from Produto p

// herança
select p from Pagamento p where type(p) = PagamentoPix
select treat(p as PagamentoCartao).bandeira from Pagamento p where type(p) = PagamentoCartao
```

### Consulta nomeada: erro de sintaxe na subida

```java title="src/main/java/br/com/loja/produto/Produto.java"
@Entity
@NamedQuery(name = "Produto.ativosPorCategoria",
            query = "select p from Produto p where p.ativo and p.categoria.id = :id")
public class Produto { }
```

```java
List<Produto> lista = em.createNamedQuery("Produto.ativosPorCategoria", Produto.class)
                        .setParameter("id", 1L)
                        .getResultList();
```

:::dica A vantagem está no momento do erro
Consultas nomeadas são validadas **ao iniciar a aplicação**. Um erro de digitação aparece no deploy, não na primeira chamada em produção.
:::

### Criteria API: filtros que só existem em tempo de execução

```java title="src/main/java/br/com/loja/produto/ProdutoCriteriaRepository.java"
@Repository
public class ProdutoCriteriaRepository {

    @PersistenceContext
    private EntityManager em;

    public List<Produto> buscar(FiltroProduto f, int pagina, int tamanho) {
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
        if (f.precoMin() != null) {
            filtros.add(cb.greaterThanOrEqualTo(produto.get("preco"), f.precoMin()));
        }

        cq.where(cb.and(filtros.toArray(Predicate[]::new)))
          .orderBy(cb.asc(produto.get("nome")));

        return em.createQuery(cq)
                 .setFirstResult(pagina * tamanho)
                 .setMaxResults(tamanho)
                 .getResultList();
    }
}
```

```anotacao
14: a lista de predicados é o coração do padrão: cada filtro opcional acrescenta (ou não) uma condição.
17-19: nenhum `if` concatenando string, então não há risco de injeção nem de SQL quebrado.
21-23: o join só é criado quando o filtro existe. Com string, seria preciso montar o from condicionalmente.
30: `Predicate[]::new` converte a lista para o array que o `and` espera.
```

### `Specification`: a Criteria com cara de Spring

```java title="src/main/java/br/com/loja/produto/ProdutoSpecs.java"
public final class ProdutoSpecs {

    private ProdutoSpecs() {}

    public static Specification<Produto> nomeContem(String termo) {
        return (root, q, cb) -> (termo == null || termo.isBlank())
            ? null                                             // ① null = filtro ignorado
            : cb.like(cb.lower(root.get("nome")), "%" + termo.toLowerCase() + "%");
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
}
```

```java title="src/main/java/br/com/loja/produto/ProdutoRepository.java"
public interface ProdutoRepository extends JpaRepository<Produto, Long>,
                                           JpaSpecificationExecutor<Produto> {}
```

```java title="src/main/java/br/com/loja/produto/ProdutoService.java"
public Page<ProdutoDto> buscar(FiltroProduto f, Pageable pageable) {
    Specification<Produto> spec = ProdutoSpecs.nomeContem(f.termo())
        .and(ProdutoSpecs.daCategoria(f.categoriaId()))
        .and(ProdutoSpecs.precoEntre(f.precoMin(), f.precoMax()));
    return repo.findAll(spec, pageable).map(ProdutoDto::de);
}
```

:::nota A composição mudou entre versões
A forma de combinar (`Specification.where(...)`, métodos estáticos `allOf`/`anyOf`) variou ao longo das versões do Spring Data. Confira a documentação da sua.
:::

### Metamodel: strings viram constantes verificadas

```xml title="pom.xml"
<dependency>
    <groupId>org.hibernate.orm</groupId>
    <artifactId>hibernate-jpamodelgen</artifactId>
    <scope>provided</scope>
</dependency>
```

```java title="com o metamodel gerado"
filtros.add(cb.equal(produto.get(Produto_.categoria).get(Categoria_.id), f.categoriaId()));
// renomear o atributo quebra a COMPILAÇÃO, não a execução
```

### Qual usar?

| Precisa de | Use |
| --- | --- |
| Consulta fixa e simples | **Query method** (nome do método) |
| Consulta fixa, mais elaborada | **`@Query` com JPQL** |
| Filtro **dinâmico** com muitos campos opcionais | **Specification** |
| Montagem programática complexa | **Criteria API** |
| Recurso do banco (janela, CTE, `jsonb`) | **SQL nativo** |
| Relatório pesado | **JDBC** (aula 10) ou view |

:::mapa Mapa mental
JPQL fala de entidades e atributos; SQL nativo fala de tabelas e colunas.
Consulta nomeada falha na subida — use para as críticas.
Filtro dinâmico é o território de `Specification`: cada filtro é uma função que pode devolver `null`.
Metamodel troca string por constante verificada na compilação.
:::

```quiz
P: Em JPQL, `select p from Pedido p join p.cliente c` referencia o quê?
+ O atributo `cliente` da entidade `Pedido`, não a tabela
- A tabela `cliente` diretamente
- Uma subconsulta implícita
- Um alias definido em `@Table`
> JPQL navega pelo modelo de objetos; o SQL correspondente é gerado pelo provedor.

P: Qual é a vantagem de uma `@NamedQuery` sobre uma `@Query` comum?
+ É validada na inicialização da aplicação, então erros de sintaxe aparecem no deploy
- É mais rápida em tempo de execução
- Permite SQL nativo
- Dispensa parâmetros
> Para consultas críticas, descobrir o erro no deploy vale mais que a conveniência da `@Query` inline.

P: Em uma `Specification`, o que significa devolver `null` no `toPredicate`?
+ Que aquele filtro não se aplica e deve ser ignorado na composição
- Que a consulta não devolve resultados
- Que houve erro de validação
- Que o filtro usa o valor padrão
> É o que permite escrever filtros opcionais sem `if` espalhado pelo serviço.

P: Para que serve o metamodel gerado pelo `hibernate-jpamodelgen`?
+ Substituir nomes de atributos em texto por constantes verificadas na compilação
- Gerar as entidades a partir do banco
- Criar os repositórios automaticamente
- Otimizar o SQL gerado
> Renomear um campo deixa de ser uma caça a strings espalhadas pelo projeto.
```

---

## 18. Migrations com Flyway

O esquema do banco é código, e código precisa de histórico, revisão e repetibilidade. É isso que uma ferramenta de migration entrega.

### Estrutura e configuração

```text title="src/main/resources/db/migration/"
V1__esquema_inicial.sql
V2__pedidos.sql
V3__indices.sql
V4__cupom.sql
R__view_faturamento.sql        # repeatable: roda sempre que o conteúdo muda
```

```xml title="pom.xml"
<dependency>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-core</artifactId>
</dependency>
<dependency>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-database-postgresql</artifactId>
</dependency>
```

```yaml title="src/main/resources/application.yml"
spring:
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: true        # para banco que já existia antes do Flyway
    validate-on-migrate: true
    out-of-order: false
    clean-disabled: true             # trave isso em qualquer ambiente real
  jpa:
    hibernate.ddl-auto: validate     # o Flyway cria; o Hibernate confere
```

:::fluxo O que acontece na subida
Conecta | ao banco
Lê | flyway_schema_history
Compara | com os arquivos
Aplica | o que falta, em ordem
Registra | versão e checksum
:::

### A regra de ouro

:::erro Migration aplicada nunca é editada
```text
FlywayException: Validate failed: Migration checksum mismatch for migration version 3
-> Applied to database : 1587359234
-> Resolved locally    : 982374651
```
Editar um arquivo já aplicado quebra o checksum e impede a subida. A correção é **sempre** uma migration nova.
:::

```sql title="src/main/resources/db/migration/V5__corrige_tipo_do_total.sql"
alter table pedido alter column total type numeric(14,2);
```

### Migration de dados

```sql title="src/main/resources/db/migration/V6__popula_status.sql"
-- idempotente sempre que possível
update pedido set status = 'PENDENTE' where status is null;
alter table pedido alter column status set not null;

insert into papel (nome)
select 'ADMIN' where not exists (select 1 from papel where nome = 'ADMIN');
```

### Mudanças sem derrubar a aplicação (expand/contract)

Renomear uma coluna em um passo quebra a versão da aplicação que ainda está no ar durante o deploy. O padrão em três fases:

```sql title="src/main/resources/db/migration/V10__expand.sql"
-- fase 1: adiciona o novo, mantendo o antigo
alter table cliente add column nome_completo varchar(160);
update cliente set nome_completo = nome where nome_completo is null;
```

```java title="fase 2: a aplicação escreve nos DOIS e lê do novo"
cliente.setNome(valor);
cliente.setNomeCompleto(valor);
```

```sql title="src/main/resources/db/migration/V12__contract.sql"
-- fase 3: só depois que nenhuma instância usa mais o antigo
alter table cliente drop column nome;
```

A mesma lógica vale para tornar coluna `not null` (preencher, depois restringir), trocar tipo e quebrar uma tabela em duas.

### Operações pesadas sem travar

```sql title="src/main/resources/db/migration/V11__indice_concorrente.sql"
create index concurrently idx_pedido_criado_em on pedido (criado_em);
```

:::aviso `create index concurrently` não roda dentro de transação
O Flyway abre transação por padrão. Para este caso, use a configuração ou a convenção da sua versão para desativar a transação nesse script específico, e confira a documentação antes.
:::

```sql title="src/main/resources/db/migration/V13__coluna_nova.sql"
-- em tabela gigante, faça em passos para evitar lock longo
alter table pedido add column origem varchar(20);            -- rápido
update pedido set origem = 'WEB' where origem is null;       -- em lotes, se for enorme
alter table pedido alter column origem set default 'WEB';
alter table pedido alter column origem set not null;
```

### Inspeção

```sql title="psql"
select installed_rank, version, description, success, execution_time, installed_on
from   flyway_schema_history
order  by installed_rank;
```

```bash title="terminal"
./mvnw flyway:info     -Dflyway.url=jdbc:postgresql://localhost:5432/loja -Dflyway.user=loja
./mvnw flyway:validate …
./mvnw flyway:repair   …      # conserta o histórico sem reexecutar
# ./mvnw flyway:clean  …      # APAGA TUDO: jamais em produção
```

### Testando as migrations de verdade

```java title="src/test/java/br/com/loja/pedido/PedidoRepositoryIT.java"
@SpringBootTest
@Testcontainers
class PedidoRepositoryIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> db = new PostgreSQLContainer<>("postgres:17-alpine");

    @Autowired PedidoRepository repo;

    @Test
    void migrationsAplicamEOEsquemaBateComAsEntidades() {
        assertThat(repo.count()).isZero();     // o Flyway rodou no container antes do teste
    }
}
```

Isso valida as migrations no mesmo banco da produção, a cada build. A Fase 7 aprofunda.

### Liquibase: a alternativa

```yaml title="src/main/resources/db/changelog/001-cliente.yaml"
databaseChangeLog:
  - changeSet:
      id: 001-cria-cliente
      author: eduardo
      changes:
        - createTable:
            tableName: cliente
            columns:
              - column: { name: id, type: bigint, autoIncrement: true,
                          constraints: { primaryKey: true, nullable: false } }
              - column: { name: nome, type: varchar(120), constraints: { nullable: false } }
      rollback:
        - dropTable: { tableName: cliente }
```

| | Flyway | Liquibase |
| --- | --- | --- |
| Formato | SQL puro (e Java) | XML, YAML, JSON, SQL |
| Curva de aprendizado | **Menor** | Maior |
| Rollback declarativo | Limitado | **Sim** |
| Independência de banco | Menor | **Maior** |

Para um projeto com um único banco, **Flyway com SQL puro** é mais simples e mais transparente.

:::mapa Mapa mental
O esquema vive no repositório, versionado e revisado, como qualquer código.
Arquivo aplicado é imutável: correção é arquivo novo.
Mudança incompatível vira expand/contract, em três fases.
`ddl-auto: validate` complementa: a aplicação não sobe se esquema e entidades divergirem.
Teste as migrations com Testcontainers, no banco real.
:::

```quiz
P: Você corrigiu um erro de digitação em `V3__indices.sql`, que já foi aplicada em produção. O que acontece?
+ A aplicação não sobe: o checksum não bate mais com o registrado no histórico
- O Flyway reexecuta a migration
- Nada: comentários e espaços são ignorados
- O Flyway ignora o arquivo
> A correção é criar `V5__…` com a alteração. O histórico é um registro, não um rascunho.

P: Por que o padrão expand/contract existe?
+ Porque durante um deploy convivem a versão antiga e a nova da aplicação, e as duas precisam funcionar
- Para reduzir o tamanho das migrations
- Porque o Flyway não suporta `alter table`
- Para permitir rollback automático
> Renomear uma coluna em um passo quebra as instâncias que ainda não foram atualizadas.

P: Qual é o papel de `ddl-auto: validate` em um projeto com Flyway?
+ Conferir, na subida, se as entidades correspondem ao esquema criado pelas migrations
- Criar as tabelas que faltarem
- Executar as migrations
- Gerar as migrations a partir das entidades
> É uma rede de segurança barata contra entidade e migration saírem de sincronia.

P: Por que testar migrations com Testcontainers em vez de um banco em memória?
+ Porque o SQL específico do PostgreSQL só é validado no PostgreSQL de verdade
- Porque é mais rápido
- Porque o Flyway não funciona com H2
- Porque dispensa o Docker
> Tipos como `jsonb`, `tstzrange` e sintaxes como `on conflict` não existem em bancos em memória.
```

---

## 19. Redis: cache e estruturas em memória

Cache não é mágica: é uma troca entre atualidade e velocidade. Esta aula cobre o Redis como ferramenta e os três problemas clássicos de quem usa cache sem planejar.

### Subindo e explorando

```yaml title="docker-compose.yml"
services:
  redis:
    image: redis:7-alpine
    command: ["redis-server", "--appendonly", "yes",
              "--maxmemory", "256mb", "--maxmemory-policy", "allkeys-lru"]
    ports: ["6379:6379"]
```

```text title="redis-cli"
SET produto:7 '{"nome":"Mouse"}' EX 300      # com expiração de 300 s
GET produto:7
TTL produto:7                                 # tempo restante
DEL produto:7
INCR visitas:home                             # contador atômico
SCAN 0 MATCH produto:* COUNT 100              # use SCAN, nunca KEYS, em produção
INFO memory
```

:::aviso `KEYS *` trava o Redis
O Redis é de thread única: `KEYS` percorre todo o espaço de chaves bloqueando tudo. Em produção, `SCAN` é a única opção.
:::

### As estruturas e para que servem

| Estrutura | Comandos | Uso típico |
| --- | --- | --- |
| String | `SET`, `GET`, `INCR` | Cache simples, contador, lock |
| Hash | `HSET`, `HGETALL` | Objeto com campos atualizáveis |
| List | `LPUSH`, `BRPOP` | Fila simples |
| Set | `SADD`, `SINTER` | Conjunto, deduplicação |
| Sorted Set | `ZADD`, `ZREVRANGE` | Ranking, fila com prioridade |
| Stream | `XADD`, `XREADGROUP` | Log de eventos |

### Configuração no Spring

```yaml title="src/main/resources/application.yml"
spring:
  data:
    redis:
      host: ${REDIS_HOST:localhost}
      port: 6379
      timeout: 2s
      lettuce:
        pool: { max-active: 16, max-idle: 8, min-idle: 2 }
```

```java title="src/main/java/br/com/loja/config/RedisConfig.java"
@Configuration
class RedisConfig {

    @Bean
    RedisTemplate<String, Object> redisTemplate(RedisConnectionFactory factory, ObjectMapper mapper) {
        var template = new RedisTemplate<String, Object>();
        template.setConnectionFactory(factory);
        template.setKeySerializer(new StringRedisSerializer());        // ① legível no redis-cli
        template.setHashKeySerializer(new StringRedisSerializer());
        var json = new GenericJackson2JsonRedisSerializer(mapper);
        template.setValueSerializer(json);
        template.setHashValueSerializer(json);
        return template;
    }
}
```

:::nota Serializador padrão
O padrão é o JDK, que grava bytes ilegíveis e acopla o cache à classe Java. Troque por JSON. No Spring Boot 4 com Jackson 3, confira o nome da classe de serialização na documentação.
:::

### Uso direto

```java title="src/main/java/br/com/loja/produto/ProdutoCacheService.java"
@Service
public class ProdutoCacheService {

    private final RedisTemplate<String, Object> redis;
    public ProdutoCacheService(RedisTemplate<String, Object> redis) { this.redis = redis; }

    public void guardar(Produto p) {
        redis.opsForValue().set(chave(p.getId()), p, ttlComJitter());
    }

    public Optional<Produto> buscar(Long id) {
        return Optional.ofNullable((Produto) redis.opsForValue().get(chave(id)));
    }

    public long incrementarVisitas(Long id) {
        return redis.opsForValue().increment("loja:produto:visitas:" + id);
    }

    public void pontuar(String usuario, double pontos) {
        redis.opsForZSet().incrementScore("loja:ranking:mensal", usuario, pontos);
    }

    public Set<Object> top10() {
        return redis.opsForZSet().reverseRange("loja:ranking:mensal", 0, 9);
    }

    private String chave(Long id) { return "loja:produto:" + id; }

    private Duration ttlComJitter() {                         // ① evita avalanche
        return Duration.ofMinutes(10).plusSeconds(ThreadLocalRandom.current().nextInt(120));
    }
}
```

### Padrões de cache

```java title="src/main/java/br/com/loja/produto/ProdutoService.java"
// cache-aside: a aplicação controla (o mais comum)
public Produto porId(Long id) {
    return cache.buscar(id).orElseGet(() -> {
        Produto p = repo.findById(id).orElseThrow();
        cache.guardar(p);
        return p;
    });
}

// write-through: grava no banco e no cache
@Transactional
public Produto salvar(Produto p) { Produto salvo = repo.save(p); cache.guardar(salvo); return salvo; }

// invalidate: grava no banco e REMOVE do cache (mais seguro que atualizar)
@Transactional
public Produto atualizar(Produto p) { Produto salvo = repo.save(p); cache.remover(p.getId()); return salvo; }
```

### Chaves e TTL

```text title="convenção de nomes"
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
| Preço e estoque | Segundos, ou nada |

:::erro Cache sem TTL
É um vazamento de memória com dado velho dentro. **Sempre** defina expiração, mesmo que longa.
:::

### Os três problemas clássicos

```java title="src/main/java/br/com/loja/cache/ProblemasClassicos.java"
// ① PENETRATION: id inexistente consultado em massa vai ao banco toda vez
redis.opsForValue().set(chave, NULO, Duration.ofSeconds(30));      // cacheie o "não encontrado"

// ② STAMPEDE: a chave expira e 500 requisições vão ao banco juntas
Boolean meu = redis.opsForValue().setIfAbsent("lock:" + chave, "1", Duration.ofSeconds(5));
if (Boolean.TRUE.equals(meu)) { /* só uma recalcula */ } else { /* espera e relê */ }

// ③ AVALANCHE: tudo expira no mesmo instante
Duration ttl = Duration.ofMinutes(10).plusSeconds(ThreadLocalRandom.current().nextInt(120));
```

### Rate limit e lock distribuído

```java title="src/main/java/br/com/loja/infra/RateLimit.java"
public boolean permitir(String ip, int limite, Duration janela) {
    String chave = "loja:rl:" + ip + ":" + (Instant.now().getEpochSecond() / janela.toSeconds());
    Long atual = redis.opsForValue().increment(chave);
    if (atual != null && atual == 1L) redis.expire(chave, janela);
    return atual != null && atual <= limite;
}
```

```java title="src/main/java/br/com/loja/infra/LockDistribuido.java"
public boolean tentarExecutar(String recurso, Runnable acao) {
    String chave = "loja:lock:" + recurso;
    String token = UUID.randomUUID().toString();
    if (!Boolean.TRUE.equals(redis.opsForValue().setIfAbsent(chave, token, Duration.ofSeconds(30)))) {
        return false;
    }
    try { acao.run(); return true; }
    finally {
        if (token.equals(redis.opsForValue().get(chave))) redis.delete(chave);   // só libera o MEU
    }
}
```

:::aviso Lock distribuído caseiro tem limites
O `finally` acima não é atômico (ler e apagar são dois comandos) e não renova o lock se a tarefa demorar mais que o TTL. Para produção, use uma implementação madura como a do Redisson.
:::

:::mapa Mapa mental
Redis é memória compartilhada entre instâncias: cache, contador, ranking, lock, rate limit.
Toda chave com **prefixo** e **TTL**; TTL com jitter.
Invalidar é mais seguro que atualizar.
Penetration, stampede e avalanche são os três problemas que todo cache enfrenta — e todos têm solução conhecida.
:::

```quiz
P: Por que `KEYS produto:*` é proibido em produção?
+ Porque o Redis é de thread única e o comando percorre todo o espaço de chaves, bloqueando tudo
- Porque consome muita rede
- Porque não funciona com prefixos
- Porque exige permissão de administrador
> `SCAN` percorre em pedaços, sem bloquear, e é a alternativa correta.

P: O que é o problema de *cache stampede*?
+ Uma chave popular expira e muitas requisições simultâneas vão ao banco ao mesmo tempo
- O cache cresce sem limite
- Dados inconsistentes entre instâncias
- O Redis fica sem memória
> A defesa usual é um lock curto que permite a apenas uma requisição recalcular o valor.

P: Por que adicionar variação aleatória ao TTL?
+ Para as chaves não expirarem todas no mesmo instante, provocando uma onda de consultas
- Para economizar memória
- Para melhorar a taxa de acerto
- Porque o Redis arredonda o TTL
> É a defesa contra avalanche, e custa duas linhas de código.

P: Ao atualizar um produto, é melhor atualizar ou invalidar a entrada no cache?
+ Invalidar: evita o risco de gravar no cache um estado que a transação pode desfazer
- Atualizar, porque economiza uma leitura
- Tanto faz
- Depende do tamanho do objeto
> Invalidar é a opção conservadora: na pior das hipóteses, custa uma leitura extra no banco.
```

---

## 20. Spring Cache Abstraction

O Redis resolve onde guardar. A abstração de cache do Spring resolve **como** usar, sem espalhar código de cache pelo serviço.

### Ligando

```java title="src/main/java/br/com/loja/config/CacheConfig.java"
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

### As quatro anotações

```java title="src/main/java/br/com/loja/produto/ProdutoService.java"
@Service
public class ProdutoService {

    @Cacheable(value = "produtos", key = "#id")
    public Produto porId(Long id) {
        return repo.findById(id).orElseThrow(() -> new RecursoNaoEncontrado("produto", id));
    }

    @Cacheable(value = "busca", key = "#termo + ':' + #pagina",
               condition = "#termo.length() >= 3",            // ① não cacheia busca curta
               unless = "#result.isEmpty()")                  // ② não cacheia resultado vazio
    public List<Produto> buscar(String termo, int pagina) { /* … */ }

    @CachePut(value = "produtos", key = "#result.id")         // ③ SEMPRE executa e atualiza
    public Produto salvar(Produto p) { return repo.save(p); }

    @CacheEvict(value = "produtos", key = "#id")
    public void excluir(Long id) { repo.deleteById(id); }

    @CacheEvict(value = { "produtos", "busca" }, allEntries = true)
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
| `@Caching` | — | Agrupa várias |

### Chaves: o detalhe que mais causa incidente

```java title="src/main/java/br/com/loja/exemplo/Chaves.java"
// padrão: todos os parâmetros compõem a chave
@Cacheable("produtos")
Produto buscar(Long id, boolean incluirInativos) { }        // chave = SimpleKey[id, incluirInativos]

// explícita (recomendado)
@Cacheable(value = "produtos", key = "#id")
@Cacheable(value = "busca", key = "#filtro.categoriaId + '-' + #filtro.termo")
@Cacheable(value = "relatorio", key = "T(java.time.LocalDate).now().toString()")
```

```java title="src/main/java/br/com/loja/config/CacheConfig.java"
@Bean("chavePorUsuario")
KeyGenerator chavePorUsuario() {
    return (target, method, params) -> method.getName() + ":" +
        SecurityContextHolder.getContext().getAuthentication().getName();
}
```

```java
@Cacheable(value = "meusPedidos", keyGenerator = "chavePorUsuario")
List<Pedido> meusPedidos() { }
```

:::erro Cache por usuário sem o usuário na chave
É uma falha de segurança, não um bug de desempenho: o primeiro cliente popula o cache e **todos os outros recebem os dados dele**. Sempre que o resultado depender de quem chama, o chamador entra na chave.
:::

### Cache e transação

```java title="src/main/java/br/com/loja/pedido/PedidoService.java"
@Transactional
@CacheEvict(value = "pedidos", key = "#id")
public void cancelar(Long id) { /* … */ }
// o evict acontece ao sair do método; se a transação falhar depois, o cache foi limpo à toa
// (ruim, porém seguro: o pior caso é uma leitura extra)
```

```java title="src/main/java/br/com/loja/pedido/PedidoService.java"
// ❌ o contrário é perigoso: popular o cache antes do commit
@Transactional
@CachePut(value = "pedidos", key = "#result.id")
public Pedido criar(PedidoRequest r) { /* rollback deixa dado fantasma no cache */ }
```

```java title="src/main/java/br/com/loja/pedido/InvalidacaoPosCommit.java"
@Component
class InvalidacaoPosCommit {

    private final CacheManager cacheManager;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void aoAtualizar(PedidoAtualizado e) {
        Objects.requireNonNull(cacheManager.getCache("pedidos")).evict(e.id());
    }
}
```

### A armadilha de sempre

```java title="src/main/java/br/com/loja/relatorio/RelatorioService.java"
@Service
class RelatorioService {

    public List<Linha> mensal() { return pesado(); }   // ❌ auto-invocação: cache ignorado

    @Cacheable("relatorio")
    public List<Linha> pesado() { /* … */ }
}
```

### Cache local × distribuído

| | Local (Caffeine) | Distribuído (Redis) |
| --- | --- | --- |
| Latência | Nanossegundos | Milissegundo de rede |
| Compartilhado entre instâncias | **Não** | **Sim** |
| Invalidação | Só na instância | Global |
| Bom para | Dado pequeno e quase imutável | Dado compartilhado, sessão, rate limit |

### Quando o cache cai

```java title="src/main/java/br/com/loja/config/CacheConfig.java"
@Bean
CacheErrorHandler cacheErrorHandler() {
    return new SimpleCacheErrorHandler() {
        @Override public void handleCacheGetError(RuntimeException ex, Cache cache, Object key) {
            LoggerFactory.getLogger("CACHE").warn("cache indisponível ({}); indo ao banco", ex.toString());
        }
        @Override public void handleCachePutError(RuntimeException ex, Cache cache, Object key, Object v) {
            LoggerFactory.getLogger("CACHE").warn("falha ao gravar no cache: {}", ex.toString());
        }
    };
}
```

:::dica Cache é otimização, não dependência
Com o tratador acima, derrubar o Redis deixa a aplicação mais lenta — e não fora do ar. Esse é o comportamento correto.
:::

### Medindo

```text title="métricas"
cache_gets_total{cache="produtos",result="hit"}
cache_gets_total{cache="produtos",result="miss"}
```

```text title="PromQL — taxa de acerto"
sum(rate(cache_gets_total{result="hit"}[5m])) / sum(rate(cache_gets_total[5m]))
```

Taxa de acerto baixa significa uma de três coisas: a chave está errada, o TTL é curto demais, ou o dado simplesmente não se repete — e aí o cache só acrescenta latência.

:::mapa Mapa mental
`@Cacheable` lê, `@CachePut` atualiza, `@CacheEvict` remove; `@EnableCaching` liga tudo.
Chave explícita **sempre**, e o usuário entra nela quando o resultado depende dele.
Invalide depois do commit; popular antes dele cria dado fantasma.
Meça a taxa de acerto: cache que ninguém acerta é só latência extra.
Falha de cache não pode virar falha da aplicação.
:::

```quiz
P: Qual é o risco de `@Cacheable("meusPedidos")` em um método sem parâmetros que depende do usuário logado?
+ O primeiro usuário popula o cache e os demais recebem os dados dele
- O cache nunca é populado
- A chave fica grande demais
- O Spring lança exceção na subida
> É uma falha de segurança. A correção é um `keyGenerator` ou uma chave que inclua o usuário.

P: Por que `@CachePut` antes do commit é perigoso?
+ Porque um rollback deixa no cache um valor que não existe no banco
- Porque o método não é executado
- Porque a chave é calculada antes dos parâmetros
- Porque `@CachePut` não funciona com Redis
> Invalidar depois do commit, com `@TransactionalEventListener`, é o padrão seguro.

P: O que acontece quando o Redis cai e existe um `CacheErrorHandler` configurado?
+ As operações de cache falham silenciosamente e a aplicação busca no banco
- A aplicação deixa de responder
- O Spring desativa o cache permanentemente
- As requisições recebem erro 500
> É a diferença entre cache como otimização e cache como dependência.

P: A taxa de acerto do cache está em 5%. O que investigar primeiro?
+ Se a chave está certa e se o TTL é longo o bastante para o dado ser reaproveitado
- Aumentar a memória do Redis
- Trocar para cache local
- Adicionar mais anotações `@Cacheable`
> Também é possível que aquele dado simplesmente não se repita — e, nesse caso, o cache deve sair.
```

---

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
**Usa:** aulas 1, 3 e 8.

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
**Usa:** aulas 3 e 4.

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
**Usa:** aulas 11 e 15.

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
**Usa:** aula 15.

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
**Usa:** aulas 1, 6 e 12.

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
**Usa:** aula 18.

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
**Usa:** aula 13.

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
**Usa:** aulas 15 e 17.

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
**Usa:** aula 5.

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
**Usa:** aula 7.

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
**Usa:** aulas 15 e 17.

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
**Usa:** aulas 19 e 20.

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
