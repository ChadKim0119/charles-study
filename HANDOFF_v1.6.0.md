# Charles Study — HANDOFF v1.6.0 (2026-12-05)

- 공개: https://charles-study.vercel.app · 저장소 ChadKim0119/charles-study (main 푸시 → Vercel 자동 배포, 팀 VibeCodeClass)
- 빌드 없는 정적 사이트: index.html · style.css · data.js(단어·장면·짝·모범 문장·버전) · app.js(전체 화면 로직) · sw.js · manifest
- 저장: localStorage `chulsu-study`(기록·설정·works 메타) + IndexedDB `chulsu-study/pics`
  - 그림 보관함 키: `worko:<id>` 원본(최대 2400px) · `work:<id>` 보정본(최대 2000px) · `workt:<id>` 썸네일(480px)

## My Works (v1.6)
- 메뉴: My Progress 아래, Settings 위 (#/works)
- 올리기: 여러 장 선택 · 화면 어디든 끌어다 놓기 · Ctrl/⌘+V 붙여넣기
- 자동 처리(끄고 켤 수 있음): 종이 찾기(축소 → 흐림 → Otsu → 가장 큰 밝은 덩어리 → 대각 극점 4개) → 원근 펴기(호모그래피) → 자르기 → 색 정리(채널별 1%·97% 레벨)
- Fix photo: 네 모서리 끌기/방향키(Shift=크게), Find paper, Whole photo, Rotate, Clean colors — 원본에서 다시 계산
- 자동 이름: 주요 색 → "Sunny Yellow #1" 형식, 색 3개까지 저장(8% 미만 색은 제외)
- 보기: Grid/Wall(액자·명패), 월별 묶음, 찾기(이름·색·태그·이야기·날짜), 정렬, 필터(즐겨찾기·색·태그)
- 전체화면: ←/→·스와이프, 누르면 확대, 슬라이드쇼(4초), 즐겨찾기·이름과 태그·저장·삭제
- 재미: 배지(1·5·10·25·50·100장), 올릴 때 폭죽·별, Surprise me
- Download all: 압축 없는 ZIP(보정본 jpg + works.json)

## 확인 필요
- 실제 아이패드 사진(조명·배경이 흰 책상)에서 종이 자동 찾기 성공률 — 실패 시 전체 사진으로 두고 Fix photo로 조정
- 사진은 기기 브라우저에만 저장(설정 JSON 백업에는 메타만) → 주기적으로 Download all 권장
