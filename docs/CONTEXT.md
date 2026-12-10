# 프로젝트 컨텍스트 및 인수인계 문서 (`CONTEXT.md`)

> 이 문서는 이전 대화에서 확정된 기획 방향, 기술·보안 원칙, 연동 정보 및 다음 진행 단계를 정리한 파일입니다.
> 새 워크스페이스(`/Users/bottlewoo/Desktop/planner`)에서 대화를 시작할 때 `docs/PLAN.md`와 함께 참고하세요.

---

## 1. 프로젝트 목표 및 배경
- **목표:** 기존 단일 HTML 파일(`2027플래너.html`)의 한계(브라우저 쿠키/사이트 데이터 삭제 시 유실, 모바일 동기화 불가, 5~10년 장기 보관 불편)를 해결한 **무료(0원) 장기 사용 웹 플래너** 구축
- **사용 대상:** 본인 + 지인 약 10명 내외 (각자 자신의 Google Drive를 저장소로 사용)
- **운영 기간 목표:** 5년 ~ 10년 이상 장기 데이터 보관 및 연도별 분리 관리

---

## 2. 확정된 아키텍처 및 원칙 (Zero-Backend / BYOS)
- **호스팅:** Cloudflare Pages (정적 호스팅, 무료 플랜, 대역폭 무제한)
- **인증:** Google Identity Services (GIS) OAuth 2.0 (브라우저 직접 로그인, `Client Secret` 미사용)
- **저장소 (BYOS - Bring Your Own Storage):**
  - 공용 DB(Supabase 등) 미사용 → 개발자 DB 용량 0바이트 소모
  - 사용자 본인의 Google Drive **`appDataFolder`** (`drive.appdata` 최소 권한 스코프) 사용
  - 데이터 파일 구조: `config.json`, `year-2026.json`, `year-2027.json` 등 연도별 JSON 분리
- **보안 필수 원칙:**
  1. `drive.appdata` 최소 권한만 요청 (사용자의 일반 구글 드라이브 파일 접근 불가)
  2. Access Token은 **메모리(JS 변수)에만 보관** (`localStorage` / `sessionStorage` 저장 금지)
  3. Cloudflare Pages `_headers` 파일로 엄격한 **CSP(Content-Security-Policy)** 적용
  4. 사용자 입력값 렌더링 시 **XSS 방어(이스케이프/Sanitize)** 필수
  5. 배포 초기에는 Google Cloud OAuth 동의 화면을 **Testing(테스트) 모드**로 두고 허용된 지인(Test Users)만 접근 허용
  6. 동시 수정 충돌 방지를 위해 Google Drive 파일의 `modifiedTime` 비교 및 경고 처리 + 수동 JSON 내보내기/불러오기 백업 유지

---

## 3. 참고 자료 및 연동 현황
- **기존 기획서:** `docs/PLAN.md`
- **Google Drive 업로드된 기획서:**
  - 계정: `ybwo2080@gmail.com` (`gdrive` 플러그인 연동 완료)
  - File ID: `1cqgB4Km01qsGx1I_Wj8MKuVk1P6Cepj9`
  - URL: https://docs.google.com/document/d/1cqgB4Km01qsGx1I_Wj8MKuVk1P6Cepj9/edit?usp=drivesdk&ouid=111541052890740513210&rtpof=true&sd=true
  - *참고:* `PLAN.md` 수정 시 `gdrive mutate update 1cqgB4Km01qsGx1I_Wj8MKuVk1P6Cepj9 ...` 로 기존 문서를 덮어쓰기 업데이트할 것.
- **참고 원본 HTML:**
  - `/Users/bottlewoo/.gemini/antigravity/brain/a928032e-0476-4089-b26b-da9062b213e0/.user_uploaded/media_1796868929450_50c91ea2.html`
  - 기존 저장 방식: `localStorage` 키 `planner2027.v1` + JSON 내보내기/불러오기

---

## 4. 확정된 사용자 결정 사항
1. **기능/탭 구성 (6개 탭 + 상단 공통 UI):**
   - 탭: `오늘` · `캘린더` · `대학 시간표` · `강의노트(필기 지원)` · `가계부` · `피드백`
   - 삭제: 트래커(물/기분/에너지 포함), 자기관리, 습관, 장보기·식단, 나의 원칙
   - 신설/개선: 투두 리스트 기반 계획 진행률(%), 오늘↔캘린더 양방향 일정 자동 연동, 상단 피드백 퀵 버튼, 오른쪽 상단 프로필, 로그인 및 개발자(관리자) 모드
2. **디자인 스타일:** 기존 골드·네이비 스타일에서 모던 미니멀 디자인(라이트/다크 모드 지원, PC·태블릿·모바일 반응형)으로 전면 개편
3. **프론트엔드 기술 스택:** **Vite + React + TypeScript** (장기 유지보수, Canvas 필기 및 양방향 상태 관리 최적화)

---

## 5. 다음 진행 단계 (Next Steps)
1. ~~사용자로부터 기능/디자인/기술 스택 요구사항 확인~~ ✅
2. ~~확인된 요구사항을 반영해 `docs/PLAN.md` 업데이트~~ ✅
3. ~~구체적인 기술 설계서인 `docs/DESIGN.md` 작성~~ ✅
4. 업데이트된 `PLAN.md`와 새 `DESIGN.md`를 **Google Drive에 동기화(업데이트/업로드)**
5. 설계 승인 후 `/Users/bottlewoo/Desktop/planner`에서 실제 구현 시작 (Vite + React + TS 초기화)
