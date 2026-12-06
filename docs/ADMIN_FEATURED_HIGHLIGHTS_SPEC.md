# Mini Spec — Controle de Destaques na Home (`isFeatured`) para o Agente Admin

Especificação para que o `apps/admin` controle quais **Departamentos**, **Categorias** e **Marcas** aparecem no feed principal da Home do `apps/client` através do atributo booleano `isFeatured`.

---

## 1. Regra de Sincronização (Firestore → Home do Client)
O `apps/client` já está preparado para ler `isFeatured: boolean` em todos os 3 módulos:
- **Departamentos (`categories` com `nodeType === 'department'`):**
  - Na Home (`DynamicCategoriesGrid.tsx`), exibe apenas os documentos com `isFeatured === true` (até 16).
  - Na página `/departamentos`, exibe **todos** os departamentos ativos.
- **Categorias (`categories` com `nodeType === 'category'`):**
  - Na Home (`DynamicCategoriesGrid.tsx`), exibe apenas as categorias com `isFeatured === true` (até 16).
  - Na página `/categorias`, exibe **todas** as categorias ativas.
- **Marcas (`brands`):**
  - Na Home (`DynamicBrandsStrip.tsx`), exibe apenas as marcas com `isFeatured === true` (até 18).
  - Na página `/marcas`, exibe **todas** as marcas ativas.

*(Obs.: enquanto nenhum item estiver marcado com `isFeatured: true` em cada coleção, o Client mantém fallback automático para não deixar a Home vazia.)*

---

## 2. O que Implementar no `apps/admin`
1. **Em `/catalogo/categorias` (`apps/admin/src/app/catalogo/categorias/page.tsx`):**
   - Adicionar `isFeatured: boolean` em `DeptNode` e `CatNode` (lendo `Boolean(d.isFeatured ?? false)` do Firestore).
   - Adicionar um switch/checkbox **"Destaque na Home (`isFeatured`)"** no painel de edição do **Departamento**, na aba *Dados Gerais* da **Categoria** e no `SideDrawer` de criação, salvando `isFeatured` no `categoriesRepo.update` / `create`.
2. **Em `/marcas` (`apps/admin/src/app/marcas/page.tsx`):**
   - O campo `isFeatured` já existe no `brandService.ts`; garantir que o toggle de estrela/destaque na listagem e no `BrandFormModal.tsx` esteja visível e fácil de ativar para controlar o container de marcas da Home.
