import type { BookingView } from '@/services/bookingResultService';
import { formatDate } from '@/utils/date';
import { formatVND } from '@/utils/format';

/** Một câu cho khách biết đơn đang ở đâu và cần làm gì tiếp. */
export function nextStep(v: BookingView): { title: string; text: string } {
  const b = v.booking;
  const later = v.canPay ? 'Bạn có thể trả trước hoặc thanh toán khi sử dụng dịch vụ.' : 'Bạn thanh toán trực tiếp khi sử dụng dịch vụ.';
  if (v.payment === 'expired') return { title: 'Đơn đã hết thời gian giữ chỗ', text: 'Đơn đã tự huỷ vì chưa được thanh toán đúng hạn.' };
  if (v.supplier === 'rejected') return { title: 'Nhà cung cấp không nhận đơn', text: b.rejectReason ?? 'Nếu bạn đã thanh toán, tiền sẽ được hoàn đầy đủ.' };
  if (v.supplier === 'cancelled') {
    if (b.paymentStatus === 'Refunded') return { title: 'Đơn đã huỷ', text: 'Tiền đã được hoàn về tài khoản của bạn.' };
    if (b.paymentStatus === 'RefundPending') return { title: 'Đơn đã huỷ', text: 'Yêu cầu hoàn tiền đang được xử lý.' };
    return { title: 'Đơn đã huỷ', text: b.cancelReason ? `Lý do: ${b.cancelReason}` : 'Đơn không còn hiệu lực.' };
  }
  if (v.supplier === 'no_show') return { title: 'Không đến', text: 'Đơn được ghi nhận là khách không đến sử dụng dịch vụ.' };
  if (v.supplier === 'completed') return { title: 'Chuyến đi đã hoàn thành', text: b.reviewed ? 'Cảm ơn bạn đã gửi đánh giá.' : b.userId ? 'Bạn có thể viết đánh giá cho chuyến đi này.' : 'Cảm ơn bạn đã đặt dịch vụ.' };
  if (v.payment === 'verifying') return { title: 'Đang đối soát chuyển khoản', text: 'Chỗ của bạn được giữ trong thời gian này.' };
  if (v.payment === 'pending') return { title: 'Giao dịch đang chờ xử lý', text: 'Ngân hàng chưa trả kết quả. Không thanh toán lại để tránh trừ tiền hai lần.' };
  if (v.payment === 'failed') return { title: 'Thanh toán chưa thành công', text: 'Bạn chưa bị trừ tiền. Hãy thử lại trong thời gian giữ chỗ.' };
  if (v.payment === 'deposit') return { title: `Còn ${formatVND(v.due)} cần thanh toán`, text: `Thanh toán trước ngày ${formatDate(b.startDate)}.` };
  if (v.payment === 'unpaid') return { title: 'Hoàn tất thanh toán để giữ chỗ', text: 'Đơn đã được tạo và đang giữ chỗ cho bạn.' };
  if (b.status === 'CheckedIn') return { title: 'Bạn đang sử dụng dịch vụ', text: `Ngày trả phòng: ${formatDate(b.endDate)}.` };
  if (v.supplier === 'awaiting') return { title: 'Chờ nhà cung cấp xác nhận', text: v.payment === 'paid' ? 'Chúng tôi đã nhận thanh toán và sẽ báo ngay khi có kết quả.' : `Nhà cung cấp trả lời trong giờ làm việc. ${later}` };
  if (v.payment === 'pay_later') return { title: 'Đơn đã được xác nhận', text: later };
  if (v.voucherReady) return { title: 'Voucher đã sẵn sàng', text: 'Mang theo voucher và giấy tờ tùy thân khi sử dụng dịch vụ.' };
  return { title: 'Đơn đã được xác nhận', text: 'Voucher được phát hành khi đơn được xác nhận và thanh toán.' };
}
