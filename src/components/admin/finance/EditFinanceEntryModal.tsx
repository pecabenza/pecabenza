"use client";

import { useState, useEffect } from "react";
import { Pencil, X, Loader2, Save } from "lucide-react";

export interface EditableFinanceEntry {
    id: string;
    description: string;
    amount_cents: number;
    entry_type?: "income" | "expense" | string;
    category?: string | null;
    occurred_on?: string | null;
    notes?: string | null;
}

interface EditFinanceEntryModalProps {
    entry: EditableFinanceEntry;
    onSaved: () => void;
}

function centsToInput(cents: number) {
    return (cents / 100).toFixed(2);
}

function inputToCents(value: string) {
    const normalized = value.replace(",", ".");
    const parsed = Number.parseFloat(normalized);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.round(parsed * 100);
}

export function EditFinanceEntryModal({
    entry,
    onSaved,
}: EditFinanceEntryModalProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [description, setDescription] = useState(entry.description ?? "");
    const [amount, setAmount] = useState(centsToInput(entry.amount_cents ?? 0));
    const [category, setCategory] = useState(entry.category ?? "");
    const [occurredOn, setOccurredOn] = useState(
        entry.occurred_on ? entry.occurred_on.slice(0, 10) : ""
    );
    const [notes, setNotes] = useState(entry.notes ?? "");

    useEffect(() => {
        if (!isOpen) return;
        setDescription(entry.description ?? "");
        setAmount(centsToInput(entry.amount_cents ?? 0));
        setCategory(entry.category ?? "");
        setOccurredOn(entry.occurred_on ? entry.occurred_on.slice(0, 10) : "");
        setNotes(entry.notes ?? "");
        setError(null);
    }, [isOpen, entry]);

    async function handleSave(e: React.FormEvent) {
        e.preventDefault();
        if (isSubmitting) return;

        const amountCents = inputToCents(amount);
        if (!description.trim()) {
            setError("Informe a descrição do lançamento.");
            return;
        }
        if (amountCents <= 0) {
            setError("Informe um valor maior que zero.");
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            const response = await fetch(`/api/admin/finance/${entry.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    description: description.trim(),
                    amount_cents: amountCents,
                    category: category.trim() || undefined,
                    occurred_on: occurredOn || undefined,
                    notes: notes.trim() || undefined,
                }),
            });

            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                throw new Error(
                    data?.error || "Não foi possível atualizar o lançamento."
                );
            }

            setIsOpen(false);
            onSaved();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Erro inesperado ao salvar."
            );
        } finally {
            setIsSubmitting(false);
        }
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setIsOpen(true)}
                title="Editar lançamento"
                className="p-1.5 rounded text-stone-400 hover:text-stone-900 hover:bg-stone-100 transition-colors"
            >
                <Pencil className="w-3.5 h-3.5" />
            </button>

            {isOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
                    role="dialog"
                    aria-modal="true"
                >
                    <form
                        onSubmit={handleSave}
                        className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-xl text-left"
                    >
                        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                            <div>
                                <h2 className="text-base font-semibold text-stone-900">
                                    Editar lançamento
                                </h2>
                                <p className="text-xs text-stone-500">
                                    Ajuste descrição, valor, data, categoria ou observações.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                disabled={isSubmitting}
                                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="mt-4 space-y-3">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-stone-700">
                                    Descrição
                                </label>
                                <input
                                    type="text"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-stone-700">
                                        Valor (R$)
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="decimal"
                                        value={amount}
                                        onChange={(e) => setAmount(e.target.value)}
                                        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-mono text-stone-900"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-stone-700">
                                        Data
                                    </label>
                                    <input
                                        type="date"
                                        value={occurredOn}
                                        onChange={(e) => setOccurredOn(e.target.value)}
                                        className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-stone-700">
                                    Categoria
                                </label>
                                <input
                                    type="text"
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value)}
                                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-stone-700">
                                    Observações
                                </label>
                                <textarea
                                    rows={2}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900"
                                />
                            </div>

                            {error && (
                                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                                    {error}
                                </div>
                            )}
                        </div>

                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                disabled={isSubmitting}
                                className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        Salvando...
                                    </>
                                ) : (
                                    <>
                                        <Save className="h-3.5 w-3.5" />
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