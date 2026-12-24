# MSystem

MSystem là không gian cá nhân tiếng Việt gồm **Tổng quan**, **Tin tức RSS**, **Lịch trình** và **Tài chính thủ công**. Giao diện dùng React, TypeScript và Vite; dữ liệu tiếp tục được lưu trên thiết bị cho đến khi người dùng đăng nhập và xác nhận đồng bộ lần đầu.

## Chạy ứng dụng

```sh
npm install
npm run dev
```

Mở địa chỉ localhost mà Vite in ra trong terminal. Không cần cấu hình Firebase để dùng lịch và sổ thu chi cục bộ.

## Firebase và RSS

1. Sao chép `.env.example` thành `.env.local`, rồi điền cấu hình Firebase Web App. Các giá trị `VITE_FIREBASE_*` là cấu hình ứng dụng phía trình duyệt, không đặt OAuth client secret vào tệp này.
2. Bật Google, Apple và Microsoft trong Firebase Authentication. Apple yêu cầu cấu hình Apple Developer; Microsoft yêu cầu OAuth client trong Firebase Console.
3. Tạo Firebase project/Firestore khi bạn sẵn sàng; quy tắc dữ liệu theo từng UID nằm trong `firestore.rules`.
4. Khi đăng nhập lần đầu, MSystem **không tự gửi dữ liệu lên cloud**. Chọn “Xác nhận gộp và bật đồng bộ” để gộp dữ liệu cục bộ với Firestore; bản cập nhật mới hơn thắng khi trùng ID, thao tác xóa được giữ bằng tombstone.
5. Triển khai HTTP Cloud Function RSS trong `functions/`, sau đó đặt URL của hàm vào `VITE_NEWS_API_URL`. Hàm chỉ truy vấn RSS cố định từ VnExpress, Tuổi Trẻ và VTV; nội dung bài viết được mở tại nguồn.

Phần Firebase/RSS hiện là mã nguồn cloud-ready; chưa có project ID, cấu hình nhà cung cấp, domain, hoặc triển khai cloud. Không có tài nguyên nào được provision hay deploy.

Cài dependency riêng cho Cloud Function trước khi kiểm tra hoặc triển khai:

```sh
npm --prefix functions install
```

## Kiểm tra

```sh
npm test
npm run build
npm run functions:build
```

Nhắc trong ứng dụng được kiểm tra khi trang đang chạy. Thông báo hệ thống chỉ được yêu cầu sau khi bạn chọn bật; trình duyệt có thể hạn chế chúng. Không có thông báo đẩy khi ứng dụng đã đóng.
