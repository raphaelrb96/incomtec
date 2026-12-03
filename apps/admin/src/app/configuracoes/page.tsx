'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Users,
  Building2,
  Plug,
  ShieldCheck,
  Plus,
  Save,
  CheckCircle2,
  KeyRound,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { useMockMode, type AdminMockData } from '@/contexts/MockModeContext';
import { cn } from '@/lib/utils';

type StaffUser = AdminMockData['adminUsers'][number];

export default function SettingsPage() {
  const { useMockData, mockData } = useMockMode();

  const [section, setSection] = useState<'users' | 'company' | 'integrations' | 'security'>('users');
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('sales_rep');

  // Dados da Empresa
  const [companyName, setCompanyName] = useState('INCOMTEC Componentes e Automação Industrial Ltda.');
  const [companyCnpj, setCompanyCnpj] = useState('12.345.678/0001-90');
  const [companyIe, setCompanyIe] = useState('258.441.902');
  const [salesEmail, setSalesEmail] = useState('vendas@incomtec.com.br');

  // Segurança
  const [enforce2fa, setEnforce2fa] = useState(true);
  const [sessionTimeoutMin, setSessionTimeoutMin] = useState(60);
  const [ipWhitelistEnabled, setIpWhitelistEnabled] = useState(false);

  useEffect(() => {
    if (!useMockData) {
      setUsers([]);
      return;
    }
    setUsers(mockData.adminUsers.map((u) => ({ ...u })));
  }, [useMockData, mockData.adminUsers]);

  const handleInviteUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    const roleMap: Record<string, string> = {
      super_admin: 'Super Admin',
      commercial_manager: 'Gerente Comercial',
      sales_rep: 'Vendedor / Cotador',
      catalog_manager: 'Catálogo',
      logistics_operator: 'Logística / Estoque',
      financial_analyst: 'Financeiro',
    };
    setUsers((prev) => [
      ...prev,
      {
        id: `usr-${Date.now()}`,
        name: inviteEmail.split('@')[0],
        email: inviteEmail.trim(),
        role: inviteRole,
        roleLabel: roleMap[inviteRole] ?? inviteRole,
        twoFactor: true,
        status: 'active',
        lastLogin: 'Convite pendente',
      },
    ]);
    setInviteEmail('');
    toast.success('Convite enviado com perfil de acesso atribuído!');
  };

  return (
    <AdminShell
      title="Configurações do Sistema"
      subtitle="Controle de usuários e permissões, dados fiscais da empresa, integrações e segurança"
    >
      <div className="max-w-[1500px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Menu Lateral Secundário (3 cols) */}
        <div className="lg:col-span-3 bg-zinc-950 border border-zinc-800/90 rounded-xl p-2.5 h-fit space-y-1 text-xs font-semibold">
          {[
            { id: 'users', label: 'Usuários e Permissões', icon: Users },
            { id: 'company', label: 'Dados da Empresa', icon: Building2 },
            { id: 'integrations', label: 'Integrações', icon: Plug },
            { id: 'security', label: 'Segurança', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setSection(item.id as 'users' | 'company' | 'integrations' | 'security')
                }
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition cursor-pointer',
                  section === item.id
                    ? 'bg-amber-500/15 text-white border border-amber-500/35'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-900 border border-transparent'
                )}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Painel de Conteúdo (9 cols) */}
        <div className="lg:col-span-9 bg-zinc-950 border border-zinc-800/90 rounded-xl p-5">
          {section === 'users' && (
            <div className="space-y-5 text-xs">
              <div>
                <h2 className="text-sm font-bold text-white">Equipe Interna e Permissões</h2>
                <p className="text-[11px] text-zinc-400">
                  Defina quem pode acessar cada área do painel administrativo
                </p>
              </div>

              <form onSubmit={handleInviteUser} className="flex flex-wrap gap-2">
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colaborador@incomtec.com.br"
                  className="flex-1 min-w-[220px] bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white"
                />
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                  className="bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200"
                >
                  <option value="sales_rep">Vendedor / Cotador</option>
                  <option value="commercial_manager">Gerente Comercial</option>
                  <option value="catalog_manager">Catálogo</option>
                  <option value="logistics_operator">Logística / Estoque</option>
                  <option value="financial_analyst">Financeiro</option>
                  <option value="super_admin">Super Admin</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Convidar</span>
                </button>
              </form>

              <div className="border border-zinc-800 rounded-lg overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-zinc-900 text-[10px] uppercase text-zinc-400">
                    <tr>
                      <th className="py-2.5 px-3">Colaborador</th>
                      <th className="py-2.5 px-3">Perfil de Acesso</th>
                      <th className="py-2.5 px-3 text-center">2 Etapas</th>
                      <th className="py-2.5 px-3 text-right">Último Acesso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/70">
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-zinc-500">
                          Nenhum usuário listado (Modo Demonstração desativado).
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => (
                        <tr key={u.id} className="hover:bg-zinc-900/40">
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-white">{u.name}</div>
                            <div className="text-[10px] font-mono text-zinc-400">{u.email}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                              {u.roleLabel}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 mx-auto" />
                          </td>
                          <td className="py-2.5 px-3 text-right text-zinc-400">{u.lastLogin}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {section === 'company' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                toast.success('Dados fiscais da empresa atualizados!');
              }}
              className="space-y-4 text-xs"
            >
              <h2 className="text-sm font-bold text-white border-b border-zinc-800 pb-2.5">
                Dados Fiscais & Cabeçalho de Propostas PDF
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-semibold text-zinc-300 block">Razão Social</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-semibold text-zinc-300 block">CNPJ</label>
                  <input
                    type="text"
                    value={companyCnpj}
                    onChange={(e) => setCompanyCnpj(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-semibold text-zinc-300 block">Inscrição Estadual</label>
                  <input
                    type="text"
                    value={companyIe}
                    onChange={(e) => setCompanyIe(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-semibold text-zinc-300 block">E-mail Comercial</label>
                  <input
                    type="email"
                    value={salesEmail}
                    onChange={(e) => setSalesEmail(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Salvar Dados</span>
                </button>
              </div>
            </form>
          )}

          {section === 'integrations' && (
            <div className="space-y-4 text-xs">
              <h2 className="text-sm font-bold text-white border-b border-zinc-800 pb-2.5">
                Serviços Conectados e Integrações
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {[
                  {
                    name: 'Banco de Dados e Armazenamento',
                    desc: 'Sincronização em tempo real de produtos, pedidos, documentos e acessos.',
                    status: 'Conectado',
                    ok: true,
                  },
                  {
                    name: 'Busca Inteligente de Catálogo',
                    desc: 'Pesquisa instantânea com filtros técnicos para milhares de produtos.',
                    status: 'Aguardando Chave',
                    ok: false,
                  },
                  {
                    name: 'Meios de Pagamento Empresariais',
                    desc: 'Conciliação automática de Pix, cartão corporativo e boletos faturados.',
                    status: 'Pendente Configuração',
                    ok: false,
                  },
                  {
                    name: 'Emissor de Nota Fiscal (NF-e) e Gestão',
                    desc: 'Sincronização de saldos, pedidos a fornecedores e emissão de notas fiscais.',
                    status: 'Pendente Certificado Digital',
                    ok: false,
                  },
                ].map((intg) => (
                  <div
                    key={intg.name}
                    className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-white">{intg.name}</h3>
                        <span
                          className={cn(
                            'text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0',
                            intg.ok
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                              : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          )}
                        >
                          {intg.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-1">{intg.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        toast.info(`Configuração de ${intg.name}`, {
                          description: 'Defina as variáveis de ambiente no arquivo .env.local.',
                        })
                      }
                      className="self-start inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      <KeyRound className="w-3 h-3" />
                      <span>Configurar credenciais</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'security' && (
            <div className="space-y-4 text-xs">
              <h2 className="text-sm font-bold text-white border-b border-zinc-800 pb-2.5">
                Políticas de Segurança & Auditoria
              </h2>
              <div className="space-y-3">
                <label className="flex items-center justify-between p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 cursor-pointer">
                  <div>
                    <p className="font-bold text-white">Exigir verificação em 2 etapas no acesso</p>
                    <p className="text-[11px] text-zinc-400">
                      Solicita um código de segurança adicional ao entrar no painel.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={enforce2fa}
                    onChange={(e) => setEnforce2fa(e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-950 text-amber-500"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800 cursor-pointer">
                  <div>
                    <p className="font-bold text-white">Restringir acesso por IPs autorizados</p>
                    <p className="text-[11px] text-zinc-400">
                      Permite login apenas a partir da rede da empresa ou acesso remoto liberado.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={ipWhitelistEnabled}
                    onChange={(e) => setIpWhitelistEnabled(e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-950 text-amber-500"
                  />
                </label>

                <div className="flex items-center justify-between p-3.5 rounded-lg bg-zinc-900/70 border border-zinc-800">
                  <div>
                    <p className="font-bold text-white">Expiração de Sessão por Inatividade</p>
                    <p className="text-[11px] text-zinc-400">Tempo em minutos antes do logout automático.</p>
                  </div>
                  <input
                    type="number"
                    min={10}
                    max={480}
                    value={sessionTimeoutMin}
                    onChange={(e) => setSessionTimeoutMin(Number(e.target.value) || 60)}
                    className="w-20 text-center bg-zinc-950 border border-zinc-800 rounded px-2 py-1 font-mono text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => toast.success('Políticas de segurança salvas!')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Salvar Políticas</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
