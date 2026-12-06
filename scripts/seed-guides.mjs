import fs from 'node:fs';
import path from 'node:path';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return {};
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  const result = {};
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    result[key] = val;
  }
  return result;
}

const repoRoot = path.resolve(import.meta.dirname, '..');
const env = loadEnvFile(path.join(repoRoot, 'apps', 'admin', '.env.local'));

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && env.GOOGLE_APPLICATION_CREDENTIALS) {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = path.resolve(
    repoRoot,
    'apps',
    'admin',
    env.GOOGLE_APPLICATION_CREDENTIALS
  );
}

initializeApp({
  credential: applicationDefault(),
});

const db = getFirestore('default');
const now = Date.now();
const forceUpdate = process.argv.includes('--force');

const SEED_GUIDES = [
  {
    id: 'guide-1',
    slug: 'como-montar-lista-de-cotacao-sem-erros',
    isVisible: true,
    isFeatured: true,
    publishedAtMs: now - 1000 * 60 * 60 * 24 * 1,
    category: 'Compras B2B',
    readTime: '4 min',
    title: 'Como montar sua lista de cotação (BOM) sem erros',
    summary:
      'Veja quais informações (Part Number, quantidade, equivalente homologado e prazo) aceleram o retorno da sua proposta comercial.',
    content: `## Por que uma lista bem estruturada reduz o prazo de resposta?

No dia a dia de compras industriais e MRO, boa parte do atraso em cotações acontece por divergência de **tensão elétrica**, **revisão de fabricante** ou **unidade de medida**. Enviar os dados completos logo no primeiro contato elimina trocas de e-mails e acelera a emissão da proposta comercial.

## Os 5 dados essenciais em cada item da BOM

1. **Código do Fabricante (Part Number / MPN):** informe o código exato da etiqueta ou do projeto elétrico (ex.: \`3RT2015-1BB41\` ou \`E3Z-D61\`).
2. **Fabricante / Marca preferencial:** especifique se o projeto exige marca fechada ou aceita equivalente técnico homologado.
3. **Quantidade e Unidade:** deixe claro se a compra é por peça (\`UN\`), metro (\`M\`), caixa (\`CX\`) ou rolo (\`RL\`).
4. **Aplicação ou Parâmetros Críticos:** tensão (\`24 VDC\`, \`220 VAC\`), corrente ou grau de proteção (\`IP67\`), especialmente se o código estiver parcialmente ilegível.
5. **Local de entrega e SLA desejado:** CEP de destino, CNPJ de faturamento e se há urgência de parada de máquina.

| Campo na Lista | Exemplo Correto | O que evitar |
| :--- | :--- | :--- |
| Part Number | \`6ES7214-1AG40-0XB0\` | "CLP Siemens 14 entradas" |
| Tensão | \`24 VDC\` | Omitir tensão de bobina |
| Equivalência | \`Aceita equivalente IP67\` | Não informar restrição |

> **Dica prática:** Se precisar de atendimento rápido para uma lista com vários itens, acesse [Solicitar Cotação / BOM](/cotacoes/nova) e anexe sua planilha ou cole os códigos diretamente.`,
    href: '/guias/como-montar-lista-de-cotacao-sem-erros',
  },
  {
    id: 'guide-2',
    slug: 'boas-praticas-escolha-sensores-e-clps',
    isVisible: true,
    isFeatured: true,
    publishedAtMs: now - 1000 * 60 * 60 * 24 * 2,
    category: 'Automação',
    readTime: '5 min',
    title: 'Boas práticas na escolha de sensores e CLPs industriais',
    summary:
      'O que validar em tensão de alimentação, lógica NPN/PNP, grau de proteção IP e protocolo industrial antes de fechar o pedido.',
    content: `## Checklist técnico antes de especificar sensores e controladores

Comprar um sensor ou módulo de CLP incompatível com o cartão existente no painel gera retrabalho na instalação e risco de queima de entradas digitais. Valide os quatro pilares abaixo antes de aprovar o pedido.

### 1. Tensão de alimentação e tipo de saída

- **Sensores DC (3 ou 4 fios):** normalmente operam em \`10 a 30 VDC\` (padrão \`24 VDC\`).
- **Lógica PNP vs. NPN:** no Brasil e na Europa predomina a lógica **PNP (Source)**, enquanto máquinas asiáticas antigas costumam usar **NPN (Sink)**. Confirme o comum (\`0V\` ou \`+24V\`) do cartão de entrada do CLP.
- **Contato NA / NF:** defina se o sensor deve fechar ou abrir o sinal quando detecta o alvo (em segurança e fim de curso, **NF** costuma ser obrigatório para detecção de fio rompido).

### 2. Grau de proteção ambiental (IP)

| Ambiente da Planta | Grau IP Recomendado | Observação de Instalação |
| :--- | :--- | :--- |
| Painel fechado / sala limpa | \`IP20\` a \`IP54\` | Proteção contra toque acidental e poeira leve |
| Linha seca com poeira / cavaco | \`IP65\` ou \`IP67\` | Corpo metálico ou conector M12 vedado |
| Lavagem pesada / alimentos | \`IP68\` ou \`IP69K\` | Resistência a jatos de alta pressão e detergentes |

### 3. Protocolo de rede e expansão de I/O

Antes de adicionar módulos de expansão ao CLP existente, confirme a família exata da CPU, a versão de firmware suportada e o protocolo de campo (\`PROFINET\`, \`Modbus TCP/RTU\`, \`EtherNet/IP\` ou \`IO-Link\`).

> **Precisa validar compatibilidade?** Nossa equipe técnica auxilia na conferência entre sensor, cabo M8/M12 e cartão do CLP antes do despacho.`,
    href: '/guias/boas-praticas-escolha-sensores-e-clps',
  },
  {
    id: 'guide-3',
    slug: 'como-evitar-paradas-inesperadas-operacao',
    isVisible: true,
    isFeatured: true,
    publishedAtMs: now - 1000 * 60 * 60 * 24 * 3,
    category: 'Manutenção',
    readTime: '4 min',
    title: 'Como evitar paradas inesperadas na sua linha de produção',
    summary:
      'Como estruturar uma matriz de criticidade MRO, definir estoque mínimo de segurança e agilizar recompras recorrentes.',
    content: `## O custo oculto da manutenção corretiva de emergência

Uma parada não programada em linha contínua custa muito mais do que o valor do componente queimado: soma horas de equipe parada, perda de produção, atraso de entrega e frete aéreo emergencial.

### Passo 1: Classifique seus componentes por criticidade (Matriz ABC)

- **Criticidade A (Parada imediata da linha):** CPUs, IHMs, inversores dedicados, cortinas de luz e fontes principais \`24 VDC\`. Mantenha pelo menos **1 unidade sobressalente** ou ponto de reposição mapeado.
- **Criticidade B (Desgaste mecânico/elétrico recorrente):** sensores indutivos/fotoelétricos, cabos de robô/esteira, contatores de manobra frequente e relés de interface.
- **Criticidade C (Consumíveis e padronizados):** bornes, fusíveis ultrarrápidos, canaletas, prensa-cabos e sinaleiros LED.

### Passo 2: Padronize Part Numbers entre máquinas

Sempre que possível, reduza a variedade de modelos equivalentes na planta. Ter um único modelo padrão de sensor indutivo \`M12\` ou fonte \`24V / 10A\` diminui o capital imobilizado no almoxarifado e acelera a troca pelo plantonista.

### Passo 3: Antecipe cotações para itens de importação

Componentes com *lead time* estendido de fábrica devem entrar em programação trimestral.

> **Boa prática de almoxarifado:** Salve os códigos críticos da sua planta nos favoritos do portal e programe cotações preventivas antes dos períodos de pico ou paradas programadas.`,
    href: '/guias/como-evitar-paradas-inesperadas-operacao',
  },
  {
    id: 'guide-4',
    slug: 'compra-direta-ou-cotacao-em-lote',
    isVisible: true,
    isFeatured: true,
    publishedAtMs: now - 1000 * 60 * 60 * 24 * 4,
    category: 'Gestão',
    readTime: '3 min',
    title: 'Compra direta ou cotação em lote: qual escolher?',
    summary:
      'Compare os dois fluxos de aquisição no portal B2B e saiba quando usar o carrinho imediato ou a proposta comercial formal.',
    content: `## Dois caminhos pensados para a rotina de Compras e Engenharia

Cada necessidade na fábrica tem um nível diferente de urgência, alçada de aprovação e volume. Por isso, o portal da **INCOMTEC** oferece tanto o checkout imediato quanto o fluxo de cotação consultiva.

| Critério | Compra Direta no Carrinho | Cotação em Lote / BOM |
| :--- | :--- | :--- |
| **Melhor para** | Reposição urgente e poucas unidades | Projetos, listas multi-itens e alto volume |
| **Disponibilidade** | Itens com estoque imediato | Estoque local + encomenda em fabricante |
| **Pagamento** | Pix, Cartão ou Boleto na hora | Condições B2B negociadas e faturamento PJ |
| **Documentação** | Pedido instantâneo no portal | Proposta formal em PDF para aprovação interna |

### Quando escolher Compra Direta?

- Máquina parada aguardando um sensor, relé ou fonte em pronta entrega.
- Compras de baixo valor dentro da alçada direta do comprador ou manutentor.

### Quando enviar uma Cotação em Lote?

- Montagem de painéis novos ou retrofits com dezenas de Part Numbers.
- Necessidade de negociar desconto progressivo por quantidade, prazo de pagamento ou consolidar frete único.

> **Precisa de proposta formal?** Acesse [Nova Cotação B2B](/cotacoes/nova) para receber o orçamento estruturado com validade, prazo de entrega e condições comerciais.`,
    href: '/guias/compra-direta-ou-cotacao-em-lote',
  },
  {
    id: 'guide-5',
    slug: 'dimensionamento-fontes-chaveadas-24vdc-paineis',
    isVisible: true,
    isFeatured: false,
    publishedAtMs: now - 1000 * 60 * 60 * 24 * 5,
    category: 'Automação',
    readTime: '5 min',
    title: 'Como dimensionar fontes chaveadas 24 VDC para painéis elétricos',
    summary:
      'Aprenda a calcular a corrente total das cargas, aplicar margem de segurança, considerar derating térmico e proteger o barramento.',
    content: `## Por que uma fonte subdimensionada derruba o CLP?

Quedas momentâneas de tensão no barramento \`24 VDC\` causam reinicialização do CLP, perda de comunicação em rede industrial e falhas intermitentes difíceis de diagnosticar.

### 1. Levante a corrente nominal de todas as cargas

Some o consumo máximo simultâneo de cada grupo:
- **CPU + cartões de I/O do CLP**
- **IHM e switches Ethernet industriais**
- **Sensores e transdutores analógicos**
- **Bobinas de relés, contatores e válvulas solenoides** (atenção à corrente de acionamento simultâneo!)

### 2. Aplique margem de reserva e *derating* térmico

- Aplique **25% a 30% de reserva** sobre a corrente somada para absorver picos de partida e futuras expansões de I/O.
- Confira a temperatura interna do painel: muitas fontes fornecem 100% da corrente até \`50 °C\` ou \`60 °C\`, reduzindo a capacidade (*derating*) acima dessa faixa.

### 3. Selecione a proteção de saída adequada

- Use **disjuntores eletrônicos ou fusíveis seletivos** por ramo (\`CLP\`, \`Campo\`, \`Válvulas\`) para que um curto-circuito em um cabo de sensor externo não derrube a CPU do painel.
- Verifique a **tensão de entrada** necessária (monofásica \`100–240 VAC\`, bifásica ou trifásica \`380–480 VAC\`).

> **Regra de ouro:** Se a soma das cargas deu \`7,5 A\`, especifique uma fonte de **\`10 A\`** (240 W) em vez de trabalhar no limite com uma fonte de \`8 A\`.`,
    href: '/guias/dimensionamento-fontes-chaveadas-24vdc-paineis',
  },
  {
    id: 'guide-6',
    slug: 'nr12-cortinas-de-luz-e-reles-de-seguranca',
    isVisible: true,
    isFeatured: false,
    publishedAtMs: now - 1000 * 60 * 60 * 24 * 6,
    category: 'Segurança NR-12',
    readTime: '6 min',
    title: 'NR-12 na prática: cortinas de luz, chaves e relés de segurança',
    summary:
      'Critérios técnicos de resolução de feixe, categoria de segurança (PLe/SIL 3), intertravamento e distância mínima de instalação.',
    content: `## Segurança de máquinas exige especificação coerente do conjunto

Não basta instalar uma cortina de luz de alta performance se o relé de segurança, os contatores redundantes ou a distância de montagem não atenderem à apreciação de risco da máquina (**ABNT NBR ISO 12100** e **NR-12**).

### 1. Escolha da resolução da Cortina de Luz

| Tipo de Detecção | Resolução Típica | Aplicação Comum |
| :--- | :--- | :--- |
| **Dedos** | \`14 mm\` | Prensas e áreas próximas ao ponto de operação |
| **Mãos** | \`20 mm\` a \`30 mm\` | Acesso de operador em células e alimentadores |
| **Corpo / Perímetro** | \`> 40 mm\` (multifeixes) | Proteção perimetral de paletizadores e robôs |

### 2. Chaves de segurança em portas e proteções móveis

- **Sem bloqueio:** quando a máquina para imediatamente antes que o operador alcance a zona de risco.
- **Com bloqueio mecânico (solenoide):** obrigatória quando há **inércia de parada** (ex.: rotores, serras, centrífugas), mantendo a porta travada até a parada total.

### 3. Relés / CLPs de segurança e contatores com espelho

- Verifique o nível exigido pela apreciação de risco (**Categoria 3 / PLd** ou **Categoria 4 / PLe / SIL 3**).
- Utilize **contatores com contatos guiados mecanicamente** para o circuito de monitoramento de retorno (*EDM / feedback*), garantindo detecção de contato colado.

> **Atenção à distância de segurança:** Sempre calcule a distância mínima conforme a velocidade de aproximação (\`1,6 m/s\` ou \`2,0 m/s\`) e o tempo total de parada do equipamento (cortina + relé + contator + freio mecânico).`,
    href: '/guias/nr12-cortinas-de-luz-e-reles-de-seguranca',
  },
  {
    id: 'guide-7',
    slug: 'criterios-escolha-inversores-de-frequencia',
    isVisible: true,
    isFeatured: false,
    publishedAtMs: now - 1000 * 60 * 60 * 24 * 7,
    category: 'Acionamentos',
    readTime: '5 min',
    title: 'Critérios técnicos para especificar inversores de frequência',
    summary:
      'Por que comparar a corrente nominal do motor (A), definir o regime de torque, validar a rede e prever frenagem evita falhas.',
    content: `## Não especifique o inversor apenas pela potência em CV ou kW

Motores com a mesma potência podem apresentar correntes nominais diferentes conforme o número de polos, rendimento e tensão de trabalho. Especificar apenas por CV é uma das principais causas de desarme por sobrecorrente (*OC / OL*).

### 1. Compare sempre a Corrente Nominal (A)

- Confira a placa do motor na tensão em que será ligado (\`220 V\`, \`380 V\` ou \`440 V\`).
- A corrente contínua de saída do inversor deve ser **igual ou superior** à corrente nominal do motor.

### 2. Identifique o regime de carga (ND vs. HD)

- **Torque Variável / Normal Duty (ND):** bombas centrífugas e ventiladores exigem menor sobrecarga na partida (ex.: \`110% a 120%\` por 60s).
- **Torque Constante / Heavy Duty (HD):** esteiras carregadas, extrusoras, misturadores, pontes rolantes e elevadores exigem alta sobrecarga (\`150%\` por 60s) e controle vetorial.

### 3. Rede de alimentação e frenagem

- Confirme se a entrada é **monofásica \`220 V\`** (geralmente até \`3 CV\`) ou **trifásica \`220 V / 380–480 V\`**.
- Em cargas com alta inércia ou descida de peso que exigem desaceleração rápida, verifique se o inversor possui **chopper de frenagem integrado** e dimensione o **resistor de frenagem** externo.

> **Qualidade de energia:** Em linhas com muitos acionamentos eletrônicos ou motores sensíveis, avalie a inclusão de reatâncias de rede/saída ou filtros EMC conforme exigência da planta.`,
    href: '/guias/criterios-escolha-inversores-de-frequencia',
  },
  {
    id: 'guide-8',
    slug: 'sensores-indutivos-capacitivos-ou-fotoeletricos',
    isVisible: true,
    isFeatured: false,
    publishedAtMs: now - 1000 * 60 * 60 * 24 * 8,
    category: 'Sensores',
    readTime: '4 min',
    title: 'Sensores indutivos, capacitivos ou fotoelétricos: qual aplicar?',
    summary:
      'Comparativo direto entre as três tecnologias de detecção considerando material do alvo, alcance e imunidade a sujeira.',
    content: `## Como acertar na tecnologia de detecção na primeira escolha

Cada princípio físico de detecção tem vantagens claras e limitações importantes. Escolher o tipo certo evita falsos disparos, desalinhamentos constantes e trocas prematuras na linha.

| Tecnologia | O que Detecta | Alcance Típico | Pontos Fortes |
| :--- | :--- | :--- | :--- |
| **Indutivo** | Apenas metais (aço, ferro, alumínio, latão) | \`1 mm\` a \`40 mm\` | Alta durabilidade, imune a poeira, óleo e luz |
| **Capacitivo** | Metais e não-metais (líquidos, plásticos, grãos, madeira) | \`2 mm\` a \`25 mm\` | Detecta nível através de visores ou paredes plásticas |
| **Fotoelétrico** | Praticamente qualquer objeto sólido ou opaco | \`5 cm\` a \`30+ m\` | Longas distâncias e resposta rápida para peças pequenas |

### Dicas rápidas de aplicação

- **Indutivos faceados vs. não-faceados:** modelos *faceados* (blindados) podem ser montados rente ao metal, mas têm alcance menor; *não-faceados* oferecem maior distância sensora, exigindo zona livre lateral.
- **Fotoelétricos em ambiente sujo:** evite o tipo *difuso* se houver vapor, poeira ou mudança de cor nas embalagens; prefira **barreira (emissor + receptor)**, **retro-reflexivo polarizado** ou **supressão de fundo (BGS)**.
- **Capacitivos em nível de tanque:** use modelos com potenciômetro de ajuste de sensibilidade para ignorar incrustações leves na parede do reservatório.

> **Na dúvida entre dois modelos?** Priorize sensores com conector padrão **M12** para agilizar a substituição em campo sem precisar repassar todo o cabo até o painel.`,
    href: '/guias/sensores-indutivos-capacitivos-ou-fotoeletricos',
  },
];

