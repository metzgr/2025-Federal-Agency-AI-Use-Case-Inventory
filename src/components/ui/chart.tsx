import * as React from "react"
import { Tooltip } from "recharts"

import { cn } from "@/lib/utils"

export type ChartConfig = Record<
  string,
  {
    label?: React.ReactNode
    color?: string
  }
>

type ChartContainerProps = React.ComponentProps<"div"> & {
  config: ChartConfig
  children: React.ReactElement
}

function ChartContainer({
  config,
  className,
  children,
  style,
  ...props
}: ChartContainerProps) {
  const cssVars = Object.entries(config).reduce<React.CSSProperties & Record<string, string>>(
    (vars, [key, item]) => {
      if (item.color) {
        vars[`--color-${key}`] = item.color
      }
      return vars
    },
    {},
  )

  return (
    <div
      className={cn(
        "flex h-[220px] w-full justify-center text-xs [&_.recharts-sector:focus]:outline-none",
        className,
      )}
      style={{ ...cssVars, ...style }}
      {...props}
    >
      {children}
    </div>
  )
}

function ChartTooltip(props: React.ComponentProps<typeof Tooltip>) {
  return <Tooltip {...props} />
}

type ChartTooltipPayload = {
  name?: string | number
  value?: string | number
  color?: string
  payload?: {
    fill?: string
  }
}

function ChartTooltipContent({
  active,
  payload,
}: {
  active?: boolean
  payload?: ChartTooltipPayload[]
}) {
  if (!active || !payload?.length) {
    return null
  }

  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <div className="flex flex-col gap-1">
        {payload.map((item) => (
          <div key={`${item.name}-${item.value}`} className="flex items-center gap-2">
            <span
              className="size-2 rounded-full"
              style={{ background: item.payload?.fill ?? item.color }}
            />
            <span className="text-muted-foreground">{item.name}</span>
            <span className="font-medium">{Number(item.value).toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export { ChartContainer, ChartTooltip, ChartTooltipContent }
