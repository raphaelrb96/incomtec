# Roadmap de Setup e Implementação – INCOMTEC B2B

Este documento serve como guia e acompanhamento etapa por etapa do setup técnico e arquitetura de UI/UX dos dois Web Apps:
1. **Storefront (Cliente):** E-commerce B2B + Cotações (Mouser/DigiKey inspired).
2. **Admin Command Center:** Central de Comando de Vendas, Cotações, Estoque e Operações.

---

## 🏗️ 1. Arquitetura do Workspace & Stack Tecnológica

### Estrutura Monorepo / Multi-Apps
```text
incomtec/
├── apps/
│   ├── client/                  # Web App Loja / Cotações (Next.js 16+ Turbopack, App Router)
│   └── admin/                   # Central de Comando Administrativa (Next.js 16+ Turbopack, App Router)
├── types/                       # Modelagem de dados canônica compartilhada (TypeScript)
├── docs/                        # Especificações funcionais e arquiteturais
│   ├── CLIENT_APP.md            # Interfaces e regras do Web App Cliente (14 páginas detalhadas)
│   ├── ADMIN_APP.md             # Interfaces e regras da Central de Comando (14 páginas detalhadas)
│   └── SETUP_ROADMAP.md         # Este documento de acompanhamento de setup
└── package.json                 # Orquestração do Workspace (scripts dev:client, dev:admin, build)
```

### Bibliotecas e Tecnologias Essenciais Instaladas
* **Framework:** Next.js 16+ (App Router, Turbopack, Server Components).
* **Estilização & Design System:** Tailwind CSS v4, `tailwind-merge`, `clsx`, `class-variance-authority` (CVA).
* **Ícones Industriais:** `lucide-react` (sensores, CLPs, engrenagens, robótica, carrinhos, listas).
* **Formulários e Validação:** `react-hook-form` + `zod` (validação de CNPJ, part numbers, RFQs).
* **Tabelas de Alta Densidade (Mouser/DigiKey style):** `@tanstack/react-table`.
* **Métricas & Gráficos (Admin):** `recharts`.
* **Notificações:** `sonner`.
* **Backend & Realtime:** Firebase SDK v12+ (`firebase/auth`, `firebase/firestore`, `firebase/storage`).

---

## 🎨 2. Padrões de UI/UX para o Público Alvo B2B Industrial
- **Alta Densidade de Informação:** Dados técnicos visíveis sem rolagem desnecessária.
- **Hierarquia Visual Técnica:** Cores sólidas (Azul Industrial `#1d4ed8`, Slate Grafite `#0f172a`, Acentos de Cotação em Âmbar `#d97706`).
- **Ações Imediatas:** Part Numbers (MPN) destacados com cópia rápida, indicação de estoque imediato vs encomendado.
- **Modo Híbrido Claro:** Botão duplo no card do produto ("Comprar" e "Cotar").
- **Acesso Não-Intrusivo:** Vitrine 100% pública; login somente ao adicionar itens, cotar ou comprar.

---

## 📋 3. Checklist de Execução

### [x] Etapa 1: Inicialização do Monorepo / Workspace
- [x] Inicialização do repositório Git com `.gitignore` completo.
- [x] Configuração do `package.json` raiz orquestrando ambos os projetos via npm scripts.
- [x] Criação da prototipagem tipada de dados (`types/`) com 12 domínios espelhados.

### [x] Etapa 2: Setup do App Cliente (`apps/client`)
- [x] Criação do projeto Next.js com TypeScript, Tailwind CSS e App Router.
- [x] Instalação de `lucide-react`, `firebase`, `zod`, `react-hook-form`, `@tanstack/react-table`, `sonner`, `cva`, `tailwind-merge`.
- [x] Configuração da inicialização singleton do Firebase (`src/lib/firebase.ts`).
- [x] Criação do `Header` técnico B2B com mega-menu e barra de busca por Part Number/SKU.
- [x] Criação do componente `ProductCard` com preços escalonados por volume e dupla ação (Comprar / Cotar).
- [x] Montagem da `Home` industrial completa com pilares B2B e vitrine em pronta entrega.

### [x] Etapa 3: Setup do App Admin (`apps/admin`)
- [x] Criação do projeto Next.js com TypeScript, Tailwind CSS e App Router.
- [x] Instalação das bibliotecas core + `recharts` para dashboards analíticos.
- [x] Configuração do singleton Firebase (`src/lib/firebase.ts`).
- [x] Criação do `AdminSidebar` com as 12 seções operacionais (Cotações, Pedidos, Estoque, etc).
- [x] Criação do `AdminDashboard` com KPIs de faturamento, SLA de cotações, rupturas de estoque e tabela rápida de RFQ.

### [x] Etapa 4: Validação e Testes de Inicialização
- [x] Build estático e de tipos validado com sucesso no App Cliente (`npm run build:client`).
- [x] Build estático e de tipos validado com sucesso no App Admin (`npm run build:admin`).
- [x] Prerendering 100% livre de erros.

---

## 🚀 4. Como Executar os Projetos Localmente

Na raiz do projeto (`incomtec`):

```bash
# Executar o Web App Cliente (porta padrão: 3000)
npm run dev:client

# Executar a Central de Comando Administrativa (porta: 3001)
npm run dev:admin

# Validar builds de ambos
npm run build:client
npm run build:admin
```
