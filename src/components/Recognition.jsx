import site from "../data/site.json";
import "./Recognition.css";

/* Recognition — what the work earned outside the job itself, in three columns:
   awards won, juries sat on, places the work was talked about. It sits between
   the About panel and the key-skill tiles, so it stays typographic: the tiles
   are the loud thing on this page, and two loud things in a row read as noise.

   Entries carry links rather than logos. A link can be clicked and checked, which
   is the whole point of a credential, and it costs no visual weight. */

export default function Recognition() {
  const { eyebrow, title, groups } = site.about.recognition;

  return (
    <section className="section recognition">
      <div className="wrap">
        <p className="eyebrow center" data-reveal>
          {eyebrow}
        </p>
        <h2 className="section-title center" data-reveal style={{ "--reveal-delay": "70ms" }}>
          {title}
        </h2>
        <div className="rec-grid">
          {groups.map((g, gi) => (
            <div
              className="rec-col"
              key={g.group}
              data-reveal
              style={{ "--reveal-delay": `${160 + gi * 90}ms` }}
            >
              <h3 className="rec-group">
                {g.icon && (
                  <span className="rec-group-icon" aria-hidden="true">
                    {g.icon}
                  </span>
                )}
                {g.group}
              </h3>
              <ul className="rec-list">
                {g.items.map((item) => (
                  <li className="rec-item" key={item.title}>
                    <span className="rec-item-title">
                      {item.url ? (
                        <a className="rec-link" href={item.url} target="_blank" rel="noreferrer">
                          {item.title}
                          <svg
                            className="rec-arrow"
                            viewBox="0 0 14 14"
                            width="13"
                            height="13"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M3.75 10.25 10.25 3.75" />
                            <path d="M5.25 3.75h5v5" />
                          </svg>
                        </a>
                      ) : (
                        item.title
                      )}
                    </span>
                    {item.meta && <span className="rec-item-meta">{item.meta}</span>}
                    {item.links && (
                      <span className="rec-proof">
                        {item.links.map((l) => (
                          <a
                            className="rec-proof-link"
                            key={l.url}
                            href={l.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {l.label}
                          </a>
                        ))}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
