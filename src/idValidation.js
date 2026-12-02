export function validateSouthAfricanID(id) {
  // Check for exactly 13 digits
  if (!/^\d{13}$/.test(id)) {
    return false;
  }

  // Extract date of birth
  const year = Number(id.substring(0, 2));
  const month = Number(id.substring(2, 4));
  const day = Number(id.substring(4, 6));

  const currentYear = new Date().getFullYear();

  const fullYear =
    year <= currentYear % 100
      ? 2000 + year
      : 1900 + year;

  const date = new Date(fullYear, month - 1, day);

  // Validate date of birth
  if (
    date.getFullYear() !== fullYear ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date > new Date()
  ) {
    return false;
  }

  // Check citizenship digit
  if (id[10] !== "0" && id[10] !== "1") {
    return false;
  }

  // Luhn checksum validation
  let sum = 0;

  for (let i = 0; i < 13; i++) {
    let digit = Number(id[i]);

    if (i % 2 === 1) {
      digit *= 2;

      if (digit > 9) {
        digit -= 9;
      }
    }

    sum += digit;
  }

  return sum % 10 === 0;
}