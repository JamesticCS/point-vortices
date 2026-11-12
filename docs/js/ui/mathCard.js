import { formatFixed } from './format.js';

const SYMMETRY_OF = { H: 'time shift', P: 'y-shift', Q: 'x-shift', I: 'rotation' };

// The formulas under the stage: the geometry's Green's function, what Noether's
// theorem says it conserves, and the closed-form result of the current preset.
export class MathCard {
  constructor(elements, renderMath) {
    this.elements = elements;
    this.renderMath = renderMath;
  }

  show(preset) {
    const { elements } = this;
    elements.geometryName.textContent = preset.geometryName;
    this.renderMath(elements.green, preset.greenLatex);
    elements.conserved.innerHTML = Object.entries(preset.protected).map(([key, kept]) =>
      `<span class="invariant ${kept ? 'kept' : 'lost'}" title="${kept ? '' : 'no '}${SYMMETRY_OF[key]} symmetry"><i>${key}</i></span>`,
    ).join('');
    elements.presetName.textContent = preset.name;
    elements.noteRow.hidden = !preset.note;
    if (preset.note) this.renderMath(elements.note, preset.note);
    elements.checkRow.hidden = !preset.check?.kind;
    if (preset.check?.kind) {
      this.renderMath(elements.checkLabel, preset.check.label);
      elements.checkExact.textContent = formatFixed(preset.check.exact, 5);
      elements.checkMeasured.textContent = '…';
    }
  }

  showMeasured(value) {
    this.elements.checkMeasured.textContent = value === null ? '…' : formatFixed(value, 5);
  }

  hideCheck() {
    this.elements.checkRow.hidden = true;
  }
}
