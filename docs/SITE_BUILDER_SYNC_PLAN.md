# Plano de Arquitetura Sincronizada: Site Builder Granulado (`apps/admin`) ↔ Renderizador Dinâmico (`apps/client`)

Este documento define a arquitetura, o contrato de dados compartilhado e os **dois planos de execução independentes** — um para o **Agente Front Client** e outro para o **Agente Front Admin** — para que 100% da UI da Landing Page (especialmente a Hero com paleta dourada/grafite) e das páginas públicas seja controlada de forma granulada e sincronizada pelo Admin.

---

## 1. Contrato Canônico Compartilhado (`types/cms` + Firestore)

Para que Admin e Client falem exatamente a mesma língua, ambos devem consumir uma tipagem única em `types/cms/siteConfig.ts` e ler/gravar no mesmo documento do Firestore:
- **Coleção:** `cms`
- **Documentos:**
  - `cms/site_config_draft` (rascunho editado no Admin com preview ao vivo)
  - `cms/site_config_published` (configuração ativa exibida publicamente no `apps/client`)

### Estrutura Granulada do Schema (`SiteConfig`)
1. **`theme` (Tokens Visuais & Paleta Dourada):**
   - `primaryColor` (ex: `#f59e0b` Amber/Dourado)
   - `primaryHoverColor` (ex: `#d97706`)
   - `surfaceDark` (ex: `#09090b` / `#18181b` Grafite)
   - `surfaceLight` (ex: `#f8fafc`)
   - `accentGradient` (ex: `from-amber-400 via-yellow-300 to-amber-500`)
   - `borderRadius` (`sm` | `md` | `lg` | `2xl`)
2. **`topbar` & `header`:**
   - Texto da faixa superior, telefone de vendas, links visíveis, placeholder da busca, texto do botão de cotação e visibilidade de ícones (Favoritos, Carrinho, Entrar).
3. **`hero` (Controle Granulado da Hero Dourada):**
   - `isVisible`: boolean
   - `badgeText` / `badgeIcon` / `badgeVisible`
   - `titlePrefix`, `titleHighlight` (com destaque dourado), `titleSuffix`
   - `subtitle`
   - `primaryCta`: `{ label, href, style: 'gold' | 'outline' }`
   - `secondaryCta`: `{ label, href, visible }`
   - `backgroundStyle`: `{ type: 'radial_gold_dark' | 'image_overlay', imageUrl?, overlayOpacity }`
   - `metrics`: Array de até 3 métricas (`{ value, label, accentColor: 'gold' | 'white' }`)
   - `bentoCards`: Array de 3 cards visuais do lado direito (`{ id, tag, title, subtitle, imageUrl, linkUrl, linkLabel, size: 'wide' | 'square' }`)
4. **`trustBar` (Faixa de Pagamentos & Benefícios):**
   - Array de 4 itens (`{ icon, title, subtitle, highlightColor }`)
5. **`sectionsOrder` & Blocos da Home:**
   - Ordem e visibilidade (`isVisible`) de cada seção: `visualCategories`, `featuredProducts`, `bomCtaBanner`, `partnerBrands`, `footer`.
   - Cada seção possui seus próprios itens editáveis (títulos, subtítulos, imagens via Firebase Storage, SKUs em destaque e links).

---

## 2. Plano Detalhado — Agente Front Client (`apps/client` – Motor Renderizador)

**Missão:** Transformar `apps/client/src/app/page.tsx` e `Header.tsx` de layouts estáticos para um **Renderizador Dinâmico Granulado**, mantendo SSR rápido, fallback seguro e atualização em tempo real.

### Passo C1: Tipagem e Serviço de Leitura (`src/lib/firestore/siteConfigService.ts`)
- Importar `SiteConfig` de `types/cms/siteConfig.ts`.
- Criar `DEFAULT_SITE_CONFIG` com a paleta **Dourada + Grafite** como fallback instantâneo (zero tela branca se o Firestore estiver vazio).
- Implementar `getPublishedSiteConfig()` (para SSR/ISR) e `subscribePublishedSiteConfig(callback)` usando `onSnapshot` em `cms/site_config_published`.
- Implementar suporte a `?preview=draft` na URL (lendo `cms/site_config_draft`) para que o Admin possa visualizar alterações antes de publicar.

