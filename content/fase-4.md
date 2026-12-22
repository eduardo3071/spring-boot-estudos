# Fase 4 — Spring Framework e Spring Boot

Dec 11, 2026 · @Eduardo Oliveira Rodrigues Cardoso

Esta fase abre a "caixa-preta" do Spring: como ele cria e conecta objetos, lê configurações, trata requisições e se monitora. São 11 tópicos com conceito, código, armadilhas, exercícios e um projeto de gestão empresarial.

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

| # | Tópico | Tempo sugerido | Pergunta que responde |
| --- | --- | --- | --- |
| 1 | Spring Core (IoC e DI) | 6 dias | Quem cria e conecta os objetos? |
| 2 | Spring Beans | 4 dias | Quantas instâncias existem e quando nascem e morrem? |
| 3 | Spring Boot | 5 dias | Como ele se configura sozinho? |
| 4 | Spring MVC | 6 dias | Como uma requisição chega ao método certo? |
| 5 | Spring Web | 4 dias | Como construo e consumo APIs REST? |
| 6 | Spring Validation | 3 dias | Como valido em várias camadas? |
| 7 | Spring Profiles | 2 dias | Como mudo o comportamento por ambiente? |
| 8 | Spring Configuration | 4 dias | Como externalizo e organizo configurações? |
| 9 | Spring Actuator | 3 dias | Como sei se a aplicação está saudável? |
| 10 | Spring Events | 3 dias | Como desacoplo ações dentro da aplicação? |
| 11 | Spring AOP | 4 dias | Como aplico regras transversais (log, auditoria)? |

### Como estudar cada tópico

1. Leia o conceito e **rode o exemplo** no projeto base.
2. **Quebre de propósito** (dependa de um bean que não existe, repita um nome de bean) e leia a mensagem de erro: a pilha de erros do Spring ensina muito.
3. Ligue o log `logging.level.org.springframework=DEBUG` (ou `debug=true`) para **ver** o Spring trabalhando.
4. Faça os exercícios e aplique ao projeto da fase.

O que você já sabe se reaproveita: interfaces e polimorfismo (Fase 1) são a base da injeção de dependência; os beans são *singletons* acessados por muitas threads (Fase 2); e a API REST da Fase 3 passa a ser construída com o framework certo.

## 1. Spring Core: IoC e injeção de dependência

Este é o conceito que dá nome e sentido ao Spring. Entenda-o bem e o resto do framework vira consequência.

### O problema: quem cria os objetos?

Sem framework, uma classe cria as próprias dependências:

```java
class PedidoService {
    private final PagamentoGateway gateway = new PagSeguroGateway();   // acoplada!
    private final EmailSender email = new SmtpEmailSender("smtp.x.com", 587);
}
```

Isso prende `PedidoService` a implementações concretas: não dá para testar com um gateway falso, trocar de provedor nem reaproveitar a classe.

### A solução: inversão de controle (IoC) e injeção de dependência (DI)

**Inversão de Controle (IoC)** significa que a classe **deixa de controlar** a criação das suas dependências: outra pessoa (o *contêiner*) cria e entrega. **Injeção de Dependência (DI)** é a técnica: as dependências chegam de fora, pelo construtor.

```java
@Service
class PedidoService {
    private final PagamentoGateway gateway;     // depende da INTERFACE
    private final EmailSender email;

    PedidoService(PagamentoGateway gateway, EmailSender email) {   // o Spring injeta
        this.gateway = gateway;
        this.email = email;
    }
}
```

O Spring percebe que `PedidoService` precisa de um `PagamentoGateway` e de um `EmailSender`, procura beans desses tipos, cria na ordem certa e os passa ao construtor. Isso é polimorfismo da Fase 1 trabalhando para você.

### O contêiner: ApplicationContext

O **`ApplicationContext`** é o contêiner IoC: ele **conhece as definições** dos beans, **cria**, **conecta** e **gerencia o ciclo de vida** deles. Um **bean** é simplesmente um objeto criado e gerenciado pelo contêiner. Objetos criados com `new` por você **não são beans**, e portanto não recebem injeção.

```java
var ctx = SpringApplication.run(GestaoApplication.class, args);
PedidoService s = ctx.getBean(PedidoService.class);     // só para estudo; em código real, injete
System.out.println(ctx.getBeanDefinitionCount());
Arrays.stream(ctx.getBeanDefinitionNames()).sorted().forEach(System.out::println);
```

Listar os nomes de beans é um ótimo exercício: você verá centenas de beans que o Boot criou sozinho.

### Como dizer ao Spring quais beans existem

**1) Estereótipos (component scan):** anote a classe e o Spring a encontra.

| Anotação | Papel | Observação |
| --- | --- | --- |
| `@Component` | Componente genérico | Base de todos os outros |
| `@Service` | Regra de negócio | Só semântica, sem comportamento extra |
| `@Repository` | Acesso a dados | Traduz exceções de persistência |
| `@Controller` / `@RestController` | Camada web | Trata requisições HTTP |
| `@Configuration` | Classe de configuração | Contém métodos `@Bean` |

**2) Métodos `@Bean`:** para classes que você **não escreveu** (bibliotecas) ou que precisam de montagem especial.

```java
@Configuration
class AppConfig {

    @Bean
    Clock clock() { return Clock.systemUTC(); }            // injeção de Clock (Fase 1)

    @Bean
    RestClient restClient(RestClient.Builder builder) {
        return builder.baseUrl("https://api.parceiro.com").build();
    }
}
```

O nome do bean `@Bean` é o nome do método (`clock`, `restClient`).

### Três formas de injetar

```java
// 1) CONSTRUTOR  (recomendada)
@Service
class A {
    private final B b;
    A(B b) { this.b = b; }          // com um único construtor, @Autowired é opcional
}

// 2) SETTER  (dependências opcionais)
@Service
class A {
    private B b;
    @Autowired void setB(B b) { this.b = b; }
}

// 3) CAMPO  (evite)
@Service
class A {
    @Autowired private B b;
}
```

|  | Construtor | Setter | Campo |
| --- | --- | --- | --- |
| Campo `final` (imutável) | **Sim** | Não | Não |
| Dependência obrigatória visível | **Sim** | Não | Não |
| Testar sem Spring (`new A(mockB)`) | **Fácil** | Médio | Difícil (reflexão) |
| Detecta ciclo na inicialização | **Sim** | Não | Não |

**Use injeção por construtor.** Ela garante que o objeto nunca exista num estado incompleto e deixa a classe testável com `new`. Se o construtor ficar com mais de 4 ou 5 parâmetros, a classe provavelmente tem responsabilidades demais.

### Quando há mais de uma implementação

Se existem dois beans do mesmo tipo, o Spring não sabe qual injetar e falha com `NoUniqueBeanDefinitionException`. Resoluções:

```java
interface Notificador { void enviar(String msg); }

@Service @Primary                         // padrão quando não há qualificação
class EmailNotificador implements Notificador { ... }

@Service("sms")
class SmsNotificador implements Notificador { ... }

@Service
class AlertaService {
    private final Notificador padrao;
    private final Notificador sms;
    private final List<Notificador> todos;               // injeta TODAS as implementações
    private final Map<String, Notificador> porNome;      // chave = nome do bean

    AlertaService(Notificador padrao,                    // → @Primary (email)
                  @Qualifier("sms") Notificador sms,     // → escolhe pelo nome
                  List<Notificador> todos,
                  Map<String, Notificador> porNome) { ... }
}
```

| Mecanismo | Uso |
| --- | --- |
| `@Primary` | Define a implementação padrão |
| `@Qualifier("nome")` | Escolhe uma específica no ponto de injeção |
| `List<T>` / `Map<String, T>` | Recebe **todas**; base do padrão *Strategy* |
| `ObjectProvider<T>` | Obtém sob demanda, opcional ou preguicoso |
| `Optional<T>` / `@Nullable` | Dependência que pode não existir |

Injetar `Map<String, Notificador>` e escolher pela chave substitui cadeias de `if/else`: você adiciona uma classe nova e ela passa a existir **sem alterar o código existente**.

### Dependências circulares

Se `A` depende de `B` e `B` depende de `A`, não há ordem possível de criação: o Spring lança `BeanCurrentlyInCreationException` (desde o Boot 2.6, ciclos são **proibidos por padrão**). A solução correta é **redesenhar**: extrair a lógica comum para um terceiro bean, ou usar eventos (tópico 10). Remendos como `@Lazy` mascaram um problema de projeto.

### Escaneamento de componentes

`@SpringBootApplication` inclui `@ComponentScan` sobre o pacote da classe principal e seus subpacotes. Para classes em outro pacote, use `@ComponentScan("outro.pacote")` ou `@Import`. Um erro comum é criar uma classe fora da árvore e estranhar `NoSuchBeanDefinitionException`.

### Singletons e threads (Fase 2)

Por padrão cada bean é um **singleton**: uma única instância compartilhada por **todas as requisições, em threads diferentes**. Logo, **não guarde estado mutável de requisição em campos** de `@Service` e `@Controller`: é uma *race condition* garantida. Campos `final` com dependências são seguros; contadores e caches precisam de `AtomicLong`, `ConcurrentHashMap` e afins.

### Mais exemplos na prática

#### Três formas de injetar (e por que só uma é recomendada)

```java
@Service
class PorConstrutor {                       // RECOMENDADO
    private final PedidoRepository repo;    // final: garantido no construtor
    PorConstrutor(PedidoRepository repo) { this.repo = repo; }
}

@Service
class PorCampo {
    @Autowired private PedidoRepository repo;   // sem final, difícil de testar sem reflexão
}

@Service
class PorSetter {
    private PedidoRepository repo;
    @Autowired void setRepo(PedidoRepository repo) { this.repo = repo; }  // útil para dependência opcional
}
```

Com **um único** construtor, o `@Autowired` é dispensável desde o Spring 4.3. O teste unitário fica trivial:

```java
var service = new PorConstrutor(new PedidoRepositoryFake());   // sem contexto Spring, sem mock mágico
```

#### Uma interface, várias implementações

```java
interface CalculadoraFrete { String nome(); BigDecimal calcular(Pedido p); }

@Component class FreteSedex   implements CalculadoraFrete { public String nome() { return "SEDEX"; } /* … */ }
@Component class FretePac     implements CalculadoraFrete { public String nome() { return "PAC"; }   /* … */ }
@Component class FreteRetirada implements CalculadoraFrete { public String nome() { return "RETIRADA"; } /* … */ }
```

O Spring injeta **todas** em uma `List` ou em um `Map` indexado pelo nome do bean:

```java
@Service
class FreteService {

    private final Map<String, CalculadoraFrete> porNome;

    FreteService(List<CalculadoraFrete> calculadoras) {
        this.porNome = calculadoras.stream()
            .collect(Collectors.toMap(CalculadoraFrete::nome, Function.identity()));
    }

    BigDecimal calcular(String modalidade, Pedido pedido) {
        CalculadoraFrete c = porNome.get(modalidade);
        if (c == null) throw new IllegalArgumentException("Modalidade desconhecida: " + modalidade);
        return c.calcular(pedido);
    }
}
```

Esse é o padrão **Strategy** com o contêiner fazendo o registro: para suportar uma nova modalidade, basta criar a classe. Nenhum `if` precisa ser alterado.

#### Desempate: `@Primary`, `@Qualifier` e qualificador próprio

```java
@Component @Primary          class SmtpEmailSender  implements EmailSender {}   // escolhido por padrão
@Component("sendgrid")       class SendGridSender   implements EmailSender {}
```

```java
@Service
class NotificacaoService {
    NotificacaoService(EmailSender padrao,                       // SmtpEmailSender (@Primary)
                       @Qualifier("sendgrid") EmailSender marketing) { }
}
```

Para fugir de `String` mágica, crie uma anotação qualificadora:

```java
@Qualifier
@Retention(RetentionPolicy.RUNTIME)
@Target({ElementType.TYPE, ElementType.PARAMETER, ElementType.METHOD})
public @interface Transacional2 {}
```

```java
@Component @Transacional2 class GatewayDeProducao implements PagamentoGateway {}

@Service
class Checkout {
    Checkout(@Transacional2 PagamentoGateway gateway) { }    // erro de compilação se o nome mudar
}
```

#### Dependência opcional e `ObjectProvider`

```java
@Service
class RelatorioService {

    private final ObjectProvider<AuditoriaClient> auditoria;   // pode não existir no contexto

    RelatorioService(ObjectProvider<AuditoriaClient> auditoria) { this.auditoria = auditoria; }

    void gerar() {
        // …
        auditoria.ifAvailable(a -> a.registrar("relatorio.gerado"));
    }
}
```

```java
@Service
class Alternativa {
    Alternativa(Optional<AuditoriaClient> auditoria,        // Optional também funciona
                @Autowired(required = false) MetricasClient metricas) { }
}
```

#### Registrando beans de classes de terceiros

Classes que você não pode anotar (de uma biblioteca) viram beans com `@Bean`:

```java
@Configuration
class IntegracaoConfig {

    @Bean
    RestClient correiosClient(RestClient.Builder builder,
                              @Value("${app.correios.url}") String url) {
        return builder.baseUrl(url).build();
    }

    @Bean(destroyMethod = "shutdown")
    ExecutorService relatorioExecutor() {
        return Executors.newFixedThreadPool(4);
    }
}
```

Dentro de uma classe `@Configuration`, chamar `correiosClient()` de outro método `@Bean` **não** cria um segundo objeto: o Spring intercepta a chamada e devolve o singleton (modo *full* do `@Configuration`).

#### Injetando valores, não só objetos

```java
@Service
class ImportacaoService {

    private final int loteMaximo;
    private final List<String> extensoes;
    private final Duration timeout;

    ImportacaoService(@Value("${app.importacao.lote:500}") int loteMaximo,
                      @Value("${app.importacao.extensoes:csv,txt}") List<String> extensoes,
                      @Value("${app.importacao.timeout:PT30S}") Duration timeout) {
        this.loteMaximo = loteMaximo;
        this.extensoes = extensoes;
        this.timeout = timeout;
    }
}
```

#### Quebrando uma dependência circular

```java
// PROBLEMA: A precisa de B e B precisa de A → a aplicação nem sobe
@Service class PedidoService { PedidoService(NotaFiscalService n) {} }
@Service class NotaFiscalService { NotaFiscalService(PedidoService p) {} }
```

A solução é **redesenhar**, não contornar. Extraia o que os dois compartilham:

```java
@Service class CalculoImpostos { BigDecimal calcular(Pedido p) { /* … */ } }

@Service class PedidoService    { PedidoService(CalculoImpostos c) {} }
@Service class NotaFiscalService { NotaFiscalService(CalculoImpostos c) {} }
```

Ou inverta a dependência com um evento (tópico 10): `PedidoService` publica `PedidoConfirmado` e `NotaFiscalService` escuta.

---

### Erros comuns

- Criar objetos gerenciados com `new` e esperar que recebam injeção.
- Usar injeção por campo (`@Autowired` privado) por ser mais curta.
- Depender de classes concretas em vez de interfaces quando há mais de uma implementação possível.
- Guardar dados do usuário atual em campos de um *singleton*.
- Resolver ciclo de dependências com `@Lazy` sem rever o desenho.
- Colocar a classe principal num subpacote e deixar outros pacotes de fora do *scan*.

### Exercícios

1. Crie `interface Desconto { BigDecimal aplicar(BigDecimal valor); }` com 3 implementações (`@Component`) e um serviço que recebe `Map<String, Desconto>` e escolhe pelo nome do tipo de cliente.
2. Provoque `NoUniqueBeanDefinitionException` e resolva de três formas (`@Primary`, `@Qualifier`, `List`).
3. Crie um ciclo A→B→A, leia o erro e refatore usando um terceiro bean.
4. Liste todos os beans do contexto e encontre cinco que você nunca declarou; descubra de qual biblioteca vieram.
5. Escreva um teste unitário do `PedidoService` **sem Spring**, passando mocks no construtor.

## 2. Spring Beans: escopos e ciclo de vida

Saber **quando** um bean nasce, quantas instâncias existem e **quando morre** evita bugs sutis de estado compartilhado, vazamento de recursos e inicialização fora de ordem.

### Escopos (scopes)

| Escopo | Instâncias | Quando usar |
| --- | --- | --- |
| `singleton` (padrão) | 1 por contexto | Serviços, repositórios, controllers: tudo que não guarda estado de requisição |
| `prototype` | 1 nova a cada injeção/busca | Objetos com estado próprio e vida curta (raro) |
| `request` | 1 por requisição HTTP | Dados da requisição atual (aplicações web) |
| `session` | 1 por sessão HTTP | Estado de sessão (pouco usado em APIs *stateless*) |
| `application` | 1 por `ServletContext` | Raro |

```java
@Component
@Scope("prototype")
class GeradorProtocolo { ... }

@Component
@RequestScope                       // atalho para request + proxy
class ContextoRequisicao {
    private String correlationId;   // seguro: cada requisição tem a sua instância
}
```

**Armadilha clássica:** injetar um bean `prototype` (ou `request`) num `singleton`. A injeção acontece **uma única vez**, na criação do singleton, então você fica com a mesma instância para sempre. Soluções:

