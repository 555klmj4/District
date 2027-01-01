import { PageShell } from "@/components/layout/PageShell";
import { RecommendationChat } from "@/components/recommendation/RecommendationChat";
import { AiPickGate } from "@/components/recommendation/AiPickGate";

export default function RecommendPage() {
  return (
    <PageShell titleKey="nav_ai_pick">
      <AiPickGate>
        <RecommendationChat />
      </AiPickGate>
    </PageShell>
  );
}
