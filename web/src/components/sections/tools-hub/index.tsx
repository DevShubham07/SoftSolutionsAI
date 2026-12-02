import { TwoTone } from "@/components/ui/type";
import { HubDiagram } from "./hub";

/** H8 — we plug into what they already use instead of replacing it. */
export function ToolsHub() {
  return (
    <section className="section-y bg-paper">
      <div className="shell">
        <div className="mx-auto max-w-[40rem] text-center">
          <TwoTone first="Your tools stay." second="We connect them." />
          <p className="t-body mt-5 text-graphite">
            Keep WhatsApp, Gmail, Tally and your sheets. We build the layer between them, so orders, invoices and replies
            stop waiting for someone to copy them across.
          </p>
        </div>
        <div className="mt-12 md:mt-16">
          <HubDiagram />
        </div>
      </div>
    </section>
  );
}
