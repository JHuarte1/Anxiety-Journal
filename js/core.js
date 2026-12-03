// Registry that the data/*.js files add their modules to.
window.CTP = {
  modules: {},
  order: ['private', 'instrument', 'commercial', 'cfi'],
  addModule(m) { this.modules[m.id] = m; },
  // More questions for a module that's already registered (data/*-more.js).
  addQuestions(id, qs) { const m = this.modules[id]; if (m) m.questions.push(...qs); },
  // Short, plain-spoken answers that are shown first and read aloud (data/simple-*.js).
  addSimple(map) {
    Object.values(this.modules).forEach(m => m.questions.forEach(q => { if (map[q.id]) q.s = map[q.id]; }));
  }
};
