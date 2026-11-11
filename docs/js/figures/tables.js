import { formatFixed, formatScientific } from '../ui/format.js';

export function renderChecksTable(tbody, checks, renderMath) {
  tbody.innerHTML = checks.map(check => `
    <tr>
      <td>${check.name}</td>
      <td class="formula"></td>
      <td class="number">${formatFixed(check.exact, 8)}</td>
      <td class="number">${formatFixed(check.simulated, 8)}</td>
      <td class="number">${formatScientific(check.relativeError)}</td>
    </tr>`).join('');
  [...tbody.rows].forEach((row, i) => renderMath(row.querySelector('.formula'), checks[i].formula));
}

export function renderNoetherTable(tbody, rows) {
  tbody.innerHTML = rows.map(row => `
    <tr>
      <td>${row.geometry} <span class="cap">· ${row.preset}</span></td>
      ${['H', 'P', 'Q', 'I'].map(key => `
        <td class="number ${row.protected[key] ? 'kept' : 'lost'}">${formatScientific(row.drift[key])}</td>`).join('')}
    </tr>`).join('');
}
