import type { DrawOutcome, ErrorCode, EventStatus } from "@/contracts";
import { MIN_PARTICIPANTS } from "@/contracts";

/** Every user-facing string of the Skillwill Santa interface (Georgian), following the brandbook copy. */
export const ka = {
  appName: "Skillwill Santa",
  appShort: "Skillwill Santa",
  metaDescription:
    "Skillwill Santa: შეავსე სურვილების სია და დაეხმარე სანტას საჩუქრის შერჩევაში. შექმენი ღონისძიება, მოიწვიე კოლეგები და გაიგე, ვისი სანტა ხარ.",

  nav: {
    events: "ღონისძიებები",
    wishlist: "ჩემი სია",
    people: "ხალხი",
    profile: "პროფილი",
    signIn: "შესვლა",
    signUp: "რეგისტრაცია",
    main: "მთავარი ნავიგაცია",
    logoLabel: "Skillwill Santa: ღონისძიებები",
    skipToContent: "მთავარ შინაარსზე გადასვლა",
  },

  footer: {
    credit: "შექმნილია Skillwill-ის საზოგადოებისთვის",
    collegeAlt: "Skillwill College",
  },

  common: {
    loading: "იტვირთება…",
    save: "შენახვა",
    saving: "ინახება…",
    cancel: "გაუქმება",
    delete: "წაშლა",
    edit: "რედაქტირება",
    back: "უკან",
    copy: "კოპირება",
    copied: "დაკოპირდა",
    confirm: "დადასტურება",
    close: "დახურვა",
    optional: "არასავალდებულო",
    tryAgain: "სცადე თავიდან",
    home: "მთავარ გვერდზე",
  },

  home: {
    campaign: "ვისი სანტა ხარ?",
    lead: "შეავსე სურვილების სია და დაეხმარე სანტას საჩუქრის შერჩევაში.",
    signUp: "რეგისტრაცია",
    signIn: "შესვლა",
    joinByCode: "კოდით შეერთება",
    stepsTitle: "როგორ მუშაობს",
    steps: [
      { title: "შექმენი ან შეუერთდი", text: "მიიღე მოსაწვევი ბმული ან შეიყვანე 6-ნიშნა კოდი." },
      { title: "მოიცადე წილისყრა", text: "დათქმულ დროს სისტემა თავისით ყველას თითო ადამიანს მიანიჭებს." },
      { title: "აჩუქე სიხარული", text: "გახსენი მიმღების სურვილების სია და აირჩიე საჩუქარი ბიუჯეტის ფარგლებში." },
    ],
  },

  /** Event-state labels. The colour of a badge is never the only signal: each state has this written label. */
  status: {
    open: "ველოდებით წილისყრას",
    processing: "მიმდინარეობს წილისყრა",
    drawn: "წილისყრა დასრულდა",
    cancelled_too_few: "გაუქმდა",
  } satisfies Record<EventStatus | "processing", string>,

  events: {
    title: "ჩემი ღონისძიებები",
    newEvent: "ახალი ღონისძიება",
    joinByCode: "კოდით შეერთება",
    emptyTitle: "ჯერ არცერთ ღონისძიებაში არ ხარ",
    emptyText: "შექმენი საკუთარი ან შეუერთდი მოსაწვევი ბმულით ან კოდით.",
    // Metadata labels (brandbook)
    drawTime: "წილისყრა",
    members: "მონაწილეები",
    budget: "ბიუჯეტი",
    exchangeDate: "გაცვლის დღე",
    host: "ორგანიზატორი",
    hostBadge: "ორგანიზატორი",
    recipientLabel: "შენი საჩუქრის მიმღები",
    viewWishlist: "სურვილების ნახვა",
    membersCount: (n: number) => `${n} მონაწილე`,
    invitedBy: "გეპატიჟებიან",
  },

  eventForm: {
    createTitle: "ახალი ღონისძიება",
    editTitle: "ღონისძიების რედაქტირება",
    name: "სახელი",
    namePlaceholder: "მაგ. კამპუსის სანტა",
    budget: "ბიუჯეტი (₾)",
    budgetHint: "რამდენ ლარამდე უნდა დაუჯდეს საჩუქარი თითოეულს.",
    capacity: (min: number, max: number) => `მონაწილეთა რაოდენობა (${min}–${max})`,
    capacityHint: "ორგანიზატორიც ითვლება.",
    drawAt: "წილისყრის დრო (თბილისის დროით)",
    drawAtHint: "მითითებული დროის შემდეგ შეერთება აღარ შეიძლება; წილისყრა თავისით ჩატარდება.",
    exchangeDate: "საჩუქრების გაცვლის დღე",
    exchangeDateHint: "წილისყრის დღეს ან მის შემდეგ.",
    timezoneNote: "ყველა დრო თბილისის დროით (UTC+4).",
    create: "ღონისძიების შექმნა",
    saveChanges: "ცვლილებების შენახვა",
    editOnlyOpen: "ღონისძიების შეცვლა მხოლოდ წილისყრამდეა შესაძლებელი.",
    invalidNumber: "შეიყვანე რიცხვი.",
  },

  event: {
    giftFor: "შენი საჩუქრის მიმღები",
    wishlistTitle: "სურვილების სია",
    recipientWishlist: (name: string) => `სურვილების სია: ${name}`,
    emptyWishlist: "ჯერ სურვილები არ დაუმატებია.",
    openText: "წილისყრის დროს აქ გამოჩნდება შენი საჩუქრის მიმღები.",
    processingText: "წილისყრის დრო დადგა. შედეგი რამდენიმე წუთში გამოჩნდება; განაახლე გვერდი.",
    drawsAt: "წილისყრა",
    seatsTaken: "მონაწილეები",
    membersTitle: "მონაწილეები",
    inviteTitle: "მოიწვიე კოლეგები",
    joinLink: "მოსაწვევი ბმული",
    joinCode: "შეერთების კოდი",
    qrAlt: "QR კოდი ღონისძიებაში შესაერთებლად",
    qrCaption: "დაასკანერე QR კოდი და შეუერთდი ღონისძიებას",
    qrDownload: "QR კოდის ჩამოტვირთვა",
    leave: "ღონისძიების დატოვება",
    leaveConfirm: "დარწმუნებული ხარ, რომ გინდა ღონისძიების დატოვება?",
    cancelledTitle: "ღონისძიება გაუქმდა",
    cancelledText: (min: number) =>
      `წილისყრის დროს მონაწილეთა რაოდენობა ${min}-ზე ნაკლები იყო, ამიტომ წილისყრა არ ჩატარებულა და ღონისძიება დაიხურა. შეგიძლია ახალი ღონისძიება შექმნა.`,
    hostTools: "ორგანიზატორის მართვა",
    drawNow: "წილისყრა ახლავე",
    drawNowHint: "წილისყრა მაშინვე ჩატარდება და შეერთება დაიხურება.",
    drawNowConfirmTitle: "ჩავატაროთ წილისყრა ახლავე?",
    drawNowConfirmText: (n: number) =>
      `ახლა ${n} მონაწილეა. წილისყრის შემდეგ ახალი ადამიანები ვეღარ შეუერთდებიან და შედეგის შეცვლა შეუძლებელია.`,
    drawNowRun: "დიახ, ჩავატაროთ",
    editEvent: "პარამეტრების შეცვლა",
    removeMember: "გარიცხვა",
    removeMemberConfirm: (name: string) => `${name} გავრიცხოთ ღონისძიებიდან?`,
    removeMemberText: "გარიცხული მონაწილე ამ ღონისძიებაში თავიდან ვეღარ შეუერთდება.",
    youLabel: "შენ",
    hostLabel: "ორგანიზატორი",
    drawnAt: (when: string) => `წილისყრა ჩატარდა: ${when}`,
    drawnNote: "შედეგს მხოლოდ შენ ხედავ. ორგანიზატორიც ვერ ხედავს, ვინ ვის უყიდის.",
    drawnMembersTitle: "ყველა მონაწილე",
    noAssignment: "შენი მიმღები ახლა ვერ ჩაიტვირთა. სცადე გვერდის განახლება.",
    backToEvents: "ყველა ღონისძიება",
    newEventAgain: "ახალი ღონისძიების შექმნა",
    editClosed: "წილისყრა უკვე დასრულდა, ამიტომ პარამეტრების შეცვლა აღარ შეიძლება.",
    parcelAlt: "",
  },

  wishlist: {
    title: "სურვილების სია",
    ownerNote: "შენი სურვილების ნახვა ყველა რეგისტრირებულ მომხმარებელს შეუძლია.",
    emptyOwner: "ჯერ სურვილები არ დაგიმატებია.",
    addAction: "დაამატე სურვილი",
    addTitle: "ახალი სურვილი",
    editTitle: "სურვილის რედაქტირება",
    name: "დასახელება",
    namePlaceholder: "მაგ. მწვანე ჩაი",
    note: "შენიშვნა",
    notePlaceholder: "ზომა, ფერი, მოდელი…",
    url: "პროდუქტის ბმული",
    urlPlaceholder: "https://…",
    price: "სავარაუდო ფასი (₾)",
    add: "დამატება",
    moveUp: "ზემოთ აწევა",
    moveDown: "ქვემოთ დაწევა",
    deleteConfirm: "სურვილი წავშალოთ?",
    itemsCount: (n: number) => `${n} სურვილი`,
    productLink: "პროდუქტის ნახვა",
  },

  people: {
    title: "ხალხი",
    searchLabel: "მოძებნე სახელით",
    searchPlaceholder: "მოძებნე სახელით",
    search: "ძებნა",
    hint: "მოძებნე კოლეგა და ნახე მისი სურვილების სია.",
    noResults: "ვერავინ ვიპოვეთ",
    noResultsText: "სცადე სხვა მართლწერა, მაგ. ქართული ან ლათინური ასოებით.",
    resultsFor: (q: string) => `შედეგები: „${q}“`,
    itemCount: (n: number) => `${n} სურვილი`,
    viewWishlist: "სურვილების ნახვა",
    wishlistOf: "სურვილების სია",
    back: "ყველა ადამიანი",
  },

  profile: {
    title: "პროფილი",
    displayName: "სახელი და გვარი",
    displayNameHint: "ამ სახელით გნახავენ სხვები ძიებაში და ღონისძიებებში.",
    saved: "სახელი შეინახა.",
    email: "ელფოსტა",
    signOutTitle: "გასვლა",
  },

  notFound: {
    title: "გვერდი ვერ მოიძებნა",
    text: "ბმული შეიძლება არასწორია ან გვერდი აღარ არსებობს.",
  },

  error: {
    title: "რაღაც არასწორად წავიდა",
    text: "გვერდის ჩატვირთვა ვერ მოხერხდა. სცადე თავიდან.",
  },
} as const;

