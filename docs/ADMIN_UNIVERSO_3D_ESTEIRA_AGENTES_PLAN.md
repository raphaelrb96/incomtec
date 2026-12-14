# Masterplan Técnico & Visual — Universo 3D Dual INCOMTEC (Esteira de Produtos + Sub-Universo de Agentes IA)

> **Princípio Inviolável de Isolamento:** Todo este projeto será construído em um **módulo 100% novo e isolado** (`apps/admin/src/features/pipeline-3d/` + rota `/catalogo/universo-3d`), consumindo os dados do Firestore apenas em modo de **leitura reativa (`onSnapshot`)**. Nenhuma página, API ou fluxo já funcional (`/catalogo/importacao`, `/catalogo/importacao/lotes`, filas, raw text ou webhooks) será alterado ou colocado em risco.

---

## 1. Visão Conceitual: Um Mundo 3D Dentro de Outro Mundo 3D

O módulo cria uma **Central de Operações Espacial em 3D (Digital Twin)** da operação de catalogação da INCOMTEC, composta por **dois universos interligados por um Portal Cinematográfico**:

```mermaid
flowchart LR
  subgraph W1["MUNDO 1 — ESTEIRA MACRO DE PRODUTOS (6 Estações)"]
    direction LR
    E1["01. Porta de Entrada<br/>Motor de IA (Portal Clicável)"]
    D1["02. Depósito 1<br/>Pendentes (Rascunhos)"]
    D2["03. Depósito 2<br/>Analisados (Cotação)"]
    D3["04. Depósito 3<br/>Publicados (Loja Oficial)"]
    D4["05. Depósito 4<br/>Disponíveis (Estoque)"]
    S1["06. Porta de Saída<br/>Site Oficial INCOMTEC"]
    E1 --> D1 --> D2 --> D3 --> D4 --> S1
  end

  subgraph W2["MUNDO 2 — SUB-UNIVERSO DOS AGENTES EM BACKGROUND"]
    direction LR
    A1["A1. Captura & Taxonomia"]
    A2["A2. Marcas & Logos"]
    A3["A3. Arquiteto 4 Níveis"]
    A4["A4. Best Sellers Auto"]
    A5["A5. 3 Motores de Execução<br/>(Individual / Estratégico / Fila Servidor)"]
    A6["A6. Validador & Despacho<br/>(Preços, Imagens, MPN)"]
    A1 --> A2 --> A3 --> A4 --> A5 --> A6
  end

  E1 -. "Clique / Portal Dive 3D" .-> W2
  A6 -. "Túnel de Saída (SKUs)" .-> D1
```

---

## 2. Escolha de Engenharia 3D (Segura para React 19.3 + Next.js 16 Turbopack)

### Stack Recomendada: **Three.js Puro (`three` + `@types/three`) encapsulado em Engine Modular React**
- **Por que NÃO usar `@react-three/fiber` neste momento?**
  - O `apps/admin` utiliza **React 19.3.0** + **Next.js 16.4.6 (Turbopack)**. Bibliotecas baseadas em reconciler customizado do React frequentemente quebram ou geram conflitos de *peer dependencies* com React 19.3.
- **Por que `three` puro com arquitetura de classes/controladores é superior aqui?**
  1. **Zero conflito de versão** com React 19.3 / Next 16 e build `standalone`.
  2. **Bundle 100% isolado:** carregado exclusivamente via `next/dynamic(..., { ssr: false })` na rota `/catalogo/universo-3d` (0 KB adicionados às demais páginas do admin).
  3. **Performance de 60 FPS garantida:** todas as caixinhas 3D dos 4 depósitos usam `THREE.InstancedMesh` (centenas de caixas em 1 único *draw call* na GPU).
  4. **Controle matemático absoluto de câmera:** cálculo exato de *bounding box* para garantir que **todas as estações apareçam simultaneamente na tela em qualquer resolução ou proporção**, além de animação suave de *Portal Dive* (mergulho de câmera) entre Mundo 1 e Mundo 2.
  5. **Gestão de memória limpa:** `.dispose()` completo de geometrias, materiais e renderer ao sair da página + pausa automática do loop quando `document.hidden === true`.

---

## 3. Mundo 1 — A Esteira Macro de Produtos (6 Estações Reais)

### 3.1. As 6 Estações na Sequência Operacional

