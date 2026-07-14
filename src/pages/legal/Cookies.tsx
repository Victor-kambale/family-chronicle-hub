const LAST_UPDATED = "July 14, 2026";

const Cookies = () => (
  <>
    <h1>Cookies Policy</h1>
    <p><em>Last updated: {LAST_UPDATED}</em></p>
    <p>We use cookies and similar technologies (localStorage, sessionStorage) to run FamilyApp.</p>
    <h2>Categories we use</h2>
    <ul>
      <li><strong>Strictly necessary</strong> – authentication session, CSRF, load balancing. Cannot be disabled.</li>
      <li><strong>Functional</strong> – remember your theme, sidebar collapse state, saved-view preferences.</li>
      <li><strong>Analytics (first-party)</strong> – anonymous session id used to compute unique visitors on <code>/admin/analytics</code>. No third-party trackers.</li>
    </ul>
    <h2>Third-party</h2>
    <p>Payment provider scripts load only on checkout pages and set their own cookies for fraud prevention.</p>
    <h2>Managing cookies</h2>
    <p>You can clear cookies from your browser settings. Disabling strictly-necessary cookies will sign you out and prevent the app from working.</p>
    <h2>Contact</h2>
    <p><a href="mailto:privacy@familyapp.example">privacy@familyapp.example</a></p>
  </>
);
export default Cookies;
