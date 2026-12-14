# Plano de Reestruturação: Importação Imersiva, Raw Text & Importação Estratégica Automática

> **Objetivo:** Transformar `/catalogo/importacao` e seu fluxo com `/catalogo/importacao/lotes` em uma experiência limpa, modular e imersiva — eliminando excesso de informação em uma única tela, substituindo planilhas por análise de *Raw Text* e garantindo que novos planejamentos já nasçam com produtos reais *best sellers* encaixados automaticamente.

---

## 1. Diagnóstico Atual vs. Nova Arquitetura

| Aspecto | Estado Atual | Nova Estrutura |
| :--- | :--- | :--- |
| **Entrada (`/catalogo/importacao`)** | Mistura busca, esteira de rascunhos, botões de planilha e atalhos de lote na mesma tela. | **Mini Onboarding Imersivo** com apenas **3 botões** (`Busca`, `Produtos & SKUs`, `Trabalhos em Lote`). |
| **Container `Busca` (`?view=busca`)** | Divide espaço com listagem e barras superiores. | **Tela imersiva exclusiva de Busca & Planejamento** (+ botão `Importação Manual`). |
| **Container `Produtos & SKUs` (`?view=produtos`)** | nao deve Possuiir mais 2 abas macro (`Rascunhos`, `Todos`), botões no topo e botão de lotes.Deve ser somente os status `Pendentes`, `Analisados`, `Publicados`, `Disponíveis`, `Todos`, **sem título grande no topo** e **sem nenhum botão de Trabalhos em Lote**. | **5 abas diretas** (`Pendentes`, `Analisados`, `Publicados`, `Disponíveis`, `Todos`), **sem título grande no topo** e **sem nenhum botão de Trabalhos em Lote**. |
| **Botão `Novo Planejamento com IA` em `/lotes`** | Abre o modal `CreatePlanDrawer`. | **Redireciona direto** para `/catalogo/importacao?view=busca`. |
| **Modal de Importação Manual** | Título "Importar Planilha", card de download CSV/modelo poluído e prompt sempre aberto. | Renomeado para **`Importação Manual`**, focado em **Raw Text de IAs externas**, prompt **expansível/recolhível** e card de download de planilha **oculto**. |
| **Criação de Planejamento** | Cria a árvore vazia (`0` SKUs) aguardando o usuário rodar fila ou subcategoria. | **Switch ativo por padrão (`checked = true`)** para executar **Importação Estratégica Automática** dos *Top Best Sellers* já na criação do plano. |

---

## 2. Detalhamento por Frente de Trabalho

### Frente A — Mini Onboarding Imersivo (`/catalogo/importacao`)
Ao acessar `/catalogo/importacao` sem parâmetro `?view=`, exibir uma tela central limpa com **3 portais principais**:

1. **Busca & Planejamento** (`router.push('/catalogo/importacao?view=busca')`)
   - Ícone de busca/IA + descrição curta: *"Pesquise produtos, crie novos planejamentos por categoria com IA ou importe via texto bruto."*
   - Abre o **Container Imersivo de Busca**, contendo somente:
     - Barra discreta de retorno (`← Voltar ao Onboarding`).
     - Seletores em cascata (`Seção`, `Departamento`, `Categoria`, `Modelo de IA`), switch Automático/Manual e botão `Iniciar Planejamento` / busca.
     - Botão secundário **`Importação Manual`** (que abre o modal de Raw Text reestruturado) e que deve ser posicionado em um local nao tao importante.

2. **Produtos & SKUs** (`router.push('/catalogo/importacao?view=produtos')`)
   - Ícone de catálogo/esteira + contagem resumida de SKUs na esteira.
   - Abre o **Container Imersivo de Produtos & SKUs**:
     - **Topo limpo:** sem o título principal grande da página e **sem os dois botões do topo** (`Trabalhos em Lote` / `Importar Planilha`), mantendo apenas um botão discreto `← Voltar` e a barra de ações da esteira quando necessário.
     - **Sem botões de lote:** não exibir nenhum botão `Ver Trabalhos em Lote` dentro deste container.
     - **5 Abas Unificadas:**
       1. `Pendentes` (`status === 'draft' && !isAnalyzed`)
       2. `Analisados` (analisados / `quote_only` sem preço de custo + venda completos)
       3. `Publicados` (`published` com preço de custo e venda completos)
       4. `Disponíveis` (`available` / `inStock === true`, com preços completos e estoque próprio ou de fornecedor)
       5. `Todos` (visão consolidada de todos os SKUs da esteira)
     - Mantém os filtros (`Busca`, `Seção`, `Departamento`, `Categoria`, `Selecionar Todos`), legenda explícita das etapas e `Edição em Massa`.

3. **Trabalhos em Lote** (`Link` / `router.push('/catalogo/importacao/lotes')`)
   - Redireciona diretamente para a página `/catalogo/importacao/lotes`, que já opera em modo totalmente imersivo.

---

### Frente B — Fluxo `/catalogo/importacao/lotes` → `Busca`
- Em `apps/admin/src/app/catalogo/importacao/lotes/page.tsx`:
  - Alterar a ação do botão **`Novo Planejamento com IA`** para navegar diretamente para `/catalogo/importacao?view=busca` em vez de abrir `CreatePlanDrawer`.
  - Mantém o restante da central de lotes e detalhes (`/lotes/[id]`) intacto.

