# Namu — 스파 / 관광 매장 예약 웹 (spa-web)

다낭·하노이 스파·마사지·투어 매장 대상 **한/영/베 3개국어 모바일 예약 페이지** 영업용 랜딩과 샘플 2종.
정적 HTML/CSS/JS만 사용하며 빌드 단계·외부 라이브러리·서버가 없습니다. (지출 0원)

## 페이지

| 파일 | 내용 |
| --- | --- |
| `index.html` | 매장 사장님용 제안 랜딩. 패키지($290 / 7,500,000₫ / 약 40만 원), 48시간 납품, 월 유지비 0원, Namu 상단 추천 3개월. 통화 전환, 문의 폼(문의번호 생성 → 메일/복사) |
| `demo-danang-spa.html` | 가상 매장 **Sen Biển Spa** (다낭 미케 비치). 코스 8종 가격·소요시간표, 1인실·커플룸·패밀리룸, 예약 폼(예약번호 생성, 예상 금액 계산, Zalo·카카오톡·이메일) |
| `demo-hanoi-tour.html` | 가상 매장 **Lotus Lake Spa & Tour** (하노이 호안끼엠). 스파 5종 + 하롱베이·닌빈·시내 투어 3종, 호텔 픽업·드롭 안내, 예약 폼 |
| `assets/css/spa.css` | 공통 디자인 시스템 (모바일 우선, 반응형, 인쇄 스타일) |
| `assets/js/i18n.js` | 한/영/베 언어 전환. 번역은 HTML의 `data-ko` / `data-en` / `data-vi` 속성에 들어 있어 JS 없이도 한국어로 표시됨 |
| `assets/js/booking.js` | 예약·문의 폼 검증, 예약번호 생성, 예상 금액 계산, 메시지 복사, 통화 전환 |

## 언어 전환

- 헤더의 `KO / EN / VI` 버튼, 또는 `?lang=en`, `?lang=vi` 쿼리.
- 선택은 `localStorage`(`namu-spa-lang`)에 기억됩니다.

## 배포

`namu-preview` 저장소의 `spa-web/` 하위 경로. `main` 브랜치에 푸시하면 Vercel이 자동 배포합니다.
기존 파일(`index.html`, `namu-*.html`)은 건드리지 않습니다.

- https://namu-preview.vercel.app/spa-web/
- https://namu-preview.vercel.app/spa-web/demo-danang-spa.html
- https://namu-preview.vercel.app/spa-web/demo-hanoi-tour.html

## 문의 창구

랜딩의 문의 폼은 `jjunwon@gmail.com`으로 메일을 엽니다. 다른 주소로 바꾸려면
`index.html`의 `#lead-form` `data-mail-to` 값과 `mailto:` 링크만 바꾸면 됩니다.
샘플 매장의 예약 주소(`booking@senbienspa.example`, `booking@lotuslake.example`)는
예시용이라 실제로 수신되지 않습니다.

## 표기 원칙

- 명의: `Namu / Molip Inc.` — 개인 실명은 넣지 않습니다.
- 두 샘플 매장은 **가상**이며, 페이지마다 그 사실을 표시합니다(우측 상단 SAMPLE 배지, 하단 안내문).

## 딥링크 (사전 입력)

예약 폼은 쿼리로 미리 채울 수 있습니다. Namu 카드나 메일에 링크를 넣을 때 씁니다.

    demo-danang-spa.html?course=oil60&date=2026-12-22&time=18:00&guests=2&room=couple
    demo-hanoi-tour.html?course=hn-halong&date=2026-12-27&time=07:30&guests=3&pickup=Hotel%20name%201205&lang=en

- 허용 키: `course`, `date`, `time`, `guests`, `room`, `pickup`, `notes`, `lang`
- 날짜는 `YYYY-MM-DD`이며 오늘 이후만 적용됩니다.
