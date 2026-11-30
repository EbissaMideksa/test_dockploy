interface RatingStarsProps {
  rating: number
  count?: number
  size?: "sm" | "md"
}

export function RatingStars({ rating, count, size = "sm" }: RatingStarsProps) {
  const rounded = Math.round(rating)
  const dim = size === "md" ? "h-5 w-5" : "h-4 w-4"
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <svg
            key={i}
            viewBox="0 0 20 20"
            className={`${dim} ${i <= rounded ? "text-amber-400" : "text-muted-foreground/30"}`}
            fill="currentColor"
          >
            <path d="M10 1.5l2.6 5.27 5.82.85-4.21 4.1.99 5.79L10 14.79l-5.2 2.73.99-5.79L1.58 7.62l5.82-.85L10 1.5z" />
          </svg>
        ))}
      </span>
      {typeof count === "number" && (
        <span className="text-xs text-muted-foreground">({count})</span>
      )}
    </span>
  )
}