```java
@Service
class Servico {
    private final ObjectProvider<GeradorProtocolo> provider;
    Servico(ObjectProvider<GeradorProtocolo> provider) { this.provider = provider; }

    String novo() {
        return provider.getObject().gerar();     // uma instância NOVA a cada chamada
    }
}
```

Beans `request`/`session` usam um **proxy** (`@RequestScope` já o configura) que delega, a cada chamada, para a instância da requisição corrente.

### Ciclo de vida de um bean

A sequência, da criação à destruição:

1. **Definição** do bean é registrada (scan, `@Bean`, auto-configuração).
2. **Instanciação**: o construtor é chamado.
3. **Injeção** das dependências (as de construtor já chegam no passo 2).
4. Callbacks `*Aware` (`BeanNameAware`, `ApplicationContextAware`, se implementados).
5. `BeanPostProcessor.postProcessBeforeInitialization`.
6. **Inicialização**: `@PostConstruct`, depois `afterPropertiesSet()` (`InitializingBean`), depois o `initMethod` do `@Bean`.
7. `BeanPostProcessor.postProcessAfterInitialization` (é aqui que os **proxies de AOP** são criados).
8. **Bean pronto para uso.**
9. No encerramento: `@PreDestroy`, depois `destroy()` (`DisposableBean`), depois o `destroyMethod`.

```java
@Component
class CacheDeCategorias {
    private final CategoriaRepository repo;
    private Map<Long, Categoria> cache;

    CacheDeCategorias(CategoriaRepository repo) { this.repo = repo; }

    @PostConstruct
    void carregar() {                       // dependências já injetadas; aqui é seguro usar
        cache = repo.todas().stream().collect(toMap(Categoria::id, c -> c));
    }

    @PreDestroy
    void limpar() { cache.clear(); }        // libere recursos: conexões, threads, arquivos
}
```

`@PostConstruct` e `@PreDestroy` hoje vêm do pacote `jakarta.annotation` (no Spring Boot 2 era `javax`). Para *beans* de bibliotecas, use `@Bean(initMethod = "start", destroyMethod = "close")`. Beans `prototype` **não têm destruição gerenciada**: o Spring os cria e os esquece.

### Quando usar cada gancho

| Gancho | Uso |
| --- | --- |
| Construtor | Apenas atribuir dependências; sem lógica pesada nem I/O |
| `@PostConstruct` | Pré-carregar cache, validar configuração, abrir recurso |
| `@PreDestroy` | Fechar recursos, concluir tarefas |
| `SmartLifecycle` | Iniciar/parar componentes com ordem controlada (ex.: consumidores de fila) |
| `ApplicationRunner` | Ações **depois** que o contexto está totalmente pronto |
| `BeanPostProcessor` | Intervir em **todos** os beans (infraestrutura do próprio Spring; raramente você) |

### Inicialização tardia (lazy)

Por padrão singletons são criados **na subida**, o que revela erros de configuração cedo (*fail fast*). `@Lazy` adia a criação até o primeiro uso, e `spring.main.lazy-initialization=true` faz isso para todos. Isso acelera a subida, mas esconde falhas até a primeira requisição: use com consciência.

### Criando beans condicionalmente

```java
@Configuration
class IntegracaoConfig {

    @Bean
    @ConditionalOnProperty(name = "app.integracao.ativa", havingValue = "true")
    GatewayExterno gatewayReal(...) { ... }

    @Bean
    @ConditionalOnMissingBean(GatewayExterno.class)    // fallback quando não há outro
    GatewayExterno gatewayFake() { return new GatewayFake(); }
}
```

Esse é o mesmo mecanismo que o Boot usa na auto-configuração (próximo tópico).

### Mais exemplos na prática

#### Ciclo de vida completo, observado

```java
@Component
class ConexaoLegado implements InitializingBean, DisposableBean {

    private final String url;

    ConexaoLegado(@Value("${app.legado.url}") String url) {
        this.url = url;
        System.out.println("1. construtor");
    }

    @PostConstruct
    void abrir() { System.out.println("2. @PostConstruct — abrindo " + url); }

    @Override public void afterPropertiesSet() { System.out.println("3. afterPropertiesSet"); }

    @PreDestroy
    void fechar() { System.out.println("4. @PreDestroy — liberando recursos"); }

    @Override public void destroy() { System.out.println("5. destroy"); }
}
```

Prefira **`@PostConstruct`/`@PreDestroy`** (padrão Jakarta, sem acoplar ao Spring) às interfaces `InitializingBean`/`DisposableBean`.

> Trabalho pesado na inicialização atrasa a subida da aplicação e quebra *health checks*. Para pré-aquecer caches, ouça `ApplicationReadyEvent` (tópico 10) em vez de usar `@PostConstruct`.

#### Prototype dentro de singleton: o erro e as três saídas

```java
@Component
@Scope(ConfigurableBeanFactory.SCOPE_PROTOTYPE)
class Rascunho { private final String id = UUID.randomUUID().toString(); String id() { return id; } }
```

```java
@Service
class Errado {
    private final Rascunho rascunho;                 // injetado UMA vez; sempre o mesmo objeto
    Errado(Rascunho rascunho) { this.rascunho = rascunho; }
}
```

```java
@Service
class ComProvider {
    private final ObjectProvider<Rascunho> provider;
    ComProvider(ObjectProvider<Rascunho> provider) { this.provider = provider; }
    String novo() { return provider.getObject().id(); }      // novo a cada chamada
}
```

```java
@Component
@Scope(value = ConfigurableBeanFactory.SCOPE_PROTOTYPE, proxyMode = ScopedProxyMode.TARGET_CLASS)
class RascunhoProxy { }        // injetável direto: o proxy resolve um novo objeto a cada uso
```

```java
@Configuration
class FabricaConfig {
    @Bean @Scope("prototype")
    Rascunho rascunho() { return new Rascunho(); }

    @Bean
    Supplier<Rascunho> fabricaDeRascunho(ObjectProvider<Rascunho> p) { return p::getObject; }
}
```

#### Escopos web

```java
@Component
@RequestScope                       // um objeto por requisição HTTP
class ContextoRequisicao {
    private String correlationId;
    // getters/setters
}

@Component
@SessionScope                       // um por sessão HTTP
class CarrinhoSessao { private final List<Item> itens = new ArrayList<>(); }
```

`@RequestScope` e `@SessionScope` já aplicam proxy, então podem ser injetados dentro de singletons. Em uma API **stateless** (Fase 6), evite `@SessionScope`.

#### `@Conditional`: beans que só existem em certas condições

```java
@Configuration
class ArmazenamentoConfig {

    @Bean
    @ConditionalOnMissingBean(Armazenamento.class)      // só se ninguém definiu outro
    Armazenamento armazenamentoLocal() { return new ArmazenamentoLocal(); }

    @Bean
    @ConditionalOnProperty(name = "app.storage", havingValue = "s3")
    Armazenamento armazenamentoS3(@Value("${app.s3.bucket}") String bucket) {
        return new ArmazenamentoS3(bucket);
    }

    @Bean
    @ConditionalOnClass(name = "io.micrometer.core.instrument.MeterRegistry")
    ColetorDeMetricas coletor() { return new ColetorMicrometer(); }
}
```

Condição própria, quando as prontas não bastam:

```java
class EmLinuxCondition implements Condition {
    @Override public boolean matches(ConditionContext ctx, AnnotatedTypeMetadata meta) {
        return System.getProperty("os.name", "").toLowerCase().contains("linux");
    }
}

@Bean @Conditional(EmLinuxCondition.class)
MonitorSistema monitorLinux() { return new MonitorLinux(); }
```

#### `BeanPostProcessor`: enxergando o contêiner trabalhar

```java
@Component
class LogDeCriacao implements BeanPostProcessor {

    @Override
    public Object postProcessAfterInitialization(Object bean, String nome) {
        if (bean.getClass().getPackageName().startsWith("br.com.exemplo")) {
            System.out.printf("bean pronto: %-28s → %s%n", nome, bean.getClass().getSimpleName());
        }
        return bean;     // aqui é onde proxies (@Transactional, @Cacheable…) são colocados no lugar
    }
}
```

#### Ordem de inicialização e `@DependsOn`

```java
@Component("migrador")
class MigradorDeEsquema { @PostConstruct void rodar() { /* aplica migrations */ } }

@Component
@DependsOn("migrador")                      // só nasce depois do migrador
class CacheDeParametros { @PostConstruct void carregar() { /* lê tabela já migrada */ } }
```

#### Inspecionando os beans em tempo de execução

```java
@Component
class Inventario implements CommandLineRunner {

    private final ApplicationContext ctx;
    Inventario(ApplicationContext ctx) { this.ctx = ctx; }

    @Override public void run(String... args) {
        System.out.println("total de beans: " + ctx.getBeanDefinitionCount());
        Arrays.stream(ctx.getBeanNamesForType(CalculadoraFrete.class)).forEach(System.out::println);
        System.out.println("escopo singleton? " + ctx.isSingleton("freteService"));
    }
}
```

---

### Erros comuns

- Fazer I/O ou usar dependências no **construtor** de beans com inicialização complexa (use `@PostConstruct` ou `ApplicationRunner`).
- Esperar que `@PreDestroy` rode em beans `prototype`.
- Guardar estado mutável em singleton (ver Fase 2).
- Injetar `prototype` em `singleton` e achar que cada uso terá uma instância nova.
- Chamar um método anotado de dentro da mesma classe e perder o proxy (veja AOP).

### Exercícios

1. Crie um bean que imprime uma linha em cada etapa do ciclo (construtor, `@PostConstruct`, `@PreDestroy`) e observe a ordem ao subir e ao parar a aplicação.
2. Reproduza o *prototype em singleton*, mostre o bug (o mesmo `hashCode`) e corrija com `ObjectProvider`.
3. Crie um `BeanPostProcessor` que registre o nome de todos os beans anotados com uma anotação sua `@Monitorado`.
4. Implemente um `@RequestScope` que guarda um `correlationId` e uma resposta que o devolve em um header.

## 3. Spring Boot: auto-configuração e starters

O Boot não é mágica: é **um conjunto de classes de configuração condicionais** que o Spring avalia na subida. Entender isso transforma "o Spring fez algo sozinho" em algo previsível e depurável.

### `@SpringBootApplication` decomposta

```java
@SpringBootApplication
// equivale a:
// @SpringBootConfiguration   → esta classe é uma @Configuration
// @EnableAutoConfiguration   → liga a auto-configuração
// @ComponentScan             → varre este pacote e os filhos
```

### Starters: dependências em pacote

Um **starter** é um "módulo guarda-chuva" que traz, de uma vez, as bibliotecas necessárias para uma capacidade, com versões compatíveis entre si (o Boot gerencia as versões via BOM).

| Starter (nome clássico) | O que traz |
| --- | --- |
| `spring-boot-starter-web` | Spring MVC, Jackson, Tomcat embutido |
| `spring-boot-starter-validation` | Hibernate Validator (Bean Validation) |
| `spring-boot-starter-actuator` | Endpoints de saúde e métricas |
| `spring-boot-starter-data-jpa` | JPA/Hibernate + Spring Data (Fase 5) |
| `spring-boot-starter-security` | Spring Security (Fase 6) |
| `spring-boot-starter-test` | JUnit, Mockito, AssertJ, MockMvc (Fase 7) |

**Atenção à versão:** o Spring Boot 4 **modularizou** o projeto, e alguns starters ganharam nomes novos (por exemplo, o da camada web passou a ter nome específico para MVC, e há starters de teste por módulo). Os nomes acima valem para o Boot 3.x; no 4.x **confira os nomes exatos no Initializr**, que gera o `pom.xml` correto para você.

No Maven, o projeto herda do *parent* que gerencia as versões, e por isso você não escreve a versão das dependências do Spring:

```xml
<parent>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-parent</artifactId>
  <version><!-- versão do Boot --></version>
</parent>

<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-web</artifactId>   <!-- sem <version> -->
</dependency>
```

### Como a auto-configuração funciona

1. O Boot lê, de cada JAR no classpath, um arquivo de registro: `META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports`, que lista classes de auto-configuração.
2. Cada classe tem **condições** que decidem se ela vale ou não.
3. As que passam registram seus beans.

```java
@AutoConfiguration
@ConditionalOnClass(DataSource.class)                   // só se a classe existe no classpath
@ConditionalOnMissingBean(DataSource.class)             // só se VOCÊ não definiu um
class ExemploAutoConfiguration {

    @Bean
    DataSource dataSource(ExemploProperties props) { ... }
}
```

| Condição | Significado |
| --- | --- |
| `@ConditionalOnClass` / `OnMissingClass` | Biblioteca presente (ou ausente) no classpath |
| `@ConditionalOnBean` / `OnMissingBean` | Existe (ou não) um bean do tipo |
| `@ConditionalOnProperty` | Uma propriedade tem um valor |
| `@ConditionalOnWebApplication` | É uma aplicação web |
| `@ConditionalOnResource` | Um arquivo existe |

A regra de ouro: **o que você declara tem prioridade**. As auto-configurações usam `@ConditionalOnMissingBean`, então basta definir seu próprio bean para substituir o padrão.

### Descobrindo o que foi configurado

```properties
# application.properties
debug=true
```

ou `java -jar app.jar --debug`. O log imprime o **Conditions Evaluation Report**, com *Positive matches* (aplicadas), *Negative matches* (ignoradas e por quê) e *Unconditional classes*. Com o Actuator, o endpoint `/actuator/conditions` mostra o mesmo.

Se uma auto-configuração atrapalha, você pode excluí-la:

```java
@SpringBootApplication(exclude = DataSourceAutoConfiguration.class)
```

ou por propriedade: `spring.autoconfigure.exclude=...`.

### Servidor embutido e execução

O Boot embute o servidor (Tomcat por padrão; Jetty e Undertow são alternativas conforme a versão). Não há "deploy num servidor de aplicação": a aplicação **é o servidor**.

```bash
./mvnw spring-boot:run                  # desenvolvimento
./mvnw clean package                    # gera o fat jar em target/
java -jar target/gestao-0.0.1.jar       # roda em qualquer máquina com Java
```

O *fat jar* (ou *executable jar*) contém suas classes **e** todas as dependências.

Propriedades úteis:

```yaml
server:
  port: 8080
  shutdown: graceful          # termina as requisições em andamento antes de parar
spring:
  lifecycle:
    timeout-per-shutdown-phase: 30s
  threads:
    virtual:
      enabled: true           # threads virtuais (Java 21+; Fase 2)
```

### Executando código na inicialização

```java
@Component
@Order(1)
class SementeDeDados implements ApplicationRunner {

    private final DepartamentoService service;
    SementeDeDados(DepartamentoService service) { this.service = service; }

    @Override
    public void run(ApplicationArguments args) {
        if (service.listar().isEmpty()) service.criar("Financeiro");
    }
}
```

`CommandLineRunner` é igual, mas recebe `String... args`. Rodam **depois** que o contexto está pronto.

### DevTools e produtividade

O `spring-boot-devtools` reinicia a aplicação automaticamente quando o código muda (reinício rápido com dois *class loaders*) e é desativado quando a aplicação roda como JAR empacotado. Mantenha-o como dependência `runtime`/`optional`.

### Mais exemplos na prática

#### Abrindo `@SpringBootApplication`

```java
@SpringBootApplication
public class LojaApplication {
    public static void main(String[] args) { SpringApplication.run(LojaApplication.class, args); }
}
```

```java
// equivalente, explícito
@Configuration
@EnableAutoConfiguration
@ComponentScan(basePackages = "br.com.loja")
public class LojaApplication { /* … */ }
```

```java
// variações úteis
@SpringBootApplication(exclude = { DataSourceAutoConfiguration.class })   // desliga uma auto-config
@SpringBootApplication(scanBasePackages = { "br.com.loja", "br.com.comum" })
```

#### Personalizando a subida

```java
public static void main(String[] args) {
    SpringApplication app = new SpringApplication(LojaApplication.class);
    app.setBannerMode(Banner.Mode.OFF);
    app.setDefaultProperties(Map.of("server.port", "8081"));
    app.setAdditionalProfiles("local");
    app.addListeners((ApplicationReadyEvent e) ->
        System.out.println("subiu em " + e.getTimeTaken().toMillis() + " ms"));
    app.run(args);
}
```

```java
// forma fluente
new SpringApplicationBuilder(LojaApplication.class)
    .web(WebApplicationType.SERVLET)
    .profiles("dev")
    .run(args);
```

#### Escrevendo uma auto-configuração própria

É assim que um *starter* interno de empresa funciona. A biblioteca traz a configuração; a aplicação só adiciona a dependência.

```java
@AutoConfiguration
@ConditionalOnClass(NotificadorClient.class)
@EnableConfigurationProperties(NotificadorProperties.class)
public class NotificadorAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean                       // a aplicação pode sobrescrever
    @ConditionalOnProperty(prefix = "notificador", name = "enabled", matchIfMissing = true)
    NotificadorClient notificadorClient(NotificadorProperties props) {
        return new NotificadorClient(props.url(), props.timeout());
    }
}
```

