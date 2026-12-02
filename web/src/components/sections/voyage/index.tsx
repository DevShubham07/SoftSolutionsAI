import { VoyageDesktop } from "./voyage-desktop";
import { VoyageStack } from "./voyage-stack";

/** S2: the nine sites. Desktop = sticky index + live stage; phone/tablet = pinned poster stack. */
export function Voyage() {
  return (
    <section aria-labelledby="voyage-title" className="pb-12 md:pb-[72px]">
      <h2 id="voyage-title" className="sr-only">
        The work, one stop at a time.
      </h2>
      <div className="shell">
        <div className="hidden lg:block">
          <VoyageDesktop />
        </div>
        <div className="lg:hidden">
          <VoyageStack />
        </div>
      </div>
    </section>
  );
}
