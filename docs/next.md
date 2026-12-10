# 다음 작업 인수인계 문서 (`docs/next.md`)

> 새 채팅에서 작업을 이어갈 때 `docs/PLAN.md`, `docs/DESIGN.md`, `docs/CONTEXT.md`와 함께 이 문서를 참고하세요.

---

## 1. 현재까지 완료된 상태 (Done)

- **GitHub 저장소 연결 및 푸시 완료:** `https://github.com/yu-byeong-woo/bottles-planner` (`main` 브랜치)
- **프론트엔드 (`src/`, Vite + React + TypeScript):**
  - 6개 핵심 탭 구현: `오늘`, `캘린더`, `시간표`(대학 시간표), `강의노트`(HTML5 Canvas 필기 + 텍스트), `가계부`, `피드백`
  - 상단 공통 UI: 우측 상단 Google 프로필 아바타/드롭다운, 고정 `피드백` 퀵 버튼, `설정 · 백업` 모달, 개발자(`DEV`) 콘솔 모달
  - `오늘` ↔ `캘린더` 양방향 자동 연동 (`yearData.events` 단일 소스)
  - 투두 리스트 + 일정 기반 진행률 도넛 차트
  - Google Drive(`appDataFolder`) 2.5초 디바운싱 자동 동기화 + `modifiedTime` 충돌 감지/해결 모달
  - PWA 매니페스트 및 아이콘(`public/icons/icon.svg`)
- **보안 & 암호화 (`src/services/crypto.ts`, `auth.ts`, `public/_headers`):**
  - `.env.local`에 `VITE_GOOGLE_CLIENT_ID`, `VITE_DEV_EMAIL_HASH`, `VITE_BACKEND_URL` 분리 (`.gitignore` 제외 확인 완료)
  - Access Token 메모리 전용 보관, 사용자 고유 ID/개발자 이메일 `SHA-256` 해시 비교
  - 로컬 잠금 비밀번호 설정 시 `PBKDF2`(120,000회) 검증 및 `AES-256-GCM` 로컬 캐시/백업 암호화 지원
  - 구버전 `2027플래너.html` (`planner2027.v1`) 백업 파일 호환 마이그레이션
- **백엔드 (`backend/`, Spring Boot 3.4 + Java 21 + H2 DB):**
  - 피드백 저장/조회/상태변경 API (`/api/health`, `/api/feedback`, `/api/admin/feedback`)
  - Google Access Token 서버 측 검증 및 개발자 이메일 해시 2차 검증 (`GoogleAuthService.java`)
  - 로컬 `gradle bootRun` 실행 확인 완료

---

## 2. 다음 채팅에서 이어서 할 작업 (Next Steps)

### Step 1. 로컬 풀스택 실사용 테스트 & 디자인/UX 다듬기 (배포 전)
1. 로컬 실행:
   - 프론트: `cd ~/Desktop/planner && npm run dev` (`http://localhost:5173`)
   - 백엔드: `cd ~/Desktop/planner/backend && APP_DEV_EMAIL_HASH=e01824f717f42fcfce73831a428db1cf36b887b58942a1d2887ecafe4dcea992 gradle bootRun --no-daemon`
2. 테스트 및 개선 포인트 점검:
   - `ybwo2080@gmail.com` Google 로그인 → `DEV` 배지, `appDataFolder` 자동 동기화 동작 확인
   - `피드백` 탭 작성 → Spring Boot H2 DB 저장 및 개발자 관리함 상태 변경 확인
   - `오늘` / `캘린더` / `시간표` / `강의노트` 필기 UX 및 모바일 화면 레이아웃 다듬기
   - *(필요 시 수정 후 매번 `npm run build` 확인 + GitHub 커밋/푸시)*

### Step 2. 기획서/설계서 Google Drive 동기화
- 업데이트된 `docs/PLAN.md` 및 `docs/DESIGN.md`를 `docs/CONTEXT.md`에 기록된 Google Drive 문서(`1cqgB4Km01qsGx1I_Wj8MKuVk1P6Cepj9`)에 동기화

### Step 3. 프로덕션 배포 (준비가 끝난 후)
1. **Cloudflare Pages 배포 (프론트엔드):**
   - GitHub `bottles-planner` 연결 (`npm run build`, 출력 폴더 `dist`)
   - 환경변수 등록: `VITE_GOOGLE_CLIENT_ID`, `VITE_DEV_EMAIL_HASH`, (백엔드 배포 시 `VITE_BACKEND_URL`)
2. **Google Cloud Console 설정 추가:**
   - `승인된 자바스크립트 원본`에 배포된 `https://<project>.pages.dev` 추가
   - `테스트 사용자`에 초대할 지인 이메일 추가
3. **백엔드 배포 시 추가 설정:**
   - `APP_CORS_ORIGINS`에 배포된 Cloudflare Pages URL 추가
   - `public/_headers`의 `Content-Security-Policy` `connect-src`에 배포된 백엔드 도메인 추가

---

## 3. 새 채팅 시작 시 추천 첫 마디
> `docs/next.md`랑 `docs/DESIGN.md` 읽고 이어서 진행하자. (디자인/기능 다듬기부터 하자)
