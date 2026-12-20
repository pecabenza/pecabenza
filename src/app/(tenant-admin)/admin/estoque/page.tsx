'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Package,
  AlertTriangle,
  Clock,
  DollarSign,
  PlusCircle,
  RefreshCw,
  Search,
  Layers,
  ArrowDownRight,
  ArrowUpRight,
  ShieldAlert,
  CheckCircle2,
  Calendar,
  Trash2,
} from 'lucide-react';
import type {
  InventoryBatch,
  RawMaterial,
  InventoryMovement,
  InventoryDashboardKPIs,
} from '@/modules/inventory/inventory.types';

export default function EstoquePage() {
  const [activeTab, setActiveTab] = useState<'batches' | 'raw_materials' | 'movements'>('batches');
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<InventoryDashboardKPIs | null>(null);
  const [batches, setBatches] = useState<InventoryBatch[]>([]);
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>([]);
  const [movements, setMovements] = useState<InventoryMovement[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [batchTypeFilter, setBatchTypeFilter] = useState<'all' | 'finished_product' | 'raw_material'>('all');

  // Modais
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [receiptType, setReceiptType] = useState<'raw_material' | 'finished_product'>('raw_material');
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [selectedBatchForAdjust, setSelectedBatchForAdjust] = useState<InventoryBatch | null>(null);

  // Form states
  const [receiptForm, setReceiptForm] = useState({
    targetId: '',
    batchCode: '',
    manufactureDate: new Date().toISOString().split('T')[0],
    expirationDate: '',
    quantity: '',
    unitCostCents: '',
    supplierName: '',
    invoiceNumber: '',
    storageLocation: 'freezer_principal',
    notes: '',
  });

  const [adjustForm, setAdjustForm] = useState({
    newQuantity: '',
    reason: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingBatchId, setDeletingBatchId] = useState<string | null>(null);
  const [deletingRawMaterialId, setDeletingRawMaterialId] = useState<string | null>(null);
  const [selectedBatchIds, setSelectedBatchIds] = useState<string[]>([]);
  const [selectedRawMaterialIds, setSelectedRawMaterialIds] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [kpiRes, batchRes, rawRes, movRes] = await Promise.all([
        fetch('/api/admin/inventory/dashboard'),
        fetch('/api/admin/inventory/batches'),
        fetch('/api/admin/inventory/raw-materials'),
        fetch('/api/admin/inventory/movements?limit=50'),
      ]);

      if (kpiRes.ok) {
        const kd = await kpiRes.json();
        setKpis(kd.kpis);
      }
      if (batchRes.ok) {
        const bd = await batchRes.json();
        setBatches(bd.batches || []);
      }
      if (rawRes.ok) {
        const rd = await rawRes.json();
        setRawMaterials(rd.items || []);
      }
      if (movRes.ok) {
        const md = await movRes.json();
        setMovements(md.movements || []);
      }
    } catch (e: any) {
      console.error('Erro ao carregar dados do estoque:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Formata valor em BRL
  const formatBrl = (cents: number) => {
    return (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  // Filtragem de lotes
  const filteredBatches = batches.filter((b) => {
    if (batchTypeFilter !== 'all' && b.batchType !== batchTypeFilter) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    const name = b.batchType === 'finished_product' ? `${b.productName} ${b.variantName}` : b.rawMaterialName;
    return (
      b.batchCode.toLowerCase().includes(q) ||
      (name && name.toLowerCase().includes(q)) ||
      (b.supplierName && b.supplierName.toLowerCase().includes(q))
    );
  });

  // Filtragem de insumos
  const filteredRawMaterials = rawMaterials.filter((rm) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return rm.name.toLowerCase().includes(q) || (rm.sku && rm.sku.toLowerCase().includes(q));
  });

  // Submissão de recebimento
  const handleReceiptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const payload: any = {
        action: receiptType === 'raw_material' ? 'receive_raw_material' : 'receive_finished_product',
        batchCode: receiptForm.batchCode,
        manufactureDate: receiptForm.manufactureDate,
        expirationDate: receiptForm.expirationDate,
        quantity: Number(receiptForm.quantity),
        unitCostCents: Math.round(parseFloat(receiptForm.unitCostCents || '0') * 100),
        supplierName: receiptForm.supplierName,
        invoiceNumber: receiptForm.invoiceNumber,
        storageLocation: receiptForm.storageLocation,
        notes: receiptForm.notes,
      };

      if (receiptType === 'raw_material') {
        payload.rawMaterialId = receiptForm.targetId;
      } else {
        payload.variantId = receiptForm.targetId;
      }

      const res = await fetch('/api/admin/inventory/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao registrar entrada.');
      }

      setActionSuccess('Entrada de estoque registrada com sucesso!');
      setIsReceiptModalOpen(false);
      setReceiptForm({
        targetId: '',
        batchCode: '',
        manufactureDate: new Date().toISOString().split('T')[0],
        expirationDate: '',
        quantity: '',
        unitCostCents: '',
        supplierName: '',
        invoiceNumber: '',
        storageLocation: 'freezer_principal',
        notes: '',
      });
      loadData();
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Submissão de ajuste manual
  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchForAdjust) return;

    setIsSubmitting(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const res = await fetch('/api/admin/inventory/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'adjust_batch',
          batchId: selectedBatchForAdjust.id,
          newQuantity: Number(adjustForm.newQuantity),
          reason: adjustForm.reason,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao ajustar lote.');
      }

      setActionSuccess('Ajuste de lote efetuado com auditoria.');
      setIsAdjustModalOpen(false);
      setSelectedBatchForAdjust(null);
      setAdjustForm({ newQuantity: '', reason: '' });
      loadData();
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Exclusão de lote
  const handleDeleteBatch = async (batch: InventoryBatch) => {
    const confirmed = window.confirm(
      `Tem certeza que deseja excluir o lote "${batch.batchCode}"? Esta ação não pode ser desfeita.`
    );
    if (!confirmed) return;

    setDeletingBatchId(batch.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await fetch(`/api/admin/inventory/batches?id=${encodeURIComponent(batch.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao excluir lote.');
      }
      setSelectedBatchIds((prev) => prev.filter((item) => item !== batch.id));
      setActionSuccess(`Lote "${batch.batchCode}" excluído com sucesso.`);
      await loadData();
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setDeletingBatchId(null);
    }
  };

  // Exclusão de insumo
  const handleDeleteRawMaterial = async (rm: RawMaterial) => {
    const confirmed = window.confirm(
      `Tem certeza que deseja excluir o insumo "${rm.name}"? Esta ação não pode ser desfeita.`
    );
    if (!confirmed) return;

    setDeletingRawMaterialId(rm.id);
    setActionError(null);
    setActionSuccess(null);
    try {
      const res = await fetch(`/api/admin/inventory/raw-materials?id=${encodeURIComponent(rm.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Falha ao excluir insumo.');
      }
      setSelectedRawMaterialIds((prev) => prev.filter((item) => item !== rm.id));
      setActionSuccess(`Insumo "${rm.name}" excluído com sucesso.`);
      await loadData();
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setDeletingRawMaterialId(null);
    }
  };

  // Seleção em massa — Lotes
  const allFilteredBatchesSelected =
    filteredBatches.length > 0 &&
    filteredBatches.every((b) => selectedBatchIds.includes(b.id));

  const toggleSelectAllBatches = () => {
    if (allFilteredBatchesSelected) {
      setSelectedBatchIds([]);
    } else {
      setSelectedBatchIds(filteredBatches.map((b) => b.id));
    }
  };

  const toggleSelectBatch = (id: string) => {
    setSelectedBatchIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkDeleteBatches = async () => {
    if (selectedBatchIds.length === 0) return;
    const confirmed = window.confirm(
      `Deseja excluir ${selectedBatchIds.length} lote(s) selecionado(s)? Esta ação não pode ser desfeita.`
    );
    if (!confirmed) return;

    setIsBulkDeleting(true);
    setActionError(null);
    setActionSuccess(null);

    let successCount = 0;
    const errors: string[] = [];

    for (const id of selectedBatchIds) {
      try {
        const res = await fetch(`/api/admin/inventory/batches?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          errors.push(data.error || `Falha ao excluir lote ${id}`);
        } else {
          successCount += 1;
        }
      } catch {
        errors.push(`Erro de conexão ao excluir lote ${id}`);
      }
    }

    setSelectedBatchIds([]);
    await loadData();
    setIsBulkDeleting(false);

    if (successCount > 0) {
      setActionSuccess(`${successCount} lote(s) excluído(s) com sucesso.`);
    }
    if (errors.length > 0) {
      setActionError(
        `${errors.length} lote(s) não puderam ser excluídos (podem estar vinculados a movimentações).`
      );
    }
  };

  // Seleção em massa — Insumos
  const allFilteredRawMaterialsSelected =
    filteredRawMaterials.length > 0 &&
    filteredRawMaterials.every((rm) => selectedRawMaterialIds.includes(rm.id));

  const toggleSelectAllRawMaterials = () => {
    if (allFilteredRawMaterialsSelected) {
      setSelectedRawMaterialIds([]);
    } else {
      setSelectedRawMaterialIds(filteredRawMaterials.map((rm) => rm.id));
    }
  };

  const toggleSelectRawMaterial = (id: string) => {
    setSelectedRawMaterialIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkDeleteRawMaterials = async () => {
    if (selectedRawMaterialIds.length === 0) return;
    const confirmed = window.confirm(
      `Deseja excluir ${selectedRawMaterialIds.length} insumo(s) selecionado(s)? Esta ação não pode ser desfeita.`
    );
    if (!confirmed) return;

    setIsBulkDeleting(true);
    setActionError(null);
    setActionSuccess(null);

    let successCount = 0;
    const errors: string[] = [];

    for (const id of selectedRawMaterialIds) {
      try {
        const res = await fetch(`/api/admin/inventory/raw-materials?id=${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          errors.push(data.error || `Falha ao excluir insumo ${id}`);
        } else {
          successCount += 1;
        }
      } catch {
        errors.push(`Erro de conexão ao excluir insumo ${id}`);
      }
    }

    setSelectedRawMaterialIds([]);
    await loadData();
    setIsBulkDeleting(false);

    if (successCount > 0) {
      setActionSuccess(`${successCount} insumo(s) excluído(s) com sucesso.`);
    }
    if (errors.length > 0) {
      setActionError(
        `${errors.length} insumo(s) não puderam ser excluídos (podem estar vinculados a lotes).`
      );
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
            <Package className="w-7 h-7 text-amber-700" />
            Controle de Estoque & Congelados
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Gestão de embalagens prontas no freezer, insumos, controle de validade FEFO e auditoria imutável.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => loadData()}
            className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors border border-gray-200"
            title="Atualizar dados"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => {
              setReceiptType('finished_product');
              setIsReceiptModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-amber-700 text-white rounded-lg text-sm font-semibold hover:bg-amber-800 shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            Entrada de Congelados
          </button>

          <button
            onClick={() => {
              setReceiptType('raw_material');
              setIsReceiptModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-gray-900 text-white rounded-lg text-sm font-semibold hover:bg-gray-800 shadow-sm transition"
          >
            <PlusCircle className="w-4 h-4" />
            Entrada de Insumo
          </button>
        </div>
      </div>

      {/* Alertas Rápidos de Sucesso / Erro */}
      {actionSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>{actionSuccess}</span>
          </div>
          <button onClick={() => setActionSuccess(null)} className="text-emerald-700 hover:underline text-xs">
            Fechar
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="text-red-700 hover:underline text-xs">
            Fechar
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Valor em Estoque</span>
            <DollarSign className="w-5 h-5 text-amber-700" />
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {formatBrl(kpis?.totalInventoryValuationCents || 0)}
          </div>
          <p className="text-xs text-gray-500 mt-1">Custo médio total imobilizado</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Lotes Ativos</span>
            <Layers className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-gray-900">
            {kpis?.activeBatchesCount || 0}
          </div>
          <p className="text-xs text-gray-500 mt-1">Congelados e matérias-primas</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Vencendo em 30 Dias</span>
            <Clock className="w-5 h-5 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-700">
            {kpis?.expiringSoonBatchesCount || 0}
          </div>
          <p className="text-xs text-gray-500 mt-1">Atenção prioritária no FEFO</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Insumos Críticos</span>
            <AlertTriangle className="w-5 h-5 text-red-600" />
          </div>
          <div className="text-2xl font-bold text-red-700">
            {kpis?.lowStockItemsCount || 0}
          </div>
          <p className="text-xs text-gray-500 mt-1">Abaixo do estoque mínimo</p>
        </div>
      </div>

      {/* Tabs and Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-gray-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('batches')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'batches'
              ? 'bg-amber-700 text-white shadow-sm'
              : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
          >
            Lotes & Congelados ({batches.length})
          </button>
          <button
            onClick={() => setActiveTab('raw_materials')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'raw_materials'
              ? 'bg-amber-700 text-white shadow-sm'
              : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
          >
            Insumos & Matérias-Primas ({rawMaterials.length})
          </button>
          <button
            onClick={() => setActiveTab('movements')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'movements'
              ? 'bg-amber-700 text-white shadow-sm'
              : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
          >
            Histórico & Auditoria
          </button>
        </div>

        {activeTab === 'batches' && (
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por lote ou produto..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-700"
              />
            </div>
            <select
              value={batchTypeFilter}
              onChange={(e) => setBatchTypeFilter(e.target.value as any)}
              className="text-sm border border-gray-200 rounded-lg py-1.5 px-3 focus:outline-none focus:ring-2 focus:ring-amber-700"
            >
              <option value="all">Todos os Tipos</option>
              <option value="finished_product">Congelados Prontos</option>
              <option value="raw_material">Insumos</option>
            </select>
          </div>
        )}
      </div>

      {/* Tab 1: Lotes e Congelados */}
      {activeTab === 'batches' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
          {selectedBatchIds.length > 0 && (
            <div className="flex items-center justify-between px-4 py-2.5 bg-red-50 border-b border-red-200 text-xs">
              <span className="font-semibold text-red-800">
                {selectedBatchIds.length} lote(s) selecionado(s)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedBatchIds([])}
                  className="px-2.5 py-1 rounded border border-red-200 bg-white text-red-700 font-medium hover:bg-red-50"
                >
                  Limpar seleção
                </button>
                <button
                  type="button"
                  disabled={isBulkDeleting}
                  onClick={() => void handleBulkDeleteBatches()}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {isBulkDeleting ? 'Excluindo...' : 'Excluir selecionados'}
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600">
              <thead className="bg-gray-50 text-[11px] uppercase font-semibold text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="px-3 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={allFilteredBatchesSelected}
                      onChange={toggleSelectAllBatches}
                      title="Selecionar todos"
                      className="rounded border-gray-300 text-amber-700 focus:ring-amber-700"
                    />
                  </th>
                  <th className="px-3 py-3">Código / Tipo</th>
                  <th className="px-3 py-3">Item / Insumo</th>
                  <th className="px-3 py-3">Saldo</th>
                  <th className="px-3 py-3">Reserv.</th>
                  <th className="px-3 py-3">Disp.</th>
                  <th className="px-3 py-3">Validade (FEFO)</th>
                  <th className="px-3 py-3">Custo Un.</th>
                  <th className="px-3 py-3 text-right w-[1%]">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredBatches.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-8 text-center text-gray-400">
                      Nenhum lote de estoque encontrado.
                    </td>
                  </tr>
                ) : (
                  filteredBatches.map((batch) => {
                    const days = batch.daysToExpiration ?? 999;
                    let expBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                    let expText = `${days}d`;
                    if (days <= 0) {
                      expBadgeClass = 'bg-red-50 text-red-700 border-red-200';
                      expText = 'VENCIDO';
                    } else if (days <= 15) {
                      expBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200 font-bold';
                      expText = `${days}d (crítico)`;
                    } else if (days <= 30) {
                      expBadgeClass = 'bg-yellow-50 text-yellow-700 border-yellow-200';
                    }

                    return (
                      <tr key={batch.id} className="hover:bg-gray-50/80 transition">
                        <td className="px-3 py-3 w-8">
                          <input
                            type="checkbox"
                            checked={selectedBatchIds.includes(batch.id)}
                            onChange={() => toggleSelectBatch(batch.id)}
                            className="rounded border-gray-300 text-amber-700 focus:ring-amber-700"
                          />
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-semibold text-gray-900">{batch.batchCode}</div>
                          <span
                            className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full mt-0.5 ${batch.batchType === 'finished_product'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-gray-100 text-gray-700'
                              }`}
                          >
                            {batch.batchType === 'finished_product' ? 'Congelado' : 'Insumo'}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-gray-900">
                            {batch.batchType === 'finished_product'
                              ? `${batch.productName} - ${batch.variantName}`
                              : batch.rawMaterialName}
                          </div>
                          <div className="text-[11px] text-gray-400">Local: {batch.storageLocation}</div>
                        </td>
                        <td className="px-3 py-3 font-semibold text-gray-900 whitespace-nowrap">
                          {batch.currentQuantity} {batch.batchType === 'finished_product' ? 'un' : ''}
                        </td>
                        <td className="px-3 py-3 text-amber-700 font-medium whitespace-nowrap">
                          {batch.reservedQuantity > 0 ? `${batch.reservedQuantity} un` : '—'}
                        </td>
                        <td className="px-3 py-3 font-bold text-emerald-700 whitespace-nowrap">
                          {batch.availableQuantity} {batch.batchType === 'finished_product' ? 'un' : ''}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded-md border ${expBadgeClass}`}
                          >
                            <Calendar className="w-3 h-3" />
                            {new Date(batch.expirationDate).toLocaleDateString('pt-BR')} ({expText})
                          </span>
                        </td>
                        <td className="px-3 py-3 text-gray-900 font-medium whitespace-nowrap">
                          {formatBrl(batch.unitCostCents)}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap w-[1%]">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBatchForAdjust(batch);
                                setAdjustForm({
                                  newQuantity: String(batch.currentQuantity),
                                  reason: '',
                                });
                                setIsAdjustModalOpen(true);
                              }}
                              title="Ajustar / Inventário"
                              className="px-2.5 py-1 rounded border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              Ajustar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBatch(batch)}
                              disabled={deletingBatchId === batch.id}
                              title="Excluir lote"
                              className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Insumos e Matérias-Primas */}
      {activeTab === 'raw_materials' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
          {selectedRawMaterialIds.length > 0 && (
            <div className="flex items-center justify-between px-4 py-2.5 bg-red-50 border-b border-red-200 text-xs">
              <span className="font-semibold text-red-800">
                {selectedRawMaterialIds.length} insumo(s) selecionado(s)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRawMaterialIds([])}
                  className="px-2.5 py-1 rounded border border-red-200 bg-white text-red-700 font-medium hover:bg-red-50"
                >
                  Limpar seleção
                </button>
                <button
                  type="button"
                  disabled={isBulkDeleting}
                  onClick={() => void handleBulkDeleteRawMaterials()}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded bg-red-600 text-white font-semibold hover:bg-red-700 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {isBulkDeleting ? 'Excluindo...' : 'Excluir selecionados'}
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600">
              <thead className="bg-gray-50 text-[11px] uppercase font-semibold text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="px-3 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={allFilteredRawMaterialsSelected}
                      onChange={toggleSelectAllRawMaterials}
                      title="Selecionar todos"
                      className="rounded border-gray-300 text-amber-700 focus:ring-amber-700"
                    />
                  </th>
                  <th className="px-3 py-3">Nome do Insumo</th>
                  <th className="px-3 py-3">Categoria</th>
                  <th className="px-3 py-3">Unidade</th>
                  <th className="px-3 py-3">Estoque Atual</th>
                  <th className="px-3 py-3">Estoque Mínimo</th>
                  <th className="px-3 py-3">Custo Médio</th>
                  <th className="px-3 py-3">Última Compra</th>
                  <th className="px-3 py-3 text-right w-[1%]">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredRawMaterials.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-8 text-center text-gray-400">
                      Nenhum insumo cadastrado.
                    </td>
                  </tr>
                ) : (
                  filteredRawMaterials.map((rm) => {
                    const isBelowMin = rm.minStockLevel > 0 && rm.currentStock <= rm.minStockLevel;

                    return (
                      <tr key={rm.id} className="hover:bg-gray-50/80 transition">
                        <td className="px-3 py-3 w-8">
                          <input
                            type="checkbox"
                            checked={selectedRawMaterialIds.includes(rm.id)}
                            onChange={() => toggleSelectRawMaterial(rm.id)}
                            className="rounded border-gray-300 text-amber-700 focus:ring-amber-700"
                          />
                        </td>
                        <td className="px-3 py-3 font-semibold text-gray-900">
                          {rm.name}
                          {rm.sku && <span className="text-[11px] text-gray-400 ml-2">SKU: {rm.sku}</span>}
                        </td>
                        <td className="px-3 py-3">
                          <span className="capitalize px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-[11px] font-medium">
                            {rm.category}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-medium uppercase text-gray-700">
                          {rm.unitOfMeasure}
                        </td>
                        <td className="px-3 py-3 font-bold text-gray-900 whitespace-nowrap">
                          <span className={isBelowMin ? 'text-red-700 flex items-center gap-1' : ''}>
                            {rm.currentStock} {rm.unitOfMeasure}
                            {isBelowMin && <AlertTriangle className="w-3.5 h-3.5 text-red-600 inline" />}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-gray-500 whitespace-nowrap">
                          {rm.minStockLevel > 0 ? `${rm.minStockLevel} ${rm.unitOfMeasure}` : 'Não definido'}
                        </td>
                        <td className="px-3 py-3 text-gray-900 font-semibold whitespace-nowrap">
                          {formatBrl(rm.averageCostCents)} / {rm.unitOfMeasure}
                        </td>
                        <td className="px-3 py-3 text-gray-500 whitespace-nowrap">
                          {rm.lastPurchaseCostCents > 0
                            ? `${formatBrl(rm.lastPurchaseCostCents)} / ${rm.unitOfMeasure}`
                            : '—'}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap w-[1%]">
                          <button
                            type="button"
                            onClick={() => handleDeleteRawMaterial(rm)}
                            disabled={deletingRawMaterialId === rm.id}
                            title="Excluir insumo"
                            className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Movimentações Imutáveis */}
      {activeTab === 'movements' && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-gray-600">
              <thead className="bg-gray-50 text-[11px] uppercase font-semibold text-gray-500 border-b border-gray-200">
                <tr>
                  <th className="px-3 py-3">Data / Hora</th>
                  <th className="px-3 py-3">Operação</th>
                  <th className="px-3 py-3">Item</th>
                  <th className="px-3 py-3">Lote</th>
                  <th className="px-3 py-3">Quantidade</th>
                  <th className="px-3 py-3">Custo Total</th>
                  <th className="px-3 py-3">Motivo / Vínculo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-gray-400">
                      Nenhuma movimentação registrada até o momento.
                    </td>
                  </tr>
                ) : (
                  movements.map((mov) => {
                    const isPositive =
                      mov.movementType === 'purchase_in' ||
                      mov.movementType === 'production_yield_in' ||
                      mov.movementType === 'manual_adjustment_in' ||
                      mov.movementType === 'order_cancelled_return';

                    return (
                      <tr key={mov.id} className="hover:bg-gray-50/80 transition">
                        <td className="px-3 py-3 text-[11px] text-gray-500 whitespace-nowrap">
                          {new Date(mov.createdAt).toLocaleString('pt-BR')}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${isPositive
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-red-50 text-red-800 border border-red-200'
                              }`}
                          >
                            {isPositive ? (
                              <ArrowUpRight className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <ArrowDownRight className="w-3 h-3 text-red-600" />
                            )}
                            {mov.movementType}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-semibold text-gray-900">{mov.itemName}</td>
                        <td className="px-3 py-3 font-mono text-[11px] text-gray-600">
                          {mov.batchCode || '—'}
                        </td>
                        <td
                          className={`px-3 py-3 font-bold whitespace-nowrap ${isPositive ? 'text-emerald-700' : 'text-red-700'
                            }`}
                        >
                          {isPositive ? '+' : '-'}
                          {mov.quantity}
                        </td>
                        <td className="px-3 py-3 font-medium text-gray-900 whitespace-nowrap">
                          {formatBrl(mov.totalCostCents)}
                        </td>
                        <td className="px-3 py-3 text-[11px] text-gray-500 max-w-xs truncate">
                          {mov.reason || (mov.orderNumber ? `Pedido ${mov.orderNumber}` : '—')}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Entrada de Estoque (Insumos ou Congelados) */}
      {isReceiptModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-lg overflow-hidden animate-in fade-in">
            <div className="p-6 border-b border-gray-100 bg-amber-50/50">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-amber-700" />
                {receiptType === 'finished_product'
                  ? 'Entrada de Congelados Prontos (Embalagens)'
                  : 'Entrada de Insumo / Matéria-Prima'}
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                Gera novo lote no freezer com rastreabilidade, custo unitário e data de validade ANVISA.
              </p>
            </div>

            <form onSubmit={handleReceiptSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  {receiptType === 'finished_product' ? 'Produto / Variante Comercializável' : 'Insumo'} *
                </label>
                {receiptType === 'raw_material' ? (
                  <select
                    required
                    value={receiptForm.targetId}
                    onChange={(e) => setReceiptForm({ ...receiptForm, targetId: e.target.value })}
                    className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-700"
                  >
                    <option value="">Selecione o insumo...</option>
                    {rawMaterials.map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        {rm.name} ({rm.unitOfMeasure})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    placeholder="ID da variante comercializável (ex: Feijoada 500g)"
                    value={receiptForm.targetId}
                    onChange={(e) => setReceiptForm({ ...receiptForm, targetId: e.target.value })}
                    className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-700"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Código do Lote *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: L202611-FEIJ01"
                    value={receiptForm.batchCode}
                    onChange={(e) => setReceiptForm({ ...receiptForm, batchCode: e.target.value })}
                    className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Quantidade *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    min="0.0001"
                    placeholder="Ex: 50"
                    value={receiptForm.quantity}
                    onChange={(e) => setReceiptForm({ ...receiptForm, quantity: e.target.value })}
                    className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Data de Fabricação *</label>
                  <input
                    type="date"
                    required
                    value={receiptForm.manufactureDate}
                    onChange={(e) => setReceiptForm({ ...receiptForm, manufactureDate: e.target.value })}
                    className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Data de Validade *</label>
                  <input
                    type="date"
                    required
                    value={receiptForm.expirationDate}
                    onChange={(e) => setReceiptForm({ ...receiptForm, expirationDate: e.target.value })}
                    className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Custo Unitário (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Ex: 12.50"
                    value={receiptForm.unitCostCents}
                    onChange={(e) => setReceiptForm({ ...receiptForm, unitCostCents: e.target.value })}
                    className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Fornecedor / Origem</label>
                  <input
                    type="text"
                    placeholder="Ex: Frigorífico Central"
                    value={receiptForm.supplierName}
                    onChange={(e) => setReceiptForm({ ...receiptForm, supplierName: e.target.value })}
                    className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-700"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsReceiptModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-semibold bg-amber-700 text-white rounded-lg hover:bg-amber-800 disabled:opacity-50"
                >
                  {isSubmitting ? 'Salvando...' : 'Confirmar Entrada'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Ajuste Manual de Lote (Auditoria) */}
      {isAdjustModalOpen && selectedBatchForAdjust && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-gray-100 bg-red-50/50">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-600" />
                Ajuste Manual de Lote (Auditoria)
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                Lote: <strong className="text-gray-900">{selectedBatchForAdjust.batchCode}</strong>
              </p>
            </div>

            <form onSubmit={handleAdjustSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Quantidade Atual em Estoque
                </label>
                <input
                  type="text"
                  disabled
                  value={`${selectedBatchForAdjust.currentQuantity} (Reservado: ${selectedBatchForAdjust.reservedQuantity})`}
                  className="w-full text-sm bg-gray-100 border border-gray-200 rounded-lg p-2.5 text-gray-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nova Quantidade Real *</label>
                <input
                  type="number"
                  step="any"
                  required
                  min={selectedBatchForAdjust.reservedQuantity}
                  value={adjustForm.newQuantity}
                  onChange={(e) => setAdjustForm({ ...adjustForm, newQuantity: e.target.value })}
                  className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-700"
                />
                <p className="text-[11px] text-gray-400 mt-1">
                  Não pode ser menor que o saldo já reservado por pedidos ativos ({selectedBatchForAdjust.reservedQuantity}).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Motivo do Ajuste * (Obrigatório)</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Ex: Avaria em embalagem, recontagem de inventário físico, quebra..."
                  value={adjustForm.reason}
                  onChange={(e) => setAdjustForm({ ...adjustForm, reason: e.target.value })}
                  className="w-full text-sm border border-gray-300 rounded-lg p-2.5 focus:ring-2 focus:ring-amber-700"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAdjustModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-sm font-semibold bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50"
                >
                  {isSubmitting ? 'Gravando...' : 'Gravar Ajuste Auditado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}