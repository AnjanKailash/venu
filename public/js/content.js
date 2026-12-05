// Built-in practice content. Tech-first, most common first.
// AI generates fresh content from each user's work profile; this is the free fallback
// and the base for non-AI drills (pronunciation, grammar, phrases).

export const PRIORITIES = [
  ["meetings", "Office meetings & stand-ups"],
  ["us", "US client calls"],
  ["indian", "Indian client & stakeholder calls"],
  ["interview", "Interview preparation"],
  ["public", "Presentations & demos"],
  ["switch", "Tech ↔ business switching"],
  ["flow", "Flow & fewer fillers"],
  ["tech", "Explaining tech simply"],
  ["small", "Small talk"],
];

export const LEVELS = ["Foundations", "Everyday work", "Client & team talk", "Advanced professional"];
export const LEVEL_UP_POINTS = 20;

/* ---------- Pronunciation: [word, sounds-like, tip, sentence, level, also-accept] ---------- */
export const WORDS = [
  ["issue", "ISH-oo", "Starts with \"sh\".", "We fixed the login issue.", 1],
  ["schedule", "SKED-jool", "US style; British is SHED-yool. Pick one and keep it.", "Let's schedule a call for Monday.", 1],
  ["data", "DAY-tuh", "US style; DAH-tuh is also fine.", "The data looks correct.", 1],
  ["very", "VEH-ree", "V: top teeth touch the lower lip. Not a W.", "That was very helpful.", 1, ["vary"]],
  ["work", "WURK", "W: round your lips, no teeth.", "The fix should work now.", 1],
  ["three", "THREE", "TH: tongue lightly between your teeth. Not \"tree\".", "We have three open defects.", 1],
  ["thanks", "THANKS", "TH: tongue between teeth, then blow air.", "Thanks for joining the call.", 1],
  ["Wednesday", "WENZ-day", "The first D is silent. Two beats.", "The release is on Wednesday.", 1],
  ["often", "OFF-en", "The T is usually silent.", "We often deploy at night.", 1],
  ["comfortable", "KUMF-ter-bul", "Three beats, not four.", "I'm comfortable with that plan.", 1],
  ["focus", "FOH-kus", "Stress on FOH.", "Let's focus on the main risk.", 1],
  ["suite", "SWEET", "Sounds like \"sweet\", not \"suit\".", "We ran the full test suite.", 2, ["sweet"]],
  ["queue", "KYOO", "One sound, like the letter Q.", "The job is stuck in the queue.", 2, ["q", "cue"]],
  ["cache", "KASH", "Same as \"cash\".", "Clear the cache and try again.", 2, ["cash"]],
  ["deployment", "dih-PLOY-ment", "Stress on PLOY.", "The deployment is on Friday.", 2],
  ["environment", "en-VY-run-ment", "Don't skip the \"run\".", "It works in the test environment.", 2],
  ["component", "kum-POH-nent", "Stress on POH.", "This component failed after the upgrade.", 2],
  ["develop", "dih-VEL-up", "Stress the middle.", "We need to develop a quick fix.", 2],
  ["status", "STAT-us", "STAY-tus is also fine.", "What's the status of the ticket?", 2],
  ["upgrade", "UP-grade", "Noun: stress UP. Verb: up-GRADE.", "The upgrade went well.", 2],
  ["router", "ROW-ter", "US: rhymes with \"outer\".", "Restart the router.", 2],
  ["variable", "VAIR-ee-uh-bul", "Stress on VAIR.", "That variable is empty.", 2],
  ["architecture", "AR-ki-tek-cher", "The \"ch\" sounds like K.", "Let me explain the architecture.", 3],
  ["hierarchy", "HY-uh-rar-kee", "Four beats, stress on HY.", "Check the approval hierarchy.", 3],
  ["determine", "dih-TUR-min", "Ends like \"min\", not \"mine\".", "We need to determine the root cause.", 3],
  ["analysis", "uh-NAL-uh-sis", "Stress on NAL.", "I'll share the analysis today.", 3],
  ["integration", "in-tuh-GRAY-shun", "Stress on GRAY.", "The integration is running again.", 3],
  ["infrastructure", "IN-fruh-struk-cher", "Stress on IN.", "The infrastructure team owns that server.", 3],
  ["interpret", "in-TUR-prit", "Stress on TUR.", "How do you interpret these results?", 3],
  ["paradigm", "PAIR-uh-dime", "The G is silent.", "It's a new paradigm for testing.", 3],
  ["epitome", "ih-PIT-uh-mee", "Four beats; ends in \"mee\".", "That release was the epitome of teamwork.", 4],
  ["genre", "ZHON-ruh", "Starts with a soft \"zh\".", "It's a different genre of problem.", 4],
];

