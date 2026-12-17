# Chiếu bài Ma Thuật

Game bài Việt Nam chạy trên trình duyệt, nhìn từ trên xuống trong không gian 3D: Tiến lên miền Nam, Tiến lên miền Bắc, Tá lả, Tấn, Ba cây, Xì dách, Binh xập xám, và cờ Cá ngựa. Chơi với máy, hoặc với bạn bè qua LAN và Internet, không cần đăng ký.

## Chạy

Cần [Node.js](https://nodejs.org) 20 trở lên.

- **Windows:** bấm đúp `Choi.bat`.
- **Lệnh:** `npm install`, `npm run build`, rồi `npm start` và mở http://localhost:3000.

**Chơi LAN:** chỉ cần một máy chạy chương trình. Các máy khác mở địa chỉ hiện trong mục *Chơi mạng* (ví dụ `http://192.168.1.24:3000`). Lần đầu Windows hỏi tường lửa, chọn cho phép mạng riêng (Private).

**Chơi qua Internet:** đưa thư mục này lên máy chủ Node.js bất kỳ có hỗ trợ WebSocket. Lệnh dựng `npm run build`, lệnh chạy `npm start`, cổng lấy từ biến `PORT`. Xới nằm trong bộ nhớ nên chỉ chạy một tiến trình; khởi động lại là mất xới.

## Phát triển

- `npm run dev`: chạy kèm tự nạp lại mã giao diện.
- `npm test`: kiểm tra luật chơi, máy tự đánh hàng loạt ván, và chơi mạng.

| Thư mục | Nội dung |
|---|---|
| `shared/games/` | Luật và máy chơi của từng trò, dùng chung cho trình duyệt và máy chủ |
| `shared/table.js` | Một bàn chơi: ván, điểm, đồng hồ, lượt của máy |
| `server/` | Xới chơi và kết nối mạng. Máy chủ giữ bài, mỗi người chỉ nhận bài của mình |
| `client/src/stage.js` | Sân khấu 3D |
| `client/src/board.js` | Bàn cờ, ngựa, cốc và xúc xắc 3D của trò Cá ngựa |
| `client/src/chips.js` | Phỉnh đặt cược 3D của trò Xì dách |
| `client/src/log.js` | Nhật ký ván: xem lại mọi nước đi, lá đã đánh. Các trò ghi bằng `record` trong `shared/cards.js` |
| `client/src/art/boards.js` | Các mẫu bàn cá ngựa (cách xếp ô, màu, hình vẽ) |
| `client/src/games/` | Cách bày bài và nút bấm của từng trò |
| `client/src/art/` | Mặt bài, lưng bài, mặt bàn |
| `shared/avatar.js` | Các phần của nhân vật, ngoại hình ngẫu nhiên, danh sách cảm xúc |
| `shared/reactions.js` | Chuyện gì trên bàn thì ai làm mặt gì |
| `client/src/avatar/` | Dựng nhân vật 3D: mặt, tóc, thân, chỗ ngồi quanh bàn |
| `client/src/wheel.js` | Vòng cảm xúc |

### Đổi biểu tượng trò chơi

Thay tệp trong `client/public/icons/` (hình vuông, nền trong suốt). Muốn dùng PNG thì sửa đường dẫn trong `client/src/art/icons.js`.

### Thêm mẫu bài

Mở `client/src/art/cards.js`, thêm một mục vào `FACES` (mặt bài) hoặc `BACKS` (lưng bài). Mẫu mới tự hiện trong Tuỳ chọn. Dùng ảnh thì đặt tệp vào `client/public/`:

```js
{ id: 'cua-toi', name: 'Của tôi', image: ({ rank, suit }) => `/mat-bai/cua-toi/${rank}-${suit}.png` } // rank 1–13, suit: 0♠ 1♣ 2♦ 3♥
{ id: 'lung-cua-toi', name: 'Lưng của tôi', image: () => '/lung-bai/cua-toi.png' }
```

Ảnh nên có tỉ lệ 512×716. Mặt bàn thêm tương tự ở `client/src/art/tables.js`.

### Nhân vật và cảm xúc

- Thêm kiểu tóc: thêm một mục vào `PARTS` trong `shared/avatar.js` và một hàm cùng tên vào `STYLES` trong `client/src/avatar/hair.js`. Kính, mũ, áo tương tự, vẽ trong `client/src/avatar/model.js`.
- Đổi phản ứng tự động: sửa `shared/reactions.js`. Mỗi hàm nhận một sự kiện của ván bài và trả về ai, cảm xúc nào, sau bao lâu. Chỉ dùng thông tin cả bàn đều thấy.

### Thêm trò chơi

1. Viết luật ở `shared/games/` với `create`, `apply`, `actors`, `view`, `bot`, `timeout` (xem `bacay.js`, ngắn nhất), rồi đăng ký trong `shared/games/index.js`.
2. Thêm cách bày bàn ở `client/src/games/index.js` và luật ở `client/src/rules.js`.

Bộ kiểm thử tự chạy trò mới: chơi hết ván, tổng điểm bằng 0, không lộ bài.

## Giấy phép

Ai cũng được dùng, sửa và chia sẻ, **nhưng không được dùng cho mục đích thương mại**, theo [PolyForm Noncommercial 1.0.0](LICENSE.md). Khi chia sẻ lại, kèm theo giấy phép và dòng bản quyền trong [NOTICE.md](NOTICE.md). Một số hình, phông chữ và nội dung luật chơi có giấy phép riêng, xem NOTICE.md.

Sản phẩm chỉ sử dụng với mục đích giải trí, nghiêm cấm sử dụng cho mục đích cờ bạc dưới mọi hình thức.

## Nguồn

Luật soạn theo Wikipedia tiếng Việt (CC BY-SA). Tranh J, Q, K từ [Vector Playing Cards](https://github.com/notpeter/Vector-Playing-Cards) (phạm vi công cộng). Phông chữ Be Vietnam Pro (OFL) và Fratoz-Cổ ngữ VN 2.