### Passo C2: Injetor de Tokens de Tema (`ThemeTokenProvider.tsx`)
- Ler `config.theme` e injetar variáveis CSS (`--brand-gold`, `--brand-gold-hover`, `--surface-dark`, etc.) no `:root` ou container principal.
- Garantir que botões, gradientes de texto da Hero e badges respondam dinamicamente às cores configuradas no Admin.

### Passo C3: Componentização Modular por Bloco (`src/components/cms/`)
Criar componentes puros que recebem apenas props tipadas do `SiteConfig`:
- `DynamicHeader.tsx`: Renderiza topbar, logo, busca e botões conforme `config.topbar` e `config.header`.
- `DynamicHero.tsx`: Renderiza a Hero cinematográfica dourada/grafite com suporte a todos os campos granulados (badge, título em 3 partes com destaque dourado, subtítulo, CTAs, métricas e Bento Grid de 3 cards com imagens realistas).
- `DynamicTrustBar.tsx`: Faixa de pagamentos (Pix, Boleto Híbrido, Faturado PJ, Carteira).
- `DynamicCategoriesGrid.tsx`: Grid de categorias visuais com fotos.
- `DynamicProductShowcase.tsx`: Vitrine de produtos (lendo SKUs configurados no Admin ou coleção `products`).
- `DynamicBomBanner.tsx` e `DynamicFooter.tsx`.

### Passo C4: Orquestrador da Página (`src/app/page.tsx`)
- Renderizar as seções dinamicamente percorrendo `config.sectionsOrder`, exibindo apenas blocos com `isVisible === true`.
- Validar build (`npm run build:client`) sem erros de hidratação ou prerendering.

---

## 3. Plano Detalhado — Agente Front Admin (`apps/admin` – Site Builder / Editor Visual)

**Missão:** Evoluir `apps/admin/src/app/conteudo/page.tsx` para um **Editor Visual de Site (Site Builder)** completo, permitindo editar cada detalhe da Landing Page e publicar no Firestore com preview ao vivo.

### Passo A1: Serviço de Escrita e Upload (`src/lib/firestore/siteBuilderService.ts`)
- Implementar `loadDraftConfig()`, `saveDraftConfig(config)` (grava em `cms/site_config_draft`) e `publishSiteConfig(config)` (copia para `cms/site_config_published` + registra log em `auditLogs`).
- Implementar `uploadSiteAsset(file, folder)` usando Firebase Storage para upload direto de imagens da Hero, Bento Cards e Categorias com preview imediato.

### Passo A2: Estrutura do Editor Granulado (`apps/admin/src/app/conteudo/page.tsx`)
Criar layout dividido (Split Screen):
- **Coluna Esquerda (Painel de Controle por Abas):**
  1. **Tema & Paleta:** Color pickers para Dourado Principal, Hover, Fundo Grafite e estilo de bordas.
  2. **Topbar & Header:** Edição de textos da barra superior, telefone, placeholder de busca e toggles de ícones.
  3. **Hero Dourada (Granulado):**
     - Toggle de visibilidade.
     - Inputs para Badge, Título (Prefixo / Destaque Dourado / Sufixo), Subtítulo.
     - Editor dos 2 botões CTA (texto, rota, estilo).
     - Editor das 3 métricas (`+1.200`, `+40`, `D+60`).
     - Editor dos 3 Bento Cards (upload de imagem, tag, título, subtítulo, link).
  4. **Categorias, Vitrine & Banners:** Reordenação (subir/descer), toggle `Visível/Oculto`, seleção de produtos em destaque por SKU e edição do Banner BOM.
- **Coluna Direita (Live Preview):**
  - `iframe` apontando para o `apps/client/?preview=draft` (com alternador **Desktop / Mobile**) que atualiza em tempo real via `onSnapshot` conforme o administrador edita o rascunho.

### Passo A3: Fluxo de Rascunho, Publicação & Rollback
- Botão **"Salvar Rascunho"** (auto-save ou manual).
- Botão **"Publicar no Site"** (com modal de confirmação e toast de sucesso via `sonner`).
- Botão **"Descartar Rascunho"** (restaura a partir de `cms/site_config_published`).
