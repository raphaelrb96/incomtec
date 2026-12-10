# Super Planejamento — Evolução dos Trabalhos em Lote (`Marcas como Pai`, Economia de Tokens, Botão `Ver Detalhes`, Breadcrumb Limpo e Extensão do Plano)

Documento técnico e operacional para consolidar os ajustes finos dos módulos [`/catalogo/importacao/lotes`](../apps/admin/src/app/catalogo/importacao/lotes/page.tsx) e [`/catalogo/importacao/lotes/[id]`](../apps/admin/src/app/catalogo/importacao/lotes/%5Bid%5D/page.tsx).

---

## 1. Resumo das Decisões e Diretrizes

1. **Marcas como Nível Pai das Subcategorias (Hierarquia em 4 Níveis):**
   - A marca **não** será uma subcoleção, mas sim o **nível pai** que agrupa as subcategorias dentro de um Trabalho em Lote:
     1. **Trabalho em Lote (`AiCategoryPlan`)** — `Departamento › Categoria`
     2. **Marca (`CategoryPlanBrand`)** — pai das subcategorias naquele trabalho
     3. **Subcategoria (`CategoryPlanSubcategory`)** — dentro de cada marca
     4. **Subcoleção (`CategoryPlanSubcollection`)** — recorte técnico/família dentro da subcategoria
     5. **Lote (`CategoryPlanBatch`)** — grupo de `10 a 30 SKUs` com foco no fabricante/marca pai
2. **Economia Máxima de Tokens (Replicação Estrutural em Código):**
   - O prompt da IA **não** deve gerar uma árvore gigante repetida para cada marca (o que consumiria muitos tokens e arriscaria truncamento de JSON).
   - A IA gera apenas duas informações enxutas:
     1. **Lista separada de Marcas sugeridas** (combinada com as marcas reais cadastradas em `COLLECTIONS.BRANDS` no Firestore ou selecionadas pelo operador);
     2. **Árvore-modelo única** de `Subcategorias → Subcoleções → Lotes` para aquela categoria.
   - **No código TypeScript**, o backend/serviço instancia/replica automaticamente a árvore de subcategorias, subcoleções e lotes para **dentro de cada Marca**, gerando IDs únicos por marca (`brandId`), `brandName` e contexto de geração sem custo adicional de tokens.
3. **Ajustes Visuais no Card do Hub (`PlanJobCard.tsx`):**
   - Trocar o rótulo do botão de **`Iniciar Trabalho`** para **`Ver Detalhes`**.
   - Exibir de forma limpa a lista das **Marcas** contidas no trabalho em lote (pills compactas + contador `+N`) e ajustar os micro-KPIs para incluir `Marcas`, `Subcategorias` e `Restantes`.
4. **Correção do Componente de Rotas (Breadcrumb + Voltar):**
   - Corrigir a barra de rota atual onde o ícone de voltar (`<-`) estava posicionado no meio do caminho (`Importação / <- Trabalhos em Lote / Categoria`).
   - Padronizar em duas áreas independentes:
     - **Trilha de rota limpa (Breadcrumb)** com separadores `ChevronRight` (`Importação de Produtos › Trabalhos em Lote › Categoria`), sem ícones de botão misturados no meio.
     - **Botão dedicado `Voltar`** isolado na barra de ações superior do `AdminShell` (padrão de `/pedidos/[id]`).
5. **Upgrade do Card Inicial da Subpágina de Detalhes (`/catalogo/importacao/lotes/[id]`) + Extensão do Planejamento:**
   - Evoluir o card inicial do trabalho para mostrar um resumo visual dos 4 níveis (**Marcas**, **Subcategorias**, **Subcoleções**, **Lotes** + progresso real na esteira `import_pipeline`).
   - Exibir a **faixa interativa de Marcas do Trabalho** dentro do card inicial (com progresso por marca e filtro com 1 clique).
   - Adicionar ação direta **`Estender Planejamento`** no card principal para expandir o trabalho a qualquer momento, suportando:
     - **Adicionar Marcas** (selecionando do catálogo `/marcas` ou digitando novas → replicação instantânea em código com **0 tokens** ou geração assistida por IA);
     - **Adicionar Subcategorias** dentro de uma Marca específica (manual instantâneo ou via IA);
     - **Adicionar Subcoleções e Lotes** dentro de uma `Marca › Subcategoria` (manual instantâneo ou via IA).

---

## 2. Arquitetura de Dados (4 Níveis + Retrocompatibilidade)

### 2.1 Tipos em `apps/admin/src/types/ai/categoryPlan.ts`
*(Base inicial de tipos já preparada em `categoryPlan.ts`)*:

```ts
Departamento › Categoria (AiCategoryPlan)
  └── brands: CategoryPlanBrand[]
        ├── brandId: string
        ├── name: string
        ├── description: string
        ├── estimatedTotal: number
        └── subcategories: CategoryPlanSubcategory[]
              ├── subcategoryId: string
              ├── brandId?: string
              ├── brandName?: string
              ├── name: string
              ├── description: string
              ├── estimatedTotal: number
              └── subcollections: CategoryPlanSubcollection[]
                    ├── subcollectionId: string
                    ├── name: string
                    ├── description: string
                    └── batches: CategoryPlanBatch[]
                          ├── batchId: string
                          ├── brandId?: string
                          ├── brandName?: string
                          ├── title: string
                          ├── keywords: string[]
                          ├── targetCount: number (10..30)
                          ├── generatedCount: number
                          ├── status: 'pending' | 'generating' | 'generated' | 'completed' | 'error'
                          └── pipelineIds: string[]
```

### 2.2 Regras de Retrocompatibilidade e Métricas
- `resolvePlanSubcategories(subcategories, brands)`:
  - Se `brands` possuir itens (`brands.length > 0`), consolida todas as subcategorias de todas as marcas injetando `brandId` e `brandName`.
  - Caso contrário (planos antigos de 3 níveis salvos antes desta atualização), utiliza `subcategories` da raiz sem quebrar o funcionamento.
- `computePlanMetrics(subcategories, brands)` e `computeBatchBreakdown(subcategories, brands)`:
  - Calculam `totalBrands`, `brandNames`, `totalSubcategories`, `totalSubcollections`, `totalBatches`, `completedBatches`, `plannedProductsCount`, `totalGeneratedProducts` e status de cada lote usando sempre a fonte efetiva sem duplicar contagens.

---

## 3. Otimização de Tokens & Integração com Lista de Marcas (`/marcas`)

### 3.1 Fonte da Lista de Marcas
1. **Catálogo cadastrado (`COLLECTIONS.BRANDS`):**
   - `CreatePlanDrawer` e `ExtendPlanDrawer` carregam as marcas ativas do Firestore (`subscribeBrands` / `queryDocs`).
   - Quando um departamento/categoria é escolhido, o sistema pré-identifica marcas vinculadas àquela categoria/departamento (`categoryIds` / `departmentIds`) e permite marcar/desmarcar outras marcas livremente.
2. **Sugestão enxuta da IA (Fallback/Complemento):**
   - Se nenhuma marca for pré-selecionada manualmente (ou se o catálogo ainda não tiver marcas vinculadas à categoria), a API `POST /api/catalogo/ai-plan-category` solicita ao Gemini um array curto `recommendedBrands: string[]` (4 a 6 principais fabricantes do mercado B2B).

### 3.2 Replicação Estrutural em Código (`expandTemplateAcrossBrands`)
- Em `apps/admin/src/lib/catalog/categoryPlansService.ts`:
  - Dado `(brandsList, templateSubcategories)`:
    - Clona profundamente a árvore `templateSubcategories → subcollections → batches` para cada marca.
    - Gera IDs determinísticos únicos por marca (ex: `brand-<slug>`, `sub-<brandSlug>-<subSlug>`, `col-<...>`, `lote-<...>`).
    - Injeta `brandId` e `brandName` em cada subcategoria e lote.
    - Mantém `targetCount` entre `10` e `30` SKUs, `status: 'pending'`, `generatedCount: 0`.
- **Resultado prático:** o LLM responde em JSON curto (~700–1.400 tokens no máximo) e o sistema cria dezenas/centenas de lotes perfeitamente organizados por **Marca → Subcategoria → Subcoleção** com **economia estimada de 75% a 90% de tokens de saída**.

### 3.3 Execução de Lotes Focada na Marca (`ai-bulk-generate`)
- Ao executar qualquer lote em `executeCategoryPlanBatch`:
  - Envia `brandName` para `POST /api/catalogo/ai-bulk-generate`.
  - O prompt prioriza/exige part numbers reais (MPN) daquela **Marca** dentro da **Subcategoria › Subcoleção**.
  - Grava nos rascunhos em `import_pipeline`: `planBrand: brandName`, `planSubcategory`, `planSubcollection`, `planBatchId`, `pipelineStage: 'captured'`, `isAnalyzed: false`, `status: 'draft'`.

---

## 4. Plano Visual de UI & UX

### 4.1 Componente de Rotas (Breadcrumb + Voltar)
- **`apps/admin/src/app/catalogo/importacao/lotes/page.tsx`** e **`.../lotes/[id]/page.tsx`**:
  - **Botão `Voltar`** movido exclusivamente para `AdminShell actions` (topo direito), limpo e alinhado ao sistema.
  - **Barra de rota (Breadcrumb)** acima do conteúdo principal exibindo somente o caminho navegável com `ChevronRight`:
    - Hub: `Importação de Produtos › Trabalhos em Lote`
    - Detalhes: `Importação de Produtos › Trabalhos em Lote › {categoryName}`