```java
@ConfigurationProperties(prefix = "notificador")
public record NotificadorProperties(String url, @DefaultValue("PT5S") Duration timeout) {}
```

O registro vai em um arquivo de recursos (Boot 3 e 4):

```text
src/main/resources/META-INF/spring/org.springframework.boot.autoconfigure.AutoConfiguration.imports
```

```text
br.com.comum.notificador.NotificadorAutoConfiguration
```

#### Descobrindo por que um bean existe (ou não)

```bash
./mvnw spring-boot:run -Dspring-boot.run.arguments=--debug
# ou
java -jar app.jar --debug
```

```text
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

Ler esse relatório é a forma mais rápida de responder "por que o Spring criou isso?" ou "por que o meu bean não apareceu?".

#### Substituindo um bean padrão do Boot

```java
@Configuration
class JacksonConfig {

    @Bean                                   // substitui o ObjectMapper padrão
    ObjectMapper objectMapper() {
        return JsonMapper.builder()
            .addModule(new JavaTimeModule())
            .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
            .serializationInclusion(JsonInclude.Include.NON_NULL)
            .build();
    }
}
```

Alternativa menos invasiva, que **ajusta** o padrão em vez de trocá-lo:

```java
@Bean
Jackson2ObjectMapperBuilderCustomizer jsonCustomizer() {
    return builder -> builder.simpleDateFormat("yyyy-MM-dd'T'HH:mm:ssXXX")
                             .serializationInclusion(JsonInclude.Include.NON_NULL);
}
```

> No Spring Boot 4, o Jackson 3 muda os pacotes (`tools.jackson.*`) e alguns nomes de classes de configuração. Confira a documentação da sua versão antes de copiar.

#### Código que roda na subida

```java
@Component
@Order(1)
class CargaInicial implements CommandLineRunner {
    @Override public void run(String... args) { /* argumentos crus */ }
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

#### Empacotando e executando

```bash
./mvnw clean package                 # gera target/loja-0.0.1-SNAPSHOT.jar (fat jar)
java -jar target/loja-0.0.1-SNAPSHOT.jar --spring.profiles.active=prod
java -Xmx512m -jar app.jar           # opções da JVM vêm ANTES do -jar
unzip -l target/loja-0.0.1-SNAPSHOT.jar | head     # BOOT-INF/classes, BOOT-INF/lib, org/springframework/boot/loader
```

```dockerfile
# imagem enxuta, em camadas, rodando sem root
FROM eclipse-temurin:25-jre-alpine AS runtime
RUN addgroup -S app && adduser -S app -G app
WORKDIR /app
COPY target/*.jar app.jar
USER app
EXPOSE 8080
ENTRYPOINT ["java","-jar","/app/app.jar"]
```

```yaml
server:
  shutdown: graceful            # termina as requisições em andamento antes de fechar
spring:
  lifecycle:
    timeout-per-shutdown-phase: 20s
```

---

### Erros comuns

- Misturar versões manualmente e quebrar o gerenciamento do BOM (deixe o Boot decidir, a não ser que haja motivo forte).
- Colocar a classe principal fora do pacote raiz.
- Declarar um bean com o mesmo tipo da auto-configuração e não entender por que o padrão sumiu (é a regra `OnMissingBean` funcionando).
- Não ler o relatório `--debug` ao investigar um "bean não encontrado".
- Esquecer `server.shutdown=graceful` em produção e derrubar requisições no meio de um deploy.

### Exercícios

1. Rode com `--debug` e encontre a auto-configuração do Jackson e a do servidor web nos *positive matches*.
2. Adicione e remova o starter de validação e veja o que muda nos *matches*.
3. Substitua o `Clock` ou o `ObjectMapper` padrão por um bean seu e comprove, com `/actuator/beans`, que o padrão saiu.
4. Crie uma auto-configuração simples sua (`@AutoConfiguration` + `AutoConfiguration.imports`) condicionada a uma propriedade `app.recurso.ativo`.
5. Gere o *fat jar*, rode com `java -jar` e mude a porta por argumento: `--server.port=9090`.

## 4. Spring MVC: controllers e requisições HTTP

O Spring MVC é a camada web do Spring (baseada em Servlets). Você já escreveu uma API na Fase 3; agora vai entender **o caminho completo** de uma requisição e usar os pontos de extensão certos.

### O caminho de uma requisição

1. O cliente envia `POST /api/funcionarios` ao Tomcat.
2. A requisição passa pelos **Filters** (Servlet): segurança, CORS, log, compressão.
3. Chega ao **`DispatcherServlet`**, o *front controller* único do Spring MVC.
4. O `HandlerMapping` descobre **qual método** atende (método HTTP + caminho + `consumes`/`produces`).
5. Os **Interceptors** (`preHandle`) rodam.
6. O `HandlerAdapter` prepara os argumentos via *argument resolvers*: lê `@PathVariable`, `@RequestParam`, `@RequestHeader` e converte o corpo JSON com `HttpMessageConverter` (`@RequestBody`), validando se houver `@Valid`.
7. **Seu método** executa.
8. O retorno é convertido (objeto → JSON) e escrito na resposta; interceptors (`postHandle`/`afterCompletion`) rodam.
9. Se uma exceção escapa, o **`@RestControllerAdvice`** a transforma em resposta de erro.

Saber essa ordem explica a maioria dos mistérios: "por que meu filtro não vê o corpo", "por que 404 antes de chegar ao controller", "por que a exceção de validação não foi capturada".

### Controller em detalhe

```java
@RestController                     // @Controller + @ResponseBody
@RequestMapping("/api/funcionarios")
class FuncionarioController {

    private final FuncionarioService service;
    FuncionarioController(FuncionarioService service) { this.service = service; }

    @GetMapping
    List<FuncionarioResponse> listar(
            @RequestParam(required = false) String nome,
            @RequestParam(defaultValue = "0") int pagina) {
        return service.listar(nome, pagina);
    }

    @GetMapping("/{id}")
    FuncionarioResponse buscar(@PathVariable Long id) {
        return service.buscar(id);
    }

    @PostMapping
    ResponseEntity<FuncionarioResponse> criar(@Valid @RequestBody CriarFuncionario dto,
                                              UriComponentsBuilder uri) {
        var criado = service.criar(dto);
        return ResponseEntity
                .created(uri.path("/api/funcionarios/{id}").build(criado.id()))
                .body(criado);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remover(@PathVariable Long id) { service.remover(id); }
}
```

| Anotação | Lê de onde |
| --- | --- |
| `@PathVariable` | Trecho da URL (`/funcionarios/{id}`) |
| `@RequestParam` | Query string (`?nome=ana`) ou formulário |
| `@RequestHeader` | Cabeçalho HTTP |
| `@CookieValue` | Cookie |
| `@RequestBody` | Corpo da requisição (JSON → objeto) |
| `@ModelAttribute` | Campos de formulário ligados a um objeto |
| `@RequestPart` / `MultipartFile` | Upload de arquivo |

A diferença entre os tipos de retorno: devolver o objeto direto usa 200 (ou o status da `@ResponseStatus`); `ResponseEntity<T>` dá controle total de **status, headers e corpo**.

### Conversão de mensagens e negociação de conteúdo

Os `HttpMessageConverter` transformam objetos em bytes e vice-versa conforme o `Content-Type` e o `Accept`. Com Jackson, JSON é o padrão. `produces`/`consumes` restringem o que um método aceita:

```java
@GetMapping(value = "/relatorio", produces = MediaType.APPLICATION_PDF_VALUE)
```

Se nenhum conversor atende, o cliente recebe **415** (tipo de entrada não suportado) ou **406** (nenhuma representação aceitável). **Versão:** o Spring Boot 4 usa o Jackson 3 (`tools.jackson...`) e o Boot 3 o Jackson 2 (`com.fasterxml.jackson...`); confira os imports das anotações.

### Filtros, interceptors e advice: quem faz o quê

| Mecanismo | Nível | Conhece o controller? | Usos típicos |
| --- | --- | --- | --- |
| **Filter** (`OncePerRequestFilter`) | Servlet, antes do DispatcherServlet | Não | Segurança, correlation id, log de acesso, CORS |
| **HandlerInterceptor** | Dentro do Spring MVC | Sim (método alvo) | Medir tempo, auditoria, regras por anotação |
| **@RestControllerAdvice** | Tratamento global | Sim | Mapear exceções em respostas HTTP |
| **AOP** | Qualquer bean | Sim | Regras transversais fora do mundo web |

```java
@Component
class CorrelationFilter extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res,
                                    FilterChain chain) throws ServletException, IOException {
        String id = Optional.ofNullable(req.getHeader("X-Correlation-Id"))
                            .orElse(UUID.randomUUID().toString());
        MDC.put("correlationId", id);                // aparece nos logs
        res.setHeader("X-Correlation-Id", id);
        try { chain.doFilter(req, res); }
        finally { MDC.clear(); }
    }
}

@Configuration
class WebConfig implements WebMvcConfigurer {

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new TempoInterceptor()).addPathPatterns("/api/**");
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("https://app.exemplo.com")
                .allowedMethods("GET", "POST", "PUT", "DELETE");
    }
}
```

**CORS** é uma restrição do navegador, não do servidor: ele só libera o front-end se a API responder com os cabeçalhos certos. Evite `allowedOrigins("*")` em APIs com credenciais.

### Tratamento global de erros (revisão aprofundada)

```java
@RestControllerAdvice
class ErrosHandler extends ResponseEntityExceptionHandler {

    @ExceptionHandler(RecursoNaoEncontrado.class)
    ProblemDetail naoEncontrado(RecursoNaoEncontrado e) {
        var p = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
        p.setTitle("Recurso não encontrado");
        return p;
    }
}
```

Estender `ResponseEntityExceptionHandler` cobre as exceções padrão do MVC (JSON malformado, parâmetro ausente, validação) no formato **RFC 9457 Problem Details**. Habilite com `spring.mvc.problemdetails.enabled=true` (confira a propriedade na sua versão).

### Recursos assíncronos e threads

Por padrão, cada requisição ocupa **uma thread** do Tomcat durante todo o processamento. Para operações lentas há três caminhos: devolver `Callable`/`DeferredResult`/`CompletableFuture` (libera a thread do container), ligar **threads virtuais** (`spring.threads.virtual.enabled=true`, recomendado para código bloqueante em Java 21+), ou usar o stack reativo WebFlux (não coberto na trilha).

### Upload e download

```java
@PostMapping("/{id}/foto")
ResponseEntity<Void> foto(@PathVariable Long id, @RequestParam MultipartFile arquivo) throws IOException {
    if (arquivo.isEmpty() || !arquivo.getContentType().startsWith("image/"))
        throw new IllegalArgumentException("Envie uma imagem");
    service.salvarFoto(id, arquivo.getBytes());
    return ResponseEntity.noContent().build();
}
```

Limite o tamanho: `spring.servlet.multipart.max-file-size=5MB`. **Nunca** confie no nome do arquivo enviado nem grave com ele sem sanitizar (risco de *path traversal*).

### Versionamento de API

As estratégias clássicas são por caminho (`/api/v1/...`), por header ou por *media type*. O Spring Framework 7 trouxe suporte de primeira classe ao versionamento (confira a documentação atual para a configuração exata); até dominar isso, `/v1` no caminho continua simples e claro.

### Mais exemplos na prática

#### Um CRUD inteiro, com os códigos HTTP certos

```java
@RestController
@RequestMapping("/api/produtos")
class ProdutoController {

    private final ProdutoService service;
    ProdutoController(ProdutoService service) { this.service = service; }

    @GetMapping
    Page<ProdutoResumo> listar(@RequestParam(required = false) String nome,
                               @PageableDefault(size = 20, sort = "nome") Pageable pageable) {
        return service.buscar(nome, pageable);
    }

    @GetMapping("/{id}")
    ProdutoDetalhe porId(@PathVariable Long id) {
        return service.porId(id);                       // 404 via exceção + @RestControllerAdvice
    }

    @PostMapping
    ResponseEntity<ProdutoDetalhe> criar(@Valid @RequestBody ProdutoRequest req,
                                         UriComponentsBuilder uri) {
        ProdutoDetalhe criado = service.criar(req);
        return ResponseEntity
            .created(uri.path("/api/produtos/{id}").buildAndExpand(criado.id()).toUri())   // 201 + Location
            .body(criado);
    }

    @PutMapping("/{id}")
    ProdutoDetalhe substituir(@PathVariable Long id, @Valid @RequestBody ProdutoRequest req) {
        return service.substituir(id, req);             // 200
    }

    @PatchMapping("/{id}/preco")
    ProdutoDetalhe reprecificar(@PathVariable Long id, @Valid @RequestBody PrecoRequest req) {
        return service.reprecificar(id, req.preco());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void excluir(@PathVariable Long id) { service.excluir(id); }   // 204
}
```

| Operação | Verbo | Sucesso | Observação |
| --- | --- | --- | --- |
| Listar | GET | 200 | Sempre paginado |
| Criar | POST | **201** | Com cabeçalho `Location` |
| Substituir | PUT | 200 (ou 204) | Envia o recurso inteiro |
| Atualizar em parte | PATCH | 200 | Envia só o que muda |
| Excluir | DELETE | **204** | Sem corpo |

#### Extraindo tudo o que vem na requisição

```java
@GetMapping("/{id}/itens/{itemId}")
ItemDto item(@PathVariable Long id,
             @PathVariable("itemId") Long item,
             @RequestParam(defaultValue = "false") boolean detalhado,
             @RequestParam(required = false) List<String> campos,
             @RequestHeader(value = "X-Correlation-Id", required = false) String correlationId,
             @CookieValue(value = "tema", defaultValue = "claro") String tema,
             HttpServletRequest raw) {
    // …
}
```

```java
@PostMapping(value = "/importar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
ResultadoImportacao importar(@RequestPart("arquivo") MultipartFile arquivo,
                             @RequestPart("opcoes") @Valid OpcoesImportacao opcoes) throws IOException {
    if (arquivo.isEmpty()) throw new IllegalArgumentException("arquivo vazio");
    return service.importar(arquivo.getInputStream(), opcoes);
}
```

```java
@GetMapping("/{id}/nota-fiscal")
ResponseEntity<Resource> baixar(@PathVariable Long id) {
    Resource pdf = service.notaFiscal(id);
    return ResponseEntity.ok()
        .contentType(MediaType.APPLICATION_PDF)
        .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"nota-" + id + ".pdf\"")
        .body(pdf);
}
```

#### Tratamento de erros centralizado com Problem Details (RFC 9457)

```java
@RestControllerAdvice
class ApiExceptionHandler {

    @ExceptionHandler(RecursoNaoEncontrado.class)
    ProblemDetail naoEncontrado(RecursoNaoEncontrado ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        pd.setTitle("Recurso não encontrado");
        pd.setType(URI.create("https://api.loja.com/erros/nao-encontrado"));
        pd.setProperty("recurso", ex.getRecurso());
        return pd;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalido(MethodArgumentNotValidException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Dados inválidos");
        pd.setTitle("Falha de validação");
        pd.setProperty("campos", ex.getFieldErrors().stream()
            .collect(Collectors.toMap(FieldError::getField, f ->
                Objects.requireNonNullElse(f.getDefaultMessage(), "inválido"), (a, b) -> a)));
        return pd;
    }

    @ExceptionHandler(Exception.class)
    ProblemDetail inesperado(Exception ex) {
        String id = UUID.randomUUID().toString();
        LoggerFactory.getLogger(getClass()).error("erro inesperado id={}", id, ex);
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.INTERNAL_SERVER_ERROR, "Erro interno. Informe o id ao suporte.");
        pd.setProperty("id", id);                      // o detalhe fica no log, não na resposta
        return pd;
    }
}
```

```json
{
  "type": "https://api.loja.com/erros/nao-encontrado",
  "title": "Recurso não encontrado",
  "status": 404,
  "detail": "Produto 42 não existe",
  "instance": "/api/produtos/42",
  "recurso": "produto"
}
```

#### Filtro × interceptor: quem vê o quê

```java
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class CorrelationIdFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String id = Optional.ofNullable(req.getHeader("X-Correlation-Id")).orElse(UUID.randomUUID().toString());
        MDC.put("correlationId", id);                   // aparece em todos os logs da requisição
        res.setHeader("X-Correlation-Id", id);
        try { chain.doFilter(req, res); } finally { MDC.clear(); }
    }
}
```

```java
@Component
class TempoDeExecucaoInterceptor implements HandlerInterceptor {

    @Override
    public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
        req.setAttribute("inicio", System.nanoTime());
        if (handler instanceof HandlerMethod hm) {       // o interceptor SABE qual método vai rodar
            MDC.put("handler", hm.getShortLogMessage());
        }
        return true;                                     // false interrompe a requisição
    }

    @Override
    public void afterCompletion(HttpServletRequest req, HttpServletResponse res, Object h, Exception ex) {
        long ms = (System.nanoTime() - (long) req.getAttribute("inicio")) / 1_000_000;
        LoggerFactory.getLogger(getClass()).info("{} {} → {} em {} ms",
            req.getMethod(), req.getRequestURI(), res.getStatus(), ms);
    }
}
```

```java
@Configuration
class WebConfig implements WebMvcConfigurer {
    private final TempoDeExecucaoInterceptor interceptor;
    WebConfig(TempoDeExecucaoInterceptor i) { this.interceptor = i; }

    @Override public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(interceptor).addPathPatterns("/api/**").excludePathPatterns("/api/health");
    }
}
```

#### Conversores: transformando a entrada antes do controller

```java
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

```java
@ControllerAdvice
class TrimAdvice {
    @InitBinder
    void init(WebDataBinder binder) {
        binder.registerCustomEditor(String.class, new StringTrimmerEditor(true));  // "" vira null
    }
}
```

---

### Erros comuns

- Colocar regra de negócio no controller (ele só traduz HTTP ↔ serviço).
- Devolver a **entidade/domínio** direto em vez de DTOs (vaza campos e acopla o contrato).
- Usar `@RequestParam` para identificar recurso (`/funcionarios?id=1`) em vez de `@PathVariable`.
- Esquecer o `@Valid` e achar que a validação "não funciona".
- Tentar ler o corpo da requisição em um filtro e quebrá-lo para o controller (o fluxo só pode ser lido uma vez).
- Retornar 200 com `{"erro": ...}` em vez de usar o status HTTP correto.

### Exercícios

1. Desenhe, de memória, o fluxo de uma requisição e depois confirme com logs (`logging.level.org.springframework.web=DEBUG`).
2. Implemente um `HandlerInterceptor` que mede o tempo de cada chamada e adiciona o header `X-Tempo-Ms`.
3. Crie um filtro que injeta o `correlationId` nos logs via MDC e verifique que ele aparece em todas as linhas da requisição.
4. Configure CORS para um front-end em `localhost:5173` e teste uma chamada `fetch` do navegador.
5. Adicione upload de foto com limite de 2 MB e retorne 413 ou 400 apropriados quando exceder.

## 5. Spring Web: construindo e consumindo APIs REST

A Fase 3 ensinou o **desenho** de uma API REST. Aqui você a implementa com as ferramentas do Spring — e também **consome** APIs de terceiros, algo que todo backend precisa fazer.

### Parte 1: construindo APIs

**Estrutura em camadas** (cada uma com uma responsabilidade):

| Camada | Faz | Não faz |
| --- | --- | --- |
| Controller | Traduz HTTP ↔ chamadas de serviço, valida a forma da entrada | Regra de negócio |
| Service | Regras de negócio, orquestração | Detalhes de HTTP |
| Repository | Acesso a dados | Regra de negócio |
| DTO / mapper | Contrato externo ↔ domínio | Lógica |

**Records como DTOs** (Fase 1) deixam o contrato imutável e enxuto:

```java
public record CriarFuncionario(
        @NotBlank String nome,
        @Email String email,
        @NotNull Long departamentoId,
        @NotNull @DecimalMin("0.01") BigDecimal salario) {}

public record FuncionarioResponse(Long id, String nome, String email, String departamento) {
    static FuncionarioResponse de(Funcionario f) {
        return new FuncionarioResponse(f.getId(), f.getNome(), f.getEmail(), f.getDepartamento().getNome());
    }
}
```

**Paginação, filtros e ordenação** devem ser desenhados desde o começo: `GET /funcionarios?pagina=0&tamanho=20&ordem=nome,asc&departamento=3`. Nunca devolva listas ilimitadas. Quando houver persistência (Fase 5), o Spring Data oferece `Pageable` pronto; por ora, implemente uma paginação manual simples sobre a lista em memória.

**Idempotência e códigos de status:**

| Operação | Método | Sucesso | Idempotente? |
| --- | --- | --- | --- |
| Listar/buscar | GET | 200 | Sim |
| Criar | POST | 201 + `Location` | Não |
| Substituir | PUT | 200 ou 204 | Sim |
| Alterar parcialmente | PATCH | 200 | Depende |
| Remover | DELETE | 204 | Sim |

Erros: 400 (entrada inválida), 401/403 (autenticação/autorização), 404, 409 (conflito, como e-mail duplicado), 422 (regra de negócio violada, opcional), 500 (bug seu).

**Documentação com OpenAPI:** o `springdoc-openapi` gera a especificação e a interface Swagger a partir dos controllers. A linha 2.x do springdoc acompanha o Spring Boot 3 e a 3.x acompanha o Boot 4 (**confira a compatibilidade**); a interface fica em `/swagger-ui.html`. Use `@Operation` e `@ApiResponse` para descrever o que o código sozinho não diz.

### Parte 2: consumindo APIs de terceiros

Os clientes HTTP do ecossistema Spring:

| Cliente | Estilo | Observação |
| --- | --- | --- |
| **`RestClient`** | Síncrono, fluente | Recomendado para código novo (Spring 6.1+) |
| `RestTemplate` | Síncrono, clássico | Em modo de manutenção; comum em código legado |
| `WebClient` | Reativo/assíncrono | Exige WebFlux no classpath |
| **`@HttpExchange`** | Interface declarativa | Gera o cliente a partir de uma interface (substitui o Feign no uso simples) |

```java
@Configuration
class ClientesConfig {

