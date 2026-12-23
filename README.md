# Spring Boot Estudos

Site de estudos em português sobre **Spring Boot**, cobrindo as **Fases 4 a 6** da trilha Java Backend:

| Fase | Tema | Aulas |
| --- | --- | --- |
| 4 | Spring Framework e Spring Boot | 17 |
| 5 | Banco de dados e persistência | 20 |
| 6 | Segurança de aplicações | 16 |

Cada aula traz teoria, blocos de código **com o nome do arquivo**, anotação linha a linha, caixas de analogia, definição, aviso e bastidores, diagramas de fluxo e um **quiz interativo** que corrige na hora. Cada fase tem ainda uma **Prática guiada** com 12 exercícios resolvidos em cinco níveis de dificuldade, e termina com um **projeto integrador** e um **checklist de domínio** (as marcações ficam salvas no navegador).

O layout segue o padrão de documentações técnicas: menu lateral por fase, índice "Nesta página", blocos de código com botão de copiar, busca (`Ctrl K` ou `/`), tema claro/escuro, trilha de navegação (breadcrumbs) e navegação anterior/próxima. O ícone de paleta no topo alterna o **estilo visual**: Híbrido (padrão: React + NestJS + Next.js), React (ciano), NestJS (vermelho) ou Next.js (monocromático). A escolha fica salva no navegador.

> **Aviso:** o texto foi escrito sem compilar nem executar os exemplos. Nomes de *starters*, propriedades e APIs do Spring Boot 4 podem mudar; confira na [documentação oficial](https://docs.spring.io/spring-boot/) e no [Spring Initializr](https://start.spring.io).

## Estrutura

```text
content/            texto-fonte em Markdown (um arquivo por fase)
site/assets/        CSS e JavaScript do site
build.mjs           gerador estático (Node.js)
docs/               site gerado (publicado pelo GitHub Pages)
```

## Rodando localmente

Requer Node.js 20 ou superior.

```bash
npm install
npm run build      # gera a pasta docs/
npm run serve      # abre em http://localhost:8080
```

## Editando o conteúdo

1. Altere o Markdown em `content/fase-N.md`. Cada título `## ` vira uma página.
2. Rode `npm run build` e confira em `docs/`.
3. Faça o commit incluindo a pasta `docs/`.

Convenções do Markdown: títulos de tópico no formato `## N. Título: subtítulo` (o texto antes dos dois pontos vira o nome no menu), `###` e `####` para subseções, blocos de código com linguagem (`java`, `sql`, `yaml`, `bash`, `xml`, `json`, `properties`, `text`) e `- [ ]` para itens de checklist.

## Publicação

O site é estático. No GitHub: **Settings → Pages → Deploy from a branch → `main` → `/docs`**.

### Vercel

O repositório tem um `vercel.json` que desliga a detecção automática de framework (o site **não** usa Next.js) e publica a pasta `docs/`. Se o projeto na Vercel já foi criado com o preset *Next.js*, vá em **Settings → General → Framework Preset** e escolha **Other**; o `vercel.json` já define o comando de build (`SITE_BASE=/ npm run build`) e o diretório de saída (`docs`).
