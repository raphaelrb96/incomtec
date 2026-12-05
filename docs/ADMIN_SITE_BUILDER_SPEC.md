# Especificação Técnica — Site Builder & Editor Visual (`apps/admin`)

Documento dedicado ao **Agente Front Admin** para evoluir a página [conteudo/page.tsx](file:///c:/Users/Vaio/Projetos/incomtec/apps/admin/src/app/conteudo/page.tsx) em um **Editor Visual Granulado (Site Builder)** completo, capaz de controlar todos os componentes, cores, textos, imagens e ordenação do `apps/client` com preview ao vivo.

---

## 1. Arquitetura do Site Builder no Admin

### 1.1. Fluxo de Edição, Rascunho e Publicação
- **Rascunho (`cms/site_config_draft`):** Toda alteração feita no editor atualiza o estado local e pode ser salva no documento de rascunho. O `iframe` de preview aponta para `<CLIENT_URL>/?preview=draft`, refletindo as mudanças em tempo real via Firestore `onSnapshot`.
- **Publicação (`cms/site_config_published`):** Ao clicar em **"Publicar Alterações"**, o Admin copia o rascunho para `site_config_published`, grava um snapshot no histórico de versões (`cms/site_config_history/versions`) e registra a ação em `auditLogs`.
- **Descartar / Rollback:** Permite restaurar o rascunho a partir da versão publicada atual ou de qualquer versão anterior salva.

### 1.2. Estrutura de Arquivos em `apps/admin/src/`
```text
src/
├── lib/firestore/
│   └── siteBuilderService.ts       # loadDraft, saveDraft, publishConfig, uploadAsset, rollback
└── components/site-builder/
    ├── SiteBuilderShell.tsx        # Layout Split-Screen (Toolbar + Painel + Preview)
    ├── SectionTreeSidebar.tsx      # Lista de seções com drag/up-down e toggle Visível/Oculto
    ├── LivePreviewFrame.tsx        # Iframe com alternador Desktop (100%) / Tablet / Mobile (390px)
    ├── controls/
    │   ├── ColorPickerField.tsx    # Seletor de cor + presets Dourado/Grafite INCOMTEC
    │   ├── ImageUploadField.tsx    # Upload direto para Firebase Storage + preview + URL
    │   └── SpacingSelectField.tsx  # Controles de padding, radius e colunas
    └── editors/
        ├── ThemeEditor.tsx         # Editor de Tokens Globais (Paleta Dourada/Grafite)
        ├── HeaderTopbarEditor.tsx  # Editor de Topbar e Header
        ├── HeroEditor.tsx          # Editor Granulado da Hero + 3 Métricas + 3 Bento Cards
        ├── TrustBarEditor.tsx      # Editor dos 4 cards de pagamento/benefícios
        ├── CategoriesEditor.tsx    # Editor das Categorias Visuais + upload de foto
        ├── ShowcaseEditor.tsx      # Editor da Vitrine de Produtos + desconto Pix
        ├── BomBannerEditor.tsx     # Editor do Banner CTA B2B
        └── FooterEditor.tsx        # Editor das colunas e links do Rodapé
```

---

## 2. Interface Split-Screen & Experiência de Edição

### 2.1. Barra Superior Fixa (Toolbar do Editor)
- **Indicador de Status:** Badge `"Rascunho não publicado"` vs `"Sincronizado com Produção"`.
- **Seletor de Dispositivo:** `Desktop` | `Tablet` | `Mobile`.
- **Ações:**
  - `Descartar Rascunho` (secundário)
  - `Salvar Rascunho` (grava em `site_config_draft`)
  - `Publicar no Site` (botão destaque dourado/âmbar com confirmação e `toast.success` via `sonner`).

### 2.2. Coluna Esquerda: Árvore de Seções (`SectionTreeSidebar`)
- Exibe todas as seções da página inicial na ordem definida em `sectionsOrder`:
  1. `Tema & Paleta Global`
  2. `Topbar & Header`
  3. `Hero Dourada & Bento Showcase`
  4. `Faixa de Pagamentos (Trust Bar)`
  5. `Categorias Visuais`
  6. `Vitrine de Produtos`
  7. `Banner CTA Cotação / BOM`
  8. `Marcas Parceiras`
  9. `Rodapé (Footer)`
- Cada item possui:
  - Botões `↑` / `↓` para **reordenar** a posição da seção na página.
  - Switch `Olho (Visível / Oculto)` para ligar/desligar a seção sem apagar os dados.

### 2.3. Coluna Central: Inspetor Granulado (Editores por Seção)

#### `ThemeEditor.tsx`
- Color pickers com swatches rápidos da identidade INCOMTEC:
  - Dourado Principal (`#f59e0b`), Dourado Hover (`#d97706`), Fundo Grafite (`#09090b`), Fundo Claro (`#f8fafc`).
- Seletores de `borderRadius` (`none`, `md`, `xl`, `2xl`) e `containerMaxWidth`.

#### `HeroEditor.tsx` (Máxima Granularidade)
Dividido em sub-abas ou acordeões internos:
1. **Layout & Fundo:** Variant (`split_bento`, `centered`, `full_banner`), Padding vertical, Tipo de fundo (`radial_gold_dark`, `solid`, `image_with_overlay`), Upload de imagem de fundo e Slider de opacidade do overlay (`0%–95%`).
2. **Badge & Textos:** Toggle e texto do Badge, `titlePrefix`, `titleHighlight` (destaque dourado), `titleSuffix`, tamanho da fonte e `subtitle`.
3. **Botões CTA:** Edição completa do Botão Primário e Secundário (texto, link de destino, cores, ícone).
4. **Métricas (3 slots):** Valor (`+1.200`, `+40`, `D+60`), legenda e cor (`Dourado` ou `Branco`).
5. **Bento Cards (3 slots):** Para cada card: toggle de visibilidade, tamanho (`wide` ou `square`), tag, título, subtítulo, upload de foto no Storage, texto e URL do link.

#### `CategoriesEditor.tsx` & `ShowcaseEditor.tsx`
- Adicionar, editar, reordenar ou remover cards de categoria (com upload de foto).
- Configurar quantidade de colunas no desktop (`2`, `3` ou `4`).
- Na Vitrine de Produtos: definir percentual de desconto no Pix exibido nos cards (`pixDiscountPercent`), adicionar/editar SKUs em destaque e texto de preço escalonado.

### 2.4. Coluna Direita: Live Preview (`LivePreviewFrame`)
- Renderiza um `<iframe>` apontando para `process.env.NEXT_PUBLIC_CLIENT_URL + '/?preview=draft'` (fallback `http://localhost:3000/?preview=draft`).
- Como o Client escuta `cms/site_config_draft` via `onSnapshot`, qualquer clique em "Salvar Rascunho" (ou auto-save com debounce de 600ms) atualiza o preview instantaneamente.

---

## 3. Regras de Implementação para o Agente Admin
1. **Reutilizar `AdminShell`:** Manter o editor dentro do layout padrão do `apps/admin` (`AdminShell`).
2. **Upload Seguro:** Validar tipo (`image/png`, `image/jpeg`, `image/webp`) e tamanho máximo (5 MB) antes de enviar ao Firebase Storage.
3. **Auditoria:** Toda publicação em `site_config_published` deve registrar usuário, timestamp e resumo da alteração em `auditLogs`.
4. **Validação:** Após implementar, executar `npm run build:admin` e garantir código de saída `0`.
