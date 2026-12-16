export const WAI_QUESTIONS = [
  {
    id: 'media_type',
    title: 'What are you in the mood for?',
    subtitle: 'Choose your preferred format.',
    options: [
      { id: 'movie', label: 'Movie', desc: 'A complete story in one sitting', icon: '' },
      { id: 'tv', label: 'TV Show', desc: 'Episodic storytelling with longer arcs', icon: '' },
      { id: 'any', label: "Doesn't matter", desc: 'Surprise me with either', icon: '' }
    ]
  },
  {
    id: 'animation',
    title: 'Animated or live-action?',
    subtitle: 'Pick your preferred visual style.',
    options: [
      { id: 'live_action', label: 'Live-action', desc: 'Real actors and practical effects', icon: '' },
      { id: 'animated', label: 'Animated', desc: 'Hand-drawn, CGI, or stop-motion art', icon: '' },
      { id: 'any', label: "Doesn't matter", desc: 'Great stories come in all forms', icon: '' }
    ]
  },
  {
    id: 'feel',
    title: 'What do you want to feel?',
    subtitle: 'Pick the emotional wave you want to ride tonight.',
    options: [
      { id: 'laugh', label: 'Laugh', desc: 'Lighthearted, witty or silly fun', icon: '' },
      { id: 'feel_something', label: 'Feel something', desc: 'Deep emotions and moving stories', icon: '' },
      { id: 'fall_in_love', label: 'Fall in love', desc: 'Butterflies, romance, and heartstrings', icon: '' },
      { id: 'stressed', label: 'Be stressed', desc: 'Edge of your seat, nail-biting suspense', icon: '' },
      { id: 'think', label: 'Think', desc: 'Mind-bending mysteries and deep themes', icon: '' },
      { id: 'badass', label: 'Feel badass', desc: 'High adrenaline, slick action, and power', icon: '' },
      { id: 'scared', label: 'Get scared', desc: 'Creepy chills, jump scares, and dark thrills', icon: '' },
      { id: 'warm', label: 'Feel warm', desc: 'Cozy, uplifting comfort cinema', icon: '' }
    ]
  },
  {
    id: 'energy',
    title: "What's the energy?",
    subtitle: 'How fast should the narrative rhythm move?',
    options: [
      { id: 'fast', label: 'Fast-paced', desc: 'No filler, keeps moving from start to finish', icon: '' },
      { id: 'slow', label: 'Slow & atmospheric', desc: 'Rich world, moody scenes, and patient buildup', icon: '' },
      { id: 'balanced', label: 'A bit of everything', desc: 'Well-rounded dynamic pacing', icon: '' },
      { id: 'chill', label: 'Chill', desc: 'Easygoing vibe with no rush', icon: '' }
    ]
  },
  {
    id: 'seriousness',
    title: 'How serious should it be?',
    subtitle: 'From pure playfulness to emotional devastation.',
    options: [
      { id: 'light', label: "Don't take itself seriously", desc: 'Fun, tongue-in-cheek, zero pretension', icon: '' },
      { id: 'balanced', label: 'Balanced', desc: 'Has real weight, but leaves room to breathe', icon: '' },
      { id: 'pretty_serious', label: 'Pretty serious', desc: 'Grounded, authentic, and dramatic stakes', icon: '' },
      { id: 'destroy_me', label: 'Absolutely destroy me', desc: 'Prepare tissues or an existential crisis', icon: '' }
    ]
  },
  {
    id: 'runtime',
    title: 'How long do you want it to be?',
    subtitle: 'Match the length of your viewing session.',
    options: [
      { id: 'under_90', label: 'Under 90 minutes', desc: 'Short, sweet, and tight runtime', icon: '' },
      { id: '90_120', label: '90–120 minutes', desc: 'The classic feature film sweet spot', icon: '' },
      { id: 'over_120', label: 'Over 2 hours', desc: 'Epic journey or immersive deep dive', icon: '' },
      { id: 'any', label: "Doesn't matter", desc: 'Whatever fits the story best', icon: '' }
    ]
  },
  {
    id: 'era',
    title: 'What era?',
    subtitle: 'Choose a time period that resonates.',
    options: [
      { id: 'recent', label: 'Recent', desc: '2020 to today (modern looks & sound)', icon: '' },
      { id: '2010s', label: '2010s', desc: 'The golden decade of modern blockbusters & indies', icon: '' },
      { id: '2000s', label: '2000s', desc: 'Y2K nostalgia and iconic cinematic staples', icon: '' },
      { id: 'older', label: 'Older', desc: 'Pre-2000s vintage classics and 90s gold', icon: '' },
      { id: 'any', label: 'Any era', desc: 'Great movies transcend time', icon: '' }
    ]
  },
  {
    id: 'popularity',
    title: 'How popular should it be?',
    subtitle: 'Mainstream crowd-pleaser or obscure masterpiece?',
    options: [
      { id: 'everyone', label: 'Something everyone knows', desc: 'Universal crowd favorite or massive hit', icon: '' },
      { id: 'popular_subtle', label: 'Popular but not obvious', desc: 'Critically acclaimed without being overplayed', icon: '' },
      { id: 'hidden_gem', label: 'A hidden gem', desc: 'Underrated gem waiting to be discovered', icon: '' },
      { id: 'surprise', label: 'Surprise me', desc: 'Give me anything that hits the mark', icon: '' }
    ]
  },
  {
    id: 'romance',
    title: 'How much romance?',
    subtitle: 'Are love stories on tonight\'s agenda?',
    options: [
      { id: 'none', label: 'None', desc: 'Zero romantic focus or love subplots', icon: '' },
      { id: 'little', label: 'A little', desc: 'Subtle chemistry or light side plot', icon: '' },
      { id: 'important', label: 'Important part', desc: 'Core relationship that drives the plot', icon: '' },
      { id: 'whole_thing', label: 'Basically the whole thing', desc: 'Full-blown passionate romance', icon: '' }
    ]
  },
  {
    id: 'chaos',
    title: 'How much chaos?',
    subtitle: 'From peaceful calm to absolute anarchy.',
    options: [
      { id: 'peaceful', label: 'Peaceful', desc: 'Calm, gentle, low-stress storytelling', icon: '' },
      { id: 'some_drama', label: 'Some drama', desc: 'Everyday friction and grounded conflict', icon: '' },
      { id: 'messy', label: 'Things are getting messy', desc: 'Wild turns, spiraling choices, and complications', icon: '' },
      { id: 'therapy', label: 'Everyone needs therapy', desc: 'Peak unhinged chaos and psychological wreckage', icon: '' }
    ]
  },
  {
    id: 'character',
    title: 'What kind of main character?',
    subtitle: 'Who should guide your journey?',
    options: [
      { id: 'teen', label: 'Teenager', desc: 'Coming-of-age, youthful rebellion & discovery', icon: '' },
      { id: 'adult', label: 'Adult', desc: 'Career, personal battles, and life complexity', icon: '' },
      { id: 'older', label: 'Older character', desc: 'Seasoned veterans, wisdom, and retrospective look', icon: '' },
      { id: 'ensemble', label: 'Ensemble / cast', desc: 'Group dynamics, crews, or multi-perspective narratives', icon: '' },
      { id: 'any', label: "Doesn't matter", desc: 'Any compelling protagonist', icon: '' }
    ]
  }
];
