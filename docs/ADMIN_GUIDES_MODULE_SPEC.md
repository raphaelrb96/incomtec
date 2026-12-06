# Mini Spec — Módulo de Guias & Dicas (`apps/admin` ↔ `apps/client`)

Especificação para criação e personalização de conteúdos na seção **Guias & Dicas Técnicas**, permitindo gerenciar vários artigos no Admin e exibir automaticamente os **4 destaques / mais recentes** no feed principal da Home, além da listagem completa na página pública `/guias`.

---

## 1. Modelo de Dados (`GuideCardItem` em `SiteConfig.guidesSection.items`)
```ts
export interface GuideCardItem {
  id: string;
  slug: string;            // Ex: "como-montar-lista-de-cotacao-sem-erros" (rota pública /guias/[slug])
  isVisible: boolean;      // Se false, não aparece nem na Home nem em /guias
  isFeatured?: boolean;    // Se true, tem prioridade para aparecer nos 4 cards da Home
  publishedAtMs?: number;  // Timestamp para ordenação dos mais recentes
  category: string;        // Ex: "Compras", "Automação", "Manutenção", "Gestão"
  readTime: string;        // Ex: "3 min"
  title: string;
  summary: string;         // Resumo curto exibido no card
  content: string;         // Conteúdo completo exibido na página pública /guias/[slug]
  href: string;            // "/guias/<slug>"
}
```

---

## 2. Regra de Exibição no Feed Principal (Home) vs Página `/guias`
- **Feed Principal (`DynamicGuidesSection.tsx` na Home):**
  - Filtra `isVisible === true`.
  - Ordena priorizando `isFeatured === true` e, em seguida, pelos mais recentes (`publishedAtMs` decrescente).
  - Exibe **no máximo 4 cards** no feed principal, com o botão **"Ver todos os guias"** levando para `/guias`.
- **Página Pública `/guias`:**
  - Exibe **todos** os guias com `isVisible === true` (sem limite de 4).
- **Página Pública `/guias/[slug]`:**
  - Exibe o artigo completo (`title`, `category`, `readTime`, `summary`, `content`) sem exigir login.

---

## 3. Organização Recomendada no Admin (`apps/admin`)
Para não sobrecarregar o editor lateral do Site Builder quando houver muitos guias:
1. **Página Dedicada no Admin (`/conteudo/guias` ou aba dedicada em `/conteudo`):**
   - Listagem de todos os guias com busca por título/categoria e toggle rápido de **`Destaque na Home (isFeatured)`** e **`Publicado (isVisible)`**.
   - Formulário/Drawer de criação e edição com: Título, Slug automático, Categoria, Tempo de Leitura, Resumo e Editor de Conteúdo completo (`content`).
2. **No `SiteBuilderShell` (`/conteudo`):**
   - Manter o editor da seção `guidesSection` focado nas configurações visuais do bloco na Home (`eyebrowText`, `title`, `subtitle`, `isVisible`) e um atalho direto **"Gerenciar Guias & Artigos"** abrindo a página dedicada.
