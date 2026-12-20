-- BENZA-FIX-001.5: Exclui pagamento (crédito) vinculado e o pedido de forma atômica
-- Valida tenant (organization_id) antes de qualquer deleção
CREATE OR REPLACE FUNCTION public.admin_delete_paid_order_atomic(
  p_order_id uuid,
  p_organization_id uuid,
  p_reason text DEFAULT 'Exclusão administrativa de pedido pago'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_deleted_payments int := 0;
  v_deleted_finance  int := 0;
BEGIN
  -- 1. Remove lançamentos financeiros (crédito) vinculados ao pedido no mesmo tenant
  DELETE FROM public.finance_entries
  WHERE order_id = p_order_id
    AND organization_id = p_organization_id;
  GET DIAGNOSTICS v_deleted_finance = ROW_COUNT;

  -- 2. Remove registros de pagamento do pedido
  DELETE FROM public.payments
  WHERE order_id = p_order_id
    AND organization_id = p_organization_id;
  GET DIAGNOSTICS v_deleted_payments = ROW_COUNT;

  -- 3. Remove o pedido (dispara CASCADE ou reusa lógica da 00024)
  DELETE FROM public.orders
  WHERE id = p_order_id
    AND organization_id = p_organization_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido % não encontrado para o tenant %', p_order_id, p_organization_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'order_id', p_order_id,
    'deleted_payments', v_deleted_payments,
    'deleted_finance_entries', v_deleted_finance,
    'reason', p_reason
  );
END;
$$;
