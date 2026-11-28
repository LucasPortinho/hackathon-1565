// Marca: o Pão de Açúcar e o bondinho. É o fio condutor visual da página.
export default function Logo({ size = 28, bg = "#E4572E", fg = "#FFFFFF" }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill={bg} />
      <path d="M4.9 21.4C5.8 17.5 7.3 14.6 9.3 14.6C11.2 14.6 12.6 16.4 13.4 17.9L9.4 21.4Z" fill={fg} />
      <path d="M10.6 21.4C12 20.2 13.6 17.9 16.3 17.4C17.2 17.2 17.6 16.8 17.9 15.8C18.7 12.4 19.6 9.2 21.7 9.2C24.2 9.2 26.1 14.2 27 21.4Z" fill={fg} />
      <path d="M3.6 22.7H28.4" stroke={fg} strokeWidth=".8" strokeLinecap="round" />
      <path d="M9.9 14.5L20.6 9.5M15.2 12.1v1.1" stroke={fg} strokeWidth=".45" />
      <rect x="14.05" y="13.25" width="2.3" height="1.85" rx=".55" fill="none" stroke={fg} strokeWidth=".5" />
    </svg>
  );
}
