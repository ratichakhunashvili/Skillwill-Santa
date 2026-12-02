// Georgian messages used only by the auth and invite pages. (App-wide messages live in src/i18n/ka.ts.)

export const MIN_PASSWORD_LENGTH = 8;

export const authText = {
  email: "ელფოსტა",
  password: "პაროლი",
  name: "სახელი და გვარი",
  signIn: "შესვლა",
  signUp: "რეგისტრაცია",
  signingIn: "მიმდინარეობს შესვლა…",
  signingUp: "მიმდინარეობს რეგისტრაცია…",
  google: "Google-ით გაგრძელება",
  or: "ან",
  noAccount: "ჯერ არ გაქვს ანგარიში?",
  haveAccount: "უკვე გაქვს ანგარიში?",
  signOut: "გასვლა",
  passwordHint: "მინიმუმ 8 სიმბოლო",
  forgotPassword: "დაგავიწყდა პაროლი?",
  busy: (seconds: number) =>
    `ამჟამად ბევრი ადამიანი ერთდროულად ცდილობს შესვლას. ავტომატურად ვცდით ხელახლა — ${seconds} წამში…`,
  resetDone: "პაროლი შეიცვალა. შედი ახალი პაროლით.",
  reset: {
    title: "პაროლის აღდგენა",
    intro: "შეიყვანე ანგარიშის ელფოსტა და გამოგიგზავნით 6-ნიშნა კოდს, რომლითაც ახალ პაროლს დააყენებ.",
    emailRequired: "მიუთითე ელფოსტა.",
    sendCode: "კოდის გაგზავნა",
    sending: "იგზავნება…",
    codeSent: "თუ ამ ელფოსტით ანგარიში არსებობს, 6-ნიშნა კოდი გამოგიგზავნეთ. შეამოწმე „სპამის“ საქაღალდეც.",
    code: "კოდი ელფოსტიდან",
    codeFormat: "კოდი 6 ციფრისგან უნდა შედგებოდეს.",
    newPassword: "ახალი პაროლი",
    confirmPassword: "გაიმეორე ახალი პაროლი",
    passwordShort: "პაროლი მინიმუმ 8 სიმბოლოსგან უნდა შედგებოდეს.",
    passwordMismatch: "პაროლები ერთმანეთს არ ემთხვევა.",
    save: "პაროლის შეცვლა",
    saving: "ინახება…",
    resend: "კოდის ხელახლა გაგზავნა",
    backToSignIn: "შესვლის გვერდზე დაბრუნება",
  },
} as const;

type AuthErrorLike = { code?: string | null; message?: string | null; status?: number | null } | null | undefined;

/** Georgian message for a failed password-reset step (wrong, expired or overused code). */
export function resetErrorMessage(error: AuthErrorLike): string {
  const code = (error?.code ?? "").toUpperCase();
  const status = error?.status ?? 0;
  if (code.includes("EXPIRED")) return "კოდს ვადა გაუვიდა. მოითხოვე ახალი კოდი.";
  if (code.includes("TOO_MANY") || status === 429) return "ძალიან ბევრი მცდელობა დაფიქსირდა. მოითხოვე ახალი კოდი ან სცადე ცოტა ხანში.";
  if (code.includes("OTP") || code.includes("INVALID")) return "კოდი არასწორია. გადაამოწმე და სცადე ხელახლა.";
  if (code === "PASSWORD_TOO_SHORT") return "პაროლი მინიმუმ 8 სიმბოლოსგან უნდა შედგებოდეს.";
  return "პაროლის აღდგენა ვერ მოხერხდა. სცადე თავიდან.";
}

/** Maps a Better Auth / Neon Auth error to a Georgian message. */
export function authErrorMessage(error: AuthErrorLike, mode: "sign-in" | "sign-up"): string {
  const code = (error?.code ?? "").toUpperCase();
  const status = error?.status ?? 0;
  if (code.startsWith("USER_ALREADY_EXISTS")) return "ამ ელფოსტით ანგარიში უკვე არსებობს. სცადე ანგარიშში შესვლა.";
  if (code === "INVALID_EMAIL_OR_PASSWORD" || code === "INVALID_PASSWORD" || (mode === "sign-in" && status === 401)) {
    return "ელფოსტა ან პაროლი არასწორია.";
  }
  if (code === "INVALID_EMAIL") return "ელფოსტის მისამართი არასწორია.";
  if (code === "PASSWORD_TOO_SHORT") return "პაროლი მინიმუმ 8 სიმბოლოსგან უნდა შედგებოდეს.";
  if (code === "PASSWORD_TOO_LONG") return "პაროლი ძალიან გრძელია.";
  if (code === "EMAIL_NOT_VERIFIED") return "ჯერ დაადასტურე ელფოსტა.";
  if (status === 429 || code === "TOO_MANY_REQUESTS") return "ძალიან ბევრი მცდელობა დაფიქსირდა. სცადე ცოტა ხანში.";
  return mode === "sign-in" ? "შესვლა ვერ მოხერხდა. სცადე თავიდან." : "რეგისტრაცია ვერ მოხერხდა. სცადე თავიდან.";
}

/** Georgian messages for the invite page and the join button, keyed by ErrorCode. */
export function joinErrorMessage(code: string): string {
  switch (code) {
    case "event_full":
      return "ყველა ადგილი დაკავებულია.";
    case "event_closed":
      return "ღონისძიება დახურულია, ამიტომ შეერთება აღარ შეიძლება.";
    case "deadline_passed":
      return "წილისყრის დრო დადგა, ამიტომ შეერთება აღარ შეიძლება.";
    case "not_found":
      return "ღონისძიება ვერ მოიძებნა.";
    case "forbidden":
      return "ორგანიზატორმა ამ ღონისძიებიდან გაგრიცხა, ამიტომ ხელახლა შეერთება შეუძლებელია.";
    case "unauthenticated":
      return "ჯერ ანგარიშში შედი.";
    default:
      return "შეერთება ვერ მოხერხდა. სცადე თავიდან.";
  }
}
