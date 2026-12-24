# The Winter Light · Giáng Sinh 2026

Trang web Giáng sinh tương tác theo phong cách flat/vector tối giản: nền là một bức tranh đêm mùa đông có sẵn (`assets/img/night-bg.png` — trời navy → xanh rêu, sao, bông tuyết, đồi tuyết, rừng thông hai bên), phủ toàn trang; trên đó là tuyết rơi canvas và cây thông là ảnh `assets/img/tree.png`. Hai ngôi nhà nhỏ và chòm sao "20 ★ 26" là vector trong scene SVG. Người dùng chạm thắp sáng 10 bóng đèn trên cây thông 5 tầng — mỗi mốc đèn làm cảnh vật đổi thay (gió lặng, nhà thức giấc, chòm sao hiện ra) — đánh thức ngôi sao trên đỉnh rồi mở 3 hộp quà ở gốc cây để nhận những lời chúc.

Không cần cài đặt, không phụ thuộc thư viện hay CDN — chỉ HTML, CSS và JavaScript thuần.

## Chạy thử

- Mở trực tiếp `index.html` bằng trình duyệt (kéo thả vào cửa sổ trình duyệt), hoặc
- Chạy một static server bất kỳ tại thư mục này, ví dụ:

```bash
npx serve .
```

## Cấu trúc dự án

```
winter-light2/
├── index.html              # markup: header, cây thông là ảnh `assets/img/tree.png`, ngôi sao facet, HUD, toast, modal
├── README.md
└── assets/
    ├── css/
    │   ├── base.css        # reset, biến màu (navy → moss), nền ảnh night-bg.png, tuyết
    │   │   ├── scene.css       # style SVG: sao facet + hiệu ứng bừng sáng, châu, đèn, vòng gợi ý, hộp quà, nhãn, nhà vector, chòm sao
    │   └── ui.css          # header, nút, stage/glow, HUD thanh ngang, toast, modal, responsive + landscape
    ├── img/
    │   ├── night-bg.png    # ảnh nền phong cảnh (1920×1080, 16:9): trời sao, bông tuyết, đồi tuyết, thông hai bên — không có nhà
    │   └── night-bg-old.jpg # ảnh nền bản cũ (có 2 nhà, 1113×551) — chỉ giữ làm kỷ niệm, không dùng nữa
    └── js/
        ├── config.js       # dữ liệu tuỳ biến: BULBS, ORNAMENTS, GIFTS, NOTES, GOAL
        ├── audio.js        # âm thanh tổng hợp bằng WebAudio (không dùng file)
        ├── effects.js      # tuyết rơi trên canvas + điều khiển gió/tốc độ/đóng băng
        ├── scene.js        # dựng châu/đèn/vòng gợi ý/hộp quà/nhãn/hai nhà/chòm sao + tự canh viewBox
        └── app.js          # luồng: state, sự kiện, mốc kể chuyện, HUD, toast, modal, âm thanh, chơi lại
```

Các script nạp bằng `defer` theo đúng thứ tự `config → audio → effects → scene → app` và dùng chung namespace `window.WL`.

## Luồng hoạt động

1. **Thắp đèn** — bấm (hoặc Tab + Enter/Space) vào từng bóng đèn trên cây. Mỗi bóng phát sáng kèm một nốt nhạc, thanh HUD cập nhật `X/10 đèn` và vạch tiến độ. Vòng sáng nhấp nháy gợi ý bóng kế tiếp và tự chuyển sang bóng chưa thắp tiếp theo.
2. **Đánh thức ngôi sao** — khi đủ `10/10`, ngôi sao bừng sáng (quầng sáng, tia xoay, hiệu ứng pop, stage glow mở rộng), toast báo “Ngôi sao đã bừng sáng!”. Khi ngôi sao đã thức giấc, chạm vào ngôi sao sẽ bật/tắt **cực quang (aurora)** và hiệu ứng tuyết rơi (tuyết ngừng rơi khi cực quang bừng sáng), đồng thời 3 hộp quà chuyển sang trạng thái sẵn sàng.
3. **Mở quà** — bấm từng hộp quà: nắp hộp bay lên, quầng sáng + tia lấp lánh bung ra, nhãn đổi thành “Đã mở ✓” và modal lời chúc hiện lên. Mỗi hộp quà có một lời chúc riêng; bấm lại hộp quà đã mở để xem lại.

