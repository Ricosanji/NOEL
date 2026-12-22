/**
 * Bầu Trời Của Hai Ta – Tệp cấu hình cá nhân hóa món quà Giáng Sinh
 * ------------------------------------------------------------------
 * Chỉnh sửa các thông số bên dưới để dành tặng người thương của bạn.
 * - NAME: Tên người nhận (tự động bỏ dấu để ghép thành chòm sao trên bầu trời).
 * - ANNIVERSARY_DATE: Ngày giờ kỷ niệm (ISO 8601) dùng tính vị trí sao thật.
 * - LOCATION: Tọa độ địa điểm quan sát bầu trời đêm (mặc định: Hà Nội).
 * - PHOTOS: Danh sách ảnh kỷ niệm cho các lượt nâng cấp tiếp theo.
 * - VOICE_URL: Đường dẫn file ghi âm lời chúc (để rỗng '' nếu chưa dùng).
 */
export const CONFIG = {
  NAME: 'Vy',
  MESSAGE:
    'Giữa đêm đông lấp lánh cực quang, anh giữ lại bầu trời sao của ngày mình bắt đầu — để mỗi lần em chạm vào quả cầu tuyết, cả thế giới lại dịu dàng sáng lên vì em.',
  ANNIVERSARY_DATE: '2026-12-24T21:00:00+07:00',
  LOCATION: {
    lat: 21.0285,
    lon: 105.8542,
    label: 'Hà Nội'
  },
  /**
   * Định dạng mỗi phần tử ảnh (dành cho game khung hình kỷ niệm):
   * { url: '/photos/01.jpg', caption: 'Đêm Giáng Sinh đầu tiên', date: '24.12.2024' }
   */
  PHOTOS: [
    { url: '/photos/01.jpg', caption: 'Bên hang đá lấp lánh ánh đèn', date: 'Giáng Sinh' },
    { url: '/photos/02.jpg', caption: 'Đêm Giáng Sinh rạng rỡ của Vy', date: 'Giáng Sinh' },
    { url: '/photos/03.jpg', caption: 'Khoảnh khắc soi gương bên cây thông', date: 'Mùa Đông' },
    { url: '/photos/04.jpg', caption: 'Một góc nhỏ thật dịu dàng', date: 'Kỷ Niệm' },
    { url: '/photos/05.jpg', caption: 'Rực rỡ dưới ánh đèn cây thông', date: 'Đêm Đông' },
    { url: '/photos/06.jpg', caption: 'Vi vu phố cổ Hà Nội đêm đông', date: 'Hà Nội' },
    { url: '/photos/07.jpg', caption: 'Khoảnh khắc Photo Time siêu đáng yêu', date: '31.12.2024' }
  ],
  CARD_PHOTOS: [
    { url: '/photos/card-01.jpg', caption: 'Bên Cây Thông Noel', date: '24.12.2026', focusY: 0.42 },
    { url: '/photos/card-02.jpg', caption: 'Mùa Đông Bên Vy', date: '24.12.2026', focusY: 0.72 }
  ],
  VOICE_URL: '',

  LANTERNS: [
    {
      id: 'lantern_1',
      roman: 'I',
      title: 'Cửa Sổ Sương Giá',
      subtitle: 'Lau sương tìm chòm sao ẩn',
      locationLabel: 'Khung kính ấm bên hồ băng',
      teaser:
        'Kính cửa sổ đã phủ sương giá đêm đông. Hãy lau tan hơi nước, giữ tay ngược gió và nối liền các vì sao đúng thứ tự.',
      gameId: 'frost_window',
      color: '#f5c97a',
      position: [-1.42, 0.36, 1.52]
    },
    {
      id: 'lantern_2',
      roman: 'II',
      title: 'Thổi Nến Cực Quang',
      subtitle: 'Dẫn ngọn lửa vượt gió bão',
      locationLabel: 'Dưới chân tháp chuông tuyết',
      teaser:
        'Thổi hơi vừa đủ dịu dàng để ngọn nến nhỏ bay lên thắp sáng các đèn lồng — thổi quá mạnh ngọn lửa sẽ vụt tắt.',
      gameId: 'aurora_candle',
      color: '#f8d48b',
      position: [-1.62, 0.62, -0.58]
    },
    {
      id: 'lantern_3',
      roman: 'III',
      title: 'Trượt Tuyết Dưới Cực Quang',
      subtitle: 'Đua nhịp điệu & thoát tuyết lở',
      locationLabel: 'Đỉnh đồi thông phủ tuyết',
      teaser:
        'Nghiêng người lạng lách theo nhịp nhạc giữa rừng thông và cực quang, thu thập quà Giáng Sinh và bứt tốc vượt cơn tuyết lở.',
      gameId: 'aurora_ski',
      color: '#9ee8d8',
      position: [0.18, 0.92, -1.78]
    },
    {
      id: 'lantern_4',
      roman: 'IV',
      title: 'Chạm Cùng Lúc',
      subtitle: 'Kết nối hai trái tim trong 300 mili-giây',
      locationLabel: 'Cây cầu đá cổ qua vịnh băng',
      teaser:
        'Hai người cùng chạm đèn lồng trong khoảnh khắc 300 mili-giây để nối nhịp và hợp nhất hai trái tim (hỗ trợ 2 người trực tuyến hoặc bạn đồng hành tự động).',
      gameId: 'sync_touch',
      color: '#f6cb86',
      position: [1.56, 0.44, 0.42]
    },
    {
      id: 'lantern_5',
      roman: 'V',
      title: 'Pha Lê Giai Điệu',
      subtitle: 'Nhịp điệu & ngân nga khúc Giáng Sinh',
      locationLabel: 'Quảng trường ánh nến trung tâm',
      teaser:
        'Chạm 4 phím pha lê hoặc bật chế độ ngân nga vào micro theo giai điệu Giáng Sinh để đạt hạng cao nhất.',
      gameId: 'crystal_rhythm',
      color: '#ffe3a8',
      position: [0.92, 0.42, 1.56]
    }
  ],

  FINAL_BOSS: {
    id: 'final_boss',
    roman: '✦',
    title: 'Bóng Đêm Giáng Sinh',
    subtitle: 'Trận quyết đấu cuối cùng',
    locationLabel: 'Đỉnh trời cực quang phía trên quả cầu',
    teaser:
      'Vượt qua 3 giai đoạn đạn hình bông tuyết và đóa hoa dịu mắt để đánh thức màn Pháo Hoa Cực Quang rực rỡ.',
    gameId: 'final_boss'
  },

  /**
   * Lịch Advent 24 ngày (1–24/12): tự mở khóa theo ngày thật trên thiết bị.
   * Có thể tùy chỉnh từng ngày hoặc giữ nguyên các lời chúc có sẵn.
   */
  ADVENT_GIFTS: [
    { day: 1, type: 'note', title: 'Ngày 1 · Khởi Đầu Mùa Đông', content: 'Tháng Mười Hai gõ cửa rồi, chúc em một mùa đông thật dịu dàng và luôn có anh ở bên.' },
    { day: 2, type: 'challenge', title: 'Ngày 2 · Lau Sương Kính', content: 'Thử mở chiếc Đèn Lồng I và lau lớp sương giá đầu mùa xem ngôi sao nào đang ẩn giấu nhé.', gameLanternId: 'lantern_1' },
    { day: 3, type: 'note', title: 'Ngày 3 · Cốc Ca Cao Ấm', content: 'Nếu ngoài trời có lạnh một chút, hãy nhớ nụ cười của em luôn là nơi ấm áp nhất.' },
    { day: 4, type: 'photo', title: 'Ngày 4 · Khung Hình Đầu Tiên', content: 'Ghé thăm Cây Thông Kỷ Niệm để ngắm những quả châu lưu giữ ánh sáng của hai ta.' },
    { day: 5, type: 'note', title: 'Ngày 5 · Lời Hứa Nhỏ', content: 'Mỗi đêm nhìn lên trời sao, anh lại nhớ lý do khiến trái tim mình chọn em.' },
    { day: 6, type: 'challenge', title: 'Ngày 6 · Ngọn Nến Nhỏ', content: 'Thử thổi hơi thật khẽ để dẫn ngọn lửa vượt gió bão trong Đèn Lồng II nhé.', gameLanternId: 'lantern_2' },
    { day: 7, type: 'note', title: 'Ngày 7 · Ánh Đèn Phố Cổ', content: 'Ước gì tối nay được nắm tay em đi dạo thật chậm dưới những dãy đèn vàng.' },
    { day: 8, type: 'photo', title: 'Ngày 8 · Bông Tuyết Pha Lê', content: 'Một góc ký ức mùa đông vừa được gói ghém lấp lánh trên cành thông xanh.' },
    { day: 9, type: 'note', title: 'Ngày 9 · Điều Bình Yên', content: 'Bình yên không phải là nơi ồn ào, mà là khoảnh khắc chỉ cần em tựa vào vai anh.' },
    { day: 10, type: 'challenge', title: 'Ngày 10 · Đường Trượt Cực Quang', content: 'Sẵn sàng lạng lách theo nhịp nhạc trong Đèn Lồng III và thoát khỏi cơn tuyết lở!', gameLanternId: 'lantern_3' },
    { day: 11, type: 'note', title: 'Ngày 11 · Gió Đông Về', content: 'Đừng quên mặc thêm áo ấm mỗi tối nhé, cô gái của bầu trời sao.' },
    { day: 12, type: 'note', title: 'Ngày 12 · Nửa Chặng Đường', content: 'Còn nửa tháng nữa là đến Giáng Sinh — và từng ngày có em đều là ngày lễ.' },
    { day: 13, type: 'photo', title: 'Ngày 13 · Ánh Nhìn Đêm Sao', content: 'Chòm sao mang tên em vẫn luôn tỏa sáng ở hướng Bắc trên bầu trời của chúng ta.' },
    { day: 14, type: 'challenge', title: 'Ngày 14 · Nhịp Đập 300 Mili-Giây', content: 'Cùng thử chạm đồng bộ hai trái tim qua Đèn Lồng IV xem chúng ta ăn ý đến đâu.', gameLanternId: 'lantern_4' },
    { day: 15, type: 'note', title: 'Ngày 15 · Bản Tình Ca', content: 'Nếu phải chọn một giai điệu cho mùa đông này, đó chắc chắn là tiếng cười của em.' },
    { day: 16, type: 'note', title: 'Ngày 16 · Hạt Tuyết Đầu', content: 'Cảm ơn em vì đã luôn kiên nhẫn, dịu dàng và tin tưởng vào hành trình của hai đứa.' },
    { day: 17, type: 'challenge', title: 'Ngày 17 · Ngân Nga Đêm Đông', content: 'Bật micro và ngân nga một khúc Giáng Sinh tại Đèn Lồng V để đạt hạng cao nhất nhé!', gameLanternId: 'lantern_5' },
    { day: 18, type: 'note', title: 'Ngày 18 · Ánh Sáng Cực Quang', content: 'Chỉ cần còn giữ ngọn đèn trong tim, bầu trời đêm nào cũng sẽ hóa thành cực quang.' },
    { day: 19, type: 'photo', title: 'Ngày 19 · Mảnh Ký Ức Vàng', content: 'Mọi bức ảnh đẹp nhất đều là những khoảnh khắc không cần tạo dáng mà vẫn rạng rỡ.' },
    { day: 20, type: 'note', title: 'Ngày 20 · Bốn Ngày Nữa Thôi', content: 'Đếm ngược bốn đêm nữa trước khi tấm thiệp Giáng Sinh lớn nhất tự động hé mở.' },
    { day: 21, type: 'note', title: 'Ngày 21 · Đông Chí', content: 'Đêm dài nhất trong năm, nhưng có em thì đêm nào cũng trôi qua thật êm đềm.' },
    { day: 22, type: 'challenge', title: 'Ngày 22 · Ánh Sao Dũng Cảm', content: 'Thử thách Trùm Cuối Bóng Đêm Giáng Sinh để đón màn pháo hoa cực quang nhé!', gameLanternId: 'final_boss' },
    { day: 23, type: 'note', title: 'Ngày 23 · Đêm Trước Lễ', content: 'Ngày mai là đêm Giáng Sinh rồi — hãy chuẩn bị tinh thần mở món quà đặc biệt nhất!' },
    { day: 24, type: 'grand_card', title: 'Đêm 24/12 · Thiệp Giáng Sinh Lớn', content: 'Chúc mừng Giáng Sinh! Tấm thiệp 3D viết tay dành riêng cho em đã chính thức mở khóa.' }
  ],

  /**
   * Câu đố tình yêu (3 câu hỏi về hai người để mở khóa món quà bí mật)
   */
  LOVE_QUIZ: [
    {
      question: 'Khoảnh khắc nào trên Bầu Trời Của Hai Ta được dùng để tính vị trí các vì sao thật?',
      options: ['Đêm kỷ niệm của hai ta', 'Giữa trưa mùa hè', 'Ngày đầu năm dương lịch', 'Ngẫu nhiên mỗi lần mở'],
      correctIndex: 0,
      hint: 'Hãy xem dòng chữ nhỏ trên màn mở đầu hoặc thanh tiêu đề ở quả cầu tuyết nhé!',
      sweetReply: 'Đúng rồi! Bầu trời này chỉ dành cho đúng đêm kỷ niệm của riêng hai ta.'
    },
    {
      question: 'Khi hai người cùng chạm chiếc đèn lồng ở Trò Chơi IV, cần đồng bộ trong tối đa bao lâu?',
      options: ['1 giây', '300 mili-giây', '2 giây', '5 giây'],
      correctIndex: 1,
      hint: 'Khoảng thời gian ngắn hơn một cái chớp mắt: 300 mili-giây.',
      sweetReply: 'Chuẩn xác! Hai trái tim hòa nhịp chỉ trong 300 mili-giây diệu kỳ.'
    },
    {
      question: 'Điều gì thắp sáng rực rỡ nhất trong quả cầu tuyết nhỏ bé này?',
      options: ['Chỉ ánh đèn vàng', 'Ngân hà xa xôi', 'Chòm sao mang tên em & tình yêu của hai ta', 'Cơn bão tuyết lạnh'],
      correctIndex: 2,
      hint: 'Nhìn lên phía trên cực quang xem tên ai đang tỏa sáng kìa!',
      sweetReply: 'Và câu trả lời luôn là em — ngôi sao sáng nhất bầu trời của anh.'
    }
  ],

  SECRET_GIFT: {
    title: 'Món Quà Bí Mật Đêm Giáng Sinh',
    message:
      'Cảm ơn em đã đi qua từng chiếc đèn lồng và trả lời trọn vẹn cả 3 câu hỏi. Món quà thật sự ngoài đời anh đang cất giữ để trao tận tay em: một cái ôm thật chặt và một mùa Giáng Sinh bình yên bên nhau.',
    vowCode: 'MÃI-BÊN-NHAU-2412'
  },

  FINALE_LINES: [
    'Giữa hàng tỷ ngôi sao trên thiên cầu,',
    'vẫn luôn có một chòm sao mang tên em tỏa sáng.',
    'Cảm ơn em đã đến và biến mùa đông của anh thành cực quang.',
    'Giáng Sinh An Lành & Yêu Em Mãi Mãi.'
  ],

  MOON_EASTER_EGG: {
    badge: 'BÍ MẬT MẶT TRĂNG',
    title: 'Lời Nhắn Giấu Trên Cung Trăng',
    message:
      'Em đã tìm ra bí mật ẩn bằng cách giữ tay 5 giây lên vầng trăng! Dù có đi đến đâu hay thời gian trôi qua bao lâu, anh vẫn muốn cùng em ngắm chung một vầng trăng và một bầu trời sao như đêm nay.'
  }
};
