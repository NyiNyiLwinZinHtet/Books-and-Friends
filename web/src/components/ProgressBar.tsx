type Props = {
  completed: number
  total: number
  label?: string
}

export function ProgressBar({ completed, total, label }: Props) {
  const pct = total > 0 ? Math.min(100, Math.round((completed / total) * 100)) : 0

  return (
    <div className="progress-bar">
      {(label || total > 0) && (
        <div className="progress-bar__meta">
          {label && <span className="progress-bar__label">{label}</span>}
          <span className="progress-bar__count">
            {completed} / {total} chapters
          </span>
        </div>
      )}
      <div
        className="progress-bar__track"
        role="progressbar"
        aria-valuenow={completed}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-label={`${completed} of ${total} chapters complete`}
      >
        <div className="progress-bar__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}