Trước khi ngôi sao thức giấc, bấm vào hộp quà sẽ thấy hộp quà rung nhẹ kèm toast nhắc. Nút **Chơi lại** đưa mọi thứ về trạng thái ban đầu; nút **Âm thanh** bật/tắt tiếng.

### Mốc kể chuyện theo số đèn đã thắp

| Đèn đã thắp | Cảnh vật |
| --- | --- |
| 1 | Tuyết chậm lại còn 60% và gió nghiêng theo con trỏ/ngón tay (clientX) — vuốt ngang màn hình để dẫn gió |
| 4 | Cửa sổ ngôi nhà bên trái sáng ấm |
| 5 | Cửa sổ ngôi nhà bên phải sáng ấm |
| 6 | Khói trôi lên từ ống khói cả hai nhà |
| 7 | Các vì sao của chòm "20 ★ 26" hiện ra ở hai bên ngôi sao đỉnh |
| 8 | Nét chòm sao "20" được vẽ dần |
| 9 | Nét chòm sao "26" hoàn tất + toàn chòm bừng sáng, hai nét đứt nối về ngôi sao đỉnh |
| 10 | Tuyết đóng băng 900ms, ngôi sao bừng sáng, 3 hộp quà trượt lên + rung nhẹ rồi về nhịp nhún |

Các mốc tính theo số đèn đã thắp (thứ tự bóng nào cũng được), thay đổi ở lại đến khi bấm **Chơi lại**.

### Câu chữ gợi ý trên HUD

| Trạng thái | Nội dung |
| --- | --- |
| Mới bắt đầu → 8/10 | Thắp sáng toàn bộ để mở quà ngôi sao |
| 9/10 | Chỉ còn một ngọn đèn nữa thôi! |
| 10/10, chưa mở quà | Ngôi sao đã thức giấc — mở quà thôi ✨ |
| Còn quà chưa mở | Còn N hộp quà đang chờ bạn mở 🎁 |
| Đã mở hết | Giáng Sinh an lành bên người thương 💛 |

## Tuỳ biến

Hầu hết nội dung nằm trong `assets/js/config.js`. Hệ toạ độ SVG: `x` từ 0 → 1440, tâm cây tại `x = 720`, chiều cao cơ sở `940`.

| Khoá | Ý nghĩa |
| --- | --- |
| `GOAL` | Số đèn cần thắp sáng để đánh thức ngôi sao (mặc định 10) |
| `BULBS` | Toạ độ `{x, y}` của 10 bóng đèn tương tác trên 5 tầng cây |
| `ORNAMENTS` | Châu trang trí thêm — mặc định để trống; mọi quả cầu trên cây là bóng đèn |
| `GIFTS` | Vị trí & kích thước (`cx`, `base`, `w`, `h`, `tagY`), bảng màu `colors` (`body`, `shade`, `lid`, `ribbon`, `bow`) và nội dung `wish` (`icon`, `title`, `text`) của 3 hộp quà |
| `NOTES` | Thang nốt nhạc phát ra khi thắp từng bóng đèn |

3 hộp quà tại cx = 614 / 756 / 850, đáy base = 772 / 782 / 770, nhãn tagY = 672 / 674 / 666.

> Nếu đổi số bóng đèn, nhớ sửa cả `GOAL`, độ dài `BULBS` và phần chữ `/10` trong `index.html`.