async function run() {
  const docIds = ['site_config_draft', 'site_config_published'];
  const seedById = new Map(SEED_GUIDES.map((g) => [g.id, g]));

  for (const docId of docIds) {
    const ref = db.collection('cms').doc(docId);
    const snap = await ref.get();
    const data = snap.exists ? snap.data() || {} : {};
    const existingGuides = Array.isArray(data.guidesSection?.items) ? data.guidesSection.items : [];

    console.log(`[${docId}] exists=${snap.exists}, existingGuides=${existingGuides.length}`);

    if (existingGuides.length === 0) {
      await ref.set(
        {
          guidesSection: {
            isVisible: data.guidesSection?.isVisible ?? true,
            eyebrowText: data.guidesSection?.eyebrowText || 'Conteúdo Prático para Compradores',
            title: data.guidesSection?.title || 'Guias & Dicas Técnicas',
            subtitle:
              data.guidesSection?.subtitle ||
              'Conteúdos objetivos para ajudar sua empresa a escolher melhor, economizar tempo e evitar erros nos pedidos.',
            ctaLabel: data.guidesSection?.ctaLabel || 'Ver todos os guias',
            ctaHref: data.guidesSection?.ctaHref || '/guias',
            items: SEED_GUIDES,
          },
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      console.log(`[${docId}] ✅ ${SEED_GUIDES.length} guias gravados no Firestore.`);
    } else if (forceUpdate) {
      // Atualiza os guias padrão (guide-1..guide-8) mantendo quaisquer guias extras criados no Admin
      const customGuides = existingGuides.filter((g) => !seedById.has(g.id));
      const merged = [...SEED_GUIDES, ...customGuides];
      await ref.set(
        {
          guidesSection: {
            ...(data.guidesSection || {}),
            items: merged,
          },
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
      console.log(
        `[${docId}] ✅ ${SEED_GUIDES.length} guias enriquecidos em Markdown atualizados (total: ${merged.length}).`
      );
    } else if (existingGuides.length < SEED_GUIDES.length) {
      const existingKeys = new Set(
        existingGuides.flatMap((g) => [g.id, g.slug].filter(Boolean))
      );
      const missing = SEED_GUIDES.filter(
        (g) => !existingKeys.has(g.id) && !existingKeys.has(g.slug)
      );
      if (missing.length > 0) {
        const merged = [...existingGuides, ...missing];
        await ref.set(
          {
            guidesSection: {
              ...(data.guidesSection || {}),
              items: merged,
            },
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
        console.log(
          `[${docId}] ✅ ${missing.length} novos guias adicionados (total: ${merged.length}).`
        );
      } else {
        console.log(`[${docId}] ℹ️ Já possui ${existingGuides.length} guias; nenhuma alteração.`);
      }
    } else {
      console.log(`[${docId}] ℹ️ Já possui ${existingGuides.length} guias; use --force para atualizar.`);
    }
  }
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Erro ao semear guias:', err);
    process.exit(1);
  });
