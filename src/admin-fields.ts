import { h } from './views.js';

export type Errors = Record<string, string>;
type Input = { max?: number; required?: boolean; type?: string; autocomplete?: string };

export function errorFor(name: string, errors: Errors) {
  return errors[name] ? `<span class="field-error" id="${name}-error">${h(errors[name])}</span>` : '';
}
export function described(name: string, errors: Errors) {
  return errors[name] ? ` aria-invalid="true" aria-describedby="${name}-error"` : '';
}
export const hidden = (name: string, value: unknown) => `<input type="hidden" name="${name}" value="${h(value)}">`;
export const csrf = (value: string) => hidden('csrf', value);

export function input(name: string, label: string, value: unknown, errors: Errors = {}, options: Input = {}) {
  const { max = 120, required = false, type = 'text', autocomplete } = options;
  return `<div class="field"><label for="${name}">${h(label)}</label>
  <input id="${name}" name="${name}" type="${type}" value="${h(value)}" maxlength="${max}"${required ? ' required' : ''}
    ${autocomplete ? `autocomplete="${autocomplete}"` : ''}${described(name, errors)}>
  ${errorFor(name, errors)}</div>`;
}
export function select(name: string, label: string, value: string | null, options: [string, string][], errors: Errors = {}) {
  return `<div class="field"><label for="${name}">${h(label)}</label><select id="${name}" name="${name}"${described(name, errors)}>
  ${options.map(([id, text]) => `<option value="${h(id)}"${id === value ? ' selected' : ''}>${h(text)}</option>`).join('')}
  </select>${errorFor(name, errors)}</div>`;
}
export function checkbox(name: string, label: string, checked: boolean, errors: Errors = {}) {
  return `<div class="check-field"><label for="${name}"><input type="checkbox" id="${name}" name="${name}" value="1"${checked ? ' checked' : ''}${described(name, errors)}>
  ${h(label)}</label>${errorFor(name, errors)}</div>`;
}
export const submit = (text: string, attrs = '') => `<button class="button primary" type="submit"${attrs}>${h(text)}</button>`;
export const state = (text: string, status = '') => `<span class="state ${status}">${h(text)}</span>`;
