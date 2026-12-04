export function resolveParams(schema = [], rawState = {}) {
  const resolved = {};

  for (const field of schema) {
    const type = field.type || "range";
    const incoming = rawState[field.id];

    if (type === "checkbox") {
      resolved[field.id] = typeof incoming === "boolean" ? incoming : Boolean(field.default);
    } else if (type === "select") {
      const validValues = (field.options || []).map((o) =>
        typeof o === "object" ? o.value : o
      );
      resolved[field.id] = validValues.includes(incoming) ? incoming : field.default;
    } else {
      const num = Number(incoming);
      if (Number.isFinite(num)) {
        const min = field.min ?? -Infinity;
        const max = field.max ?? Infinity;
        resolved[field.id] = Math.min(max, Math.max(min, num));
      } else {
        resolved[field.id] = field.default;
      }
    }
  }

  return resolved;
}
