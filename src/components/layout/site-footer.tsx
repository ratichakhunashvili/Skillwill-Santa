/* eslint-disable @next/next/no-img-element -- the official college logo is a static, pre-sized PNG */
import { ka } from "@/i18n/ka";

/**
 * Institutional credit: the official college artwork (white on dark) sits on a plum ink field with its own
 * clear space (one logo mark, 36 px, on every side), separate from the Skillwill Santa signature.
 * Bottom padding leaves room for the phone tab bar.
 */
export function SiteFooter() {
  return (
    <footer className="on-ink mt-10 bg-plum text-paper">
      <div className="mx-auto w-full max-w-4xl px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-6 md:pb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="p-9">
            <img
              src="/brand/main-logo.png"
              alt={ka.footer.collegeAlt}
              width={3860}
              height={851}
              style={{ width: 180, height: "auto" }}
            />
          </div>
          <p className="text-meta text-paper/80 sm:max-w-xs sm:text-right">{ka.footer.credit}</p>
        </div>
      </div>
    </footer>
  );
}
