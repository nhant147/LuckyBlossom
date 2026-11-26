# ĐẶC TẢ DỰ ÁN -- LUCKY BLOSSOM

## Săn Hoa Mai May Mắn

**Phiên bản:** 1.2 -- Chốt mô hình máy tính quản trị và màn hình trình chiếu\
**Loại ứng dụng:** Mini-game web độc lập\
**Ngôn ngữ:** Tiếng Việt

## 1. Tổng quan

Lucky Blossom vận hành theo mô hình **một máy tính quản trị kết nối với màn hình LED/TV** (HDMI/DisplayPort, chế độ mở rộng màn hình). Máy tính quản trị chạy giao diện điều khiển; màn hình LED/TV chạy giao diện trình chiếu toàn màn hình. MC chỉ dẫn chương trình, thông báo người trúng và cơ cấu giải thưởng; MC không đăng nhập, không nhấn START/PAUSE và không điều khiển phần mềm.

Lucky Blossom là trò chơi săn hoa mai may mắn dành cho sự kiện công ty,
đặc biệt phù hợp chương trình Tết. Mỗi bông hoa mai 5 cánh đại diện cho
một người tham gia và hiển thị tên người đó. Khi quản trị viên nhấn START trên máy tính quản trị, hoa bắt đầu di chuyển tự do trên màn hình. Một dây bắt
hoa/dải lụa vàng xuất hiện từ phía dưới sân chơi và từ từ di chuyển lên
trên. Dây bắt hoa thực sự quét qua sân chơi; khi chạm/quấn được một bông
hoa hợp lệ, hoa được kéo về hũ bằng hoạt ảnh và người chơi được ghi nhận
là trúng thưởng. Cơ chế bắt phải diễn ra tuần tự, có thể quan sát rõ,
không chọn tên rồi công bố trúng ngay lập tức.

Người đã trúng thưởng bị loại khỏi danh sách có thể trúng tiếp trong
cùng sự kiện. Ứng dụng là dự án độc lập, không phụ thuộc Attendance.

## 2. Mục tiêu và phong cách

-   Giao diện sân khấu sinh động, mang không khí Tết Việt Nam.
-   Màu chủ đạo đỏ, vàng, vàng kim; trang trí hoa mai, lồng đèn, pháo
    hoa và hiệu ứng mùa xuân.
-   Ưu tiên màn hình Full HD 1920 × 1080, đồng thời hỗ trợ co giãn.
-   Tối ưu hiệu năng để trình chiếu ổn định.

## 3. Màn hình chính và nhận diện thương hiệu

### 3.1. Ba logo công ty

Màn hình chính hỗ trợ tối đa **3 logo công ty**. Mặc định đề xuất bố trí
thành một hàng ngang phía trên tiêu đề game.

Với từng logo, quản trị viên có thể: - Tải lên độc lập, thay thế hoặc
bật/tắt. - Dùng định dạng PNG, JPG hoặc SVG. - Điều chỉnh kích thước, vị
trí và khoảng cách riêng. - Căn trái, giữa hoặc phải; không bắt buộc ba
logo cùng kích thước.

Thay đổi logo không được ảnh hưởng danh sách người chơi, trạng thái trò
chơi hoặc kết quả đã lưu.

### 3.2. Nội dung và bố cục

Có thể tùy chỉnh: - Tên công ty/đơn vị tổ chức, tên sự kiện. - Tên game
"Lucky Blossom", tiêu đề "Săn Hoa Mai May Mắn". - Khẩu hiệu hoặc lời
chúc Tết. - Màu nền, màu chữ, màu điểm nhấn, hình nền. - Kích thước, vị
trí và căn chỉnh các thành phần được phép tùy chỉnh.

### 3.3. Sân chơi

-   Hoa mai vàng dễ thương, mỗi bông có 5 cánh và đại diện một người
    tham gia.
-   Hiển thị tên người chơi rõ ràng.
-   Hoa di chuyển tự do trong khu vực sân chơi.
-   Dây bắt hoa/dải lụa vàng bắt đầu từ mép dưới sân chơi và từ từ di
    chuyển lên trên như một đường quét bắt hoa.
-   Khi dây chạm/quấn một bông hoa hợp lệ, phải có hiệu ứng bắt rõ ràng;
    bông hoa được kéo theo dây hoặc hiệu ứng ánh sáng về phía hũ.
