/**
 * Every user-facing string, in Georgian.
 * Terminology: საიდუმლო სანტა · წილისყრა · საჩუქრის მიმღები · სურვილი · ორგანიზატორი. Quotes: „…“.
 */
export const ka = {
  appName: "Skillwill Santa",
  metaDescription: "Skillwill Santa: შედი, დაწერე სურვილი და გაიგე, ვისი საიდუმლო სანტა ხარ.",

  nav: {
    admin: "მართვა",
    signOut: "გასვლა",
    main: "მთავარი ნავიგაცია",
    logoLabel: "Skillwill Santa — მთავარი გვერდი",
    skipToContent: "მთავარ შინაარსზე გადასვლა",
  },

  auth: {
    google: "Google-ით შესვლა",
    googleError: "Google-ით შესვლა ვერ მოხერხდა. სცადე თავიდან.",
    busy: (seconds: number) =>
      `ამჟამად ბევრი ადამიანი ერთდროულად ცდილობს შესვლას. ავტომატურად ვცდით ხელახლა — ${seconds} წამში…`,
  },

  home: {
    campaign: "ვისი სანტა ხარ?",
    lead: "შედი, დაწერე სურვილი და დაელოდე წილისყრას.",
  },

  footer: {
    credit: "შექმნილია Skillwill-ის საზოგადოებისთვის",
    collegeAlt: "Skillwill College",
  },

  common: {
    loading: "იტვირთება…",
    cancel: "გაუქმება",
    tryAgain: "სცადე თავიდან",
    home: "მთავარ გვერდზე",
  },

  notFound: {
    title: "გვერდი ვერ მოიძებნა",
    text: "ბმული შეიძლება არასწორი იყოს ან გვერდი აღარ არსებობდეს.",
  },

  error: {
    title: "დაფიქსირდა შეცდომა",
    text: "გვერდის ჩატვირთვა ვერ მოხერხდა. სცადე თავიდან.",
  },
} as const;
