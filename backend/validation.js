const categoryFields = ["name", "description"];
const internshipFields = [
  "title",
  "organization",
  "categoryId",
  "description",
  "location",
  "requirements",
  "applicationUrl",
  "deadline",
  "status",
];
const attendanceFields = ["userId", "date", "status", "note"];
const attendanceStatuses = new Set(["present", "absent", "late", "excused"]);
const internshipStatuses = new Set(["open", "closed"]);
const applicationStatuses = new Set(["Applied", "Under review", "Accepted", "Rejected"]);

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateFields(body, allowedFields) {
  if (!isObject(body)) {
    return "A JSON object is required.";
  }
  const unknown = Object.keys(body).find((key) => !allowedFields.includes(key));
  return unknown ? `Unknown field: ${unknown}.` : null;
}

function readText(body, field, { required = false, maxLength }) {
  const value = body[field];
  if (value === undefined && !required) {
    return { value: undefined };
  }
  if (typeof value !== "string" || value.trim().length === 0 || value.trim().length > maxLength) {
    return { error: `${field} must be a non-empty string of at most ${maxLength} characters.` };
  }
  return { value: value.trim() };
}

function validateCategory(body, partial = false) {
  const fieldError = validateFields(body, categoryFields);
  if (fieldError) {
    return { error: fieldError };
  }

  const name = readText(body, "name", { required: !partial, maxLength: 100 });
  if (name.error) return name;
  const description = readText(body, "description", { maxLength: 1000 });
  if (description.error) return description;

  if (partial && name.value === undefined && description.value === undefined) {
    return { error: "At least one category field must be provided." };
  }

  const value = {};
  if (name.value !== undefined) value.name = name.value;
  if (description.value !== undefined) value.description = description.value;
  return { value };
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isValidEmail(value) {
  if (typeof value !== "string" || value.length > 254 || value.trim() !== value) {
    return false;
  }
  const separator = value.lastIndexOf("@");
  if (separator <= 0 || separator === value.length - 1) {
    return false;
  }
  const localPart = value.slice(0, separator);
  const domain = value.slice(separator + 1);
  return localPart.length <= 64 &&
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(localPart) &&
    !localPart.startsWith(".") &&
    !localPart.endsWith(".") &&
    !localPart.includes("..") &&
    domain.includes(".") &&
    domain.split(".").every((label) =>
      label.length > 0 &&
      label.length <= 63 &&
      /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)
    );
}

function validateInternship(body, partial = false) {
  const fieldError = validateFields(body, internshipFields);
  if (fieldError) {
    return { error: fieldError };
  }
  if (partial && Object.keys(body).length === 0) {
    return { error: "At least one internship field must be provided." };
  }

  const value = {};
  const textRules = {
    title: { required: !partial, maxLength: 150 },
    organization: { required: !partial, maxLength: 150 },
    categoryId: { required: !partial, maxLength: 128 },
    description: { required: !partial, maxLength: 5000 },
    location: { maxLength: 200 },
  };

  for (const [field, rules] of Object.entries(textRules)) {
    const result = readText(body, field, rules);
    if (result.error) return result;
    if (result.value !== undefined) value[field] = result.value;
  }

  if (body.requirements !== undefined) {
    if (
      !Array.isArray(body.requirements) ||
      body.requirements.length > 30 ||
      body.requirements.some((item) => typeof item !== "string" || !item.trim() || item.trim().length > 300)
    ) {
      return { error: "requirements must be an array of up to 30 non-empty strings, each at most 300 characters." };
    }
    value.requirements = body.requirements.map((item) => item.trim());
  }

  if (body.applicationUrl !== undefined) {
    if (typeof body.applicationUrl !== "string" || body.applicationUrl.length > 2048) {
      return { error: "applicationUrl must be a valid HTTP or HTTPS URL." };
    }
    try {
      const url = new URL(body.applicationUrl);
      if (!["http:", "https:"].includes(url.protocol)) {
        return { error: "applicationUrl must be a valid HTTP or HTTPS URL." };
      }
      value.applicationUrl = url.toString();
    } catch {
      return { error: "applicationUrl must be a valid HTTP or HTTPS URL." };
    }
  }

  if (body.deadline !== undefined) {
    if (!isValidDate(body.deadline)) {
      return { error: "deadline must be a valid date in YYYY-MM-DD format." };
    }
    value.deadline = body.deadline;
  }

  if (body.status !== undefined) {
    if (!internshipStatuses.has(body.status)) {
      return { error: "status must be either open or closed." };
    }
    value.status = body.status;
  } else if (!partial) {
    value.status = "open";
  }

  return { value };
}

function validateAttendance(body, partial = false) {
  const fieldError = validateFields(body, attendanceFields);
  if (fieldError) {
    return { error: fieldError };
  }

  const value = {};
  if (body.userId !== undefined || !partial) {
    const userId = readText(body, "userId", { required: true, maxLength: 128 });
    if (userId.error) return userId;
    value.userId = userId.value;
  }

  if (body.date !== undefined || !partial) {
    if (!isValidDate(body.date)) {
      return { error: "date must be a valid date in YYYY-MM-DD format." };
    }
    value.date = body.date;
  }

  if (body.status !== undefined || !partial) {
    const status = body.status === undefined ? "present" : body.status;
    if (!attendanceStatuses.has(status)) {
      return { error: "status must be present, absent, late, or excused." };
    }
    value.status = status;
  }

  if (body.note !== undefined) {
    if (typeof body.note !== "string" || body.note.trim().length > 1000) {
      return { error: "note must be a string of at most 1000 characters." };
    }
    value.note = body.note.trim();
  }

  if (partial && Object.keys(value).length === 0) {
    return { error: "At least one attendance field must be provided." };
  }
  return { value };
}

function validateApplication(body, partial = false) {
  const allowedFields = partial ? ["status"] : ["internshipId"];
  const fieldError = validateFields(body, allowedFields);
  if (fieldError) {
    return { error: fieldError };
  }

  if (partial) {
    if (!applicationStatuses.has(body.status)) {
      return { error: "status must be Applied, Under review, Accepted, or Rejected." };
    }
    return { value: { status: body.status } };
  }

  const internshipId = readText(body, "internshipId", { required: true, maxLength: 128 });
  return internshipId.error ? internshipId : { value: { internshipId: internshipId.value } };
}

function validateMessage(body) {
  const fieldError = validateFields(body, ["text"]);
  if (fieldError) {
    return { error: fieldError };
  }
  const text = readText(body, "text", { required: true, maxLength: 4000 });
  return text.error ? text : { value: { text: text.value } };
}

function parseLimit(value, defaultValue = 50) {
  if (value === undefined) {
    return { value: defaultValue };
  }
  if (!/^\d+$/.test(String(value))) {
    return { error: "limit must be an integer between 1 and 100." };
  }
  const limit = Number(value);
  return limit >= 1 && limit <= 100
    ? { value: limit }
    : { error: "limit must be an integer between 1 and 100." };
}

function parseOffset(value) {
  if (value === undefined) {
    return { value: 0 };
  }
  if (!/^\d+$/.test(String(value))) {
    return { error: "offset must be a non-negative integer." };
  }
  const offset = Number(value);
  return Number.isSafeInteger(offset) && offset <= 1000000000
    ? { value: offset }
    : { error: "offset must be a non-negative integer." };
}

module.exports = {
  isValidDate,
  isValidEmail,
  parseLimit,
  parseOffset,
  validateApplication,
  validateAttendance,
  validateCategory,
  validateInternship,
  validateMessage,
};
