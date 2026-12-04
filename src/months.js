// 달별 텍스트. keyword·text = 손글씨 정본 (design-overview §2-2) — 문장 수정 금지.
// stage·hint = design-works §2 요약 (작품 구현 때 각 mXX가 다듬는다)
// algo = 카드 "알고리즘 · …" 줄 = design-works/algorithms.md 월별 배정 + §배치 3 변경 (수업 사이트 카드 영문명 그대로, 주 · 보조)

export const MONTHS = Object.freeze([
  { month: 3, keyword: '설렘', stage: '파종',
    text: '새 프로젝트나 새 학기의 씨앗을 심어서 막연하게 긍정적인 느낌',
    hint: '밭을 클릭해 씨앗을 심어 보세요.',
    algo: 'L-System · Curl Noise' },
  { month: 4, keyword: '공허함', stage: '돌보지 못한 어린 나무',
    text: '중간고사 기간과 겹치면서 팀원과 내가 피곤해지고 작업 속도도 느려져서 프로젝트 관리를 못함',
    hint: '랜턴에 마우스를 올려 보세요.',
    algo: 'L-System · Random Walk' },
  { month: 5, keyword: '인내의 시간', stage: '김매기·가뭄',
    text: '팀원 일정 관리와 프로젝트 운영에 있어서 자기 자신의 한계가 보여서 급한 일들만 우선 처리하고 넘기는 기억',
    hint: '붉은 꽃이 핀 덩굴을 끊어 보세요.',
    algo: 'Differential Growth · Cellular Automata' },
  { month: 6, keyword: '열의', stage: '한여름 노동',
    text: '단기간에 다량의 작업을 끝내고 방학이 오기 전에 버그 수정 및 아트 디렉팅도 같이 진행. 열정이 넘쳐서 1.5시간 자고 일어나서 작업함',
    hint: '나무를 누르고 있어 보세요.',
    algo: 'Space Colonization · Particle System' },
  { month: 9, keyword: '고뇌', stage: '혼자 짓는 넓은 농사',
    text: '2학기가 시작되었지만 설렘은 없고 팀 프로젝트를 빨리 끝내고 싶었음. 광활한 대지에 혼자 농사짓는 기분',
    hint: '클릭할 때마다 고랑을 이어 냅니다.',
    algo: 'Fractal Brownian Motion + Flow Field · TSP Art' },
  { month: 10, keyword: '해탈', stage: '휴경',
    text: '개발과 필요한 아트 에셋은 점점 늘어나는데 진전이 없어서 프로젝트 중단',
    hint: '길게 눌러 놓아주세요.',
    algo: 'Boids / Flocking · Easing & Interpolation' },
  { month: 11, keyword: '쇄신', stage: '갈아엎기·새 밭',
    text: '프로젝트를 정리하고 새로운 프로젝트를 기획. 새롭게 시작해서 이전 프로젝트는 아깝지만 버림',
    hint: '클릭해서 밭을 갈아엎으세요.',
    algo: 'Wave Function Collapse · Voronoi Diagram' },
  { month: 12, keyword: '여명', stage: '겨울 새벽 작은 새 밭',
    text: '새 프로젝트는 팀원이 줄었기 때문에 할 일은 늘었지만 개발 항목도 줄어서 실질적 진행 속도는 빨라짐',
    hint: '마우스를 위로 올려 해를 띄우세요.',
    algo: 'Reaction-Diffusion · Shape Morphing' },
]);

export function monthInfo(month) {
  return MONTHS.find((m) => m.month === month);
}
