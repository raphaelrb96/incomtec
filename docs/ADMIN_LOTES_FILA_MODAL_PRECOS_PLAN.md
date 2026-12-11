# Planejamento — Ajustes de Geração de SKUs, Preços de Custo/Venda, Modal de Fila e Filas Personalizadas

Documento de planejamento para as correções e melhorias identificadas nos testes em [`/catalogo/importacao/lotes/[id]`](../apps/admin/src/app/catalogo/importacao/lotes/%5Bid%5D/page.tsx).

---

## 1. Diagnóstico & Objetivos

1. **Quantidade de SKUs no seletor (`BatchExecutionCard` + IA):**
   - **Problema observado:** mesmo selecionando **`Máximo` (`30`)**, a geração retorna menos SKUs que o escolhido.
   - **Causas identificadas:**
     1. O prompt em `aiBulkGenerateServer.ts` pede `${safeCount} produtos`, mas sem exigir estritamente que o JSON final contenha exatamente `${safeCount}` itens distintos (o LLM costuma parar entre 12 e 18 itens).
     2. Ao alterar o seletor no `BatchExecutionCard`, se o usuário clicar rapidamente em **Gerar**, o estado local pode ainda estar aguardando o retorno do `updateDoc` no Firestore.
   - **Solução:**
     - Estado otimista imediato no seletor do `BatchExecutionCard` (`targetCount` atualizado na hora e passado direto na chamada de geração).
     - Reforço explícito no prompt de `aiBulkGenerateServer.ts` exigindo **exatamente `${safeCount}` itens** na lista `products` (com fallback de complemento automático caso venha abaixo de 80% do pedido em lotes maiores).

2. **Exibição de Preço de Custo e Preço de Venda no Modal do Olho (`BatchSkusDrawer`):**
   - **Problema observado:** o modal aberto pelo botão **Olho** mostra apenas um preço (`price`).
   - **Causas identificadas:**
     1. `aiBulkGenerateServer.ts` já gera `costPrice`, `costPriceUsd`, `priceUsd` e `price`, porém `executeCategoryPlanBatch` em `categoryPlansService.ts` gravava apenas `price` e `priceUsd` (sem `costPrice` e `costPriceUsd`).
     2. O listener `planSkus` em `lotes/[id]/page.tsx` não lia `costPrice` / `costPriceUsd` para o `BatchPipelineItem`.
     3. `BatchSkusDrawer.tsx` exibia apenas `sku.price`.
   - **Solução:**
     - Gravar `costPrice` e `costPriceUsd` também em `executeCategoryPlanBatch` (igual ao worker da fila).
     - Ler `costPrice` e `costPriceUsd` em `BatchPipelineItem` / `lotes/[id]/page.tsx`.
     - Atualizar `BatchSkusDrawer.tsx` para exibir claramente **Descrição** + **Preço de Custo** (`R$` / `US$`) e **Preço de Venda** (`R$`) lado a lado em cada card do modal.

3. **Limpeza do Card Inicial + Modal Dedicado de Execução e Fila (`QueueExecutionDrawer`):**
   - **Problema observado:** o topo direito do card inicial possui muitos botões juntos (`Modelo`, `Executar Próximo Lote`, `Executar Fila`, `Esteira`, `Logs`, `Excluir`), poluindo a primeira visão.
   - **Solução:**
     - Substituir toda essa barra no card inicial por **um único botão limpo** (ex.: **`Execução & Fila`**).
     - Ao clicar, abrir um **Modal / Drawer completo (`QueueExecutionDrawer`)** contendo:
       - Seletor de **Modelo de IA** (`SelectDropdown`).
       - Configurador de **Fila Personalizada** (escopo + contagem de lotes pendentes).
       - Botões **Executar Próximo Lote** e **Executar Fila (N lotes)** / **Pausar Fila**.
       - Atalhos organizados para **Esteira de Rascunhos**, **Logs da Fila** e **Excluir Planejamento**.

4. **Filas Personalizadas no Servidor (Todas as Marcas, 1 Marca ou 1 Subcategoria):**
   - **Problema observado:** hoje a fila do servidor só filtra por todas as marcas ou 1 marca (`queueBrandId`), sem permitir rodar a fila apenas de uma subcategoria específica.
   - **Solução:**
     - Adicionar `queueScope?: 'all' | 'brand' | 'subcategory'` e `queueSubcategoryId?: string` em `AiCategoryPlan` (`categoryPlan.ts` e `categoryPlansService.ts`).
     - Atualizar `/api/catalogo/ai-plan-queue-start` e `/api/catalogo/ai-plan-queue-step` para filtrar os lotes `pending` pelo escopo escolhido (`all`, `brandId` ou `brandId + subcategoryId`).
     - Atualizar `ServerQueuePanel` e as etiquetas `#1, #2, #3` nos cards para refletirem o escopo ativo da fila personalizada.

---

## 2. Etapas de Implementação

| Etapa | Escopo | Arquivos Principais |
|---|---|---|
| **Etapa 1** | Garantir quantidade exata de SKUs no prompt + estado otimista + gravar `costPrice`/`costPriceUsd` na geração individual | `aiBulkGenerateServer.ts`, `categoryPlansService.ts`, `BatchExecutionCard.tsx` |
| **Etapa 2** | Exibir `Preço de Custo`, `Preço de Venda` e descrição completa no modal do Olho | `categoryPlansService.ts`, `lotes/[id]/page.tsx`, `BatchSkusDrawer.tsx` |
| **Etapa 3** | Suporte a Filas Personalizadas (`all`, `brand`, `subcategory`) no modelo e backend | `categoryPlan.ts`, `categoryPlansService.ts`, `ai-plan-queue-start/route.ts`, `ai-plan-queue-step/route.ts` |
| **Etapa 4** | Criar `QueueExecutionDrawer` e simplificar o Card Inicial para botão único em `lotes/[id]` | `QueueExecutionDrawer.tsx`, `ServerQueuePanel.tsx`, `lotes/[id]/page.tsx` |
| **Etapa 5** | Validação TypeScript e Build de Produção | `tsc --noEmit` + `npm run build:admin` |
