/* ============================================================
   config.js — toàn bộ dữ liệu có thể tuỳ biến của trang
   Hệ toạ độ SVG: 1440 x 940, tâm cây tại x = 720
   ============================================================ */
window.WL = window.WL || {};

window.WL.config = {
  /* Số đèn cần thắp sáng để đánh thức ngôi sao */
  GOAL: 10,

  /* 10 bóng đèn xếp so le trên 5 tầng cây */
  BULBS: [
    { x: 700, y: 262 }, { x: 754, y: 320 }, { x: 660, y: 392 }, { x: 786, y: 420 }, { x: 712, y: 470 },
    { x: 628, y: 500 }, { x: 816, y: 520 }, { x: 650, y: 593 }, { x: 734, y: 616 }, { x: 840, y: 620 }
  ],

  /* Châu trang trí thêm (mặc định để trống — mọi quả cầu là bóng đèn) */
  ORNAMENTS: [],

  /* 3 hộp quà ở gốc cây — màu sắc, kích thước, vị trí, lời chúc */
  GIFTS: [
    {
      n: 'gemini', cx: 850, base: 770, w: 88, h: 82,
      colors: { body: '#2f9a76', shade: '#217a5d', lid: '#45b18c', ribbon: '#f8e6c2', bow: '#f8e6c2' },
      wish: {
        icon: '🎁',
        title: 'Bình an và may mắn',
        text: 'Chúc bạn một mùa Giáng sinh thật bình an và một năm mới ngập tràn may mắn — mọi điều mong cầu đều đến đúng lúc, mọi bước đi đều nhẹ nhàng và vững vàng.'
      }
    },
    {
      n: 'con người', cx: 614, base: 780, w: 98, h: 84,
      colors: { body: '#e05545', shade: '#b23e33', lid: '#ef6c5a', ribbon: '#f8e6c2', bow: '#f8e6c2' },
      wish: {
        icon: '🎄',
        title: 'Ấm áp bên người thương',
        text: 'Chúc bạn một đêm Giáng sinh thật ấm áp bên những người mình thương, có một bữa cơm sum vầy và có cảm giác bình yên bên gia đình và người thân. Giáng sinh an lành!'
      }
    },
    {
      n: 'hermes' , cx: 756, base: 792, w: 112, h: 86,
      colors: { body: '#ecb444', shade: '#c48f26', lid: '#f6c85e', ribbon: '#fff3d6', bow: '#fff3d6' },
      wish: {
        icon: '🌟',
        title: 'Mọi mong ước thành hiện thực',
        text: 'Chúc bạn một giáng sinh an yên — ấm áp trong những điều nhỏ bé, bình an trong những điều quan trọng, và thật nhiều sức khỏe để đi hết quãng đường sắp tới. Mong những gì bạn đã cố gắng năm qua sẽ kịp nở hoa, và năm mới đem tới cho bạn đúng những gì bạn cần.'
      }
    }
  ],

  /* Thang ngũ cung cho âm thanh mỗi lần thắp đèn */
  NOTES: [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.51, 1567.98]
};
