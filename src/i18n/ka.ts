import type { DrawOutcome, ErrorCode, EventStatus } from "@/contracts";
import { MIN_PARTICIPANTS } from "@/contracts";

/**
 * Every user-facing string of the Skillwill Santa interface, in Georgian (C1 review 2026-12-01).
 * Terminology: საიდუმლო სანტა · ღონისძიება · წილისყრა · საჩუქრის მიმღები · სურვილების სია · ორგანიზატორი.
 * Quotes: „…“. Verbs of joining take the dative: „ღონისძიებას შეუერთდი“.
 */
export const ka = {
  appName: "Skillwill Santa",
  appShort: "Skillwill Santa",
  metaDescription:
    "Skillwill Santa: შეუერთდი ღონისძიებას, შეავსე სურვილების სია და გახდი ვიღაცის საიდუმლო სანტა.",

  nav: {
    events: "ღონისძიებები",
    wishlist: "ჩემი სურვილები",
    admin: "მართვა",
    profile: "პროფილი",
    signIn: "შესვლა",
    signUp: "რეგისტრაცია",
    main: "მთავარი ნავიგაცია",
    logoLabel: "Skillwill Santa — ღონისძიებები",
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
      { title: "შეუერთდი ღონისძიებას", text: "გახსენი მოსაწვევი ბმული, დაასკანერე QR კოდი ან შეიყვანე 6-ნიშნა კოდი." },
      { title: "დაელოდე წილისყრას", text: "დანიშნულ დროს სისტემა თითოეულ მონაწილეს შემთხვევით შეურჩევს საჩუქრის მიმღებს." },
      { title: "აჩუქე სიხარული", text: "გახსენი მიმღების სურვილების სია და შეარჩიე საჩუქარი ბიუჯეტის ფარგლებში." },
    ],
  },

  /** Event-state labels. The colour of a badge is never the only signal: each state has this written label. */
  status: {
    open: "ველოდებით წილისყრას",
    processing: "მიმდინარეობს წილისყრა",
    drawn: "წილისყრა დასრულდა",
    cancelled_too_few: "გაუქმებულია",
  } satisfies Record<EventStatus | "processing", string>,

  events: {
    title: "ჩემი ღონისძიებები",
    newEvent: "ახალი ღონისძიება",
    joinByCode: "კოდით შეერთება",
    emptyTitle: "ჯერ არცერთ ღონისძიებაში არ მონაწილეობ",
    emptyText: "ღონისძიებას შეუერთდები ორგანიზატორისგან მიღებული ბმულით, QR კოდით ან შეერთების კოდით.",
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
    invitedBy: "მოწვეული ხარ",
    pickupNote: "საჩუქრების აღების ადგილი",
    emptyAdminTitle: "ჯერ არცერთი ღონისძიება არ შექმნილა",
    emptyAdminText: "შექმენი პირველი ღონისძიება და მონაწილეებს გაუზიარე მოსაწვევი ბმული ან QR კოდი.",
    notJoinedNote: "ამ ღონისძიებაში არ მონაწილეობ — მას ორგანიზატორის უფლებით ხედავ.",
  },

  eventForm: {
    createTitle: "ახალი ღონისძიება",
    editTitle: "ღონისძიების რედაქტირება",
    name: "ღონისძიების სახელწოდება",
    namePlaceholder: "მაგ.: კამპუსის სანტა",
    budget: "ბიუჯეტი (₾)",
    budgetHint: "მაქსიმალური თანხა, რომელიც თითოეულ მონაწილეს საჩუქარზე შეუძლია დახარჯოს.",
    capacity: (min: number, max: number) => `მონაწილეთა მაქსიმალური რაოდენობა (${min}–${max})`,
    capacityHint: "ორგანიზატორი მონაწილეებს ავტომატურად არ ემატება.",
    drawAt: "წილისყრის დრო (თბილისის დროით)",
    drawAtHint: "ამ დროიდან ახალი მონაწილეები ვეღარ შეუერთდებიან და წილისყრა ავტომატურად ჩატარდება.",
    exchangeDate: "საჩუქრების გაცვლის დღე",
    exchangeDateHint: "წილისყრის დღე ან ნებისმიერი მომდევნო დღე.",
    pickupNote: "საჩუქრების აღების ადგილი",
    pickupNoteHint: "მაგ.: „მე-2 სართული, ოთახი 204“. ეს ინფორმაცია მიმღებს საჩუქრის მზადყოფნის შესახებ წერილშიც მიუვა.",
    pickupNotePlaceholder: "სად აიღებს მიმღები საჩუქარს?",
    timezoneNote: "ყველა დრო მითითებულია თბილისის დროით (UTC+4).",
    create: "ღონისძიების შექმნა",
    saveChanges: "ცვლილებების შენახვა",
    editOnlyOpen: "ღონისძიების რედაქტირება მხოლოდ წილისყრამდეა შესაძლებელი.",
    invalidNumber: "შეიყვანე რიცხვი.",
  },

  event: {
    giftFor: "შენი საჩუქრის მიმღები",
    wishlistTitle: "სურვილების სია",
    recipientWishlist: (name: string) => `${name} — სურვილების სია`,
    emptyWishlist: "ჯერ სურვილები არ დაუმატებია.",
    openText: "წილისყრის შემდეგ აქ გამოჩნდება შენი საჩუქრის მიმღები.",
    processingText: "წილისყრის დრო დადგა. შედეგი რამდენიმე წუთში გამოჩნდება — ცოტა ხანში განაახლე გვერდი.",
    drawsAt: "წილისყრა",
    seatsTaken: "მონაწილეები",
    membersTitle: "მონაწილეები",
    inviteTitle: "მოიწვიე კოლეგები",
    joinLink: "მოსაწვევი ბმული",
    joinCode: "შეერთების კოდი",
    qrAlt: "ღონისძიების მოსაწვევი QR კოდი",
    qrCaption: "დაასკანერე QR კოდი და შეუერთდი ღონისძიებას",
    qrDownload: "QR კოდის ჩამოტვირთვა",
    leave: "ღონისძიების დატოვება",
    leaveConfirm: "ნამდვილად გსურს ღონისძიების დატოვება?",
    cancelledTitle: "ღონისძიება გაუქმდა",
    cancelledText: (min: number) =>
      `წილისყრის დროისთვის მონაწილეთა რაოდენობა ${min}-ზე ნაკლები იყო, ამიტომ წილისყრა არ ჩატარდა და ღონისძიება დაიხურა.`,
    hostTools: "მართვა",
    drawNow: "წილისყრის ჩატარება ახლავე",
    drawNowHint: "წილისყრა მაშინვე ჩატარდება და ახალი მონაწილეები ვეღარ შეუერთდებიან.",
    drawNowConfirmTitle: "ჩავატაროთ წილისყრა ახლავე?",
    drawNowConfirmText: (n: number) =>
      `ამჟამად ${n} მონაწილეა. წილისყრის შემდეგ ახალი მონაწილეები ვეღარ შეუერთდებიან, შედეგის შეცვლა კი შეუძლებელი იქნება.`,
    drawNowRun: "დიახ, ჩავატაროთ",
    editEvent: "პარამეტრების შეცვლა",
    removeMember: "გარიცხვა",
    removeMemberConfirm: (name: string) => `გავრიცხოთ „${name}“ ღონისძიებიდან?`,
    removeMemberText: "გარიცხული მონაწილე ამ ღონისძიებას ხელახლა ვეღარ შეუერთდება.",
    youLabel: "შენ",
    showMoreMembers: (remaining: number) => `კიდევ ${remaining} მონაწილის ჩვენება`,
    hostLabel: "ორგანიზატორი",
    drawnAt: (when: string) => `წილისყრა ჩატარდა: ${when}`,
    drawnNote: "ვისი საიდუმლო სანტა ხარ, შენ გარდა მხოლოდ ორგანიზატორმა იცის.",
    drawnMembersTitle: "ყველა მონაწილე",
    gift: {
      readyButton: "საჩუქარი მზადაა",
      explainer: "დააჭირე, როცა საჩუქარს მოამზადებ და ორგანიზატორს გადასცემ.",
      waiting: "შენ აღნიშნე, რომ საჩუქარი მზადაა. ველოდებით ორგანიზატორის დადასტურებას.",
      approved: "ორგანიზატორმა საჩუქარი დაადასტურა. მიმღები ამის შესახებ ელფოსტით შეიტყობს.",
      undo: "აღნიშვნის გაუქმება",
      sectionTitle: "შენი საჩუქარი",
    },
    incoming: {
      title: "შენი საჩუქარი მზადაა",
      text: "შენმა საიდუმლო სანტამ საჩუქარი მოამზადა, ორგანიზატორმა კი დაადასტურა.",
      pickup: (note: string) => `აღების ადგილი: ${note}`,
      noPickup: "აღების დეტალებს ორგანიზატორი შეგატყობინებს.",
    },
    adminNotMember: "ამ ღონისძიებაში არ მონაწილეობ — მას ორგანიზატორის უფლებით ხედავ.",
    adminLink: "მართვის პანელი",
    noAssignment: "შენი მიმღების ჩატვირთვა ვერ მოხერხდა. განაახლე გვერდი.",
    backToEvents: "ყველა ღონისძიება",
    newEventAgain: "ახალი ღონისძიების შექმნა",
    editClosed: "წილისყრა უკვე ჩატარდა, ამიტომ პარამეტრების შეცვლა აღარ შეიძლება.",
    parcelAlt: "",
  },

  wishlist: {
    title: "სურვილების სია",
    ownerNote: "შენს სურვილების სიას მხოლოდ შენი საიდუმლო სანტა ხედავს.",
    emptyOwner: "ჯერ სურვილები არ დაგიმატებია.",
    addAction: "დაამატე სურვილი",
    addTitle: "ახალი სურვილი",
    editTitle: "სურვილის რედაქტირება",
    name: "დასახელება",
    namePlaceholder: "მაგ.: მწვანე ჩაი",
    note: "შენიშვნა",
    notePlaceholder: "ზომა, ფერი, მოდელი…",
    url: "პროდუქტის ბმული",
    urlPlaceholder: "https://…",
    price: "სავარაუდო ფასი (₾)",
    add: "დამატება",
    moveUp: "ზემოთ აწევა",
    moveDown: "ქვემოთ ჩამოწევა",
    deleteConfirm: "წავშალოთ ეს სურვილი?",
    itemsCount: (n: number) => `${n} სურვილი`,
    productLink: "პროდუქტის ნახვა",
  },

  admin: {
    title: "მართვის პანელი",
    sub: "ღონისძიებები, საჩუქრების სტატუსი და დადასტურება.",
    privateNote: "ეს გვერდი მხოლოდ ორგანიზატორებისთვისაა: აქ ჩანს მონაწილეთა ნამდვილი სახელები, ელფოსტები და წყვილები.",
    eventsTitle: "ღონისძიებები",
    noEvents: "ჯერ არცერთი ღონისძიება არ შექმნილა.",
    noRows: "ამ ღონისძიებაში მონაწილეები არ არიან.",
    openEvent: "ღონისძიების გახსნა",
    giver: "სანტა",
    recipient: "მიმღები",
    status: "საჩუქრის სტატუსი",
    email: "ელფოსტა",
    readyAt: "მზადყოფნის დრო",
    approvedAt: "დადასტურების დრო",
    approve: "დადასტურება",
    approving: "დასტურდება…",
    retry: "ხელახლა გაგზავნა",
    notDrawnYet: "წილისყრა ჯერ არ ჩატარებულა.",
    cancelledNote: "ღონისძიება გაუქმდა, რადგან მონაწილეთა რაოდენობა საკმარისი არ აღმოჩნდა.",
    giftStatus: {
      not_ready: "ჯერ არ არის მზად",
      ready: "მზადაა, ელოდება დადასტურებას",
      approved: "დადასტურებულია",
    },
    emailStatus: {
      none: "წერილი არ გაგზავნილა",
      queued: "წერილი გასაგზავნად რიგშია",
      sent: "წერილი გაიგზავნა",
      failed: "წერილი ვერ გაიგზავნა",
      skipped_no_provider: "არ გაიგზავნა: ფოსტის სერვისი ჯერ მიერთებული არ არის",
    },
    realName: "ნამდვილი სახელი",
    noEmail: "ელფოსტა მითითებული არ არის",
    emailErrorLabel: "მიზეზი",
    // Big events: overview counts, the paged list of Santas, search, filter and bulk actions.
    openGivers: "სანტების სია",
    backToAdmin: "მართვის პანელზე დაბრუნება",
    statTotal: "სანტები სულ",
    statReady: "ელოდება დადასტურებას",
    statApproved: "დადასტურებულია",
    statNotReady: "ჯერ არ არის მზად",
    statEmailsUnsent: "გასაგზავნი წერილები",
    searchLabel: "ძებნა",
    searchPlaceholder: "სახელი ან ელფოსტა",
    filterLabel: "ჩვენება",
    filters: {
      all: "ყველა",
      ready: "მხოლოდ მზა საჩუქრები",
      approved: "დადასტურებულები",
      not_ready: "ჯერ არ არის მზად",
      email_unsent: "წერილი ჯერ არ გაგზავნილა",
    },
    applySearch: "ძებნა",
    resetSearch: "გასუფთავება",
    foundCount: (n: number) => `ნაპოვნია: ${n}`,
    pageOf: (page: number, count: number) => `გვერდი ${page} / ${count}`,
    prevPage: "წინა",
    nextPage: "შემდეგი",
    pagination: "გვერდები",
    approveAll: (n: number) => `ყველა მზა საჩუქრის დადასტურება (${n})`,
    approveAllTitle: "დავადასტურო ყველა მზა საჩუქარი?",
    approveAllText: (n: number) =>
      `დადასტურდება ${n} საჩუქარი და თითოეული მიმღები წერილს მიიღებს. ამის გაუქმება შეუძლებელია.`,
    approveAllRun: "დიახ, დავადასტურო",
    approveAllDone: (n: number) =>
      `დადასტურდა ${n} საჩუქარი. წერილები ფონურად იგზავნება; სტატუსის სანახავად განაახლე გვერდი.`,
    approveAllNothing: "დასადასტურებელი მზა საჩუქარი არ არის.",
    sendWaiting: (n: number) => `გაუგზავნელი წერილების გაგზავნა (${n})`,
    sendWaitingStarted: "წერილების გაგზავნა დაიწყო. სტატუსის სანახავად განაახლე გვერდი.",
    refreshPage: "გვერდის განახლება",
    bulkHint: "წერილები წამში რამდენიმე ცალი იგზავნება, ამიტომ დიდი ღონისძიებისთვის გაგზავნას რამდენიმე წუთი შეიძლება დასჭირდეს.",
  },

  profile: {
    title: "პროფილი",
    avatarTitle: "აირჩიე ხატულა",
    avatarHint: "ხატულის შეცვლისას საიდუმლო სახელიც შესაბამისად შეიცვლება.",
    avatarGroup: "პროფილის ხატულა",
    aliasTitle: "შენი საიდუმლო სახელი",
    aliasHint: "სხვა მონაწილეები ამ სახელითა და ხატულით გხედავენ.",
    reroll: "სხვა სახელის შერჩევა",
    realNameTitle: "ნამდვილი სახელი",
    realName: "სახელი და გვარი",
    realNameHint: "შენს ნამდვილ სახელს მხოლოდ შენ და ორგანიზატორები ხედავთ.",
    saved: "შენახულია.",
    email: "ელფოსტა",
    signOutTitle: "გასვლა",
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

export const errorMessages: Record<ErrorCode, string> = {
  unauthenticated: "გასაგრძელებლად შედი ანგარიშში.",
  forbidden: "ამ მოქმედების შესრულების უფლება არ გაქვს.",
  not_found: "მოთხოვნილი ჩანაწერი ვერ მოიძებნა.",
  validation: "შეამოწმე შევსებული ველები.",
  event_full: "ყველა ადგილი დაკავებულია.",
  event_closed: "ღონისძიება დახურულია, ამიტომ ეს მოქმედება აღარ შეიძლება.",
  deadline_passed: "წილისყრის დრო დადგა: ღონისძიებას ვეღარ შეუერთდები და მის პარამეტრებსაც ვეღარ შეცვლი.",
  too_few_participants: `წილისყრისთვის საჭიროა მინიმუმ ${MIN_PARTICIPANTS} მონაწილე.`,
  already_drawn: "წილისყრა უკვე ჩატარებულია.",
  capacity_below_members: "მონაწილეთა მაქსიმალური რაოდენობა ამჟამინდელ რაოდენობაზე ნაკლები ვერ იქნება.",
  draw_time_in_past: "წილისყრის დრო მომავალში უნდა იყოს.",
  exchange_before_draw: "გაცვლის დღე წილისყრის დღეზე ადრე ვერ იქნება.",
  not_drawn_yet: "წილისყრა ჯერ არ ჩატარებულა.",
  gift_already_approved: "საჩუქარი უკვე დადასტურებულია, ამიტომ აღნიშვნის გაუქმება აღარ შეიძლება.",
  gift_not_ready: "სანტას ჯერ არ აღუნიშნავს, რომ საჩუქარი მზადაა.",
  email_failed: "დადასტურება შენახულია, მაგრამ წერილი ვერ გაიგზავნა. სცადე ხელახლა.",
  unknown: "დაფიქსირდა შეცდომა. სცადე თავიდან.",
};

/** Georgian message for an ErrorCode. Exhaustive by construction (Record<ErrorCode, string>). */
export function errorMessage(code: ErrorCode): string {
  return errorMessages[code] ?? errorMessages.unknown;
}

/** Georgian message for the outcome of a manual draw attempt. Never mentions who drew whom. */
export function drawOutcomeMessage(o: DrawOutcome): string {
  switch (o.outcome) {
    case "drawn":
      return "წილისყრა წარმატებით ჩატარდა!";
    case "already_drawn":
      return "წილისყრა უკვე ჩატარებულია.";
    case "cancelled_too_few":
      return `მონაწილეთა რაოდენობა (${o.participantCount}) საკმარისი არ აღმოჩნდა, ამიტომ ღონისძიება გაუქმდა.`;
    case "already_cancelled":
      return "ღონისძიება უკვე გაუქმებულია.";
    case "too_few":
      return `წილისყრისთვის საჭიროა მინიმუმ ${MIN_PARTICIPANTS} მონაწილე. ამჟამად მონაწილეთა რაოდენობაა ${o.participantCount}.`;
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