-   Dây bắt hoa không được chỉ là hiệu ứng trang trí: việc bắt phải gắn
    với đúng người chơi và kết quả được ghi nhận.
-   Có hũ đựng hoa/trúng thưởng, cho phép điều chỉnh kích thước và vị
    trí.
-   Có thể điều chỉnh kích thước hoa, mật độ và tốc độ di chuyển.
-   Người đã trúng không còn xuất hiện trong nhóm có thể được chọn ở
    lượt sau.

### 3.4. Thông tin hiển thị

Có thể bật/tắt: - Tên giải hiện tại. - Số lượng người cần tìm và số
người đã trúng. - Danh sách người trúng. - Hũ hoa và các hiệu ứng. - Các
thông tin phụ trợ khác.

Các vùng chức năng chính nên ổn định để MC dễ sử dụng; nội dung, kích
thước, màu sắc và vị trí có thể tùy chỉnh qua trang quản trị.

## 4. Trang quản trị cấu hình hiển thị

Tạo trang riêng, ví dụ **Display Settings**, gồm:

  -----------------------------------------------------------------------
  Nhóm                                Cấu hình
  ----------------------------------- -----------------------------------
  Logo                                Tối đa 3 logo; tải lên, bật/tắt,
                                      kích thước, vị trí, khoảng cách

  Thương hiệu                         Tên công ty, sự kiện, tiêu đề game,
                                      lời chúc

  Màu sắc                             Nền, chữ, màu nhấn

  Hình nền                            Chọn hoặc tải ảnh nền

  Hoa mai                             Kích thước, mật độ, tốc độ

  Hũ hoa                              Kích thước, vị trí, bật/tắt

  Thông tin                           Tên giải, bộ đếm, danh sách người
                                      trúng

  Âm thanh                            Bật/tắt nhạc, hiệu ứng, âm lượng

  Bố cục                              Vị trí, kích thước, căn chỉnh thành
                                      phần
  -----------------------------------------------------------------------

Yêu cầu: - Có xem trước trực tiếp trước khi lưu. - Lưu cấu hình trên
Supabase; logo và hình nền lưu ở Supabase Storage. - Có khôi phục cấu
hình mặc định. - Cung cấp mẫu giao diện: Traditional Tet (đỏ-vàng),
Corporate (màu thương hiệu), Spring Festival (mùa xuân nhiều màu). - Tải
lại trang vẫn giữ cấu hình đã lưu. - Thay đổi giao diện không được reset
Game Engine, lượt chơi hoặc kết quả.

## 5. Quản lý sự kiện và người tham gia

Quản trị viên có thể tạo sự kiện, đặt tên, quản lý người tham gia, cấu
hình giải thưởng và theo dõi kết quả.

Hỗ trợ nhập danh sách từ `.xlsx`, `.xls`, `.csv`. Các cột đề xuất: - Mã
nhân viên. - Họ và tên. - Phòng ban.

Quy trình nhập: 1. Chọn tệp và xem trước dữ liệu. 2. Kiểm tra mã nhân
viên/họ tên bị trống. 3. Phát hiện mã nhân viên trùng lặp. 4. Thông báo
lỗi để quản trị viên xử lý. 5. Xác nhận nhập dữ liệu hợp lệ. 6. Cho phép
bỏ chọn người không tham gia trước khi bắt đầu.

Không tự động đưa dòng lỗi hoặc trùng mã vào danh sách hợp lệ.

## 6. Quản lý giải thưởng

-   Một sự kiện có thể có nhiều giải thưởng/lượt chơi.
-   Mỗi giải có tên, thứ tự và số lượng người trúng riêng
    (`winner_count`).
-   Mỗi lượt có trạng thái: chưa bắt đầu, đang diễn ra hoặc hoàn tất.
-   Quản trị viên được cấu hình số lượng người trúng cho từng giải.
-   Chỉ bắt đầu giải tiếp theo khi quản trị viên chủ động nhấn START trên máy tính quản trị.

Ví dụ minh họa:

    Thứ tự Giải thưởng      Số người trúng
  -------- -------------- ----------------
         1 Khuyến Khích                 10
         2 Giải Ba                       5
         3 Giải Nhì                      3
         4 Giải Nhất                     1
         5 Đặc Biệt                      1

## 7. Luồng trò chơi

