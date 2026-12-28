/** Mô tả lấy từ đơn dùng dấu " · " và "→", đổi thành câu chữ thường */
export const tidy = (s: string) =>
  s
    .replace(/ · /g, ', ')
    .replace(/(\d) → (\d)/g, '$1 – $2')
    .replace(/ → /g, ' đến ');
