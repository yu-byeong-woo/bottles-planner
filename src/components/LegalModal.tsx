import React from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface LegalModalProps {
  open: boolean;
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-box"
        style={{ width: 'min(620px, 100%)', maxHeight: '84vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="card-head">
          <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} />
            개인정보 처리 안내 및 이용약관 (면책)
          </h2>
          <button className="del-btn" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: 14, fontSize: 13.5, lineHeight: 1.65 }}>
          <section>
            <strong style={{ display: 'block', marginBottom: 4 }}>
              1. 개인정보 처리 안내 (BYOS · Zero-DB 원칙)
            </strong>
            <p className="muted" style={{ margin: 0 }}>
              본 서비스는 공용 데이터베이스를 운영하지 않으며, 서버에 사용자의 개인정보·일정·시간표·강의노트·가계부 데이터를 수집하거나 저장하지 않습니다.
              모든 사용자 데이터는 사용자의 브라우저 로컬 캐시 및 사용자가 직접 연동한 <strong>본인 Google Drive 앱 전용 숨김 폴더(appDataFolder)</strong>에만 보관되며, 개발자는 타인의 데이터에 접근하거나 열람할 수 없습니다.
            </p>
          </section>

          <section>
            <strong style={{ display: 'block', marginBottom: 4 }}>
              2. Google OAuth 최소 권한 및 토큰 보안
            </strong>
            <p className="muted" style={{ margin: 0 }}>
              Google 로그인 시 일반 드라이브 파일에는 접근할 수 없는 최소 권한(<code>drive.appdata</code>)만 요청하며, 발급된 Access Token은 브라우저 로컬 스토리지나 쿠키에 저장하지 않고 일시적인 메모리에서만 사용합니다.
            </p>
          </section>

          <section>
            <strong style={{ display: 'block', marginBottom: 4 }}>
              3. 데이터 보관 및 백업 책임 (면책 조항)
            </strong>
            <p className="muted" style={{ margin: 0 }}>
              본 서비스는 무료 개인용 도구로 “있는 그대로(AS-IS)” 제공됩니다. 브라우저 캐시 삭제, 기기 분실, Google 계정 문제, 외부 서비스 장애 등으로 인한 데이터 유실·손상에 대해 개발자는 법적 책임을 지지 않습니다. 중요한 기록은 <strong>설정 · 백업</strong> 메뉴를 통해 주기적으로 JSON 또는 암호화 백업 파일을 내려받아 보관하시기 바랍니다.
            </p>
          </section>

          <section>
            <strong style={{ display: 'block', marginBottom: 4 }}>
              4. 피드백 전송 시 주의사항
            </strong>
            <p className="muted" style={{ margin: 0 }}>
              피드백 탭을 통해 자발적으로 작성해 전송한 의견만 서비스 개선 목적으로 개발자에게 전달됩니다. 피드백 내용에 주민등록번호, 비밀번호, 금융정보 등 민감한 개인정보를 기재하지 마세요.
            </p>
          </section>

          <section>
            <strong style={{ display: 'block', marginBottom: 4 }}>
              5. 외부 데이터 출처 및 링크 면책
            </strong>
            <p className="muted" style={{ margin: 0 }}>
              실시간 날씨 정보는 <strong>Open-Meteo.com (CC-BY 4.0)</strong> 공개 API를 사용하며, 기상 정보의 정확성 및 외부 바로가기 링크(학교·SNS 등)의 콘텐츠·보안에 대해서는 책임지지 않습니다.
            </p>
          </section>

          <section>
            <strong style={{ display: 'block', marginBottom: 4 }}>
              6. 비정상 접근 및 공격 금지
            </strong>
            <p className="muted" style={{ margin: 0 }}>
              자동화 스캐닝, 관리자 엔드포인트 무단 접근 시도, 과도한 요청(스팸/DDoS), 악성 스크립트 삽입 시도는 보안 정책에 따라 자동 차단되며, 보안 모니터링을 위해 비정상 요청 기록이 개발자에게 알림될 수 있습니다.
            </p>
          </section>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
          <button className="btn-primary" onClick={onClose}>
            확인
          </button>
        </div>
      </div>
    </div>
  );
};
