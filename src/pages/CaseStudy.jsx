import { METRIC_ICONS } from "../components/metricIcons.generated";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useParams, Navigate } from "react-router-dom";
import { getCaseStudy, caseStudies } from "../data/caseStudies";
import site from "../data/site.json";
import PersonaTabs from "../components/PersonaTabs";
import IAMap from "../components/IAMap";
import PilotScorecard from "../components/PilotScorecard";
import RolePie from "../components/RolePie";
// Only the locked JPMC study uses the prototype — load it on demand
const LraPrototype = lazy(() => import("../components/lra/LraPrototype"));
const VisionPrototype = lazy(() => import("../components/vision/VisionPrototype"));
const WorkspacePrototype = lazy(() => import("../components/workspace/WorkspacePrototype"));
import "./CaseStudy.css";
import PasswordGate, { useUnlocked } from "../components/PasswordGate";
import InViewVideo from "../components/InViewVideo";
import { track } from "../analytics";
import useReveal from "../hooks/useReveal";
import { ICONS } from "../components/lra/icons.generated";


function QuoteAttribution({ value }) {
  if (!value) return null;
  const splitAt = value.indexOf(",");
  const cite =
    splitAt === -1 ? (
      <cite className="cs-quote-name">{value}</cite>
    ) : (
      <cite>
        <span className="cs-quote-name">{value.slice(0, splitAt)}</span>
        <span className="cs-quote-role">{value.slice(splitAt + 1).trim()}</span>
      </cite>
    );
  return cite;
}

function VideoPlaceholder({ className, label }) {
  return (
    <div className={"cs-video-placeholder" + (className ? " " + className : "")}>
      <span className="cs-video-placeholder-icon">▶</span>
      <span className="cs-video-placeholder-label">{label || "Video Placeholder"}</span>
    </div>
  );
}

function Row({ label, children }) {
  return (
    <div className="cs-row">
      <div className="cs-row-label">{label}</div>
      <div className="cs-row-content">{children}</div>
    </div>
  );
}

/* The icon on a metric card, in the card's own colour: a filled Iconstica icon picked
   by name in the data (see scripts/build-metric-icons.mjs), or an emoji. */
/* A metric can set "tone" (e.g. "red") to colour its icon by meaning instead of by
   its place in the row */
function MetricChip({ icon, emoji, tone }) {
  const parts = icon && METRIC_ICONS[icon];
  return (
    <span className={"cs-outcome-chip" + (tone ? " is-" + tone : "")} aria-hidden="true">
      {parts ? (
        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
          {parts.map((p, i) => (
            <path key={i} {...p} />
          ))}
        </svg>
      ) : (
        emoji
      )}
    </span>
  );
}

function StatGrid({ stats }) {
  return (
    <div className="cs-outcomes-grid">
      {stats.map((stat) => (
        <div className="cs-outcome-tile" key={stat.label}>
          <MetricChip icon={stat.icon} emoji={stat.emoji} tone={stat.tone} />
          <p className="cs-outcome-label cs-outcome-label-strong">{stat.label}</p>
          <p className="cs-outcome-value">{stat.value}</p>
        </div>
      ))}
    </div>
  );
}

