function hookFixture() {
  let active;
  const hook = () => {
    const index = active.cursor++;
    return active.hooks[index] ??= {};
  };

  function effect(run, dependencies) {
    const cell = hook();
    if (cell.dependencies?.every((prior, index) => prior === dependencies[index])) return;
    cell.dependencies = dependencies;
    active.effects.push(() => {
      cell.cleanup?.();
      cell.cleanup = run();
    });
  }

  function useState(initial) {
    const cell = hook();
    if (!Object.hasOwn(cell, 'value')) cell.value = initial;
    return [cell.value, next => { cell.value = typeof next === 'function' ? next(cell.value) : next; }];
  }

  function useRef(initial) {
    const cell = hook();
    return cell.ref ??= { current: initial };
  }

  function render(part, component, props) {
    active = part;
    part.cursor = 0;
    part.effects = [];
    const tree = component(props);
    for (const run of part.effects) run();
    return tree;
  }

  function unmount(part) {
    part.hooks.forEach(cell => cell.cleanup?.());
  }

  const jsx = (type, props, key) => ({ type, props, key });
  return { render, unmount, react: { useState, useRef, useEffect: effect, useLayoutEffect: effect },
    jsxRuntime: { jsx, jsxs: jsx, Fragment: 'Fragment' } };
}

module.exports = { hookFixture };
