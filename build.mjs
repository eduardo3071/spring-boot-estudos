// Gerador do site estático: lê content/fase-N.md e escreve docs/.
// Uso: npm run build
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import MarkdownIt from 'markdown-it';
import taskLists from 'markdown-it-task-lists';
import container from 'markdown-it-container';
import hljs from 'highlight.js/lib/core';
import java from 'highlight.js/lib/languages/java';
import sql from 'highlight.js/lib/languages/sql';
import yaml from 'highlight.js/lib/languages/yaml';
import bash from 'highlight.js/lib/languages/bash';
import properties from 'highlight.js/lib/languages/properties';
import xml from 'highlight.js/lib/languages/xml';
import json from 'highlight.js/lib/languages/json';

hljs.registerLanguage('java', java);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('properties', properties);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('json', json);

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = join(ROOT, 'docs');
const REPO = 'https://github.com/eduardo3071/spring-boot-estudos';
const SITE_NAME = 'Spring Boot Estudos';
const UPDATED = '2026-12-20';
// Prefixo absoluto só para a página 404 (GitHub Pages: /spring-boot-estudos/; Vercel/domínio próprio: SITE_BASE=/)
const BASE = process.env.SITE_BASE || '/spring-boot-estudos/';

const PHASES = [
  {
    n: 4, file: 'content/fase-4.md', slug: 'fase-4',
    short: 'Spring Framework e Spring Boot',
    blurb: 'Abra a caixa-preta do Spring: injeção de dependência, beans, auto-configuração, MVC, validação, perfis, Actuator, eventos e AOP.',
    tags: ['IoC e DI', 'Auto-configuração', 'MVC e REST', 'Actuator', 'AOP']
  },
  {
    n: 5, file: 'content/fase-5.md', slug: 'fase-5',
    short: 'Banco de dados e persistência',
    blurb: 'SQL e modelagem, PostgreSQL, JDBC, JPA, Hibernate, Spring Data, migrations com Flyway e cache com Redis.',
    tags: ['SQL', 'PostgreSQL', 'JPA/Hibernate', 'Flyway', 'Redis']
  },
  {
    n: 6, file: 'content/fase-6.md', slug: 'fase-6',
    short: 'Segurança de aplicações',
    blurb: 'Spring Security, BCrypt, JWT, OAuth 2.0, OpenID Connect, RBAC, CORS e CSRF, segurança de APIs e OWASP.',
    tags: ['Spring Security', 'JWT', 'OAuth 2.0 / OIDC', 'RBAC', 'OWASP']
  }
];

/* ------------------------------------------------------------------ utils */

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const slugify = (s) => strip(s).toLowerCase().replace(/[`'"’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');


/* ----------------------------------------------------- quiz e anotações */

/** ```quiz
 *  P: pergunta
 *  - alternativa errada
 *  + alternativa certa
 *  > explicação mostrada depois de responder
 */
let MD_INLINE = (t) => esc(t);

function renderQuiz(fonte) {
  const perguntas = [];
  let atual = null;
  for (const linha of fonte.split('\n')) {
    const l = linha.trim();
    if (!l) continue;
    if (/^P:/i.test(l)) { atual = { q: l.slice(2).trim(), alts: [], fb: '' }; perguntas.push(atual); }
    else if (!atual) continue;
    else if (l.startsWith('+')) atual.alts.push({ txt: l.slice(1).trim(), ok: true });
    else if (l.startsWith('-')) atual.alts.push({ txt: l.slice(1).trim(), ok: false });
    else if (l.startsWith('>')) atual.fb += (atual.fb ? ' ' : '') + l.slice(1).trim();
  }
  if (!perguntas.length) return '';
  const letras = 'ABCDEFGH';
  const corpo = perguntas.map((p, i) => {
    const alts = p.alts.map((a, k) =>
      `<button class="q-alt" type="button" data-ok="${a.ok ? 1 : 0}"><span class="q-letra">${letras[k]}</span><span>${MD_INLINE(a.txt)}</span></button>`).join('');
    return `<li class="q-item"><p class="q-pergunta"><span>${MD_INLINE(p.q)}</span></p><div class="q-alts">${alts}</div>` +
      `<p class="q-fb" hidden>${MD_INLINE(p.fb)}</p></li>`;
  }).join('');
  return `<section class="quiz" aria-label="Quiz"><div class="quiz-cab"><h2 id="quiz">Quiz: teste o que entendeu<a class="anchor" href="#quiz">#</a></h2>` +
    `<p class="quiz-sub">${perguntas.length} perguntas. Clique na alternativa que você acha certa.</p></div>` +
    `<ol class="q-lista">${corpo}</ol><p class="quiz-placar" hidden></p></section>\n`;
}

/** ```anotacao
 *  3-5: o que essas linhas fazem
 *  9: ...
 */
function renderAnotacao(fonte) {
  const itens = fonte.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^([\d\s,–-]+|[^:]{1,28}):\s*(.*)$/);
    if (!m) return `<li><span class="an-txt">${MD_INLINE(l)}</span></li>`;
    return `<li><span class="an-ln">${esc(m[1].trim())}</span><span class="an-txt">${MD_INLINE(m[2])}</span></li>`;
  }).join('');
  return `<div class="anotacao"><p class="an-t">Linha a linha</p><ul>${itens}</ul></div>\n`;
}

