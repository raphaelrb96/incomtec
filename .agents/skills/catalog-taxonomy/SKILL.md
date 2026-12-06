---
name: catalog-taxonomy
description: >-
  Guia e procedimento auto-atualizável para criação, padronização e manutenção de
  Departamentos, Categorias e Atributos Paramétricos do catálogo B2B INCOMTEC no
  Firestore (coleção `categories`, banco `default`). Use sempre que o usuário pedir
  para criar, organizar, importar ou revisar departamentos, categorias ou atributos.
---

# Taxonomia de Catálogo B2B (Departamentos, Categorias & Atributos)

Esta skill orienta a criação consistente de **Departamentos**, **Categorias** e **Templates de Atributos Paramétricos** no projeto INCOMTEC (`apps/admin` e `apps/client`), garantindo compatibilidade com [`/catalogo/categorias`](file:///c:/Users/Vaio/Projetos/incomtec/apps/admin/src/app/catalogo/categorias/page.tsx) e [`ProductEditorForm`](file:///c:/Users/Vaio/Projetos/incomtec/apps/admin/src/components/products/ProductEditorForm.tsx).

---

## 1. Contrato de Dados no Firestore (`categories`, banco `default`)

### Departamento (`nodeType: "department"`)
- `nodeType`: `"department"`
- `sectionType`: sessão principal do catálogo (ex.: `"Electronic Components"`, `"Automação Industrial"`)
- `code`: código curto único em caixa alta (ex.: `"SEM"`, `"CON"`, `"AUT-CTL"`, `"AUT-SEN"`)
- `name`: nome legível em PT-BR (ex.: `"Controladores e CLPs"`)
- `slug`: kebab-case sem acentos (ex.: `"controladores-e-clps"`)
- `categoryCount`: número de categorias filhas (`number`)
- `productCount`: contagem de SKUs (`number`, inicia em `0`)
- `isActive`: `true`

### Categoria (`nodeType: "category"`)
- `nodeType`: `"category"`
- `code`: prefixo do departamento + código (ex.: `"SEN-IND"`, `"CLP-MOD"`)
- `departmentId`: ID do documento do departamento pai
- `departmentName`: nome do departamento pai
- `name`: nome da categoria (ex.: `"Sensores Indutivos"`)
- `slug`: kebab-case sem acentos (ex.: `"sensores-indutivos"`)
- `level`: `1` (ou `2` se subcategoria)
- `productCount`: `0`
- `isActive`: `true`
- `attributeTemplates`: array de objetos `AttributeTemplate`:
  - `code`: snake_case sem acentos (ex.: `"tensao_operacao"`)
  - `name`: rótulo em PT-BR (ex.: `"Tensão de Operação"`)
  - `unit`: unidade normalizada (ex.: `"V"`, `"mA"`, `"mm"`, `"Hz"`, `"°C"`, `"IP"`, `""`)
  - `isFilterable`: `boolean` (`true` para aparecer nos filtros facetados da loja)
  - `showInParametricTable`: `boolean` (`true` para colunas da tabela paramétrica)

---

## 2. Fluxo Obrigatório de Execução (Auto-Atualizável)

Sempre que for criar ou atualizar departamentos/categorias:

1. **Consultar o estado vivo:**
   - Leia [taxonomy-registry.json](./references/taxonomy-registry.json) para reutilizar unidades padrão, prefixos de código e evitar duplicidade.
   - Se tiver acesso ao Firestore (`apps/admin/firebase-adminsdk.json` + `getFirestore(app, 'default')`), consulte `categories` antes de gravar para sincronizar `id`, `code` e `slug` reais.
2. **Validar e Normalizar antes de gravar:**
   - Garantir `code` único em caixa alta e `slug` único sem acentos.
   - Toda categoria técnica deve receber de **3 a 6 `attributeTemplates`** relevantes para engenharia/compras B2B.
   - Padronizar unidades conforme `standardUnits` em `taxonomy-registry.json` (ex.: usar `"V"` em vez de misturar `"VDC"` / `"Volts"`).
3. **Gravar no Firestore & Atualizar `categoryCount`:**
   - Ao criar uma categoria vinculada a um departamento, incrementar `categoryCount` no departamento pai.
4. **Auto-atualizar esta skill:**
   - Após criar/alterar departamentos, categorias ou novos atributos/unidades, atualize [taxonomy-registry.json](./references/taxonomy-registry.json) com os novos registros e `lastSyncedAt` para que a próxima execução já conheça toda a árvore atualizada.

---

## 3. Resumo da Taxonomia Atual (Sincronizada)

- **Total:** **37 departamentos** e **571 categorias** no Firestore (`default` / `categories`).
- **Sessão `Electronic Components`:** 17 departamentos (`SEM`, `PRT`, `CON`, `ELM`, `EMB`, `ENC`, `DEV`, `LED`, `OPT`, `PAS`, `PWR`, `RFW`, `SEN`, `TST`, `THM`, `TLS`, `WIR`).
- **Sessão `Automação Industrial`:** 20 departamentos (`AUT-BRK`, `AUT-REL`, `AUT-CTL`, `AUT-ENC`, `AUT-IO`, `AUT-HMI`, `AUT-LGT`, `AUT-MOT`, `AUT-NET`, `AUT-MTR`, `AUT-PWR`, `AUT-SWI`, `AUT-ROB`, `AUT-SEN`, `AUT-TBL`, `AUT-THM`, `AUT-TLS`, `AUT-VLV`, `AUT-WIR`, `AUT-WCM`).

---

## 4. Template de Prompt para Capas de Departamentos (Estilo Imersivo)

Sempre que for gerar imagens de capa para os departamentos (`16:9`, sem grid/divisórias, sem texto/logos), utilizar este modelo:

```text
Immersive, seamless photorealistic studio scene of an electronics/industrial engineering workbench densely and naturally arranged with diverse [ELEMENTOS DO DEPARTAMENTO], realistic depth of field, matte dark charcoal slate surface, subtle warm amber and cool cyan architectural studio lighting, high-tech B2B industrial catalog hero cover, 8k, 16:9 widescreen, no text, no labels, no logos, no watermarks, no grid lines.
```