| # | Estação 3D | Papel no Negócio | Origem Real dos Dados (Firestore) | Visual 3D & Identidade |
| :--- | :--- | :--- | :--- | :--- |
| **01** | **Porta de Entrada: Motor de IA** | Portal de geração e entrada de SKUs na esteira. **Clicável para mergulhar no Mundo 2.** | `ai_category_plans` (filas ativas, planos ativos) + `ai_usage_logs` (últimas chamadas) | Portal/Reator arquitetônico em **Vermelho Rubi (`#9b111e`)** com 2 anéis orbitais girando (velocidade acelera quando há fila ativa no servidor!). |
| **02** | **Depósito 1: Pendentes** | Rascunhos recém-gerados pela IA ou Raw Text aguardando revisão inicial. | `import_pipeline` onde `status === 'draft' && !isAnalyzed` | Base industrial com palete de caixinhas e LED de status **Âmbar/Rubi Escuro**. |
| **03** | **Depósito 2: Analisados** | Produtos revisados sem preço completo (custo + venda), disponíveis **somente para cotação**. | `import_pipeline` onde classificado como `analyzed` (`quote_only` ou analisado sem preço completo) | Base industrial com palete de caixinhas e LED **Branco/Rubi Suave**. |
| **04** | **Depósito 3: Publicados** | Produtos com **preço de custo e venda completos**, ativos para cotação e venda na loja oficial. | `import_pipeline` classificado como `published` (com preços completos) | Base industrial com palete de caixinhas e LED **Esmeralda (`#10b981`)**. |
| **05** | **Depósito 4: Disponíveis** | Produtos publicados com preço completo **+ estoque próprio ou de fornecedor**. | `import_pipeline` classificado como `available` (`status === 'available'` ou `inStock === true`) | Base industrial com palete de caixinhas e LED **Ciano Industrial (`#0ea5e9`)**. |
| **06** | **Porta de Saída: Site Oficial** | Vitrine oficial B2B INCOMTEC recebendo os produtos prontos para comercialização. | `products` publicados + soma de `Publicados + Disponíveis` | Portal luminoso de saída em vidro translúcido + arco **Vermelho Rubi & Branco**, emitindo feixes de entrega. |

> **Consistência de Regras:** A classificação dos 4 depósitos reutilizará a **mesma lógica exata** (`classifyPipelineItem` + `hasCompletePrices`) já validada em `/catalogo/importacao?view=produtos`, extraída para um helper compartilhado sem alterar o comportamento atual.

### 3.2. Sistema Volumétrico de Empilhamento em 4 Níveis (Caixinhas 3D)

Cada um dos **4 Depósitos (`02` a `05`)** renderiza caixinhas 3D estilizadas (com tampa chanfrada, selo técnico e brilho sutil) usando **4 níveis físicos de empilhamento** calculados a partir da quantidade real de SKUs naquele depósito:

| Nível | Nome | Faixa de SKUs (Real) | Geometria de Empilhamento 3D | Feedback Visual Adicional |
| :--- | :--- | :--- | :--- | :--- |
| **0** | **Vazio (Standby)** | `0` | Nenhuma caixa; piso da baia com grid tracejado suave. | Etiqueta `0 SKUs · Aguardando` |
| **1** | **Baixo** | `1 – 15` | **1 camada rasa** (grade `3×2`, até 6 caixas sobre o palete). | Borda de base com brilho sutil (30%). |
| **2** | **Médio** | `16 – 60` | **2 camadas empilhadas** (até 14 caixas com leve variação orgânica de rotação ±2°). | Borda iluminada (60%) + mini indicador lateral `MÉDIO`. |
| **3** | **Alto** | `61 – 200` | **3 camadas densas** (até 24 caixas em bloco compacto de depósito). | Coluna luminosa vertical (85%) + indicador `ALTO`. |
| **4** | **Muito Alto** | `201+` | **4 camadas (torre completa)** (até 36 caixas + topo destacado). | Pulso energético de alta capacidade (100%) + indicador `MUITO ALTO`. |

- **Animação de Esteiras entre Depósitos:**
  - Entre cada estação existem trilhos metálicos com setas luminosas de fluxo.
  - Pequenas cápsulas/caixinhas luminosas percorrem as esteiras em tempo real:
    - Fluxo acelerado `01 → 02` quando há fila ativa no servidor (`queueState === 'running'`).
    - Fluxo constante `04/05 → 06` representando a sincronização com o Site Oficial.

---

## 4. Mundo 2 — Sub-Universo 3D dos Agentes em Background (Dentro do Motor de IA)