    @Bean
    RestClient viaCepClient(RestClient.Builder builder) {
        return builder.baseUrl("https://viacep.com.br/ws").build();
    }
}

@Service
class EnderecoService {
    private final RestClient client;
    EnderecoService(RestClient viaCepClient) { this.client = viaCepClient; }

    Endereco buscarPorCep(String cep) {
        return client.get()
                .uri("/{cep}/json", cep)
                .retrieve()
                .onStatus(HttpStatusCode::is5xxServerError, (req, res) -> {
                    throw new IntegracaoIndisponivel("ViaCEP fora do ar");
                })
                .body(Endereco.class);
    }
}

record Endereco(String cep, String logradouro, String bairro, String localidade, String uf) {}
```

O mesmo cliente, em estilo declarativo:

```java
@HttpExchange("/ws")
interface ViaCepApi {
    @GetExchange("/{cep}/json")
    Endereco buscar(@PathVariable String cep);
}

// Registro (Spring 6.1+): proxy criado a partir do RestClient
var adapter = RestClientAdapter.create(restClient);
ViaCepApi api = HttpServiceProxyFactory.builderFor(adapter).build().createClient(ViaCepApi.class);
```

(O Spring Boot 4 simplificou o registro de clientes `@HttpExchange` com anotações de configuração; confira a documentação da sua versão.)

### Resiliência ao chamar serviços externos

Uma API de terceiros **vai** falhar ou ficar lenta. Pense em:

| Preocupação | Como tratar |
| --- | --- |
| Lentidão | **Timeouts** de conexão e de leitura, sempre configurados (o padrão pode ser infinito) |
| Falhas transitórias | Retentativas com *backoff* (o Spring tem `@Retryable`; Resilience4j é a opção mais usada) |
| Falha em cascata | *Circuit breaker* (Fase 10) |
| Dados inesperados | Não confie no JSON: valide e use campos opcionais |
| Segredos | Chaves de API em variáveis de ambiente, nunca no código |

```java
var factory = new JdkClientHttpRequestFactory(
        HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build());
factory.setReadTimeout(Duration.ofSeconds(5));
RestClient client = RestClient.builder().requestFactory(factory).baseUrl(...).build();
```

Os nomes exatos para configurar timeouts mudaram entre versões (inclusive há propriedades `spring.http.client.*` no Boot recente): **confira a documentação** e, em qualquer caso, configure.

### Boas práticas de desenho de API

- Substantivos no plural nas URLs (`/funcionarios`), verbos só nos métodos HTTP.
- Datas em ISO-8601, valores monetários como `BigDecimal` (ou inteiro em centavos), nunca `double`.
- Erros em formato padronizado (Problem Details), com mensagens úteis e sem vazar *stack traces*.
- Versionamento planejado antes da primeira versão pública.
- Contrato como código: OpenAPI gerada e revisada.

### Mais exemplos na prática

#### `RestClient`: cliente HTTP síncrono moderno

```java
@Configuration
class ClientsConfig {

    @Bean
    RestClient viaCepClient(RestClient.Builder builder) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));
        factory.setReadTimeout(Duration.ofSeconds(5));          // SEM timeout, uma falha externa trava você

        return builder
            .baseUrl("https://viacep.com.br/ws")
            .requestFactory(factory)
            .defaultHeader(HttpHeaders.ACCEPT, MediaType.APPLICATION_JSON_VALUE)
            .requestInterceptor((req, body, exec) -> {
                req.getHeaders().add("X-Correlation-Id", MDC.get("correlationId"));
                return exec.execute(req, body);
            })
            .build();
    }
}
```

```java
@Service
class EnderecoService {

    private final RestClient client;
    EnderecoService(RestClient viaCepClient) { this.client = viaCepClient; }

    Endereco porCep(String cep) {
        return client.get()
            .uri("/{cep}/json", cep)
            .retrieve()
            .onStatus(HttpStatusCode::is4xxClientError,
                (req, res) -> { throw new CepInvalido(cep); })
            .onStatus(HttpStatusCode::is5xxServerError,
                (req, res) -> { throw new ServicoIndisponivel("ViaCEP"); })
            .body(Endereco.class);
    }

    ResponseEntity<Endereco> comCabecalhos(String cep) {
        return client.get().uri("/{cep}/json", cep).retrieve().toEntity(Endereco.class);
    }
}
```

```java
// POST com corpo e leitura de lista genérica
CriacaoResposta r = client.post()
    .uri("/pedidos")
    .contentType(MediaType.APPLICATION_JSON)
    .body(new PedidoRequest(123L, itens))
    .retrieve()
    .body(CriacaoResposta.class);

List<ProdutoDto> produtos = client.get()
    .uri(u -> u.path("/produtos").queryParam("categoria", "livros").build())
    .retrieve()
    .body(new ParameterizedTypeReference<List<ProdutoDto>>() {});
```

#### Interface declarativa (HTTP Interface)

Em vez de escrever as chamadas, declare a API como interface e deixe o Spring implementá-la:

```java
public interface ViaCepApi {
    @GetExchange("/{cep}/json")
    Endereco porCep(@PathVariable String cep);

    @PostExchange("/pedidos")
    CriacaoResposta criar(@RequestBody PedidoRequest req);
}
```

```java
@Bean
ViaCepApi viaCepApi(RestClient viaCepClient) {
    return HttpServiceProxyFactory
        .builderFor(RestClientAdapter.create(viaCepClient))
        .build()
        .createClient(ViaCepApi.class);
}
```

> A API de criação do proxy mudou entre as versões (`builderFor`, `create`); confira a assinatura na documentação do seu Spring Framework.

#### Falha externa não pode derrubar você

```java
@Service
class EnderecoResiliente {

    private final ViaCepApi api;
    EnderecoResiliente(ViaCepApi api) { this.api = api; }

    @Retry(name = "viacep")                       // Resilience4j: tenta de novo em falha transitória
    @CircuitBreaker(name = "viacep", fallbackMethod = "semEndereco")
    Endereco porCep(String cep) { return api.porCep(cep); }

    Endereco semEndereco(String cep, Throwable causa) {
        LoggerFactory.getLogger(getClass()).warn("ViaCEP indisponível ({}); seguindo sem endereço", causa.toString());
        return Endereco.vazio(cep);               // degrada em vez de quebrar
    }
}
```

#### DTOs: nunca exponha a entidade

```java
// entrada: só o que o cliente pode enviar
public record ProdutoRequest(
    @NotBlank @Size(max = 120) String nome,
    @NotNull @DecimalMin("0.01") BigDecimal preco,
    @NotNull Long categoriaId) {}

// saída enxuta, para listagem
public record ProdutoResumo(Long id, String nome, BigDecimal preco) {
    static ProdutoResumo de(Produto p) { return new ProdutoResumo(p.getId(), p.getNome(), p.getPreco()); }
}

// saída detalhada
public record ProdutoDetalhe(Long id, String nome, BigDecimal preco, String categoria,
                             Instant criadoEm, boolean ativo) {}
```

Expor a entidade acopla o contrato da API ao banco, vaza campos internos e abre espaço para *mass assignment* (Fase 6, tópico 8).

#### Paginação, ordenação e resposta estável

```java
@GetMapping
PagedModel<ProdutoResumo> listar(@PageableDefault(size = 20, sort = "nome") Pageable p) {
    return new PagedModel<>(service.listar(p));     // JSON de paginação estável entre versões
}
```

```yaml
spring:
  data:
    web:
      pageable:
        max-page-size: 100        # teto: evita ?size=1000000
        default-page-size: 20
```

```text
GET /api/produtos?page=0&size=20&sort=preco,desc&sort=nome,asc
```

#### Versionamento da API

```java
@RestController
@RequestMapping("/api/v1/pedidos")        // versão no caminho: simples e explícito
class PedidoControllerV1 { }

@RestController
@RequestMapping(value = "/api/pedidos", headers = "X-API-Version=2")   // ou por cabeçalho
class PedidoControllerV2 { }
```

#### Documentando com OpenAPI

```xml
<dependency>
    <groupId>org.springdoc</groupId>
    <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
    <version><!-- 2.x para Boot 3, 3.x para Boot 4: confira --></version>
</dependency>
```

```java
@Tag(name = "Produtos", description = "Catálogo da loja")
@RestController
@RequestMapping("/api/produtos")
class ProdutoController {

    @Operation(summary = "Busca um produto por id")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Encontrado"),
        @ApiResponse(responseCode = "404", description = "Não existe", content = @Content)
    })
    @GetMapping("/{id}")
    ProdutoDetalhe porId(@Parameter(description = "Id do produto") @PathVariable Long id) { /* … */ }
}
```

```yaml
springdoc:
  swagger-ui.enabled: ${SWAGGER_ENABLED:false}     # desligado por padrão; ligue só em dev
  api-docs.path: /v3/api-docs
```

---

### Erros comuns

- Expor a entidade de domínio e vazar campos (senha, códigos internos).
- Chamar APIs externas sem timeout, travando threads do servidor.
- Engolir exceções da integração e devolver 200.
- Usar `RestTemplate` em código novo sem necessidade.
- Documentar à mão e deixar a documentação divergir do código.

### Exercícios

1. Implemente a paginação `?pagina=&tamanho=&ordem=` com validação de limites (máximo 100 por página).
2. Consuma a API pública ViaCEP com `RestClient`, tratando CEP inexistente (a API devolve `{"erro": true}`) e indisponibilidade.
3. Refaça o mesmo cliente com `@HttpExchange`.
4. Configure timeouts e force uma falha (porta errada) para ver o comportamento.
5. Gere o Swagger UI e documente com `@Operation` um endpoint com erros 400 e 404.

## 6. Spring Validation: validação de entradas

Validar não é um "extra": é a **fronteira de defesa** do seu sistema. Na Fase 3 você usou `@Valid` no corpo da requisição; aqui vai além, com validação de parâmetros, de configuração, de regras entre campos e mensagens traduzidas.

### Onde validar (em camadas)

| Camada | O que valida | Ferramenta |
| --- | --- | --- |
| **Borda (controller)** | Forma: campos obrigatórios, formato, tamanho | Bean Validation (`@Valid`) |
| **Serviço/domínio** | Regras de negócio: saldo, duplicidade, estado | Código + exceções de negócio |
| **Banco** | Garantias finais: `UNIQUE`, `NOT NULL`, chaves | Constraints (Fase 5) |
| **Configuração** | Propriedades obrigatórias na subida | `@Validated` + `@ConfigurationProperties` |

Bean Validation cuida da **forma**; regra de negócio que depende de dados externos (e-mail já existe?) **não** deve virar anotação ingênua, pois sofre de condição de corrida: o banco com `UNIQUE` tem a palavra final.

### Anotações mais usadas

| Anotação | Valida |
| --- | --- |
| `@NotNull` | Não é `null` |
| `@NotBlank` | String com ao menos um caractere não-branco |
| `@NotEmpty` | Coleção/string não vazia |
| `@Size(min, max)` | Tamanho de string ou coleção |
| `@Min` / `@Max` / `@Positive` / `@PositiveOrZero` | Faixas numéricas |
| `@DecimalMin` / `@Digits` | Decimais e casas |
| `@Email` | Formato de e-mail |
| `@Pattern(regexp)` | Expressão regular |
| `@Past` / `@Future` / `@PastOrPresent` | Datas |
| `@Valid` | **Cascata**: valida o objeto aninhado |

```java
public record CriarPedido(
        @NotNull Long clienteId,
        @NotEmpty @Valid List<@Valid ItemPedido> itens,       // valida a lista e cada item
        @Pattern(regexp = "\\d{8}") String cep) {}

public record ItemPedido(
        @NotNull Long produtoId,
        @Positive @Max(1000) int quantidade) {}
```

Sem `@Valid` no atributo aninhado, os itens **não são validados**.

### `@Valid` versus `@Validated`

- **`@Valid`** (padrão Jakarta): marca o objeto a validar e a cascata.
- **`@Validated`** (Spring): além do mesmo, suporta **grupos** de validação e, na classe, ativa a **validação de métodos**.

```java
@RestController
@Validated                                  // habilita validação de @RequestParam/@PathVariable
class ProdutoController {

