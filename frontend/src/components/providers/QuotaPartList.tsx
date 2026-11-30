import type { QuotaPart } from "@/lib/accountCardPolicy"
import { cn } from "@/lib/utils"

function Meter({ percent, thick = false }: { percent: number; thick?: boolean }) {
  return (
    <div className={cn("overflow-hidden rounded-full bg-jn-track", thick ? "h-[5px]" : "h-[3px]")}>
      <div
        className={cn("motion-quota-bar h-full rounded-full", percent <= 15 ? "bg-jn-warning" : thick ? "bg-jn-primary" : "bg-jn-primary/70")}
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}

const tooltip = (part: QuotaPart) =>
  [part.label, part.ends, part.calculated ? "剩余由总额度减已用额度计算" : null].filter(Boolean).join("\n")

/** 账号卡背面「细分额度」：逐包 / 逐项列出剩余与总量，数值缺失显示「—」，不推算。截止时间放在悬停提示里。 */
export function QuotaPartList({ parts }: { parts: readonly QuotaPart[] }) {
  return (
    <div className="flex flex-col gap-1.5" data-quota-parts>
      <div className="flex items-center gap-1.5 text-[9.5px] font-semibold text-jn-text-3">
        <span>细分额度</span>
        <span className="tnum">· {parts.length} 项</span>
        <span className="h-px flex-1 bg-jn-line" />
      </div>
      {parts.map((part) => (
        <div key={part.key} title={tooltip(part)} className="flex min-w-0 flex-col gap-[3px] rounded-[9px] bg-jn-surface px-2 py-1.5">
          <div className="flex min-w-0 items-baseline justify-between gap-2 text-[10.5px]">
            <span className="min-w-0 truncate font-medium text-jn-text-2">{part.label}</span>
            <span className="tnum shrink-0 font-mono text-[10px] text-jn-text-3">
              <b className={cn("font-bold", part.remaining || part.unlimited ? "text-jn-text" : "text-jn-text-3")}>
                {part.unlimited ? "不限量" : (part.remaining ?? "—")}
              </b>
              {!part.unlimited && <> / {part.total ?? "—"}</>}
              {part.unit && !part.unlimited && <span className="ml-0.5">{part.unit}</span>}
              {part.calculated && <span className="ml-0.5 font-sans">（计算）</span>}
            </span>
          </div>
          {part.remainingPercent !== null && <Meter percent={part.remainingPercent} />}
        </div>
      ))}
    </div>
  )
}

function Figure({ label, value, unit, strong = false }: { label: string; value: string | null; unit: string; strong?: boolean }) {
  return (
    <span className="flex min-w-0 flex-col">
      <span className="text-[10.5px] text-jn-text-3">{label}</span>
      <span className={cn("tnum truncate font-mono text-[12px]", strong ? "font-bold text-jn-text" : "font-medium text-jn-text-2", value === null && "text-jn-text-3")}>
        {value ?? "—"}{value !== null && unit ? <span className="ml-0.5 text-[10.5px] font-normal text-jn-text-3">{unit}</span> : null}
      </span>
    </span>
  )
}

/** 「账号详情」弹窗里的完整额度明细：每项剩余 / 已用 / 总量、剩余占比与截止时间。 */
export function QuotaPartDetails({ parts }: { parts: readonly QuotaPart[] }) {
  return (
    <section className="flex flex-col gap-2" data-quota-part-details>
      <div className="flex items-center gap-2 text-[12px] font-semibold text-jn-text">
        <span>额度明细</span>
        <span className="tnum text-[11px] font-medium text-jn-text-3">{parts.length} 项</span>
        <span className="h-px flex-1 bg-jn-line" />
      </div>
      {parts.map((part) => (
        <div key={part.key} className="flex min-w-0 flex-col gap-2 rounded-[12px] border border-jn-line bg-jn-well px-3 py-2.5">
          <div className="flex min-w-0 items-center justify-between gap-3">
            <span className="min-w-0 break-all text-[12.5px] font-semibold text-jn-text">{part.label}</span>
            <span className="tnum shrink-0 font-mono text-[11px] font-bold text-jn-primary-ink">
              {part.unlimited ? "不限量" : part.remainingPercent !== null ? `剩余 ${Math.round(part.remainingPercent)}%` : ""}
            </span>
          </div>
          {part.remainingPercent !== null && <Meter percent={part.remainingPercent} thick />}
          <div className="grid grid-cols-3 gap-2">
            <Figure label={part.calculated ? "剩余（计算）" : "剩余"} value={part.unlimited ? "不限量" : part.remaining} unit={part.unlimited ? "" : part.unit} strong />
            <Figure label="已用" value={part.used} unit={part.unit} />
            <Figure label="总量" value={part.total} unit={part.unlimited ? "" : part.unit} />
          </div>
          <span className={cn("text-[11px]", part.ended ? "text-jn-danger" : "text-jn-text-3")}>
            {part.ends ? `${part.ends}${part.ended ? "（已过，等待刷新）" : ""}` : "来源未提供截止时间"}
          </span>
        </div>
      ))}
    </section>
  )
}
