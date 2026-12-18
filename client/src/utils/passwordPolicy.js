export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export const passwordRules = [
  {
    id: "length",
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (value) =>
      value.length >= PASSWORD_MIN_LENGTH &&
      value.length <= PASSWORD_MAX_LENGTH,
  },
  {
    id: "lowercase",
    label: "One lowercase letter",
    test: (value) => /[a-z]/.test(value),
  },
  {
    id: "uppercase",
    label: "One uppercase letter",
    test: (value) => /[A-Z]/.test(value),
  },
  {
    id: "number",
    label: "One number",
    test: (value) => /[0-9]/.test(value),
  },
  {
    id: "special",
    label: "One special character",
    test: (value) => /[^A-Za-z0-9]/.test(value),
  },
];

export const getPasswordChecks = (value = "") => {
  const password = typeof value === "string" ? value : "";

  return passwordRules.map((rule) => ({
    id: rule.id,
    label: rule.label,
    passed: rule.test(password),
  }));
};

export const isStrongPassword = (value) =>
  typeof value === "string" &&
  value.length > 0 &&
  passwordRules.every((rule) => rule.test(value));

export const getPasswordValidationError = (value = "") => {
  const password = typeof value === "string" ? value : "";

  if (!password) {
    return "Password is required.";
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Password must be at most ${PASSWORD_MAX_LENGTH} characters long.`;
  }
  if (!/[a-z]/.test(password)) {
    return "Password must include at least one lowercase letter.";
  }
  if (!/[A-Z]/.test(password)) {
    return "Password must include at least one uppercase letter.";
  }
  if (!/[0-9]/.test(password)) {
    return "Password must include at least one number.";
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return "Password must include at least one special character.";
  }

  return "";
};

export const getPasswordStrength = (value = "") => {
  const password = typeof value === "string" ? value : "";

  if (!password) {
    return { score: 0, label: "Enter a password", tone: "muted" };
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return { score: 1, label: "Too long", tone: "weak" };
  }

  const passed = passwordRules.filter((rule) => rule.test(password)).length;

  if (passed <= 2) {
    return { score: 1, label: "Weak", tone: "weak" };
  }
  if (passed === 3) {
    return { score: 2, label: "Fair", tone: "fair" };
  }
  if (passed === 4) {
    return { score: 3, label: "Good", tone: "good" };
  }

  return { score: 4, label: "Strong", tone: "strong" };
};
