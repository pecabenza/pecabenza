"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Pencil, X, Loader2, Save, Trash2, Minus, Plus } from "lucide-react";

interface OrderItemEditable {
    id: string;
    snapshot_product_name: string;
    snapshot_variant_name?: string | null;
    quantity: number;
    unit_price_cents: number;
    subtotal_cents: number;
}

interface EditOrderModalProps {
    order: {
        id: string;
        order_number?: string | number | null;
        customer_name?: string | null;
        customer_phone?: string | null;
        delivery_address?: string | null;
        notes?: string | null;
        subtotal_cents?: number | null;
        delivery_fee_cents?: number | null;
        discount_cents?: number | null;
        payment_status?: string | null;
        status?: string | null;
        items?: OrderItemEditable[];
    };
    onSaved?: () => void;
}

function centsToInput(cents?: number | null) {
    return ((cents ?? 0) / 100).toFixed(2);
}

function inputToCents(value: string) {
    const normalized = value.replace(",", ".");
    const parsed = Number.parseFloat(normalized);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.round(parsed * 100);
}

function formatBRL(cents: number) {
    return (cents / 100).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

export function EditOrderModal({ order, onSaved }: EditOrderModalProps) {
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [customerName, setCustomerName] = useState(order.customer_name ?? "");
    const [customerPhone, setCustomerPhone] = useState(order.customer_phone ?? "");
    const [deliveryFee, setDeliveryFee] = useState(centsToInput(order.delivery_fee_cents));
    const [discount, setDiscount] = useState(centsToInput(order.discount_cents));
    const [notes, setNotes] = useState(order.notes ?? "");
    const [items, setItems] = useState<
        Array<{
            id: string;
            name: string;
            variant: string;
            quantity: number;
            unitPriceInput: string;
        }>
    >([]);

    // Recarrega os dados atuais sempre que abrir o modal
    useEffect(() => {
        if (!isOpen) return;
        setCustomerName(order.customer_name ?? "");
        setCustomerPhone(order.customer_phone ?? "");
        setDeliveryFee(centsToInput(order.delivery_fee_cents));
        setDiscount(centsToInput(order.discount_cents));
        setNotes(order.notes ?? "");
        setItems(
            (order.items ?? []).map((it) => ({
                id: it.id,
                name: it.snapshot_product_name,
                variant: it.snapshot_variant_name ?? "",
                quantity: it.quantity,
                unitPriceInput: centsToInput(it.unit_price_cents),
            }))
        );
        setError(null);
    }, [isOpen, order]);

    const isLocked = order.payment_status === "paid" || order.status === "cancelled";

    const subtotalCents = items.reduce(
        (acc, it) => acc + it.quantity * inputToCents(it.unitPriceInput),
        0
    );
    const deliveryFeeCents = inputToCents(deliveryFee);
    const discountCents = inputToCents(discount);
    const totalCents = Math.max(0, subtotalCents + deliveryFeeCents - discountCents);

    function updateItemQuantity(id: string, delta: number) {
        setItems((prev) =>
            prev.map((it) =>
                it.id === id ? { ...it, quantity: Math.max(1, it.quantity + delta) } : it
            )
        );
    }

    function updateItemPrice(id: string, value: string) {
        setItems((prev) =>
            prev.map((it) => (it.id === id ? { ...it, unitPriceInput: value } : it))
        );
    }

    function removeItem(id: string) {
        if (items.length <= 1) {
            setError("O pedido precisa ter pelo menos 1 item.");
            return;
        }
        setItems((prev) => prev.filter((it) => it.id !== id));
        setError(null);
    }

    async function handleSave(e: React.FormEvent) {
        e.preventDefault();
        if (isSubmitting || isLocked) return;

        setIsSubmitting(true);
        setError(null);

        try {
            const response = await fetch(`/api/admin/orders/${order.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    customer_name: customerName.trim(),
                    customer_phone: customerPhone.trim(),
                    delivery_fee_cents: deliveryFeeCents,
                    discount_cents: discountCents,
                    notes: notes.trim(),
                    items: items.map((it) => ({
                        id: it.id,
                        quantity: it.quantity,
                        unit_price_cents: inputToCents(it.unitPriceInput),
                    })),
                }),
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data?.error || "Não foi possível atualizar o pedido.");
            }

            setIsOpen(false);
            onSaved?.();
            router.refresh();
        } catch (err) {
            setError(err instanceof Error ? err.message : "Erro ao salvar alterações.");
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setIsOpen(true)}
                disabled={isLocked}
                title={
                    isLocked
                        ? "Pedidos pagos ou cancelados não podem ser editados"
                        : "Editar itens, valores e dados do pedido"
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-bold text-zinc-700 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
                <Pencil className="h-3.5 w-3.5" />
                <span>Editar pedido</span>
            </button>

            {isOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
                    role="dialog"
                    aria-modal="true"
                >
                    <form
                        onSubmit={handleSave}
                        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-zinc-200 bg-white p-6 shadow-xl"
                    >
                        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                            <div>
                                <h2 className="text-base font-semibold text-zinc-900">
                                    Editar pedido {order.order_number ?? order.id.slice(0, 8)}
                                </h2>
                                <p className="text-xs text-zinc-500">
                                    Altere itens, quantidades, preços, taxa de entrega ou desconto.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                disabled={isSubmitting}
                                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="mt-4 space-y-4">
                            {/* Cliente */}
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-700">
                                        Nome do cliente
                                    </label>
                                    <input
                                        type="text"
                                        value={customerName}
                                        onChange={(e) => setCustomerName(e.target.value)}
                                        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-700">
                                        Telefone
                                    </label>
                                    <input
                                        type="text"
                                        value={customerPhone}
                                        onChange={(e) => setCustomerPhone(e.target.value)}
                                        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                                    />
                                </div>
                            </div>

                            {/* Itens do pedido */}
                            <div>
                                <label className="mb-2 block text-xs font-semibold text-zinc-800">
                                    Itens do pedido
                                </label>
                                <div className="space-y-2">
                                    {items.map((it) => {
                                        const lineTotal = it.quantity * inputToCents(it.unitPriceInput);
                                        return (
                                            <div
                                                key={it.id}
                                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-2.5"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate text-xs font-semibold text-zinc-900">
                                                        {it.name}
                                                    </p>
                                                    {it.variant && (
                                                        <p className="truncate text-[11px] text-zinc-500">
                                                            {it.variant}
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    {/* Quantidade */}
                                                    <div className="inline-flex items-center rounded-lg border border-zinc-300 bg-white">
                                                        <button
                                                            type="button"
                                                            onClick={() => updateItemQuantity(it.id, -1)}
                                                            className="p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-l-lg"
                                                        >
                                                            <Minus className="h-3 w-3" />
                                                        </button>
                                                        <span className="w-7 text-center text-xs font-semibold text-zinc-900">
                                                            {it.quantity}
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => updateItemQuantity(it.id, 1)}
                                                            className="p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-r-lg"
                                                        >
                                                            <Plus className="h-3 w-3" />
                                                        </button>
                                                    </div>

                                                    {/* Preço unitário */}
                                                    <div className="w-24">
                                                        <input
                                                            type="text"
                                                            inputMode="decimal"
                                                            value={it.unitPriceInput}
                                                            onChange={(e) => updateItemPrice(it.id, e.target.value)}
                                                            title="Preço unitário (R$)"
                                                            className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-right text-xs font-mono text-zinc-900"
                                                        />
                                                    </div>

                                                    {/* Subtotal do item */}
                                                    <span className="w-20 text-right text-xs font-semibold font-mono text-zinc-900">
                                                        {formatBRL(lineTotal)}
                                                    </span>

                                                    {/* Remover */}
                                                    <button
                                                        type="button"
                                                        onClick={() => removeItem(it.id)}
                                                        title="Remover item"
                                                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Taxa de entrega e desconto */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-700">
                                        Taxa de entrega (R$)
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={deliveryFee}
                                        onChange={(e) => setDeliveryFee(e.target.value)}
                                        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-zinc-700">
                                        Desconto (R$)
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={discount}
                                        onChange={(e) => setDiscount(e.target.value)}
                                        className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 font-mono"
                                    />
                                </div>
                            </div>

                            {/* Observações */}
                            <div>
                                <label className="mb-1 block text-xs font-medium text-zinc-700">
                                    Observações (cliente / cozinha)
                                </label>
                                <textarea
                                    rows={2}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900"
                                />
                            </div>

                            {/* Resumo */}
                            <div className="rounded-lg bg-zinc-50 p-3 text-sm">
                                <div className="flex justify-between text-zinc-600">
                                    <span>Subtotal dos itens</span>
                                    <span className="font-mono">{formatBRL(subtotalCents)}</span>
                                </div>
                                <div className="flex justify-between text-zinc-600">
                                    <span>Taxa de entrega</span>
                                    <span className="font-mono">{formatBRL(deliveryFeeCents)}</span>
                                </div>
                                <div className="flex justify-between text-emerald-700">
                                    <span>Desconto</span>
                                    <span className="font-mono">- {formatBRL(discountCents)}</span>
                                </div>
                                <div className="mt-2 flex justify-between border-t border-zinc-200 pt-2 font-semibold text-zinc-900">
                                    <span>Total atualizado</span>
                                    <span className="font-mono">{formatBRL(totalCents)}</span>
                                </div>
                            </div>

                            {error && (
                                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                                    {error}
                                </div>
                            )}
                        </div>

                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                disabled={isSubmitting}
                                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Salvando...
                                    </>
                                ) : (
                                    <>
                                        <Save className="h-4 w-4" />
                                        Salvar alterações
                                    </>
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </>
    );
}