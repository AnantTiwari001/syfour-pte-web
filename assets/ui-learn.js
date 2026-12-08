/* ============================================================================
 * Syfour Prep PTE v2 — Learn Hub & Distraction-Free Focused Workspaces
 * Exposes window.SyfourViewsLearn (classic browser script, zero bundler)
 * ============================================================================ */
(function (global) {
  "use strict";

  var RA_GUIDE_STORAGE_KEY = "syfour_pte_ra_guide_seen_v2";
  var RA_SEEN_STORAGE_KEY = "syfour_pte_ra_seen_ids_v2";
  var PREF_ACCENT_STORAGE_KEY = "syfour_pte_preferred_accent";
  var ENTRY_FLOW_SESSION_KEY = "syfour_pte_entry_flow";
  var NEPALI_STORAGE_KEY = "syfour_pte_nepali_coach";

  var VALID_ACCENTS = ["en-AU", "en-GB", "en-US", "en-IN"];
  var ACCENT_LABELS = {
    "en-AU": "AU",
    "en-GB": "UK",
    "en-US": "US",
    "en-IN": "IN",
  };
  var ACCENT_FULL_LABELS = {
    "en-AU": "Australian (en-AU)",
    "en-GB": "British (en-GB)",
    "en-US": "North American (en-US)",
    "en-IN": "Indian (en-IN)",
  };

  var SESSION_ALIASES = {
    "read-aloud": "read-aloud",
    "repeat-sentence": "repeat-sentence",
    "asq": "answer-short-question",
    "answer-short-question": "answer-short-question",
    "describe-image": "describe-image",
    "retell-lecture": "retell-lecture",
    "sgd": "summarize-group-discussion",
    "summarize-group-discussion": "summarize-group-discussion",
    "rts": "respond-to-situation",
    "respond-to-situation": "respond-to-situation",
    "wfd": "write-from-dictation",
    "write-from-dictation": "write-from-dictation",
    "sst": "summarize-spoken-text",
    "summarize-spoken-text": "summarize-spoken-text",
    "reading-fib": "fill-in-blanks",
    "fib": "fill-in-blanks",
    "fill-in-blanks": "fill-in-blanks",
    "reorder": "reorder-paragraphs",
    "reorder-paragraphs": "reorder-paragraphs",
    "swt": "summarize-written-text",
    "summarize-written-text": "summarize-written-text",
    "essay": "write-essay",
    "write-essay": "write-essay",
    "originality": "originality-check",
    "originality-check": "originality-check",
    "template-audit": "originality-check",
  };

  var SESSION_NODE_MAP = {
    "read-aloud": "read-aloud",
    "repeat-sentence": "repeat-sentence",
    "answer-short-question": "repeat-sentence",
    "describe-image": "describe-retell",
    "retell-lecture": "describe-retell",
    "summarize-group-discussion": "summarize-group-discussion",
    "respond-to-situation": "respond-to-situation",
    "summarize-written-text": "summarize-written-text",
    "write-essay": "write-essay",
    "originality-check": "write-essay",
    "fill-in-blanks": "reading-collocation-fib",
    "reorder-paragraphs": "reading-discourse-reorder",
    "write-from-dictation": "listening-dictation-sst",
    "summarize-spoken-text": "listening-dictation-sst",
  };

  var ROOT_SKILL_IDS = [
    "read-aloud",
    "repeat-sentence",
    "describe-retell",
    "summarize-group-discussion",
    "respond-to-situation",
    "summarize-written-text",
    "write-essay",
    "reading-collocation-fib",
    "reading-discourse-reorder",
    "listening-dictation-sst",
  ];

  var LEARN_MODE_ROUTES = {
    "feed": "feed",
    "sprint": "sprint",
    "sprint-10m": "sprint-10m",
    "sprint_10m": "sprint-10m",
    "course": "course",
    "topic": "topic",
    "practice": "practice",
  };

  var SKILL_PANEL_DEFS = [
    {
      key: "speaking",
      cls: "skill-speaking",
      title: "Speaking",
      chipCls: "chip-flame",
      sessions: [
        "read-aloud",
        "repeat-sentence",
        "describe-image",
        "retell-lecture",
        "respond-to-situation",
        "summarize-group-discussion",
      ],
    },
    {
      key: "writing",
      cls: "skill-writing",
      title: "Writing",
      chipCls: "chip-violet",
      sessions: [
        "summarize-written-text",
        "write-essay",
        "originality-check",
      ],
    },
    {
      key: "reading",
      cls: "skill-reading",
      title: "Reading",
      chipCls: "chip-emerald",
      sessions: [
        "fill-in-blanks",
        "reorder-paragraphs",
      ],
    },
    {
      key: "listening",
      cls: "skill-listening",
      title: "Listening",
      chipCls: "chip-blue",
      sessions: [
        "write-from-dictation",
        "summarize-spoken-text",
        "answer-short-question",
      ],
    },
  ];

  var MISCONCEPTION_LABELS = {
    "np-dropped-final-consonants": "Dropping word-final consonants (-s, -ed, -t)",
    "np-flat-stress": "Flat syllable-timed rhythm",
    "np-repeat-final-consonant-drop": "Clipping plural -s / past -ed endings in fast repeats",
    "np-describe-image-template-filler": "Memorized chart scripts instead of real numbers & trends",
    "np-retell-missing-cause": "Listing isolated nouns without cause-and-effect links",
    "np-template-overuse-sgd": "Using single-speaker filler instead of attributing speakers",
    "np-template-overuse-rts": "Rigid scripted openings mismatched to the listener",
    "np-template-overuse-essay": "Recycled boilerplate essay openers",
    "np-template-overuse-swt": "Copied clauses chained with generic connectors",
    "np-fib-meaning-over-collocation": "Picking loose synonyms that break collocation",
    "np-fib-grammar-agreement": "Skipping post-blank prepositions or verb agreement",
    "np-reorder-topic-before-pronoun": "Placing an unresolved pronoun before its antecedent",
    "np-wfd-inflection-drop": "Missing unstressed articles, -s, or -ed endings",
    "np-sst-verbatim-copy": "Copying verbatim fragments over the 50–70 word target",
  };

  var CERTAINTY_OPTIONS = [
    { value: 0.25, label: "Guessing (0.25)" },
    { value: 0.65, label: "Fairly sure (0.65)" },
    { value: 0.95, label: "100% sure (0.95)" },
  ];

  var SESSION_META = {
    "read-aloud": {
      sessionId: "read-aloud",
      title: "Read Aloud",
      shortDescription: "Crisp final consonants, steady pacing, and natural phrasing across 20 passages.",
      questionType: "read_aloud",
      estimatedMinutes: 6,
      xp: 45,
      badge: "High Impact",
      targetSkills: ["Speaking", "Reading"],
      hasAudio: true,
      hasAccent: true,
      hasLoop: true,
      hasGuides: true,
      poolSize: 5,
    },
    "repeat-sentence": {
      sessionId: "repeat-sentence",
      title: "Repeat Sentence",
      shortDescription: "Build clean short-term recall from 7-word warmups to 16-word academic sentences.",
      questionType: "repeat_sentence",
      estimatedMinutes: 6,
      xp: 35,
      badge: "High Impact",
      targetSkills: ["Listening", "Speaking"],
      hasAudio: true,
      hasAccent: true,
      hasLoop: true,
      hasGuides: false,
      poolSize: 5,
    },
    "write-from-dictation": {
      sessionId: "write-from-dictation",
      title: "Write from Dictation",
      shortDescription: "Lock in plural -s, -ed endings, and tricky academic spellings across accents.",
      questionType: "write_from_dictation",
      estimatedMinutes: 6,
      xp: 35,
      badge: "Top Score Driver",
      targetSkills: ["Listening", "Writing"],
      hasAudio: true,
      hasAccent: true,
      hasLoop: true,
      hasGuides: false,
      poolSize: 5,
    },
    "fill-in-blanks": {
      sessionId: "fill-in-blanks",
      title: "Reading: Fill in the Blanks",
      shortDescription: "Tap inline gaps to master academic collocations, prepositions, and word forms.",
      questionType: "reading_writing_fib",
      estimatedMinutes: 7,
      xp: 35,
      badge: "High Impact",
      targetSkills: ["Reading", "Writing"],
      hasAudio: false,
      hasAccent: false,
      hasLoop: false,
      hasGuides: false,
      poolSize: 5,
    },
    "describe-image": {
      sessionId: "describe-image",
      title: "Describe Image",
      shortDescription: "Turn charts, cycles, and tables into clear spoken key facts without stiff templates.",
      questionType: "describe_image",
      estimatedMinutes: 7,
      xp: 40,
      badge: "Trending",
      targetSkills: ["Speaking"],
      hasAudio: false,
      hasAccent: false,
      hasLoop: false,
      hasGuides: false,
      poolSize: 5,
    },
    "summarize-group-discussion": {
      sessionId: "summarize-group-discussion",
      title: "Summarize Group Discussion",
      shortDescription: "Track three speakers on a clean noteboard and attribute viewpoints in your own voice.",
      questionType: "summarize_group_discussion",
      estimatedMinutes: 8,
      xp: 45,
      badge: "Trending",
      targetSkills: ["Listening", "Speaking"],
      hasAudio: true,
      hasAccent: true,
      hasLoop: true,
      hasGuides: false,
      poolSize: 5,
    },
    "respond-to-situation": {
      sessionId: "respond-to-situation",
      title: "Respond to a Situation",
      shortDescription: "Match tone and register naturally for professors, classmates, and shift managers.",
      questionType: "respond_to_situation",
      estimatedMinutes: 6,
      xp: 35,
      badge: "Quick Win",
      targetSkills: ["Speaking"],
      hasAudio: false,
      hasAccent: false,
      hasLoop: false,
      hasGuides: false,
      poolSize: 5,
    },
    "summarize-spoken-text": {
      sessionId: "summarize-spoken-text",
      title: "Summarize Spoken Text",
      shortDescription: "Compress spoken lectures into a crisp 50–70 word summary covering core points.",
      questionType: "summarize_spoken_text",
      estimatedMinutes: 8,
      xp: 40,
      badge: "High Impact",
      targetSkills: ["Listening", "Writing"],
      hasAudio: true,
      hasAccent: true,
      hasLoop: true,
      hasGuides: false,
      poolSize: 5,
    },
    "write-essay": {
      sessionId: "write-essay",
      title: "Write Essay",
      shortDescription: "Draft natural 200–300 word essays with balanced reasoning and clean cohesion.",
      questionType: "write_essay",
      estimatedMinutes: 12,
      xp: 50,
      badge: "High Impact",
      targetSkills: ["Writing"],
      hasAudio: false,
      hasAccent: false,
      hasLoop: false,
      hasGuides: false,
      poolSize: 5,
    },
    "retell-lecture": {
      sessionId: "retell-lecture",
      title: "Retell Lecture",
      shortDescription: "Take fast 3-column notes while listening and deliver an unscripted 40-second retell.",
      questionType: "retell_lecture",
      estimatedMinutes: 7,
      xp: 40,
      badge: "Trending",
      targetSkills: ["Listening", "Speaking"],
      hasAudio: true,
      hasAccent: true,
      hasLoop: true,
      hasGuides: false,
      poolSize: 5,
    },
    "summarize-written-text": {
      sessionId: "summarize-written-text",
      title: "Summarize Written Text",
      shortDescription: "Combine key arguments into a single well-punctuated 5–75 word sentence.",
      questionType: "summarize_written_text",
      estimatedMinutes: 7,
      xp: 35,
      badge: "Quick Win",
      targetSkills: ["Reading", "Writing"],
      hasAudio: false,
      hasAccent: false,
      hasLoop: false,
      hasGuides: false,
      poolSize: 5,
    },
    "reorder-paragraphs": {
      sessionId: "reorder-paragraphs",
      title: "Reorder Paragraphs",
      shortDescription: "Spot pronoun links, chronology, and claim-to-evidence flow across paragraph pairs.",
      questionType: "reorder_paragraphs",
      estimatedMinutes: 6,
      xp: 35,
      badge: "Quick Win",
      targetSkills: ["Reading"],
      hasAudio: false,
      hasAccent: false,
      hasLoop: false,
      hasGuides: false,
      poolSize: 5,
    },
    "answer-short-question": {
      sessionId: "answer-short-question",
      title: "Answer Short Question",
      shortDescription: "Fast audio-only rapid fire across 24 general knowledge questions with live streak.",
      questionType: "answer_short_question",
      estimatedMinutes: 4,
      xp: 20,
      badge: "Quick Win",
      targetSkills: ["Listening", "Speaking"],
      hasAudio: true,
      hasAccent: true,
      hasLoop: false,
      hasGuides: false,
      poolSize: 5,
    },
    "originality-check": {
      sessionId: "originality-check",
      title: "Originality & Phrasing Check",
      shortDescription: "Check any of the 7 open-response tasks for stiff phrasing and tap instant rewrites.",
      questionType: "originality_check",
      estimatedMinutes: 5,
      xp: 25,
      badge: "Tool",
      targetSkills: ["Speaking", "Writing"],
      hasAudio: false,
      hasAccent: false,
      hasLoop: false,
      hasGuides: false,
      poolSize: 1,
    },
  };

  var ALL_SESSION_ORDER = [
    "read-aloud",
    "repeat-sentence",
    "write-from-dictation",
    "fill-in-blanks",
    "describe-image",
    "summarize-group-discussion",
    "respond-to-situation",
    "summarize-spoken-text",
    "write-essay",
    "retell-lecture",
    "summarize-written-text",
    "reorder-paragraphs",
    "answer-short-question",
    "originality-check",
  ];

  var STUDIO_TAUGHT_STORAGE_PREFIX = "syfour_pte_taught_";

  var STUDIO_TEACH_BRIEFS = {
    "read-aloud": {
      whatItTests: "Pronunciation clarity, natural phrase rhythm, and accurate word reading under time pressure (Speaking + Reading).",
      steps: [
        {
          title: "Chunk phrases before speaking",
          tip: "Use the silent prep beat to group 4-6 words by meaning and mark brief comma/period breath pauses.",
        },
        {
          title: "Release final consonants cleanly",
          tip: "Articulate word endings like -s, -ts, -ed, and -d clearly without over-separating words or speaking robotically.",
        },
        {
          title: "Keep steady pace & never backtrack",
          tip: "Aim for 130-160 WPM. If you stumble on a word, keep moving smoothly—self-correcting breaks fluency marks.",
        },
      ],
      workedExample: {
        prompt: "Passage cue: 'Renewable micro-grids help remote districts cut diesel imports by forty percent.'",
        strongMove: "Group 'Renewable micro-grids | help remote districts | cut diesel imports by forty percent' with crisp 's'/'ts' endings at a steady pace.",
        commonTrap: "Rushing through 'micro-grids' or dropping the final -s on 'districts' and 'imports', or pausing mid-phrase.",
      },
      coachVoiceText: "Welcome to Read Aloud. This task scores your Speaking clarity and Reading fluency together. Before you record, quickly scan the passage and group words into natural 4 to 6 word phrases at commas and periods. Second, keep final consonants like S, T, and E-D endings clear so the microphone hears every word cleanly. Third, read at a steady conversational pace and never go back to fix a slip. Tap Start Practice when you are ready.",
    },
    "repeat-sentence": {
      whatItTests: "Auditory working memory, exact word-sequence recall, and natural stress/intonation (Listening + Speaking).",
      steps: [
        {
          title: "Listen for meaning chunks, not single words",
          tip: "Split the sentence mentally into Subject + Action + Detail (2-3 visual chunks) while the voice speaks.",
        },
        {
          title: "Repeat immediately at the prompt tone",
          tip: "Start speaking within 1 second of the prompt ending so working memory does not decay.",
        },
        {
          title: "Keep endings and articles intact",
          tip: "Hold onto small glue words ('the', 'a', 'in', 'to') and plural -s / past -ed endings—never add extra filler.",
        },
      ],
      workedExample: {
        prompt: "Audio cue (10 words): 'The campus library extends evening study hours during final exams.'",
        strongMove: "Chunk into [The campus library] [extends evening study hours] [during final exams] and echo the speaker's rhythm immediately.",
        commonTrap: "Trying to memorize letters silently, hesitating 3 seconds before starting, or dropping 'extends' -> 'extend'.",
      },
      coachVoiceText: "Here is the 3-step method for Repeat Sentence. Do not try to memorize individual words one by one. Instead, picture the sentence in two or three meaning chunks—who did what, and where or when. As soon as the audio finishes, start speaking right away with the same smooth intonation. Keep small grammar words like the, in, and plural S endings accurate, and keep flowing forward even if you miss one detail. Tap Start Practice to try your first sentence.",
    },
    "describe-image": {
      whatItTests: "Spoken fluency, oral pronunciation, and real visual data coverage in 40 seconds (Speaking).",
      steps: [
        {
          title: "Open with what the visual actually compares",
          tip: "Name the chart title, axes/categories, and units directly in 1 short sentence—skip memorized generic openers.",
        },
        {
          title: "Report 2-3 specific numbers & contrasts",
          tip: "State the highest value, lowest value, or sharpest rise/drop using actual figures from the graphic.",
        },
        {
          title: "Close with 1 clear takeaway in 25-35s",
          tip: "Deliver one concrete conclusion and stop cleanly before the 40-second timer ends—zero repetition.",
        },
      ],
      workedExample: {
        prompt: "Bar chart comparing Solar vs. Wind output (2020-2024) where Solar rises from 18% to 42%.",
        strongMove: "'This bar chart compares solar and wind power shares from 2020 to 2024. Solar more than doubled from 18% to a peak of 42%, while wind stayed steady near 25%. Overall, solar drove the main growth.'",
        commonTrap: "Reciting a scripted filler like 'This image gives a lot of information about...' without naming real figures or trends.",
      },
      coachVoiceText: "Let's master Describe Image in three crisp steps. First, use your 25 seconds of prep to identify what the chart compares and spot the highest and lowest figures. Second, skip robotic template sentences and state the topic directly, followed by two or three real numbers or contrasts. Third, wrap up with one clear takeaway between 25 and 35 seconds so you finish confidently without rambling. Tap Start Practice to inspect your first chart.",
    },
    "retell-lecture": {
      whatItTests: "Academic listening comprehension, cause-and-effect synthesis, and fluent spoken summary (Listening + Speaking).",
      steps: [
        {
          title: "Use the 3-column noteboard while listening",
          tip: "Jot short noun-verb keywords in Core Topic, Key Findings, and Takeaway instead of writing full sentences.",
        },
        {
          title: "Link ideas with cause and contrast",
          tip: "Explain why a finding happened or what problem a solution solves rather than listing isolated nouns.",
        },
        {
          title: "Speak cleanly for 28-36 seconds",
          tip: "Start promptly after the beep, speak in your own natural words, and end cleanly once your takeaway is stated.",
        },
      ],
      workedExample: {
        prompt: "Lecture on urban tree canopies lowering street temperatures by 3 degrees and cutting cooling bills.",
        strongMove: "'The speaker explains how street tree canopies cool cities by shading asphalt, lowering local temperatures by 3 degrees and reducing summer electricity demand.'",
        commonTrap: "Reading disjointed nouns ('trees, heat, asphalt, electricity') from a template frame with long silent gaps.",
      },
      coachVoiceText: "For Retell Lecture, active note-taking beats memorized scripts every time. While listening, jot three to five short keywords in each column: the core topic, two specific findings or examples, and the final takeaway. When it is your turn to speak, connect those notes using natural cause-and-effect links—explain what happens and why it matters. Aim for 30 to 35 seconds of steady speech with zero long pauses. Ready? Tap Start Practice.",
    },
    "respond-to-situation": {
      whatItTests: "Pragmatic register, socially appropriate tone, and practical problem-solving speech (Speaking).",
      steps: [
        {
          title: "Spot who the listener is first",
          tip: "Address a professor or shift manager respectfully, and speak warmly and directly to a classmate or teammate.",
        },
        {
          title: "Acknowledge the issue + propose 1 next step",
          tip: "State the purpose in the first 5 seconds, give a brief reason, and offer a clear concrete solution.",
        },
        {
          title: "Sound like a real person in 20-35s",
          tip: "Use natural greetings ('Hi Professor Patel...' or 'Hey Sam...') instead of stiff scripted essay openings.",
        },
      ],
      workedExample: {
        prompt: "You need a 2-day lab report extension from your professor due to an unexpected clinic appointment.",
        strongMove: "'Good afternoon, Professor Lee. I have an urgent clinic appointment tomorrow morning, so could I please submit my lab report by Thursday afternoon instead?'",
        commonTrap: "Using casual slang with faculty, skipping the listener greeting, or repeating generic apologies for 30 seconds.",
      },
      coachVoiceText: "In Respond to a Situation, your top goal is matching your tone to the listener. Check who you are talking to before you begin: polite and respectful for a professor or manager, warm and straightforward for a classmate. Start with a natural greeting, state the situation clearly in one sentence, and propose a practical solution or request. Keep your response concise, natural, and around 20 to 35 seconds. Tap Start Practice to begin.",
    },
    "summarize-group-discussion": {
      whatItTests: "Multi-speaker tracking, viewpoint attribution, and structured oral synthesis (Listening + Speaking).",
      steps: [
        {
          title: "Track each speaker in its own column",
          tip: "Write each person's main point or concern in their column so viewpoints never get mixed up.",
        },
        {
          title: "Credit speakers explicitly by name or role",
          tip: "Use natural attribution ('Maya favored..., whereas Dr. Chen raised concerns about...') as you speak.",
        },
        {
          title: "Synthesize agreement + open tension",
          tip: "Highlight where the group agreed, where they differed, and the final compromise in your own words.",
        },
      ],
      workedExample: {
        prompt: "3 speakers debate extending library hours: Student favors 24/7 access, Manager worries about staffing, Dean proposes a pilot.",
        strongMove: "'The group discussed extending library hours. The student requested late-night access, the manager cited staffing costs, and the dean proposed a two-week exam pilot.'",
        commonTrap: "Summarizing only one speaker or using single-speaker lecture filler without attributing who said what.",
      },
      coachVoiceText: "Summarize Group Discussion tests whether you can follow three voices and report who said what. Use the three-column noteboard to jot each speaker's core position or concern while you listen. When recording, start with the shared topic, then clearly credit each speaker by name or role, and end with what the group agreed on or left undecided. Clear speaker attribution unlocks top content marks. Tap Start Practice to try your first discussion.",
    },
    "answer-short-question": {
      whatItTests: "Fast spoken listening comprehension and crisp 1-3 word vocabulary recall (Listening + Speaking).",
      steps: [
        {
          title: "Focus on the final question word & category",
          tip: "Listen for cue words like 'who', 'where', 'device', 'season', or 'unit'—the answer is almost always 1-3 common words.",
        },
        {
          title: "Answer immediately in 1-3 words",
          tip: "Say the exact word or short noun phrase within 1-2 seconds of the audio ending—do not speak a full essay.",
        },
        {
          title: "Never stay silent on an unsure item",
          tip: "Give your best concise guess rather than hesitating past the mic cutoff.",
        },
      ],
      workedExample: {
        prompt: "Audio: 'What instrument do doctors use to measure a patient's body temperature?'",
        strongMove: "Answer crisply in 1-2 words right away: 'A thermometer.'",
        commonTrap: "Waiting too long while overthinking, or speaking a long hesitant sentence that triggers early silence cutoff.",
      },
      coachVoiceText: "Answer Short Question is rapid-fire recall. Listen carefully to the last few words of the question to catch the exact category, such as a tool, profession, place, or number. As soon as the audio finishes, answer immediately in just one to three crisp words—never add extra explanations. If you are not 100 percent sure, give your quickest logical guess right away so the mic captures your response. Tap Start Practice to start your streak.",
    },
    "summarize-written-text": {
      whatItTests: "Reading compression, complex single-sentence syntax, and strict 5-75 word form rules (Reading + Writing).",
      steps: [
        {
          title: "Extract 1 main claim + 2 supporting points",
          tip: "Find the passage thesis and two concrete reasons/outcomes—skip minor statistics and side anecdotes.",
        },
        {
          title: "Combine into ONE grammatical sentence (5-75w)",
          tip: "Link clauses cleanly with 'because', 'although', 'which', or ', and' while aiming for 25-45 clear words.",
        },
        {
          title: "Audit punctuation before submitting",
          tip: "Verify exactly one capital start, zero mid-response periods, and one final period inside the 5-75 word window.",
        },
      ],
      workedExample: {
        prompt: "Passage explains urban gardens cool blocks, grow fresh produce, and build neighborhood ties despite water limits.",
        strongMove: "'Although watering demands require careful management, urban community gardens help neighborhoods lower street heat, grow fresh produce, and strengthen social ties.'",
        commonTrap: "Writing two sentences separated by a period (automatic 0 form score) or exceeding 75 words.",
      },
      coachVoiceText: "In Summarize Written Text, form rules are strict: your entire summary must be one single sentence between 5 and 75 words. Step one, identify the main idea plus two key supporting reasons or effects. Step two, join them smoothly using connectors like although, because, or while, aiming for 25 to 45 clean words. Step three, check that you have zero periods in the middle and exactly one period at the very end. Tap Start Practice when ready.",
    },
    "write-essay": {
      whatItTests: "Clear argumentative structure, original topic vocabulary, grammar, and 200-300 word control (Writing).",
      steps: [
        {
          title: "Take a direct position in 4 clean paragraphs",
          tip: "Plan Intro (thesis), Body 1 (reason + example), Body 2 (second angle/counter + example), and brief Conclusion.",
        },
        {
          title: "Use real topic terms instead of boilerplate",
          tip: "Avoid memorized cliché sentences ('Every coin has two sides...'); argue using concrete words from the prompt.",
        },
        {
          title: "Land squarely in the 200-300 word sweet spot",
          tip: "Reserve the last 2 minutes to verify word count (200-300w), subject-verb agreement, and spelling.",
        },
      ],
      workedExample: {
        prompt: "Should universities require paid internships before graduation?",
        strongMove: "'Mandatory internships sharpen job readiness only when placements are paid and equitably matched rather than burdening working students.'",
        commonTrap: "Pasting memorized generic essay intros or falling below 200 words / exceeding 300 words with rushed errors.",
      },
      coachVoiceText: "Write Essay rewards clear reasoning and authentic language over memorized templates. Start with a 2-minute plan: a direct thesis in the introduction, two well-developed body paragraphs with specific examples, and a concise conclusion. Use real vocabulary from the prompt topic rather than generic filler sentences, and aim right in the 200 to 300 word sweet spot. Save two minutes at the end to proofread spelling and verb agreement. Tap Start Practice to draft.",
    },
    "fill-in-blanks": {
      whatItTests: "Academic collocations, post-blank prepositions, and grammatical word-form accuracy (Reading + Writing).",
      steps: [
        {
          title: "Read 3 words before & after every gap",
          tip: "Prepositions ('rely on', 'immune to') and verb/noun neighbors lock down the right choice faster than vague meaning.",
        },
        {
          title: "Match part of speech & tense agreement",
          tip: "Check whether the sentence needs a noun, verb, adjective, or adverb, plus singular/plural or -ed/-ing form.",
        },
        {
          title: "Re-read the completed sentence aloud mentally",
          tip: "Verify tone and natural academic collocation across the whole sentence before moving on.",
        },
      ],
      workedExample: {
        prompt: "'Early warning sensors can ___ coastal towns from sudden storm surges.' (options: protect / prevent / defend / avoid)",
        strongMove: "Spot '___ ... from': 'protect [someone] from' fits both grammar and meaning, while 'prevent' takes '[event] from happening' and 'avoid' takes no 'from'.",
        commonTrap: "Picking a loose synonym ('avoid' or 'prevent') without checking the preposition 'from' after the object.",
      },
      coachVoiceText: "For Reading Fill in the Blanks, never rely on loose dictionary meaning alone. Always look at the three words right before and right after the gap. Prepositions like from, to, or on, along with verb and noun collocations, immediately eliminate trap options. Second, check the exact part of speech—noun, verb, adjective, or adverb—plus singular or plural agreement. Third, re-read the whole sentence to confirm it sounds natural. Tap Start Practice to solve the blanks.",
    },
    "reorder-paragraphs": {
      whatItTests: "Paragraph cohesion, pronoun antecedents, and logical claim-to-evidence sequencing (Reading).",
      steps: [
        {
          title: "Find the standalone topic sentence first",
          tip: "Box 1 introduces the subject cleanly with zero unresolved openings like 'This', 'These', 'However', or 'Therefore'.",
        },
        {
          title: "Lock adjacent pairs via pronouns & nouns",
          tip: "PTE awards marks per correct adjacent pair—link 'a new battery' -> 'this system', or problem -> solution -> result.",
        },
        {
          title: "Verify timeline & transition continuity",
          tip: "Check chronological markers ('Initially', 'By 2022', 'As a result') across all 4-5 boxes from top to bottom.",
        },
      ],
      workedExample: {
        prompt: "Box A starts with 'However, these delays...' and Box B introduces 'Port congestion rose sharply in 2021.'",
        strongMove: "Place standalone Box B first, then follow with Box A because 'these delays' refers directly back to 'Port congestion'.",
        commonTrap: "Placing a box starting with 'This', 'They', or 'However' at Position 1 before its noun has been introduced.",
      },
      coachVoiceText: "Reorder Paragraphs is scored by correct adjacent pairs, so focus on strong two-box links. First, locate the independent topic sentence that can stand alone without words like this, these, or however. Second, pair pronouns and repeated nouns—when one box introduces a concept and the next says this approach, lock them together. Third, verify time clues and cause-and-effect flow from first to last. Tap Start Practice to order your first chain.",
    },
    "write-from-dictation": {
      whatItTests: "Exact auditory word recognition, inflection accuracy (-s / -ed), and spelling under Listening + Writing.",
      steps: [
        {
          title: "Catch the meaning & sentence structure first",
          tip: "Listen once to the full thought before panicking over spelling; anchor subject, verb, and prepositions.",
        },
        {
          title: "Verify every -s, -ed, and article ('a'/'the')",
          tip: "Each exact word scores +1 across Listening and Writing—most lost points come from dropped plural -s or -ed endings.",
        },
        {
          title: "Audit tricky academic spellings word-by-word",
          tip: "Re-read what you typed against grammar rules (e.g., plural verb agreement) to catch typos before checking.",
        },
      ],
      workedExample: {
        prompt: "Audio: 'Regional planners expanded underground reservoirs before seasonal droughts arrived.'",
        strongMove: "Check plural 'planners', past '-ed' on 'expanded'/'arrived', plural 'reservoirs', and spelling of 'seasonal'.",
        commonTrap: "Writing 'planer' or 'expand' / 'reservoir'—losing points on single-letter typos or dropped inflections.",
      },
      coachVoiceText: "Write from Dictation is one of the highest-impact tasks in PTE Academic because every exact word adds to both Listening and Writing. Listen for the full grammatical meaning first so small words like a, the, and in stay anchored. As you type, double-check plural S endings, past tense E-D endings, and tricky academic spellings. Reviewing grammar agreement for ten seconds before submitting saves huge marks. Tap Start Practice to begin.",
    },
  };

  var EXTRA_TEACH_BRIEFS = {
    "summarize-spoken-text": {
      whatItTests: "Academic lecture comprehension, concise paraphrasing, and strict 50-70 word form accuracy (Listening + Writing).",
      steps: [
        {
          title: "Note topic + 2 concrete findings + outcome",
          tip: "Capture core nouns, cause-effect links, and conclusions while listening—never transcribe full sentences verbatim.",
        },
        {
          title: "Write 2-3 clear sentences in 50-70 words",
          tip: "Landing squarely in 50-70 words earns full form points while leaving zero room for fluff.",
        },
        {
          title: "Check spelling, grammar, and word meter",
          tip: "Trim extra adjectives if over 70 words or add the lecture conclusion if under 50 words.",
        },
      ],
      workedExample: {
        prompt: "Lecture on stone check-dams slowing early snowmelt to recharge mountain aquifers.",
        strongMove: "Summarize the problem (early snowmelt drying summer canals), the failure of concrete dams, and the permeable stone dam solution in ~58 words.",
        commonTrap: "Copying fragmented phrases word-for-word or writing under 50 / over 70 words.",
      },
      coachVoiceText: "Summarize Spoken Text rewards clear compression inside the 50 to 70 word sweet spot. While listening, jot down the main issue, two specific reasons or findings, and the speaker's conclusion. Write two or three complete, natural sentences summarizing those points in your own words, and watch the live word meter to stay between 50 and 70 words. Save a moment to check spelling and verb tense. Tap Start Practice when ready.",
    },
  };

  function getTeachBrief(sessionId) {
    var canonical = normalizeSessionId(sessionId) || String(sessionId || "").trim().toLowerCase();
    return STUDIO_TEACH_BRIEFS[canonical] || EXTRA_TEACH_BRIEFS[canonical] || null;
  }

  function normalizeDiffStatus(st) {
    var s = String(st == null ? "" : st).trim().toLowerCase();
    if (s === "matched" || s === "ok") return "ok";
    if (s === "spelling_near_miss" || s === "near") return "near";
    if (s === "extra") return "extra";
    return "miss";
  }

  function renderDiffLegendHtml() {
    return (
      '<div class="wfd-diff-legend" aria-label="Word comparison legend">' +
        '<span class="chip diff-ok">&#10003; Exact match</span>' +
        '<span class="chip diff-near">~ Near spelling</span>' +
        '<span class="chip diff-miss">&#10007; Missed word</span>' +
        '<span class="chip diff-extra">+ Extra word</span>' +
      '</div>'
    );
  }

  function renderCoachingSummaryHtml(rightText, lostText, nextFixText) {
    return (
      '<div class="coaching-summary-grid" aria-label="Step 3 Coaching Summary">' +
        '<div class="coaching-summary-box"><strong>What you got right</strong><div>' + esc(rightText || "Attempt recorded cleanly.") + '</div></div>' +
        '<div class="coaching-summary-box"><strong>Where marks were lost</strong><div>' + esc(lostText || "Review the word/item details above.") + '</div></div>' +
        '<div class="coaching-summary-box"><strong>Next fix</strong><div>' + esc(nextFixText || "Apply this adjustment on the next item.") + '</div></div>' +
      '</div>'
    );
  }

  function getEffectiveStudioPhase(ctx, ui, sessionId, hasActiveResult) {
    var canonical = normalizeSessionId(sessionId) || String(sessionId || "").trim().toLowerCase();
    if (canonical === "originality-check") return "practice";
    if (hasActiveResult) return "practice";
    if (ui && ui.studioPhase) {
      if (ui.studioPhase[canonical] === "practice") return "practice";
      if (ui.studioPhase[canonical] === "teach") return "teach";
    }
    if (ui && ui.adaptiveFeed && ui.adaptiveFeed.active) return "practice";
    var taughtSaved = false;
    try {
      taughtSaved = Boolean(global.localStorage && global.localStorage.getItem(STUDIO_TAUGHT_STORAGE_PREFIX + canonical) === "1");
    } catch (_) {}
    if (taughtSaved) return "practice";
    var skill = getRootSkillForSession(ctx, canonical);
    if (skill && skill.cycleCompleted) return "practice";
    var firstMove = (skill && skill.firstMove && skill.firstMove.move) || "instruction_first";
    return firstMove === "instruction_first" ? "teach" : "practice";
  }

  // Runtime teardown hooks so audio / timers / popovers clean up cleanly between renders
  var _cleanupFns = [];
  var _manifestRequested = false;
  var _userTakeAudio = null;
  var _userTakeUnregister = null;
  var _activeCycleToken = 0;

  function registerCleanup(fn) {
    if (typeof fn === "function") _cleanupFns.push(fn);
  }

  function cleanupWorkspace() {
    while (_cleanupFns.length) {
      var fn = _cleanupFns.pop();
      try { fn(); } catch (_) {}
    }
    stopUserTakePlayback();
    var eng = getAudioEngine();
    if (eng && typeof eng.releaseAllTransientAudio === "function") {
      try { eng.releaseAllTransientAudio(); } catch (_) {}
    }
  }

  function runCleanups() {
    cleanupWorkspace();
  }

  function stopActiveAudioAndRecording() {
    cleanupWorkspace();
    var eng = getAudioEngine();
    if (eng) {
      try { eng.stop(); } catch (_) {}
      try { eng.stopWordSlice(); } catch (_) {}
      try {
        if (eng.isRecording && eng.isRecording()) eng.cancelRecording();
      } catch (_) {}
    }
  }

  /* --------------------------------------------------------------------------
   * Helpers: Escaping, Icons, State, Context, Styles
   * -------------------------------------------------------------------------- */
  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clamp(num, min, max) {
    return Math.min(max, Math.max(min, num));
  }

  function countWords(text) {
    var clean = String(text || "").trim();
    if (!clean) return 0;
    return clean.split(/\s+/).filter(Boolean).length;
  }

  function countSentences(text) {
    var clean = String(text || "").trim();
    if (!clean) return 0;
    var parts = clean.split(/[.!?]+(?:\s+|$)/).map(function (s) { return s.trim(); }).filter(Boolean);
    return parts.length;
  }

  function fmtTimer(sec) {
    var s = Math.max(0, Math.round(Number(sec) || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
  }

  function fmtMediaSec(sec) {
    var s = Math.max(0, Math.floor(Number(sec) || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function svgIcon(name) {
    var icons = {
      arrowLeft: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>',
      arrowRight: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
      chevronLeft: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
      chevronRight: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
      play: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.5 5.25a1 1 0 0 1 1.52-.85l10.2 6.75a1 1 0 0 1 0 1.7l-10.2 6.75a1 1 0 0 1-1.52-.85V5.25Z"/></svg>',
      pause: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4.5" height="15" rx="1.4"/><rect x="13.5" y="4.5" width="4.5" height="15" rx="1.4"/></svg>',
      stop: '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.4"/></svg>',
      mic: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2.5" width="6" height="11" rx="3"/><path d="M5 10.5a7 7 0 0 0 14 0"/><path d="M12 17.5v4"/><path d="M8.5 21.5h7"/></svg>',
      volume: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>',
      loop: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
      spark: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.2L19 10l-5.1 1.8L12 17l-1.9-5.2L5 10l5.1-1.8L12 3z"/></svg>',
      check: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>',
      close: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
      up: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>',
      down: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
      eye: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    };
    return icons[name] || "";
  }

  function ensureLearnFallbackStyles() {
    if (typeof document === "undefined" || document.getElementById("syfour-learn-v2-fallback")) return;
    var style = document.createElement("style");
    style.id = "syfour-learn-v2-fallback";
    style.textContent = [
      ".learn-section-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin:24px 0 12px;flex-wrap:wrap;}",
      ".learn-section-title{margin:0;font-family:var(--font-display);font-size:19px;font-weight:800;color:var(--ink);letter-spacing:-0.015em;}",
      ".learn-section-sub{margin:2px 0 0;font-size:13.5px;color:var(--muted);}",
      ".explore-rail-arrows{display:inline-flex;align-items:center;gap:6px;}",
      ".mastery-bar-track{height:7px;border-radius:999px;background:var(--fill-2);overflow:hidden;margin-top:8px;}",
      ".mastery-bar-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#3b82f6,#10b981);transition:width 240ms ease;}",
      ".session-steps-pills{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;}",
      ".session-step-pill{width:28px;height:28px;border-radius:999px;border:2px solid var(--line);background:var(--fill);color:var(--muted);font-family:var(--font-display);font-size:12px;font-weight:800;display:inline-grid;place-items:center;font-variant-numeric:tabular-nums;}",
      ".session-step-pill.current{border-color:var(--blue);background:var(--blue-soft);color:var(--blue-hover);box-shadow:0 0 0 3px rgba(37,99,235,0.16);}",
      ".session-step-pill.done{border-color:var(--emerald);background:var(--emerald);color:#ffffff;}",
      ".session-xp-pill{display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:999px;background:var(--gold-soft);border:1.5px solid var(--gold-line);color:var(--gold-ink);font-family:var(--font-display);font-size:12px;font-weight:800;white-space:nowrap;}",
      ".session-xp-pill.earned{background:var(--emerald-soft);border-color:var(--emerald-line);color:var(--emerald-ink);}",
      ".session-workspace.is-teach-phase > :not(.session-topbar):not(.learn-phase-bar):not(.learn-teach-stage):not(.adaptive-feed-bar){display:none !important;}",
      ".learn-phase-bar{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:6px;border-radius:16px;background:var(--surface);border:2px solid var(--line);box-shadow:0 3px 0 #dce6f7;}",
      ".learn-phase-step{min-height:42px;display:flex;align-items:center;justify-content:center;gap:8px;padding:8px 12px;border-radius:12px;border:2px solid transparent;background:transparent;color:var(--muted);font-family:var(--font-display);font-size:13px;font-weight:800;cursor:pointer;text-align:center;}",
      ".learn-phase-step.is-active{background:var(--blue-soft);border-color:var(--blue);color:var(--blue-hover);}",
      ".learn-phase-step.is-done{background:var(--emerald-soft);border-color:var(--emerald-line);color:var(--emerald-ink);}",
      ".learn-phase-step.is-ready{background:var(--violet-soft);border-color:var(--violet-line);color:var(--violet-ink);}",
      ".learn-teach-stage{background:linear-gradient(165deg,#ffffff 0%,#f5f9ff 65%,#f5f3ff 100%);border:2px solid #bfd6fa;border-radius:24px;padding:24px 26px;box-shadow:var(--shadow-card);display:flex;flex-direction:column;gap:18px;}",
      ".teach-stage-head{display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:12px;}",
      ".teach-step-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;}",
      ".teach-step-card{background:var(--surface);border:2px solid var(--line);border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:6px;}",
      ".teach-step-num{width:28px;height:28px;border-radius:999px;background:linear-gradient(135deg,#3b82f6,#2563eb);color:#ffffff;font-family:var(--font-display);font-size:13px;font-weight:800;display:inline-grid;place-items:center;}",
      ".teach-worked-box{background:var(--surface);border:2px solid var(--line);border-radius:16px;padding:15px 17px;display:flex;flex-direction:column;gap:12px;}",
      ".teach-worked-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}",
      ".teach-worked-good{background:var(--emerald-soft);border:1.5px solid var(--emerald-line);border-radius:13px;padding:12px 14px;font-size:13px;}",
      ".teach-worked-trap{background:var(--coral-soft);border:1.5px solid var(--coral-line);border-radius:13px;padding:12px 14px;font-size:13px;}",
      ".teach-stage-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding-top:12px;border-top:1.5px solid var(--line);}",
      ".wfd-compare-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:14px;}",
      ".wfd-compare-box{background:var(--surface-tint);border:1.5px solid var(--line);border-radius:14px;padding:12px 14px;}",
      ".coaching-summary-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:12px;}",
      ".coaching-summary-box{background:var(--surface-tint);border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;font-size:13px;}",
      ".ctrl-loop{width:108px;min-width:108px;justify-content:center;flex-shrink:0;}",
      ".ctrl-guides{width:130px;min-width:130px;justify-content:center;flex-shrink:0;}",
      ".ctrl-speed{width:76px;min-width:76px;justify-content:center;flex-shrink:0;}",
      ".ctrl-help{width:38px;min-width:38px;padding:0;justify-content:center;flex-shrink:0;font-size:15px;}",
      ".ra-main-dock-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}",
      ".btn-dock-record{background:#142038;color:#ffffff;border:2px solid #0f172a;border-bottom:4px solid #09101f;box-shadow:0 8px 20px rgba(20,32,56,0.22);min-height:48px;padding:10px 20px;border-radius:15px;font-family:var(--font-display);font-size:15px;font-weight:800;display:inline-flex;align-items:center;gap:9px;cursor:pointer;transition:transform 100ms ease,background 140ms ease;}",
      ".btn-dock-record:hover:not(:disabled){background:#1e2f52;}",
      ".btn-dock-record.is-recording{background:linear-gradient(180deg,#fb5572,#f43f5e);border-color:#e11d48;border-bottom-color:#be123c;box-shadow:0 8px 22px rgba(244,63,94,0.34);}",
      ".btn-dock-record.is-saving,.btn-dock-record:disabled{background:#1e3a8a;border-color:#1d4ed8;border-bottom-color:#1e40af;color:#ffffff;cursor:progress;opacity:0.94;}",
      ".ra-key-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}",
      ".ra-key-item{background:var(--fill);border:1.5px solid var(--line);border-radius:14px;padding:12px 13px;font-size:13px;line-height:1.5;}",
      ".ra-key-sample{display:inline-block;font-family:var(--font-serif);font-size:17px;color:var(--ink);margin-bottom:4px;font-weight:600;}",
      ".guest-divergence-card{margin-top:16px;padding:18px 20px;border-radius:18px;background:linear-gradient(120deg,#ecfdf5 0%,#eff6ff 60%,#f5f3ff 100%);border:2px solid #a7f3d0;box-shadow:0 5px 0 #bbf7d0;display:flex;flex-direction:column;gap:12px;}",
      ".guest-divergence-top{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;}",
      ".guest-divergence-pills{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}",
      ".flagged-span{display:inline;padding:1px 5px;border-radius:6px;background:rgba(244,63,94,0.14);border-bottom:2.5px solid var(--coral);color:var(--coral-ink);cursor:pointer;font-weight:600;}",
      ".flagged-span.active,.flagged-span:hover{background:rgba(244,63,94,0.24);}",
      ".flagged-span.applied{background:rgba(16,185,129,0.16);border-bottom-color:var(--emerald);color:var(--emerald-ink);}",
      ".prep-timer-banner{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:10px 14px;border-radius:14px;background:var(--gold-soft);border:1.5px solid var(--gold-line);color:var(--gold-ink);font-family:var(--font-display);font-size:13.5px;font-weight:800;}",
      ".compare-panel{margin-top:14px;border:2px solid var(--line);border-radius:16px;background:var(--surface);overflow:hidden;}",
      ".compare-summary{list-style:none;cursor:pointer;padding:12px 16px;background:var(--fill);font-family:var(--font-display);font-size:14px;font-weight:800;color:var(--blue-hover);display:flex;align-items:center;justify-content:space-between;}",
      ".compare-summary::-webkit-details-marker{display:none;}",
      ".compare-body{padding:14px 16px;font-size:14px;line-height:1.65;color:var(--ink);}",
      ".wp-auto-tag{font-family:var(--font-display);font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:#93c5fd;margin-bottom:4px;}",
      ".wp-heard-line{font-size:13px;color:#dbeafe;margin-bottom:10px;}",
      ".ra-retry-box{margin-top:8px;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.18);font-size:12.5px;color:#e2ebfa;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;}",
      ".pte-stand-pill{display:inline-flex;align-items:center;justify-content:center;gap:5px;padding:4px 10px;border-radius:999px;font-family:var(--font-display);font-size:11.5px;font-weight:800;line-height:1.2;border:1.5px solid var(--border);background:var(--fill);color:var(--ink-soft);white-space:nowrap;flex-shrink:0;}",
      ".pte-stand-pill.is-held{background:linear-gradient(135deg,#059669 0%,#047857 100%);color:#ffffff;border-color:#065f46;}",
      ".pte-stand-pill.is-ontrack{background:var(--emerald-soft);color:#065f46;border-color:var(--emerald-line);}",
      ".pte-stand-pill.is-tocheck{background:var(--blue-soft);color:var(--blue-hover);border-color:var(--blue-line);}",
      ".pte-stand-pill.is-learning{background:var(--gold-soft);color:var(--gold-ink);border-color:var(--gold-line);}",
      ".pte-stand-pill.is-unsteady{background:var(--coral-soft);color:var(--coral-ink);border-color:var(--coral-line);}",
      ".pte-stand-pill.is-new{background:#eef2ff;color:#3730a3;border:1px solid #c7d2fe;}",
      ".pte-firstmove-hint{display:inline-flex;align-items:center;gap:5px;margin-top:9px;padding:4px 10px;border-radius:10px;background:var(--violet-soft);border:1.5px solid var(--violet-line);color:var(--violet-ink);font-family:var(--font-display);font-size:11.5px;font-weight:800;line-height:1.3;text-align:left;max-width:100%;}",
      "button.pte-firstmove-hint{cursor:pointer;transition:background 130ms ease,border-color 130ms ease;}",
      "button.pte-firstmove-hint:hover{background:#e9e0ff;border-color:var(--violet);}",
      ".pte-core-trick-btn{background:linear-gradient(135deg,#f3eeff 0%,#e0eeff 100%);border:2px solid var(--violet-line);color:var(--violet-ink);height:38px;padding:0 12px;border-radius:11px;font-family:var(--font-display);font-size:12.5px;font-weight:800;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;flex-shrink:0;cursor:pointer;transition:transform 90ms ease,border-color 140ms ease,box-shadow 140ms ease;}",
      ".pte-core-trick-btn:hover{border-color:var(--violet);background:linear-gradient(135deg,#ebe2ff 0%,#dbeafe 100%);box-shadow:0 3px 10px rgba(124,58,237,0.16);}",
      ".pte-firstmove-banner{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:11px 15px;border-radius:15px;border:2px solid var(--violet-line);background:linear-gradient(110deg,#f5f3ff 0%,#eff6ff 68%,#ffffff 100%);font-size:13px;line-height:1.45;color:var(--ink);box-shadow:0 2px 0 #e5defe;}",
      ".pte-firstmove-banner.is-practice-first{border-color:var(--emerald-line);background:linear-gradient(110deg,#ecfdf5 0%,#eff6ff 72%,#ffffff 100%);box-shadow:0 2px 0 #bbf7d0;}",
      ".pte-firstmove-copy{display:flex;align-items:center;flex-wrap:wrap;gap:8px;flex:1 1 280px;min-width:0;}",
      ".pte-firstmove-actions{display:inline-flex;align-items:center;gap:8px;flex-shrink:0;}",
      ".pte-firstmove-dismiss{width:28px;height:28px;border-radius:9px;border:1.5px solid var(--line);background:rgba(255,255,255,0.85);color:var(--muted);font-size:16px;line-height:1;display:inline-grid;place-items:center;cursor:pointer;}",
      ".pte-firstmove-dismiss:hover{color:var(--ink);border-color:var(--border);background:#ffffff;}",
      ".pte-trap-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:var(--coral-soft);border:1.5px solid var(--coral-line);color:var(--coral-ink);font-family:var(--font-display);font-size:11.5px;font-weight:800;}",
      ".pte-cycle-backdrop{position:fixed;inset:0;z-index:95;background:rgba(20,32,56,0.5);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;}",
      ".pte-cycle-modal{width:100%;max-width:720px;max-height:calc(100dvh - 32px);overflow-y:auto;background:var(--surface);border:2px solid var(--border);border-radius:24px;box-shadow:0 24px 64px rgba(20,32,56,0.28);padding:24px 26px;display:flex;flex-direction:column;gap:16px;animation:popBounce 180ms var(--ease-out);}",
      ".pte-cycle-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;}",
      ".pte-cycle-steps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;}",
      ".pte-cycle-step-pill{display:flex;align-items:center;gap:8px;padding:8px 11px;border-radius:13px;border:2px solid var(--line);background:var(--surface-tint);color:var(--muted);font-family:var(--font-display);font-size:12px;font-weight:800;text-align:left;cursor:pointer;transition:border-color 120ms ease,background 120ms ease;}",
      ".pte-cycle-step-pill.is-active{border-color:var(--blue);background:var(--blue-soft);color:var(--blue-hover);}",
      ".pte-cycle-step-pill.is-done{border-color:var(--emerald-line);background:var(--emerald-soft);color:var(--emerald-ink);}",
      ".pte-cycle-step-pill.is-locked{opacity:0.55;cursor:not-allowed;}",
      ".pte-cycle-step-num{width:22px;height:22px;border-radius:999px;background:var(--fill-2);color:var(--ink-soft);display:inline-grid;place-items:center;font-size:11.5px;font-weight:800;flex-shrink:0;}",
      ".pte-cycle-step-pill.is-active .pte-cycle-step-num{background:var(--blue);color:#ffffff;}",
      ".pte-cycle-step-pill.is-done .pte-cycle-step-num{background:var(--emerald);color:#ffffff;}",
      ".pte-cycle-progress-track{height:6px;border-radius:999px;background:var(--fill-2);overflow:hidden;}",
      ".pte-cycle-progress-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#7c3aed 0%,#2563eb 55%,#10b981 100%);transition:width 240ms ease;}",
      ".pte-cycle-probe-card{background:var(--surface-tint);border:1.5px solid var(--line);border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;}",
      ".pte-cycle-opt-list{display:flex;flex-direction:column;gap:7px;}",
      ".pte-cycle-opt{width:100%;display:flex;align-items:flex-start;gap:10px;padding:9px 12px;border-radius:12px;border:2px solid var(--line);background:var(--surface);color:var(--ink);font-size:13.5px;line-height:1.45;text-align:left;cursor:pointer;transition:border-color 120ms ease,background 120ms ease;}",
      ".pte-cycle-opt:hover:not(:disabled){border-color:#93c5fd;background:var(--fill);}",
      ".pte-cycle-opt.is-selected{border-color:var(--blue);background:var(--blue-soft);}",
      ".pte-cycle-opt.is-correct{border-color:var(--emerald);background:var(--emerald-soft);color:var(--emerald-ink);}",
      ".pte-cycle-opt.is-wrong{border-color:var(--coral);background:var(--coral-soft);color:var(--coral-ink);}",
      ".pte-cycle-opt-key{width:24px;height:24px;border-radius:8px;background:var(--fill);border:1.5px solid var(--line);display:inline-grid;place-items:center;font-family:var(--font-display);font-size:12px;font-weight:800;flex-shrink:0;}",
      ".pte-cycle-opt.is-selected .pte-cycle-opt-key{background:var(--blue);border-color:var(--blue);color:#ffffff;}",
      ".pte-cycle-opt.is-correct .pte-cycle-opt-key{background:var(--emerald);border-color:var(--emerald);color:#ffffff;}",
      ".pte-cycle-opt.is-wrong .pte-cycle-opt-key{background:var(--coral);border-color:var(--coral);color:#ffffff;}",
      ".pte-cycle-contrast{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}",
      ".pte-cycle-contrast-weak{background:var(--coral-soft);border:2px solid var(--coral-line);border-radius:16px;padding:13px 15px;font-size:13.5px;line-height:1.5;}",
      ".pte-cycle-contrast-strong{background:var(--emerald-soft);border:2px solid var(--emerald-line);border-radius:16px;padding:13px 15px;font-size:13.5px;line-height:1.5;}",
      ".pte-cycle-rule-box{background:linear-gradient(135deg,#eff6ff 0%,#f5f3ff 100%);border:2px solid var(--blue-line);border-radius:16px;padding:13px 15px;font-size:13.5px;line-height:1.55;}",
      ".pte-cycle-pause-box{background:var(--gold-soft);border:1.5px solid var(--gold-line);border-radius:15px;padding:13px 15px;display:flex;flex-direction:column;gap:8px;}",
      ".pte-cycle-recap-box{background:var(--emerald-soft);border:1.5px solid var(--emerald-line);border-radius:13px;padding:11px 13px;font-size:13.5px;color:var(--emerald-ink);line-height:1.5;}",
      ".pte-cycle-worked-card{background:var(--surface-tint);border:1.5px solid var(--line);border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:8px;}",
      ".pte-cycle-step-row{padding:8px 11px;border-radius:11px;background:var(--surface);border:1.5px solid var(--line);font-size:13.5px;line-height:1.5;}",
      ".pte-cycle-faded-card{background:#ffffff;border:2px solid var(--blue-line);border-radius:16px;padding:14px 16px;display:flex;flex-direction:column;gap:10px;}",
      ".pte-cycle-checklist{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:7px;font-size:14px;line-height:1.5;}",
      ".pte-cycle-foot{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding-top:12px;border-top:1.5px solid var(--line);}",
      ".pte-cert-wrap{display:flex;align-items:center;flex-wrap:wrap;gap:8px;}",
      ".card > .pte-cert-wrap{margin-top:14px;}",
      ".pte-cert-bar{margin-top:14px;padding:10px 14px;border-radius:14px;border:1.5px solid var(--line);background:var(--surface-tint);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;}",
      ".pte-cert-wrap .pte-cert-bar{margin-top:0;}",
      ".pte-cert-label{font-family:var(--font-display);font-size:12.5px;font-weight:800;color:var(--ink-soft);margin-right:2px;}",
      ".pte-cert-chip{min-height:34px;padding:5px 12px;border-radius:999px;border:1.5px solid var(--border);background:#ffffff;color:var(--ink-soft);font-family:var(--font-display);font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;transition:background 120ms ease,border-color 120ms ease,color 120ms ease;}",
      ".pte-cert-chip:hover{border-color:var(--blue);color:var(--blue-hover);background:var(--blue-soft);}",
      ".pte-cert-chip.is-active{background:#142038;border-color:#142038;color:#ffffff;box-shadow:0 2px 8px rgba(20,32,56,0.22);}",
      ".pte-cert-toggle{background:transparent;border:1.5px dashed var(--border);border-radius:999px;padding:5px 11px;font-family:var(--font-display);font-size:12px;font-weight:700;color:var(--muted);cursor:pointer;}",
      ".pte-cert-toggle:hover{border-color:var(--blue);color:var(--blue-hover);}",
      "@media (max-width:720px){.learn-phase-bar,.teach-step-grid,.teach-worked-cols,.wfd-compare-grid,.coaching-summary-grid{grid-template-columns:1fr;}.pte-cycle-backdrop{align-items:flex-end;padding:0;}.pte-cycle-modal{max-width:100%;max-height:calc(100dvh - 16px);border-radius:22px 22px 0 0;padding:20px 16px calc(20px + env(safe-area-inset-bottom,0px));}.pte-cycle-steps{grid-template-columns:1fr;}.pte-cycle-contrast{grid-template-columns:1fr;}}",
      "@media (max-width:600px){.ra-key-grid{grid-template-columns:1fr;}}"
    ].join("\n");
    if (document.head.firstChild) {
      document.head.insertBefore(style, document.head.firstChild);
    } else {
      document.head.appendChild(style);
    }
  }

  function getAudioEngine() {
    return global.SyfourAudioEngine || null;
  }

  function ensureManifestLoaded() {
    _manifestRequested = true;
    var eng = getAudioEngine();
    if (!eng) return Promise.resolve(null);
    if (typeof eng.getManifest === "function") {
      try {
        var existing = eng.getManifest();
        if (existing) return Promise.resolve(existing);
      } catch (_) {}
    }
    if (typeof eng.loadManifest === "function") {
      try {
        return Promise.resolve(eng.loadManifest()).catch(function () { return null; });
      } catch (_) {
        return Promise.resolve(null);
      }
    }
    return Promise.resolve(null);
  }

  function normalizeSessionId(rawId) {
    if (!rawId) return null;
    var clean = String(rawId).trim().toLowerCase();
    return SESSION_ALIASES[clean] || LEARN_MODE_ROUTES[clean] || null;
  }

  function nodeForLearnSession(sessionId) {
    var clean = String(sessionId == null ? "" : sessionId).trim().toLowerCase();
    if (!clean) return "read-aloud";
    if (SESSION_NODE_MAP[clean]) return SESSION_NODE_MAP[clean];
    var canonical = normalizeSessionId(clean) || normalizeSessionId(clean.replace(/_/g, "-"));
    if (canonical && SESSION_NODE_MAP[canonical]) return SESSION_NODE_MAP[canonical];
    if (ROOT_SKILL_IDS.indexOf(clean) !== -1) return clean;
    if (clean.indexOf("describe") !== -1 || clean.indexOf("retell") !== -1) return "describe-retell";
    if (clean.indexOf("repeat") !== -1 || clean.indexOf("asq") !== -1 || clean.indexOf("short_question") !== -1) return "repeat-sentence";
    if (clean.indexOf("group") !== -1 || clean.indexOf("sgd") !== -1) return "summarize-group-discussion";
    if (clean.indexOf("situation") !== -1 || clean.indexOf("rts") !== -1) return "respond-to-situation";
    if (clean.indexOf("written_text") !== -1 || clean.indexOf("swt") !== -1) return "summarize-written-text";
    if (clean.indexOf("essay") !== -1 || clean.indexOf("originality") !== -1 || clean.indexOf("template") !== -1) return "write-essay";
    if (clean.indexOf("fib") !== -1 || clean.indexOf("blank") !== -1 || clean.indexOf("collocation") !== -1) return "reading-collocation-fib";
    if (clean.indexOf("reorder") !== -1 || clean.indexOf("reading") !== -1) return "reading-discourse-reorder";
    if (clean.indexOf("dictation") !== -1 || clean.indexOf("wfd") !== -1 || clean.indexOf("sst") !== -1 || clean.indexOf("spoken_text") !== -1 || clean.indexOf("listening") !== -1) return "listening-dictation-sst";
    return "read-aloud";
  }

  function formatMisconceptionLabel(rawId) {
    if (!rawId) return "";
    var key = String(rawId).trim();
    if (MISCONCEPTION_LABELS[key]) return MISCONCEPTION_LABELS[key];
    return key.replace(/^np-/, "").replace(/[-_]+/g, " ");
  }

  function getSessionMeta(sessionId) {
    var clean = String(sessionId || "").trim().toLowerCase();
    var canonical = SESSION_ALIASES[clean] || normalizeSessionId(sessionId) || "read-aloud";
    return SESSION_META[canonical] || SESSION_META["read-aloud"];
  }

  function normalizeAccent(raw) {
    if (!raw) return null;
    var s = String(raw).trim();
    if (VALID_ACCENTS.indexOf(s) !== -1) return s;
    var lo = s.toLowerCase();
    if (lo.indexOf("au") !== -1 || lo.indexOf("australia") !== -1) return "en-AU";
    if (lo.indexOf("gb") !== -1 || lo.indexOf("uk") !== -1 || lo.indexOf("brit") !== -1) return "en-GB";
    if (lo.indexOf("us") !== -1 || lo.indexOf("ca") !== -1 || lo.indexOf("america") !== -1 || lo.indexOf("canada") !== -1) return "en-US";
    if (lo.indexOf("in") !== -1 || lo.indexOf("india") !== -1 || lo.indexOf("nepal") !== -1) return "en-IN";
    return null;
  }

  function resolveDefaultAccent(ctx) {
    try {
      var saved = global.localStorage && global.localStorage.getItem(PREF_ACCENT_STORAGE_KEY);
      var normSaved = normalizeAccent(saved);
      if (normSaved) return normSaved;
    } catch (_) {}
    var state = (ctx && ctx.state) || {};
    var profile = (state.dashboard && state.dashboard.profile) || state.profile || {};
    var candidates = [
      profile.preferredAccent,
      profile.accent,
      profile.targetCountry,
      profile.goalCountry,
      profile.targetPreset,
      state.preferredAccent,
      state.targetCountry,
    ];
    for (var i = 0; i < candidates.length; i++) {
      var mapped = normalizeAccent(candidates[i]);
      if (mapped) return mapped;
    }
    return "en-AU";
  }

  function ensureLearnUiState(ctx) {
    var state = (ctx && ctx.state) || {};
    var defaults = {
      accent: resolveDefaultAccent(ctx),
      speed: 1.0,
      loop: false,
      guidesOn: true,
      raViewMode: "both",
      studioPhase: {},       // { [sessionId]: "teach" | "practice" }
      sessionSteps: {},      // { [sessionId]: { stepIndex, completedSteps: [], earnedXp, lastResult, guestDone } }
      dismissedFirstMove: {},
      itemTracking: {},
      certOpen: {},
      cycleFadedAttempts: {},
      raIndex: 0,
      raPassageId: null,
      raResult: null,
      raSelectedWordIdx: null,
      raWordAudio: {},       // { [wordKey]: { recording } }
      raWordRetried: {},     // { [wordKey]: { status, label, rec } }
      raRec: null,
      raGuidesForcedClosed: false,
      rsFilterCount: "all",
      rsIndex: 0,
      rsRevealChunks: false,
      rsTyped: "",
      rsResult: null,
      rsRec: null,
      asqIndex: 0,
      asqRevealQuestion: false,
      asqStreak: 0,
      asqTyped: "",
      asqResult: null,
      asqRec: null,
      diIndex: 0,
      diTyped: "",
      diResult: null,
      diRec: null,
      diPrepLeft: 0,
      rlIndex: 0,
      rlNotes: {},           // { [labId]: { topic, findings, implication } }
      rlTyped: "",
      rlResult: null,
      rlRec: null,
      sgdIndex: 0,
      sgdNotes: {},          // { [labId]: ["", "", ""] }
      sgdTyped: "",
      sgdResult: null,
      sgdRec: null,
      rtsIndex: 0,
      rtsTyped: "",
      rtsResult: null,
      rtsRec: null,
      rtsPrepLeft: 0,
      wfdIndex: 0,
      wfdTyped: "",
      wfdResult: null,
      sstIndex: 0,
      sstText: "",
      sstResult: null,
      fibIndex: 0,
      fibAnswers: {},        // { [lessonId]: { [blankIndex]: selectedWord } }
      fibStates: {},         // { [lessonId]: { [blankIndex]: { status: "idle"|"retry"|"correct", attempts, lastWrong, result } } }
      fibOpenBlank: null,
      fibCompletedLessons: {},
      ropIndex: 0,
      ropOrders: {},         // { [lessonId]: string[] }
      ropResult: null,
      swtIndex: 0,
      swtText: "",
      swtResult: null,
      essayIndex: 0,
      essayText: "",
      essayResult: null,
      origTaskType: "describe_image",
      origText: "",
      origTopic: "",
      origResult: null,
      origSelectedSpanIdx: 0,
      origAppliedSpans: {},
      learnHubMode: "guided",
      guidedCourse: null,
      guidedCourseLoading: false,
      guidedActiveSkillId: null,
      guidedActiveCheckIdBySkill: {},
      guidedSelectedOptByCheck: {},
      guidedLastTurn: null,
      guidedRepairFilm: null,
      guidedSubmitting: false,
      nvShowEnTerms: true,
      nvSpeed: 1.0,
      adaptiveFeed: null,
    };
    if (!state.learnUi) {
      state.learnUi = defaults;
    } else {
      for (var k in defaults) {
        if (Object.prototype.hasOwnProperty.call(defaults, k) && state.learnUi[k] === undefined) {
          state.learnUi[k] = defaults[k];
        }
      }
    }
    if (state.learnUi.raViewMode !== "both" && state.learnUi.raViewMode !== "guided" && state.learnUi.raViewMode !== "clean") {
      state.learnUi.raViewMode = state.learnUi.guidesOn === false ? "clean" : "both";
    }
    state.learnUi.guidesOn = state.learnUi.raViewMode !== "clean";
    return state.learnUi;
  }

  function getRootIntelligenceSkills(ctx) {
    return (ctx && ctx.state && ctx.state.dashboard && ctx.state.dashboard.rootIntelligence && ctx.state.dashboard.rootIntelligence.skills) || [];
  }

  function getRootSkillForSession(ctx, sessionId) {
    var skills = getRootIntelligenceSkills(ctx);
    var nodeId = nodeForLearnSession(sessionId);
    for (var i = 0; i < skills.length; i++) {
      if (skills[i] && skills[i].node === nodeId) return skills[i];
    }
    return null;
  }

  function getSkillStandingBadge(skill) {
    if (!skill) {
      return { label: "New", cls: "is-new" };
    }
    if (skill.isHeld || skill.standing === "held") {
      return { label: "Solid · Held", cls: "is-held" };
    }
    if (skill.standing === "on_track") {
      return { label: "On Track", cls: "is-ontrack" };
    }
    if (skill.standing === "unsteady" || skill.status === "needs_another_look") {
      return { label: "Unsteady", cls: "is-unsteady" };
    }
    if (skill.standing === "to_check" || skill.dueNow) {
      return { label: "Check Due", cls: "is-tocheck" };
    }
    if (skill.status === "learning" || skill.status === "practised" || skill.status === "learned" || Number(skill.attempts || 0) > 0) {
      return { label: "Learning", cls: "is-learning" };
    }
    return { label: "New", cls: "is-new" };
  }

  function renderStandingPillHtml(skill) {
    var info = getSkillStandingBadge(skill);
    return '<span class="pte-stand-pill ' + info.cls + '">' + esc(info.label) + '</span>';
  }

  function shouldShowFirstMoveHint(skill) {
    if (!skill) return false;
    var hasInstructionFirst = Boolean(skill.firstMove && skill.firstMove.move === "instruction_first");
    var hasOpenTrap = Array.isArray(skill.openMisconceptions) && skill.openMisconceptions.length > 0;
    return hasInstructionFirst || hasOpenTrap;
  }

  function makeAttemptId(sessionId) {
    var sid = String(sessionId || "item").replace(/[^a-z0-9_-]/gi, "");
    return "att-" + sid + "-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
  }

  function ensureItemTracking(ui, sessionId, itemKey) {
    if (!ui.itemTracking) ui.itemTracking = {};
    var keyStr = String(itemKey || sessionId || "default");
    var cur = ui.itemTracking[sessionId];
    if (!cur || cur.itemKey !== keyStr) {
      cur = {
        itemKey: keyStr,
        shownAtMs: Date.now(),
        attemptId: makeAttemptId(sessionId),
        confidence: undefined,
      };
      ui.itemTracking[sessionId] = cur;
    }
    return cur;
  }

  function resetItemTracking(ui, sessionId, itemKey) {
    if (!ui.itemTracking) ui.itemTracking = {};
    var keyStr = String(itemKey || (ui.itemTracking[sessionId] && ui.itemTracking[sessionId].itemKey) || sessionId || "default");
    ui.itemTracking[sessionId] = {
      itemKey: keyStr,
      shownAtMs: Date.now(),
      attemptId: makeAttemptId(sessionId),
      confidence: undefined,
    };
    return ui.itemTracking[sessionId];
  }

  function getItemSubmissionMeta(ui, sessionId) {
    var tr = ensureItemTracking(ui, sessionId, (ui.itemTracking && ui.itemTracking[sessionId] && ui.itemTracking[sessionId].itemKey) || sessionId);
    var elapsed = Math.max(0, Date.now() - (Number(tr.shownAtMs) || Date.now()));
    return {
      attemptId: tr.attemptId,
      latencyMs: elapsed,
      confidence: typeof tr.confidence === "number" ? tr.confidence : undefined,
    };
  }

  function formatCertaintyToggleLabel(val) {
    if (typeof val !== "number" || !isFinite(val)) return "";
    if (val <= 0.4) return "Not sure";
    if (val <= 0.8) return "Fairly sure";
    return "Quite sure";
  }

  function renderConfidenceBarHtml(ui, sessionId, opts) {
    var o = opts || {};
    var tr = ensureItemTracking(ui, sessionId, (ui.itemTracking && ui.itemTracking[sessionId] && ui.itemTracking[sessionId].itemKey) || sessionId);
    var selected = tr.confidence;
    var collapsible = Boolean(o.compactToggle);
    var isOpen = !collapsible || Boolean(ui.certOpen && ui.certOpen[sessionId]) || typeof selected === "number";

    var chipsHtml = CERTAINTY_OPTIONS.map(function (c) {
      var active = selected === c.value;
      return (
        '<button type="button" class="pte-cert-chip js-cert-chip' + (active ? " is-active" : "") + '" data-cert-session="' + esc(sessionId) + '" data-cert-val="' + c.value + '" aria-pressed="' + (active ? "true" : "false") + '">' +
          esc(c.label) +
        '</button>'
      );
    }).join("");

    if (collapsible) {
      return (
        '<div class="pte-cert-wrap" data-cert-wrap="' + esc(sessionId) + '">' +
          '<button type="button" class="pte-cert-toggle js-cert-toggle" data-cert-session="' + esc(sessionId) + '" aria-expanded="' + (isOpen ? "true" : "false") + '">' +
            (typeof selected === "number" ? "Certainty: " + formatCertaintyToggleLabel(selected) : (isOpen ? "Hide certainty" : "Rate certainty (optional)")) +
          '</button>' +
          '<div class="pte-cert-bar' + (isOpen ? "" : " hidden") + '" role="group" aria-label="Answer certainty">' +
            '<span class="pte-cert-label">How sure?</span>' +
            chipsHtml +
          '</div>' +
        '</div>'
      );
    }

    return (
      '<div class="pte-cert-wrap" data-cert-wrap="' + esc(sessionId) + '">' +
        '<div class="pte-cert-bar" role="group" aria-label="Answer certainty">' +
          '<span class="pte-cert-label">Certainty (optional):</span>' +
          chipsHtml +
        '</div>' +
      '</div>'
    );
  }

  function wireConfidenceBar(root, ui, sessionId) {
    if (!root) return;
    var wrap = root.querySelector('[data-cert-wrap="' + sessionId + '"]');
    if (!wrap) return;
    var bar = wrap.querySelector(".pte-cert-bar");
    var toggleBtn = wrap.querySelector(".js-cert-toggle");
    var chips = Array.prototype.slice.call(wrap.querySelectorAll(".js-cert-chip"));

    function syncChipsUi() {
      var tr = ui.itemTracking && ui.itemTracking[sessionId];
      var sel = tr ? tr.confidence : undefined;
      for (var i = 0; i < chips.length; i++) {
        var v = Number(chips[i].getAttribute("data-cert-val"));
        var on = sel === v;
        chips[i].classList.toggle("is-active", on);
        chips[i].setAttribute("aria-pressed", on ? "true" : "false");
      }
      if (toggleBtn) {
        var open = bar && !bar.classList.contains("hidden");
        toggleBtn.textContent = typeof sel === "number" ? ("Certainty: " + formatCertaintyToggleLabel(sel)) : (open ? "Hide certainty" : "Rate certainty (optional)");
        toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");
      }
    }

    if (toggleBtn && bar) {
      toggleBtn.addEventListener("click", function () {
        if (!ui.certOpen) ui.certOpen = {};
        var willOpen = bar.classList.contains("hidden");
        ui.certOpen[sessionId] = willOpen;
        bar.classList.toggle("hidden", !willOpen);
        syncChipsUi();
      });
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        var val = Number(chip.getAttribute("data-cert-val"));
        var tr = ensureItemTracking(ui, sessionId, (ui.itemTracking && ui.itemTracking[sessionId] && ui.itemTracking[sessionId].itemKey) || sessionId);
        tr.confidence = tr.confidence === val ? undefined : val;
        syncChipsUi();
      });
    });
  }

  function isGuestUser(ctx) {
    var state = (ctx && ctx.state) || {};
    if (ctx && typeof ctx.isGuest === "boolean") return ctx.isGuest;
    if (typeof state.isGuest === "boolean") return state.isGuest;
    if (state.guestMode === true) return true;
    if (state.auth && state.auth.isGuest === true) return true;
    var lid = getLearnerId(ctx);
    return !lid || lid === "guest";
  }

  function getLearnerId(ctx) {
    var state = (ctx && ctx.state) || {};
    return (
      (ctx && ctx.learnerId) ||
      state.learnerId ||
      (state.dashboard && state.dashboard.profile && state.dashboard.profile.id) ||
      "guest"
    );
  }

  function callToast(ctx, msg, tone) {
    if (ctx && typeof ctx.toast === "function") {
      ctx.toast(msg, tone || "info");
    } else if (typeof global.showToast === "function") {
      global.showToast(msg, tone || "info");
    }
  }

  async function apiCall(ctx, path, body) {
    if (ctx && typeof ctx.api === "function") {
      return await ctx.api(path, body);
    }
    var opts = body !== undefined
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : { method: "GET" };
    var resp = await fetch(path, opts);
    var data = await resp.json().catch(function () { return {}; });
    if (!resp.ok) {
      var err = new Error(data.error || data.message || ("HTTP " + resp.status));
      err.status = resp.status;
      err.body = data;
      throw err;
    }
    return data;
  }

  async function ensureCatalog(ctx) {
    var state = (ctx && ctx.state) || {};
    if (state.learn && state.learn.pronunciation && state.learn.pronunciation.length) {
      return state.learn;
    }
    if (ctx && typeof ctx.ensureLearnCatalog === "function") {
      var res = await ctx.ensureLearnCatalog();
      if (state.learn && state.learn.pronunciation) return state.learn;
      if (res && res.pronunciation) {
        state.learn = res;
        return res;
      }
    }
    var cat = await apiCall(ctx, "/api/learn/catalog");
    state.learn = cat;
    return cat;
  }

  function recordAdaptiveCompletion(feed, item, xp) {
    if (!feed) return;
    if (!Array.isArray(feed.completedItems)) feed.completedItems = [];
    var key = feed.mode === "sprint_10m"
      ? ("sprint:" + (feed.index || 0))
      : ("task:" + (feed.taskNumber || 1) + ":" + ((item && item.itemId) || "x"));
    for (var i = 0; i < feed.completedItems.length; i++) {
      if (feed.completedItems[i] && feed.completedItems[i].key === key) return;
    }
    feed.completedItems.push({
      key: key,
      sessionId: (item && item.sessionId) || null,
      title: (item && item.title) || "",
      focusSkill: (item && item.focusSkill) || "",
      xpAwarded: Number(xp) || 0,
    });
  }

  function getAdaptiveNextButtonLabel(ctx, ui) {
    var feed = ui && ui.adaptiveFeed;
    if (!feed || !feed.active) return "Next AI Task \u2192";
    if (feed.mode === "sprint_10m") {
      var queue = Array.isArray(feed.queue) ? feed.queue : [];
      var idx = Number(feed.index || 0);
      var nextItem = queue[idx + 1] || null;
      if (!nextItem) return "Finish Sprint & Summary \u2192";
      return "Next AI Task (" + nextItem.title + ") \u2192";
    }
    var previewTitle = feed.nextPreviewTitle;
    if (!previewTitle) {
      var rec = ctx && ctx.state && ctx.state.dashboard && ctx.state.dashboard.recommendedFeedNext;
      if (rec && rec.title && (!feed.currentItem || rec.sessionId !== feed.currentItem.sessionId)) {
        previewTitle = rec.title;
      }
    }
    return previewTitle ? ("Next AI Task (" + previewTitle + ") \u2192") : "Next AI Task \u2192";
  }

  function syncAdaptiveFeedBarInDom(ctx, ui) {
    if (typeof document === "undefined") return;
    var bars = document.querySelectorAll(".adaptive-feed-bar");
    if (!bars || !bars.length) return;
    var feed = ui && ui.adaptiveFeed;
    var scored = Boolean(feed && feed.scoredCurrent);
    var nextLabel = getAdaptiveNextButtonLabel(ctx, ui);
    for (var i = 0; i < bars.length; i++) {
      var bar = bars[i];
      bar.classList.toggle("is-scored", scored);
      var nextBtn = bar.querySelector("#btnNextAdaptiveTask");
      if (nextBtn) {
        nextBtn.textContent = nextLabel;
        nextBtn.classList.toggle("btn-emerald", scored);
        nextBtn.classList.toggle("btn-secondary", !scored);
        nextBtn.classList.remove("btn-primary");
        nextBtn.classList.toggle("is-highlighted", scored);
      }
    }
  }

  function emitPracticeScored(ctx, rawRes, sessionId, fallbackQuestionType, fallbackXp) {
    if (rawRes && rawRes.rootIntelligence && ctx && ctx.state) {
      if (!ctx.state.dashboard) ctx.state.dashboard = {};
      ctx.state.dashboard.rootIntelligence = rawRes.rootIntelligence;
    }
    var payload = Object.assign({}, rawRes || {});
    if (!payload.questionType && fallbackQuestionType) payload.questionType = fallbackQuestionType;
    if (!payload.sessionId && sessionId) payload.sessionId = sessionId;
    if (payload.xpAwarded == null) {
      if (typeof payload.xpEarned === "number") payload.xpAwarded = payload.xpEarned;
      else if (typeof fallbackXp === "number") payload.xpAwarded = fallbackXp;
    }
    var ui = ensureLearnUiState(ctx);
    if (ui.adaptiveFeed && ui.adaptiveFeed.active) {
      ui.adaptiveFeed.scoredCurrent = true;
      recordAdaptiveCompletion(ui.adaptiveFeed, ui.adaptiveFeed.currentItem, payload.xpAwarded || fallbackXp || 35);
      syncAdaptiveFeedBarInDom(ctx, ui);
    }
    if (!ctx || typeof ctx.onPracticeScored !== "function") return;
    try {
      ctx.onPracticeScored(payload);
    } catch (_) {}
  }

  function openSignupModal(ctx, reasonText) {
    if (ctx && typeof ctx.openAuthModal === "function") {
      ctx.openAuthModal("signup", reasonText || "");
      return;
    }
    if (ctx && typeof ctx.openSignupModal === "function") {
      ctx.openSignupModal(reasonText || "");
      return;
    }
    var authModal = typeof document !== "undefined" ? document.getElementById("authModal") : null;
    if (authModal) {
      authModal.hidden = false;
      return;
    }
    callToast(ctx, "Create a free account to save your recordings and track progress across devices.", "info");
  }

  function navigateToLearnHub(container, ctx) {
    stopActiveAudioAndRecording();
    var state = (ctx && ctx.state) || {};
    var ui = ensureLearnUiState(ctx);
    ui.adaptiveFeed = null;
    state.activeLearnSession = null;
    state.activeLearnSubroute = null;
    replaceLearnHashSilently("");
    if (ctx && typeof ctx.openLearnHub === "function") {
      ctx.openLearnHub();
      return;
    }
    if (ctx && typeof ctx.setActiveLearnSession === "function") {
      ctx.setActiveLearnSession(null);
      return;
    }
    try {
      if (global.location && global.location.hash !== "#/learn") {
        global.location.hash = "#/learn";
      }
    } catch (_) {}
    renderLearn(container, ctx, "");
  }

  function navigateToSession(container, ctx, sessionId, extraOpts) {
    stopActiveAudioAndRecording();
    var canonical = normalizeSessionId(sessionId) || "read-aloud";
    var state = (ctx && ctx.state) || {};
    var ui = ensureLearnUiState(ctx);
    if (extraOpts && extraOpts.recommendedLessonId && canonical === "read-aloud") {
      ui.raPassageId = extraOpts.recommendedLessonId;
    }
    if (ctx && typeof ctx.openLearnSession === "function") {
      ctx.openLearnSession(canonical, extraOpts);
      return;
    }
    if (ctx && typeof ctx.goLearnSession === "function") {
      ctx.goLearnSession(canonical, extraOpts);
      return;
    }
    if (ctx && typeof ctx.setActiveLearnSession === "function") {
      ctx.setActiveLearnSession(canonical);
      return;
    }
    state.activeLearnSession = canonical;
    try {
      if (global.location) global.location.hash = "#/learn/" + canonical;
    } catch (_) {}
    renderLearn(container, ctx);
  }

  function navigateHomeFromGuest(container, ctx) {
    stopActiveAudioAndRecording();
    if (ctx && typeof ctx.goHome === "function") {
      ctx.goHome();
      return;
    }
    if (ctx && typeof ctx.navigate === "function") {
      ctx.navigate("home");
      return;
    }
    navigateToLearnHub(container, ctx);
  }

  function launchExpressMock(ctx) {
    stopActiveAudioAndRecording();
    if (ctx && typeof ctx.startExam === "function") {
      ctx.startExam({ preset: "express", durationMinutes: 25 });
      return;
    }
    if (ctx && typeof ctx.navigate === "function") {
      ctx.navigate("exams", { preset: "express" });
      return;
    }
    try {
      if (global.location) global.location.hash = "#/exams";
    } catch (_) {}
  }

  function getSessionProgress(ui, sessionId) {
    var meta = getSessionMeta(sessionId);
    if (!ui.sessionSteps[sessionId]) {
      ui.sessionSteps[sessionId] = {
        stepIndex: 0,
        completed: {},
        earnedXp: 0,
        guestCompleted: false,
      };
    }
    var st = ui.sessionSteps[sessionId];
    if (!st.maxSteps) st.maxSteps = meta.poolSize || 5;
    return st;
  }

  function markSessionStepDone(ui, sessionId, stepNum, xpVal) {
    var st = getSessionProgress(ui, sessionId);
    st.completed[stepNum % st.maxSteps] = true;
    st.earnedXp = (st.earnedXp || 0) + (xpVal || getSessionMeta(sessionId).xp || 30);
    st.guestCompleted = true;
  }

  /* --------------------------------------------------------------------------
   * Audio Path Resolution + Preloading + Player + Recorder
   * -------------------------------------------------------------------------- */
  function resolveClip(clipId, accent) {
    var eng = getAudioEngine();
    var useAccent = normalizeAccent(accent) || "en-AU";
    if (eng && typeof eng.resolveClipUrl === "function") {
      return eng.resolveClipUrl(clipId, useAccent);
    }
    return {
      clipId: clipId,
      url: "audio/" + useAccent + "/" + clipId + ".mp3",
      fallbackUrl: "audio/" + clipId + ".mp3",
      timingsUrl: "audio/timings/" + useAccent + "/" + clipId + ".json",
    };
  }

  function preloadAndPrefetch(clipId, nextClipId, accent) {
    var eng = getAudioEngine();
    if (!eng) return;
    Promise.resolve(ensureManifestLoaded()).then(function () {
      var res = resolveClip(clipId, accent);
      if (res && res.accentMatched !== false && !res.knownMissing && res.url && typeof eng.preload === "function") {
        try {
          eng.preload({
            clipId: clipId,
            url: res.url,
            fallbackUrl: res.fallbackUrl,
            accent: accent,
          }).catch(function () { return null; });
        } catch (_) {}
      }
      if (nextClipId && typeof eng.prefetchNext === "function") {
        var nextRes = resolveClip(nextClipId, accent);
        if (!nextRes || (nextRes.accentMatched !== false && !nextRes.knownMissing)) {
          try {
            eng.prefetchNext(nextClipId, { accent: accent });
          } catch (_) {}
        }
      }
    }).catch(function () {});
  }

  function clearTransientAudioElement(audio) {
    if (!audio) return;
    try { if (typeof audio.pause === "function") audio.pause(); } catch (_) {}
    try { audio.currentTime = 0; } catch (_) {}
    try { if (typeof audio.removeAttribute === "function") audio.removeAttribute("src"); } catch (_) {}
    try { audio.src = ""; } catch (_) {}
    try { if (typeof audio.load === "function") audio.load(); } catch (_) {}
  }

  function stopUserTakePlayback() {
    var audio = _userTakeAudio;
    var unreg = _userTakeUnregister;
    _userTakeAudio = null;
    _userTakeUnregister = null;
    if (audio) {
      clearTransientAudioElement(audio);
    }
    if (typeof unreg === "function") {
      try { unreg(); } catch (_) {}
    }
  }

  function toggleUserTakePlayback(rec, btnEl, defaultLabel) {
    if (!rec || !rec.audioUrl) return;
    if (_userTakeAudio && _userTakeAudio._recId === rec.recordingId && !_userTakeAudio.paused) {
      stopUserTakePlayback();
      if (btnEl) btnEl.innerHTML = svgIcon("play") + " <span>" + esc(defaultLabel || "Your take") + "</span>";
      return;
    }
    stopUserTakePlayback();
    var audio = new Audio(rec.audioUrl);
    audio._recId = rec.recordingId;
    _userTakeAudio = audio;
    if (btnEl) btnEl.innerHTML = svgIcon("pause") + " <span>Pause take</span>";

    var cleaned = false;
    function onEndedReset() {
      if (cleaned) return;
      cleaned = true;
      if (btnEl) btnEl.innerHTML = svgIcon("play") + " <span>" + esc(defaultLabel || "Your take") + "</span>";
      if (_userTakeAudio === audio) {
        _userTakeAudio = null;
        _userTakeUnregister = null;
      }
      clearTransientAudioElement(audio);
    }

    audio.onended = onEndedReset;
    if (typeof audio.addEventListener === "function") {
      audio.addEventListener("ended", onEndedReset);
    }
    audio.onerror = onEndedReset;

    var eng = getAudioEngine();
    if (eng && typeof eng.registerTransientAudio === "function") {
      _userTakeUnregister = eng.registerTransientAudio(audio, function () {
        if (btnEl) btnEl.innerHTML = svgIcon("play") + " <span>" + esc(defaultLabel || "Your take") + "</span>";
        if (_userTakeAudio === audio) {
          _userTakeAudio = null;
          _userTakeUnregister = null;
        }
        clearTransientAudioElement(audio);
      });
    }

    Promise.resolve(typeof audio.play === "function" ? audio.play() : null).catch(function () {
      onEndedReset();
    });
  }

  function mountAudioPlayer(hostEl, opts) {
    if (!hostEl) return null;
    var eng = getAudioEngine();
    var stateLabel = opts.idleLabel || "Listen to example";
    var playLabel = opts.playLabel || stateLabel;
    var pauseLabel = opts.pauseLabel || "Pause";
    var resumeLabel = opts.resumeLabel || "Resume";
    var isPlayingThis = false;
    var isPausedThis = false;
    var mounted = true;
    var preloadedDurSec = 0;

    hostEl.innerHTML =
      '<div class="aplayer" data-state="idle">' +
        '<button type="button" class="aplayer-btn" aria-label="' + esc(playLabel) + '">' + svgIcon("play") + '</button>' +
        '<div class="aplayer-main">' +
          '<div class="aplayer-top">' +
            '<span class="aplayer-label">' + esc(playLabel) + '</span>' +
            '<span class="aplayer-time">0:00 / 0:00</span>' +
          '</div>' +
          '<div class="aplayer-track" role="slider" aria-label="Audio progress" tabindex="0">' +
            '<div class="aplayer-fill"></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var box = hostEl.querySelector(".aplayer");
    var btn = hostEl.querySelector(".aplayer-btn");
    var lbl = hostEl.querySelector(".aplayer-label");
    var timeEl = hostEl.querySelector(".aplayer-time");
    var trackEl = hostEl.querySelector(".aplayer-track");
    var fillEl = hostEl.querySelector(".aplayer-fill");

    function updateUi(st) {
      if (!mounted || !box || !hostEl.contains(box)) return;
      var isCurrent = Boolean(st && ((opts.clipId && st.clipId === opts.clipId) || (!opts.clipId && opts.url && st.url === opts.url)));
      if (!isCurrent) {
        isPlayingThis = false;
        isPausedThis = false;
        box.setAttribute("data-state", "idle");
        btn.innerHTML = svgIcon("play");
        btn.setAttribute("aria-label", playLabel);
        lbl.textContent = playLabel;
        fillEl.style.width = "0%";
        if (!st || !st.durationSec || preloadedDurSec > 0) {
          timeEl.textContent = "0:00 / " + (preloadedDurSec > 0 ? fmtMediaSec(preloadedDurSec) : "0:00");
        }
        return;
      }
      isPlayingThis = st.status === "playing";
      isPausedThis = st.status === "paused";
      box.setAttribute("data-state", st.status || "idle");
      if (st.status === "loading") {
        var accentLbl = ACCENT_LABELS[opts.accent] || "";
        var loadingLbl = accentLbl ? ("Loading " + accentLbl + " voice…") : "Loading voice…";
        btn.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
        btn.setAttribute("aria-label", loadingLbl);
        lbl.textContent = loadingLbl;
      } else if (st.status === "playing") {
        btn.innerHTML = svgIcon("pause");
        btn.setAttribute("aria-label", pauseLabel);
        lbl.textContent = opts.playingLabel || pauseLabel;
      } else if (st.status === "paused") {
        btn.innerHTML = svgIcon("play");
        btn.setAttribute("aria-label", resumeLabel);
        lbl.textContent = resumeLabel;
      } else {
        btn.innerHTML = svgIcon("play");
        btn.setAttribute("aria-label", playLabel);
        lbl.textContent = playLabel;
      }
      var dur = Number(st.durationSec) || preloadedDurSec || 0;
      if (Number(st.durationSec) > 0) preloadedDurSec = Number(st.durationSec);
      var cur = Number(st.offsetSec) || 0;
      var pct = dur > 0 ? clamp((cur / dur) * 100, 0, 100) : 0;
      fillEl.style.width = pct.toFixed(1) + "%";
      timeEl.textContent = fmtMediaSec(cur) + " / " + fmtMediaSec(dur);
    }

    var unsub = null;
    if (eng && typeof eng.subscribe === "function") {
      unsub = eng.subscribe(function (st) {
        if (!mounted || !hostEl.contains(box)) return;
        updateUi(st);
        if (st && st.clipId === opts.clipId && typeof opts.onState === "function") {
          opts.onState(st);
        }
      });
      registerCleanup(function () {
        mounted = false;
        if (unsub) unsub();
      });
      if (typeof eng.getState === "function") {
        var curInitSt = eng.getState();
        if (curInitSt && opts.clipId && curInitSt.clipId === opts.clipId && (curInitSt.status === "loading" || curInitSt.status === "playing" || curInitSt.status === "paused")) {
          updateUi(curInitSt);
        }
      }
    } else {
      registerCleanup(function () { mounted = false; });
    }

    if (eng && typeof eng.preload === "function" && opts.clipId && !opts.ttsOnly) {
      Promise.resolve(ensureManifestLoaded()).then(function () {
        if (!mounted || !hostEl.contains(box)) return null;
        var initResolved = resolveClip(opts.clipId, opts.accent);
        if (!initResolved || initResolved.accentMatched === false || initResolved.knownMissing || !initResolved.url) {
          return null;
        }
        return eng.preload({
          clipId: opts.clipId,
          url: initResolved.url,
          fallbackUrl: initResolved.fallbackUrl,
          accent: opts.accent,
        });
      }).then(function (buf) {
        if (!mounted || !hostEl.contains(box) || !buf || !(buf.duration > 0)) return;
        preloadedDurSec = buf.duration;
        var stNow = typeof eng.getState === "function" ? eng.getState() : null;
        var activeThis = Boolean(stNow && stNow.clipId === opts.clipId && (stNow.status === "playing" || stNow.status === "paused"));
        if (!isPlayingThis && !isPausedThis && !activeThis && timeEl) {
          timeEl.textContent = "0:00 / " + fmtMediaSec(buf.duration);
        }
      }).catch(function () {});
    }

    async function startPlay() {
      if (!eng) {
        if (typeof opts.onUnavailable === "function") opts.onUnavailable();
        return;
      }
      if (opts.clipId && !opts.ttsOnly && typeof eng.getManifest === "function" && !eng.getManifest() && typeof eng.loadManifest === "function") {
        await Promise.race([
          ensureManifestLoaded(),
          new Promise(function (r) { setTimeout(r, 450); }),
        ]);
      }
      var resolved = opts.ttsOnly
        ? { url: undefined, fallbackUrl: undefined, timingsUrl: undefined, accentMatched: false }
        : resolveClip(opts.clipId || opts.url, opts.accent);
      var skipStaticUrl = Boolean(opts.ttsOnly || (opts.clipId && resolved && resolved.accentMatched === false));
      try {
        await eng.playPassage({
          clipId: opts.clipId,
          url: skipStaticUrl ? undefined : resolved.url,
          fallbackUrl: skipStaticUrl ? undefined : resolved.fallbackUrl,
          timingsUrl: skipStaticUrl ? undefined : resolved.timingsUrl,
          accent: opts.accent,
          text: opts.text || "",
          rate: opts.rate || 1.0,
          loop: Boolean(opts.loop),
          ttsEnabled: opts.ttsEnabled !== false,
          allowBrowserTtsFallback: Boolean(opts.allowBrowserTtsFallback),
          onStart: opts.onStart,
          onWordChange: opts.onWordChange,
          onProgress: function (frac, cur, dur) {
            if (mounted && hostEl.contains(box)) {
              var safeDur = Number(dur) || preloadedDurSec || 0;
              var safeCur = Number(cur) || 0;
              if (fillEl) fillEl.style.width = (clamp(Number(frac) || 0, 0, 1) * 100).toFixed(1) + "%";
              if (timeEl) timeEl.textContent = fmtMediaSec(safeCur) + " / " + fmtMediaSec(safeDur);
            }
            if (typeof opts.onProgress === "function") opts.onProgress(frac, cur, dur);
          },
          onEnd: opts.onEnd,
          onError: function (err) {
            if (lbl) lbl.textContent = "Audio unavailable";
            if (typeof opts.onError === "function") opts.onError(err);
          },
        });
      } catch (err) {
        if (lbl) lbl.textContent = "Audio unavailable";
        if (typeof opts.onError === "function") opts.onError(err);
      }
    }

    btn.addEventListener("click", function () {
      if (!eng) return;
      var st = eng.getState();
      if (st && st.clipId === opts.clipId && (st.status === "playing" || st.status === "paused")) {
        eng.togglePause();
        return;
      }
      startPlay();
    });

    if (opts.allowSeek !== false) {
      trackEl.addEventListener("click", function (ev) {
        if (!eng) return;
        var st = eng.getState();
        if (!st || st.clipId !== opts.clipId || !st.durationSec) return;
        var rect = trackEl.getBoundingClientRect();
        if (!rect.width) return;
        var frac = clamp((ev.clientX - rect.left) / rect.width, 0, 1);
        eng.seek(frac * st.durationSec);
      });
    }

    return {
      play: startPlay,
      destroy: function () {
        mounted = false;
        if (unsub) unsub();
      },
    };
  }

  function mountRecorder(hostEl, opts) {
    if (!hostEl) return null;
    var eng = getAudioEngine();
    var maxSec = opts.maxDurationSec || 40;
    var prepTimer = null;
    var recordingNow = false;
    var handledStop = false;
    var mounted = true;
    var stateName = "idle";
    var prepLeft = 0;

    function buildHtml() {
      var levelBars = "";
      for (var i = 0; i < 6; i++) levelBars += "<span></span>";
      return (
        '<div class="recorder' + (opts.compact ? " recorder-compact" : "") + '" data-state="idle">' +
          '<button type="button" class="mic-fab" aria-label="' + esc(opts.startLabel || "Start recording") + '">' +
            '<svg class="mic-fab-ring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15.9"/></svg>' +
            '<span class="mic-fab-icon">' + svgIcon("mic") + '</span>' +
          '</button>' +
          '<div class="recorder-meta">' +
            '<div class="recorder-label">' + esc(opts.title || "Speak into your microphone") + '</div>' +
            '<div class="recorder-hint">' + esc(opts.hint || ("Tap microphone to record up to " + maxSec + " seconds.")) + '</div>' +
            '<div class="recorder-live">' +
              '<div class="level-bars" aria-hidden="true">' + levelBars + '</div>' +
              '<span class="rec-timer">00:00 / ' + fmtTimer(maxSec) + '</span>' +
            '</div>' +
          '</div>' +
          (opts.prepSeconds ? '<button type="button" class="btn btn-soft btn-sm js-prep-btn">' + esc(opts.prepLabel || ("Prep " + opts.prepSeconds + "s")) + '</button>' : '') +
        '</div>'
      );
    }

    hostEl.innerHTML = buildHtml();
    var recEl = hostEl.querySelector(".recorder");
    var micBtn = hostEl.querySelector(".mic-fab");
    var micIcon = hostEl.querySelector(".mic-fab-icon");
    var ringCircle = hostEl.querySelector(".mic-fab-ring circle");
    var titleEl = hostEl.querySelector(".recorder-label");
    var hintEl = hostEl.querySelector(".recorder-hint");
    var timerEl = hostEl.querySelector(".rec-timer");
    var bars = Array.prototype.slice.call(hostEl.querySelectorAll(".level-bars > span"));
    var prepBtn = hostEl.querySelector(".js-prep-btn");

    function clearPrepTimer() {
      if (prepTimer) {
        clearInterval(prepTimer);
        prepTimer = null;
      }
      prepLeft = 0;
    }

    function setVisualState(nextState) {
      stateName = nextState;
      if (recEl) recEl.setAttribute("data-state", nextState);
    }

    function updateBars(lvl) {
      var weights = [0.65, 0.9, 1.15, 1.0, 0.85, 0.6];
      var base = clamp(Number(lvl) || 0, 0, 1);
      for (var i = 0; i < bars.length; i++) {
        var h = Math.round(4 + base * 18 * weights[i]);
        bars[i].style.height = clamp(h, 4, 22) + "px";
      }
    }

    function enterSavingUi() {
      setVisualState("saving");
      micBtn.disabled = true;
      micBtn.setAttribute("aria-label", "Saving and scoring recording");
      micIcon.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
      titleEl.textContent = "Saving & scoring your recording…";
      hintEl.textContent = "Processing audio and scoring clarity, pacing, and key coverage.";
    }

    function resetIdleUi() {
      if (!mounted || !hostEl.contains(recEl)) return;
      micBtn.disabled = false;
      micBtn.setAttribute("aria-label", opts.startLabel || "Start recording");
      micIcon.innerHTML = svgIcon("mic");
      setVisualState("idle");
      titleEl.textContent = opts.title || "Speak into your microphone";
      hintEl.textContent = opts.hint || ("Tap microphone to record up to " + maxSec + " seconds.");
      if (prepBtn) prepBtn.hidden = false;
      if (ringCircle) ringCircle.style.strokeDashoffset = "100";
      updateBars(0);
    }

    async function finishRecording(reason) {
      if (!recordingNow || !eng || handledStop) return;
      handledStop = true;
      recordingNow = false;
      enterSavingUi();
      try {
        var res = await eng.stopRecording(reason || "manual");
        if (!res && typeof eng.whenRecordingSettled === "function") {
          res = await eng.whenRecordingSettled().catch(function () { return null; });
        }
        if (ringCircle) ringCircle.style.strokeDashoffset = "100";
        updateBars(0);
        if (typeof opts.onRecorded === "function") {
          await opts.onRecorded(res);
        }
      } catch (err) {
        if (typeof opts.onError === "function") opts.onError(err);
      } finally {
        resetIdleUi();
      }
    }

    async function beginRecording() {
      clearPrepTimer();
      if (!eng || typeof eng.startRecording !== "function") {
        setVisualState("unavailable");
        titleEl.textContent = "Microphone unavailable";
        hintEl.textContent = "Use the typed option below if your browser has no mic access.";
        return;
      }
      try {
        // Stop any playback cleanly before recording
        try { eng.stop(); } catch (_) {}
        try { eng.stopWordSlice(); } catch (_) {}
        stopUserTakePlayback();
        handledStop = false;
        recordingNow = true;
        setVisualState("recording");
        micBtn.disabled = false;
        micIcon.innerHTML = svgIcon("stop");
        micBtn.setAttribute("aria-label", "Stop recording");
        if (prepBtn) prepBtn.hidden = true;
        titleEl.textContent = opts.recordingTitle || "Recording... tap to finish";
        hintEl.textContent = opts.recordingHint || "Speak clearly at a natural pace.";

        await eng.startRecording({
          maxDurationSec: maxSec,
          silenceAutoStopMs: opts.silenceAutoStopMs || 3500,
          initialSilenceAutoStopMs: opts.initialSilenceAutoStopMs || 6500,
          onLevel: function (lvl) {
            updateBars(lvl);
          },
          onTick: function (elapsedSec, maxD, frac) {
            if (timerEl) timerEl.textContent = fmtTimer(elapsedSec) + " / " + fmtTimer(maxD || maxSec);
            if (ringCircle) {
              var offset = clamp(100 - (frac || 0) * 100, 0, 100);
              ringCircle.style.strokeDashoffset = offset.toFixed(1);
            }
            if (typeof opts.onTick === "function") opts.onTick(elapsedSec, maxD || maxSec, frac || 0);
          },
          onSilenceWarning: function () {
            if (hintEl && recordingNow) hintEl.textContent = "Paused for a moment — finish speaking or tap Stop.";
          },
          onSilenceCleared: function () {
            if (hintEl && recordingNow) hintEl.textContent = opts.recordingHint || "Speak clearly at a natural pace.";
          },
          onAutoStop: async function (res) {
            if (handledStop) return;
            handledStop = true;
            recordingNow = false;
            enterSavingUi();
            if (ringCircle) ringCircle.style.strokeDashoffset = "100";
            updateBars(0);
            try {
              if (typeof opts.onRecorded === "function") {
                await opts.onRecorded(res);
              }
            } catch (err) {
              if (typeof opts.onError === "function") opts.onError(err);
            } finally {
              resetIdleUi();
            }
          },
        });
      } catch (err) {
        recordingNow = false;
        setVisualState("unavailable");
        micBtn.disabled = false;
        micIcon.innerHTML = svgIcon("mic");
        if (prepBtn) prepBtn.hidden = false;
        titleEl.textContent = "Microphone access needed";
        hintEl.textContent = "Allow microphone permission in your browser, or use Type instead below.";
        if (typeof opts.onError === "function") opts.onError(err);
      }
    }

    function startPrepCountdown() {
      clearPrepTimer();
      var total = opts.prepSeconds || 10;
      prepLeft = total;
      setVisualState("prep");
      titleEl.textContent = "Prepare your response (" + prepLeft + "s)";
      hintEl.textContent = "Scan key details — recording starts automatically when timer reaches 0.";
      if (prepBtn) prepBtn.textContent = "Speak now";
      prepTimer = setInterval(function () {
        if (global.__syfourPageFrozen) return;
        prepLeft -= 1;
        if (prepLeft <= 0) {
          clearPrepTimer();
          beginRecording();
          return;
        }
        titleEl.textContent = "Prepare your response (" + prepLeft + "s)";
        if (ringCircle) {
          ringCircle.style.strokeDashoffset = ((prepLeft / total) * 100).toFixed(1);
        }
      }, 1000);
    }

    micBtn.addEventListener("click", function () {
      if (recordingNow) {
        finishRecording("manual");
      } else {
        beginRecording();
      }
    });

    if (prepBtn) {
      prepBtn.addEventListener("click", function () {
        if (stateName === "prep") {
          beginRecording();
        } else {
          startPrepCountdown();
        }
      });
    }

    registerCleanup(function () {
      mounted = false;
      clearPrepTimer();
      if (recordingNow && eng) {
        recordingNow = false;
        try { eng.cancelRecording(); } catch (_) {}
      }
    });

    return {
      start: beginRecording,
      stop: function () { return finishRecording("manual"); },
      startPrep: startPrepCountdown,
      isRecording: function () { return recordingNow; },
    };
  }

  /* --------------------------------------------------------------------------
   * Portaled Modals & Guides (? Guide Drawer + 1st-Time Read Aloud Guide Modal)
   * -------------------------------------------------------------------------- */
  function getPortal() {
    if (typeof document === "undefined") return null;
    var el = document.getElementById("syfourLearnPortal");
    if (!el) {
      el = document.createElement("div");
      el.id = "syfourLearnPortal";
      document.body.appendChild(el);
    }
    return el;
  }

  var _portalCloseCb = null;
  var _portalReturnFocus = null;

  function savePortalReturnFocus() {
    if (typeof document === "undefined") return;
    var portal = document.getElementById("syfourLearnPortal");
    var ae = document.activeElement;
    if (ae && ae !== document.body && (!portal || !portal.contains(ae))) {
      _portalReturnFocus = ae;
    }
  }

  function focusPortalDialog(portal) {
    if (!portal) return;
    var target = portal.querySelector('[role="dialog"], .pte-cycle-modal, .modal-card, .guide-drawer');
    if (target) {
      if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
      try { target.focus({ preventScroll: true }); } catch (_) {
        try { target.focus(); } catch (_2) {}
      }
    }
  }

  function closePortal() {
    _activeCycleToken += 1;
    var portal = getPortal();
    if (portal) portal.innerHTML = "";
    var eng = getAudioEngine();
    if (eng) {
      try { eng.stop(); } catch (_) {}
    }
    var cb = _portalCloseCb;
    _portalCloseCb = null;
    if (typeof cb === "function") {
      try { cb(); } catch (_) {}
    }
    var ret = _portalReturnFocus;
    _portalReturnFocus = null;
    if (ret && typeof ret.focus === "function" && typeof document !== "undefined" && document.body && document.body.contains(ret)) {
      try { ret.focus({ preventScroll: true }); } catch (_) {
        try { ret.focus(); } catch (_2) {}
      }
    }
  }

  function openCoreTrickModal(ctx, sessionId, opts) {
    var portal = getPortal();
    if (!portal) return;
    savePortalReturnFocus();
    var o = opts || {};
    var canonicalSid = normalizeSessionId(sessionId) || String(sessionId || "read-aloud");
    var meta = getSessionMeta(canonicalSid);
    var ui = ensureLearnUiState(ctx);
    var nodeId = nodeForLearnSession(canonicalSid);

    var eng = getAudioEngine();
    if (eng) {
      try { eng.stop(); } catch (_) {}
      try { eng.stopWordSlice(); } catch (_) {}
      try {
        if (eng.isRecording && eng.isRecording()) eng.cancelRecording();
      } catch (_) {}
    }
    stopUserTakePlayback();

    _activeCycleToken += 1;
    var myToken = _activeCycleToken;
    var completedInModal = false;

    _portalCloseCb = function () {
      if (completedInModal && typeof o.onCompleted === "function") {
        o.onCompleted();
      } else if (completedInModal && o.container) {
        renderLearn(o.container, ctx);
      }
    };

    function renderCycleLoading() {
      portal.innerHTML =
        '<div class="pte-cycle-backdrop" id="pteCycleBackdrop" role="dialog" aria-modal="true" aria-labelledby="pteCycleTitle" tabindex="-1">' +
          '<div class="pte-cycle-modal">' +
            '<div class="pte-cycle-head">' +
              '<div>' +
                '<span class="chip chip-violet">Core Trick &amp; Worked Example &middot; ~2 min</span>' +
                '<h2 class="modal-title" id="pteCycleTitle" style="margin-top:8px">' + esc(meta.title) + '</h2>' +
              '</div>' +
              '<button type="button" class="wp-close js-cycle-close" aria-label="Close Core Trick" style="color:var(--ink);border-color:var(--line);background:var(--fill)">&times;</button>' +
            '</div>' +
            '<div style="display:flex;align-items:center;gap:14px;padding:24px 8px">' +
              '<span class="spinner spinner-lg" aria-hidden="true"></span>' +
              '<div><strong>Loading your 2-min Core Trick...</strong><div class="muted" style="font-size:13px">Checking your skill standing and tailoring worked steps.</div></div>' +
            '</div>' +
          '</div>' +
        '</div>';
      wireShellHandlers();
      focusPortalDialog(portal);
    }

    function renderCycleFallback(errMsg) {
      portal.innerHTML =
        '<div class="pte-cycle-backdrop" id="pteCycleBackdrop" role="dialog" aria-modal="true" aria-labelledby="pteCycleTitle" tabindex="-1">' +
          '<div class="pte-cycle-modal">' +
            '<div class="pte-cycle-head">' +
              '<div>' +
                '<span class="chip chip-violet">Core Trick &amp; Worked Example</span>' +
                '<h2 class="modal-title" id="pteCycleTitle" style="margin-top:8px">' + esc(meta.title) + '</h2>' +
              '</div>' +
              '<button type="button" class="wp-close js-cycle-close" aria-label="Close Core Trick" style="color:var(--ink);border-color:var(--line);background:var(--fill)">&times;</button>' +
            '</div>' +
            '<div class="coach-callout callout-err">' +
              '<strong>Could not load interactive Core Trick right now</strong><br/>' +
              esc(errMsg || "Check your connection and retry, or use the quick rule below.") +
            '</div>' +
            '<div class="pte-cycle-rule-box">' +
              '<strong>Core Focus:</strong> ' + esc(meta.shortDescription || "Focus on natural accuracy, clean structure, and zero memorized filler.") +
            '</div>' +
            '<div class="pte-cycle-foot">' +
              '<button type="button" class="btn btn-secondary js-cycle-close">Back to practice</button>' +
              '<button type="button" class="btn btn-primary js-cycle-retry">Retry</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      wireShellHandlers();
      focusPortalDialog(portal);
      var retryBtn = portal.querySelector(".js-cycle-retry");
      if (retryBtn) {
        retryBtn.addEventListener("click", function () {
          loadConceptUnit();
        });
      }
    }

    function wireShellHandlers() {
      var backdrop = portal.querySelector("#pteCycleBackdrop");
      Array.prototype.forEach.call(portal.querySelectorAll(".js-cycle-close"), function (b) {
        b.addEventListener("click", closePortal);
      });
      if (backdrop) {
        backdrop.addEventListener("click", function (ev) {
          if (ev.target === backdrop) closePortal();
        });
      }
    }

    function startInteractiveCycle(unit) {
      var probes = Array.isArray(unit.probes) ? unit.probes : [];
      var cycleState = {
        unit: unit,
        activeStep: 1,
        maxUnlockedStep: probes.length ? 1 : 2,
        probeAnswers: {},
        probeAttemptId: makeAttemptId(canonicalSid + "-probe"),
        probeOccasion: "cycle:" + canonicalSid + ":" + Date.now(),
        step1ShownAt: Date.now(),
        probeSubmitting: false,
        probeResult: null,
        hingeChoiceId: null,
        ownWordsText: "",
        recapRevealed: false,
        step2ShownAt: null,
        fadedChoiceId: null,
        step3Confidence: undefined,
        step3AttemptId: makeAttemptId(canonicalSid + "-cycle"),
        step3ShownAt: null,
        cycleSubmitting: false,
        cycleResult: null,
      };

      function renderCycleStepBody() {
        var u = cycleState.unit;
        var st = cycleState.activeStep;
        var isStandardTips = u.arm === "standard_tips";

        if (st === 1) {
          var probeResultsMap = {};
          if (cycleState.probeResult && Array.isArray(cycleState.probeResult.results)) {
            cycleState.probeResult.results.forEach(function (r) {
              probeResultsMap[r.probeId] = r;
            });
          }

          var probesHtml = probes.map(function (pr, pIdx) {
            var chosenId = cycleState.probeAnswers[pr.id];
            var pRes = probeResultsMap[pr.id] || null;
            var optsHtml = (pr.options || []).map(function (opt) {
              var optCls = "pte-cycle-opt";
              if (pRes) {
                if (opt.id === pRes.rightOptionId) optCls += " is-correct";
                else if (opt.id === pRes.chosenOptionId && !pRes.isCorrect) optCls += " is-wrong";
              } else if (chosenId === opt.id) {
                optCls += " is-selected";
              }
              return (
                '<button type="button" class="' + optCls + ' js-probe-opt" data-probe-id="' + esc(pr.id) + '" data-opt-id="' + esc(opt.id) + '" role="radio" aria-checked="' + (chosenId === opt.id ? "true" : "false") + '"' + (pRes ? " disabled" : "") + '>' +
                  '<span class="pte-cycle-opt-key">' + esc(opt.id) + '</span>' +
                  '<span>' + esc(opt.text) + '</span>' +
                '</button>'
              );
            }).join("");

            var pFbHtml = "";
            if (pRes) {
              pFbHtml =
                '<div class="coach-callout ' + (pRes.isCorrect ? "callout-ok" : "callout-err") + '" style="padding:10px 12px;font-size:13px">' +
                  '<strong>' + (pRes.isCorrect ? "Nice instinct!" : "Right answer: " + esc(pRes.rightOptionId)) + '</strong> &mdash; ' + esc(pRes.explanation || "") +
                '</div>';
            }

            return (
              '<div class="pte-cycle-probe-card">' +
                '<div style="font-family:var(--font-display);font-size:13.5px;font-weight:800;color:var(--ink)">' +
                  'Check ' + (pIdx + 1) + ' of ' + probes.length + ': ' + esc(pr.prompt) +
                '</div>' +
                '<div class="pte-cycle-opt-list" role="radiogroup" aria-label="Trap check ' + (pIdx + 1) + '">' + optsHtml + '</div>' +
                pFbHtml +
              '</div>'
            );
          }).join("");

          var trapFeedbackHtml = "";
          if (cycleState.probeResult) {
            var prOut = cycleState.probeResult;
            var trapName = prOut.namedMisconception ? formatMisconceptionLabel(prOut.namedMisconception) : "";
            trapFeedbackHtml =
              '<div class="coach-callout ' + (prOut.correctCount === prOut.totalCount ? "callout-ok" : "") + '">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">' +
                  '<strong>Instinct Check: ' + (prOut.correctCount || 0) + ' / ' + (prOut.totalCount || probes.length) + ' on target</strong>' +
                  (trapName ? '<span class="pte-trap-pill">Trap spotted: ' + esc(trapName) + '</span>' : '<span class="chip chip-ok">Trap avoided</span>') +
                '</div>' +
                '<div class="muted" style="margin-top:4px;font-size:13px">' +
                  (trapName
                    ? "Step 2 breaks down why this exact trap costs PTE marks and shows the high-scorer fix."
                    : "Step 2 locks in the contrast pair and lets you test the golden rule.") +
                '</div>' +
              '</div>';
          }

          return (
            (u.goalQuestion
              ? '<div class="pte-cycle-rule-box"><strong>Why this matters:</strong> ' + esc(u.goalQuestion) +
                  (u.stakes ? '<div class="muted" style="margin-top:4px;font-size:12.5px">' + esc(u.stakes) + '</div>' : '') +
                '</div>'
              : '') +
            '<div class="stack-sm">' + (probesHtml || '<div class="coach-callout">Ready to inspect the Core Trick rule.</div>') + '</div>' +
            trapFeedbackHtml +
            '<div class="pte-cycle-foot">' +
              '<button type="button" class="btn btn-secondary btn-sm js-cycle-close">Close</button>' +
              (cycleState.probeResult
                ? '<button type="button" class="btn btn-primary js-cycle-to-step2">Continue to Step 2: Mechanism &amp; Rule ' + svgIcon("arrowRight") + '</button>'
                : '<button type="button" class="btn btn-primary js-cycle-check-probes"' + (cycleState.probeSubmitting ? " disabled" : "") + '>' +
                    (cycleState.probeSubmitting ? '<span class="spinner" aria-hidden="true"></span> Checking...' : 'Check My Instincts') +
                  '</button>') +
            '</div>'
          );
        }

        if (st === 2) {
          if (isStandardTips) {
            var tipsHtml = (u.standardTips || []).map(function (t) {
              return '<li>' + esc(t) + '</li>';
            }).join("");
            return (
              '<div class="pte-cycle-worked-card">' +
                '<div class="chip chip-blue" style="align-self:flex-start">Core Checklist</div>' +
                '<ul class="pte-cycle-checklist">' + tipsHtml + '</ul>' +
              '</div>' +
              '<div class="pte-cycle-rule-box">' +
                '<strong>Key Takeaway:</strong> ' + esc(u.ruleSummary || (u.contrastCard && u.contrastCard.goldenRule) || "") +
              '</div>' +
              '<div class="pte-cycle-foot">' +
                '<button type="button" class="btn btn-secondary btn-sm js-cycle-back-1">' + svgIcon("arrowLeft") + ' Step 1</button>' +
                '<button type="button" class="btn btn-primary js-cycle-to-step3">Continue to Step 3: Worked Example ' + svgIcon("arrowRight") + '</button>' +
              '</div>'
            );
          }

          var cc = u.contrastCard || {};
          var hq = u.hinge || { id: "hinge", prompt: "", options: [] };
          var hingeOptsHtml = (hq.options || []).map(function (opt) {
            var cls = "pte-cycle-opt";
            if (cycleState.cycleResult && cycleState.cycleResult.hingeRightOptionId) {
              if (opt.id === cycleState.cycleResult.hingeRightOptionId) cls += " is-correct";
              else if (opt.id === cycleState.hingeChoiceId && cycleState.cycleResult.hingeCorrect === false) cls += " is-wrong";
            } else if (cycleState.hingeChoiceId === opt.id) {
              cls += " is-selected";
            }
            return (
              '<button type="button" class="' + cls + ' js-hinge-opt" data-opt-id="' + esc(opt.id) + '" role="radio" aria-checked="' + (cycleState.hingeChoiceId === opt.id ? "true" : "false") + '"' + (cycleState.cycleResult ? " disabled" : "") + '>' +
                '<span class="pte-cycle-opt-key">' + esc(opt.id) + '</span>' +
                '<span>' + esc(opt.text) + '</span>' +
              '</button>'
            );
          }).join("");

          return (
            '<div class="pte-cycle-contrast">' +
              '<div class="pte-cycle-contrast-weak">' +
                '<div style="font-family:var(--font-display);font-size:12px;font-weight:800;color:var(--coral-ink);margin-bottom:4px">&times; ' + esc(cc.weakLabel || "Common Trap") + '</div>' +
                '<div>' + esc(cc.weakSample || "") + '</div>' +
              '</div>' +
              '<div class="pte-cycle-contrast-strong">' +
                '<div style="font-family:var(--font-display);font-size:12px;font-weight:800;color:var(--emerald-ink);margin-bottom:4px">&#10003; ' + esc(cc.strongLabel || "High-Scorer Pattern") + '</div>' +
                '<div>' + esc(cc.strongSample || "") + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="pte-cycle-rule-box">' +
              '<div><strong>Golden Rule:</strong> ' + esc(cc.goldenRule || u.ruleSummary || "") + '</div>' +
              (cc.whyItWorks ? '<div class="muted" style="margin-top:5px;font-size:13px"><strong>Why it works:</strong> ' + esc(cc.whyItWorks) + '</div>' : '') +
            '</div>' +
            '<div class="pte-cycle-probe-card">' +
              '<div style="font-family:var(--font-display);font-size:13.5px;font-weight:800;color:var(--ink)">Quick Rule Check: ' + esc(hq.prompt) + '</div>' +
              '<div class="pte-cycle-opt-list" role="radiogroup" aria-label="Rule hinge check">' + hingeOptsHtml + '</div>' +
            '</div>' +
            '<div class="pte-cycle-pause-box">' +
              '<div style="font-family:var(--font-display);font-size:12.5px;font-weight:800;color:var(--gold-ink)">Put the rule in your own words (1 short line optional)</div>' +
              '<div style="font-size:13px;color:var(--ink-soft)">' + esc(u.closePrompt || "Restate the core rule in one short phrase before continuing.") + '</div>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
                '<input type="text" class="input-area input-compact js-cycle-own-words" style="flex:1 1 220px" placeholder="Type 1 short line in your own words..." value="' + esc(cycleState.ownWordsText) + '" />' +
                '<button type="button" class="btn btn-secondary btn-sm js-cycle-reveal-recap">' + (cycleState.recapRevealed ? "Recap shown" : "Reveal Golden Recap") + '</button>' +
              '</div>' +
              (cycleState.recapRevealed && u.closeRecap
                ? '<div class="pte-cycle-recap-box"><strong>Golden Recap:</strong> ' + esc(u.closeRecap) + '</div>'
                : '') +
            '</div>' +
            '<div class="pte-cycle-foot">' +
              '<button type="button" class="btn btn-secondary btn-sm js-cycle-back-1">' + svgIcon("arrowLeft") + ' Step 1</button>' +
              '<button type="button" class="btn btn-primary js-cycle-to-step3">Continue to Step 3: Worked Example ' + svgIcon("arrowRight") + '</button>' +
            '</div>'
          );
        }

        // Step 3: Worked Example -> Your Final Step (+30 XP)
        var we = u.workedExample || { title: "Worked Example", scenario: "", steps: [], outcome: "" };
        var weSteps = Array.isArray(we.steps) ? we.steps : [];
        var visibleCount = clamp(Number(u.workedStepsCount) || 3, 1, Math.max(1, weSteps.length));
        var shownStepsHtml = weSteps.slice(0, visibleCount).map(function (stepText) {
          return '<div class="pte-cycle-step-row">' + esc(stepText) + '</div>';
        }).join("");
        var hiddenSteps = weSteps.slice(visibleCount);
        var fadedToggleHtml = hiddenSteps.length
          ? '<details class="compare-panel" style="margin-top:4px"><summary class="compare-summary" style="padding:8px 12px;font-size:12.5px">Fast-track fading: expand ' + hiddenSteps.length + ' extra worked step' + (hiddenSteps.length > 1 ? "s" : "") + '</summary><div class="compare-body stack-xs">' +
              hiddenSteps.map(function (stepText) {
                return '<div class="pte-cycle-step-row">' + esc(stepText) + '</div>';
              }).join("") +
            '</div></details>'
          : "";

        var fe = u.fadedExample || { title: "Your Final Step", prompt: "", workedStepsPreview: [], missingStepPrompt: "", options: [] };
        var previewStepsHtml = (fe.workedStepsPreview || []).map(function (pStep) {
          return '<div class="pte-cycle-step-row" style="background:var(--fill)">' + esc(pStep) + '</div>';
        }).join("");

        var cr = cycleState.cycleResult;
        var fadedOptsHtml = (fe.options || []).map(function (opt) {
          var cls = "pte-cycle-opt";
          if (cr && cr.fadedRightOptionId) {
            if (opt.id === cr.fadedRightOptionId) cls += " is-correct";
            else if (opt.id === cycleState.fadedChoiceId && cr.fadedCorrect === false) cls += " is-wrong";
          } else if (cycleState.fadedChoiceId === opt.id) {
            cls += " is-selected";
          }
          return (
            '<button type="button" class="' + cls + ' js-faded-opt" data-opt-id="' + esc(opt.id) + '" role="radio" aria-checked="' + (cycleState.fadedChoiceId === opt.id ? "true" : "false") + '"' + (cr ? " disabled" : "") + '>' +
              '<span class="pte-cycle-opt-key">' + esc(opt.id) + '</span>' +
              '<span>' + esc(opt.text) + '</span>' +
            '</button>'
          );
        }).join("");

        var certChipsHtml = CERTAINTY_OPTIONS.map(function (c) {
          var on = cycleState.step3Confidence === c.value;
          return (
            '<button type="button" class="pte-cert-chip js-cycle-cert' + (on ? " is-active" : "") + '" data-cert-val="' + c.value + '" aria-pressed="' + (on ? "true" : "false") + '">' +
              esc(c.label) +
            '</button>'
          );
        }).join("");

        var resultFeedbackHtml = "";
        if (cr) {
          var xpAwarded = (typeof cr.xpEarned === "number" ? cr.xpEarned : (typeof cr.xpAwarded === "number" ? cr.xpAwarded : 30));
          resultFeedbackHtml =
            '<div class="celebrate-banner">' +
              '<div>' +
                '<div style="font-family:var(--font-display);font-size:17px;font-weight:800;color:var(--emerald-ink)">Core Trick Complete!' + (xpAwarded > 0 ? ' +' + xpAwarded + ' XP' : '') + '</div>' +
                '<div class="muted" style="font-size:13px">You are ready to apply this rule inside live studio practice.</div>' +
              '</div>' +
              (xpAwarded > 0
                ? '<span class="chip chip-ok">+' + xpAwarded + ' XP Earned</span>'
                : '<span class="chip chip-neutral">Completed</span>') +
            '</div>' +
            '<div class="coach-callout ' + (cr.fadedCorrect ? "callout-ok" : "callout-err") + '">' +
              '<strong>' + (cr.fadedCorrect ? "Final Step Spot On!" : "Final Step Answer: " + esc(cr.fadedRightOptionId || "")) + '</strong><br/>' +
              esc(cr.fadedExplanation || "") +
            '</div>' +
            (cr.hingeCorrect !== null && cr.hingeCorrect !== undefined
              ? '<div class="coach-callout ' + (cr.hingeCorrect ? "callout-ok" : "") + '" style="font-size:13px">' +
                  '<strong>Rule Check (' + (cr.hingeCorrect ? "Correct &#10003;" : "Answer: " + esc(cr.hingeRightOptionId || "")) + '):</strong> ' +
                  esc(cr.hingeExplanation || "") +
                '</div>'
              : '');
        }

        return (
          '<div class="pte-cycle-worked-card">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">' +
              '<strong style="font-family:var(--font-display);font-size:14px">' + esc(we.title) + '</strong>' +
              '<span class="chip chip-neutral">' + visibleCount + ' of ' + Math.max(1, weSteps.length) + ' steps shown</span>' +
            '</div>' +
            (we.scenario ? '<div style="font-size:13.5px;font-style:italic;color:var(--ink-soft)">' + esc(we.scenario) + '</div>' : '') +
            shownStepsHtml +
            fadedToggleHtml +
            (we.outcome ? '<div style="font-size:13px;color:var(--emerald-ink);font-weight:700">&#10003; Outcome: ' + esc(we.outcome) + '</div>' : '') +
          '</div>' +
          '<div class="pte-cycle-faded-card">' +
            '<div style="font-family:var(--font-display);font-size:14px;font-weight:800;color:var(--blue-hover)">' + esc(fe.title) + '</div>' +
            (fe.prompt ? '<div style="font-size:13.5px;color:var(--ink)">' + esc(fe.prompt) + '</div>' : '') +
            previewStepsHtml +
            '<div style="font-family:var(--font-display);font-size:13.5px;font-weight:800;color:var(--ink);margin-top:2px">' + esc(fe.missingStepPrompt) + '</div>' +
            '<div class="pte-cycle-opt-list" role="radiogroup" aria-label="Complete the final step">' + fadedOptsHtml + '</div>' +
          '</div>' +
          (!cr
            ? '<div class="pte-cert-bar" role="group" aria-label="Answer certainty">' +
                '<span class="pte-cert-label">Certainty (optional):</span>' +
                certChipsHtml +
              '</div>'
            : '') +
          resultFeedbackHtml +
          '<div class="pte-cycle-foot">' +
            '<button type="button" class="btn btn-secondary btn-sm js-cycle-back-2">' + svgIcon("arrowLeft") + ' Step 2</button>' +
            (cr
              ? '<button type="button" class="btn btn-emerald js-cycle-finish">Back to Studio Practice ' + svgIcon("arrowRight") + '</button>'
              : '<button type="button" class="btn btn-primary js-cycle-complete"' + (cycleState.cycleSubmitting ? " disabled" : "") + '>' +
                  (cycleState.cycleSubmitting ? '<span class="spinner" aria-hidden="true"></span> Completing...' : 'Complete Core Trick (+30 XP)') +
                '</button>') +
          '</div>'
        );
      }

      function renderModal() {
        var u = cycleState.unit;
        var stepDefs = [
          { num: 1, label: "Trap Spotter" },
          { num: 2, label: "Mechanism & Rule" },
          { num: 3, label: "Worked Example" },
        ];
        var stepsHtml = stepDefs.map(function (sd) {
          var isDone = cycleState.cycleResult ? true : (sd.num < cycleState.activeStep || (sd.num === 1 && Boolean(cycleState.probeResult)));
          var isActive = sd.num === cycleState.activeStep;
          var isLocked = sd.num > cycleState.maxUnlockedStep;
          var cls = "pte-cycle-step-pill" + (isActive ? " is-active" : "") + (isDone && !isActive ? " is-done" : "") + (isLocked ? " is-locked" : "");
          return (
            '<button type="button" role="tab" aria-selected="' + (isActive ? "true" : "false") + '" class="' + cls + ' js-cycle-step-tab" data-step="' + sd.num + '"' + (isLocked ? " disabled" : "") + '>' +
              '<span class="pte-cycle-step-num">' + (isDone && !isActive ? "&#10003;" : sd.num) + '</span>' +
              '<span>' + esc(sd.label) + '</span>' +
            '</button>'
          );
        }).join("");

        var pct = cycleState.cycleResult ? 100 : Math.round((cycleState.activeStep / 3) * 100);
        var activeSkill = getRootSkillForSession(ctx, canonicalSid);

        portal.innerHTML =
          '<div class="pte-cycle-backdrop" id="pteCycleBackdrop" role="dialog" aria-modal="true" aria-labelledby="pteCycleTitle" tabindex="-1">' +
            '<div class="pte-cycle-modal">' +
              '<div class="pte-cycle-head">' +
                '<div>' +
                  '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
                    '<span class="chip chip-violet">Core Trick &amp; Example &middot; 2m</span>' +
                    renderStandingPillHtml(activeSkill) +
                  '</div>' +
                  '<h2 class="modal-title" id="pteCycleTitle" style="margin-top:8px">' + esc(u.title || meta.title) + '</h2>' +
                '</div>' +
                '<button type="button" class="wp-close js-cycle-close" aria-label="Close Core Trick" style="color:var(--ink);border-color:var(--line);background:var(--fill)">&times;</button>' +
              '</div>' +
              '<div class="pte-cycle-steps" role="tablist" aria-label="Core Trick steps">' + stepsHtml + '</div>' +
              '<div class="pte-cycle-progress-track" aria-hidden="true"><div class="pte-cycle-progress-fill" style="width:' + pct + '%"></div></div>' +
              renderCycleStepBody() +
            '</div>' +
          '</div>';

        wireShellHandlers();
        focusPortalDialog(portal);

        Array.prototype.forEach.call(portal.querySelectorAll(".js-cycle-step-tab"), function (b) {
          b.addEventListener("click", function () {
            var targetStep = Number(b.getAttribute("data-step")) || 1;
            if (targetStep <= cycleState.maxUnlockedStep) {
              cycleState.activeStep = targetStep;
              if (targetStep === 2 && !cycleState.step2ShownAt) cycleState.step2ShownAt = Date.now();
              if (targetStep === 3 && !cycleState.step3ShownAt) cycleState.step3ShownAt = Date.now();
              renderModal();
            }
          });
        });

        // Step 1 handlers
        Array.prototype.forEach.call(portal.querySelectorAll(".js-probe-opt"), function (b) {
          b.addEventListener("click", function () {
            if (cycleState.probeResult) return;
            var pid = b.getAttribute("data-probe-id");
            var oid = b.getAttribute("data-opt-id");
            cycleState.probeAnswers[pid] = oid;
            renderModal();
          });
        });

        var checkProbesBtn = portal.querySelector(".js-cycle-check-probes");
        if (checkProbesBtn) {
          checkProbesBtn.addEventListener("click", async function () {
            for (var i = 0; i < probes.length; i++) {
              if (!cycleState.probeAnswers[probes[i].id]) {
                callToast(ctx, "Pick an option for each quick check first.", "info");
                return;
              }
            }
            cycleState.probeSubmitting = true;
            renderModal();
            try {
              var res = await apiCall(ctx, "/api/learn/diagnose-probe", {
                learnerId: getLearnerId(ctx),
                sessionId: canonicalSid,
                answers: cycleState.probeAnswers,
                latencyMs: Math.max(0, Date.now() - cycleState.step1ShownAt),
                attemptId: cycleState.probeAttemptId,
                occasion: cycleState.probeOccasion,
              });
              if (myToken !== _activeCycleToken) return;
              cycleState.probeResult = res;
              cycleState.maxUnlockedStep = Math.max(cycleState.maxUnlockedStep, 2);
              if (res && res.rootIntelligence && ctx && ctx.state) {
                if (!ctx.state.dashboard) ctx.state.dashboard = {};
                ctx.state.dashboard.rootIntelligence = res.rootIntelligence;
              }
            } catch (err) {
              callToast(ctx, (err && err.message) || "Could not check instincts right now.", "error");
            } finally {
              cycleState.probeSubmitting = false;
              if (myToken === _activeCycleToken) renderModal();
            }
          });
        }

        var toStep2Btn = portal.querySelector(".js-cycle-to-step2");
        if (toStep2Btn) {
          toStep2Btn.addEventListener("click", function () {
            cycleState.maxUnlockedStep = Math.max(cycleState.maxUnlockedStep, 2);
            cycleState.activeStep = 2;
            if (!cycleState.step2ShownAt) cycleState.step2ShownAt = Date.now();
            renderModal();
          });
        }

        // Step 2 handlers
        var back1Btn = portal.querySelector(".js-cycle-back-1");
        if (back1Btn) {
          back1Btn.addEventListener("click", function () {
            cycleState.activeStep = 1;
            renderModal();
          });
        }

        Array.prototype.forEach.call(portal.querySelectorAll(".js-hinge-opt"), function (b) {
          b.addEventListener("click", function () {
            if (cycleState.cycleResult) return;
            cycleState.hingeChoiceId = b.getAttribute("data-opt-id");
            renderModal();
          });
        });

        var ownWordsIn = portal.querySelector(".js-cycle-own-words");
        if (ownWordsIn) {
          ownWordsIn.addEventListener("input", function () {
            cycleState.ownWordsText = ownWordsIn.value;
          });
        }

        var revealRecapBtn = portal.querySelector(".js-cycle-reveal-recap");
        if (revealRecapBtn) {
          revealRecapBtn.addEventListener("click", function () {
            cycleState.recapRevealed = true;
            renderModal();
          });
        }

        var toStep3Btn = portal.querySelector(".js-cycle-to-step3");
        if (toStep3Btn) {
          toStep3Btn.addEventListener("click", function () {
            if (u.arm !== "standard_tips" && u.hinge && Array.isArray(u.hinge.options) && u.hinge.options.length && !cycleState.hingeChoiceId) {
              callToast(ctx, "Pick one option on the quick rule check first.", "info");
              return;
            }
            cycleState.maxUnlockedStep = Math.max(cycleState.maxUnlockedStep, 3);
            cycleState.activeStep = 3;
            if (!cycleState.step3ShownAt) cycleState.step3ShownAt = Date.now();
            renderModal();
          });
        }

        // Step 3 handlers
        var back2Btn = portal.querySelector(".js-cycle-back-2");
        if (back2Btn) {
          back2Btn.addEventListener("click", function () {
            cycleState.activeStep = 2;
            renderModal();
          });
        }

        Array.prototype.forEach.call(portal.querySelectorAll(".js-faded-opt"), function (b) {
          b.addEventListener("click", function () {
            if (cycleState.cycleResult) return;
            cycleState.fadedChoiceId = b.getAttribute("data-opt-id");
            renderModal();
          });
        });

        Array.prototype.forEach.call(portal.querySelectorAll(".js-cycle-cert"), function (b) {
          b.addEventListener("click", function () {
            var v = Number(b.getAttribute("data-cert-val"));
            cycleState.step3Confidence = cycleState.step3Confidence === v ? undefined : v;
            renderModal();
          });
        });

        var completeBtn = portal.querySelector(".js-cycle-complete");
        if (completeBtn) {
          completeBtn.addEventListener("click", async function () {
            if (!cycleState.fadedChoiceId) {
              callToast(ctx, "Pick your answer for the final step first.", "info");
              return;
            }
            cycleState.cycleSubmitting = true;
            renderModal();
            var priorAttempts = (ui.cycleFadedAttempts && Array.isArray(ui.cycleFadedAttempts[nodeId]))
              ? ui.cycleFadedAttempts[nodeId].slice()
              : [];
            try {
              var res = await apiCall(ctx, "/api/learn/complete-cycle", {
                learnerId: getLearnerId(ctx),
                sessionId: canonicalSid,
                hingeChoiceId: cycleState.hingeChoiceId || undefined,
                fadedChoiceId: cycleState.fadedChoiceId,
                priorFadedAttempts: priorAttempts,
                latencyMs: Math.max(0, Date.now() - (cycleState.step3ShownAt || Date.now())),
                confidence: typeof cycleState.step3Confidence === "number" ? cycleState.step3Confidence : undefined,
                attemptId: cycleState.step3AttemptId,
              });
              if (myToken !== _activeCycleToken) return;
              cycleState.cycleResult = res;
              completedInModal = true;
              if (!ui.cycleFadedAttempts) ui.cycleFadedAttempts = {};
              if (!Array.isArray(ui.cycleFadedAttempts[nodeId])) ui.cycleFadedAttempts[nodeId] = [];
              ui.cycleFadedAttempts[nodeId].push(Boolean(res && res.fadedCorrect));
              if (ui.cycleFadedAttempts[nodeId].length > 10) {
                ui.cycleFadedAttempts[nodeId] = ui.cycleFadedAttempts[nodeId].slice(-10);
              }
              var dash = (ctx && ctx.state && (ctx.state.dashboard || (ctx.state.dashboard = {}))) || null;
              if (dash) {
                if (res && res.rootIntelligence) dash.rootIntelligence = res.rootIntelligence;
                if (res && typeof res.xpTotal === "number") {
                  dash.xpTotal = res.xpTotal;
                  if (dash.continuousReadiness) dash.continuousReadiness.xpTotal = res.xpTotal;
                } else if (!ctx || typeof ctx.onPracticeScored !== "function") {
                  var fallbackAdd = res ? (typeof res.xpEarned === "number" ? res.xpEarned : (typeof res.xpAwarded === "number" ? res.xpAwarded : 30)) : 30;
                  dash.xpTotal = (Number(dash.xpTotal) || 0) + fallbackAdd;
                  if (dash.continuousReadiness) dash.continuousReadiness.xpTotal = dash.xpTotal;
                }
              }
              var xpEarned = res ? (typeof res.xpEarned === "number" ? res.xpEarned : (typeof res.xpAwarded === "number" ? res.xpAwarded : 30)) : 30;
              emitPracticeScored(ctx, res, canonicalSid, meta.questionType, xpEarned);
              if (ctx && typeof ctx.syncShellChrome === "function") {
                try { ctx.syncShellChrome(); } catch (_) {}
              }
              callToast(ctx, xpEarned > 0 ? ("Core Trick completed! +" + xpEarned + " XP") : "Core Trick completed!", "ok");
            } catch (err) {
              callToast(ctx, (err && err.message) || "Could not save Core Trick progress.", "error");
            } finally {
              cycleState.cycleSubmitting = false;
              if (myToken === _activeCycleToken) renderModal();
            }
          });
        }

        var finishBtn = portal.querySelector(".js-cycle-finish");
        if (finishBtn) {
          finishBtn.addEventListener("click", closePortal);
        }
      }

      renderModal();
    }

    async function loadConceptUnit() {
      renderCycleLoading();
      try {
        var data = await apiCall(
          ctx,
          "/api/learn/concept-unit?learnerId=" + encodeURIComponent(getLearnerId(ctx)) +
          "&sessionId=" + encodeURIComponent(canonicalSid)
        );
        if (myToken !== _activeCycleToken) return;
        var unit = (data && data.unit) ? data.unit : data;
        if (!unit || !unit.title) throw new Error("Concept unit unavailable.");
        startInteractiveCycle(unit);
      } catch (err) {
        if (myToken !== _activeCycleToken) return;
        renderCycleFallback(err && err.message);
      }
    }

    loadConceptUnit();
  }

  function openReadAloudGuideModal(ctx, lesson) {
    var portal = getPortal();
    if (!portal) return;
    savePortalReturnFocus();
    var demoClip = (lesson && lesson.id) || "ra-renewable";
    var accent = ensureLearnUiState(ctx).accent || "en-AU";

    portal.innerHTML =
      '<div class="modal-backdrop" id="raGuideModal" role="dialog" aria-modal="true" aria-labelledby="raGuideTitle" tabindex="-1">' +
        '<div class="modal-card" style="max-width:560px">' +
          '<div class="modal-head">' +
            '<div>' +
              '<div class="chip chip-blue">Read Aloud Guide</div>' +
              '<h2 class="modal-title" id="raGuideTitle" style="margin-top:8px">How passage reading guides work</h2>' +
              '<p class="muted" style="margin:0;font-size:13.5px">Subtle markers show stress, linking, breath breaks, and endings. Switch views anytime with <strong>View: Both / Guided / Clean</strong>.</p>' +
            '</div>' +
            '<button type="button" class="wp-close js-ra-guide-close" aria-label="Close guide" style="color:var(--ink);border-color:var(--line);background:var(--fill)">&times;</button>' +
          '</div>' +
          '<div class="guide-demo-box" id="raGuideDemoPassage">' +
            'Re<span class="ra-syllable-dot">&middot;</span>new<span class="ra-syllable-dot">&middot;</span>able microgrids help <span class="ra-link-arc">&#8255;</span> remote ' +
            '<span class="ra-pause-bar">|</span> towns cut diesel cost<span class="ra-end-hl">s</span> across regional district<span class="ra-end-hl">s</span>.' +
          '</div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:12px 0 14px">' +
            '<button type="button" class="btn btn-soft btn-sm js-ra-guide-preview">' + svgIcon("play") + ' <span>Play 20s preview</span></button>' +
            '<span class="muted" style="font-size:12.5px">Tap any word on the main card anytime to hear it aloud.</span>' +
          '</div>' +
          '<div class="ra-key-grid">' +
            '<div class="ra-key-item">' +
              '<div class="ra-key-sample"><span class="ra-pause-bar" style="margin-left:0">|</span> Breath pause</div>' +
              '<div class="muted">Take a light natural beat at phrase breaks without rushing.</div>' +
            '</div>' +
            '<div class="ra-key-item">' +
              '<div class="ra-key-sample">district<span class="ra-end-hl">s</span></div>' +
              '<div class="muted">Finish underlined plural and past endings (-s, -ts, -ed) crisply.</div>' +
            '</div>' +
            '<div class="ra-key-item">' +
              '<div class="ra-key-sample">re<span class="ra-syllable-dot">&middot;</span>new<span class="ra-syllable-dot">&middot;</span>able</div>' +
              '<div class="muted">Give each syllable steady timing without swallowing middle sounds.</div>' +
            '</div>' +
            '<div class="ra-key-item">' +
              '<div class="ra-key-sample">help <span class="ra-link-arc">&#8255;</span> remote</div>' +
              '<div class="muted">Link smooth word pairs naturally instead of choppy pauses.</div>' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:18px;flex-wrap:wrap">' +
            '<label style="display:inline-flex;align-items:center;gap:8px;font-size:13px;color:var(--muted);cursor:pointer">' +
              '<input type="checkbox" id="raGuideDontShow" checked /> Don\'t show automatically next time' +
            '</label>' +
            '<button type="button" class="btn btn-primary js-ra-guide-close">Start reading ' + svgIcon("arrowRight") + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    var modal = portal.querySelector("#raGuideModal");
    var previewBtn = portal.querySelector(".js-ra-guide-preview");
    var dontShow = portal.querySelector("#raGuideDontShow");

    function dismiss() {
      if (!dontShow || dontShow.checked) {
        try { global.localStorage && global.localStorage.setItem(RA_GUIDE_STORAGE_KEY, "1"); } catch (_) {}
      }
      closePortal();
    }

    Array.prototype.forEach.call(portal.querySelectorAll(".js-ra-guide-close"), function (b) {
      b.addEventListener("click", dismiss);
    });
    modal.addEventListener("click", function (ev) {
      if (ev.target === modal) dismiss();
    });
    previewBtn.addEventListener("click", function () {
      var eng = getAudioEngine();
      if (!eng) return;
      var st = eng.getState();
      if (st && st.clipId === demoClip && st.status === "playing") {
        eng.stop();
        previewBtn.innerHTML = svgIcon("play") + " <span>Play 20s preview</span>";
        return;
      }
      var res = resolveClip(demoClip, accent);
      previewBtn.innerHTML = svgIcon("pause") + " <span>Pause preview</span>";
      eng.playPassage({
        clipId: demoClip,
        url: res.url,
        fallbackUrl: res.fallbackUrl,
        accent: accent,
        text: (lesson && lesson.plainText) || "Renewable microgrids help remote towns cut diesel costs across regional districts.",
        allowBrowserTtsFallback: false,
        onEnd: function () {
          if (previewBtn) previewBtn.innerHTML = svgIcon("play") + " <span>Play 20s preview</span>";
        },
        onError: function () {
          if (previewBtn) previewBtn.innerHTML = svgIcon("play") + " <span>Play 20s preview</span>";
        },
      });
    });
    focusPortalDialog(portal);
  }

  function openSessionGuideDrawer(sessionId, itemData) {
    var portal = getPortal();
    if (!portal) return;
    savePortalReturnFocus();
    var meta = getSessionMeta(sessionId);
    var bodyHtml = "";

    if (sessionId === "describe-image") {
      var outlines = (itemData && itemData.structurePrompts) || {};
      bodyHtml =
        '<div class="coach-callout callout-ok"><strong>Natural 3-step speaking flow</strong><br/>1. Identify what the visual compares.<br/>2. Highlight the highest, lowest, or sharpest change with real figures.<br/>3. Give one concise takeaway — avoid memorized filler openings.</div>' +
        (outlines.overview ? '<div class="card" style="padding:14px"><strong>Current chart quick cues</strong><p style="margin:6px 0 4px"><b>Overview:</b> ' + esc(outlines.overview) + '</p><p style="margin:4px 0"><b>Key contrast:</b> ' + esc(outlines.peakContrast || "") + '</p><p style="margin:4px 0 0"><b>Takeaway:</b> ' + esc(outlines.conclusion || "") + '</p></div>' : "");
    } else if (sessionId === "summarize-spoken-text") {
      var sst = itemData || {};
      bodyHtml =
        '<div class="coach-callout"><strong>Why 50–70 words works best</strong><br/>Between 50 and 70 words earns full form credit while giving enough room for the main topic, two supporting points, and the conclusion.</div>' +
        (sst.step1Notes ? '<div class="card" style="padding:14px"><strong>Worked example: Notes &rarr; Draft &rarr; Final</strong>' +
          '<p style="margin:8px 0 4px"><b>1. Raw notes:</b> ' + esc(sst.step1Notes) + '</p>' +
          '<p style="margin:6px 0"><b>2. First draft:</b> ' + esc(sst.step2Draft || "") + '</p>' +
          '<p style="margin:6px 0 0"><b>3. Polished 50–70w summary:</b> ' + esc(sst.step3SafeSummary || "") + '</p></div>' : "");
    } else if (sessionId === "respond-to-situation") {
      var rts = itemData || {};
      bodyHtml =
        '<div class="coach-callout"><strong>Match your tone to the listener</strong><br/>Notice who you are addressing before speaking. Speak respectfully to faculty or managers, and warmly but clearly to peers.</div>' +
        (rts.naturalOpener ? '<div class="card" style="padding:14px"><strong>Natural opener example</strong><p style="margin:8px 0">' + esc(rts.naturalOpener) + '</p><p class="muted" style="margin:0;font-size:13px">' + esc(rts.coachingRule || "") + '</p></div>' : "");
    } else if (sessionId === "reorder-paragraphs") {
      var rop = itemData || {};
      var pairsHtml = "";
      if (rop.orderedBoxes && rop.orderedBoxes.length > 1) {
        pairsHtml = '<div class="stack-sm">';
        for (var i = 0; i < rop.orderedBoxes.length - 1; i++) {
          pairsHtml += '<div class="card" style="padding:12px"><strong>Step ' + (i + 1) + ' &rarr; ' + (i + 2) + ' (' + esc(rop.orderedBoxes[i].role || "Link") + ')</strong><p class="muted" style="margin:4px 0 0;font-size:13px">' + esc(rop.orderedBoxes[i].linkToNext || "Check subject continuity and timeline words.") + '</p></div>';
        }
        pairsHtml += '</div>';
      }
      bodyHtml =
        '<div class="coach-callout"><strong>Look for adjacent links</strong><br/>Look first for a self-contained topic sentence (no opening "this", "these", or "however"), then connect pronouns, cause-effect cues, and timelines.</div>' +
        pairsHtml;
    } else if (sessionId === "retell-lecture" || sessionId === "summarize-group-discussion") {
      bodyHtml =
        '<div class="coach-callout"><strong>Active note-taking beats scripts</strong><br/>Jot down short noun-verb keywords in the 3 columns while listening. When speaking, connect the main point first, then 2 specific findings or speaker viewpoints.</div>' +
        (itemData && itemData.audioScript ? '<details class="compare-panel"><summary class="compare-summary">Read lecture audio script</summary><div class="compare-body">' + esc(itemData.audioScript) + '</div></details>' : "");
    } else if (sessionId === "write-essay" || sessionId === "summarize-written-text") {
      bodyHtml =
        '<div class="coach-callout"><strong>Clear structure without memorized filler</strong><br/>State a direct position in sentence one, develop two concrete reasons with examples, and finish cleanly inside the target word window.</div>';
    } else {
      bodyHtml =
        '<div class="coach-callout"><strong>Focused session tips</strong><br/>' + esc(meta.shortDescription) + '</div>';
    }

    portal.innerHTML =
      '<div class="guide-drawer-backdrop" id="learnGuideDrawerBackdrop" role="dialog" aria-modal="true" aria-labelledby="learnGuideTitle" tabindex="-1">' +
        '<aside class="guide-drawer">' +
          '<div class="guide-drawer-head">' +
            '<div>' +
              '<span class="chip chip-blue">Session Guide</span>' +
              '<h2 class="guide-drawer-title" id="learnGuideTitle">' + esc(meta.title) + '</h2>' +
            '</div>' +
            '<button type="button" class="wp-close js-guide-close" aria-label="Close guide" style="color:var(--ink);border-color:var(--line);background:var(--fill)">&times;</button>' +
          '</div>' +
          '<div class="guide-drawer-body">' + bodyHtml + '</div>' +
          '<div class="guide-drawer-foot">' +
            '<button type="button" class="btn btn-primary btn-full js-guide-close">Back to practice</button>' +
          '</div>' +
        '</aside>' +
      '</div>';

    var backdrop = portal.querySelector("#learnGuideDrawerBackdrop");
    Array.prototype.forEach.call(portal.querySelectorAll(".js-guide-close"), function (el) {
      el.addEventListener("click", closePortal);
    });
    backdrop.addEventListener("click", function (ev) {
      if (ev.target === backdrop) closePortal();
    });
    focusPortalDialog(portal);
  }

  /* --------------------------------------------------------------------------
   * Shared Workspace Chrome: Topbar + Adaptive firstMove Ribbon + Guest Divergence
   * -------------------------------------------------------------------------- */
  function isGuestAdHomeFlow(ctx) {
    if (!isGuestUser(ctx)) return false;
    var state = (ctx && ctx.state) || {};
    var sessFlow = "";
    try {
      sessFlow = (global.sessionStorage && global.sessionStorage.getItem(ENTRY_FLOW_SESSION_KEY)) || "";
    } catch (_) {}
    return Boolean(
      state.guestExploreOrigin === "home" ||
      state.entryMode === "ad" ||
      (ctx && ctx.fromHome) ||
      sessFlow.indexOf("ad") !== -1 ||
      sessFlow === "home"
    );
  }

  function renderFirstMoveBannerHtml(ctx, ui, sessionId) {
    if (ui.dismissedFirstMove && ui.dismissedFirstMove[sessionId]) return "";
    var skill = getRootSkillForSession(ctx, sessionId);
    var move = (skill && skill.firstMove && skill.firstMove.move) || "instruction_first";
    var traps = (skill && Array.isArray(skill.openMisconceptions)) ? skill.openMisconceptions : [];
    var isPracticeFirst = move === "practice_first" && traps.length === 0;

    var messageText = "";
    if (isPracticeFirst) {
      messageText = "Fast-track mode: You've mastered the basics here—jump straight into timed practice or open Core Trick anytime.";
    } else if (move === "struggle_first") {
      messageText = "Recommended first move: Try one rep on your own, then open the 2-min Core Trick + worked example to refine your rule.";
    } else {
      messageText = "Recommended first move: 2-min Core Trick + worked example before diving into scored reps.";
    }

    var trapHtml = traps.length
      ? '<span class="pte-trap-pill">Trap spotted: ' + esc(formatMisconceptionLabel(traps[0])) + '</span>'
      : "";

    return (
      '<div class="pte-firstmove-banner' + (isPracticeFirst ? " is-practice-first" : "") + '" role="region" aria-label="Recommended learning first move">' +
        '<div class="pte-firstmove-copy">' +
          renderStandingPillHtml(skill) +
          '<span>' + esc(messageText) + '</span>' +
          trapHtml +
        '</div>' +
        '<div class="pte-firstmove-actions">' +
          '<button type="button" class="btn btn-soft btn-sm js-open-core-trick" data-action="open-core-trick" data-session="' + esc(sessionId) + '">' +
            (isPracticeFirst ? "Core Trick" : "Start 2-min Core Trick") +
          '</button>' +
          '<button type="button" class="pte-firstmove-dismiss js-dismiss-firstmove" aria-label="Dismiss recommendation">&times;</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderPhaseBarHtml(phase, hasResult, taughtBefore) {
    var teachCls = "learn-phase-step js-phase-teach" + (phase === "teach" ? " is-active" : (taughtBefore || hasResult ? " is-done" : ""));
    var practiceCls = "learn-phase-step js-phase-practice" + (phase === "practice" ? " is-active" : (hasResult ? " is-done" : ""));
    var fbCls = "learn-phase-step js-phase-feedback" + (hasResult ? " is-ready" : "");
    return (
      '<nav class="learn-phase-bar" data-effective-phase="' + esc(phase) + '" aria-label="3-step learning flow">' +
        '<button type="button" class="' + teachCls + '" aria-current="' + (phase === "teach" ? "step" : "false") + '">' +
          '<span class="learn-phase-num">1</span>' +
          '<span>1. Learn the Method</span>' +
        '</button>' +
        '<button type="button" class="' + practiceCls + '" aria-current="' + (phase === "practice" ? "step" : "false") + '">' +
          '<span class="learn-phase-num">2</span>' +
          '<span>2. Practice Question</span>' +
        '</button>' +
        '<button type="button" class="' + fbCls + '" aria-current="false">' +
          '<span class="learn-phase-num">3</span>' +
          '<span>3. Feedback &amp; Fixes</span>' +
        '</button>' +
      '</nav>'
    );
  }

  function renderTeachStageHtml(ctx, ui, sessionId) {
    var canonical = normalizeSessionId(sessionId) || String(sessionId || "read-aloud");
    var brief = getTeachBrief(canonical);
    if (!brief) return "";
    var meta = getSessionMeta(canonical);
    var stepsHtml = (brief.steps || []).map(function (st, idx) {
      return (
        '<div class="teach-step-card">' +
          '<span class="teach-step-num" aria-hidden="true">' + (idx + 1) + '</span>' +
          '<div class="teach-step-title">' + esc(st.title || ("Step " + (idx + 1))) + '</div>' +
          '<p class="teach-step-tip">' + esc(st.tip || "") + '</p>' +
        '</div>'
      );
    }).join("");
    var we = brief.workedExample || {};
    return (
      '<section class="learn-teach-stage" aria-label="Step 1: Learn the Method">' +
        '<div class="teach-stage-head">' +
          '<div>' +
            '<span class="chip chip-violet">Step 1 of 3 &middot; Learn Before You Practice</span>' +
            '<h2 style="margin:8px 0 4px;font-family:var(--font-display);font-size:21px;font-weight:800;color:var(--ink)">How to score high on ' + esc(meta.title) + '</h2>' +
            '<p class="muted" style="margin:0;font-size:13.5px;line-height:1.5">' + esc(brief.whatItTests || meta.shortDescription) + '</p>' +
          '</div>' +
          '<button type="button" class="btn btn-secondary btn-sm js-start-practice">Skip to Practice &rarr;</button>' +
        '</div>' +
        '<div class="teach-audio-wrap">' +
          '<div class="teach-audio-kicker"><span>&#127911;</span> <strong>35s Spoken Coach Walkthrough</strong> <span class="muted">(' + esc(ACCENT_FULL_LABELS[ui.accent] || ui.accent || "en-AU") + ')</span></div>' +
          '<div id="teachCoachAudioHost"></div>' +
        '</div>' +
        '<div class="teach-step-grid">' + stepsHtml + '</div>' +
        '<div class="teach-worked-box">' +
          '<div class="teach-worked-prompt"><strong>Worked Example:</strong> ' + esc(we.prompt || "") + '</div>' +
          '<div class="teach-worked-cols">' +
            '<div class="teach-worked-good"><strong>&#10003; How to score high</strong><p style="margin:4px 0 0">' + esc(we.strongMove || "") + '</p></div>' +
            '<div class="teach-worked-trap"><strong>&#10007; Common mistake to avoid</strong><p style="margin:4px 0 0">' + esc(we.commonTrap || "") + '</p></div>' +
          '</div>' +
        '</div>' +
        '<div class="teach-stage-foot">' +
          '<button type="button" class="btn btn-soft js-open-core-trick" data-action="open-core-trick" data-session="' + esc(canonical) + '">Interactive 2-Min Quiz</button>' +
          '<button type="button" class="btn btn-primary js-start-practice">Got It &mdash; Start Practice Question &rarr;</button>' +
        '</div>' +
      '</section>'
    );
  }

  function renderSessionTopbar(container, ctx, sessionId, itemMeta) {
    var ui = ensureLearnUiState(ctx);
    var canonical = normalizeSessionId(sessionId) || String(sessionId || "read-aloud");
    var meta = getSessionMeta(canonical);
    var prog = getSessionProgress(ui, canonical);
    var backFromAdHome = isGuestAdHomeFlow(ctx);
    var backLabel = backFromAdHome ? "Home" : "Back to Learn";

    var totalSteps = (itemMeta && itemMeta.totalSteps) || 5;
    var stepIdx = (itemMeta && typeof itemMeta.stepIndex === "number") ? itemMeta.stepIndex : prog.stepIndex;
    var stepCountPills = "";
    var maxDots = Math.min(5, totalSteps);
    for (var s = 0; s < maxDots; s++) {
      var cls = "session-step-pill";
      if (prog.completed[s]) cls += " done";
      if (s === (stepIdx % maxDots)) cls += " current";
      stepCountPills += '<span class="' + cls + '" title="Step ' + (s + 1) + '">' + (prog.completed[s] && s !== (stepIdx % maxDots) ? "&#10003;" : (s + 1)) + '</span>';
    }

    var controlsHtml =
      '<button type="button" class="ctrl-btn pte-core-trick-btn js-open-core-trick" data-action="open-core-trick" data-session="' + esc(canonical) + '">' +
        '<span aria-hidden="true">&#10022;</span> <span>Core Trick &amp; Example (2m)</span>' +
      '</button>';
    if (meta.hasAudio) {
      var spLabel = ui.speed === 0.85 ? "0.85x" : ui.speed === 1.15 ? "1.15x" : "1x";
      controlsHtml += '<button type="button" class="ctrl-btn ctrl-speed js-ctrl-speed" title="Playback speed">' + spLabel + '</button>';
    }
    if (meta.hasAccent) {
      var accOpts = VALID_ACCENTS.map(function (a) {
        return '<option value="' + a + '"' + (ui.accent === a ? " selected" : "") + '>' + ACCENT_LABELS[a] + '</option>';
      }).join("");
      controlsHtml += '<select class="ctrl-accent js-ctrl-accent" aria-label="Speaker accent">' + accOpts + '</select>';
    }
    if (meta.hasLoop) {
      controlsHtml +=
        '<button type="button" class="ctrl-btn ctrl-loop js-ctrl-loop' + (ui.loop ? " active" : "") + '" aria-pressed="' + (ui.loop ? "true" : "false") + '">' +
          svgIcon("loop") + ' <span>' + (ui.loop ? "Loop On" : "Loop") + '</span>' +
        '</button>';
    }
    if (meta.hasGuides) {
      if (canonical === "read-aloud") {
        var raMode = (ui.raViewMode === "both" || ui.raViewMode === "guided" || ui.raViewMode === "clean")
          ? ui.raViewMode
          : (ui.guidesOn === false ? "clean" : "both");
        ui.raViewMode = raMode;
        ui.guidesOn = raMode !== "clean";
        var raModeLabel = raMode === "both" ? "View: Both" : raMode === "guided" ? "View: Guided" : "View: Clean";
        controlsHtml +=
          '<button type="button" class="ctrl-btn ctrl-guides js-ctrl-guides' + (ui.guidesOn ? " active" : "") + '" data-ra-view="' + raMode + '" aria-pressed="' + (ui.guidesOn ? "true" : "false") + '" title="Cycle view: Both, Guided, or Clean">' +
            esc(raModeLabel) +
          '</button>';
      } else {
        controlsHtml +=
          '<button type="button" class="ctrl-btn ctrl-guides js-ctrl-guides' + (ui.guidesOn ? " active" : "") + '" aria-pressed="' + (ui.guidesOn ? "true" : "false") + '">' +
            (ui.guidesOn ? "Guides On" : "Guides Off") +
          '</button>';
      }
    }
    controlsHtml += '<button type="button" class="ctrl-btn ctrl-help js-ctrl-help" aria-label="Open session guide" title="Session guide">?</button>';

    var hasResult = Boolean(itemMeta && itemMeta.hasResult);
    if (hasResult && ui.adaptiveFeed && ui.adaptiveFeed.active) {
      ui.adaptiveFeed.scoredCurrent = true;
    }
    var adaptiveBarHtml = (ui.adaptiveFeed && ui.adaptiveFeed.active)
      ? renderAdaptiveFeedBarHtml(ctx, ui, Boolean(hasResult || ui.adaptiveFeed.scoredCurrent))
      : "";
    var brief = getTeachBrief(canonical);
    var phase = getEffectiveStudioPhase(ctx, ui, canonical, hasResult);
    var taughtBefore = false;
    try {
      taughtBefore = Boolean(global.localStorage && global.localStorage.getItem(STUDIO_TAUGHT_STORAGE_PREFIX + canonical) === "1");
    } catch (_) {}
    var skill = getRootSkillForSession(ctx, canonical);
    if (skill && skill.cycleCompleted) taughtBefore = true;

    var phaseBarHtml = brief && canonical !== "originality-check"
      ? renderPhaseBarHtml(phase, hasResult, taughtBefore)
      : "";
    var teachStageHtml = brief && canonical !== "originality-check" && phase === "teach"
      ? renderTeachStageHtml(ctx, ui, canonical)
      : "";

    var html =
      adaptiveBarHtml +
      '<div class="session-topbar">' +
        '<div class="session-topbar-left">' +
          '<button type="button" class="btn btn-secondary btn-sm js-session-back">' + svgIcon("arrowLeft") + ' <span>' + esc(backLabel) + '</span></button>' +
          '<div>' +
            '<h1 class="session-topbar-title">' + esc(meta.title) + '</h1>' +
            '<div class="session-topbar-meta">' + esc((itemMeta && itemMeta.subtitle) || ("Item " + ((stepIdx % totalSteps) + 1) + " of " + totalSteps)) + '</div>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
          '<div class="session-steps-pills" aria-label="Session steps">' + stepCountPills + '</div>' +
          '<span class="session-xp-pill' + (prog.earnedXp > 0 ? " earned" : "") + '">+' + (prog.earnedXp > 0 ? prog.earnedXp : meta.xp) + ' XP' + (prog.earnedXp > 0 ? " earned" : "") + '</span>' +
        '</div>' +
        '<div class="session-controls">' + controlsHtml + '</div>' +
      '</div>' +
      phaseBarHtml +
      teachStageHtml +
      renderFirstMoveBannerHtml(ctx, ui, canonical);

    return html;
  }

  function renderAdaptiveFeedBarHtml(ctx, ui, isScored) {
    var feed = ui && ui.adaptiveFeed;
    if (!feed || !feed.active) return "";
    var item = feed.currentItem || {};
    var modeLabel = feed.mode === "sprint_10m" ? "10-Min Smart Sprint" : "Unlimited Adaptive Feed";
    var progLabel = feed.mode === "sprint_10m"
      ? ("Item " + ((feed.index || 0) + 1) + " / " + Math.max(1, (feed.queue && feed.queue.length) || 1))
      : ("Task #" + (feed.taskNumber || 1));
    var reasonText = item.whyPicked || "AI selected this high-ROI task for your live skill profile.";
    var nextLabel = getAdaptiveNextButtonLabel(ctx, ui);
    return (
      '<div class="adaptive-feed-bar' + (isScored ? " is-scored" : "") + '" role="region" aria-label="Adaptive session progress">' +
        '<div class="adaptive-feed-left">' +
          '<span class="adaptive-mode-pill">' + esc(modeLabel) + '</span>' +
          '<span class="adaptive-progress-pill">' + esc(progLabel) + '</span>' +
          '<span class="adaptive-reason-text">' + esc(reasonText) + '</span>' +
        '</div>' +
        '<div class="adaptive-feed-right">' +
          '<button type="button" class="btn btn-ghost btn-sm js-adaptive-exit">Exit Feed</button>' +
          '<button type="button" class="btn ' + (isScored ? "btn-emerald is-highlighted" : "btn-secondary") + ' btn-sm adaptive-next-btn" id="btnNextAdaptiveTask">' + esc(nextLabel) + '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function wireSessionTopbar(root, container, ctx, sessionId, handlers) {
    var ui = ensureLearnUiState(ctx);
    var eng = getAudioEngine();
    var canonical = normalizeSessionId(sessionId) || String(sessionId || "read-aloud");
    var brief = getTeachBrief(canonical);
    var coachClipId = "teach-coach-" + canonical;
    var coachPlayerMounted = false;

    if (!ui.studioPhase) ui.studioPhase = {};

    function mountTeachCoachAudio() {
      if (!root || !brief || !brief.coachVoiceText) return;
      var host = root.querySelector("#teachCoachAudioHost");
      if (!host) return;
      coachPlayerMounted = true;
      var accLbl = ACCENT_LABELS[ui.accent] || "AU";
      mountAudioPlayer(host, {
        clipId: coachClipId,
        ttsOnly: true,
        ttsEnabled: true,
        accent: ui.accent,
        text: brief.coachVoiceText,
        rate: ui.speed || 1.0,
        playLabel: "Listen to 35s Coach Walkthrough (" + accLbl + ")",
        playingLabel: "Listening to coach (" + accLbl + ")",
        pauseLabel: "Pause coach",
        resumeLabel: "Resume coach",
        onUnavailable: function () {
          callToast(ctx, "Coach audio walkthrough unavailable offline — review the 3 steps below.", "info");
        },
      });
    }

    function stopCoachAudioIfActive() {
      if (!coachPlayerMounted) return;
      coachPlayerMounted = false;
      if (eng && typeof eng.stop === "function") {
        var st = typeof eng.getState === "function" ? eng.getState() : null;
        if (!st || !st.clipId || st.clipId === coachClipId) {
          try { eng.stop(); } catch (_) {}
        }
      }
    }

    function syncPhaseBarActive(activeKey) {
      var bar = root && root.querySelector(".learn-phase-bar");
      if (!bar) return;
      bar.setAttribute("data-effective-phase", activeKey === "teach" ? "teach" : "practice");
      var teachBtn = bar.querySelector(".js-phase-teach");
      var practiceBtn = bar.querySelector(".js-phase-practice");
      var feedbackBtn = bar.querySelector(".js-phase-feedback");
      var hasFeedback = Boolean(root.querySelector(".js-feedback-card"));
      if (teachBtn) {
        teachBtn.classList.toggle("is-active", activeKey === "teach");
        teachBtn.classList.toggle("is-done", activeKey !== "teach");
        teachBtn.setAttribute("aria-current", activeKey === "teach" ? "step" : "false");
      }
      if (practiceBtn) {
        practiceBtn.classList.toggle("is-active", activeKey === "practice");
        practiceBtn.classList.toggle("is-done", hasFeedback && activeKey !== "practice");
        practiceBtn.setAttribute("aria-current", activeKey === "practice" ? "step" : "false");
      }
      if (feedbackBtn) {
        feedbackBtn.classList.toggle("is-ready", hasFeedback);
        feedbackBtn.classList.toggle("is-active", activeKey === "feedback");
        feedbackBtn.setAttribute("aria-current", activeKey === "feedback" ? "step" : "false");
      }
    }

    function wireTeachStageButtons(stageEl) {
      if (!stageEl) return;
      Array.prototype.forEach.call(stageEl.querySelectorAll(".js-start-practice"), function (btn) {
        btn.addEventListener("click", function () {
          enterPracticePhase(false);
        });
      });
      Array.prototype.forEach.call(stageEl.querySelectorAll(".js-open-core-trick"), function (ctBtn) {
        ctBtn.addEventListener("click", function () {
          var targetSid = ctBtn.getAttribute("data-session") || canonical;
          openCoreTrickModal(ctx, targetSid, { container: container });
        });
      });
    }

    function enterPracticePhase(focusFeedback) {
      ui.studioPhase[canonical] = "practice";
      try {
        global.localStorage && global.localStorage.setItem(STUDIO_TAUGHT_STORAGE_PREFIX + canonical, "1");
      } catch (_) {}
      stopCoachAudioIfActive();
      if (root) {
        root.classList.remove("is-teach-phase");
        var stageEl = root.querySelector(".learn-teach-stage");
        if (stageEl && stageEl.parentNode) stageEl.parentNode.removeChild(stageEl);
      }
      var fbCard = root ? root.querySelector(".js-feedback-card") : null;
      if (focusFeedback) {
        if (fbCard) {
          syncPhaseBarActive("feedback");
          if (typeof fbCard.scrollIntoView === "function") {
            try { fbCard.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (_) { fbCard.scrollIntoView(); }
          }
        } else {
          syncPhaseBarActive("practice");
          callToast(ctx, "Complete and check this practice question first to view Step 3 coaching feedback.", "info");
        }
      } else {
        syncPhaseBarActive("practice");
      }
    }

    function enterTeachPhase() {
      if (!root || !brief || canonical === "originality-check") return;
      ui.studioPhase[canonical] = "teach";
      if (eng && typeof eng.stop === "function") {
        var st = typeof eng.getState === "function" ? eng.getState() : null;
        if (st && st.clipId && st.clipId !== coachClipId) {
          try { eng.stop(); } catch (_) {}
        }
      }
      root.classList.add("is-teach-phase");
      var existingStage = root.querySelector(".learn-teach-stage");
      if (!existingStage) {
        var phaseBarEl = root.querySelector(".learn-phase-bar");
        var stageHtml = renderTeachStageHtml(ctx, ui, canonical);
        if (phaseBarEl && typeof phaseBarEl.insertAdjacentHTML === "function") {
          phaseBarEl.insertAdjacentHTML("afterend", stageHtml);
        } else {
          var tmp = document.createElement("div");
          tmp.innerHTML = stageHtml;
          var newNode = tmp.firstElementChild;
          if (newNode) {
            if (phaseBarEl && phaseBarEl.parentNode) {
              phaseBarEl.parentNode.insertBefore(newNode, phaseBarEl.nextSibling);
            } else {
              root.appendChild(newNode);
            }
          }
        }
        existingStage = root.querySelector(".learn-teach-stage");
        wireTeachStageButtons(existingStage);
      }
      syncPhaseBarActive("teach");
      mountTeachCoachAudio();
    }

    var phaseBar = root ? root.querySelector(".learn-phase-bar") : null;
    var initialPhase = phaseBar ? (phaseBar.getAttribute("data-effective-phase") || "practice") : getEffectiveStudioPhase(ctx, ui, canonical, Boolean(root && root.querySelector(".js-feedback-card")));
    if (root && brief && canonical !== "originality-check") {
      root.classList.toggle("is-teach-phase", initialPhase === "teach");
      if (initialPhase === "teach") {
        mountTeachCoachAudio();
      }
    }

    if (phaseBar) {
      var teachTab = phaseBar.querySelector(".js-phase-teach");
      var practiceTab = phaseBar.querySelector(".js-phase-practice");
      var feedbackTab = phaseBar.querySelector(".js-phase-feedback");
      if (teachTab) teachTab.addEventListener("click", enterTeachPhase);
      if (practiceTab) practiceTab.addEventListener("click", function () { enterPracticePhase(false); });
      if (feedbackTab) feedbackTab.addEventListener("click", function () { enterPracticePhase(true); });
    }

    if (root) {
      var initialStage = root.querySelector(".learn-teach-stage");
      if (initialStage) {
        Array.prototype.forEach.call(initialStage.querySelectorAll(".js-start-practice"), function (btn) {
          btn.addEventListener("click", function () {
            enterPracticePhase(false);
          });
        });
      }
    }

    var adaptiveExitBtn = root ? root.querySelector(".js-adaptive-exit") : null;
    if (adaptiveExitBtn) {
      adaptiveExitBtn.addEventListener("click", function () {
        ui.adaptiveFeed = null;
        ui.learnHubMode = "practice";
        navigateToLearnHub(container, ctx);
      });
    }

    var nextAdaptiveBtn = root ? root.querySelector("#btnNextAdaptiveTask") : null;
    if (nextAdaptiveBtn) {
      nextAdaptiveBtn.addEventListener("click", function () {
        advanceAdaptiveFeed(container, ctx, nextAdaptiveBtn);
      });
    }

    var backBtn = root.querySelector(".js-session-back");
    if (backBtn) {
      backBtn.addEventListener("click", function () {
        if (ui.adaptiveFeed && ui.adaptiveFeed.active) {
          ui.adaptiveFeed = null;
          ui.learnHubMode = "practice";
        }
        if (isGuestAdHomeFlow(ctx)) {
          navigateHomeFromGuest(container, ctx);
        } else {
          navigateToLearnHub(container, ctx);
        }
      });
    }

    Array.prototype.forEach.call(root.querySelectorAll(".js-open-core-trick"), function (ctBtn) {
      ctBtn.addEventListener("click", function () {
        var targetSid = ctBtn.getAttribute("data-session") || canonical;
        openCoreTrickModal(ctx, targetSid, { container: container });
      });
    });

    var dismissBtn = root.querySelector(".js-dismiss-firstmove");
    if (dismissBtn) {
      dismissBtn.addEventListener("click", function () {
        if (!ui.dismissedFirstMove) ui.dismissedFirstMove = {};
        ui.dismissedFirstMove[canonical] = true;
        var bannerEl = root.querySelector(".pte-firstmove-banner");
        if (bannerEl && bannerEl.parentNode) bannerEl.parentNode.removeChild(bannerEl);
      });
    }

    var speedBtn = root.querySelector(".js-ctrl-speed");
    if (speedBtn) {
      speedBtn.addEventListener("click", function () {
        var order = [0.85, 1.0, 1.15];
        var nextIdx = (order.indexOf(ui.speed) + 1) % order.length;
        ui.speed = order[nextIdx];
        speedBtn.textContent = ui.speed === 1.0 ? "1x" : ui.speed + "x";
        if (eng && typeof eng.setRate === "function") eng.setRate(ui.speed);
        if (handlers && typeof handlers.onSpeedChange === "function") handlers.onSpeedChange(ui.speed);
      });
    }

    var accentSel = root.querySelector(".js-ctrl-accent");
    if (accentSel) {
      accentSel.addEventListener("change", function () {
        ui.accent = normalizeAccent(accentSel.value) || "en-AU";
        try { global.localStorage && global.localStorage.setItem(PREF_ACCENT_STORAGE_KEY, ui.accent); } catch (_) {}
        if (eng) {
          try { eng.stop(); } catch (_) {}
        }
        if (handlers && typeof handlers.onAccentChange === "function") handlers.onAccentChange(ui.accent);
      });
    }

    var loopBtn = root.querySelector(".js-ctrl-loop");
    if (loopBtn) {
      loopBtn.addEventListener("click", function () {
        ui.loop = !ui.loop;
        loopBtn.classList.toggle("active", ui.loop);
        loopBtn.setAttribute("aria-pressed", ui.loop ? "true" : "false");
        loopBtn.innerHTML = svgIcon("loop") + " <span>" + (ui.loop ? "Loop On" : "Loop") + "</span>";
        if (eng && typeof eng.setLoop === "function") eng.setLoop(ui.loop);
        if (handlers && typeof handlers.onLoopChange === "function") handlers.onLoopChange(ui.loop);
      });
    }

    var guidesBtn = root.querySelector(".js-ctrl-guides");
    if (guidesBtn) {
      guidesBtn.addEventListener("click", function () {
        if (canonical === "read-aloud") {
          var modeOrder = ["both", "guided", "clean"];
          var curMode = (ui.raViewMode === "both" || ui.raViewMode === "guided" || ui.raViewMode === "clean") ? ui.raViewMode : "both";
          var nextMode = modeOrder[(modeOrder.indexOf(curMode) + 1) % modeOrder.length];
          ui.raViewMode = nextMode;
          ui.guidesOn = nextMode !== "clean";
          guidesBtn.classList.toggle("active", ui.guidesOn);
          guidesBtn.setAttribute("data-ra-view", nextMode);
          guidesBtn.setAttribute("aria-pressed", ui.guidesOn ? "true" : "false");
          guidesBtn.textContent = nextMode === "both" ? "View: Both" : nextMode === "guided" ? "View: Guided" : "View: Clean";
          if (handlers && typeof handlers.onGuidesChange === "function") handlers.onGuidesChange(ui.guidesOn, nextMode);
        } else {
          ui.guidesOn = !ui.guidesOn;
          guidesBtn.classList.toggle("active", ui.guidesOn);
          guidesBtn.setAttribute("aria-pressed", ui.guidesOn ? "true" : "false");
          guidesBtn.textContent = ui.guidesOn ? "Guides On" : "Guides Off";
          if (handlers && typeof handlers.onGuidesChange === "function") handlers.onGuidesChange(ui.guidesOn);
        }
      });
    }

    var helpBtn = root.querySelector(".js-ctrl-help");
    if (helpBtn) {
      helpBtn.addEventListener("click", function () {
        if (handlers && typeof handlers.onHelp === "function") {
          handlers.onHelp();
        } else {
          openSessionGuideDrawer(canonical, handlers && handlers.itemData);
        }
      });
    }
  }

  function buildGuestDivergenceHtml(ctx, sessionId, xpEarned, nextLabel) {
    if (!isGuestUser(ctx)) return "";
    var altPairs = {
      "read-aloud": ["repeat-sentence", "Try Repeat Sentence"],
      "repeat-sentence": ["write-from-dictation", "Try Write from Dictation"],
      "answer-short-question": ["read-aloud", "Try Read Aloud"],
      "describe-image": ["retell-lecture", "Try Retell Lecture"],
      "retell-lecture": ["describe-image", "Try Describe Image"],
      "summarize-group-discussion": ["respond-to-situation", "Try Respond to a Situation"],
      "respond-to-situation": ["read-aloud", "Try Read Aloud"],
      "write-from-dictation": ["summarize-spoken-text", "Try Summarize Spoken Text"],
      "summarize-spoken-text": ["write-from-dictation", "Try Write from Dictation"],
      "fill-in-blanks": ["reorder-paragraphs", "Try Reorder Paragraphs"],
      "reorder-paragraphs": ["fill-in-blanks", "Try Reading FIB"],
      "summarize-written-text": ["write-essay", "Try Write Essay"],
      "write-essay": ["summarize-written-text", "Try Summarize Written Text"],
      "originality-check": ["write-essay", "Try Write Essay"],
    };
    var alt = altPairs[sessionId] || ["repeat-sentence", "Try Repeat Sentence"];
    var xp = xpEarned || getSessionMeta(sessionId).xp || 35;

    return (
      '<div class="celebrate-banner" style="margin-top:16px">' +
        '<div>' +
          '<div style="font-family:var(--font-display);font-size:17px;font-weight:800;color:var(--emerald-ink)">Great! +' + xp + ' XP</div>' +
          '<div class="muted" style="font-size:13px">Keep going or save your score and recordings to a free account.</div>' +
        '</div>' +
        '<div class="guest-divergence-pills">' +
          '<button type="button" class="btn btn-primary btn-sm js-guest-next">' + esc(nextLabel || "Next item") + ' ' + svgIcon("arrowRight") + '</button>' +
          '<button type="button" class="btn btn-secondary btn-sm js-guest-save">Save recording</button>' +
        '</div>' +
      '</div>' +
      '<div class="divergence-bar">' +
        '<span class="muted" style="font-size:13px;font-weight:700">Try something else next:</span>' +
        '<div class="guest-divergence-pills">' +
          '<button type="button" class="btn btn-soft btn-sm js-guest-alt" data-target-session="' + esc(alt[0]) + '">' + esc(alt[1]) + ' &rarr;</button>' +
          '<button type="button" class="btn btn-soft btn-sm js-guest-mock">Try 25-min Express Mock &rarr;</button>' +
        '</div>' +
      '</div>'
    );
  }

  function wireGuestDivergence(root, container, ctx, onNext) {
    var nextBtn = root.querySelector(".js-guest-next");
    if (nextBtn) nextBtn.addEventListener("click", function () { if (onNext) onNext(); });
    var saveBtn = root.querySelector(".js-guest-save");
    if (saveBtn) saveBtn.addEventListener("click", function () { openSignupModal(ctx, "Save your recording and track score gains."); });
    var altBtn = root.querySelector(".js-guest-alt");
    if (altBtn) {
      altBtn.addEventListener("click", function () {
        navigateToSession(container, ctx, altBtn.getAttribute("data-target-session"));
      });
    }
    var mockBtn = root.querySelector(".js-guest-mock");
    if (mockBtn) mockBtn.addEventListener("click", function () { launchExpressMock(ctx); });
  }

  /* --------------------------------------------------------------------------
   * BUILT-IN OFFLINE FALLBACK: 10-Topic Nepali Curriculum + Adaptive Next
   * -------------------------------------------------------------------------- */
  var OFFLINE_NEPALI_CURRICULUM = [
    {
      skillId: "read-aloud",
      order: 1,
      title: "Read Aloud: Final Consonants & Chunk Rhythm",
      nepaliTitle: "Read Aloud: स्पष्ट अन्तिम व्यञ्जन र लय",
      audioClipId: "teach-ne-read-aloud",
      makingMode: "ahead",
      durationSec: 30,
      whatItMattersNepali: "Read Aloud ले Speaking र Reading दुवैमा अंक दिन्छ। अन्तिम -s/-ed/-t आवाज स्पष्ट नबोल्दा र एउटै एकनासे लयमा पढ्दा अंक घट्छ।",
      englishKeyTerms: ["final consonants", "breath chunks", "stress-timed rhythm", "115-150 WPM"],
      scenes: [
        { id: "scene-read-aloud-1", startSec: 0, endSec: 9, headingNepali: "नेपाली भाषीको मुख्य गल्ती: अन्तिम आवाज हराउनु", headingEnglish: "Final Consonant Drops", layout: "split_compare", visualBlocks: [{ label: "Trap", value: "shifts -> shift", tone: "warn" }, { label: "Target", value: "final -s -ed -t", tone: "good", highlight: true }], captionNepali: "Final Consonant Drops नेपाली विद्यार्थीको मुख्य समस्या हो। 'shifts' लाई 'shift' पढ्दा AI ले शब्द गलत बुझ्छ; final -s, -ed र -t स्पष्ट छोड्नुहोस्।", captionEnglish: "Dropping final consonants like -s, -ed, and -t causes speech recognition to mishear words like 'shifts' as 'shift'." },
        { id: "scene-read-aloud-2", startSec: 9, endSec: 20, headingNepali: "३-चरण सूत्र: ४–६ शब्दको खण्ड र जोड", headingEnglish: "3-Step Chunk Rhythm", layout: "flow_steps", visualBlocks: [{ label: "Chunk", value: "4-6 words", tone: "neutral" }, { label: "Stress", value: "key nouns/verbs", tone: "good", highlight: true }, { label: "Pace", value: "115-150 WPM", tone: "good" }], captionNepali: "3-Step Chunk Rhythm अपनाउनुहोस्: हरेक 4-6 words पछि सानो सास लिनुहोस्, key nouns/verbs मा जोड दिनुहोस्, र 115-150 WPM गतिमा लगातार पढ्नुहोस्।", captionEnglish: "Pause naturally every 4 to 6 words, stress key nouns and verbs, and keep a steady 115-150 WPM pace." },
        { id: "scene-read-aloud-3", startSec: 20, endSec: 30, headingNepali: "अभ्यास संकेत: अल्झिए पनि नरोकिनुहोस्", headingEnglish: "Fluency Rule: Never Restart", layout: "highlight_text", visualBlocks: [{ label: "Fluency", value: "No self-correction", tone: "good", highlight: true }, { label: "Pause", value: "0.3s at commas", tone: "neutral" }], captionNepali: "Fluency Rule याद राख्नुहोस्: उच्चारणमा अलिकति गल्ती भए पनि No self-correction — पछाडि नफर्की 0.3s at commas विराम लिएर अगाडि बढ्नुहोस्।", captionEnglish: "Never restart or self-correct mid-sentence; pause briefly 0.3s at commas and keep flowing." }
      ],
      masteryChecks: [
        { id: "ne-read-aloud-c1", difficulty: "foundation", proof: "apply", promptNepali: "तलको वाक्य Read Aloud मा पढ्दा कुन उच्चारणले पूर्ण अंक जोगाउँछ?", promptEnglish: "Which delivery preserves full pronunciation and reading marks on this phrase?", stimulus: "Seasonal snowpack shifts alter downstream river flows.", options: [{ id: "A", text: "Release crisp /ts/ on 'shifts' and /z/ on 'flows' in two smooth 4-word chunks." }, { id: "B", text: "Soften 'shifts' into 'shift' so the transition to 'alter' feels faster." }, { id: "C", text: "Give every single word equal syllable stress with a brief stop after each word." }, { id: "D", text: "Restart the sentence immediately if 'snowpack' sounds slightly unclear." }] },
        { id: "ne-read-aloud-c2", difficulty: "matched", proof: "resist", promptNepali: "धेरै विद्यार्थीले एक-एक शब्द रोकेर पढ्छन्। यसले किन अंक घटाउँछ?", promptEnglish: "Why does stressing every syllable equally word-by-word lower your Read Aloud score?", options: [{ id: "A", text: "PTE rewards speaking slower than 90 WPM so the microphone catches vowels." }, { id: "B", text: "Flat word-by-word delivery breaks stress-timed phrasing and drops Oral Fluency marks." }, { id: "C", text: "It causes the automatic 3-second silence detector to double your content score." }, { id: "D", text: "Only final consonants are scored; rhythm and pausing do not affect Read Aloud." }] }
      ]
    },
    {
      skillId: "repeat-sentence",
      order: 2,
      title: "Repeat Sentence: Meaning Chunks & Endings",
      nepaliTitle: "Repeat Sentence: ३-खण्ड स्मरण र स्पष्ट उच्चारण",
      audioClipId: "teach-ne-repeat-sentence",
      makingMode: "ahead",
      durationSec: 28,
      whatItMattersNepali: "अडियो एकपटक मात्र बज्छ। शब्द-शब्द कण्ठ गर्नुको सट्टा अर्थका २–३ खण्ड बनाएर सुन्दा लामो वाक्य पनि सजिलै दोहोर्‍याउन सकिन्छ।",
      englishKeyTerms: ["meaning chunks", "single-play audio", "plural -s / -ed", "steady flow"],
      scenes: [
        { id: "scene-repeat-sentence-1", startSec: 0, endSec: 9, headingNepali: "शब्द गन्ने कि अर्थको खण्ड समात्ने?", headingEnglish: "3-Chunk Memory Span", layout: "split_compare", visualBlocks: [{ label: "Trap", value: "14 isolated words", tone: "warn" }, { label: "Fix", value: "3 meaning chunks", tone: "good", highlight: true }], captionNepali: "3-Chunk Memory Span प्रयोग गर्नुहोस्: 14 isolated words अलग-अलग याद गर्न खोज्दा बिर्सिन्छ, त्यसैले वाक्यलाई 3 meaning chunks मा बाँडेर सुन्नुहोस्।", captionEnglish: "Group 12–16 word sentences into 3 meaningful phrases rather than memorizing isolated words." },
        { id: "scene-repeat-sentence-2", startSec: 9, endSec: 19, headingNepali: "अडियो सकिनेबित्तिकै र अन्त्य स्पष्ट पार्ने नियम", headingEnglish: "Prompt Start & Endings", layout: "flow_steps", visualBlocks: [{ label: "Start", value: "Within 1.5s", tone: "neutral" }, { label: "Keep", value: "plural -s / -ed", tone: "good", highlight: true }], captionNepali: "Prompt Start & Endings ध्यान दिनुहोस्: अडियो सकिएको Within 1.5s भित्र बोल्न थाल्नुहोस् र plural -s / -ed अन्त्यहरू स्पष्ट बोल्नुहोस्।", captionEnglish: "Begin speaking within 1.5 seconds of the audio ending and articulate plural -s and past -ed suffixes." },
        { id: "scene-repeat-sentence-3", startSec: 19, endSec: 28, headingNepali: "बीचमा शब्द छुटे के गर्ने?", headingEnglish: "Keep Flowing Smoothly", layout: "highlight_text", visualBlocks: [{ label: "Never", value: "um / restart", tone: "warn" }, { label: "Always", value: "steady rhythm", tone: "good", highlight: true }], captionNepali: "Keep Flowing Smoothly नियम: बीचको सानो शब्द बिर्से पनि um / restart नगरी steady rhythm मा मुख्य वाक्यांश पूरा गर्नुहोस्।", captionEnglish: "If one minor word slips, never hesitate with 'um' or restart — maintain a steady rhythm to protect Fluency." }
      ],
      masteryChecks: [
        { id: "ne-repeat-sentence-c1", difficulty: "foundation", proof: "apply", promptNepali: "१३ शब्दको वाक्य सुनेपछि तुरुन्तै दोहोर्‍याउन कुन तरिका प्रभावकारी हुन्छ?", promptEnglish: "Which strategy helps you repeat a 13-word academic sentence most accurately?", stimulus: "All postgraduate students must register online before attending Friday's archival research workshop.", options: [{ id: "A", text: "Chunk it into 3 ideas: [All postgraduate students] [must register online] [before Friday's workshop]." }, { id: "B", text: "Write down all 13 words quickly on your erasable notepad while listening." }, { id: "C", text: "Wait 4 seconds after the audio finishes to mentally rehearse every syllable." }, { id: "D", text: "Drop plural '-s' on 'students' so you can speak the sentence faster." }] },
        { id: "ne-repeat-sentence-c2", difficulty: "matched", proof: "resist", promptNepali: "वाक्यको बीचको एउटा विशेषण बिर्सनुभयो भने कुन प्रतिक्रिया राम्रो मानिन्छ?", promptEnglish: "If you forget one adjective in the middle of a Repeat Sentence item, what should you do?", options: [{ id: "A", text: "Pause 3 seconds, say 'sorry, let me try again', and restart from word one." }, { id: "B", text: "Skip the recording entirely so you don't lose negative marks." }, { id: "C", text: "Keep a smooth, natural flow through the remaining chunks without fillers or restarting." }, { id: "D", text: "Stretch 'uhhh' for two seconds while trying to remember the exact adjective." }] }
      ]
    },
    {
      skillId: "describe-retell",
      order: 3,
      title: "Describe Image & Retell: Real Data & Cause Links",
      nepaliTitle: "Describe Image र Retell: वास्तविक तथ्य र कारण-सम्बन्ध",
      audioClipId: "teach-ne-describe-retell",
      makingMode: "ahead",
      durationSec: 32,
      whatItMattersNepali: "रटिएका खाली टेम्प्लेट ('The given image gives information...') ले Content मा शून्य अंक दिलाउँछ। वास्तविक संख्या, तुलना र कारण बताउनुहोस्।",
      englishKeyTerms: ["real figures", "overview-contrast-takeaway", "causal verbs", "no filler template"],
      scenes: [
        { id: "scene-describe-retell-1", startSec: 0, endSec: 10, headingNepali: "टेम्प्लेटको जाल vs वास्तविक संख्या", headingEnglish: "Real Data vs Templates", layout: "split_compare", visualBlocks: [{ label: "Trap", value: "gives information", tone: "warn" }, { label: "Score", value: "96% vs 39%", tone: "good", highlight: true }], captionNepali: "Real Data vs Templates बुझ्नुहोस्: 'gives information' जस्ता खाली टेम्प्लेटले अंक दिँदैन; चार्टका वास्तविक अंक सिधै बोल्नुहोस्।", captionEnglish: "Replace empty memorized phrases like 'gives information' with actual chart labels and figures like 96% vs 39%." },
        { id: "scene-describe-retell-2", startSec: 10, endSec: 21, headingNepali: "३-वाक्य संरचना: Overview, Contrast, Takeaway", headingEnglish: "3-Move Structure", layout: "flow_steps", visualBlocks: [{ label: "Move 1", value: "Topic overview", tone: "neutral" }, { label: "Move 2", value: "Peak contrast", tone: "good", highlight: true }, { label: "Move 3", value: "Main takeaway", tone: "good" }], captionNepali: "3-Move Structure अपनाउनुहोस्: पहिले Topic overview, त्यसपछि Peak contrast र अन्त्यमा Main takeaway दिनुहोस्।", captionEnglish: "Follow three crisp moves: state the topic overview, contrast the peak and lowest figures, and close with the main takeaway." },
        { id: "scene-describe-retell-3", startSec: 21, endSec: 32, headingNepali: "Retell Lecture मा कारण र परिणाम जोड्नुहोस्", headingEnglish: "Causal Links in Retell", layout: "chart_callout", visualBlocks: [{ label: "Avoid", value: "noun lists", tone: "warn" }, { label: "Use", value: "because / leads to", tone: "good", highlight: true }], captionNepali: "Causal Links in Retell आवश्यक छ: केवल noun lists रट्नुको सट्टा 'because / leads to' ले कारण र निष्कर्ष जोड्नुहोस्।", captionEnglish: "In Retell Lecture, never just list isolated nouns; connect causes and outcomes with words like 'because' and 'leads to'." }
      ],
      masteryChecks: [
        { id: "ne-describe-retell-c1", difficulty: "foundation", proof: "apply", promptNepali: "कुन सुरुवाती वाक्यले Describe Image मा उच्च Content अंक दिलाउँछ?", promptEnglish: "Which opening sentence earns strong Content marks on a Renewable Electricity bar chart?", stimulus: "Chart: Himalaya 86% (2015) -> 96% (2025); Arid Belt 11% -> 39%.", options: [{ id: "A", text: "The given image gives information about the maximum and minimum figures which are very informative." }, { id: "B", text: "This bar chart compares renewable electricity shares from 2015 to 2025, with Himalaya leading at 96% and Arid Belt lowest at 39%." }, { id: "C", text: "Firstly there are four colors on the screen and bars going upward from left to right." }, { id: "D", text: "One hundred percent, fifty percent, zero percent, Himalaya, Nordic, East Grid, Arid Belt." }] },
        { id: "ne-describe-retell-c2", difficulty: "matched", proof: "resist", promptNepali: "Retell Lecture मा किन केवल मुख्य शब्दहरू मात्र बोलेर पुग्दैन?", promptEnglish: "Why does reciting isolated lecture keywords without causal verbs lose marks in Retell Lecture?", options: [{ id: "A", text: "Scoring checks whether you explain how causes lead to results, not just disconnected nouns." }, { id: "B", text: "You must speak for the full 40 seconds even if you repeat the same nouns twice." }, { id: "C", text: "Retell Lecture allows memorized templates as long as you include one number." }, { id: "D", text: "PTE only scores pronunciation on Retell Lecture and ignores meaning." }] }
      ]
    },
    {
      skillId: "summarize-group-discussion",
      order: 4,
      title: "Summarize Group Discussion: Speaker Attribution",
      nepaliTitle: "Group Discussion सारांश: वक्ताको नाम र निष्कर्ष",
      audioClipId: "teach-ne-summarize-group-discussion",
      makingMode: "ahead",
      durationSec: 32,
      whatItMattersNepali: "यसमा ३ जना वक्ता हुन्छन्। पुरानो 'The speaker mainly talked about' टेम्प्लेट बोल्दा ० अंक आउन सक्छ; प्रत्येक वक्ताको मत र सहमति खुलाउनुपर्छ।",
      englishKeyTerms: ["speaker attribution", "contrast markers", "final compromise", "3-column notes"],
      scenes: [
        { id: "scene-summarize-group-discussion-1", startSec: 0, endSec: 10, headingNepali: "पुरानो lecture टेम्प्लेटको खतरनाक गल्ती", headingEnglish: "Never Say 'The Speaker'", layout: "split_compare", visualBlocks: [{ label: "Zero Risk", value: "The speaker said", tone: "warn" }, { label: "Required", value: "3 named speakers", tone: "good", highlight: true }], captionNepali: "Never Say 'The Speaker' नियम बुझ्नुहोस्: तीन जनाको छलफलमा 3 named speakers को फरक-फरक मत भन्नुपर्छ।", captionEnglish: "Never apply a single-speaker 'the speaker said' script to a 3-speaker discussion — name all three speakers' viewpoints." },
        { id: "scene-summarize-group-discussion-2", startSec: 10, endSec: 21, headingNepali: "३-स्तम्भ नोट र विपरित संकेत शब्द", headingEnglish: "3-Column Attribution", layout: "flow_steps", visualBlocks: [{ label: "Speaker 1", value: "proposed idea", tone: "neutral" }, { label: "Speaker 2", value: "whereas objected", tone: "good", highlight: true }, { label: "Speaker 3", value: "compromise", tone: "good" }], captionNepali: "3-Column Attribution को तरिका: नोटप्याडमा ३ खण्ड बनाएर कसले प्रस्ताव गर्‍यो, कसले असहमति जनायो र के सहमति निस्कियो लेख्नुहोस्।", captionEnglish: "Use 3 columns on your notepad to track who proposed an idea, who objected ('whereas'), and who offered the compromise." },
        { id: "scene-summarize-group-discussion-3", startSec: 21, endSec: 32, headingNepali: "अन्तिम सहमति स्पष्ट वाक्यमा जोड्नुहोस्", headingEnglish: "Close with Consensus", layout: "highlight_text", visualBlocks: [{ label: "Pace", value: "45-70 sec", tone: "good", highlight: true }, { label: "End", value: "agreed compromise", tone: "neutral" }], captionNepali: "Close with Consensus मा 45-70 sec भित्रै समूहको agreed compromise भन्नुहोस्।", captionEnglish: "Deliver a clear 45–70 second synthesis closing cleanly on the group's agreed compromise." }
      ],
      masteryChecks: [
        { id: "ne-summarize-group-discussion-c1", difficulty: "foundation", proof: "apply", promptNepali: "३ जनाको छलफल सुनेपछि कुन सारांशले Speaker Attribution को पूरा अंक दिलाउँछ?", promptEnglish: "Which summary correctly attributes viewpoints in a 3-speaker campus transit discussion?", stimulus: "Aarav: 2 shuttles for rain; Maya: 80% budget cost -> bike lanes; Rohan: hybrid 1 monsoon shuttle + roofed racks.", options: [{ id: "A", text: "Aarav proposed two electric shuttles, whereas Maya warned about budget costs for bike lanes, and Rohan resolved it with one monsoon shuttle plus covered bike racks." }, { id: "B", text: "The speaker mainly talked about campus buses and bicycles, explaining that budgets are important." }, { id: "C", text: "Someone suggested buses and another person disagreed, overall the discussion was very informative." }, { id: "D", text: "Aarav, Maya, and Rohan agreed to buy four electric buses immediately." }] },
        { id: "ne-summarize-group-discussion-c2", difficulty: "matched", proof: "resist", promptNepali: "Retell Lecture को पुरानो टेम्प्लेट किन Summarize Group Discussion मा काम गर्दैन?", promptEnglish: "Why does a Retell Lecture template fail badly on Summarize Group Discussion?", options: [{ id: "A", text: "Because Group Discussion expects at least 300 words." }, { id: "B", text: "Because SGD specifically grades speaker attribution, contrast between opinions, and consensus — which single-speaker scripts erase." }, { id: "C", text: "Because you are not allowed to mention any speaker's name in PTE." }, { id: "D", text: "Because you only have 10 seconds to speak." }] }
      ]
    },
    {
      skillId: "respond-to-situation",
      order: 5,
      title: "Respond to a Situation: Natural Tone & Action",
      nepaliTitle: "Respond to a Situation: स्वाभाविक शैली र समाधान",
      audioClipId: "teach-ne-respond-to-situation",
      makingMode: "ahead",
      durationSec: 28,
      whatItMattersNepali: "निबन्ध जस्तो कडा औपचारिक भाषा अस्वाभाविक सुनिन्छ। सुन्ने व्यक्ति अनुसारको शिष्ट र स्पष्ट समाधान दिनुहोस्।",
      englishKeyTerms: ["pragmatic register", "direct solution", "polite opener", "no essay script"],
      scenes: [
        { id: "scene-respond-to-situation-1", startSec: 0, endSec: 9, headingNepali: "कठोर निबन्ध भाषा vs स्वाभाविक बोलचाल", headingEnglish: "Natural Register vs Script", layout: "split_compare", visualBlocks: [{ label: "Script", value: "take this opportunity", tone: "warn" }, { label: "Natural", value: "Hi / Good afternoon", tone: "good", highlight: true }], captionNepali: "Natural Register vs Script छुट्याउनुहोस्: रटिएको भाषा नबोली सुन्ने व्यक्ति अनुसार Hi / Good afternoon बाट सुरु गर्नुहोस्।", captionEnglish: "Drop robotic phrases like 'take this opportunity' and match your greeting naturally ('Hi' vs 'Good afternoon') to the listener." },
        { id: "scene-respond-to-situation-2", startSec: 9, endSec: 19, headingNepali: "१० सेकेन्डको तयारीमा ३ कुरा पक्का गर्नुहोस्", headingEnglish: "3-Part Situation Plan", layout: "flow_steps", visualBlocks: [{ label: "1. Greet", value: "Acknowledge listener", tone: "neutral" }, { label: "2. Core Fact", value: "Honest context", tone: "neutral" }, { label: "3. Next Step", value: "Actionable fix", tone: "good", highlight: true }], captionNepali: "3-Part Situation Plan अपनाउनुहोस्: १) Greet, २) Core Fact स्पष्ट रूपले, र ३) Actionable fix भन्नुहोस्।", captionEnglish: "In your 10s prep, plan three beats: listener-matched greeting, honest situation summary, and a concrete actionable fix." },
        { id: "scene-respond-to-situation-3", startSec: 19, endSec: 28, headingNepali: "जिम्मेवारी र विनम्रता सँगै राख्नुहोस्", headingEnglish: "Polite Accountability", layout: "highlight_text", visualBlocks: [{ label: "Avoid", value: "Blame or excuses", tone: "warn" }, { label: "Include", value: "Exact time / backup", tone: "good", highlight: true }], captionNepali: "Polite Accountability राख्नुहोस्: अरूलाई दोष नदिई ठोस Exact time / backup योजना दिएर कुराकानी टुङ्ग्याउनुहोस्।", captionEnglish: "Take transparent ownership without blaming others, and close with a concrete backup time or callback check." }
      ],
      masteryChecks: [
        { id: "ne-respond-to-situation-c1", difficulty: "foundation", proof: "apply", promptNepali: "ल्याब सेन्सर हराउँदा प्रोफेसरलाई कुन जवाफ दिनु उपयुक्त हुन्छ?", promptEnglish: "Your professor calls about a missing lab sensor left in the courtyard. Which response scores highest?", options: [{ id: "A", text: "Good afternoon Professor — to be transparent, the sensor was left in the courtyard, I have checked security and reserved a backup meter for 7 AM." }, { id: "B", text: "I would like to take this opportunity to inform you that in today's fast-paced world equipment is important." }, { id: "C", text: "My partner lost it, it is not my fault at all, so maybe cancel tomorrow's trip." }, { id: "D", text: "Hello, yes everything is packed and ready, goodbye." }] },
        { id: "ne-respond-to-situation-c2", difficulty: "matched", proof: "resist", promptNepali: "साथीसँग कुरा गर्दा किन 'To whom it may concern...' गलत हुन्छ?", promptEnglish: "Why does opening with 'To whom it may concern' hurt your score when speaking to a classmate?", options: [{ id: "A", text: "Because Respond to a Situation forbids polite words." }, { id: "B", text: "Because Pragmatic Tone checks whether your register matches the relationship — overly stiff scripts sound unnatural to a peer." }, { id: "C", text: "Because contractions like 'I'm' are banned in spoken PTE." }, { id: "D", text: "Because you must speak for less than 5 seconds." }] }
      ]
    },
    {
      skillId: "summarize-written-text",
      order: 6,
      title: "Summarize Written Text: One Complex Sentence",
      nepaliTitle: "Summarize Written Text: एकल जटिल वाक्य (५–७५ शब्द)",
      audioClipId: "teach-ne-summarize-written-text",
      makingMode: "ahead",
      durationSec: 28,
      whatItMattersNepali: "यसमा Form नियम अत्यन्त कडा छ: ५–७५ शब्दभित्र ठ्याक्कै एउटा मात्र पूर्ण वाक्य र अन्त्यमा एउटा मात्र पूर्णविराम हुनुपर्छ।",
      englishKeyTerms: ["exactly 1 sentence", "5-75 words", "subordinate clauses", "zero copy-paste"],
      scenes: [
        { id: "scene-summarize-written-text-1", startSec: 0, endSec: 9, headingNepali: "Form शून्य नियम: दुइटा वाक्य भए ० अंक!", headingEnglish: "Strict 1-Sentence Gate", layout: "split_compare", visualBlocks: [{ label: "Zero Out", value: "2 periods / >75w", tone: "warn" }, { label: "Sweet Spot", value: "1 sentence 30-55w", tone: "good", highlight: true }], captionNepali: "Strict 1-Sentence Gate याद राख्नुहोस्: अनुच्छेदमा 2 periods / >75w भयो भने शून्य हुन्छ; 1 sentence 30-55w राख्नुहोस्।", captionEnglish: "A second full stop or exceeding 75 words zeroes the entire item; target one clean complex sentence of 30–55 words." },
        { id: "scene-summarize-written-text-2", startSec: 9, endSec: 19, headingNepali: "दुई मुख्य विचार जोड्ने सही सूत्र", headingEnglish: "Although + Result Formula", layout: "flow_steps", visualBlocks: [{ label: "Clause 1", value: "Although / While", tone: "neutral" }, { label: "Bridge", value: "comma + main subject", tone: "good", highlight: true }, { label: "Effect", value: "enabling / resulting", tone: "good" }], captionNepali: "Although + Result Formula ले धेरै सहयोग गर्छ: 'Although / While' ले चुनौती र मुख्य उपवाक्यले परिणाम जोड्नुहोस्।", captionEnglish: "Join the passage's tension and solution cleanly with 'Although/While..., [main subject] enables..., resulting in...'." },
        { id: "scene-summarize-written-text-3", startSec: 19, endSec: 28, headingNepali: "आफ्नै शब्दमा संक्षेप र पूर्णविराम जाँच", headingEnglish: "Paraphrase Core Argument", layout: "highlight_text", visualBlocks: [{ label: "Avoid", value: "moreover; furthermore", tone: "warn" }, { label: "Check", value: "1 cap, 1 period", tone: "good", highlight: true }], captionNepali: "सबमिट गर्नुअघि 1 capital, 1 period पक्का जाँच्नुहोस्।", captionEnglish: "Avoid stringing copied lines with semicolons; verify exactly one starting capital and one ending period before submitting." }
      ],
      masteryChecks: [
        { id: "ne-summarize-written-text-c1", difficulty: "foundation", proof: "resist", promptNepali: "कुन उत्तर Form को कारणले सीधै ० अंकमा झर्छ?", promptEnglish: "Which SWT submission automatically triggers a 0-score Form violation?", options: [{ id: "A", text: "A 42-word single sentence using 'Although..., pairing solar rooms allows farmers to preserve produce longer.'" }, { id: "B", text: "Solar rooms preserve vegetables for three days. Farmers therefore earn fairer market prices." }, { id: "C", text: "A 52-word sentence combining two clauses with ', which enables rural growers to stabilize earnings.'" }, { id: "D", text: "A 38-word single sentence ending with one full stop and zero spelling mistakes." }] },
        { id: "ne-summarize-written-text-c2", difficulty: "matched", proof: "apply", promptNepali: "लामो अनुच्छेदलाई एउटै स्पष्ट वाक्यमा संक्षेप गर्ने सबैभन्दा बलियो शैली कुन हो?", promptEnglish: "What is the strongest way to synthesize two key points into one 40-word SWT sentence?", stimulus: "Passage: Concrete raises flood risk; porous pavers slow runoff and recharge urban groundwater.", options: [{ id: "A", text: "Write 80 words copying two full sentences separated by semicolons and 'moreover'." }, { id: "B", text: "Write just four words: 'Porous pavers help water.'" }, { id: "C", text: "Use a single cause-contrast sentence: 'Because solid concrete worsens street flooding, replacing side-street paving with porous blocks slows stormwater runoff and replenishes underground water reserves.'" }, { id: "D", text: "WRITE THE ENTIRE SENTENCE IN ALL CAPS TO STAND OUT." }] }
      ]
    },
    {
      skillId: "write-essay",
      order: 7,
      title: "Write Essay: Original Arguments & 200–300w Form",
      nepaliTitle: "Write Essay: मौलिक निबन्ध र २००–३०० शब्द नियम",
      audioClipId: "teach-ne-write-essay",
      makingMode: "ahead",
      durationSec: 32,
      whatItMattersNepali: "भाइरल निबन्ध टेम्प्लेट ('In the contemporary era, double-edged sword...') राख्दा Content मा कडा कटौती हुन्छ। विषय-केन्द्रित ४ अनुच्छेद लेख्नुहोस्।",
      englishKeyTerms: ["200-300 words", "4 paragraphs", "original examples", "zero clichés"],
      scenes: [
        { id: "scene-write-essay-1", startSec: 0, endSec: 10, headingNepali: "रटिएको टेम्प्लेट किन खतरनाक छ?", headingEnglish: "Templates vs Originality", layout: "split_compare", visualBlocks: [{ label: "Flagged", value: "contemporary era / myriad", tone: "warn" }, { label: "Band 79+", value: "topic-specific claim", tone: "good", highlight: true }], captionNepali: "Templates vs Originality बुझ्नुहोस्: रटेका टेम्प्लेट छोडेर सिधै topic-specific claim लेख्नुहोस्।", captionEnglish: "PTE originality checks flag generic clichés like 'contemporary era' or 'myriad of factors'; open directly with a topic-specific claim." },
        { id: "scene-write-essay-2", startSec: 10, endSec: 21, headingNepali: "४ अनुच्छेद र २००–३०० शब्दको सुरक्षित दायरा", headingEnglish: "4-Paragraph Blueprint", layout: "flow_steps", visualBlocks: [{ label: "Intro", value: "Paraphrase + thesis", tone: "neutral" }, { label: "Bodies", value: "Reason + example", tone: "good", highlight: true }, { label: "Sweet Spot", value: "200-300 words", tone: "good" }], captionNepali: "4-Paragraph Blueprint मा Intro, २ Body र निष्कर्ष लेख्दै कुल 200-300 words भित्र राख्नुहोस्।", captionEnglish: "Use 4 clear paragraphs (Intro thesis, Body 1, Body 2 with concrete examples, Conclusion) totaling 200–300 words." },
        { id: "scene-write-essay-3", startSec: 21, endSec: 32, headingNepali: "अन्तिम २ मिनेटमा हिज्जे र व्याकरण जाँच", headingEnglish: "2-Minute Proofread Rule", layout: "highlight_text", visualBlocks: [{ label: "Spelling", value: "<=1 error for 2/2", tone: "good", highlight: true }, { label: "Zero Out", value: "<120 or >380w", tone: "warn" }], captionNepali: "अन्तिम २ मिनेटमा spelling र 200-300 शब्द दायरा अनिवार्य जाँच्नुहोस्।", captionEnglish: "Save 2 minutes to fix typos (2+ spelling errors drop Spelling to 0/2) and confirm 200–300 words." }
      ],
      masteryChecks: [
        { id: "ne-write-essay-c1", difficulty: "foundation", proof: "resist", promptNepali: "कुन सुरुवाती अनुच्छेदले Template वा Originality कटौती निम्त्याउँछ?", promptEnglish: "Which opening paragraph risks an Originality / Template deduction?", options: [{ id: "A", text: "Paid university internships strengthen career readiness when stipends cover living expenses for low-income students." }, { id: "B", text: "In the contemporary era, whether internships should be mandatory has become a double-edged sword with myriad factors." }, { id: "C", text: "Expanding practical placements can narrow early skills gaps, yet unpaid mandates burden students who rely on part-time work." }, { id: "D", text: "Clinical and engineering faculties already rely on supervised fieldwork to test classroom theory under real deadlines." }] },
        { id: "ne-write-essay-c2", difficulty: "matched", proof: "apply", promptNepali: "२००–३०० शब्दको निबन्धमा उच्च अंक ल्याउने उत्तम तरिका कुन हो?", promptEnglish: "How do you maximize both Content and Written Discourse in a 200–300 word essay?", options: [{ id: "A", text: "Write one giant 250-word paragraph without line breaks." }, { id: "B", text: "Write 420 words to show extra vocabulary." }, { id: "C", text: "Write 4 clear paragraphs (~240 words total) with topic sentences, specific real-world examples, and a balanced concession." }, { id: "D", text: "Repeat the essay prompt sentence twice in the intro and twice in the conclusion." }] }
      ]
    },
    {
      skillId: "reading-collocation-fib",
      order: 8,
      title: "Reading FIB: Collocations & Grammar Fit",
      nepaliTitle: "Reading FIB: उपयुक्त शब्द-जोडी र व्याकरण संकेत",
      audioClipId: "teach-ne-reading-collocation-fib",
      makingMode: "ahead",
      durationSec: 28,
      whatItMattersNepali: "Reading FIB ले Reading र Writing दुवै बढाउँछ। शब्दको अर्थ मात्र होइन, सही collocation र पछाडिको preposition जाँच्नुहोस्।",
      englishKeyTerms: ["collocations", "preposition cues", "verb agreement", "active elimination"],
      scenes: [
        { id: "scene-reading-collocation-fib-1", startSec: 0, endSec: 9, headingNepali: "सही जोडी (Collocation) हेर्नुहोस्", headingEnglish: "Collocation vs Dictionary Meaning", layout: "split_compare", visualBlocks: [{ label: "Trap", value: "do a decision", tone: "warn" }, { label: "Collocation", value: "reach a decision", tone: "good", highlight: true }], captionNepali: "Collocation vs Dictionary Meaning बुझ्नुहोस्: सधैं स्वाभाविक जोडी 'reach a decision' छान्नुहोस्।", captionEnglish: "Even near-synonyms fail if they break academic collocation ('reach a decision', not 'do a decision')." },
        { id: "scene-reading-collocation-fib-2", startSec: 9, endSec: 19, headingNepali: "खाली ठाउँ वरपर ३ सेकेन्डको व्याकरण जाँच", headingEnglish: "3-Second Grammar Scan", layout: "flow_steps", visualBlocks: [{ label: "1. Part of Speech", value: "noun / verb / adj", tone: "neutral" }, { label: "Prep", value: "shield from", tone: "good", highlight: true }, { label: "3. Number", value: "singular -s / plural", tone: "good" }], captionNepali: "3-Second Grammar Scan गर्नुहोस्: part of speech, पछाडिको preposition र singular -s जाँच्नुहोस्।", captionEnglish: "Check three cues around every gap: part of speech, governed preposition ('shield...from'), and subject-verb agreement." },
        { id: "scene-reading-collocation-fib-3", startSec: 19, endSec: 28, headingNepali: "सबै शब्द राखेर पूरै वाक्य पढ्नुहोस्", headingEnglish: "Read Full Clause Flow", layout: "highlight_text", visualBlocks: [{ label: "Contrast", value: "yet / while", tone: "good", highlight: true }, { label: "Tip", value: "eliminate 2 mismatches", tone: "neutral" }], captionNepali: "contrast words (yet/while) हेरेर असम्भव विकल्प हटाउनुहोस्।", captionEnglish: "Spot contrast cues ('yet', 'whereas') so you never pick an opposite-polarity verb, then eliminate grammatical mismatches first." }
      ],
      masteryChecks: [
        { id: "ne-reading-collocation-fib-c1", difficulty: "foundation", proof: "apply", promptNepali: "खाली ठाउँको पछाडि 'from severe heat' भएको वाक्यमा कुन शब्द मिल्छ?", promptEnglish: "Choose the verb that fits both collocation and the preposition 'from':", stimulus: "Controlled autumn burns help ___ mature timber trunks from severe heat.", options: [{ id: "A", text: "expose" }, { id: "B", text: "shield" }, { id: "C", text: "hesitate" }, { id: "D", text: "comply" }] },
        { id: "ne-reading-collocation-fib-c2", difficulty: "matched", proof: "resist", promptNepali: "'financially ___' मा कुन विशेषण उपयुक्त academic collocation बन्छ?", promptEnglish: "Which adjective completes the standard academic collocation 'financially ___'?", stimulus: "Extending high-voltage lines across alpine passes often proves financially ___.", options: [{ id: "A", text: "courteous" }, { id: "B", text: "edible" }, { id: "C", text: "prohibitive" }, { id: "D", text: "fragile" }] }
      ]
    },
    {
      skillId: "reading-discourse-reorder",
      order: 9,
      title: "Reorder Paragraphs: Adjacent Pairs & Pronoun Links",
      nepaliTitle: "Reorder Paragraphs: मुख्य वाक्य र सर्वनाम शृङ्खला",
      audioClipId: "teach-ne-reading-discourse-reorder",
      makingMode: "ahead",
      durationSec: 28,
      whatItMattersNepali: "Reorder Paragraphs मा अंक सही जोडिएका जोडी (adjacent pairs) मा पाइन्छ। सर्वनाम ('This', 'These') कहिल्यै पहिलो हुँदैन।",
      englishKeyTerms: ["adjacent pairs", "standalone topic", "pronoun anchors", "cause-effect chain"],
      scenes: [
        { id: "scene-reading-discourse-reorder-1", startSec: 0, endSec: 9, headingNepali: "अंक कसरी गनिन्छ? Adjacent Pair नियम", headingEnglish: "Adjacent Pair Scoring", layout: "split_compare", visualBlocks: [{ label: "Trap", value: "Unresolved 'This shift'", tone: "warn" }, { label: "Scoring", value: "+1 per pair", tone: "good", highlight: true }], captionNepali: "Adjacent Pair Scoring बुझ्नुहोस्: हरेक सही जोडीले +1 per pair दिन्छ।", captionEnglish: "Reorder Paragraphs awards +1 for every consecutive pair (A->B, B->C, C->D); never place an unresolved 'This/These' ahead of its noun." },
        { id: "scene-reading-discourse-reorder-2", startSec: 9, endSec: 19, headingNepali: "सर्वनाम र परिभाषिक क्रम जोड्ने ३ कडी", headingEnglish: "3 Cohesion Anchors", layout: "flow_steps", visualBlocks: [{ label: "Anchor 1", value: "Standalone opener", tone: "neutral" }, { label: "Anchor 2", value: "Noun -> These/This", tone: "good", highlight: true }, { label: "Anchor 3", value: "Problem -> Solution", tone: "good" }], captionNepali: "3 Cohesion Anchors खोज्नुहोस्: Standalone opener, Noun -> These/This लिंक र Problem -> Solution।", captionEnglish: "Lock the standalone opener first, then snap Noun -> This/These pairs and Problem -> Solution transitions together." },
        { id: "scene-reading-discourse-reorder-3", startSec: 19, endSec: 28, headingNepali: "पक्का जोडी बनाउनुहोस्", headingEnglish: "Lock Sure Pairs First", layout: "highlight_text", visualBlocks: [{ label: "Clue", value: "a facility -> the facility", tone: "good", highlight: true }, { label: "Close", value: "As a result / Outcome", tone: "neutral" }], captionNepali: "'a facility -> the facility' जस्ता जोडी र 'As a result' जोड्नुहोस्।", captionEnglish: "Even if unsure of the opener, locking two certain adjacent pairs (a->the, cause->As a result) secures 2/3 marks fast." }
      ],
      masteryChecks: [
        { id: "ne-reading-discourse-reorder-c1", difficulty: "foundation", proof: "resist", promptNepali: "कुन बाकस कहिल्यै अनुच्छेदको पहिलो वाक्य बन्न सक्दैन?", promptEnglish: "Which paragraph box CANNOT serve as the standalone opening sentence?", options: [{ id: "A", text: "Cold-chain storage rooms dramatically reduce vegetable spoilage across highland farming districts." }, { id: "B", text: "These facilities require steady electricity to hold temperatures near four degrees." }, { id: "C", text: "Retreating Himalayan glaciers have carved dozens of deep meltwater lakes." }, { id: "D", text: "Night-flying moths pollinate a large share of orchard crops after sunset." }] },
        { id: "ne-reading-discourse-reorder-c2", difficulty: "matched", proof: "apply", promptNepali: "सही क्रम A-B-C-D हुँदा C-D-A-B राखेमा कति अंक पाउनुहुन्छ?", promptEnglish: "If the canonical order is [A, B, C, D] and you submit [C, D, A, B], how many adjacent-pair marks do you earn?", options: [{ id: "A", text: "0 out of 3, because A is not in the first slot." }, { id: "B", text: "1 out of 3, because only B follows A." }, { id: "C", text: "2 out of 3, because both adjacent pairs (C->D) and (A->B) are preserved." }, { id: "D", text: "3 out of 3, because all four letters are present." }] }
      ]
    },
    {
      skillId: "listening-dictation-sst",
      order: 10,
      title: "Write from Dictation & SST: Endings & 50–70w",
      nepaliTitle: "WFD र SST: शब्द-अन्त्य शुद्धता र ५०–७० शब्द सारांश",
      audioClipId: "teach-ne-listening-dictation-sst",
      makingMode: "ahead",
      durationSec: 32,
      whatItMattersNepali: "Write from Dictation Listening र Writing को सबैभन्दा ठूलो अंक-चालक हो (+1 प्रति सही शब्द)। SST मा ५०–७० शब्द चाहिन्छ।",
      englishKeyTerms: ["+1 per word", "unstressed articles", "SST 50-70 words", "zero spelling slips"],
      scenes: [
        { id: "scene-listening-dictation-sst-1", startSec: 0, endSec: 10, headingNepali: "WFD मा अंक खसाउने साना शब्द र अन्त्य", headingEnglish: "Catch Articles & Endings", layout: "split_compare", visualBlocks: [{ label: "Missed", value: "planners -> planer", tone: "warn" }, { label: "Scoring", value: "+1 per word", tone: "good", highlight: true }], captionNepali: "Catch Articles & Endings ध्यान दिनुहोस्: 'the/a' र '-s/-ed' हिज्जे शुद्ध राख्नुहोस्।", captionEnglish: "Write from Dictation awards +1 per exact word in sequence; tiny slips like 'planers' for 'planners' or missing 'the' cost points." },
        { id: "scene-listening-dictation-sst-2", startSec: 10, endSec: 21, headingNepali: "सुन्ने र टाइप गर्ने ३-चरण लय (WFD)", headingEnglish: "Chunk-Write-Verify WFD", layout: "flow_steps", visualBlocks: [{ label: "Listen", value: "Hold meaning", tone: "neutral" }, { label: "Type", value: "Spell words", tone: "neutral" }, { label: "Audit", value: "the/a, -s, -ed", tone: "good", highlight: true }], captionNepali: "Chunk-Write-Verify WFD: Listen, Type अनि the/a, -s, -ed जाँच्नुहोस्।", captionEnglish: "Hold the sentence meaning as you listen, type rapidly, then audit articles ('a/the'), plurals (-s), and tense (-ed) grammatically." },
        { id: "scene-listening-dictation-sst-3", startSec: 21, endSec: 32, headingNepali: "SST को सुनौलो नियम: ५०–७० शब्दमा सारांश", headingEnglish: "SST Word Target", layout: "chart_callout", visualBlocks: [{ label: "Target", value: "50-70 words", tone: "good", highlight: true }, { label: "Zero Out", value: "<40 or >100w", tone: "warn" }], captionNepali: "SST मा 50-70 words भित्र आफ्नै शब्दमा लेख्नुहोस्; <40 or >100w ले ० अंक हुन्छ।", captionEnglish: "Keep Summarize Spoken Text inside 50–70 words for full 2/2 Form (<40 or >100 zeroes the item) with zero verbatim shorthand." }
      ],
      masteryChecks: [
        { id: "ne-listening-dictation-sst-c1", difficulty: "foundation", proof: "apply", promptNepali: "'Municipal planers revised transit timetable' टाइप गर्दा कुन नतिजा हुन्छ?", promptEnglish: "In Write from Dictation, what is the score if you type 'Municipal planers revised transit timetable'?", stimulus: "Target (7 words): Municipal planners revised the transit timetable.", options: [{ id: "A", text: "4/6 marks, because 'planers' is a spelling near-miss (0) and 'the' is missing (0)." }, { id: "B", text: "6/6 marks, because the computer auto-corrects single-letter spelling typos." }, { id: "C", text: "0/6 marks, because missing 'the' zeroes out the whole sentence." }, { id: "D", text: "Negative -1 marking for each typo." }] },
        { id: "ne-listening-dictation-sst-c2", difficulty: "matched", proof: "resist", promptNepali: "टाइप गरिसकेपछि 'a / the' र '-s / -ed' जाँच्ने भरपर्दो व्याकरण जाँच कुन हो?", promptEnglish: "You thought you heard 'researcher examine fossil'. How does a 3-second grammar check catch the missing inflections?", options: [{ id: "A", text: "Leave 'researcher examine fossil' untouched because PTE ignores missing articles." }, { id: "B", text: "A countable singular noun like 'researcher' needs 'The researcher examined' or plural 'Researchers examined fossils'." }, { id: "C", text: "Add 5 extra synonyms at the end to increase word count." }, { id: "D", text: "Write everything in lowercase without punctuation." }] }
      ]
    }
  ];

  var OFFLINE_CHECK_KEYS = {
    "ne-read-aloud-c1": { right: "A", tip: "Always release plural -s/-ts endings clearly without stopping word by word.", fbOk: "सही! 'shifts' र 'flows' का अन्तिम आवाज र खण्डबद्ध लयले उच्च अंक दिन्छ।", fbBad: "गल्ती: '-s' वा लय बिग्रँदा ASR ले शब्द गलत सुन्छ र अंक कटौती हुन्छ।" },
    "ne-read-aloud-c2": { right: "B", tip: "Group words into natural 4–6 word meaning chunks with light stress on content words.", fbOk: "सही! मुख्य शब्दमा जोड र ४–६ शब्दको खण्ड चाहिन्छ।", fbBad: "गल्ती: शब्द-शब्द रोकिँदा Oral Fluency निकै कम हुन्छ।" },
    "ne-repeat-sentence-c1": { right: "A", tip: "Split long sentences into 3 natural thought chunks while keeping -s/-ed endings intact.", fbOk: "सही! तीनवटा अर्थपूर्ण खण्डमा विभाजन गर्दा दिमागले पूरा संरचना सम्झन्छ।", fbBad: "गल्ती: शब्द अलग-अलग रट्दा वा मौन बस्दा वाक्य छुट्छ।" },
    "ne-repeat-sentence-c2": { right: "C", tip: "Smooth forward flow beats hesitating or restarting when a single word slips.", fbOk: "सही! सहज लयमा बोल्दा राम्रो अंक सुरक्षित रहन्छ।", fbBad: "गल्ती: रोकिँदा र दोहोर्‍याउँदा Oral Fluency घट्छ।" },
    "ne-describe-retell-c1": { right: "B", tip: "Name the chart topic, compare the highest and lowest categories with numbers, and state one takeaway.", fbOk: "उत्कृष्ट! विषय, समय अवधि, र दुवै मुख्य प्रतिशत सिधै समेटिएको छ।", fbBad: "गल्ती: खाली टेम्प्लेटमा चार्टको विषय र वास्तविक अंक हुँदैन।" },
    "ne-describe-retell-c2": { right: "A", tip: "Use causal links ('because', 'therefore', 'leads to') to show how ideas connect.", fbOk: "सही! कारण-सम्बन्धले व्याख्यानको वास्तविक अर्थ देखाउँछ।", fbBad: "गल्ती: केवल noun list ले Content को पूर्ण अंक दिँदैन।" },
    "ne-summarize-group-discussion-c1": { right: "A", tip: "Name each speaker + action verb ('proposed', 'objected', 'bridged') + the final compromise.", fbOk: "उत्कृष्ट! तीनै वक्ताको नाम, असहमति र अन्तिम सहमति स्पष्ट छ।", fbBad: "गल्ती: एकल-वक्ता टेम्प्लेट बोल्दा Speaker Attribution गुम्छ।" },
    "ne-summarize-group-discussion-c2": { right: "B", tip: "Treat SGD as comparing 3 positions and stating the outcome, never as a 1-person lecture.", fbOk: "सही! कुन वक्ताले के तर्क राखे र केमा सहमति भयो भन्ने नै SGD को मूल मर्म हो।", fbBad: "गल्ती: SGD मा ३ वक्ताको दृष्टिकोण तुलना गर्नुपर्छ।" },
    "ne-respond-to-situation-c1": { right: "A", tip: "Match formal warmth to a professor, state facts honestly, and offer an immediate backup.", fbOk: "सही! औपचारिक तर स्वाभाविक सम्मान, इमानदार तथ्य र समाधान सबै छ।", fbBad: "गल्ती: निबन्धको टेम्प्लेट वा दोषारोपणले Pragmatic Tone बिग्रन्छ।" },
    "ne-respond-to-situation-c2": { right: "B", tip: "Adapt tone to your audience: warm & direct with peers, respectful & structured with supervisors.", fbOk: "सही! साथीसँग सहयोगात्मक र न्यानो बोलचाल चाहिन्छ।", fbBad: "गल्ती: सम्बन्धअनुसारको स्वाभाविक शैली प्रयोग गर्नुहोस्।" },
    "ne-summarize-written-text-c1": { right: "B", tip: "Never put a period in the middle of your SWT answer — 2 sentences = 0 total marks.", fbOk: "सही पहिचान! २ वटा वाक्य बनाएकाले Form ले ० अंक दिन्छ।", fbBad: "गल्ती: बीचमा पूर्णविराम भएको उत्तरले Form ० बनाउँछ।" },
    "ne-summarize-written-text-c2": { right: "C", tip: "Use 'Because / Although / While' to join problem + solution cleanly in 30–55 words.", fbOk: "उत्कृष्ट! एकै स्वच्छ वाक्यमा कारण र समाधान समेटियो।", fbBad: "गल्ती: ५–७५ शब्दको एकल पूर्ण वाक्य चाहिन्छ।" },
    "ne-write-essay-c1": { right: "B", tip: "Open directly with a specific thesis on the prompt topic — never use memorized cliché intros.", fbOk: "सही पहिचान! रटिएका टेम्प्लेटले Originality र Content अंक घटाउँछन्।", fbBad: "गल्ती: यो विषय-केन्द्रित मौलिक वाक्य हो।" },
    "ne-write-essay-c2": { right: "C", tip: "Aim for ~230–270 words across 4 paragraphs with concrete topic-specific reasoning.", fbOk: "उत्कृष्ट! ४ सन्तुलित अनुच्छेद र ठोस उदाहरणले उच्च अंक दिलाउँछ।", fbBad: "गल्ती: ४ अनुच्छेद र २००–३०० शब्दको सीमा अनिवार्य छ।" },
    "ne-reading-collocation-fib-c1": { right: "B", tip: "Check both the preposition after the object ('from') and positive/protective meaning.", fbOk: "सही! 'shield [object] from [threat]' ठ्याक्कै मिल्ने collocation हो।", fbBad: "गल्ती: 'from' र अर्थ दुवै मिल्ने शब्द 'shield' हो।" },
    "ne-reading-collocation-fib-c2": { right: "C", tip: "Pair adverbs like 'financially' with fixed academic adjectives ('financially prohibitive / viable').", fbOk: "सही! 'financially prohibitive' स्वाभाविक शैक्षिक जोडी हो।", fbBad: "गल्ती: लागतका लागि 'prohibitive' उपयुक्त collocation हो।" },
    "ne-reading-discourse-reorder-c1": { right: "B", tip: "Words like 'These facilities', 'This shift', or 'However' must follow their antecedent.", fbOk: "सही! 'These facilities' अघिल्लो वाक्य बिना आउँदैन।", fbBad: "गल्ती: स्वतन्त्र विषय परिचय वाक्य पहिलो बन्न सक्छ।" },
    "ne-reading-discourse-reorder-c2": { right: "C", tip: "Focus on linking locked 2-card pairs cleanly — every valid adjacent pair earns +1.", fbOk: "सही! (C,D) र (A,B) दुवै जोडी कायम रहेकाले २/३ अंक आउँछ।", fbBad: "गल्ती: PTE ले सँगै आएका जोडी (adjacent pairs) गन्छ।" },
    "ne-listening-dictation-sst-c1": { right: "A", tip: "Every exact word earns +1 in WFD; always double-check double letters ('planners') and articles ('the/a').", fbOk: "सही! हिज्जे बिग्रेको र छुटेको शब्दले अंक गुमाउँछन्।", fbBad: "गल्ती: WFD ले प्रत्येक ठ्याक्कै मिल्दो शब्दमा +1 अंक दिन्छ।" },
    "ne-listening-dictation-sst-c2": { right: "B", tip: "Audit every typed WFD sentence for singular/plural agreement and articles before clicking Next.", fbOk: "सही! व्याकरण जाँच्दा छुटेका 'the', '-s' वा '-ed' तुरुन्तै पत्ता लाग्छन्।", fbBad: "गल्ती: एकवचन/बहुवचन agreement बिना वाक्य अशुद्ध हुन्छ।" }
  };

  function buildOfflineGuidedCourseFallback(ctx) {
    var rootSkills = getRootIntelligenceSkills(ctx);
    var byNode = {};
    for (var i = 0; i < rootSkills.length; i++) {
      if (rootSkills[i] && rootSkills[i].node) byNode[rootSkills[i].node] = rootSkills[i];
    }
    var topics = OFFLINE_NEPALI_CURRICULUM.map(function (t) {
      var sk = byNode[t.skillId] || null;
      var mastered = Boolean(sk && (sk.isHeld || sk.status === "learned" || Number(sk.mastery || 0) >= 0.8));
      return Object.assign({}, t, {
        standing: (sk && sk.standing) || "new",
        masteryPct: sk ? Math.round((Number(sk.mastery) || 0) * 100) : 0,
        passesOnTopic: mastered ? 2 : 0,
        requiredPasses: 2,
        mastered: mastered,
        nextCheckId: t.masteryChecks[0] ? t.masteryChecks[0].id : null,
      });
    });
    var recTopic = null;
    for (var j = 0; j < topics.length; j++) {
      if (!topics[j].mastered) { recTopic = topics[j]; break; }
    }
    return {
      _isOfflineFallback: true,
      learnerId: getLearnerId(ctx),
      currentRecommendedSkillId: (recTopic && recTopic.skillId) || "read-aloud",
      completedCount: topics.filter(function (x) { return x.mastered; }).length,
      totalTopics: topics.length,
      topics: topics,
    };
  }

  function evaluateOfflineGuidedTurnFallback(ui, topic, check, selectedOptionId) {
    var key = OFFLINE_CHECK_KEYS[check.id] || { right: "A", tip: "Apply the core PTE rule shown in the lesson.", fbOk: "सही उत्तर!", fbBad: "यो विकल्प PTE नियमसँग मिल्दैन।" };
    var sel = String(selectedOptionId || "A").toUpperCase();
    var correct = sel === key.right;
    var chosenOpt = (check.options || []).filter(function (o) { return o.id === sel; })[0] || check.options[0];
    var rightOpt = (check.options || []).filter(function (o) { return o.id === key.right; })[0] || check.options[0];
    var prevPasses = Number(topic.passesOnTopic || 0);
    var passesOnTopic = correct ? Math.min(2, prevPasses + 1) : prevPasses;
    var topicMastered = passesOnTopic >= 2;
    var checks = topic.masteryChecks || [];
    var idx = checks.findIndex(function (c) { return c.id === check.id; });
    var nextCheckId = !correct
      ? check.id
      : topicMastered
        ? null
        : (checks[(idx + 1) % checks.length] && checks[(idx + 1) % checks.length].id) || check.id;
    var tList = (ui.guidedCourse && ui.guidedCourse.topics) || [];
    var tIdx = tList.findIndex(function (t) { return t.skillId === topic.skillId; });
    var nextTopic = tList.find(function (t, i) { return i > tIdx && !t.mastered; }) || tList.find(function (t) { return t.skillId !== topic.skillId && !t.mastered; }) || tList[(tIdx + 1) % Math.max(1, tList.length)];
    var nextSkillId = nextTopic ? nextTopic.skillId : "repeat-sentence";
    var repairFilm = correct ? null : {
      skillId: topic.skillId,
      checkId: check.id,
      makingMode: "on_answer",
      misconceptionId: null,
      titleNepali: "व्यक्तिगत सुधार भिडियो: " + topic.nepaliTitle,
      titleEnglish: "Personal Repair: " + topic.title,
      learnerChoiceText: chosenOpt ? chosenOpt.text : "",
      rightChoiceText: rightOpt ? rightOpt.text : "",
      explanationNepali: key.fbBad + " सही उत्तर (" + key.right + "): " + (rightOpt ? rightOpt.text : ""),
      nepaliVoiceScript: key.fbBad + " सही उत्तर " + key.right + " छान्नुहोस्।",
      durationSec: 18,
      canvasSize: { width: 640, height: 360 },
      scenes: [
        {
          id: "repair-" + topic.skillId + "-s1",
          width: 640,
          height: 360,
          startSec: 0,
          endSec: 9,
          layout: "split_compare",
          headingNepali: "तपाईंको उत्तर र सही तरिका बीच तुलना",
          headingEnglish: "Choice vs Rule",
          visualBlocks: [
            { label: "तपाईंको उत्तर", value: chosenOpt ? chosenOpt.text : sel, tone: "warn", highlight: false },
            { label: "सही तरिका", value: rightOpt ? rightOpt.text : key.right, tone: "good", highlight: true }
          ],
          captionNepali: key.fbBad,
          captionEnglish: "Compare your choice (" + sel + ") with Fix " + key.right + "."
        },
        {
          id: "repair-" + topic.skillId + "-s2",
          width: 640,
          height: 360,
          startSec: 9,
          endSec: 18,
          layout: "flow_steps",
          headingNepali: "तुरुन्त सुधार सूत्र — फेरि प्रयास गर्नुहोस्",
          headingEnglish: "Quick Repair Action",
          visualBlocks: [
            { label: "Rule", value: (topic.englishKeyTerms && topic.englishKeyTerms[0]) || "PTE Rule", tone: "good", highlight: true },
            { label: "Retry", value: "Check again", tone: "neutral", highlight: false }
          ],
          captionNepali: "यो नियम लगाएर फेरि जाँच प्रयास गर्नुहोस्।",
          captionEnglish: key.tip
        }
      ]
    };
    return {
      skillId: topic.skillId,
      checkId: check.id,
      correct: correct,
      selectedOptionId: sel,
      rightOptionId: key.right,
      misconceptionId: null,
      explanationNepali: correct ? key.fbOk : key.fbBad,
      feedbackNepali: correct ? key.fbOk : key.fbBad,
      tipEnglish: key.tip,
      passesOnTopic: passesOnTopic,
      requiredPasses: 2,
      topicMastered: topicMastered,
      nextCheckId: nextCheckId,
      nextTopicSkillId: topicMastered ? nextSkillId : null,
      recommendedNextSkillId: nextSkillId,
      repairFilm: repairFilm,
      xpAwarded: correct ? 25 : 5,
    };
  }

  var ADAPTIVE_FALLBACK_ORDER = [
    { sessionId: "read-aloud", title: "Read Aloud", skillLabel: "Speaking · Pronunciation", focusSkill: "speaking", estimatedSec: 90, itemId: "ra-microgrids", itemTitle: "Microgrids & Energy", whyPicked: "Targets final consonant clarity (-s/-ed) for fast Speaking & Reading lift." },
    { sessionId: "write-from-dictation", title: "Write from Dictation", skillLabel: "Listening & Writing · Accuracy", focusSkill: "listening", estimatedSec: 65, itemId: "wfd-1", itemTitle: "Academic Dictation", whyPicked: "High-ROI word-by-word Listening & Writing accuracy check." },
    { sessionId: "fill-in-blanks", title: "Reading Fill in the Blanks", skillLabel: "Reading · Collocations", focusSkill: "reading", estimatedSec: 95, itemId: "fib-1", itemTitle: "Collocation Cloze", whyPicked: "Sharpens academic collocations & post-blank prepositions." },
    { sessionId: "repeat-sentence", title: "Repeat Sentence", skillLabel: "Speaking & Listening · Memory", focusSkill: "speaking", estimatedSec: 60, itemId: "rs-1", itemTitle: "Sentence Span", whyPicked: "Builds 3-chunk auditory recall and crisp endings." },
    { sessionId: "summarize-written-text", title: "Summarize Written Text", skillLabel: "Writing & Reading · Synthesis", focusSkill: "writing", estimatedSec: 150, itemId: "swt-1", itemTitle: "Single-Sentence Synthesis", whyPicked: "Locks 1-sentence 5–75w structure without copy-paste." },
    { sessionId: "reorder-paragraphs", title: "Reorder Paragraphs", skillLabel: "Reading · Cohesion Flow", focusSkill: "reading", estimatedSec: 105, itemId: "rop-1", itemTitle: "Cohesion Chain", whyPicked: "Practices adjacent-pair pronoun links." },
    { sessionId: "describe-image", title: "Describe Image", skillLabel: "Speaking · Chart Fluency", focusSkill: "speaking", estimatedSec: 110, itemId: "di-1", itemTitle: "Data Chart Summary", whyPicked: "Replaces filler templates with real figures & comparisons." },
    { sessionId: "write-essay", title: "Write Essay", skillLabel: "Writing · Original Argument", focusSkill: "writing", estimatedSec: 210, itemId: "essay-1", itemTitle: "Original Essay", whyPicked: "Tests 4-paragraph 200–300w original reasoning." },
  ];

  function buildOfflineAdaptiveNextFallback(mode, excludeRecentIds, lastSessionId) {
    var ex = excludeRecentIds || [];
    if (mode === "sprint_10m") {
      var sprintItems = ADAPTIVE_FALLBACK_ORDER.slice(0, 6).map(function (it, i) {
        return Object.assign({ itemIndex: 0, difficultyTier: "matched" }, it, { itemIndex: i === 0 ? 0 : 0 });
      });
      return {
        mode: "sprint_10m",
        sprintId: "sprint-10m-local",
        targetMinutes: 10,
        estimatedMinutes: 9,
        summary: "6 balanced adaptive tasks (~9 min) across Speaking, Listening, Reading, and Writing.",
        focusSkills: ["speaking", "listening", "reading", "writing"],
        items: sprintItems,
      };
    }
    var cand = ADAPTIVE_FALLBACK_ORDER.filter(function (it) {
      return ex.indexOf(it.itemId) === -1 && it.sessionId !== lastSessionId;
    });
    if (!cand.length) {
      cand = ADAPTIVE_FALLBACK_ORDER.filter(function (it) { return it.sessionId !== lastSessionId; });
    }
    var chosen = cand[0] || ADAPTIVE_FALLBACK_ORDER[0];
    return {
      mode: "unlimited",
      nextItem: Object.assign({ itemIndex: 0, difficultyTier: "matched", reasonTag: "skill_gap" }, chosen),
    };
  }

  /* --------------------------------------------------------------------------
   * ADAPTIVE AI FEED & 10-MIN SMART SPRINT RUNNERS
   * -------------------------------------------------------------------------- */
  function applyAdaptiveItemToWorkspaceState(ui, item) {
    if (!ui || !item) return;
    var sid = normalizeSessionId(item.sessionId) || item.sessionId;
    var idx = Number(item.itemIndex);
    var safeIdx = isFinite(idx) && idx >= 0 ? idx : 0;
    if (sid === "read-aloud") {
      ui.raPassageId = item.itemId || null;
      ui.raIndex = 0;
      ui.raResult = null;
      ui.raRec = null;
      ui.raSelectedWordIdx = null;
    } else if (sid === "repeat-sentence") {
      ui.rsFilterCount = "all";
      ui.rsIndex = safeIdx;
      ui.rsResult = null;
      ui.rsRec = null;
      ui.rsTyped = "";
      ui.rsRevealChunks = false;
    } else if (sid === "answer-short-question") {
      ui.asqIndex = safeIdx;
      ui.asqResult = null;
      ui.asqRec = null;
      ui.asqTyped = "";
      ui.asqRevealQuestion = false;
    } else if (sid === "describe-image") {
      ui.diIndex = safeIdx;
      ui.diResult = null;
      ui.diRec = null;
      ui.diTyped = "";
    } else if (sid === "retell-lecture") {
      ui.rlIndex = safeIdx;
      ui.rlResult = null;
      ui.rlRec = null;
      ui.rlTyped = "";
    } else if (sid === "summarize-group-discussion") {
      ui.sgdIndex = safeIdx;
      ui.sgdResult = null;
      ui.sgdRec = null;
      ui.sgdTyped = "";
    } else if (sid === "respond-to-situation") {
      ui.rtsIndex = safeIdx;
      ui.rtsResult = null;
      ui.rtsRec = null;
      ui.rtsTyped = "";
    } else if (sid === "write-from-dictation") {
      ui.wfdIndex = safeIdx;
      ui.wfdResult = null;
      ui.wfdTyped = "";
    } else if (sid === "summarize-spoken-text") {
      ui.sstIndex = safeIdx;
      ui.sstResult = null;
      ui.sstText = "";
    } else if (sid === "fill-in-blanks") {
      ui.fibIndex = safeIdx;
      ui.fibOpenBlank = null;
      if (item.itemId) {
        if (ui.fibAnswers) delete ui.fibAnswers[item.itemId];
        if (ui.fibStates) delete ui.fibStates[item.itemId];
        if (ui.fibCompletedLessons) delete ui.fibCompletedLessons[item.itemId];
      }
    } else if (sid === "reorder-paragraphs") {
      ui.ropIndex = safeIdx;
      ui.ropResult = null;
    } else if (sid === "summarize-written-text") {
      ui.swtIndex = safeIdx;
      ui.swtResult = null;
      ui.swtText = "";
    } else if (sid === "write-essay") {
      ui.essayIndex = safeIdx;
      ui.essayResult = null;
      ui.essayText = "";
    }
  }

  function replaceLearnHashSilently(subpath) {
    try {
      var targetHash = subpath ? ("#/learn/" + subpath) : "#/learn";
      if (global.location && global.location.hash !== targetHash) {
        if (global.history && typeof global.history.replaceState === "function") {
          global.history.replaceState(null, "", targetHash);
        }
      }
    } catch (_) {}
  }

  async function fetchAdaptiveNext(ctx, payload) {
    try {
      return await apiCall(ctx, "/api/learn/adaptive-next", Object.assign({
        learnerId: getLearnerId(ctx),
      }, payload || {}));
    } catch (err) {
      if (err && typeof err.status === "number" && err.status >= 400 && err.status < 500) {
        throw err;
      }
      return buildOfflineAdaptiveNextFallback(
        payload && payload.mode,
        payload && payload.excludeRecentIds,
        payload && payload.lastSessionId
      );
    }
  }

  async function startAdaptiveFeed(container, ctx) {
    if (!container) return;
    stopActiveAudioAndRecording();
    var ui = ensureLearnUiState(ctx);
    ui.learnHubMode = "practice";

    container.innerHTML =
      '<div class="session-workspace">' +
        '<div class="card" style="display:flex;align-items:center;gap:12px">' +
          '<span class="spinner spinner-lg" aria-hidden="true"></span>' +
          '<div><strong>Picking your next AI adaptive task...</strong><div class="muted" style="font-size:13px">Checking due reviews, skill gaps, and mistake bank.</div></div>' +
        '</div>' +
      '</div>';

    var data = await fetchAdaptiveNext(ctx, { mode: "unlimited", excludeRecentIds: [], lastSessionId: null });
    var nextItem = (data && data.nextItem) || buildOfflineAdaptiveNextFallback("unlimited").nextItem;
    var sid = normalizeSessionId(nextItem.sessionId) || "read-aloud";
    ui.adaptiveFeed = {
      active: true,
      mode: "unlimited",
      taskNumber: 1,
      currentItem: Object.assign({}, nextItem, { sessionId: sid }),
      nextPreviewTitle: null,
      excludeRecentIds: nextItem.itemId ? [nextItem.itemId] : [],
      lastSessionId: sid,
      scoredCurrent: false,
      completedItems: [],
      startedAtMs: Date.now(),
      sprintComplete: false,
    };
    applyAdaptiveItemToWorkspaceState(ui, ui.adaptiveFeed.currentItem);
    if (ctx && ctx.state) {
      ctx.state.activeLearnSession = sid;
      ctx.state.activeLearnSubroute = null;
    }
    replaceLearnHashSilently(sid);
    return renderSession(container, ctx, sid);
  }

  async function startAdaptiveSprint(container, ctx, targetMinutes) {
    if (!container) return;
    stopActiveAudioAndRecording();
    var ui = ensureLearnUiState(ctx);
    ui.learnHubMode = "practice";

    container.innerHTML =
      '<div class="session-workspace">' +
        '<div class="card" style="display:flex;align-items:center;gap:12px">' +
          '<span class="spinner spinner-lg" aria-hidden="true"></span>' +
          '<div><strong>Building your 10-Min Smart Sprint...</strong><div class="muted" style="font-size:13px">Interleaving Speaking, Writing, Reading, and Listening items.</div></div>' +
        '</div>' +
      '</div>';

    var data = await fetchAdaptiveNext(ctx, { mode: "sprint_10m", targetMinutes: Number(targetMinutes) || 10 });
    var items = Array.isArray(data && data.items) && data.items.length
      ? data.items
      : buildOfflineAdaptiveNextFallback("sprint_10m").items;
    var first = items[0];
    var firstSid = normalizeSessionId(first.sessionId) || "read-aloud";
    ui.adaptiveFeed = {
      active: true,
      mode: "sprint_10m",
      sprintId: (data && data.sprintId) || "sprint-10m",
      targetMinutes: (data && data.targetMinutes) || 10,
      estimatedMinutes: (data && data.estimatedMinutes) || 10,
      summary: (data && data.summary) || "",
      focusSkills: (data && data.focusSkills) || [],
      queue: items,
      index: 0,
      currentItem: Object.assign({}, first, { sessionId: firstSid }),
      scoredCurrent: false,
      completedItems: [],
      startedAtMs: Date.now(),
      sprintComplete: false,
    };
    applyAdaptiveItemToWorkspaceState(ui, ui.adaptiveFeed.currentItem);
    if (ctx && ctx.state) {
      ctx.state.activeLearnSession = firstSid;
      ctx.state.activeLearnSubroute = null;
    }
    replaceLearnHashSilently(firstSid);
    return renderSession(container, ctx, firstSid);
  }

  function renderSprintCompleteCard(container, ctx, feed) {
    stopActiveAudioAndRecording();
    var ui = ensureLearnUiState(ctx);
    if (ctx && ctx.state) {
      ctx.state.activeLearnSession = null;
      ctx.state.activeLearnSubroute = "practice";
    }
    replaceLearnHashSilently("practice");

    var completed = Array.isArray(feed && feed.completedItems) ? feed.completedItems : [];
    var totalItems = (feed && feed.queue && feed.queue.length) || completed.length || 6;
    var doneCount = completed.length || totalItems;
    var xpSum = completed.reduce(function (acc, it) { return acc + (Number(it && it.xpAwarded) || 0); }, 0);
    if (xpSum <= 0) xpSum = doneCount * 35;
    var elapsedSec = Math.max(30, Math.round((Date.now() - ((feed && feed.startedAtMs) || Date.now())) / 1000));
    var skillNames = (feed && Array.isArray(feed.focusSkills) && feed.focusSkills.length
      ? feed.focusSkills
      : ["speaking", "writing", "reading", "listening"]
    ).map(function (sk) {
      return sk.charAt(0).toUpperCase() + sk.slice(1);
    });

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1 class="page-title">Learn</h1>' +
          '<p class="page-sub">Smart Sprint summary &amp; next adaptive step.</p>' +
        '</div>' +
      '</div>' +
      '<section class="sprint-complete-card" aria-label="10-Min Smart Sprint Complete">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">' +
          '<span class="chip chip-ok">Sprint Complete</span>' +
          '<span class="chip chip-gold">+' + xpSum + ' XP</span>' +
        '</div>' +
        '<h2 style="margin:0;font-family:var(--font-display);font-size:24px;font-weight:800;color:var(--ink)">10-Min Smart Sprint Complete</h2>' +
        '<p class="muted" style="margin:0;font-size:14.5px">' + esc((feed && feed.summary) || ("Finished " + doneCount + " adaptive tasks across balanced PTE skills.")) + '</p>' +
        '<div class="sprint-complete-stats">' +
          '<span class="sprint-stat-pill">Tasks: ' + doneCount + ' / ' + totalItems + '</span>' +
          '<span class="sprint-stat-pill">Total XP: +' + xpSum + ' XP</span>' +
          '<span class="sprint-stat-pill">Time: ' + fmtMediaSec(elapsedSec) + '</span>' +
          '<span class="sprint-stat-pill">Skills: ' + esc(skillNames.join(", ")) + '</span>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:10px;padding-top:8px">' +
          '<button type="button" class="btn btn-primary" id="btnSprintToUnlimited">Start Unlimited Feed ' + svgIcon("arrowRight") + '</button>' +
          '<button type="button" class="btn btn-secondary" id="btnSprintBackPractice">Back to Practice</button>' +
        '</div>' +
      '</section>';

    var unlBtn = container.querySelector("#btnSprintToUnlimited");
    if (unlBtn) {
      unlBtn.addEventListener("click", function () {
        startAdaptiveFeed(container, ctx);
      });
    }
    var backBtn = container.querySelector("#btnSprintBackPractice");
    if (backBtn) {
      backBtn.addEventListener("click", function () {
        ui.adaptiveFeed = null;
        ui.learnHubMode = "practice";
        navigateToLearnHub(container, ctx);
      });
    }
  }

  async function advanceAdaptiveFeed(container, ctx, triggerBtn) {
    var ui = ensureLearnUiState(ctx);
    var feed = ui.adaptiveFeed;
    if (!feed || !feed.active) {
      ui.learnHubMode = "practice";
      return navigateToLearnHub(container, ctx);
    }
    stopActiveAudioAndRecording();

    if (feed.mode === "sprint_10m") {
      feed.index = (feed.index || 0) + 1;
      var queue = Array.isArray(feed.queue) ? feed.queue : [];
      if (feed.index >= queue.length) {
        feed.active = false;
        feed.sprintComplete = true;
        renderSprintCompleteCard(container, ctx, feed);
        return;
      }
      var nextSprintItem = queue[feed.index];
      var nextSid = normalizeSessionId(nextSprintItem.sessionId) || "read-aloud";
      feed.currentItem = Object.assign({}, nextSprintItem, { sessionId: nextSid });
      feed.scoredCurrent = false;
      applyAdaptiveItemToWorkspaceState(ui, feed.currentItem);
      if (ctx && ctx.state) {
        ctx.state.activeLearnSession = nextSid;
        ctx.state.activeLearnSubroute = null;
      }
      replaceLearnHashSilently(nextSid);
      return renderSession(container, ctx, nextSid);
    }

    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = "Loading next AI task\u2026";
    }
    try {
      var data = await fetchAdaptiveNext(ctx, {
        mode: "unlimited",
        excludeRecentIds: Array.isArray(feed.excludeRecentIds) ? feed.excludeRecentIds : [],
        lastSessionId: feed.lastSessionId || (feed.currentItem && feed.currentItem.sessionId) || null,
      });
      var nextItem = (data && data.nextItem) || buildOfflineAdaptiveNextFallback("unlimited", feed.excludeRecentIds, feed.lastSessionId).nextItem;
      var chosenSid = normalizeSessionId(nextItem.sessionId) || "read-aloud";
      feed.taskNumber = (feed.taskNumber || 1) + 1;
      feed.currentItem = Object.assign({}, nextItem, { sessionId: chosenSid });
      feed.lastSessionId = chosenSid;
      feed.scoredCurrent = false;
      if (!Array.isArray(feed.excludeRecentIds)) feed.excludeRecentIds = [];
      if (nextItem.itemId && feed.excludeRecentIds.indexOf(nextItem.itemId) === -1) {
        feed.excludeRecentIds.push(nextItem.itemId);
        if (feed.excludeRecentIds.length > 24) feed.excludeRecentIds = feed.excludeRecentIds.slice(-24);
      }
      applyAdaptiveItemToWorkspaceState(ui, feed.currentItem);
      if (ctx && ctx.state) {
        ctx.state.activeLearnSession = chosenSid;
        ctx.state.activeLearnSubroute = null;
      }
      replaceLearnHashSilently(chosenSid);
      return renderSession(container, ctx, chosenSid);
    } catch (err) {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = getAdaptiveNextButtonLabel(ctx, ui);
      }
      callToast(ctx, (err && err.message) || "Could not load next adaptive task.", "error");
    }
  }

  /* --------------------------------------------------------------------------
   * TWO-MODE LEARN HUB (#/learn): Mode 1 Guided Nepali Course + Mode 2 Practice & AI Feed
   * -------------------------------------------------------------------------- */
  function renderLearnModeBarHtml(mode) {
    var isGuided = mode !== "practice";
    return (
      '<div class="learn-mode-bar">' +
        '<div class="learn-mode-tabs" role="tablist" aria-label="Learn modes">' +
          '<button type="button" role="tab" class="learn-mode-tab' + (isGuided ? " active" : "") + '" data-learn-mode="guided" aria-selected="' + (isGuided ? "true" : "false") + '">Guided Nepali Course</button>' +
          '<button type="button" role="tab" class="learn-mode-tab' + (!isGuided ? " active" : "") + '" data-learn-mode="practice" aria-selected="' + (!isGuided ? "true" : "false") + '">Practice &amp; AI Feed</button>' +
        '</div>' +
      '</div>'
    );
  }

  function wireLearnModeTabs(container, ctx) {
    var ui = ensureLearnUiState(ctx);
    var state = (ctx && ctx.state) || {};
    Array.prototype.forEach.call(container.querySelectorAll(".learn-mode-tab"), function (tab) {
      tab.addEventListener("click", function () {
        var nextMode = tab.getAttribute("data-learn-mode") === "practice" ? "practice" : "guided";
        if (ui.learnHubMode === nextMode) return;
        ui.learnHubMode = nextMode;
        ui.adaptiveFeed = null;
        if (nextMode === "practice") {
          ui.guidedRepairFilm = null;
        }
        var nextSub = nextMode === "guided" ? "course" : "practice";
        state.activeLearnSession = null;
        state.activeLearnSubroute = nextSub;
        replaceLearnHashSilently(nextSub);
        renderLearnHub(container, ctx);
      });
    });
  }

  function renderNvSceneBoardHtml(scene, activeVideo, isRepair, showEnTerms) {
    var blocks = Array.isArray(scene && scene.visualBlocks) ? scene.visualBlocks : [];
    var layout = (scene && scene.layout) || "split_compare";
    var bodyHtml = "";

    if (layout === "split_compare") {
      bodyHtml =
        '<div class="nv-layout-split">' +
          blocks.map(function (b, bIdx) {
            var isWarn = b.tone === "warn" || (isRepair && bIdx === 0 && b.tone !== "good");
            var isGood = b.tone === "good" || (isRepair && bIdx === 1 && b.tone !== "warn");
            var toneCls = isWarn ? " nv-tone-warn" : isGood ? " nv-tone-good" : "";
            var hlCls = b.highlight ? " is-highlighted" : "";
            var lbl = isRepair
              ? (isWarn ? "तपाईंको उत्तर" : "सही तरिका") + (b.label && b.label !== "तपाईंको उत्तर" && b.label !== "सही तरिका" ? " (" + b.label + ")" : "")
              : (b.label || "");
            var valText = b.value || "";
            if (isRepair && isWarn && activeVideo && activeVideo.learnerChoiceText && valText.length < 18) {
              valText = activeVideo.learnerChoiceText;
            } else if (isRepair && isGood && activeVideo && activeVideo.rightChoiceText && valText.length < 18) {
              valText = activeVideo.rightChoiceText;
            }
            return (
              '<div class="nv-block' + toneCls + hlCls + '">' +
                '<span class="nv-block-label">' + esc(lbl) + '</span>' +
                '<div class="nv-block-val">' + esc(valText) + '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>';
    } else if (layout === "flow_steps") {
      bodyHtml =
        '<div class="nv-layout-steps">' +
          blocks.map(function (b) {
            var toneCls = b.tone === "warn" ? " nv-tone-warn" : b.tone === "good" ? " nv-tone-good" : "";
            var hlCls = b.highlight ? " is-highlighted" : "";
            return (
              '<div class="nv-step-card' + toneCls + hlCls + '">' +
                '<span class="nv-block-label">' + esc(b.label || "") + '</span>' +
                '<div class="nv-block-val">' + esc(b.value || "") + '</div>' +
              '</div>'
            );
          }).join("") +
        '</div>';
    } else if (layout === "chart_callout") {
      var barRowsHtml = blocks.map(function (b, idx) {
        var isWarn = b.tone === "warn";
        var isGood = b.tone === "good";
        var pct = isGood ? 86 : isWarn ? 34 : (62 - idx * 10);
        return (
          '<div class="nv-chart-bar-row">' +
            '<div class="nv-chart-bar-meta"><span>' + esc(b.label || "") + '</span><strong>' + esc(b.value || "") + '</strong></div>' +
            '<div class="nv-chart-bar-track"><div class="nv-chart-bar-fill' + (isGood ? " is-good" : isWarn ? " is-warn" : "") + '" style="width:' + clamp(pct, 18, 96) + '%"></div></div>' +
          '</div>'
        );
      }).join("");
      var calloutsHtml = blocks.map(function (b) {
        var toneCls = b.tone === "warn" ? " nv-tone-warn" : b.tone === "good" ? " nv-tone-good" : "";
        var hlCls = b.highlight ? " is-highlighted" : "";
        return (
          '<div class="nv-block' + toneCls + hlCls + '">' +
            '<span class="nv-block-label">' + esc(b.label || "") + '</span>' +
            '<div class="nv-block-val">' + esc(b.value || "") + '</div>' +
          '</div>'
        );
      }).join("");
      bodyHtml =
        '<div class="nv-layout-chart">' +
          '<div class="nv-chart-bars">' + barRowsHtml + '</div>' +
          '<div class="nv-callout-stack">' + calloutsHtml + '</div>' +
        '</div>';
    } else {
      // highlight_text
      var quoteText = (activeVideo && activeVideo.whatItMattersNepali) || (scene && scene.captionNepali) || "";
      bodyHtml =
        '<div class="nv-layout-highlight">' +
          '<div class="nv-quote-line">' + esc(quoteText) + '</div>' +
          '<div class="nv-hl-chips">' +
            blocks.map(function (b) {
              var toneCls = b.tone === "warn" ? " nv-tone-warn" : b.tone === "good" ? " nv-tone-good" : "";
              var hlCls = b.highlight ? " is-highlighted" : "";
              return (
                '<div class="nv-block nv-hl-chip' + toneCls + hlCls + '">' +
                  '<span class="nv-block-label">' + esc(b.label || "") + '</span>' +
                  '<div class="nv-block-val">' + esc(b.value || "") + '</div>' +
                '</div>'
              );
            }).join("") +
          '</div>' +
        '</div>';
    }

    var terms = Array.isArray(activeVideo && activeVideo.englishKeyTerms) ? activeVideo.englishKeyTerms : [];
    var termsHtml = terms.length
      ? '<div class="nv-terms-row nv-eng-term" aria-label="English key terms">' +
          terms.slice(0, 4).map(function (t) {
            return '<span class="chip chip-neutral" style="font-size:11px;padding:2px 8px">' + esc(t) + '</span>';
          }).join("") +
        '</div>'
      : "";

    return (
      '<div class="nv-scene-head">' +
        '<h3 class="nv-scene-heading">' + esc((scene && scene.headingNepali) || "") + '</h3>' +
        '<span class="nv-scene-eng-sub">' + esc((scene && scene.headingEnglish) || "") + '</span>' +
      '</div>' +
      bodyHtml +
      termsHtml
    );
  }

  var _activeNvStopper = null;

  function renderGuidedCourseShell(container, ctx) {
    if (typeof _activeNvStopper === "function") {
      try { _activeNvStopper(); } catch (_) {}
      _activeNvStopper = null;
    }
    var ui = ensureLearnUiState(ctx);
    var eng = getAudioEngine();
    var course = ui.guidedCourse;
    var topics = (course && Array.isArray(course.topics) && course.topics.length)
      ? course.topics
      : buildOfflineGuidedCourseFallback(ctx).topics;

    var activeSkillId = ui.guidedActiveSkillId || (course && course.currentRecommendedSkillId) || (topics[0] && topics[0].skillId) || "read-aloud";
    var topic = topics.filter(function (t) { return t.skillId === activeSkillId; })[0] || topics[0];
    ui.guidedActiveSkillId = topic.skillId;

    var repairFilm = ui.guidedRepairFilm && ui.guidedRepairFilm.skillId === topic.skillId ? ui.guidedRepairFilm : null;
    var isRepair = Boolean(repairFilm);
    var activeVideo = repairFilm || topic;
    var rawScenes = Array.isArray(activeVideo.scenes) && activeVideo.scenes.length ? activeVideo.scenes : [{
      id: "fallback-s1",
      startSec: 0,
      endSec: 15,
      headingNepali: topic.nepaliTitle || topic.title,
      headingEnglish: topic.title,
      layout: "highlight_text",
      visualBlocks: [{ label: "Focus", value: topic.title, tone: "good", highlight: true }],
      captionNepali: topic.whatItMattersNepali || "",
      captionEnglish: topic.title,
    }];

    var nvState = {
      skillId: topic.skillId,
      isRepair: isRepair,
      playing: false,
      currentSec: 0,
      durationSec: Number(activeVideo.durationSec) || (isRepair ? 18 : 30),
      sceneIdx: 0,
      scenes: rawScenes.map(function (s, idx) {
        return Object.assign({}, s, {
          startSec: Number(s.startSec) || (idx * 10),
          endSec: Number(s.endSec) || ((idx + 1) * 10),
        });
      }),
      timings: null,
      audioDriven: false,
      lastAudioProgressAt: 0,
      _seekedWhilePaused: false,
      timerId: null,
      alive: true,
    };

    function stopNvPlayback(keepPosition) {
      nvState.playing = false;
      nvState._seekedWhilePaused = false;
      if (nvState.timerId) {
        clearInterval(nvState.timerId);
        nvState.timerId = null;
      }
      if (!keepPosition) {
        nvState.currentSec = 0;
        nvState.sceneIdx = 0;
      }
      if (eng && typeof eng.stop === "function") {
        var st = typeof eng.getState === "function" ? eng.getState() : null;
        if (st && (st.clipId === topic.audioClipId || st.status === "playing" || st.status === "loading")) {
          try { eng.stop(); } catch (_) {}
        }
      }
    }

    var teardownNv = function () {
      nvState.alive = false;
      stopNvPlayback(true);
    };
    _activeNvStopper = teardownNv;
    registerCleanup(teardownNv);

    // Rail HTML (10 topics)
    var railHtml = topics.map(function (t) {
      var isAct = t.skillId === topic.skillId;
      var cls = "guided-topic-pill" +
        (isAct ? " is-active" : "") +
        (t.mastered ? " is-mastered" : "") +
        (isAct && isRepair ? " is-repair" : "");
      var numText = t.mastered && !isAct ? "&#10003;" : String(t.order || "");
      var shortTitle = String(t.title || "").split(":")[0];
      return (
        '<button type="button" class="' + cls + '" data-topic-skill="' + esc(t.skillId) + '" data-mastered="' + (t.mastered ? "true" : "false") + '">' +
          '<span class="guided-topic-num">' + numText + '</span>' +
          '<span class="guided-topic-copy">' +
            '<strong>' + esc(shortTitle) + '</strong>' +
            '<small>' + esc(t.nepaliTitle || "") + '</small>' +
          '</span>' +
        '</button>'
      );
    }).join("");

    var showEn = ui.nvShowEnTerms !== false;
    var scene0 = nvState.scenes[0];
    var dotsHtml = nvState.scenes.map(function (_s, sIdx) {
      return '<button type="button" class="nv-scene-dot' + (sIdx === 0 ? " is-active" : "") + '" data-scene-idx="' + sIdx + '" aria-label="Scene ' + (sIdx + 1) + '">' + (sIdx + 1) + '</button>';
    }).join("");

    var stageTitle = isRepair
      ? (repairFilm.titleNepali || ("व्यक्तिगत सुधार: " + topic.title))
      : (topic.nepaliTitle || topic.title);
    var stageBadge = isRepair
      ? '<span class="nv-mode-badge is-repair">Personalized Repair &middot; Target Fix</span>'
      : '<span class="nv-mode-badge">Topic ' + (topic.order || 1) + ' of ' + (course ? (course.totalTopics || topics.length) : topics.length) + ' &middot; Core Lesson</span>';

    var stageHtml =
      '<section class="nepali-video-stage' + (isRepair ? " is-repair" : "") + (!showEn ? " is-en-hidden" : "") + '" aria-label="Nepali Video Lesson">' +
        '<div class="nv-topbar">' +
          '<div class="nv-topbar-left">' +
            stageBadge +
            '<h2 class="nv-title">' + esc(stageTitle) + '</h2>' +
          '</div>' +
          '<button type="button" class="nv-terms-toggle" id="btnNvTermsToggle" aria-pressed="' + (showEn ? "true" : "false") + '">EN Terms: ' + (showEn ? "On" : "Off") + '</button>' +
        '</div>' +
        '<div class="nv-viewport">' +
          '<div class="nv-board" id="nvBoard">' +
            renderNvSceneBoardHtml(scene0, activeVideo, isRepair, showEn) +
          '</div>' +
        '</div>' +
        '<div class="nv-subtitles" aria-live="polite">' +
          '<p class="nv-subtitles-ne" id="nvSubNe">' + esc((scene0 && scene0.captionNepali) || "") + '</p>' +
          '<p class="nv-subtitles-en" id="nvSubEn">' + esc((scene0 && scene0.captionEnglish) || "") + '</p>' +
        '</div>' +
        '<div class="nv-controls">' +
          '<button type="button" class="nv-play-btn" id="btnNvPlayPause" aria-label="Play lesson">' + svgIcon("play") + '</button>' +
          '<button type="button" class="nv-ctrl-btn" id="btnNvReplay" aria-label="Replay lesson">&#8634; Replay</button>' +
          '<div class="nv-scrub-wrap">' +
            '<div class="nv-scene-dots" role="group" aria-label="Lesson scenes">' + dotsHtml + '</div>' +
            '<div class="nv-scrub-track" id="nvScrubTrack" role="slider" tabindex="0" aria-label="Video progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">' +
              '<div class="nv-scrub-fill" id="nvScrubFill" style="width:0%"></div>' +
            '</div>' +
            '<span class="nv-time" id="nvTimeLabel">0:00 / ' + fmtMediaSec(nvState.durationSec) + '</span>' +
          '</div>' +
          '<button type="button" class="nv-ctrl-btn" id="btnNvSpeed">' + (ui.nvSpeed === 1.15 ? "1.15x" : "1x") + '</button>' +
          '<button type="button" class="btn btn-primary btn-sm nv-to-check" id="btnNvToCheck">Check Now &rarr;</button>' +
        '</div>' +
      '</section>';

    // Check / Repair / Mastered Card
    var checks = Array.isArray(topic.masteryChecks) ? topic.masteryChecks : [];
    var activeCheckId = ui.guidedActiveCheckIdBySkill[topic.skillId] || topic.nextCheckId || (checks[0] && checks[0].id);
    var checkIdx = checks.findIndex(function (c) { return c.id === activeCheckId; });
    if (checkIdx < 0) checkIdx = 0;
    var check = checks[checkIdx] || null;
    var selectedOptId = check ? ui.guidedSelectedOptByCheck[check.id] : null;
    var lastTurn = ui.guidedLastTurn && ui.guidedLastTurn.skillId === topic.skillId ? ui.guidedLastTurn : null;

    var passesOnTopic = Number(topic.passesOnTopic || 0);
    var requiredPasses = Number(topic.requiredPasses || 2);
    var isMasteredNow = Boolean(topic.mastered || (lastTurn && lastTurn.topicMastered));

    var checkSectionHtml = "";
    if (isMasteredNow) {
      var nextSkillId = (lastTurn && (lastTurn.nextTopicSkillId || lastTurn.recommendedNextSkillId)) || null;
      if (!nextSkillId) {
        var curPos = topics.findIndex(function (t) { return t.skillId === topic.skillId; });
        var nextUnmastered = topics.find(function (t, i) { return i > curPos && !t.mastered; }) || topics.find(function (t) { return t.skillId !== topic.skillId && !t.mastered; });
        nextSkillId = nextUnmastered ? nextUnmastered.skillId : null;
      }
      var nextTopicObj = nextSkillId ? topics.filter(function (t) { return t.skillId === nextSkillId; })[0] : null;
      var nextTopicTitle = nextTopicObj ? String(nextTopicObj.title || "").split(":")[0] : "";

      checkSectionHtml =
        '<section class="guided-mastery-card" id="guidedCheckCard" aria-label="Topic mastered">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">' +
            '<span class="chip chip-ok">Topic Mastered (' + Math.max(2, passesOnTopic) + ' / ' + requiredPasses + ' passes)</span>' +
            '<span class="chip chip-gold">+25 XP</span>' +
          '</div>' +
          '<h3 style="margin:0;font-family:var(--font-display);font-size:20px;font-weight:800;color:var(--ink)">' + esc(topic.nepaliTitle || topic.title) + ' &mdash; Mastered!</h3>' +
          (lastTurn && lastTurn.feedbackNepali ? '<p style="margin:0;font-size:14.5px;color:var(--ink-soft)">' + esc(lastTurn.feedbackNepali) + '</p>' : '') +
          '<div style="display:flex;flex-wrap:wrap;gap:10px;padding-top:6px">' +
            (nextTopicObj
              ? '<button type="button" class="btn btn-primary" id="btnGuidedNextTopic" data-next-skill="' + esc(nextTopicObj.skillId) + '">Continue to Next Topic: ' + esc(nextTopicTitle) + ' &rarr;</button>'
              : '<button type="button" class="btn btn-primary" id="btnGuidedAllDoneFeed">All 10 Topics Mastered &mdash; Open AI Adaptive Feed &rarr;</button>') +
            '<button type="button" class="btn btn-secondary" id="btnGuidedPracticeAgain">Review Check Again</button>' +
          '</div>' +
        '</section>';
    } else if (check) {
      var repairBannerHtml = "";
      if (lastTurn && lastTurn.correct === false) {
        repairBannerHtml =
          '<div class="guided-repair-bar" role="status">' +
            '<div style="flex:1 1 260px;min-width:0">' +
              '<div style="font-family:var(--font-display);font-size:13px;font-weight:800;color:var(--coral-ink)">Personalized Repair Feedback</div>' +
              '<div style="font-size:14px;color:var(--ink);margin-top:3px">' + esc(lastTurn.explanationNepali || lastTurn.feedbackNepali || "") + '</div>' +
              (lastTurn.tipEnglish ? '<div class="muted nv-eng-term" style="font-size:12.5px;margin-top:4px">' + esc(lastTurn.tipEnglish) + '</div>' : '') +
            '</div>' +
            '<button type="button" class="btn btn-secondary btn-sm" id="btnGuidedTryNextCheck">Try Next Check &rarr;</button>' +
          '</div>';
      } else if (lastTurn && lastTurn.correct === true) {
        repairBannerHtml =
          '<div class="coach-callout callout-ok" role="status">' +
            '<strong>' + esc(lastTurn.feedbackNepali || "सही उत्तर!") + '</strong>' +
            '<div class="muted" style="font-size:13px;margin-top:4px">Passes on topic: ' + passesOnTopic + ' / ' + requiredPasses + ' &mdash; answer one more check to master this topic.</div>' +
          '</div>';
      }

      var diffRaw = String(check.difficulty || "foundation");
      var diffLabel = diffRaw.charAt(0).toUpperCase() + diffRaw.slice(1);
      var optsHtml = (check.options || []).map(function (opt) {
        var isSel = selectedOptId === opt.id;
        return (
          '<button type="button" class="guided-check-opt' + (isSel ? " is-selected" : "") + '" data-opt-id="' + esc(opt.id) + '" role="radio" aria-checked="' + (isSel ? "true" : "false") + '">' +
            '<span class="guided-check-opt-key">' + esc(opt.id) + '</span>' +
            '<span>' + esc(opt.text) + '</span>' +
          '</button>'
        );
      }).join("");

      checkSectionHtml =
        '<section class="guided-check-card" id="guidedCheckCard" aria-label="Topic comprehension check">' +
          '<div class="guided-check-head">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
              '<span class="chip chip-blue">Check ' + (checkIdx + 1) + ' of ' + checks.length + ' &middot; ' + esc(diffLabel) + '</span>' +
              '<span class="chip chip-neutral">Passes on topic: ' + passesOnTopic + ' / ' + requiredPasses + '</span>' +
            '</div>' +
            '<span class="muted" style="font-size:12.5px">Pass 2 checks to master</span>' +
          '</div>' +
          repairBannerHtml +
          '<div>' +
            '<p class="guided-check-prompt-ne">' + esc(check.promptNepali || "") + '</p>' +
            (check.promptEnglish ? '<p class="guided-check-prompt-en">' + esc(check.promptEnglish) + '</p>' : '') +
          '</div>' +
          (check.stimulus ? '<div class="guided-check-stimulus">' + esc(check.stimulus) + '</div>' : '') +
          '<div class="guided-check-options" role="radiogroup" aria-label="Answer options">' + optsHtml + '</div>' +
          '<div class="guided-check-foot">' +
            '<span class="muted" style="font-size:12.5px">' + (isRepair ? "Watch the repair contrast above, then pick your answer." : "Watch the Nepali lesson above, then test your understanding.") + '</span>' +
            '<button type="button" class="btn btn-primary" id="btnGuidedCheckSubmit"' + (ui.guidedSubmitting ? " disabled" : "") + '>' +
              (ui.guidedSubmitting ? '<span class="spinner" aria-hidden="true"></span> Checking...' : "Check Answer") +
            '</button>' +
          '</div>' +
        '</section>';
    }

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1 class="page-title">Learn</h1>' +
          '<p class="page-sub">Step-by-step Nepali PTE video lessons, or switch to Practice &amp; AI Feed anytime.</p>' +
        '</div>' +
      '</div>' +
      renderLearnModeBarHtml("guided") +
      '<div class="guided-course-shell">' +
        '<nav class="guided-course-rail" aria-label="Nepali PTE Topics">' + railHtml + '</nav>' +
        stageHtml +
        checkSectionHtml +
      '</div>';

    wireLearnModeTabs(container, ctx);

    // Cinema stage DOM refs & timeline controller (updates stage cleanly without wiping check selection!)
    var stageEl = container.querySelector(".nepali-video-stage");
    var boardEl = container.querySelector("#nvBoard");
    var subNeEl = container.querySelector("#nvSubNe");
    var subEnEl = container.querySelector("#nvSubEn");
    var playBtn = container.querySelector("#btnNvPlayPause");
    var replayBtn = container.querySelector("#btnNvReplay");
    var scrubTrack = container.querySelector("#nvScrubTrack");
    var scrubFill = container.querySelector("#nvScrubFill");
    var timeLabel = container.querySelector("#nvTimeLabel");
    var speedBtn = container.querySelector("#btnNvSpeed");
    var termsBtn = container.querySelector("#btnNvTermsToggle");
    var toCheckBtn = container.querySelector("#btnNvToCheck");
    var dotBtns = Array.prototype.slice.call(container.querySelectorAll(".nv-scene-dot"));

    function findSceneIndexAtSec(sec) {
      var list = nvState.scenes;
      for (var i = 0; i < list.length; i++) {
        if (sec < list[i].endSec || i === list.length - 1) return i;
      }
      return 0;
    }

    function renderActiveScene(forceIdx) {
      var targetIdx = typeof forceIdx === "number" ? clamp(forceIdx, 0, nvState.scenes.length - 1) : findSceneIndexAtSec(nvState.currentSec);
      if (targetIdx !== nvState.sceneIdx || typeof forceIdx === "number") {
        nvState.sceneIdx = targetIdx;
        var sc = nvState.scenes[targetIdx];
        if (boardEl && sc) boardEl.innerHTML = renderNvSceneBoardHtml(sc, activeVideo, isRepair, ui.nvShowEnTerms !== false);
        if (subNeEl && sc) subNeEl.textContent = sc.captionNepali || "";
        if (subEnEl && sc) subEnEl.textContent = sc.captionEnglish || "";
        dotBtns.forEach(function (d, dIdx) {
          d.classList.toggle("is-active", dIdx === targetIdx);
        });
      }
    }

    function syncNvProgressUi() {
      var dur = Math.max(1, nvState.durationSec);
      var pct = clamp((nvState.currentSec / dur) * 100, 0, 100);
      if (scrubFill) scrubFill.style.width = pct.toFixed(1) + "%";
      if (scrubTrack) scrubTrack.setAttribute("aria-valuenow", String(Math.round(pct)));
      if (timeLabel) timeLabel.textContent = fmtMediaSec(nvState.currentSec) + " / " + fmtMediaSec(dur);
      renderActiveScene();
    }

    function syncPlayBtnUi() {
      if (!playBtn) return;
      playBtn.innerHTML = nvState.playing ? svgIcon("pause") : svgIcon("play");
      playBtn.setAttribute("aria-label", nvState.playing ? "Pause lesson" : "Play lesson");
    }

    function finishNvPlayback() {
      nvState.playing = false;
      nvState.audioDriven = false;
      nvState._seekedWhilePaused = false;
      if (nvState.timerId) {
        clearInterval(nvState.timerId);
        nvState.timerId = null;
      }
      nvState.currentSec = nvState.durationSec;
      syncNvProgressUi();
      syncPlayBtnUi();
    }

    function applyTimingsToScenes(timings) {
      if (!timings || !Array.isArray(timings.scenes) || timings.scenes.length !== nvState.scenes.length) return;
      nvState.timings = timings;
      for (var i = 0; i < nvState.scenes.length; i++) {
        nvState.scenes[i].startSec = Number(timings.scenes[i].s || 0) / 1000;
        nvState.scenes[i].endSec = Number(timings.scenes[i].e || ((i + 1) * 10000)) / 1000;
      }
      if (Number(timings.durationMs) > 0) {
        nvState.durationSec = Number(timings.durationMs) / 1000;
        if (timeLabel && !nvState.playing) {
          timeLabel.textContent = fmtMediaSec(nvState.currentSec) + " / " + fmtMediaSec(nvState.durationSec);
        }
      }
    }

    // Preload whisper timings AND audio buffer on mount so Play starts synchronously on Safari
    if (!isRepair && topic.audioClipId && eng) {
      var clipResolved = typeof eng.resolveClipUrl === "function"
        ? eng.resolveClipUrl(topic.audioClipId, "ne-NP")
        : { url: "/assets/audio/" + topic.audioClipId + ".mp3?v=v2-live-13", timingsUrl: "/assets/audio/" + topic.audioClipId + ".timings.json?v=v2-live-13" };
      if (clipResolved && clipResolved.timingsUrl && typeof eng.loadTimings === "function") {
        Promise.resolve(eng.loadTimings(clipResolved.timingsUrl)).then(function (t) {
          if (!nvState.alive || !t) return;
          applyTimingsToScenes(t);
        }).catch(function () {});
      }
      if (clipResolved && clipResolved.url && typeof eng.preload === "function") {
        Promise.resolve(eng.preload({
          clipId: topic.audioClipId,
          url: clipResolved.url,
          timingsUrl: clipResolved.timingsUrl || null,
          accent: "ne-NP"
        })).catch(function () {});
      }
    }

    function startNvTimerLoop() {
      if (nvState.timerId) clearInterval(nvState.timerId);
      nvState.timerId = setInterval(function () {
        if (!nvState.alive || !nvState.playing) return;
        if (global.__syfourPageFrozen) return;
        var engNow = eng && typeof eng.getState === "function" ? eng.getState() : null;
        var hasCoreClip = !isRepair && Boolean(topic.audioClipId) && !nvState.audioFailed;
        var audioFresh = nvState.audioDriven && (Date.now() - nvState.lastAudioProgressAt) < 450;
        // Only run synthetic wall-clock progression for Repair Films or when audio errored/unavailable;
        // Core Lessons stay locked to real WebAudio playback so scrubber & timer never drift ahead on Safari.
        if (!audioFresh && (!hasCoreClip || !eng || !engNow || engNow.status === "error")) {
          nvState.currentSec += 0.1 * (ui.nvSpeed || 1.0);
        }
        if (nvState.currentSec >= nvState.durationSec) {
          finishNvPlayback();
          return;
        }
        syncNvProgressUi();
      }, 100);
    }

    function launchNvAudioPassage(wantOffset) {
      if (!eng || typeof eng.playPassage !== "function") return;
      var joinedScript = isRepair
        ? (repairFilm.nepaliVoiceScript || repairFilm.explanationNepali || "")
        : nvState.scenes.map(function (s) { return s.captionNepali || ""; }).join(" ");
      var passOpts = {
        clipId: isRepair ? null : topic.audioClipId,
        accent: "ne-NP",
        text: joinedScript,
        rate: ui.nvSpeed || 1.0,
        startOffsetSec: wantOffset,
        resumeIfPaused: false,
        ttsEnabled: true,
        allowBrowserTtsFallback: false,
        onStart: function (durSec) {
          if (!nvState.alive) return;
          var stNow = typeof eng.getState === "function" ? eng.getState() : null;
          if (stNow && stNow.timings) applyTimingsToScenes(stNow.timings);
          if (Number(durSec) > 0) nvState.durationSec = Number(durSec);
          if (wantOffset > 0.2 && eng && typeof eng.seek === "function") {
            if (!stNow || Math.abs((Number(stNow.offsetSec) || 0) - wantOffset) > 0.35) {
              try { eng.seek(wantOffset); } catch (_) {}
            }
          }
          syncNvProgressUi();
        },
        onProgress: function (_frac, curSec, durSec) {
          if (!nvState.alive || !nvState.playing) return;
          nvState.audioDriven = true;
          nvState.lastAudioProgressAt = Date.now();
          if (Number(durSec) > 0) nvState.durationSec = Number(durSec);
          nvState.currentSec = clamp(Number(curSec) || 0, 0, nvState.durationSec);
          syncNvProgressUi();
        },
        onEnd: function () {
          if (!nvState.alive) return;
          finishNvPlayback();
        },
        onError: function () {
          if (!nvState.alive) return;
          nvState.audioDriven = false;
          nvState.audioFailed = true;
        },
      };
      try {
        Promise.resolve(eng.playPassage(passOpts)).then(function (res) {
          if (!nvState.alive) return;
          if (res && (res.status === "error" || res.status === "blocked")) {
            nvState.audioFailed = true;
          }
        }).catch(function () {
          nvState.audioDriven = false;
          nvState.audioFailed = true;
        });
      } catch (_) {
        nvState.audioDriven = false;
        nvState.audioFailed = true;
      }
    }

    function startNvPlayback(fromStart) {
      nvState.audioFailed = false;
      if (fromStart) {
        nvState.currentSec = 0;
        nvState.sceneIdx = 0;
        nvState._seekedWhilePaused = false;
        renderActiveScene(0);
      } else if (nvState.currentSec >= nvState.durationSec - 0.1) {
        nvState.currentSec = 0;
        nvState.sceneIdx = 0;
        nvState._seekedWhilePaused = false;
        renderActiveScene(0);
      }
      nvState.playing = true;
      nvState.audioDriven = false;
      syncPlayBtnUi();
      syncNvProgressUi();
      startNvTimerLoop();

      var engSt = eng && typeof eng.getState === "function" ? eng.getState() : null;
      var matchesClip = engSt && (isRepair ? (engSt.clipId == null) : (engSt.clipId === topic.audioClipId));
      if (!fromStart && !nvState._seekedWhilePaused && eng && typeof eng.resume === "function" && engSt && engSt.status === "paused" && matchesClip) {
        try {
          Promise.resolve(eng.resume()).then(function (resumed) {
            if (!nvState.alive || !nvState.playing) return;
            if (resumed === false) {
              launchNvAudioPassage(nvState.currentSec);
            }
          }).catch(function () {
            if (nvState.alive && nvState.playing) launchNvAudioPassage(nvState.currentSec);
          });
          return;
        } catch (_) {}
      }

      var startOffset = nvState.currentSec;
      nvState._seekedWhilePaused = false;
      launchNvAudioPassage(startOffset);
    }

    function pauseNvPlayback() {
      nvState.playing = false;
      if (nvState.timerId) {
        clearInterval(nvState.timerId);
        nvState.timerId = null;
      }
      if (eng && typeof eng.pause === "function") {
        try { eng.pause(); } catch (_) {}
      }
      syncPlayBtnUi();
    }

    if (playBtn) {
      playBtn.addEventListener("click", function () {
        if (nvState.playing) {
          pauseNvPlayback();
        } else {
          if (eng && typeof eng.unlock === "function") {
            try { eng.unlock(); } catch (_) {}
          }
          startNvPlayback(false);
        }
      });
    }
    if (replayBtn) {
      replayBtn.addEventListener("click", function () {
        if (eng && typeof eng.unlock === "function") {
          try { eng.unlock(); } catch (_) {}
        }
        stopNvPlayback(false);
        startNvPlayback(true);
      });
    }
    if (speedBtn) {
      speedBtn.addEventListener("click", function () {
        ui.nvSpeed = ui.nvSpeed === 1.15 ? 1.0 : 1.15;
        speedBtn.textContent = ui.nvSpeed === 1.15 ? "1.15x" : "1x";
        if (eng && typeof eng.setRate === "function") {
          try { eng.setRate(ui.nvSpeed); } catch (_) {}
        }
      });
    }
    if (termsBtn && stageEl) {
      termsBtn.addEventListener("click", function () {
        ui.nvShowEnTerms = !(ui.nvShowEnTerms !== false);
        stageEl.classList.toggle("is-en-hidden", !ui.nvShowEnTerms);
        termsBtn.setAttribute("aria-pressed", ui.nvShowEnTerms ? "true" : "false");
        termsBtn.textContent = "EN Terms: " + (ui.nvShowEnTerms ? "On" : "Off");
      });
    }
    dotBtns.forEach(function (dot) {
      dot.addEventListener("click", function () {
        var sIdx = clamp(Number(dot.getAttribute("data-scene-idx")) || 0, 0, nvState.scenes.length - 1);
        nvState.currentSec = nvState.scenes[sIdx].startSec;
        renderActiveScene(sIdx);
        syncNvProgressUi();
        if (!nvState.playing) {
          nvState._seekedWhilePaused = true;
        }
        if (eng && typeof eng.seek === "function") {
          try { eng.seek(nvState.currentSec); } catch (_) {}
        }
      });
    });
    if (scrubTrack) {
      var seekToSec = function (targetSec) {
        nvState.currentSec = clamp(targetSec, 0, Math.max(1, nvState.durationSec));
        syncNvProgressUi();
        if (!nvState.playing) {
          nvState._seekedWhilePaused = true;
        }
        if (eng && typeof eng.seek === "function") {
          try { eng.seek(nvState.currentSec); } catch (_) {}
        }
      };
      scrubTrack.addEventListener("click", function (ev) {
        var rect = scrubTrack.getBoundingClientRect ? scrubTrack.getBoundingClientRect() : null;
        var width = rect && rect.width ? rect.width : 100;
        var left = rect ? rect.left : 0;
        var frac = clamp(((ev.clientX || 0) - left) / width, 0, 1);
        seekToSec(frac * Math.max(1, nvState.durationSec));
      });
      scrubTrack.addEventListener("keydown", function (ev) {
        if (ev.key === "ArrowRight") { ev.preventDefault(); seekToSec(nvState.currentSec + 5); }
        else if (ev.key === "ArrowLeft") { ev.preventDefault(); seekToSec(nvState.currentSec - 5); }
      });
    }
    if (toCheckBtn) {
      toCheckBtn.addEventListener("click", function () {
        var chk = container.querySelector("#guidedCheckCard");
        if (chk) {
          if (typeof chk.scrollIntoView === "function") {
            try { chk.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (_) { chk.scrollIntoView(); }
          }
          var firstOpt = chk.querySelector(".guided-check-opt");
          if (firstOpt && typeof firstOpt.focus === "function") {
            try { firstOpt.focus(); } catch (_) {}
          }
        }
      });
    }

    // Topic rail switching
    Array.prototype.forEach.call(container.querySelectorAll(".guided-topic-pill"), function (pill) {
      pill.addEventListener("click", function () {
        var nextSkill = pill.getAttribute("data-topic-skill");
        if (!nextSkill || nextSkill === topic.skillId) return;
        stopNvPlayback(false);
        ui.guidedActiveSkillId = nextSkill;
        ui.guidedRepairFilm = null;
        ui.guidedLastTurn = null;
        if (ctx && ctx.state) {
          ctx.state.activeLearnSession = null;
          ctx.state.activeLearnSubroute = "topic/" + nextSkill;
        }
        replaceLearnHashSilently("topic/" + nextSkill);
        renderGuidedCourseShell(container, ctx);
      });
    });

    // Comprehension check option clicks
    Array.prototype.forEach.call(container.querySelectorAll(".guided-check-opt"), function (optBtn) {
      optBtn.addEventListener("click", function () {
        if (!check || ui.guidedSubmitting) return;
        var oid = optBtn.getAttribute("data-opt-id");
        ui.guidedSelectedOptByCheck[check.id] = oid;
        Array.prototype.forEach.call(container.querySelectorAll(".guided-check-opt"), function (b) {
          var on = b.getAttribute("data-opt-id") === oid;
          b.classList.toggle("is-selected", on);
          b.setAttribute("aria-checked", on ? "true" : "false");
        });
      });
    });

    var tryNextBtn = container.querySelector("#btnGuidedTryNextCheck");
    if (tryNextBtn) {
      tryNextBtn.addEventListener("click", function () {
        var optsWrap = container.querySelector(".guided-check-options");
        var firstOpt = optsWrap && optsWrap.querySelector(".guided-check-opt");
        if (firstOpt && typeof firstOpt.focus === "function") {
          try { firstOpt.focus(); } catch (_) {}
        }
      });
    }

    var submitBtn = container.querySelector("#btnGuidedCheckSubmit");
    if (submitBtn && check) {
      submitBtn.addEventListener("click", async function () {
        var selOptId = ui.guidedSelectedOptByCheck[check.id];
        if (!selOptId) {
          callToast(ctx, "Select an answer option (A–D) first.", "info");
          return;
        }
        stopNvPlayback(true);
        ui.guidedSubmitting = true;
        submitBtn.disabled = true;
        try {
          var res;
          try {
            res = await apiCall(ctx, "/api/learn/guided-turn", {
              learnerId: getLearnerId(ctx),
              skillId: topic.skillId,
              checkId: check.id,
              selectedOptionId: selOptId,
              attemptId: makeAttemptId("guided-" + topic.skillId),
            });
          } catch (apiErr) {
            if (course && course._isOfflineFallback && (!apiErr || !apiErr.status)) {
              res = evaluateOfflineGuidedTurnFallback(ui, topic, check, selOptId);
            } else {
              throw apiErr;
            }
          }

          ui.guidedSubmitting = false;
          ui.guidedLastTurn = res;
          topic.passesOnTopic = typeof res.passesOnTopic === "number" ? res.passesOnTopic : topic.passesOnTopic;
          if (res.topicMastered) {
            topic.mastered = true;
          }
          if (res.nextCheckId) {
            ui.guidedActiveCheckIdBySkill[topic.skillId] = res.nextCheckId;
            delete ui.guidedSelectedOptByCheck[res.nextCheckId];
          }
          if (res.correct === false && res.repairFilm) {
            ui.guidedRepairFilm = res.repairFilm;
          } else {
            ui.guidedRepairFilm = null;
          }
          if (ui.guidedCourse) {
            ui.guidedCourse.completedCount = topics.filter(function (t) { return t.mastered; }).length;
          }
          if (res.xpAwarded || res.continuousReadiness) {
            emitPracticeScored(ctx, res, topic.skillId, "guided_topic_check", res.xpAwarded || (res.correct ? 25 : 5));
          }
          renderGuidedCourseShell(container, ctx);

          // Auto-play Repair Film Nepali voiceover when an error triggers Repair Mode
          if (res.correct === false && res.repairFilm) {
            var newPlayBtn = container.querySelector("#btnNvPlayPause");
            if (newPlayBtn) newPlayBtn.click();
          }
        } catch (err) {
          ui.guidedSubmitting = false;
          callToast(ctx, (err && err.message) || "Could not submit guided check.", "error");
          renderGuidedCourseShell(container, ctx);
        }
      });
    }

    var nextTopicBtn = container.querySelector("#btnGuidedNextTopic");
    if (nextTopicBtn) {
      nextTopicBtn.addEventListener("click", function () {
        var nextSk = nextTopicBtn.getAttribute("data-next-skill");
        if (!nextSk) return;
        stopNvPlayback(false);
        ui.guidedActiveSkillId = nextSk;
        ui.guidedRepairFilm = null;
        ui.guidedLastTurn = null;
        if (ctx && ctx.state) {
          ctx.state.activeLearnSession = null;
          ctx.state.activeLearnSubroute = "topic/" + nextSk;
        }
        replaceLearnHashSilently("topic/" + nextSk);
        renderGuidedCourseShell(container, ctx);
      });
    }

    var allDoneFeedBtn = container.querySelector("#btnGuidedAllDoneFeed");
    if (allDoneFeedBtn) {
      allDoneFeedBtn.addEventListener("click", function () {
        startAdaptiveFeed(container, ctx);
      });
    }

    var reviewAgainBtn = container.querySelector("#btnGuidedPracticeAgain");
    if (reviewAgainBtn) {
      reviewAgainBtn.addEventListener("click", function () {
        topic.mastered = false;
        ui.guidedLastTurn = null;
        ui.guidedRepairFilm = null;
        if (checks[0]) {
          ui.guidedActiveCheckIdBySkill[topic.skillId] = checks[0].id;
          delete ui.guidedSelectedOptByCheck[checks[0].id];
        }
        renderGuidedCourseShell(container, ctx);
      });
    }

    // Auto-start Repair Film if entering Repair state from outside without double-starting
    return container;
  }

  function renderPracticeFeedHub(container, ctx) {
    var ui = ensureLearnUiState(ctx);
    var state = (ctx && ctx.state) || {};
    var dash = state.dashboard || {};
    var readiness = dash.continuousReadiness || {};
    var recFeed = dash.recommendedFeedNext || null;
    var recFocus = readiness.learnRecommendations && readiness.learnRecommendations.recordingFocus;

    var dynamicFocusTitle = recFeed && recFeed.title
      ? ("Next Focus: " + recFeed.title + (recFeed.skillLabel ? " (" + recFeed.skillLabel + ")" : ""))
      : (recFocus && recFocus.title) || "One Adaptive Task at a Time";
    var dynamicRationale = (recFeed && recFeed.whyPicked)
      || (recFocus && recFocus.subtitle)
      || "AI picks the highest-ROI practice task from your live skill gaps, spaced checks, and mistake bank.";

    var gridHtml = SKILL_PANEL_DEFS.map(function (panel) {
      var rowsHtml = panel.sessions.map(function (sid) {
        var meta = getSessionMeta(sid);
        var rootSkill = getRootSkillForSession(ctx, sid);
        return (
          '<button type="button" class="studio-row js-launch-session" data-session="' + esc(sid) + '">' +
            '<div class="studio-row-main">' +
              '<div class="studio-row-title">' + esc(meta.title) + ' ' + renderStandingPillHtml(rootSkill) + '</div>' +
              '<div class="studio-row-sub">~' + (meta.estimatedMinutes || 6) + 'm &middot; +' + (meta.xp || 35) + ' XP</div>' +
            '</div>' +
            '<span class="studio-row-arrow" aria-hidden="true">&rarr;</span>' +
          '</button>'
        );
      }).join("");

      return (
        '<section class="studio-skill-panel ' + esc(panel.cls) + '">' +
          '<div class="studio-skill-head">' +
            '<h3>' + esc(panel.title) + '</h3>' +
            '<span class="chip ' + esc(panel.chipCls) + '">' + panel.sessions.length + ' Studios</span>' +
          '</div>' +
          '<div class="studio-skill-list">' + rowsHtml + '</div>' +
        '</section>'
      );
    }).join("");

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1 class="page-title">Learn</h1>' +
          '<p class="page-sub">Let AI choose your highest-leverage practice task, or launch any studio directly.</p>' +
        '</div>' +
      '</div>' +
      renderLearnModeBarHtml("practice") +
      '<div class="practice-feed-shell">' +
        '<section class="adaptive-feed-hero" aria-label="AI Adaptive Practice">' +
          '<div class="adaptive-hero-copy">' +
            '<span class="exam-hero-kicker">' + svgIcon("spark") + ' <span>AI Adaptive Practice</span></span>' +
            '<h2 class="adaptive-hero-title">' + esc(dynamicFocusTitle) + '</h2>' +
            '<p class="adaptive-hero-sub">' + esc(dynamicRationale) + '</p>' +
          '</div>' +
          '<div class="adaptive-hero-actions">' +
            '<button type="button" class="btn btn-primary btn-lg" id="btnStartUnlimitedFeed">Unlimited Adaptive Feed &rarr;</button>' +
            '<button type="button" class="btn btn-secondary btn-lg" id="btnStartSmartSprint">10-Min Smart Sprint</button>' +
          '</div>' +
        '</section>' +
        '<div class="studio-4skill-grid" aria-label="Practice Studios by Skill">' +
          gridHtml +
        '</div>' +
      '</div>';

    wireLearnModeTabs(container, ctx);

    var unlBtn = container.querySelector("#btnStartUnlimitedFeed");
    if (unlBtn) {
      unlBtn.addEventListener("click", function () {
        startAdaptiveFeed(container, ctx);
      });
    }
    var sprintBtn = container.querySelector("#btnStartSmartSprint");
    if (sprintBtn) {
      sprintBtn.addEventListener("click", function () {
        startAdaptiveSprint(container, ctx, 10);
      });
    }
    Array.prototype.forEach.call(container.querySelectorAll(".js-launch-session"), function (btn) {
      btn.addEventListener("click", function () {
        var sid = btn.getAttribute("data-session");
        ui.adaptiveFeed = null;
        navigateToSession(container, ctx, sid);
      });
    });
  }

  var _guidedRenderToken = 0;

  async function renderGuidedCourse(container, ctx) {
    var ui = ensureLearnUiState(ctx);
    _guidedRenderToken += 1;
    var myToken = _guidedRenderToken;
    var currentLearnerId = getLearnerId(ctx);
    var cachedLearnerId = ui.guidedCourse && (ui.guidedCourse._learnerId || ui.guidedCourse.learnerId);

    if (ui.guidedCourse && Array.isArray(ui.guidedCourse.topics) && ui.guidedCourse.topics.length && cachedLearnerId === currentLearnerId) {
      renderGuidedCourseShell(container, ctx);
      return;
    }
    if (ui.guidedCourse && cachedLearnerId !== currentLearnerId) {
      ui.guidedCourse = null;
      ui.guidedRepairFilm = null;
      ui.guidedLastTurn = null;
      ui.guidedActiveSkillId = null;
    }

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1 class="page-title">Learn</h1>' +
          '<p class="page-sub">Step-by-step Nepali PTE video lessons, or switch to Practice &amp; AI Feed anytime.</p>' +
        '</div>' +
      '</div>' +
      renderLearnModeBarHtml("guided") +
      '<div class="guided-course-shell">' +
        '<div class="card" style="display:flex;align-items:center;gap:12px">' +
          '<span class="spinner spinner-lg" aria-hidden="true"></span>' +
          '<div><strong>Loading Guided Nepali Course...</strong><div class="muted" style="font-size:13px">Syncing your 10 PTE mastery topics.</div></div>' +
        '</div>' +
      '</div>';
    wireLearnModeTabs(container, ctx);

    var data;
    try {
      data = await apiCall(ctx, "/api/learn/guided-course?learnerId=" + encodeURIComponent(currentLearnerId));
    } catch (_) {
      data = null;
    }
    if (myToken !== _guidedRenderToken || ui.learnHubMode !== "guided") return;
    if (data && Array.isArray(data.topics) && data.topics.length) {
      ui.guidedCourse = data;
    } else {
      ui.guidedCourse = buildOfflineGuidedCourseFallback(ctx);
    }
    ui.guidedCourse._learnerId = currentLearnerId;
    if (!ui.guidedActiveSkillId) {
      ui.guidedActiveSkillId = ui.guidedCourse.currentRecommendedSkillId || (ui.guidedCourse.topics[0] && ui.guidedCourse.topics[0].skillId) || "read-aloud";
    }
    renderGuidedCourseShell(container, ctx);
  }

  function renderLearnHub(container, ctx) {
    cleanupWorkspace();
    ensureLearnFallbackStyles();
    ensureManifestLoaded();
    if (!container) return;

    var ui = ensureLearnUiState(ctx);
    ui.adaptiveFeed = null;
    if (ui.learnHubMode === "practice") {
      renderPracticeFeedHub(container, ctx);
      return;
    }
    return renderGuidedCourse(container, ctx);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 1: Read Aloud (TOP SHOWCASE)
   * -------------------------------------------------------------------------- */
  function getSeenRaIds() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(RA_SEEN_STORAGE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function markSeenRaId(id) {
    if (!id) return;
    try {
      var list = getSeenRaIds().filter(function (x) { return x !== id; });
      list.push(id);
      if (list.length > 30) list = list.slice(-30);
      global.localStorage && global.localStorage.setItem(RA_SEEN_STORAGE_KEY, JSON.stringify(list));
    } catch (_) {}
  }

  function orderReadAloudPool(lessons, ctx) {
    var list = Array.isArray(lessons) ? lessons.slice() : [];
    var readiness = (ctx.state && ctx.state.dashboard && ctx.state.dashboard.continuousReadiness) || {};
    var focusCluster = readiness.learnRecommendations && readiness.learnRecommendations.recordingFocus && readiness.learnRecommendations.recordingFocus.cluster;
    var seen = getSeenRaIds();
    var ui = ensureLearnUiState(ctx);

    list.sort(function (a, b) {
      if (ui.raPassageId) {
        if (a.id === ui.raPassageId) return -1;
        if (b.id === ui.raPassageId) return 1;
      }
      var aSeen = seen.indexOf(a.id) !== -1 ? 1 : 0;
      var bSeen = seen.indexOf(b.id) !== -1 ? 1 : 0;
      if (aSeen !== bSeen) return aSeen - bSeen;
      var aMatch = focusCluster && a.clusterTag === focusCluster ? 0 : 1;
      var bMatch = focusCluster && b.clusterTag === focusCluster ? 0 : 1;
      return aMatch - bMatch;
    });
    return list;
  }

  function buildRaTokens(lesson) {
    if (Array.isArray(lesson.guideTokens) && lesson.guideTokens.length) {
      return lesson.guideTokens.map(function (t, idx) {
        return {
          index: idx,
          word: String(t.word || ""),
          syllableGuide: t.syllableGuide ? String(t.syllableGuide) : "",
          endingHighlight: t.endingHighlight ? String(t.endingHighlight) : "",
          pauseAfter: Boolean(t.pauseAfter),
          linkToNext: Boolean(t.linkToNext),
          tip: t.tip ? String(t.tip) : "",
        };
      });
    }
    var src = String(lesson.chunkedText || lesson.plainText || "").trim();
    var parts = src.split(/\s+/).filter(Boolean);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var raw = parts[i];
      if (raw === "/" || raw === "|" || raw === "│") {
        if (out.length) out[out.length - 1].pauseAfter = true;
        continue;
      }
      var cleanWord = raw.replace(/[·‿│/]/g, "");
      out.push({
        index: out.length,
        word: cleanWord,
        syllableGuide: raw.indexOf("·") !== -1 ? raw : "",
        endingHighlight: "",
        pauseAfter: /[,.;:]$/.test(cleanWord),
        linkToNext: false,
        tip: "",
      });
    }
    return out;
  }

  function formatWordWithGuides(tok, guidesOn) {
    if (!guidesOn) return esc(tok.word);
    var text = tok.syllableGuide || tok.word;
    var ending = tok.endingHighlight;
    var coreHtml = "";

    // Split ending safely while preserving trailing punctuation
    var punctMatch = text.match(/^(.+?)([.,!?;:]*)$/);
    var body = punctMatch ? punctMatch[1] : text;
    var punct = punctMatch ? punctMatch[2] : "";

    if (ending && body.toLowerCase().endsWith(ending.toLowerCase())) {
      var splitAt = body.length - ending.length;
      var stem = body.slice(0, splitAt);
      var endPart = body.slice(splitAt);
      coreHtml = renderSyllableMarkup(stem) + '<span class="ra-end-hl">' + esc(endPart) + '</span>' + esc(punct);
    } else {
      coreHtml = renderSyllableMarkup(body) + esc(punct);
    }
    return coreHtml;
  }

  function renderSyllableMarkup(str) {
    var segs = String(str || "").split("·");
    if (segs.length <= 1) return esc(str);
    return segs.map(function (s, sIdx) {
      var letters = s.replace(/[^a-zA-Z]/g, "");
      var isStressed = /[A-Z]{2,}/.test(letters) && !/[a-z]/.test(letters);
      return '<span class="ra-syl' + (isStressed ? ' is-stressed' : '') + '" style="--syl-idx:' + sIdx + '">' + esc(s) + '</span>';
    }).join('<span class="ra-syllable-dot">&middot;</span>');
  }

  function renderReadAloudWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var eng = getAudioEngine();
    var rawPool = Array.isArray(catalog.pronunciation) ? catalog.pronunciation : [];
    var pool = orderReadAloudPool(rawPool, ctx);
    if (!pool.length) {
      container.innerHTML = '<div class="card"><p>No Read Aloud passages loaded.</p></div>';
      return;
    }
    var idx = ((ui.raIndex % pool.length) + pool.length) % pool.length;
    var lesson = pool[idx];
    var nextLesson = pool[(idx + 1) % pool.length];
    ui.raPassageId = lesson.id;
    markSeenRaId(lesson.id);
    ensureItemTracking(ui, "read-aloud", lesson.id);

    preloadAndPrefetch(lesson.id, nextLesson && nextLesson.id, ui.accent);

    var tokens = buildRaTokens(lesson);
    var wordList = tokens.map(function (t) { return t.word; });
    var raMaxRecSec = clamp(Math.ceil((Math.max(8, tokens.length) * 0.62 + 5) / 5) * 5, 15, 40);
    var prog = getSessionProgress(ui, "read-aloud");
    var result = ui.raResult && ui.raResult.lessonId === lesson.id ? ui.raResult : null;
    var scoredWords = (result && result.result && result.result.reading && Array.isArray(result.result.reading.words))
      ? result.result.reading.words
      : [];

    var wsAlive = true;
    var activeSliceSeq = 0;
    registerCleanup(function () { wsAlive = false; });

    // Preload audio buffer + timings asynchronously for accurate word alignment & <10ms word slicing
    var resolved = resolveClip(lesson.id, ui.accent);
    var cachedTimings = null;
    var preloadedBuf = null;
    var alignedBufferWords = null;
    var timingsLoadPromise = null;

    function hasTrustedAlignedTimings(t) {
      return Boolean(t && (t.aligned === "whisper" || t.aligned === "forced") && Array.isArray(t.words) && t.words.length > 0);
    }

    function ensureAlignedBufferWords(buf) {
      if (!buf) return null;
      preloadedBuf = buf;
      if (hasTrustedAlignedTimings(cachedTimings)) {
        return null;
      }
      var curEngSt = eng && typeof eng.getState === "function" ? eng.getState() : null;
      if (curEngSt && curEngSt.clipId === lesson.id && hasTrustedAlignedTimings(curEngSt.timings)) {
        return null;
      }
      if (Array.isArray(alignedBufferWords) && alignedBufferWords.length === tokens.length) {
        return alignedBufferWords;
      }
      if (eng && typeof eng.alignWordsToBuffer === "function") {
        var aligned = eng.alignWordsToBuffer(buf, wordList);
        if (Array.isArray(aligned) && aligned.length) {
          alignedBufferWords = aligned;
          return alignedBufferWords;
        }
      }
      if (eng && typeof eng.buildFallbackTimings === "function") {
        var fb = eng.buildFallbackTimings(buf, wordList.join(" "));
        if (fb && Array.isArray(fb.words) && fb.words.length) {
          alignedBufferWords = fb.words;
          return alignedBufferWords;
        }
      }
      return null;
    }

    var needManifestWait = Boolean(eng && typeof eng.getManifest === "function" && !eng.getManifest() && typeof eng.loadManifest === "function");

    if (eng && typeof eng.loadTimings === "function") {
      var startTimingsLoad = function () {
        var curRes = resolveClip(lesson.id, ui.accent);
        resolved = curRes;
        if (curRes && curRes.accentMatched === false) return Promise.resolve(null);
        var tUrl = curRes && curRes.timingsUrl;
        if (!tUrl) return Promise.resolve(null);
        return Promise.resolve(eng.loadTimings(tUrl, null, lesson.plainText)).then(function (t) {
          if (wsAlive && t) cachedTimings = t;
          return t || null;
        }).catch(function () { return null; });
      };
      timingsLoadPromise = needManifestWait
        ? Promise.resolve(ensureManifestLoaded()).then(startTimingsLoad)
        : startTimingsLoad();
    }

    if (eng && typeof eng.preload === "function") {
      var startRaPreload = function () {
        var curRes = resolveClip(lesson.id, ui.accent);
        resolved = curRes;
        if (!curRes || curRes.accentMatched === false || curRes.knownMissing || !curRes.url) {
          return Promise.resolve(null);
        }
        return eng.preload({
          clipId: lesson.id,
          url: curRes.url,
          fallbackUrl: curRes.fallbackUrl,
          accent: ui.accent,
        });
      };
      var preloadProm = needManifestWait
        ? Promise.resolve(ensureManifestLoaded()).then(startRaPreload)
        : startRaPreload();
      preloadProm.then(function (buf) {
        if (!wsAlive || !buf) return;
        preloadedBuf = buf;
        if (hasTrustedAlignedTimings(cachedTimings)) return;
        if (timingsLoadPromise && !cachedTimings) {
          timingsLoadPromise.then(function () {
            if (wsAlive && !hasTrustedAlignedTimings(cachedTimings)) {
              ensureAlignedBufferWords(buf);
            }
          }).catch(function () {
            if (wsAlive) ensureAlignedBufferWords(buf);
          });
        } else {
          ensureAlignedBufferWords(buf);
        }
      }).catch(function () {});
    }

    function getWordTiming(wordIndex) {
      if (cachedTimings && (cachedTimings.aligned === "whisper" || cachedTimings.aligned === "forced") && Array.isArray(cachedTimings.words) && cachedTimings.words[wordIndex]) {
        return cachedTimings.words[wordIndex];
      }
      var engSt = eng && typeof eng.getState === "function" ? eng.getState() : null;
      if (engSt && engSt.clipId === lesson.id && engSt.timings && Array.isArray(engSt.timings.words) && engSt.timings.words[wordIndex]) {
        return engSt.timings.words[wordIndex];
      }
      if (Array.isArray(alignedBufferWords) && alignedBufferWords[wordIndex]) {
        return alignedBufferWords[wordIndex];
      }
      if (cachedTimings && Array.isArray(cachedTimings.words) && cachedTimings.words[wordIndex]) {
        return cachedTimings.words[wordIndex];
      }
      var approxDurMs = Math.max(8000, tokens.length * 420);
      var slot = approxDurMs / Math.max(1, tokens.length);
      return {
        i: wordIndex,
        w: tokens[wordIndex] ? tokens[wordIndex].word : "",
        s: Math.round(wordIndex * slot),
        e: Math.round((wordIndex + 1) * slot),
      };
    }

    function buildWordSpanScoreClass(wIdx) {
      var sw = scoredWords[wIdx];
      if (!sw) return "";
      var flag = String(sw.flag || sw.status || "").toLowerCase();
      if (flag === "ok" || flag === "good" || flag === "matched") return " score-good";
      if (flag === "near" || flag === "mid" || flag === "slipped" || flag === "ending_dropped") return " score-mid";
      if (flag === "missed" || flag === "weak" || flag === "wrong" || flag === "omitted") return " score-weak";
      return "";
    }

    var viewMode = (ui.raViewMode === "both" || ui.raViewMode === "guided" || ui.raViewMode === "clean")
      ? ui.raViewMode
      : (ui.guidesOn === false ? "clean" : "both");
    ui.raViewMode = viewMode;
    ui.guidesOn = viewMode !== "clean";

    function buildPassageWordsHtml(guided) {
      return tokens.map(function (tok, wIdx) {
        var cls = "ra-word" + buildWordSpanScoreClass(wIdx);
        var out = '<span class="' + cls + '" role="button" tabindex="0" data-word-idx="' + wIdx + '">' + formatWordWithGuides(tok, guided) + '</span>';
        if (guided && tok.linkToNext && wIdx < tokens.length - 1) {
          out += ' <span class="ra-link-arc" data-after-word="' + wIdx + '" aria-hidden="true">&#8255;</span> ';
        } else {
          out += " ";
        }
        if (guided && tok.pauseAfter && wIdx < tokens.length - 1) {
          out += '<span class="ra-pause-bar" data-after-word="' + wIdx + '" aria-hidden="true">|</span> ';
        }
        return out;
      }).join("");
    }

    var cleanPaneHtml =
      '<div class="ra-pane ra-pane-clean">' +
        '<div class="ra-pane-head">' +
          '<span class="ra-pane-label">Exam Text &middot; Clean View</span>' +
        '</div>' +
        '<div class="ra-stage-text ra-stage-text-clean" id="raPassageTextClean">' + buildPassageWordsHtml(false) + '</div>' +
      '</div>';

    var miniLegendHtml =
      '<div class="ra-mini-legend" aria-label="Pronunciation guide key">' +
        '<span class="ra-legend-item"><span class="ra-legend-sample ra-legend-stress">CAPS</span> Stress</span>' +
        '<span class="ra-legend-sep" aria-hidden="true">&middot;</span>' +
        '<span class="ra-legend-item"><span class="ra-link-arc">&#8255;</span> Link</span>' +
        '<span class="ra-legend-sep" aria-hidden="true">&middot;</span>' +
        '<span class="ra-legend-item"><span class="ra-pause-bar" style="margin:0 2px">|</span> Pause</span>' +
        '<span class="ra-legend-sep" aria-hidden="true">&middot;</span>' +
        '<span class="ra-legend-item"><span class="ra-end-hl">Final</span> sound</span>' +
      '</div>';

    var guidedPaneHtml =
      '<div class="ra-pane ra-pane-guided">' +
        '<div class="ra-pane-head">' +
          '<span class="ra-pane-label">Pronunciation Coach &middot; Stress, Linking &amp; Final Sounds</span>' +
          miniLegendHtml +
        '</div>' +
        '<div class="ra-stage-text ra-stage-text-guided" id="raPassageText">' + buildPassageWordsHtml(true) + '</div>' +
      '</div>';

    var stageBodyHtml = viewMode === "both"
      ? (cleanPaneHtml + '<div class="ra-pane-divider" role="separator" aria-hidden="true"></div>' + guidedPaneHtml)
      : viewMode === "guided"
        ? guidedPaneHtml
        : cleanPaneHtml;

    // Feedback strip ONLY after user records this passage
    var feedbackHtml = "";
    if (result && result.result) {
      var r = result.result;
      var dropped = Array.isArray(r.droppedConsonants) ? r.droppedConsonants : [];
      var wpm = r.wpm || (r.reading && r.reading.wcpm) || 0;
      var acc = r.reading && typeof r.reading.accuracy === "number" ? Math.round(r.reading.accuracy * (r.reading.accuracy <= 1 ? 100 : 1)) : null;
      var pteScore = r.pteScore || (r.graded && r.graded.overall) || null;
      feedbackHtml =
        '<div class="card js-feedback-card" style="padding:18px 20px">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              (pteScore ? '<span class="chip chip-blue">Estimated Read Aloud ~' + Math.round(pteScore) + '/90</span>' : '') +
              (acc !== null ? '<span class="chip chip-ok">' + acc + '% word accuracy</span>' : '') +
              (wpm ? '<span class="chip chip-neutral">' + Math.round(wpm) + ' WPM &middot; ' + esc(r.pacing || "Steady") + '</span>' : '') +
            '</div>' +
            '<span class="muted" style="font-size:13px">Tap any highlighted word above to compare your audio with the example.</span>' +
          '</div>' +
          (dropped.length
            ? '<div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:7px;align-items:center">' +
                '<strong style="font-size:13px;color:var(--ink)">Endings to sharpen:</strong> ' +
                dropped.map(function (d) {
                  return '<span class="chip chip-flame">' + esc(d.expected) + (d.heard ? (' &rarr; heard "' + esc(d.heard) + '"') : '') + '</span>';
                }).join("") +
              '</div>'
            : '<div class="coach-callout callout-ok" style="margin-top:12px">Clean final consonants across the passage.</div>') +
          ((result.nepaliCoachTip || (r.tips && r.tips.length))
            ? '<div class="nepali-coach-callout"><div class="nepali-coach-label">Pronunciation Tip</div><div>' + esc(result.nepaliCoachTip || r.tips[0]) + '</div></div>'
            : '') +
        '</div>';
    }

    var topbarHtml = renderSessionTopbar(container, ctx, "read-aloud", {
      stepIndex: idx % 5,
      totalSteps: 5,
      subtitle: "Passage " + (idx + 1) + " of " + pool.length + " · " + (lesson.focusTag || "Clarity & Pacing"),
      hasResult: Boolean(result),
    });

    container.innerHTML =
      '<div class="session-workspace">' +
        topbarHtml +
        '<div class="ra-stage-card' + (viewMode === "clean" ? " guides-off" : "") + ' ra-view-' + viewMode + '" id="raStageCard">' +
          '<div class="ra-stage-header">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
              '<span class="chip chip-blue">' + esc(lesson.focusTag || "Clear Speech") + '</span>' +
              '<span class="chip chip-neutral">Target ' + esc((lesson.targetWpmRange && lesson.targetWpmRange.join("–")) || "130–160") + ' WPM</span>' +
            '</div>' +
            '<span class="muted" style="font-size:12.5px">' + (result ? "Click any word to play & compare" : "Click any word to hear pronunciation") + '</span>' +
          '</div>' +
          stageBodyHtml +
          '<div id="raWordPopoverHost"></div>' +
        '</div>' +
        '<div class="ra-main-dock">' +
          '<div class="ra-dock-audio" id="raDockPlayer"></div>' +
          '<div class="ra-dock-record">' +
            '<div class="level-bars" id="raLiveBars" aria-hidden="true" style="display:none"><span></span><span></span><span></span><span></span><span></span><span></span></div>' +
            '<span class="rec-timer" id="raRecTimer" style="display:none">00:00 / ' + fmtTimer(raMaxRecSec) + '</span>' +
            '<button type="button" class="btn-dock-record" id="btnRaRecord">' + svgIcon("mic") + ' <span>Record passage (' + raMaxRecSec + 's)</span></button>' +
            (ui.raRec && ui.raRec.audioUrl ? '<button type="button" class="btn btn-secondary" id="btnRaYourTake">' + svgIcon("play") + ' <span>Your take</span></button>' : '') +
            (result ? '<button type="button" class="btn btn-primary" id="btnRaNext">Next passage ' + svgIcon("arrowRight") + '</button>' : '') +
          '</div>' +
        '</div>' +
        renderConfidenceBarHtml(ui, "read-aloud", { compactToggle: true }) +
        feedbackHtml +
        (result ? buildGuestDivergenceHtml(ctx, "read-aloud", 45, "Next passage") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "read-aloud", {
      onSpeedChange: function (sp) { if (eng && typeof eng.setRate === "function") eng.setRate(sp); },
      onAccentChange: function () { renderReadAloudWorkspace(container, ctx, catalog); },
      onGuidesChange: function () { renderReadAloudWorkspace(container, ctx, catalog); },
      onHelp: function () { openReadAloudGuideModal(ctx, lesson); },
    });
    wireConfidenceBar(ws, ui, "read-aloud");

    // Live guide-driven word highlighter (without rebuilding DOM, synchronized across both panes)
    function highlightWord(wIdx, clsName, durMs) {
      var allWordNodes = container.querySelectorAll(".ra-word[data-word-idx]");
      var allLinkNodes = container.querySelectorAll(".ra-link-arc[data-after-word]");
      var allPauseNodes = container.querySelectorAll(".ra-pause-bar[data-after-word]");
      var isSpeak = clsName === "is-speaking" && wIdx >= 0;
      var durStr = isSpeak ? (clamp(Number(durMs) || 420, 220, 1200) + "ms") : "";
      for (var i = 0; i < allWordNodes.length; i++) {
        var el = allWordNodes[i];
        var elIdx = Number(el.getAttribute("data-word-idx"));
        var hadSpeak = isSpeak && el.classList.contains("is-speaking");
        el.classList.remove("is-speaking", "is-active");
        if (elIdx === wIdx && clsName) {
          if (isSpeak) {
            el.style.setProperty("--word-dur", durStr);
            if (hadSpeak) void el.offsetWidth;
          } else {
            el.style.removeProperty("--word-dur");
          }
          el.classList.add(clsName);
        } else {
          el.style.removeProperty("--word-dur");
        }
      }
      for (var j = 0; j < allLinkNodes.length; j++) {
        var lEl = allLinkNodes[j];
        var lIdx = Number(lEl.getAttribute("data-after-word"));
        var linkOn = isSpeak && lIdx === wIdx;
        if (linkOn) lEl.style.setProperty("--word-dur", durStr);
        else lEl.style.removeProperty("--word-dur");
        lEl.classList.toggle("is-linking", linkOn);
      }
      for (var k = 0; k < allPauseNodes.length; k++) {
        var pEl = allPauseNodes[k];
        var pIdx = Number(pEl.getAttribute("data-after-word"));
        var pauseOn = isSpeak && pIdx === wIdx;
        if (pauseOn) pEl.style.setProperty("--word-dur", durStr);
        else pEl.style.removeProperty("--word-dur");
        pEl.classList.toggle("is-pausing", pauseOn);
      }
    }

    // Mount Listen to example player inside .ra-dock-audio
    var playerHost = container.querySelector("#raDockPlayer");
    mountAudioPlayer(playerHost, {
      clipId: lesson.id,
      accent: ui.accent,
      text: lesson.plainText,
      rate: ui.speed,
      loop: ui.loop,
      playLabel: "Listen to example",
      playingLabel: "Listening to example",
      pauseLabel: "Pause example",
      resumeLabel: "Resume example",
      onWordChange: function (wIdx) {
        if (wIdx < 0) {
          highlightWord(-1, "");
          return;
        }
        var t = getWordTiming(wIdx);
        var rate = (eng && eng.getState && eng.getState().rate) || ui.speed || 1.0;
        var durMs = Math.max(220, Math.round(((Number(t && t.e) || 0) - (Number(t && t.s) || 0)) / rate));
        highlightWord(wIdx, "is-speaking", durMs);
      },
      onEnd: function () { highlightWord(-1, ""); },
      onError: function () {
        highlightWord(-1, "");
        callToast(ctx, "Example audio unavailable offline — tap Record to practice anytime.", "info");
      },
    });

    async function sliceIdealWord(wIdx, rate) {
      if (!eng) return;
      activeSliceSeq += 1;
      var mySeq = activeSliceSeq;
      var useRate = rate || 1.0;
      try {
        var timingsWait = (!cachedTimings && timingsLoadPromise)
          ? timingsLoadPromise.catch(function () { return null; })
          : Promise.resolve(cachedTimings);
        var curRes = resolveClip(lesson.id, ui.accent);
        resolved = curRes;
        var skipStatic = Boolean(curRes && curRes.accentMatched === false);
        var bufWait = (!skipStatic && typeof eng.preload === "function" && curRes && curRes.url)
          ? eng.preload({
              clipId: lesson.id,
              url: curRes.url,
              fallbackUrl: curRes.fallbackUrl,
              accent: ui.accent,
            }).catch(function () { return preloadedBuf; })
          : Promise.resolve(preloadedBuf);
        var pair = await Promise.all([bufWait, timingsWait]);
        var buf = pair[0];
        if (!wsAlive || mySeq !== activeSliceSeq) return;
        if (buf) {
          preloadedBuf = buf;
          if (!hasTrustedAlignedTimings(cachedTimings) && (!alignedBufferWords || !alignedBufferWords.length)) {
            ensureAlignedBufferWords(buf);
          }
        }
        var t = getWordTiming(wIdx);
        var startMs = Math.max(0, Number(t.s) || 0);
        var endMs = Math.max(startMs + 90, Number(t.e) || (startMs + 420));
        var durMs = Math.round((endMs - startMs) / useRate);
        highlightWord(wIdx, "is-speaking", durMs);
        if (typeof eng.playWordSlice === "function") {
          await eng.playWordSlice(buf || (!skipStatic && curRes && curRes.url) || lesson.id, startMs, endMs, useRate, {
            fallbackUrl: skipStatic ? undefined : (curRes && curRes.fallbackUrl),
            clipId: lesson.id,
            accent: ui.accent,
            padBeforeSec: 0.018,
            padAfterSec: 0.035,
          });
        }
        if (!wsAlive || mySeq !== activeSliceSeq) return;
        if (ui.raSelectedWordIdx === wIdx) {
          highlightWord(wIdx, "is-active");
        } else {
          highlightWord(-1, "");
        }
      } catch (_) {
        if (wsAlive && mySeq === activeSliceSeq) {
          if (ui.raSelectedWordIdx === wIdx) highlightWord(wIdx, "is-active");
          else highlightWord(-1, "");
        }
        callToast(ctx, "Word audio slice unavailable right now.", "info");
      }
    }

    function openWordPopover(wIdx) {
      var popHost = container.querySelector("#raWordPopoverHost");
      if (!popHost) return;
      var tok = tokens[wIdx];
      if (!tok) return;
      var hasScore = Boolean(result);
      var sw = scoredWords[wIdx] || {};
      var heard = sw.heard || sw.submitted || "";
      var flag = String(sw.flag || sw.status || "ok").toLowerCase();
      var pct = typeof sw.accuracy === "number" ? Math.round(sw.accuracy)
        : flag === "ok" || flag === "good" ? 96
        : flag === "near" || flag === "mid" || flag === "ending_dropped" ? 64
        : 42;
      var badgeCls = !hasScore ? "mid" : pct >= 85 ? "good" : pct >= 60 ? "mid" : "weak";
      var cleanWord = tok.word.replace(/[.,!?;:]+$/, "");

      var tip = tok.tip || "";
      if (!tip && r_droppedMatch(result, tok.word)) {
        tip = r_droppedMatch(result, tok.word).tip || "Hold the ending consonant cleanly before pausing.";
      }
      if (!tip) {
        tip = !hasScore || pct >= 85
          ? "Notice the stressed syllable and release the final consonant cleanly."
          : "Pronounce every syllable steadily and finish the final sound clearly.";
      }

      var retryState = ui.raWordRetried[lesson.id + ":" + wIdx];
      var canPlayYours = Boolean(hasScore && ui.raRec && (ui.raRec.audioBuffer || ui.raRec.audioBufferPromise || ui.raRec.recordingId || ui.raRec.audioUrl));
      var autoTag = hasScore ? "Played automatically · Compare take" : "Word Study · Played automatically";
      var badgeHtml = hasScore
        ? '<span class="wp-score-badge ' + badgeCls + '">' + pct + '% match</span>'
        : '<span class="wp-score-badge good" style="background:rgba(37,99,235,0.22);color:#93c5fd">Study mode</span>';
      var heardLine = hasScore
        ? (esc(cleanWord) + ' &middot; ' + pct + '% match' + (heard ? (' &middot; Heard as \'' + esc(heard) + '\'') : (pct >= 85 ? ' &middot; Heard clearly' : ' &middot; Soft ending or slip')))
        : (esc(cleanWord) + ' &middot; Listen at 1x or 0.75x, then record the passage below to check your match.');

      popHost.innerHTML =
        '<div class="word-popover-dark" role="region" aria-label="Word pronunciation details">' +
          '<div class="wp-head">' +
            '<div>' +
              '<div class="wp-auto-tag">' + autoTag + '</div>' +
              '<div class="wp-word-wrap">' +
                '<span class="wp-word">' + esc(tok.word) + '</span>' +
                badgeHtml +
              '</div>' +
            '</div>' +
            '<button type="button" class="wp-close js-wp-close" aria-label="Close word details">&times;</button>' +
          '</div>' +
          '<div class="wp-heard-line">' + heardLine + '</div>' +
          '<div class="wp-actions">' +
            '<button type="button" class="wp-btn wp-play-ideal js-wp-ideal">' + svgIcon("play") + ' <span>Ideal (1x)</span></button>' +
            '<button type="button" class="wp-btn wp-play-slow js-wp-ideal-slow">' + svgIcon("play") + ' <span>Ideal (0.75x)</span></button>' +
            (canPlayYours ? '<button type="button" class="wp-btn wp-play-yours js-wp-yours">' + svgIcon("volume") + ' <span>How you said it</span></button>' : '') +
            '<button type="button" class="wp-btn wp-play-slow js-wp-retry">' + svgIcon("mic") + ' <span>' + (retryState ? "Retry again" : "Try this word") + '</span></button>' +
          '</div>' +
          (retryState ? '<div class="ra-retry-box"><span>' + esc(retryState.label) + '</span>' + (retryState.rec && retryState.rec.audioUrl ? '<button type="button" class="wp-btn wp-play-yours js-wp-retry-play" style="min-height:30px;padding:3px 10px;font-size:12px">' + svgIcon("play") + ' Play retry</button>' : '') + '</div>' : '') +
          '<div class="wp-tip">' + esc(tip) + '</div>' +
        '</div>';

      popHost.querySelector(".js-wp-close").addEventListener("click", function () {
        activeSliceSeq += 1;
        if (eng && typeof eng.stopWordSlice === "function") {
          try { eng.stopWordSlice(); } catch (_) {}
        }
        ui.raSelectedWordIdx = null;
        highlightWord(-1, "");
        popHost.innerHTML = "";
      });
      popHost.querySelector(".js-wp-ideal").addEventListener("click", function () {
        sliceIdealWord(wIdx, 1.0);
      });
      popHost.querySelector(".js-wp-ideal-slow").addEventListener("click", function () {
        sliceIdealWord(wIdx, 0.75);
      });
      var yoursBtn = popHost.querySelector(".js-wp-yours");
      if (yoursBtn) {
        yoursBtn.addEventListener("click", async function () {
          var timing = await resolveUserWordTimingAsync(wIdx, ui.raRec, result, tokens);
          if (eng && typeof eng.playUserWordSlice === "function" && ui.raRec) {
            eng.playUserWordSlice(ui.raRec, timing.s, timing.e, 1.0).catch(function () {
              toggleUserTakePlayback(ui.raRec, null, "How you said it");
            });
          } else {
            toggleUserTakePlayback(ui.raRec, null, "How you said it");
          }
        });
      }
      var retryPlayBtn = popHost.querySelector(".js-wp-retry-play");
      if (retryPlayBtn && retryState && retryState.rec) {
        retryPlayBtn.addEventListener("click", function () {
          toggleUserTakePlayback(retryState.rec, retryPlayBtn, "Play retry");
        });
      }
      var retryBtn = popHost.querySelector(".js-wp-retry");
      retryBtn.addEventListener("click", async function () {
        if (!eng || typeof eng.startRecording !== "function") {
          callToast(ctx, "Microphone unavailable for word retry.", "info");
          return;
        }
        retryBtn.disabled = true;
        retryBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span> <span>Say "' + esc(cleanWord) + '"...</span>';
        try {
          await eng.startRecording({
            maxDurationSec: 3.5,
            silenceAutoStopMs: 1200,
            initialSilenceAutoStopMs: 2500,
            onAutoStop: function (rec) {
              ui.raWordRetried[lesson.id + ":" + wIdx] = {
                rec: rec,
                label: rec && rec.heardSpeech ? "Retry captured — compare with Ideal (0.75x)!" : "Speak slightly louder on retry.",
              };
              openWordPopover(wIdx);
            },
          });
        } catch (_) {
          retryBtn.disabled = false;
          retryBtn.innerHTML = svgIcon("mic") + " <span>Try this word</span>";
        }
      });
    }

    function r_droppedMatch(resObj, word) {
      if (!resObj || !resObj.result || !Array.isArray(resObj.result.droppedConsonants)) return null;
      var clean = String(word || "").toLowerCase().replace(/[^a-z']/g, "");
      for (var i = 0; i < resObj.result.droppedConsonants.length; i++) {
        var d = resObj.result.droppedConsonants[i];
        if (String(d.expected || "").toLowerCase().replace(/[^a-z']/g, "") === clean) return d;
      }
      return null;
    }

    async function resolveUserWordTimingAsync(wIdx, rec, resObj, toks) {
      if (resObj && Array.isArray(resObj.wordTimestamps) && resObj.wordTimestamps[wIdx]) {
        return resObj.wordTimestamps[wIdx];
      }
      var buf = rec && rec.audioBuffer;
      if (!buf && rec && rec.audioBufferPromise) {
        try { buf = await rec.audioBufferPromise; } catch (_) { buf = null; }
      }
      if (eng && typeof eng.estimateUserWordTimestamps === "function" && buf) {
        var est = eng.estimateUserWordTimestamps(buf, toks.map(function (t) { return t.word; }));
        if (Array.isArray(est) && est[wIdx]) return est[wIdx];
      }
      var durMs = Math.max(1500, ((rec && rec.durationSec) || 12) * 1000);
      var slot = durMs / Math.max(1, toks.length);
      return { s: Math.round(wIdx * slot), e: Math.round((wIdx + 1) * slot) };
    }

    var wordNodes = Array.prototype.slice.call(container.querySelectorAll(".ra-word[data-word-idx]"));
    wordNodes.forEach(function (wEl) {
      function onTapWord() {
        var wIdx = Number(wEl.getAttribute("data-word-idx"));
        if (isNaN(wIdx)) return;
        ui.raSelectedWordIdx = wIdx;
        highlightWord(wIdx, "is-active");
        // Click ANY word immediately plays ideal pronunciation and opens dark floating Word Popover
        sliceIdealWord(wIdx, 1.0);
        openWordPopover(wIdx);
      }
      wEl.addEventListener("click", onTapWord);
      wEl.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          onTapWord();
        }
      });
    });

    if (ui.raSelectedWordIdx !== null && tokens[ui.raSelectedWordIdx]) {
      highlightWord(ui.raSelectedWordIdx, "is-active");
      openWordPopover(ui.raSelectedWordIdx);
    } else if (eng && typeof eng.getState === "function") {
      var curRaSt = eng.getState();
      if (curRaSt && curRaSt.clipId === lesson.id && curRaSt.status === "playing" && curRaSt.activeWordIdx >= 0) {
        var curT = getWordTiming(curRaSt.activeWordIdx);
        var curRate = curRaSt.rate || ui.speed || 1.0;
        var curDurMs = Math.max(220, Math.round(((Number(curT && curT.e) || 0) - (Number(curT && curT.s) || 0)) / curRate));
        highlightWord(curRaSt.activeWordIdx, "is-speaking", curDurMs);
      }
    }

    // Main Dock Recording flow
    var recBtn = container.querySelector("#btnRaRecord");
    var barsWrap = container.querySelector("#raLiveBars");
    var recTimer = container.querySelector("#raRecTimer");
    var raRecording = false;
    var raStopping = false;
    var raBars = barsWrap ? Array.prototype.slice.call(barsWrap.querySelectorAll("span")) : [];

    function setRaSavingUi() {
      if (recBtn) {
        recBtn.classList.remove("is-recording");
        recBtn.classList.add("is-saving");
        recBtn.disabled = true;
        recBtn.innerHTML = '<span class="spinner" aria-hidden="true"></span> <span>Saving &amp; scoring…</span>';
      }
      if (barsWrap) barsWrap.style.display = "none";
      if (recTimer) recTimer.style.display = "none";
      highlightWord(-1, "");
    }

    async function handleRaRecordingResult(rec) {
      ui.raRec = rec;
      ui.raSelectedWordIdx = null;
      setRaSavingUi();

      try {
        var meta = getItemSubmissionMeta(ui, "read-aloud");
        var res = await apiCall(ctx, "/api/learn/read-aloud-check", {
          learnerId: getLearnerId(ctx),
          lessonId: lesson.id,
          audioBase64: rec.base64,
          mimeType: rec.mimeType,
          durationSeconds: rec.durationSec,
          responseMode: "voice",
          acousticMetrics: rec.acousticMetrics,
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        });
        ui.raResult = Object.assign({ lessonId: lesson.id }, res);
        markSessionStepDone(ui, "read-aloud", idx, res.xpAwarded || 45);
        emitPracticeScored(ctx, res, "read-aloud", "read_aloud", 45);
        resetItemTracking(ui, "read-aloud", lesson.id);
        renderReadAloudWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not score Read Aloud recording.", "error");
        renderReadAloudWorkspace(container, ctx, catalog);
      }
    }

    if (recBtn) {
      recBtn.addEventListener("click", async function () {
        if (!eng || typeof eng.startRecording !== "function") {
          callToast(ctx, "Microphone recording is unavailable in this browser.", "error");
          return;
        }
        if (raStopping) return;
        if (raRecording) {
          raRecording = false;
          raStopping = true;
          setRaSavingUi();
          try {
            var stopped = await eng.stopRecording("manual");
            if (!stopped && typeof eng.whenRecordingSettled === "function") {
              stopped = await eng.whenRecordingSettled().catch(function () { return null; });
            }
            if (!stopped) throw new Error("No recording captured.");
            await handleRaRecordingResult(stopped);
          } catch (stopErr) {
            raStopping = false;
            if (recBtn) {
              recBtn.classList.remove("is-recording", "is-saving");
              recBtn.disabled = false;
              recBtn.innerHTML = svgIcon("mic") + " <span>Record passage (" + raMaxRecSec + "s)</span>";
            }
            callToast(ctx, (stopErr && stopErr.message) || "Could not save Read Aloud recording.", "error");
          }
          return;
        }
        try {
          try { eng.stop(); } catch (_) {}
          try { eng.stopWordSlice(); } catch (_) {}
          stopUserTakePlayback();
          raStopping = false;
          raRecording = true;
          recBtn.disabled = false;
          recBtn.classList.remove("is-saving");
          recBtn.classList.add("is-recording");
          recBtn.innerHTML = svgIcon("stop") + " <span>Stop &amp; score</span>";
          if (barsWrap) barsWrap.style.display = "inline-flex";
          if (recTimer) {
            recTimer.textContent = "00:00 / " + fmtTimer(raMaxRecSec);
            recTimer.style.display = "inline";
          }

          await eng.startRecording({
            maxDurationSec: raMaxRecSec,
            silenceAutoStopMs: 3500,
            initialSilenceAutoStopMs: 6500,
            onLevel: function (lvl) {
              var b = clamp(lvl || 0, 0, 1);
              for (var i = 0; i < raBars.length; i++) {
                raBars[i].style.height = clamp(Math.round(4 + b * 18 * (i % 2 ? 1.15 : 0.78)), 4, 22) + "px";
              }
            },
            onTick: function (elapsedSec, maxD) {
              if (recTimer) recTimer.textContent = fmtTimer(elapsedSec) + " / " + fmtTimer(maxD || raMaxRecSec);
              // Gentle synced reading cursor during recording (~2.3 words/sec)
              var estWordIdx = Math.min(tokens.length - 1, Math.floor(elapsedSec * 2.35));
              highlightWord(estWordIdx, "is-active");
            },
            onAutoStop: async function (rec) {
              if (raStopping) return;
              raRecording = false;
              raStopping = true;
              setRaSavingUi();
              await handleRaRecordingResult(rec);
            },
          });
        } catch (err) {
          raRecording = false;
          raStopping = false;
          recBtn.disabled = false;
          recBtn.classList.remove("is-recording", "is-saving");
          recBtn.innerHTML = svgIcon("mic") + " <span>Record passage (" + raMaxRecSec + "s)</span>";
          if (barsWrap) barsWrap.style.display = "none";
          if (recTimer) recTimer.style.display = "none";
          callToast(ctx, "Allow microphone permission to record Read Aloud.", "error");
        }
      });
    }

    registerCleanup(function () {
      if (raRecording && eng) {
        raRecording = false;
        try { eng.cancelRecording(); } catch (_) {}
      }
    });

    var yourTakeBtn = container.querySelector("#btnRaYourTake");
    if (yourTakeBtn && ui.raRec) {
      yourTakeBtn.addEventListener("click", function () {
        toggleUserTakePlayback(ui.raRec, yourTakeBtn, "Your take");
      });
    }

    function goNextPassage() {
      ui.raIndex = (idx + 1) % pool.length;
      ui.raPassageId = pool[ui.raIndex].id;
      ui.raResult = null;
      ui.raRec = null;
      ui.raSelectedWordIdx = null;
      resetItemTracking(ui, "read-aloud", ui.raPassageId);
      renderReadAloudWorkspace(container, ctx, catalog);
    }

    var nextBtn = container.querySelector("#btnRaNext");
    if (nextBtn) nextBtn.addEventListener("click", goNextPassage);
    wireGuestDivergence(ws, container, ctx, goNextPassage);

    // Auto-open interactive Guide modal ONCE on first Read Aloud practice visit
    var guideSeen = false;
    try { guideSeen = Boolean(global.localStorage && global.localStorage.getItem(RA_GUIDE_STORAGE_KEY)); } catch (_) {}
    if (!guideSeen && !ui.raGuidesForcedClosed && getEffectiveStudioPhase(ctx, ui, "read-aloud", Boolean(result)) === "practice") {
      ui.raGuidesForcedClosed = true;
      openReadAloudGuideModal(ctx, lesson);
    }
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 2: Repeat Sentence (16-sentence 7/10/13/16w Difficulty Ladder)
   * -------------------------------------------------------------------------- */
  function renderRepeatSentenceWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var eng = getAudioEngine();
    var all = Array.isArray(catalog.repeatLadder) ? catalog.repeatLadder : [];
    var filtered = ui.rsFilterCount === "all"
      ? all
      : all.filter(function (s) { return String(s.wordCount) === String(ui.rsFilterCount); });
    if (!filtered.length) filtered = all;
    if (!filtered.length) {
      container.innerHTML = '<div class="card"><p>No Repeat Sentence items found.</p></div>';
      return;
    }
    var idx = ((ui.rsIndex % filtered.length) + filtered.length) % filtered.length;
    var step = filtered[idx];
    var nextStep = filtered[(idx + 1) % filtered.length];
    ensureItemTracking(ui, "repeat-sentence", step.id);
    preloadAndPrefetch(step.id, nextStep && nextStep.id, ui.accent);

    var result = ui.rsResult && ui.rsResult.stepId === step.id ? ui.rsResult : null;

    var filterHtml = ["all", "7", "10", "13", "16"].map(function (val) {
      var label = val === "all" ? "All (16)" : val + " words";
      return '<button type="button" class="seg-btn' + (String(ui.rsFilterCount) === val ? " active" : "") + ' js-rs-filter" data-wc="' + val + '">' + label + '</button>';
    }).join("");

    var chunksHtml = ui.rsRevealChunks
      ? '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">' +
          (step.chunks && step.chunks.length ? step.chunks : [step.sentence]).map(function (c) {
            return '<span class="chip chip-blue">' + esc(c) + '</span>';
          }).join("") +
        '</div>'
      : '<div class="muted" style="font-size:13.5px">Listen from memory first — reveal phrasing chunks only if you want a visual hint.</div>';

    var resHtml = "";
    if (result && result.result) {
      var r = result.result;
      var seq = Array.isArray(r.sequence) ? r.sequence : [];
      var rsMissed = [];
      var rsNear = [];
      var rsExtra = [];
      var diffChips = seq.map(function (item) {
        var st = normalizeDiffStatus(item.status);
        var cls = st === "ok" ? "diff-ok" : st === "near" ? "diff-near" : st === "extra" ? "diff-extra" : "diff-miss";
        var label = st === "ok"
          ? ("✓ " + (item.word || item.submitted || ""))
          : st === "near"
            ? ("~ " + (item.submitted ? (item.submitted + " → " + (item.word || "")) : (item.word || "")))
            : st === "extra"
              ? ("+ " + (item.submitted || item.word || ""))
              : ("✗ " + (item.word || item.submitted || ""));
        if (st === "miss" && (item.word || item.submitted)) rsMissed.push(item.word || item.submitted);
        if (st === "near") rsNear.push((item.submitted ? item.submitted + " → " : "") + (item.word || ""));
        if (st === "extra" && (item.submitted || item.word)) rsExtra.push(item.submitted || item.word);
        return '<span class="chip ' + cls + '">' + esc(label) + '</span>';
      }).join("");
      var rsRightTxt = (r.score || 0) + " of " + (r.maxScore || seq.length || step.wordCount) + " words repeated in exact sequence.";
      var rsLostParts = [];
      if (rsMissed.length) rsLostParts.push("Missed: " + rsMissed.slice(0, 4).join(", "));
      if (rsNear.length) rsLostParts.push("Near: " + rsNear.slice(0, 3).join(", "));
      if (rsExtra.length) rsLostParts.push("Extra: " + rsExtra.slice(0, 3).join(", "));
      var rsLostTxt = rsLostParts.length ? rsLostParts.join(" · ") : "Clean recall with zero dropped or extra words.";
      var rsFixTxt = result.bandTip || (rsMissed.length ? ("Group \"" + rsMissed.slice(0, 3).join(" ") + "\" inside its meaning chunk and start speaking immediately.") : "Step up to the next word-count tier.");
      resHtml =
        '<div class="card js-feedback-card">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<span class="chip chip-blue">' + (result.accuracyPct != null ? Math.round(result.accuracyPct) + '% exact recall' : (r.score + '/' + r.maxScore + ' words')) + '</span>' +
              (ui.rsRec && ui.rsRec.audioUrl ? '<button type="button" class="btn btn-secondary btn-sm js-rs-play-yours">' + svgIcon("play") + ' <span>Your recording</span></button>' : '') +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm js-rs-next">Next sentence ' + svgIcon("arrowRight") + '</button>' +
          '</div>' +
          '<div style="margin-bottom:10px"><strong>Target:</strong> ' + esc(step.sentence) + '</div>' +
          '<div class="wfd-diff-row">' + diffChips + '</div>' +
          renderDiffLegendHtml() +
          renderCoachingSummaryHtml(rsRightTxt, rsLostTxt, rsFixTxt) +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "repeat-sentence", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: step.wordCount + "-word ladder · " + (step.label || "Academic recall"),
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div class="card-head-row" style="margin-bottom:14px">' +
            '<div class="segmented" role="group" aria-label="Word count ladder">' + filterHtml + '</div>' +
            '<span class="chip chip-neutral">' + esc(step.accentHint || "Natural intonation") + '</span>' +
          '</div>' +
          '<div id="rsPrepBanner" class="prep-timer-banner" style="display:none;margin-bottom:12px"><span>Get ready — listening in <span id="rsPrepSec">1</span>s...</span></div>' +
          '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
            '<div id="rsAudioHost" style="flex:1 1 280px"></div>' +
            '<button type="button" class="btn btn-soft btn-sm js-rs-cue-play">' + svgIcon("play") + ' <span>Play with 1s cue</span></button>' +
          '</div>' +
          '<div class="recall-veil" style="margin-top:16px">' +
            '<div style="flex:1;min-width:200px">' + chunksHtml + '</div>' +
            '<button type="button" class="btn btn-secondary btn-sm js-rs-toggle-chunks">' + svgIcon("eye") + ' <span>' + (ui.rsRevealChunks ? "Hide meaning chunks" : "Show meaning chunks") + '</span></button>' +
          '</div>' +
          '<div id="rsRecorderHost" style="margin-top:16px"></div>' +
          '<details class="typed-fallback" style="margin-top:12px">' +
            '<summary>Can\'t speak right now? Type what you heard</summary>' +
            '<div style="padding:12px 14px;display:flex;gap:8px;flex-wrap:wrap">' +
              '<input type="text" class="input-area js-rs-typed" style="min-height:42px;flex:1 1 240px" placeholder="Type the exact sentence you heard..." value="' + esc(ui.rsTyped) + '" />' +
              '<button type="button" class="btn btn-primary btn-sm js-rs-submit-typed">Check</button>' +
            '</div>' +
          '</details>' +
          renderConfidenceBarHtml(ui, "repeat-sentence", { compactToggle: true }) +
        '</div>' +
        resHtml +
        (result ? buildGuestDivergenceHtml(ctx, "repeat-sentence", 35, "Next sentence") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "repeat-sentence", {
      onAccentChange: function () { renderRepeatSentenceWorkspace(container, ctx, catalog); },
    });
    wireConfidenceBar(ws, ui, "repeat-sentence");

    var player = mountAudioPlayer(container.querySelector("#rsAudioHost"), {
      clipId: step.id,
      accent: ui.accent,
      text: step.sentence,
      rate: ui.speed,
      loop: ui.loop,
      playLabel: "Listen to sentence",
      playingLabel: "Playing sentence",
      pauseLabel: "Pause",
      resumeLabel: "Resume",
    });

    var cueBtn = container.querySelector(".js-rs-cue-play");
    var cueBanner = container.querySelector("#rsPrepBanner");
    var cueTimer = null;
    if (cueBtn) {
      cueBtn.addEventListener("click", function () {
        if (cueTimer) clearTimeout(cueTimer);
        if (eng && typeof eng.playBeep === "function") eng.playBeep(880, 120);
        if (cueBanner) cueBanner.style.display = "flex";
        cueTimer = setTimeout(function () {
          if (cueBanner) cueBanner.style.display = "none";
          if (player) player.play();
        }, 1000);
      });
    }
    registerCleanup(function () { if (cueTimer) clearTimeout(cueTimer); });

    async function submitRs(payload) {
      try {
        var meta = getItemSubmissionMeta(ui, "repeat-sentence");
        var res = await apiCall(ctx, "/api/learn/repeat-check", Object.assign({
          learnerId: getLearnerId(ctx),
          wordCount: step.wordCount,
          stepId: step.id,
        }, payload, {
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        }));
        ui.rsResult = Object.assign({ stepId: step.id }, res);
        markSessionStepDone(ui, "repeat-sentence", idx, res.xpAwarded || 35);
        emitPracticeScored(ctx, res, "repeat-sentence", "repeat_sentence", 35);
        resetItemTracking(ui, "repeat-sentence", step.id);
        renderRepeatSentenceWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not check sentence.", "error");
      }
    }

    mountRecorder(container.querySelector("#rsRecorderHost"), {
      maxDurationSec: 15,
      title: "Repeat the sentence aloud",
      hint: "Speak immediately after listening at a steady pace.",
      onRecorded: async function (rec) {
        ui.rsRec = rec;
        await submitRs({ audioBase64: rec.base64, mimeType: rec.mimeType, responseMode: "voice" });
      },
    });

    var typedIn = container.querySelector(".js-rs-typed");
    if (typedIn) typedIn.addEventListener("input", function () { ui.rsTyped = typedIn.value; });
    var typedBtn = container.querySelector(".js-rs-submit-typed");
    if (typedBtn) {
      typedBtn.addEventListener("click", function () {
        var val = (typedIn && typedIn.value || "").trim();
        if (!val) return callToast(ctx, "Type the sentence you heard first.", "info");
        submitRs({ transcript: val, responseMode: "typed" });
      });
    }

    Array.prototype.forEach.call(container.querySelectorAll(".js-rs-filter"), function (b) {
      b.addEventListener("click", function () {
        ui.rsFilterCount = b.getAttribute("data-wc") || "all";
        ui.rsIndex = 0;
        ui.rsResult = null;
        ui.rsRec = null;
        resetItemTracking(ui, "repeat-sentence", null);
        renderRepeatSentenceWorkspace(container, ctx, catalog);
      });
    });

    container.querySelector(".js-rs-toggle-chunks").addEventListener("click", function () {
      ui.rsRevealChunks = !ui.rsRevealChunks;
      renderRepeatSentenceWorkspace(container, ctx, catalog);
    });

    var playYours = container.querySelector(".js-rs-play-yours");
    if (playYours && ui.rsRec) {
      playYours.addEventListener("click", function () { toggleUserTakePlayback(ui.rsRec, playYours, "Your recording"); });
    }

    function goNextRs() {
      ui.rsIndex = (idx + 1) % filtered.length;
      ui.rsRevealChunks = false;
      ui.rsTyped = "";
      ui.rsResult = null;
      ui.rsRec = null;
      resetItemTracking(ui, "repeat-sentence", filtered[ui.rsIndex].id);
      renderRepeatSentenceWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-rs-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextRs);
    wireGuestDivergence(ws, container, ctx, goNextRs);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 3: Answer Short Question (24-item Rapid-Fire Audio Deck)
   * -------------------------------------------------------------------------- */
  function renderAsqWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var all = Array.isArray(catalog.asqDrills) ? catalog.asqDrills : [];
    if (!all.length) {
      container.innerHTML = '<div class="card"><p>No Answer Short Question items found.</p></div>';
      return;
    }
    var idx = ((ui.asqIndex % all.length) + all.length) % all.length;
    var drill = all[idx];
    var nextDrill = all[(idx + 1) % all.length];
    ensureItemTracking(ui, "answer-short-question", drill.id);
    preloadAndPrefetch(drill.id, nextDrill && nextDrill.id, ui.accent);

    var result = ui.asqResult && ui.asqResult.drillId === drill.id ? ui.asqResult : null;
    var revealQ = ui.asqRevealQuestion || Boolean(result);

    var questionHtml = revealQ
      ? '<div class="asq-q-text">' + esc(drill.question) + '</div>'
      : '<div class="muted" style="margin:8px 0 10px;font-size:14px">Question audio-only to mirror real test conditions.</div>';

    var resultHtml = "";
    if (result) {
      var ok = Boolean(result.correct);
      resultHtml =
        '<div class="coach-callout js-feedback-card ' + (ok ? "callout-ok" : "callout-err") + '" style="margin-top:14px">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<strong>' + (ok ? "Spot on!" : "Expected: " + esc(result.expectedLabel || (drill.acceptedAnswers && drill.acceptedAnswers[0]) || "")) + '</strong>' +
            '</div>' +
            '<div style="display:flex;gap:8px">' +
              (ui.asqRec && ui.asqRec.audioUrl ? '<button type="button" class="btn btn-secondary btn-sm js-asq-play-yours">' + svgIcon("play") + ' <span>Your answer</span></button>' : '') +
              '<button type="button" class="btn btn-primary btn-sm js-asq-next">Next question ' + svgIcon("arrowRight") + '</button>' +
            '</div>' +
          '</div>' +
          '<div style="margin-top:6px">Heard: <b>' + esc(result.submitted || result.response || "—") + '</b> &middot; Accepted: ' + esc((result.acceptedAnswers || drill.acceptedAnswers || []).join(" / ")) + '</div>' +
          (result.tip ? '<div class="muted" style="margin-top:4px;font-size:13px">' + esc(result.tip) + '</div>' : '') +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "answer-short-question", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Question " + (idx + 1) + " of " + all.length + " · " + esc(drill.category || "General"),
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div class="card-head-row" style="margin-bottom:14px">' +
            '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
              '<span class="chip chip-blue">' + esc(drill.category || "Quick Recall") + '</span>' +
              '<span class="chip ' + (ui.asqStreak > 0 ? "chip-flame" : "chip-neutral") + '">&#128293; Streak: ' + ui.asqStreak + '</span>' +
            '</div>' +
            '<button type="button" class="btn btn-secondary btn-sm js-asq-toggle-q">' + svgIcon("eye") + ' <span>' + (revealQ ? "Hide question" : "Show question") + '</span></button>' +
          '</div>' +
          '<div class="asq-rapid-box">' +
            '<div id="asqAudioHost"></div>' +
            questionHtml +
          '</div>' +
          '<div id="asqRecorderHost" style="margin-top:16px"></div>' +
          renderConfidenceBarHtml(ui, "answer-short-question") +
          '<form class="drill-form js-asq-form" style="margin-top:12px">' +
            '<input type="text" class="input-area js-asq-input" style="min-height:44px;flex:1 1 200px" placeholder="Or type 1–3 words quickly and press Enter..." value="' + esc(ui.asqTyped) + '" />' +
            '<button type="submit" class="btn btn-primary btn-sm">Check answer</button>' +
          '</form>' +
          resultHtml +
        '</div>' +
        (result ? buildGuestDivergenceHtml(ctx, "answer-short-question", 20, "Next question") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "answer-short-question", {
      onAccentChange: function () { renderAsqWorkspace(container, ctx, catalog); },
    });
    wireConfidenceBar(ws, ui, "answer-short-question");

    mountAudioPlayer(container.querySelector("#asqAudioHost"), {
      clipId: drill.id,
      accent: ui.accent,
      text: drill.question,
      rate: ui.speed,
      playLabel: "Play question",
      playingLabel: "Playing question",
      pauseLabel: "Pause",
      resumeLabel: "Resume",
    });

    async function submitAsq(payload) {
      try {
        var meta = getItemSubmissionMeta(ui, "answer-short-question");
        var res = await apiCall(ctx, "/api/learn/asq-check", Object.assign({
          learnerId: getLearnerId(ctx),
          drillId: drill.id,
        }, payload, {
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        }));
        ui.asqStreak = res.correct ? (ui.asqStreak + 1) : 0;
        ui.asqResult = Object.assign({ drillId: drill.id }, res);
        markSessionStepDone(ui, "answer-short-question", idx, res.xpAwarded || 20);
        emitPracticeScored(ctx, res, "answer-short-question", "answer_short_question", 20);
        resetItemTracking(ui, "answer-short-question", drill.id);
        renderAsqWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not check answer.", "error");
      }
    }

    mountRecorder(container.querySelector("#asqRecorderHost"), {
      compact: true,
      maxDurationSec: 8,
      silenceAutoStopMs: 1800,
      title: "Answer in 1–3 words",
      hint: "Tap mic, say your answer crisply, tap again to check.",
      onRecorded: async function (rec) {
        ui.asqRec = rec;
        await submitAsq({ audioBase64: rec.base64, mimeType: rec.mimeType });
      },
    });

    var inp = container.querySelector(".js-asq-input");
    if (inp) inp.addEventListener("input", function () { ui.asqTyped = inp.value; });
    container.querySelector(".js-asq-form").addEventListener("submit", function (ev) {
      ev.preventDefault();
      var v = (inp && inp.value || "").trim();
      if (!v) return callToast(ctx, "Say or type a short 1–3 word answer.", "info");
      submitAsq({ response: v });
    });

    container.querySelector(".js-asq-toggle-q").addEventListener("click", function () {
      ui.asqRevealQuestion = !ui.asqRevealQuestion;
      renderAsqWorkspace(container, ctx, catalog);
    });

    var playYours = container.querySelector(".js-asq-play-yours");
    if (playYours && ui.asqRec) {
      playYours.addEventListener("click", function () { toggleUserTakePlayback(ui.asqRec, playYours, "Your answer"); });
    }

    function goNextAsq() {
      ui.asqIndex = (idx + 1) % all.length;
      ui.asqRevealQuestion = false;
      ui.asqTyped = "";
      ui.asqResult = null;
      ui.asqRec = null;
      resetItemTracking(ui, "answer-short-question", all[ui.asqIndex].id);
      renderAsqWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-asq-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextAsq);
    wireGuestDivergence(ws, container, ctx, goNextAsq);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 4: Describe Image (8 Crisp SVG Charts, Zero Dev Fillers)
   * -------------------------------------------------------------------------- */
  function renderDescribeImageWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var labs = Array.isArray(catalog.describeImage) ? catalog.describeImage : [];
    if (!labs.length) {
      container.innerHTML = '<div class="card"><p>No Describe Image charts loaded.</p></div>';
      return;
    }
    var idx = ((ui.diIndex % labs.length) + labs.length) % labs.length;
    var lab = labs[idx];
    ensureItemTracking(ui, "describe-image", lab.id);
    var result = ui.diResult && ui.diResult.labId === lab.id ? ui.diResult : null;

    var chartSwitcher = labs.map(function (item, cIdx) {
      return '<button type="button" class="seg-btn' + (cIdx === idx ? " active" : "") + ' js-di-tab" data-idx="' + cIdx + '">' + (cIdx + 1) + '. ' + esc(item.chartLabel || item.chartType || "Chart") + '</button>';
    }).join("");

    var factChecksHtml = "";
    if (result) {
      var checks = Array.isArray(result.factChecks) && result.factChecks.length
        ? result.factChecks
        : (lab.factItems || []).map(function (f) { return { label: f.label, hit: false }; });
      var natPct = result.templateDetection ? Math.max(0, 100 - Math.round(result.templateDetection.templatePct || 0)) : 100;
      var diHits = checks.filter(function (fc) { return Boolean(fc.hit); }).map(function (fc) { return fc.label; });
      var diMisses = checks.filter(function (fc) { return !fc.hit; }).map(function (fc) { return fc.label; });
      var diRightTxt = diHits.length
        ? ("Covered " + diHits.length + "/" + (result.totalFacts || checks.length) + " chart facts (" + diHits.slice(0, 2).join("; ") + ").")
        : "Delivered a complete visual response.";
      var diLostTxt = diMisses.length
        ? ("Missed visual data: " + diMisses.slice(0, 2).join("; ") + (natPct < 80 ? "; scripted template phrasing (" + (100 - natPct) + "%)." : "."))
        : (natPct < 80 ? ("Scripted phrasing lowered originality (" + natPct + "% natural).") : "All key chart facts covered naturally.");
      var diFixTxt = result.feedback || (diMisses.length ? ("Name the exact figures for: " + diMisses[0] + ".") : "Keep your overview, peak contrast, and takeaway under 35 seconds.");
      factChecksHtml =
        '<div class="card js-feedback-card">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<span class="chip chip-ok">' + (result.coveredCount || 0) + '/' + (result.totalFacts || checks.length) + ' key facts covered</span>' +
              '<span class="chip chip-blue">Natural phrasing ' + natPct + '%</span>' +
              (result.bandEstimate ? '<span class="chip chip-violet">Est. band ' + esc(result.bandEstimate) + '</span>' : '') +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              (ui.diRec && ui.diRec.audioUrl ? '<button type="button" class="btn btn-secondary btn-sm js-di-play-yours">' + svgIcon("play") + ' <span>Your recording</span></button>' : '') +
              '<button type="button" class="btn btn-primary btn-sm js-di-next">Next chart ' + svgIcon("arrowRight") + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="fact-checklist">' +
            checks.map(function (fc) {
              return '<div class="fact-item' + (fc.hit ? " hit" : "") + '"><span>' + (fc.hit ? "&#10003;" : "&#9675;") + '</span><span>' + esc(fc.label) + '</span></div>';
            }).join("") +
          '</div>' +
          renderCoachingSummaryHtml(diRightTxt, diLostTxt, diFixTxt) +
          (lab.modelResponse
            ? '<details class="compare-panel"><summary class="compare-summary">Compare with high-scoring example</summary><div class="compare-body">' + esc(lab.modelResponse) + '</div></details>'
            : '') +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "describe-image", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Chart " + (idx + 1) + " of " + labs.length + " · " + esc(lab.title),
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div style="overflow-x:auto;padding-bottom:6px;margin-bottom:12px"><div class="segmented">' + chartSwitcher + '</div></div>' +
          '<h2 style="margin:0 0 12px;font-family:var(--font-display);font-size:19px">' + esc(lab.title) + '</h2>' +
          '<div class="di-svg-stage">' + (lab.svgChart || "") + '</div>' +
          (lab.structurePrompts
            ? '<details class="compare-panel" style="margin-bottom:14px"><summary class="compare-summary">Optional 3-step outline cues</summary>' +
                '<div class="compare-body">' +
                  '<p style="margin:0 0 6px"><b>Overview:</b> ' + esc(lab.structurePrompts.overview || "") + '</p>' +
                  '<p style="margin:0 0 6px"><b>Main contrast:</b> ' + esc(lab.structurePrompts.peakContrast || "") + '</p>' +
                  '<p style="margin:0"><b>Takeaway:</b> ' + esc(lab.structurePrompts.conclusion || "") + '</p>' +
                '</div></details>'
            : '') +
          '<div id="diRecorderHost"></div>' +
          '<details class="typed-fallback" style="margin-top:12px">' +
            '<summary>Can\'t speak? Type your description instead</summary>' +
            '<div style="padding:12px 14px;display:flex;flex-direction:column;gap:8px">' +
              '<textarea class="input-area js-di-typed" rows="3" placeholder="Summarize the chart overview, peak figures, and takeaway in plain natural English...">' + esc(ui.diTyped) + '</textarea>' +
              '<div style="display:flex;justify-content:flex-end"><button type="button" class="btn btn-primary btn-sm js-di-submit-typed">Check description</button></div>' +
            '</div>' +
          '</details>' +
          renderConfidenceBarHtml(ui, "describe-image", { compactToggle: true }) +
        '</div>' +
        factChecksHtml +
        (result ? buildGuestDivergenceHtml(ctx, "describe-image", 40, "Next chart") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "describe-image", { itemData: lab });
    wireConfidenceBar(ws, ui, "describe-image");

    Array.prototype.forEach.call(container.querySelectorAll(".js-di-tab"), function (b) {
      b.addEventListener("click", function () {
        ui.diIndex = Number(b.getAttribute("data-idx")) || 0;
        ui.diResult = null;
        ui.diRec = null;
        ui.diTyped = "";
        resetItemTracking(ui, "describe-image", labs[ui.diIndex] && labs[ui.diIndex].id);
        renderDescribeImageWorkspace(container, ctx, catalog);
      });
    });

    async function submitDi(payload) {
      try {
        var meta = getItemSubmissionMeta(ui, "describe-image");
        var res = await apiCall(ctx, "/api/learn/describe-image-check", Object.assign({
          learnerId: getLearnerId(ctx),
          labId: lab.id,
        }, payload, {
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        }));
        ui.diResult = Object.assign({ labId: lab.id }, res);
        markSessionStepDone(ui, "describe-image", idx, res.xpAwarded || 40);
        emitPracticeScored(ctx, res, "describe-image", "describe_image", 40);
        resetItemTracking(ui, "describe-image", lab.id);
        renderDescribeImageWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not evaluate Describe Image response.", "error");
      }
    }

    mountRecorder(container.querySelector("#diRecorderHost"), {
      maxDurationSec: 40,
      prepSeconds: 25,
      prepLabel: "25s prep timer",
      title: "Speak your chart summary (40s)",
      hint: "Use optional 25s prep or tap mic right away.",
      onRecorded: async function (rec) {
        ui.diRec = rec;
        await submitDi({
          audioBase64: rec.base64,
          mimeType: rec.mimeType,
          responseMode: "voice",
          acousticMetrics: rec.acousticMetrics,
        });
      },
    });

    var typedArea = container.querySelector(".js-di-typed");
    if (typedArea) typedArea.addEventListener("input", function () { ui.diTyped = typedArea.value; });
    var typedBtn = container.querySelector(".js-di-submit-typed");
    if (typedBtn) {
      typedBtn.addEventListener("click", function () {
        var val = (typedArea && typedArea.value || "").trim();
        if (!val) return callToast(ctx, "Type your chart description first.", "info");
        submitDi({ transcript: val, responseMode: "typed" });
      });
    }

    var playYours = container.querySelector(".js-di-play-yours");
    if (playYours && ui.diRec) {
      playYours.addEventListener("click", function () { toggleUserTakePlayback(ui.diRec, playYours, "Your recording"); });
    }

    function goNextDi() {
      ui.diIndex = (idx + 1) % labs.length;
      ui.diTyped = "";
      ui.diResult = null;
      ui.diRec = null;
      resetItemTracking(ui, "describe-image", labs[ui.diIndex].id);
      renderDescribeImageWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-di-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextDi);
    wireGuestDivergence(ws, container, ctx, goNextDi);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 5: Retell Lecture (6 Lectures, Persistent 3-Col Notes)
   * -------------------------------------------------------------------------- */
  function renderRetellLectureWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var labs = Array.isArray(catalog.retellLecture) ? catalog.retellLecture : [];
    if (!labs.length) {
      container.innerHTML = '<div class="card"><p>No Retell Lecture items loaded.</p></div>';
      return;
    }
    var idx = ((ui.rlIndex % labs.length) + labs.length) % labs.length;
    var lab = labs[idx];
    var nextLab = labs[(idx + 1) % labs.length];
    ensureItemTracking(ui, "retell-lecture", lab.id);
    preloadAndPrefetch(lab.id, nextLab && nextLab.id, ui.accent);

    if (!ui.rlNotes[lab.id]) ui.rlNotes[lab.id] = { topic: "", findings: "", implication: "" };
    var notes = ui.rlNotes[lab.id];
    var result = ui.rlResult && ui.rlResult.labId === lab.id ? ui.rlResult : null;

    var switchHtml = labs.map(function (item, i) {
      return '<button type="button" class="seg-btn' + (i === idx ? " active" : "") + ' js-rl-tab" data-idx="' + i + '">' + (i + 1) + '. ' + esc(item.discipline || "Lecture") + '</button>';
    }).join("");

    var resHtml = "";
    if (result) {
      var ptList = Array.isArray(result.pointChecks) ? result.pointChecks : (result.keyPointResults || []);
      var natPct = result.templateDetection ? Math.max(0, 100 - Math.round(result.templateDetection.templatePct || 0)) : 100;
      resHtml =
        '<div class="card js-feedback-card">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<span class="chip chip-ok">' + (result.coveredCount || 0) + '/' + (result.totalPoints || result.totalKeyPoints || ptList.length) + ' key points</span>' +
              '<span class="chip chip-blue">Natural phrasing ' + natPct + '%</span>' +
              (result.bandEstimate ? '<span class="chip chip-violet">Est. band ' + esc(result.bandEstimate) + '</span>' : '') +
            '</div>' +
            '<div style="display:flex;gap:8px">' +
              (ui.rlRec && ui.rlRec.audioUrl ? '<button type="button" class="btn btn-secondary btn-sm js-rl-play-yours">' + svgIcon("play") + ' <span>Your recording</span></button>' : '') +
              '<button type="button" class="btn btn-primary btn-sm js-rl-next">Next lecture ' + svgIcon("arrowRight") + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="fact-checklist">' +
            ptList.map(function (pt) {
              return '<div class="fact-item' + (pt.hit ? " hit" : "") + '"><span>' + (pt.hit ? "&#10003;" : "&#9675;") + '</span><span>' + esc(pt.label) + '</span></div>';
            }).join("") +
          '</div>' +
          (result.feedback ? '<div class="coach-callout" style="margin-top:12px">' + esc(result.feedback) + '</div>' : '') +
          (lab.modelRetell
            ? '<details class="compare-panel"><summary class="compare-summary">Compare with high-scoring example</summary><div class="compare-body">' + esc(lab.modelRetell) + '</div></details>'
            : '') +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "retell-lecture", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Lecture " + (idx + 1) + " of " + labs.length + " · " + esc(lab.discipline || "Academic"),
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div style="overflow-x:auto;padding-bottom:6px;margin-bottom:12px"><div class="segmented">' + switchHtml + '</div></div>' +
          '<h2 style="margin:0 0 12px;font-family:var(--font-display);font-size:19px">' + esc(lab.title) + '</h2>' +
          '<div id="rlAudioHost" style="margin-bottom:14px"></div>' +
          '<div class="noteboard-grid">' +
            '<div class="noteboard-col"><div class="noteboard-head">Core Topic</div><textarea class="js-rl-note" data-col="topic" placeholder="Speaker focus, context...">' + esc(notes.topic) + '</textarea></div>' +
            '<div class="noteboard-col"><div class="noteboard-head">Key Findings</div><textarea class="js-rl-note" data-col="findings" placeholder="Data, examples, contrast...">' + esc(notes.findings) + '</textarea></div>' +
            '<div class="noteboard-col"><div class="noteboard-head">Takeaway</div><textarea class="js-rl-note" data-col="implication" placeholder="Conclusion, recommendation...">' + esc(notes.implication) + '</textarea></div>' +
          '</div>' +
          '<div id="rlRecorderHost" style="margin-top:16px"></div>' +
          '<details class="typed-fallback" style="margin-top:12px">' +
            '<summary>Can\'t speak? Type your retell instead</summary>' +
            '<div style="padding:12px 14px;display:flex;flex-direction:column;gap:8px">' +
              '<textarea class="input-area js-rl-typed" rows="3" placeholder="Type how you would summarize this lecture in your own words...">' + esc(ui.rlTyped) + '</textarea>' +
              '<div style="display:flex;justify-content:flex-end"><button type="button" class="btn btn-primary btn-sm js-rl-submit-typed">Check retell</button></div>' +
            '</div>' +
          '</details>' +
          renderConfidenceBarHtml(ui, "retell-lecture", { compactToggle: true }) +
        '</div>' +
        resHtml +
        (result ? buildGuestDivergenceHtml(ctx, "retell-lecture", 40, "Next lecture") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "retell-lecture", {
      itemData: lab,
      onAccentChange: function () { renderRetellLectureWorkspace(container, ctx, catalog); },
    });
    wireConfidenceBar(ws, ui, "retell-lecture");

    mountAudioPlayer(container.querySelector("#rlAudioHost"), {
      clipId: lab.id,
      accent: ui.accent,
      text: lab.audioScript,
      rate: ui.speed,
      loop: ui.loop,
      playLabel: "Listen to lecture",
      playingLabel: "Playing lecture",
      pauseLabel: "Pause lecture",
      resumeLabel: "Resume lecture",
    });

    Array.prototype.forEach.call(container.querySelectorAll(".js-rl-note"), function (ta) {
      ta.addEventListener("input", function () {
        notes[ta.getAttribute("data-col")] = ta.value;
      });
    });

    async function submitRl(payload) {
      try {
        var meta = getItemSubmissionMeta(ui, "retell-lecture");
        var res = await apiCall(ctx, "/api/learn/retell-check", Object.assign({
          learnerId: getLearnerId(ctx),
          labId: lab.id,
        }, payload, {
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        }));
        ui.rlResult = Object.assign({ labId: lab.id }, res);
        markSessionStepDone(ui, "retell-lecture", idx, res.xpAwarded || 40);
        emitPracticeScored(ctx, res, "retell-lecture", "retell_lecture", 40);
        resetItemTracking(ui, "retell-lecture", lab.id);
        renderRetellLectureWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not evaluate lecture retell.", "error");
      }
    }

    mountRecorder(container.querySelector("#rlRecorderHost"), {
      maxDurationSec: 40,
      title: "Retell the lecture from your notes (40s)",
      hint: "Connect the main topic, 2 findings, and the takeaway naturally.",
      onRecorded: async function (rec) {
        ui.rlRec = rec;
        await submitRl({
          audioBase64: rec.base64,
          mimeType: rec.mimeType,
          responseMode: "voice",
          acousticMetrics: rec.acousticMetrics,
        });
      },
    });

    var typedEl = container.querySelector(".js-rl-typed");
    if (typedEl) typedEl.addEventListener("input", function () { ui.rlTyped = typedEl.value; });
    var typedBtn = container.querySelector(".js-rl-submit-typed");
    if (typedBtn) {
      typedBtn.addEventListener("click", function () {
        var v = (typedEl && typedEl.value || "").trim();
        if (!v) return callToast(ctx, "Write your lecture summary first.", "info");
        submitRl({ transcript: v, responseMode: "typed" });
      });
    }

    Array.prototype.forEach.call(container.querySelectorAll(".js-rl-tab"), function (b) {
      b.addEventListener("click", function () {
        ui.rlIndex = Number(b.getAttribute("data-idx")) || 0;
        ui.rlTyped = "";
        ui.rlResult = null;
        ui.rlRec = null;
        resetItemTracking(ui, "retell-lecture", labs[ui.rlIndex] && labs[ui.rlIndex].id);
        renderRetellLectureWorkspace(container, ctx, catalog);
      });
    });

    var playYours = container.querySelector(".js-rl-play-yours");
    if (playYours && ui.rlRec) {
      playYours.addEventListener("click", function () { toggleUserTakePlayback(ui.rlRec, playYours, "Your recording"); });
    }

    function goNextRl() {
      ui.rlIndex = (idx + 1) % labs.length;
      ui.rlTyped = "";
      ui.rlResult = null;
      ui.rlRec = null;
      resetItemTracking(ui, "retell-lecture", labs[ui.rlIndex].id);
      renderRetellLectureWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-rl-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextRl);
    wireGuestDivergence(ws, container, ctx, goNextRl);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 6: Summarize Group Discussion (6 Discussions, 2-min Mic, Preserved Notes)
   * -------------------------------------------------------------------------- */
  function renderSgdWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var grids = Array.isArray(catalog.sgdGrids) ? catalog.sgdGrids : [];
    if (!grids.length) {
      container.innerHTML = '<div class="card"><p>No Group Discussion drills loaded.</p></div>';
      return;
    }
    var idx = ((ui.sgdIndex % grids.length) + grids.length) % grids.length;
    var ex = grids[idx];
    var nextEx = grids[(idx + 1) % grids.length];
    ensureItemTracking(ui, "summarize-group-discussion", ex.id);
    preloadAndPrefetch(ex.id, nextEx && nextEx.id, ui.accent);

    var speakers = Array.isArray(ex.speakers) ? ex.speakers : [];
    if (!ui.sgdNotes[ex.id]) ui.sgdNotes[ex.id] = speakers.map(function () { return ""; });
    var noteArr = ui.sgdNotes[ex.id];
    var result = ui.sgdResult && ui.sgdResult.sgdLessonId === ex.id ? ui.sgdResult : null;

    var combinedScript = speakers.map(function (sp) { return sp.name + ": " + sp.line; }).join(" ");
    var tabsHtml = grids.map(function (g, i) {
      return '<button type="button" class="seg-btn' + (i === idx ? " active" : "") + ' js-sgd-tab" data-idx="' + i + '">' + (i + 1) + '. ' + esc(g.title) + '</button>';
    }).join("");

    var speakerPillsHtml = speakers.map(function (sp, sIdx) {
      return '<div class="speaker-pill" data-sp-idx="' + sIdx + '"><strong>' + esc(sp.name) + '</strong><span>(' + esc(sp.role) + ')</span></div>';
    }).join("");

    var noteColsHtml = speakers.map(function (sp, sIdx) {
      return '<div class="noteboard-col"><div class="noteboard-head">' + esc(sp.name) + ' &middot; ' + esc(sp.role) + '</div>' +
        '<textarea class="js-sgd-note" data-sp-idx="' + sIdx + '" placeholder="Key claim or concern from ' + esc(sp.name) + '...">' + esc(noteArr[sIdx] || "") + '</textarea></div>';
    }).join("");

    var resHtml = "";
    if (result) {
      var spChecks = Array.isArray(result.speakerChecks) ? result.speakerChecks : [];
      var natPct = result.templateDetection ? Math.max(0, 100 - Math.round(result.templateDetection.templatePct || 0)) : 100;
      resHtml =
        '<div class="card js-feedback-card">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<span class="chip chip-blue">Natural phrasing ' + natPct + '%</span>' +
              (result.wordCount ? '<span class="chip chip-neutral">' + result.wordCount + ' words</span>' : '') +
            '</div>' +
            '<div style="display:flex;gap:8px">' +
              (ui.sgdRec && ui.sgdRec.audioUrl ? '<button type="button" class="btn btn-secondary btn-sm js-sgd-play-yours">' + svgIcon("play") + ' <span>Your recording</span></button>' : '') +
              '<button type="button" class="btn btn-primary btn-sm js-sgd-next">Next discussion ' + svgIcon("arrowRight") + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="fact-checklist">' +
            spChecks.map(function (sc) {
              return '<div class="fact-item' + (sc.mentioned ? " hit" : "") + '"><span>' + (sc.mentioned ? "&#10003;" : "&#9675;") + '</span><span>' + esc(sc.name) + ' (' + esc(sc.role) + ')</span></div>';
            }).join("") +
          '</div>' +
          (ex.modelSummary
            ? '<details class="compare-panel"><summary class="compare-summary">Compare with high-scoring example</summary><div class="compare-body">' + esc(ex.modelSummary) + '</div></details>'
            : '') +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "summarize-group-discussion", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Discussion " + (idx + 1) + " of " + grids.length + " · 3-speaker noteboard",
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div style="overflow-x:auto;padding-bottom:6px;margin-bottom:12px"><div class="segmented">' + tabsHtml + '</div></div>' +
          '<h2 style="margin:0 0 10px;font-family:var(--font-display);font-size:19px">' + esc(ex.title) + '</h2>' +
          '<div class="speaker-pills">' + speakerPillsHtml + '</div>' +
          '<div id="sgdAudioHost" style="margin-bottom:14px"></div>' +
          '<div class="noteboard-grid">' + noteColsHtml + '</div>' +
          '<div id="sgdRecorderHost" style="margin-top:16px"></div>' +
          '<details class="typed-fallback" style="margin-top:12px">' +
            '<summary>Can\'t speak? Type your synthesis instead</summary>' +
            '<div style="padding:12px 14px;display:flex;flex-direction:column;gap:8px">' +
              '<textarea class="input-area js-sgd-typed" rows="3" placeholder="Credit each speaker by name or role and summarize what the group agreed or debated...">' + esc(ui.sgdTyped) + '</textarea>' +
              '<div style="display:flex;justify-content:flex-end"><button type="button" class="btn btn-primary btn-sm js-sgd-submit-typed">Check summary</button></div>' +
            '</div>' +
          '</details>' +
          renderConfidenceBarHtml(ui, "summarize-group-discussion", { compactToggle: true }) +
        '</div>' +
        resHtml +
        (result ? buildGuestDivergenceHtml(ctx, "summarize-group-discussion", 45, "Next discussion") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "summarize-group-discussion", {
      itemData: { audioScript: speakers.map(function (sp) { return sp.name + " (" + sp.role + "): " + sp.line; }).join("\n") },
      onAccentChange: function () { renderSgdWorkspace(container, ctx, catalog); },
    });
    wireConfidenceBar(ws, ui, "summarize-group-discussion");

    var pillNodes = Array.prototype.slice.call(container.querySelectorAll(".speaker-pill"));
    function setActiveSpeaker(spIdx) {
      for (var i = 0; i < pillNodes.length; i++) {
        pillNodes[i].classList.toggle("active", i === spIdx);
      }
    }

    mountAudioPlayer(container.querySelector("#sgdAudioHost"), {
      clipId: ex.id,
      accent: ui.accent,
      text: combinedScript,
      rate: ui.speed,
      loop: ui.loop,
      playLabel: "Listen to discussion",
      playingLabel: "Playing discussion",
      pauseLabel: "Pause",
      resumeLabel: "Resume",
      onProgress: function (frac) {
        if (!speakers.length) return;
        var active = Math.min(speakers.length - 1, Math.floor(frac * speakers.length));
        setActiveSpeaker(active);
      },
      onEnd: function () { setActiveSpeaker(-1); },
    });

    Array.prototype.forEach.call(container.querySelectorAll(".js-sgd-note"), function (ta) {
      ta.addEventListener("input", function () {
        var sIdx = Number(ta.getAttribute("data-sp-idx"));
        noteArr[sIdx] = ta.value;
      });
    });

    async function submitSgd(payload) {
      try {
        var meta = getItemSubmissionMeta(ui, "summarize-group-discussion");
        var res = await apiCall(ctx, "/api/learn/framework-check", Object.assign({
          learnerId: getLearnerId(ctx),
          kind: "sgd",
          sgdLessonId: ex.id,
        }, payload, {
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        }));
        ui.sgdResult = Object.assign({ sgdLessonId: ex.id }, res);
        markSessionStepDone(ui, "summarize-group-discussion", idx, res.xpAwarded || 45);
        emitPracticeScored(ctx, res, "summarize-group-discussion", "summarize_group_discussion", 45);
        resetItemTracking(ui, "summarize-group-discussion", ex.id);
        renderSgdWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not evaluate discussion summary.", "error");
      }
    }

    mountRecorder(container.querySelector("#sgdRecorderHost"), {
      maxDurationSec: 120,
      title: "Speak your group summary (up to 2 min)",
      hint: "Attribute points to each speaker naturally — your notes stay visible.",
      onRecorded: async function (rec) {
        ui.sgdRec = rec;
        await submitSgd({
          audioBase64: rec.base64,
          mimeType: rec.mimeType,
          responseMode: "voice",
          acousticMetrics: rec.acousticMetrics,
        });
      },
    });

    var typedArea = container.querySelector(".js-sgd-typed");
    if (typedArea) typedArea.addEventListener("input", function () { ui.sgdTyped = typedArea.value; });
    var typedBtn = container.querySelector(".js-sgd-submit-typed");
    if (typedBtn) {
      typedBtn.addEventListener("click", function () {
        var v = (typedArea && typedArea.value || "").trim();
        if (!v) return callToast(ctx, "Type your group summary first.", "info");
        submitSgd({ transcript: v, responseMode: "typed" });
      });
    }

    Array.prototype.forEach.call(container.querySelectorAll(".js-sgd-tab"), function (b) {
      b.addEventListener("click", function () {
        ui.sgdIndex = Number(b.getAttribute("data-idx")) || 0;
        ui.sgdTyped = "";
        ui.sgdResult = null;
        ui.sgdRec = null;
        resetItemTracking(ui, "summarize-group-discussion", grids[ui.sgdIndex] && grids[ui.sgdIndex].id);
        renderSgdWorkspace(container, ctx, catalog);
      });
    });

    var playYours = container.querySelector(".js-sgd-play-yours");
    if (playYours && ui.sgdRec) {
      playYours.addEventListener("click", function () { toggleUserTakePlayback(ui.sgdRec, playYours, "Your recording"); });
    }

    function goNextSgd() {
      ui.sgdIndex = (idx + 1) % grids.length;
      ui.sgdTyped = "";
      ui.sgdResult = null;
      ui.sgdRec = null;
      resetItemTracking(ui, "summarize-group-discussion", grids[ui.sgdIndex].id);
      renderSgdWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-sgd-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextSgd);
    wireGuestDivergence(ws, container, ctx, goNextSgd);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 7: Respond to a Situation (8 Scenarios, Full Listener Pill)
   * -------------------------------------------------------------------------- */
  function renderRtsWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var scenarios = Array.isArray(catalog.rtsRegisters) ? catalog.rtsRegisters : [];
    if (!scenarios.length) {
      container.innerHTML = '<div class="card"><p>No Respond to a Situation scenarios loaded.</p></div>';
      return;
    }
    var idx = ((ui.rtsIndex % scenarios.length) + scenarios.length) % scenarios.length;
    var sc = scenarios[idx];
    var rtsItemKey = sc.id || ("rts-" + idx);
    ensureItemTracking(ui, "respond-to-situation", rtsItemKey);
    var result = ui.rtsResult && ui.rtsResult.idx === idx ? ui.rtsResult : null;

    var tabsHtml = scenarios.map(function (s, i) {
      return '<button type="button" class="seg-btn' + (i === idx ? " active" : "") + ' js-rts-tab" data-idx="' + i + '">' + (i + 1) + '. ' + esc(s.audience || s.label) + '</button>';
    }).join("");

    var resHtml = "";
    if (result) {
      var natPct = result.templateDetection ? Math.max(0, 100 - Math.round(result.templateDetection.templatePct || 0)) : 100;
      resHtml =
        '<div class="card js-feedback-card">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<span class="chip ' + (result.naturalGreetingHit ? "chip-ok" : "chip-warn") + '">' + (result.naturalGreetingHit ? "Natural opening & register &#10003;" : "Address " + esc(sc.audience) + " directly at the start") + '</span>' +
              '<span class="chip chip-blue">Natural phrasing ' + natPct + '%</span>' +
            '</div>' +
            '<div style="display:flex;gap:8px">' +
              (ui.rtsRec && ui.rtsRec.audioUrl ? '<button type="button" class="btn btn-secondary btn-sm js-rts-play-yours">' + svgIcon("play") + ' <span>Your recording</span></button>' : '') +
              '<button type="button" class="btn btn-primary btn-sm js-rts-next">Next situation ' + svgIcon("arrowRight") + '</button>' +
            '</div>' +
          '</div>' +
          '<div class="coach-callout" style="margin-top:12px">' + esc(sc.coachingRule || "Keep your opening natural and move directly to the solution.") + '</div>' +
          (sc.naturalOpener
            ? '<details class="compare-panel"><summary class="compare-summary">Compare with natural opener example</summary><div class="compare-body">' + esc(sc.naturalOpener) + '</div></details>'
            : '') +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "respond-to-situation", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Scenario " + (idx + 1) + " of " + scenarios.length + " · Speaking to " + esc(sc.audience),
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div style="overflow-x:auto;padding-bottom:6px;margin-bottom:12px"><div class="segmented">' + tabsHtml + '</div></div>' +
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
            '<span class="audience-badge">Listener: ' + esc(sc.audience) + '</span>' +
            '<span class="chip chip-blue">' + esc(sc.label || sc.register) + '</span>' +
          '</div>' +
          '<p style="font-size:16px;line-height:1.65;color:var(--ink);margin:0 0 16px">' + esc(sc.situation) + '</p>' +
          '<div id="rtsRecorderHost"></div>' +
          '<details class="typed-fallback" style="margin-top:12px">' +
            '<summary>Can\'t speak? Type your response instead</summary>' +
            '<div style="padding:12px 14px;display:flex;flex-direction:column;gap:8px">' +
              '<textarea class="input-area js-rts-typed" rows="3" placeholder="Address ' + esc(sc.audience) + ' naturally and explain your request or next step...">' + esc(ui.rtsTyped) + '</textarea>' +
              '<div style="display:flex;justify-content:flex-end"><button type="button" class="btn btn-primary btn-sm js-rts-submit-typed">Check response</button></div>' +
            '</div>' +
          '</details>' +
          renderConfidenceBarHtml(ui, "respond-to-situation", { compactToggle: true }) +
        '</div>' +
        resHtml +
        (result ? buildGuestDivergenceHtml(ctx, "respond-to-situation", 35, "Next situation") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "respond-to-situation", { itemData: sc });
    wireConfidenceBar(ws, ui, "respond-to-situation");

    Array.prototype.forEach.call(container.querySelectorAll(".js-rts-tab"), function (b) {
      b.addEventListener("click", function () {
        ui.rtsIndex = Number(b.getAttribute("data-idx")) || 0;
        ui.rtsTyped = "";
        ui.rtsResult = null;
        ui.rtsRec = null;
        var nextSc = scenarios[ui.rtsIndex];
        resetItemTracking(ui, "respond-to-situation", (nextSc && nextSc.id) || ("rts-" + ui.rtsIndex));
        renderRtsWorkspace(container, ctx, catalog);
      });
    });

    async function submitRts(payload) {
      try {
        var meta = getItemSubmissionMeta(ui, "respond-to-situation");
        var res = await apiCall(ctx, "/api/learn/framework-check", Object.assign({
          learnerId: getLearnerId(ctx),
          kind: "rts",
          rtsRegIdx: idx,
        }, payload, {
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        }));
        ui.rtsResult = Object.assign({ idx: idx }, res);
        markSessionStepDone(ui, "respond-to-situation", idx, res.xpAwarded || 35);
        emitPracticeScored(ctx, res, "respond-to-situation", "respond_to_situation", 35);
        resetItemTracking(ui, "respond-to-situation", rtsItemKey);
        renderRtsWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not check response.", "error");
      }
    }

    mountRecorder(container.querySelector("#rtsRecorderHost"), {
      maxDurationSec: 40,
      prepSeconds: 10,
      prepLabel: "10s prep timer",
      title: "Speak directly to " + sc.audience + " (40s)",
      hint: "Open warmly for this listener and give a practical solution.",
      onRecorded: async function (rec) {
        ui.rtsRec = rec;
        await submitRts({
          audioBase64: rec.base64,
          mimeType: rec.mimeType,
          responseMode: "voice",
          acousticMetrics: rec.acousticMetrics,
        });
      },
    });

    var typedArea = container.querySelector(".js-rts-typed");
    if (typedArea) typedArea.addEventListener("input", function () { ui.rtsTyped = typedArea.value; });
    var typedBtn = container.querySelector(".js-rts-submit-typed");
    if (typedBtn) {
      typedBtn.addEventListener("click", function () {
        var v = (typedArea && typedArea.value || "").trim();
        if (!v) return callToast(ctx, "Type your spoken response first.", "info");
        submitRts({ transcript: v, responseMode: "typed" });
      });
    }

    var playYours = container.querySelector(".js-rts-play-yours");
    if (playYours && ui.rtsRec) {
      playYours.addEventListener("click", function () { toggleUserTakePlayback(ui.rtsRec, playYours, "Your recording"); });
    }

    function goNextRts() {
      ui.rtsIndex = (idx + 1) % scenarios.length;
      ui.rtsTyped = "";
      ui.rtsResult = null;
      ui.rtsRec = null;
      var nextSc = scenarios[ui.rtsIndex];
      resetItemTracking(ui, "respond-to-situation", (nextSc && nextSc.id) || ("rts-" + ui.rtsIndex));
      renderRtsWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-rts-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextRts);
    wireGuestDivergence(ws, container, ctx, goNextRts);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 8: Write from Dictation (16 Fresh Sentences, Zero Answer Spoil)
   * -------------------------------------------------------------------------- */
  function renderWfdWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var drills = Array.isArray(catalog.wfdDrills) ? catalog.wfdDrills : [];
    if (!drills.length) {
      container.innerHTML = '<div class="card"><p>No Write from Dictation drills loaded.</p></div>';
      return;
    }
    var idx = ((ui.wfdIndex % drills.length) + drills.length) % drills.length;
    var drill = drills[idx];
    var nextDrill = drills[(idx + 1) % drills.length];
    ensureItemTracking(ui, "write-from-dictation", drill.id);
    preloadAndPrefetch(drill.id, nextDrill && nextDrill.id, ui.accent);

    var result = ui.wfdResult && ui.wfdResult.drillId === drill.id ? ui.wfdResult : null;

    var resHtml = "";
    if (result && result.result) {
      var r = result.result;
      var seq = Array.isArray(r.sequence) ? r.sequence : [];
      var nearList = Array.isArray(r.spellingNearMisses) ? r.spellingNearMisses : [];
      var nearCount = nearList.length || (typeof r.spellingNearMisses === "number" ? r.spellingNearMisses : 0);
      var wfdMissed = [];
      var wfdExtra = [];
      var diffChips = seq.map(function (item) {
        var st = normalizeDiffStatus(item.status);
        var cls = st === "ok" ? "diff-ok" : st === "near" ? "diff-near" : st === "extra" ? "diff-extra" : "diff-miss";
        var label = st === "ok"
          ? ("✓ " + (item.word || item.submitted || ""))
          : st === "near"
            ? ("~ " + (item.submitted ? (item.submitted + " → " + (item.word || "")) : (item.word || "")))
            : st === "extra"
              ? ("+ " + (item.submitted || item.word || ""))
              : ("✗ " + (item.word || item.submitted || ""));
        if (st === "miss" && (item.word || item.submitted)) wfdMissed.push(item.word || item.submitted);
        if (st === "extra" && (item.submitted || item.word)) wfdExtra.push(item.submitted || item.word);
        return '<span class="chip ' + cls + '">' + esc(label) + '</span>';
      }).join("");
      var writtenText = (result.submittedText != null && String(result.submittedText).trim())
        ? String(result.submittedText)
        : (result.responseText && String(result.responseText).trim())
          ? String(result.responseText)
          : "(empty)";
      var wfdRightTxt = (r.score || 0) + " of " + (r.maxScore || seq.length) + " target words matched in exact order.";
      var wfdLostParts = [];
      if (nearCount > 0) {
        var nearPairs = nearList.map(function (nm) {
          if (typeof nm === "string") return nm;
          return (nm.submitted || "?") + " → " + (nm.expected || nm.word || "?");
        }).filter(Boolean);
        wfdLostParts.push(nearCount + " near spelling" + (nearCount === 1 ? "" : "s") + (nearPairs.length ? " (" + nearPairs.slice(0, 3).join(", ") + ")" : ""));
      }
      if (wfdMissed.length) wfdLostParts.push("Missed: " + wfdMissed.slice(0, 4).join(", "));
      if (wfdExtra.length) wfdLostParts.push("Extra: " + wfdExtra.slice(0, 3).join(", "));
      var wfdLostTxt = wfdLostParts.length ? wfdLostParts.join(" · ") : "Zero errors — full exact word credit earned.";
      var wfdFixTxt = nearCount > 0
        ? ("Check spelling and -s/-ed endings on near-miss word(s): " + nearList.map(function (nm) { return typeof nm === "string" ? nm : (nm.expected || nm.word || ""); }).filter(Boolean).slice(0, 3).join(", ") + ".")
        : wfdMissed.length
          ? ("Replay the audio once and listen for unstressed words like \"" + wfdMissed.slice(0, 3).join('", "') + "\".")
          : "Great accuracy — maintain careful plural -s and -ed checking on longer sentences.";
      resHtml =
        '<div class="card js-feedback-card">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<span class="chip chip-blue">' + (r.score || 0) + ' / ' + (r.maxScore || seq.length) + ' exact words</span>' +
              (nearCount > 0 ? '<span class="chip chip-warn">' + nearCount + ' near spelling' + (nearCount === 1 ? '' : 's') + '</span>' : '') +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm js-wfd-next">Next sentence ' + svgIcon("arrowRight") + '</button>' +
          '</div>' +
          '<div class="wfd-compare-grid">' +
            '<div class="wfd-compare-box is-target">' +
              '<div class="wfd-compare-label">Correct Answer</div>' +
              '<div class="wfd-compare-text">' + esc(drill.sentence) + '</div>' +
            '</div>' +
            '<div class="wfd-compare-box is-written">' +
              '<div class="wfd-compare-label">What You Wrote</div>' +
              '<div class="wfd-compare-text">' + esc(writtenText) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="wfd-diff-section">' +
            '<div class="wfd-compare-label">Where Mistakes Happened (Word-by-Word)</div>' +
            '<div class="wfd-diff-row">' + diffChips + '</div>' +
            renderDiffLegendHtml() +
          '</div>' +
          renderCoachingSummaryHtml(wfdRightTxt, wfdLostTxt, wfdFixTxt) +
          (drill.trickyWords && drill.trickyWords.length
            ? '<div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:6px;align-items:center"><strong style="font-size:13px">Watch these spellings:</strong> ' +
                drill.trickyWords.map(function (w) { return '<span class="chip chip-neutral">' + esc(w) + '</span>'; }).join("") +
              '</div>'
            : '') +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "write-from-dictation", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Sentence " + (idx + 1) + " of " + drills.length + " · " + esc(drill.title || "Dictation"),
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div id="wfdAudioHost" style="margin-bottom:14px"></div>' +
          '<label for="wfdInputBox" style="display:block;font-family:var(--font-display);font-weight:800;font-size:14px;margin-bottom:6px">Type the exact sentence you hear</label>' +
          '<textarea id="wfdInputBox" class="input-area js-wfd-input" rows="3" placeholder="Check plural -s, -ed endings, and exact spelling before checking...">' + esc(ui.wfdTyped) + '</textarea>' +
          renderConfidenceBarHtml(ui, "write-from-dictation") +
          '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:12px">' +
            '<span class="muted" style="font-size:13px">Word count: <strong>' + countWords(ui.wfdTyped) + '</strong></span>' +
            '<button type="button" class="btn btn-primary js-wfd-check">Check sentence</button>' +
          '</div>' +
        '</div>' +
        resHtml +
        (result ? buildGuestDivergenceHtml(ctx, "write-from-dictation", 35, "Next sentence") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "write-from-dictation", {
      onAccentChange: function () { renderWfdWorkspace(container, ctx, catalog); },
    });
    wireConfidenceBar(ws, ui, "write-from-dictation");

    mountAudioPlayer(container.querySelector("#wfdAudioHost"), {
      clipId: drill.id,
      accent: ui.accent,
      text: drill.sentence,
      rate: ui.speed,
      loop: ui.loop,
      playLabel: "Listen to sentence (" + (ACCENT_LABELS[ui.accent] || "AU") + ")",
      playingLabel: "Playing sentence",
      pauseLabel: "Pause",
      resumeLabel: "Resume",
    });

    var inp = container.querySelector(".js-wfd-input");
    if (inp) {
      inp.addEventListener("input", function () {
        ui.wfdTyped = inp.value;
      });
    }

    container.querySelector(".js-wfd-check").addEventListener("click", async function () {
      var val = (ui.wfdTyped || "").trim();
      if (!val) return callToast(ctx, "Type the sentence you heard first.", "info");
      try {
        var meta = getItemSubmissionMeta(ui, "write-from-dictation");
        var res = await apiCall(ctx, "/api/learn/wfd-check", {
          learnerId: getLearnerId(ctx),
          drillId: drill.id,
          responseText: val,
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        });
        ui.wfdResult = Object.assign({ drillId: drill.id, submittedText: val }, res);
        markSessionStepDone(ui, "write-from-dictation", idx, res.xpAwarded || 35);
        emitPracticeScored(ctx, res, "write-from-dictation", "write_from_dictation", 35);
        resetItemTracking(ui, "write-from-dictation", drill.id);
        renderWfdWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not check dictation.", "error");
      }
    });

    function goNextWfd() {
      ui.wfdIndex = (idx + 1) % drills.length;
      ui.wfdTyped = "";
      ui.wfdResult = null;
      resetItemTracking(ui, "write-from-dictation", drills[ui.wfdIndex].id);
      renderWfdWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-wfd-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextWfd);
    wireGuestDivergence(ws, container, ctx, goNextWfd);
  }

  /* --------------------------------------------------------------------------
   * Shared Word/Sentence Meter Helpers for SST, SWT, Essay
   * -------------------------------------------------------------------------- */
  function wireEditorToolbar(root, textareaEl, onChange) {
    if (!root || !textareaEl) return;
    var cutBtn = root.querySelector(".js-ed-cut");
    var copyBtn = root.querySelector(".js-ed-copy");
    var pasteBtn = root.querySelector(".js-ed-paste");
    var clearBtn = root.querySelector(".js-ed-clear");

    if (cutBtn) {
      cutBtn.addEventListener("click", function () {
        var s = textareaEl.selectionStart || 0;
        var e = textareaEl.selectionEnd || 0;
        if (s === e) { s = 0; e = textareaEl.value.length; }
        var piece = textareaEl.value.slice(s, e);
        if (global.navigator && global.navigator.clipboard && piece) {
          global.navigator.clipboard.writeText(piece).catch(function () {});
        }
        textareaEl.value = textareaEl.value.slice(0, s) + textareaEl.value.slice(e);
        onChange(textareaEl.value);
      });
    }
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        var s = textareaEl.selectionStart || 0;
        var e = textareaEl.selectionEnd || 0;
        var piece = s === e ? textareaEl.value : textareaEl.value.slice(s, e);
        if (global.navigator && global.navigator.clipboard && piece) {
          global.navigator.clipboard.writeText(piece).catch(function () {});
        }
      });
    }
    if (pasteBtn) {
      pasteBtn.addEventListener("click", async function () {
        if (!global.navigator || !global.navigator.clipboard || !global.navigator.clipboard.readText) return;
        try {
          var txt = await global.navigator.clipboard.readText();
          var pos = textareaEl.selectionStart || textareaEl.value.length;
          textareaEl.value = textareaEl.value.slice(0, pos) + txt + textareaEl.value.slice(textareaEl.selectionEnd || pos);
          onChange(textareaEl.value);
        } catch (_) {}
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        textareaEl.value = "";
        onChange("");
      });
    }
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 9: Summarize Spoken Text (Blank start + 50–70w sweet spot)
   * -------------------------------------------------------------------------- */
  function sstMeterInfo(wc) {
    if (wc === 0) return { cls: "wc-zone-warn", text: "0 words · Target: 50–70 words sweet spot" };
    if (wc < 40) return { cls: "wc-zone-err", text: wc + " words · Too short — aim for 50–70 words" };
    if (wc < 50) return { cls: "wc-zone-warn", text: wc + " words · Almost in the 50–70 word sweet spot" };
    if (wc <= 70) return { cls: "wc-zone-ok", text: wc + " words · Sweet spot (50–70 words) ✓" };
    if (wc <= 100) return { cls: "wc-zone-warn", text: wc + " words · Slightly long — trim toward 70 words" };
    return { cls: "wc-zone-err", text: wc + " words · Over limit — trim under 70 words" };
  }

  function renderSstWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var lessons = Array.isArray(catalog.sstCompression) ? catalog.sstCompression : [];
    if (!lessons.length) {
      container.innerHTML = '<div class="card"><p>No Summarize Spoken Text lessons loaded.</p></div>';
      return;
    }
    var idx = ((ui.sstIndex % lessons.length) + lessons.length) % lessons.length;
    var lesson = lessons[idx];
    var nextLesson = lessons[(idx + 1) % lessons.length];
    ensureItemTracking(ui, "summarize-spoken-text", lesson.id);
    preloadAndPrefetch(lesson.id, nextLesson && nextLesson.id, ui.accent);

    var result = ui.sstResult && ui.sstResult.lessonId === lesson.id ? ui.sstResult : null;
    var wc = countWords(ui.sstText);
    var mInfo = sstMeterInfo(wc);
    var pct = clamp((wc / 100) * 100, 0, 100);

    var tabsHtml = lessons.map(function (l, i) {
      return '<button type="button" class="seg-btn' + (i === idx ? " active" : "") + ' js-sst-tab" data-idx="' + i + '">' + (i + 1) + '. ' + esc(l.title) + '</button>';
    }).join("");

    var resHtml = "";
    if (result) {
      var fg = result.formGate || {};
      var kps = Array.isArray(result.keyPoints) ? result.keyPoints : [];
      resHtml =
        '<div class="card js-feedback-card">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<span class="chip ' + (fg.passed ? "chip-ok" : "chip-warn") + '">' + (fg.wordCount || wc) + ' words · ' + (fg.passed ? "In sweet spot ✓" : "Adjust length toward 50–70 words") + '</span>' +
              '<span class="chip chip-blue">' + (result.coveredCount || 0) + '/' + (result.totalKeyPoints || kps.length || 5) + ' key ideas</span>' +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm js-sst-next">Next lecture ' + svgIcon("arrowRight") + '</button>' +
          '</div>' +
          (kps.length
            ? '<div class="fact-checklist">' +
                kps.map(function (k) {
                  return '<div class="fact-item' + (k.hit ? " hit" : "") + '"><span>' + (k.hit ? "&#10003;" : "&#9675;") + '</span><span>' + esc(k.label) + '</span></div>';
                }).join("") +
              '</div>'
            : '') +
          (fg.reasons && fg.reasons.length ? '<div class="coach-callout" style="margin-top:12px">' + esc(fg.reasons.join(" ")) + '</div>' : '') +
          (lesson.step3SafeSummary
            ? '<details class="compare-panel"><summary class="compare-summary">Compare with high-scoring example</summary><div class="compare-body">' + esc(lesson.step3SafeSummary) + '</div></details>'
            : '') +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "summarize-spoken-text", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Lecture " + (idx + 1) + " of " + lessons.length + " · Target 50–70 words",
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div style="overflow-x:auto;padding-bottom:6px;margin-bottom:12px"><div class="segmented">' + tabsHtml + '</div></div>' +
          '<h2 style="margin:0 0 12px;font-family:var(--font-display);font-size:19px">' + esc(lesson.title) + '</h2>' +
          '<div id="sstAudioHost" style="margin-bottom:14px"></div>' +
          '<div class="editor-toolbar">' +
            '<span class="muted" style="font-size:12.5px;font-weight:700">Write your summary from scratch (use ? for worked notes example)</span>' +
            '<div class="editor-actions">' +
              '<button type="button" class="editor-btn js-ed-cut">Cut</button>' +
              '<button type="button" class="editor-btn js-ed-copy">Copy</button>' +
              '<button type="button" class="editor-btn js-ed-paste">Paste</button>' +
              '<button type="button" class="editor-btn js-ed-clear">Clear</button>' +
            '</div>' +
          '</div>' +
          '<textarea id="sstInputBox" class="input-area js-sst-input" rows="5" placeholder="Summarize the main argument, supporting points, and conclusion in 50–70 words...">' + esc(ui.sstText) + '</textarea>' +
          '<div class="safe-zone-track" style="--safe-start:50%;--safe-width:20%">' +
            '<div class="safe-zone-band"></div>' +
            '<div class="safe-zone-marker" id="sstMeterMarker" style="left:' + pct.toFixed(1) + '%"></div>' +
          '</div>' +
          '<div class="safe-zone-labels"><span>0</span><span>40</span><span style="color:var(--emerald-ink);font-weight:800">50–70 words (sweet spot)</span><span>100+</span></div>' +
          '<div class="wc-row">' +
            '<span class="wc-zone-pill ' + mInfo.cls + '" id="sstMeterPill">' + esc(mInfo.text) + '</span>' +
            '<button type="button" class="btn btn-primary js-sst-check">Check summary</button>' +
          '</div>' +
          renderConfidenceBarHtml(ui, "summarize-spoken-text", { compactToggle: true }) +
        '</div>' +
        resHtml +
        (result ? buildGuestDivergenceHtml(ctx, "summarize-spoken-text", 40, "Next lecture") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "summarize-spoken-text", {
      itemData: lesson,
      onAccentChange: function () { renderSstWorkspace(container, ctx, catalog); },
    });
    wireConfidenceBar(ws, ui, "summarize-spoken-text");

    mountAudioPlayer(container.querySelector("#sstAudioHost"), {
      clipId: lesson.id,
      accent: ui.accent,
      text: lesson.audioScript,
      rate: ui.speed,
      loop: ui.loop,
      playLabel: "Listen to lecture",
      playingLabel: "Playing lecture",
      pauseLabel: "Pause",
      resumeLabel: "Resume",
    });

    var ta = container.querySelector(".js-sst-input");
    var marker = container.querySelector("#sstMeterMarker");
    var pill = container.querySelector("#sstMeterPill");

    function updateSstMeter(val) {
      ui.sstText = val;
      var c = countWords(val);
      var info = sstMeterInfo(c);
      if (marker) marker.style.left = clamp((c / 100) * 100, 0, 100).toFixed(1) + "%";
      if (pill) {
        pill.className = "wc-zone-pill " + info.cls;
        pill.textContent = info.text;
      }
    }
    ta.addEventListener("input", function () { updateSstMeter(ta.value); });
    wireEditorToolbar(container, ta, updateSstMeter);

    container.querySelector(".js-sst-check").addEventListener("click", async function () {
      var val = (ui.sstText || "").trim();
      if (!val) return callToast(ctx, "Write your summary first.", "info");
      try {
        var meta = getItemSubmissionMeta(ui, "summarize-spoken-text");
        var res = await apiCall(ctx, "/api/learn/sst-check", {
          learnerId: getLearnerId(ctx),
          lessonId: lesson.id,
          text: val,
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        });
        ui.sstResult = Object.assign({ lessonId: lesson.id }, res);
        markSessionStepDone(ui, "summarize-spoken-text", idx, res.xpAwarded || 40);
        emitPracticeScored(ctx, res, "summarize-spoken-text", "summarize_spoken_text", 40);
        resetItemTracking(ui, "summarize-spoken-text", lesson.id);
        renderSstWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not check spoken summary.", "error");
      }
    });

    Array.prototype.forEach.call(container.querySelectorAll(".js-sst-tab"), function (b) {
      b.addEventListener("click", function () {
        ui.sstIndex = Number(b.getAttribute("data-idx")) || 0;
        ui.sstText = "";
        ui.sstResult = null;
        resetItemTracking(ui, "summarize-spoken-text", lessons[ui.sstIndex] && lessons[ui.sstIndex].id);
        renderSstWorkspace(container, ctx, catalog);
      });
    });

    function goNextSst() {
      ui.sstIndex = (idx + 1) % lessons.length;
      ui.sstText = "";
      ui.sstResult = null;
      resetItemTracking(ui, "summarize-spoken-text", lessons[ui.sstIndex].id);
      renderSstWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-sst-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextSst);
    wireGuestDivergence(ws, container, ctx, goNextSst);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 10: Reading: Fill in the Blanks (True Inline Choice Popover + Retry)
   * -------------------------------------------------------------------------- */
  function renderReadingFibWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var lessons = Array.isArray(catalog.fibCollocations) ? catalog.fibCollocations : [];
    if (!lessons.length) {
      container.innerHTML = '<div class="card"><p>No Reading FIB passages loaded.</p></div>';
      return;
    }
    var idx = ((ui.fibIndex % lessons.length) + lessons.length) % lessons.length;
    var lesson = lessons[idx];
    ensureItemTracking(ui, "fill-in-blanks", lesson.id);
    var blanks = Array.isArray(lesson.blanks) ? lesson.blanks : [];

    if (!ui.fibAnswers[lesson.id]) ui.fibAnswers[lesson.id] = {};
    if (!ui.fibStates[lesson.id]) ui.fibStates[lesson.id] = {};
    var ansMap = ui.fibAnswers[lesson.id];
    var stMap = ui.fibStates[lesson.id];

    var blankByIdx = {};
    blanks.forEach(function (b) { blankByIdx[b.index] = b; });

    var solvedCount = blanks.filter(function (b) {
      return stMap[b.index] && stMap[b.index].status === "correct";
    }).length;
    var allSolved = blanks.length > 0 && solvedCount === blanks.length;
    var hasFibFeedback = blanks.some(function (b) { return Boolean(stMap[b.index]); });

    // Replace {{0}} and ___0___ tokens cleanly with inline anchored .fib-inline-wrap buttons + popover
    var templateParts = String(lesson.template || "").split(/(\{\{\d+\}\}|___\d+___)/g);
    var passageHtml = templateParts.map(function (part) {
      var m = part.match(/^(?:\{\{(\d+)\}\}|___(\d+)___)$/);
      if (!m) return esc(part);
      var bIdx = Number(m[1] != null ? m[1] : m[2]);
      var b = blankByIdx[bIdx];
      if (!b) return "____";
      var chosen = ansMap[bIdx] || "";
      var st = stMap[bIdx] || { status: "idle" };
      var isOpen = ui.fibOpenBlank === bIdx;

      var cls = "rfib-blank";
      if (st.status === "correct") cls += " correct";
      else if (st.status === "retry") cls += " retry";
      else if (chosen) cls += " filled";
      if (isOpen) cls += " selected";

      var popHtml = "";
      if (isOpen) {
        popHtml =
          '<div class="fib-inline-popover" role="listbox" aria-label="Options for blank ' + (bIdx + 1) + '">' +
            (b.options || []).map(function (opt) {
              var isWrongTried = st.wrongList && st.wrongList.indexOf(opt) !== -1;
              return '<button type="button" class="fib-popover-opt js-fib-opt" data-blank="' + bIdx + '" data-opt="' + esc(opt) + '" style="' + (isWrongTried ? "opacity:0.5;text-decoration:line-through;" : "") + '">' + esc(opt) + '</button>';
            }).join("") +
          '</div>';
      }

      return (
        '<span class="fib-inline-wrap">' +
          '<button type="button" class="' + cls + ' js-fib-blank" data-blank="' + bIdx + '" aria-expanded="' + (isOpen ? "true" : "false") + '">' +
            esc(chosen || ("Gap " + (bIdx + 1))) +
          '</button>' +
          popHtml +
        '</span>'
      );
    }).join("");

    // Feedback cards for attempted blanks (never spoils unanswered blanks on first wrong try!)
    var explanationsHtml = blanks.map(function (b) {
      var st = stMap[b.index];
      if (!st) return "";
      if (st.status === "retry") {
        return (
          '<div class="coach-callout callout-err" style="margin-top:10px">' +
            '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">' +
              '<span><strong>Gap ' + (b.index + 1) + ':</strong> "' + esc(st.lastWrong) + '" does not fit the surrounding phrasing. Tap the gap to try another option.</span>' +
              '<button type="button" class="btn btn-secondary btn-sm js-fib-reveal-one" data-blank="' + b.index + '">Reveal answer</button>' +
            '</div>' +
          '</div>'
        );
      }
      if (st.status === "correct") {
        return (
          '<div class="coach-callout callout-ok" style="margin-top:10px">' +
            '<strong>Gap ' + (b.index + 1) + ' &mdash; "' + esc(b.correct) + '" &#10003;</strong><br/>' +
            esc(b.whyRight || "") +
            (b.whyDistractorsFail ? '<div class="muted" style="margin-top:4px;font-size:12.5px">' + esc(b.whyDistractorsFail) + '</div>' : '') +
          '</div>'
        );
      }
      return "";
    }).join("");

    var fibFeedbackBlock = explanationsHtml
      ? '<div class="js-feedback-card" style="margin-top:14px">' +
          '<div class="feedback-step-head" style="margin-bottom:4px">' +
            '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
            '<span class="chip ' + (allSolved ? "chip-ok" : "chip-blue") + '">' + solvedCount + ' / ' + blanks.length + ' blanks verified</span>' +
          '</div>' +
          explanationsHtml +
        '</div>'
      : "";

    var tabsHtml = lessons.map(function (l, i) {
      return '<button type="button" class="seg-btn' + (i === idx ? " active" : "") + ' js-fib-tab" data-idx="' + i + '">' + (i + 1) + '. ' + esc(l.title) + '</button>';
    }).join("");

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "fill-in-blanks", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Passage " + (idx + 1) + " of " + lessons.length + " · " + solvedCount + "/" + blanks.length + " blanks solved",
          hasResult: hasFibFeedback,
        }) +
        '<div class="card">' +
          '<div style="overflow-x:auto;padding-bottom:6px;margin-bottom:12px"><div class="segmented">' + tabsHtml + '</div></div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:14px">' +
            '<h2 style="margin:0;font-family:var(--font-display);font-size:19px">' + esc(lesson.title) + '</h2>' +
            '<span class="chip ' + (allSolved ? "chip-ok" : "chip-blue") + '">' + solvedCount + ' / ' + blanks.length + ' solved</span>' +
          '</div>' +
          '<div style="font-family:var(--font-serif);font-size:19px;line-height:2.05;color:var(--ink)">' + passageHtml + '</div>' +
          renderConfidenceBarHtml(ui, "fill-in-blanks") +
          '<div style="display:flex;justify-content:flex-end;margin-top:16px">' +
            (allSolved ? '<button type="button" class="btn btn-primary js-fib-next">Next passage ' + svgIcon("arrowRight") + '</button>' : '<span class="muted" style="font-size:13px">Click any gap above to choose the best academic collocation.</span>') +
          '</div>' +
          fibFeedbackBlock +
        '</div>' +
        (allSolved ? buildGuestDivergenceHtml(ctx, "fill-in-blanks", 35, "Next passage") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "fill-in-blanks");
    wireConfidenceBar(ws, ui, "fill-in-blanks");

    Array.prototype.forEach.call(container.querySelectorAll(".js-fib-tab"), function (b) {
      b.addEventListener("click", function () {
        ui.fibIndex = Number(b.getAttribute("data-idx")) || 0;
        ui.fibOpenBlank = null;
        resetItemTracking(ui, "fill-in-blanks", lessons[ui.fibIndex] && lessons[ui.fibIndex].id);
        renderReadingFibWorkspace(container, ctx, catalog);
      });
    });

    Array.prototype.forEach.call(container.querySelectorAll(".js-fib-blank"), function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var bIdx = Number(btn.getAttribute("data-blank"));
        ui.fibOpenBlank = ui.fibOpenBlank === bIdx ? null : bIdx;
        renderReadingFibWorkspace(container, ctx, catalog);
      });
    });

    function onDocClickClosePopover(ev) {
      if (ui.fibOpenBlank !== null && !ev.target.closest(".fib-inline-wrap")) {
        ui.fibOpenBlank = null;
        renderReadingFibWorkspace(container, ctx, catalog);
      }
    }
    document.addEventListener("click", onDocClickClosePopover);
    registerCleanup(function () { document.removeEventListener("click", onDocClickClosePopover); });

    async function handleFibPick(bIdx, opt) {
      var b = blankByIdx[bIdx];
      if (!b) return;
      ansMap[bIdx] = opt;
      ui.fibOpenBlank = null;
      var meta = getItemSubmissionMeta(ui, "fill-in-blanks");

      var serverRes = null;
      try {
        serverRes = await apiCall(ctx, "/api/learn/fib-check", {
          learnerId: getLearnerId(ctx),
          lessonId: lesson.id,
          blankIndex: bIdx,
          selected: opt,
          answers: ansMap,
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        });
      } catch (_) {
        // Fallback deterministic evaluation when fib-check endpoint is unavailable
        serverRes = null;
      }
      resetItemTracking(ui, "fill-in-blanks", lesson.id);

      var isCorrect = serverRes && typeof serverRes.correct === "boolean"
        ? serverRes.correct
        : String(opt).trim().toLowerCase() === String(b.correct).trim().toLowerCase();

      var prev = stMap[bIdx] || { wrongList: [], attempts: 0 };
      if (isCorrect) {
        stMap[bIdx] = { status: "correct", attempts: prev.attempts + 1, wrongList: prev.wrongList || [] };
      } else {
        var wrongList = (prev.wrongList || []).slice();
        if (wrongList.indexOf(opt) === -1) wrongList.push(opt);
        stMap[bIdx] = { status: "retry", attempts: prev.attempts + 1, lastWrong: opt, wrongList: wrongList };
      }

      var nowSolved = blanks.filter(function (bl) {
        return stMap[bl.index] && stMap[bl.index].status === "correct";
      }).length;
      if (nowSolved === blanks.length && !ui.fibCompletedLessons[lesson.id]) {
        ui.fibCompletedLessons[lesson.id] = true;
        var xp = (serverRes && serverRes.xpAwarded) || 35;
        markSessionStepDone(ui, "fill-in-blanks", idx, xp);
        emitPracticeScored(ctx, serverRes || { lessonId: lesson.id, score: blanks.length, maxScore: blanks.length, xpAwarded: xp }, "fill-in-blanks", "reading_writing_fib", xp);
      } else if (isCorrect && serverRes && serverRes.xpAwarded) {
        emitPracticeScored(ctx, serverRes, "fill-in-blanks", "reading_writing_fib", serverRes.xpAwarded);
      }

      renderReadingFibWorkspace(container, ctx, catalog);
    }

    Array.prototype.forEach.call(container.querySelectorAll(".js-fib-opt"), function (optBtn) {
      optBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var bIdx = Number(optBtn.getAttribute("data-blank"));
        var optVal = optBtn.getAttribute("data-opt");
        handleFibPick(bIdx, optVal);
      });
    });

    Array.prototype.forEach.call(container.querySelectorAll(".js-fib-reveal-one"), function (revBtn) {
      revBtn.addEventListener("click", function () {
        var bIdx = Number(revBtn.getAttribute("data-blank"));
        var b = blankByIdx[bIdx];
        if (!b) return;
        ansMap[bIdx] = b.correct;
        stMap[bIdx] = { status: "correct", attempts: (stMap[bIdx] && stMap[bIdx].attempts || 1) };
        var nowSolved = blanks.filter(function (bl) { return stMap[bl.index] && stMap[bl.index].status === "correct"; }).length;
        if (nowSolved === blanks.length && !ui.fibCompletedLessons[lesson.id]) {
          ui.fibCompletedLessons[lesson.id] = true;
          markSessionStepDone(ui, "fill-in-blanks", idx, 25);
          emitPracticeScored(ctx, { lessonId: lesson.id, score: blanks.length, maxScore: blanks.length, xpAwarded: 25 }, "fill-in-blanks", "reading_writing_fib", 25);
        }
        renderReadingFibWorkspace(container, ctx, catalog);
      });
    });

    function goNextFib() {
      ui.fibIndex = (idx + 1) % lessons.length;
      ui.fibOpenBlank = null;
      resetItemTracking(ui, "fill-in-blanks", lessons[ui.fibIndex].id);
      renderReadingFibWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-fib-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextFib);
    wireGuestDivergence(ws, container, ctx, goNextFib);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 11: Reorder Paragraphs (8 Cohesion Chains, Unclipped 1..4 Badges)
   * -------------------------------------------------------------------------- */
  function shuffleBoxesDeterministic(boxes, seedOffset) {
    var arr = boxes.map(function (b) { return b.id; });
    if (arr.length <= 1) return arr;
    // Rotate + swap cleanly so it never starts in exact target order
    var copy = arr.slice();
    copy.reverse();
    if (copy.length >= 3) {
      var tmp = copy[0];
      copy[0] = copy[1 + (seedOffset % (copy.length - 1))];
      copy[1 + (seedOffset % (copy.length - 1))] = tmp;
    }
    if (copy.join(",") === arr.join(",")) {
      var first = copy.shift();
      copy.push(first);
    }
    return copy;
  }

  function renderReorderWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var lessons = Array.isArray(catalog.reorderCohesion) ? catalog.reorderCohesion : [];
    if (!lessons.length) {
      container.innerHTML = '<div class="card"><p>No Reorder Paragraphs chains loaded.</p></div>';
      return;
    }
    var idx = ((ui.ropIndex % lessons.length) + lessons.length) % lessons.length;
    var lesson = lessons[idx];
    ensureItemTracking(ui, "reorder-paragraphs", lesson.id);
    var boxes = Array.isArray(lesson.orderedBoxes) ? lesson.orderedBoxes : [];
    var boxById = {};
    boxes.forEach(function (b) { boxById[b.id] = b; });

    if (!ui.ropOrders[lesson.id] || ui.ropOrders[lesson.id].length !== boxes.length) {
      ui.ropOrders[lesson.id] = shuffleBoxesDeterministic(boxes, idx);
    }
    var order = ui.ropOrders[lesson.id];
    var result = ui.ropResult && ui.ropResult.lessonId === lesson.id ? ui.ropResult : null;

    var tabsHtml = lessons.map(function (l, i) {
      return '<button type="button" class="seg-btn' + (i === idx ? " active" : "") + ' js-rop-tab" data-idx="' + i + '">' + (i + 1) + '. ' + esc(l.title) + '</button>';
    }).join("");

    var cardsHtml = order.map(function (boxId, posIdx) {
      var b = boxById[boxId] || { id: boxId, text: "" };
      return (
        '<li class="reorder-card" draggable="true" data-pos="' + posIdx + '" data-box-id="' + esc(b.id) + '">' +
          '<span class="reorder-pos" aria-hidden="true">' + (posIdx + 1) + '</span>' +
          '<span class="reorder-grip" aria-hidden="true">&#8942;&#8942;</span>' +
          '<div class="reorder-text">' + esc(b.text) + '</div>' +
          '<div class="reorder-btns">' +
            '<button type="button" class="btn btn-secondary btn-icon js-rop-up" data-pos="' + posIdx + '" aria-label="Move paragraph ' + (posIdx + 1) + ' up"' + (posIdx === 0 ? " disabled" : "") + '>' + svgIcon("up") + '</button>' +
            '<button type="button" class="btn btn-secondary btn-icon js-rop-down" data-pos="' + posIdx + '" aria-label="Move paragraph ' + (posIdx + 1) + ' down"' + (posIdx === order.length - 1 ? " disabled" : "") + '>' + svgIcon("down") + '</button>' +
          '</div>' +
        '</li>'
      );
    }).join("");

    var resHtml = "";
    if (result && result.result) {
      var r = result.result;
      var checks = Array.isArray(result.pairChecks) ? result.pairChecks : [];
      var ropOk = checks.filter(function (pc) { return Boolean(pc.correct); });
      var ropBad = checks.filter(function (pc) { return !pc.correct; });
      var ropRightTxt = (r.score || 0) + " of " + (r.maxScore || checks.length || Math.max(1, order.length - 1)) + " adjacent paragraph pairs connected accurately.";
      var ropLostTxt = ropBad.length
        ? ("Broken transition at " + ropBad.map(function (pc) { return "Position " + (pc.fromPosition || "?") + " → " + (pc.toPosition || "?"); }).join(", ") + ".")
        : "Every adjacent pair linked in exact logical order.";
      var ropFixTxt = ropBad.length
        ? (ropBad[0].explanation || "Anchor the standalone topic box at Position 1, then link pronouns ('this', 'these') directly to their nouns.")
        : "Strong discourse tracking — continue to the next paragraph chain.";
      resHtml =
        '<div class="card js-feedback-card">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<span class="chip ' + (r.score === r.maxScore ? "chip-ok" : "chip-blue") + '">' + (r.score || 0) + ' / ' + (r.maxScore || Math.max(1, order.length - 1)) + ' adjacent pairs connected</span>' +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm js-rop-next">Next chain ' + svgIcon("arrowRight") + '</button>' +
          '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px">' +
            checks.map(function (pc, pIdx) {
              var fromP = pc.fromPosition || (pIdx + 1);
              var toP = pc.toPosition || (pIdx + 2);
              return '<span class="pair-connector ' + (pc.correct ? "ok" : "bad") + '">Position ' + fromP + ' &rarr; ' + toP + (pc.correct ? " &#10003;" : " &times;") + '</span>';
            }).join("") +
          '</div>' +
          renderCoachingSummaryHtml(ropRightTxt, ropLostTxt, ropFixTxt) +
          '<div class="stack-sm" style="margin-top:12px">' +
            checks.map(function (pc, pIdx) {
              var fromP = pc.fromPosition || (pIdx + 1);
              var toP = pc.toPosition || (pIdx + 2);
              return '<div class="coach-callout ' + (pc.correct ? "callout-ok" : "") + '"><strong>Position ' + fromP + ' &rarr; ' + toP + ':</strong> ' + esc(pc.explanation || "") + '</div>';
            }).join("") +
          '</div>' +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "reorder-paragraphs", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Chain " + (idx + 1) + " of " + lessons.length + " · Drag or tap arrows to order 1–" + order.length,
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div style="overflow-x:auto;padding-bottom:6px;margin-bottom:12px"><div class="segmented">' + tabsHtml + '</div></div>' +
          '<h2 style="margin:0 0 12px;font-family:var(--font-display);font-size:19px">' + esc(lesson.title) + '</h2>' +
          '<ol class="reorder-list" id="ropList">' + cardsHtml + '</ol>' +
          renderConfidenceBarHtml(ui, "reorder-paragraphs") +
          '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:16px">' +
            '<button type="button" class="btn btn-secondary btn-sm js-rop-reset">Shuffle again</button>' +
            '<button type="button" class="btn btn-primary js-rop-check">Check order</button>' +
          '</div>' +
        '</div>' +
        resHtml +
        (result ? buildGuestDivergenceHtml(ctx, "reorder-paragraphs", 35, "Next chain") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "reorder-paragraphs", { itemData: lesson });
    wireConfidenceBar(ws, ui, "reorder-paragraphs");

    function movePos(fromIdx, toIdx) {
      if (toIdx < 0 || toIdx >= order.length || fromIdx === toIdx) return;
      var item = order.splice(fromIdx, 1)[0];
      order.splice(toIdx, 0, item);
      ui.ropResult = null;
      renderReorderWorkspace(container, ctx, catalog);
    }

    Array.prototype.forEach.call(container.querySelectorAll(".js-rop-up"), function (b) {
      b.addEventListener("click", function () {
        var pos = Number(b.getAttribute("data-pos"));
        movePos(pos, pos - 1);
      });
    });
    Array.prototype.forEach.call(container.querySelectorAll(".js-rop-down"), function (b) {
      b.addEventListener("click", function () {
        var pos = Number(b.getAttribute("data-pos"));
        movePos(pos, pos + 1);
      });
    });

    // Drag and drop on desktop/touch
    var dragFromIdx = null;
    Array.prototype.forEach.call(container.querySelectorAll(".reorder-card"), function (card) {
      card.addEventListener("dragstart", function (ev) {
        dragFromIdx = Number(card.getAttribute("data-pos"));
        card.classList.add("dragging");
        if (ev.dataTransfer) {
          ev.dataTransfer.effectAllowed = "move";
          ev.dataTransfer.setData("text/plain", String(dragFromIdx));
        }
      });
      card.addEventListener("dragend", function () {
        card.classList.remove("dragging");
        Array.prototype.forEach.call(container.querySelectorAll(".reorder-card"), function (c) { c.classList.remove("drag-over"); });
      });
      card.addEventListener("dragover", function (ev) {
        ev.preventDefault();
        card.classList.add("drag-over");
      });
      card.addEventListener("dragleave", function () {
        card.classList.remove("drag-over");
      });
      card.addEventListener("drop", function (ev) {
        ev.preventDefault();
        card.classList.remove("drag-over");
        var targetIdx = Number(card.getAttribute("data-pos"));
        if (dragFromIdx !== null && !isNaN(targetIdx)) {
          movePos(dragFromIdx, targetIdx);
        }
        dragFromIdx = null;
      });
    });

    container.querySelector(".js-rop-reset").addEventListener("click", function () {
      ui.ropOrders[lesson.id] = shuffleBoxesDeterministic(boxes, idx + 1);
      ui.ropResult = null;
      resetItemTracking(ui, "reorder-paragraphs", lesson.id);
      renderReorderWorkspace(container, ctx, catalog);
    });

    container.querySelector(".js-rop-check").addEventListener("click", async function () {
      try {
        var meta = getItemSubmissionMeta(ui, "reorder-paragraphs");
        var res = await apiCall(ctx, "/api/learn/reorder-check", {
          learnerId: getLearnerId(ctx),
          lessonId: lesson.id,
          order: order.slice(),
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        });
        ui.ropResult = Object.assign({ lessonId: lesson.id }, res);
        markSessionStepDone(ui, "reorder-paragraphs", idx, res.xpAwarded || 35);
        emitPracticeScored(ctx, res, "reorder-paragraphs", "reorder_paragraphs", 35);
        resetItemTracking(ui, "reorder-paragraphs", lesson.id);
        renderReorderWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not check paragraph order.", "error");
      }
    });

    Array.prototype.forEach.call(container.querySelectorAll(".js-rop-tab"), function (b) {
      b.addEventListener("click", function () {
        ui.ropIndex = Number(b.getAttribute("data-idx")) || 0;
        ui.ropResult = null;
        resetItemTracking(ui, "reorder-paragraphs", lessons[ui.ropIndex] && lessons[ui.ropIndex].id);
        renderReorderWorkspace(container, ctx, catalog);
      });
    });

    function goNextRop() {
      ui.ropIndex = (idx + 1) % lessons.length;
      ui.ropResult = null;
      resetItemTracking(ui, "reorder-paragraphs", lessons[ui.ropIndex].id);
      renderReorderWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-rop-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextRop);
    wireGuestDivergence(ws, container, ctx, goNextRop);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 12A: Summarize Written Text (Blank start + Unified Plain Meter)
   * -------------------------------------------------------------------------- */
  function swtMeterInfo(text) {
    var trimmed = String(text || "").trim();
    var wc = countWords(trimmed);
    var sc = countSentences(trimmed);
    var endsPeriod = /[.!?]\s*$/.test(trimmed);

    if (!wc) return { cls: "wc-zone-warn", text: "0 words · Target: 1 sentence, 5–75 words" };
    if (sc > 1) return { cls: "wc-zone-err", text: wc + " words · " + sc + " sentences — join into 1 sentence (5–75 words)" };
    if (wc < 5) return { cls: "wc-zone-warn", text: wc + " words · 1 sentence — write at least 5–75 words" };
    if (wc > 75) return { cls: "wc-zone-err", text: wc + " words · Over 75 words — trim to 5–75 words" };
    if (!endsPeriod) return { cls: "wc-zone-warn", text: wc + " words · 1 sentence — finish with one period" };
    return { cls: "wc-zone-ok", text: wc + " words · 1 sentence · Sweet spot (5–75 words) ✓" };
  }

  function renderSwtWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var lessons = Array.isArray(catalog.swtBuilders) ? catalog.swtBuilders : [];
    if (!lessons.length) {
      container.innerHTML = '<div class="card"><p>No Summarize Written Text passages loaded.</p></div>';
      return;
    }
    var idx = ((ui.swtIndex % lessons.length) + lessons.length) % lessons.length;
    var lesson = lessons[idx];
    ensureItemTracking(ui, "summarize-written-text", lesson.id);
    var result = ui.swtResult && ui.swtResult.lessonId === lesson.id ? ui.swtResult : null;
    var mInfo = swtMeterInfo(ui.swtText);

    var tabsHtml = lessons.map(function (l, i) {
      return '<button type="button" class="seg-btn' + (i === idx ? " active" : "") + ' js-swt-tab" data-idx="' + i + '">' + (i + 1) + '. ' + esc(l.title) + '</button>';
    }).join("");

    var resHtml = "";
    if (result) {
      var fg = result.formGate || {};
      resHtml =
        '<div class="card js-feedback-card">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<span class="chip ' + (fg.passed ? "chip-ok" : "chip-warn") + '">' + (fg.wordCount || countWords(ui.swtText)) + ' words · ' + (fg.sentenceCount || 1) + ' sentence · ' + (fg.passed ? "Meets single-sentence target ✓" : "Needs single-sentence adjustment") + '</span>' +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm js-swt-next">Next passage ' + svgIcon("arrowRight") + '</button>' +
          '</div>' +
          (fg.reasons && fg.reasons.length ? '<div class="coach-callout ' + (fg.passed ? "callout-ok" : "callout-err") + '">' + esc(fg.reasons.join(" ")) + '</div>' : '') +
          (lesson.modelSentence
            ? '<details class="compare-panel"><summary class="compare-summary">Compare with high-scoring example</summary><div class="compare-body">' + esc(lesson.modelSentence) + '</div></details>'
            : '') +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "summarize-written-text", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Passage " + (idx + 1) + " of " + lessons.length + " · Target: 1 sentence, 5–75 words",
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div style="overflow-x:auto;padding-bottom:6px;margin-bottom:12px"><div class="segmented">' + tabsHtml + '</div></div>' +
          '<h2 style="margin:0 0 10px;font-family:var(--font-display);font-size:19px">' + esc(lesson.title) + '</h2>' +
          '<div style="background:var(--surface-tint);border:1.5px solid var(--line);border-radius:14px;padding:14px 16px;font-size:14.5px;line-height:1.68;color:var(--ink);margin-bottom:14px">' + esc(lesson.passage) + '</div>' +
          '<div class="editor-toolbar">' +
            '<span class="muted" style="font-size:12.5px;font-weight:700">Combine the main points into one clear sentence</span>' +
            '<div class="editor-actions">' +
              '<button type="button" class="editor-btn js-ed-cut">Cut</button>' +
              '<button type="button" class="editor-btn js-ed-copy">Copy</button>' +
              '<button type="button" class="editor-btn js-ed-paste">Paste</button>' +
              '<button type="button" class="editor-btn js-ed-clear">Clear</button>' +
            '</div>' +
          '</div>' +
          '<textarea id="swtInputBox" class="input-area js-swt-input" rows="4" placeholder="Write one balanced sentence summarizing the passage (5–75 words)...">' + esc(ui.swtText) + '</textarea>' +
          '<div class="wc-row">' +
            '<span class="wc-zone-pill ' + mInfo.cls + '" id="swtMeterPill">' + esc(mInfo.text) + '</span>' +
            '<button type="button" class="btn btn-primary js-swt-check">Check sentence</button>' +
          '</div>' +
          renderConfidenceBarHtml(ui, "summarize-written-text", { compactToggle: true }) +
        '</div>' +
        resHtml +
        (result ? buildGuestDivergenceHtml(ctx, "summarize-written-text", 35, "Next passage") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "summarize-written-text");
    wireConfidenceBar(ws, ui, "summarize-written-text");

    var ta = container.querySelector(".js-swt-input");
    var pill = container.querySelector("#swtMeterPill");
    function updateSwt(val) {
      ui.swtText = val;
      var info = swtMeterInfo(val);
      if (pill) {
        pill.className = "wc-zone-pill " + info.cls;
        pill.textContent = info.text;
      }
    }
    ta.addEventListener("input", function () { updateSwt(ta.value); });
    wireEditorToolbar(container, ta, updateSwt);

    container.querySelector(".js-swt-check").addEventListener("click", async function () {
      var val = (ui.swtText || "").trim();
      if (!val) return callToast(ctx, "Write your one-sentence summary first.", "info");
      try {
        var meta = getItemSubmissionMeta(ui, "summarize-written-text");
        var res = await apiCall(ctx, "/api/learn/swt-check", {
          learnerId: getLearnerId(ctx),
          lessonId: lesson.id,
          text: val,
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        });
        ui.swtResult = Object.assign({ lessonId: lesson.id }, res);
        markSessionStepDone(ui, "summarize-written-text", idx, res.xpAwarded || 35);
        emitPracticeScored(ctx, res, "summarize-written-text", "summarize_written_text", 35);
        resetItemTracking(ui, "summarize-written-text", lesson.id);
        renderSwtWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not check written summary.", "error");
      }
    });

    Array.prototype.forEach.call(container.querySelectorAll(".js-swt-tab"), function (b) {
      b.addEventListener("click", function () {
        ui.swtIndex = Number(b.getAttribute("data-idx")) || 0;
        ui.swtText = "";
        ui.swtResult = null;
        resetItemTracking(ui, "summarize-written-text", lessons[ui.swtIndex] && lessons[ui.swtIndex].id);
        renderSwtWorkspace(container, ctx, catalog);
      });
    });

    function goNextSwt() {
      ui.swtIndex = (idx + 1) % lessons.length;
      ui.swtText = "";
      ui.swtResult = null;
      resetItemTracking(ui, "summarize-written-text", lessons[ui.swtIndex].id);
      renderSwtWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-swt-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextSwt);
    wireGuestDivergence(ws, container, ctx, goNextSwt);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 12B: Write Essay (6 Prompts, Collapsible Outline, 200–300w Meter)
   * -------------------------------------------------------------------------- */
  function essayMeterInfo(wc) {
    if (wc === 0) return { cls: "wc-zone-warn", text: "0 words · Target: 200–300 words" };
    if (wc < 120) return { cls: "wc-zone-err", text: wc + " words · Too short — develop toward 200–300 words" };
    if (wc < 200) return { cls: "wc-zone-warn", text: wc + " words · Almost there — aim for 200–300 words" };
    if (wc <= 300) return { cls: "wc-zone-ok", text: wc + " words · Sweet spot (200–300 words) ✓" };
    if (wc <= 380) return { cls: "wc-zone-warn", text: wc + " words · Slightly long — trim toward 300 words" };
    return { cls: "wc-zone-err", text: wc + " words · Over 300-word sweet spot" };
  }

  function renderEssayWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var labs = Array.isArray(catalog.essayBuilders) ? catalog.essayBuilders : [];
    if (!labs.length) {
      container.innerHTML = '<div class="card"><p>No Write Essay prompts loaded.</p></div>';
      return;
    }
    var idx = ((ui.essayIndex % labs.length) + labs.length) % labs.length;
    var lab = labs[idx];
    ensureItemTracking(ui, "write-essay", lab.id);
    var result = ui.essayResult && ui.essayResult.labId === lab.id ? ui.essayResult : null;

    var wc = countWords(ui.essayText);
    var mInfo = essayMeterInfo(wc);
    var markerPct = clamp((wc / 400) * 100, 0, 100);

    var tabsHtml = labs.map(function (l, i) {
      return '<button type="button" class="seg-btn' + (i === idx ? " active" : "") + ' js-essay-tab" data-idx="' + i + '">' + (i + 1) + '. ' + esc(l.title) + '</button>';
    }).join("");

    var outline = lab.outline || {};
    var resHtml = "";
    if (result) {
      var concepts = Array.isArray(result.conceptChecks) ? result.conceptChecks : [];
      var natPct = result.templateDetection ? Math.max(0, 100 - Math.round(result.templateDetection.templatePct || 0)) : 100;
      resHtml =
        '<div class="card js-feedback-card">' +
          '<div class="feedback-step-head">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
              '<span class="chip chip-violet">Step 3 &middot; Coaching Feedback</span>' +
              '<span class="chip chip-blue">' + (result.wordCount || wc) + ' words · ' + (result.paragraphCount || 1) + ' paragraphs</span>' +
              '<span class="chip chip-ok">Natural phrasing ' + natPct + '%</span>' +
              (result.bandEstimate ? '<span class="chip chip-violet">Est. band ' + esc(result.bandEstimate) + '</span>' : '') +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm js-essay-next">Next prompt ' + svgIcon("arrowRight") + '</button>' +
          '</div>' +
          (concepts.length
            ? '<div class="fact-checklist">' +
                concepts.map(function (c) {
                  return '<div class="fact-item' + (c.hit ? " hit" : "") + '"><span>' + (c.hit ? "&#10003;" : "&#9675;") + '</span><span>' + esc(c.label) + '</span></div>';
                }).join("") +
              '</div>'
            : '') +
          (result.feedback ? '<div class="coach-callout" style="margin-top:12px">' + esc(result.feedback) + '</div>' : '') +
          (lab.sampleBand79
            ? '<details class="compare-panel"><summary class="compare-summary">Compare with high-scoring example</summary><div class="compare-body" style="white-space:pre-line">' + esc(lab.sampleBand79) + '</div></details>'
            : '') +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "write-essay", {
          stepIndex: idx % 5,
          totalSteps: 5,
          subtitle: "Prompt " + (idx + 1) + " of " + labs.length + " · Target 200–300 words",
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div style="overflow-x:auto;padding-bottom:6px;margin-bottom:12px"><div class="segmented">' + tabsHtml + '</div></div>' +
          '<h2 style="margin:0 0 8px;font-family:var(--font-display);font-size:19px">' + esc(lab.title) + '</h2>' +
          '<p style="font-size:15.5px;line-height:1.62;color:var(--ink);margin:0 0 12px">' + esc(lab.prompt) + '</p>' +
          '<details class="compare-panel" style="margin-bottom:14px">' +
            '<summary class="compare-summary">4-paragraph planning outline (optional)</summary>' +
            '<div class="compare-body">' +
              '<div class="essay-outline-grid">' +
                '<div class="essay-outline-card"><strong>1. Introduction</strong>' + esc(outline.intro || "") + '</div>' +
                '<div class="essay-outline-card"><strong>2. Body Paragraph 1</strong>' + esc(outline.body1 || "") + '</div>' +
                '<div class="essay-outline-card"><strong>3. Body Paragraph 2</strong>' + esc(outline.body2 || "") + '</div>' +
                '<div class="essay-outline-card"><strong>4. Conclusion</strong>' + esc(outline.conclusion || "") + '</div>' +
              '</div>' +
            '</div>' +
          '</details>' +
          '<div class="editor-toolbar">' +
            '<span class="muted" style="font-size:12.5px;font-weight:700">Draft your response in plain, direct academic English</span>' +
            '<div class="editor-actions">' +
              '<button type="button" class="editor-btn js-ed-cut">Cut</button>' +
              '<button type="button" class="editor-btn js-ed-copy">Copy</button>' +
              '<button type="button" class="editor-btn js-ed-paste">Paste</button>' +
              '<button type="button" class="editor-btn js-ed-clear">Clear</button>' +
            '</div>' +
          '</div>' +
          '<textarea id="essayInputBox" class="input-area js-essay-input" rows="9" placeholder="Write a 4-paragraph essay (200–300 words) directly addressing the prompt...">' + esc(ui.essayText) + '</textarea>' +
          '<div class="safe-zone-track" style="--safe-start:50%;--safe-width:25%">' +
            '<div class="safe-zone-band"></div>' +
            '<div class="safe-zone-marker" id="essayMeterMarker" style="left:' + markerPct.toFixed(1) + '%"></div>' +
          '</div>' +
          '<div class="safe-zone-labels"><span>0</span><span>120</span><span style="color:var(--emerald-ink);font-weight:800">200–300 words (sweet spot)</span><span>400+</span></div>' +
          '<div class="wc-row">' +
            '<span class="wc-zone-pill ' + mInfo.cls + '" id="essayMeterPill">' + esc(mInfo.text) + '</span>' +
            '<button type="button" class="btn btn-primary js-essay-check">Check essay</button>' +
          '</div>' +
          renderConfidenceBarHtml(ui, "write-essay", { compactToggle: true }) +
        '</div>' +
        resHtml +
        (result ? buildGuestDivergenceHtml(ctx, "write-essay", 50, "Next prompt") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "write-essay");
    wireConfidenceBar(ws, ui, "write-essay");

    var ta = container.querySelector(".js-essay-input");
    var marker = container.querySelector("#essayMeterMarker");
    var pill = container.querySelector("#essayMeterPill");
    function updateEssay(val) {
      ui.essayText = val;
      var c = countWords(val);
      var info = essayMeterInfo(c);
      if (marker) marker.style.left = clamp((c / 400) * 100, 0, 100).toFixed(1) + "%";
      if (pill) {
        pill.className = "wc-zone-pill " + info.cls;
        pill.textContent = info.text;
      }
    }
    ta.addEventListener("input", function () { updateEssay(ta.value); });
    wireEditorToolbar(container, ta, updateEssay);

    container.querySelector(".js-essay-check").addEventListener("click", async function () {
      var val = (ui.essayText || "").trim();
      if (!val) return callToast(ctx, "Write your essay draft first.", "info");
      try {
        var meta = getItemSubmissionMeta(ui, "write-essay");
        var res = await apiCall(ctx, "/api/learn/essay-check", {
          learnerId: getLearnerId(ctx),
          labId: lab.id,
          text: val,
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        });
        ui.essayResult = Object.assign({ labId: lab.id }, res);
        markSessionStepDone(ui, "write-essay", idx, res.xpAwarded || 50);
        emitPracticeScored(ctx, res, "write-essay", "write_essay", 50);
        resetItemTracking(ui, "write-essay", lab.id);
        renderEssayWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not evaluate essay.", "error");
      }
    });

    Array.prototype.forEach.call(container.querySelectorAll(".js-essay-tab"), function (b) {
      b.addEventListener("click", function () {
        ui.essayIndex = Number(b.getAttribute("data-idx")) || 0;
        ui.essayText = "";
        ui.essayResult = null;
        resetItemTracking(ui, "write-essay", labs[ui.essayIndex] && labs[ui.essayIndex].id);
        renderEssayWorkspace(container, ctx, catalog);
      });
    });

    function goNextEssay() {
      ui.essayIndex = (idx + 1) % labs.length;
      ui.essayText = "";
      ui.essayResult = null;
      resetItemTracking(ui, "write-essay", labs[ui.essayIndex].id);
      renderEssayWorkspace(container, ctx, catalog);
    }
    var nextBtn = container.querySelector(".js-essay-next");
    if (nextBtn) nextBtn.addEventListener("click", goNextEssay);
    wireGuestDivergence(ws, container, ctx, goNextEssay);
  }

  /* --------------------------------------------------------------------------
   * WORKSPACE 13: Originality & Phrasing Check (All 7 Open-Response Tasks)
   * -------------------------------------------------------------------------- */
  function highlightFlaggedSpans(text, spans, selectedIdx, appliedMap) {
    if (!Array.isArray(spans) || !spans.length) return esc(text);
    var src = String(text || "");
    var ranges = [];
    spans.forEach(function (sp, idx) {
      var phrase = typeof sp === "string" ? sp : (sp.phrase || sp.text || sp.span || "");
      if (!phrase) return;
      var pos = src.toLowerCase().indexOf(phrase.toLowerCase());
      if (pos !== -1) {
        ranges.push({
          idx: idx,
          start: pos,
          end: pos + phrase.length,
          phrase: src.slice(pos, pos + phrase.length),
          suggestion: (typeof sp === "object" && (sp.suggestion || sp.rewrite || sp.naturalAlternative)) || "",
          reason: (typeof sp === "object" && (sp.reason || sp.tip)) || "Sounds like a memorized template opener.",
        });
      }
    });
    if (!ranges.length) return esc(src);
    ranges.sort(function (a, b) { return a.start - b.start; });

    var html = "";
    var cursor = 0;
    ranges.forEach(function (r) {
      if (r.start < cursor) return;
      html += esc(src.slice(cursor, r.start));
      var cls = "flagged-span" + (r.idx === selectedIdx ? " active" : "") + (appliedMap[r.idx] ? " applied" : "");
      html += '<span class="' + cls + '" role="button" tabindex="0" data-span-idx="' + r.idx + '">' + esc(r.phrase) + '</span>';
      cursor = r.end;
    });
    html += esc(src.slice(cursor));
    return html;
  }

  function renderOriginalityCheckWorkspace(container, ctx, catalog) {
    var ui = ensureLearnUiState(ctx);
    var tasks = Array.isArray(catalog.templateAuditTasks) && catalog.templateAuditTasks.length
      ? catalog.templateAuditTasks
      : [
          { id: "describe_image", shortLabel: "Describe Image", label: "Describe Image" },
          { id: "retell_lecture", shortLabel: "Retell Lecture", label: "Retell Lecture" },
          { id: "summarize_group_discussion", shortLabel: "Group Discussion", label: "Summarize Group Discussion" },
          { id: "respond_to_situation", shortLabel: "Situation Response", label: "Respond to a Situation" },
          { id: "summarize_spoken_text", shortLabel: "Spoken Summary", label: "Summarize Spoken Text" },
          { id: "summarize_written_text", shortLabel: "Written Summary", label: "Summarize Written Text" },
          { id: "write_essay", shortLabel: "Write Essay", label: "Write Essay" },
        ];

    var currentMeta = tasks.filter(function (t) { return t.id === ui.origTaskType; })[0] || tasks[0];
    ui.origTaskType = currentMeta.id;
    ensureItemTracking(ui, "originality-check", currentMeta.id);
    var result = ui.origResult;

    var taskPills = tasks.map(function (t) {
      return '<button type="button" class="seg-btn' + (t.id === ui.origTaskType ? " active" : "") + ' js-orig-task" data-task="' + esc(t.id) + '">' + esc(t.shortLabel || t.label) + '</button>';
    }).join("");

    var resHtml = "";
    if (result) {
      var origPct = result.originalPct != null ? Math.round(result.originalPct) : Math.max(0, 100 - Math.round(result.templatePct || 0));
      var tplPct = Math.max(0, 100 - origPct);
      var spans = Array.isArray(result.flaggedSpans) ? result.flaggedSpans : [];
      var selIdx = clamp(ui.origSelectedSpanIdx || 0, 0, Math.max(0, spans.length - 1));
      var activeSpan = spans[selIdx];
      var activeSpanObj = typeof activeSpan === "string"
        ? { phrase: activeSpan, reason: "Sounds overly scripted — phrase this using real details from the prompt.", suggestion: "" }
        : (activeSpan || null);

      var analyzedHtml = highlightFlaggedSpans(ui.origText, spans, selIdx, ui.origAppliedSpans);

      resHtml =
        '<div class="card js-feedback-card">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:10px">' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              '<span class="chip ' + (origPct >= 75 ? "chip-ok" : "chip-warn") + '">Original phrasing ' + origPct + '%</span>' +
              '<span class="chip ' + (tplPct <= 25 ? "chip-neutral" : "chip-err") + '">Scripted phrasing ' + tplPct + '%</span>' +
            '</div>' +
            '<span class="muted" style="font-size:12.5px">' + (spans.length ? "Tap any highlighted phrase below to see a natural fix" : "Clean, natural phrasing detected") + '</span>' +
          '</div>' +
          '<div class="tpl-split-bar"><div class="tpl-split-orig" style="width:' + origPct + '%"></div><div class="tpl-split-tpl" style="width:' + tplPct + '%"></div></div>' +
          '<div style="margin-top:14px;padding:14px 16px;border-radius:14px;border:1.5px solid var(--line);background:var(--surface-tint);line-height:1.75;font-size:14.5px">' +
            analyzedHtml +
          '</div>' +
          (activeSpanObj
            ? '<div class="coach-callout callout-err" style="margin-top:12px">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">' +
                  '<strong>Flagged phrase: "' + esc(activeSpanObj.phrase || activeSpanObj.text || "") + '"</strong>' +
                  (activeSpanObj.suggestion || activeSpanObj.rewrite
                    ? '<button type="button" class="btn btn-primary btn-sm js-orig-apply-span" data-span-idx="' + selIdx + '">Apply natural fix</button>'
                    : '') +
                '</div>' +
                '<div style="margin-top:4px">' + esc(activeSpanObj.reason || activeSpanObj.tip || "Replace generic memorized transitions with concrete details from your prompt.") + '</div>' +
                (activeSpanObj.suggestion || activeSpanObj.rewrite
                  ? '<div style="margin-top:6px;color:var(--emerald-ink)"><b>Try instead:</b> "' + esc(activeSpanObj.suggestion || activeSpanObj.rewrite) + '"</div>'
                  : '') +
              '</div>'
            : '') +
          (result.naturalRewrite
            ? '<div style="margin-top:14px"><strong style="display:block;font-size:13.5px;margin-bottom:6px">Full natural rewrite suggestion</strong>' +
                '<div class="tpl-rewrite-box">' + esc(result.naturalRewrite) + '</div>' +
                '<div style="display:flex;justify-content:flex-end;margin-top:8px"><button type="button" class="btn btn-soft btn-sm js-orig-use-full">Use full rewrite in editor</button></div>' +
              '</div>'
            : '') +
        '</div>';
    }

    container.innerHTML =
      '<div class="session-workspace">' +
        renderSessionTopbar(container, ctx, "originality-check", {
          stepIndex: tasks.indexOf(currentMeta) % 5,
          totalSteps: 5,
          subtitle: "7 open-response tasks · Real-time phrasing & originality check",
          hasResult: Boolean(result),
        }) +
        '<div class="card">' +
          '<div style="overflow-x:auto;padding-bottom:6px;margin-bottom:12px"><div class="segmented">' + taskPills + '</div></div>' +
          (currentMeta.humanRule ? '<div class="coach-callout" style="margin-bottom:12px">' + esc(currentMeta.humanRule) + '</div>' : '') +
          '<input type="text" class="input-area js-orig-topic" style="min-height:42px;margin-bottom:10px" placeholder="Optional topic hint (e.g. renewable energy, campus library hours)..." value="' + esc(ui.origTopic) + '" />' +
          '<textarea class="input-area js-orig-text" rows="6" placeholder="Paste any speaking transcript or written draft for ' + esc(currentMeta.label) + '...">' + esc(ui.origText) + '</textarea>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:12px">' +
            '<span class="muted" style="font-size:13px">Word count: <strong>' + countWords(ui.origText) + '</strong></span>' +
            '<button type="button" class="btn btn-primary js-orig-check">Check phrasing &amp; originality</button>' +
          '</div>' +
          renderConfidenceBarHtml(ui, "originality-check", { compactToggle: true }) +
        '</div>' +
        resHtml +
        (result ? buildGuestDivergenceHtml(ctx, "originality-check", 25, "Try Write Essay") : "") +
      '</div>';

    var ws = container.querySelector(".session-workspace");
    wireSessionTopbar(ws, container, ctx, "originality-check");
    wireConfidenceBar(ws, ui, "originality-check");

    Array.prototype.forEach.call(container.querySelectorAll(".js-orig-task"), function (b) {
      b.addEventListener("click", function () {
        ui.origTaskType = b.getAttribute("data-task");
        ui.origResult = null;
        ui.origSelectedSpanIdx = 0;
        ui.origAppliedSpans = {};
        resetItemTracking(ui, "originality-check", ui.origTaskType);
        renderOriginalityCheckWorkspace(container, ctx, catalog);
      });
    });

    var topicEl = container.querySelector(".js-orig-topic");
    var textEl = container.querySelector(".js-orig-text");
    if (topicEl) topicEl.addEventListener("input", function () { ui.origTopic = topicEl.value; });
    if (textEl) textEl.addEventListener("input", function () { ui.origText = textEl.value; });

    container.querySelector(".js-orig-check").addEventListener("click", async function () {
      var val = (ui.origText || "").trim();
      if (!val) return callToast(ctx, "Paste a transcript or written response first.", "info");
      try {
        var meta = getItemSubmissionMeta(ui, "originality-check");
        var res = await apiCall(ctx, "/api/learn/template-audit", {
          learnerId: getLearnerId(ctx),
          taskType: ui.origTaskType,
          text: val,
          topicHint: (ui.origTopic || "").trim(),
          rewrite: true,
          attemptId: meta.attemptId,
          latencyMs: meta.latencyMs,
          confidence: meta.confidence,
        });
        ui.origResult = res;
        ui.origSelectedSpanIdx = 0;
        ui.origAppliedSpans = {};
        markSessionStepDone(ui, "originality-check", 0, 25);
        emitPracticeScored(ctx, res, "originality-check", ui.origTaskType, 25);
        resetItemTracking(ui, "originality-check", ui.origTaskType);
        renderOriginalityCheckWorkspace(container, ctx, catalog);
      } catch (err) {
        callToast(ctx, (err && err.message) || "Could not run phrasing check.", "error");
      }
    });

    Array.prototype.forEach.call(container.querySelectorAll(".flagged-span"), function (sp) {
      sp.addEventListener("click", function () {
        ui.origSelectedSpanIdx = Number(sp.getAttribute("data-span-idx")) || 0;
        renderOriginalityCheckWorkspace(container, ctx, catalog);
      });
    });

    var applySpanBtn = container.querySelector(".js-orig-apply-span");
    if (applySpanBtn && result && Array.isArray(result.flaggedSpans)) {
      applySpanBtn.addEventListener("click", function () {
        var sIdx = Number(applySpanBtn.getAttribute("data-span-idx")) || 0;
        var sp = result.flaggedSpans[sIdx];
        var oldPhrase = typeof sp === "string" ? sp : (sp && (sp.phrase || sp.text || sp.span)) || "";
        var newPhrase = sp && (sp.suggestion || sp.rewrite || sp.naturalAlternative);
        if (oldPhrase && newPhrase) {
          ui.origText = ui.origText.replace(oldPhrase, newPhrase);
          ui.origAppliedSpans[sIdx] = true;
          renderOriginalityCheckWorkspace(container, ctx, catalog);
        }
      });
    }

    var useFullBtn = container.querySelector(".js-orig-use-full");
    if (useFullBtn && result && result.naturalRewrite) {
      useFullBtn.addEventListener("click", function () {
        ui.origText = result.naturalRewrite;
        renderOriginalityCheckWorkspace(container, ctx, catalog);
      });
    }

    wireGuestDivergence(ws, container, ctx, function () {
      navigateToSession(container, ctx, "write-essay");
    });
  }

  /* --------------------------------------------------------------------------
   * Main Router Entry: renderLearn(container, ctx, subroute)
   * -------------------------------------------------------------------------- */
  async function renderSession(container, ctx, rawSessionId) {
    cleanupWorkspace();
    ensureLearnFallbackStyles();
    ensureManifestLoaded();
    var cleanRaw = String(rawSessionId || "").trim().toLowerCase();
    if (LEARN_MODE_ROUTES[cleanRaw] || cleanRaw.indexOf("topic/") === 0) {
      return renderLearn(container, ctx, rawSessionId);
    }
    var sessionId = normalizeSessionId(rawSessionId) || "read-aloud";
    if (!container) return;

    container.innerHTML =
      '<div class="session-workspace">' +
        '<div class="card" style="display:flex;align-items:center;gap:12px">' +
          '<span class="spinner spinner-lg" aria-hidden="true"></span>' +
          '<div><strong>Loading focused workspace...</strong><div class="muted" style="font-size:13px">Preparing audio clips and scoring engine.</div></div>' +
        '</div>' +
      '</div>';

    var catalog;
    try {
      catalog = await ensureCatalog(ctx);
    } catch (err) {
      container.innerHTML =
        '<div class="session-workspace">' +
          '<div class="card">' +
            '<h2 style="margin:0 0 8px">Could not load practice catalog</h2>' +
            '<p class="muted">' + esc((err && err.message) || "Please check your connection and retry.") + '</p>' +
            '<div style="display:flex;gap:8px;margin-top:12px">' +
              '<button type="button" class="btn btn-primary js-retry-cat">Retry</button>' +
              '<button type="button" class="btn btn-secondary js-back-cat">Back to Learn</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      container.querySelector(".js-retry-cat").addEventListener("click", function () { renderSession(container, ctx, sessionId); });
      container.querySelector(".js-back-cat").addEventListener("click", function () { navigateToLearnHub(container, ctx); });
      return;
    }

    switch (sessionId) {
      case "read-aloud":
        renderReadAloudWorkspace(container, ctx, catalog);
        break;
      case "repeat-sentence":
        renderRepeatSentenceWorkspace(container, ctx, catalog);
        break;
      case "answer-short-question":
        renderAsqWorkspace(container, ctx, catalog);
        break;
      case "describe-image":
        renderDescribeImageWorkspace(container, ctx, catalog);
        break;
      case "retell-lecture":
        renderRetellLectureWorkspace(container, ctx, catalog);
        break;
      case "summarize-group-discussion":
        renderSgdWorkspace(container, ctx, catalog);
        break;
      case "respond-to-situation":
        renderRtsWorkspace(container, ctx, catalog);
        break;
      case "write-from-dictation":
        renderWfdWorkspace(container, ctx, catalog);
        break;
      case "summarize-spoken-text":
        renderSstWorkspace(container, ctx, catalog);
        break;
      case "fill-in-blanks":
        renderReadingFibWorkspace(container, ctx, catalog);
        break;
      case "reorder-paragraphs":
        renderReorderWorkspace(container, ctx, catalog);
        break;
      case "summarize-written-text":
        renderSwtWorkspace(container, ctx, catalog);
        break;
      case "write-essay":
        renderEssayWorkspace(container, ctx, catalog);
        break;
      case "originality-check":
        renderOriginalityCheckWorkspace(container, ctx, catalog);
        break;
      default:
        renderReadAloudWorkspace(container, ctx, catalog);
    }
  }

  function parseLearnRouteInput(ctx, subroute) {
    var state = (ctx && ctx.state) || {};
    var ui = ensureLearnUiState(ctx);
    var hashStr = "";
    var searchStr = "";
    try {
      hashStr = (global.location && global.location.hash) || "";
      searchStr = (global.location && global.location.search) || "";
    } catch (_) {}

    var hasExplicitSubroute = typeof subroute === "string";
    var rawSub = hasExplicitSubroute ? subroute.trim() : "";
    var queryPart = "";
    if (rawSub.indexOf("?") !== -1) {
      queryPart = rawSub.split("?").slice(1).join("?");
      rawSub = rawSub.split("?")[0];
    }
    rawSub = rawSub.replace(/^#\/?/, "").replace(/^learn\/?/i, "").replace(/^\/+|\/+$/g, "");

    var hashQuery = "";
    var hashPath = "";
    if (hashStr && /^#\/?learn\b/i.test(hashStr)) {
      var hp = hashStr.replace(/^#\/?/, "");
      if (hp.indexOf("?") !== -1) {
        hashQuery = hp.split("?").slice(1).join("?");
        hp = hp.split("?")[0];
      }
      hashPath = hp.replace(/^learn\/?/i, "").replace(/^\/+|\/+$/g, "");
    }

    var sprintRe = /(?:^|&)sprint=(?:10m|10|true|smart)(?:&|$)/i;

    if (hasExplicitSubroute && rawSub === "" && !queryPart && !state.activeLearnSession && !state.activeLearnSubroute) {
      var searchHit0 = !ui._consumedSearchSprint && sprintRe.test(searchStr.replace(/^\?/, ""));
      if (searchHit0) ui._consumedSearchSprint = true;
      return {
        path: "",
        hashPath: "",
        hasSprintQuery: searchHit0,
      };
    }

    var stateSub = state.activeLearnSubroute ? String(state.activeLearnSubroute) : "";
    var stateSession = state.activeLearnSession && state.activeLearnSession !== "topic" ? String(state.activeLearnSession) : "";
    var path = rawSub || stateSub || stateSession;
    if (!path && !hasExplicitSubroute) {
      path = hashPath || String(state.activeLearnSession || "");
    } else if (path === "topic" && hashPath.indexOf("topic/") === 0) {
      path = hashPath;
    }

    var cleanPath = String(path || "").trim().toLowerCase();
    var hasSprintQuery = false;
    if (queryPart && sprintRe.test(queryPart)) {
      hasSprintQuery = true;
    } else if (cleanPath === "" && !hasExplicitSubroute && hashPath === "" && hashQuery && sprintRe.test(hashQuery)) {
      hasSprintQuery = true;
    } else if (cleanPath === "" && !ui._consumedSearchSprint && sprintRe.test(searchStr.replace(/^\?/, ""))) {
      ui._consumedSearchSprint = true;
      hasSprintQuery = true;
    }

    return {
      path: cleanPath,
      hashPath: String(hashPath || "").trim().toLowerCase(),
      hasSprintQuery: hasSprintQuery,
    };
  }

  function resolveGuidedTopicSkill(rawSkill) {
    var clean = String(rawSkill || "").trim().toLowerCase();
    if (!clean) return null;
    if (ROOT_SKILL_IDS.indexOf(clean) !== -1) return clean;
    var node = nodeForLearnSession(clean);
    if (ROOT_SKILL_IDS.indexOf(node) !== -1) return node;
    return null;
  }

  function renderLearn(container, ctx, subroute) {
    if (!container) return;
    var state = (ctx && ctx.state) || {};
    var ui = ensureLearnUiState(ctx);
    var parsed = parseLearnRouteInput(ctx, subroute);
    var routePath = parsed.path;

    if (parsed.hasSprintQuery || routePath === "sprint" || routePath === "sprint-10m" || routePath === "sprint_10m") {
      return startAdaptiveSprint(container, ctx, 10);
    }

    if (routePath === "feed") {
      return startAdaptiveFeed(container, ctx);
    }

    if (routePath === "course") {
      ui.learnHubMode = "guided";
      ui.guidedRepairFilm = null;
      ui.adaptiveFeed = null;
      state.activeLearnSession = null;
      state.activeLearnSubroute = "course";
      return renderLearnHub(container, ctx);
    }

    if (routePath === "practice") {
      ui.learnHubMode = "practice";
      ui.guidedRepairFilm = null;
      ui.adaptiveFeed = null;
      state.activeLearnSession = null;
      state.activeLearnSubroute = "practice";
      return renderLearnHub(container, ctx);
    }

    if (routePath.indexOf("topic/") === 0 || (routePath === "topic" && parsed.hashPath.indexOf("topic/") === 0)) {
      var topicSpec = routePath.indexOf("topic/") === 0 ? routePath.slice(6) : parsed.hashPath.slice(6);
      var resolvedTopic = resolveGuidedTopicSkill(topicSpec) || "read-aloud";
      ui.learnHubMode = "guided";
      ui.guidedActiveSkillId = resolvedTopic;
      ui.guidedRepairFilm = null;
      ui.guidedLastTurn = null;
      ui.adaptiveFeed = null;
      state.activeLearnSession = null;
      state.activeLearnSubroute = "topic/" + resolvedTopic;
      return renderLearnHub(container, ctx);
    }

    if (routePath === "topic") {
      ui.learnHubMode = "guided";
      ui.guidedRepairFilm = null;
      ui.adaptiveFeed = null;
      state.activeLearnSession = null;
      state.activeLearnSubroute = "topic";
      return renderLearnHub(container, ctx);
    }

    if (!routePath) {
      ui.adaptiveFeed = null;
      state.activeLearnSession = null;
      state.activeLearnSubroute = null;
      return renderLearnHub(container, ctx);
    }

    return renderSession(container, ctx, routePath);
  }

  function isHigherOverlayVisible() {
    if (typeof document === "undefined") return false;
    var ids = ["confirmBackdrop", "bugSnipOverlay", "bugReportModal", "adminBugDetailModal", "authModal"];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el && !el.classList.contains("hidden") && !el.hidden) return true;
    }
    var cb = document.querySelector(".confirm-backdrop");
    if (cb && !cb.classList.contains("hidden") && !cb.hidden) return true;
    return false;
  }

  // Close portals on Escape key cleanly
  if (typeof document !== "undefined") {
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") {
        if (ev.defaultPrevented || isHigherOverlayVisible()) return;
        var portal = document.getElementById("syfourLearnPortal");
        if (portal && portal.innerHTML) {
          ev.preventDefault();
          closePortal();
        }
      }
    });
  }

  global.SyfourViewsLearn = {
    renderLearn: renderLearn,
    renderLearnHub: renderLearnHub,
    renderSession: renderSession,
    normalizeSessionId: normalizeSessionId,
    nodeForLearnSession: nodeForLearnSession,
    stopActiveAudioAndRecording: stopActiveAudioAndRecording,
    cleanupWorkspace: cleanupWorkspace,
    startAdaptiveFeed: startAdaptiveFeed,
    startAdaptiveSprint: startAdaptiveSprint,
    SESSION_META: SESSION_META,
    STUDIO_TEACH_BRIEFS: STUDIO_TEACH_BRIEFS,
    normalizeDiffStatus: normalizeDiffStatus,
    getEffectiveStudioPhase: getEffectiveStudioPhase,
    SUPPORTED_SESSION_IDS: ALL_SESSION_ORDER.slice(),
  };
})(typeof window !== "undefined" ? window : globalThis);
