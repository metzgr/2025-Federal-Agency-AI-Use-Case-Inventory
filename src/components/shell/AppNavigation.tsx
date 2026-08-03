import { MenuIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { shellConfig } from "@/config";

export function AppNavigation() {
  const location = useLocation();

  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="-ml-[10px] -mr-[10px] shrink-0 hover:bg-transparent [&_svg]:size-5"
          aria-label="Open navigation menu"
        >
          <MenuIcon data-icon aria-hidden="true" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex w-2/3 flex-col p-0 sm:max-w-xs">
        <SheetHeader className="sr-only">
          <SheetTitle>{shellConfig.brand.name} navigation</SheetTitle>
          <SheetDescription>Main navigation</SheetDescription>
        </SheetHeader>
        <nav aria-label="Main navigation" className="flex flex-col pt-16">
          {shellConfig.navigation.map((item) => (
            <SheetClose asChild key={item.id}>
              <Link
                to={item.href}
                aria-current={
                  location.pathname === item.href ? "page" : undefined
                }
                className="border-b px-6 py-4 font-cond text-lg font-semibold leading-none transition-colors hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                {item.label}
              </Link>
            </SheetClose>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
