# Masterplan V2 — Universo 3D Realista Estilo Jogo (Esteira de Produtos + Central de Agentes IA)

> **Princípios Invioláveis:**
> 1. **100% Fiel ao Negócio Real da INCOMTEC:** As referências visuais guiam o **nível de realismo, iluminação, materiais PBR e estética gamer**, mas **apenas o que faz sentido para nossa plataforma entra na cena** — foco total na **Esteira de Importação de Produtos** e nos **Agentes IA trabalhando em background** (sem elementos fictícios de frota/caminhões/empilhadeiras).
> 2. **100% Isolado:** Tudo roda no módulo exclusivo `apps/admin/src/features/pipeline-3d/` e rota `/catalogo/universo-3d`, sem alterar nada do que já está funcionando.
> 3. **Entrega Etapa por Etapa com Aprovação:** As etapas começam pelo **principal (a renderização realista do universo 3D)** para você avaliar o rumo visual logo na Etapa 01 e aprovar cada passo antes de avançarmos para o seguinte.

---

## 1. Interpretação das Referências Visuais (O que Entra vs. O que Fica Fora)

| Referência | O que APROVEITAMOS (Faz sentido para INCOMTEC) | O que DESCARTAMOS (Fora do escopo atual) |
| :--- | :--- | :--- |
| **Ref. 1 (Digital Twin Triagem)** | Galpão industrial escuro realista, **esteira rolante preta**, **pórticos de scanner óptico**, **braços robóticos articulados**, **porta-paletes altos** e iluminação dramática com sombras reais. | Pátio externo de caminhões, rodovias e frota de entrega. |
| **Ref. 2 (Laboratório de Agentes IA)** | **Piso quadriculado industrial com LEDs Vermelho Rubi**, **bancadas com braços robóticos**, **estações com mesas/monitores/operadores**, **mesa holográfica central** e **telões gigantes de telemetria** atrás. | — *(Aderência de 100% para o Mundo 2!)* |
| **Ref. 3 (Chão de Fábrica Automatizado)** | **Porta-paletes metálicos com caixas de papelão kraft reais (fita + etiqueta)**, **paletes de madeira**, **esteira com túnel scanner**, **braços robóticos** e **robôs AGV de chão** movendo caixas entre setores. | Caminhão baú estacionado na doca externa. |
| **Ref. 4 (HUD Gamer Interativo)** | **HUD flutuante limpo estilo jogo** (KPIs no topo, card inspetor compacto ao clicar em um setor/agente, timeline operacional inferior e controles rápidos de câmera). | Empilhadeiras (`FL-01`), containers marítimos e gestão de frota. |

---

## 2. Pesquisa Completa de Bibliotecas 3D (2025/2026) — React 19.3 + Next.js 16

### 2.1. Comparativo de Motores 3D
| Biblioteca / Engine | Vantagens | Limitações no Stack (`React 19.3` + `Next 16 Turbopack`) | Decisão |
| :--- | :--- | :--- | :--- |
| **`three` (`^0.187.0` — já instalado)** | Controle total de WebGL, PBR, `InstancedMesh`, `RoomEnvironment`, `PMREMGenerator`, `GLTFLoader` e zero conflito com React 19.3 / Next 16. | Requer arquitetura modular organizada (já estruturada em `features/pipeline-3d/engine/`). | **MOTOR PRINCIPAL** |
| **`@react-three/fiber` v9 + `@react-three/drei`** | Composição declarativa em JSX para React 19. | Requer alinhamento rígido de peer-deps (`r3f@9`, `drei@10`, `postprocessing@3`) e `transpilePackages` no Turbopack, sem ganho visual sobre Three.js modular com `postprocessing` + `n8ao`. | **Não necessário** |
| **Babylon.js / PlayCanvas** | Motores pesados ou orientados a editor externo em nuvem. | Peso elevado de bundle e fricção para sincronizar tempo real com Firestore + React. | **Descartado** |

