'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Layers,
  FolderTree,
  Plus,
  ChevronRight,
  ChevronDown,
  Search,
  Sliders,
  Save,
  Trash2,
  CheckCircle2,
  Eye,
  Database,
  Sparkles,
  X,
  Table2,
  Filter,
} from 'lucide-react';
import { AdminShell } from '@/components/AdminShell';
import { useMockMode } from '@/contexts/MockModeContext';
import { cn } from '@/lib/utils';

interface DeptNode {
  id: string;
  code: string;
  name: string;
  slug: string;
  categoryCount: number;
  productCount: number;
  isActive: boolean;
}

interface AttributeTemplate {
  code: string;
  name: string;
  unit: string;
  isFilterable: boolean;
  showInParametricTable: boolean;
}

interface CatNode {
  id: string;
  code: string;
  departmentId: string;
  departmentName: string;
  name: string;
  slug: string;
  level: number;
  productCount: number;
  isActive: boolean;
  attributeTemplates: AttributeTemplate[];
}

export default function CategoriesAndAttributesPage() {
  const { useMockData, setUseMockData, mockData } = useMockMode();

  const [departments, setDepartments] = useState<DeptNode[]>([]);
  const [categories, setCategories] = useState<CatNode[]>([]);
  const [expandedDeptIds, setExpandedDeptIds] = useState<string[]>([]);
  const [treeSearch, setTreeSearch] = useState('');

  // Seleção atual (Departamento ou Categoria)
  const [selectedNode, setSelectedNode] = useState<
    { type: 'department'; id: string } | { type: 'category'; id: string } | null
  >(null);
  const [categoryTab, setCategoryTab] = useState<'dados' | 'atributos'>('atributos');

  // Form para novo atributo paramétrico
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrUnit, setNewAttrUnit] = useState('');

  // Modal de criação rápida
  const [createModal, setCreateModal] = useState<'department' | 'category' | null>(null);
  const [newEntityName, setNewEntityName] = useState('');
  const [newEntityCode, setNewEntityCode] = useState('');
  const [newCatDeptId, setNewCatDeptId] = useState('');

  useEffect(() => {
    if (!useMockData) {
      setDepartments([]);
      setCategories([]);
      setSelectedNode(null);
      return;
    }
    const depts = mockData.departments.map((d) => ({ ...d }));
    const cats = mockData.categories.map((c) => ({
      ...c,
      attributeTemplates: c.attributeTemplates.map((a) => ({ ...a })),
    }));
    setDepartments(depts);
    setCategories(cats);
    setExpandedDeptIds(depts.slice(0, 3).map((d) => d.id));
    if (cats[0]) {
      setSelectedNode({ type: 'category', id: cats[0].id });
    }
    if (depts[0]) {
      setNewCatDeptId(depts[0].id);
    }
  }, [useMockData, mockData.departments, mockData.categories]);

  const toggleDeptExpand = (deptId: string) => {
    setExpandedDeptIds((prev) =>
      prev.includes(deptId) ? prev.filter((id) => id !== deptId) : [...prev, deptId]
    );
  };

  const selectedDepartment = useMemo(() => {
    if (selectedNode?.type !== 'department') return null;
    return departments.find((d) => d.id === selectedNode.id) ?? null;
  }, [selectedNode, departments]);

  const selectedCategory = useMemo(() => {
    if (selectedNode?.type !== 'category') return null;
    return categories.find((c) => c.id === selectedNode.id) ?? null;
  }, [selectedNode, categories]);

  const filteredDepartments = useMemo(() => {
    const term = treeSearch.trim().toLowerCase();
    if (!term) return departments;
    return departments.filter((d) => {
      const deptMatch =
        d.name.toLowerCase().includes(term) || d.code.toLowerCase().includes(term);
      const hasMatchingCat = categories.some(
        (c) =>
          c.departmentId === d.id &&
          (c.name.toLowerCase().includes(term) || c.code.toLowerCase().includes(term))
      );
      return deptMatch || hasMatchingCat;
    });
  }, [departments, categories, treeSearch]);

  const updateSelectedDepartment = (patch: Partial<DeptNode>) => {
    if (!selectedDepartment) return;
    setDepartments((prev) =>
      prev.map((d) => (d.id === selectedDepartment.id ? { ...d, ...patch } : d))
    );
  };

  const updateSelectedCategory = (patch: Partial<CatNode>) => {
    if (!selectedCategory) return;
    setCategories((prev) =>
      prev.map((c) => (c.id === selectedCategory.id ? { ...c, ...patch } : c))
    );
  };

  const handleAddAttribute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory || !newAttrName.trim()) return;
    const code = newAttrName
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_');

    const nextAttrs: AttributeTemplate[] = [
      ...selectedCategory.attributeTemplates,
      {
        code,
        name: newAttrName.trim(),
        unit: newAttrUnit.trim(),
        isFilterable: true,
        showInParametricTable: true,
      },
    ];
    updateSelectedCategory({ attributeTemplates: nextAttrs });
    setNewAttrName('');
    setNewAttrUnit('');
    toast.success(`Atributo "${newAttrName.trim()}" adicionado à categoria`);
  };

  const handleCreateEntity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEntityName.trim()) return;
    const slug = newEntityName
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-');

    if (createModal === 'department') {
      const id = `dept-${Date.now()}`;
      const newDept: DeptNode = {
        id,
        code: newEntityCode.trim().toUpperCase() || `DEPT-${departments.length + 1}`,
        name: newEntityName.trim(),
        slug,
        categoryCount: 0,
        productCount: 0,
        isActive: true,
      };
      setDepartments((prev) => [...prev, newDept]);
      setExpandedDeptIds((prev) => [...prev, id]);
      setSelectedNode({ type: 'department', id });
      toast.success(`Departamento "${newDept.name}" criado`);
    } else if (createModal === 'category') {
      const parentDept = departments.find((d) => d.id === newCatDeptId) ?? departments[0];
      if (!parentDept) return;
      const id = `cat-${Date.now()}`;
      const newCat: CatNode = {
        id,
        code: newEntityCode.trim().toUpperCase() || `CAT-${categories.length + 1}`,
        departmentId: parentDept.id,
        departmentName: parentDept.name,
        name: newEntityName.trim(),
        slug,
        level: 1,
        productCount: 0,
        isActive: true,
        attributeTemplates: [],
      };
      setCategories((prev) => [...prev, newCat]);
      setDepartments((prev) =>
        prev.map((d) =>
          d.id === parentDept.id ? { ...d, categoryCount: d.categoryCount + 1 } : d
        )
      );
      if (!expandedDeptIds.includes(parentDept.id)) {
        setExpandedDeptIds((prev) => [...prev, parentDept.id]);
      }
      setSelectedNode({ type: 'category', id });
      toast.success(`Categoria "${newCat.name}" vinculada a ${parentDept.name}`);
    }

    setCreateModal(null);
    setNewEntityName('');
    setNewEntityCode('');
  };

  return (
    <AdminShell
      title="Departamentos, Categorias e Filtros"
      subtitle="Organize os setores da loja e defina as características técnicas usadas nos filtros"
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCreateModal('department')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-amber-400" />
            <span>Departamento</span>
          </button>
          <button
            type="button"
            onClick={() => setCreateModal('category')}
            disabled={departments.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Categoria</span>
          </button>
        </div>
      }
    >
      <div className="max-w-[1600px] mx-auto">
        {!useMockData && departments.length === 0 ? (
          <div className="bg-zinc-950 border border-dashed border-zinc-800 rounded-xl p-12 text-center space-y-3">
            <Database className="w-10 h-10 text-zinc-600 mx-auto" />
            <h3 className="text-sm font-bold text-white">
              Nenhum Departamento ou Categoria cadastrado ainda
            </h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto">
              Crie seu primeiro Departamento acima ou ative o Modo Demonstração para explorar uma
              estrutura completa de exemplo.
            </p>
            <button
              type="button"
              onClick={() => setUseMockData(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs font-semibold transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Ativar Demonstração</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Coluna Esquerda: Árvore Hierárquica Departamento -> Categorias (5 cols) */}
            <div className="lg:col-span-5 bg-zinc-950 border border-zinc-800/90 rounded-xl flex flex-col max-h-[calc(100vh-150px)]">
              <div className="p-3.5 border-b border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <FolderTree className="w-4 h-4 text-amber-400" />
                    Árvore de Departamentos ({departments.length})
                  </span>
                  <span className="text-[10px] font-mono text-zinc-400">
                    {categories.length} categorias
                  </span>
                </div>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={treeSearch}
                    onChange={(e) => setTreeSearch(e.target.value)}
                    placeholder="Filtrar departamento ou categoria..."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
                {filteredDepartments.map((dept) => {
                  const isExpanded = expandedDeptIds.includes(dept.id);
                  const isDeptSelected =
                    selectedNode?.type === 'department' && selectedNode.id === dept.id;
                  const deptCats = categories.filter((c) => c.departmentId === dept.id);

                  return (
                    <div key={dept.id} className="space-y-1">
                      <div
                        className={cn(
                          'flex items-center justify-between px-2.5 py-2 rounded-lg border transition cursor-pointer',
                          isDeptSelected
                            ? 'bg-amber-500/15 border-amber-500/40 text-white'
                            : 'bg-zinc-900/60 border-zinc-800/80 text-zinc-200 hover:border-zinc-700'
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleDeptExpand(dept.id);
                            }}
                            className="p-0.5 text-zinc-400 hover:text-white cursor-pointer"
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <div
                            onClick={() => setSelectedNode({ type: 'department', id: dept.id })}
                            className="min-w-0 flex-1"
                          >
                            <div className="text-xs font-bold truncate flex items-center gap-1.5">
                              <span>{dept.name}</span>
                              {!dept.isActive && (
                                <span className="text-[9px] px-1 rounded bg-rose-500/20 text-rose-300">
                                  Oculto
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] font-mono text-zinc-500">
                              {dept.code} • {deptCats.length} cat.
                            </div>
                          </div>
                        </div>

                        <span className="text-[10px] font-mono font-bold text-amber-300 bg-zinc-950 border border-zinc-800 px-2 py-0.5 rounded-full shrink-0">
                          {dept.productCount.toLocaleString('pt-BR')} SKUs
                        </span>
                      </div>

                      {isExpanded && (
                        <div className="pl-6 space-y-1">
                          {deptCats.length === 0 ? (
                            <p className="text-[11px] text-zinc-600 px-2 py-1 italic">
                              Nenhuma categoria vinculada
                            </p>
                          ) : (
                            deptCats.map((cat) => {
                              const isCatSelected =
                                selectedNode?.type === 'category' && selectedNode.id === cat.id;
                              return (
                                <button
                                  key={cat.id}
                                  type="button"
                                  onClick={() => setSelectedNode({ type: 'category', id: cat.id })}
                                  className={cn(
                                    'w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition cursor-pointer',
                                    isCatSelected
                                      ? 'bg-amber-500/20 border-amber-500/40 text-white'
                                      : 'bg-zinc-950 border-zinc-800/70 text-zinc-300 hover:bg-zinc-900'
                                  )}
                                >
                                  <div className="min-w-0 pr-2">
                                    <div className="text-xs font-semibold truncate">{cat.name}</div>
                                    <div className="text-[10px] font-mono text-zinc-500">
                                      {cat.attributeTemplates.length} atributos paramétricos
                                    </div>
                                  </div>
                                  <span className="text-[10px] font-mono text-zinc-400 shrink-0">
                                    {cat.productCount.toLocaleString('pt-BR')}
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Coluna Direita: Painel de Edição do Nó Selecionado (7 cols) */}
            <div className="lg:col-span-7 bg-zinc-950 border border-zinc-800/90 rounded-xl p-5">
              {selectedDepartment ? (
                <div className="space-y-5">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        Departamento (Nível 1)
                      </span>
                      <h2 className="text-base font-black text-white">{selectedDepartment.name}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        toast.success(`Departamento "${selectedDepartment.name}" salvo!`)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Salvar Alterações</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Nome do Departamento
                      </label>
                      <input
                        type="text"
                        value={selectedDepartment.name}
                        onChange={(e) => updateSelectedDepartment({ name: e.target.value })}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Código Interno
                      </label>
                      <input
                        type="text"
                        value={selectedDepartment.code}
                        onChange={(e) => updateSelectedDepartment({ code: e.target.value })}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300 block">
                        Slug da URL Pública
                      </label>
                      <input
                        type="text"
                        value={selectedDepartment.slug}
                        onChange={(e) => updateSelectedDepartment({ slug: e.target.value })}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-300 focus:outline-none focus:border-amber-500"
                      />
                    </div>
                    <div className="flex items-end pb-1.5">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={selectedDepartment.isActive}
                          onChange={(e) => updateSelectedDepartment({ isActive: e.target.checked })}
                          className="rounded border-zinc-700 bg-zinc-900 text-amber-500"
                        />
                        <span>Visível no Mega-Menu da Loja</span>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-2">
                    <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-4">
                      <span className="text-[10px] uppercase font-bold text-zinc-400">
                        Categorias Vinculadas
                      </span>
                      <p className="text-2xl font-black font-mono text-white mt-1">
                        {selectedDepartment.categoryCount}
                      </p>
                    </div>
                    <div className="bg-zinc-900/70 border border-zinc-800 rounded-lg p-4">
                      <span className="text-[10px] uppercase font-bold text-zinc-400">
                        Volume Total de SKUs
                      </span>
                      <p className="text-2xl font-black font-mono text-amber-400 mt-1">
                        {selectedDepartment.productCount.toLocaleString('pt-BR')}
                      </p>
                    </div>
                  </div>
                </div>
              ) : selectedCategory ? (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                        {selectedCategory.departmentName} › Categoria
                      </span>
                      <h2 className="text-base font-black text-white">{selectedCategory.name}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        toast.success(`Categoria "${selectedCategory.name}" salva!`, {
                          description:
                            'Filtros facetados e colunas paramétricas sincronizados.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Salvar Categoria</span>
                    </button>
                  </div>

                  {/* Abas da Categoria */}
                  <div className="inline-flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-0.5 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setCategoryTab('atributos')}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition cursor-pointer',
                        categoryTab === 'atributos'
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      )}
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Atributos Paramétricos ({selectedCategory.attributeTemplates.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryTab('dados')}
                      className={cn(
                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition cursor-pointer',
                        categoryTab === 'dados'
                          ? 'bg-amber-500 text-zinc-950'
                          : 'text-zinc-400 hover:text-white'
                      )}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Dados Gerais & SEO</span>
                    </button>
                  </div>

                  {categoryTab === 'dados' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Nome da Categoria
                        </label>
                        <input
                          type="text"
                          value={selectedCategory.name}
                          onChange={(e) => updateSelectedCategory({ name: e.target.value })}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Código da Categoria
                        </label>
                        <input
                          type="text"
                          value={selectedCategory.code}
                          onChange={(e) => updateSelectedCategory({ code: e.target.value })}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Departamento Pai
                        </label>
                        <select
                          value={selectedCategory.departmentId}
                          onChange={(e) => {
                            const nextDept = departments.find((d) => d.id === e.target.value);
                            if (!nextDept) return;
                            updateSelectedCategory({
                              departmentId: nextDept.id,
                              departmentName: nextDept.name,
                            });
                          }}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200"
                        >
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-zinc-300 block">
                          Slug da URL
                        </label>
                        <input
                          type="text"
                          value={selectedCategory.slug}
                          onChange={(e) => updateSelectedCategory({ slug: e.target.value })}
                          className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-zinc-300"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-xs text-zinc-400">
                        Defina os atributos técnicos que serão herdados por todos os{' '}
                        <strong className="text-white font-mono">
                          {selectedCategory.productCount.toLocaleString('pt-BR')} SKUs
                        </strong>{' '}
                        desta categoria e exibidos como filtros e colunas paramétricas na loja.
                      </p>

                      {/* Adicionar Novo Atributo */}
                      <form onSubmit={handleAddAttribute} className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={newAttrName}
                          onChange={(e) => setNewAttrName(e.target.value)}
                          placeholder="Nome do atributo (ex: Grau de Proteção IP, Rosca...)"
                          className="flex-1 min-w-[200px] bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                        />
                        <input
                          type="text"
                          value={newAttrUnit}
                          onChange={(e) => setNewAttrUnit(e.target.value)}
                          placeholder="Unid. (mm, VDC, bar)"
                          className="w-36 bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Adicionar</span>
                        </button>
                      </form>

                      {/* Lista de Atributos */}
                      <div className="border border-zinc-800 rounded-lg overflow-hidden">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-zinc-900 text-[10px] uppercase text-zinc-400">
                            <tr>
                              <th className="py-2.5 px-3">Atributo / Chave</th>
                              <th className="py-2.5 px-2">Unidade</th>
                              <th className="py-2.5 px-2 text-center">
                                <span className="inline-flex items-center gap-1">
                                  <Filter className="w-3 h-3" /> Filtro Vitrine
                                </span>
                              </th>
                              <th className="py-2.5 px-2 text-center">
                                <span className="inline-flex items-center gap-1">
                                  <Table2 className="w-3 h-3" /> Coluna Paramétrica
                                </span>
                              </th>
                              <th className="py-2.5 px-2 text-right">Remover</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-800/70">
                            {selectedCategory.attributeTemplates.length === 0 ? (
                              <tr>
                                <td colSpan={5} className="py-8 text-center text-zinc-500">
                                  Nenhum atributo técnico configurado para esta categoria.
                                </td>
                              </tr>
                            ) : (
                              selectedCategory.attributeTemplates.map((attr, idx) => (
                                <tr key={attr.code} className="hover:bg-zinc-900/40">
                                  <td className="py-2.5 px-3">
                                    <div className="font-semibold text-white">{attr.name}</div>
                                    <div className="text-[10px] font-mono text-zinc-500">
                                      {attr.code}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-2 font-mono text-zinc-300">
                                    {attr.unit || '—'}
                                  </td>
                                  <td className="py-2.5 px-2 text-center">
                                    <input
                                      type="checkbox"
                                      checked={attr.isFilterable}
                                      onChange={(e) => {
                                        const next = [...selectedCategory.attributeTemplates];
                                        next[idx] = { ...next[idx], isFilterable: e.target.checked };
                                        updateSelectedCategory({ attributeTemplates: next });
                                      }}
                                      className="rounded border-zinc-700 bg-zinc-900 text-amber-500 cursor-pointer"
                                    />
                                  </td>
                                  <td className="py-2.5 px-2 text-center">
                                    <input
                                      type="checkbox"
                                      checked={attr.showInParametricTable}
                                      onChange={(e) => {
                                        const next = [...selectedCategory.attributeTemplates];
                                        next[idx] = {
                                          ...next[idx],
                                          showInParametricTable: e.target.checked,
                                        };
                                        updateSelectedCategory({ attributeTemplates: next });
                                      }}
                                      className="rounded border-zinc-700 bg-zinc-900 text-emerald-500 cursor-pointer"
                                    />
                                  </td>
                                  <td className="py-2.5 px-2 text-right">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = selectedCategory.attributeTemplates.filter(
                                          (_, i) => i !== idx
                                        );
                                        updateSelectedCategory({ attributeTemplates: next });
                                      }}
                                      className="text-zinc-500 hover:text-rose-400 p-1 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-72 flex flex-col items-center justify-center text-center text-xs text-zinc-500">
                  <Eye className="w-7 h-7 text-zinc-700 mb-2" />
                  <p>Selecione um Departamento ou Categoria na árvore ao lado para editar.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Modal: Criar Novo Departamento ou Categoria */}
      {createModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateEntity}
            className="bg-zinc-950 border border-zinc-800 rounded-xl w-full max-w-md shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                {createModal === 'department' ? 'Novo Departamento Industrial' : 'Nova Categoria'}
              </h3>
              <button
                type="button"
                onClick={() => setCreateModal(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              {createModal === 'category' && (
                <div className="space-y-1.5">
                  <label className="font-semibold text-zinc-300 block">Departamento Pai</label>
                  <select
                    value={newCatDeptId}
                    onChange={(e) => setNewCatDeptId(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-zinc-200"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="font-semibold text-zinc-300 block">Nome *</label>
                <input
                  type="text"
                  required
                  value={newEntityName}
                  onChange={(e) => setNewEntityName(e.target.value)}
                  placeholder={
                    createModal === 'department'
                      ? 'Ex: Hidráulica de Alta Pressão'
                      : 'Ex: Sensores Fotoelétricos'
                  }
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-zinc-300 block">Código Interno</label>
                <input
                  type="text"
                  value={newEntityCode}
                  onChange={(e) => setNewEntityCode(e.target.value)}
                  placeholder={createModal === 'department' ? 'DEPT-HID' : 'CAT-SEN-FOT'}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 font-mono text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModal(null)}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Criar</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </AdminShell>
  );
}
