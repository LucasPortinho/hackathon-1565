import Assistant from "../../screens/Assistant";

export const metadata = { title: "Emprio — Assistente" };

const TELAS = ["pendencias", "avisos", "calendario", "notas", "das", "dinheiro", "documentos", "servicos", "ajuda", "conversas", "perfil", "config"];

export default async function Page({ searchParams }) {
  const { tela } = await searchParams;
  const start = TELAS.includes(tela) ? tela : "chat";
  return <Assistant key={start} start={start} />;
}