function Section({ section }) {
  return (
    <Row label={section.title}>
      {section.text && <p>{section.text}</p>}
      {section.list && (
        <ul className="cs-list">
          {section.list.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      )}
      {section.points && (
        <div className="cs-points">
          {section.points.map((point) => (
            <div className="cs-point" key={point.title}>
              <h4>{point.title}</h4>
              <p>{point.desc}</p>
            </div>
          ))}
        </div>
      )}
      {section.image && <img className="cs-image" src={section.image} alt={section.title} loading="lazy" />}
      {section.image2 && <img className="cs-image" src={section.image2} alt="" loading="lazy" />}
      {section.image3 && <img className="cs-image" src={section.image3} alt="" loading="lazy" />}
      {section.video && <VideoPlaceholder />}
      {section.gallery && (
        <div className="cs-gallery">
          {section.gallery.map((src) => (
            <img key={src} src={src} alt="" loading="lazy" />
          ))}
        </div>
      )}
    </Row>
  );
}

/* ---- Indexed-section renderer (content-rich case studies) ---- */

function Paragraphs({ value }) {
  const items = Array.isArray(value) ? value : [value];
  return items.map((p, i) => <p key={i}>{p}</p>);
}

function ImagePlaceholder({ label }) {
  return (
    <div className="cs-image-placeholder">
      <span className="cs-image-placeholder-icon">🖼</span>
      <span>{label || "Image Placeholder"}</span>
    </div>
  );
}

const SLIDESHOW_INTERVAL_MS = 3000;

function Slideshow({ images, interval = SLIDESHOW_INTERVAL_MS }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (images.length <= 1 || paused) return;
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % images.length);
    }, interval);
    return () => clearInterval(id);
  }, [images.length, interval, paused]);

  return (
    <div
      className="cs-slideshow"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="cs-slideshow-frame">
        {images.map((src, i) => (
          <img
            key={src}
            className={"cs-slideshow-img" + (i === index ? " is-active" : "")}
            src={src}
            alt=""
            loading="eager"
            aria-hidden={i !== index}
          />
        ))}
        {images.length > 1 && (
          <>
            <button
              type="button"
              className="cs-slideshow-nav cs-slideshow-nav--prev"
              aria-label="Previous slide"
              onClick={() => setIndex((i) => (i - 1 + images.length) % images.length)}
            >
              ‹
            </button>
            <button
              type="button"
              className="cs-slideshow-nav cs-slideshow-nav--next"
              aria-label="Next slide"
              onClick={() => setIndex((i) => (i + 1) % images.length)}
            >
              ›
            </button>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="cs-slideshow-dots" role="tablist">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              className={"cs-slideshow-dot" + (i === index ? " is-active" : "")}
              aria-label={`Show slide ${i + 1}`}
              aria-selected={i === index}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* The screenshots of the old flow stacked one above the other, each with the problem it shows
   written beside it: the screenshot takes about 80% of the width, in a frame drawn like the
   prototypes' window, and the words the other 20%. All on one light gray panel. */
function CaptionedStack({ tag, items }) {
  return (
    <div className="cs-bs">
      {tag && <strong className="cs-bs-tag">{tag}</strong>}
      {items.map((item) => (
        <div className="cs-bs-row" key={item.src}>
          <div className="cs-bs-frame">
            <img src={item.src} alt={item.caption || ""} loading="lazy" />
          </div>
          <p className="cs-bs-caption">{item.caption}</p>
        </div>
      ))}
    </div>
  );
}

/* Inline icon primitives for cards — 24px grid, stroke-based, inherit currentColor.
   Use "icon" on a card item instead of "emoji" when the mark should scale and
   theme with the text rather than render as a platform emoji glyph. */
// Iconstica line glyphs (the same family as the prototypes' Icon), inlined so this page
// doesn't pull in the prototypes' icon set
const CARD_ICONS = {
  alert: (
    <>
      <path d="M19.2743 14.6L15.1174 7.4C13.8968 5.28589 13.2865 4.22884 12.4155 4.04371C12.1414 3.98543 11.8581 3.98543 11.5839 4.04371C10.7129 4.22884 10.1026 5.28589 8.88204 7.4L8.88203 7.4L4.72511 14.6C3.50453 16.7141 2.89424 17.7712 3.16941 18.618C3.25602 18.8846 3.39769 19.13 3.58523 19.3383C4.18107 20 5.40165 20 7.8428 20H16.1566C18.5978 20 19.8184 20 20.4142 19.3383C20.6018 19.13 20.7434 18.8846 20.83 18.618C21.1052 17.7712 20.4949 16.7141 19.2743 14.6Z" />
      <path d="M13 16.5C13 15.9477 12.5523 15.5 12 15.5C11.4477 15.5 11 15.9477 11 16.5C11 17.0523 11.4477 17.5 12 17.5C12.5523 17.5 13 17.0523 13 16.5Z" />
      <path d="M12 13.25V9.75" />
    </>
  ),
  restart: (
    <>
      <path d="M3 12C3 7.02944 7.02944 3 12 3C15.4146 3 18.3851 4.90157 19.9102 7.7035M20.3855 4.16797V7.7035H19.9102M19.9102 7.7035H16.85M21 12C21 16.9706 16.9706 21 12 21C8.5854 21 5.61494 19.0984 4.08982 16.2965M3.61447 19.832L3.61447 16.2965H4.08982M4.08982 16.2965L7.15 16.2965" />
    </>
  ),
  exchange: (
    <>
      <path d="M20 10H4L7 7M4 14H20L17 17" />
    </>
  ),
};

function CardIcon({ name, className = "cs-card-icon" }) {
  const glyph = CARD_ICONS[name];
  if (!glyph) return null;
  return (
    <span className={className} aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {glyph}
      </svg>
    </span>
  );
}

/* The prototype, then a one-line prompt beneath it. Each app lays out at
   1920×1080 and scales down to the text column's width (see
   components/lra/frame.jsx). `extra` is the height of any controls the
   prototype puts above its window, so the loading placeholder matches its
   footprint. */
function PrototypeStage({ extra = 0, children }) {
  return (
    <div className="cs-proto">
      <div className={"cs-proto-stage" + (extra ? " has-tab" : "")} style={{ "--proto-extra": `${extra}px` }}>
        <Suspense fallback={<div className="cs-proto-loading" aria-busy="true" />}>{children}</Suspense>
      </div>
      <p className="cs-proto-prompt md-label-medium">
        <span aria-hidden="true">👆 </span>Click around: it's fully interactive, running on dummy data.
      </p>
    </div>
  );
}

function Block({ block }) {
  switch (block.type) {
    case "text":
      return <Paragraphs value={block.value} />;

    case "list":
      return (
        <ul className="cs-list">
          {block.items.map((item, i) => (
            <li key={i}>
              {typeof item === "string" ? (
                item
              ) : (
                <>
                  <strong>{item.title}</strong>
                  {item.desc ? ": " + item.desc : ""}
                </>
              )}
            </li>
          ))}
        </ul>
      );

    case "cards":
      return (
        <div
          className={
            "cs-cards cs-cards-" +
            (block.columns || block.items.length) +
            (block.variant ? " cs-cards--" + block.variant : "")
          }
        >
          {block.items.map((item) => (
            <div className="cs-card" key={item.title || item.label}>
              {item.image && (
                <img
                  className="cs-card-avatar"
                  src={item.image}
                  alt={item.title || item.label || ""}
                  loading="lazy"
                />
              )}
              {item.icon && <CardIcon name={item.icon} />}
              {item.emoji && item.label && block.variant !== "centered" ? (
                // a left-aligned card puts its label to the right of the emoji, on one row
                <div className="cs-card-top">
                  <span className="cs-card-emoji">{item.emoji}</span>
                  <span className="cs-card-label">{item.label}</span>
                </div>
              ) : (
                <>
                  {item.emoji && <span className="cs-card-emoji">{item.emoji}</span>}
                  {item.label && <span className="cs-card-label">{item.label}</span>}
                </>
              )}
              {item.title && <h4>{item.title}</h4>}
              {item.desc && <p>{item.desc}</p>}
            </div>
          ))}
        </div>
      );

    case "personas":
      return (
        <div className="cs-personas">
          {block.items.map((p) => (
            <article className="cs-persona" key={p.name}>
              <header className="cs-persona-head">
                <span className="cs-persona-avatar" aria-hidden="true">
                  {p.emoji}
                </span>
                <div>
                  <h4 className="cs-persona-name">{p.name}</h4>
                  {p.role && <span className="cs-persona-role">{p.role}</span>}
                </div>
              </header>
              {p.facts && <p className="cs-persona-facts">{p.facts}</p>}
              <dl className="cs-persona-fields">
                {p.fields.map((f) => (
                  <div className="cs-persona-field" key={f.label}>
                    <dt>{f.label}</dt>
                    <dd>
                      {f.items ? (
                        <ul className="cs-persona-list">
                          {f.items.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      ) : (
                        f.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      );

    case "honest-note":
      return (
        <div className="cs-honest-note">
          <span className="cs-honest-note-label">{block.label || "Honest note"}</span>
          <p>{block.value}</p>
        </div>
      );

    case "pills":
      return (
        <div className="cs-pill-groups">
          {block.groups.map((g) => (
            <div className="cs-pill-group" key={g.label}>
              <span className="cs-pill-group-label">{g.label}</span>
              <span className="cs-pill-group-value">{g.value}</span>
            </div>
          ))}
        </div>
      );

    case "callout": {
      const invert = block.label || block.invert;
      return (
        <div
          className={
            "cs-callout" +
            (invert ? " cs-callout-invert" : "") +
            (block.variant ? " cs-callout--" + block.variant : "")
          }
        >
          {block.label && <span className="cs-callout-label">{block.label}</span>}
          <p className="md-headline-small">{block.value}</p>
        </div>
      );
    }

    case "quote":
      return (
        <blockquote className="cs-quote">
          “{block.value}”
          <QuoteAttribution value={block.attribution} />
        </blockquote>
      );

    case "whys":
      return (
        <ol className="cs-whys">
          {block.steps.map((s, i) => (
            <li className={"cs-why" + (s.root ? " cs-why--root" : "")} key={i}>
              <span className="cs-why-label">{s.label}</span>
              <p className="cs-why-text md-body-medium">{s.text}</p>
            </li>
          ))}
        </ol>
      );

    case "phases":
      return (
        <div className="cs-phases" style={{ "--phase-count": block.steps.length }}>
          {block.steps.map((s) => (
            <div className="cs-phase" key={s.num}>
              <div className="cs-phase-rail">
                <span className="cs-phase-node" aria-hidden="true">
                  {s.emoji}
                </span>
              </div>
              <div className="cs-phase-card">
                <h4 className="cs-phase-title">{s.title}</h4>
                <ul className="cs-phase-points">
                  {s.points.map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      );

    case "award": {
      const AwardTag = block.url ? "a" : "div";
      const awardProps = block.url
        ? { href: block.url, target: "_blank", rel: "noreferrer", "aria-label": `${block.title || "Award"} (opens in a new tab)` }
        : {};
      return (
        <AwardTag className={"cs-award" + (block.url ? " is-link" : "")} {...awardProps}>
          {block.logo ? (
            <img
              className="cs-award-logo"
              src={block.logo}
              alt={block.title || "Award"}
            />
          ) : (
            <span className="cs-award-dot" aria-hidden="true" />
          )}
          {(block.title || block.subtitle || block.desc) && (
            <div className="cs-award-text">
              {block.title && <strong>{block.title}</strong>}
              {block.subtitle && <span>{block.subtitle}</span>}
              {block.desc && <p>{block.desc}</p>}
            </div>
          )}
          {block.url && (
            <span className="cs-award-out" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none">
                {ICONS.openInNew.map((d, i) => (
                  <path key={i} {...d} />
                ))}
              </svg>
            </span>
          )}
        </AwardTag>
      );
    }

    case "slideshow":
      if (block.variant === "grid")
        return (
          <div className="cs-slides-grid">
            {block.images.map((src) => (
              <img key={src} src={src} alt="" loading="lazy" />
            ))}
          </div>
        );
      return <Slideshow images={block.images} interval={block.interval} />;

    case "contrast":
      return (
        <div className={"cs-contrast" + (block.variant ? " cs-contrast--" + block.variant : "")}>
          {block.items.map((item) => (
            <div className="cs-contrast-item" key={item.label}>
              {item.emoji && <span className="cs-contrast-emoji">{item.emoji}</span>}
              <span className="cs-contrast-label">{item.label}</span>
              <p>{item.desc}</p>
            </div>
          ))}
        </div>
      );

    case "stats":
      return (
        <div className={"cs-outcomes-grid cs-outcomes-" + block.items.length}>
          {block.items.map((item) => (
            <div className="cs-outcome-tile" key={item.label}>
              <MetricChip icon={item.icon} emoji={item.emoji} tone={item.tone} />
              <p className="cs-outcome-label cs-outcome-label-strong">{item.label}</p>
              {item.desc && <p className="cs-outcome-desc">{item.desc}</p>}
              {item.value && <p className="cs-outcome-value">{item.value}</p>}
            </div>
          ))}
        </div>
      );

    case "surface-showcase": {
      const alternate = block.alternate !== false;
      return (
        <div
          className={
            "cs-surface-showcase" +
            (alternate ? "" : " cs-surface-showcase--wide") +
            (block.layout?.startsWith("split") ? " cs-surface-showcase--split" : "") +
            (block.layout === "split-portrait" ? " cs-surface-showcase--portrait" : "")
          }
        >
          {block.items.map((item, i) => (
            <div
              className={
                "cs-surface-row" +
                ((item.reverse !== undefined ? item.reverse : alternate && i % 2 === 1)
                  ? " cs-surface-row--reverse"
                  : "")
              }
              key={item.title}
            >
              <div className="cs-surface-media">
                <InViewVideo className="cs-surface-video" src={item.video} />
              </div>
              <div className="cs-surface-text">
                {item.label && <span className="cs-surface-label">{item.label}</span>}
                <h4>{item.title}</h4>
                <p>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      );
    }

    case "image":
      return block.src ? (
        <img
          className={"cs-image" + (block.variant ? " cs-image--" + block.variant : "")}
          src={block.src}
          alt={block.label || ""}
          loading="lazy"
        />
      ) : (
        <ImagePlaceholder label={block.label} />
      );

    case "heading":
      // a sub-heading in the same style as the prototypes' and the personas' headings
      return <h5 className="cs-lra-heading md-headline-small">{block.title}</h5>;

    case "split":
      // text on one half, one image on the other
      return (
        <div className="cs-split">
          <div className="cs-split-text">
            <Paragraphs value={block.text} />
          </div>
          <div className="cs-split-media">
            <img className="cs-split-img" src={block.src} alt={block.label || ""} loading="lazy" />
          </div>
        </div>
      );

    case "titled-image":
      // a sub-heading and a short intro, with one screenshot beneath
      return (
        <>
          {block.title && <h5 className="cs-lra-heading md-headline-small">{block.title}</h5>}
          {block.intro && <p className="cs-lra-intro">{block.intro}</p>}
          <img
            className="cs-image"
            src={block.src}
            alt={block.label || ""}
            loading="lazy"
            // a screenshot that carries its own rounded corners: the frame follows the same curve
            style={block.radius ? { borderRadius: block.radius } : undefined}
          />
        </>
      );

    case "captioned-stack":
      return <CaptionedStack tag={block.tag} items={block.items} />;

    case "video":
      if (!block.src) return <VideoPlaceholder label={block.label} />;
      return (
        <InViewVideo
          className={"cs-video" + (block.variant ? " cs-video--" + block.variant : "")}
          src={block.src}
        />
      );

    case "lra-prototype":
      return (
        <>
          {block.title && <h5 className="cs-lra-heading md-headline-small">{block.title}</h5>}
          {block.intro && <p className="cs-lra-intro">{block.intro}</p>}
          <PrototypeStage extra={30}>
            <LraPrototype title={block.title} />
          </PrototypeStage>
        </>
      );

    case "vision-prototype":
      return (
        <>
          {block.title && <h5 className="cs-lra-heading md-headline-small">{block.title}</h5>}
          {block.intro && <p className="cs-lra-intro">{block.intro}</p>}
          <PrototypeStage extra={30}>
            <VisionPrototype title={block.title} />
          </PrototypeStage>
        </>
      );

    case "workspace-prototype":
      return (
        <>
          {block.title && <h5 className="cs-lra-heading md-headline-small">{block.title}</h5>}
          {block.intro && <p className="cs-lra-intro">{block.intro}</p>}
          <PrototypeStage extra={0}>
            <WorkspacePrototype title={block.title} />
          </PrototypeStage>
        </>
      );

    case "scorecard":
      return <PilotScorecard block={block} />;

    case "pie":
      return <RolePie block={block} />;

    case "ia-map":
      return <IAMap block={block} />;

    case "persona-tabs":
      return (
        <PersonaTabs
          personas={block.personas}
          label={block.label}
          title={block.title}
          intro={block.intro}
        />
      );

    case "step":
      return (
        <div className="cs-step">
          <div className="cs-step-head">
            {block.num && <span className="cs-step-num">{block.num}</span>}
            <h4 className="cs-step-title">{block.title}</h4>
          </div>
          <div className="cs-step-body">
            {block.blocks.map((b, i) => (
              <Block block={b} key={i} />
            ))}
          </div>
        </div>
      );

    default:
      return null;
  }
}

function IndexedSection({ section }) {
  return (
    <section
      className={"cs-section" + (section.variant ? " cs-section--" + section.variant : "")}
      id={section.id}
    >
      <div className="cs-section-content">
        <header className="cs-section-head">
          {section.kicker && (
            <p className="cs-section-caption md-label-medium">{section.kicker}</p>
          )}
          {section.title && (
            <h2 className="cs-section-title md-headline-small">{section.title}</h2>
          )}
        </header>
        {section.blocks.map((b, i) => (
          <Block block={b} key={i} />
        ))}
      </div>
    </section>
  );
}

export default function CaseStudy() {
  const { slug } = useParams();
  const study = getCaseStudy(slug);

  // While working locally, adding ?gate to a case study's address shows its passcode page every time,
  // whether or not the study is protected and even if this browser has already unlocked it, so the page
  // can be looked at and restyled. The built site ignores it.
  const previewGate = import.meta.env.DEV && new URLSearchParams(window.location.search).has("gate");
  const gated = Boolean(study?.protected) || previewGate;
  const [unlocked, unlock] = useUnlocked(slug, gated);

  if (!study) return <Navigate to="/" replace />;

  const isLocked = Boolean(gated && (previewGate || !unlocked));

  const otherLinks = (study.otherProjects || [])
    .map((title) => caseStudies.find((cs) => cs.title === title))
    .filter(Boolean);

  const currentIndex = caseStudies.findIndex((cs) => cs.slug === slug);
  const withHomeMeta = (cs) =>
    cs && { ...cs, ...site.home.caseStudies.find((h) => h.slug === cs.slug) };
  const prevCaseStudy = withHomeMeta(currentIndex > 0 ? caseStudies[currentIndex - 1] : null);
  const nextCaseStudy = withHomeMeta(
    currentIndex >= 0 && currentIndex < caseStudies.length - 1
      ? caseStudies[currentIndex + 1]
      : null
  );

  const indexItems = study.indexedSections
    ? study.indexedSections.map((s) => ({ id: s.id, label: s.kicker }))
    : ["Index 1", "Index 2", "Index 3", "Index 4", "Index 5", "Index 6"].map((label) => ({
        id: null,
        label,
      }));

  const [activeId, setActiveId] = useState(indexItems[0]?.id ?? null);
  // Follow a #section hash on arrival (react-router doesn't scroll to it).
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const el = document.getElementById(hash);
    if (el) el.scrollIntoView();
  }, [slug]);

  useEffect(() => {
    setActiveId(indexItems[0]?.id ?? null);
    if (!study?.indexedSections?.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        });
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    );

    study.indexedSections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [slug, isLocked]);

  // Analytics: each section counts once per visit when it reaches the middle band of the
  // screen (the same band that lights up the side index), with its index label.
  useEffect(() => {
    const sections = study?.indexedSections;
    if (!sections?.length) return;
    const seen = new Set();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || seen.has(entry.target.id)) return;
          seen.add(entry.target.id);
          const i = sections.findIndex((s) => s.id === entry.target.id);
          if (i < 0) return;
          track("case_study_section_view", {
            case_study: study.title,
            section: sections[i].kicker || sections[i].id,
            section_number: i + 1,
          });
        });
      },
      { rootMargin: "-15% 0px -70% 0px", threshold: 0 }
    );
    sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
    // isLocked: on a password-protected study the sections only exist once it's unlocked
  }, [slug, isLocked]);

  /* The page arrives in layers as it scrolls into view: the header's lines one after another and
     then its image, each section's caption before its title, and each block of the story as it
     comes up the screen. Marked from here rather than in the blocks, so the layout is untouched. */
  const rootRef = useRef(null);
  useReveal(rootRef, {
    key: slug + (isLocked ? ":locked" : ""),
    auto: [
      [".cs-header-facts", 0],
      [".cs-header-title", 70],
      [".cs-header-subtitle", 140],
      [".cs-header > .cs-hero-image", 200],
      [".cs-section-caption", 0],
      [".cs-section-title", 70],
      [".cs-section-content > :not(.cs-section-head)", 0],
      [".cs-body-main > .cs-row", 0],
      [".cs-pager", 0],
    ],
  });

  if (isLocked) {
    return <PasswordGate key={slug} onUnlock={unlock} />;
  }

  return (
    <article className={"case-study case-study--" + study.slug} ref={rootRef}>
      <header className="cs-header">
        <div className="cs-header-panel">
          <div className="cs-header-copy">
            {/* Role and timeline moved up here from the meta row that used to
                sit under the hero — the only two facts worth knowing before
                the title. */}
            {(() => {
              const byLabel = (l) => (study.meta || []).find((m) => m.label === l)?.value;
              const facts = [
                byLabel("Role") || study.role,
                byLabel("Timeline") || study.timeline,
              ].filter(Boolean);
              return (
                facts.length > 0 && (
                  <p className="cs-header-facts">{facts.join(" · ")}</p>
                )
              );
            })()}
            <h2 className="cs-header-title md-display-medium">{study.title}</h2>
            {study.subtitle && <p className="cs-header-subtitle md-title-small">{study.subtitle}</p>}
          </div>
        </div>
        {study.heroImage ? (
          <img className="cs-hero-image" src={study.heroImage} alt={study.title} />
        ) : (
          study.heroVideo && <VideoPlaceholder className="cs-hero-image" />
        )}
      </header>

        <div className="wrap cs-body">
          <nav className="cs-index" aria-label="On this page">
            <div className="cs-index-inner">
              <div className="cs-index-items">
                {indexItems.map((item, i) =>
                  item.id ? (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className={"cs-index-item md-label-medium" + (item.id === activeId ? " is-active" : "")}
                      onClick={() => track("case_study_nav_click", { case_study: study.title, section: item.label })}
                    >
                      {item.label}
                    </a>
                  ) : (
                    <span className="cs-index-item md-label-medium" key={item.label + i}>
                      {item.label}
                    </span>
                  )
                )}
              </div>
            </div>
          </nav>

          <div className="cs-body-main">
          {/* The meta row that used to sit here is gone: role and timeline
              moved into the hero card, the rest was detail the reader
              didn't need before the story. */}

          {study.indexedSections &&
            study.indexedSections.map((s) => <IndexedSection key={s.id} section={s} />)}

          {study.context && <Row label="Overview">{study.context}</Row>}

          {study.problemStatement && <Row label="The problem">{study.problemStatement}</Row>}

          {study.challenges && (
            <Row label="Challenges">
              <div className="cs-approach-list">
                {study.challenges.map((c, i) => (
                  <div className="cs-approach-item" key={c.title}>
                    <span className="cs-approach-num">{i + 1}</span>
                    <div>
                      <h4>{c.title}</h4>
                      <p>{c.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Row>
          )}

          {study.challenge && (
            <Row label="The challenge">
              <p>{study.challenge.text}</p>
              {study.challenge.image && (
                <img className="cs-image" src={study.challenge.image} alt="" loading="lazy" />
              )}
            </Row>
          )}

          {study.impactStats && <Row label="Outcomes"><StatGrid stats={study.impactStats} /></Row>}

          {study.features && (
            <Row label="What we shipped">
              {study.featureImage && (
                <img className="cs-image" src={study.featureImage} alt="" loading="lazy" />
              )}
              {study.featureShowcaseImage && (
                <img className="cs-image" src={study.featureShowcaseImage} alt="" loading="lazy" />
              )}
              <div className="cs-shipped-list">
                {study.features.map((f, i) => (
                  <div className={"cs-shipped-item" + (i % 2 === 1 ? " is-reverse" : "")} key={f.title}>
                    <div className="cs-shipped-text">
                      <h4>{f.title}</h4>
                      <p>{f.desc}</p>
                    </div>
                    <div className="cs-shipped-media">
                      {f.video ? (
                        <VideoPlaceholder />
                      ) : f.image ? (
                        <img src={f.image} alt="" loading="lazy" />
                      ) : (
                        <div className="cs-image-placeholder">Image Placeholder</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Row>
          )}

          {study.sections && study.sections.map((s) => <Section key={s.title} section={s} />)}

          {study.results && (
            <Row label="Outcomes">
              <p>{study.results.text}</p>
              {study.results.bullets && (
                <ul className="cs-list">
                  {study.results.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
              {study.results.stats && <StatGrid stats={study.results.stats} />}
              {study.results.quote && (
                <blockquote className="cs-quote">
                  “{study.results.quote}”
                  <QuoteAttribution value={study.results.quoteAttribution} />
                </blockquote>
              )}
            </Row>
          )}

          {study.reflection && (
            <Row label="Reflection">
              <blockquote className="cs-quote">{study.reflection}</blockquote>
            </Row>
          )}

          {study.deckLink && (
            <Row label="Deck">
              <p>{study.deckLink.text}</p>
              {study.deckLink.image && (
                <img className="cs-image" src={study.deckLink.image} alt="Presentation deck" loading="lazy" />
              )}
            </Row>
          )}
          </div>
        </div>

      {(prevCaseStudy || nextCaseStudy) && (
        <nav className="wrap cs-pager" aria-label="Case study pagination">
          {[
            ["prev", prevCaseStudy],
            ["next", nextCaseStudy],
          ].map(([dir, cs]) =>
            cs ? (
              <Link
                key={dir}
                to={`/case-studies/${cs.slug}`}
                className={"cs-pager-card cs-pager-card--" + dir}
                onClick={() => track("select_case_study", { case_study: cs.title, from: dir === "prev" ? "previous" : "up next" })}
              >
                <span className="cs-pager-thumb">
                  <img src={cs.thumb || cs.heroImage} alt="" loading="lazy" />
                </span>
                <span className="cs-pager-body">
                  <span className="cs-pager-label">
                    {dir === "prev" ? (
                      <>
                        <span aria-hidden="true">←</span> Previous
                      </>
                    ) : (
                      <>
                        Up next <span aria-hidden="true">→</span>
                      </>
                    )}
                  </span>
                  <span className="cs-pager-title">{cs.title}</span>
                  {(cs.summary || cs.desc || cs.subtitle) && (
                    <span className="cs-pager-desc">{cs.summary || cs.desc || cs.subtitle}</span>
                  )}
                </span>
              </Link>
            ) : (
              <span key={dir} className="cs-pager-empty" aria-hidden="true" />
            )
          )}
        </nav>
      )}

    </article>
  );
}
