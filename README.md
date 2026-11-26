# Lucky Blossom Web

Nền tảng ban đầu cho Lucky Blossom, xây bằng React, TypeScript, Vite và Supabase Auth.

## Chạy local

1. Cài Node.js phiên bản LTS hiện hành.
2. Chạy `npm install`.
3. Sao chép `.env.example` thành `.env.local` và điền Supabase project URL cùng anon/publishable key.
4. Chạy `npm run dev`.

Mở `/admin` để đăng nhập bằng tài khoản Supabase Auth, `/admin/game` để điều khiển START/PAUSE và `/display` để xem màn hình trình chiếu chỉ đọc. Nếu chưa có cấu hình Supabase, ứng dụng sẽ thông báo thay vì giả lập đăng nhập hoặc dữ liệu.

Giao diện Admin yêu cầu Supabase Auth user có `app_metadata.role = "admin"` hoặc `app_metadata.roles` chứa `"admin"`. `app_metadata` phải do hệ thống tin cậy gán; không dùng `user_metadata` để cấp quyền. Đây chỉ là chốt giao diện, các thao tác dữ liệu sau này vẫn phải được bảo vệ bằng RLS/RPC ở Supabase.

## Migration

Các migration nằm trong `supabase/migrations` và cần được áp dụng theo thứ tự tên file trong SQL Editor của đúng Supabase project. Migration sự kiện tạo `events`; các migration người tham gia tạo `participants`; migration giải thưởng tạo `prize_rounds` cùng RPC đổi thứ tự; các migration game tạo `game_draws`, `game_winners`, `game_sessions` và các RPC điều khiển/phục hồi lượt. Các thao tác ghi kết quả chỉ được thực hiện qua RPC có kiểm tra vai trò Admin và ràng buộc ở database.

Trang Người tham gia hỗ trợ `.xlsx`, `.xls`, `.csv`, xem trước và chọn người đủ điều kiện trước khi nhập. Trang Giải thưởng quản lý tên, thứ tự và số người trúng cho từng giải.

## Ghi chú bảo mật

Các giá trị `VITE_*` được đưa vào frontend và không phải bí mật. Chỉ dùng Supabase publishable/anon key cùng RLS; tuyệt đối không đặt `service_role` key tại đây. Thay đổi schema phải được áp dụng bằng migration; không đưa khóa đặc quyền vào frontend.