Phong cảnh nền (trời sao, bông tuyết, đồi tuyết, rừng thông hai bên — không có nhà) là ảnh `assets/img/night-bg.png`, đặt làm `background` của `body` với `center / cover` (dưới nó vẫn còn gradient navy → moss làm dự phòng khi ảnh chưa tải). Cây thông là ảnh `assets/img/tree.png`, còn ngôi sao facet và dây kim tuyến là SVG tĩnh trong `index.html`; bóng đèn thuỷ tinh, vòng gợi ý, hộp quà, nhãn, hai ngôi nhà và chòm sao do `scene.js` dựng (toạ độ trong `HOUSES` / `SKY` của `scene.js`; bóng đèn, quà, lời chúc lấy từ `config.js`).

## Ghi chú kỹ thuật
- **Ánh Sáng Tăng Dần**: thuộc tính CSS `--lit` (0→1) do `app.js` đặt theo số đèn đã thắp; `.tree image` tối dần (brightness .68→.84, saturate .9→1.05) và `#treeGlow` hắt quầng ấm phía sau cây. Mỗi đèn đã thắp bật thêm một vùng sáng cục bộ `.bulb__pool` (blend `screen`) ngay quanh nó nên “thắp đến đâu sáng tới đó”. Ngôi sao mờ đi khi chưa đủ đèn; khi đủ 10 đèn (`#scene.complete`) sao bừng sáng, hiện `.star__burst` và tia xoay làm điểm nhấn cuối cùng.

