# Mini Spec — Novos Componentes da Home para o Agente Admin (`apps/admin`)

Este guia descreve os novos campos adicionados em `types/cms/siteConfig.ts` para que o **Site Builder (`apps/admin/src/app/conteudo`)** controle os 3 novos blocos da página inicial do `apps/client`:

---

## 1. Seção "Como Funciona (4 Passos)" (`config.howItWorks`)
- **Chave em `sectionsOrder`:** `'howItWorks'`
- **Campos editáveis:**
  - `isVisible` (`boolean`)
  - `eyebrowText` (`string`)
  - `title` (`string`)
  - `subtitle` (`string`)
  - `bgColor` (`string` hex)
  - `accentColor` (`string` hex — padrão `#f59e0b`)
  - `steps` (array de 4 itens): `{ id, stepNumber, title, description, icon: 'search' | 'file' | 'shield' | 'truck' }`

## 2. Seção "Guias & Dicas Técnicas" (`config.guidesSection`)
- **Chave em `sectionsOrder`:** `'guidesSection'`
- **Campos editáveis:**
  - `isVisible` (`boolean`)
  - `eyebrowText` (`string`)
  - `title` (`string`)
  - `subtitle` (`string`)
  - `ctaLabel` / `ctaHref` (`string`)
  - `items` (array de 4 cards): `{ id, slug, isVisible, category, readTime, title, summary, content, href }`
    - `slug`: usado na rota pública `/guias/[slug]`
    - `content`: texto completo do guia/artigo exibido na página pública de leitura

## 3. Seção "Receba Ofertas e Novidades" (`config.newsletter`)
- **Chave em `sectionsOrder`:** `'newsletter'`
- **Campos editáveis:**
  - `isVisible` (`boolean` — agora `true` por padrão)
  - `eyebrowText` (`string`)
  - `title` (`string` — ex: `"Receba Ofertas e Novidades no seu E-mail"`)
  - `subtitle` (`string`)
  - `placeholder` (`string`)
  - `buttonLabel` (`string` — ex: `"Quero Receber"`)
  - `bgColor` (`string` hex — padrão `#09090b`)
  - `accentColor` (`string` hex — padrão `#f59e0b`)

## 4. Ação Recomendada no `apps/admin`
1. Espelhar os tipos `HowItWorksConfig`, `GuidesSectionConfig` e os novos campos de `NewsletterConfig` em `apps/admin/src/types/site-builder/index.ts`.
2. Adicionar editores correspondentes em `apps/admin/src/components/site-builder/editors/` (`HowItWorksEditor.tsx`, `GuidesEditor.tsx`, e atualizar `NewsletterEditor`).
3. Registrar as chaves `'howItWorks'` e `'guidesSection'` no `SectionTreeSidebar.tsx` e no `SiteBuilderShell.tsx`.
