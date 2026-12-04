import { useLocation } from "react-router-dom";
import site from "../data/site.json";
import { track } from "../analytics";
import "./Footer.css";

/* One dark band closes every page: on the left the invitation to get in touch with the two
   contact buttons, on the right the credit line. */
export default function Footer() {
  const { pathname } = useLocation();
  const { home, contact } = site;
  return (
    <footer className="footer">
      <div className="wrap footer-inner">
        <div className="footer-cta">
          <div>
            <h2>{home.ctaTitle}</h2>
            <p className="footer-subtitle">{home.ctaSubtitle}</p>
          </div>
          <div className="footer-actions">
            <a
              className="btn btn-primary"
              href={`mailto:${contact.email}`}
              onClick={() => track("contact_click", { method: "email", page: pathname })}
            >
              Email
            </a>
            <a
              className="btn btn-secondary"
              href={contact.linkedin}
              target="_blank"
              rel="noreferrer"
              onClick={() => track("contact_click", { method: "linkedin", page: pathname })}
            >
              LinkedIn
            </a>
          </div>
        </div>
        <p className="footer-credit">{site.footer}</p>
      </div>
    </footer>
  );
}
