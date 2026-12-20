"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Trash2, X, Loader2 } from "lucide-react";

interface DeletePaidOrderModalProps {
    orderId: string;
    orderNumber: string | number;
    isPaid: boolean;
    onSuccessRedirect?: string;
}

export function DeletePaidOrderModal({
    orderId,
    orderNumber,
    isPaid,
    onSuccessRedirect = "/admin/pedidos",
}: DeletePaidOrderModalProps) {
    const router = useRouter();
    const [isOpen, setIsOpen] = useState(false);
    const [reason, setReason] = useState("");
    const [confirmText, setConfirmText] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const expectedCode = String(orderNumber).replace(/^#/, "");
    const isConfirmed =
        confirmText.trim().replace(/^#/, "") === expectedCode &&
        reason.trim().length >= 5;

    async function handleDelete() {
        if (!isConfirmed || isSubmitting) return;

        setIsSubmitting(true);
        setError(null);

        try {
            const response = await fetch(`/api/admin/orders/${orderId}`, {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    reason: reason.trim(),
                    deletePaymentAndFinance: isPaid,
                }),
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(
                    data?.error || data?.message || "Não foi possível excluir o pedido."
                );
            }

            setIsOpen(false);
            router.push(onSuccessRedirect);
            router.refresh();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Erro inesperado ao excluir pedido."
            );
        } finally {
            setIsSubmitting(false);
        }
    }

    function handleClose() {
        if (isSubmitting) return;
        setIsOpen(false);
        setError(null);
        setConfirmText("");
        setReason("");
    }

    return (
        <>
            <button
                type="button"
                onClick={() => setIsOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-500/30"
            >
                <Trash2 className="h-4 w-4" />
                {isPaid ? "Excluir pagamento e pedido" : "Excluir pedido"}
            </button>

            {isOpen && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="delete-order-title"
                >
                    <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
                        {/* Cabeçalho */}
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                                    <AlertTriangle className="h-5 w-5" />
                                </div>
                                <div>
                                    <h2
                                        id="delete-order-title"
                                        className="text-base font-semibold text-zinc-900"
                                    >
                                        Excluir pedido #{expectedCode}
                                    </h2>
                                    <p className="text-xs text-zinc-500">
                                        Ação irreversível registrada em auditoria
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={handleClose}
                                disabled={isSubmitting}
                                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 disabled:opacity-50"
                                aria-label="Fechar modal"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Aviso de impacto */}
                        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                            {isPaid ? (
                                <p>
                                    Este pedido possui <strong>pagamento confirmado</strong>. Ao
                                    confirmar, o sistema irá{" "}
                                    <strong>
                                        excluir o pagamento (crédito/lançamento financeiro)
                                    </strong>{" "}
                                    e remover o pedido de forma atômica.
                                </p>
                            ) : (
                                <p>
                                    O pedido <strong>#{expectedCode}</strong> será removido
                                    definitivamente do painel administrativo.
                                </p>
                            )}
                        </div>

                        {/* Formulário */}
                        <div className="mt-4 space-y-4">
                            <div>
                                <label
                                    htmlFor="delete-reason"
                                    className="mb-1.5 block text-sm font-medium text-zinc-700"
                                >
                                    Motivo da exclusão *
                                </label>
                                <textarea
                                    id="delete-reason"
                                    rows={2}
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    disabled={isSubmitting}
                                    placeholder="Ex.: Pedido duplicado / erro de lançamento pago..."
                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20 disabled:bg-zinc-50"
                                />
                                <p className="mt-1 text-xs text-zinc-500">
                                    Mínimo de 5 caracteres.
                                </p>
                            </div>

                            <div>
                                <label
                                    htmlFor="confirm-order-number"
                                    className="mb-1.5 block text-sm font-medium text-zinc-700"
                                >
                                    Digite <strong className="text-zinc-900">{expectedCode}</strong>{" "}
                                    para confirmar *
                                </label>
                                <input
                                    id="confirm-order-number"
                                    type="text"
                                    value={confirmText}
                                    onChange={(e) => setConfirmText(e.target.value)}
                                    disabled={isSubmitting}
                                    placeholder={expectedCode}
                                    autoComplete="off"
                                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20 disabled:bg-zinc-50"
                                />
                            </div>

                            {error && (
                                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                                    {error}
                                </div>
                            )}
                        </div>

                        {/* Ações */}
                        <div className="mt-6 flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={handleClose}
                                disabled={isSubmitting}
                                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
                            >
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={!isConfirmed || isSubmitting}
                                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Excluindo...
                                    </>
                                ) : (
                                    <>
                                        <Trash2 className="h-4 w-4" />
                                        Confirmar exclusão
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}