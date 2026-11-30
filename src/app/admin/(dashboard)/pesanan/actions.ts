"use server";

import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';
import { deductOrderStock } from '@/lib/stock/refill-stock';
import {
  getMidtransTransactionStatus,
  isMidtransFailedStatus,
  isMidtransPaidStatus,
} from '@/lib/midtrans';
import { fulfillPaidOrder } from '@/lib/order-fulfillment';

const supabaseAdmin = createAdminClient();

export async function updateResiStatus(formData: FormData) {
  const orderId = formData.get('orderId') as string;
  const waybillNumber = formData.get('waybillNumber') as string;

  if (!orderId) throw new Error('Order ID hilang');

  const newStatus = waybillNumber && waybillNumber.trim().length > 0 ? 'shipped' : 'processing';

  const { error } = await supabaseAdmin
    .from('orders')
    .update({ 
      waybill_number: waybillNumber,
      status: newStatus
    })
    .eq('id', orderId);

  if (error) {
    throw new Error('Gagal update resi: ' + error.message);
  }

  revalidatePath('/admin/pesanan');
  revalidatePath(`/admin/pesanan/${orderId}`);
  revalidatePath('/pesanan'); // update the customer side too
}

export async function markAsPaid(payload: string | FormData) {
  const orderId = typeof payload === 'string' ? payload : payload.get('orderId') as string;
  if (!orderId) throw new Error('Order ID hilang');

  const { error } = await supabaseAdmin
    .from('orders')
    .update({
      status: 'processing',
      payment_status: 'paid',
      paid_at: new Date().toISOString(),
      payment_verified_at: new Date().toISOString()
    })
    .eq('id', orderId);

  if (error) {
    throw new Error('Gagal update status: ' + error.message);
  }

  // Pastikan seluruh stok terpotong jika belum pernah dipotong
  try {
    await deductOrderStock(Number(orderId));
  } catch (stockErr) {
    console.error('Error deductOrderStock in markAsPaid:', stockErr);
  }

  revalidatePath('/admin/pesanan');
  revalidatePath(`/admin/pesanan/${orderId}`);
  revalidatePath('/pesanan');
}

export async function rejectPayment(payload: string | FormData) {
  const orderId = typeof payload === 'string' ? payload : payload.get('orderId') as string;
  if (!orderId) throw new Error('Order ID hilang');

  const { error } = await supabaseAdmin
    .from('orders')
    .update({
      payment_status: 'rejected',
      status: 'cancelled'
    })
    .eq('id', orderId);

  if (error) {
    throw new Error('Gagal update status: ' + error.message);
  }

  revalidatePath('/admin/pesanan');
  revalidatePath(`/admin/pesanan/${orderId}`);
  revalidatePath('/pesanan');
}

export async function markAsReadyForPickup(payload: string | FormData | number) {
  const orderId = typeof payload === 'object' && 'get' in payload ? payload.get('orderId') as string : payload.toString();
  if (!orderId) throw new Error('Order ID hilang');

  const { error } = await supabaseAdmin
    .from('orders')
    .update({
      status: 'ready_for_pickup',
      updated_at: new Date().toISOString()
    })
    .eq('id', parseInt(orderId, 10));

  if (error) {
    throw new Error('Gagal update status siap diambil: ' + error.message);
  }

  revalidatePath('/admin/pesanan');
  revalidatePath(`/admin/pesanan/${orderId}`);
  revalidatePath('/pesanan');
  revalidatePath('/riwayat-pesanan');
}