    @GetMapping("/produtos")
    List<Produto> buscar(@RequestParam @Size(min = 3) String termo,
                         @RequestParam @Min(1) @Max(100) int tamanho) { ... }
}
```

Sem `@Validated` na classe, as restrições em `@RequestParam` são ignoradas. Nas versões recentes do Spring (6.1+), o MVC valida parâmetros de método nativamente e lança `HandlerMethodValidationException`; **confira o comportamento na sua versão** e trate as duas exceções (`MethodArgumentNotValidException` para o corpo, e a de parâmetros) no seu `@RestControllerAdvice`.

### Validação em serviços (por proxy)

```java
@Service
@Validated
class DescontoService {
    BigDecimal aplicar(@NotNull @Positive BigDecimal valor, @Min(0) @Max(100) int percentual) { ... }
}
```

Violações lançam `ConstraintViolationException` (a validação é feita por um **proxy de AOP**; chamadas internas da mesma classe não são validadas, assunto do tópico 11).

### Regras entre campos: restrição de classe

```java
@Target(TYPE) @Retention(RUNTIME)
@Constraint(validatedBy = PeriodoValidoValidator.class)
@interface PeriodoValido {
    String message() default "A data final deve ser posterior à inicial";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}

class PeriodoValidoValidator implements ConstraintValidator<PeriodoValido, Periodo> {
    @Override
    public boolean isValid(Periodo p, ConstraintValidatorContext ctx) {
        return p == null || p.inicio() == null || p.fim() == null || p.fim().isAfter(p.inicio());
    }
}

@PeriodoValido
record Periodo(LocalDate inicio, LocalDate fim) {}
```

Ao contrário da validação por campo, a de classe enxerga **o objeto inteiro**. Um *validator* é um bean do Spring: ele pode receber dependências por construtor (ex.: consultar um serviço), com cautela para não fazer I/O pesado.

### Grupos de validação

Permitem regras diferentes para o mesmo DTO (criar vs atualizar):

```java
interface Criacao {}  interface Atualizacao {}

record FuncionarioDto(
        @Null(groups = Criacao.class) @NotNull(groups = Atualizacao.class) Long id,
        @NotBlank(groups = {Criacao.class, Atualizacao.class}) String nome) {}

@PostMapping void criar(@Validated(Criacao.class) @RequestBody FuncionarioDto dto) { ... }
```

Em geral, **DTOs separados** (`CriarFuncionario`, `AtualizarFuncionario`) são mais claros do que grupos.

### Mensagens e internacionalização (i18n)

Crie `src/main/resources/messages.properties` e `messages_pt_BR.properties` e use chaves:

```properties
# messages_pt_BR.properties
funcionario.nome.obrigatorio=O nome é obrigatório
funcionario.salario.minimo=O salário deve ser de pelo menos {value}
```

```java
@NotBlank(message = "{funcionario.nome.obrigatorio}") String nome,
@DecimalMin(value = "1412.00", message = "{funcionario.salario.minimo}") BigDecimal salario
```

O idioma vem do header `Accept-Language`. Para o Bean Validation usar o mesmo arquivo do Spring, configure um `LocalValidatorFactoryBean` com a `MessageSource` (a saída mais simples é usar `ValidatorFactory` do Boot e manter um `ValidationMessages.properties` específico; confira qual combina com seu caso).

### Validação de configuração

Faça a aplicação **falhar na subida** se uma propriedade obrigatória estiver errada, em vez de quebrar em produção:

```java
@ConfigurationProperties("app.pagamento")
@Validated
record PagamentoProperties(
        @NotBlank String urlBase,
        @Min(1) @Max(60) int timeoutSegundos) {}
```

### Formato do erro de validação

```java
@ExceptionHandler(MethodArgumentNotValidException.class)
ProblemDetail validacao(MethodArgumentNotValidException e) {
    var p = ProblemDetail.forStatus(HttpStatus.BAD_REQUEST);
    p.setTitle("Dados inválidos");
    p.setProperty("erros", e.getFieldErrors().stream()
        .map(f -> Map.of("campo", f.getField(), "mensagem", f.getDefaultMessage()))
        .toList());
    return p;
}
```

Evite devolver o valor rejeitado quando ele for sensível (senha, documento).

### Mais exemplos na prática

#### Catálogo das restrições mais usadas

```java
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

    @NotNull @DecimalMin(value = "0.00", inclusive = true) @Digits(integer = 10, fraction = 2)
    BigDecimal limiteCredito,

    @NotEmpty @Valid                                  // @Valid faz descer a validação para cada endereço
    List<EnderecoRequest> enderecos,

    @AssertTrue(message = "é preciso aceitar os termos")
    boolean termosAceitos) {}
```

| Anotação | Vale para | Cuidado |
| --- | --- | --- |
| `@NotNull` | Qualquer objeto | Não rejeita `""` |
| `@NotEmpty` | `String`, coleções, mapas, arrays | Não rejeita `"   "` |
| `@NotBlank` | Só `String` | O mais indicado para texto |
| `@Size` | `String`, coleções | Em número use `@Min`/`@Max` |
| `@Valid` | Objetos aninhados | Sem ele, o aninhado **não** é validado |

#### Validação em cascata e em coleções

```java
public record PedidoRequest(
    @NotNull Long clienteId,
    @NotEmpty @Valid List<ItemRequest> itens,                       // valida cada item
    @Valid EnderecoRequest entrega,                                 // valida o objeto aninhado
    List<@NotBlank @Size(max = 40) String> etiquetas) {}            // valida cada elemento
```

#### Validando parâmetros soltos no controller

```java
@Validated                                                // necessário para validar parâmetros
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

Falhas aqui lançam `HandlerMethodValidationException` (ou `ConstraintViolationException`, conforme a versão), não `MethodArgumentNotValidException`. Trate-as no `@RestControllerAdvice`:

```java
@ExceptionHandler(HandlerMethodValidationException.class)
ProblemDetail parametroInvalido(HandlerMethodValidationException ex) {
    ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Parâmetro inválido");
    pd.setProperty("erros", ex.getAllErrors().stream().map(MessageSourceResolvable::getDefaultMessage).toList());
    return pd;
}
```

#### Restrição personalizada: CPF

```java
@Documented
@Constraint(validatedBy = CpfValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface Cpf {
    String message() default "{br.com.loja.cpf.invalido}";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
```

```java
public class CpfValidator implements ConstraintValidator<Cpf, String> {

    @Override
    public boolean isValid(String valor, ConstraintValidatorContext ctx) {
        if (valor == null || valor.isBlank()) return true;          // nulo é assunto do @NotBlank
        String d = valor.replaceAll("\\D", "");
        if (d.length() != 11 || d.chars().distinct().count() == 1) return false;
        return digito(d, 9) == d.charAt(9) - '0' && digito(d, 10) == d.charAt(10) - '0';
    }

    private int digito(String d, int ate) {
        int soma = 0, peso = ate + 1;
        for (int i = 0; i < ate; i++) soma += (d.charAt(i) - '0') * peso--;
        int r = 11 - soma % 11;
        return r >= 10 ? 0 : r;
    }
}
```

Regra de ouro: **uma restrição valida um valor; ela não consulta o banco**. "E-mail já cadastrado" é regra de negócio, e pertence ao serviço.

#### Restrição de classe (um campo depende do outro)

```java
@Documented
@Constraint(validatedBy = PeriodoValidator.class)
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
public @interface PeriodoValido {
    String message() default "a data final deve ser posterior à inicial";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
```

```java
public class PeriodoValidator implements ConstraintValidator<PeriodoValido, RelatorioRequest> {
    @Override public boolean isValid(RelatorioRequest r, ConstraintValidatorContext ctx) {
        if (r.inicio() == null || r.fim() == null) return true;
        if (!r.fim().isAfter(r.inicio())) {
            ctx.disableDefaultConstraintViolation();
            ctx.buildConstraintViolationWithTemplate(ctx.getDefaultConstraintMessageTemplate())
               .addPropertyNode("fim").addConstraintViolation();      // aponta o erro ao campo certo
            return false;
        }
        return true;
    }
}
```

```java
@PeriodoValido
public record RelatorioRequest(@NotNull LocalDate inicio, @NotNull LocalDate fim) {}
```

#### Grupos: a mesma classe, regras diferentes

```java
public interface AoCriar {}
public interface AoAtualizar {}

public record UsuarioRequest(
    @Null(groups = AoCriar.class) @NotNull(groups = AoAtualizar.class) Long id,
    @NotBlank(groups = {AoCriar.class, AoAtualizar.class}) String nome,
    @NotBlank(groups = AoCriar.class) @Size(min = 10) String senha) {}
```

```java
@PostMapping void criar(@Validated(AoCriar.class) @RequestBody UsuarioRequest req) { }
@PutMapping("/{id}") void atualizar(@Validated(AoAtualizar.class) @RequestBody UsuarioRequest req) { }
```

#### Mensagens traduzidas

```properties
# src/main/resources/messages.properties
br.com.loja.cpf.invalido=CPF inválido
jakarta.validation.constraints.NotBlank.message=campo obrigatório
```

```properties
# messages_en.properties
br.com.loja.cpf.invalido=Invalid CPF
```

```java
@Bean
LocalValidatorFactoryBean validator(MessageSource messageSource) {
    var v = new LocalValidatorFactoryBean();
    v.setValidationMessageSource(messageSource);     // usa o MessageSource do Spring (i18n)
    return v;
}
```

#### Validando no serviço, sem controller

```java
@Validated
@Service
class ImportacaoService {

    void importar(@Valid @NotNull ClienteRequest cliente) { /* … */ }   // validado via AOP
}
```

```java
@Service
class ValidacaoManual {
    private final Validator validator;
    ValidacaoManual(Validator validator) { this.validator = validator; }

    void conferir(ClienteRequest c) {
        Set<ConstraintViolation<ClienteRequest>> erros = validator.validate(c);
        if (!erros.isEmpty()) throw new ConstraintViolationException(erros);
    }
}
```

---

### Erros comuns

- Esquecer o `@Valid` em objetos aninhados e listas.
- Usar `@NotNull` em `String` esperando rejeitar vazio (use `@NotBlank`).
- Colocar restrição em `@RequestParam` sem `@Validated` na classe.
- Validar unicidade apenas por anotação, sem `UNIQUE` no banco.
- Mensagens de erro técnicas ("must not be blank") expostas ao usuário final.
- Confundir validação de **forma** com regra de **negócio** e misturar tudo no DTO.

### Exercícios

1. Crie um DTO de pedido com itens aninhados e prove que, sem `@Valid`, os itens inválidos passam.
2. Implemente `@CpfValido` (dígitos verificadores) como restrição personalizada e teste com casos válidos e inválidos.
3. Crie `@PeriodoValido` de classe e use no filtro de relatórios.
4. Traduza as mensagens para `pt_BR` e `en` e teste com o header `Accept-Language`.
5. Faça a aplicação recusar subir com `app.pagamento.timeout-segundos=0`.

## 7. Spring Profiles: configurações por ambiente

A mesma aplicação roda em ambientes diferentes: sua máquina (dev), a esteira de testes (test) e a produção (prod). Cada um precisa de bancos, URLs, níveis de log e integrações distintos. **Profiles** são o mecanismo do Spring para isso, **sem recompilar nada**: o mesmo JAR roda em qualquer ambiente, mudando só o perfil ativo.

### Ativando perfis

| Forma | Exemplo | Quando |
| --- | --- | --- |
| Variável de ambiente | `SPRING_PROFILES_ACTIVE=prod` | **Produção, containers** |
| Argumento da JVM/aplicação | `java -jar app.jar --spring.profiles.active=prod` | Execução manual |
| Propriedade | `spring.profiles.active=dev` no `application.yml` | Padrão local (cuidado) |
| Testes | `@ActiveProfiles("test")` | Fase 7 |

Pode haver vários ao mesmo tempo: `dev,local`.

### Arquivos por perfil

```
src/main/resources/
 ├─ application.yml            ← valores comuns a todos
 ├─ application-dev.yml        ← só o que muda em dev
 ├─ application-test.yml
 └─ application-prod.yml
```

O arquivo do perfil **sobrescreve** apenas as chaves que declara. Exemplo:

```yaml
# application.yml (comum)
app:
  nome: Gestão Empresarial
  pedido:
    limite-itens: 50
logging:
  level:
    root: INFO

# application-dev.yml
logging:
  level:
    br.com.exemplo: DEBUG
app:
  notificacao:
    modo: console        # não envia e-mails de verdade

# application-prod.yml
app:
  notificacao:
    modo: smtp
server:
  shutdown: graceful
```

Também é possível, em **um único** YAML, separar documentos com `---`:

```yaml
server:
  port: 8080
---
spring:
  config:
    activate:
      on-profile: dev
server:
  port: 9090
```

### Beans por perfil

```java
interface Notificador { void enviar(String para, String msg); }

@Service
@Profile("dev | test")                        // expressão: | (ou), & (e), ! (não)
class NotificadorConsole implements Notificador {
    public void enviar(String para, String msg) { System.out.println("[EMAIL SIMULADO] " + para + ": " + msg); }
}

@Service
@Profile("prod")
class NotificadorSmtp implements Notificador { ... }

@Configuration
@Profile("!prod")                             // tudo, menos produção
class DadosDeExemploConfig { ... }
```

O consumidor continua dependendo da interface `Notificador`: o código de negócio **não sabe** em que ambiente está. Isso é injeção de dependência a serviço da configuração.

### Grupos de perfis

```yaml
spring:
  profiles:
    group:
      prod: ["prod-db", "prod-observabilidade"]
```

Ativar `prod` ativa os três, útil para compor configurações.

### O que muda entre ambientes

| Item | dev | test | prod |
| --- | --- | --- | --- |
| Banco | H2 em memória / Docker local | H2 ou Testcontainers | PostgreSQL gerenciado |
| Logs | DEBUG, texto legível | WARN | INFO, JSON |
| Actuator | Tudo exposto | Mínimo | Só `health`, protegido |
| E-mail / pagamentos | Falsos (console) | Mocks | Reais |
| Devtools | Ligado | N/A | Desligado |

### Segredos: a regra mais importante

**Nunca** coloque senhas, tokens ou chaves nos arquivos `application-*.yml` versionados. Eles vêm de **variáveis de ambiente**, de um *secret manager* ou de arquivos montados pela infraestrutura:

```yaml
spring:
  datasource:
    url: ${DB_URL}
    username: ${DB_USER}
    password: ${DB_PASSWORD}      # fornecida pelo ambiente, nunca no repositório
```

Se um segredo já foi commitado, ele está **comprometido**: troque-o, não só apague o arquivo.

### Ver o perfil ativo

```java
@Component
class AmbienteLog implements ApplicationRunner {
    private final Environment env;
    AmbienteLog(Environment env) { this.env = env; }
    public void run(ApplicationArguments a) {
        System.out.println("Perfis ativos: " + Arrays.toString(env.getActiveProfiles()));
    }
}
```

### Mais exemplos na prática

#### Um arquivo por ambiente

```yaml
# application.yml — comum a todos
spring:
  application.name: loja
  jpa.open-in-view: false
app:
  moeda: BRL
```

```yaml
# application-dev.yml
spring:
  datasource.url: jdbc:postgresql://localhost:5432/loja
  jpa.show-sql: true
logging.level.br.com.loja: DEBUG
app:
  pagamento.simulado: true
```

```yaml
# application-prod.yml
spring:
  datasource.url: ${DB_URL}
  jpa.show-sql: false
logging.level.root: WARN
app:
  pagamento.simulado: false
```

Ou tudo em um arquivo, separado por `---`:

```yaml
app.moeda: BRL
---
spring.config.activate.on-profile: dev
app.pagamento.simulado: true
---
spring.config.activate.on-profile: prod
app.pagamento.simulado: false
```

#### Ativando o perfil (em ordem de precedência prática)

```bash
java -jar app.jar --spring.profiles.active=prod          # argumento
SPRING_PROFILES_ACTIVE=prod java -jar app.jar            # variável de ambiente (ideal em container)
java -Dspring.profiles.active=prod -jar app.jar          # propriedade de sistema
```

```yaml
spring:
  profiles:
    active: dev          # padrão para a máquina do desenvolvedor
    include: comum       # sempre junto
```

#### Beans diferentes por perfil

```java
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

```java
@Configuration
@Profile({"dev", "test"})                          // dev OU test
class DadosDeExemploConfig {
    @Bean CommandLineRunner popular(ProdutoRepository repo) {
        return args -> repo.saveAll(List.of(new Produto("Caneca", "19.90"), new Produto("Camiseta", "59.90")));
    }
}
```

```java
@Profile("prod & !legado")                         // expressões booleanas
```

#### Perfis em teste

```java
@SpringBootTest
@ActiveProfiles("test")
class PedidoServiceTest {

    @Autowired PagamentoGateway gateway;

    @Test void usaOSimuladoEmTeste() {
        assertThat(gateway).isInstanceOf(GatewaySimulado.class);
    }
}
```

#### Descobrindo os perfis ativos em tempo de execução

```java
@Component
class PerfisAtivos implements ApplicationRunner {
    private final Environment env;
    PerfisAtivos(Environment env) { this.env = env; }

