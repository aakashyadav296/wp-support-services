/* Advanced AI Tools — the paid catalog.
   Populated from demand research (see output/research/ai_tools_*_2026-12-04.md).
   Each tool: name, category, description, url (real working page), tag, optional badge.
   Free-directory equivalents link back to /tools/; advanced-only builds get their own URL. */
window.ADVANCED_TOOLS = [
  {
    name: 'GST Invoice Pre-Submission Checker',
    category: 'Documents · India',
    description: 'Validate a GST invoice before submission — GSTIN checksum, HSN/SAC format, and the CGST/SGST/IGST split against place of supply. Rule-based on CGST Rules 46/47.',
    url: 'gst-invoice-checker.html',
    tag: 'Rule-based',
    badge: 'Live'
  },
  {
    name: 'Indian Document Format Validator',
    category: 'Documents · India',
    description: 'Validate PAN, Aadhaar, Voter ID, Passport, Driving Licence and GSTIN formats before ITR, GST, Udyam, bank KYC or visa submission. GSTIN checksum verified; the rest are strict format checks.',
    url: 'indian-doc-validator.html',
    tag: 'Format checks',
    badge: 'Live'
  },
  {
    name: 'Resume Keyword Gap + Bullet Diff',
    category: 'Careers',
    description: 'Compare your resume against a job description: keyword gap analysis and bullet review. Never invents experience — add missing terms only where you genuinely have the skill.',
    url: 'resume-diff.html',
    tag: 'No-AI',
    badge: 'Live'
  },
  {
    name: 'Bulk Resume & Cover Letter Pack',
    category: 'Careers',
    description: 'Generate tailored resumes and cover letters for many job applications at once — batch templates, per-role keyword matching, and a clean print/PDF layout for each output.',
    url: '../tools/#tool-meta',
    tag: 'Bulk',
    badge: 'Top request'
  },
  {
    name: 'Country Invoice & Tax Document Builder',
    category: 'Documents',
    description: 'Generate compliance-ready invoices and tax documents for India (GST), UAE/GCC (VAT), Germany (DIN/Pflichtangaben), Brazil (CPF/CNPJ), Chile (RUT) and the US (W-9/W-2).',
    url: '../tools/',
    tag: 'Country-specific'
  },
  {
    name: 'SEO Content Brief Generator',
    category: 'Marketing',
    description: 'Turn a keyword into a full content brief — title options, meta description, outline, internal-link targets and on-page checklist for WordPress publishing.',
    url: '../tools/',
    tag: 'SEO'
  },
  {
    name: 'Bulk Email & SPF/DKIM/DMARC Pack',
    category: 'Infrastructure',
    description: 'Bulk DNS record builders and email-authentication packs for domains at scale, with warning checks before you break deliverability.',
    url: '../tools/#tool-email-records',
    tag: 'Bulk'
  },
  {
    name: 'AI Prompt & Agent Workflow Templates',
    category: 'AI Agents',
    description: 'A library of tested prompt and agent-workflow templates for n8n, Hermes, CrewAI and MCP — with the structure that actually produces useful output.',
    url: '../agentic-ai.html',
    tag: 'Agents'
  },
  {
    name: 'Premium WordPress Rescue Templates',
    category: 'WordPress',
    description: 'Prepared response templates and diagnostic checklists for the most common emergency calls: WSOD, checkout failure, malware triage and update rollback.',
    url: '../services/catalog/wordpress-emergency-support.html',
    tag: 'Templates'
  },
  {
    name: 'Bulk & Batch Tools',
    category: 'Bulk',
    description: 'Batch-process multiple files, domains or inputs in one pass — the productivity layer the free one-at-a-time tools do not cover.',
    url: '../tools/',
    tag: 'Bulk',
    badge: 'Advanced only'
  },
  {
    name: 'Career & Marketing Asset Packs',
    category: 'Assets',
    description: 'Premium packs for personal and client branding: LinkedIn profile optimization, outreach sequences, and LinkedIn/poster asset templates.',
    url: '../tools/',
    tag: 'Assets',
    badge: 'Premium'
  }
];