interface Props {
  percent: string | null;
  over: boolean;
}

export default function BudgetBar({ percent, over }: Props) {
  // display only; a 0 budget that has spending (percent null) shows a full bar
  const value = over && percent === null ? 100 : Number(percent ?? 0);
  const color = over ? "bg-danger" : value >= 80 ? "bg-accent" : "bg-primary";
  return (
    <div className="h-3 overflow-hidden rounded-full bg-surface-raised">
      <div className={`h-full ${color}`} style={{ width: `${Math.min(value, 100)}%` }} />
    </div>
  );
}