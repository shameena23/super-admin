// Initial values, validation and output types of the dynamic form.
import { toNumber } from '../kpi/format.js';

export const NUMBER_TYPES = ['number', 'currency', 'percentage'];
const TEXT_TYPES = ['text', 'email', 'tel', 'password', 'textarea'];
const BOOLEAN_TYPES = ['checkbox', 'toggle'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function initialValue(field, data) {
  const given = data?.[field.name] ?? field.defaultValue;
  if (field.type === 'multi-select') {
    if (Array.isArray(given)) return given;
    return given === undefined || given === null || given === '' ? [] : [given];
  }
  if (BOOLEAN_TYPES.includes(field.type)) return given === true || given === 'true' || given === 1;
  if (field.type === 'file') return typeof File !== 'undefined' && given instanceof File ? given : null;
  return given ?? '';
}

export function limits(field) {
  const percent = field.type === 'percentage';
  return {
    min: field.min ?? (percent ? 0 : undefined),
    max: field.max ?? (percent ? 100 : undefined),
  };
}

function isBlank(field, value) {
  if (BOOLEAN_TYPES.includes(field.type)) return value !== true;
  if (Array.isArray(value)) return value.length === 0;
  return value === null || value === undefined || String(value).trim() === '';
}

// Returns an error message, or '' when the value is valid.
export function validateField(field, value) {
  const label = field.label ?? field.name;
  if (isBlank(field, value)) return field.required ? `${label} is required.` : '';

  const { min, max } = limits(field);
  const has = (limit) => limit !== undefined && limit !== null && limit !== '';

  if (NUMBER_TYPES.includes(field.type)) {
    const n = toNumber(value);
    if (n === null) return 'Enter a valid number.';
    if (has(min) && n < Number(min)) return `${label} must be at least ${min}.`;
    if (has(max) && n > Number(max)) return `${label} must be at most ${max}.`;
  } else if (field.type === 'date' || field.type === 'time') {
    // YYYY-MM-DD and HH:MM compare correctly as text.
    if (has(min) && value < min) return `${label} must be ${min} or later.`;
    if (has(max) && value > max) return `${label} must be ${max} or earlier.`;
  } else if (field.type === 'multi-select') {
    if (has(min) && value.length < Number(min)) return `Select at least ${min}.`;
    if (has(max) && value.length > Number(max)) return `Select at most ${max}.`;
  } else if (TEXT_TYPES.includes(field.type)) {
    const { length } = String(value);
    if (has(min) && length < Number(min)) return `${label} must have at least ${min} characters.`;
    if (has(max) && length > Number(max)) return `${label} must have at most ${max} characters.`;
    if (field.type === 'email' && !EMAIL.test(String(value).trim())) return 'Enter a valid email address.';
  }
  return '';
}

export function outputValue(field, value) {
  if (NUMBER_TYPES.includes(field.type)) return toNumber(value);
  if (field.type === 'email') return String(value).trim();
  return value;
}
