# Fase 4 — Spring Framework e Spring Boot

Dec 11, 2026 · @Eduardo Oliveira Rodrigues Cardoso

Esta fase abre a "caixa-preta" do Spring: como ele cria e conecta objetos, lê configurações, trata requisições e se monitora. São 17 aulas com teoria, código comentado linha a linha, armadilhas reais e um quiz ao fim de cada uma, mais uma prática guiada e um projeto de gestão empresarial.

## Como estudar esta fase

Reserve de 6 a 8 semanas, com 1 a 2 horas por dia. É a fase mais importante da trilha: o Spring é o que separa quem "copia tutoriais" de quem **entende por que o código funciona**. A meta não é decorar anotações, e sim saber responder: *quem criou esse objeto? quando? com qual configuração? por que esta classe foi escolhida?*

### O ecossistema em uma tabela

| Projeto | O que é | Onde aparece na trilha |
| --- | --- | --- |
| **Spring Framework** | O núcleo: contêiner de injeção de dependência, MVC, AOP, eventos, validação | **Esta fase** |
| **Spring Boot** | Configuração automática, servidor embutido, starters, Actuator | **Esta fase** |
| Spring Data | Acesso a dados (JPA, Redis, Mongo) | Fase 5 |
| Spring Security | Autenticação e autorização | Fase 6 |
| Spring Kafka / AMQP | Mensageria | Fase 9 |
| Spring Cloud | Gateway, Config Server, Eureka, Feign | Fase 10 |

Regra mental: o **Framework** é o motor; o **Boot** é o carro montado, com o motor já ligado e configurado com valores padrão sensatos.

### Versões (confira sempre o Initializr)

No fim de 2026, a linha atual é o **Spring Boot 4.x**, construído sobre o **Spring Framework 7.x**: exige **Java 17 ou superior** e funciona com o **Java 25**. O Spring Boot 3.x ainda é muito comum em projetos existentes, e quase tudo desta fase vale para as duas linhas. As diferenças relevantes (pacotes do Jackson, nomes de alguns *starters*, versão do springdoc) são sinalizadas ao longo do texto. A fonte de verdade é o [Spring Initializr](https://start.spring.io) e a documentação em [spring.io](https://spring.io/projects/spring-boot).

### Criando o projeto base

No Initializr, escolha: **Maven** (ou Gradle), **Java 25** (ou 21), a versão atual do Boot e as dependências:

| Dependência | Para quê |
| --- | --- |
| Spring Web | MVC, REST e servidor embutido (Tomcat) |
| Validation | Bean Validation |
| Spring Boot Actuator | Saúde e métricas |
| Spring Boot DevTools | Reinício rápido em desenvolvimento |
| Configuration Processor | Autocompletar propriedades próprias no IDE |
| Spring AOP (ou AspectJ, conforme a versão) | Aspectos (tópico 11) |

Baixe, abra no IntelliJ e rode. A classe gerada é todo o ponto de partida:

```java
@SpringBootApplication
public class GestaoApplication {
    public static void main(String[] args) {
        SpringApplication.run(GestaoApplication.class, args);
    }
}
```

### Estrutura de pacotes recomendada

```
br.com.exemplo.gestao
 ├─ GestaoApplication.java        ← na raiz: o component scan parte daqui
 ├─ config/                       ← @Configuration, @ConfigurationProperties
 ├─ funcionario/                  ← por funcionalidade (feature), não por camada
 │    ├─ FuncionarioController
 │    ├─ FuncionarioService
 │    ├─ FuncionarioRepository
 │    ├─ Funcionario            (domínio)
 │    └─ dto/
 ├─ departamento/
 └─ shared/                       ← exceções, utilitários, eventos comuns
```

A classe `@SpringBootApplication` deve ficar no pacote **raiz**, porque o Spring varre esse pacote e os filhos em busca de componentes. Pacotes fora dela **não são encontrados**.

### O que acontece no `SpringApplication.run`

1. Cria o `ApplicationContext` (o contêiner de beans).
2. Carrega a configuração (`application.yml`, variáveis de ambiente, argumentos) e ativa os *profiles*.
3. Faz o **component scan** e registra as definições de beans.
4. Aplica a **auto-configuração**: decide, pelas bibliotecas presentes e pelas propriedades, quais beans extras criar.
5. Instancia os beans (resolvendo as dependências).
6. Sobe o servidor web embutido (Tomcat).
7. Publica `ApplicationReadyEvent` e executa `CommandLineRunner`/`ApplicationRunner`.

Todos os próximos tópicos são aprofundamentos de um desses sete passos.

### Mapa dos 11 tópicos

| # | Aula | Pergunta que responde | Tempo |
| --- | --- | --- | --- |
| 1 | Inversão de controle e injeção de dependência | Quem cria e conecta os objetos? | 3 dias |
| 2 | Beans: escopos e ciclo de vida | Quantos existem, e quando nascem e morrem? | 2 dias |
| 3 | Classes de configuração e beans explícitos | Como registro o que não é meu? | 2 dias |
| 4 | Spring Boot: auto-configuração e starters | Como ele se configura sozinho? | 3 dias |
| 5 | Subida, runners e empacotamento | O que acontece entre o `main` e o primeiro request? | 2 dias |
| 6 | Spring MVC: a anatomia de uma requisição | Por onde passa um `GET`? | 2 dias |
| 7 | Controllers e rotas: um CRUD completo | Como exponho um recurso com os status certos? | 3 dias |
| 8 | Recebendo dados | Como leio caminho, query, corpo e arquivo? | 2 dias |
| 9 | Devolvendo dados | Como monto a resposta e o JSON? | 2 dias |
| 10 | Tratamento de erros com Problem Details | Como padronizo todos os erros? | 2 dias |
| 11 | Validação com Bean Validation | Como defino o contrato de entrada? | 3 dias |
| 12 | Consumindo APIs com `RestClient` | Como falo com outros serviços sem cair junto? | 3 dias |
| 13 | Configuração externa | Onde mora a configuração, e quem vence? | 3 dias |
| 14 | Perfis | Como mudo o comportamento por ambiente? | 2 dias |
| 15 | Eventos | Como desacoplo efeitos colaterais? | 2 dias |
| 16 | AOP: aspectos e proxies | Por que `@Transactional` às vezes não funciona? | 3 dias |
| 17 | Actuator | Como sei se a aplicação está saudável? | 2 dias |

### Como estudar cada tópico

1. Leia o conceito e **rode o exemplo** no projeto base.
2. **Quebre de propósito** (dependa de um bean que não existe, repita um nome de bean) e leia a mensagem de erro: a pilha de erros do Spring ensina muito.
3. Ligue o log `logging.level.org.springframework=DEBUG` (ou `debug=true`) para **ver** o Spring trabalhando.
4. Faça os exercícios e aplique ao projeto da fase.

O que você já sabe se reaproveita: interfaces e polimorfismo (Fase 1) são a base da injeção de dependência; os beans são *singletons* acessados por muitas threads (Fase 2); e a API REST da Fase 3 passa a ser construída com o framework certo.

## 1. Inversão de controle e injeção de dependência

O Spring é, no fundo, uma fábrica de objetos. Esta aula mostra quem cria os objetos da sua aplicação, por que isso muda o jeito de escrever código e como o contêiner resolve as dependências entre as classes.

:::analogia Analogia — a cozinha do restaurante
Sem o Spring, cada cozinheiro compra seus próprios ingredientes: entra no estoque, escolhe, paga. Se o fornecedor muda, **todo cozinheiro** precisa aprender o novo caminho.

Com o Spring, existe um almoxarife. O cozinheiro diz "preciso de farinha e ovos" e recebe. Trocar o fornecedor é assunto do almoxarife; nenhuma receita muda. O almoxarife é o **contêiner**, e entregar o que foi pedido é a **injeção de dependência**.
:::

### O problema: quem dá o `new`?

```java title="src/main/java/br/com/loja/pedido/PedidoService.java"
// SEM inversão de controle
public class PedidoService {

    private final PedidoRepository repo = new PedidoRepositoryJdbc();   // ① acoplamento fixo
    private final EmailSender email = new SmtpEmailSender("smtp.loja.com", 587);  // ② configuração aqui dentro

    public void confirmar(Long id) {
        Pedido p = repo.buscar(id);
        p.confirmar();
        repo.salvar(p);
        email.enviar(p.getEmail(), "Pedido confirmado");
    }
}
```

```anotacao
3: a classe decide a implementação concreta. Trocar por uma versão em memória exige editar este arquivo.
4: a configuração do servidor de e-mail vaza para dentro da regra de negócio.
7-12: a lógica que importa some no meio da montagem das dependências.
```

Em teste, o problema aparece inteiro: para testar `confirmar`, você precisa de um banco e de um servidor SMTP de verdade.

### A inversão: a classe pede, não constrói

```java title="src/main/java/br/com/loja/pedido/PedidoService.java"
@Service
public class PedidoService {

    private final PedidoRepository repo;
    private final EmailSender email;

    public PedidoService(PedidoRepository repo, EmailSender email) {   // ① dependências declaradas
        this.repo = repo;
        this.email = email;
    }

    @Transactional
    public void confirmar(Long id) {
        Pedido p = repo.buscar(id);
        p.confirmar();
        email.enviar(p.getEmail(), "Pedido confirmado");               // ② só a regra de negócio
    }
}
```

```anotacao
2: @Service marca a classe como candidata a bean. O Spring a encontra na varredura de componentes.
7: construtor único. Desde o Spring 4.3 o @Autowired é dispensável aqui.
4-5: campos final. O compilador garante que ninguém troca a dependência depois.
15: nenhuma menção a SMTP, JDBC ou configuração: a classe só usa contratos.
```

O teste fica assim, sem contêiner nenhum:

```java title="src/test/java/br/com/loja/pedido/PedidoServiceTest.java"
class PedidoServiceTest {

    @Test
    void confirmarEnviaEmail() {
        var repo = new PedidoRepositoryFake(new Pedido(1L, "ana@x.com"));
        var email = new EmailSenderFake();

        new PedidoService(repo, email).confirmar(1L);                  // new comum, sem Spring

        assertThat(email.enviados()).containsExactly("ana@x.com");
    }
}
```

### Como o contêiner monta o grafo

:::fluxo Da classe ao objeto pronto
Varredura | @Component e amigos
Definição | metadados do bean
Resolução | quem depende de quem
Construção | na ordem certa
Injeção | dependências entregues
Pronto | bean no contêiner
:::

O Spring faz isso na subida da aplicação. Se faltar uma dependência, a aplicação **não sobe** — e isso é bom: o erro aparece no deploy, não no primeiro cliente.

```text title="erro de dependência faltando"
Parameter 0 of constructor in br.com.loja.pedido.PedidoService required a bean
of type 'br.com.loja.pedido.PedidoRepository' that could not be found.

Action:
Consider defining a bean of type 'br.com.loja.pedido.PedidoRepository' in your configuration.
```

### As três formas de injetar

```java title="src/main/java/br/com/loja/exemplo/FormasDeInjecao.java"
@Service
class PorConstrutor {                           // ✅ recomendada
    private final PedidoRepository repo;
    PorConstrutor(PedidoRepository repo) { this.repo = repo; }
}

@Service
class PorCampo {                                // ❌ difícil de testar sem reflexão
    @Autowired private PedidoRepository repo;
}

@Service
class PorSetter {                               // ⚠️ só para dependência opcional
    private PedidoRepository repo;
    @Autowired void setRepo(PedidoRepository repo) { this.repo = repo; }
}
```

| Critério | Construtor | Campo | Setter |
| --- | --- | --- | --- |
| Permite `final` | **Sim** | Não | Não |
| Testável com `new` | **Sim** | Não | Parcialmente |
| Dependência obrigatória explícita | **Sim** | Não | Não |
| Denuncia classe com dependências demais | **Sim** (construtor gigante) | Não (esconde) | Não |
| Dependência circular | Falha na subida | Passa despercebida | Passa despercebida |

:::aviso Construtor gigante é um sintoma, não um problema do Spring
Se o construtor tem oito parâmetros, a classe faz coisas demais. A injeção por campo apenas esconde isso. Quebre a classe.
:::

### Os estereótipos

```java title="src/main/java/br/com/loja/exemplo/Estereotipos.java"
@Component      // genérico: qualquer bean
@Service        // regra de negócio
@Repository     // acesso a dados — traduz exceções do banco para a hierarquia do Spring
@Controller     // web, devolve view
@RestController // web, devolve corpo (= @Controller + @ResponseBody)
@Configuration  // classe que define beans com @Bean
```

Funcionalmente, `@Service` e `@Component` são quase idênticos. A diferença é **intenção**: quem lê o código sabe o papel da classe. `@Repository` tem um ganho real: tradução de exceções (Fase 5, aula de JDBC).

### Quando existem duas implementações

```java title="src/main/java/br/com/loja/email/EmailSender.java"
public interface EmailSender { void enviar(String para, String assunto); }
```

```java title="src/main/java/br/com/loja/email/Implementacoes.java"
@Component
@Primary                                   // escolhido quando não há qualificador
class SmtpEmailSender implements EmailSender { /* … */ }

@Component("sendgrid")
class SendGridSender implements EmailSender { /* … */ }
```

```java title="src/main/java/br/com/loja/notificacao/NotificacaoService.java"
@Service
class NotificacaoService {

    NotificacaoService(EmailSender transacional,                       // SmtpEmailSender (@Primary)
                       @Qualifier("sendgrid") EmailSender marketing) { /* … */ }
}
```

Para fugir da `String` mágica, crie um qualificador com nome próprio:

```java title="src/main/java/br/com/loja/email/Marketing.java"
@Qualifier
@Retention(RetentionPolicy.RUNTIME)
@Target({ ElementType.TYPE, ElementType.PARAMETER, ElementType.METHOD })
public @interface Marketing {}
```

```java title="src/main/java/br/com/loja/email/SendGridSender.java"
@Component
@Marketing
class SendGridSender implements EmailSender { /* … */ }
```

```java
NotificacaoService(EmailSender transacional, @Marketing EmailSender marketing) { }
// renomear a anotação quebra a compilação; renomear uma String não quebra nada
```

### Injetando *todas* as implementações: o padrão Strategy

```java title="src/main/java/br/com/loja/frete/FreteService.java"
@Service
public class FreteService {

    private final Map<String, CalculadoraFrete> porModalidade;

    public FreteService(List<CalculadoraFrete> calculadoras) {        // ① o Spring injeta todas
        this.porModalidade = calculadoras.stream()
            .collect(toMap(CalculadoraFrete::modalidade, identity()));
    }

    public BigDecimal calcular(String modalidade, Pedido pedido) {
        CalculadoraFrete c = porModalidade.get(modalidade.toUpperCase());
        if (c == null) throw new ModalidadeDesconhecida(modalidade);  // ② nenhum if por modalidade
        return c.calcular(pedido);
    }
}
```

```anotacao
7: injetar List<T> entrega todos os beans daquele tipo. Map<String, T> entrega indexado pelo nome do bean.
8-9: o índice é montado uma vez, na subida.
13-14: para suportar uma modalidade nova, basta criar a classe. Este arquivo não muda.
```

:::bastidor O que o Spring faz com `List<T>` e `Map<String, T>`
Ao resolver o parâmetro, o contêiner procura **todos** os beans que satisfazem o tipo genérico. Com `List`, respeita `@Order`/`Ordered`. Com `Map`, usa o nome do bean como chave. É o mesmo mecanismo que alimenta listas de `HealthIndicator`, `Filter` e `Converter`.
:::

### Dependência opcional

```java title="src/main/java/br/com/loja/relatorio/RelatorioService.java"
@Service
class RelatorioService {

    private final ObjectProvider<AuditoriaClient> auditoria;          // pode não existir

    RelatorioService(ObjectProvider<AuditoriaClient> auditoria) { this.auditoria = auditoria; }

    void gerar() {
        // …
        auditoria.ifAvailable(a -> a.registrar("relatorio.gerado"));
    }
}
```

```java
// alternativas equivalentes
Alternativa(Optional<AuditoriaClient> auditoria,
            @Autowired(required = false) MetricasClient metricas) { }
```

### Dependência circular

```java
@Service class PedidoService     { PedidoService(NotaFiscalService n) {} }
@Service class NotaFiscalService { NotaFiscalService(PedidoService p) {} }
```

```text
The dependencies of some of the beans in the application context form a cycle:
┌─────┐
|  pedidoService
↑     ↓
|  notaFiscalService
└─────┘
```

A solução é **redesenhar**, não contornar com `@Lazy`:

```java title="src/main/java/br/com/loja/imposto/CalculoImpostos.java"
@Service
class CalculoImpostos { BigDecimal calcular(Pedido p) { /* … */ } }   // o que os dois precisavam

@Service class PedidoService     { PedidoService(CalculoImpostos c) {} }
@Service class NotaFiscalService { NotaFiscalService(CalculoImpostos c) {} }
```

Outra saída é inverter a dependência com um evento (aula 15): `PedidoService` publica `PedidoConfirmado` e `NotaFiscalService` escuta.

:::mapa Mapa mental
**Inversão de controle** é o princípio: quem cria os objetos é o contêiner, não a classe.
**Injeção de dependência** é a técnica: as dependências chegam prontas, de preferência pelo construtor.
**Benefícios reais:** teste sem infraestrutura, troca de implementação sem editar quem usa, configuração em um lugar só.
**Preço:** um grafo de objetos que você não vê. Por isso o Spring falha na subida quando algo não encaixa — e por isso ler o erro de "bean not found" é uma habilidade central.
:::

```quiz
P: Por que a injeção por construtor permite usar campos `final`?
+ Porque o valor é atribuído na construção do objeto, e `final` exige exatamente isso
- Porque o Spring desativa a verificação do compilador para beans
- Porque `final` só vale para tipos primitivos
- Porque o contêiner recria o objeto a cada chamada
> Campos `final` precisam ser atribuídos na declaração ou no construtor. A injeção por campo acontece depois da construção, via reflexão, então `final` não funciona ali.

P: O que acontece se dois beans implementam a mesma interface e nenhum é `@Primary`?
- O Spring escolhe o primeiro em ordem alfabética
+ A aplicação não sobe: `NoUniqueBeanDefinitionException`
- O Spring injeta `null`
- O Spring cria um proxy que chama os dois
> Ambiguidade é erro de configuração, e o Spring prefere falhar na subida a adivinhar. Resolva com `@Primary`, `@Qualifier` ou injetando `List`/`Map`.

P: Ao injetar `List<CalculadoraFrete>`, o que o Spring entrega?
- Uma lista vazia, que você preenche manualmente
+ Todos os beans que implementam `CalculadoraFrete`, respeitando `@Order`
- Apenas o bean marcado com `@Primary`
- Uma lista com um proxy que escolhe a implementação em tempo de execução
> É o mecanismo por trás do padrão Strategy com beans: acrescentar uma implementação nova não exige alterar quem consome a lista.

P: Qual é a forma correta de resolver uma dependência circular entre dois serviços?
- Anotar um dos construtores com `@Lazy`
- Trocar a injeção por construtor por injeção por campo
+ Extrair para um terceiro bean o comportamento de que ambos dependem
- Marcar os dois beans como `@Primary`
> `@Lazy` e injeção por campo apenas escondem o ciclo. O ciclo é um sinal de que a responsabilidade compartilhada ainda não tem casa própria.

P: Qual estereótipo acrescenta tradução de exceções do banco para a hierarquia do Spring?
- `@Service`
- `@Component`
+ `@Repository`
- `@Configuration`
> `@Repository` ativa um pós-processador que converte `SQLException` e exceções específicas de cada provedor em `DataAccessException`, deixando o seu código independente do banco.
```

---

## 2. Beans: escopos e ciclo de vida

Um bean não é só "um objeto criado pelo Spring". Ele tem **quantidade** (escopo) e **etapas** (ciclo de vida). Quase todo bug estranho de inicialização vem de não conhecer essas duas coisas.

:::definicao Bean
Um objeto instanciado, montado e gerenciado pelo contêiner do Spring. O contêiner guarda, para cada bean, uma *definição*: a classe, o escopo, as dependências, os métodos de inicialização e destruição.
:::

### O ciclo de vida, na ordem

```java title="src/main/java/br/com/loja/legado/ConexaoLegado.java"
@Component
public class ConexaoLegado {

    private final String url;

    public ConexaoLegado(@Value("${app.legado.url}") String url) {
        this.url = url;
        System.out.println("1. construtor — dependências já chegaram");
    }

    @PostConstruct
    void abrir() {
        System.out.println("2. @PostConstruct — abrindo conexão com " + url);
    }

    @PreDestroy
    void fechar() {
        System.out.println("3. @PreDestroy — liberando recursos");
    }
}
```

```anotacao
6-9: no construtor as dependências existem, mas o bean ainda não está pronto para uso pelo resto da aplicação.
11-14: @PostConstruct roda depois da injeção completa. É aqui que vão abrir conexão, validar configuração, pré-carregar algo pequeno.
16-19: @PreDestroy roda no desligamento gracioso. Não roda se o processo for morto com kill -9.
```

:::aviso Não use `@PostConstruct` para trabalho pesado
Ele atrasa a subida e, em Kubernetes, pode estourar o tempo do *readiness probe*. Para pré-aquecer cache, escute `ApplicationReadyEvent` (aula 15), que roda **depois** de a aplicação estar no ar.
:::

### Os escopos

| Escopo | Quantidade de objetos | Uso típico |
| --- | --- | --- |
| `singleton` (padrão) | **Um** por contêiner | Serviços, repositórios, configuração |
| `prototype` | Um **a cada injeção ou pedido** | Objeto com estado, builder |
| `request` | Um por requisição HTTP | Contexto da requisição |
| `session` | Um por sessão HTTP | Carrinho em app web com sessão |
| `application` | Um por `ServletContext` | Raro |

:::aviso O erro clássico: prototype dentro de singleton
Um bean `singleton` recebe suas dependências **uma única vez**. Se você injetar um `prototype` nele, vai receber **sempre o mesmo objeto** — o escopo não tem efeito.
:::

```java title="src/main/java/br/com/loja/rascunho/Rascunho.java"
@Component
@Scope(ConfigurableBeanFactory.SCOPE_PROTOTYPE)
public class Rascunho {
    private final String id = UUID.randomUUID().toString();
    public String id() { return id; }
}
```

```java title="src/main/java/br/com/loja/rascunho/UsosDoPrototype.java"
@Service
class Errado {
    private final Rascunho rascunho;
    Errado(Rascunho rascunho) { this.rascunho = rascunho; }           // ❌ sempre o mesmo id
    String novo() { return rascunho.id(); }
}

@Service
class ComProvider {
    private final ObjectProvider<Rascunho> provider;
    ComProvider(ObjectProvider<Rascunho> provider) { this.provider = provider; }
    String novo() { return provider.getObject().id(); }               // ✅ novo a cada chamada
}
```

```java title="src/main/java/br/com/loja/rascunho/RascunhoProxy.java"
@Component
@Scope(value = ConfigurableBeanFactory.SCOPE_PROTOTYPE,
       proxyMode = ScopedProxyMode.TARGET_CLASS)                      // ✅ injeta direto, proxy resolve
public class RascunhoProxy { /* … */ }
```

### Escopos web

```java title="src/main/java/br/com/loja/web/ContextoRequisicao.java"
@Component
@RequestScope                                   // um objeto por requisição HTTP
public class ContextoRequisicao {
    private String correlationId;
    private Instant inicio = Instant.now();
    // getters e setters
}
```

`@RequestScope` e `@SessionScope` já aplicam proxy, então podem ser injetados em singletons sem cerimônia. Em API **stateless** (Fase 6), evite `@SessionScope`.

### Beans condicionais

```java title="src/main/java/br/com/loja/storage/ArmazenamentoConfig.java"
@Configuration
class ArmazenamentoConfig {

    @Bean
    @ConditionalOnProperty(name = "app.storage", havingValue = "s3")
    Armazenamento armazenamentoS3(@Value("${app.s3.bucket}") String bucket) {
        return new ArmazenamentoS3(bucket);
    }

    @Bean
    @ConditionalOnMissingBean(Armazenamento.class)        // só se ninguém definiu outro
    Armazenamento armazenamentoLocal() {
        return new ArmazenamentoLocal(Path.of("/var/loja/arquivos"));
    }
}
```

| Condição | Dispara quando |
| --- | --- |
| `@ConditionalOnProperty` | A propriedade existe com o valor indicado |
| `@ConditionalOnClass` | A classe está no classpath |
| `@ConditionalOnMissingBean` | Ninguém mais definiu um bean daquele tipo |
| `@ConditionalOnBean` | Outro bean existe |
| `@Profile` | O perfil está ativo (aula 14) |

:::bastidor `@ConditionalOnMissingBean` e a ordem de avaliação
Ela só funciona de forma previsível em **auto-configurações**, que o Boot avalia depois das configurações da aplicação. Em duas `@Configuration` suas, a ordem não é garantida.
:::

### Ordem de inicialização

```java title="src/main/java/br/com/loja/infra/Ordem.java"
@Component("migrador")
class MigradorDeEsquema {
    @PostConstruct void rodar() { /* aplica migrations */ }
}

@Component
@DependsOn("migrador")                      // só nasce depois do migrador
class CacheDeParametros {
    @PostConstruct void carregar() { /* lê tabela já migrada */ }
}
```

### Espiando o contêiner

```java title="src/main/java/br/com/loja/infra/Inventario.java"
@Component
class Inventario implements ApplicationRunner {

    private final ApplicationContext ctx;
    Inventario(ApplicationContext ctx) { this.ctx = ctx; }

    @Override public void run(ApplicationArguments args) {
        System.out.println("beans: " + ctx.getBeanDefinitionCount());
        for (String nome : ctx.getBeanNamesForType(CalculadoraFrete.class)) {
            System.out.printf("  %s (singleton=%s)%n", nome, ctx.isSingleton(nome));
        }
    }
}
```

:::mapa Mapa mental
**Escopo** responde "quantos objetos existem". O padrão é um só, e é isso que você quer em 95% dos casos.
**Ciclo de vida** responde "o que roda, e quando". Construtor → injeção → `@PostConstruct` → uso → `@PreDestroy`.
**Condicionais** respondem "este bean deve existir aqui?". São a base da auto-configuração da próxima aula.
**Regra de bolso:** bean singleton **sem estado mutável**. Estado por requisição vai em parâmetro de método ou em um bean `@RequestScope`.
:::

```quiz
P: Você injeta um bean `prototype` em um `@Service` singleton e chama o método duas vezes. Quantos objetos diferentes do prototype foram criados?
+ Um só: o singleton recebe a dependência uma única vez
- Dois, um por chamada
- Nenhum: o Spring recusa a injeção
- Depende do `proxyMode` padrão, que é TARGET_CLASS
> O escopo do prototype vale no momento da **resolução**. Para obter um novo objeto a cada uso, injete `ObjectProvider` ou declare o prototype com `proxyMode = TARGET_CLASS`.

P: Qual é a ordem correta de execução?
- @PostConstruct → construtor → injeção
+ construtor → injeção das dependências → @PostConstruct
- injeção → construtor → @PostConstruct
- @PostConstruct → @PreDestroy → construtor
> Com injeção por construtor, as dependências chegam junto com a construção; `@PostConstruct` roda depois que o bean está completamente montado.

P: Por que pré-aquecer um cache grande em `@PostConstruct` é arriscado?
- Porque `@PostConstruct` não tem acesso às dependências
+ Porque atrasa a subida e pode estourar o tempo do *readiness probe*
- Porque o método é chamado uma vez por requisição
- Porque o Spring ignora exceções lançadas ali
> O ciclo de vida do bean acontece antes de a aplicação aceitar tráfego. Trabalho demorado vai em `ApplicationReadyEvent` ou em uma tarefa agendada.

P: `@ConditionalOnMissingBean` é confiável em qual situação?
+ Em auto-configurações, avaliadas depois das configurações da aplicação
- Entre duas classes `@Configuration` da própria aplicação
- Dentro do mesmo método `@Bean`
- Apenas quando combinada com `@Primary`
> É por isso que ela aparece em todo *starter*: permite que a aplicação sobrescreva o padrão sem conflito.

P: Em qual situação `@PreDestroy` **não** roda?
- No desligamento gracioso do Spring Boot
- Ao fechar o contexto em um teste
+ Quando o processo é encerrado com `kill -9`
- Quando o bean é `singleton`
> `SIGKILL` não dá chance de limpeza. Por isso recursos críticos precisam de outras garantias, como transações curtas e idempotência.
```

---

## 3. Classes de configuração e beans explícitos

Nem toda classe pode receber `@Component`: as que vêm de bibliotecas, por exemplo. Para essas existe o método `@Bean`, e é também assim que você personaliza o que o Boot configurou sozinho.

### `@Configuration` e `@Bean`

```java title="src/main/java/br/com/loja/config/IntegracaoConfig.java"
@Configuration
public class IntegracaoConfig {

    @Bean                                                     // ① nome do bean = nome do método
    RestClient correiosClient(RestClient.Builder builder,     // ② dependências como parâmetros
                              @Value("${app.correios.url}") String url) {
        return builder.baseUrl(url).build();
    }

    @Bean(destroyMethod = "shutdown")                         // ③ limpeza no desligamento
    ExecutorService relatorioExecutor() {
        return Executors.newFixedThreadPool(4);
    }

    @Bean
    @ConditionalOnMissingBean
    Relogio relogio() { return Relogio.sistema(); }           // ④ facilita testar data e hora
}
```

```anotacao
4: o bean se chama "correiosClient". Use @Bean("outroNome") para mudar.
5-6: tudo que o método recebe é resolvido pelo contêiner, inclusive valores de configuração.
10: destroyMethod garante que o pool de threads seja encerrado junto com a aplicação.
17: injetar um Relógio em vez de chamar Instant.now() espalhado deixa o teste determinístico.
```

:::bastidor Por que chamar um `@Bean` de dentro de outro não cria dois objetos
Em uma classe `@Configuration`, o Spring gera uma subclasse por CGLIB que intercepta as chamadas entre métodos `@Bean`. Ao chamar `relogio()` dentro de outro método `@Bean`, você recebe **o singleton do contêiner**, não um objeto novo. Isso é o "modo full". Em uma classe anotada só com `@Component`, isso **não** acontece, e você cria objetos soltos sem perceber.
:::

### Substituir ou ajustar o que o Boot criou

```java title="src/main/java/br/com/loja/config/JacksonConfig.java"
@Configuration
class JacksonConfig {

    // Opção A — SUBSTITUI o ObjectMapper padrão por completo
    @Bean
    ObjectMapper objectMapper() {
        return JsonMapper.builder()
            .addModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
            .serializationInclusion(JsonInclude.Include.NON_NULL)
            .build();
    }

    // Opção B — AJUSTA o padrão, mantendo tudo que o Boot já configurou
    @Bean
    Jackson2ObjectMapperBuilderCustomizer jsonCustomizer() {
        return builder -> builder
            .serializationInclusion(JsonInclude.Include.NON_NULL)
            .featuresToDisable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    }
}
```

:::dica Prefira ajustar a substituir
A opção A descarta dezenas de configurações que o Boot aplicou (módulos registrados, tratamento de datas, propriedades do `application.yml`). A opção B muda só o que você quer.
:::

:::aviso Jackson 2 e Jackson 3
O Spring Boot 4 adota o **Jackson 3**, cujos pacotes mudaram (`tools.jackson.*`) e cujos padrões são outros. Antes de copiar configuração de Jackson, confira a documentação da sua versão.
:::

### Importando configuração

```java title="src/main/java/br/com/loja/config/AppConfig.java"
@Configuration
@Import({ IntegracaoConfig.class, SegurancaConfig.class })    // composição explícita
@PropertySource("classpath:integracao.properties")            // fonte extra de propriedades
class AppConfig {}
```

### Onde a varredura de componentes olha

```java title="src/main/java/br/com/loja/LojaApplication.java"
@SpringBootApplication                       // varre br.com.loja e subpacotes
public class LojaApplication {
    public static void main(String[] args) { SpringApplication.run(LojaApplication.class, args); }
}
```

```java
// quando o código vive fora do pacote raiz
@SpringBootApplication(scanBasePackages = { "br.com.loja", "br.com.comum" })
```

:::erro "Meu @Service não virou bean"
Em 9 de 10 casos a classe está **fora** do pacote da classe `@SpringBootApplication`. A varredura começa no pacote dela e desce. Mova a classe para dentro, ou acrescente `scanBasePackages`.
:::

:::mapa Mapa mental
`@Component` serve para **o seu** código: o Spring encontra pela varredura.
`@Bean` serve para **código de terceiros** e para quando a construção tem lógica.
`@Configuration` agrupa `@Bean` e ganha o proxy que garante um objeto só por bean.
Para personalizar o Boot, prefira `*Customizer` a substituir o bean inteiro.
:::

```quiz
P: Qual é a diferença prática entre `@Configuration` e `@Component` em uma classe com métodos `@Bean`?
+ Em `@Configuration`, chamadas entre métodos `@Bean` devolvem o singleton; em `@Component`, criam objetos novos
- Nenhuma: são sinônimos
- `@Component` não permite métodos `@Bean`
- `@Configuration` só funciona com XML
> O proxy CGLIB do "modo full" é o que garante a identidade dos beans. É um dos bugs mais sutis de configuração do Spring.

P: Você quer apenas desativar a escrita de datas como timestamp, mantendo todo o resto do Jackson configurado pelo Boot. O que usar?
- Um bean `ObjectMapper` novo
+ Um bean `Jackson2ObjectMapperBuilderCustomizer`
- `@JsonFormat` em cada campo de data
- Um `@Bean` anotado com `@Primary` e `@Lazy`
> Substituir o `ObjectMapper` descarta a configuração acumulada pela auto-configuração e pelas propriedades.

P: Um `@Service` que você criou não aparece no contêiner. Qual é a causa mais provável?
- Falta `@Autowired` no construtor
+ A classe está fora do pacote raiz varrido pela aplicação
- Falta declarar a classe em `application.yml`
- O Spring só reconhece `@Component`, não `@Service`
> A varredura parte do pacote da classe `@SpringBootApplication`. Qualquer coisa acima dele fica de fora.

P: Para que serve `@Bean(destroyMethod = "shutdown")`?
+ Para o Spring chamar `shutdown()` no bean durante o desligamento do contexto
- Para impedir que o bean seja criado mais de uma vez
- Para destruir o bean depois de cada requisição
- Para marcar o bean como `prototype`
> É o equivalente de `@PreDestroy` para objetos de terceiros, que você não pode anotar.
```

---

## 4. Spring Boot: auto-configuração e starters

O Spring Framework é poderoso e cheio de configuração. O Boot responde a isso com uma ideia simples: **opinião com escape**. Ele configura o que der para deduzir e sai do caminho quando você discorda.

:::analogia Analogia — apartamento mobiliado
O Spring Framework é um apartamento vazio: você escolhe cada móvel. O Boot entrega mobiliado, com o que a maioria usaria. Não gostou do sofá? Troque o sofá — não precisa esvaziar o apartamento.
:::

### Abrindo `@SpringBootApplication`

```java title="src/main/java/br/com/loja/LojaApplication.java"
@SpringBootApplication
public class LojaApplication {
    public static void main(String[] args) {
        SpringApplication.run(LojaApplication.class, args);
    }
}
```

```java title="equivalente, sem o atalho"
@Configuration                 // esta classe pode declarar @Bean
@EnableAutoConfiguration       // ligue as auto-configurações
@ComponentScan("br.com.loja")  // varra este pacote
public class LojaApplication { /* … */ }
```

### Starter: um pacote de dependências coerentes

```xml title="pom.xml"
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-web</artifactId>
</dependency>
```

Essa única linha traz Spring MVC, Jackson, validação, logging e **Tomcat embutido** — todos em versões testadas entre si. O "testadas entre si" é o maior valor do Boot: você não gerencia 40 versões.

| Starter | Entrega |
| --- | --- |
| `web` | MVC, Jackson, Tomcat embutido |
| `data-jpa` | Hibernate, Spring Data, pool HikariCP |
| `security` | Spring Security |
| `validation` | Hibernate Validator |
| `actuator` | Endpoints de saúde e métricas |
| `test` | JUnit 5, Mockito, AssertJ, MockMvc |

### Como a auto-configuração decide

:::fluxo A decisão, bean por bean
Classpath | o que há nas dependências
Condições | @ConditionalOnClass e amigos
Seus beans | @ConditionalOnMissingBean
Propriedades | application.yml
Resultado | bean criado ou ignorado
:::

```java title="exemplo simplificado de uma auto-configuração do próprio Boot"
@AutoConfiguration
@ConditionalOnClass(DataSource.class)                       // ① há JDBC no classpath?
@EnableConfigurationProperties(DataSourceProperties.class)  // ② leia spring.datasource.*
class DataSourceAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean(DataSource.class)             // ③ você já definiu um? então não faço nada
    DataSource dataSource(DataSourceProperties props) {
        return props.initializeDataSourceBuilder().build();
    }
}
```

### O relatório de condições: a ferramenta mais subutilizada

```bash title="terminal"
./mvnw spring-boot:run -Dspring-boot.run.arguments=--debug
# ou
java -jar app.jar --debug
```

```text title="saída (recortada)"
============================
CONDITIONS EVALUATION REPORT
============================

Positive matches:
-----------------
   DataSourceAutoConfiguration matched:
      - @ConditionalOnClass found required class 'javax.sql.DataSource' (OnClassCondition)

Negative matches:
-----------------
   RedisAutoConfiguration:
      Did not match:
         - @ConditionalOnClass did not find required class
           'org.springframework.data.redis.core.RedisOperations' (OnClassCondition)
```

:::dica Leia este relatório antes de perguntar "por quê"
"Por que o Spring criou isso?" e "por que o meu bean não apareceu?" têm resposta literal aqui. É mais rápido que qualquer busca na internet.
:::

### Escrevendo o seu próprio starter

É assim que empresas distribuem configuração entre times: a biblioteca traz os beans, a aplicação só adiciona a dependência.

```java title="src/main/java/br/com/comum/notificador/NotificadorProperties.java"
@ConfigurationProperties(prefix = "notificador")
public record NotificadorProperties(String url, @DefaultValue("PT5S") Duration timeout) {}
```

```java title="src/main/java/br/com/comum/notificador/NotificadorAutoConfiguration.java"
@AutoConfiguration
@ConditionalOnClass(NotificadorClient.class)
@EnableConfigurationProperties(NotificadorProperties.class)
public class NotificadorAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean
    @ConditionalOnProperty(prefix = "notificador", name = "enabled", matchIfMissing = true)
    NotificadorClient notificadorClient(NotificadorProperties props) {
        return new NotificadorClient(props.url(), props.timeout());
    }
}
```

```text title="src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports"
br.com.comum.notificador.NotificadorAutoConfiguration
```

```anotacao
@AutoConfiguration: marca a classe como auto-configuração (substitui o antigo spring.factories).
@ConditionalOnClass: só age se a biblioteca realmente estiver no classpath do consumidor.
@ConditionalOnMissingBean: a aplicação pode declarar o próprio NotificadorClient e vencer.
matchIfMissing = true: ligado por padrão, desligável com notificador.enabled=false.
arquivo .imports: é como o Boot descobre a classe. Sem ele, nada acontece.
```

### Desligando uma auto-configuração

```java
@SpringBootApplication(exclude = { DataSourceAutoConfiguration.class })
```

```yaml title="src/main/resources/application.yml"
spring:
  autoconfigure:
    exclude:
      - org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration
```

:::mapa Mapa mental
**Starter** = dependências coerentes em uma linha.
**Auto-configuração** = beans criados por dedução, sempre com condições.
**`@ConditionalOnMissingBean`** = o escape: o seu bean sempre vence.
**`--debug`** = o relatório que explica cada decisão.
Entender esses quatro itens transforma o Boot de mágica em mecanismo.
:::

```quiz
P: O que `spring-boot-starter-web` entrega além das bibliotecas do MVC?
+ Um servidor Tomcat embutido e versões testadas em conjunto
- Um banco de dados em memória
- Configuração de segurança padrão
- Um cliente HTTP configurado
> O servidor embutido é o que permite `java -jar app.jar` sem instalar nada. A compatibilidade entre versões vem do BOM do Boot.

P: Você declarou o seu próprio `DataSource`. O que a auto-configuração do Boot faz?
- Sobrescreve o seu na subida
+ Recua, por causa de `@ConditionalOnMissingBean`
- Cria os dois e usa o `@Primary`
- Falha com `NoUniqueBeanDefinitionException`
> Esse é o contrato do Boot: opinião com escape. O bean da aplicação tem precedência.

P: Qual é a forma mais rápida de descobrir por que um bean esperado não foi criado?
- Ler o código-fonte da auto-configuração
+ Subir com `--debug` e ler o relatório de condições
- Remover dependências até funcionar
- Ativar `logging.level.root=TRACE`
> O relatório lista, para cada auto-configuração, a condição exata que passou ou falhou.

P: O que registra uma auto-configuração própria para o Boot encontrar?
- Uma entrada em `application.yml`
- A anotação `@Component` na classe
+ Uma linha no arquivo `META-INF/spring/...AutoConfiguration.imports`
- O nome do pacote terminando em `.autoconfigure`
> Em versões antigas isso ficava em `spring.factories`. Esquecer esse arquivo é o erro número um de quem escreve o primeiro starter.
```

---

## 5. Subida, runners e empacotamento

Entre o `main` e o primeiro `curl` respondido acontece bastante coisa. Esta aula mostra o que, em que ordem, como interferir e como empacotar o resultado para rodar em qualquer lugar.

### O que acontece em `SpringApplication.run`

:::fluxo Da JVM ao primeiro request
main() | JVM inicia
Ambiente | perfis e propriedades
Contexto | contêiner criado
Beans | singletons construídos
Servidor | Tomcat na porta
Runners | seu código de partida
Ready | aceita tráfego
:::

```text title="log de uma subida típica"
  .   ____          _            __ _ _
 /\\ / ___'_ __ _ _(_)_ __  __ _ \ \ \ \
( ( )\___ | '_ | '_| | '_ \/ _` | \ \ \ \
 \\/  ___)| |_)| | | | | || (_| |  ) ) ) )
  '  |____| .__|_| |_|_| |_\__, | / / / /