### 2.2. Stack Gamer AAA Escolhida (Leve, Realista e 100% Compatível)
| Função | Biblioteca | Por que é essencial para parecer um JOGO realista |
| :--- | :--- | :--- |
| **Render PBR & Sombras** | `three` (`^0.187.0`) | `PMREMGenerator` + `RoomEnvironment` (reflexos metálicos reais), `PCFSoftShadowMap`, `InstancedMesh` a 60 FPS e suporte nativo a `GLTFLoader`/`DRACOLoader`. |
| **Pós-Processamento** | `postprocessing` (pmndrs) | `EffectComposer` em `HalfFloatType`, **`BloomEffect` seletivo** (apenas lasers, telas e LEDs rubi brilham), **`SMAAEffect`** (bordas lisas sem serrilhado) e **`ACESFilmicToneMapping`**. |
| **Sombras de Contato AAA** | `n8ao` | **Screen-Space Ambient Occlusion** de nível de jogo — cria sombreamento realista embaixo de cada caixa de papelão, palete, rack, mesa e braço robótico, eliminando o visual "abstrato/plástico". |
| **Câmera Estilo Jogo RTS** | `camera-controls` (yomotsu) | Pan/Orbit/Zoom no cursor ultra fluido, **`fitToBox()` matemático** (mantém todas as 6 operações visíveis em qualquer tela) e voo suave (`setLookAt`) até qualquer estação. |
| **Coreografia & Animações** | `gsap` | Animações cinematográficas: *pick-and-place* dos braços robóticos, pulso dos scanners e **Portal Dive** suave entre Mundo 1 ↔ Mundo 2. |
| **Estado 60 FPS** | `zustand` | Store ultraleve desacoplando o loop WebGL 60 FPS dos componentes React do HUD. |
| **Texturas PBR & Assets** | **Fábrica PBR Procedural (`map` + `normalMap` + `roughnessMap`) + `CanvasTexture` viva + suporte `.glb` CC0** | Texturas realistas de concreto industrial, papelão kraft com fita e código de barras, madeira de palete, aço escovado e telões com gráficos reais do Firestore — sem depender de links externos que podem cair. |

---

## 3. Arquitetura dos 2 Universos 3D Reais (Alinhados à INCOMTEC)

### 3.1. MUNDO 1 — Galpão Automatizado & Esteira de Importação de Produtos (6 Estações)
Um **ambiente industrial realista e aberto** (piso de concreto PBR com faixas técnicas, luminárias de galpão, sombras de contato `N8AO`) contendo exatamente a sequência real da plataforma:

1. **Estação 01 — Porta de Entrada: Motor de IA (`Portal Clicável`)**
   - Câmara industrial de recebimento em aço escuro e **Vermelho Rubi (`#9b111e`)**, conectada diretamente ao início da esteira rolante.
   - **Ao clicar:** mergulho cinematográfico (*Portal Dive*) direto para o **Mundo 2 (Central dos Agentes IA)**.
2. **Esteira Rolante Preta + Túnel Scanner Óptico + Braços Robóticos**
   - Esteira rolante real com roletes metálicos, guias de aço e **Túnel Scanner Óptico** com feixe laser escaneando as caixas de papelão kraft que entram na operação.
   - **Braços robóticos articulados** ao longo da esteira e **robôs AGV de chão** distribuindo caixas para os depósitos.
3. **Estação 02 — Depósito 1: `Pendentes` (Rascunhos)**
   - Baia com paletes de madeira + porta-paletes metálico e caixas kraft com **fita/selo Âmbar** (`status === 'draft' && !isAnalyzed`).
4. **Estação 03 — Depósito 2: `Analisados` (Somente Cotação)**
   - Baia com paletes + porta-paletes e caixas kraft com **selo Rubi** (revisados sem preço completo custo+venda, disponíveis para cotação B2B).
5. **Estação 04 — Depósito 3: `Publicados` (Loja Oficial com Preço)**
   - Baia com porta-paletes metálicos e caixas kraft com **selo Esmeralda** (preço de custo e venda completos, liberados na loja oficial).
6. **Estação 05 — Depósito 4: `Disponíveis` (Estoque Confirmado)**
   - Baia pronta para expedição com porta-paletes e caixas kraft com **selo Ciano** (cotação + loja oficial com preço + estoque próprio ou de fornecedor).
7. **Estação 06 — Porta de Saída: `Site Oficial INCOMTEC`**
   - Vitrine arquitetônica moderna em vidro iluminado + acabamento Rubi & Branco no final da esteira, exibindo o volume real de `products` publicados no catálogo ao vivo.

