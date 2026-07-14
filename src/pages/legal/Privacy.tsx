const LAST_UPDATED = "July 14, 2026";

const Privacy = () => (
  <>
    <h1>Privacy Policy</h1>
    <p><em>Last updated: {LAST_UPDATED}</em></p>
    <p>This policy explains what data FamilyApp collects, why, and the choices you have.</p>
    <h2>1. Data We Collect</h2>
    <ul>
      <li><strong>Account data</strong>: email, display name, avatar, role.</li>
      <li><strong>Content</strong>: posts, videos, thumbnails, events, comments.</li>
      <li><strong>Usage</strong>: page views, referrer, user-agent, session id (anonymous where possible).</li>
      <li><strong>Payments</strong>: processed by our payment partners; we store transaction metadata (amount, currency, status), never full card numbers.</li>
    </ul>
    <h2>2. How We Use Data</h2>
    <p>To operate the service, secure your account, prevent fraud, calculate creator earnings, provide support, and improve the product.</p>
    <h2>3. Legal Bases (GDPR)</h2>
    <p>Contract (providing the service), legitimate interest (security, analytics), consent (marketing emails), and legal obligation (tax, fraud prevention).</p>
    <h2>4. Sharing</h2>
    <p>We do not sell personal data. We share with processors strictly to run the service: hosting, database, email delivery, and payment providers, all bound by data-processing agreements.</p>
    <h2>5. Retention</h2>
    <p>Account data is kept while your account is active and up to 90 days after deletion, longer only where required by law (e.g. tax records: 7 years).</p>
    <h2>6. Your Rights</h2>
    <p>Access, correction, deletion, portability, and objection. Email <a href="mailto:privacy@familyapp.example">privacy@familyapp.example</a> and we will respond within 30 days.</p>
    <h2>7. International Transfers</h2>
    <p>Data may be processed outside your country. When it is, we use Standard Contractual Clauses or equivalent safeguards.</p>
    <h2>8. Children</h2>
    <p>The service is not directed to children under 13. If you believe a child has provided us data, contact us and we will delete it.</p>
    <h2>9. Security</h2>
    <p>Encryption in transit (HTTPS), Row-Level Security on the database, private storage buckets with signed URLs, role-based access, and audit logging on all admin actions.</p>
    <h2>10. Contact</h2>
    <p>Data protection: <a href="mailto:privacy@familyapp.example">privacy@familyapp.example</a>.</p>
  </>
);
export default Privacy;
