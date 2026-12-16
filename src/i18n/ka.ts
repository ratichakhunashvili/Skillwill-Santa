/**
 * Every user-facing string, in Georgian.
 * Terminology: საიდუმლო სანტა · წილისყრა · საჩუქრის მიმღები · სურვილი · ორგანიზატორი. Quotes: „…“.
 */
import type { SantaError } from "@/contracts";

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
    removed: "ორგანიზატორმა მონაწილეთა სიიდან ამოგშალა. დაუკავშირდი ორგანიზატორს.",
    closed: "წილისყრა უკვე ჩატარდა. დაუკავშირდი ორგანიზატორს.",
  },

  name: {
    title: "შემოგვიერთდი",
    first: "სახელი",
    last: "გვარი",
    group: "ჯგუფი",
    groupHint: "დაეხმარება სანტას, თანამოსახელეებისგან გაგარჩიოს.",
    join: "მონაწილეობა",
    edit: "შეცვლა",
  },

  waiting: {
    title: "ველოდებით წილისყრას",
    count: (n: number) => `შემოგვიერთდა ${n} მონაწილე.`,
  },

  drawn: {
    youBuyFor: "შენ საჩუქარს ყიდულობ:",
    theirWish: "სურვილი",
    noWish: "ჯერ არაფერი დაუწერია.",
  },

  wish: {
    label: "რა გინდა საჩუქრად?",
    hint: "მხოლოდ შენი საიდუმლო სანტა ნახავს. შეგიძლია ბმულიც ჩასვა.",
  },

  info: {
    budget: "ბიუჯეტი",
    exchangeDate: "გაცვლის დღე",
    handOver: "საჩუქრის ჩაბარება",
  },

  footer: {
    credit: "შექმნილია Skillwill-ის საზოგადოებისთვის",
    collegeAlt: "Skillwill College",
  },

  common: {
    loading: "იტვირთება…",
    cancel: "გაუქმება",
    save: "შენახვა",
    saved: "შენახულია",
    optional: "არასავალდებულო",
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

  errors: {
    unauthenticated: "გასაგრძელებლად შედი ანგარიშში.",
    forbidden: "ამ მოქმედების შესრულების უფლება არ გაქვს.",
    validation: "შეამოწმე შევსებული ველები.",
    draw_done: "წილისყრა უკვე ჩატარდა.",
    not_drawn: "წილისყრა ჯერ არ ჩატარებულა.",
    removed: "ორგანიზატორმა მონაწილეთა სიიდან ამოგშალა.",
    not_joined: "მონაწილეთა სიაში არ ხარ.",
    too_few: "წილისყრისთვის საჭიროა მინიმუმ 3 მონაწილე.",
    not_found: "მონაწილე ვერ მოიძებნა.",
    unknown: "დაფიქსირდა შეცდომა. სცადე თავიდან.",
  } satisfies Record<SantaError, string>,
} as const;