/* ---------- Grammar in context (most used first) ---------- */
export const GRAMMAR = [
  {
    id: "present-perfect", level: 1, title: "We've done it (present perfect)",
    rule: "Use have/has + past participle for recent work that matters now. No time word like \"yesterday\".",
    paragraph: "Quick update from my side. We've **completed** the regression run, and the team has **fixed** two of the three defects. I've **shared** the report with the client, but they haven't **replied** yet.",
    gaps: [
      ["We ___ (finish) the upgrade testing.", "have finished"],
      ["The client ___ (approve) the change request.", "has approved"],
      ["I ___ (not / get) access yet.", "haven't got"],
    ],
    transform: [["We completed the testing. (make it recent news)", "We've completed the testing."]],
    story: "Give a 3-sentence update on what your team has finished this week.",
  },
  {
    id: "past-vs-perfect", level: 1, title: "Yesterday vs so far (past simple vs present perfect)",
    rule: "Finished time (yesterday, last week) → past simple. Up to now (so far, already, yet) → present perfect.",
    paragraph: "We **deployed** the patch yesterday evening. So far, we **haven't seen** any errors. Last week the job **failed** twice, but this week it **has run** cleanly every night.",
    gaps: [
      ["We ___ (deploy) it last Friday.", "deployed"],
      ["So far, nobody ___ (report) an issue.", "has reported"],
      ["The job ___ (fail) twice yesterday.", "failed"],
    ],
    transform: [["We have deployed it yesterday.", "We deployed it yesterday."]],
    story: "Tell what happened in your last release and what has happened since.",
  },
  {
    id: "future", level: 1, title: "Plans: going to / will / present continuous",
    rule: "Plan already decided → going to / -ing. Decision now or promise → will ('ll).",
    paragraph: "Here's the plan. We're **going to** freeze changes on Thursday. We're **deploying** to production on Friday night. If anything breaks, I'**ll** call you right away.",
    gaps: [
      ["We ___ (go to) freeze changes on Thursday.", "are going to"],
      ["Don't worry, I ___ (send) the summary tonight.", "will send"],
      ["We ___ (meet) the client at 4.", "are meeting"],
    ],
    transform: [["I will revert back tomorrow.", "I'll get back to you tomorrow."]],
    story: "Explain next week's release plan in 3 sentences.",
  },
  {
    id: "modals", level: 2, title: "Advice and possibility: should / could / might",
    rule: "should = advice, could = option, might = maybe. Base verb after them (no \"to\").",
    paragraph: "We **should** run the full regression before go-live. We **could** skip the UI tests, but that **might** hide a layout issue. My suggestion is that we **should** keep them.",
    gaps: [
      ["We ___ test it first. (advice)", "should"],
      ["It ___ be a network issue. (maybe)", "might"],
      ["We ___ roll back if needed. (option)", "could"],
    ],
    transform: [["You must to restart the server.", "You should restart the server."]],
    story: "Give your manager two options for a risky release and recommend one.",
  },
  {
    id: "past-modals", level: 2, title: "Looking back: should have / could have / would have / must have",
    rule: "should have + past participle = it was the right thing but didn't happen. could have = it was possible. would have = imagined result. must have = you're almost sure.",
    paragraph: "The deployment **should have finished** by 9. Looking back, we **could have caught** the issue earlier if we'd run the full regression. If we hadn't rolled back, users **would have seen** errors all morning. The script **must have picked** the wrong config.",
    gaps: [
      ["We ___ (should / test) it in sub-prod first.", "should have tested"],
      ["The job ___ (must / fail) overnight — the logs stop at 2 a.m.", "must have failed"],
      ["Without the backup, we ___ (would / lose) the data.", "would have lost"],
    ],
    transform: [["It was possible for us to catch it earlier.", "We could have caught it earlier."]],
    story: "Describe a past incident: what should have happened, what could have helped.",
  },
  {
    id: "conditionals", level: 3, title: "If… (real and imagined)",
    rule: "Real future: If + present, will. Imagined now: If + past, would. Imagined past: If + had + p.p., would have.",
    paragraph: "If the smoke test **passes**, we'**ll** go live tonight. If we **had** more time, we **would** automate the checks. If we **had tested** the integration earlier, we **would have avoided** the outage.",
    gaps: [
      ["If the build ___ (fail), we'll roll back.", "fails"],
      ["If we ___ (have) a staging copy, we would test there.", "had"],
      ["If they had told us, we ___ (prepare).", "would have prepared"],
    ],
    transform: [["If we will get approval, we deploy.", "If we get approval, we'll deploy."]],
    story: "Explain to a client what happens if the release slips.",
  },
  {
    id: "passive", level: 3, title: "Focus on the work: passive voice",
    rule: "be + past participle when the action matters more than who did it. Common in status updates.",
    paragraph: "The change **was approved** by the CAB on Monday. The patch **has been applied** to all three instances, and the results **are being reviewed** now. The report **will be shared** by end of day.",
    gaps: [
      ["The change request ___ (approve) yesterday.", "was approved"],
      ["The fix ___ (already / deploy).", "has already been deployed"],
      ["The logs ___ (review) right now.", "are being reviewed"],
    ],
    transform: [["Somebody deleted the record.", "The record was deleted."]],
    story: "Give a status update using at least two passive sentences.",
  },
  {
    id: "reported", level: 3, title: "Reporting what others said",
    rule: "said (that) + one tense back. asked if / asked whether for yes-no questions.",
    paragraph: "The client **said** they **wanted** the release on Friday. Their manager **asked whether** we **could** add one more fix. I **told** them we **would** check the impact and **get** back by noon.",
    gaps: [
      ["She said she ___ (be) busy.", "was"],
      ["He asked ___ we could deploy earlier.", "whether"],
      ["They told us they ___ (need) more time.", "needed"],
    ],
    transform: [["Client: \"We need it by Friday.\"", "The client said they needed it by Friday."]],
    story: "Report a recent conversation with a client or manager.",
  },
  {
    id: "articles", level: 4, title: "a / an / the and small words",
    rule: "a/an = one of many, first mention. the = the specific one we both know. No article for general plurals.",
    paragraph: "We found **an** issue in **the** integration layer. **The** issue only appears when **a** user has two roles. **Releases** on Fridays are risky, so we moved **the** release to Tuesday.",
    gaps: [
      ["I'm ___ engineer on the upgrade team.", "an"],
      ["Please restart ___ server we discussed.", "the"],
      ["We had ___ call with the client.", "a"],
    ],
    transform: [["I am having 9 years experience.", "I have nine years of experience."]],
    story: "Introduce yourself and your team in 3 sentences.",
  },
];

