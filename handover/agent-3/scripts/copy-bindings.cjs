const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '../../..');
const admin = process.argv[2];
if (!admin) throw new Error('Pass the paired Tiss Admin checkout.');
const consumerRegistry = require(path.join(root, 'src/content/accountSurfaceCopy.json'));
const adminRegistry = require(path.resolve(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json'));
const files = [
  'src/screens/Wallet/WalletHomeScreen.tsx',
  'src/screens/Wallet/WalletTopupDirectory.tsx',
  'src/screens/Wallet/WalletUtilityScreen.tsx',
  'src/screens/Main/profilePreview/SkinArchivePreview.tsx',
];

function findCalls(node, visit) {
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) visit(node);
  ts.forEachChild(node, child => findCalls(child, visit));
}

function scan(file) {
  const source = ts.createSourceFile(file, fs.readFileSync(path.join(root, file), 'utf8'),
    ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const bindings = new Map();
  findCalls(source, node => {
    if (!['useManagedAccountCopy', 'useManagedScreenText'].includes(node.expression.text) ||
      !ts.isVariableDeclaration(node.parent) || !ts.isIdentifier(node.parent.name) ||
      !node.arguments[0] || !ts.isStringLiteral(node.arguments[0])) return;
    bindings.set(node.parent.name.text, {
      dictionary: node.arguments[0].text,
      identity: node.expression.text === 'useManagedScreenText' ? 'fallback' : 'id',
    });
  });
  const checks = new Map();
  findCalls(source, node => {
    const binding = bindings.get(node.expression.text);
    if (!binding || !node.arguments[0] || !ts.isStringLiteral(node.arguments[0])) return;
    const value = node.arguments[0].text;
    const fallback = binding.identity === 'fallback' ? value
      : node.arguments[1] && ts.isStringLiteral(node.arguments[1]) ? node.arguments[1].text : null;
    const matches = registry => registry.find(entry => entry.key === binding.dictionary)
      ?.fields.some(field => field[binding.identity] === value) ?? false;
    checks.set(binding.dictionary + '/' + value, {
      ...binding, value, fallback, consumer: matches(consumerRegistry), admin: matches(adminRegistry),
    });
  });
  const entries = [...checks.values()];
  return { file, literalBindings: entries.length, missing: entries.filter(entry => !entry.consumer || !entry.admin) };
}

const results = files.map(scan);
console.log(JSON.stringify(results, null, 2));
if (results.some(result => result.missing.length)) process.exitCode = 1;