/* --------------------------------------------------------------- markdown */

function makeMd() {
  const md = new MarkdownIt({ html: false, linkify: true, typographer: false, breaks: false });
  md.use(taskLists, { enabled: true, label: true });
  MD_INLINE = (t) => md.renderInline(String(t));

  const CAIXAS = {
    analogia:  { icone: '🔎', rotulo: 'Analogia' },
    definicao: { icone: '📖', rotulo: 'Definição' },
    dica:      { icone: '💡', rotulo: 'Dica' },
    aviso:     { icone: '⚠️', rotulo: 'Atenção' },
    erro:      { icone: '🚫', rotulo: 'Erro comum' },
    nota:      { icone: '📌', rotulo: 'Nota' },
    mapa:      { icone: '🗺️', rotulo: 'Mapa mental' },
    bastidor:  { icone: '🔬', rotulo: 'Nos bastidores' }
  };
  for (const [nome, cfg] of Object.entries(CAIXAS)) {
    md.use(container, nome, {
      render(tokens, idx) {
        if (tokens[idx].nesting === 1) {
          const titulo = tokens[idx].info.trim().slice(nome.length).trim() || cfg.rotulo;
          return `<aside class="box box-${nome}"><p class="box-title"><span class="box-ico" aria-hidden="true">${cfg.icone}</span>${MD_INLINE(titulo)}</p><div class="box-body">\n`;
        }
        return '</div></aside>\n';
      }
    });
  }

  // :::fluxo  — etapas encadeadas; cada item de lista vira um passo "Rótulo | detalhe"
  md.use(container, 'fluxo', {
    render(tokens, idx) {
      if (tokens[idx].nesting !== 1) return '';
      let i = idx + 1, bruto = [];
      while (i < tokens.length && !(tokens[i].type === 'container_fluxo_close')) {
        if (tokens[i].type === 'inline') { bruto.push(tokens[i].content); tokens[i].children = []; tokens[i].content = ''; }
        tokens[i].hidden = true; i++;
      }
      const passos = bruto.join('\n').split('\n').map((x) => x.trim()).filter(Boolean);
      const titulo = tokens[idx].info.trim().slice(5).trim();
      const html = passos.map((p, k) => {
        const [rotulo, detalhe = ''] = p.split('|').map((x) => x.trim());
        return (k ? '<span class="fl-seta" aria-hidden="true">→</span>' : '') +
          `<span class="fl-passo"><strong>${esc(rotulo)}</strong>${detalhe ? `<small>${esc(detalhe)}</small>` : ''}</span>`;
      }).join('');
      return `<div class="fluxo">${titulo ? `<p class="fluxo-t">${esc(titulo)}</p>` : ''}<div class="fluxo-l">${html}</div></div>\n`;
    }
  });

  md.renderer.rules.fence = (tokens, idx) => {
    const t = tokens[idx];
    const info = (t.info || '').trim();
    const lang = info.split(/\s+/)[0].toLowerCase();
    if (lang === 'quiz') return renderQuiz(t.content);
    if (lang === 'anotacao') return renderAnotacao(t.content);
    const alias = { html: 'xml', yml: 'yaml', sh: 'bash', shell: 'bash', props: 'properties' }[lang] || lang;
    let body;
    if (alias && hljs.getLanguage(alias)) {
      body = hljs.highlight(t.content.replace(/\n$/, ''), { language: alias, ignoreIllegals: true }).value;
    } else {
      body = esc(t.content.replace(/\n$/, ''));
    }
    const label = lang && lang !== 'text' ? lang : 'texto';
    const tituloArq = (info.match(/title="([^"]+)"/) || [])[1];
    const nLinhas = t.content.replace(/\n$/, '').split('\n').length;
    const cabecalho = tituloArq
      ? `<span class="code-file" title="${esc(tituloArq)}">${esc(tituloArq)}</span><span class="code-lang">${esc(label)}</span><span class="code-n">${nLinhas} linhas</span>`
      : `<span class="code-lang">${esc(label)}</span>`;
    return `<div class="code${tituloArq ? ' com-arquivo' : ''}" data-lang="${esc(label)}"><div class="code-head">${cabecalho}` +
      `<button class="copy" type="button" aria-label="Copiar código">Copiar</button></div>` +
      `<pre><code class="hljs language-${esc(alias || 'text')}">${body}</code></pre></div>\n`;
  };
  md.renderer.rules.table_open = () => '<div class="table-wrap"><table>\n';
  md.renderer.rules.table_close = () => '</table></div>\n';

  const defLink = md.renderer.rules.link_open || ((tokens, idx, o, e, self) => self.renderToken(tokens, idx, o));
  md.renderer.rules.link_open = (tokens, idx, o, env, self) => {
    const href = tokens[idx].attrGet('href') || '';
    if (/^https?:/.test(href)) {
      tokens[idx].attrSet('target', '_blank');
      tokens[idx].attrSet('rel', 'noopener noreferrer');
    }
    return defLink(tokens, idx, o, env, self);
  };
  return md;
}

