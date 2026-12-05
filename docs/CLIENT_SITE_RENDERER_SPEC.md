# Especificação Técnica — Renderizador Dinâmico (`apps/client`)

Documento dedicado ao **Agente Front Client** para implementação do motor de renderização 100% orientado a dados (`SiteConfig`), mantendo a **paleta Dourada + Grafite** como identidade padrão e garantindo que cada componente e atributo da vitrine pública responda em tempo real às configurações publicadas pelo `apps/admin`.

---

## 1. Arquitetura do Motor Renderizador

### 1.1. Fluxo de Dados (Firestore → Tokens CSS → Componentes)
1. **Fonte Única:** Lê `cms/site_config_published` no Firestore.
2. **Modo Preview (`?preview=draft`):** Quando acessado com `?preview=draft` na URL (usado pelo `iframe` do Admin), passa a escutar `cms/site_config_draft` via `onSnapshot` em tempo real, permitindo edição instantânea sem recarregar a página.
3. **Fallback Seguro:** Caso o documento ainda não exista no Firestore, utiliza `DEFAULT_SITE_CONFIG` (com a paleta Dourada `#f59e0b` + Grafite `#09090b`) para evitar tela branca ou erro de hidratação.

### 1.2. Estrutura de Arquivos em `apps/client/src/`
```text
src/
├── lib/firestore/
│   └── siteConfigService.ts        # Leitura SSR, onSnapshot e DEFAULT_SITE_CONFIG
├── contexts/
│   └── SiteConfigContext.tsx       # Provider global + detecção de ?preview=draft
└── components/renderer/
    ├── ThemeTokenInjector.tsx      # Injeta variáveis CSS (--brand-gold, --surface-dark, etc.)
    ├── PageRenderer.tsx            # Percorre sectionsOrder e renderiza blocos visíveis
    ├── DynamicTopbar.tsx           # Faixa institucional superior
    ├── DynamicHeader.tsx           # Logo, busca técnica, mega-menu e ações
    ├── DynamicHero.tsx             # Hero Dourada/Grafite + Bento Grid Showcase
    ├── DynamicTrustBar.tsx         # Faixa de benefícios e meios de pagamento BR
    ├── DynamicCategoriesGrid.tsx   # Categorias visuais com fotos realistas
    ├── DynamicProductShowcase.tsx  # Vitrine de produtos (SKUs manuais ou regra)
    ├── DynamicBomBanner.tsx        # Banner CTA para cotação em volume / BOM
    ├── DynamicBrandsStrip.tsx      # Faixa de marcas parceiras
    ├── DynamicNewsletter.tsx       # Captura de e-mail B2B/PF
    └── DynamicFooter.tsx           # Rodapé completo com colunas configuráveis
```

---

## 2. Mapa Completo de Componentes & Atributos Renderizáveis

Todos os componentes abaixo devem ler seus estilos, textos, imagens e comportamentos diretamente das propriedades de `SiteConfig`:

### 2.1. `ThemeTokens` (Global)
| Atributo | Tipo | Uso no Renderizador |
| :--- | :--- | :--- |
| `goldPrimary` | `string` (hex) | Cor principal dourada (`#f59e0b`), botões primários, destaques |
| `goldHover` | `string` (hex) | Hover dos botões dourados (`#d97706`) |
| `goldGradientFrom` / `To` | `string` (hex) | Gradiente de destaque no título da Hero |
| `surfaceDark` | `string` (hex) | Fundo escuro grafite (`#09090b` / `#18181b`) |
| `surfaceLight` | `string` (hex) | Fundo claro das seções (`#f8fafc`) |
| `textPrimary` / `textMuted` | `string` (hex) | Cores de tipografia principal e secundária |
| `borderRadius` | `'none' \| 'md' \| 'xl' \| '2xl'` | Arredondamento global de cards e botões |
| `containerMaxWidth` | `'6xl' \| '7xl' \| 'full'` | Largura máxima do grid |