Ao clicar na **Estação 01 (`Porta de Entrada: Motor de IA`)** no Mundo 1:
1. A câmera executa um **Portal Dive** (interpolação cúbica `easeInOutCubic` de `850ms` atravessando o arco do Motor de IA com pulso luminoso em Vermelho Rubi).
2. O cenário macro dá lugar ao **Sub-Universo Interno dos Agentes**, com estética de *laboratório neural / fábrica de agentes* (piso circuito minimalista, anéis de dados, núcleos flutuantes).
3. Um botão fixo no topo esquerdo **`← Voltar à Esteira Principal (ESC)`** permite emergir de volta ao Mundo 1 com a animação reversa.

### 4.1. As 6 Estações Reais de Agentes em Sequência

| # | Estação de Agente | O que representa no código real | Estado Vivo / Animação |
| :--- | :--- | :--- | :--- |
| **A1** | **Agente de Recorte & Taxonomia** | Leitura de `Seção → Departamento → Categoria` + `refinementPrompt` e resolução do modelo Gemini ativo (`modelResolver.ts`). | Pulsa quando há planejamento recente ou busca ativa. |
| **A2** | **Agente de Marcas & Logos** | Descoberta de fabricantes líderes via `google_search`, validação de `logoUrl` e gravação automática em `brands` (`syncAiBrandsToCatalog`). | Exibe anel com contador real de marcas sincronizadas nos planos. |
| **A3** | **Agente Arquiteto 4 Níveis** | Geração do template `Subcategorias → Subcoleções → Lotes` e replicação zero-token por marca (`expandTemplateAcrossBrands` em `ai-plan-category`). | Renderiza mini árvore holográfica 3D giratória sobre o pedestal. |
| **A4** | **Agente Best Sellers (Estratégico Auto)** | Execução do switch automático pós-planejamento (`autoStrategicFill`) encaixando os principais best sellers nas marcas e subcoleções corretas. | Destaque rubi/dourado sutil quando planos foram criados com preenchimento inicial. |
| **A5** | **Hub dos 3 Motores de Execução** | Bifurca visualmente em **3 sub-trilhos paralelos**:<br>• **Trilho 1:** Lote Individual (`ai-bulk-generate`)<br>• **Trilho 2:** Importação Estratégica / Encaixe Raso (`ai-category-expand`)<br>• **Trilho 3:** **Fila Automática no Servidor** (`ai-plan-queue-start` / `step` com lock 90s e logs) | Quando `queueState === 'running'`, o **Trilho 3** acende em Vermelho Rubi vibrante com partículas correndo e HUD exibindo `Lote X de Y · <Marca › Título>` ao vivo! |
| **A6** | **Agente Validador & Despacho** | Garante `price > costPrice`, valida `imageUrl` (`HEAD/GET`), deduplica MPNs contra `products` + `import_pipeline`, registra `ai_usage_logs` e envia SKUs para o Depósito 1 (`Pendentes`). | Túnel de saída brilhante — clicar nele leva de volta ao Mundo 1 focado no Depósito `Pendentes`! |

---

## 5. Engenharia de Responsividade Total (`ResponsiveViewportSolver`)

Para cumprir 100% o requisito de **ver todas as operações simultaneamente na tela, independente do dispositivo**:

### 5.1. 3 Geometrias de Layout Automáticas (Baseadas no Aspect Ratio Real do Container)

| Dispositivo / Aspect Ratio | Layout Espacial 3D | Organização das 6 Estações | Enquadramento |
| :--- | :--- | :--- | :--- |
| **Desktop / Ultrawide** (`width / height >= 1.35`) | **Linha Panorâmica em Arco Suave** | `01 — 02 — 03 — 04 — 05 — 06` lado a lado (eixo X), visão isométrica elevada (`~34°`). | 100% visível sem scroll horizontal. |
| **Tablet / Tela Quadrada** (`0.85 <= ratio < 1.35`) | **Serpentina em S (2 linhas × 3 colunas)** | Linha superior: `01 → 02 → 03`<br>Curva 180° à direita<br>Linha inferior: `06 ← 05 ← 04` | Aproveita altura + largura sem encolher os depósitos. |
| **Mobile Portrait** (`ratio < 0.85`) | **Zig-Zag Vertical Compacto (3 linhas × 2 colunas)** | Linha 1: `01 → 02`<br>Linha 2: `04 ← 03`<br>Linha 3: `05 → 06` | Todas as 6 estações grandes, clicáveis por toque e 100% dentro da tela do celular! |