export const errorMessages: Record<ErrorCode, string> = {
  unauthenticated: "გასაგრძელებლად გაიარე ავტორიზაცია.",
  forbidden: "ამ მოქმედების უფლება არ გაქვს.",
  not_found: "ვერ მოიძებნა.",
  validation: "შეამოწმე შევსებული ველები.",
  event_full: "ყველა ადგილი დაკავებულია.",
  event_closed: "ღონისძიება დახურულია, ამიტომ ეს მოქმედება აღარ შეიძლება.",
  deadline_passed: "წილისყრის დრო დადგა: ღონისძიების შეცვლა და მასში შეერთება აღარ შეიძლება.",
  too_few_participants: `წილისყრისთვის მინიმუმ ${MIN_PARTICIPANTS} მონაწილეა საჭირო.`,
  already_drawn: "წილისყრა უკვე ჩატარებულია.",
  capacity_below_members: "ტევადობა ვერ იქნება მონაწილეთა ახლანდელ რაოდენობაზე ნაკლები.",
  draw_time_in_past: "წილისყრის დრო მომავალში უნდა იყოს.",
  exchange_before_draw: "გაცვლის დღე წილისყრის დღეზე ადრე ვერ იქნება.",
  unknown: "რაღაც არასწორად წავიდა. სცადე თავიდან.",
};

