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
  var _userPlayAudio = null;
  var _activeCycleToken = 0;

  function registerCleanup(fn) {
    if (typeof fn === "function") _cleanupFns.push(fn);
  }

  function runCleanups() {
    while (_cleanupFns.length) {
      var fn = _cleanupFns.pop();
      try { fn(); } catch (_) {}
    }
    stopUserTakePlayback();
  }

  function stopActiveAudioAndRecording() {
    runCleanups();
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
      ".session-workspace.is-teach-phase > :not(.session-topbar):not(.learn-phase-bar):not(.learn-teach-stage){display:none !important;}",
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
    return SESSION_ALIASES[clean] || null;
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
    var canonical = normalizeSessionId(sessionId) || "read-aloud";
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

  function emitPracticeScored(ctx, rawRes, sessionId, fallbackQuestionType, fallbackXp) {
    if (rawRes && rawRes.rootIntelligence && ctx && ctx.state) {
      if (!ctx.state.dashboard) ctx.state.dashboard = {};
      ctx.state.dashboard.rootIntelligence = rawRes.rootIntelligence;
    }
    if (!ctx || typeof ctx.onPracticeScored !== "function") return;
    var payload = Object.assign({}, rawRes || {});
    if (!payload.questionType && fallbackQuestionType) payload.questionType = fallbackQuestionType;
    if (!payload.sessionId && sessionId) payload.sessionId = sessionId;
    if (payload.xpAwarded == null) {
      if (typeof payload.xpEarned === "number") payload.xpAwarded = payload.xpEarned;
      else if (typeof fallbackXp === "number") payload.xpAwarded = fallbackXp;
    }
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
    if (ctx && typeof ctx.openLearnHub === "function") {
      ctx.openLearnHub();
      return;
    }
    if (ctx && typeof ctx.setActiveLearnSession === "function") {
      ctx.setActiveLearnSession(null);
      return;
    }
    state.activeLearnSession = null;
    try {
      if (global.location && global.location.hash !== "#/learn") {
        global.location.hash = "#/learn";
      }
    } catch (_) {}
    renderLearn(container, ctx);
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

  function stopUserTakePlayback() {
    if (_userPlayAudio) {
      try {
        _userPlayAudio.pause();
        _userPlayAudio.currentTime = 0;
      } catch (_) {}
      _userPlayAudio = null;
    }
  }

  function toggleUserTakePlayback(rec, btnEl, defaultLabel) {
    if (!rec || !rec.audioUrl) return;
    if (_userPlayAudio && _userPlayAudio._recId === rec.recordingId && !_userPlayAudio.paused) {
      stopUserTakePlayback();
      if (btnEl) btnEl.innerHTML = svgIcon("play") + " <span>" + esc(defaultLabel || "Your take") + "</span>";
      return;
    }
    stopUserTakePlayback();
    var audio = new Audio(rec.audioUrl);
    audio._recId = rec.recordingId;
    _userPlayAudio = audio;
    if (btnEl) btnEl.innerHTML = svgIcon("pause") + " <span>Pause take</span>";
    audio.onended = function () {
      if (btnEl) btnEl.innerHTML = svgIcon("play") + " <span>" + esc(defaultLabel || "Your take") + "</span>";
      _userPlayAudio = null;
    };
    audio.onerror = function () {
      if (btnEl) btnEl.innerHTML = svgIcon("play") + " <span>" + esc(defaultLabel || "Your take") + "</span>";
      _userPlayAudio = null;
    };
    audio.play().catch(function () {
      if (btnEl) btnEl.innerHTML = svgIcon("play") + " <span>" + esc(defaultLabel || "Your take") + "</span>";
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

    var backBtn = root.querySelector(".js-session-back");
    if (backBtn) {
      backBtn.addEventListener("click", function () {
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
   * VIEW: Mobbin-Style Learn Hub (#/learn)
   * -------------------------------------------------------------------------- */
  function renderLearnHub(container, ctx) {
    runCleanups();
    ensureLearnFallbackStyles();
    ensureManifestLoaded();

    var state = (ctx && ctx.state) || {};
    var readiness = (state.dashboard && state.dashboard.continuousReadiness) || {};
    var rootSkills = (ctx && ctx.state && ctx.state.dashboard && ctx.state.dashboard.rootIntelligence && ctx.state.dashboard.rootIntelligence.skills) || [];
    function findRootSkill(sessionId) {
      var nodeId = nodeForLearnSession(sessionId);
      for (var i = 0; i < rootSkills.length; i++) {
        if (rootSkills[i] && rootSkills[i].node === nodeId) return rootSkills[i];
      }
      return null;
    }

    var recs = readiness.learnRecommendations || {};
    var recFocus = recs.recordingFocus || {
      cluster: "ending:-s",
      title: "Crisp final consonants (-s / -ts / -dz)",
      subtitle: "Keep word-final endings clear across plurals and verbs so automated speech recognition catches every syllable.",
      accuracyPct: null,
      misses: 0,
      exampleWords: ["districts", "standards", "projects"],
      sessionId: "read-aloud",
      recommendedLessonId: "",
      ctaLabel: "Start Session",
    };

    var clusterStats = readiness.clusterStats || {};
    function estimateMasteryPct(meta) {
      if (meta.sessionId === "read-aloud" && typeof recFocus.accuracyPct === "number") {
        return clamp(Math.round(recFocus.accuracyPct), 15, 100);
      }
      var skills = readiness.skills || readiness.subscores || {};
      var qReadiness = readiness.byQuestionType && readiness.byQuestionType[meta.questionType];
      if (typeof qReadiness === "number") return clamp(Math.round(qReadiness), 18, 100);
      if (skills && typeof skills.speaking === "number" && meta.targetSkills.indexOf("Speaking") !== -1) {
        return clamp(Math.round(skills.speaking), 20, 95);
      }
      if (clusterStats && clusterStats[meta.questionType] && typeof clusterStats[meta.questionType].accuracy === "number") {
        return clamp(Math.round(clusterStats[meta.questionType].accuracy), 15, 100);
      }
      return 64;
    }

    // Resolve Next Moves (3-4 cards)
    var nextMovesList = Array.isArray(recs.nextMoves) && recs.nextMoves.length
      ? recs.nextMoves.slice(0, 4)
      : ["read-aloud", "repeat-sentence", "write-from-dictation", "fill-in-blanks"].map(function (id) {
          var m = getSessionMeta(id);
          return {
            sessionId: m.sessionId,
            title: m.title,
            shortDescription: m.shortDescription,
            questionType: m.questionType,
            estimatedMinutes: m.estimatedMinutes,
            badge: m.badge,
            targetSkills: m.targetSkills,
            reason: "High-leverage skill transfer across your target score.",
          };
        });

    var seenInNextMoves = {};
    nextMovesList = nextMovesList.map(function (item) {
      var sid = normalizeSessionId(item.sessionId) || item.sessionId;
      seenInNextMoves[sid] = true;
      var meta = getSessionMeta(sid);
      return Object.assign({}, meta, item, { sessionId: sid });
    });

    // Resolve Explore More & Trending (all remaining sessions + Originality tool)
    var exploreRaw = Array.isArray(recs.exploreMore) && recs.exploreMore.length
      ? recs.exploreMore.slice()
      : [];
    var seenInExplore = {};
    var exploreList = [];
    exploreRaw.forEach(function (item) {
      var sid = normalizeSessionId(item.sessionId) || item.sessionId;
      if (!seenInNextMoves[sid] && !seenInExplore[sid]) {
        seenInExplore[sid] = true;
        var meta = getSessionMeta(sid);
        exploreList.push(Object.assign({}, meta, item, { sessionId: sid }));
      }
    });
    ALL_SESSION_ORDER.forEach(function (sid) {
      if (!seenInNextMoves[sid] && !seenInExplore[sid]) {
        seenInExplore[sid] = true;
        exploreList.push(getSessionMeta(sid));
      }
    });

    var accPill = typeof recFocus.accuracyPct === "number"
      ? (' · ' + Math.round(recFocus.accuracyPct) + '% clarity' + (recFocus.misses ? (' · ' + recFocus.misses + ' slips') : ""))
      : "";
    var exampleTag = Array.isArray(recFocus.exampleWords) && recFocus.exampleWords.length
      ? ('Focus words: ' + recFocus.exampleWords.slice(0, 3).join(", "))
      : "";
    var heroMetaTip = "~" + (getSessionMeta("read-aloud").estimatedMinutes) + " min · +45 XP";

    var heroHtml =
      '<section class="learn-hero-banner" aria-label="Recommended practice">' +
        '<div class="learn-hero-copy">' +
          '<div class="learn-hero-kicker">' + svgIcon("spark") + ' <span>Recommended from your recent recordings' + esc(accPill) + '</span></div>' +
          '<h2 class="learn-hero-title">' + esc(recFocus.title) + '</h2>' +
          '<p class="learn-hero-sub">' + esc(recFocus.subtitle) + (exampleTag ? ' <span style="opacity:0.88">(' + esc(exampleTag) + ')</span>' : '') + '</p>' +
        '</div>' +
        '<div class="learn-hero-cta-wrap">' +
          '<div class="hover-tip-wrap">' +
            '<span class="hover-tip" role="tooltip">&#9201; ' + esc(heroMetaTip) + '</span>' +
            '<button type="button" class="btn btn-hero-white js-launch-session" data-session="read-aloud" data-rec-lesson="' + esc(recFocus.recommendedLessonId || "") + '">' +
              'Start Session ' + svgIcon("arrowRight") +
            '</button>' +
          '</div>' +
        '</div>' +
      '</section>';

    var nextCardsHtml = nextMovesList.map(function (item) {
      var mastery = estimateMasteryPct(item);
      var rootSkill = findRootSkill(item.sessionId);
      var standPillHtml = renderStandingPillHtml(rootSkill);
      var firstMoveHtml = shouldShowFirstMoveHint(rootSkill)
        ? '<button type="button" class="pte-firstmove-hint js-open-core-trick-card" data-session="' + esc(item.sessionId) + '"><span>&#10022;</span> <span>Start with 2-min Core Trick</span></button>'
        : "";
      var skillPills = (item.targetSkills || []).map(function (sk) {
        return '<span class="chip chip-blue">' + esc(sk) + '</span>';
      }).join("");
      var badgeCls = item.badge === "Top Score Driver" ? "chip-flame" : item.badge === "Quick Win" ? "chip-emerald" : "chip-violet";
      return (
        '<article class="session-card">' +
          '<div>' +
            '<div class="session-card-top">' +
              '<div style="display:flex;flex-wrap:wrap;gap:6px">' + skillPills + standPillHtml + '</div>' +
              (item.badge ? '<span class="chip ' + badgeCls + '">' + esc(item.badge) + '</span>' : '') +
            '</div>' +
            '<h3 class="session-card-title">' + esc(item.title) + '</h3>' +
            '<p class="session-card-desc">' + esc(item.reason || item.shortDescription) + '</p>' +
            firstMoveHtml +
            '<div class="mastery-bar-track" title="Current mastery ' + mastery + '%"><div class="mastery-bar-fill" style="width:' + mastery + '%"></div></div>' +
          '</div>' +
          '<div class="session-card-foot">' +
            '<div class="session-card-meta">' +
              '<span>~' + (item.estimatedMinutes || 6) + ' min</span>' +
              '<span>&middot;</span>' +
              '<span class="chip chip-gold" style="padding:2px 8px">+' + (item.xp || 35) + ' XP</span>' +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-sm js-launch-session" data-session="' + esc(item.sessionId) + '">' +
              'Start ' + svgIcon("arrowRight") +
            '</button>' +
          '</div>' +
        '</article>'
      );
    }).join("");

    var exploreCardsHtml = exploreList.map(function (item) {
      var tag = item.badge || (item.sessionId === "originality-check" ? "Tool" : "Focused Drill");
      var tagCls = tag === "Tool" ? "chip-teal" : tag === "Trending" ? "chip-violet" : tag === "High Impact" ? "chip-blue" : "chip-gold";
      var rootSkill = findRootSkill(item.sessionId);
      var standPillHtml = renderStandingPillHtml(rootSkill);
      var firstMoveTagHtml = shouldShowFirstMoveHint(rootSkill)
        ? '<span class="pte-firstmove-hint"><span>&#10022;</span> <span>Start with 2-min Core Trick</span></span>'
        : "";
      var skills = (item.targetSkills || []).map(function (s) {
        return '<span class="chip chip-neutral" style="padding:2px 8px;font-size:11px">' + esc(s) + '</span>';
      }).join("");
      return (
        '<button type="button" class="explore-card js-launch-session" data-session="' + esc(item.sessionId) + '">' +
          '<div>' +
            '<div class="session-card-top">' +
              '<div style="display:flex;flex-wrap:wrap;gap:5px;align-items:center">' +
                '<span class="chip ' + tagCls + '">' + esc(tag) + '</span>' +
                standPillHtml +
              '</div>' +
              '<span class="chip chip-gold" style="padding:2px 8px;font-size:11px">+' + (item.xp || 35) + ' XP</span>' +
            '</div>' +
            '<h3 class="session-card-title" style="font-size:15.5px">' + esc(item.title) + '</h3>' +
            '<p class="session-card-desc" style="font-size:12.5px">' + esc(item.shortDescription) + '</p>' +
            firstMoveTagHtml +
          '</div>' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding-top:10px;border-top:1.5px solid var(--line)">' +
            '<div style="display:flex;gap:4px;flex-wrap:wrap">' + skills + '</div>' +
            '<span class="muted" style="font-size:12px;font-weight:700;white-space:nowrap">~' + (item.estimatedMinutes || 6) + 'm &rarr;</span>' +
          '</div>' +
        '</button>'
      );
    }).join("");

    container.innerHTML =
      '<div class="page-head">' +
        '<div>' +
          '<h1 class="page-title">Learn</h1>' +
          '<p class="page-subtitle">Pick one focused 5-minute skill session. Every attempt updates your live readiness score.</p>' +
        '</div>' +
      '</div>' +
      heroHtml +
      '<div class="learn-section-head">' +
        '<div>' +
          '<h2 class="learn-section-title">Your Next Moves</h2>' +
          '<p class="learn-section-sub">Highest score gain right now across your weakest clusters and target skills.</p>' +
        '</div>' +
      '</div>' +
      '<div class="next-moves-grid" style="' + (nextMovesList.length === 4 ? "grid-template-columns:repeat(auto-fit,minmax(230px,1fr));" : "") + '">' +
        nextCardsHtml +
      '</div>' +
      '<div class="learn-section-head">' +
        '<div>' +
          '<h2 class="learn-section-title">Explore More &amp; Trending</h2>' +
          '<p class="learn-section-sub">Focused standalone workspaces for every speaking, listening, reading, and writing task.</p>' +
        '</div>' +
        '<div class="explore-rail-arrows">' +
          '<button type="button" class="btn btn-secondary btn-icon js-rail-left" aria-label="Scroll explore sessions left">' + svgIcon("chevronLeft") + '</button>' +
          '<button type="button" class="btn btn-secondary btn-icon js-rail-right" aria-label="Scroll explore sessions right">' + svgIcon("chevronRight") + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="explore-rail-wrap">' +
        '<div class="explore-rail" id="exploreSessionsRail">' + exploreCardsHtml + '</div>' +
      '</div>';

    Array.prototype.forEach.call(container.querySelectorAll(".js-open-core-trick-card"), function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        var sid = btn.getAttribute("data-session");
        openCoreTrickModal(ctx, sid, { container: container });
      });
    });

    Array.prototype.forEach.call(container.querySelectorAll(".js-launch-session"), function (btn) {
      btn.addEventListener("click", function () {
        var sid = btn.getAttribute("data-session");
        var recLesson = btn.getAttribute("data-rec-lesson");
        navigateToSession(container, ctx, sid, recLesson ? { recommendedLessonId: recLesson } : undefined);
      });
    });

    var rail = container.querySelector("#exploreSessionsRail");
    var leftBtn = container.querySelector(".js-rail-left");
    var rightBtn = container.querySelector(".js-rail-right");
    if (rail && leftBtn && rightBtn) {
      leftBtn.addEventListener("click", function () {
        rail.scrollBy({ left: -320, behavior: "smooth" });
      });
      rightBtn.addEventListener("click", function () {
        rail.scrollBy({ left: 320, behavior: "smooth" });
      });
    }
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
   * Main Router Entry: renderLearn(container, ctx)
   * -------------------------------------------------------------------------- */
  async function renderSession(container, ctx, rawSessionId) {
    runCleanups();
    ensureLearnFallbackStyles();
    ensureManifestLoaded();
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

  function renderLearn(container, ctx) {
    if (!container) return;
    var state = (ctx && ctx.state) || {};
    var active = state.activeLearnSession;
    if (!active) {
      renderLearnHub(container, ctx);
      return;
    }
    return renderSession(container, ctx, active);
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
    SESSION_META: SESSION_META,
    STUDIO_TEACH_BRIEFS: STUDIO_TEACH_BRIEFS,
    normalizeDiffStatus: normalizeDiffStatus,
    getEffectiveStudioPhase: getEffectiveStudioPhase,
    SUPPORTED_SESSION_IDS: ALL_SESSION_ORDER.slice(),
  };
})(typeof window !== "undefined" ? window : globalThis);
