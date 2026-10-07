import { LegalPageLayout } from '@/components/common/LegalPageLayout'
import { Seo } from '@/components/seo'
import { SITE_CONFIG } from '@/config/site'

const { fullName, contact } = SITE_CONFIG

const SECTIONS = [
  {
    heading: '1. Acceptance of Terms',
    body: (
      <p>
        By accessing or using the {fullName} website, or by booking or receiving any of our
        services, you agree to be bound by these Terms & Conditions. If you do not agree with any
        part of these terms, please do not use our website or services.
      </p>
    ),
  },
  {
    heading: '2. Our Services',
    body: (
      <p>
        {fullName} offers manicure, pedicure, gel, nail extension and nail art services as described on our
        website. Service descriptions, pricing, and availability are subject to change without
        notice, and final pricing will always be confirmed with you before your appointment.
      </p>
    ),
  },
  {
    heading: '3. Appointments & Cancellations',
    body: (
      <ul className="list-disc pl-6">
        <li>Appointments can be requested through our website, by phone, or via WhatsApp.</li>
        <li>We recommend cancelling or rescheduling at least 24 hours in advance.</li>
        <li>
          Late cancellations or no-shows may be subject to a cancellation fee at our discretion.
        </li>
      </ul>
    ),
  },
  {
    heading: '4. Pricing & Payment',
    body: (
      <p>
        All prices are listed in USD and are subject to change. Payment is due at the time services
        are rendered unless otherwise agreed in advance. Promotional offers and discounts are valid
        only for the period stated and cannot be combined unless explicitly noted.
      </p>
    ),
  },
  {
    heading: '5. Client Conduct',
    body: (
      <p>
        We ask all clients to treat our staff and other clients with respect. We reserve the right
        to refuse service to anyone behaving in an abusive, unsafe, or disruptive manner.
      </p>
    ),
  },
  {
    heading: '6. Intellectual Property',
    body: (
      <p>
        All content on this website — including text, images, and the {fullName} name and logo — is
        our property or used under license, and may not be reproduced or used without our prior
        written consent.
      </p>
    ),
  },
  {
    heading: '7. Limitation of Liability',
    body: (
      <p>
        While we take great care in providing our services, {fullName} is not liable for any
        indirect, incidental, or consequential damages arising from the use of our website or
        services, except where such liability cannot be excluded by law.
      </p>
    ),
  },
  {
    heading: '8. Changes to These Terms',
    body: (
      <p>
        We may revise these Terms & Conditions from time to time. Continued use of our website or
        services after changes are posted constitutes acceptance of the updated terms.
      </p>
    ),
  },
  {
    heading: '9. Contact Us',
    body: (
      <p>
        Questions about these Terms & Conditions can be directed to{' '}
        <a href={`mailto:${contact.email}`} className="text-primary-text hover:underline">
          {contact.email}
        </a>{' '}
        or {contact.phone}.
      </p>
    ),
  },
]

export default function Terms() {
  return (
    <>
      <Seo
        title="Terms & Conditions"
        description={`Read the terms and conditions for using the ${fullName} website and booking our services.`}
        path="/terms"
      />
      <LegalPageLayout
        title="Terms & Conditions"
        lastUpdated="August 4, 2026"
        sections={SECTIONS}
      />
    </>
  )
}
