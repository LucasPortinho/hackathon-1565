import Auth from "../../screens/Auth";
import SimulationShell from "../../lib/SimulationShell";

export const metadata = { title: "Emprio — Entrar" };

export default function Page() {
  return (
    <SimulationShell className="pg-auth" notice={<><b>Demonstração:</b> o login é simulado. Nenhum SMS é enviado e nenhuma conta é criada. Não use dados ou senhas reais.</>}>
      <Auth />
    </SimulationShell>
  );
}