export async function confirmCashPaymentAndComplete(payload: string | FormData | number) {
  const orderId = typeof payload === 'object' && 'get' in payload ? payload.get('orderId') as string : payload.toString();
  if (!orderId) throw new Error('Order ID hilang');

  const nowIso = new Date().toISOString();
  const { error } = await supabaseAdmin
    .from('orders')
    .update({
      status: 'completed',
      payment_status: 'paid',
      paid_at: nowIso,
      payment_verified_at: nowIso,
      updated_at: nowIso
    })
    .eq('id', parseInt(orderId, 10));

  if (error) {
    throw new Error('Gagal konfirmasi pembayaran tunai: ' + error.message);
  }

  try {
    await deductOrderStock(parseInt(orderId, 10));
  } catch (stockErr) {
    console.error('Error deductOrderStock in confirmCashPaymentAndComplete:', stockErr);
  }

  revalidatePath('/admin/pesanan');
  revalidatePath(`/admin/pesanan/${orderId}`);
  revalidatePath('/pesanan');
  revalidatePath('/riwayat-pesanan');
}

export async function markPickupCompleted(payload: string | FormData | number) {
  const orderId = typeof payload === 'object' && 'get' in payload ? payload.get('orderId') as string : payload.toString();
  if (!orderId) throw new Error('Order ID hilang');

  const nowIso = new Date().toISOString();
  const { error } = await supabaseAdmin
    .from('orders')
    .update({
      status: 'completed',
      updated_at: nowIso
    })
    .eq('id', parseInt(orderId, 10));

  if (error) {
    throw new Error('Gagal menyelesaikan pesanan: ' + error.message);
  }

  revalidatePath('/admin/pesanan');
  revalidatePath(`/admin/pesanan/${orderId}`);
  revalidatePath('/pesanan');
  revalidatePath('/riwayat-pesanan');
}

export async function retryWebhook(orderCode: string) {
  try {
    const { data: order, error: orderErr } = await supabaseAdmin
      .from('orders')
      .select('id, order_code, notes, status, payment_status')
      .eq('order_code', orderCode)
      .single();

    if (orderErr || !order) {
      return { error: 'Pesanan tidak ditemukan.' };
    }

    const attemptMatches = String(order.notes || '').match(
      /MidtransAttemptID:\s*([A-Z0-9-]+)/gi
    );
    const lastAttemptTag = attemptMatches?.[attemptMatches.length - 1];
    const attemptId = lastAttemptTag
      ? lastAttemptTag.replace(/MidtransAttemptID:\s*/i, '').trim()
      : order.order_code;

    let statusRes = await getMidtransTransactionStatus(attemptId);
    if (!statusRes && attemptId !== order.order_code) {
      statusRes = await getMidtransTransactionStatus(order.order_code);
    }

    if (!statusRes) {
      return {
        error:
          'Transaksi belum ditemukan di Midtrans atau pelanggan belum memilih metode bayar.',
      };
    }

    if (isMidtransPaidStatus(statusRes.transaction_status, statusRes.fraud_status)) {
      await fulfillPaidOrder(order.order_code, {
        paymentMethodLabel: statusRes.payment_type
          ? `Midtrans (${statusRes.payment_type.toUpperCase()})`
          : undefined,
      });
      revalidatePath('/admin/pesanan');
      revalidatePath(`/admin/pesanan/${order.id}`);
      return {
        success: true,
        message: 'Pembayaran Lunas terkonfirmasi dari Midtrans & sinkronisasi selesai.',
      };
    }

    if (isMidtransFailedStatus(statusRes.transaction_status)) {
      await supabaseAdmin
        .from('orders')
        .update({ payment_status: 'rejected' })
        .eq('id', order.id)
        .or('payment_status.is.null,payment_status.neq.paid');
      revalidatePath('/admin/pesanan');
      revalidatePath(`/admin/pesanan/${order.id}`);
      return {
        error: `Status di Midtrans: ${statusRes.transaction_status}. Pembayaran belum berhasil.`,
      };
    }

    return {
      error: `Status di Midtrans masih '${statusRes.transaction_status}'. Menunggu pembayaran pelanggan.`,
    };
  } catch (error: any) {
    return { error: 'Terjadi kesalahan sistem: ' + error.message };
  }
}
