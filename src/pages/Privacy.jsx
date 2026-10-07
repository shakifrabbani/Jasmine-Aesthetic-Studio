import { LegalPageLayout } from '@/components/common/LegalPageLayout'
import { Seo } from '@/components/seo'
import { SITE_CONFIG } from '@/config/site'

const { fullName, contact } = SITE_CONFIG

const SECTIONS = [
  {
    heading: '1. Introduction',
    body: (
      <p>
        {fullName} (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) respects your privacy
        and is committed to protecting the personal information you share with us. This Privacy
        Policy explains what information we collect, how we use it, and the choices you have when
        you visit our website or use our services.
      </p>
    ),
  },
  {
    heading: '2. Information We Collect',
    body: (
      <>
        <p>We collect information you provide directly to us, including:</p>
        <ul className="list-disc pl-6">
          <li>
            Contact details (name, email address, phone number) submitted through our contact form
          </li>
          <li>Appointment and service preferences you share with us</li>
          <li>Messages or feedback you send us directly</li>
        </ul>
        <p>
          We may also automatically collect limited technical information (such as browser type and
          pages visited) to help us understand how our website is used and to improve it.
        </p>
      </>
    ),
  },
  {
    heading: '3. How We Use Your Information',
    body: (
      <ul className="list-disc pl-6">
        <li>To respond to your enquiries and schedule appointments</li>
        <li>To send you information about our services, offers, or your appointments</li>
        <li>To improve our website and the services we offer</li>
        <li>To comply with legal obligations</li>
      </ul>
    ),
  },
  {
    heading: '4. Cookies',
    body: (
      <p>
        Our website may use cookies and similar technologies to remember your preferences and
        understand how visitors interact with our site. You can control or disable cookies through
        your browser settings at any time.
      </p>
    ),
  },
  {
    heading: '5. How We Share Your Information',
    body: (
      <p>
        We do not sell your personal information. We only share it with trusted service providers
        who help us operate our website and business (for example, appointment scheduling or email
        tools), and only to the extent necessary for them to perform those services, or where
        required by law.
      </p>
    ),
  },
  {
    heading: '6. Data Security',
    body: (
      <p>
        We take reasonable technical and organizational measures to protect your personal
        information from unauthorized access, loss, or misuse. However, no method of transmission
        over the internet is completely secure, and we cannot guarantee absolute security.
      </p>
    ),
  },
  {
    heading: '7. Your Rights',
    body: (
      <p>
        You have the right to request access to, correction of, or deletion of your personal
        information held by us. To exercise any of these rights, please contact us using the details
        below.
      </p>
    ),
  },
  {
    heading: "8. Children's Privacy",
    body: (
      <p>
        Our website and services are not directed at children under 13, and we do not knowingly
        collect personal information from children under 13.
      </p>
    ),
  },
  {
    heading: '9. Changes to This Policy',
    body: (
      <p>
        We may update this Privacy Policy from time to time. Any changes will be posted on this page
        with an updated &ldquo;Last updated&rdquo; date.
      </p>
    ),
  },
  {
    heading: '10. Contact Us',
    body: (
      <p>
        If you have any questions about this Privacy Policy or how we handle your information,
        please contact us at{' '}
        <a href={`mailto:${contact.email}`} className="text-primary-text hover:underline">
          {contact.email}
        </a>{' '}
        or {contact.phone}.
      </p>
    ),
  },
]

export default function Privacy() {
  return (
    <>
      <Seo
        title="Privacy Policy"
        description={`Learn how ${fullName} collects, uses, and protects your personal information.`}
        path="/privacy"
      />
      <LegalPageLayout title="Privacy Policy" lastUpdated="August 4, 2026" sections={SECTIONS} />
    </>
  )
}
