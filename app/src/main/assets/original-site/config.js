/* 사이트 운영 설정 — 값을 채워 넣으면 해당 기능이 켜집니다.
   비워 두면 광고 슬롯과 후원 버튼은 아예 렌더링되지 않습니다. */
window.SITE_CONFIG = {
  adsense: {
    // 애드센스 게시자 ID (예: 'ca-pub-1234567890123456')
    client: '',
    // 푸터에 넣을 디스플레이 광고 단위 슬롯 ID (예: '1234567890')
    footerSlot: '',
    // 디지몬 정적 문서 페이지(/d/…)에 넣을 슬롯. 비우면 footerSlot 을 그대로 쓴다.
    // (수익을 앱/문서로 나눠 보고 싶으면 광고 단위를 따로 만들어 여기에 넣으면 된다)
    docSlot: '',
  },
  // 카드 좌상단 표시 마커. 이미지 경로를 넣으면 ♥ 대신 그 이미지를 씁니다.
  // 예: '/images/mark.png' (site/images/ 에 파일을 두면 됩니다)
  // 앱은 /en/ · /ja/ 아래에서도 열리므로 뿌리(/)부터 적어야 합니다.
  markImage: 'images/mark.png',
  markLabel: '표시',
  donate: {
    // 각 항목에 링크(또는 아이디)를 넣으면 버튼이 생깁니다.
    buymeacoffee: '',           // 예: 'https://buymeacoffee.com/아이디'
    kofi: '',                   // 예: 'https://ko-fi.com/아이디'
    toss: '',                   // 예: 'https://toss.me/아이디'
    paypal: '',                 // 예: 'https://paypal.me/아이디'
    // 계좌 이체 안내 (예: '카카오뱅크 3333-00-0000000 홍길동')
    account: '',
  },
};