- **4 Níveis Físicos de Empilhamento em cada Depósito (Dados Reais em Tempo Real):**
  - `Baixo (1–15 SKUs)` · `Médio (16–60 SKUs)` · `Alto (61–200 SKUs)` · `Muito Alto (201+ SKUs)` — preenchendo progressivamente os paletes de madeira e os andares dos porta-paletes metálicos com caixas de papelão kraft realistas!

---

### 3.2. MUNDO 2 — Central Robótica dos Agentes IA (Sub-Universo Realista — Ref. 2)
Ambiente de laboratório de engenharia/robótica com piso quadriculado escuro, **faixas de LED Vermelho Rubi sob cada setor**, iluminação fria de precisão e **3 telões gigantes vivos** ao fundo:

1. **Setor A1 — Estação de Busca & Taxonomia:** Mesa de comando com monitores e operadores 3D (Seção → Departamento → Categoria + Modelo Gemini).
2. **Setor A2 — Bancada Robótica de Marcas & Logos:** Braço robótico inspecionando e sincronizando marcas líderes + `logoUrl` (`syncAiBrandsToCatalog`).
3. **Setor A3 — Mesa Holográfica Central (Arquiteto 4 Níveis):** A grande mesa iluminada no centro do salão projetando a árvore 3D `Marcas → Subcategorias → Subcoleções → Lotes` (`expandTemplateAcrossBrands`).
4. **Setor A4 — Célula Best Sellers (Automático no Planejamento):** Braço robótico selecionando os *best sellers* iniciais (`autoStrategicFill`) e encaixando nas subcoleções.
5. **Setor A5 — Sala de 3 Racks de Servidores (Hub dos 3 Motores):**
   - `Rack 01`: Lote Individual (`ai-bulk-generate`)
   - `Rack 02`: Importação Estratégica / Encaixe Raso (`ai-category-expand`)
   - `Rack 03`: **Fila Automática no Servidor** (`ai-plan-queue-start` / `step` — LEDs rubi aceleram em tempo real quando `queueState === 'running'`!)
6. **Setor A6 — Câmara Óptica de Validação & Despacho:** Validação de preços (`Venda > Custo`), teste de `imageUrl`, deduplicação de MPN e esteira de saída levando para o Depósito `Pendentes` do Mundo 1.
7. **3 Telões Gigantes Vivos (`CanvasTexture`):** Exibem gráficos reais de `ai_usage_logs`, `ai_category_plans` e `import_pipeline` diretamente no cenário 3D!

---

## 4. Plano de Execução em 10 Etapas (Do Principal ao Polimento · Aprovação Etapa por Etapa)

> **Regra de Fluxo:** Ao concluir **cada etapa**, eu rodo `tsc --noEmit` + `npm run build:admin`, atualizo o status aqui e **paro para você abrir em `/catalogo/universo-3d`, avaliar visualmente e autorizar a próxima etapa** (ou pedir ajustes imediatamente no rumo certo).

