import { NextRequest, NextResponse } from 'next/server';
import { getAdminAuthSession } from '@/lib/tenancy/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

function normalizePhone(phone?: string | null) {
    return (phone ?? '').replace(/\D/g, '');
}

export async function GET(request: NextRequest) {
    try {
        const session = await getAdminAuthSession(request);
        if (!session) {
            return NextResponse.json({ error: 'Acesso não autorizado.' }, { status: 401 });
        }

        const phoneParam = request.nextUrl.searchParams.get('phone');
        const supabase = createAdminClient();

        const { data: orders, error } = await supabase
            .from('orders')
            .select('id, order_number, customer_name, customer_phone, customer_email, total_cents, status, payment_status, created_at')
            .eq('tenant_id', session.tenant.id)
            .neq('status', 'cancelled')
            .order('created_at', { ascending: false });

        if (error) {
            return NextResponse.json({ error: error.message }, { status: 400 });
        }

        // Agrupa por telefone normalizado
        const map = new Map<string, {
            phone: string;
            customer_name: string;
            customer_email: string | null;
            orders_count: number;
            total_spent_cents: number;
            first_order_at: string;
            last_order_at: string;
            orders: typeof orders;
        }>();

        for (const o of orders || []) {
            const key = normalizePhone(o.customer_phone) || `sem-tel:${o.customer_name.toLowerCase().trim()}`;
            const existing = map.get(key);

            if (!existing) {
                map.set(key, {
                    phone: o.customer_phone || '',
                    customer_name: o.customer_name,
                    customer_email: o.customer_email ?? null,
                    orders_count: 1,
                    total_spent_cents: o.total_cents ?? 0,
                    first_order_at: o.created_at,
                    last_order_at: o.created_at,
                    orders: [o],
                });
            } else {
                existing.orders_count += 1;
                existing.total_spent_cents += o.total_cents ?? 0;
                if (o.created_at < existing.first_order_at) existing.first_order_at = o.created_at;
                if (o.created_at > existing.last_order_at) existing.last_order_at = o.created_at;
                existing.orders.push(o);
            }
        }

        if (phoneParam) {
            const targetKey = normalizePhone(phoneParam);
            const found = map.get(targetKey) || null;
            return NextResponse.json({ customer: found }, { status: 200 });
        }

        const customers = Array.from(map.values()).sort(
            (a, b) => b.orders_count - a.orders_count || b.total_spent_cents - a.total_spent_cents
        );

        return NextResponse.json({ customers }, { status: 200 });
    } catch (err: any) {
        return NextResponse.json(
            { error: err?.message || 'Erro ao carregar histórico de clientes.' },
            { status: 500 }
        );
    }
}