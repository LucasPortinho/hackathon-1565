// Marca: um quadrado laranja cortado pela linha do morro, que sobe num pico e assenta reta.
// Vetor do public/img/icon.png. O primeiro <rect> é o fundo: a navegação da landing troca a cor dele no tema laranja.
export const LOGO_ORANGE = "#CB491A"; // = --e-brand
export const LOGO_LINE = "M0 15.6C3.2 14.6 5.6 9.3 8.7 9.3C11.8 9.3 13.6 18.95 19.5 18.95H32";

export default function Logo({ size = 28, bg = LOGO_ORANGE, fg = "#FFFFFF" }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="7.5" fill={bg} />
      <path d={LOGO_LINE} fill="none" stroke={fg} strokeWidth="1.1" />
    </svg>
  );
}