### 7.1. Bắt đầu và săn hoa

1.  Quản trị viên chọn sự kiện và giải hiện tại.
2.  Hệ thống kiểm tra số người còn đủ điều kiện.
3.  Quản trị viên nhấn START trên giao diện điều khiển.
4.  Tất cả hoa mai đủ điều kiện bắt đầu di chuyển tự do trong sân chơi.
5.  Dây bắt hoa/dải lụa vàng xuất hiện ở mép dưới sân chơi rồi từ từ
    chạy lên trên theo chuyển động liên tục, dễ nhìn thấy.
6.  Khi dây quét chạm/quấn một bông hoa hợp lệ, hệ thống khóa mục tiêu đó
    để tránh bắt trùng; phát hoạt ảnh dây quấn/kéo hoa về hũ.
7.  Sau khi hoạt ảnh bắt hoàn tất và kết quả được xác nhận lưu thành công,
    ghi nhận người trúng; hoa đó biến mất khỏi sân chơi và không được chọn
    lại trong toàn bộ sự kiện.
8.  Nếu chưa đủ số người trúng của giải, tiếp tục quá trình quét/bắt tiếp
    theo. Nếu dây đi hết sân chơi mà chưa đủ số lượng, dây có thể quay về
    vị trí bắt đầu để thực hiện lượt quét tiếp theo.
9.  Khi đủ `winner_count`, dừng dây và chuyển sang trạng thái chờ quản trị viên.

### 7.2. Đủ số lượng người trúng

Khi số người trúng đạt đúng `winner_count`: - Tự động dừng lượt hiện
tại. - Đánh dấu lượt hoàn tất. - Hiển thị kết quả. - Giữ màn hình ở
trạng thái chờ MC. - Không tự động chuyển sang giải tiếp theo.

MC thông báo kết quả cho khán giả. Quản trị viên kiểm tra trạng thái và nhấn START trên máy tính để bắt đầu giải tiếp theo.

### 7.3. Tạm dừng và kết thúc

-   Có nút PAUSE trên giao diện quản trị để quản trị viên tạm dừng bất kỳ lúc nào.
-   Tạm dừng không được làm mất người đã trúng hoặc kết quả đã lưu.
-   Khi tất cả giải hoàn tất, sự kiện chuyển sang COMPLETED và hiển thị
    tổng hợp kết quả.
-   Một người chỉ được trúng tối đa một lần trong cùng sự kiện.
-   Sự kiện mới có danh sách và phạm vi kết quả độc lập.

## 8. Trạng thái trò chơi

  Trạng thái                 Ý nghĩa
  -------------------------- ----------------------------------
  READY                      Sẵn sàng bắt đầu lượt
  ROUND_START                Khởi tạo lượt
  RUNNING                    Hoa đang di chuyển
  HUNTING                    Đang chọn và săn người
  CAPTURING                  Đang thực hiện hiệu ứng bắt
  CAPTURED                   Đã ghi nhận một người trúng
  PAUSED                     Quản trị viên tạm dừng
  ROUND_COMPLETED            Đã đủ số người trúng của lượt
  COMPLETED                  Tất cả lượt của sự kiện hoàn tất
  NO_ELIGIBLE_PARTICIPANTS   Không còn đủ người hợp lệ

Luồng: READY → ROUND_START → RUNNING (hoa di chuyển, dây bắt đầu quét
lên) → HUNTING (dây đang quét và tìm điểm chạm) → CAPTURING (dây quấn/kéo
hoa về hũ) → CAPTURED (xác nhận và lưu kết quả). Nếu chưa đủ số lượng,
tiếp tục quét/bắt; nếu dây đi hết sân chơi thì quay lại điểm xuất phát
cho lần quét tiếp theo. Nếu đủ, chuyển ROUND_COMPLETED và chờ quản trị viên. Quản trị viên nhấn
START trên máy tính quản trị để bắt đầu lượt kế tiếp. Sau lượt cuối, chuyển COMPLETED.

Nếu số người đủ điều kiện còn lại ít hơn số lượng cần tìm, phải thông
báo rõ; không tạo người trúng giả hoặc ghi nhận vượt số lượng.

## 9. Quy tắc chọn người trúng và chống trùng