/* ---------- Spoken forms ---------- */
export const SPOKEN = [
  ["going to", "gonna", "We're gonna push this to Friday.", "Casual and internal only. Say \"going to\" in interviews and formal calls."],
  ["want to", "wanna", "Do you wanna take this one?", "Casual only."],
  ["have got to", "gotta", "We've gotta fix this before go-live.", "Casual only."],
  ["kind of", "kinda", "It's kinda slow today.", "Casual only; also a filler if overused."],
  ["let me", "lemme", "Lemme check the logs.", "Very casual; fine in quick team chats."],
  ["should have", "should've", "We should've tested it.", "Natural everywhere in speech."],
  ["we will", "we'll", "We'll share the report.", "Natural everywhere in speech."],
  ["it is", "it's", "It's on track.", "Natural everywhere in speech."],
  ["do not", "don't", "Don't worry, it's fixed.", "Natural everywhere in speech."],
];

/* ---------- Phrase library (most common first). cat = moment ---------- */
export const PHRASE_CATS = [
  ["open", "Opening"], ["context", "Setting context"], ["status", "Status & progress"],
  ["time", "Buying time"], ["disagree", "Disagreeing politely"], ["bad", "Bad news"],
  ["transition", "Transitions"], ["summary", "Summarising"], ["close", "Closing with an ask"],
  ["small", "Small talk"],
];