/** Georgian message for an ErrorCode. Exhaustive by construction (Record<ErrorCode, string>). */
export function errorMessage(code: ErrorCode): string {
  return errorMessages[code] ?? errorMessages.unknown;
}

/** Georgian message for the outcome of a manual draw attempt. Never mentions who drew whom. */
export function drawOutcomeMessage(o: DrawOutcome): string {
  switch (o.outcome) {
    case "drawn":
      return "წილისყრა დასრულდა! შენი საჩუქრის მიმღები უკვე ხელმისაწვდომია.";
    case "already_drawn":
      return "წილისყრა უკვე ჩატარებულია.";
    case "cancelled_too_few":
      return `მონაწილეები საკმარისი არ იყო (${o.participantCount}), ამიტომ ღონისძიება გაუქმდა.`;
    case "already_cancelled":
      return "ღონისძიება უკვე გაუქმებულია.";
    case "too_few":
      return `წილისყრისთვის მინიმუმ ${MIN_PARTICIPANTS} მონაწილეა საჭირო, ახლა ${o.participantCount} არის.`;
    case "not_due":
      return "წილისყრის დრო ჯერ არ დამდგარა.";
    case "not_found":
      return "ღონისძიება ვერ მოიძებნა.";
    case "forbidden":
      return "წილისყრის ჩატარება მხოლოდ ორგანიზატორს შეუძლია.";
  }
}

const GEORGIAN_LETTER = /[Ⴀ-ჿᲐ-Ჿ]/;

/** Server-supplied field messages are shown only when they are Georgian; otherwise the generic validation text is used. */
export function georgianFieldError(text: string | undefined): string | undefined {
  if (!text) return undefined;
  return GEORGIAN_LETTER.test(text) ? text : errorMessages.validation;
}
