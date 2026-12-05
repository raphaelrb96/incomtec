---
name: google-business-seo
description: >-
  Playbook técnico e operacional da INCOMTEC para Google Meu Negócio (Perfil da
  Empresa no Google), Google Merchant Center, automação de feed de produtos e
  SEO B2B. Use sempre que o usuário pedir para otimizar o Google, configurar
  perfil da empresa, automatizar envio de produtos, ajustar SEO/Schema.org ou
  rastrear leads vindos do Google.
---

# Google Meu Negócio, Automação de Produtos & SEO B2B — INCOMTEC

Este guia define o padrão oficial da INCOMTEC para transformar o **Google (Busca + Maps + Shopping + Perfil da Empresa)** no principal canal de vendas B2B.

---

## 1. Modelo Operacional no Google Meu Negócio (SAB)

A INCOMTEC opera como **Empresa com Área de Cobertura (Service Area Business — SAB)**: possui sede/escritório administrativo e atende clientes B2B de forma regional/nacional, **sem recebimento presencial de clientes no local**.

### Regras Críticas de Conformidade (Anti-Suspensão)
1. **Endereço Oculto:** Nunca exibir o endereço da rua publicamente no Perfil da Empresa se não houver balcão/recepção aberta com placa visível para clientes. O endereço é usado apenas para verificação privada com o Google.
2. **Áreas de Cobertura:** Configurar estados, regiões metropolitanas ou "Brasil" nas áreas atendidas (até 20 áreas recomendadas, priorizando polos industriais e a região da sede).
3. **Nome do Perfil:** Usar apenas o nome comercial real (`INCOMTEC` ou razão/marca oficial). **Nunca** inserir palavras-chave artificiais no nome (ex.: "INCOMTEC - Sensores e CLPs Baratos"), pois gera suspensão automática.
4. **NAP Consistente:** Nome, Telefone/WhatsApp principal e Site (`NEXT_PUBLIC_SITE_URL`) idênticos em todas as citações externas (site, redes sociais, diretórios B2B, CNPJ).

---

## 2. Estrutura de Otimização do Perfil (GBP)

### Categorias
- **Categoria Principal:** `Fornecedor de equipamentos industriais` (ou `Distribuidor de componentes eletrônicos`, conforme foco predominante do catálogo).
- **Categorias Secundárias:**
  - `Empresa de automação industrial`
  - `Loja de materiais elétricos`
  - `Fornecedor de equipamentos de segurança` (se aplicável a NR-12)

### Descrição (750 caracteres — foco em intenção de compra B2B)
Incluir nos primeiros 250 caracteres:
- O que a INCOMTEC fornece (automação industrial, sensores, CLPs, componentes eletrônicos e peças de reposição).
- Diferenciais B2B (faturamento para CNPJ, estoque nacional + importação/fornecedores homologados, cotação rápida por Part Number / MPN).
- Abrangência de entrega (envio para todo o Brasil).

### Rastreamento por UTM (Integração com CRM)
Todo link cadastrado no Perfil da Empresa deve conter parâmetros UTM para atribuição de leads no [`apps/admin`](file:///c:/Users/Vaio/Projetos/incomtec/apps/admin/src/types/crm/index.ts):
- **Botão "Site" principal:** `?utm_source=google&utm_medium=gbp&utm_campaign=perfil_principal`
- **Links de Produtos no GBP:** `?utm_source=google&utm_medium=gbp_product&utm_campaign=catalogo`
- **Links de Postagens (Novidades/Ofertas):** `?utm_source=google&utm_medium=gbp_post&utm_campaign=post_semanal`
- **Link de Agendamento/Cotação:** `/cotacoes/nova?utm_source=google&utm_medium=gbp_quote&utm_campaign=cotacao_b2b`

---

## 3. Automação de Envio de Produtos para o Google

### Arquitetura de Sincronização
1. **Feed XML Automático (Google Merchant Center):**
   - Endpoint em [`/api/google-feed.xml`](file:///c:/Users/Vaio/Projetos/incomtec/apps/client/src/app/api/google-feed.xml/route.ts).
   - Lê os produtos com `status === 'published'` da coleção `products` no Firestore.
   - Mapeia os campos do contrato [`Product`](file:///c:/Users/Vaio/Projetos/incomtec/apps/client/src/types/catalog/index.ts):
     - `g:id` ← `sku`
     - `g:mpn` ← `partNumber` (crítico para buscas técnicas B2B por código!)
     - `g:gtin` ← `ean` (quando disponível)
     - `g:brand` ← `manufacturerName`
     - `g:price` ← `basePrice` em `BRL`
     - `g:availability` ← derivado de `stockSummary` (`in_stock`, `backorder` ou `out_of_stock`)
     - `g:condition` ← `new` / `refurbished` / `used`
2. **Listagens Gratuitas & Integração com Perfil da Empresa:**
   - No **Google Merchant Center**, cadastrar o feed agendado apontando para `https://<dominio>/api/google-feed.xml` (busca diária automática).
   - Vincular a conta do **Merchant Center** ao **Perfil da Empresa no Google** para exibir produtos automaticamente na Busca e no Maps (sem cadastro manual produto a produto).

---

## 4. SEO Técnico no `apps/client`

Checklist técnico obrigatório no storefront:
- [`layout.tsx`](file:///c:/Users/Vaio/Projetos/incomtec/apps/client/src/app/layout.tsx): `lang="pt-BR"`, `metadataBase`, `title.template`, `description`, `openGraph`, e JSON-LD `Organization` com `areaServed` e `ContactPoint` (sem expor endereço de balcão indevido).
- [`robots.ts`](file:///c:/Users/Vaio/Projetos/incomtec/apps/client/src/app/robots.ts): liberar páginas públicas/catálogo e bloquear `/carrinho`, `/checkout`, `/perfil`, `/carteira`, `/pedidos`, `/entrar`, `/cadastro`, `/recuperar-senha`.
- [`sitemap.ts`](file:///c:/Users/Vaio/Projetos/incomtec/apps/client/src/app/sitemap.ts): listar rotas públicas + produtos publicados dinamicamente.
- **Páginas de Produto / Categoria (quando criadas):** incluir `Product` JSON-LD com `sku`, `mpn` (`partNumber`), `brand`, `offers` e `TechnicalSpecification` visível no HTML (SSR/SSG) para ranquear buscas por Part Number.

---

## 5. Rotina Semanal de Autoridade Local

1. **1 Postagem por semana no GBP:** Destacar linha de produtos (ex.: Sensores Indutivos, CLPs, Fontes 24VDC), caso de aplicação industrial ou condição B2B, com CTA "Saiba mais" -> link com UTM.
2. **2 a 5 Fotos reais por semana:** Estoque organizado, separação/embalagem de pedidos, produtos com Part Number legível, equipe técnica (evitar fotos genéricas de banco de imagens ou fachada sem placa).
3. **Avaliações B2B (Motor de Conversão):**
   - Enviar link direto de avaliação após entrega confirmada do pedido/cotação.
   - Responder **100% das avaliações em até 48h**, mencionando naturalmente o produto/categoria e a região atendida (ex.: *"Obrigado pela parceria no fornecimento de sensores industriais para sua planta em..."*).
4. **Perguntas e Respostas (Q&A):** Cadastrar e responder proativamente dúvidas frequentes (ex.: *"Vocês emitem NF-e para CNPJ?"*, *"Enviam para todo o Brasil?"*, *"Como cotar por Part Number?"*).