    @Override public void run(ApplicationArguments args) {
        System.out.println("ativos: " + Arrays.toString(env.getActiveProfiles()));
        System.out.println("padrão: " + Arrays.toString(env.getDefaultProfiles()));
        if (env.matchesProfiles("prod")) System.out.println("modo produção");
    }
}
```

#### Ordem de precedência das configurações

Da **maior** para a menor prioridade (resumo prático; a lista completa está na documentação do Boot):

| # | Fonte | Exemplo |
| --- | --- | --- |
| 1 | Argumentos de linha de comando | `--server.port=9090` |
| 2 | Variáveis de ambiente | `SERVER_PORT=9090` |
| 3 | Propriedades de sistema da JVM | `-Dserver.port=9090` |
| 4 | `application-{perfil}.yml` externo | ao lado do jar |
| 5 | `application-{perfil}.yml` no jar | empacotado |
| 6 | `application.yml` | o padrão |
| 7 | `setDefaultProperties` | código |

```bash
# conferindo na prática
SERVER_PORT=9000 java -jar app.jar --server.port=9100     # vence 9100 (argumento)
```

#### Configuração externa, sem reconstruir a imagem

```bash
java -jar app.jar --spring.config.additional-location=file:/etc/loja/
# procura /etc/loja/application.yml e /etc/loja/application-prod.yml
```

```bash
docker run -e SPRING_PROFILES_ACTIVE=prod \
           -e DB_URL=jdbc:postgresql://db:5432/loja \
           -v /etc/loja:/config \
           -e SPRING_CONFIG_ADDITIONAL_LOCATION=file:/config/ \
           loja:1.0
```

---

### Erros comuns

- Deixar `spring.profiles.active=dev` fixo no `application.yml` e subir **dev em produção**.
- Segredos de produção em `application-prod.yml` versionado.
- Perfis demais (um por cliente, por máquina): prefira configuração externa.
- Lógica de negócio com `if (env.acceptsProfiles(...))` espalhada: use beans por perfil.
- Código que só é exercitado em `prod`, nunca testado.

### Exercícios

1. Crie `Notificador` com duas implementações por perfil e comprove, mudando só `SPRING_PROFILES_ACTIVE`, qual é usada.
2. Configure `dev` com log DEBUG e `prod` com INFO, confirmando no console.
3. Use `${DB_PASSWORD}` e mostre o erro quando a variável não existe; depois use `${DB_PASSWORD:senha-local}` apenas para `dev`.
4. Crie um grupo `prod` que ativa dois outros perfis.
5. Faça o `/actuator/env` (apenas em dev) mostrar de qual arquivo veio cada propriedade.

## 8. Spring Configuration: Properties e YAML

Configuração é tudo que **muda sem mudar o código**: portas, URLs, limites, chaves de recurso, regras parametrizáveis. O Spring Boot tem um sistema de configuração unificado e muito poderoso: dominar a **precedência** e o **binding tipado** evita metade dos "funciona na minha máquina".

### `.properties` ou `.yml`?

```properties
# application.properties
server.port=8080
app.pedido.limite-itens=50
app.pagamento.url-base=https://api.pagamentos.com
```

```yaml
# application.yml  (mesmo conteúdo)
server:
  port: 8080
app:
  pedido:
    limite-itens: 50
  pagamento:
    url-base: https://api.pagamentos.com
```

|  | `.properties` | `.yml` |
| --- | --- | --- |
| Hierarquia | Chave plana com pontos | Indentação (menos repetição) |
| Listas | `lista[0]=a` | `- a` |
| Múltiplos perfis num arquivo | Não | Sim (`---`) |
| Risco | Pouco | Erro de **indentação** quebra tudo; use espaços, nunca TAB |

Escolha um e seja consistente. Se os dois existirem para o mesmo local, o `.properties` tem prioridade.

### De onde vem cada valor: ordem de precedência

O Boot lê de muitas fontes. **A de baixo na lista vence a de cima** (resumo, confira a ordem completa na documentação):

1. Valores padrão do código (`@ConfigurationProperties` com defaults, `@Value("${x:padrão}")`).
2. `application.yml` empacotado no JAR.
3. `application-{perfil}.yml` empacotado.
4. Arquivos de configuração **externos** ao JAR (na pasta atual, `./config/`).
5. **Variáveis de ambiente** do sistema operacional.
6. **Argumentos de linha de comando** (`--server.port=9090`).

Por isso a regra prática: o JAR carrega **padrões sensíveis**, o ambiente (container, servidor) **sobrescreve** o que for específico dele.

### Variáveis de ambiente: o mapeamento

Propriedades viram variáveis com maiúsculas e `_` no lugar de pontos e hífens:

| Propriedade | Variável de ambiente |
| --- | --- |
| `server.port` | `SERVER_PORT` |
| `app.pedido.limite-itens` | `APP_PEDIDO_LIMITEITENS` |
| `spring.datasource.url` | `SPRING_DATASOURCE_URL` |

Isso é o que torna o Docker e o Kubernetes (Fases 8 e 11) triviais de configurar.

### Placeholders e valores padrão

```yaml
spring:
  datasource:
    url: ${DB_URL:jdbc:h2:mem:gestao}     # usa DB_URL se existir, senão o H2
app:
  nome: Gestão ${app.ambiente}
  ambiente: ${AMBIENTE:local}
```

### Lendo valores no código: duas formas

**1) `@Value`**: para um valor isolado.

```java
@Service
class PedidoService {
    private final int limite;
    PedidoService(@Value("${app.pedido.limite-itens:50}") int limite) { this.limite = limite; }
}
```

**2) `@ConfigurationProperties`: para grupos de valores (preferida).**

```java
@ConfigurationProperties(prefix = "app.pedido")
@Validated
public record PedidoProperties(
        @Min(1) @DefaultValue("50") int limiteItens,
        @NotNull Duration prazoPagamento,
        BigDecimal descontoMaximo,
        List<String> canaisPermitidos) {}
```

```yaml
app:
  pedido:
    limite-itens: 100
    prazo-pagamento: 30m           # Duration entende "30m", "2h", "PT30M"
    desconto-maximo: 15.5
    canais-permitidos: [WEB, APP, BALCAO]
```

Para registrar, use `@ConfigurationPropertiesScan` na classe principal (ou `@EnableConfigurationProperties(PedidoProperties.class)`). Depois, injete a record como qualquer bean.

|  | `@Value` | `@ConfigurationProperties` |
| --- | --- | --- |
| Tipagem | Um valor por vez | Objeto inteiro (listas, mapas, aninhados) |
| Validação | Manual | Bean Validation (`@Validated`) |
| *Relaxed binding* | Limitado | **Sim** (`limite-itens`, `limiteItens`, `LIMITE_ITENS`) |
| Autocomplete no IDE | Não | **Sim**, com o `spring-boot-configuration-processor` |
| Mudança de nome | Fácil de esquecer | Refatoração segura |

**Prefira `@ConfigurationProperties`**: a configuração fica tipada, validada, documentada e testada em um único lugar.

### Importando configurações adicionais

```yaml
spring:
  config:
    import:
      - optional:file:./config/segredos.yml     # "optional": não falha se faltar
      - optional:configtree:/run/secrets/        # segredos montados (Docker/K8s)
