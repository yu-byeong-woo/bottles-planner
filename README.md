# Planner — 개인·소수 공유용 장기 웹 플래너 (BYOS)

> **서버·DB 유지비 0원**, **운영자 DB 저장 용량 0바이트**, **5~10년 장기 보관 및 PC·태블릿·모바일 실시간 동기화**를 목표로 설계한 **BYOS(Bring Your Own Storage)** 기반 웹 플래너입니다.

---

## 주요 기능

- **오늘 (메인 대시보드)**
  - **투두 리스트 + 일정 기반 진행률(%) 도넛 차트**
  - **오늘 ↔ 캘린더 양방향 자동 연동:** `오늘`에서 일정을 추가/수정/삭제하면 `캘린더`에 즉시 반영되고, `캘린더`에서 수정해도 `오늘` 해당 날짜에 자동 연동됩니다.
  - 다가오는 일정(7일), 오늘의 대학 시간표 요약, 일일 메모
- **캘린더**
  - 월간 달력 + 한국 공휴일(2026~2027) 자동 표시 + 일별 일정 관리
- **대학 시간표**
  - 학기별 주간 시간표 관리(월~토, 교시/시간 블록, 과목 색상, 교수/강의실)
- **강의노트 (실제 필기 지원)**
  - 키보드 텍스트 노트 + `Pointer Events` 기반 HTML5 Canvas 필기(펜·형광펜·지우개·색상·굵기·실행 취소)
  - 로딩 속도 유지를 위해 노트별 개별 파일(`note-<id>.json`)로 분리 저장
- **가계부**
  - 월별 수입 / 고정 지출 / 변동 지출 / 카테고리별 지출 비율 통계
- **피드백 & 개발자(관리자) 모드**
  - 상단 헤더 고정 `피드백` 버튼 및 전용 탭
  - 우측 상단 Google 프로필 아바타 및 지정된 개발자 계정 로그인 시 `DEV` 콘솔(Drive 파일/동기화 로그/피드백 관리함) 활성화

---

## 보안 및 데이터 관리

- **최소 권한 저장소 (`drive.appdata`):** 사용자의 일반 Google Drive 파일에는 접근할 수 없으며 앱 전용 숨김 폴더만 사용합니다.
- **토큰 메모리 보관:** Google Access Token은 `localStorage`/`sessionStorage`에 저장하지 않고 JS 메모리 변수에만 보관합니다.
- **고유 ID · 비밀번호 암호화:**
  - 사용자 고유 ID(`sub`) 및 개발자 이메일은 평문 대신 **SHA-256 단방향 해시**로 비교/보관합니다.
  - 로컬 잠금 비밀번호 설정 시 **PBKDF2(120,000회, Salt)**로 검증하며, 로컬 캐시 및 암호화 백업은 **AES-256-GCM**으로 암호화됩니다.
- **CSP 보안 헤더:** `public/_headers`를 통해 Cloudflare Pages 배포 시 Google 공식 도메인 외 외부 스크립트·연결을 차단합니다.
- **구버전 백업 호환:** 기존 단일 HTML 플래너(`planner2027.v1`) 백업 JSON 파일 불러오기 및 자동 마이그레이션을 지원합니다.

---

## 로컬 실행 방법

### 1. 프론트엔드 (React + Vite)
1. 의존성 설치
   ```bash
   npm install
   ```
2. 환경변수 설정 (`.env.example`을 복사해 `.env.local` 생성 — `.env.local`은 Git에 커밋되지 않습니다)
   ```bash
   cp .env.example .env.local
   ```
   - `VITE_GOOGLE_CLIENT_ID`: Google Cloud Console에서 발급받은 웹 OAuth 클라이언트 ID
   - `VITE_DEV_EMAIL_HASH`: 개발자 이메일의 SHA-256 해시 (`printf 'email@example.com' | shasum -a 256`)
   - `VITE_BACKEND_URL`: Spring Boot 백엔드 주소 (로컬 개발 시 `http://localhost:8080`)
3. 개발 서버 실행
   ```bash
   npm run dev
   ```
4. 프로덕션 빌드 확인
   ```bash
   npm run build
   ```

### 2. 백엔드 (Spring Boot — 하이브리드 피드백/관리자 API)
> **참고:** Java 21(JDK)이 설치되어 있어야 실행할 수 있습니다. (개인 일정·시간표·필기·가계부는 백엔드 없이도 Google Drive로 정상 동작합니다.)

```bash
cd backend
APP_DEV_EMAIL_HASH=<개발자_이메일_SHA256_해시> ./gradlew bootRun
```
- `GET /api/health` — 서버 상태 확인
- `POST /api/feedback` — 피드백 접수 (H2 DB 저장)
- `GET /api/admin/feedback` — 개발자(Google OAuth 토큰 서버 검증) 전용 피드백 목록 조회
- `PATCH /api/admin/feedback/{id}` — 개발자 전용 피드백 상태 변경

---

## Cloudflare Pages 배포 방법

1. Cloudflare Pages에서 이 GitHub 저장소 연결
2. 빌드 설정:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Cloudflare Pages 환경변수에 `VITE_GOOGLE_CLIENT_ID`, `VITE_DEV_EMAIL_HASH` 등록
4. Google Cloud Console → `승인된 자바스크립트 원본`에 배포된 `https://<project>.pages.dev` URL 추가

---

## 관련 문서
- [기획서 (`docs/PLAN.md`)](docs/PLAN.md)
- [기술 설계서 (`docs/DESIGN.md`)](docs/DESIGN.md)
- [프로젝트 컨텍스트 (`docs/CONTEXT.md`)](docs/CONTEXT.md)