Starting LojaApplication using Java 25
The following 1 profile is active: "dev"
Tomcat initialized with port 8080 (http)
Root WebApplicationContext: initialization completed in 812 ms
Started LojaApplication in 1.74 seconds (process running for 1.98)
```

### Personalizando a subida

```java title="src/main/java/br/com/loja/LojaApplication.java"
@SpringBootApplication
public class LojaApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(LojaApplication.class);
        app.setBannerMode(Banner.Mode.OFF);                        // ① sem o banner
        app.setDefaultProperties(Map.of("server.port", "8081"));   // ② padrão, sobrescrevível
        app.setAdditionalProfiles("local");                        // ③ perfil extra
        app.addListeners((ApplicationReadyEvent e) ->              // ④ no ar
            System.out.println("pronto em " + e.getTimeTaken().toMillis() + " ms"));
        app.run(args);
    }
}
```

```anotacao
7: o banner é bonito, mas polui o log em produção.
8: setDefaultProperties define o piso: argumentos e variáveis de ambiente ainda vencem.
9: perfis somados aos que vierem de fora.
10-11: ApplicationReadyEvent é o gancho certo para "a aplicação está no ar".
```

### Código que roda na partida

```java title="src/main/java/br/com/loja/infra/Inicializacao.java"
@Component
@Order(1)
class CargaInicial implements CommandLineRunner {
    @Override public void run(String... args) {
        // argumentos crus, como vieram da linha de comando
    }
}

@Component
@Order(2)
class ChecagemDeAmbiente implements ApplicationRunner {
    @Override public void run(ApplicationArguments args) {
        if (args.containsOption("reindexar")) { /* --reindexar */ }
        System.out.println("não-opções: " + args.getNonOptionArgs());
    }
}
```

| | `CommandLineRunner` | `ApplicationRunner` |
| --- | --- | --- |
| Recebe | `String...` cru | `ApplicationArguments` já interpretado |
| Melhor para | Scripts simples | Ler `--flags` e valores |

:::aviso Um runner que lança exceção derruba a aplicação
Isso costuma ser o certo (melhor não subir do que subir quebrado), mas seja intencional: envolva em `try/catch` o que for apenas desejável.
:::

### Desligamento gracioso

```yaml title="src/main/resources/application.yml"
server:
  shutdown: graceful            # termina as requisições em andamento antes de fechar