```

### Observando o resultado

Com o Actuator, `GET /actuator/configprops` mostra todos os beans de configuração e `GET /actuator/env` mostra cada propriedade e **de que fonte veio**. **Mascaramento:** valores de chaves como `password`, `secret` e `token` são ocultados por padrão, mas **não exponha esses endpoints em produção sem proteção**.

### Boas práticas

- Chaves em kebab-case (`limite-itens`), hierarquia clara com um prefixo seu (`app.`).
- Tudo que pode variar por ambiente é **configuração**; o que é regra de negócio fixa é código.
- Padrões sensíveis no JAR; **segredos fora**, sempre.
- Tipos ricos (`Duration`, `DataSize`, `enum`) em vez de números mágicos e strings soltas.
- Falhar rápido: valide as propriedades na subida.
- Documente cada propriedade própria (Javadoc no campo gera metadados via processor).

### Mais exemplos na prática

#### `@ConfigurationProperties` com record, validação e valores padrão

```java
@Validated
@ConfigurationProperties(prefix = "app.pedido")
public record PedidoProperties(

    @DefaultValue("10") @Min(1) @Max(100)
    int limiteItens,

    @NotNull @DefaultValue("PT15M")
    Duration prazoPagamento,

    @NotBlank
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

```yaml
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

```java
@SpringBootApplication
@ConfigurationPropertiesScan            // registra todas as @ConfigurationProperties do pacote
public class LojaApplication { }
```

Com validação ligada, um valor fora da faixa **impede a aplicação de subir**, com uma mensagem clara, em vez de causar um erro estranho em produção horas depois.

#### Nomes: relaxed binding

Uma mesma propriedade aceita várias grafias, e isso é o que permite configurar por variável de ambiente:

| Forma | Exemplo |
| --- | --- |
| kebab-case (recomendado em YAML) | `app.pedido.limite-itens` |
| camelCase | `app.pedido.limiteItens` |
| Variável de ambiente | `APP_PEDIDO_LIMITEITENS` |

```bash
export APP_PEDIDO_LIMITEITENS=50
export APP_PEDIDO_RETENTATIVA_TENTATIVAS=7
export APP_PEDIDO_TAXASPORESTADO_SP=0.13
```

#### `@Value` × `@ConfigurationProperties`

```java
@Service
class ComValue {                                  // ok para 1 ou 2 valores soltos
    ComValue(@Value("${app.pedido.limite-itens:10}") int limite,
             @Value("${app.pedido.email-suporte}") String email,
             @Value("#{T(java.time.LocalDate).now().getYear()}") int ano) {}   // SpEL
}
```

```java
@Service
class ComProperties {                             // preferível a partir de 3 valores
    private final PedidoProperties props;
    ComProperties(PedidoProperties props) { this.props = props; }
}
```

| | `@Value` | `@ConfigurationProperties` |
| --- | --- | --- |
| Agrupa valores | Não | **Sim** |
| Valida | Não | **Sim** (`@Validated`) |
| Tipos complexos (lista, mapa, aninhado) | Limitado | **Sim** |
| Autocompletar no IDE | Não | **Sim** (com o *configuration processor*) |
| SpEL | **Sim** | Não |

#### Autocompletar e metadados no IDE

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-configuration-processor</artifactId>
    <optional>true</optional>
</dependency>
```

```json
// gerado em target/classes/META-INF/spring-configuration-metadata.json
{ "properties": [ { "name": "app.pedido.limite-itens", "type": "java.lang.Integer",
                    "defaultValue": 10, "description": "Máximo de itens por pedido." } ] }
```

#### Propriedades que mudam sem reiniciar

```java
@Component
@ConfigurationProperties(prefix = "app.promocao")
class PromocaoProperties {              // classe mutável + @RefreshScope (Spring Cloud) = recarregável
    private BigDecimal desconto = BigDecimal.ZERO;
    // getters e setters
}
```

Sem o Spring Cloud Config (Fase 10), uma alternativa simples é guardar parâmetros que mudam com frequência **no banco**, com cache (Fase 5), e deixar no arquivo apenas o que é de infraestrutura.

#### Segredos fora do repositório

```yaml
spring:
  datasource:
    url: ${DB_URL}                       # falha na subida se faltar: isso é bom
    username: ${DB_USER}
    password: ${DB_PASSWORD}
app:
  jwt.secret: ${JWT_SECRET}
```

```bash
# .env NUNCA versionado; .gitignore com .env, *.pem, *.p12
echo ".env" >> .gitignore
```

```java
// máscara em logs: nunca imprima o objeto inteiro de configuração sensível
@Override public String toString() { return "DbProps[url=%s, user=%s, password=***]".formatted(url, user); }
```

#### Lendo qualquer configuração pelo `Environment`

```java
@Component
class Diagnostico {
    private final Environment env;
    Diagnostico(Environment env) { this.env = env; }

    void imprimir() {
        System.out.println(env.getProperty("app.pedido.limite-itens", Integer.class, 10));
        System.out.println(env.getRequiredProperty("spring.application.name"));
        ((AbstractEnvironment) env).getPropertySources()
            .forEach(ps -> System.out.println("fonte: " + ps.getName()));   // ordem de precedência real
    }
}
```

---

### Erros comuns

- Indentação ou TAB errados no YAML, que mudam o significado ou quebram a leitura.
- Esquecer o prefixo e não ver a propriedade ligar (conferir com `/actuator/configprops`).
- Esperar mudar uma configuração em runtime: `@Value` e `@ConfigurationProperties` são lidos na subida (para atualização dinâmica existe o Spring Cloud Config, Fase 10).
- Aspas ausentes em valores ambiguos (`senha: 123:abc`, `ativo: no` vira booleano em YAML 1.1).
- Commitar `application-local.yml` com segredos pessoais.

### Exercícios

1. Crie `PedidoProperties` como record validada e mostre o erro ao colocar `limite-itens: 0`.
2. Sobrescreva a mesma propriedade pelas 4 vias (YAML, variável de ambiente, argumento e perfil) e documente qual venceu.
3. Use `Duration` e `DataSize` em propriedades e teste `30s`, `5m`, `10MB`.
4. Instale o `configuration-processor` e veja o autocomplete funcionar no seu `application.yml`.
5. Monte um `configtree` local simulando segredos como arquivos e leia a senha por ele.

## 9. Spring Actuator: saúde e métricas

Uma aplicação em produção precisa responder, a qualquer momento: *está viva? está pronta para receber tráfego? o que está fazendo?* O **Actuator** expõe isso por endpoints prontos, e é a porta de entrada para orquestradores (Docker, Kubernetes) e para monitoramento (Fase 12).

### Habilitando

Adicione o starter `spring-boot-starter-actuator`. Por padrão, via HTTP, só `health` fica exposto. Você escolhe o resto:

```yaml
management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics,loggers      # lista explícita, NUNCA "*" em produção
  endpoint:
    health:
      show-details: when-authorized                # não revele detalhes a qualquer um
      probes:
        enabled: true                              # /health/liveness e /health/readiness
  info:
    env:
      enabled: true
info:
  app:
    nome: Gestão Empresarial
    versao: "@project.version@"                   # filtro do Maven
```

### Endpoints principais

| Endpoint | Mostra | Cuidado em produção |
| --- | --- | --- |
| `/actuator/health` | Estado geral (`UP`, `DOWN`) e componentes | Exposto, sem detalhes para anônimos |
| `/actuator/info` | Versão, build, git | Seguro, sem segredos |
| `/actuator/metrics` | Métricas (JVM, HTTP, pools) | Proteger |
| `/actuator/loggers` | Níveis de log; permite **mudar em runtime** | Proteger (escrita) |
| `/actuator/env` | Propriedades e fontes | **Sensível** |
| `/actuator/beans` | Todos os beans | Interno |
| `/actuator/mappings` | Todas as rotas MVC | Interno |
| `/actuator/conditions` | Relatório de auto-configuração | Interno |
| `/actuator/threaddump`, `/heapdump` | Diagnóstico profundo | **Muito sensível**: `heapdump` contém dados em memória |
| `/actuator/prometheus` | Métricas em formato Prometheus (requer Micrometer registry) | Fase 12 |

### Health: liveness e readiness

Saúde não é um número só. Os orquestradores perguntam duas coisas diferentes:

| Sonda | Pergunta | Se falhar |
| --- | --- | --- |
| **Liveness** | O processo está vivo, ou travou? | O container é **reiniciado** |
| **Readiness** | Posso mandar tráfego agora? | O pod sai do balanceador, **sem reiniciar** |

**Erro clássico:** colocar o banco de dados na sonda de *liveness*. Se o banco cair, o orquestrador reiniciaria todas as instâncias em loop, sem resolver nada. Dependências externas pertencem à *readiness* (ou nem isso, conforme a criticidade).

```
GET /actuator/health/liveness   → {"status":"UP"}
GET /actuator/health/readiness  → {"status":"UP"}
```

### Health indicators personalizados

O Boot já inclui indicadores (disco, banco, etc.) conforme as dependências. Crie os seus para integrações críticas:

```java
@Component("gatewayPagamento")                       // o nome vira a chave no JSON
class GatewayPagamentoHealth implements HealthIndicator {

    private final PagamentoClient client;
    GatewayPagamentoHealth(PagamentoClient client) { this.client = client; }

    @Override
    public Health health() {
        try {
            long ms = client.ping();                       // chamada leve, com timeout curto!
            return Health.up().withDetail("latenciaMs", ms).build();
        } catch (Exception e) {
            return Health.down(e).withDetail("motivo", "gateway indisponível").build();
        }
    }
}
```

O health check é chamado com frequência: a verificação deve ser **rápida, leve e com timeout**, senão o próprio check derruba a aplicação.

### Info personalizada

```java
@Component
class AmbienteInfo implements InfoContributor {
    private final Environment env;
    AmbienteInfo(Environment env) { this.env = env; }

    @Override
    public void contribute(Info.Builder builder) {
        builder.withDetail("perfis", env.getActiveProfiles())
               .withDetail("java", Runtime.version().toString());
    }
}
```

Para incluir a versão e o commit no `/info`, gere os metadados de build (`spring-boot:build-info` no plugin Maven) e do git (plugin `git-commit-id`).

### Métricas com Micrometer

O Actuator usa o **Micrometer** como fachada de métricas (como o SLF4J é para logs). Sem configurar nada, você já tem métricas de JVM, CPU, memória, threads, `http.server.requests` (latência e contagem por rota/status) e pools de conexão.

```java
@Service
class PedidoService {
    private final Counter criados;
    private final Timer tempoCriacao;

    PedidoService(MeterRegistry registry) {
        this.criados = Counter.builder("pedidos.criados").tag("canal", "web").register(registry);
        this.tempoCriacao = Timer.builder("pedidos.tempo.criacao").register(registry);
    }

    Pedido criar(CriarPedido dto) {
        return tempoCriacao.record(() -> {
            var p = /* ... */ new Pedido();
            criados.increment();
            return p;
        });
    }
}
```

Leia com `GET /actuator/metrics/pedidos.criados`. Coletar, armazenar, visualizar e alertar (Prometheus, Grafana) fica para a Fase 12. Cuidado com **cardinalidade**: nunca use valores ilimitados (id de usuário, URL completa) como *tag*, pois cada combinação cria uma série nova e estoura a memória.

### Mudando o nível de log em runtime

```bash
curl -X POST localhost:8080/actuator/loggers/br.com.exemplo.pedido \
     -H 'Content-Type: application/json' -d '{"configuredLevel":"DEBUG"}'
```

Útil para investigar um incidente sem reiniciar (e sem esquecer de desfazer depois).

### Segurança do Actuator

| Prática | Como |
| --- | --- |
| Exposição mínima | Lista explícita em `include` |
| Porta separada | `management.server.port=9090`, acessível só pela rede interna |
| Autenticação | Spring Security (Fase 6) protegendo `/actuator/**` exceto sondas |
| Detalhes de saúde | `show-details: when-authorized` |
| Endpoints perigosos | `env`, `heapdump`, `threaddump`, `loggers` só para administradores |

Expor `env` e `heapdump` publicamente é uma das falhas mais comuns e graves em aplicações Spring.

### Mais exemplos na prática

#### Exposição mínima e segura

```yaml
management:
  endpoints:
    web:
      exposure:
        include: health,info,metrics,prometheus     # NUNCA "*" em produção
      base-path: /actuator
  endpoint:
    health:
      show-details: when-authorized                 # detalhes só para quem tem permissão
      probes.enabled: true                          # /health/liveness e /health/readiness
    env.show-values: never                          # não vaza valores de configuração
  server:
    port: 9090                                      # porta separada, não exposta na internet
  info:
    env.enabled: true
    git.mode: full
  metrics:
    tags:
      application: ${spring.application.name}
```

```java
// protegendo o Actuator com Spring Security (Fase 6)
http.authorizeHttpRequests(a -> a
    .requestMatchers(EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class)).permitAll()
    .requestMatchers(EndpointRequest.toAnyEndpoint()).hasRole("ADMIN"));
```

#### Liveness × readiness

```text
/actuator/health/liveness   → a aplicação está viva? (se falha, o orquestrador REINICIA o pod)
/actuator/health/readiness  → pode receber tráfego? (se falha, apenas SAI do balanceador)
```

> Um banco fora do ar **não** deve derrubar a *liveness*: reiniciar o pod não conserta o banco e só piora o problema. Dependências externas pertencem à *readiness*.

```yaml
management:
  endpoint.health.group:
    readiness:
      include: db, redis, diskSpace
    liveness:
      include: livenessState
```

```yaml
# Kubernetes
livenessProbe:
  httpGet: { path: /actuator/health/liveness, port: 9090 }
  initialDelaySeconds: 20
readinessProbe:
  httpGet: { path: /actuator/health/readiness, port: 9090 }
  periodSeconds: 5
```

#### `HealthIndicator` próprio

```java
@Component("gatewayPagamento")
class GatewayPagamentoHealth implements HealthIndicator {

    private final RestClient client;
    GatewayPagamentoHealth(RestClient pagamentoClient) { this.client = pagamentoClient; }

    @Override
    public Health health() {
        long inicio = System.nanoTime();
        try {
            client.get().uri("/ping").retrieve().toBodilessEntity();
            return Health.up()
                .withDetail("latenciaMs", (System.nanoTime() - inicio) / 1_000_000)
                .build();
        } catch (Exception ex) {
            return Health.down(ex).withDetail("mensagem", "gateway inacessível").build();
        }
    }
}
```

```json
GET /actuator/health
{
  "status": "DOWN",
  "components": {
    "db": { "status": "UP", "details": { "database": "PostgreSQL", "validationQuery": "isValid()" } },
    "gatewayPagamento": { "status": "DOWN", "details": { "mensagem": "gateway inacessível" } }
  }
}
```

#### Métricas com Micrometer

```java
@Service
class PedidoMetrics {

    private final Counter criados;
    private final Counter rejeitados;
    private final Timer tempoProcessamento;
    private final DistributionSummary valorPedido;

    PedidoMetrics(MeterRegistry registry) {
        this.criados = Counter.builder("pedidos.criados")
            .description("Pedidos criados com sucesso").tag("canal", "api").register(registry);
        this.rejeitados = Counter.builder("pedidos.rejeitados").register(registry);
        this.tempoProcessamento = Timer.builder("pedidos.processamento")
            .publishPercentiles(0.5, 0.95, 0.99).register(registry);
        this.valorPedido = DistributionSummary.builder("pedidos.valor")
            .baseUnit("BRL").register(registry);
        Gauge.builder("pedidos.fila", this, m -> filaAtual()).register(registry);
    }

    <T> T medir(Supplier<T> acao) { return tempoProcessamento.record(acao); }
    void registrar(BigDecimal valor) { criados.increment(); valorPedido.record(valor.doubleValue()); }
    private double filaAtual() { return 0; }
}
```

```java
@Timed(value = "relatorio.geracao", percentiles = {0.95, 0.99})   // precisa do bean TimedAspect
@Service
class RelatorioService { }

@Bean
TimedAspect timedAspect(MeterRegistry registry) { return new TimedAspect(registry); }
```

> **Cardinalidade alta mata o monitoramento.** Nunca use id de pedido, e-mail ou CPF como *tag*; cada valor distinto vira uma série temporal nova. Use `status`, `canal`, `tipo`.

#### Expondo para o Prometheus

```xml
<dependency>
    <groupId>io.micrometer</groupId>
    <artifactId>micrometer-registry-prometheus</artifactId>
    <scope>runtime</scope>
</dependency>
```

```text
GET /actuator/prometheus

# HELP pedidos_criados_total Pedidos criados com sucesso
# TYPE pedidos_criados_total counter
pedidos_criados_total{application="loja",canal="api"} 128.0
http_server_requests_seconds_count{method="GET",status="200",uri="/api/produtos"} 4210.0
```

```promql
# consultas úteis no Prometheus/Grafana
rate(http_server_requests_seconds_count{status=~"5.."}[5m])                 # taxa de erro
histogram_quantile(0.95, rate(http_server_requests_seconds_bucket[5m]))     # p95 de latência
sum by (uri) (rate(http_server_requests_seconds_count[5m]))                 # tráfego por rota
```

#### `InfoContributor` e dados de build

```java
@Component
class AmbienteInfo implements InfoContributor {
    @Override public void contribute(Info.Builder builder) {
        builder.withDetail("regiao", System.getenv().getOrDefault("REGIAO", "local"))
               .withDetail("iniciadoEm", Instant.now().toString());
    }
}
```

```xml
<plugin>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-maven-plugin</artifactId>
    <executions><execution><goals><goal>build-info</goal></goals></execution></executions>
</plugin>
```

#### Endpoint personalizado

```java
@Component
@Endpoint(id = "filas")
class FilasEndpoint {

    @ReadOperation
    Map<String, Integer> todas() { return Map.of("pedidos", 12, "notas", 0); }

    @ReadOperation
    Integer uma(@Selector String nome) { return todas().getOrDefault(nome, 0); }

    @WriteOperation
    void limpar(String nome) { /* POST /actuator/filas com {"nome":"pedidos"} */ }
}
```

---

### Erros comuns

- `include: "*"` em produção, sem autenticação.
- Banco de dados na *liveness probe* (reinicializações em cascata).
- Health indicator lento ou sem timeout.
- Tags de métrica com alta cardinalidade.
- Esquecer que o `/health` é chamado de segundos em segundos pelo orquestrador.

### Exercícios

1. Exponha `health`, `info`, `metrics` e `loggers` e visite cada um.
2. Crie um `HealthIndicator` que fica `DOWN` quando uma propriedade `app.manutencao=true`, e veja o `/health` mudar.
3. Crie dois contadores e um *timer* e leia os valores em `/actuator/metrics/...`.
4. Mude o log de um pacote para DEBUG via `POST /loggers` e depois volte para INFO.
5. Mova o Actuator para outra porta e prove que ela não responde na porta da API.

## 10. Spring Events: eventos internos

Quando um pedido é criado, várias coisas devem acontecer: baixar estoque, registrar auditoria, avisar o cliente. Se o `PedidoService` chamar todos esses serviços, ele fica acoplado a todos e cresce a cada nova regra. Com **eventos**, ele apenas **anuncia o que aconteceu**, e quem se importa reage.

### O modelo

- **Publicador**: diz "algo aconteceu" (`PedidoCriado`), sem saber quem ouve.
- **Evento**: um objeto imutável com os dados do fato. Use **records** (Fase 1), nomeados no **passado**.
- **Ouvinte (listener)**: reage, sem saber quem publicou.

```java
public record PedidoCriado(Long pedidoId, Long clienteId, BigDecimal total, Instant quando) {}

@Service
class PedidoService {
    private final PedidoRepository repo;
    private final ApplicationEventPublisher eventos;

    PedidoService(PedidoRepository repo, ApplicationEventPublisher eventos) {
        this.repo = repo;
        this.eventos = eventos;
    }

    public Pedido criar(CriarPedido dto) {
        Pedido p = repo.salvar(Pedido.de(dto));
        eventos.publishEvent(new PedidoCriado(p.getId(), p.getClienteId(), p.getTotal(), Instant.now()));
        return p;
    }
}

@Component
class EstoqueListener {
    @EventListener
    void aoCriarPedido(PedidoCriado e) { /* baixa o estoque */ }
}

@Component
class AuditoriaListener {
    @EventListener
    void aoCriarPedido(PedidoCriado e) { /* registra auditoria */ }
}
```

Nenhuma classe nova exige alterar o `PedidoService`: basta criar outro listener. Qualquer objeto pode ser evento (não precisa estender `ApplicationEvent`).

### Detalhes importantes do comportamento padrão

| Característica | Padrão | Consequência |
| --- | --- | --- |
| Execução | **Síncrona**, na mesma thread do publicador | O publicador espera todos os listeners |
| Transação | Mesma do publicador | Falha no listener **desfaz** a transação inteira |
| Exceções | Propagam ao publicador | Um listener quebrado derruba a operação |
| Ordem | Indefinida | Use `@Order` se importar |

```java
@EventListener
@Order(1)
void primeiro(PedidoCriado e) { ... }
```

### Listeners assíncronos

```java
@Configuration
@EnableAsync
class AsyncConfig {

    @Bean
    TaskExecutor eventosExecutor() {
        var ex = new ThreadPoolTaskExecutor();
        ex.setCorePoolSize(4);
        ex.setMaxPoolSize(8);
        ex.setQueueCapacity(100);
        ex.setThreadNamePrefix("evento-");
        return ex;
    }
}

@Component
class NotificacaoListener {
    @Async
    @EventListener
    void aoCriarPedido(PedidoCriado e) { /* e-mail: não precisa bloquear a resposta */ }
}
```

Com `@Async`, o publicador não espera; mas **mudam** as garantias: a exceção não chega ao publicador (trate dentro do listener), não há transação compartilhada e o evento **se perde** se a aplicação cair antes de processar. Aqui entra o limite dos eventos internos (veja abaixo). Com threads virtuais ligadas, o Boot configura um *executor* adequado automaticamente.

### Eventos e transações: `@TransactionalEventListener`

Problema clássico: o pedido é salvo, o evento dispara o e-mail, e **depois** a transação dá *rollback*. O cliente recebeu e-mail de um pedido que não existe. A solução é ouvir o evento **somente após o commit**:

```java
@Component
class NotificacaoListener {

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void depoisDoCommit(PedidoCriado e) {
        // só executa se o pedido realmente foi persistido
    }
}
```

(Fase 5 explica transações em profundidade; guarde esta regra: **efeitos externos à transação, como e-mail, fila e HTTP, pertencem ao `AFTER_COMMIT`**.) Se não houver transação ativa, esse listener, por padrão, **nem executa**; confira a opção `fallbackExecution`.

### Eventos do próprio Spring

O framework publica eventos de ciclo de vida que você pode ouvir:

| Evento | Quando |
| --- | --- |
| `ApplicationStartedEvent` | Contexto criado, antes dos runners |
| `ApplicationReadyEvent` | Aplicação pronta para receber requisições |
| `ApplicationFailedEvent` | Falha na inicialização |
| `ContextClosedEvent` | Início do encerramento |
| `AvailabilityChangeEvent` | Mudança de liveness/readiness |

```java
@EventListener(ApplicationReadyEvent.class)
void pronta() { log.info("Aplicação pronta"); }
```

### Eventos condicionais

```java
@EventListener(condition = "#e.total > 10000")           // expressão SpEL
void pedidoGrande(PedidoCriado e) { ... }
```

Um listener pode **devolver** um novo evento, que será publicado em seguida (encadeamento), mas evite cadeias longas: elas escondem o fluxo.

### Quando NÃO usar eventos internos

| Situação | Melhor alternativa |
| --- | --- |
| Precisa **garantir** que o efeito aconteça, mesmo se o sistema cair | Mensageria durável (Kafka/RabbitMQ, Fase 9) com o padrão *Outbox* |
| Comunicar entre serviços diferentes | Mensageria; eventos do Spring são **só dentro de um processo** |
| Fluxo que precisa de resposta/valor de volta | Chamada direta |
| Regra de negócio central e obrigatória | Chamada explícita: eventos escondem o fluxo |

Eventos internos desacoplam **código**; não são um sistema de mensageria confiável.

### Mais exemplos na prática

#### Evento, publicação e escuta

```java
public record PedidoConfirmado(Long pedidoId, String email, BigDecimal total, Instant em) {}
```

```java
@Service
class PedidoService {

    private final ApplicationEventPublisher eventos;
    private final PedidoRepository repo;

    PedidoService(ApplicationEventPublisher eventos, PedidoRepository repo) {
        this.eventos = eventos; this.repo = repo;
    }

    @Transactional
    public Pedido confirmar(Long id) {
        Pedido p = repo.buscar(id);
        p.confirmar();
        eventos.publishEvent(new PedidoConfirmado(p.getId(), p.getEmail(), p.getTotal(), Instant.now()));
        return p;                                 // o serviço não conhece e-mail, estoque nem relatório
    }
}
```

```java
@Component
class EnviaEmailDeConfirmacao {
    @EventListener
    void ao(PedidoConfirmado e) { /* envia e-mail */ }
}

@Component
class BaixaEstoque {
    @EventListener
    void ao(PedidoConfirmado e) { /* reserva itens */ }
}
```

Para adicionar um novo efeito, cria-se um novo listener. `PedidoService` **não muda**.

#### Síncrono por padrão (e o que isso significa)

```java
@Component
class ListenerLento {
    @EventListener
    void ao(PedidoConfirmado e) throws InterruptedException {
        Thread.sleep(3000);          // o confirmar() do serviço fica 3 s mais lento
    }
}
```

```java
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

```java
@Component
class ListenerAssincrono {
    @Async("eventosExecutor")
    @EventListener
    void ao(PedidoConfirmado e) { /* não bloqueia quem publicou */ }
}
```

Com `@Async`, a exceção do listener **não** volta para quem publicou: trate-a lá dentro (ou registre um `AsyncUncaughtExceptionHandler`).

#### O detalhe que mais gera bug: transação

```java
@Component
class EmailPosCommit {

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    void ao(PedidoConfirmado e) {
        // só roda se a transação REALMENTE foi gravada
        email.enviar(e.email(), "Pedido %d confirmado".formatted(e.pedidoId()));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_ROLLBACK)
    void aoFalhar(PedidoConfirmado e) { metrics.incrementar("pedido.rollback"); }
}
```

```text
Sem AFTER_COMMIT: publica → listener envia e-mail → a transação dá rollback
                  → o pedido não existe, mas o cliente recebeu a confirmação.
```

#### Filtro por condição e ordem entre listeners

```java
@EventListener(condition = "#evento.total > 1000")
void ao(PedidoConfirmado evento) { /* só pedidos acima de mil */ }

@EventListener @Order(1) void primeiro(PedidoConfirmado e) { }
@EventListener @Order(2) void depois(PedidoConfirmado e) { }
```

#### Eventos do próprio ciclo de vida da aplicação

```java
@Component
class CicloDeVida {

    @EventListener(ApplicationReadyEvent.class)
    void pronto() { /* pré-aquecer cache, registrar no service discovery */ }

    @EventListener
    void aoFechar(ContextClosedEvent e) { /* liberar recursos */ }

    @EventListener
    void mudouDisponibilidade(AvailabilityChangeEvent<ReadinessState> e) {
        System.out.println("readiness: " + e.getState());
    }
}
```

#### Encadeando: o listener que publica outro evento

```java
@Component
class Encadeado {
    @EventListener
    NotaFiscalSolicitada ao(PedidoConfirmado e) {
        return new NotaFiscalSolicitada(e.pedidoId());     // o retorno é publicado automaticamente
    }
}
```

#### Onde eventos internos NÃO bastam

| Cenário | Evento do Spring | Mensageria (Fase 9) |
| --- | --- | --- |
| Efeito dentro do mesmo processo | **Sim** | Exagero |
| Precisa sobreviver a um restart | **Não** (some na memória) | **Sim** (durável) |
| Outro serviço precisa saber | Não | **Sim** |
| Precisa de nova tentativa e DLQ | Não | **Sim** |
| Precisa de ordem e replay | Não | **Sim** (Kafka) |

Se o evento **não pode ser perdido**, grave-o no banco na mesma transação e publique depois (padrão *Outbox*, Fase 9).

---

### Erros comuns

- Achar que o listener é assíncrono por padrão (não é).
- Enviar e-mail ou chamar API externa dentro da transação, em vez de `AFTER_COMMIT`.
- Usar eventos para lógica essencial e depois não conseguir seguir o código.
- `@Async` sem configurar um executor e sem tratar exceções (elas somem silenciosamente).
- Eventos mutáveis ou com entidades inteiras (envie dados e ids, não objetos vivos).
- Depender da ordem de execução dos listeners sem `@Order`.

### Exercícios

1. Publique `PedidoCriado` e crie três listeners (estoque, auditoria, notificação) sem alterar o serviço.
2. Faça um listener lançar exceção e observe o efeito no publicador; depois torne-o `@Async` e compare.
3. Imprima o nome da thread em cada caso (síncrono e `@Async`).
4. Ouça `ApplicationReadyEvent` e registre o tempo de subida.
5. Escreva (em texto) por que e-mail de confirmação deve usar `AFTER_COMMIT`, descrevendo o cenário de *rollback*.

## 11. Spring AOP: programação orientada a aspectos

Certas preocupações **cortam** muitas classes: log, medição de tempo, auditoria, transações, segurança, *cache*, retentativas. Copiar esse código em cada método é repetição e polui a regra de negócio. **AOP** permite escrever essa lógica **uma vez** e aplicá-la de fora, declarando *onde*.

O ponto mais importante deste tópico: você já usa AOP o tempo todo sem perceber. `@Transactional`, `@Cacheable`, `@Async`, `@Validated` e a segurança por método (`@PreAuthorize`) são **todos aspectos** implementados por proxies.

### Vocabulário

| Termo | Significado |
| --- | --- |
| **Aspect** | A classe que reúne a lógica transversal |
| **Advice** | O código a executar (e **quando**: antes, depois, ao redor) |
| **Pointcut** | A expressão que diz **em quais métodos** o advice se aplica |
| **Join point** | O ponto de execução interceptado (no Spring AOP, sempre uma chamada de método) |
| **Proxy** | O objeto que o Spring coloca no lugar do seu bean para interceptar as chamadas |
| **Weaving** | O ato de aplicar os aspectos (no Spring, em *runtime* via proxy) |

### Dependência

Use o starter de AOP/AspectJ do seu Boot (`spring-boot-starter-aop` no Boot 3; no Boot 4 o nome mudou para o módulo AspectJ, **confira no Initializr**). Com ele, o `@EnableAspectJAutoProxy` já vem ligado pela auto-configuração.

### Tipos de advice

| Anotação | Executa | Pode alterar resultado? |
| --- | --- | --- |
| `@Before` | Antes do método | Não (mas pode lançar exceção e impedir) |
| `@AfterReturning` | Após retorno normal | Ler o resultado |
| `@AfterThrowing` | Após exceção | Ler a exceção |
| `@After` | Sempre (como um `finally`) | Não |
| `@Around` | **Ao redor**: controla a chamada | **Sim**: decide se chama, altera argumentos e retorno |

`@Around` é o mais poderoso e o mais usado.

### Primeiro aspecto: medir tempo

```java
@Aspect
@Component
class TempoAspect {

    private static final Logger log = LoggerFactory.getLogger(TempoAspect.class);

    @Around("execution(* br.com.exemplo.gestao..*Service.*(..))")
    Object medir(ProceedingJoinPoint pjp) throws Throwable {
        long inicio = System.nanoTime();
        try {
            return pjp.proceed();                          // chama o método real
        } finally {
            long ms = (System.nanoTime() - inicio) / 1_000_000;
            log.info("{} levou {} ms", pjp.getSignature().toShortString(), ms);
        }
    }
}
```

Se você esquecer o `proceed()`, o método **nunca roda**. Se não repassar o retorno, o chamador recebe `null`. Sempre relance as exceções (`throws Throwable`).

### Pointcuts: dizendo *onde*

| Expressão | Casa com |
| --- | --- |
| `execution(* br.com..*Service.*(..))` | Qualquer método de classes `*Service` no pacote e subpacotes |
| `within(br.com.exemplo.pedido..*)` | Todos os métodos de um pacote |
| `@annotation(br.com.exemplo.Auditado)` | Métodos anotados com `@Auditado` |
| `@within(org.springframework.stereotype.Service)` | Classes anotadas com `@Service` |
| `bean(*Repository)` | Beans pelo nome |

Combine com `&&`, `||` e `!`, e **nomeie** os pontos de corte para reaproveitá-los:

```java
@Pointcut("@annotation(auditado)")
void metodosAuditados(Auditado auditado) {}
```

### Aspecto dirigido por anotação (o mais limpo)

Em vez de pointcuts amplos por nome de pacote, crie uma **anotação sua** e aplique onde quiser. Assim, é explícito, no código, quem é afetado.

```java
@Target(METHOD) @Retention(RUNTIME)
public @interface Auditado {
    String acao();
}

@Aspect
@Component
class AuditoriaAspect {

    private final AuditoriaRepository repo;
    AuditoriaAspect(AuditoriaRepository repo) { this.repo = repo; }

    @Around("@annotation(auditado)")
    Object auditar(ProceedingJoinPoint pjp, Auditado auditado) throws Throwable {
        String usuario = /* usuário atual (Fase 6) */ "sistema";
        try {
            Object resultado = pjp.proceed();
            repo.registrar(new Registro(usuario, auditado.acao(), "OK", Instant.now()));
            return resultado;
        } catch (Throwable t) {
            repo.registrar(new Registro(usuario, auditado.acao(), "FALHA: " + t.getMessage(), Instant.now()));
            throw t;
        }
    }
}

@Service
class FuncionarioService {
    @Auditado(acao = "DEMITIR_FUNCIONARIO")
    public void demitir(Long id) { ... }
}
```

### Como funciona por baixo: proxies

O Spring não altera seu código. No passo `postProcessAfterInitialization` do ciclo de vida (tópico 2), ele **substitui o bean** por um **proxy** que intercepta as chamadas:

```
Chamador  →  [ PROXY ]  →  seu bean real
               ↑ • executa os advices antes/depois/ao redor
```

| Tipo de proxy | Quando | Observação |
| --- | --- | --- |
| **JDK dynamic proxy** | O bean implementa interface | Proxy implementa a interface |
| **CGLIB** | Sem interface (o Boot usa por padrão) | Cria uma subclasse; a classe e os métodos não podem ser `final` |

### As armadilhas (leia com atenção)

**1) Auto-invocação (*self-invocation*).** Chamar um método da **mesma classe** passa por `this`, **não pelo proxy**, e o aspecto não executa:

```java
@Service
class RelatorioService {

    public void gerar() {
        enviar();                    // chamada interna: o proxy é CONTORNADO
    }

    @Async                           // não tem efeito quando chamado por gerar()
    @Transactional                   // idem
    public void enviar() { ... }
}
```

O mesmo vale para `@Transactional`, `@Cacheable` e `@Async`. Soluções: mover o método para **outro bean** (a mais limpa), ou injetar a si mesmo (não recomendado).

**2) Só métodos públicos de beans do Spring.** O Spring AOP intercepta chamadas públicas feitas **por fora**, em objetos gerenciados pelo contexto. Objetos criados com `new` não têm proxy.

**3) `final` e `private`.** Classes e métodos `final` não podem ser sobrescritos pelo CGLIB; métodos privados não são interceptados.

**4) Ordem entre aspectos.** Quando vários se aplicam ao mesmo método, use `@Order` para controlar a ordem (menor número = mais externo). Ex.: a transação geralmente deve envolver a auditoria, não o contrário.

**5) Custo.** Cada chamada intermediada tem *overhead* pequeno, mas pointcuts muito amplos (`execution(* *(..))`) interceptam o mundo e deixam tudo lento e difícil de entender.

### Quando usar (e quando não)

| Bom uso | Mau uso |
| --- | --- |
| Log, métricas, tempo | Regra de negócio central escondida num aspecto |
| Auditoria, segurança | Lógica que o leitor precisa **ver** para entender o fluxo |
| Retentativas, cache, transação | "Gambiarra" para evitar um bom design |
| Preocupação repetida em dezenas de classes | Algo usado em 2 lugares: uma chamada simples basta |

Um aspecto é “mágica”: quem lê o serviço não vê o que acontece. Compense com **anotações explícitas** (`@Auditado`) e nomes claros.

### Mais exemplos na prática

#### Um aspecto de auditoria, do zero

```java
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface Auditar { String acao(); }
```

```java
@Aspect
@Component
class AuditoriaAspect {

    private static final Logger log = LoggerFactory.getLogger(AuditoriaAspect.class);

    @Around("@annotation(auditar)")
    Object registrar(ProceedingJoinPoint jp, Auditar auditar) throws Throwable {
        long inicio = System.nanoTime();
        String metodo = jp.getSignature().toShortString();
        try {
            Object resultado = jp.proceed();                      // executa o método original
            log.info("acao={} metodo={} status=OK duracaoMs={}",
                auditar.acao(), metodo, (System.nanoTime() - inicio) / 1_000_000);
            return resultado;
        } catch (Throwable ex) {
            log.warn("acao={} metodo={} status=ERRO causa={}", auditar.acao(), metodo, ex.toString());
            throw ex;                                             // NUNCA engula a exceção
        }
    }
}
```

```java
@Service
class PedidoService {
    @Auditar(acao = "PEDIDO_CANCELADO")
    void cancelar(Long id) { /* … */ }
}
```

#### Os cinco tipos de *advice*

```java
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
    void sempre(JoinPoint jp) { }                               // como o finally

    @Around("camadaDeServico()")
    Object envolvendo(ProceedingJoinPoint jp) throws Throwable { return jp.proceed(); }
}
```

#### Expressões de pointcut mais comuns

| Expressão | Casa com |
| --- | --- |
| `execution(* br.com.loja.service.*.*(..))` | Qualquer método das classes do pacote `service` |
| `execution(public * *(..))` | Qualquer método público |
| `within(br.com.loja.repository..*)` | Tudo dentro do pacote e subpacotes |
| `@annotation(br.com.loja.Auditar)` | Métodos com a anotação |
| `@within(org.springframework.stereotype.Service)` | Métodos de classes anotadas com `@Service` |
| `args(Long, ..)` | Primeiro parâmetro `Long` |
| `bean(*Service)` | Beans cujo nome termina em `Service` |

```java
@Around("execution(* br.com.loja..*(..)) && @annotation(medir) && args(id, ..)")
Object exemplo(ProceedingJoinPoint jp, Medir medir, Long id) throws Throwable { return jp.proceed(); }
```

#### Lendo e alterando argumentos

```java
@Aspect
@Component
class MascaraAspect {

