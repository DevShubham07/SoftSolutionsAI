import { Cloud, GitBranch, KeyRound, LifeBuoy, ShieldCheck } from "lucide-react";
import { Eyebrow, TwoTone } from "@/components/ui/type";
import { ExplodedStack } from "./stack";

const CLAIMS = [
  { icon: GitBranch, title: "Code in your GitHub", line: "Every commit lands in a repository you own, from the first day." },
  { icon: Cloud, title: "Data stays in your cloud", line: "Your database runs in your own cloud account, not ours." },
  { icon: KeyRound, title: "Role-based access", line: "Staff see only what their role needs. You decide who gets in." },
  { icon: ShieldCheck, title: "Staging before production", line: "Every change goes to a staging URL you can open before customers see it." },
  { icon: LifeBuoy, title: "Supported by the team that built it", line: "WhatsApp the engineer who wrote it. No tickets, no account managers." },
];

/** H9 — ownership is the real worry for a small business, so it gets the second Night band. */
export function Ownership() {
  return (
    <section id="own" className="band-y overflow-x-clip bg-night text-night-mute">
      <div className="shell grid gap-10 lg:grid-cols-2 lg:gap-x-16 lg:gap-y-10">
        <div className="lg:col-start-2 lg:row-start-1 lg:self-end">
          <Eyebrow className="text-night-mute">You own it</Eyebrow>
          <TwoTone tone="night" first="Your code." second="Your cloud." className="mt-4" />
          <p className="t-body mt-5 max-w-[32rem]">
            Everything we build runs in accounts you control. If we parted ways tomorrow, you would keep every layer of
            it.
          </p>
        </div>

        <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center">
          <ExplodedStack />
        </div>

        <ul className="border-t border-night-line lg:col-start-2 lg:row-start-2 lg:self-start">
          {CLAIMS.map(({ icon: Icon, title, line }) => (
            <li key={title} className="flex gap-4 border-b border-night-line py-5">
              <Icon className="mt-0.5 size-5 shrink-0 text-paper" strokeWidth={1.5} aria-hidden />
              <div>
                <p className="text-[17px] leading-snug text-paper">{title}</p>
                <p className="mt-1 text-[15px] leading-snug">{line}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
