import Link from 'next/link';
import {
  ArrowRight,
  FileText,
  ShoppingCart,
  Heart,
  QrCode,
  FileSpreadsheet,
  Wallet,
  Truck,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Zap,
  Award,
  Layers,
} from 'lucide-react';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/Button';

const VISUAL_CATEGORIES = [
  {
    title: 'Automação, CLPs & Drives',
    count: '340+ itens',
    description: 'Controladores programáveis, IHMs, inversores e partida suave',
    image: '/images/catalog/plc-siemens.jpg',
    href: '/cotacoes/nova',
  },
  {
    title: 'Proteção & Comando Elétrico',
    count: '280+ itens',
    description: 'Disjuntores caixa moldada, contatores e relés térmicos',
    image: '/images/catalog/abb-automation.jpg',
    href: '/cotacoes/nova',
  },
  {
    title: 'Sensores & Instrumentação',
    count: '190+ itens',
    description: 'Sensores indutivos M12/M18, fotoelétricos e transdutores',
    image: '/images/catalog/industrial-sensor.jpg',
    href: '/cotacoes/nova',
  },
  {
    title: 'Redes & Conectividade',
    count: '120+ itens',
    description: 'Switches gerenciáveis Gigabit, fibra óptica e conectores',
    image: '/images/catalog/industrial-switch.jpg',
    href: '/cotacoes/nova',
  },
  {
    title: 'Impressão & Identificação',
    count: '95+ itens',
    description: 'Impressoras térmicas industriais, etiquetas e coletores',
    image: '/images/catalog/thermal-printer.jpg',
    href: '/cotacoes/nova',
  },
  {
    title: 'Ferramentas Profissionais',
    count: '210+ itens',
    description: 'Furadeiras e parafusadeiras Brushless 18V de alto torque',
    image: '/images/catalog/power-drill.jpg',
    href: '/cotacoes/nova',
  },
];

const FEATURED_PRODUCTS = [
  {
    sku: 'INC-CLP-1214',
    mpn: '6ES7214-1AG40-0XB0',
    brand: 'SIEMENS',
    name: 'CPU SIMATIC S7-1200 1214C DC/DC/DC 14DI/10DO PROFINET',
    image: '/images/catalog/plc-siemens.jpg',
    price: 3650.0,
    pixPrice: 3540.5,
    tierNote: '5+ un: R$ 3.420,00',
    stock: 'Pronta entrega (18 un.)',
  },
  {
    sku: 'INC-SWI-8002',
    mpn: 'EDS-G512E-4GSFP',
    brand: 'MOXA / SIEMENS',
    name: 'Switch Industrial Gerenciável 8 Portas Gigabit + 2 SFP Fibra',
    image: '/images/catalog/industrial-switch.jpg',
    price: 2490.0,
    pixPrice: 2415.3,
    tierNote: '4+ un: R$ 2.290,00',
    stock: 'Pronta entrega (9 un.)',
  },
  {
    sku: 'INC-SEN-0042',
    mpn: 'E2B-M12KS04-WP-B1',
    brand: 'OMRON',
    name: 'Sensor Indutivo Cilíndrico M12 PNP NA 4mm Cabo 2m IP67',
    image: '/images/catalog/industrial-sensor.jpg',
    price: 148.5,
    pixPrice: 144.04,
    tierNote: '10+ un: R$ 132,00',
    stock: 'Pronta entrega (140 un.)',
  },
  {
    sku: 'INC-PRT-4110',
    mpn: 'ZT41142-T010000Z',
    brand: 'ZEBRA',
    name: 'Impressora Térmica Industrial ZT411 203dpi USB/Ethernet/Serial',
    image: '/images/catalog/thermal-printer.jpg',
    price: 6890.0,
    pixPrice: 6683.3,
    tierNote: '3+ un: R$ 6.490,00',
    stock: 'Pronta entrega (5 un.)',
  },
  {
    sku: 'INC-FER-1890',
    mpn: 'M18-FPD3-502X',
    brand: 'MILWAUKEE',
    name: 'Furadeira / Parafusadeira de Impacto Brushless 18V 158Nm',
    image: '/images/catalog/power-drill.jpg',
    price: 2180.0,
    pixPrice: 2114.6,
    tierNote: '3+ un: R$ 1.990,00',
    stock: 'Pronta entrega (12 un.)',
  },
  {
    sku: 'INC-ELC-4012',
    mpn: 'IKW40N120H3',
    brand: 'INFINEON / TI',
    name: 'Kit Eletrônica de Potência: Módulo IGBT 1200V + MCU + Indutor SMD',
    image: '/images/catalog/electronic-components.jpg',
    price: 420.0,
    pixPrice: 407.4,
    tierNote: '20+ un: R$ 365,00',
    stock: 'Pronta entrega (85 un.)',
  },
];