export const PHRASES = [
  ["status", 1, "It's on track.", "Simple, confident status."],
  ["status", 1, "I'll keep you posted.", "Promise updates."],
  ["status", 1, "I'll loop you in.", "Add someone to an email or discussion."],
  ["close", 1, "I'll get back to you by end of day.", "Instead of \"I will revert\"."],
  ["time", 1, "Could you repeat that, please?", "When you didn't hear clearly."],
  ["time", 1, "Sorry, I didn't catch that.", "Polite way to say you missed it."],
  ["time", 1, "Give me a second to check.", "Calm pause instead of \"umm\"."],
  ["open", 1, "Thanks for joining, everyone.", "Start any call warmly."],
  ["small", 1, "How's your week going?", "Friendly opener."],
  ["small", 1, "Any plans for the weekend?", "Friday small talk."],
  ["context", 2, "Let me set the context in thirty seconds.", "Start an update with clarity."],
  ["context", 2, "Quick background before we dive in.", "Bring people up to speed."],
  ["status", 2, "The release slipped by two days.", "Instead of \"got delayed\"."],
  ["status", 2, "We're tracking two open risks.", "Shows control."],
  ["status", 2, "We've wrapped up testing.", "Sounds natural for finished work."],
  ["transition", 2, "Coming back to the main point…", "Return after a side topic."],
  ["transition", 2, "On a related note…", "Connect two topics smoothly."],
  ["disagree", 2, "I see your point, but…", "Soft disagreement."],
  ["disagree", 2, "Can I offer a different view?", "Polite way in."],
  ["time", 2, "That's a fair question. Let me think it through.", "Buy time confidently."],
  ["summary", 2, "So, to sum up…", "Signal the summary."],
  ["close", 2, "Let's take this offline.", "Park a side discussion."],
  ["open", 2, "Here's what I'd like to cover today.", "Agenda opener."],
  ["bad", 2, "I'll be upfront with you.", "Before honest bad news."],
  ["status", 3, "These are our big rocks for this release.", "Top priorities. Use once, not every call."],
  ["status", 3, "The UI changes took a back seat while we stabilised the upgrade.", "\"Took a back seat\" = deprioritised, NOT delayed."],
  ["status", 3, "We've de-risked the critical paths.", "Reassure about risk."],
  ["context", 3, "The root cause sits in the integration layer.", "Locate a problem precisely."],
  ["bad", 3, "We've pushed the go-live out by two days to de-risk it.", "Bad news with a reason."],
  ["bad", 3, "Better a short wait than a rollback.", "Make a delay sound wise."],
  ["disagree", 3, "I'd push back gently on that.", "Disagree with a senior person."],
  ["disagree", 3, "Let's pressure-test that assumption.", "Challenge an idea, not a person."],
  ["transition", 3, "Let me step back for a moment.", "Move from detail to big picture."],
  ["transition", 3, "To put it simply…", "Translate tech into business."],
  ["summary", 3, "The short version is…", "Lead with the conclusion."],
  ["close", 3, "So the ask from my side is…", "End with a clear request."],
  ["close", 3, "What would make this a yes for you?", "Move a client to a decision."],
  ["open", 3, "Let me paint the picture first.", "Before a complex explanation."],
  ["status", 4, "We're in a good place, with one caveat.", "Balanced status."],
  ["bad", 4, "I won't sugar-coat it: we missed the window.", "Very direct honesty."],
  ["transition", 4, "Here's where it gets interesting.", "Hook the audience in a demo."],
  ["summary", 4, "If you remember one thing from today, let it be this.", "Strong presentation closer."],
  ["disagree", 4, "I hear you, and I'd still recommend Tuesday.", "Firm but warm."],
  ["context", 4, "Think of it like renovating a house while people live in it.", "Analogy for upgrades."],
  ["close", 4, "Let's align on next steps and owners.", "Crisp meeting close."],
];