### 5.2. Algoritmo Matemático de Auto-Fit da Câmera
A cada redimensionamento (`ResizeObserver` no container do `<canvas>`):
1. Recalcula as coordenadas `(x, y, z)` das 6 estações conforme o breakpoint de aspect ratio (com transição suave entre layouts).
2. Computa a `THREE.Box3` englobando todas as estações + altura máxima de empilhamento (Nível 4) + margem de segurança (`padding = 1.18`).
3. Calcula a distância exata da câmera considerando `fov` vertical e `fov` horizontal (`2 * atan(tan(vFov/2) * aspect)`), posicionando a câmera e o `target` de modo que **nenhuma estação nunca fique cortada**, nem no ultrawide 34", nem no notebook 1366×768, nem no celular 390×844!
4. Suporta **órbita limitada e gentil** (arrastar para inclinar levemente + botão `Recentralizar Câmera`), evitando que o usuário "se perca no espaço".

---

## 6. Experiência Visual High-Ticket, Tema Light/Dark & Interatividade HUD

### 6.1. Estética & Paleta INCOMTEC (Vermelho Rubi & Branco)
- **Dark Mode (Padrão Espacial):** fundo obsidian profundo (`#09090b`), grade arquitetônica sutil (`#18181b`), iluminação principal branca fria + *rim light* em Vermelho Rubi (`#9b111e`), caixas com acabamento fosco acetinado e bordas emissivas sutis por etapa.
- **Light Mode (Estúdio Arquitetônico):** fundo estúdio claro (`#f4f4f5` / `#ffffff`), piso branco/cinza técnico limpo, sombras suaves realistas, contraste alto nos títulos e badges (vermelho rubi forte com texto branco; superfícies claras com texto grafite escuro).

### 6.2. Interatividade & Painéis Contextuais (HUD + Drawer)
- **Etiquetas 3D Projetadas (HTML Overlay):** cada estação exibe um marcador flutuante nítido (projetado de 3D → 2D via `vector.project(camera)`), nunca pixelado, contendo:
  - Nome da estação + contagem exata de SKUs (ou status do agente) + badge do nível de empilhamento (`Baixo`, `Médio`, `Alto`, `Muito Alto`).
- **Hover 3D:** ao passar o mouse sobre qualquer depósito ou agente, a plataforma eleva suavemente (`+0.12` no eixo Y), intensifica o contorno luminoso e exibe dica rápida (`Clique para inspecionar`).
- **Clique em qualquer Depósito (Mundo 1):** abre um **`SideDrawer` lateral** com:
  - Resumo do depósito (total de SKUs, nível de empilhamento, regra da etapa).
  - Prévia dos últimos 12 SKUs reais daquela etapa (miniatura, MPN, fabricante, custo/venda).
  - Botão de ação rápida: **`Abrir na Esteira (/catalogo/importacao?view=produtos)`** ou **`Abrir Produtos (/produtos)`**.
- **Clique na Porta de Entrada (`Motor de IA`):** mergulha no **Mundo 2 (Sub-Universo dos Agentes)**.
- **Clique na Porta de Saída (`Site Oficial`):** abre drawer com total de produtos publicados no catálogo oficial + atalho para `/produtos` e prévia da vitrine.
- **Clique em qualquer Agente (Mundo 2):** abre drawer com o status real daquele agente, planos ativos (`ai_category_plans`), logs recentes (`ai_usage_logs` / fila do servidor) e atalhos para `/catalogo/importacao/lotes` e `/ia/analise`.

---

## 7. Arquitetura de Pastas (Módulo 100% Isolado)

```text
apps/admin/src/
├── app/
│   └── catalogo/
│       └── universo-3d/
│           └── page.tsx                    # Nova página isolada (dynamic import ssr:false)
└── features/
    └── pipeline-3d/
        ├── types.ts                        # Tipos dos 2 mundos, estações, níveis e telemetria
        ├── data/
        │   └── usePipeline3DData.ts        # Hook read-only (onSnapshot) de import_pipeline, plans, products, brands e ai_usage_logs
        ├── engine/
        │   ├── responsiveLayout.ts         # ResponsiveViewportSolver (Desktop Arco / Tablet S / Mobile Zig-Zag + Auto-Fit)
        │   ├── crateStackBuilder.ts        # Gerador de posições dos 4 níveis de empilhamento + InstancedMesh
        │   ├── worldMacroScene.ts          # Construtor do Mundo 1 (6 estações + esteiras + portais)
        │   ├── worldAgentsScene.ts         # Construtor do Mundo 2 (6 estações de agentes + 3 trilhos de execução)
        │   └── Pipeline3DEngine.ts         # Orquestrador WebGL, transição Portal Dive, Raycaster, projeção HUD e dispose()
        └── components/
            ├── Pipeline3DCanvas.tsx        # Wrapper React do canvas + ResizeObserver + overlays HTML projetados
            ├── Pipeline3DHud.tsx           # Barra superior minimalista (Switch Mundo 1/2, Reset Câmera, KPIs ao vivo)
            └── StationInspectorDrawer.tsx  # SideDrawer contextual para Depósitos, Site Oficial e Agentes
```