spring:
  lifecycle:
    timeout-per-shutdown-phase: 20s
```

Sem isso, um deploy derruba requisições pela metade. Com isso, o Tomcat para de aceitar conexões novas, termina as que já estão rodando e só então fecha.

### Empacotamento: o *fat jar*

```bash title="terminal"
./mvnw clean package                      # gera target/loja-0.0.1-SNAPSHOT.jar
java -jar target/loja-0.0.1-SNAPSHOT.jar --spring.profiles.active=prod
java -Xmx512m -jar app.jar                # opções da JVM vêm ANTES do -jar
```

```text title="estrutura do jar"
BOOT-INF/classes/     ← suas classes e recursos
BOOT-INF/lib/         ← todas as dependências, como jars
META-INF/MANIFEST.MF  ← Main-Class: org.springframework.boot.loader.launch.JarLauncher
org/springframework/boot/loader/  ← o carregador que sabe ler jars dentro de jar
```

:::bastidor Por que existe um `JarLauncher`
A especificação do Java não sabe carregar um jar de dentro de outro jar. O Boot resolve isso com um `ClassLoader` próprio, cujo ponto de entrada é o `JarLauncher`. Por isso o `Main-Class` do manifesto **não** é a sua classe: a sua vai em `Start-Class`.
:::

### Docker em camadas

```dockerfile title="Dockerfile"
# ── build ────────────────────────────────────────────────
FROM eclipse-temurin:25-jdk-alpine AS build
WORKDIR /src
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN ./mvnw -B dependency:go-offline          # ① cacheia dependências
COPY src/ src/
RUN ./mvnw -B clean package -DskipTests

# ── runtime ──────────────────────────────────────────────
FROM eclipse-temurin:25-jre-alpine AS runtime
RUN addgroup -S app && adduser -S app -G app     # ② não roda como root
WORKDIR /app
COPY --from=build /src/target/*.jar app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=75","-jar","/app/app.jar"]
```

```anotacao
7: esta camada só muda quando o pom muda. Builds seguintes ficam muito mais rápidos.
13: imagem final com JRE, não JDK: menor e com menos superfície de ataque.
14: usuário sem privilégios é requisito básico de segurança (Fase 6).
19: MaxRAMPercentage faz a JVM respeitar o limite de memória do contêiner.
```

```bash title="terminal"
docker build -t loja:1.0 .
docker run -p 8080:8080 -e SPRING_PROFILES_ACTIVE=prod -e DB_URL=... loja:1.0
```

:::mapa Mapa mental
`SpringApplication.run` prepara ambiente → cria contexto → instancia beans → sobe o servidor → dispara runners → publica `ApplicationReadyEvent`.
Trabalho de partida vai em **runner** ou no evento *ready*, nunca em `@PostConstruct` pesado.
O artefato é um **jar executável** com servidor embutido; o contêiner apenas o carrega, sem root e com memória limitada.
:::

```quiz
P: Qual é o gancho certo para pré-aquecer um cache depois que a aplicação está no ar?
- `@PostConstruct` no bean do cache
+ Um listener de `ApplicationReadyEvent`
- O construtor da classe `@SpringBootApplication`
- Um bloco `static` na classe principal
> `ApplicationReadyEvent` é publicado depois que o contexto subiu e o servidor está aceitando conexões, então o trabalho não atrasa o *startup*.

P: Por que o `Main-Class` do manifesto de um fat jar não é a sua classe?
+ Porque o `JarLauncher` precisa instalar um `ClassLoader` capaz de ler jars aninhados
- Porque o Spring exige um nome fixo para a classe principal
- Porque o Maven não consegue escrever o nome da classe da aplicação
- Porque a sua classe é carregada apenas em modo de desenvolvimento
> A sua classe vai em `Start-Class`. O launcher lê essa entrada depois de preparar o carregamento das bibliotecas em `BOOT-INF/lib`.

P: O que `server.shutdown: graceful` muda durante um deploy?
- Reinicia a aplicação automaticamente em caso de erro
+ Para de aceitar conexões novas e aguarda as requisições em andamento terminarem
- Salva o estado da aplicação em disco
- Aumenta o tempo limite das requisições em andamento indefinidamente
> O tempo máximo de espera é controlado por `spring.lifecycle.timeout-per-shutdown-phase`.

P: Qual flag faz a JVM respeitar o limite de memória do contêiner?
- `-Xms512m`
+ `-XX:MaxRAMPercentage=75`
- `-Dspring.profiles.active=prod`
- `--enable-preview`
> Valores fixos como `-Xmx` ignoram mudanças no limite do contêiner; a porcentagem se adapta ao que o orquestrador concedeu.
```

---

## 6. Spring MVC: a anatomia de uma requisição

Antes de escrever o próximo controller, vale saber o caminho que um `GET /api/produtos/1` percorre. Quase toda dúvida sobre filtros, erros e serialização se resolve com esse mapa na cabeça.

:::definicao DispatcherServlet
O *front controller* do Spring MVC: um único servlet que recebe todas as requisições e delega a quem sabe tratá-las. É ele que descobre o método do controller, converte parâmetros, chama a sua classe e transforma o retorno em resposta.
:::

### O caminho completo

:::fluxo Request → Response
Filtros | servlet filters
Dispatcher | front controller
HandlerMapping | qual método?
Interceptors | preHandle
Argument Resolvers | montam os parâmetros
Controller | seu código
Message Converter | objeto vira JSON
Resposta | volta pelos filtros
:::

| Etapa | Quem faz | O que você costuma plugar aqui |
| --- | --- | --- |
| Filtro | `jakarta.servlet.Filter` | Correlation id, CORS, segurança |
| Mapeamento | `RequestMappingHandlerMapping` | `@GetMapping` e companhia |
| Interceptor | `HandlerInterceptor` | Métricas, auditoria por rota |
| Resolução de argumento | `HandlerMethodArgumentResolver` | `@PathVariable`, `@RequestBody`, `@AuthenticationPrincipal` |
| Conversão | `HttpMessageConverter` | Jackson, XML, binário |
| Erro | `HandlerExceptionResolver` | `@RestControllerAdvice` |

### Filtro ou interceptor?

```java title="src/main/java/br/com/loja/web/CorrelationIdFilter.java"
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class CorrelationIdFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {

        String id = Optional.ofNullable(req.getHeader("X-Correlation-Id"))
            .filter(s -> !s.isBlank())
            .orElse(UUID.randomUUID().toString().substring(0, 8));

        MDC.put("correlationId", id);               // ① aparece em TODO log desta requisição
        res.setHeader("X-Correlation-Id", id);      // ② o cliente recebe de volta
        try {
            chain.doFilter(req, res);
        } finally {
            MDC.clear();                            // ③ obrigatório: a thread é reaproveitada
        }
    }
}
```

```anotacao
3: OncePerRequestFilter evita execução dupla em forwards internos.
4: HIGHEST_PRECEDENCE: queremos o id antes de qualquer outro filtro logar algo.
14: o MDC é por thread; sem o clear, a próxima requisição herda o id da anterior.
```

```java title="src/main/java/br/com/loja/web/TempoInterceptor.java"
@Component
public class TempoInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(TempoInterceptor.class);

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        req.setAttribute("inicio", System.nanoTime());
        if (handler instanceof HandlerMethod hm) {          // ① o interceptor SABE qual método vai rodar
            MDC.put("handler", hm.getShortLogMessage());
        }
        return true;                                        // ② false interrompe a requisição
    }

    @Override
    public void afterCompletion(HttpServletRequest req, HttpServletResponse res, Object h, Exception ex) {
        long ms = (System.nanoTime() - (long) req.getAttribute("inicio")) / 1_000_000;
        log.info("{} {} -> {} em {} ms", req.getMethod(), req.getRequestURI(), res.getStatus(), ms);
    }
}
```

```java title="src/main/java/br/com/loja/web/WebConfig.java"
@Configuration
class WebConfig implements WebMvcConfigurer {

    private final TempoInterceptor interceptor;
    WebConfig(TempoInterceptor interceptor) { this.interceptor = interceptor; }

    @Override public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(interceptor)
                .addPathPatterns("/api/**")
                .excludePathPatterns("/api/health");
    }
}
```

| | Filtro | Interceptor |
| --- | --- | --- |
| Camada | Servlet (antes do Spring) | Spring MVC |
| Enxerga o método do controller | Não | **Sim** (`HandlerMethod`) |
| Pode alterar request e response crus | **Sim** | Limitado |
| Roda em recurso estático | Sim | Conforme o padrão de URL |
| Bom para | Segurança, CORS, log cru | Métricas e regras por rota |

### Conversão de tipos antes do controller

```java title="src/main/java/br/com/loja/web/StringParaStatusConverter.java"
@Component
class StringParaStatusConverter implements Converter<String, StatusPedido> {
    @Override public StatusPedido convert(String origem) {
        return StatusPedido.valueOf(origem.trim().toUpperCase());
    }
}
```

```java
@GetMapping("/por-status")
List<PedidoDto> porStatus(@RequestParam StatusPedido status) { /* aceita "pago", "PAGO", " Pago " */ }
```

:::bastidor Como o `@RequestBody` vira objeto
O `RequestResponseBodyMethodProcessor` escolhe um `HttpMessageConverter` pelo cabeçalho `Content-Type`. Para `application/json`, é o `MappingJackson2HttpMessageConverter`, que usa o `ObjectMapper` do contexto. Trocar o `ObjectMapper` (aula 3) muda a desserialização de **toda** a aplicação.
:::

:::mapa Mapa mental
Uma requisição atravessa **filtros** (servlet) → **DispatcherServlet** → **interceptors** → **resolvers de argumento** → **seu método** → **message converter** → volta.
Erro lançado **no controller** passa pelo `@RestControllerAdvice`. Erro lançado **em um filtro** não passa — é por isso que a Fase 6 configura um `AuthenticationEntryPoint` separado.
:::

```quiz
P: Onde colocar um gerador de `X-Correlation-Id` que precisa valer para absolutamente toda requisição?
+ Em um filtro de servlet, com a maior precedência
- Em um `HandlerInterceptor`
- Em um `@RestControllerAdvice`
- No construtor do controller
> O interceptor roda só depois do `DispatcherServlet` e não cobre requisições barradas antes dele.

P: O que um interceptor consegue fazer que um filtro não consegue?
- Alterar o corpo cru da requisição
+ Saber qual método de controller vai tratar a requisição
- Bloquear a requisição
- Ler cabeçalhos HTTP
> O parâmetro `handler` do `preHandle` é um `HandlerMethod`, com a classe e o método alvo.

P: Uma exceção lançada dentro de um filtro de segurança chega ao seu `@RestControllerAdvice`?
- Sim, sempre
+ Não: o advice só cobre exceções a partir do `DispatcherServlet`
- Só se o filtro for anotado com `@Component`
- Só em modo de desenvolvimento
> Por isso o Spring Security tem `AuthenticationEntryPoint` e `AccessDeniedHandler` próprios para padronizar 401 e 403.

P: Quem transforma o objeto devolvido pelo controller em JSON?
- O `DispatcherServlet`, diretamente
+ Um `HttpMessageConverter`, normalmente o do Jackson
- O `HandlerMapping`
- O Tomcat
> É também por isso que trocar o `ObjectMapper` afeta todas as respostas da aplicação.
```

---

## 7. Controllers e rotas: um CRUD completo

Agora o código que você mais vai escrever. A meta aqui é um recurso REST inteiro, com os códigos de status corretos — que é onde a maioria das APIs erra.

### O CRUD, do começo ao fim

```java title="src/main/java/br/com/loja/produto/ProdutoController.java"
@RestController
@RequestMapping("/api/produtos")
public class ProdutoController {

    private final ProdutoService service;

    public ProdutoController(ProdutoService service) { this.service = service; }

    @GetMapping
    public Page<ProdutoResumo> listar(
            @RequestParam(required = false) String nome,
            @PageableDefault(size = 20, sort = "nome") Pageable pageable) {
        return service.buscar(nome, pageable);                              // 200
    }

    @GetMapping("/{id}")
    public ProdutoDetalhe porId(@PathVariable Long id) {
        return service.porId(id);                                           // 200 ou 404 via exceção
    }

    @PostMapping
    public ResponseEntity<ProdutoDetalhe> criar(@Valid @RequestBody ProdutoRequest req,
                                                UriComponentsBuilder uri) {
        ProdutoDetalhe criado = service.criar(req);
        URI local = uri.path("/api/produtos/{id}").buildAndExpand(criado.id()).toUri();
        return ResponseEntity.created(local).body(criado);                  // 201 + Location
    }

    @PutMapping("/{id}")
    public ProdutoDetalhe substituir(@PathVariable Long id,
                                     @Valid @RequestBody ProdutoRequest req) {
        return service.substituir(id, req);                                 // 200
    }

    @PatchMapping("/{id}/preco")
    public ProdutoDetalhe reprecificar(@PathVariable Long id,
                                       @Valid @RequestBody PrecoRequest req) {
        return service.reprecificar(id, req.preco());                       // 200
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable Long id) {
        service.excluir(id);                                                // 204, sem corpo
    }
}
```

```anotacao
1: @RestController = @Controller + @ResponseBody: todo retorno vira corpo da resposta.
2: o prefixo vale para todos os métodos da classe.
9-13: listagem SEMPRE paginada. Sem teto, um cliente pede 1 milhão de linhas.
22-26: 201 com Location é o que diferencia uma API bem-feita de uma que devolve 200 para tudo.
29-33: PUT substitui o recurso inteiro; PATCH altera uma parte.
41-43: 204 significa "fiz, e não tenho nada a dizer". Não devolva corpo.
```

### A tabela que resolve 90% das dúvidas de status

| Situação | Status | Corpo | Cabeçalho |
| --- | --- | --- | --- |
| Listou | 200 | Página | — |
| Criou | **201** | O recurso criado | `Location` |
| Atualizou | 200 (ou 204) | O recurso | — |
| Excluiu | **204** | Nenhum | — |
| Entrada inválida | **400** | `ProblemDetail` | — |
| Sem credencial | **401** | `ProblemDetail` | `WWW-Authenticate` |
| Sem permissão | **403** | `ProblemDetail` | — |
| Não existe | **404** | `ProblemDetail` | — |
| Conflito (duplicado, versão) | **409** | `ProblemDetail` | — |
| Regra de negócio violada | **422** | `ProblemDetail` | — |
| Excesso de requisições | **429** | `ProblemDetail` | `Retry-After` |

:::aviso 200 para tudo é um antipadrão
Uma API que devolve `200 {"erro": "não encontrado"}` obriga todo cliente a inspecionar o corpo para saber se deu certo. O status existe exatamente para isso.
:::

### Variações do mapeamento

```java title="src/main/java/br/com/loja/exemplo/Mapeamentos.java"
@GetMapping                                   // GET /api/produtos
@GetMapping("/{id}")                          // GET /api/produtos/42
@GetMapping("/{id}/itens/{itemId}")           // dois path variables
@GetMapping(params = "resumo")                // só quando ?resumo aparece
@GetMapping(headers = "X-API-Version=2")      // versionamento por cabeçalho
@GetMapping(produces = MediaType.APPLICATION_XML_VALUE)      // negociação de conteúdo
@PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE) // upload
@RequestMapping(method = { RequestMethod.PUT, RequestMethod.PATCH })
```

:::aviso Ordem e ambiguidade de rotas
`/produtos/destaques` e `/produtos/{id}` conflitam se `{id}` aceitar texto. O Spring prefere o padrão mais específico, mas o jeito seguro é restringir a variável:

```java
@GetMapping("/{id:\\d+}")                     // só dígitos
```
:::

### Testando o controller isoladamente

```java title="src/test/java/br/com/loja/produto/ProdutoControllerTest.java"
@WebMvcTest(ProdutoController.class)          // sobe só a camada web
class ProdutoControllerTest {

    @Autowired MockMvc mvc;
    @MockitoBean ProdutoService service;      // o serviço é simulado

