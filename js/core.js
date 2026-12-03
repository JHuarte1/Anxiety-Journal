// Registry that the data/*.js files add their modules to.
window.CTP = {
  modules: {},
  order: ['private', 'instrument', 'commercial', 'cfi'],
  addModule(m) { this.modules[m.id] = m; }
};
