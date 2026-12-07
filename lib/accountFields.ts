export const accountNameHelp =
  "40文字まで。文字・数字・空白・一部の記号が使えます。絵文字・制御文字は使えません";
export function validAccountName(value: string) {
  const text = value.normalize("NFC").trim();
  return (
    text.length > 0 &&
    [...text].length <= 40 &&
    !/[\p{Cc}\p{Cf}\p{Cs}]/u.test(value) &&
    /^[\p{L}\p{N} \u3000._()（）ー・&'-]+$/u.test(text)
  );
}
export function validAccountNumber(value: string) {
  return /^\d{7}$/.test(value.normalize("NFKC"));
}
