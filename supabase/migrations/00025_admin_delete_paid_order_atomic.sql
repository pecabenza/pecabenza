-- ==============================================================================
-- Migration 00025 (BENZA-FIX-001.5): Exclusão atômica de pedido pago
-- Remove lançamentos financeiros (finance_entries) e pagamentos (payments)
-- vinculados ao pedido, libera o CASCADE controlado das tabelas de eventos
-- imutáveis, exclui o pedido e registra o motivo em audit_logs.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.admin_delete_paid_order_atomic(
  p_tenant_id uuid,
  p_order_id uuid,
  p_actor_user_id uuid DEFAULT NULL,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order record;
  v_reason text := NULLIF(btrim(COALESCE(p_reason, '')), '');
  v_finance_removed_count integer := 0;
  v_finance_removed_cents integer := 0;
  v_payments_removed_count integer := 0;
BEGIN
  SELECT id, order_number, customer_name, total_cents, payment_method, payment_status, status
  INTO v_order
  FROM public.orders
  WHERE id = p_order_id
    AND tenant_id = p_tenant_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Pedido não encontrado.');
  END IF;

  IF v_reason IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Informe o motivo da exclusão do pedido.');
  END IF;

  -- Contabiliza lançamentos financeiros (crédito) que serão removidos
  SELECT COUNT(*)::integer, COALESCE(SUM(amount_cents), 0)::integer
  INTO v_finance_removed_count, v_finance_removed_cents
  FROM public.finance_entries
  WHERE tenant_id = p_tenant_id
    AND order_id = p_order_id;

  -- Libera o CASCADE controlado nas tabelas imutáveis (status, operação e entrega)
  PERFORM set_config('app.allow_order_purge', 'true', true);

  -- 1. Remove lançamentos financeiros vinculados ao pedido
  DELETE FROM public.finance_entries
  WHERE tenant_id = p_tenant_id
    AND order_id = p_order_id;

  -- 2. Remove pagamentos (crédito) vinculados ao pedido
  DELETE FROM public.payments
  WHERE tenant_id = p_tenant_id
    AND order_id = p_order_id;
  GET DIAGNOSTICS v_payments_removed_count = ROW_COUNT;

  -- 3. Remove o pedido
  DELETE FROM public.orders
  WHERE id = p_order_id
    AND tenant_id = p_tenant_id;

  -- 4. Registra auditoria completa
  INSERT INTO public.audit_logs (
    tenant_id,
    actor_id,
    action,
    resource_type,
    resource_id,
    payload_before,
    payload_after
  ) VALUES (
    p_tenant_id,
    p_actor_user_id,
    'PAID_ORDER_DELETED',
    'order',
    p_order_id::text,
    jsonb_build_object(
      'order_number', v_order.order_number,
      'customer_name', v_order.customer_name,
      'total_cents', v_order.total_cents,
      'payment_method', v_order.payment_method,
      'payment_status', v_order.payment_status,
      'status', v_order.status
    ),
    jsonb_build_object(
      'reason', v_reason,
      'finance_entries_removed', v_finance_removed_count,
      'finance_removed_cents', v_finance_removed_cents,
      'payments_removed', v_payments_removed_count
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'orderNumber', v_order.order_number,
    'financeEntriesRemoved', v_finance_removed_count,
    'paymentsRemoved', v_payments_removed_count
  );
END;
$$;