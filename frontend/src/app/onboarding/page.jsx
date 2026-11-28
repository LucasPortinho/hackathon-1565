import Onboarding from "../../screens/Onboarding";
import SimulationShell from "../../lib/SimulationShell";

export const metadata = { title: "Emprio — Primeiros passos" };

export default function Page() {
  return (
    <SimulationShell notice={<><b>Demonstração:</b> nada é salvo e a busca do CNPJ é simulada. Não use dados reais.</>}>
      <Onboarding />
    </SimulationShell>
  );
}