-   Chỉ chọn người thuộc danh sách hợp lệ của sự kiện.
-   Không chọn người đã trúng trước đó trong cùng sự kiện.
-   Mỗi kết quả phải được ghi nhận duy nhất.
-   Số người trúng của lượt không vượt `winner_count`.
-   Chống ghi nhận đồng thời cùng một người ở tầng database, không chỉ ở
    frontend.
-   Ghi nhận kết quả cần dùng transaction hoặc cơ chế nguyên tử tương
    đương để tránh trùng khi lỗi mạng hoặc thao tác đồng thời.

## 9.1. Ranh giới giữa nghiệp vụ chọn người trúng và hoạt ảnh

- Backend/Supabase quyết định người trúng trước khi bắt đầu hoạt ảnh cho một lần bắt; Game Engine không tự quyết định người trúng dựa trên va chạm ngẫu nhiên của Canvas.
- Backend tạo một `draw_id` duy nhất và khóa/đặt chỗ người tham gia được chọn cho lần bắt đó. Game Engine nhận đúng mục tiêu đã được xác định và chỉ trình diễn dây quấn/kéo đúng bông hoa tương ứng về hũ. Va chạm trên màn hình là hiệu ứng trình bày, không phải căn cứ nghiệp vụ để ghi nhận người trúng.
- Khi hoạt ảnh hoàn tất, frontend yêu cầu backend xác nhận kết quả bằng chính `draw_id`. Backend ghi nhận nguyên tử, kiểm tra người tham gia chưa trúng trong sự kiện và lượt chưa vượt `winner_count`. Chỉ sau khi backend xác nhận lưu thành công mới hiển thị kết quả là người trúng chính thức.
- `draw_id` phải có tính idempotent: gửi lại cùng yêu cầu do timeout/mất mạng không được tạo thêm người trúng hoặc lượt bắt mới. Nếu tải lại trang giữa hoạt ảnh, ứng dụng truy vấn trạng thái `draw_id` hiện tại để tiếp tục hoạt ảnh hoặc hoàn tất/đối soát, không tự chọn mục tiêu khác.
- Nếu lưu thất bại, không công bố người trúng; giữ lượt ở trạng thái lỗi/đang đối soát và cho phép thử lại an toàn với cùng `draw_id`.
- PAUSE đóng băng chuyển động hoa, dây và đồng hồ hoạt ảnh. Nếu đang có yêu cầu ghi nhận kết quả, PAUSE không hủy transaction/commit; ứng dụng chờ xác nhận và sau đó giữ trạng thái tạm dừng. START chỉ được bật khi không có thao tác bắt/ghi nhận chưa được xử lý, trừ trường hợp tiếp tục đúng lượt đang tạm dừng.


## 10. Công nghệ và dữ liệu đề xuất

### 10.1. Công nghệ

-   Frontend: React + TypeScript + Vite.
-   Game Engine: HTML5 Canvas cho chuyển động, hiệu ứng và va chạm.
-   Nhập Excel: SheetJS hoặc thư viện tương đương hỗ trợ `.xlsx`,
    `.xls`, `.csv`.
-   Âm thanh: Web Audio API hoặc tệp âm thanh phù hợp.
-   Database/backend: Supabase (PostgreSQL).
-   Lưu trữ ảnh: Supabase Storage.
-   Hosting: Vercel.

Đây là ứng dụng độc lập, không dùng chung dữ liệu nghiệp vụ với
Attendance nếu chưa có yêu cầu riêng.

### 10.2. Bảng dữ liệu đề xuất

  Bảng                 Mục đích
  -------------------- -------------------------------------------
  `events`             Thông tin sự kiện
  `participants`       Người tham gia theo sự kiện
  `game_sessions`      Phiên/lượt vận hành
  `prize_rounds`       Giải thưởng, thứ tự, số lượng người trúng
  `game_winners`       Kết quả người trúng
  `game_draws`          Lượt bắt/đặt chỗ mục tiêu, trạng thái và idempotency (`draw_id`)
  `display_settings`   Cấu hình giao diện

Trường quan trọng đề xuất: - `prize_rounds`: `event_id`, `round_number`,
`prize_name`, `winner_count`, `status`, `completed_at`. -
`game_winners`: `event_id`, `round_id`, `participant_id`, `won_at`. -
`display_settings`: logo, thương hiệu, màu sắc, bố cục, hình nền, âm
thanh và thông số hiển thị.

