import { cn } from '../../lib/cn.js'

export function Card({ className, ...props }) {
  return (
    <div
      className={cn('ui-card', className)}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }) {
  return <div className={cn('ui-card__header', className)} {...props} />
}

export function CardTitle({ className, ...props }) {
  return <h2 className={cn('text-base font-semibold tracking-tight text-slate-800', className)} {...props} />
}

export function CardContent({ className, ...props }) {
  return <div className={cn('ui-card__body', className)} {...props} />
}
