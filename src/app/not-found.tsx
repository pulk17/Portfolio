import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-5 py-24 text-center">
      <div className="hud-label mb-6">order status</div>
      <h1
        className="text-[clamp(3rem,10vw,7rem)] leading-none font-semibold tracking-tight text-ask glow-ask"
        style={{ fontFamily: "var(--font-display)" }}
      >
        404
      </h1>
      <div className="mt-8 border border-line bg-panel/60 p-6 text-left font-mono text-[13px] leading-relaxed">
        <div className="text-dim">
          <span className="text-graphite">order_id : </span>this URL
        </div>
        <div className="text-dim">
          <span className="text-graphite">status&nbsp;&nbsp; : </span>
          <span className="text-ask">acknowledged, never executed</span>
        </div>
        <div className="text-dim">
          <span className="text-graphite">reason&nbsp;&nbsp; : </span>no liquidity at this address
        </div>
        <div className="text-dim">
          <span className="text-graphite">action&nbsp;&nbsp; : </span>
          <Link href="/" className="text-signal underline underline-offset-4">
            route back to the book →
          </Link>
        </div>
      </div>
      <p className="mt-8 font-mono text-[11px] text-graphite">
        p99.9 case reached. it happens. that&apos;s why we measure it.
      </p>
    </main>
  );
}