const BRANDS = [
  'ABB',
  'SIEMENS',
  'OMRON',
  'SCHNEIDER ELECTRIC',
  'ZEBRA',
  'MILWAUKEE',
  'BOSCH',
  'MAKITA',
  'INFINEON',
  'TEXAS INSTRUMENTS',
  'WEIDMÜLLER',
  'TDK',
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      <Header />

      {/* HERO CINEMATOGRÁFICO */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.28),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(245,158,11,0.16),transparent_45%)]" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Texto Hero */}
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm text-xs font-semibold text-amber-300">
              <Sparkles className="w-3.5 h-3.5" />
              E-commerce Industrial PF & PJ · Pronta Entrega em Todo o Brasil
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
              Tecnologia industrial com{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-amber-300">
                compra imediata
              </span>{' '}
              ou cotação em volume.
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              CLPs, sensores, redes industriais, impressão térmica e ferramentas profissionais das maiores marcas mundiais. Pague no Pix, Cartão, Boleto Híbrido ou utilize seu limite faturado PJ.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <a href="#vitrine">
                <Button className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-6 py-3.5 rounded-xl shadow-lg shadow-blue-600/25 inline-flex items-center gap-2">
                  Explorar Produtos
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </a>
              <Link href="/cotacoes/nova">
                <Button
                  variant="outline"
                  className="border-white/25 bg-white/5 hover:bg-white/10 text-white font-semibold px-6 py-3.5 rounded-xl inline-flex items-center gap-2"
                >
                  <FileText className="w-4 h-4 text-amber-400" />
                  Cotar Lista / BOM
                </Button>
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/10 max-w-lg">
              <div>
                <p className="text-xl sm:text-2xl font-extrabold text-white">+1.200</p>
                <p className="text-[11px] text-slate-400">Itens em estoque</p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-extrabold text-white">+40</p>
                <p className="text-[11px] text-slate-400">Marcas globais</p>
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-extrabold text-amber-400">D+60</p>
                <p className="text-[11px] text-slate-400">Faturamento PJ</p>
              </div>
            </div>
          </div>

          {/* Bento Showcase Visual com Fotos Realistas */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-3.5">
            <div className="col-span-2 bg-white rounded-2xl p-4 shadow-2xl border border-slate-200/80 flex items-center justify-between gap-4 group">
              <div className="space-y-1.5 pl-1">
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                  Linha Destaque
                </span>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Automação & Proteção Elétrica
                </h3>
                <p className="text-xs text-slate-500">
                  Disjuntores, Contatores & Inversores ABB
                </p>
                <Link
                  href="/cotacoes/nova"
                  className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 pt-1 group-hover:underline"
                >
                  Ver linha completa <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
              <div className="w-44 sm:w-56 h-32 shrink-0 flex items-center justify-center overflow-hidden">
                <img
                  src="/images/catalog/abb-automation.jpg"
                  alt="Automação e Proteção Elétrica"
                  className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-xl border border-slate-200/80 flex flex-col justify-between group">
              <div className="h-28 flex items-center justify-center mb-2">
                <img
                  src="/images/catalog/plc-siemens.jpg"
                  alt="CLP Siemens"
                  className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div>
                <p className="text-[10px] font-bold text-blue-600 uppercase">CLPs & Controle</p>
                <p className="text-xs font-bold text-slate-900">SIMATIC S7-1200</p>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 shadow-xl border border-slate-200/80 flex flex-col justify-between group">
              <div className="h-28 flex items-center justify-center mb-2">
                <img
                  src="/images/catalog/industrial-switch.jpg"
                  alt="Switch Industrial"
                  className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div>
                <p className="text-[10px] font-bold text-emerald-600 uppercase">Redes Industriais</p>
                <p className="text-xs font-bold text-slate-900">Switches Gigabit SFP</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAIXA DE CONFIANÇA & MEIOS DE PAGAMENTO */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">Pix com 3% OFF</p>
              <p className="text-[11px] text-slate-500">Aprovação e envio imediato</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">Boleto Híbrido & Faturado</p>
              <p className="text-[11px] text-slate-500">Até 60 dias para CNPJ aprovado</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">Carteira & Cashback</p>
              <p className="text-[11px] text-slate-500">Crédito reutilizável no checkout</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900">Logística Expressa + NF-e</p>
              <p className="text-[11px] text-slate-500">DANFE e XML direto no portal</p>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORIAS VISUAIS COM FOTOS REALISTAS */}
      <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Navegue por Especialidade
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
              Categorias Industriais
            </h2>
          </div>
          <Link
            href="/cotacoes/nova"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1"
          >
            Solicitar item fora de catálogo <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {VISUAL_CATEGORIES.map((cat) => (
            <Link
              key={cat.title}
              href={cat.href}
              className="group bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-xl hover:border-blue-300 transition-all duration-300 flex items-center gap-4"
            >
              <div className="w-24 h-24 shrink-0 rounded-xl bg-white border border-slate-100 p-2 flex items-center justify-center overflow-hidden">
                <img
                  src={cat.image}
                  alt={cat.title}
                  className="max-h-full max-w-full object-contain group-hover:scale-110 transition-transform duration-300"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                  {cat.count}
                </span>
                <h3 className="text-sm font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                  {cat.title}
                </h3>
                <p className="text-xs text-slate-500 line-clamp-2">{cat.description}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* VITRINE DE PRODUTOS EM DESTAQUE */}
      <section id="vitrine" className="bg-white border-y border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> Pronta Entrega
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1">
                Produtos em Destaque
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
              <Link href="/favoritos" className="text-slate-600 hover:text-rose-600 inline-flex items-center gap-1">
                <Heart className="w-4 h-4" /> Ver Favoritos
              </Link>
              <span className="text-slate-300">|</span>
              <Link href="/carrinho" className="text-blue-600 hover:text-blue-700 inline-flex items-center gap-1">
                <ShoppingCart className="w-4 h-4" /> Ir para o Carrinho
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURED_PRODUCTS.map((product) => (
              <div
                key={product.sku}
                className="group bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-slate-300 transition-all flex flex-col overflow-hidden"
              >
                <div className="relative h-52 bg-white p-5 flex items-center justify-center border-b border-slate-100">
                  <span className="absolute top-3 left-3 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {product.stock}
                  </span>
                  <span className="absolute top-3 right-3 text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    {product.brand}
                  </span>
                  <img
                    src={product.image}
                    alt={product.name}
                    className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-300"
                  />
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <p className="text-[11px] font-mono font-semibold text-slate-400">
                      MPN: {product.mpn}
                    </p>
                    <h3 className="text-sm font-bold text-slate-900 mt-1 line-clamp-2">
                      {product.name}
                    </h3>
                  </div>

                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <div className="flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-slate-900">
                          R$ {product.pixPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-600">no Pix</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        ou R$ {product.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} faturado ·{' '}
                        <strong className="text-blue-600">{product.tierNote}</strong>
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <Link href="/carrinho" className="block">
                        <Button className="w-full text-xs py-2.5 inline-flex items-center justify-center gap-1.5">
                          <ShoppingCart className="w-3.5 h-3.5" />
                          Comprar
                        </Button>
                      </Link>
                      <Link href="/cotacoes/nova" className="block">
                        <Button
                          variant="outline"
                          className="w-full text-xs py-2.5 inline-flex items-center justify-center gap-1.5"
                        >
                          <FileText className="w-3.5 h-3.5 text-amber-600" />
                          Cotar
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BANNER CTA COTAÇÃO / BOM B2B */}
      <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-12">
        <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 text-white p-8 sm:p-12 shadow-xl flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="space-y-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Award className="w-4 h-4" /> Atendimento Corporativo & Engenharia
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold">
              Tem uma lista de materiais (BOM) ou projeto com múltiplos itens?
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Envie sua planilha Excel/CSV ou adicione os Part Numbers diretamente no portal. Nossa equipe retorna com preços escalonados por volume, prazo garantido e opção de faturamento PJ.
            </p>
            <div className="flex flex-wrap gap-4 text-xs text-slate-300 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Proposta formal em PDF
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Aprovação online em 1 clique
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Crédito pré-aprovado na Carteira
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0 w-full sm:w-auto">
            <Link href="/cotacoes/nova">
              <Button className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold px-7 py-4 rounded-xl text-sm">
                Solicitar Cotação Agora
              </Button>
            </Link>
            <Link href="/carteira">
              <Button
                variant="outline"
                className="w-full border-white/25 bg-white/5 hover:bg-white/10 text-white px-7 py-3.5 rounded-xl text-xs"
              >
                Consultar Meu Limite PJ
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* MARCAS PARCEIRAS */}
      <section className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-12">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400 text-center mb-4">
            Distribuição & Procedência Garantida das Principais Marcas
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {BRANDS.map((brand) => (
              <span
                key={brand}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-extrabold tracking-wide text-slate-700"
              >
                {brand}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* RODAPÉ */}
      <footer className="bg-slate-950 text-slate-400 border-t border-slate-800 py-10 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
          <div className="space-y-2">
            <p className="text-base font-black text-white">INCOMTEC</p>
            <p className="leading-relaxed">
              Catálogo Digital Híbrido PF & PJ para automação industrial, elétrica, redes, impressão e ferramentas.
            </p>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-white uppercase tracking-wider">Portal do Comprador</p>
            <ul className="space-y-1.5">
              <li><Link href="/entrar" className="hover:text-white">Entrar / Minha Conta</Link></li>
              <li><Link href="/cadastro" className="hover:text-white">Cadastro PF e PJ</Link></li>
              <li><Link href="/perfil" className="hover:text-white">Dados Fiscais & Endereços</Link></li>
              <li><Link href="/pedidos" className="hover:text-white">Meus Pedidos & NF-e</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-white uppercase tracking-wider">Compras & Cotações</p>
            <ul className="space-y-1.5">
              <li><Link href="/cotacoes" className="hover:text-white">Minhas Cotações (RFQ)</Link></li>
              <li><Link href="/cotacoes/nova" className="hover:text-white">Nova Cotação / Upload BOM</Link></li>
              <li><Link href="/favoritos" className="hover:text-white">Lista de Favoritos</Link></li>
              <li><Link href="/carteira" className="hover:text-white">Carteira Digital & Crédito PJ</Link></li>
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-bold text-white uppercase tracking-wider">Segurança & Pagamentos</p>
            <p className="flex items-center gap-1.5 text-emerald-400 font-semibold">
              <ShieldCheck className="w-4 h-4" /> Ambiente Criptografado LGPD
            </p>
            <p className="flex items-center gap-1.5">
              <Layers className="w-4 h-4" /> Pix · Boleto Híbrido · Faturado PJ · Cartão
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