| Etapa | Prioridade / Foco | O que será construído nesta etapa | O que você vai avaliar ao final da etapa | Status |
| :---: | :--- | :--- | :--- | :---: |
| **01** | **Renderização Realista Base do Universo (PRINCIPAL)** | Instalar `postprocessing`, `n8ao`, `camera-controls`, `gsap` e `zustand`; motor WebGL escuro com `PMREMGenerator` + `RoomEnvironment`, `N8AO` silencioso, `Bloom` seletivo, `SMAA`, `camera-controls` com `fitToBox` e **Galpão Industrial Escuro Amplo (`92m × 50m × 15.5m`)** com paredes metálicas corrugadas pretas, pilares H e luminárias aéreas. | **Direção visual principal:** galpão escuro espaçoso, iluminação, sombras de contato e escala de jogo. | `[x] Concluída (Em avaliação)` |
| **02** | **Esteira Rolante Real, Túnel Scanner & Portas (Entrada IA / Saída Site)** | Construir a **esteira rolante preta real (`64m`)** com ramais laterais e tapete animado, **Túnel Scanner Óptico** com laser, **Porta de Entrada `Motor de IA`** e **Porta de Saída `Site Oficial`** com caixas de papelão deslizando continuamente. | Fluxo físico completo de entrada → esteira com scanner → saída do galpão. | `[x] Concluída (Em avaliação)` |
| **03** | **4 Depósitos Reais: Porta-Paletes, Paletes de Madeira & Caixas Kraft (4 Níveis ao Vivo)** | Construir os **porta-paletes metálicos industriais (3 andares)**, **paletes de madeira PBR** e **até 120 caixas de papelão kraft texturizadas por setor** (fita adesiva + etiqueta na cor da etapa + código de barras via `InstancedMesh`) conectados em tempo real ao Firestore (`Pendentes`, `Analisados`, `Publicados`, `Disponíveis`). | Estoque físico realista refletindo os SKUs reais do seu banco de dados em tempo real. | `[x] Concluída (Em avaliação)` |
| **04** | **Automação Viva: Braços Robóticos Articulados & Robôs AGV de Triagem** | Adicionar **braços robóticos 6-eixos** ao lado da esteira com animação GSAP de *pick-and-place* pegando caixas do scanner e **robôs AGV de chão** levando caixas até os depósitos e vitrine (acelerando com filas ativas). | Sensação viva de fábrica automatizada de jogo operando sem parar. | `[ ] Pendente` |
| **05** | **Mundo 2 Base: Central Robótica dos Agentes + Portal Dive Cinematográfico** | Construir o salão realista do **Sub-Universo dos Agentes** (piso quadriculado escuro, **faixas LED Vermelho Rubi** por setor, bancadas e **Mesa Holográfica Central**) + transição GSAP **Portal Dive** ao clicar na Porta de Entrada `Motor de IA`. | Estética fiel à Ref. 2 e fluidez da transição entre Mundo 1 ↔ Mundo 2. | `[ ] Pendente` |
| **06** | **Os 6 Setores Reais de Agentes em Ação (Mundo 2)** | Construir os equipamentos reconhecíveis dos 6 agentes (`A1` mesas/monitores/operadores, `A2` braço robótico de marcas, `A3` árvore 4 níveis na mesa holográfica, `A4` célula Best Sellers, `A5` **3 Racks de Servidores reais** com LEDs vivos, `A6` câmara óptica validadora). | Visualização realista de cada agente do backend trabalhando na sua sequência exata. | `[ ] Pendente` |
| **07** | **3 Telões Gigantes Vivos (`CanvasTexture`) com Dados Reais no Mundo 2** | Montar os 3 telões de vidro flutuantes na parede traseira renderizando gráficos reais desenhados ao vivo a partir de `ai_usage_logs`, `ai_category_plans` e `import_pipeline`. | Painéis vivos dentro do cenário 3D exibindo telemetria real da operação. | `[ ] Pendente` |
| **08** | **HUD Gamer Limpo, Etiquetas 3D→2D & Timeline Operacional** | Refinar o HUD estilo WareTrack/Digital Twin: KPIs translúcidos no topo, switch rápido `Mundo 1 ↔ Mundo 2`, barra inferior interativa das 6 etapas (clique voa a câmera até o setor), controles de câmera (`Zoom`, `Reset`, `Dia/Noite`) e etiquetas 3D→2D nítidas a 60 FPS. | Clareza, elegância e praticidade de navegação estilo jogo. | `[ ] Pendente` |
| **09** | **Inspetor Interativo de Entidades & Ações Operacionais** | Ao clicar em qualquer depósito, porta ou agente, abrir **Card Flutuante Rápido** (sem tampar a tela) + opção de abrir `SideDrawer` completo com SKUs reais, logs da fila e links diretos para `/catalogo/importacao?view=produtos`, `/catalogo/importacao/lotes` e `/produtos`. | Conexão completa entre o mundo 3D e o trabalho real na plataforma. | `[ ] Pendente` |
| **10** | **Responsividade Total (Ultrawide → Mobile), Otimização 60 FPS & Validação Final** | Ajuste fino de `fitToBox` para garantir todas as 6 operações visíveis simultaneamente em Desktop, Tablet e Mobile Portrait, gestão de memória (`dispose()`), pausa em aba oculta e validação final `tsc --noEmit` + `npm run build:admin`. | Experiência final fluida, responsiva e pronta para produção. | `[ ] Pendente` |