### 2.2. `DynamicTopbar` & `DynamicHeader`
- **Visibilidade:** `topbar.isVisible`, `header.showSearchBar`, `header.showQuoteButton`, `header.showFavoritesIcon`, `header.showCartIcon`.
- **Conteúdo:** `topbar.announcementText`, `topbar.phoneText`, `topbar.rightLinks[]`, `header.logoText`, `header.logoBadgeText` (`B2B HEAVY-DUTY`), `header.logoSubtitle`, `header.searchPlaceholder`, `header.quoteButtonLabel`.
- **Estilo:** `topbar.bgColor`, `topbar.accentColor`, `header.bgColor`, `header.isSticky`.

### 2.3. `DynamicHero` (Controle Granulado Completo)
- **Layout & Fundo:**
  - `isVisible`: boolean
  - `layoutVariant`: `'split_bento' | 'centered' | 'full_banner'`
  - `paddingY`: `'compact' | 'normal' | 'spacious'`
  - `backgroundType`: `'radial_gold_dark' | 'solid' | 'image_with_overlay'`
  - `backgroundImageUrl`: string (opcional)
  - `overlayOpacity`: number (`0` a `95`)
- **Badge Superior:** `badge.isVisible`, `badge.text`, `badge.bgColor`, `badge.textColor`, `badge.borderColor`.
- **Tipografia do Título:**
  - `titlePrefix`: string (ex: `"Tecnologia industrial com"`)
  - `titleHighlight`: string (ex: `"compra imediata"`) — renderizado com gradiente dourado configurável
  - `titleSuffix`: string (ex: `"ou cotação em volume."`)
  - `titleSize`: `'3xl' | '4xl' | '5xl'`
  - `subtitle`: string
- **Botões CTA:**
  - `primaryCta`: `{ isVisible, label, href, bgColor, textColor, icon }`
  - `secondaryCta`: `{ isVisible, label, href, borderColor, textColor, icon }`
- **Métricas (até 3):** `metrics[]` com `{ value, label, valueColor }`.
- **Bento Showcase (Lado Direito, até 3 cards):**
  - `bentoCards[]` com `{ id, isVisible, size: 'wide' | 'square', tagText, tagBgColor, tagTextColor, title, subtitle, imageUrl, linkLabel, linkUrl, cardBgColor }`.

### 2.4. `DynamicTrustBar`
- `isVisible`, `bgColor`, `borderColor`
- `items[]` (até 4): `{ icon, title, subtitle, iconBgColor, iconColor }`.

### 2.5. `DynamicCategoriesGrid`
- `isVisible`, `eyebrowText`, `title`, `ctaLabel`, `ctaHref`
- `columnsDesktop`: `2 | 3 | 4`
- `categories[]`: `{ id, isVisible, title, countLabel, description, imageUrl, href, badgeBgColor }`.

### 2.6. `DynamicProductShowcase`
- `isVisible`, `eyebrowText`, `title`, `showPixDiscountBadge`, `pixDiscountPercent`
- `sourceMode`: `'manual_skus' | 'featured_collection' | 'category'`
- `items[]`: `{ sku, mpn, brand, name, imageUrl, price, tierNote, stockLabel, isVisible }`.

### 2.7. `DynamicBomBanner` & `DynamicBrandsStrip` & `DynamicFooter`
- **BOM Banner:** `isVisible`, `eyebrowText`, `title`, `subtitle`, `checklistItems[]`, `primaryButton`, `secondaryButton`, `gradientFrom`, `gradientTo`.
- **Marcas:** `isVisible`, `title`, `brands[]` (`{ name, logoUrl?, href? }`).
- **Footer:** `isVisible`, `bgColor`, `brandDescription`, `columns[]` (título + links `{ label, href }`), `securityBadgeText`, `paymentMethodsText`.

---

## 3. Regras de Implementação para o Agente Client
1. **Zero Hardcode Visual:** Nenhum texto, cor ou imagem da Home pode ficar fixo fora do `DEFAULT_SITE_CONFIG`.
2. **Suspense & SSR:** O `SiteConfigProvider` deve ser envolvido em `<Suspense>` no `layout.tsx` caso use `useSearchParams()` para detectar `?preview=draft`, evitando erros de prerendering no Next.js 16+.
3. **Validação:** Após implementar, executar `npm run build:client` e garantir código de saída `0`.