### 4.2 Card do Hub (`PlanJobCard.tsx`)
- Botão principal inferior padronizado para **`Ver Detalhes`**.
- Seção limpa de **Marcas Mapeadas**: exibe até 4 badges com os nomes das marcas (`Siemens`, `WEG`, `Omron`, `+3`) ou indicador quando o plano ainda está no formato legado sem marcas pai.
- Micro-KPIs alinhados: **Marcas**, **Subcategorias** (ou **Lotes**), **Restantes**.

### 4.3 Card Inicial Evoluído em `/catalogo/importacao/lotes/[id]`
- **Cabeçalho:** Badge do departamento, título da categoria, seletor de modelo Gemini, botão **`Executar Próximo Lote`**, botão **`Executar Fila (N)`** / **`Pausar após lote atual`**, atalho para esteira e botão **`+ Estender Planejamento`**.
- **Resumo dos 4 Níveis (KPIs + Barra de Progresso):**
  - `Marcas` | `Subcategorias` | `Subcoleções` | `Lotes & SKUs na Esteira` + potencial de mercado.
- **Lista Separada e Interativa de Marcas:**
  - Bloco próprio dentro do card inicial exibindo cada Marca com contagem própria de conclusão (`ex: Siemens · 2/8 lotes`).
  - Clicar em uma marca filtra instantaneamente a árvore/cards abaixo para trabalhar nela; clicar em `Todas` limpa o filtro.
  - Se o plano for legado (sem `brands[]`), exibe aviso elegante com atalho direto **`Adicionar Marcas como Pai (0 tokens)`**.

### 4.4 Navegação em 4 Níveis no Modo Guiado (`lotes/[id]`)
- **Sidebar Esquerda (`Estrutura em 4 Níveis`):**
  1. Botão raiz **`Todas as Marcas`** (`completed/total`).
  2. Lista expansível de **Marcas** (com ícone/badge de marca e contador próprio + atalho rápido `+ Subcategoria`).
  3. Dentro da Marca selecionada, lista de **Subcategorias** (+ contador e atalho `+ Subcoleção`).
  4. Dentro da Subcategoria selecionada, lista de **Subcoleções** (+ contador).
- **Área Direita:** Banner do *Próximo Lote Sugerido* (incluindo nome da Marca) + grid de `BatchExecutionCard` mostrando claramente `Marca › Subcategoria › Subcoleção` no cabeçalho do card.

### 4.5 Extensão do Planejamento (`ExtendPlanDrawer.tsx`) + `/api/catalogo/ai-plan-extend`
Drawer acessível diretamente do Card Inicial em `/catalogo/importacao/lotes/[id]`, organizado por escopo:
1. **Adicionar Marca(s):**
   - Selecionar uma ou mais marcas cadastradas em `COLLECTIONS.BRANDS` (filtráveis) ou digitar novos nomes separados por vírgula.
   - Modo padrão **Instantâneo em Código (0 tokens)**: replica a estrutura de subcategorias/subcoleções já existente no plano (ou modelo da categoria) para dentro de cada nova marca.
   - Opção **Com IA**: gera subcategorias exclusivas adaptadas ao portfólio daquelas marcas.
2. **Adicionar Subcategoria(s) em uma Marca:**
   - Escolher a Marca pai no seletor.
   - Criar manualmente (título + subcoleção inicial + meta `10–30`) ou solicitar sugestões inéditas à IA evitando nomes já existentes.
3. **Adicionar Subcoleção(ões) em Marca › Subcategoria:**
   - Escolher `Marca` e `Subcategoria` pai.
   - Criar manualmente ou gerar novos lotes/subcoleções inéditos com IA.

---

## 5. Checklist de Execução (Fases de Implementação)

| Etapa | Escopo | Principais Arquivos | Status |
|---|---|---|---|
| **Prep.** | Tipos em 4 níveis + helpers base de cálculo | `apps/admin/src/types/ai/categoryPlan.ts` | Concluído |
| **Etapa 1** | Replicação em código por marca e mutações de extensão/lotes | `apps/admin/src/lib/catalog/categoryPlansService.ts` | Concluído |
| **Etapa 2** | Prompt enxuto com `recommendedBrands`, `brandName` no bulk e rota de extensão | `apps/admin/src/app/api/catalogo/ai-plan-category/route.ts`, `ai-bulk-generate/route.ts`, `ai-plan-extend/route.ts` | Concluído |
| **Etapa 3** | Card do hub (`Ver Detalhes` + marcas), seletores de marcas no `CreatePlanDrawer`, novo `ExtendPlanDrawer` e correção de rotas no hub | `PlanJobCard.tsx`, `BatchExecutionCard.tsx`, `CreatePlanDrawer.tsx`, `ExtendPlanDrawer.tsx`, `lotes/page.tsx` | Concluído |
| **Etapa 4** | Upgrade do Card Inicial, faixa interativa de Marcas, breadcrumb corrigido e árvore em 4 níveis em `lotes/[id]` | `apps/admin/src/app/catalogo/importacao/lotes/[id]/page.tsx` | Concluído |
| **Etapa 5** | Validação final TypeScript e Build de produção | `tsc --noEmit` + `npm run build:admin` | Concluído |
