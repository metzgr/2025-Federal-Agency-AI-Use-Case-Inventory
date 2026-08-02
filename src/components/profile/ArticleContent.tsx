import { ArrowUpRightIcon } from "lucide-react";
import { Link } from "react-router-dom";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { calloutToneClass, safeContentHref } from "@/lib/content-display";
import { targetHref } from "@/lib/routes";
import { cn } from "@/lib/utils";
import type { ContentBlock, ProfileArticle, SourceLink } from "@/types";

function BlockHeading({ children, level = 2 }: { children: string; level?: 2 | 3 }) {
  const Heading = level === 3 ? "h3" : "h2";
  return (
    <Heading className="font-cond text-base font-semibold uppercase tracking-[0.02em] text-muted-foreground">
      {children}
    </Heading>
  );
}

export function ContentBlocks({
  blocks,
  headingLevel = 2,
}: {
  blocks: ContentBlock[];
  headingLevel?: 2 | 3;
}) {
  return (
    <div className="flex flex-col gap-6">
      {blocks.map((block, index) => (
        <section key={block.id} className="flex flex-col gap-3">
          {index > 0 ? <Separator className="mb-3" /> : null}
          {block.type === "prose" ? (
            <>
              {block.heading ? <BlockHeading level={headingLevel}>{block.heading}</BlockHeading> : null}
              <div className="flex flex-col gap-4 text-[15px] leading-7 text-foreground">
                {block.paragraphs.map((paragraph, paragraphIndex) => (
                  <p key={`${block.id}-${paragraphIndex}`}>{paragraph}</p>
                ))}
              </div>
            </>
          ) : null}

          {block.type === "statement" ? (
            <div>
              {block.label ? <BlockHeading level={headingLevel}>{block.label}</BlockHeading> : null}
              <blockquote className={cn("font-serif text-xl italic leading-8 text-foreground/80", block.label && "mt-3")}>
                “{block.statement}”
              </blockquote>
              {block.attribution ? <p className="mt-2 text-xs text-muted-foreground">— {block.attribution}</p> : null}
            </div>
          ) : null}

          {block.type === "list" ? (
            <>
              {block.heading ? <BlockHeading level={headingLevel}>{block.heading}</BlockHeading> : null}
              {block.style === "number" ? (
                <ol className="flex list-decimal flex-col gap-3 pl-5">
                  {block.items.map((item) => (
                    <li key={item.id} className="pl-1 text-sm leading-6">
                      {item.target ? (
                        <Link to={targetHref(item.target)} className="underline-offset-4 hover:underline">
                          {item.title ? <strong className="font-semibold">{item.title}: </strong> : null}
                          {item.text}
                        </Link>
                      ) : (
                        <>
                          {item.title ? <strong className="font-semibold">{item.title}: </strong> : null}
                          {item.text}
                        </>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <ul className="flex list-disc flex-col gap-3 pl-5">
                  {block.items.map((item) => (
                    <li key={item.id} className="pl-1 text-sm leading-6">
                      {item.target ? (
                        <Link to={targetHref(item.target)} className="underline-offset-4 hover:underline">
                          {item.title ? <strong className="font-semibold">{item.title}: </strong> : null}
                          {item.text}
                        </Link>
                      ) : (
                        <>
                          {item.title ? <strong className="font-semibold">{item.title}: </strong> : null}
                          {item.text}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}

          {block.type === "definitions" ? (
            <>
              {block.heading ? <BlockHeading level={headingLevel}>{block.heading}</BlockHeading> : null}
              <dl className="grid gap-4 sm:grid-cols-2">
                {block.entries.map((entry) => (
                  <div key={entry.id} className="rounded-lg bg-muted/60 p-4">
                    <dt className="font-cond text-sm font-semibold">{entry.term}</dt>
                    <dd className="mt-1 text-sm leading-6 text-muted-foreground">{entry.definition}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : null}

          {block.type === "callout" ? (
            <Alert role="note" className={calloutToneClass(block.tone)}>
              {block.heading ? <BlockHeading level={headingLevel}>{block.heading}</BlockHeading> : null}
              <AlertDescription>{block.text}</AlertDescription>
            </Alert>
          ) : null}

          {block.type === "links" ? (
            <>
              {block.heading ? <BlockHeading level={headingLevel}>{block.heading}</BlockHeading> : null}
              <ul className="divide-y rounded-lg border bg-card">
                {block.links.map((link) => (
                  safeContentHref(link.href) ? (
                    <li key={link.id}>
                      <a
                        href={safeContentHref(link.href)}
                        target="_blank"
                        rel="noreferrer"
                        className="group flex items-start justify-between gap-4 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <span>
                          <span className="font-medium underline-offset-4 group-hover:underline">{link.label}</span>
                          {link.description ? <span className="mt-1 block text-sm text-muted-foreground">{link.description}</span> : null}
                        </span>
                        <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                      </a>
                    </li>
                  ) : null
                ))}
              </ul>
            </>
          ) : null}

          {block.type === "stats" ? (
            <>
              {block.heading ? <BlockHeading level={headingLevel}>{block.heading}</BlockHeading> : null}
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {block.stats.map((stat) => (
                  <div key={stat.id}>
                    <dt className="font-cond text-xs font-semibold uppercase tracking-[0.02em] text-muted-foreground">
                      {stat.label}
                    </dt>
                    <dd className="mt-1 font-manuka text-4xl font-bold">{stat.value}</dd>
                    {stat.detail ? <dd className="text-xs text-muted-foreground">{stat.detail}</dd> : null}
                  </div>
                ))}
              </dl>
            </>
          ) : null}
        </section>
      ))}
    </div>
  );
}

export function SourceLinks({
  sources,
  headingLevel = 2,
}: {
  sources: SourceLink[];
  headingLevel?: 2 | 3;
}) {
  const linkedSources = sources.flatMap((source) => {
    const href = safeContentHref(source.href);
    return href ? [{ source, href }] : [];
  });
  if (linkedSources.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <Separator />
      <BlockHeading level={headingLevel}>Sources</BlockHeading>
      <ul className="divide-y rounded-lg border bg-card">
        {linkedSources.map(({ source, href }) => (
          <li key={source.id}>
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="group flex items-start justify-between gap-4 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <span>
                <span className="font-medium underline-offset-4 group-hover:underline">{source.label}</span>
                {source.byline ? <span className="mt-1 block text-xs text-muted-foreground">{source.byline}</span> : null}
                {source.note ? <span className="mt-1 block text-sm text-muted-foreground">{source.note}</span> : null}
              </span>
              <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ArticleContent({
  article,
  animateEntrance = false,
}: {
  article: ProfileArticle;
  /** Only enable for the first meaningful selection in a loaded profile. */
  animateEntrance?: boolean;
}) {
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-8 sm:px-10 sm:py-12">
      <header>
        {article.eyebrow ? (
          <p
            className={cn(
              "font-cond text-[13px] font-semibold uppercase tracking-[0.02em] text-muted-foreground",
              animateEntrance && "rise-in [animation-delay:180ms]",
            )}
          >
            {article.eyebrow}
          </p>
        ) : null}
        <h2
          data-profile-content-focus=""
          tabIndex={-1}
          className={cn(
            "-mb-[0.08em] overflow-hidden pb-[0.08em] font-manuka text-5xl font-bold leading-[1.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            article.eyebrow && "mt-5",
          )}
        >
          <span className={cn("block", animateEntrance && "title-reveal")}>
            {article.title}
          </span>
        </h2>
        {article.summary ? (
          <p
            className={cn(
              "mt-4 font-serif text-lg italic leading-8 text-foreground/75",
              animateEntrance && "rise-in [animation-delay:240ms]",
            )}
          >
            {article.summary}
          </p>
        ) : null}
      </header>
      <Separator
        className={cn(animateEntrance && "rule-draw [animation-delay:300ms]")}
      />
      <ContentBlocks blocks={article.blocks} headingLevel={3} />
      <SourceLinks sources={article.sources || []} headingLevel={3} />
    </article>
  );
}
