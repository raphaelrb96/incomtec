import { Header } from '@/components/Header';
import { ProductCard } from '@/components/ProductCard';
import { Button } from '@/components/ui/Button';
import { Product } from '@/types/catalog';
import { 
  FileSpreadsheet, 
  Truck, 
  ShieldCheck, 
  Headphones, 
  ArrowRight, 
  Cpu, 
  Layers, 
  Cog, 
  Activity 
} from 'lucide-react';
import Link from 'next/link';

// Mock de produtos industriais para demonstração imediata da UI
const mockProducts: Partial<Product>[] = [
  {
    sku: 'INC-SEN-0042',
    partNumber: 'E2B-M12KS04-WP-B1',
    name: 'Sensor Indutivo Cilíndrico M12 Faceado PNP NA Cabo 2m',
    slug: 'sensor-indutivo-m12-pnp-e2b',
    manufacturerName: 'OMRON',
    status: 'published',
    basePrice: 148.50,
    tierPrices: [
      { minQuantity: 1, unitPrice: 148.50 },
      { minQuantity: 10, unitPrice: 132.00 },
      { minQuantity: 50, unitPrice: 118.00 },
    ],
    moq: 1,
    specifications: [
      { name: 'Diâmetro', value: 'M12' },
      { name: 'Distância Sensora', value: '4 mm' },
      { name: 'Saída', value: 'PNP - NA' },
    ],
  },
  {
    sku: 'INC-CLP-0105',
    partNumber: '6ES7214-1AG40-0XB0',
    name: 'CPU SIMATIC S7-1200 1214C DC/DC/DC 14DI/10DO/2AI Integrado',
    slug: 'cpu-simatic-s7-1200-1214c',
    manufacturerName: 'SIEMENS',
    status: 'published',
    basePrice: 3890.00,
    tierPrices: [
      { minQuantity: 1, unitPrice: 3890.00 },
      { minQuantity: 5, unitPrice: 3650.00 },
    ],
    moq: 1,
    specifications: [
      { name: 'Alimentação', value: '24 VDC' },
      { name: 'Entradas/Saídas', value: '14 DI / 10 DO' },
      { name: 'Comunicação', value: 'PROFINET' },
    ],
  },
  {
    sku: 'INC-DRV-0088',
    partNumber: 'ATV320U15N4C',
    name: 'Inversor de Frequência Altivar 320 1.5kW 2CV 380-500V Trifásico',
    slug: 'inversor-altivar-320-schneider',
    manufacturerName: 'SCHNEIDER ELECTRIC',
    status: 'published',
    basePrice: 2190.00,
    tierPrices: [
      { minQuantity: 1, unitPrice: 2190.00 },
      { minQuantity: 10, unitPrice: 1980.00 },
    ],
    moq: 1,
    specifications: [
      { name: 'Potência', value: '1.5 kW (2 CV)' },
      { name: 'Tensão', value: '380...500 V' },
      { name: 'Protocolos', value: 'Modbus / CANopen' },
    ],
  },
  {
    sku: 'INC-ROB-0019',
    partNumber: 'R88M-K40030H-S2',
    name: 'Servomotor AC G5 400W 3000 RPM com Freio e Encoder Absoluto',
    slug: 'servomotor-omron-g5-400w',
    manufacturerName: 'OMRON',
    status: 'published',
    basePrice: 4250.00,
    tierPrices: [
      { minQuantity: 1, unitPrice: 4250.00 },
      { minQuantity: 5, unitPrice: 3990.00 },
    ],
    moq: 1,
    specifications: [
      { name: 'Potência', value: '400 W' },
      { name: 'Rotação', value: '3000 rpm' },
      { name: 'Freio', value: 'Sim' },
    ],
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-[#18181b] industrial-canvas text-zinc-100 flex flex-col">
      <Header />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-8">
        {/* Hero Banner Industrial */}
        <section className="bg-gradient-to-r from-zinc-950 via-[#1f1f23] to-amber-950/40 rounded-2xl p-6 sm:p-10 text-white shadow-2xl relative overflow-hidden border border-zinc-800">
          <div className="max-w-2xl relative z-10 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-500/20 text-amber-400 border border-amber-500/35 font-mono">
              Distribuição Oficial B2B & Engenharia
            </span>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight text-zinc-100">
              Componentes para Robótica, Automação & Manutenção Industrial
            </h1>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
              Catálogo técnico com especificações paramétricas completas, preços escalonados por volume e cotações expressas de listas de materiais (BOM).
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link href="/cotacao/nova">
                <Button variant="quote" size="lg" className="flex items-center gap-2 font-bold shadow-lg">
                  <FileSpreadsheet className="w-5 h-5" />
                  <span>Submeter Lista de Peças (BOM)</span>
                </Button>
              </Link>
              <Link href="/categorias">
                <Button variant="outline" size="lg" className="border-zinc-700 bg-zinc-900/90 text-zinc-200 hover:text-white hover:bg-zinc-800">
                  <span>Explorar Catálogo</span>
                  <ArrowRight className="w-4 h-4 ml-1.5 text-amber-400" />
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Pilares B2B Industriais */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#27272a] p-4 rounded-xl border border-zinc-700/80 flex items-start gap-3 shadow-xs">
            <Truck className="w-8 h-8 text-amber-500 shrink-0" />
            <div>
              <h4 className="text-xs font-bold text-zinc-100 uppercase tracking-wide">Envio para todo Brasil</h4>
              <p className="text-[11px] text-zinc-400 mt-0.5">Entregas CIF/FOB via transportadoras homologadas e retirada local.</p>
            </div>
          </div>
          <div className="bg-[#27272a] p-4 rounded-xl border border-zinc-700/80 flex items-start gap-3 shadow-xs">
            <ShieldCheck className="w-8 h-8 text-emerald-400 shrink-0" />
            <div>
              <h4 className="text-xs font-bold text-zinc-100 uppercase tracking-wide">100% Procedência e NF-e</h4>
              <p className="text-[11px] text-zinc-400 mt-0.5">Componentes originais com garantia de fábrica e rastreabilidade.</p>
            </div>
          </div>
          <div className="bg-[#27272a] p-4 rounded-xl border border-zinc-700/80 flex items-start gap-3 shadow-xs">
            <FileSpreadsheet className="w-8 h-8 text-amber-500 shrink-0" />
            <div>
              <h4 className="text-xs font-bold text-zinc-100 uppercase tracking-wide">Faturamento PJ a Prazo</h4>
              <p className="text-[11px] text-zinc-400 mt-0.5">Condições especiais em 28/56 dias após aprovação de cadastro.</p>
            </div>
          </div>
          <div className="bg-[#27272a] p-4 rounded-xl border border-zinc-700/80 flex items-start gap-3 shadow-xs">
            <Headphones className="w-8 h-8 text-orange-400 shrink-0" />
            <div>
              <h4 className="text-xs font-bold text-zinc-100 uppercase tracking-wide">Engenharia de Aplicação</h4>
              <p className="text-[11px] text-zinc-400 mt-0.5">Equipe técnica pronta para ajudar na especificação de equivalentes.</p>
            </div>
          </div>
        </section>

        {/* Vitrine de Produtos */}
        <section className="space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <div>
              <h2 className="text-lg font-black text-zinc-100 uppercase tracking-tight flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                Produtos em Destaque & Pronta Entrega
              </h2>
              <p className="text-xs text-zinc-400">Itens com estoque imediato e tabela progressiva por lote</p>
            </div>
            <Link href="/categorias" className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1">
              Ver Catálogo Completo <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {mockProducts.map((product) => (
              <ProductCard key={product.sku} product={product} />
            ))}
          </div>
        </section>
      </main>

      {/* Footer Industrial Técnico */}
      <footer className="bg-[#121215] text-zinc-400 text-xs mt-12 border-t border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-zinc-950 font-black text-sm">
                IN
              </div>
              <span className="text-base font-black text-zinc-100">INCOMTEC B2B</span>
            </div>
            <p className="text-zinc-400 text-xs leading-relaxed">
              Distribuidora e fornecedora especializada em peças, robótica, sensores e automação industrial para integradores, fábricas e engenharia de manutenção.
            </p>
          </div>
          <div>
            <h5 className="font-bold text-zinc-200 uppercase mb-3 text-[11px] tracking-wider">Navegação Rápida</h5>
            <ul className="space-y-1.5">
              <li><Link href="/categorias" className="hover:text-amber-400">Índice de Categorias</Link></li>
              <li><Link href="/fabricantes" className="hover:text-amber-400">Marcas e Fabricantes</Link></li>
              <li><Link href="/cotacao/nova" className="hover:text-amber-400">Solicitar Cotação (RFQ)</Link></li>
              <li><Link href="/carrinho" className="hover:text-amber-400">Meu Carrinho</Link></li>
            </ul>
          </div>
          <div>
            <h5 className="font-bold text-zinc-200 uppercase mb-3 text-[11px] tracking-wider">Atendimento Corporativo</h5>
            <ul className="space-y-1.5 text-zinc-400">
              <li>Segunda a Sexta: 08:00 às 18:00</li>
              <li>E-mail: vendas@incomtec.com.br</li>
              <li>Televendas: 0800 591 0000</li>
              <li>WhatsApp Comercial: (11) 98888-0000</li>
            </ul>
          </div>
          <div>
            <h5 className="font-bold text-zinc-200 uppercase mb-3 text-[11px] tracking-wider">Segurança e Faturamento</h5>
            <p className="text-zinc-400 text-xs leading-relaxed mb-3">
              Vendas exclusivas para CNPJ e faturamento a prazo via boleto bancário mediante análise cadastral.
            </p>
            <div className="flex items-center gap-2 text-zinc-500 font-bold text-[10px] font-mono">
              <span>SSL 256-BIT</span> • <span>NF-E ELETRÔNICA</span> • <span>LGPD COMPLIANT</span>
            </div>
          </div>
        </div>
        <div className="border-t border-zinc-800/80 py-4 text-center text-zinc-500 text-[11px]">
          © 2026 INCOMTEC Componentes e Automação Industrial Ltda. Todos os direitos reservados.
        </div>
      </footer>
    </div>
  );
}
