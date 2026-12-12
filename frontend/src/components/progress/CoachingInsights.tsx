import type {
  CoachingInsight,
  CoachingInsightType,
} from "../../utils/coachingInsights";

import "./CoachingInsights.css";

interface Props {
  insights: CoachingInsight[];
}

const typeLabels: Record<CoachingInsightType, string> = {
  record: "Personal Record",
  improvement: "Improvement",
  consistency: "Consistency",
  observation: "Training Observation",
};

export default function CoachingInsights({
  insights,
}: Props) {
  return (
    <section
      className="coaching-insights"
      aria-labelledby="coaching-insights-heading"
    >
      <h2 id="coaching-insights-heading">
        Your Training Insights
      </h2>

      <p>
        Feedback based on your recorded workout
        performance and weekly goals.
      </p>

      <div className="coaching-insights-grid">
        {insights.map((insight) => (
          <article
            key={insight.id}
            className="coaching-insight-card"
            data-type={insight.type}
          >
            <span className="coaching-insight-type">
              {typeLabels[insight.type]}
            </span>

            <h3>{insight.title}</h3>

            <p>{insight.message}</p>
          </article>
        ))}
      </div>

      <p className="coaching-insights-disclaimer">
        Insights summarize logged activity and do
        not evaluate exercise technique or medical safety.
      </p>
    </section>
  );
}