- **Không phụ thuộc thư viện**, chạy được cả khi mở bằng `file://`.
- **Ảnh nền**: `night-bg.png` (PNG 1920×1080, 16:9) phủ `body` bằng `cover`, canh giữa — màn hình hẹp hơn tỉ lệ ảnh sẽ cắt hai mép trái/phải, màn hình dọc cắt mạnh hai bên; header và HUD nổi trực tiếp trên ảnh. Stage SVG bắt đầu dưới header (`inset` theo breakpoint) để ngôi sao không chạm tiêu đề.
- **Mốc kể chuyện** (app.js `milestone(count)`): mốc tính theo số đèn đã thắp, không phụ thuộc thứ tự bóng. `WL.effects.setCalm(true)` → `speedMul = 0.6` + `windBias` bám con trỏ (`pointermove`: `clientX` → −1..1 → ±55 px/s, làm mượt `dt*3`) — lắng nghe suốt trang, `pointermove` trên điện thoại chỉ phát khi đang chạm kéo. `WL.effects.freeze(900)` → bỏ qua tích phân vị trí trong 900ms, canvas giữ nguyên khung hình. `WL.effects.reset()` / `scene.setHouse/setSmoke/setSky` trả mọi thứ về trạng thái đầu khi bấm Chơi lại.
- **Hai ngôi nhà vector** (`scene.js` `HOUSES`, layer `#village`): 2 nhà nhỏ hai bên hàng quà (x = 500 và 950, base y ≈ 772–774 — cùng đường chân trời với hộp quà; w 72/80, h 50/56, roof 20/23). Cửa sổ tắt màu tối `#142a38`; khi `.is-lit` đổi sang gradient `url(#bulbG)` + quầng `url(#haloG)` và transition. Khói là 4 `<circle class="house__puff">` mỗi nhà (`r=9`, `fill #eee3d1`, `blur(1.1px)`), CSS `smokeRise` 5.5s linear, lệch nhịp 1.4s/2.8s/4.2s, scale .55→2, trôi lên 70px và hơi chếch phải; keyframe 12% giữ khói ở miệng ống khói (scale 1, opacity .62) để cụm khói liền mạch với nắp tuyết; chỉ chạy khi `.is-smoking`.
- **Chòm sao "20 ★ 26"** (`scene.js` `SKY`, layer `#sky`): hai nhóm nét gấp khúc `polyline` (pathLength=1 để dashoffset 1→0 vẽ dần) + các chấm sao `circle` bung scale khi có class `.is-stars`; `setSky(1|2|3)` lần lượt thêm `.is-stars` → `.is-20` → `.is-26 .is-full` (toàn chòm sáng + 2 nét đứt `.c-link` nối về ngôi sao đỉnh). Chòm nằm trong toạ độ thế giới nên tự co giãn theo viewBox.
- **Hộp quà "ra mắt"**: khi đủ 10 đèn (`#scene.complete`), `.complete .gift.is-ready` chạy `giftPresent` một lần (trượt lên 26px → −12px → rung ±3° → về 0) rồi nối tiếp `giftBob` sau 1.25s.
- **SVG tự canh khung hình**: `scene.js` tính `viewBox` theo tỉ lệ stage. Chiều cao ảo mặc định 940; nếu HUD che đáy hộp quà (màn hình thấp / điện thoại) thì chiều cao ảo tự tăng (tối đa 1100) để cảnh thu nhỏ, nhích lên và chừa 10px trên HUD. Bề rộng ảo `w = clamp(vbH × tỉ lệ, 560, 3200)`: màn hình rộng thấy cả cây lẫn khoảng trời hai bên; màn hình hẹp thu vào giữa cây. Trên màn hình hẹp, bóng đèn + vòng gợi ý phóng to (`boost` tối đa 1.5×), nhãn hộp quà tối đa 1.15× để dễ bấm.
- **HUD thanh ngang**: desktop 3 cột `nhãn | vạch tiến độ | gợi ý`; mobile (≤ 900px) xếp 1 cột `nhãn → gợi ý (1 dòng, cắt “…”) → vạch`. Điện thoại xoay ngang (≤ 900px, landscape, cao ≤ 500px): header 1 hàng, HUD 1 hàng ẩn gợi ý, toast dời sang trái.
- **Toast**: góc phải trên trên desktop; căn giữa phía trên, rộng gần hết màn hình trên mobile — không che sao hay hộp quà.
- **Vùng bấm hộp quà**: hit rect nới nhẹ quanh mỗi hộp (`x = bx − 4`, rộng `w + 8`, cao `h + 34`) để không chồng lấn giữa các hộp.
- **Tuyết rơi** vẽ trên `<canvas>` có xử lý `devicePixelRatio`: mỗi bông là một sprite mờ (vẽ sẵn một lần, dùng `drawImage`) nên có lõi sáng + quầng mềm; độ sâu ngẫu nhiên `depth²` cho bông nhỏ/mờ/chậm ở xa và bông to/sáng/nhanh ở gần, gió đổi chiều chậm (`sin` theo thời gian) + đưa qua đưa lại riêng từng bông, ~22% bông lấp lánh. Số bông theo diện tích màn hình (46–260). Khi bông rơi xuống nền tuyết trắng (dưới 74% chiều cao) nó gần như hoà vào nền — cố ý, vì tô xám để "hiện" thì trông như vết bẩn. Vòng lặp theo `requestAnimationFrame`, `dt` giới hạn 50ms (máy chậm vẫn đều), dừng vẽ khi tab bị ẩn. **Sao trời và bông tuyết tĩnh** (4 cánh vàng, hoa tuyết 6 cánh) nằm sẵn trong ảnh nền, không còn lớp sao CSS.
- **Âm thanh** tổng hợp hoàn toàn bằng WebAudio, tự mở khoá ở cử chỉ đầu tiên của người dùng.
- **Truy cập**: bóng đèn và hộp quà là `role="button"` có `aria-label`/`aria-pressed`/`aria-disabled`, thanh tiến trình là `role="progressbar"`, modal có `role="dialog"` & `aria-modal`, đóng bằng Esc / bấm nền / nút Đóng, trả focus về phần tử trước đó.
- **`prefers-reduced-motion`**: trang cố ý bỏ qua (luôn chạy hiệu ứng đầy đủ) để tuyết rơi và animation vẫn hoạt động trên máy đang tắt *Windows → Accessibility → Visual effects → Animation effects*; bỏ đặc tả này nếu cần tôn trọng thiết lập hệ thống.