Ràng buộc: - Một người chỉ xuất hiện một lần trong danh sách người trúng
của cùng sự kiện. - Một lượt không có số người trúng vượt
`winner_count`. - Mỗi kết quả liên kết đúng sự kiện, lượt và người tham
gia.

Đây là thiết kế đề xuất, phải kiểm tra schema thực tế trước khi tạo hoặc
thay đổi database. Không tự ý xóa/sửa bảng, cột, policy RLS hoặc dữ liệu
hiện có.

## 11. Kiến trúc vận hành, màn hình và phân quyền

### 11.1. Mô hình thiết bị

- **Máy tính quản trị:** thiết bị duy nhất dùng để đăng nhập và thao tác nghiệp vụ. Quản trị viên nhập Excel, cấu hình sự kiện/giải, nhấn START/PAUSE, theo dõi tiến trình và xem kết quả.
- **Màn hình LED/TV:** kết nối với máy tính bằng HDMI/DisplayPort ở chế độ Extend. Mở route `/display` trong cửa sổ trình duyệt riêng và đưa cửa sổ này lên màn hình LED/TV ở chế độ toàn màn hình. Chỉ hiển thị game, hiệu ứng, giải hiện tại và kết quả; không có nút điều khiển quản trị.
- **MC:** không cần tài khoản, không cần thiết bị riêng và không thao tác phần mềm. MC chỉ quan sát màn hình/kết quả và thông báo người trúng cùng cơ cấu giải thưởng.

### 11.2. Tách giao diện

- `/admin`: giao diện quản trị và điều khiển, yêu cầu đăng nhập/quyền Admin.
- `/display`: giao diện trình chiếu chỉ đọc, tối ưu Full HD 1920 × 1080, co giãn theo độ phân giải màn hình. Không hiển thị chức năng quản trị hoặc thông tin bí mật.
- Hai giao diện chạy trên cùng máy tính, có thể mở bằng hai cửa sổ/tab trình duyệt khác nhau. Ưu tiên đồng bộ trạng thái tức thời qua `BroadcastChannel` khi cùng trình duyệt/cùng origin; Supabase là nguồn dữ liệu chính thức để tải lại và khôi phục trạng thái. Không cần xây dựng luồng điều khiển từ thiết bị MC hoặc hệ thống nhiều thiết bị ở phiên bản này.

### 11.3. Quyền và bảo mật

- **Admin:** quản lý sự kiện, người tham gia, giải thưởng, cấu hình, điều khiển và kết quả.
- **Display:** chỉ đọc dữ liệu cần thiết để trình chiếu; không được gọi thao tác thay đổi kết quả.
- MC không phải là một vai trò tài khoản trong ứng dụng.
- Không để lộ khóa `service_role` ở frontend. Bật và cấu hình RLS; kiểm tra quyền tại Supabase, không chỉ ẩn nút trên giao diện.
- Mọi thao tác chọn/ghi nhận người trúng phải được kiểm tra ở backend/database.
- Kiểm tra định dạng và quyền truy cập đối với tệp tải lên.


## 12. Ổn định và trải nghiệm

-   Nút START, PAUSE và trạng thái lượt dễ nhận biết.
-   Có loading, trạng thái rỗng và thông báo lỗi rõ ràng.
-   Khi mất kết nối, không tự ghi nhận kết quả chưa được xác nhận.
-   Đồng bộ giao diện Admin và Display; xác minh kết quả từ database.
-   Nếu tải lại `/display`, giao diện phải lấy lại trạng thái hiện hành từ Supabase và tiếp tục trình chiếu an toàn.
-   Nếu mất kết nối giữa lúc bắt hoa, không tự chọn người mới; phải khôi phục/đối soát đúng lượt bắt đang xử lý.
-   Tải cấu hình và danh sách người chơi trước khi bắt đầu.
-   Hỗ trợ toàn màn hình.
-   Tối ưu hiệu ứng để tránh giật/đơ.
-   Không để chỉnh sửa cấu hình hiển thị làm reset trò chơi.

## 13. Tiêu chí nghiệm thu

### Giao diện