const inlineText = (tok) => (tok.children || []).filter((c) => c.type === 'text' || c.type === 'code_inline').map((c) => c.content).join('');

/** Renderiza um trecho de markdown. shift: quanto subir/descer o nível dos títulos. */
function renderBody(md, src, shift) {
  const tokens = md.parse(src, {});
  const Token = md.parse('x', {})[0].constructor;
  const toc = [];
  const sections = [];
  const used = new Set();
  let cur = { h: '', id: '', text: [] };
  sections.push(cur);
  let firstPara = '';

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type === 'heading_open') {
      const inline = tokens[i + 1];
      const level = Math.max(2, parseInt(t.tag.slice(1), 10) + shift);
      const text = inlineText(inline);
      let id = slugify(text) || 'secao';
      let k = 2;
      const base = id;
      while (used.has(id)) id = `${base}-${k++}`;
      used.add(id);
      t.tag = `h${level}`;
      const closeIdx = i + 2;
      tokens[closeIdx].tag = `h${level}`;
      t.attrSet('id', id);
      const anchor = new Token('html_inline', '', 0);
      anchor.content = `<a class="anchor" href="#${id}" aria-label="Link para esta seção">#</a>`;
      inline.children.push(anchor);
      if (level <= 3) toc.push({ level, id, text });
      if (level <= 3) {
        cur = { h: text, id, text: [] };
        sections.push(cur);
      }
    } else if (t.type === 'inline' && !(tokens[i - 1] && tokens[i - 1].type === 'heading_open')) {
      cur.text.push(inlineText(t));
      if (!firstPara && tokens[i - 1] && tokens[i - 1].type === 'paragraph_open') firstPara = inlineText(t);
    } else if (t.type === 'fence') {
      cur.text.push(t.content);
    }
  }
  // caixas "Armadilhas" e "Desafios" (estilo react.dev): envolve a seção até o próximo h2
  const kindOf = (txt) => (/^erros comuns/i.test(txt) ? 'pitfall' : /^exerc[ií]cios/i.test(txt) ? 'challenges' : null);
  for (let i = tokens.length - 1; i >= 0; i--) {
    const t = tokens[i];
    if (t.type !== 'heading_open' || t.tag !== 'h2') continue;
    const kind = kindOf(inlineText(tokens[i + 1]));
    if (!kind) continue;
    let end = tokens.length;
    for (let j = i + 3; j < tokens.length; j++) {
      const boxOpen = tokens[j].type === 'html_block' && tokens[j].content.startsWith('<section class="box');
      if (boxOpen || (tokens[j].type === 'heading_open' && (tokens[j].tag === 'h2' || tokens[j].tag === 'h1'))) { end = j; break; }
    }
    const close = new Token('html_block', '', 0); close.content = '</section>\n';
    const open = new Token('html_block', '', 0); open.content = `<section class="box ${kind}">\n`;
    tokens.splice(end, 0, close);
    tokens.splice(i, 0, open);
  }
  return { html: md.renderer.render(tokens, md.options, {}), toc, sections, firstPara };
}

/* ----------------------------------------------------------- split de fase */