**Alteração mínima fora do módulo:** apenas 1 novo item de navegação em `apps/admin/src/components/AdminSidebar.tsx` (`Universo 3D` → `/catalogo/universo-3d`). Todo o resto do sistema permanece **100% intocado**.

---

## 8. Cronograma de Execução em 6 Fases Mensuráveis

| Fase | Entregável | Critério de Pronto (Verificável) | Status |
| :--- | :--- | :--- | :--- |
| **Fase 1 — Fundação & Dados Reais** | Instalar `three` + `@types/three` em `apps/admin`; criar `features/pipeline-3d/types.ts` e `usePipeline3DData.ts` lendo em tempo real `import_pipeline`, `ai_category_plans`, `products`, `brands` e `ai_usage_logs`; criar rota `/catalogo/universo-3d` e link no Sidebar. | Rota `/catalogo/universo-3d` abre isolada e exibe os contadores reais de cada uma das 6 estações em tempo real. | `[x] Concluída` |
| **Fase 2 — Motor 3D & Responsividade Matemática** | Criar `responsiveLayout.ts` (Arco Desktop / Serpentina Tablet / Zig-Zag Mobile + auto-fit de frustum) e `Pipeline3DEngine.ts` (WebGLRenderer, sombras suaves, iluminação Light/Dark, Raycaster, pausa em aba oculta e dispose limpo). | Redimensionar a janela de 1920px até 390px mantém 100% das 6 estações enquadradas sem corte e a 60 FPS. | `[x] Concluída` |
| **Fase 3 — Mundo 1 (Esteira + 4 Depósitos + 4 Níveis)** | Criar `crateStackBuilder.ts` (`InstancedMesh` para Níveis Baixo/Médio/Alto/Muito Alto) e `worldMacroScene.ts` (Porta de Entrada Motor de IA, 4 Depósitos com empilhamento real, Porta de Saída Site Oficial e esteiras animadas). | Caixinhas refletem em tempo real o volume do Firestore em 4 níveis visuais claros e partículas percorrem as esteiras. | `[x] Concluída` |
| **Fase 4 — Transição de Portal & Mundo 2 (Sub-Universo de Agentes)** | Criar `worldAgentsScene.ts` (6 estações reais de agentes + 3 trilhos de execução) e implementar o **Portal Dive** cinematográfico ao clicar na Porta de Entrada (e `ESC` / botão para voltar). | Clicar no Motor de IA mergulha suavemente no Sub-Universo 3D; filas ativas iluminam o Trilho 3 em tempo real. | `[x] Concluída` |
| **Fase 5 — HUD Projetado & Inspetor Contextual** | Criar `Pipeline3DHud.tsx` / `Pipeline3DCanvas.tsx` (etiquetas 3D→2D nítidas, KPIs ao vivo, controles de câmera) e `StationInspectorDrawer.tsx` (drawer com SKUs reais por depósito, métricas do site oficial e logs/status por agente). | Clicar em qualquer depósito ou agente abre dados reais com atalhos diretos para a operação. | `[x] Concluída` |
| **Fase 6 — Polimento Visual & Validação Final** | Ajustes finos de iluminação/materiais em Dark & Light Mode, verificação de responsividade multi-tela, `tsc --noEmit` e `npm run build:admin`. | `tsc --noEmit` e `npm run build:admin` com código de saída `0` e zero regressão nas páginas existentes. | `[x] Concluída` |

---

## 9. Decisões Confirmadas Antes de Codar (Para Alinhamento Rápido)
1. **Limiares dos 4 níveis de empilhamento:** inicialmente configurados como `Baixo (1–15)`, `Médio (16–60)`, `Alto (61–200)` e `Muito Alto (201+)` — definidos em uma constante central (`STACK_LEVEL_THRESHOLDS`) para fácil ajuste futuro.
2. **Acesso no Sidebar:** dentro do grupo **Catálogo e Estoque**, logo abaixo de `Importação de Produtos`, com o nome **`Universo 3D`** (ou outro nome que preferir).
3. **Zero alteração em módulos existentes:** todas as telas atuais de importação, lotes, filas e Raw Text permanecem exatamente como estão.