-   [ ] Có chủ đề Tết và tiêu đề Lucky Blossom.
-   [ ] Hỗ trợ tối đa 3 logo độc lập.
-   [ ] Từng logo bật/tắt, thay ảnh, đổi kích thước và vị trí riêng.
-   [ ] Tùy chỉnh tên công ty, sự kiện, tiêu đề và lời chúc.
-   [ ] Tùy chỉnh nền, màu sắc, hoa, hũ và vùng thông tin.
-   [ ] Có xem trước, lưu và khôi phục mặc định.
-   [ ] Tải lại trang vẫn giữ cấu hình.

### Dữ liệu và giải thưởng

-   [ ] Nhập được `.xlsx`, `.xls`, `.csv`.
-   [ ] Xem trước và kiểm tra dòng trùng/thiếu.
-   [ ] Bỏ chọn người không tham gia.
-   [ ] Mỗi giải có số lượng người trúng riêng.
-   [ ] Quản lý được thứ tự giải.

### Trò chơi

-   [ ] START khởi chạy hoa di chuyển tự do.
-   [ ] Dây bắt hoa xuất hiện từ phía dưới và từ từ quét lên trên sân chơi.
-   [ ] Dây bắt hoa bắt đúng bông hoa khi chạm/quấn, không chỉ hiển thị hiệu ứng trang trí.
-   [ ] Hoa được kéo về hũ bằng hoạt ảnh trước khi hoàn tất ghi nhận.
-   [ ] Nếu chưa đủ người trúng, dây tiếp tục quét hoặc quay lại điểm xuất phát để quét tiếp.
-   [ ] Khi đủ số lượng, dây dừng và game chờ MC.
-   [ ] Có hiệu ứng đưa hoa vào hũ.
-   [ ] Người đã trúng không được chọn lại trong sự kiện.
-   [ ] Đủ số lượng thì tự dừng và chờ MC.
-   [ ] Không tự chuyển giải.
-   [ ] Quản trị viên có thể PAUSE từ máy tính quản trị.
-   [ ] Giao diện Display chỉ trình chiếu, không có nút quản trị.
-   [ ] Admin và Display đồng bộ trên cùng máy tính; tải lại Display có thể khôi phục trạng thái.
-   [ ] MC không cần đăng nhập hoặc điều khiển phần mềm.
-   [ ] Người trúng được backend xác định trước hoạt ảnh; kết quả chỉ công bố sau khi lưu thành công.
-   [ ] Có `draw_id` idempotent để phục hồi an toàn khi timeout/mất kết nối.
-   [ ] Không ghi nhận trùng người trúng.
-   [ ] Xử lý trường hợp không đủ người hợp lệ.

### Dữ liệu và bảo mật

-   [ ] Kết quả lưu trên Supabase.
-   [ ] Tải lại trang không mất kết quả đã lưu.
-   [ ] Có ràng buộc chống trùng ở database.
-   [ ] RLS và phân quyền được kiểm tra.
-   [ ] Không lộ khóa bí mật ở frontend.

## 14. Nguyên tắc làm việc cho AI Coding Agent

1.  Đọc và kiểm tra source code hiện tại trước khi sửa.
2.  Kiểm tra schema Supabase, quan hệ bảng, RLS và Storage trước khi
    thay đổi database.
3.  Không tự ý xóa, đổi tên hoặc viết lại chức năng đang hoạt động.
4.  Trước thay đổi lớn, nêu kế hoạch và danh sách file/database dự kiến
    thay đổi.
5.  Chia công việc thành giai đoạn nhỏ; sau mỗi giai đoạn chạy
    TypeScript, lint (nếu có) và build.
6.  Không giả lập lưu dữ liệu khi yêu cầu là lưu thật trên Supabase.
7.  Không dùng dữ liệu mẫu ở production.
8.  Xử lý loading, lỗi, trạng thái rỗng và lỗi kết nối.
9.  Xác nhận kết quả đã lưu an toàn trước khi chuyển lượt sang hoàn tất.
10. Tách Game Engine, sự kiện, người tham gia, giải thưởng và cấu hình
    hiển thị thành các phần có trách nhiệm rõ ràng.
11. Chỉnh giao diện không được làm thay đổi logic chọn người trúng hoặc
    kết quả.

## 15. Thứ tự triển khai đề xuất

**Giai đoạn 1 -- Khung ứng dụng:** khởi tạo app độc lập, Supabase, xác
thực, giao diện `/admin` và giao diện trình chiếu `/display`.

**Giai đoạn 2 -- Dữ liệu sự kiện:** CRUD sự kiện, nhập người tham gia,
kiểm tra dữ liệu, quản lý giải thưởng.