function parsePhase(cfg) {
  let raw = readFileSync(join(ROOT, cfg.file), 'utf8').replace(/\r\n/g, '\n');
  const lines = raw.split('\n');
  let h1 = '';
  const blocks = []; // {title, lines}
  let cur = { title: null, lines: [] };
  let fence = false;
  for (const line of lines) {
    if (/^```/.test(line)) fence = !fence;
    if (!fence && /^# /.test(line) && !h1) { h1 = line.slice(2).trim(); continue; }
    if (!fence && /^## /.test(line)) {
      blocks.push(cur);
      cur = { title: line.slice(3).trim(), lines: [] };
      continue;
    }
    cur.lines.push(line);
  }
  blocks.push(cur);

  // remove a linha de autoria (data · @nome) e separadores soltos
  const clean = (ls) => ls.filter((l) => !/^[A-Z][a-z]{2} \d{1,2}, \d{4} · @/.test(l.trim())).join('\n').replace(/\n-{3,}\s*$/g, '').replace(/^\s*\n/, '').trim() + '\n';

  const lead = clean(blocks[0].lines);
  const sectionsRaw = blocks.slice(1);
  const topics = [];
  let intro = null;
  let pratica = null;
  let projeto = null;
  let checklist = null;
  for (const b of sectionsRaw) {
    const body = clean(b.lines);
    const m = b.title.match(/^(\d+)\.\s+(.*)$/);
    if (m) {
      const full = m[2];
      const short = full.split(':')[0].trim();
      const num = parseInt(m[1], 10);
      topics.push({ kind: 'topic', num, title: full, short, slug: `${String(num).padStart(2, '0')}-${slugify(short)}`, body });
    } else if (/^Prática guiada/i.test(b.title)) {
      pratica = { kind: 'practice', title: b.title, short: 'Prática guiada', slug: 'pratica', body };
    } else if (/^Projeto integrador/i.test(b.title)) {
      projeto = { kind: 'project', title: b.title, short: 'Projeto integrador', slug: 'projeto-integrador', body };
    } else if (/^Checklist/i.test(b.title)) {
      checklist = { kind: 'checklist', title: b.title, short: 'Checklist de domínio', slug: 'checklist', body };
    } else {
      intro = { title: b.title, body };
    }
  }
  return { cfg, h1, lead, intro, topics, pratica, projeto, checklist };
}

/* ---------------------------------------------------------------- template */

const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%2314171c'/%3E%3Cellipse cx='16' cy='16' rx='11' ry='4.6' fill='none' stroke='%2358c4dc' stroke-width='1.6' transform='rotate(-30 16 16)'/%3E%3Cpath d='M10 21c7 1.8 12-1.6 12-9.5-5.2.8-8.6 3.4-8.6 6.6' fill='none' stroke='%23ff4d73' stroke-width='2.4' stroke-linecap='round'/%3E%3C/svg%3E";
const LOGO = `<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect width="32" height="32" rx="9" class="lg-bg"/><ellipse cx="16" cy="16" rx="11" ry="4.6" fill="none" class="lg-orbit" stroke-width="1.6" transform="rotate(-30 16 16)"/><path d="M10 21c7 1.8 12-1.6 12-9.5-5.2.8-8.6 3.4-8.6 6.6" fill="none" class="lg-leaf" stroke-width="2.4" stroke-linecap="round"/></svg>`;

function sidebarHtml(phases, root, currentUrl) {
  const home = `<a class="side-link home${currentUrl === 'index.html' ? ' active' : ''}" href="${root}index.html">Início</a>`;
  const groups = phases.map((p) => {
    const base = `${p.cfg.slug}/`;
    const items = [
      { url: `${base}index.html`, label: 'Visão geral' },
      ...p.topics.map((t) => ({ url: `${base}${t.slug}.html`, label: `${t.num}. ${t.short}` })),
      ...(p.pratica ? [{ url: `${base}${p.pratica.slug}.html`, label: p.pratica.short }] : []),
      ...(p.projeto ? [{ url: `${base}${p.projeto.slug}.html`, label: p.projeto.short }] : []),
      ...(p.checklist ? [{ url: `${base}${p.checklist.slug}.html`, label: p.checklist.short }] : [])
    ];
    const open = items.some((i) => i.url === currentUrl);
    const lis = items.map((i) => `<li><a class="side-link${i.url === currentUrl ? ' active' : ''}" href="${root}${i.url}">${esc(i.label)}</a></li>`).join('');
    return `<details class="group"${open ? ' open' : ''}><summary><span class="g-num">Fase ${p.cfg.n}</span><span class="g-title">${esc(p.cfg.short)}</span></summary><ul>${lis}</ul></details>`;
  }).join('');
  return `${home}${groups}`;
}

function layout({ root, url, title, description, sidebar, main, toc, prev, next, sourceFile, hero, kind }) {
  const tocHtml = toc && toc.length
    ? `<aside class="toc" aria-label="Nesta página"><div class="toc-in"><p class="toc-title">Nesta página</p><ul>${toc.map((t) => `<li class="l${t.level}"><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ul></div></aside>`
    : '<aside class="toc"></aside>';
  const nav = (prev || next)
    ? `<nav class="pager" aria-label="Navegação entre páginas">${prev ? `<a class="prev" href="${root}${prev.url}"><span>Anterior</span><strong>${esc(prev.label)}</strong></a>` : '<span></span>'}${next ? `<a class="next" href="${root}${next.url}"><span>Próxima</span><strong>${esc(next.label)}</strong></a>` : '<span></span>'}</nav>`
    : '';
  const src = sourceFile ? `<a class="edit" href="${REPO}/blob/main/${sourceFile}" target="_blank" rel="noopener">Ver o texto-fonte no GitHub</a>` : '';
  const fullTitle = url === 'index.html' ? `${SITE_NAME}: Spring Boot do núcleo à segurança` : `${title} · ${SITE_NAME}`;
  return `<!doctype html>
<html lang="pt-BR" data-root="${root}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="${FAVICON}">
<script>try{var d=document.documentElement,t=localStorage.getItem('theme'),y=localStorage.getItem('style');if(t)d.dataset.theme=t;d.dataset.style=y||'hibrido';}catch(e){document.documentElement.dataset.style='hibrido';}</script>
<link rel="stylesheet" href="${root}assets/style.css">
</head>
<body>
<a class="skip" href="#conteudo">Pular para o conteúdo</a>
<header class="top">
  <button class="icon-btn menu-btn" type="button" aria-label="Abrir menu" aria-controls="sidebar"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
  <a class="brand" href="${root}index.html"><span class="mark">${LOGO}</span><span class="brand-t">Spring Boot <b>Estudos</b></span></a>
  <nav class="top-links" aria-label="Fases">${PHASES.map((p) => `<a href="${root}${p.slug}/index.html">Fase ${p.n}</a>`).join('')}</nav>
  <button class="search-btn" type="button" aria-label="Buscar"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>Buscar</span><kbd>Ctrl K</kbd></button>
  <button class="icon-btn theme-btn" type="button" aria-label="Alternar tema"><svg class="i-sun" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg><svg class="i-moon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></button>
  <div class="style-pick"><button class="icon-btn style-btn" type="button" aria-label="Escolher estilo visual" aria-haspopup="true" aria-expanded="false"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="1.2"/><circle cx="17.5" cy="10.5" r="1.2"/><circle cx="8.5" cy="7.5" r="1.2"/><circle cx="6.5" cy="12.5" r="1.2"/><path d="M12 22a10 10 0 1 1 10-10c0 2.8-2 3.5-4 3.5h-2a2 2 0 0 0-1.4 3.4c.6.7.2 3.1-2.6 3.1z"/></svg></button>
    <ul class="style-menu" hidden role="menu"><li class="sm-title">Estilo visual</li>
      <li><button type="button" data-style="hibrido" role="menuitemradio"><b>Híbrido</b><small>React + NestJS + Next.js</small></button></li>
      <li><button type="button" data-style="react" role="menuitemradio"><b>React</b><small>react.dev: ciano</small></button></li>
      <li><button type="button" data-style="nest" role="menuitemradio"><b>NestJS</b><small>docs.nestjs.com: vermelho</small></button></li>
      <li><button type="button" data-style="next" role="menuitemradio"><b>Next.js</b><small>nextjs.org/docs: monocromático</small></button></li>
    </ul></div>
  <a class="icon-btn gh" href="${REPO}" target="_blank" rel="noopener" aria-label="Repositório no GitHub"><svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor"><path d="M12 .5A11.5 11.5 0 0 0 .5 12c0 5.1 3.3 9.4 7.9 10.9.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A11.5 11.5 0 0 0 23.5 12 11.5 11.5 0 0 0 12 .5z"/></svg></a>
</header>
<div class="shell">
  <aside class="sidebar" id="sidebar" aria-label="Menu"><nav>${sidebar}</nav></aside>
  <div class="scrim"></div>
  <main class="main" id="conteudo">
    <article class="doc" data-kind="${kind || ''}">
${hero || ''}
${main}
      <footer class="doc-foot">${src}<span class="upd">Atualizado em ${UPDATED.split('-').reverse().join('/')}</span></footer>
${nav}
    </article>
  </main>
  ${tocHtml}
</div>
<div class="search-modal" hidden role="dialog" aria-modal="true" aria-label="Buscar na documentação">
  <div class="sm-box">
    <div class="sm-in"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" placeholder="Buscar: BCrypt, @Transactional, CORS, JOIN…" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div>
    <ul class="sm-res" role="listbox"></ul>
    <p class="sm-hint">Use ↑ ↓ para navegar e Enter para abrir.</p>
  </div>
</div>
<script src="${root}assets/app.js" defer></script>
</body>
</html>
`;
}

/* ------------------------------------------------------------------- build */

function heroHtml({ eyebrow, title, lead, crumbs }) {
  const bc = crumbs && crumbs.length
    ? `<nav class="crumbs" aria-label="Trilha de navegação">${crumbs.map((c, i) => (c.url && i < crumbs.length - 1 ? `<a href="${c.url}">${esc(c.label)}</a>` : `<span>${esc(c.label)}</span>`)).join('<i>/</i>')}</nav>`
    : '';
  return `<header class="hero-doc">${bc}<p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(title)}</h1>${lead ? `<p class="lead">${esc(lead)}</p>` : ''}</header>`;
}

function main() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  cpSync(join(ROOT, 'site', 'assets'), join(OUT, 'assets'), { recursive: true });
  writeFileSync(join(OUT, '.nojekyll'), '');

  const md = makeMd();
  const phases = PHASES.map(parsePhase);

  // sequência global para anterior/próxima
  const seq = [];
  for (const p of phases) {
    seq.push({ url: `${p.cfg.slug}/index.html`, label: `Fase ${p.cfg.n}: visão geral` });
    for (const t of p.topics) seq.push({ url: `${p.cfg.slug}/${t.slug}.html`, label: `${t.num}. ${t.short}` });
    if (p.pratica) seq.push({ url: `${p.cfg.slug}/${p.pratica.slug}.html`, label: p.pratica.short });
    if (p.projeto) seq.push({ url: `${p.cfg.slug}/${p.projeto.slug}.html`, label: p.projeto.short });
    if (p.checklist) seq.push({ url: `${p.cfg.slug}/${p.checklist.slug}.html`, label: `Fase ${p.cfg.n}: ${p.checklist.short}` });
  }
  const around = (url) => {
    const i = seq.findIndex((s) => s.url === url);
    return { prev: seq[i - 1], next: seq[i + 1] };
  };

  const index = [];
  const pagesOut = [];
  const addIndex = (pageTitle, phaseLabel, url, sections) => {
    for (const s of sections) {
      const text = s.text.join(' ').replace(/\s+/g, ' ').trim();
      if (!text && !s.h) continue;
      index.push({ p: pageTitle, f: phaseLabel, h: s.h, u: s.id ? `${url}#${s.id}` : url, t: text });
    }
  };

  for (const ph of phases) {
    const { cfg } = ph;
    const sidebarFor = (url) => sidebarHtml(phases, '../', url);

    // --- página de visão geral da fase
    {
      const url = `${cfg.slug}/index.html`;
      // a frase de abertura vira lead; o resto é o corpo
      const leadPara = ph.lead.trim();
      const body = renderBody(md, ph.intro ? `## ${ph.intro.title}\n\n${ph.intro.body}` : '', 0);
      const cards = ph.topics.map((t) => `<a class="card" href="${t.slug}.html"><span class="card-n">${t.num}</span><span class="card-t">${esc(t.short)}</span><span class="card-d">${esc(t.title.includes(':') ? t.title.split(':').slice(1).join(':').trim() : '')}</span></a>`).join('')
        + (ph.pratica ? `<a class="card proj" href="${ph.pratica.slug}.html"><span class="card-n">▶</span><span class="card-t">Prática guiada</span><span class="card-d">Exercícios resolvidos, do nível 1 ao 5</span></a>` : '')
        + (ph.projeto ? `<a class="card proj" href="${ph.projeto.slug}.html"><span class="card-n">★</span><span class="card-t">Projeto integrador</span><span class="card-d">${esc(ph.projeto.title.split(':').slice(1).join(':').trim())}</span></a>` : '')
        + (ph.checklist ? `<a class="card proj" href="${ph.checklist.slug}.html"><span class="card-n">✓</span><span class="card-t">Checklist de domínio</span><span class="card-d">Confirme que você domina a fase</span></a>` : '');
      const mainHtml = `<div class="lead-box">${md.renderInline(leadPara)}</div>\n<h2 id="topicos">Tópicos desta fase<a class="anchor" href="#topicos">#</a></h2>\n<div class="cards">${cards}</div>\n${body.html}`;
      const toc = [{ level: 2, id: 'topicos', text: 'Tópicos desta fase' }, ...body.toc];
      const { prev, next } = around(url);
      mkdirSync(join(OUT, cfg.slug), { recursive: true });
      writeFileSync(join(OUT, url), layout({
        root: '../', url, title: ph.h1, description: leadPara.slice(0, 200),
        sidebar: sidebarFor(url), main: mainHtml, toc, prev, next, sourceFile: cfg.file,
        hero: heroHtml({ eyebrow: `Fase ${cfg.n}`, title: cfg.short, lead: null, crumbs: [{ label: 'Início', url: '../index.html' }, { label: `Fase ${cfg.n}` }] })
      }));
      addIndex(`Fase ${cfg.n}: visão geral`, `Fase ${cfg.n}`, url, [{ h: '', id: '', text: [leadPara] }, ...body.sections]);
      pagesOut.push(url);
    }

    // --- tópicos, projeto, checklist
    const pageList = [...ph.topics, ...(ph.pratica ? [ph.pratica] : []), ...(ph.projeto ? [ph.projeto] : []), ...(ph.checklist ? [ph.checklist] : [])];
    for (const pg of pageList) {
      const url = `${cfg.slug}/${pg.slug}.html`;
      const r = renderBody(md, pg.body, -1);
      const { prev, next } = around(url);
      const eyebrow = pg.kind === 'topic' ? `Fase ${cfg.n} · Tópico ${pg.num} de ${ph.topics.length}` : `Fase ${cfg.n} · ${pg.kind === 'project' ? 'Projeto' : pg.kind === 'practice' ? 'Prática' : 'Revisão'}`;
      const desc = (r.firstPara || pg.title).replace(/[*_`]/g, '').slice(0, 180);
      const learn = r.toc.filter((x) => x.level === 2 && !/^(erros comuns|exerc[ií]cios|refer[eê]ncias|pr[oó]ximo passo)/i.test(x.text));
      const learnHtml = pg.kind === 'topic' && learn.length > 2
        ? `<div class="learn"><p class="learn-t">Você vai aprender</p><ul>${learn.slice(0, 8).map((x) => `<li><a href="#${x.id}">${esc(x.text)}</a></li>`).join('')}</ul></div>\n`
        : '';
      writeFileSync(join(OUT, url), layout({
        root: '../', url, title: pg.title, description: desc,
        sidebar: sidebarFor(url), main: learnHtml + r.html, toc: r.toc, prev, next, sourceFile: cfg.file, kind: pg.kind,
        hero: heroHtml({ eyebrow, title: pg.title, lead: null, crumbs: [{ label: 'Início', url: '../index.html' }, { label: `Fase ${cfg.n}`, url: 'index.html' }, { label: pg.short }] })
      }));
      addIndex(pg.title, `Fase ${cfg.n}`, url, r.sections.map((s, i) => (i === 0 ? { ...s, h: '' } : s)));
      pagesOut.push(url);
    }
  }

  // --- home
  {
    const url = 'index.html';
    const totalTopics = phases.reduce((a, p) => a + p.topics.length, 0);
    const cards = phases.map((p) => `
      <a class="big-card" href="${p.cfg.slug}/index.html">
        <span class="bc-n">Fase ${p.cfg.n}</span>
        <h3>${esc(p.cfg.short)}</h3>
        <p>${esc(p.cfg.blurb)}</p>
        <ul class="tags">${p.cfg.tags.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <span class="bc-meta">${p.topics.length} aulas · prática guiada · projeto · checklist</span>
      </a>`).join('');
    const homeMain = `
<section class="home-hero">
  <div class="hh-text">
    <p class="eyebrow">Trilha Java Backend · Fases 4 a 6</p>
    <h1>Spring Boot, do núcleo à segurança</h1>
    <p class="lead">Material de estudo detalhado em português: cada tópico traz o conceito, código, tabelas, erros comuns e exercícios, e cada fase termina com um projeto integrador e um checklist de domínio.</p>
    <div class="cta"><a class="btn primary" href="fase-4/index.html">Começar pela Fase 4</a><a class="btn" href="${REPO}" target="_blank" rel="noopener">Repositório</a></div>
    <dl class="stats"><div><dt>${phases.length}</dt><dd>fases</dd></div><div><dt>${totalTopics}</dt><dd>aulas</dd></div><div><dt>${totalTopics}</dt><dd>quizzes</dd></div></dl>
  </div>
  <div class="hero-code" aria-hidden="true">
    <div class="hc-bar"><i></i><i></i><i></i><span>SecurityConfig.java</span></div>
<pre><code><span class="k">@Bean</span>
<span class="t">SecurityFilterChain</span> <span class="f">api</span>(<span class="t">HttpSecurity</span> http) {
  http
    .<span class="f">sessionManagement</span>(s -&gt; s.<span class="f">sessionCreationPolicy</span>(<span class="t">STATELESS</span>))
    .<span class="f">authorizeHttpRequests</span>(a -&gt; a
      .<span class="f">requestMatchers</span>(<span class="s">"/api/auth/**"</span>).<span class="f">permitAll</span>()
      .<span class="f">requestMatchers</span>(<span class="s">"/api/admin/**"</span>).<span class="f">hasRole</span>(<span class="s">"ADMIN"</span>)
      .<span class="f">anyRequest</span>().<span class="f">authenticated</span>())
    .<span class="f">oauth2ResourceServer</span>(o -&gt; o.<span class="f">jwt</span>(<span class="t">Customizer</span>.<span class="f">withDefaults</span>()));
  <span class="k">return</span> http.<span class="f">build</span>();
}</code></pre>
  </div>
</section>
<h2 id="fases">As fases<a class="anchor" href="#fases">#</a></h2>
<div class="big-cards">${cards}</div>
<h2 id="como-usar">Como usar este material<a class="anchor" href="#como-usar">#</a></h2>
<ol class="steps">
  <li><strong>Leia a visão geral</strong> da fase: tempo estimado, mapa de aulas e ferramentas.</li>
  <li><strong>Responda o quiz</strong> no fim de cada aula: ele corrige na hora e aponta a seção da pergunta que você errar.</li>
  <li><strong>Digite o código você mesmo</strong> em vez de copiar. Use o botão <em>Copiar</em> só para conferir.</li>
  <li><strong>Faça os exercícios</strong> ao fim de cada tópico antes de seguir adiante.</li>
  <li><strong>Faça a prática guiada</strong> da fase: doze exercícios resolvidos, do nível 1 ao 5, com código pronto e como verificar.</li>
  <li><strong>Construa o projeto integrador</strong> da fase, que reúne todas as aulas.</li>
  <li><strong>Feche com o checklist</strong>: marque apenas o que você explica de memória (as marcações ficam salvas neste navegador).</li>
</ol>
<h2 id="stack">Stack de referência<a class="anchor" href="#stack">#</a></h2>
<div class="table-wrap"><table><thead><tr><th>Item</th><th>Versão de referência</th></tr></thead><tbody>
<tr><td>Java</td><td>25 LTS (também funciona no 21)</td></tr>
<tr><td>Spring Boot / Framework</td><td>4.x / 7.x (a maior parte vale para Boot 3.x)</td></tr>
<tr><td>Spring Security</td><td>7.x (6.x para Boot 3)</td></tr>
<tr><td>Banco de dados</td><td>PostgreSQL 17</td></tr>
<tr><td>Cache</td><td>Redis 7</td></tr>
<tr><td>Build</td><td>Maven (Gradle é equivalente)</td></tr>
</tbody></table></div>
<div class="callout warn"><p><strong>Leia antes de usar.</strong> O conteúdo foi escrito a partir de conhecimento de modelo, <strong>sem compilar nem executar</strong> os exemplos e sem consulta direta às fontes. Nomes de <em>starters</em>, propriedades e APIs podem mudar entre versões do Spring Boot 4: confira sempre na <a href="https://docs.spring.io/spring-boot/" target="_blank" rel="noopener noreferrer">documentação oficial</a> e no <a href="https://start.spring.io" target="_blank" rel="noopener noreferrer">Spring Initializr</a>. Trechos sensíveis (segurança) merecem revisão extra antes de ir para produção.</p></div>
`;
    writeFileSync(join(OUT, url), layout({
      root: '', url, title: SITE_NAME,
      description: 'Material de estudo em português sobre Spring Boot: Spring Framework, persistência com JPA/PostgreSQL e segurança com Spring Security, JWT, OAuth 2.0 e OWASP.',
      sidebar: sidebarHtml(phases, '', url), main: homeMain,
      toc: [{ level: 2, id: 'fases', text: 'As fases' }, { level: 2, id: 'como-usar', text: 'Como usar este material' }, { level: 2, id: 'stack', text: 'Stack de referência' }],
      prev: null, next: { url: 'fase-4/index.html', label: 'Fase 4: visão geral' }, sourceFile: null, hero: ''
    }));
    pagesOut.push(url);
  }

  // --- 404
  writeFileSync(join(OUT, '404.html'), layout({
    root: BASE, url: '404.html', title: 'Página não encontrada', description: 'Página não encontrada',
    sidebar: sidebarHtml(phases, BASE, '404.html'),
    main: `<header class="hero-doc"><p class="eyebrow">404</p><h1>Página não encontrada</h1></header><p>O endereço não existe. Volte ao <a href="${BASE}index.html">início</a> ou use a busca (Ctrl K).</p>`,
    toc: [], prev: null, next: null, sourceFile: null, hero: ''
  }));

  writeFileSync(join(OUT, 'assets', 'search-index.js'), `window.SEARCH_INDEX=${JSON.stringify(index)};`);
  console.log(`ok: ${pagesOut.length} páginas, ${index.length} seções indexadas`);
}

main();