    @Around("@annotation(MascararLog)")
    Object mascarar(ProceedingJoinPoint jp) throws Throwable {
        Object[] args = jp.getArgs();
        Object[] paraLog = Arrays.stream(args)
            .map(a -> a instanceof String s && s.contains("@") ? "***@***" : a)
            .toArray();
        LoggerFactory.getLogger(jp.getTarget().getClass()).debug("args={}", Arrays.toString(paraLog));
        return jp.proceed(args);                 // proceed(args) permitiria alterar os argumentos
    }
}
```

#### Nova tentativa com `@Around`

```java
@Documented @Retention(RetentionPolicy.RUNTIME) @Target(ElementType.METHOD)
public @interface Tentar { int vezes() default 3; long esperaMs() default 200; }
```

```java
@Aspect
@Component
class RetryAspect {

    @Around("@annotation(tentar)")
    Object executar(ProceedingJoinPoint jp, Tentar tentar) throws Throwable {
        Throwable ultima = null;
        for (int i = 1; i <= tentar.vezes(); i++) {
            try { return jp.proceed(); }
            catch (ServicoIndisponivel ex) {                     // só falhas transitórias
                ultima = ex;
                Thread.sleep(tentar.esperaMs() * (long) Math.pow(2, i - 1));   // backoff exponencial
            }
        }
        throw ultima;
    }
}
```

Para produção, prefira o **Resilience4j** ou o **Spring Retry**, que já tratam *jitter*, métricas e circuito aberto.

#### A armadilha da auto-invocação

```java
@Service
class RelatorioService {

    public void gerarTudo() {
        gerarUm();            // chamada interna: NÃO passa pelo proxy → @Auditar e @Transactional IGNORADOS
    }

    @Auditar(acao = "RELATORIO")
    @Transactional
    public void gerarUm() { }
}
```

Saídas possíveis:

```java
// 1) mover o método anotado para outro bean (melhor)
@Service class RelatorioItemService { @Transactional public void gerarUm() { } }

// 2) injetar a si mesmo (funciona, mas é um cheiro de projeto)
@Service
class RelatorioService {
    @Lazy private final RelatorioService self;
    RelatorioService(@Lazy RelatorioService self) { this.self = self; }
    public void gerarTudo() { self.gerarUm(); }
}
```

#### Vendo o proxy

```java
@Component
class ProvaDoProxy implements ApplicationRunner {
    private final PedidoService service;
    ProvaDoProxy(PedidoService service) { this.service = service; }

    @Override public void run(ApplicationArguments args) {
        System.out.println(service.getClass().getName());
        // br.com.loja.PedidoService$$SpringCGLIB$$0   ← não é a sua classe, é o proxy
        System.out.println(AopUtils.isCglibProxy(service) + " / " + AopUtils.isJdkDynamicProxy(service));
    }
}
```

| Tipo de proxy | Quando | Limitação |
| --- | --- | --- |
| **JDK dynamic proxy** | O bean implementa interface | Só métodos da interface |
| **CGLIB** (padrão no Boot) | Sem interface | Não intercepta `private`, `static` nem `final` |

#### Aspectos que você já usava sem saber

```java
@Transactional      // abre/fecha transação em volta do método
@Cacheable          // consulta o cache antes de executar
@Async              // executa em outra thread
@PreAuthorize       // checa permissão antes (Fase 6)
@Timed              // mede o tempo (Actuator)
@Retryable          // repete em caso de falha
```

Todas seguem a mesma mecânica: anotação → proxy → *advice*. Entender AOP é entender por que elas às vezes "não funcionam".

---

### Erros comuns

- Esquecer `proceed()` ou o `return` no `@Around`.
- Achar que `@Transactional`/`@Async` funcionam em chamada interna da mesma classe.
- Pointcut abrangente demais, que intercepta beans de infraestrutura e quebra a aplicação.
- Aspecto que engole exceções.
- Esperar que AOP funcione em `new Classe()`.
- Colocar lógica pesada no aspecto sem pensar no desempenho.

### Exercícios

1. Implemente o `TempoAspect` e compare os tempos dos métodos de serviço nos logs.
2. Crie a anotação `@Auditado` e o aspecto, registrando sucesso e falha, e aplique a três métodos.
3. Reproduza a **auto-invocação** com `@Auditado` chamado de dentro da classe, comprove que não executa e corrija movendo o método para outro bean.
4. Imprima `bean.getClass()` de um serviço com aspecto e observe o sufixo `$$SpringCGLIB$$`.
5. Crie dois aspectos no mesmo método e prove o efeito de `@Order` pela ordem dos logs.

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
**Usa:** tópicos 3 e 4.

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
**Usa:** tópicos 1 e 2.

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
**Usa:** tópico 7.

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
**Usa:** tópicos 4 e 5.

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
**Usa:** tópicos 4 e 6.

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
**Usa:** tópico 8.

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
**Usa:** tópico 1.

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
**Usa:** tópico 5.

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
**Usa:** tópico 4.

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
**Usa:** tópico 10.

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
**Usa:** tópico 11.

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
**Usa:** tópicos 9, 10 e 11.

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
