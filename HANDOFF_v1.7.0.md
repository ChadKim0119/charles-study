# Charles Study — HANDOFF v1.7.0 (2026-12-05)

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