---

### Frente C — Repaginação do Modal `Importação Manual` (Raw Text)
No modal atualmente ligado ao botão de planilha (em `apps/admin/src/app/catalogo/importacao/page.tsx` e/ou componente dedicado):
1. **Botão de abertura:** renomear de `Importar Planilha` para **`Importação Manual`**.
2. **Título & Descrição do Modal:**
   - **Título:** `Importação Manual (Análise de Raw Text)`
   - **Descrição:** `Cole o texto bruto gerado por IAs externas (ChatGPT, Claude, Gemini) ou catálogos técnicos para estruturar e enviar produtos diretamente para a esteira.`
3. **Prompt com Expandir / Ocultar:**
   - Envolver o bloco do comando/prompt copiável em um card colapsável (fechado por padrão ou com toggle `Expandir Comando / Ocultar Comando`) para reduzir poluição visual ao abrir o modal.
4. **Remoção/Ocultação do Card de Planilha Modelo:**
   - Ocultar o container de download de modelo CSV/planilha (`Baixar Modelo`), mantendo o foco 100% na entrada e análise estruturada de **Raw Text**.

---

### Frente D — Importação Estratégica Automática no Planejamento
Evolução do fluxo de criação de planejamento (`ai-plan-category` + UI de Busca):

1. **Switch no Container de Busca (`checked = true` por padrão):**
   - Rótulo: **`Agent Best Sellers`**
   - Descrição: *"Ao concluir o planejamento da categoria, busca automaticamente os top 30 principais produtos líderes de venda e já os encaixa nas marcas, subcategorias e subcoleções corretas."*
2. **Execução Automática no Backend (pós-planejamento):**
   - Após `POST /api/catalogo/ai-plan-category` gerar o planejamento (`Marcas → Subcategorias → Subcoleções → Lotes`) e salvar em `ai_category_plans`:
   - Se `autoStrategicFill === true`:
     - Seleciona as subcategorias mapeadas (ou as principais subcategorias da categoria) e dispara o encaixe estratégico dos *Top Best Sellers* (reaproveitando o núcleo de `generateBulkProductsWithAi` + classificação por `matchedSubcollection` e `manufacturer`).
     - Grava os SKUs em `import_pipeline` (como rascunhos pendentes vinculados ao `planId`, `planBrand`, `planSubcategory`, `planSubcollection` e `planBatchId`) e atualiza os lotes no documento do plano.
     - Sincroniza qualquer marca nova retornada para o catálogo (`syncAiBrandsToCatalog`).
   - Ao abrir `/catalogo/importacao/lotes/[id]`, o usuário já encontra produtos reais de alto giro preenchidos na árvore, mesmo sem rodar a fila completa.

---

## 3. Fases de Implementação & Acompanhamento

| Fase | Escopo | Arquivos Principais | Critério de Pronto (Mensurável) | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Fase 1** | Mini Onboarding (3 botões), telas imersivas (`?view=busca`, `?view=produtos`), 5 abas (`Pendentes`, `Analisados`, `Publicados`, `Disponíveis`, `Todos`), remoção de botões/título do topo em `Produtos` e redirecionamento de `Novo Planejamento com IA` em `/lotes`. | `apps/admin/src/app/catalogo/importacao/page.tsx`<br>`apps/admin/src/app/catalogo/importacao/lotes/page.tsx` | Acesso sem `?view=` mostra exatamente 3 botões; `?view=produtos` exibe 5 abas sem botão de lotes e sem cabeçalho poluído; botão em `/lotes` abre `?view=busca`. | `[x] Concluída` |
| **Fase 2** | Renomear `Importar Planilha` → `Importação Manual`, novo título/descrição do modal, accordion Expandir/Ocultar no card de prompt e ocultação do card de download de modelo CSV. | `apps/admin/src/components/catalog/SpreadsheetImportDrawer.tsx` | Botão e modal exibem `Importação Manual`, prompt recolhível funcional, analisador estruturado de Raw Text ativo e nenhum bloco de download de planilha visível. | `[x] Concluída` |
| **Fase 3** | Switch `Preenchimento Estratégico Inicial` (`checked` por padrão) na Busca + execução automática pós-planejamento encaixando *best sellers* em marca, subcategoria e subcoleção. | `apps/admin/src/app/catalogo/importacao/page.tsx`<br>`apps/admin/src/app/api/catalogo/ai-plan-category/route.ts`<br>`apps/admin/src/lib/catalog/aiBulkGenerateServer.ts` | Novo plano criado com switch ativo já abre em `/lotes/[id]` com SKUs reais encaixados nas marcas/subcoleções. | `[x] Concluída` |
| **Fase 4** | Validação técnica completa (`tsc --noEmit` + `npm run build:admin`) e conferência visual no tema Vermelho Rubi & Branco (Light/Dark). | Todo o workspace `apps/admin` | `tsc --noEmit` e `npm run build:admin` com código de saída `0`. | `[x] Concluída` |