**Giai đoạn 3 -- Game Engine:** hoa mai, tên người chơi, chuyển động,
chọn người, hiệu ứng bắt hoa và hũ hoa.

**Giai đoạn 4 -- Điều khiển:** START/PAUSE trên máy tính quản trị, đồng bộ
Admin/Display, tự dừng khi đủ số lượng, chờ quản trị viên bắt đầu giải
tiếp theo, chống trúng trùng và phục hồi `draw_id`.

**Giai đoạn 5 -- Nhận diện thương hiệu:** tối đa 3 logo, tùy chỉnh nội
dung/màu/nền/bố cục, xem trước và lưu cấu hình.

**Giai đoạn 6 -- Hoàn thiện:** âm thanh, toàn màn hình, kiểm thử dữ
liệu, bảo mật, hiệu năng, build và triển khai Vercel.

## 16. Các quyết định đã chốt

1.  Tên game: **Lucky Blossom -- Săn Hoa Mai May Mắn**.
2.  Chủ đề Tết Việt Nam, hoa mai vàng, đỏ và vàng kim.
3.  Mỗi người tham gia được thể hiện bằng hoa mai 5 cánh có tên.
4.  Sau khi quản trị viên nhấn START trên máy tính quản trị, hoa di chuyển tự do; dây bắt hoa/dải lụa vàng
    từ từ chạy từ dưới lên để quét, chạm/quấn và kéo hoa trúng về hũ.
    Không công bố trúng ngay lập tức; phải thể hiện đầy đủ hoạt ảnh bắt.
5.  Người đã trúng không xuất hiện lại trong các lượt sau của cùng sự
    kiện.
6.  Mỗi giải thưởng có số lượng người trúng riêng.
7.  Đủ số lượng của giải hiện tại thì tự dừng.
8.  Không tự động chuyển giải; quản trị viên nhấn START trên máy tính để bắt đầu giải tiếp theo.
9.  Có nút PAUSE thủ công do quản trị viên điều khiển.
10. Kết quả được lưu trên Supabase.
11. Ứng dụng độc lập, không phụ thuộc Attendance.
12. Màn hình chính hỗ trợ tối đa **3 logo công ty**.
13. Từng logo có thể bật/tắt, thay thế, điều chỉnh kích thước và vị trí
    riêng.
14. Các thành phần trên màn hình có thể điều chỉnh nội dung, kích thước,
    màu sắc và vị trí qua trang quản trị.
15. Ưu tiên Full HD 1920 × 1080 và hỗ trợ co giãn.
16. Một máy tính quản trị kết nối màn hình LED/TV bằng HDMI/DisplayPort; Admin và Display là hai giao diện riêng trên cùng máy.
17. Quản trị viên là người duy nhất nhấn START/PAUSE và vận hành game. MC chỉ thông báo kết quả và cơ cấu giải thưởng, không đăng nhập/điều khiển.
18. Backend xác định và đặt chỗ người trúng trước hoạt ảnh; Game Engine chỉ trình diễn đúng mục tiêu; chỉ công bố sau khi lưu thành công.
19. Đồng bộ Admin/Display trên cùng máy; ưu tiên BroadcastChannel, Supabase là nguồn dữ liệu chính thức.

**Lịch sử cập nhật v1.1:** Làm rõ cơ chế bắt hoa bằng dây/dải lụa vàng di chuyển từ dưới lên; dây quét sân chơi, chạm/quấn hoa, kéo hoa về hũ, tiếp tục quét nếu chưa đủ số lượng và dừng khi đủ giải.

**Lịch sử cập nhật v1.2:** Chốt mô hình một máy tính quản trị + màn hình LED/TV ở chế độ mở rộng; tách `/admin` và `/display`; MC chỉ dẫn chương trình, không thao tác phần mềm. Bổ sung ranh giới backend/Game Engine, `draw_id` idempotent, khôi phục khi mất kết nối và quy tắc PAUSE an toàn.

**Lưu ý cuối:** Đây là tài liệu yêu cầu đã chốt để làm căn cứ thiết kế
và giao việc cho AI Coding Agent. Tên bảng, schema chi tiết, policy RLS,
phân quyền và phương án kỹ thuật là đề xuất; phải kiểm tra hệ thống thực
tế trước khi áp dụng.
