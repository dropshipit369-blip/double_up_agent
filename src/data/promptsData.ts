import { PromptItem } from '../types';

export const PROMPTS_DATA: PromptItem[] = [
  // 1. Business Strategy
  {
    id: 'bs-1',
    number: '1.1',
    category: 'Business Strategy',
    title: 'Idea Validation',
    prompt: `I want to build [product idea] for [target audience]. Before I write a line of code, poke holes in this idea. Tell me: (1) who specifically would pay for this and why, (2) what they're currently using instead, (3) the 3 biggest reasons this fails, (4) one pivot that makes it stronger. Be brutally honest.`
  },
  {
    id: 'bs-2',
    number: '1.2',
    category: 'Business Strategy',
    title: 'Competitive Landscape',
    prompt: `I'm building [product type] in the [industry] space. Find me the top 5 competitors, what they charge, what customers complain about in their reviews, and where the gap is that I can exploit as a solo founder with no funding. Focus on weaknesses I can actually capitalize on, not theoretical advantages.`
  },
  {
    id: 'bs-3',
    number: '1.3',
    category: 'Business Strategy',
    title: 'Pricing Strategy',
    prompt: `My product is [product description]. My target customer is [customer type] with a budget of roughly [budget range]. Give me 3 pricing options: (1) a penetration price to maximize early sales, (2) a value-based price that reflects the outcome I deliver, (3) a premium price with what I'd need to add to justify it. For each, estimate conversion rate and monthly revenue at 1,000 visitors/month.`
  },
  {
    id: 'bs-4',
    number: '1.4',
    category: 'Business Strategy',
    title: 'One-Page Business Model',
    prompt: `Write me a one-page business model for [product/service]. Include: value proposition (one sentence), customer segments, revenue streams, cost structure, key metrics to track, and the one thing that kills this business if I get it wrong. Format as a clean document I can reference weekly.`
  },
  {
    id: 'bs-5',
    number: '1.5',
    category: 'Business Strategy',
    title: '90-Day Launch Plan',
    prompt: `I have [available hours per week] hours/week and $[budget] to spend. I'm building [product]. Create a 90-day launch plan broken into 3 phases: Build (weeks 1-4), Launch (weeks 5-8), Grow (weeks 9-12). For each week, give me exactly 3 priorities — no more. I need focus, not a wishlist.`
  },
  {
    id: 'bs-6',
    number: '1.6',
    category: 'Business Strategy',
    title: 'Revenue Model Comparison',
    prompt: `I'm considering these revenue models for [product]: (1) one-time purchase at $[price], (2) monthly subscription at $[price]/mo, (3) freemium with premium tier at $[price]/mo, (4) usage-based pricing. For each model, tell me: expected LTV, churn implications, cash flow pattern, and which one a bootstrapped solo founder should pick and why.`
  },
  {
    id: 'bs-7',
    number: '1.7',
    category: 'Business Strategy',
    title: 'Customer Interview Script',
    prompt: `I need to validate [product idea] by talking to [target audience]. Write me a 15-minute customer interview script with 8 open-ended questions. Rules: no leading questions, no pitching the product, focus on understanding their current pain and what they've tried. Include follow-up probes for each question.`
  },
  {
    id: 'bs-8',
    number: '1.8',
    category: 'Business Strategy',
    title: 'Pivot Decision Framework',
    prompt: `My product [product name] has been live for [time period]. Current metrics: [key metrics — MRR, users, churn, etc.]. I'm considering pivoting to [new direction]. Give me a framework to decide: what signals say pivot, what signals say stay the course, and what's the minimum viable test I can run in 2 weeks to get a clear answer.`
  },
  {
    id: 'bs-9',
    number: '1.9',
    category: 'Business Strategy',
    title: 'Unit Economics Calculator',
    prompt: `Help me calculate unit economics for [product]. Inputs: price is $[price], estimated CAC is $[CAC], estimated monthly churn is [X]%, gross margin is [X]%, average support cost per customer is $[X]/month. Calculate: LTV, LTV:CAC ratio, payback period, and break-even customer count. Tell me if this business is viable and what lever moves the needle most.`
  },
  {
    id: 'bs-10',
    number: '1.10',
    category: 'Business Strategy',
    title: 'Moat Assessment',
    prompt: `My product is [product description]. I'm a solo founder with no VC, no team, and limited time. What realistic moats can I build? Rank these options for my situation: (1) network effects, (2) switching costs, (3) brand/community, (4) proprietary data, (5) speed of execution. For each, give me one concrete action I can take this week.`
  },

  // 2. Marketing Copy
  {
    id: 'mc-1',
    number: '2.1',
    category: 'Marketing Copy',
    title: 'Landing Page Hero Section',
    prompt: `Write 5 variations of the hero section for my landing page. Product: [product name] — [one-line description]. Target: [target audience]. Format each variation with: H1 headline (under 8 words, focus on the outcome), H2 subheadline (2 sentences, how it works + who it's for), primary CTA button text, and a social proof line.`
  },
  {
    id: 'mc-2',
    number: '2.2',
    category: 'Marketing Copy',
    title: '5-Day Welcome Email Sequence',
    prompt: `Write a 5-day welcome sequence for new free-trial signups of [product name]. Day 1: Welcome + instant win (get them to first value in 5 min). Day 2: The backstory (why I built this). Day 3: Case study / proof. Day 4: Overcoming the #1 objection ([objection]). Day 5: Urgency + upgrade offer. Tone: conversational founder-to-user.`
  },
  {
    id: 'mc-3',
    number: '2.3',
    category: 'Marketing Copy',
    title: 'Cold Outreach DM (LinkedIn / Twitter)',
    prompt: `Write 3 cold DM templates to reach [ideal customer title] about [product/service]. Constraint: under 75 words each. No "hope this finds you well." No fake flattery. Lead with a specific observation about their business/content, connect to a problem they likely have, and ask a zero-commitment question. Variation 1: Casual. Variation 2: Data-led. Variation 3: Direct offer.`
  },
  {
    id: 'mc-4',
    number: '2.4',
    category: 'Marketing Copy',
    title: 'Gumroad / Stripe Product Description',
    prompt: `Write a high-converting Gumroad product description for [product title], priced at $[price]. Target: [audience]. Include: punchy one-line hook, the problem in 3 bullet points, what's inside with bullet breakdown, who this is for vs who should NOT buy, pricing anchor (why $[price] is a steal compared to the alternative), and a 100% money-back guarantee clause.`
  },
  {
    id: 'mc-5',
    number: '2.5',
    category: 'Marketing Copy',
    title: 'Meta / Twitter Ad Copy (3 angles)',
    prompt: `Write 3 ad copy variations for [product]. Angle 1: Pain agitation — describe the nightmare of [specific task without product]. Angle 2: Contrarian take — challenge standard advice in [industry]. Angle 3: Direct outcome — "How [customer type] achieved [result] without [headache]." Include primary text, headline, and CTA for each.`
  },
  {
    id: 'mc-6',
    number: '2.6',
    category: 'Marketing Copy',
    title: 'Product Hunt Launch Pitch',
    prompt: `Write my Product Hunt launch copy for [product name]. Need: tagline (under 60 characters), first comment from maker (under 300 words, tell the personal story of why I built it solo, what it does, and special PH offer), and 5 FAQ answers to paste into the discussion.`
  },
  {
    id: 'mc-7',
    number: '2.7',
    category: 'Marketing Copy',
    title: 'Feature-to-Benefit Translator',
    prompt: `Here are the features of my product: [list 5 features]. For each feature, write: (1) what it does (feature), (2) what that means for the user (benefit), (3) the emotional payoff (transformation), (4) a one-sentence marketing bullet. Tone: clear, zero jargon, punchy.`
  },
  {
    id: 'mc-8',
    number: '2.8',
    category: 'Marketing Copy',
    title: 'Cart Abandonment Email Sequence',
    prompt: `Write a 3-part abandoned cart email sequence for [product priced at $X]. Email 1 (1 hour after): Helpful check-in, answer common questions, restore cart link. Email 2 (24 hours after): Social proof, review snippets, FAQ. Email 3 (48 hours after): Time-limited discount code for [X]% off or expiring bonus.`
  },
  {
    id: 'mc-9',
    number: '2.9',
    category: 'Marketing Copy',
    title: 'Referral Program Copy',
    prompt: `Write the in-app and email copy for a referral program for [product]. Reward: [give $X / get $X or month free]. Need: referral dashboard headline, invite email template the user can send to friends, tweet/share copy, and the notification email when a referral converts.`
  },
  {
    id: 'mc-10',
    number: '2.10',
    category: 'Marketing Copy',
    title: 'Objection Buster Matrix',
    prompt: `My product is [product name] at $[price]. The top 5 objections I hear are: (1) "too expensive", (2) "I can do this myself with free tools", (3) "I don't have time to set this up", (4) "I've never heard of your company", (5) "what if it doesn't work for my specific case". Write a 2-3 sentence response for each that addresses the concern without being defensive.`
  },

  // 3. Content Creation
  {
    id: 'cc-1',
    number: '3.1',
    category: 'Content Creation',
    title: 'Viral Twitter / X Thread from a Founder Win or Fail',
    prompt: `Write a 7-tweet thread about [founder experience: building in public, failed launch, hitting first $1K, etc.]. Tweet 1: Hook that creates an information gap without clickbait. Tweets 2-5: The story with specific numbers, screenshots/actions taken, and what went wrong. Tweet 6: The core takeaway or mental model. Tweet 7: CTA to follow for more build-in-public updates + link to [product].`
  },
  {
    id: 'cc-2',
    number: '3.2',
    category: 'Content Creation',
    title: '30-Day Build-in-Public Content Calendar',
    prompt: `Generate a 30-day content calendar for a solo founder building [product]. Mix of: lessons learned (30%), product sneak peeks (25%), industry hot takes (20%), personal wins/losses (15%), direct CTAs (10%). For each day, provide: topic, format (text, screenshot, short video), and hook.`
  },
  {
    id: 'cc-3',
    number: '3.3',
    category: 'Content Creation',
    title: 'TikTok / Shorts Script (30-60s)',
    prompt: `Write a 45-second TikTok script about [topic/product]. Structure: Hook (0-3s, visual text + pattern interrupt), Problem (3-15s, relatable pain), Solution (15-35s, show quick workflow or demo), Result (35-40s, metrics or transformation), CTA (40-45s, follow or check bio). Include visual cues in [brackets].`
  },
  {
    id: 'cc-4',
    number: '3.4',
    category: 'Content Creation',
    title: 'SEO Long-Form Pillar Outline',
    prompt: `Create a comprehensive SEO outline for the keyword: "[primary keyword]". Target audience: [audience]. Include: title tag, meta description, H2s and H3s covering search intent, semantic keywords to include naturally, recommended word count, and 3 unique angles that existing top 10 Google results miss.`
  },
  {
    id: 'cc-5',
    number: '3.5',
    category: 'Content Creation',
    title: 'Weekly Founder Newsletter Template',
    prompt: `Write an issue of a weekly founder newsletter for [niche/topic]. Structure: (1) One big idea / lesson from building this week (300 words), (2) 3 curated tools or resources I used, (3) Behind-the-scenes metrics update (revenue, users, traffic), (4) Question of the week for readers. Tone: intimate, authentic, zero corporate polish.`
  },
  {
    id: 'cc-6',
    number: '3.6',
    category: 'Content Creation',
    title: 'LinkedIn Authority Post (Contrarian)',
    prompt: `Write a LinkedIn post taking a contrarian stance on [popular trend or common advice in my niche]. Structure: Hook (short punchy sentence), the conventional wisdom, why it's flawed based on my experience as a solo founder, the alternative approach, and 3 actionable takeaways. No emojis at start of lines. Double line breaks for readability.`
  },
  {
    id: 'cc-7',
    number: '3.7',
    category: 'Content Creation',
    title: 'YouTube Video Script Outline (8-10 min)',
    prompt: `Outline a 10-minute YouTube video titled "[video title]". Audience: [target audience]. Sections: (1) Hook + promise (first 30s), (2) The problem with most advice (min 1-3), (3) Step 1: [action] (min 3-5), (4) Step 2: [action] (min 5-7), (5) Step 3: [action] (min 7-9), (6) Common mistakes + CTA (min 9-10). Include B-roll notes and retention hooks at min 2 and min 6.`
  },
  {
    id: 'cc-8',
    number: '3.8',
    category: 'Content Creation',
    title: 'Case Study / Customer Spotlight',
    prompt: `Write a customer story for [customer name / role] who used [product] to achieve [result]. Structure: The Situation (before finding product), The Problem (what was breaking), The Discovery, The Implementation (how they used it), The Results (specific numbers/metrics), Customer Quote. Format for blog post and extract 3 pull-quotes for social media.`
  },
  {
    id: 'cc-9',
    number: '3.9',
    category: 'Content Creation',
    title: 'Lead Magnet Micro-Guide Outline',
    prompt: `Outline a 5-page PDF lead magnet titled "The Solo Founder's Guide to [Specific Outcome]". Page 1: The One Mistake Costing You [Pain]. Page 2: The 3-Step Framework. Page 3: The Tool Stack (free tools only). Page 4: Real-world walkthrough. Page 5: Next steps + pitch for [my paid product]. Make it dense, actionable, and zero fluff.`
  },
  {
    id: 'cc-10',
    number: '3.10',
    category: 'Content Creation',
    title: 'Repurposing Engine',
    prompt: `Here is a long-form article I wrote: [paste article text or summary]. Repurpose this into: (1) a 5-tweet thread, (2) a LinkedIn post with carousel slide ideas, (3) a 60-second video script, (4) a 3-sentence newsletter snippet with link, (5) 3 standalone quote graphics text.`
  },

  // 4. Product Development
  {
    id: 'pd-1',
    number: '4.1',
    category: 'Product Development',
    title: 'MVP Feature Scope (Cut 50%)',
    prompt: `Here is my full feature list for [product idea]: [paste feature list]. I need to ship an MVP in [timeframe, e.g. 2 weeks] as a solo developer. Ruthlessly categorize these into: (1) Day 1 must-have (core value loop only), (2) Fast-follow (week 2-4), (3) Nice-to-have (backlog), (4) Cut completely. Defend every cut.`
  },
  {
    id: 'pd-2',
    number: '4.2',
    category: 'Product Development',
    title: 'User Story & Acceptance Criteria Generator',
    prompt: `Generate 5 key user stories for [feature name] in [product description]. Format each story as: "As a [user type], I want to [action] so that [benefit]." For each story, provide 3-5 clear acceptance criteria in Given/When/Then format, plus edge cases a solo dev should consider.`
  },
  {
    id: 'pd-3',
    number: '4.3',
    category: 'Product Development',
    title: 'Onboarding Flow Teardown',
    prompt: `Review my current onboarding flow for [product]: [describe step-by-step onboarding]. Goal: get user to their first "aha!" moment in under 3 minutes. Identify: friction points, unnecessary form fields to eliminate, where users drop off, and rewrite the flow into the minimum viable 3 steps.`
  },
  {
    id: 'pd-4',
    number: '4.4',
    category: 'Product Development',
    title: 'Churn Autopsy & Retention Strategy',
    prompt: `My monthly churn rate is [X]%. When users cancel, the most common reasons given are: [list reasons]. Analyze this churn data: what is the root cause behind these reasons, what can I automate to intervene BEFORE they cancel, and what single product improvement would have the highest retention impact?`
  },
  {
    id: 'pd-5',
    number: '4.5',
    category: 'Product Development',
    title: 'Release Notes (Engaging & Human)',
    prompt: `Write release notes for version [X.X] of [product]. Updates included: [list 2-4 features or fixes]. Tone: fun, transparent, founder-led. Highlight the user benefit of each change rather than technical details. Include a "What's next" teaser and a prompt asking users for feedback.`
  },

  // 5. Operations
  {
    id: 'op-1',
    number: '5.1',
    category: 'Operations',
    title: 'Solo Founder SOP (Standard Operating Procedure)',
    prompt: `Write an SOP for [operational task, e.g. handling customer support, processing refunds, deploying updates, weekly accounting]. Include: goal, trigger, tools needed, step-by-step checklist with checkboxes, edge cases & how to handle them, and a template response if customer communication is involved.`
  },
  {
    id: 'op-2',
    number: '5.2',
    category: 'Operations',
    title: 'Customer Support Macro Library',
    prompt: `Write 8 customer support email macros for my SaaS [product name]. Scenarios: (1) bug report received, (2) feature request acknowledge + log, (3) refund request approval, (4) billing issue, (5) how-to question with link to docs, (6) enthusiastic praise response, (7) angry customer de-escalation, (8) cancellation confirmation. Keep them warm, personal, and fast.`
  },
  {
    id: 'op-3',
    number: '5.3',
    category: 'Operations',
    title: 'Weekly Founder Review & Scorecard',
    prompt: `Design a 30-minute weekly founder review framework. Include: 5 key metrics to review (revenue, traffic, churn, active users, support tickets), 3 reflective questions on what moved the needle vs wasted time, pipeline check for upcoming launches, and a prioritized template for the 3 MITs (Most Important Tasks) for the coming week.`
  },
  {
    id: 'op-4',
    number: '5.4',
    category: 'Operations',
    title: 'AI Automation Audit for Solo Operations',
    prompt: `Here is a breakdown of how I spend my 40 hours per week as a solo founder: [paste rough hours spent on coding, marketing, support, admin, content, etc.]. Identify: (1) the top 3 tasks that can be fully automated with AI tools today, (2) 2 tasks that can be semi-automated with prompts/templates, (3) estimated hours saved per week and what I should reinvest that time into.`
  },
  {
    id: 'op-5',
    number: '5.5',
    category: 'Operations',
    title: 'Emergency Incident Response Protocol',
    prompt: `Write an incident response runbook for when my web app goes down or suffers a critical bug while I'm a solo operator. Steps: (1) triage and verification (first 5 min), (2) status page & customer communication update, (3) rollback or hotfix procedure, (4) post-mortem template to document root cause and preventative measures.`
  }
];
