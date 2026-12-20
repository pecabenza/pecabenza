'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
    Users,
    Search,
    RefreshCw,
    ChevronDown,
    ChevronUp,
    ShoppingBag,
    ExternalLink,
    Repeat,
    DollarSign,
    Phone,
    Mail,
    AlertCircle,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { formatBrl } from '@/modules/cart/cart.utils';
import {
    ORDER_STATUS_LABELS,
    PAYMENT_STATUS_LABELS,
    type CanonicalOrderStatus,
    type CanonicalPaymentStatus,
} from '@/modules/orders/order-status.machine';

interface CustomerOrderSummary {
    id: string;
    order_number: string;
    total_cents: number;
    status: CanonicalOrderStatus;
    payment_status: CanonicalPaymentStatus;
    created_at: string;
}

interface CustomerHistoryItem {
    phone: string;
    customer_name: string;
    customer_email: string | null;
    orders_count: number;
    total_spent_cents: number;
    first_order_at: string;
    last_order_at: string;
    orders: CustomerOrderSummary[];
}

type FilterMode = 'all' | 'recurring' | 'first_time';

export default function AdminCustomersPage() {
    const [customers, setCustomers] = useState<CustomerHistoryItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterMode, setFilterMode] = useState<FilterMode>('all');
    const [expandedKey, setExpandedKey] = useState<string | null>(null);

    const fetchCustomers = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const res = await fetch('/api/admin/customers/history', { cache: 'no-store' });
            const data = await res.json().catch(() => null);
            if (!res.ok) {
                throw new Error(data?.error || 'Erro ao carregar histórico de clientes.');
            }
            setCustomers(Array.isArray(data?.customers) ? data.customers : []);
        } catch (err: any) {
            setError(err?.message || 'Falha de comunicação ao carregar clientes.');
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void fetchCustomers();
    }, [fetchCustomers]);

    const filteredCustomers = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();
        const digits = searchTerm.replace(/\D/g, '');

        return customers.filter((c) => {
            if (filterMode === 'recurring' && c.orders_count < 2) return false;
            if (filterMode === 'first_time' && c.orders_count !== 1) return false;

            if (!term) return true;
            const nameMatch = c.customer_name.toLowerCase().includes(term);
            const emailMatch = (c.customer_email || '').toLowerCase().includes(term);
            const phoneMatch =
                c.phone.toLowerCase().includes(term) ||
                (digits.length > 0 && c.phone.replace(/\D/g, '').includes(digits));

            return nameMatch || emailMatch || phoneMatch;
        });
    }, [customers, searchTerm, filterMode]);

    const summary = useMemo(() => {
        const totalCustomers = customers.length;
        const recurringCustomers = customers.filter((c) => c.orders_count >= 2).length;
        const totalOrders = customers.reduce((acc, c) => acc + c.orders_count, 0);
        const totalRevenueCents = customers.reduce((acc, c) => acc + c.total_spent_cents, 0);
        const averageTicketCents = totalOrders > 0 ? Math.round(totalRevenueCents / totalOrders) : 0;

        return {
            totalCustomers,
            recurringCustomers,
            totalRevenueCents,
            averageTicketCents,
        };
    }, [customers]);

    const toggleExpand = (key: string) => {
        setExpandedKey((prev) => (prev === key ? null : key));
    };

    return (
        <div className="space-y-6">
            {/* Cabeçalho */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
                        <Users className="w-6 h-6 text-slate-800" />
                        <span>Clientes & Histórico de Compras</span>
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">
                        Acompanhe quantas vezes cada cliente comprou, o valor acumulado e os pedidos realizados.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void fetchCustomers()}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all shadow-sm self-start sm:self-auto disabled:opacity-50"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                    <span>Atualizar</span>
                </button>
            </div>

            {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                    <span>{error}</span>
                </div>
            )}

            {/* Cards de Resumo */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <Card className="p-4 bg-white border border-slate-200 shadow-sm">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        Total de clientes
                    </span>
                    <strong className="text-xl font-bold text-slate-900 mt-1 block">
                        {summary.totalCustomers}
                    </strong>
                </Card>

                <Card className="p-4 bg-white border border-slate-200 shadow-sm">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <Repeat className="w-3.5 h-3.5 text-emerald-600" />
                        Recorrentes (2+ compras)
                    </span>
                    <strong className="text-xl font-bold text-emerald-700 mt-1 block">
                        {summary.recurringCustomers}
                    </strong>
                </Card>

                <Card className="p-4 bg-white border border-slate-200 shadow-sm">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <DollarSign className="w-3.5 h-3.5 text-amber-600" />
                        Receita acumulada
                    </span>
                    <strong className="text-xl font-bold font-mono text-slate-900 mt-1 block">
                        {formatBrl(summary.totalRevenueCents)}
                    </strong>
                </Card>

                <Card className="p-4 bg-white border border-slate-200 shadow-sm">
                    <span className="text-[11px] text-slate-500 flex items-center gap-1.5">
                        <ShoppingBag className="w-3.5 h-3.5 text-blue-600" />
                        Ticket médio
                    </span>
                    <strong className="text-xl font-bold font-mono text-slate-900 mt-1 block">
                        {formatBrl(summary.averageTicketCents)}
                    </strong>
                </Card>
            </div>

            {/* Busca e Filtros */}
            <Card className="p-4 bg-white border border-slate-200 shadow-sm">
                <div className="flex flex-col md:flex-row gap-3">
                    <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                        <input
                            type="text"
                            placeholder="Buscar por nome, telefone ou e-mail..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
                        />
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto">
                        {[
                            { id: 'all', label: 'Todos' },
                            { id: 'recurring', label: 'Recorrentes (2+)' },
                            { id: 'first_time', label: '1ª Compra' },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setFilterMode(tab.id as FilterMode)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${filterMode === tab.id
                                        ? 'bg-slate-900 text-white shadow-sm'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>
            </Card>

            {/* Lista de Clientes com Histórico Expansível */}
            <Card className="bg-white border border-slate-200 shadow-sm overflow-hidden">
                {isLoading ? (
                    <div className="py-16 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-2">
                        <RefreshCw className="w-6 h-6 animate-spin text-slate-400" />
                        <span>Carregando clientes...</span>
                    </div>
                ) : filteredCustomers.length === 0 ? (
                    <div className="py-16 text-center text-xs text-slate-500 space-y-2">
                        <Users className="w-8 h-8 text-slate-300 mx-auto" />
                        <p className="font-semibold text-slate-700">Nenhum cliente encontrado</p>
                        <p className="text-slate-400">
                            Não há registros correspondentes à busca ou ao filtro selecionado.
                        </p>
                    </div>
                ) : (
                    <div className="divide-y divide-slate-100">
                        {filteredCustomers.map((customer) => {
                            const rowKey = `${customer.phone || 'sem-tel'}-${customer.customer_name}`;
                            const isExpanded = expandedKey === rowKey;
                            const avgCents =
                                customer.orders_count > 0
                                    ? Math.round(customer.total_spent_cents / customer.orders_count)
                                    : 0;

                            return (
                                <div key={rowKey} className="transition-colors">
                                    {/* Linha Principal */}
                                    <button
                                        type="button"
                                        onClick={() => toggleExpand(rowKey)}
                                        className="w-full px-5 py-4 text-left hover:bg-slate-50/80 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-3"
                                    >
                                        <div className="space-y-1 min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="font-bold text-sm text-slate-900 truncate">
                                                    {customer.customer_name}
                                                </span>
                                                <Badge
                                                    variant={customer.orders_count >= 2 ? 'primary' : 'secondary'}
                                                    className={`text-[10px] ${customer.orders_count >= 2
                                                            ? 'bg-emerald-500/10 text-emerald-800 border-emerald-500/20'
                                                            : ''
                                                        }`}
                                                >
                                                    {customer.orders_count === 1
                                                        ? '1ª compra'
                                                        : `${customer.orders_count} compras`}
                                                </Badge>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                                                <span className="inline-flex items-center gap-1 font-mono">
                                                    <Phone className="w-3 h-3 text-slate-400" />
                                                    {customer.phone || 'Sem telefone'}
                                                </span>
                                                {customer.customer_email && (
                                                    <span className="inline-flex items-center gap-1 truncate">
                                                        <Mail className="w-3 h-3 text-slate-400" />
                                                        {customer.customer_email}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between md:justify-end gap-5 text-xs shrink-0">
                                            <div className="text-left md:text-right">
                                                <span className="text-[10px] text-slate-400 block">Total gasto</span>
                                                <strong className="font-mono text-slate-900">
                                                    {formatBrl(customer.total_spent_cents)}
                                                </strong>
                                            </div>

                                            <div className="text-left md:text-right hidden sm:block">
                                                <span className="text-[10px] text-slate-400 block">Ticket médio</span>
                                                <span className="font-mono text-slate-700 font-semibold">
                                                    {formatBrl(avgCents)}
                                                </span>
                                            </div>

                                            <div className="text-left md:text-right hidden sm:block">
                                                <span className="text-[10px] text-slate-400 block">Última compra</span>
                                                <span className="text-slate-700">
                                                    {new Date(customer.last_order_at).toLocaleDateString('pt-BR')}
                                                </span>
                                            </div>

                                            <div className="p-1 rounded-lg bg-slate-100 text-slate-600">
                                                {isExpanded ? (
                                                    <ChevronUp className="w-4 h-4" />
                                                ) : (
                                                    <ChevronDown className="w-4 h-4" />
                                                )}
                                            </div>
                                        </div>
                                    </button>

                                    {/* Histórico Expansível de Pedidos */}
                                    {isExpanded && (
                                        <div className="px-5 pb-4 pt-1 bg-slate-50/70 border-t border-slate-100">
                                            <div className="flex items-center justify-between mb-2 text-[11px] text-slate-500">
                                                <span className="font-semibold text-slate-700">
                                                    Histórico de pedidos ({customer.orders.length})
                                                </span>
                                                <span>
                                                    Cliente desde{' '}
                                                    {new Date(customer.first_order_at).toLocaleDateString('pt-BR')}
                                                </span>
                                            </div>

                                            <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                                                <table className="w-full text-left text-xs">
                                                    <thead className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase text-slate-500">
                                                        <tr>
                                                            <th className="py-2 px-3">Pedido</th>
                                                            <th className="py-2 px-3">Data</th>
                                                            <th className="py-2 px-3">Status</th>
                                                            <th className="py-2 px-3">Pagamento</th>
                                                            <th className="py-2 px-3 text-right">Valor</th>
                                                            <th className="py-2 px-3 text-right">Abrir</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100">
                                                        {customer.orders.map((ord) => (
                                                            <tr key={ord.id} className="hover:bg-slate-50/70">
                                                                <td className="py-2 px-3 font-bold text-slate-900">
                                                                    {ord.order_number}
                                                                </td>
                                                                <td className="py-2 px-3 text-slate-600 whitespace-nowrap">
                                                                    {new Date(ord.created_at).toLocaleString('pt-BR', {
                                                                        day: '2-digit',
                                                                        month: '2-digit',
                                                                        year: '2-digit',
                                                                        hour: '2-digit',
                                                                        minute: '2-digit',
                                                                    })}
                                                                </td>
                                                                <td className="py-2 px-3">
                                                                    <span className="text-slate-700 font-medium">
                                                                        {ORDER_STATUS_LABELS[ord.status] || ord.status}
                                                                    </span>
                                                                </td>
                                                                <td className="py-2 px-3">
                                                                    <span
                                                                        className={`text-[11px] font-semibold ${ord.payment_status === 'paid'
                                                                                ? 'text-emerald-700'
                                                                                : 'text-amber-700'
                                                                            }`}
                                                                    >
                                                                        {PAYMENT_STATUS_LABELS[ord.payment_status] ||
                                                                            ord.payment_status}
                                                                    </span>
                                                                </td>
                                                                <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                                                                    {formatBrl(ord.total_cents)}
                                                                </td>
                                                                <td className="py-2 px-3 text-right whitespace-nowrap">
                                                                    <Link
                                                                        href={`/admin/pedidos/${ord.id}`}
                                                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-900 text-white text-[11px] font-semibold hover:bg-slate-800"
                                                                    >
                                                                        <ExternalLink className="w-3 h-3" />
                                                                        <span>Ver</span>
                                                                    </Link>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </Card>
        </div>
    );
}