# Charles Study — HANDOFF v1.8.0 (2026-12-05)

v1.6.0 문서(HANDOFF_v1.6.0.md)에 이어서. 이번 판: **My Works 가족 클라우드** — 폰·아이패드·맥 어디서 올려도 모두 같은 그림이 보임.

## 구조
- 브라우저 → Vercel 함수(`api/`, 리전 icn1) → Supabase RPC `public.charles_api(p_secret, p_op, p_args)` → 스키마 `charles`
- Supabase 프로젝트: **MyArchive** (zyhlhkqyigyrubovkxjr, ap-northeast-2). 스키마 `charles`는 PostgREST에 노출되지 않음, RPC는 `charles.secret.api_secret`과 일치해야 동작(security definer)
  - `charles.secret` (api_secret, family_hash) · `charles.works` (메타) · `charles.work_img` (id, kind o/f/t, bytea)
  - 이미지: o 원본(최대 1800px) · f 보정본(최대 1800px) · t 썸네일(480px). 한 장당 약 0.4~0.6MB → 무료 500MB에서 수백 장 여유
- 가족 코드: 처음 연결한 기기에서 만들면 해시(HMAC-SHA256, 키=API_SECRET)만 DB에 저장. 이후 기기는 같은 코드 입력 → HttpOnly·Secure 서명 쿠키(COOKIE_SECRET, 180일)
- 함수: `api/auth.js` (GET 상태 · POST login/setup · DELETE 이 기기 끊기), `api/works.js` (GET 목록 · POST 저장 · PATCH 메타 · DELETE), `api/img.js` (JPEG, private 캐시 + v 값으로 갱신)
- 서비스 워커는 `/api/` 요청을 캐시하지 않음

## Vercel 환경변수 (채팅에 값 노출 금지)
SUPABASE_URL, SUPABASE_KEY(anon 공개 키), API_SECRET(= charles.secret.api_secret, 바꾸지 말 것), COOKIE_SECRET(바꾸면 모든 기기 다시 코드 입력)

## 가족 코드 잊었을 때
Supabase SQL: `update charles.secret set family_hash = null where id = 1;` → 사이트 My Works에서 새 코드 만들기 → 다른 기기도 새 코드 입력

## 로컬 확인
작업 공간 tools/mock.js: 정적 파일 + api 함수 실행, Supabase RPC를 메모리로 흉내(:8790). tools/cloud.js: 기기 A·B·C 3개로 만들기·틀린 코드·연결·올리기·옮기기·즐겨찾기·고치기·삭제 동기화 검사

## 확인 필요
- 실제 기기(폰·맥)에서 첫 연결과 사진 올리기 속도


## v1.8.0 — 학습 기록 동기화 (2026-12-05)
- 대상: 이름, 단원(sets), 현재 단원, 단어별 기록(stats), 퀴즈 기록(log), 문장(sentences+sentT), 자료(materials), 공부한 날(days), 별(starsBy 합계), 단어 그림 표시(customPic), 삭제 표시(del), 초기화 시각(epoch)
- 기기별로 남는 것: 화면 설정(settings), My Works 로컬 목록, devName
- 저장: Supabase `charles.state`(문서 1개, v 버전) + `charles.blob`(자료 사진·단어 그림 data URL). RPC op: state_get, state_put(base 불일치 시 {ok:false, doc, v}), blob_put/get/del/keys
- API: `/api/state` (GET, PUT {doc, base}), `/api/blob` (GET 목록·?key, POST {key,data}, DELETE ?prefix)
- 합치기(mergeDocs): epoch가 큰 쪽이 통째로 이김(Start over·Import) → 아니면 단원·자료는 id 합집합(del 제외), 단어 기록은 맞음/틀림 최댓값 + known/review는 단어별 t가 최근인 쪽, 문장은 sentT 최근, 퀴즈 기록·공부한 날 합집합, 별은 기기별 카운터(starsBy) 최댓값의 합
- 흐름: save() → 1.5초 뒤 PUT, 충돌이면 GET → 합치기 → 다시 PUT(최대 4번). 시작·탭 복귀·focus·online·60초마다 당겨오기(15초 이내 중복 생략). 글쓰는 중이거나 대화상자가 열려 있으면 화면을 다시 그리지 않음
- 검사: tools/sync.js(기기 3대: 연결 전 기록 합치기, 동시 표시 충돌, 자료 사진, 새 기기, 전체 초기화)
