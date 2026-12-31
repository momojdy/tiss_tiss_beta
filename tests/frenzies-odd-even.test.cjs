const test = require('node:test'),
  assert = require('node:assert/strict');
const fs = require('node:fs'),
  ts = require('typescript'),
  React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = 'src/features/frenzies/oddEven/';
const host = ({ children }) => React.createElement('div', null, children);
let game;
const modules = {
  react: React,
  '../rps/RpsLobby': ({oddEvenArt,onPlay,onPlayers})=>{
    assert.ok(oddEvenArt);
    assert.equal(typeof onPlay,'function');
    assert.equal(typeof onPlayers,'function');
    return 'shared lobby';
  },
  'react-native': {
    Text: host,
    View: host,
    Pressable: host,
    Modal: ({ visible, children }) => (visible ? children : null),
    useWindowDimensions: () => ({ height: 844 }),
  },
  'react-native-safe-area-context': { SafeAreaView: host },
  'expo-status-bar': { StatusBar: () => null },
  '../../../theme/frenziesFonts': { fonts: {} },
  './Art': { Art: () => null, Avatar: () => null, Back: () => 'hidden' },
  './useGame': { useGame: () => ({ state: { game } }) },
  '../useFrenziesCopy': { useFrenziesCopy: () => ({ tr: (s, p) => s.replace('{n}', p?.n) }) },
};
const api = {};
new Function(
  'require',
  'exports',
  ts.transpileModule(fs.readFileSync(root + 'OddEven.tsx', 'utf8'), {
    compilerOptions: {
      jsx: ts.JsxEmit.React,
      esModuleInterop: true,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText,
)((n) => modules[n], api);
function screen(props) {
  game = {
    side: 1,
    id: 'match',
    round: 2,
    score: [0, 1],
    mine: 3,
    other: null,
    phase: 'pick',
    seconds: 8,
    ...props,
  };
  return renderToStaticMarkup(React.createElement(api.default)).replace(/<[^>]*>/g, ' ');
}
test('hidden choice and locked pick remain private until reveal', () => {
  const page = screen({});
  assert.match(page, /hidden/);
  assert.match(page, /Move locked/);
  assert.doesNotMatch(page, /WINS/);
});
test('both seats see the same outcome and opposite feedback', () => {
  const a = screen({ phase: 'show', other: 2 }),
    b = screen({ phase: 'show', side: 2, mine: 2, other: 3 });
  assert.match(a, /2 \+ 3 = 5/);
  assert.match(a, /ODD WINS/);
  assert.match(a, /You won this round/);
  assert.match(b, /ODD WINS/);
  assert.match(b, /You lost the round/);
  assert.match(screen({ phase: 'finished', other: 1, winner: 2 }), /EVEN WINS.*YOU LOST/);
});
test('timeouts do not invent a sum', () => {
  const page = screen({ phase: 'show', reason: 'timeout', mine: null });
  assert.match(page, /Time expired/);
  assert.doesNotMatch(page, /WINS/);
});

test('free practice opens the shared lobby before either match type', () => {
  game = undefined;
  const html = renderToStaticMarkup(React.createElement(api.default));
  assert.match(html,/shared lobby/);
  assert.doesNotMatch(html,/Move locked|Time expired/);
});
