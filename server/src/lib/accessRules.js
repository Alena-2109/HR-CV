import { fromValue } from "./attributeValue.js";

// Evaluate one access rule against a candidate's master attribute value.
// valueMap: { [attributeId]: AttributeValue row }, attrMap: { [attributeId]: Attribute }
function evalRule(rule, attr, av) {
  const v = fromValue(attr.type, av);
  switch (rule.operator) {
    case "IS_TRUE":
      return v === true;
    case "IS_FALSE":
      return v === false;
    case "EQ":
      return String(v ?? "") === String(ruleTarget(rule));
    case "NEQ":
      return String(v ?? "") !== String(ruleTarget(rule));
    case "GT":
      return num(v) != null && num(v) > Number(rule.valueNumber);
    case "GTE":
      return num(v) != null && num(v) >= Number(rule.valueNumber);
    case "LT":
      return num(v) != null && num(v) < Number(rule.valueNumber);
    case "LTE":
      return num(v) != null && num(v) <= Number(rule.valueNumber);
    case "CONTAINS":
      return String(v ?? "").toLowerCase().includes(String(rule.valueString ?? "").toLowerCase());
    default:
      return false;
  }
}

function num(v) {
  if (v == null) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

function ruleTarget(rule) {
  if (rule.valueString != null) return rule.valueString;
  if (rule.valueNumber != null) return rule.valueNumber;
  if (rule.valueBool != null) return rule.valueBool;
  if (rule.valueDate != null) return rule.valueDate;
  return "";
}

// A candidate may access a position if it is public, or ALL access rules pass (AND semantics).
export function candidateCanAccess(position, attrMap, valueMap) {
  if (position.isPublic) return true;
  if (!position.accessRules || position.accessRules.length === 0) return true;
  return position.accessRules.every((rule) => {
    const attr = attrMap[rule.attributeId];
    if (!attr) return false;
    return evalRule(rule, attr, valueMap[rule.attributeId] || null);
  });
}

// Which operators are valid for an attribute type (used by client to build rule editors).
export function operatorsForType(type) {
  switch (type) {
    case "NUMERIC":
    case "DATE":
      return ["EQ", "NEQ", "GT", "GTE", "LT", "LTE"];
    case "BOOLEAN":
      return ["IS_TRUE", "IS_FALSE"];
    case "SELECT":
      return ["EQ", "NEQ"];
    case "STRING":
    case "TEXT":
      return ["EQ", "NEQ", "CONTAINS"];
    default:
      return ["EQ", "NEQ"];
  }
}
