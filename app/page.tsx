import Link from "next/link";
import LiveMarkup from "@/components/LiveMarkup";
import { Icon, StateIcon } from "@/components/icons";

const FOUND: [string, number][] = [["Deadline", 29], ["How work is accepted", 29], ["Who supplies content or design", 28], ["Pages or page count", 17]];

export default function Home() {
  return (
    <main id="main">
      <noscript><style>{`.ink{transform:none!important}[data-slot],[data-late]{opacity:1!important}`}</style></noscript>
      <LiveMarkup />

      <section className="rules wrap" aria-labelledby="rules-title">
        <h2 id="rules-title">Three marks, one strict rule for each</h2>
        <div className="rule"><h3><StateIcon status="confirmed" />Confirmed</h3><p>The client&rsquo;s exact words are found in the text, and they are specific. If the words are not there, the point cannot be confirmed.</p></div>
        <div className="rule"><h3><StateIcon status="unclear" />Unclear</h3><p>The words are there, but two people could read them differently. Your own suggestions stay here until the client accepts them.</p></div>
        <div className="rule"><h3><StateIcon status="missing" />Missing</h3><p>Nobody mentioned it. The brief says &ldquo;To be confirmed&rdquo; and a question goes on the list for your client.</p></div>
      </section>

      <section className="after wrap" aria-labelledby="after-title">
        <h2 id="after-title">It keeps up when the client writes again</h2>
        <div className="rule"><h3>One link for your client</h3><p>They accept or correct each point and answer the questions on their phone, without an account. Their reply fills in your brief in their own words.</p></div>
        <div className="rule"><h3>Changes, side by side</h3><p>&ldquo;Also add a blog&rdquo; or &ldquo;make it 8 pages&rdquo; is shown next to what the brief said. You accept or refuse it, and the brief keeps a history.</p></div>
        <div className="rule"><h3>English, Hindi and Telugu</h3><p>&ldquo;Shayad baad mein&rdquo; and &ldquo;తర్వాత చూద్దాం&rdquo; stay unclear, just like &ldquo;maybe later&rdquo;. Typing in English letters works too. <Link href="/accuracy#languages">See the test results</Link></p></div>
      </section>

      <section className="found" aria-labelledby="found-title">
        <div className="wrap">
          <h2 id="found-title">29 of 30 real website requests gave no deadline</h2>
          <p className="lead">Each box is one public request. Dashed means the detail was missing.</p>
          <div className="units">
            {FOUND.map(([name, missing]) => (
              <div className="unit" key={name}>
                <p><strong>{name}</strong><span>missing in {missing} of 30</span></p>
                <div className="boxes" aria-hidden="true">{Array.from({ length: 30 }, (_, i) => <i key={i} className={i < missing ? "" : "on"} />)}</div>
              </div>
            ))}
          </div>
          <p className="note">Newest English website requests on <a href="https://www.freelancer.com/jobs/website-design/">Freelancer.com</a>, 25 December 2026. One site and one day, so treat it as a sample. Marked with AI help.</p>
        </div>
      </section>

      <section className="priv wrap" id="privacy" aria-labelledby="priv-title">
        <h2 id="priv-title">Where your text goes</h2>
        <div>
          <p><strong>Stays in your browser:</strong> the request, sender names and your brief. Clear them at any time.</p>
          <p><strong>Leaves your browser:</strong> message text goes through this site&rsquo;s server to a language model for the review. The server does not save it. Phone numbers and email addresses are hidden first, unless you turn that off.</p>
          <p><strong>Client links:</strong> the brief and the answers are inside the link itself and never reach our server. Anyone who has the link can read it.</p>
          <p><strong>Never sent for you:</strong> you send the questions or the link yourself.</p>
          <Link className="btn btn-main btn-big" href="/review">Review a request<Icon name="next" /></Link>
        </div>
      </section>
    </main>
  );
}