    @Test
    void criarDevolve201ComLocation() throws Exception {
        given(service.criar(any())).willReturn(new ProdutoDetalhe(7L, "Caneca", new BigDecimal("19.90")));

        mvc.perform(post("/api/produtos")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"nome":"Caneca","preco":19.90,"categoriaId":1}"""))
           .andExpect(status().isCreated())
           .andExpect(header().string("Location", endsWith("/api/produtos/7")))
           .andExpect(jsonPath("$.nome").value("Caneca"));
    }

    @Test
    void excluirDevolve204() throws Exception {
        mvc.perform(delete("/api/produtos/7")).andExpect(status().isNoContent());
    }
}
```

:::nota `@MockitoBean` e `@MockBean`
A anotação mudou de nome nas versões recentes do Spring Boot (`@MockBean` foi depreciada em favor de `@MockitoBean`). Confira qual vale na sua versão. A Fase 7 aprofunda testes.
:::

:::mapa Mapa mental
Um controller **recebe, delega e devolve**. Regra de negócio fica no serviço.
Status certo não é purismo: é contrato. 201 com `Location`, 204 sem corpo, 404 para o que não existe.
Listagem sempre paginada, com teto configurado.
`@WebMvcTest` testa a camada web sem subir banco nem segurança.
:::

```quiz
P: Qual resposta um `POST` bem-sucedido que cria um recurso deve devolver?
+ 201, com o cabeçalho `Location` apontando para o recurso criado
- 200, com o id no corpo
- 204, sem corpo
- 202, sempre
> 202 (Accepted) é para processamento assíncrono, quando o recurso ainda não existe ao responder.

P: Qual é a diferença entre `PUT` e `PATCH`?
- `PUT` cria e `PATCH` atualiza
+ `PUT` substitui o recurso inteiro; `PATCH` altera apenas parte dele
- `PUT` é idempotente e `PATCH` nunca é
- Nenhuma: são sinônimos no Spring
> Na prática, `PATCH` costuma receber um DTO menor, só com os campos que mudam.

P: Por que restringir `@GetMapping("/{id:\\d+}")`?
- Para melhorar o desempenho do roteamento
+ Para a rota `/produtos/destaques` não ser capturada como se `destaques` fosse um id
- Porque o Spring exige expressão regular em path variables
- Para validar o valor antes do controller, substituindo o Bean Validation
> É a forma mais direta de desambiguar rotas estáticas e dinâmicas no mesmo nível.

P: O que `@WebMvcTest` sobe?
- A aplicação inteira, inclusive banco
+ Apenas a camada web: controllers, conversores, advices e filtros do MVC
- Só o contexto de segurança
- Nada: ele apenas valida a sintaxe das anotações
> Dependências de serviço são substituídas por mocks, o que torna o teste rápido e focado.
```

---

## 8. Recebendo dados: path, query, corpo, cabeçalho e arquivo

Toda entrada é texto quando chega. Esta aula cobre como o Spring transforma esse texto em parâmetros tipados — e o que fazer com os casos difíceis.

### As anotações, lado a lado

```java title="src/main/java/br/com/loja/pedido/PedidoController.java"
@GetMapping("/{id}/itens/{itemId}")
ItemDto item(
        @PathVariable Long id,                                       // ① /pedidos/42/itens/7
        @PathVariable("itemId") Long item,                           // ② nome diferente do parâmetro
        @RequestParam(defaultValue = "false") boolean detalhado,     // ③ ?detalhado=true
        @RequestParam(required = false) List<String> campos,         // ④ ?campos=a&campos=b
        @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
        @CookieValue(value = "tema", defaultValue = "claro") String tema,
        HttpServletRequest raw) {                                    // ⑤ escape para o request cru
    // …
}
```

| Anotação | Lê de | Exemplo |
| --- | --- | --- |
| `@PathVariable` | Caminho | `/produtos/{id}` |
| `@RequestParam` | Query string ou form | `?pagina=2` |
| `@RequestBody` | Corpo | JSON |
| `@RequestHeader` | Cabeçalho | `Authorization` |
| `@CookieValue` | Cookie | `JSESSIONID` |
| `@RequestPart` | Multipart | Upload |
| `@ModelAttribute` | Vários parâmetros em um objeto | Filtros de busca |

### Agrupando filtros em um objeto

Em vez de seis `@RequestParam`, um record:

```java title="src/main/java/br/com/loja/produto/FiltroProduto.java"
public record FiltroProduto(String termo,
                            Long categoriaId,
                            BigDecimal precoMin,
                            BigDecimal precoMax,
                            Boolean ativo) {}
```

```java title="src/main/java/br/com/loja/produto/ProdutoController.java"
@GetMapping("/busca")
Page<ProdutoResumo> buscar(FiltroProduto filtro,                 // sem anotação: vira @ModelAttribute
                           @PageableDefault(size = 20) Pageable pageable) {
    return service.buscar(filtro, pageable);
}
```

```bash title="terminal"
curl -s "localhost:8080/api/produtos/busca?termo=caneca&precoMax=50&ativo=true"
```

### Corpo JSON

```java title="src/main/java/br/com/loja/produto/ProdutoRequest.java"
public record ProdutoRequest(
        @NotBlank @Size(max = 120) String nome,
        @NotNull @DecimalMin("0.01") BigDecimal preco,
        @NotNull Long categoriaId) {}
```

```java
@PostMapping
ProdutoDetalhe criar(@Valid @RequestBody ProdutoRequest req) { /* … */ }
```

:::aviso Nunca receba a entidade no corpo
`@RequestBody Produto` deixa o cliente mandar `"id"`, `"criadoEm"` e até `"papeis"`. É o ataque de *mass assignment* (Fase 6). Receba sempre um DTO com exatamente os campos permitidos.
:::

```yaml title="src/main/resources/application.yml"
spring:
  jackson:
    deserialization:
      fail-on-unknown-properties: true     # recusa campos inesperados em vez de ignorar
```

### Upload de arquivo

```java title="src/main/java/br/com/loja/importacao/ImportacaoController.java"
@PostMapping(value = "/importar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
ResultadoImportacao importar(@RequestPart("arquivo") MultipartFile arquivo,
                             @RequestPart("opcoes") @Valid OpcoesImportacao opcoes) throws IOException {

    if (arquivo.isEmpty()) throw new EntradaInvalida("arquivo vazio");
    if (arquivo.getSize() > 5 * 1024 * 1024) throw new EntradaInvalida("máximo de 5 MB");

    try (InputStream in = arquivo.getInputStream()) {
        return service.importar(in, opcoes);
    }
}
```

```yaml title="src/main/resources/application.yml"
spring:
  servlet:
    multipart:
      max-file-size: 5MB
      max-request-size: 10MB
```

```bash title="terminal"
curl -X POST localhost:8080/api/importar \
  -F "arquivo=@produtos.csv" \
  -F 'opcoes={"sobrescrever":true};type=application/json'
```

:::dica Valide o conteúdo, não a extensão
`relatorio.pdf` pode ser um executável renomeado. A Fase 6 mostra como detectar o tipo real do arquivo e por que renomear o arquivo recebido é obrigatório.
:::

### Datas, enums e tipos próprios

```java title="src/main/java/br/com/loja/web/ConversoesConfig.java"
@GetMapping("/relatorio")
Relatorio gerar(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate inicio,
                @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate fim) { /* … */ }
```

```yaml title="src/main/resources/application.yml"
spring:
  mvc:
    format:
      date: iso
      date-time: iso
      time: iso
```

```java title="src/main/java/br/com/loja/web/TrimAdvice.java"
@ControllerAdvice
class TrimAdvice {
    @InitBinder
    void init(WebDataBinder binder) {
        binder.registerCustomEditor(String.class, new StringTrimmerEditor(true));  // "" vira null
    }
}
```

:::mapa Mapa mental
Caminho → `@PathVariable`. Query → `@RequestParam` (ou um record inteiro). Corpo → `@RequestBody` **sempre com DTO**. Cabeçalho → `@RequestHeader`. Arquivo → `@RequestPart`.
Converter texto em tipo é trabalho do Spring; converter texto em **confiança** é seu: valide (próxima aula) e limite tamanhos.
:::

```quiz
P: Por que receber `@RequestBody Produto` (a entidade) é perigoso?
+ Permite que o cliente preencha campos internos, como id, datas e papéis
- Porque entidades não podem ser desserializadas
- Porque o Jackson não lê classes com `@Entity`
- Porque o Spring exige DTOs para validar
> É o *mass assignment*. A defesa é um DTO que contenha exatamente o que o cliente pode enviar.

P: Um record sem anotação como parâmetro de um `@GetMapping` é tratado como:
- `@RequestBody`
+ `@ModelAttribute`, preenchido a partir da query string
- Um bean do contêiner
- Erro de compilação
> É a forma mais limpa de agrupar muitos filtros opcionais em uma assinatura só.

P: O que `fail-on-unknown-properties: true` faz?
+ Faz a desserialização falhar quando o JSON traz um campo que o DTO não declara
- Ignora silenciosamente campos desconhecidos
- Converte campos desconhecidos em `null`
- Valida os tipos dos campos conhecidos
> Falhar explicitamente ajuda a pegar erros de contrato cedo e reduz a superfície de *mass assignment*.

P: Qual propriedade limita o tamanho de um upload?
- `server.max-http-header-size`
+ `spring.servlet.multipart.max-file-size`
- `spring.mvc.async.request-timeout`
- `server.tomcat.threads.max`
> Há também `max-request-size`, que limita a requisição inteira, somando todas as partes.
```

---

## 9. Devolvendo dados: status, `ResponseEntity` e DTOs

Entrada e saída merecem o mesmo cuidado. Esta aula trata do que sai: o objeto, o status, os cabeçalhos e como o JSON é montado.

### Três formas de responder

```java title="src/main/java/br/com/loja/exemplo/FormasDeResposta.java"
// ① objeto direto — status 200 implícito
@GetMapping("/{id}")
ProdutoDetalhe porId(@PathVariable Long id) { return service.porId(id); }

// ② objeto + status fixo via anotação
@PostMapping("/rascunhos")
@ResponseStatus(HttpStatus.CREATED)
RascunhoDto criarRascunho() { return service.criarRascunho(); }

// ③ ResponseEntity — controle total de status, cabeçalhos e corpo
@PostMapping
ResponseEntity<ProdutoDetalhe> criar(@Valid @RequestBody ProdutoRequest req, UriComponentsBuilder uri) {
    ProdutoDetalhe criado = service.criar(req);
    return ResponseEntity
        .created(uri.path("/api/produtos/{id}").buildAndExpand(criado.id()).toUri())
        .header("X-Recurso-Criado", "produto")
        .body(criado);
}
```

:::dica Use `ResponseEntity` só quando precisar
Quando o status é sempre o mesmo e não há cabeçalho especial, devolver o objeto direto é mais legível. `ResponseEntity` em todo método vira ruído.
:::

### DTOs: um por direção

```java title="src/main/java/br/com/loja/produto/dto/ProdutoDtos.java"
// entrada: só o que o cliente pode enviar
public record ProdutoRequest(@NotBlank String nome,
                             @NotNull @DecimalMin("0.01") BigDecimal preco,
                             @NotNull Long categoriaId) {}

// saída enxuta, para listagem
public record ProdutoResumo(Long id, String nome, BigDecimal preco) {
    public static ProdutoResumo de(Produto p) {
        return new ProdutoResumo(p.getId(), p.getNome(), p.getPreco());
    }
}

// saída detalhada
public record ProdutoDetalhe(Long id, String nome, BigDecimal preco,
                             String categoria, Instant criadoEm, boolean ativo) {}
```

| Motivo para não expor a entidade | Consequência |
| --- | --- |
| Campos internos vazam | `senhaHash`, flags, auditoria |
| Contrato preso ao banco | Renomear coluna quebra o cliente |
| *Lazy loading* na serialização | `LazyInitializationException` ou N+1 |
| *Mass assignment* na entrada | Escalada de privilégio |

### Controlando o JSON

```java title="src/main/java/br/com/loja/produto/dto/ProdutoDetalhe.java"
public record ProdutoDetalhe(
        Long id,
        String nome,

        @JsonFormat(shape = JsonFormat.Shape.STRING)
        BigDecimal preco,                                   // ① evita perda de precisão no JS

        @JsonProperty("categoria_nome")
        String categoria,                                   // ② nome diferente no JSON

        @JsonFormat(shape = JsonFormat.Shape.STRING, pattern = "yyyy-MM-dd'T'HH:mm:ssXXX")
        Instant criadoEm,

        @JsonIgnore
        String campoInterno) {}                             // ③ nunca sai
```

```yaml title="src/main/resources/application.yml"
spring:
  jackson:
    default-property-inclusion: non_null     # não serializa campos nulos
    serialization:
      write-dates-as-timestamps: false       # datas em ISO-8601, não em número
    property-naming-strategy: SNAKE_CASE     # opcional: nome_assim em todo o JSON
```

:::aviso Números grandes em JavaScript
`BigDecimal` e `Long` acima de 2^53 perdem precisão ao serem lidos por um cliente JavaScript. Serializar como **string** resolve, e é prática comum em APIs financeiras.
:::

### Paginação na resposta

```java title="src/main/java/br/com/loja/produto/ProdutoController.java"
@GetMapping
PagedModel<ProdutoResumo> listar(@PageableDefault(size = 20, sort = "nome") Pageable p) {
    return new PagedModel<>(service.listar(p));      // formato estável entre versões
}
```

```json title="resposta"
{
  "content": [ { "id": 1, "nome": "Caneca", "preco": "19.90" } ],
  "page": { "size": 20, "number": 0, "totalElements": 134, "totalPages": 7 }
}
```

```yaml title="src/main/resources/application.yml"
spring:
  data:
    web:
      pageable:
        max-page-size: 100        # teto: evita ?size=1000000
        default-page-size: 20
```

### Download e tipos binários

```java title="src/main/java/br/com/loja/nota/NotaController.java"
@GetMapping("/{id}/nota-fiscal")
ResponseEntity<Resource> baixar(@PathVariable Long id) {
    Resource pdf = service.notaFiscal(id);
    return ResponseEntity.ok()
        .contentType(MediaType.APPLICATION_PDF)
        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"nota-" + id + ".pdf\"")
        .cacheControl(CacheControl.noStore())
        .body(pdf);
}
```

:::mapa Mapa mental
Objeto direto para o caso comum; `ResponseEntity` quando o status ou os cabeçalhos variam.
**Um DTO por direção**: entrada fechada, saída enxuta na lista e detalhada no item.
JSON é contrato: nomes, formatos de data e precisão de número são decisões de API, não detalhes.
Listagem **sempre** paginada, com teto.
:::

```quiz
P: Quando `ResponseEntity` é a escolha certa?
- Sempre, por padrão
+ Quando o status, os cabeçalhos ou a presença de corpo variam conforme o caso
- Apenas em métodos `POST`
- Apenas quando o retorno é binário
> Para um `GET` que sempre devolve 200 com o mesmo formato, o objeto direto é mais legível.

P: Por que serializar `BigDecimal` como string em APIs financeiras?
+ Porque números acima de 2^53 perdem precisão em clientes JavaScript
- Porque o Jackson não serializa `BigDecimal`
- Porque strings ocupam menos espaço
- Porque o padrão JSON não aceita decimais
> O `number` do JSON é um double de 64 bits no JavaScript. Valores monetários grandes chegam arredondados.

P: Qual é o risco de devolver a entidade JPA diretamente na resposta?
- Nenhum, desde que ela tenha getters
+ Vazar campos internos e disparar carregamentos preguiçosos durante a serialização
- O Jackson não consegue ler entidades
- O Spring converte a entidade em XML
> `LazyInitializationException` e N+1 na serialização são sintomas clássicos de entidade exposta.

P: Para que serve `spring.data.web.pageable.max-page-size`?
+ Para impedir que um cliente peça uma página gigante e derrube a aplicação
- Para definir o tamanho padrão da página
- Para limitar o número total de registros na tabela
- Para ativar a paginação automática
> O padrão é controlado por `default-page-size`; o teto é uma defesa contra consumo irrestrito de recursos.
```

---

## 10. Tratamento de erros com Problem Details

Uma API é julgada pelos erros que devolve. Esta aula padroniza todos eles em um formato único, previsível e que não vaza detalhes internos.

:::definicao RFC 9457 — Problem Details
Um formato padrão para descrever erros em HTTP, com `type`, `title`, `status`, `detail` e `instance`, mais os campos extras que você quiser. O Spring implementa isso na classe `ProblemDetail`, e o tipo de conteúdo é `application/problem+json`.
:::

### Exceções de domínio primeiro

```java title="src/main/java/br/com/loja/erro/ExcecoesDeDominio.java"
public class RecursoNaoEncontrado extends RuntimeException {
    private final String recurso;
    private final Object id;

    public RecursoNaoEncontrado(String recurso, Object id) {
        super("%s %s não encontrado".formatted(recurso, id));
        this.recurso = recurso;
        this.id = id;
    }
    public String getRecurso() { return recurso; }
    public Object getId() { return id; }
}

public class RegraDeNegocio extends RuntimeException {
    public RegraDeNegocio(String mensagem) { super(mensagem); }
}

public class ConflitoDeEstado extends RuntimeException {
    public ConflitoDeEstado(String mensagem) { super(mensagem); }
}
```

```anotacao
1: estenda RuntimeException. Exceção verificada obriga try/catch em toda a cadeia e não faz rollback por padrão.
3-4: guarde dados estruturados, não só a mensagem: eles viram campos do JSON de erro.
17: uma exceção por família de erro é suficiente. Uma classe por mensagem vira ruído.
```

### O handler central

```java title="src/main/java/br/com/loja/erro/ApiExceptionHandler.java"
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);
    private static final URI BASE = URI.create("https://api.loja.com/erros/");

    @ExceptionHandler(RecursoNaoEncontrado.class)
    ProblemDetail naoEncontrado(RecursoNaoEncontrado ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        pd.setTitle("Recurso não encontrado");
        pd.setType(BASE.resolve("nao-encontrado"));
        pd.setProperty("recurso", ex.getRecurso());
        return pd;
    }

    @ExceptionHandler(RegraDeNegocio.class)
    ProblemDetail regra(RegraDeNegocio ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage());
        pd.setTitle("Operação não permitida");
        pd.setType(BASE.resolve("regra-de-negocio"));
        return pd;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalido(MethodArgumentNotValidException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Dados inválidos");
        pd.setTitle("Falha de validação");
        pd.setType(BASE.resolve("validacao"));
        pd.setProperty("campos", ex.getFieldErrors().stream().collect(Collectors.toMap(
            FieldError::getField,
            f -> Objects.requireNonNullElse(f.getDefaultMessage(), "inválido"),
            (a, b) -> a)));
        return pd;
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail conflito(DataIntegrityViolationException ex) {
        log.warn("violação de integridade", ex);                 // ① o detalhe fica no log
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.CONFLICT, "Não foi possível concluir: registro duplicado ou em uso");
        pd.setTitle("Conflito");
        return pd;                                               // ② o cliente não vê SQL nenhum
    }

    @ExceptionHandler(Exception.class)
    ProblemDetail inesperado(Exception ex) {
        String id = UUID.randomUUID().toString();
        log.error("erro inesperado id={}", id, ex);
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.INTERNAL_SERVER_ERROR, "Erro interno. Informe o id ao suporte.");
        pd.setTitle("Erro interno");
        pd.setProperty("id", id);                                // ③ liga a resposta ao log
        return pd;
    }
}
```

```anotacao
38-40: a mensagem do banco ("duplicate key value violates unique constraint uk_produto_sku") revela estrutura interna. Fica só no log.
47-53: o catch-all nunca mostra a exceção ao cliente. O UUID é a ponte entre o que o usuário vê e o que você investiga.
```

```json title="resposta de validação"
{
  "type": "https://api.loja.com/erros/validacao",
  "title": "Falha de validação",
  "status": 400,
  "detail": "Dados inválidos",
  "instance": "/api/produtos",
  "campos": {
    "nome": "o nome é obrigatório",
    "preco": "o preço deve ser maior que zero"
  }
}
```

### Erros que o Spring já lança

```java title="src/main/java/br/com/loja/erro/ApiExceptionHandler.java"
@ExceptionHandler(MethodArgumentTypeMismatchException.class)      // /produtos/abc com id Long
ProblemDetail tipoErrado(MethodArgumentTypeMismatchException ex) {
    ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
        "O parâmetro '%s' recebeu um valor inválido".formatted(ex.getName()));
    pd.setTitle("Parâmetro inválido");
    return pd;
}

@ExceptionHandler(HttpMessageNotReadableException.class)          // JSON malformado
ProblemDetail jsonInvalido(HttpMessageNotReadableException ex) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Corpo da requisição inválido");
}
```

Uma alternativa é estender `ResponseEntityExceptionHandler`, que já trata as exceções padrão do MVC e deixa você sobrescrever caso a caso.

### Configuração que completa o quadro

```yaml title="src/main/resources/application.yml"
server:
  error:
    include-message: never
    include-stacktrace: never
    include-binding-errors: never
    include-exception: false
spring:
  mvc:
    problemdetails:
      enabled: true          # erros padrão do MVC já saem como ProblemDetail
```

:::aviso Mensagem de erro é superfície de ataque
"E-mail já cadastrado" permite enumerar usuários. "Senha incorreta" diferente de "usuário não existe" idem. A Fase 6 trata disso; aqui basta a regra: **erro genérico para o cliente, detalhe no log**.
:::

:::mapa Mapa mental
Uma exceção por família de erro no domínio. Um `@RestControllerAdvice` que as traduz em `ProblemDetail`.
Status certo, `title` estável, `detail` em linguagem de usuário, campos extras quando ajudam.
Interno nunca sai: SQL, stack trace e nome de classe ficam no log, ligados por um id.
Erro em filtro **não** passa por aqui (aula 6).
:::

```quiz
P: Qual status é o mais adequado para "o pedido já foi cancelado e não pode ser cancelado de novo"?
- 400
- 404
+ 422 (ou 409), porque a requisição é bem formada mas a regra de negócio impede
- 500
> 400 indica entrada malformada. Para estado inválido do recurso, 409 (conflito) e 422 (não processável) comunicam melhor.

P: Por que devolver `{"id": "uuid"}` em um erro 500?
+ Para o usuário informar esse id ao suporte e você achar a stack trace exata no log
- Para o cliente repetir a requisição com o mesmo id
- Porque a RFC 9457 exige o campo
- Para identificar o servidor que respondeu
> É a troca certa: o cliente recebe informação suficiente para pedir ajuda, e nada sobre a sua estrutura interna.

P: O que acontece com uma exceção lançada dentro de um filtro de servlet?
- É tratada pelo `@RestControllerAdvice`
+ Não passa pelo advice: ela ocorre antes do `DispatcherServlet`
- É convertida automaticamente em 500 com `ProblemDetail`
- É ignorada pelo contêiner
> Por isso o Spring Security precisa de `AuthenticationEntryPoint` e `AccessDeniedHandler` próprios.

P: Por que `include-stacktrace: never` é importante em produção?
+ Porque a stack trace revela pacotes, versões e estrutura interna da aplicação
- Porque aumenta o tempo de resposta
- Porque o Jackson não serializa exceções
- Porque quebra o formato `ProblemDetail`
> Informação de estrutura interna é exatamente o que um atacante procura na fase de reconhecimento.
```

---

## 11. Validação com Bean Validation

Validar não é só evitar `null`. É definir o contrato de entrada em um lugar declarativo, perto do dado, e deixar o framework aplicar.

### O catálogo

```java title="src/main/java/br/com/loja/cliente/ClienteRequest.java"
public record ClienteRequest(

    @NotBlank(message = "o nome é obrigatório")
    @Size(min = 3, max = 120)
    String nome,

    @NotBlank @Email
    String email,

    @NotNull @Past
    LocalDate nascimento,

    @Pattern(regexp = "\\d{11}", message = "informe 11 dígitos, sem pontuação")
    String cpf,

    @NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2)
    BigDecimal limiteCredito,

    @NotEmpty @Valid
    List<EnderecoRequest> enderecos,                       // ① @Valid desce para cada endereço

    List<@NotBlank @Size(max = 40) String> etiquetas,      // ② valida cada elemento

    @AssertTrue(message = "é preciso aceitar os termos")
    boolean termosAceitos) {}
```

| Anotação | Vale para | Pegadinha |
| --- | --- | --- |
| `@NotNull` | Qualquer objeto | Não rejeita `""` |
| `@NotEmpty` | `String`, coleção, mapa, array | Não rejeita `"   "` |
| `@NotBlank` | Só `String` | O certo para texto |
| `@Size` | `String`, coleção | Em número, use `@Min`/`@Max` |
| `@Valid` | Objeto aninhado | **Sem ele, o aninhado não é validado** |

### Validando parâmetros soltos

```java title="src/main/java/br/com/loja/produto/ProdutoController.java"
@Validated                                             // necessário para validar parâmetros
@RestController
@RequestMapping("/api/produtos")
class ProdutoController {

    @GetMapping("/buscar")
    List<ProdutoResumo> buscar(@RequestParam @NotBlank @Size(min = 3) String termo,
                               @RequestParam @Min(1) @Max(100) int limite) { /* … */ }

    @GetMapping("/{id}")
    ProdutoDetalhe porId(@PathVariable @Positive Long id) { /* … */ }
}
```

:::aviso A exceção é outra
Validação de **corpo** lança `MethodArgumentNotValidException`. Validação de **parâmetro** lança `HandlerMethodValidationException` (ou `ConstraintViolationException`, conforme a versão). Se você só tratou a primeira, a segunda vira 500.
:::

```java title="src/main/java/br/com/loja/erro/ApiExceptionHandler.java"
@ExceptionHandler(HandlerMethodValidationException.class)
ProblemDetail parametroInvalido(HandlerMethodValidationException ex) {
    ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Parâmetro inválido");
    pd.setProperty("erros", ex.getAllErrors().stream()
        .map(MessageSourceResolvable::getDefaultMessage).toList());
    return pd;
}
```

### Uma restrição própria, completa

```java title="src/main/java/br/com/loja/validacao/Cpf.java"
@Documented
@Constraint(validatedBy = CpfValidator.class)
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT })
@Retention(RetentionPolicy.RUNTIME)
public @interface Cpf {
    String message() default "{br.com.loja.cpf.invalido}";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
```

```java title="src/main/java/br/com/loja/validacao/CpfValidator.java"
public class CpfValidator implements ConstraintValidator<Cpf, String> {

    @Override
    public boolean isValid(String valor, ConstraintValidatorContext ctx) {
        if (valor == null || valor.isBlank()) return true;        // ① nulo é assunto do @NotBlank
        String d = valor.replaceAll("\\D", "");
        if (d.length() != 11) return false;
        if (d.chars().distinct().count() == 1) return false;      // ② 111.111.111-11 e afins
        return digito(d, 9) == d.charAt(9) - '0'
            && digito(d, 10) == d.charAt(10) - '0';
    }

    private int digito(String d, int ate) {
        int soma = 0, peso = ate + 1;
        for (int i = 0; i < ate; i++) soma += (d.charAt(i) - '0') * peso--;
        int r = 11 - soma % 11;
        return r >= 10 ? 0 : r;
    }
}
```

```anotacao
6: cada restrição valida UMA coisa. Combinar @NotBlank e @Cpf é mais claro que um validador que faz os dois.
9: sequências repetidas passam no cálculo dos dígitos, então precisam de verificação explícita.
11-12: a regra é puramente aritmética: nenhuma consulta a banco ou serviço externo.
```

:::aviso Restrição não consulta banco
"E-mail já cadastrado" parece validação, mas depende de estado e de concorrência: entre a checagem e o `insert`, outro pedido pode gravar o mesmo e-mail. Isso é regra de negócio, resolvida no serviço, com `unique` no banco como garantia final.
:::

### Quando um campo depende de outro

```java title="src/main/java/br/com/loja/validacao/PeriodoValido.java"
@Documented
@Constraint(validatedBy = PeriodoValidator.class)
@Target(ElementType.TYPE)                                 // ① na classe, não no campo
@Retention(RetentionPolicy.RUNTIME)
public @interface PeriodoValido {
    String message() default "a data final deve ser posterior à inicial";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
```

```java title="src/main/java/br/com/loja/validacao/PeriodoValidator.java"
public class PeriodoValidator implements ConstraintValidator<PeriodoValido, RelatorioRequest> {

    @Override
    public boolean isValid(RelatorioRequest r, ConstraintValidatorContext ctx) {
        if (r.inicio() == null || r.fim() == null) return true;
        if (r.fim().isAfter(r.inicio())) return true;

        ctx.disableDefaultConstraintViolation();
        ctx.buildConstraintViolationWithTemplate(ctx.getDefaultConstraintMessageTemplate())
           .addPropertyNode("fim")                        // ② o erro aponta para o campo certo
           .addConstraintViolation();
        return false;
    }
}
```

### Grupos: a mesma classe, regras diferentes

```java title="src/main/java/br/com/loja/usuario/UsuarioRequest.java"
public interface AoCriar {}
public interface AoAtualizar {}

public record UsuarioRequest(
    @Null(groups = AoCriar.class) @NotNull(groups = AoAtualizar.class) Long id,
    @NotBlank(groups = { AoCriar.class, AoAtualizar.class }) String nome,
    @NotBlank(groups = AoCriar.class) @Size(min = 10) String senha) {}
```

```java
@PostMapping        void criar(@Validated(AoCriar.class) @RequestBody UsuarioRequest req) { }
@PutMapping("/{id}") void atualizar(@Validated(AoAtualizar.class) @RequestBody UsuarioRequest req) { }
```

### Mensagens traduzidas

```properties title="src/main/resources/messages.properties"
br.com.loja.cpf.invalido=CPF inválido
jakarta.validation.constraints.NotBlank.message=campo obrigatório
```

```java title="src/main/java/br/com/loja/config/ValidacaoConfig.java"
@Bean
LocalValidatorFactoryBean validator(MessageSource messageSource) {
    var v = new LocalValidatorFactoryBean();
    v.setValidationMessageSource(messageSource);     // integra com o i18n do Spring
    return v;
}
```

### Validando fora do controller

```java title="src/main/java/br/com/loja/importacao/ImportacaoService.java"
@Validated
@Service
class ImportacaoService {
    void importar(@Valid @NotNull ClienteRequest cliente) { /* validado via proxy AOP */ }
}
```

:::mapa Mapa mental
Valide **na borda**, com anotações declarativas, e use `@Valid` para descer em objetos aninhados.
Restrição própria é para regra **pura**; regra que consulta estado é serviço.
Corpo e parâmetro lançam exceções diferentes: trate as duas.
A última linha de defesa é o banco: `not null`, `check` e `unique` (Fase 5).
:::

```quiz
P: Um DTO tem `List<EnderecoRequest> enderecos` com `@NotEmpty`, mas sem `@Valid`. O que acontece com um endereço inválido dentro da lista?
+ Passa: sem `@Valid`, as restrições do objeto aninhado não são avaliadas
- A lista inteira é rejeitada
- O Spring valida automaticamente objetos aninhados
- Lança `ConstraintViolationException` na subida
> `@NotEmpty` só garante que a lista tem elementos. A validação em cascata exige `@Valid`.

P: Por que "e-mail já cadastrado" não deve ser uma restrição de Bean Validation?
- Porque Bean Validation não acessa `String`
+ Porque depende de estado no banco e de concorrência, que uma restrição não resolve
- Porque exigiria um grupo de validação
- Porque a anotação ficaria longa demais
> Entre a verificação e a gravação existe uma janela. A unicidade real vem do índice `unique` e do tratamento de `DataIntegrityViolationException`.

P: Qual anotação na classe do controller é necessária para validar `@RequestParam` e `@PathVariable`?
- `@Valid`
+ `@Validated`
- `@Validator`
- Nenhuma: funciona por padrão
> `@Validated` ativa o proxy que intercepta os parâmetros do método; `@Valid` sozinho só funciona no corpo.

P: Para que servem os grupos de validação?
+ Para aplicar conjuntos diferentes de regras ao mesmo DTO, conforme a operação
- Para agrupar mensagens de erro na resposta
- Para validar listas em paralelo
- Para traduzir mensagens por idioma
> O caso clássico é `id` nulo na criação e obrigatório na atualização, com um único record.
```

---

## 12. Consumindo APIs com `RestClient`

Toda aplicação real conversa com outras. Esta aula monta um cliente HTTP que não derruba a sua API quando o serviço do outro lado cai.

### O cliente, configurado como bean

```java title="src/main/java/br/com/loja/cep/CepClientConfig.java"
@Configuration
class CepClientConfig {

    @Bean
    RestClient viaCepClient(RestClient.Builder builder,
                            @Value("${app.viacep.url}") String url) {

        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));       // ① conectar
        factory.setReadTimeout(Duration.ofSeconds(3));          // ② esperar resposta

        return builder
            .baseUrl(url)
            .requestFactory(factory)
            .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
            .requestInterceptor((req, body, exec) -> {          // ③ propaga o correlation id
                String id = MDC.get("correlationId");
                if (id != null) req.getHeaders().add("X-Correlation-Id", id);
                return exec.execute(req, body);
            })
            .build();
    }
}
```

```anotacao
8-9: SEM timeout, uma chamada pendurada segura a thread da sua API indefinidamente. É assim que uma falha externa vira indisponibilidade sua.
12: baseUrl centraliza o endereço; o resto do código usa caminhos relativos.
15-19: o interceptor carrega o rastro da requisição para o outro serviço, o que salva horas de investigação.
```

### Chamadas

```java title="src/main/java/br/com/loja/cep/CepService.java"
@Service
public class CepService {

    private final RestClient client;
    public CepService(RestClient viaCepClient) { this.client = viaCepClient; }

    public Endereco porCep(String cep) {
        return client.get()
            .uri("/{cep}/json", cep)                                   // ① escapa o valor
            .retrieve()
            .onStatus(HttpStatusCode::is4xxClientError,
                (req, res) -> { throw new CepInvalido(cep); })
            .onStatus(HttpStatusCode::is5xxServerError,
                (req, res) -> { throw new ServicoIndisponivel("ViaCEP"); })
            .body(Endereco.class);
    }

    public ResponseEntity<Endereco> comCabecalhos(String cep) {
        return client.get().uri("/{cep}/json", cep).retrieve().toEntity(Endereco.class);
    }

    public List<ProdutoDto> listar(String categoria) {
        return client.get()
            .uri(u -> u.path("/produtos").queryParam("categoria", categoria).build())
            .retrieve()
            .body(new ParameterizedTypeReference<>() {});              // ② tipo genérico preservado
    }

    public CriacaoResposta criar(PedidoRequest req) {
        return client.post()
            .uri("/pedidos")
            .contentType(MediaType.APPLICATION_JSON)
            .body(req)
            .retrieve()
            .body(CriacaoResposta.class);
    }
}
```

### Interface declarativa

Em vez de escrever as chamadas, declare a API e deixe o Spring implementar:

```java title="src/main/java/br/com/loja/cep/ViaCepApi.java"
public interface ViaCepApi {

    @GetExchange("/{cep}/json")
    Endereco porCep(@PathVariable String cep);

    @PostExchange("/pedidos")
    CriacaoResposta criar(@RequestBody PedidoRequest req);
}
```

```java title="src/main/java/br/com/loja/cep/CepClientConfig.java"
@Bean
ViaCepApi viaCepApi(RestClient viaCepClient) {
    return HttpServiceProxyFactory
        .builderFor(RestClientAdapter.create(viaCepClient))
        .build()
        .createClient(ViaCepApi.class);
}
```

:::aviso Nomes mudam entre versões
A API de criação desse proxy (`builderFor`, `create`, `createClient`) mudou ao longo das versões do Spring Framework. Confira a assinatura na documentação da sua versão.
:::

### Resiliência: a parte que separa brinquedo de produção

```java title="src/main/java/br/com/loja/cep/CepResiliente.java"
@Service
public class CepResiliente {

    private static final Logger log = LoggerFactory.getLogger(CepResiliente.class);
    private final ViaCepApi api;

    public CepResiliente(ViaCepApi api) { this.api = api; }

    @Retry(name = "viacep")                                        // ① tenta de novo em falha transitória
    @CircuitBreaker(name = "viacep", fallbackMethod = "semEndereco")  // ② abre o circuito se insistir em falhar
    public Endereco porCep(String cep) {
        return api.porCep(cep);
    }

    private Endereco semEndereco(String cep, Throwable causa) {    // ③ assinatura + Throwable
        log.warn("ViaCEP indisponível ({}); seguindo sem endereço", causa.toString());
        return Endereco.vazio(cep);                                // ④ degrada em vez de quebrar
    }
}
```

```yaml title="src/main/resources/application.yml"
resilience4j:
  retry:
    instances:
      viacep:
        max-attempts: 3
        wait-duration: 200ms
        exponential-backoff-multiplier: 2
  circuitbreaker:
    instances:
      viacep:
        sliding-window-size: 20
        failure-rate-threshold: 50          # 50% de falhas abre o circuito
        wait-duration-in-open-state: 30s
```

:::fluxo O que o circuito faz
Fechado | tudo passa
Falhas | taxa sobe
Aberto | falha rápido, sem chamar
Meio-aberto | deixa passar poucas
Fechado | voltou ao normal
:::

:::bastidor Por que "falhar rápido" ajuda o outro serviço
Quando um serviço está sobrecarregado, continuar enviando requisições piora a situação. O circuito aberto reduz a carga e dá chance de recuperação — e, de quebra, libera as threads da sua aplicação.
:::

### Testando sem rede

```java title="src/test/java/br/com/loja/cep/CepServiceTest.java"
class CepServiceTest {

    private MockRestServiceServer server;
    private CepService service;

    @BeforeEach
    void preparar() {
        RestClient.Builder builder = RestClient.builder();
        server = MockRestServiceServer.bindTo(builder).build();
        service = new CepService(builder.baseUrl("https://viacep.test/ws").build());
    }

    @Test
    void devolveEnderecoDoCorpo() {
        server.expect(requestTo("https://viacep.test/ws/01310100/json"))
              .andRespond(withSuccess("""
                  {"cep":"01310-100","logradouro":"Av. Paulista","uf":"SP"}""",
                  MediaType.APPLICATION_JSON));

        assertThat(service.porCep("01310100").logradouro()).isEqualTo("Av. Paulista");
        server.verify();
    }
}
```

:::mapa Mapa mental
**Sempre** configure timeouts: é a diferença entre uma dependência lenta e a sua API fora do ar.
`RestClient` para chamadas explícitas; **HTTP Interface** quando a API é estável e você quer código declarativo.
Tratar status é parte do contrato: 4xx é erro seu, 5xx é erro deles.
Retry para falha transitória, circuito para falha persistente, *fallback* para degradar com dignidade.
:::

```quiz
P: Qual é o efeito de não definir `readTimeout` em um cliente HTTP?
+ Uma resposta que nunca chega segura a thread indefinidamente e pode esgotar o pool
- A requisição falha imediatamente
- O Spring aplica 30 segundos por padrão em todos os casos
- Apenas o log fica mais lento
> Esgotamento de threads por dependência lenta é uma das causas mais comuns de indisponibilidade em cascata.

P: Para que serve o estado "meio-aberto" de um circuit breaker?
- Para enfileirar as requisições enquanto o serviço está fora
+ Para deixar passar algumas chamadas de teste e decidir se o serviço voltou
- Para dividir o tráfego entre duas instâncias
- Para registrar métricas sem bloquear chamadas
> Se as chamadas de teste passam, o circuito fecha; se falham, ele abre de novo pelo período configurado.

P: Quando o *fallback* de um circuit breaker é a melhor resposta?
+ Quando a funcionalidade pode ser degradada, como seguir sem o endereço preenchido
- Sempre, para nunca devolver erro ao cliente
- Apenas em chamadas de escrita
- Nunca: é melhor propagar a exceção
> Para operações críticas (cobrar um cartão), um erro explícito é melhor que um resultado inventado.

P: Qual ferramenta testa o cliente HTTP sem abrir conexão de rede?
- `@WebMvcTest`
+ `MockRestServiceServer`
- `Testcontainers`
- `MockMvc`
> Ele intercepta as requisições do `RestClient`/`RestTemplate` e responde com o que o teste definir.
```

---

## 13. Configuração externa: propriedades, YAML e `@ConfigurationProperties`

Configuração é código que muda por ambiente sem recompilar. Esta aula mostra onde ela mora, quem ganha quando há conflito e como transformá-la em objetos validados.

### A ordem de precedência

| Prioridade | Fonte | Exemplo |
| --- | --- | --- |
| 1 (vence) | Argumentos de linha de comando | `--server.port=9090` |
| 2 | Variáveis de ambiente | `SERVER_PORT=9090` |
| 3 | Propriedades de sistema da JVM | `-Dserver.port=9090` |
| 4 | `application-{perfil}.yml` externo | ao lado do jar |
| 5 | `application-{perfil}.yml` no jar | empacotado |
| 6 | `application.yml` | o padrão |
| 7 | `setDefaultProperties` | código |

```bash title="terminal — quem vence"
SERVER_PORT=9000 java -jar app.jar --server.port=9100     # vence 9100 (argumento)
```

### `@ConfigurationProperties` com record e validação

```java title="src/main/java/br/com/loja/config/PedidoProperties.java"
@Validated
@ConfigurationProperties(prefix = "app.pedido")
public record PedidoProperties(

    @DefaultValue("10") @Min(1) @Max(100)
    int limiteItens,

    @NotNull @DefaultValue("PT15M")
    Duration prazoPagamento,

    @NotBlank @Email
    String emailSuporte,

    @DefaultValue("true")
    boolean notificarCliente,

    @Valid @NotNull
    Retentativa retentativa,

    Map<String, BigDecimal> taxasPorEstado,

    List<@NotBlank String> statusBloqueados) {

    public record Retentativa(@Min(0) @DefaultValue("3") int tentativas,
                              @DefaultValue("PT2S") Duration intervalo) {}
}
```

```yaml title="src/main/resources/application.yml"
app:
  pedido:
    limite-itens: 20
    prazo-pagamento: 30m            # Duration aceita 30m, PT30M, 1800s
    email-suporte: suporte@loja.com
    retentativa:
      tentativas: 5
      intervalo: 3s
    taxas-por-estado:
      SP: 0.12
      RJ: 0.14
    status-bloqueados: [CANCELADO, FRAUDE]
```

```java title="src/main/java/br/com/loja/LojaApplication.java"
@SpringBootApplication
@ConfigurationPropertiesScan            // registra as @ConfigurationProperties do pacote
public class LojaApplication { /* … */ }
```

```text title="o que acontece com um valor inválido"
***************************
APPLICATION FAILED TO START
***************************

Binding to target PedidoProperties failed:
    Property: app.pedido.limiteItens
    Value: "500"
    Reason: deve ser menor ou igual a 100
```

:::dica Falhar na subida é o comportamento desejado
Um limite absurdo descoberto no deploy custa minutos. Descoberto em produção, custa um incidente.
:::

### *Relaxed binding*: a mesma propriedade, várias grafias

| Forma | Exemplo |
| --- | --- |
| kebab-case (recomendado em YAML) | `app.pedido.limite-itens` |
| camelCase | `app.pedido.limiteItens` |
| Variável de ambiente | `APP_PEDIDO_LIMITEITENS` |

```bash title="terminal"
export APP_PEDIDO_LIMITEITENS=50
export APP_PEDIDO_RETENTATIVA_TENTATIVAS=7
export APP_PEDIDO_TAXASPORESTADO_SP=0.13
```

É isso que permite configurar um contêiner inteiramente por variáveis de ambiente, sem tocar em arquivo.

### `@Value` × `@ConfigurationProperties`

```java title="src/main/java/br/com/loja/exemplo/DuasFormas.java"
@Service
class ComValue {                                  // ok para 1 ou 2 valores soltos
    ComValue(@Value("${app.pedido.limite-itens:10}") int limite,
             @Value("${app.pedido.email-suporte}") String email,
             @Value("#{T(java.time.LocalDate).now().getYear()}") int ano) { }   // SpEL
}

@Service
class ComProperties {                             // preferível a partir de 3 valores
    private final PedidoProperties props;
    ComProperties(PedidoProperties props) { this.props = props; }
}
```

| | `@Value` | `@ConfigurationProperties` |
| --- | --- | --- |
| Agrupa valores | Não | **Sim** |
| Valida | Não | **Sim** |
| Tipos complexos | Limitado | **Sim** |
| Autocompletar no IDE | Não | **Sim** |
| SpEL | **Sim** | Não |

### Autocompletar no IDE

```xml title="pom.xml"
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-configuration-processor</artifactId>
    <optional>true</optional>
</dependency>
```

O processador gera metadados a partir dos seus records, e o IDE passa a sugerir as suas propriedades com tipo e valor padrão.

### Segredos

```yaml title="src/main/resources/application.yml"
spring:
  datasource:
    url: ${DB_URL}                       # sem valor padrão: falha na subida se faltar
    username: ${DB_USER}
    password: ${DB_PASSWORD}
app:
  jwt:
    secret: ${JWT_SECRET}
```

```java title="src/main/java/br/com/loja/config/DbProperties.java"
@Override public String toString() {
    return "DbProps[url=%s, user=%s, password=***]".formatted(url, user);   // nunca logue o segredo
}
```

```bash title="terminal"
echo ".env" >> .gitignore
```

:::aviso Configuração externa, sem reconstruir imagem
```bash
java -jar app.jar --spring.config.additional-location=file:/etc/loja/
```
O Boot lê `/etc/loja/application.yml` e `/etc/loja/application-prod.yml` por cima do que está no jar.
:::

:::mapa Mapa mental
Fonte mais específica vence: argumento > variável de ambiente > arquivo externo > arquivo no jar.
A partir de três valores relacionados, use `@ConfigurationProperties` com record, `@Validated` e `@DefaultValue`.
*Relaxed binding* é o que permite configurar tudo por variável de ambiente em contêiner.
Segredo nunca no repositório, nunca no `toString`, nunca no log.
:::

```quiz
P: Qual fonte vence quando `server.port` está definido como argumento de linha de comando e como variável de ambiente?
+ O argumento de linha de comando
- A variável de ambiente
- O `application.yml`
- A que for lida por último, de forma imprevisível
> A ordem é determinística: argumento > variável de ambiente > propriedade de sistema > arquivos.

P: Qual a grafia correta, em variável de ambiente, de `app.pedido.limite-itens`?
- `app.pedido.limite-itens`
+ `APP_PEDIDO_LIMITEITENS`
- `APP-PEDIDO-LIMITE-ITENS`
- `app_pedido_limiteItens`
> O *relaxed binding* remove hífens e usa maiúsculas com sublinhado como separador de nível.

P: Por que preferir `@ConfigurationProperties` a vários `@Value`?
+ Agrupa valores relacionados, aceita tipos complexos e permite validação que falha na subida
- Porque `@Value` foi depreciado
- Porque `@Value` não lê variáveis de ambiente
- Porque `@ConfigurationProperties` aceita SpEL
> SpEL, aliás, é o único ponto em que `@Value` ganha.

P: O que acontece se `${DB_URL}` não estiver definida e não houver valor padrão?
+ A aplicação falha na subida, apontando a propriedade que faltou
- A propriedade fica `null` e o erro aparece na primeira consulta
- O Spring usa uma string vazia
- O Boot cria um banco em memória automaticamente
> Falhar cedo é o que você quer: o erro aparece no deploy, não para o usuário.
```

---

## 14. Perfis: a mesma aplicação em vários ambientes

Um perfil é um rótulo que liga e desliga partes da configuração. É assim que o mesmo jar roda na sua máquina, em homologação e em produção.

### Arquivos por ambiente

```yaml title="src/main/resources/application.yml"
spring:
  application.name: loja
  jpa.open-in-view: false
app:
  moeda: BRL
```

```yaml title="src/main/resources/application-dev.yml"
spring:
  datasource.url: jdbc:postgresql://localhost:5432/loja
  jpa.show-sql: true
logging.level.br.com.loja: DEBUG
app:
  pagamento.simulado: true
```

```yaml title="src/main/resources/application-prod.yml"
spring:
  datasource.url: ${DB_URL}
  jpa.show-sql: false
logging.level.root: WARN
app:
  pagamento.simulado: false
```

O `application.yml` sempre carrega; o do perfil ativo sobrepõe. Também dá para usar um arquivo só:

```yaml title="src/main/resources/application.yml"
app.moeda: BRL
---
spring.config.activate.on-profile: dev
app.pagamento.simulado: true
---
spring.config.activate.on-profile: prod
app.pagamento.simulado: false
```

### Ativando

```bash title="terminal"
java -jar app.jar --spring.profiles.active=prod          # argumento
SPRING_PROFILES_ACTIVE=prod java -jar app.jar            # variável de ambiente (ideal em contêiner)
java -Dspring.profiles.active=prod -jar app.jar          # propriedade de sistema
```

```yaml title="src/main/resources/application.yml"
spring:
  profiles:
    active: dev          # padrão para a máquina do desenvolvedor
    include: comum       # sempre junto
```

### Beans por perfil

```java title="src/main/java/br/com/loja/pagamento/Gateways.java"
public interface PagamentoGateway { Recibo cobrar(Pedido p); }

@Component
@Profile("!prod")                                  // qualquer ambiente que não seja produção
class GatewaySimulado implements PagamentoGateway {
    public Recibo cobrar(Pedido p) { return Recibo.aprovado("SIMULADO-" + UUID.randomUUID()); }
}

@Component
@Profile("prod")
class GatewayReal implements PagamentoGateway {
    private final RestClient client;
    GatewayReal(RestClient pagamentoClient) { this.client = pagamentoClient; }
    public Recibo cobrar(Pedido p) { /* chamada real */ }
}
```

```java title="src/main/java/br/com/loja/dev/DadosDeExemploConfig.java"
@Configuration
@Profile({ "dev", "test" })                        // dev OU test
class DadosDeExemploConfig {

    @Bean
    CommandLineRunner popular(ProdutoRepository repo) {
        return args -> repo.saveAll(List.of(
            new Produto("CAN-01", "Caneca", new BigDecimal("19.90")),
            new Produto("CAM-01", "Camiseta", new BigDecimal("59.90"))));
    }
}
```

```java
@Profile("prod & !legado")                         // expressões booleanas: & | !
```

:::aviso Um bean sem alternativa em algum perfil derruba a aplicação
Se `PagamentoGateway` só existe em `prod` e `!prod`, tudo bem. Mas se você criar um terceiro perfil que não casa com nenhum dos dois, a injeção falha na subida. Prefira `!prod` a listar perfis um a um.
:::

### Em teste

```java title="src/test/java/br/com/loja/pedido/PedidoServiceTest.java"
@SpringBootTest
@ActiveProfiles("test")
class PedidoServiceTest {

    @Autowired PagamentoGateway gateway;

    @Test void usaOSimuladoEmTeste() {
        assertThat(gateway).isInstanceOf(GatewaySimulado.class);
    }
}
```

### Descobrindo o que está ativo

```java title="src/main/java/br/com/loja/infra/PerfisAtivos.java"
@Component
class PerfisAtivos implements ApplicationRunner {

    private final Environment env;
    PerfisAtivos(Environment env) { this.env = env; }

    @Override public void run(ApplicationArguments args) {
        System.out.println("ativos: " + Arrays.toString(env.getActiveProfiles()));
        if (env.matchesProfiles("prod")) System.out.println("modo produção");
    }
}
```

:::dica Três perfis bastam
`dev`, `test` e `prod` cobrem quase tudo. Perfis demais viram combinações que ninguém testa. Diferenças pequenas entre ambientes são melhor resolvidas por variável de ambiente.
:::

:::mapa Mapa mental
Perfil liga e desliga **configuração** (`application-{perfil}.yml`) e **beans** (`@Profile`).
Ative por variável de ambiente em contêiner; por argumento ao rodar localmente.
`!prod` é mais seguro que listar perfis, porque cobre o perfil que ainda não existe.
Dados de exemplo e simuladores vivem em `dev`/`test`, nunca em `prod`.
:::

```quiz
P: O que acontece com `application.yml` quando o perfil `prod` está ativo?
+ Ele continua valendo, e `application-prod.yml` sobrepõe apenas as chaves que repete
- Ele é ignorado
- Ele só é lido se não houver arquivo de perfil
- Ele passa a ter prioridade sobre o arquivo de perfil
> É um acúmulo: o comum fica no arquivo base e cada perfil só declara a diferença.

P: Por que `@Profile("!prod")` costuma ser melhor que `@Profile({"dev","test"})`?
+ Porque cobre automaticamente qualquer perfil novo que não seja produção
- Porque é avaliado mais rápido
- Porque permite usar SpEL
- Porque `@Profile` não aceita lista
> Com a lista, criar um perfil `homolog` deixaria a aplicação sem o bean e sem subir.

P: Qual é a forma recomendada de ativar o perfil em um contêiner?
- Editar `application.yml` antes de construir a imagem
+ Definir a variável de ambiente `SPRING_PROFILES_ACTIVE`
- Passar `-Dspring.profiles.active` dentro do Dockerfile
- Criar uma imagem por ambiente
> A mesma imagem roda em todos os ambientes; só o ambiente muda. É o princípio do *build once, deploy anywhere*.

P: O que `@ActiveProfiles("test")` faz em uma classe de teste?
+ Ativa o perfil apenas para o contexto daquele teste
- Define o perfil para toda a suíte de testes
- Desativa a auto-configuração
- Carrega `application-test.yml` em vez de `application.yml`
> Os dois arquivos são usados: o base e o do perfil.
```

---

## 15. Eventos: desacoplando efeitos colaterais

Confirmar um pedido dispara e-mail, baixa de estoque, nota fiscal e métrica. Colocar tudo no mesmo serviço cria uma classe que cresce para sempre. Eventos resolvem isso.

:::analogia Analogia — o quadro de avisos
Em vez de o gerente telefonar para cada setor ("confirmei o pedido 42"), ele prega um aviso no quadro. Quem se interessa, lê e age. Para incluir um setor novo, ninguém avisa o gerente: o setor passa a ler o quadro.
:::

### Publicando

```java title="src/main/java/br/com/loja/pedido/PedidoConfirmado.java"
public record PedidoConfirmado(Long pedidoId, String email, BigDecimal total, Instant em) {}
```

```java title="src/main/java/br/com/loja/pedido/PedidoService.java"
@Service
public class PedidoService {

    private final ApplicationEventPublisher eventos;
    private final PedidoRepository repo;

    public PedidoService(ApplicationEventPublisher eventos, PedidoRepository repo) {
        this.eventos = eventos;
        this.repo = repo;
    }

    @Transactional
    public Pedido confirmar(Long id) {
        Pedido p = repo.buscar(id);
        p.confirmar();
        eventos.publishEvent(new PedidoConfirmado(p.getId(), p.getEmail(), p.getTotal(), Instant.now()));
        return p;                      // não conhece e-mail, estoque nem nota fiscal
    }
}
```

### Escutando

```java title="src/main/java/br/com/loja/notificacao/EnviaEmailDeConfirmacao.java"
@Component
class EnviaEmailDeConfirmacao {

    @EventListener
    void ao(PedidoConfirmado e) { /* envia e-mail */ }
}
```

```java title="src/main/java/br/com/loja/estoque/BaixaEstoque.java"
@Component
class BaixaEstoque {

    @EventListener(condition = "#e.total > 100")      // SpEL: só acima de R$ 100
    void ao(PedidoConfirmado e) { /* reserva itens */ }
}
```

Para acrescentar um efeito, cria-se um listener. `PedidoService` **não muda**.

### O detalhe que mais gera bug: transação

```java title="src/main/java/br/com/loja/notificacao/EmailPosCommit.java"
@Component
class EmailPosCommit {

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void ao(PedidoConfirmado e) {
        email.enviar(e.email(), "Pedido %d confirmado".formatted(e.pedidoId()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_ROLLBACK)
    void aoFalhar(PedidoConfirmado e) {
        metrics.incrementar("pedido.rollback");
    }
}
```

:::erro Sem `AFTER_COMMIT`, o cliente recebe e-mail de um pedido que não existe
```text
publica → listener envia e-mail → a transação dá ROLLBACK
         → o pedido não foi gravado, mas a confirmação já está na caixa de entrada
```
Qualquer efeito externo (e-mail, mensagem, webhook) que dependa de dados gravados precisa de `AFTER_COMMIT`.
:::

### Assíncrono

```java title="src/main/java/br/com/loja/config/AsyncConfig.java"
@Configuration
@EnableAsync
class AsyncConfig {

    @Bean("eventosExecutor")
    Executor eventosExecutor() {
        var ex = new ThreadPoolTaskExecutor();
        ex.setCorePoolSize(4);
        ex.setMaxPoolSize(8);
        ex.setQueueCapacity(500);
        ex.setThreadNamePrefix("evt-");
        ex.setRejectedExecutionHandler(new ThreadPoolExecutor.CallerRunsPolicy());
        ex.initialize();
        return ex;
    }
}
```

```java title="src/main/java/br/com/loja/relatorio/AtualizaRelatorio.java"
@Component
class AtualizaRelatorio {

    @Async("eventosExecutor")
    @EventListener
    void ao(PedidoConfirmado e) { /* não bloqueia quem publicou */ }
}
```

```anotacao
setQueueCapacity: fila cheia + CallerRunsPolicy = a thread que publicou executa a tarefa. Melhor ficar lento do que perder evento.
@Async: a exceção do listener NÃO volta para quem publicou. Trate dentro, ou registre um AsyncUncaughtExceptionHandler.
MDC: o correlation id (aula 6) não atravessa a troca de thread automaticamente.
```

### Eventos do ciclo de vida da aplicação

```java title="src/main/java/br/com/loja/infra/CicloDeVida.java"
@Component
class CicloDeVida {

    @EventListener(ApplicationReadyEvent.class)
    void pronto() { /* pré-aquecer cache, registrar no service discovery */ }

    @EventListener
    void aoFechar(ContextClosedEvent e) { /* liberar recursos */ }

    @EventListener
    void disponibilidade(AvailabilityChangeEvent<ReadinessState> e) {
        System.out.println("readiness: " + e.getState());
    }
}
```

### Onde eventos internos não bastam

| Necessidade | Evento do Spring | Mensageria (Fase 9) |
| --- | --- | --- |
| Efeito no mesmo processo | **Sim** | Exagero |
| Sobreviver a um restart | **Não** (vive na memória) | **Sim** |
| Outro serviço precisa saber | Não | **Sim** |
| Nova tentativa e fila de erro | Não | **Sim** |
| Ordem e reprocessamento | Não | **Sim** (Kafka) |

Se o evento **não pode ser perdido**, grave-o no banco na mesma transação e publique depois (padrão *Outbox*, Fase 9).

:::mapa Mapa mental
Evento desacopla **quem faz** de **quem reage**: para somar um efeito, soma-se um listener.
Síncrono por padrão — e isso significa que um listener lento deixa o publicador lento.
Efeito externo depende de `AFTER_COMMIT`.
Memória não é durabilidade: o que não pode se perder vai para mensageria.
:::

```quiz
P: Por padrão, um `@EventListener` roda:
+ Na mesma thread e dentro da mesma transação de quem publicou
- Em uma thread separada
- Depois do commit
- Em ordem aleatória, em paralelo
> Por isso um listener lento afeta o tempo de resposta, e uma exceção dele pode desfazer a transação.

P: Qual é o risco de enviar e-mail em um `@EventListener` comum dentro de um método `@Transactional`?
- Nenhum, o Spring segura o envio até o commit
+ Se a transação der rollback, o e-mail já foi enviado sobre um dado que não existe
- O e-mail nunca é enviado
- A transação nunca é confirmada
> `@TransactionalEventListener(phase = AFTER_COMMIT)` existe exatamente para esse caso.

P: Com `@Async`, o que acontece com uma exceção lançada no listener?
+ Não chega a quem publicou; precisa ser tratada no próprio listener
- Derruba a transação do publicador
- É convertida em 500 pelo `@RestControllerAdvice`
- Reexecuta o listener automaticamente
> Um `AsyncUncaughtExceptionHandler` é o lugar central para registrar esse tipo de falha.

P: Quando um evento do Spring **não** é suficiente?
- Quando há mais de um listener
+ Quando o efeito não pode se perder em um restart ou precisa chegar a outro serviço
- Quando o listener é assíncrono
- Quando o evento carrega um record
> Eventos vivem na memória do processo. Durabilidade, ordem e reentrega são trabalho de mensageria.
```

---

## 16. AOP: aspectos, proxies e a armadilha da auto-invocação

`@Transactional`, `@Cacheable`, `@Async` e `@PreAuthorize` funcionam pelo mesmo mecanismo. Entender esse mecanismo é entender por que, às vezes, eles simplesmente não funcionam.

:::definicao Programação orientada a aspectos
Uma forma de aplicar comportamento transversal — log, transação, segurança, métrica — a vários métodos sem repetir código neles. O comportamento vive em um **aspecto**, e um **proxy** o aplica em volta do método real.
:::

### Um aspecto completo

```java title="src/main/java/br/com/loja/auditoria/Auditar.java"
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface Auditar { String acao(); }
```

```java title="src/main/java/br/com/loja/auditoria/AuditoriaAspect.java"
@Aspect
@Component
public class AuditoriaAspect {

    private static final Logger log = LoggerFactory.getLogger("AUDITORIA");

    @Around("@annotation(auditar)")                                  // ① onde aplicar
    public Object registrar(ProceedingJoinPoint jp, Auditar auditar) throws Throwable {
        long inicio = System.nanoTime();
        String metodo = jp.getSignature().toShortString();
        try {
            Object resultado = jp.proceed();                         // ② executa o método real
            log.info("acao={} metodo={} status=OK ms={}",
                auditar.acao(), metodo, (System.nanoTime() - inicio) / 1_000_000);
            return resultado;
        } catch (Throwable ex) {
            log.warn("acao={} metodo={} status=ERRO causa={}", auditar.acao(), metodo, ex.toString());
            throw ex;                                                // ③ NUNCA engula a exceção
        }
    }
}
```

```anotacao
7: o pointcut casa com qualquer método anotado com @Auditar, e o parâmetro recebe a própria anotação.
12: proceed() é o ponto exato em que o método original roda. Antes dele é "before", depois é "after".
19: relançar é obrigatório: engolir a exceção faz o chamador achar que deu certo.
```

### Os cinco tipos de *advice*

```java title="src/main/java/br/com/loja/exemplo/TiposDeAdvice.java"
@Aspect
@Component
class TiposDeAdvice {

    @Pointcut("execution(* br.com.loja..service..*(..))")
    void camadaDeServico() {}                                   // pointcut nomeado, reutilizável

    @Before("camadaDeServico()")
    void antes(JoinPoint jp) { }

    @AfterReturning(pointcut = "camadaDeServico()", returning = "resultado")
    void aoRetornar(JoinPoint jp, Object resultado) { }

    @AfterThrowing(pointcut = "camadaDeServico()", throwing = "ex")
    void aoFalhar(JoinPoint jp, Throwable ex) { }

    @After("camadaDeServico()")
    void sempre(JoinPoint jp) { }                               // como um finally

    @Around("camadaDeServico()")
    Object envolvendo(ProceedingJoinPoint jp) throws Throwable { return jp.proceed(); }
}
```

| Expressão de pointcut | Casa com |
| --- | --- |
| `execution(* br.com.loja.service.*.*(..))` | Métodos das classes do pacote |
| `within(br.com.loja.repository..*)` | Tudo no pacote e subpacotes |
| `@annotation(br.com.loja.auditoria.Auditar)` | Métodos com a anotação |
| `@within(org.springframework.stereotype.Service)` | Métodos de classes `@Service` |
| `args(Long, ..)` | Primeiro parâmetro `Long` |
| `bean(*Service)` | Beans cujo nome termina em `Service` |

### Como o proxy funciona

:::fluxo A chamada que você acha que faz
Chamador | service.cancelar(1)
Proxy | intercepta
Aspecto | before
Método real | o seu código
Aspecto | after
Chamador | recebe o retorno
:::

```java title="src/main/java/br/com/loja/infra/ProvaDoProxy.java"
@Component
class ProvaDoProxy implements ApplicationRunner {

    private final PedidoService service;
    ProvaDoProxy(PedidoService service) { this.service = service; }

    @Override public void run(ApplicationArguments args) {
        System.out.println(service.getClass().getName());
        // br.com.loja.pedido.PedidoService$$SpringCGLIB$$0   ← não é a sua classe
        System.out.println("cglib=" + AopUtils.isCglibProxy(service)
                         + " jdk=" + AopUtils.isJdkDynamicProxy(service));
    }
}
```

| Tipo de proxy | Quando | Limitação |
| --- | --- | --- |
| **JDK dynamic proxy** | O bean implementa interface | Só métodos da interface |
| **CGLIB** (padrão no Boot) | Sem interface | Não intercepta `private`, `static` nem `final` |

### A armadilha da auto-invocação

```java title="src/main/java/br/com/loja/relatorio/RelatorioService.java"
@Service
public class RelatorioService {

    public void gerarTudo() {
        gerarUm();            // ❌ chamada interna: NÃO passa pelo proxy
    }

    @Auditar(acao = "RELATORIO")
    @Transactional
    public void gerarUm() { /* … */ }
}
```

Chamando `gerarTudo()`, nem a auditoria nem a transação acontecem — **e nenhum erro é lançado**. O método foi chamado por `this`, não pelo proxy.

```java title="src/main/java/br/com/loja/relatorio/RelatorioService.java"
// ✅ solução 1 (preferida): mover o método anotado para outro bean
@Service
class RelatorioItemService {
    @Auditar(acao = "RELATORIO") @Transactional
    public void gerarUm() { /* … */ }
}

@Service
class RelatorioService {
    private final RelatorioItemService itens;
    RelatorioService(RelatorioItemService itens) { this.itens = itens; }
    public void gerarTudo() { itens.gerarUm(); }       // agora passa pelo proxy
}
```

```java
// ⚠️ solução 2: injetar a si mesmo. Funciona, mas é cheiro de projeto
@Service
class RelatorioService {
    private final RelatorioService self;
    RelatorioService(@Lazy RelatorioService self) { this.self = self; }
    public void gerarTudo() { self.gerarUm(); }
}
```

:::erro Outras formas de a anotação ser ignorada
- Método `private`, `final` ou `static`.
- Classe `final` (o CGLIB não consegue estendê-la).
- O objeto foi criado com `new` em vez de injetado.
- A anotação foi posta na implementação enquanto a injeção é pela interface com proxy JDK.
:::

### Um aspecto de nova tentativa

```java title="src/main/java/br/com/loja/resiliencia/RetryAspect.java"
@Aspect
@Component
class RetryAspect {

    @Around("@annotation(tentar)")
    Object executar(ProceedingJoinPoint jp, Tentar tentar) throws Throwable {
        Throwable ultima = null;
        for (int i = 1; i <= tentar.vezes(); i++) {
            try {
                return jp.proceed();
            } catch (ServicoIndisponivel ex) {                   // só falhas transitórias
                ultima = ex;
                Thread.sleep(tentar.esperaMs() * (long) Math.pow(2, i - 1));   // backoff exponencial
            }
        }
        throw ultima;
    }
}
```

:::dica Em produção, prefira o pronto
`Spring Retry` e `Resilience4j` já tratam *jitter*, limites, métricas e integração com circuito. Escrever o aspecto é um ótimo exercício de aprendizado, não um projeto de infraestrutura.
:::

:::mapa Mapa mental
Anotação → **proxy** → *advice* → método real. Toda anotação "mágica" do Spring segue esse caminho.
Se a anotação não funcionou, pergunte: a chamada veio **de fora** do bean? O método é público? A classe é final?
`@Around` é o único que controla se e quando o método roda — e o único que precisa relançar a exceção com cuidado.
:::

```quiz
P: Por que `@Transactional` é ignorado quando um método público chama outro da mesma classe?
+ Porque a chamada interna usa `this`, sem passar pelo proxy que aplica o comportamento
- Porque o Spring desativa transações aninhadas
- Porque falta `@EnableTransactionManagement`
- Porque o método chamado precisa ser `static`
> É a auto-invocação. A solução estrutural é mover o método anotado para outro bean.

P: Qual tipo de proxy o Spring Boot usa por padrão para um `@Service` sem interface?
- JDK dynamic proxy
+ CGLIB, criando uma subclasse em tempo de execução
- Nenhum: ele reescreve o bytecode da classe
- Depende do nível de log configurado
> Por isso métodos `final`, `private` e `static` não são interceptados.

P: O que `jp.proceed()` faz dentro de um `@Around`?
+ Executa o método original e devolve o resultado dele
- Cancela a execução do método
- Repete o aspecto
- Publica um evento do Spring
> Omitir `proceed()` impede o método de rodar — o que é útil, por exemplo, para um cache que já tem a resposta.

P: Em um `@Around`, o que acontece se você capturar a exceção e não relançá-la?
- O Spring relança automaticamente
+ O chamador acha que deu tudo certo, e a transação não é desfeita
- O método é executado de novo
- A aplicação registra um aviso e encerra
> Engolir exceção em aspecto é um dos bugs mais difíceis de achar, porque o sintoma aparece longe da causa.
```

---

## 17. Actuator: saúde, métricas e endpoints

Software em produção precisa responder três perguntas sem que ninguém abra o código: está vivo? pode receber tráfego? como está se comportando? O Actuator responde as três.

### Exposição mínima e segura

```yaml title="src/main/resources/application.yml"
management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics,prometheus     # NUNCA "*" em produção
      base-path: /actuator
  endpoint:
    health:
      show-details: when-authorized
      probes.enabled: true                          # /health/liveness e /health/readiness
    env:
      show-values: never                            # não vaza valores de configuração
  server:
    port: 9090                                      # porta separada, não exposta na internet
  metrics:
    tags:
      application: ${spring.application.name}
```

```java title="src/main/java/br/com/loja/config/ActuatorSecurityConfig.java"
http.authorizeHttpRequests(a -> a
    .requestMatchers(EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class)).permitAll()
    .requestMatchers(EndpointRequest.toAnyEndpoint()).hasRole("ADMIN"));
```

### Liveness e readiness

```text
/actuator/health/liveness   → está vivo? Se falha, o orquestrador REINICIA o pod
/actuator/health/readiness  → pode receber tráfego? Se falha, apenas SAI do balanceador
```

:::aviso Banco fora do ar não é problema de *liveness*
Reiniciar o pod não conserta o banco — só tira mais capacidade do ar. Dependências externas pertencem à **readiness**.
:::

```yaml title="src/main/resources/application.yml"
management:
  endpoint:
    health:
      group:
        readiness:
          include: db, redis, diskSpace
        liveness:
          include: livenessState
```

```yaml title="k8s/deployment.yaml"
livenessProbe:
  httpGet: { path: /actuator/health/liveness, port: 9090 }
  initialDelaySeconds: 20
readinessProbe:
  httpGet: { path: /actuator/health/readiness, port: 9090 }
  periodSeconds: 5
```

### Um `HealthIndicator` próprio

```java title="src/main/java/br/com/loja/pagamento/GatewayPagamentoHealth.java"
@Component("gatewayPagamento")                       // ① o nome vira a chave no JSON
public class GatewayPagamentoHealth implements HealthIndicator {

    private final RestClient client;
    public GatewayPagamentoHealth(RestClient pagamentoClient) { this.client = pagamentoClient; }

    @Override
    public Health health() {
        long inicio = System.nanoTime();
        try {
            client.get().uri("/ping").retrieve().toBodilessEntity();
            return Health.up()
                .withDetail("latenciaMs", (System.nanoTime() - inicio) / 1_000_000)
                .build();
        } catch (Exception ex) {
            return Health.down()                     // ② não exponha a exceção crua
                .withDetail("mensagem", "gateway inacessível")
                .build();
        }
    }
}
```

```json title="GET /actuator/health"
{
  "status": "DOWN",
  "components": {
    "db": { "status": "UP", "details": { "database": "PostgreSQL" } },
    "gatewayPagamento": { "status": "DOWN", "details": { "mensagem": "gateway inacessível" } }
  }
}
```

### Métricas com Micrometer

```java title="src/main/java/br/com/loja/pedido/PedidoMetrics.java"
@Component
public class PedidoMetrics {

    private final Counter criados;
    private final Timer tempoProcessamento;
    private final DistributionSummary valorPedido;

    public PedidoMetrics(MeterRegistry registry) {
        this.criados = Counter.builder("pedidos.criados")
            .description("Pedidos criados com sucesso")
            .tag("canal", "api")                              // ① tag de BAIXA cardinalidade
            .register(registry);

        this.tempoProcessamento = Timer.builder("pedidos.processamento")
            .publishPercentiles(0.5, 0.95, 0.99)
            .register(registry);

        this.valorPedido = DistributionSummary.builder("pedidos.valor")
            .baseUnit("BRL")
            .register(registry);
    }

    public <T> T medir(Supplier<T> acao) { return tempoProcessamento.record(acao); }

    public void registrar(BigDecimal valor) {
        criados.increment();
        valorPedido.record(valor.doubleValue());
    }
}
```

:::erro Cardinalidade alta derruba o monitoramento
Nunca use id de pedido, e-mail ou CPF como *tag*: cada valor distinto cria uma série temporal nova, e um milhão de pedidos vira um milhão de séries. Use `status`, `canal`, `tipo`.
:::

### Prometheus e as consultas que importam

```xml title="pom.xml"
<dependency>
    <groupId>io.micrometer</groupId>
    <artifactId>micrometer-registry-prometheus</artifactId>
    <scope>runtime</scope>
</dependency>
```

```text title="GET /actuator/prometheus"
# HELP pedidos_criados_total Pedidos criados com sucesso
# TYPE pedidos_criados_total counter
pedidos_criados_total{application="loja",canal="api"} 128.0
http_server_requests_seconds_count{method="GET",status="200",uri="/api/produtos"} 4210.0
```

```text title="consultas úteis (PromQL)"
rate(http_server_requests_seconds_count{status=~"5.."}[5m])                 # taxa de erro
histogram_quantile(0.95, rate(http_server_requests_seconds_bucket[5m]))     # p95 de latência
sum by (uri) (rate(http_server_requests_seconds_count[5m]))                 # tráfego por rota
```

### Endpoint próprio

```java title="src/main/java/br/com/loja/infra/FilasEndpoint.java"
@Component
@Endpoint(id = "filas")
public class FilasEndpoint {

    @ReadOperation
    public Map<String, Integer> todas() { return Map.of("pedidos", 12, "notas", 0); }

    @ReadOperation
    public Integer uma(@Selector String nome) { return todas().getOrDefault(nome, 0); }

    @WriteOperation
    public void limpar(String nome) { /* POST /actuator/filas */ }
}
```

:::mapa Mapa mental
**Health** responde a máquinas: *liveness* decide reinício, *readiness* decide tráfego.
**Métricas** respondem a pessoas: taxa de erro, latência, volume — sempre com tags de baixa cardinalidade.
**Exposição** é superfície de ataque: lista explícita, porta separada, protegido por papel.
Com Actuator e Prometheus prontos, a Fase 12 (observabilidade) começa de um ponto confortável.
:::

```quiz
P: O banco de dados caiu. Qual sonda deve falhar?
- `liveness`, para o pod ser reiniciado
+ `readiness`, para o pod sair do balanceador sem ser reiniciado
- As duas
- Nenhuma: o Actuator só monitora a própria aplicação
> Reiniciar não conserta uma dependência externa e ainda remove capacidade enquanto o pod sobe de novo.

P: Por que não usar o id do pedido como tag de uma métrica?
+ Porque cada valor distinto cria uma série temporal, estourando o armazenamento do Prometheus
- Porque o Micrometer não aceita números em tags
- Porque o id muda a cada requisição e perde precisão
- Porque tags são limitadas a cinco por métrica
> O problema se chama explosão de cardinalidade, e costuma ser descoberto quando o monitoramento já caiu.

P: O que `management.endpoints.web.exposure.include: "*"` tem de errado em produção?
+ Expõe endpoints sensíveis como `env`, `beans` e `heapdump`
- Deixa a aplicação mais lenta
- Desativa o endpoint de health
- Impede o uso do Prometheus
> `heapdump` entrega a memória da aplicação, com segredos incluídos. Exponha só o necessário, em porta separada e protegida.

P: Qual é a função de `Timer.publishPercentiles(0.95, 0.99)`?
- Limitar o tempo máximo de execução
+ Publicar percentis de latência, mostrando a experiência dos pedidos mais lentos
- Registrar apenas 95% das amostras
- Reduzir o custo de armazenamento das métricas
> A média esconde o problema: p95 e p99 revelam o que uma parcela dos usuários realmente sente.
```

---

## Prática guiada: do primeiro controller ao aspecto

Doze exercícios **resolvidos**, em ordem crescente de dificuldade. Cada um tem objetivo, código pronto para colar, como verificar o resultado e uma variação para ir além. Faça na ordem: cada nível assume o anterior.

| Nível | O que você pratica | Exercícios | Tempo |
| --- | --- | --- | --- |
| 1 — Primeiros passos | Subir, expor uma rota, injetar um bean | 1.1 a 1.3 | ~1 h |
| 2 — Fundamentos aplicados | CRUD, DTO, validação, configuração tipada | 2.1 a 2.3 | ~3 h |
| 3 — Intermediário | Strategy com beans, cliente HTTP, filtros | 3.1 a 3.3 | ~4 h |
| 4 — Avançado | Eventos e AOP | 4.1 a 4.2 | ~3 h |
| 5 — Desafio | Observabilidade, sem solução pronta | 5.1 | ~3 h |

**Projeto base.** Crie uma única vez e reaproveite em todos os exercícios:

```bash
curl -s https://start.spring.io/starter.zip \
  -d dependencies=web,validation,actuator \
  -d type=maven-project -d javaVersion=25 \
  -d groupId=br.com.loja -d artifactId=pratica-fase4 -d name=pratica-fase4 \
  -d packageName=br.com.loja.pratica -o pratica-fase4.zip
unzip pratica-fase4.zip -d pratica-fase4 && cd pratica-fase4
./mvnw spring-boot:run
```

---

### Nível 1 — Primeiros passos

#### 1.1 A primeira rota

**Objetivo:** provar que você entende o caminho requisição → controller → JSON.
**Usa:** aulas 4 e 7.

Crie `GET /api/saudacao?nome=Eduardo` que devolve um JSON com a saudação, o horário e o nome da aplicação.

```java
package br.com.loja.pratica.saudacao;

import java.time.LocalTime;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;

public record Saudacao(String mensagem, String aplicacao, String horario) {}

@RestController
@RequestMapping("/api/saudacao")
class SaudacaoController {

    private final String aplicacao;

    SaudacaoController(@Value("${spring.application.name:pratica-fase4}") String aplicacao) {
        this.aplicacao = aplicacao;
    }

    @GetMapping
    Saudacao saudar(@RequestParam(defaultValue = "mundo") String nome) {
        LocalTime agora = LocalTime.now();
        String periodo = agora.getHour() < 12 ? "Bom dia"
                       : agora.getHour() < 18 ? "Boa tarde" : "Boa noite";
        return new Saudacao("%s, %s!".formatted(periodo, nome), aplicacao, agora.withNano(0).toString());
    }
}
```

**Verifique:**

```bash
curl -s "localhost:8080/api/saudacao?nome=Eduardo" | jq
# { "mensagem": "Boa tarde, Eduardo!", "aplicacao": "pratica-fase4", "horario": "14:32:10" }

curl -s "localhost:8080/api/saudacao" | jq .mensagem      # usa o padrão "mundo"
```

**Vá além:** devolva `400` quando `nome` tiver menos de 2 caracteres (você resolve isso de verdade no 2.2).

---

#### 1.2 Três beans conversando

**Objetivo:** ver injeção por construtor e entender que o Spring monta o grafo sozinho.
**Usa:** aulas 1 e 2.

```java
package br.com.loja.pratica.estoque;

import java.util.*;
import org.springframework.stereotype.*;

@Repository
class EstoqueRepository {
    private final Map<String, Integer> dados = new HashMap<>(Map.of("CANECA", 10, "CAMISETA", 3));
    Optional<Integer> quantidade(String sku) { return Optional.ofNullable(dados.get(sku)); }
    void baixar(String sku, int qtd) { dados.computeIfPresent(sku, (k, v) -> v - qtd); }
}

@Service
class EstoqueService {

    private final EstoqueRepository repo;

    EstoqueService(EstoqueRepository repo) { this.repo = repo; }      // sem @Autowired: construtor único

    boolean temDisponivel(String sku, int qtd) {
        return repo.quantidade(sku).filter(q -> q >= qtd).isPresent();
    }
}

@Component
class VerificacaoInicial implements org.springframework.boot.CommandLineRunner {

    private final EstoqueService service;

    VerificacaoInicial(EstoqueService service) { this.service = service; }

    @Override public void run(String... args) {
        System.out.println("CANECA x5  -> " + service.temDisponivel("CANECA", 5));    // true
        System.out.println("CAMISETA x5 -> " + service.temDisponivel("CAMISETA", 5)); // false
        System.out.println("INEXISTENTE -> " + service.temDisponivel("XPTO", 1));     // false
    }
}
```

**Verifique:** as três linhas aparecem no log da subida, nessa ordem. Agora **remova** o construtor de `EstoqueService` e crie o bean com `new EstoqueRepository()` dentro da classe: funciona, mas você perdeu a possibilidade de trocar a implementação em teste. É esse o ponto da inversão de controle.

---

#### 1.3 O mesmo código, dois ambientes

**Objetivo:** trocar o comportamento sem mexer no código que usa o bean.
**Usa:** aula 14.

```java
package br.com.loja.pratica.pagamento;

import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import org.springframework.web.bind.annotation.*;

interface PagamentoGateway { String cobrar(BigDecimal valor); }

@Component @Profile("!prod")
class GatewaySimulado implements PagamentoGateway {
    public String cobrar(BigDecimal valor) { return "SIMULADO-" + UUID.randomUUID(); }
}

@Component @Profile("prod")
class GatewayReal implements PagamentoGateway {
    public String cobrar(BigDecimal valor) { throw new IllegalStateException("integração ainda não feita"); }
}

@RestController
class PagamentoController {
    private final PagamentoGateway gateway;
    PagamentoController(PagamentoGateway gateway) { this.gateway = gateway; }

    @PostMapping("/api/pagamentos")
    String pagar(@RequestParam BigDecimal valor) { return gateway.cobrar(valor); }
}
```

**Verifique:**

```bash
./mvnw spring-boot:run                                                  # perfil padrão
curl -s -X POST "localhost:8080/api/pagamentos?valor=10"                # SIMULADO-...

SPRING_PROFILES_ACTIVE=prod ./mvnw spring-boot:run
curl -s -X POST "localhost:8080/api/pagamentos?valor=10"                # erro 500 (gateway real)
```

**Vá além:** adicione um terceiro perfil `homolog` que simule, mas com 2 segundos de atraso.

---

### Nível 2 — Fundamentos aplicados

#### 2.1 CRUD completo, com os códigos HTTP certos

**Objetivo:** um recurso REST inteiro, com DTOs de entrada e saída separados.
**Usa:** aulas 7 e 9.

```java
package br.com.loja.pratica.produto;

import java.math.BigDecimal;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

public record ProdutoRequest(String nome, BigDecimal preco) {}
public record ProdutoResposta(Long id, String nome, BigDecimal preco) {}

class ProdutoNaoEncontrado extends RuntimeException {
    ProdutoNaoEncontrado(Long id) { super("Produto %d não encontrado".formatted(id)); }
}

@Service
class ProdutoService {

    private final Map<Long, ProdutoResposta> banco = new ConcurrentHashMap<>();
    private final AtomicLong sequencia = new AtomicLong();

    List<ProdutoResposta> listar() {
        return banco.values().stream().sorted(Comparator.comparing(ProdutoResposta::id)).toList();
    }

    ProdutoResposta porId(Long id) {
        return Optional.ofNullable(banco.get(id)).orElseThrow(() -> new ProdutoNaoEncontrado(id));
    }

    ProdutoResposta criar(ProdutoRequest req) {
        long id = sequencia.incrementAndGet();
        ProdutoResposta novo = new ProdutoResposta(id, req.nome(), req.preco());
        banco.put(id, novo);
        return novo;
    }

    ProdutoResposta substituir(Long id, ProdutoRequest req) {
        porId(id);                                        // 404 se não existir
        ProdutoResposta atualizado = new ProdutoResposta(id, req.nome(), req.preco());
        banco.put(id, atualizado);
        return atualizado;
    }

    void excluir(Long id) { if (banco.remove(id) == null) throw new ProdutoNaoEncontrado(id); }
}

@RestController
@RequestMapping("/api/produtos")
class ProdutoController {

    private final ProdutoService service;
    ProdutoController(ProdutoService service) { this.service = service; }

    @GetMapping
    List<ProdutoResposta> listar() { return service.listar(); }

    @GetMapping("/{id}")
    ProdutoResposta porId(@PathVariable Long id) { return service.porId(id); }

    @PostMapping
    ResponseEntity<ProdutoResposta> criar(@RequestBody ProdutoRequest req) {
        ProdutoResposta criado = service.criar(req);
        return ResponseEntity
            .created(ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}")
                .buildAndExpand(criado.id()).toUri())
            .body(criado);
    }

    @PutMapping("/{id}")
    ProdutoResposta substituir(@PathVariable Long id, @RequestBody ProdutoRequest req) {
        return service.substituir(id, req);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void excluir(@PathVariable Long id) { service.excluir(id); }
}
```

**Verifique (observe os códigos, não só o corpo):**

```bash
curl -i -X POST localhost:8080/api/produtos -H 'Content-Type: application/json' \
     -d '{"nome":"Caneca","preco":19.90}'
# HTTP/1.1 201   Location: http://localhost:8080/api/produtos/1

curl -s localhost:8080/api/produtos/1 | jq
curl -i -X DELETE localhost:8080/api/produtos/1      # HTTP/1.1 204, sem corpo
curl -i localhost:8080/api/produtos/1                # HTTP/1.1 500 (ainda!) → corrigido em 2.2
```

---

#### 2.2 Validação e erros no padrão RFC 9457

**Objetivo:** recusar entrada inválida com 400 e transformar o 500 do exercício anterior em 404.
**Usa:** aulas 10 e 11.

```java
package br.com.loja.pratica.produto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record ProdutoRequest(
    @NotBlank(message = "o nome é obrigatório")
    @Size(min = 2, max = 120, message = "use de 2 a 120 caracteres")
    String nome,

    @NotNull(message = "informe o preço")
    @DecimalMin(value = "0.01", message = "o preço deve ser maior que zero")
    @Digits(integer = 10, fraction = 2)
    BigDecimal preco) {}
```

```java
// no controller: acrescente @Valid em POST e PUT
@PostMapping
ResponseEntity<ProdutoResposta> criar(@Valid @RequestBody ProdutoRequest req) { /* … */ }
```

```java
package br.com.loja.pratica.erro;

import java.net.URI;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.http.*;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

@RestControllerAdvice
class ApiExceptionHandler {

    @ExceptionHandler(ProdutoNaoEncontrado.class)
    ProblemDetail naoEncontrado(ProdutoNaoEncontrado ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        pd.setTitle("Recurso não encontrado");
        pd.setType(URI.create("https://loja.exemplo/erros/nao-encontrado"));
        return pd;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalido(MethodArgumentNotValidException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Dados inválidos");
        pd.setTitle("Falha de validação");
        pd.setProperty("campos", ex.getFieldErrors().stream().collect(Collectors.toMap(
            FieldError::getField,
            f -> Objects.requireNonNullElse(f.getDefaultMessage(), "inválido"),
            (a, b) -> a)));
        return pd;
    }
}
```

**Verifique:**

```bash
curl -s -X POST localhost:8080/api/produtos -H 'Content-Type: application/json' \
     -d '{"nome":"","preco":-5}' | jq
```

```json
{
  "type": "about:blank",
  "title": "Falha de validação",
  "status": 400,
  "detail": "Dados inválidos",
  "campos": { "nome": "o nome é obrigatório", "preco": "o preço deve ser maior que zero" }
}
```

```bash
curl -s localhost:8080/api/produtos/999 | jq .status     # 404
```

**Vá além:** escreva uma restrição `@PrecoPromocional` que recuse preços terminados em `,99` (treino de `ConstraintValidator`).

---

#### 2.3 Configuração tipada que falha cedo

**Objetivo:** erro de configuração deve impedir a subida, não aparecer em produção.
**Usa:** aula 13.

```java
package br.com.loja.pratica.config;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.List;
import org.springframework.boot.context.properties.*;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "loja")
public record LojaProperties(

    @NotBlank String nome,

    @DefaultValue("20") @Min(1) @Max(100) int itensPorPagina,

    @DefaultValue("PT10S") Duration timeoutPadrao,

    @NotNull @DecimalMin("0.00") @DecimalMax("50.00") BigDecimal descontoMaximo,

    @NotEmpty List<@NotBlank String> estadosAtendidos) {}
```

```yaml
# application.yml
loja:
  nome: Loja de Prática
  itens-por-pagina: 25
  desconto-maximo: 15.00
  estados-atendidos: [SP, RJ, MG]
```

```java
@SpringBootApplication
@ConfigurationPropertiesScan
public class PraticaFase4Application { /* … */ }
```

```java
@RestController
class ConfigController {
    private final LojaProperties props;
    ConfigController(LojaProperties props) { this.props = props; }

    @GetMapping("/api/config")
    LojaProperties mostrar() { return props; }
}
```

**Verifique:**

```bash
curl -s localhost:8080/api/config | jq

# agora quebre de propósito:
LOJA_DESCONTOMAXIMO=90 ./mvnw spring-boot:run
```

```text
***************************
APPLICATION FAILED TO START
***************************
Binding to target LojaProperties failed:
    Property: loja.descontoMaximo
    Value: "90"
    Reason: deve ser menor ou igual a 50.00
```

Falhar na subida é o comportamento desejado: o problema aparece no *deploy*, não no cliente.

---

### Nível 3 — Intermediário

#### 3.1 Strategy sem um único `if`

**Objetivo:** adicionar uma modalidade nova sem tocar em código existente.
**Usa:** aula 1.

```java
package br.com.loja.pratica.frete;

import java.math.BigDecimal;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.*;
import org.springframework.web.bind.annotation.*;

public interface CalculadoraFrete {
    String modalidade();
    BigDecimal calcular(BigDecimal pesoKg, String uf);
}

@Component
class FreteSedex implements CalculadoraFrete {
    public String modalidade() { return "SEDEX"; }
    public BigDecimal calcular(BigDecimal peso, String uf) {
        return new BigDecimal("25.00").add(peso.multiply(new BigDecimal("4.50")));
    }
}

@Component
class FretePac implements CalculadoraFrete {
    public String modalidade() { return "PAC"; }
    public BigDecimal calcular(BigDecimal peso, String uf) {
        return new BigDecimal("12.00").add(peso.multiply(new BigDecimal("2.10")));
    }
}

@Component
class FreteRetirada implements CalculadoraFrete {
    public String modalidade() { return "RETIRADA"; }
    public BigDecimal calcular(BigDecimal peso, String uf) { return BigDecimal.ZERO; }
}

@Service
class FreteService {

    private final Map<String, CalculadoraFrete> porModalidade;

    FreteService(List<CalculadoraFrete> calculadoras) {        // o Spring injeta TODAS
        this.porModalidade = calculadoras.stream()
            .collect(Collectors.toMap(CalculadoraFrete::modalidade, Function.identity()));
    }

    Set<String> modalidades() { return new TreeSet<>(porModalidade.keySet()); }

    BigDecimal calcular(String modalidade, BigDecimal peso, String uf) {
        CalculadoraFrete c = porModalidade.get(modalidade.toUpperCase());
        if (c == null) throw new IllegalArgumentException("modalidade desconhecida: " + modalidade);
        return c.calcular(peso, uf);
    }
}

@RestController
@RequestMapping("/api/frete")
class FreteController {
    private final FreteService service;
    FreteController(FreteService service) { this.service = service; }

    @GetMapping("/modalidades") Set<String> modalidades() { return service.modalidades(); }

    @GetMapping
    Map<String, Object> calcular(@RequestParam String modalidade,
                                 @RequestParam BigDecimal peso,
                                 @RequestParam String uf) {
        return Map.of("modalidade", modalidade, "valor", service.calcular(modalidade, peso, uf));
    }
}
```

**Verifique:**

```bash
curl -s localhost:8080/api/frete/modalidades | jq          # ["PAC","RETIRADA","SEDEX"]
curl -s "localhost:8080/api/frete?modalidade=sedex&peso=2&uf=SP" | jq .valor   # 34.00
```

**O teste real do exercício:** crie `FreteDrone implements CalculadoraFrete`, suba de novo e confirme que ele aparece em `/modalidades` **sem** você ter alterado `FreteService` nem o controller.

---

#### 3.2 Cliente HTTP que não derruba a sua API

**Objetivo:** consumir um serviço externo com timeout e degradação.
**Usa:** aula 12.

```java
package br.com.loja.pratica.cep;

import java.time.Duration;
import org.slf4j.*;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.*;

public record Endereco(String cep, String logradouro, String bairro, String localidade, String uf) {
    static Endereco indisponivel(String cep) { return new Endereco(cep, null, null, null, null); }
}

@Configuration
class CepClientConfig {
    @Bean
    RestClient viaCepClient(RestClient.Builder builder) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));
        factory.setReadTimeout(Duration.ofSeconds(3));            // sem isto, você espera para sempre
        return builder.baseUrl("https://viacep.com.br/ws").requestFactory(factory).build();
    }
}

@Service
class CepService {

    private static final Logger log = LoggerFactory.getLogger(CepService.class);
    private final RestClient client;

    CepService(RestClient viaCepClient) { this.client = viaCepClient; }

    Endereco buscar(String cep) {
        String limpo = cep.replaceAll("\\D", "");
        if (limpo.length() != 8) throw new IllegalArgumentException("CEP deve ter 8 dígitos");
        try {
            return client.get()
                .uri("/{cep}/json", limpo)
                .retrieve()
                .onStatus(HttpStatusCode::is4xxClientError,
                    (req, res) -> { throw new IllegalArgumentException("CEP inválido: " + limpo); })
                .body(Endereco.class);
        } catch (ResourceAccessException e) {                     // timeout ou rede fora
            log.warn("ViaCEP indisponível ({}); seguindo sem endereço", e.getMessage());
            return Endereco.indisponivel(limpo);                  // degrada em vez de quebrar
        }
    }
}

@RestController
class CepController {
    private final CepService service;
    CepController(CepService service) { this.service = service; }

    @GetMapping("/api/cep/{cep}")
    Endereco buscar(@PathVariable String cep) { return service.buscar(cep); }
}
```

**Verifique:**

```bash
curl -s localhost:8080/api/cep/01310100 | jq
curl -s localhost:8080/api/cep/123 | jq            # 400 (mensagem do IllegalArgumentException)
```

**Simule a queda do serviço externo** apontando a `baseUrl` para uma porta morta (`http://localhost:9/ws`) e confirme que a sua API responde em ~2 s com o endereço vazio, em vez de travar.

---

#### 3.3 Rastreando cada requisição

**Objetivo:** todo log de uma requisição carregar o mesmo identificador, e medir o tempo.
**Usa:** aula 6.

```java
package br.com.loja.pratica.observabilidade;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.util.*;
import org.slf4j.*;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.*;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class CorrelationIdFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String id = Optional.ofNullable(req.getHeader("X-Correlation-Id"))
                            .filter(s -> !s.isBlank())
                            .orElse(UUID.randomUUID().toString().substring(0, 8));
        MDC.put("correlationId", id);
        res.setHeader("X-Correlation-Id", id);
        try { chain.doFilter(req, res); } finally { MDC.clear(); }
    }
}

@Component
class TempoInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(TempoInterceptor.class);

    @Override public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        req.setAttribute("inicio", System.nanoTime());
        return true;
    }

    @Override public void afterCompletion(HttpServletRequest req, HttpServletResponse res,
                                          Object handler, Exception ex) {
        long ms = (System.nanoTime() - (long) req.getAttribute("inicio")) / 1_000_000;
        log.info("{} {} -> {} em {} ms", req.getMethod(), req.getRequestURI(), res.getStatus(), ms);
    }
}

@org.springframework.context.annotation.Configuration
class WebConfig implements WebMvcConfigurer {
    private final TempoInterceptor interceptor;
    WebConfig(TempoInterceptor interceptor) { this.interceptor = interceptor; }

    @Override public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(interceptor).addPathPatterns("/api/**");
    }
}
```

```yaml
logging:
  pattern:
    console: "%d{HH:mm:ss} %-5level [%X{correlationId}] %logger{20} - %msg%n"
```

**Verifique:**

```bash
curl -i -H "X-Correlation-Id: teste-123" localhost:8080/api/produtos
```

```text
14:51:02 INFO  [teste-123] b.c.l.p.o.TempoInterceptor - GET /api/produtos -> 200 em 4 ms
```

O cabeçalho volta na resposta, e o mesmo id aparece em **todas** as linhas de log daquela requisição.

---

### Nível 4 — Avançado

#### 4.1 Desacoplando com eventos

**Objetivo:** adicionar efeitos a uma operação sem alterar quem a executa.
**Usa:** aula 15.

```java
package br.com.loja.pratica.pedido;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.concurrent.Executor;
import org.slf4j.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.context.annotation.*;
import org.springframework.scheduling.annotation.*;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.stereotype.*;
import org.springframework.web.bind.annotation.*;

public record PedidoConfirmado(Long pedidoId, String email, BigDecimal total, Instant em) {}

@Service
class PedidoService {

    private final ApplicationEventPublisher eventos;
    PedidoService(ApplicationEventPublisher eventos) { this.eventos = eventos; }

    Long confirmar(String email, BigDecimal total) {
        Long id = System.currentTimeMillis() % 100000;
        // … grava o pedido …
        eventos.publishEvent(new PedidoConfirmado(id, email, total, Instant.now()));
        return id;                       // não conhece e-mail, estoque nem relatório
    }
}

@Component
class EnviaEmail {
    private static final Logger log = LoggerFactory.getLogger(EnviaEmail.class);

    @Async("eventosExecutor")
    @EventListener
    void ao(PedidoConfirmado e) throws InterruptedException {
        Thread.sleep(1500);                                   // simula um envio lento
        log.info("e-mail enviado para {} (pedido {})", e.email(), e.pedidoId());
    }
}

@Component
class BaixaEstoque {
    private static final Logger log = LoggerFactory.getLogger(BaixaEstoque.class);

    @EventListener(condition = "#e.total > 100")               // só pedidos acima de 100
    void ao(PedidoConfirmado e) { log.info("reservando itens do pedido {}", e.pedidoId()); }
}

@Configuration
@EnableAsync
class AsyncConfig {
    @Bean("eventosExecutor")
    Executor eventosExecutor() {
        var ex = new ThreadPoolTaskExecutor();
        ex.setCorePoolSize(2); ex.setMaxPoolSize(4); ex.setQueueCapacity(100);
        ex.setThreadNamePrefix("evt-");
        ex.initialize();
        return ex;
    }
}

@RestController
class PedidoController {
    private final PedidoService service;
    PedidoController(PedidoService service) { this.service = service; }

    @PostMapping("/api/pedidos/confirmar")
    Long confirmar(@RequestParam String email, @RequestParam BigDecimal total) {
        return service.confirmar(email, total);
    }
}
```

**Verifique:**

```bash
time curl -s -X POST "localhost:8080/api/pedidos/confirmar?email=ana@x.com&total=250"
# responde em milissegundos, mesmo com o e-mail levando 1,5 s
```

```text
14:58:01 INFO  [a1b2c3d4] BaixaEstoque - reservando itens do pedido 12345     ← síncrono
14:58:02 INFO  [        ] EnviaEmail   - e-mail enviado para ana@x.com         ← thread evt-1
```

Repare em duas coisas: com `total=50`, o `BaixaEstoque` **não** roda (condição SpEL); e o listener assíncrono perde o `correlationId` do MDC — propagar esse contexto entre threads é um problema real, que a Fase 12 trata.

**Vá além:** troque `@EventListener` por `@TransactionalEventListener(phase = AFTER_COMMIT)` quando chegar à Fase 5, e veja por que isso importa.

---

#### 4.2 Um aspecto de auditoria (e a armadilha do proxy)

**Objetivo:** escrever o seu próprio `@Transactional`, em miniatura.
**Usa:** aula 16.

```java
package br.com.loja.pratica.auditoria;

import java.lang.annotation.*;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.*;
import org.slf4j.*;
import org.springframework.stereotype.*;
import org.springframework.web.bind.annotation.*;

@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface Auditar { String acao(); }

@Aspect
@Component
class AuditoriaAspect {

    private static final Logger log = LoggerFactory.getLogger("AUDITORIA");

    @Around("@annotation(auditar)")
    Object registrar(ProceedingJoinPoint jp, Auditar auditar) throws Throwable {
        long inicio = System.nanoTime();
        try {
            Object resultado = jp.proceed();
            log.info("acao={} metodo={} status=OK ms={}",
                auditar.acao(), jp.getSignature().toShortString(), (System.nanoTime() - inicio) / 1_000_000);
            return resultado;
        } catch (Throwable ex) {
            log.warn("acao={} metodo={} status=ERRO causa={}",
                auditar.acao(), jp.getSignature().toShortString(), ex.toString());
            throw ex;                                        // nunca engula a exceção
        }
    }
}

@Service
class CupomService {

    @Auditar(acao = "CUPOM_APLICADO")
    public String aplicar(String codigo) {
        if ("INVALIDO".equals(codigo)) throw new IllegalArgumentException("cupom inválido");
        return "cupom " + codigo + " aplicado";
    }

    public String aplicarDuas(String codigo) {
        aplicar(codigo);                 // auto-invocação: NÃO passa pelo proxy, não é auditado
        return this.aplicar(codigo);     // idem
    }
}

@RestController
class CupomController {
    private final CupomService service;
    CupomController(CupomService service) { this.service = service; }

    @PostMapping("/api/cupons/{codigo}")        String uma(@PathVariable String codigo) { return service.aplicar(codigo); }
    @PostMapping("/api/cupons/{codigo}/duplo")  String duas(@PathVariable String codigo) { return service.aplicarDuas(codigo); }
}
```

**Verifique:**

```bash
curl -s -X POST localhost:8080/api/cupons/NATAL10        # log: acao=CUPOM_APLICADO status=OK
curl -s -X POST localhost:8080/api/cupons/INVALIDO       # log: status=ERRO
curl -s -X POST localhost:8080/api/cupons/NATAL10/duplo  # UMA linha de log, não três!
```

A última chamada é o exercício de verdade: o método externo não está anotado, e as duas chamadas internas não passam pelo proxy. **Conserte** movendo `aplicar` para outro bean e injetando-o. Depois confirme com:

```java
System.out.println(service.getClass().getName());   // ...CupomService$$SpringCGLIB$$0
```

---

### Nível 5 — Desafio

#### 5.1 Deixe a aplicação observável

**Objetivo:** juntar tudo, sem solução pronta. Aqui você só recebe os critérios e os pontos de partida.
**Usa:** aulas 15, 16 e 17.

**O que construir:**

1. Um `HealthIndicator` chamado `viaCep` que consulte o serviço do exercício 3.2 e apareça em `/actuator/health` com a latência em milissegundos.
2. Um contador `pedidos.confirmados` e um `Timer` `pedidos.confirmacao` registrados via `MeterRegistry`, alimentados pelo `PedidoService` do 4.1.
3. Um `@Endpoint(id = "cupons")` que devolva quantos cupons foram aplicados e quantos falharam, alimentado pelo aspecto do 4.2.
4. A configuração do Actuator expondo apenas `health`, `info`, `metrics` e `prometheus`, em uma **porta separada**.

**Critérios de aceite:**

```text
[ ] GET :9090/actuator/health mostra o componente viaCep com status e latenciaMs
[ ] Derrubar o serviço externo deixa o health DOWN, e a aplicação continua respondendo
[ ] GET :9090/actuator/metrics/pedidos.confirmados cresce a cada POST de confirmação
[ ] GET :9090/actuator/prometheus traz pedidos_confirmados_total
[ ] GET :9090/actuator/cupons devolve {"aplicados":N,"falhas":M}
[ ] GET :8080/actuator/health retorna 404 (o Actuator não está na porta da aplicação)
[ ] Nenhuma métrica usa id de pedido ou e-mail como tag (cardinalidade)
```

**Pontos de partida:**

```java
@Component("viaCep")
class ViaCepHealth implements HealthIndicator {
    @Override public Health health() { /* Health.up().withDetail("latenciaMs", …).build() */ }
}
```

```java
@Component
@Endpoint(id = "cupons")
class CuponsEndpoint {
    @ReadOperation Map<String, Long> contagem() { /* … */ }
}
```

```yaml
management:
  server.port: 9090
  endpoints.web.exposure.include: health,info,metrics,prometheus,cupons
  endpoint.health.show-details: always
```

Quando os sete critérios passarem, você fechou a Fase 4 na prática: injeção, configuração, web, validação, perfis, eventos, AOP e Actuator em um só projeto.

---

## Projeto integrador: API de gestão empresarial

Evolua a API da Fase 3 para uma **API completa de gestão empresarial** que use, de forma integrada, os 11 tópicos. O objetivo não é volume de telas, e sim **cada conceito aparecer num lugar com motivo real**.

### Domínio

| Módulo | Entidades | Regras de exemplo |
| --- | --- | --- |
| **Pessoas** | Departamento, Funcionário | Funcionário pertence a um departamento; e-mail único; salário mínimo |
| **Comercial** | Cliente, Produto | Produto com estoque e preço em `BigDecimal`; cliente com CPF/CNPJ válido |
| **Vendas** | Pedido, ItemPedido | Total calculado; limite de itens configurável; estoque suficiente |
| **Auditoria** | Registro | Quem fez o quê e quando |

### Requisitos funcionais (CRUD + regras)

1. CRUD de departamentos, funcionários, clientes e produtos com paginação e filtros.
2. Criar pedido com itens: valida estoque, calcula total, aplica desconto até o máximo configurado.
3. Cancelar pedido devolve o estoque.
4. Consultar endereço por CEP ao cadastrar cliente (integração externa).
5. Relatório de pedidos por período, validando que `fim` é posterior a `inicio`.

### Requisitos técnicos (mapeados aos tópicos)

| Tópico | O que implementar no projeto |
| --- | --- |
| 1 Core | Camadas controller/service/repository; **injeção por construtor**; repositórios como **interfaces** com implementação em memória (`ConcurrentHashMap`); `Map<String, Desconto>` para estratégias de desconto por tipo de cliente |
| 2 Beans | Cache de categorias carregado em `@PostConstruct`; `Clock` injetável; um bean `@RequestScope` com o `correlationId` |
| 3 Boot | Pacote por funcionalidade; `ApplicationRunner` que cria dados iniciais só em `dev`; `server.shutdown=graceful`; relatório `--debug` lido e comentado |
| 4 MVC | Filtro de correlation id (MDC), interceptor de tempo (`X-Tempo-Ms`), CORS para o front, `@RestControllerAdvice` com Problem Details |
| 5 Web | DTOs em records, códigos de status corretos, `Location` no POST, `RestClient` com timeout para o ViaCEP, Swagger/OpenAPI |
| 6 Validation | Validação aninhada nos itens do pedido, `@CpfValido`/`@CnpjValido`, `@PeriodoValido`, mensagens em `pt_BR` e `en` |
| 7 Profiles | `dev` (notificador no console, log DEBUG), `test`, `prod` (log INFO, Actuator restrito); sem segredos no repositório |
| 8 Configuration | `@ConfigurationProperties` validadas (`app.pedido.*`, `app.cep.*`), variáveis de ambiente documentadas, `configuration-processor` |
| 9 Actuator | `health` com `HealthIndicator` do serviço de CEP, `info` com versão e perfis, métricas `pedidos.criados` e `pedidos.tempo.criacao`, sondas de liveness/readiness |
| 10 Events | `PedidoCriado` e `PedidoCancelado` consumidos por **Estoque**, **Auditoria** e **Notificação** (`@Async` + `AFTER_COMMIT` quando aplicável) |
| 11 AOP | `@Auditado` em operações sensíveis, aspecto de medição de tempo dos serviços, um caso de auto-invocação **reproduzido e corrigido** |

### Estrutura sugerida

```
gestao/
 ├─ GestaoApplication.java
 ├─ config/       WebConfig, AsyncConfig, ClientesConfig, *Properties
 ├─ shared/       exceções, ErrosHandler, filtros, interceptors, aspectos
 ├─ pessoas/      departamento/, funcionario/
 ├─ comercial/    cliente/, produto/, cep/ (RestClient)
 ├─ vendas/       pedido/ (service, eventos, listeners, desconto/)
 └─ auditoria/    Registro, AuditoriaAspect, AuditoriaListener
```

### Roteiro de implementação (em 6 etapas)

1. **Esqueleto e perfis:** projeto no Initializr, estrutura de pacotes, `application.yml` + `-dev` e `-prod`.
2. **Núcleo:** Departamento e Funcionário (controller, service, interface de repositório e implementação em memória), DTOs e validações.
3. **Comercial e integração:** Cliente e Produto, ViaCEP com `RestClient`, timeouts, tratamento de falha.
4. **Vendas:** Pedido com regras, estratégias de desconto por `Map`, propriedades configuráveis.
5. **Eventos e aspectos:** listeners (estoque, auditoria, notificação), `@Auditado`, aspecto de tempo, filtros/interceptors.
6. **Operação:** Actuator (health, info, métricas), documentação OpenAPI, README com instruções e variáveis de ambiente.

### Critérios de aceitação

- Trocar `SPRING_PROFILES_ACTIVE` muda o comportamento (notificador, logs, Actuator) **sem recompilar**.
- Nenhuma classe cria suas dependências com `new`; todas vêm por construtor.
- A aplicação **não sobe** com propriedade de negócio inválida.
- Falha do ViaCEP **não derruba** o cadastro de cliente (resposta clara e `health` refletindo o estado).
- Criar um pedido gera, por evento, baixa de estoque, registro de auditoria e notificação; falha da notificação não desfaz o pedido.
- Todo erro devolve **Problem Details** consistente, em português, sem *stack trace*.
- `/actuator/health/readiness` responde; `env` e `heapdump` não estão expostos no perfil `prod`.
- README explica como rodar, quais variáveis existem e quais decisões foram tomadas e por quê.

### Desafios extras

- Versionamento da API (`/v1` e `/v2`) com mudança de contrato num DTO.
- *Rate limiting* simples por filtro (contador por IP em `ConcurrentHashMap`).
- Idempotência no `POST /pedidos` com header `Idempotency-Key`.
- Escrever sua própria auto-configuração condicional (`app.auditoria.ativa`).
- Imprimir, na subida, um quadro com os perfis ativos e as propriedades principais (sem segredos).

### Como saber que terminou

Explique, sem olhar o código, o caminho completo de um `POST /api/pedidos`: filtro → DispatcherServlet → validação → controller → proxy de AOP → serviço → evento → listeners → resposta. Se você consegue narrar isso e apontar **onde** cada coisa é configurada, o Spring deixou de ser mágica.

## Checklist de domínio

Marque apenas o que você consegue **explicar e demonstrar de memória**, sem consultar.

### Spring Core

- [ ] Explico IoC e DI com minhas palavras e mostro o problema do `new` acoplado.
- [ ] Uso injeção por construtor e sei por que é preferível à de campo.
- [ ] Resolvo ambiguidade com `@Primary`, `@Qualifier` e injeção de `List`/`Map`.
- [ ] Diferencio `@Component`, `@Service`, `@Repository`, `@Configuration` e `@Bean`.
- [ ] Reconheço e resolvo uma dependência circular redesenhando.
- [ ] Sei por que singletons não devem guardar estado mutável de requisição.

### Spring Beans

- [ ] Descrevo a ordem: construtor → injeção → `@PostConstruct` → uso → `@PreDestroy`.
- [ ] Conheço os escopos e resolvo *prototype em singleton* com `ObjectProvider`.
- [ ] Sei o que é `BeanPostProcessor` e onde o proxy nasce.
- [ ] Uso `@Conditional*` para criar beans condicionalmente.

### Spring Boot

- [ ] Decomponho `@SpringBootApplication` nas três anotações.
- [ ] Explico starters, BOM e auto-configuração condicional.
- [ ] Leio o relatório `--debug` e descubro por que um bean existe ou não.
- [ ] Substituo um bean padrão por um meu.
- [ ] Gero e executo o *fat jar* e configuro *graceful shutdown*.

### Spring MVC e Web

- [ ] Narro o fluxo de uma requisição (filter → DispatcherServlet → controller → resposta).
- [ ] Distingo filtro, interceptor e `@RestControllerAdvice`.
- [ ] Uso `@PathVariable`, `@RequestParam`, `@RequestBody` e `ResponseEntity` corretamente.
- [ ] Configuro CORS e tratamento global de erros com Problem Details.
- [ ] Consumo uma API externa com `RestClient`, com timeout e tratamento de falha.
- [ ] Documento a API com OpenAPI e uso DTOs (nunca entidades) como contrato.

### Validation

- [ ] Valido em camadas (borda, regra de negócio, banco) e sei o papel de cada uma.
- [ ] Valido objetos aninhados com `@Valid` e parâmetros com `@Validated`.
- [ ] Crio uma restrição personalizada e uma de classe.
- [ ] Traduzo mensagens (i18n) e valido propriedades de configuração.

### Profiles e Configuration

- [ ] Ativo perfis por variável de ambiente e uso `application-{perfil}.yml`.
- [ ] Crio beans diferentes por perfil com `@Profile`.
- [ ] Conheço a ordem de precedência das fontes de configuração.
- [ ] Uso `@ConfigurationProperties` com records, validação e `Duration`.
- [ ] Mapeio propriedade → variável de ambiente (`app.pedido.limite-itens` → `APP_PEDIDO_LIMITEITENS`).
- [ ] Mantenho segredos fora do repositório.

### Actuator

- [ ] Exponho só o necessário e protejo endpoints sensíveis.
- [ ] Explico liveness versus readiness e o erro de colocar o banco na liveness.
- [ ] Crio `HealthIndicator`, `InfoContributor` e métricas com Micrometer.
- [ ] Evito tags de métricas com alta cardinalidade.

### Events e AOP

- [ ] Publico e ouço eventos; sei que o listener é síncrono por padrão.
- [ ] Uso `@Async` e `@TransactionalEventListener(AFTER_COMMIT)` com critério.
- [ ] Sei quando eventos internos **não** bastam (mensageria durável).
- [ ] Escrevo um aspecto `@Around` com pointcut por anotação.
- [ ] Explico proxies (JDK x CGLIB) e a armadilha da auto-invocação.
- [ ] Sei que `@Transactional`, `@Cacheable` e `@Async` são aspectos.

### Projeto integrador

- [ ] API de gestão empresarial rodando com os três perfis.
- [ ] Eventos, aspectos, Actuator e integração externa funcionando.
- [ ] README com instruções, variáveis e decisões de projeto.
- [ ] Consigo narrar o caminho de um `POST /api/pedidos` ponta a ponta.

### Teste final: você consegue responder?

1. Por que a injeção por construtor facilita testes?
2. O que acontece se dois beans do mesmo tipo existirem e nada os diferencia?
3. Em que ponto do ciclo de vida o proxy do `@Transactional` é criado?
4. Por que `@Async` não funciona numa chamada de dentro da mesma classe?
5. Quem vence quando `SERVER_PORT` e `server.port` do YAML divergem?
6. Por que o banco de dados não deve estar na *liveness probe*?
7. Por que um e-mail de confirmação deve sair em `AFTER_COMMIT`?
8. Qual a diferença entre filtro e interceptor?

### Próximo passo

Com a API funcionando em memória, a **Fase 5 — Persistência de dados** troca os repositórios em memória por **PostgreSQL com JPA/Hibernate e Spring Data**, trazendo transações, relacionamentos e migrações. Graças à injeção por interfaces desta fase, a troca será localizada, e é exatamente a vantagem de tudo que você acabou de aprender.
