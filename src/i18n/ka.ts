import type { DrawOutcome, ErrorCode, EventStatus } from "@/contracts";
import { MIN_PARTICIPANTS } from "@/contracts";

/** Every user-facing string of the Skillwill Secret Santa interface (Georgian). */
export const ka = {
  appName: "Skillwill · საიდუმლო სანტა",
  appShort: "საიდუმლო სანტა",
  metaDescription:
    "Skillwill-ის საიდუმლო სანტა: შექმენი ღონისძიება, მოიწვიე კოლეგები, ჩაატარე წილისყრა და გაიგე, ვისთვის ყიდულობ საჩუქარს.",

  nav: {
    events: "ღონისძიებები",
    wishlist: "ჩემი სია",
    people: "ხალხი",
    profile: "პროფილი",
    signIn: "შესვლა",
    signUp: "რეგისტრაცია",
    main: "მთავარი ნავიგაცია",
    logoLabel: "Skillwill — ღონისძიებები",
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
    kicker: "Skillwill-ის სადღესასწაულო თამაში",
    title: "საიდუმლო სანტა",
    lead: "შექმენი ღონისძიება, მოიწვიე კოლეგები და ერთი წილისყრით გაიგე, ვისთვის უნდა აარჩიო საჩუქარი. ყველა თავის სურვილების სიას აკეთებს, ამიტომ საჩუქრის არჩევა მარტივია.",
    signUp: "რეგისტრაცია",
    signIn: "შესვლა",
    joinByCode: "კოდით შესვლა",
    stepsTitle: "როგორ მუშაობს",
    steps: [
      { title: "შექმენი ან შეუერთდი", text: "მიიღე მოსაწვევი ბმული ან შეიყვანე 6-ნიშნა კოდი." },
      { title: "მოიცადე წილისყრა", text: "დათქმულ დროს სისტემა თავისით ყველას თითო ადამიანს მიანიჭებს." },
      { title: "აჩუქე სიხარული", text: "გახსენი მიმღების სურვილების სია და აირჩიე საჩუქარი ბიუჯეტის ფარგლებში." },
    ],
  },

  status: {
    open: "რეგისტრაცია ღიაა",
    drawn: "წილისყრა ჩატარდა",
    cancelled_too_few: "გაუქმდა",
  } satisfies Record<EventStatus, string>,

  events: {
    title: "ჩემი ღონისძიებები",
    newEvent: "ახალი ღონისძიება",
    joinByCode: "კოდით შეერთება",
    emptyTitle: "ჯერ არცერთ ღონისძიებაში არ ხარ",
    emptyText: "შექმენი საკუთარი ან შეუერთდი მოსაწვევი ბმულით ან კოდით.",
    budget: "ბიუჯეტი",
    exchangeDate: "გაცვლის თარიღი",
    drawTime: "წილისყრა",
    seats: "ადგილები",
    host: "ორგანიზატორი",
    hostBadge: "ორგანიზატორი",
    youBuyFor: "შენ ყიდულობ",
    youBuyGiftFor: "შენ საჩუქარს ყიდულობ",
    membersCount: (n: number) => `${n} მონაწილე`,
  },

  eventForm: {
    createTitle: "ახალი ღონისძიება",
    editTitle: "ღონისძიების რედაქტირება",
    name: "სახელი",
    namePlaceholder: "მაგ. Skillwill-ის საახალწლო სანტა",
    budget: "ბიუჯეტი (₾)",
    budgetHint: "რამდენ ლარამდე უნდა დაუჯდეს საჩუქარი თითოეულს.",
    capacity: (min: number, max: number) => `მონაწილეთა რაოდენობა (${min}–${max})`,
    capacityHint: "ორგანიზატორიც ითვლება.",
    drawAt: "წილისყრის დრო (თბილისის დროით)",
    drawAtHint: "მითითებული დროის შემდეგ შეერთება აღარ შეიძლება; წილისყრა თავისით ჩატარდება.",
    exchangeDate: "საჩუქრების გაცვლის თარიღი",
    exchangeDateHint: "წილისყრის დღეს ან მის შემდეგ.",
    timezoneNote: "ყველა დრო თბილისის დროით (UTC+4).",
    create: "ღონისძიების შექმნა",
    saveChanges: "ცვლილებების შენახვა",
    editOnlyOpen: "ღონისძიების შეცვლა მხოლოდ წილისყრამდეა შესაძლებელი.",
    invalidNumber: "შეიყვანე რიცხვი.",
  },

  event: {
    giftFor: "შენ საჩუქარს ყიდულობ",
    recipientWishlist: (name: string) => `სურვილების სია: ${name}`,
    emptyWishlist: "ჯერ არაფერი დაუმატებია",
    emptyWishlistHint: "ბიუჯეტის ფარგლებში თავად აირჩიე რამე სასიამოვნო.",
    openLink: "ბმულის გახსნა",
    openText: "წილისყრის დროს აქ გამოჩნდება, ვისთვის უნდა იყიდო საჩუქარი.",
    drawsAt: "წილისყრა ჩატარდება",
    seatsTaken: "ადგილები",
    membersTitle: "მონაწილეები",
    inviteTitle: "მოიწვიე კოლეგები",
    joinLink: "მოსაწვევი ბმული",
    joinCode: "შეერთების კოდი",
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
    removeMember: "ამოშლა",
    removeMemberConfirm: (name: string) => `${name} ამოვშალოთ ღონისძიებიდან?`,
    youLabel: "შენ",
    hostLabel: "ორგანიზატორი",
    drawnAt: (when: string) => `წილისყრა ჩატარდა: ${when}`,
    drawnNote: "შედეგი მხოლოდ შენ გინახავს. ორგანიზატორიც ვერ ხედავს, ვინ ვის უყიდის.",
    drawnMembersTitle: "ყველა მონაწილე",
    noAssignment: "შენი მიმღები ახლა ვერ ჩაიტვირთა. სცადე გვერდის განახლება.",
    backToEvents: "ყველა ღონისძიება",
    newEventAgain: "ახალი ღონისძიების შექმნა",
    editClosed: "წილისყრა უკვე დასრულდა, ამიტომ პარამეტრების შეცვლა აღარ შეიძლება.",
  },

  wishlist: {
    title: "ჩემი სურვილების სია",
    publicBanner: "შენს სიას ხედავს ყველა დარეგისტრირებული მომხმარებელი",
    empty: "სია ცარიელია",
    emptyText: "დაამატე რამდენიმე საჩუქრის იდეა, რომ შენმა საიდუმლო სანტამ იცოდეს, რა გახარებს.",
    addTitle: "ახალი ჩანაწერი",
    editTitle: "ჩანაწერის რედაქტირება",
    name: "დასახელება",
    namePlaceholder: "მაგ. ყავის ჭიქა",
    note: "შენიშვნა",
    notePlaceholder: "ზომა, ფერი, მოდელი…",
    url: "პროდუქტის ბმული",
    urlPlaceholder: "https://…",
    price: "სავარაუდო ფასი (₾)",
    add: "დამატება",
    moveUp: "ზემოთ აწევა",
    moveDown: "ქვემოთ დაწევა",
    deleteConfirm: "ჩანაწერი წავშალოთ?",
    itemsCount: (n: number) => `${n} ჩანაწერი`,
    openLink: "ბმულის გახსნა",
  },

  people: {
    title: "ხალხი",
    searchLabel: "მოძებნე სახელით",
    searchPlaceholder: "სახელი ქართულად ან ლათინურად",
    search: "ძებნა",
    hint: "მოძებნე კოლეგა და ნახე მისი სურვილების სია.",
    noResults: "ვერავინ ვიპოვეთ",
    noResultsText: "სცადე სხვა მართლწერა, მაგ. ქართული ან ლათინური ასოებით.",
    resultsFor: (q: string) => `შედეგები: „${q}“`,
    itemCount: (n: number) => `${n} ჩანაწერი`,
    wishlistOf: (name: string) => `სურვილების სია: ${name}`,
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
  event_full: "ღონისძიება შევსებულია, თავისუფალი ადგილი აღარ არის.",
  event_closed: "ღონისძიება დახურულია: წილისყრა უკვე დასრულდა.",
  deadline_passed: "წილისყრის დრო დადგა, შეერთება აღარ შეიძლება.",
  too_few_participants: `წილისყრისთვის მინიმუმ ${MIN_PARTICIPANTS} მონაწილეა საჭირო.`,
  already_drawn: "წილისყრა უკვე ჩატარებულია.",
  capacity_below_members: "ტევადობა ვერ იქნება მონაწილეთა ახლანდელ რაოდენობაზე ნაკლები.",
  draw_time_in_past: "წილისყრის დრო მომავალში უნდა იყოს.",
  exchange_before_draw: "გაცვლის თარიღი წილისყრის თარიღზე ადრე ვერ იქნება.",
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
      return "წილისყრა ჩატარდა! შენი მიმღები უკვე ხელმისაწვდომია.";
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

const GEORGIAN_LETTER = /[\u10A0-\u10FF\u1C90-\u1CBF]/;

/** Server-supplied field messages are shown only when they are Georgian; otherwise the generic validation text is used. */
export function georgianFieldError(text: string | undefined): string | undefined {
  if (!text) return undefined;
  return GEORGIAN_LETTER.test(text) ? text : errorMessages.validation;
}
