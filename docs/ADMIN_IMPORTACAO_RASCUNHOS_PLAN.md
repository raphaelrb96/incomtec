# Planejamento — Aba de Rascunhos em Dois Containers (`Pendentes` e `Analisados`)

Documento de arquitetura e fluxo operacional da aba **Rascunhos** na página de **Importação de Produtos** (`apps/admin/src/app/catalogo/importacao/page.tsx`).

---

## 1. Objetivo
Organizar a triagem de produtos recém-importados (via IA, API ou CSV) substituindo o antigo Kanban por uma divisão clara em **dois containers separados** dentro da aba **Rascunhos**:

1. **Container 1 — `Pendentes`:** itens com `status === 'draft'` ainda não revisados (`!isAnalyzed`).
2. **Container 2 — `Analisados`:** itens com `status === 'draft'` já conferidos (`isAnalyzed === true`) e prontos para publicação em lote no catálogo oficial (`products`).

---

## 2. Modelo de Dados (`import_pipeline`)
- `status`: `'draft' | 'published' | 'quote_only'`
- `isAnalyzed` (`boolean`): indica se o rascunho já passou pela revisão técnica/comercial.
  - Compatibilidade com registros anteriores: `Boolean(data.isAnalyzed ?? data.pipelineStage === 'review')`.
- `pipelineStage`: mantido sincronizado (`'captured'` quando pendente, `'review'` quando analisado) para retrocompatibilidade com filtros e ações em lote.

---

## 3. Fluxo de Trabalho na Interface
1. **Entrada de Novos Itens:** produtos salvos da aba **Busca** ou importados em lote entram na aba **Rascunhos**.
2. **Triagem nos Cards Compactos:**
   - **Expandir (`ChevronDown`):** exibe resumo da descrição, origem e link do datasheet sem poluir o card com especificações técnicas.
   - **Visualizar (`Eye`):** abre o modal aprofundado com imagem ampliável, metadados, descrição completa e tabela de todas as especificações técnicas + botão rápido para marcar como **Analisado** ou voltar para **Pendentes**.
   - **Editar (`Pencil`):** abre o editor completo do item.
   - **Alternar Status de Análise (`CheckCircle2` / `RotateCcw`):** move instantaneamente o card entre os containers **Pendentes** e **Analisados** via `updateDoc`.
3. **Ações em Massa:** seleção independente por container (*Selecionar todos* em Pendentes ou em Analisados) para edição em lote de departamento, categoria, atributos, markup ou publicação direta.

---

## 4. Arquivos Relacionados
- `apps/admin/src/app/catalogo/importacao/page.tsx`
- `docs/ADMIN_IMPORTACAO_RASCUNHOS_PLAN.md`
