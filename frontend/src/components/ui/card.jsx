import { cn } from '../../lib/cn.js'

export function Card({ className, ...props }) {
  return (
    <div
      className={cn('min-w-0 rounded-xl border border-[#E2E8F0] bg-white text-[#1E293B]', className)}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }) {
  return <div className={cn('p-6 pb-2', className)} {...props} />
}

export function CardTitle({ className, ...props }) {
  return <h2 className={cn('m-0 text-sm font-semibold text-[#00592D]', className)} {...props} />
}

export function CardContent({ className, ...props }) {
  return <div className={cn('p-6 pt-2', className)} {...props} />
}
