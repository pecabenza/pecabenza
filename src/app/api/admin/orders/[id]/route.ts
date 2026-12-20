import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuthSession } from '@/lib/tenancy/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { sanitizePlainText } from '@/lib/security/sanitize';
import { logger } from '@/lib/observability/logger';
import { getAdminOrder } from '@/modules/orders/orders.service';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminAuthSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 401 });
    }

    const { id: orderId } = await params;
    if (!orderId) {
      return NextResponse.json({ error: 'ID do pedido é obrigatório.' }, { status: 400 });
    }

    const order = await getAdminOrder(session.tenant.id, orderId);

    return NextResponse.json(order, { status: 200 });
  } catch (error: any) {
    if (error.message?.includes('não localizado')) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json({ error: error.message || 'Erro ao carregar pedido.' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminAuthSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 401 });
    }

    const { id: orderId } = await params;
    if (!orderId) {
      return NextResponse.json({ error: 'ID do pedido é obrigatório.' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const adminClient = createAdminClient();

    // 1. Busca o pedido garantindo isolamento por tenant_id
    const { data: existing, error: findErr } = await adminClient
      .from('orders')
      .select('id, order_number, status, payment_status, subtotal_cents, delivery_fee_cents, discount_cents')
      .eq('tenant_id', session.tenant.id)
      .eq('id', orderId)
      .maybeSingle();

    if (findErr || !existing) {
      return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 });
    }

    if (existing.payment_status === 'paid') {
      return NextResponse.json(
        { error: 'Pedidos pagos não podem ser editados. Exclua o pagamento e o pedido.' },
        { status: 409 }
      );
    }

    if (existing.status === 'cancelled') {
      return NextResponse.json(
        { error: 'Pedidos cancelados não podem ser editados.' },
        { status: 409 }
      );
    }

    const updates: Record<string, any> = {};

    if (typeof body.customer_name === 'string') {
      updates.customer_name = sanitizePlainText(body.customer_name).trim();
    }
    if (typeof body.customer_phone === 'string') {
      updates.customer_phone = sanitizePlainText(body.customer_phone).trim();
    }
    if (typeof body.notes === 'string') {
      updates.notes = sanitizePlainText(body.notes).trim();
    }
    if (typeof body.delivery_fee_cents === 'number' && Number.isFinite(body.delivery_fee_cents)) {
      updates.delivery_fee_cents = Math.max(0, Math.round(body.delivery_fee_cents));
    }
    if (typeof body.discount_cents === 'number' && Number.isFinite(body.discount_cents)) {
      updates.discount_cents = Math.max(0, Math.round(body.discount_cents));
    }

    // 2. Atualiza itens do pedido (se enviados) e recalcula o subtotal real
    let nextSubtotal = existing.subtotal_cents ?? 0;

    if (Array.isArray(body.items)) {
      const sanitizedItems = body.items
        .map((it: any) => ({
          id: typeof it.id === 'string' ? it.id : null,
          quantity: Math.max(1, Math.round(Number(it.quantity) || 1)),
          unit_price_cents: Math.max(0, Math.round(Number(it.unit_price_cents) || 0)),
        }))
        .filter((it: any) => it.id);

      if (sanitizedItems.length === 0) {
        return NextResponse.json(
          { error: 'O pedido precisa ter pelo menos 1 item.' },
          { status: 400 }
        );
      }

      // Remove itens que foram excluídos no modal
      const keepIds = sanitizedItems.map((it: any) => it.id);
      const { error: delItemsErr } = await adminClient
        .from('order_items')
        .delete()
        .eq('order_id', orderId)
        .not('id', 'in', `(${keepIds.join(',')})`);

      if (delItemsErr) {
        return NextResponse.json(
          { error: `Erro ao remover itens: ${delItemsErr.message}` },
          { status: 400 }
        );
      }

      // Atualiza quantidade, valor unitário e subtotal de cada item mantido
      nextSubtotal = 0;
      for (const item of sanitizedItems) {
        const itemSubtotal = item.quantity * item.unit_price_cents;
        nextSubtotal += itemSubtotal;

        const { error: updItemErr } = await adminClient
          .from('order_items')
          .update({
            quantity: item.quantity,
            unit_price_cents: item.unit_price_cents,
            subtotal_cents: itemSubtotal,
          })
          .eq('id', item.id)
          .eq('order_id', orderId);

        if (updItemErr) {
          return NextResponse.json(
            { error: `Erro ao atualizar item: ${updItemErr.message}` },
            { status: 400 }
          );
        }
      }

      updates.subtotal_cents = nextSubtotal;
    }

    // 3. Recalcula total_cents
    const nextDeliveryFee = updates.delivery_fee_cents ?? existing.delivery_fee_cents ?? 0;
    const nextDiscount = updates.discount_cents ?? existing.discount_cents ?? 0;
    updates.total_cents = Math.max(0, nextSubtotal + nextDeliveryFee - nextDiscount);

    const { data: updated, error: updateErr } = await adminClient
      .from('orders')
      .update(updates)
      .eq('tenant_id', session.tenant.id)
      .eq('id', orderId)
      .select()
      .single();

    if (updateErr) {
      return NextResponse.json(
        { error: `Erro ao atualizar pedido: ${updateErr.message}` },
        { status: 400 }
      );
    }

    logger.info('Pedido e itens editados pelo administrador', {
      tenantId: session.tenant.id,
      orderId,
      orderNumber: existing.order_number,
      actorId: session.user.id,
    });

    return NextResponse.json({ success: true, order: updated }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Erro inesperado ao editar pedido.' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminAuthSession(request);
    if (!session) {
      return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 401 });
    }
    if (session.role !== 'tenant_admin') {
      return NextResponse.json(
        { error: 'Apenas administradores podem excluir pedidos.' },
        { status: 403 }
      );
    }

    const { id: orderId } = await params;
    if (!orderId) {
      return NextResponse.json({ error: 'ID do pedido é obrigatório.' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const cleanReason = sanitizePlainText(typeof body?.reason === 'string' ? body.reason : '').trim();
    if (cleanReason.length < 3) {
      return NextResponse.json(
        { error: 'Informe o motivo da exclusão (mínimo 3 caracteres).' },
        { status: 400 }
      );
    }

    const adminClient = createAdminClient();

    const { data: existing, error: findErr } = await adminClient
      .from('orders')
      .select('id, order_number, payment_status')
      .eq('tenant_id', session.tenant.id)
      .eq('id', orderId)
      .maybeSingle();

    if (findErr || !existing) {
      return NextResponse.json({ error: 'Pedido não encontrado.' }, { status: 404 });
    }

    const isPaid =
      body?.deletePaymentAndFinance === true ||
      existing.payment_status === 'paid';

    const rpcName = isPaid
      ? 'admin_delete_paid_order_atomic'
      : 'admin_delete_order_atomic';

    const { data: rpcResult, error: delErr } = await adminClient.rpc(rpcName, {
      p_tenant_id: session.tenant.id,
      p_order_id: orderId,
      p_actor_user_id: session.user.id,
      p_reason: cleanReason,
    });

    if (delErr) {
      return NextResponse.json(
        { error: `Não foi possível excluir o pedido: ${delErr.message}` },
        { status: 400 }
      );
    }

    if (rpcResult && rpcResult.success === false) {
      return NextResponse.json(
        { error: rpcResult.error || 'Não foi possível excluir o pedido.' },
        { status: 404 }
      );
    }

    logger.info('Pedido excluído pelo administrador', {
      tenantId: session.tenant.id,
      orderId,
      orderNumber: existing.order_number,
      actorId: session.user.id,
      isPaid,
      rpcName,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Erro inesperado ao excluir pedido.' },
      { status: 500 }
    );
  }
}