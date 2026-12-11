export interface QuickSiteItem {
  key: string;
  label: string;
  url: string;
  desc: string;
  cls: string;
}

export const QUICK_SITES: QuickSiteItem[] = [
  {
    key: '학교',
    label: '학교',
    url: 'https://www.wku.ac.kr',
    desc: '원광대학교 메인 홈페이지',
    cls: 'school',
  },
  {
    key: '와플i',
    label: '와플i',
    url: 'https://lxp.wku.ac.kr/home/view/std/dashBoard',
    desc: '원광대 LXP 와플i (팝업 허용)',
    cls: 'waffle',
  },
  {
    key: '구글',
    label: '구글',
    url: 'https://www.google.com',
    desc: 'Google 검색',
    cls: 'google',
  },
  {
    key: '인스타',
    label: '인스타',
    url: 'https://www.instagram.com',
    desc: 'Instagram',
    cls: 'insta',
  },
  {
    key: '유튜브',
    label: '유튜브',
    url: 'https://www.youtube.com',
    desc: 'YouTube',
    cls: 'youtube',
  },
];