/* ---------- Read & remember fallback paragraphs ---------- */
export const PARAGRAPHS = [
  { level: 1, title: "Stand-up update", text: "Yesterday I finished testing the upgrade on the sub-production instance. Two custom workflows failed after the upgrade. Today I'm fixing them and re-running the regression tests. I don't have any blockers right now." },
  { level: 1, title: "Asking for help", text: "Hi, do you have a minute? I'm stuck on a small issue. The page doesn't load after my change. Could you take a quick look with me? Thanks a lot." },
  { level: 2, title: "Release delay to a client", text: "Thanks for joining. I want to give you a quick update on the release. We found a data issue during final testing, so we've decided to move the deployment by two days. The new date is Thursday evening, your time, and I'll send a written summary after this call." },
  { level: 2, title: "Pushing back politely", text: "I understand why this feature is important. My concern is the timeline. If we add it to this release, we'd have to skip part of the testing, and that increases the risk. Could we deliver the core fix this week and plan the feature for the next release?" },
  { level: 3, title: "From tech to business", text: "Let me step back from the technical details for a moment. In simple terms, the fix is ready and tested. For the business, it means users will stop seeing the error from Monday. If it helps, I can walk you through the root cause afterwards." },
  { level: 3, title: "Change management risk", text: "This change touches the approval workflow that every team uses. The risk is low, but the impact would be high if something went wrong. That's why we'd like to deploy it during the weekend window, with a tested rollback plan ready." },
  { level: 4, title: "Opening a demo", text: "Good afternoon, everyone. In the next ten minutes, I'll show you how our new deployment checklist cut our failed releases in half. First, the problem we were solving. Then a quick live demo. And finally, what this means for your team." },
];

/* ---------- Role-play scenarios (fallback ideas; AI adapts them to the profile) ---------- */
export const SCENARIOS = [
  { pri: "meetings", level: 1, title: "Daily stand-up", them: "your scrum master", brief: "Give your update: yesterday, today, blockers." },
  { pri: "meetings", level: 2, title: "Why is testing late?", them: "your manager", brief: "Explain why upgrade testing is taking longer than planned." },
  { pri: "us", level: 2, title: "First call with a US client", them: "a US client lead", brief: "Introduce yourself and set the agenda." },
  { pri: "us", level: 3, title: "Release slipped", them: "an unhappy US client", brief: "Explain why go-live moved and what happens next." },
  { pri: "us", level: 3, title: "Out-of-scope request", them: "a US product owner", brief: "Respond politely to a request that isn't in scope." },
  { pri: "indian", level: 2, title: "Escalation call", them: "an upset stakeholder", brief: "Calm the situation and give a plan." },
  { pri: "interview", level: 2, title: "Tell me about yourself", them: "an interviewer", brief: "Introduce your experience in under a minute." },
  { pri: "interview", level: 3, title: "A challenging problem", them: "an interviewer", brief: "Use situation, task, action, result." },
  { pri: "public", level: 3, title: "Open a demo", them: "an audience of managers", brief: "Open a 5-minute demo with a hook." },
  { pri: "switch", level: 3, title: "Director joins mid-call", them: "a director", brief: "Switch from root-cause detail to business impact." },
  { pri: "tech", level: 2, title: "Explain an API", them: "a non-technical colleague", brief: "Explain what an API is, simply." },
  { pri: "small", level: 1, title: "Monday small talk", them: "a friendly colleague", brief: "Chat about the weekend and keep it going." },
];

export const DEBATE_TOPICS = [
  "Should work from home be permanent for tech teams?",
  "Is it better to release small changes often or big releases rarely?",
  "Should every developer be on call for production?",
  "Will AI replace most manual testing in five years?",
  "Are certifications more valuable than experience?",
  "Should companies allow Friday deployments?",
  "Is a four-day work week good for productivity?",
  "Should new joiners start in the office, not remote?",
];
