import gelImg from '@/assets/images/nails/gel.webp'
import extensionsImg from '@/assets/images/nails/extensions.webp'

/**
 * Content for the Academy / "Education" page (src/pages/Education.jsx) —
 * course listings, what every course includes, and its FAQ. Kept together
 * since all three are specific to this one page.
 *
 * Fees are not published here on purpose: they change per intake, so the
 * page sends students to WhatsApp for the current fee instead of showing a
 * number that may be out of date.
 */
export const ACADEMY_COURSES = [
  {
    id: 'professional-nail-technician',
    image: extensionsImg,
    imageAlt: 'Nail extension training at the Jasmine Aesthetic Studio Academy',
    duration: '8 Weeks',
    level: 'Beginner → Advanced',
    title: 'Professional Nail Technician',
    price: 'Fee on request',
    description:
      'Our complete, career-track programme — everything you need to work behind a nail bar, with real-client practice built in.',
    highlights: [
      'Nail anatomy, hygiene & sterilisation',
      'Classic & spa manicures and pedicures',
      'Gel polish application & safe removal',
      'Acrylic, polygel & soft-gel extensions',
      'Nail shapes, filing & e-file basics',
      'Nail art: French, ombré, chrome & hand-painted',
      'Client consultation & aftercare',
      'Supervised practice on real clients',
    ],
  },
  {
    id: 'gel-and-nail-art',
    image: gelImg,
    imageAlt: 'Gel polish and nail art practice at the Jasmine Aesthetic Studio Academy',
    duration: '3 Weeks',
    level: 'Beginner',
    title: 'Gel & Nail Art Essentials',
    price: 'Fee on request',
    description:
      'A focused short course for a job-ready gel polish finish and the nail-art techniques clients ask for most.',
    highlights: [
      'Prep & cuticle care',
      'Gel polish application & removal',
      'French & ombré',
      'Chrome & cat-eye finishes',
      'Simple hand-painted designs',
      'Client handling',
    ],
  },
]

export const ACADEMY_INCLUDES = [
  {
    title: 'Academy Certificate',
    description: 'A Jasmine Aesthetic Studio Academy certificate on completing your course.',
  },
  {
    title: 'Hands-On, Real Clients',
    description: 'You practise on real clients, not just practice tips, from early on.',
  },
  {
    title: 'Small Batches',
    description: 'Limited seats per intake so every student gets one-to-one attention.',
  },
  {
    title: 'Kit Guidance',
    description: "We tell you exactly what to buy — and why — so you don't waste money.",
  },
  {
    title: 'Flexible Timings',
    description: 'Weekday and weekend batches to fit around work and study.',
  },
  {
    title: 'Career Support',
    description: 'Top graduates are considered for nail artist roles at our branches.',
  },
]

export const ACADEMY_FAQS = [
  {
    id: 'experience',
    question: 'Do I need prior experience to enrol?',
    answer:
      'No — both courses start from the basics, so complete beginners are welcome. Working technicians can join the advanced extension and art modules too.',
  },
  {
    id: 'certificate',
    question: 'Will I get a certificate?',
    answer: 'Yes — every graduate receives a Jasmine Aesthetic Studio Academy certificate on completing their course.',
  },
  {
    id: 'duration',
    question: 'How long are the courses?',
    answer:
      'The Professional Nail Technician course runs 8 weeks; Gel & Nail Art Essentials runs 3 weeks. Both are taught in small batches with hands-on practice throughout.',
  },
  {
    id: 'kits',
    question: 'Do you provide kits and models for practice?',
    answer:
      'Practice clients are arranged for you during the course. For your own kit, our team gives you a clear shopping list so you only buy what you actually need.',
  },
  {
    id: 'enrol',
    question: 'How do I enrol and what are the fees?',
    answer:
      'Message us on WhatsApp or email to check seat availability and the current fee for your chosen course, then reserve your seat with a deposit.',
  },
]
