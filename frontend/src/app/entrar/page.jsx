import Auth from "../../screens/Auth";

export const metadata = { title: "Emprio — Entrar" };

export default function Page() {
  return <div className="pg-auth" style={{ display: "flex", justifyContent: "center" }}><Auth /></div>;
}
