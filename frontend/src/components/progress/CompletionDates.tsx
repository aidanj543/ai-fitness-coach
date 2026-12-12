const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export default function CompletionDates({ timestamps }: { timestamps: string[] }) {
  // Multiple workouts on the same local day share one chart label.
  const dates = new Map<string, string>();
  for (const timestamp of timestamps) {
    const label = dateFormatter.format(new Date(timestamp));
    if (!dates.has(label)) dates.set(label, timestamp);
  }

  return (
    <>
      {Array.from(dates, ([label, timestamp]) => (
        <time key={label} dateTime={timestamp}>{label}</time>
      ))}
    </>
  );
}
