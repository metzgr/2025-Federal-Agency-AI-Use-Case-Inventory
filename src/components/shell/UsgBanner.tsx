import { useEffect, useState } from "react";

export function UsgBanner({
  collapseOnPlanScroll = false,
}: {
  collapseOnPlanScroll?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    setCollapsed(false);
    if (!collapseOnPlanScroll) return;

    const updateFromPlanScroll = () => {
      const scrollContainers = document.querySelectorAll<HTMLElement>(
        "[data-plan-profile-scroll]",
      );
      setCollapsed(
        window.scrollY > 8 ||
          Array.from(scrollContainers).some(
            (container) => container.scrollTop > 8,
          ),
      );
    };

    updateFromPlanScroll();
    document.addEventListener("scroll", updateFromPlanScroll, {
      capture: true,
      passive: true,
    });
    window.addEventListener("scroll", updateFromPlanScroll, { passive: true });
    return () => {
      document.removeEventListener("scroll", updateFromPlanScroll, true);
      window.removeEventListener("scroll", updateFromPlanScroll);
    };
  }, [collapseOnPlanScroll]);

  return (
    <div
      data-usg-banner=""
      data-collapsed={collapsed ? "" : undefined}
      className={[
        "shrink-0 overflow-hidden bg-foreground transition-[max-height] duration-150 motion-reduce:transition-none",
        collapsed ? "max-h-0 ease-in" : "max-h-6 ease-out",
      ].join(" ")}
    >
      <div className="h-6 overflow-hidden">
        <aside
          aria-label="Prototype notice"
          aria-hidden={collapsed}
          className="relative isolate flex h-6 items-center gap-x-5 overflow-hidden bg-foreground px-5 py-1 sm:before:flex-1"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p
              className={[
                "flex items-center text-[10.5px] leading-[14px] tracking-[0.025em] text-background/90 transition-opacity duration-100 ease-out motion-reduce:transition-none motion-reduce:delay-0",
                collapsed ? "opacity-0 delay-0" : "opacity-100 delay-150",
              ].join(" ")}
            >
              <img
                className="mr-[6px] inline size-3.5 -translate-y-[0.5px]"
                src="/icons/usa-flag.svg"
                alt="U.S. flag"
              />
              A prototype from the U.S. Strategy Data Project
            </p>
          </div>
          <div aria-hidden="true" className="flex flex-1 justify-end" />
        </aside>
      </div>
    </div>
  );
}
