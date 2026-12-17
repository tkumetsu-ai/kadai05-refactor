// ロゴの絵
export function LogoMark() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="24" fill="#ffd55c" />
      <path transform="rotate(45 24 24)" fill="#27405e" d="M24 8c-1.7 0-2.8 1.9-2.800 4.200V19L9.500 26.200v3.600l11.700-3.500v6.500l-3.700 2.800v2.900L24 36.700l6.500 1.800v-2.900l-3.700-2.800v-6.500l11.700 3.500v-3.600L26.800 19v-6.800C26.800 9.900 25.700 8 24 8z" />
    </svg>
  );
}

// 画面の左上に出すロゴ
export function Brand() {
  return (
    <strong className="brand">
      <LogoMark />
      Tour Planner
    </strong>
  );
}
