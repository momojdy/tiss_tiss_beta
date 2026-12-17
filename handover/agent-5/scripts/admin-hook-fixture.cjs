function hookFixture() {
  let active;
  const hook = () => {
    const index = active.cursor++;
    return active.hooks[index] ??= {};
  };
  const sameDependencies = (previous, next) => previous?.length === next.length
    && previous.every((value, index) => Object.is(value, next[index]));

  function effect(run, dependencies) {
    const cell = hook();
    if (sameDependencies(cell.dependencies, dependencies)) return;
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

  function useMemo(compute, dependencies) {
    const cell = hook();
    if (!sameDependencies(cell.dependencies, dependencies)) {
      cell.dependencies = dependencies;
      cell.value = compute();
    }
    return cell.value;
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
  const useCallback = (callback, dependencies) => useMemo(() => callback, dependencies);
  return { render, unmount, react: { useState, useRef, useMemo, useCallback, useEffect: effect, useLayoutEffect: effect },
    jsxRuntime: { jsx, jsxs: jsx, Fragment: 'Fragment' } };
}

module.exports = { hookFixture };
