import type { Monaco } from '@monaco-editor/react';
import type { editor, languages } from 'monaco-editor';

/**
 * Java coloring that looks like VS Code's. Monaco's built-in Java grammar only colors keywords,
 * strings and comments, so classes, methods and constants all came out plain grey. This grammar
 * adds what VS Code's TextMate grammar shows before the language server is ready: types
 * (Capitalized), method calls and declarations, annotations, CONSTANTS, control keywords. Once JDT
 * LS is up, its semantic tokens refine it (fields vs locals, static, parameters), exactly like
 * VS Code.
 */
const grammar: languages.IMonarchLanguage = {
  defaultToken: '',
  tokenPostfix: '.java',
  keywords: [
    'abstract', 'assert', 'boolean', 'byte', 'char', 'class', 'const', 'default', 'double', 'enum', 'extends', 'final',
    'float', 'implements', 'import', 'instanceof', 'int', 'interface', 'long', 'native', 'new', 'package', 'private',
    'protected', 'public', 'record', 'short', 'static', 'strictfp', 'super', 'synchronized', 'this', 'transient', 'var',
    'void', 'volatile', 'sealed', 'permits', 'non-sealed',
  ],
  controlKeywords: ['break', 'case', 'catch', 'continue', 'do', 'else', 'finally', 'for', 'goto', 'if', 'return', 'switch', 'throw', 'throws', 'try', 'while', 'yield'],
  constants: ['true', 'false', 'null'],
  operators: ['=', '>', '<', '!', '~', '?', ':', '==', '<=', '>=', '!=', '&&', '||', '++', '--', '+', '-', '*', '/', '&', '|', '^', '%', '<<', '>>', '>>>', '+=', '-=', '*=', '/=', '&=', '|=', '^=', '%=', '<<=', '>>=', '>>>=', '->', '::'],
  symbols: /[=><!~?:&|+\-*/^%]+/,
  escapes: /\\(?:[btnfr"'\\]|[0-7]{1,3}|u+[0-9a-fA-F]{4})/,
  digits: /\d+(_+\d+)*/,
  tokenizer: {
    root: [
      [/@[a-zA-Z_$][\w$]*(\.[a-zA-Z_$][\w$]*)*/, 'annotation'],
      // A method declaration or call: name followed by "(".
      [/[a-z_$][\w$]*(?=\s*\()/, { cases: { '@keywords': 'keyword', '@controlKeywords': 'keyword.control', '@default': 'function' } }],
      [/[A-Z][A-Z0-9_]+\b(?![\w$]*\s*\()/, 'constant'],
      [/[A-Z][\w$]*/, 'type.identifier'],
      [/[a-z_$][\w$-]*/, { cases: { '@keywords': 'keyword', '@controlKeywords': 'keyword.control', '@constants': 'constant.language', '@default': 'identifier' } }],
      { include: '@whitespace' },
      [/[{}()[\]]/, '@brackets'],
      [/[<>](?!@symbols)/, '@brackets'],
      [/@symbols/, { cases: { '@operators': 'operator', '@default': '' } }],
      [/(@digits)[eE]([-+]?(@digits))?[fFdD]?/, 'number.float'],
      [/(@digits)\.(@digits)([eE][-+]?(@digits))?[fFdD]?/, 'number.float'],
      [/0[xX][0-9a-fA-F_]+[Ll]?/, 'number.hex'],
      [/0[bB][01_]+[Ll]?/, 'number.binary'],
      [/(@digits)[fFdD]/, 'number.float'],
      [/(@digits)[lL]?/, 'number'],
      [/[;,.]/, 'delimiter'],
      [/"""/, 'string', '@textblock'],
      [/"([^"\\]|\\.)*$/, 'string.invalid'],
      [/"/, 'string', '@string'],
      [/'[^\\']'/, 'string'],
      [/(')(@escapes)(')/, ['string', 'string.escape', 'string']],
      [/'/, 'string.invalid'],
    ],
    whitespace: [
      [/[ \t\r\n]+/, ''],
      [/\/\*\*(?!\/)/, 'comment.doc', '@javadoc'],
      [/\/\*/, 'comment', '@comment'],
      [/\/\/.*$/, 'comment'],
    ],
    comment: [
      [/[^/*]+/, 'comment'],
      [/\*\//, 'comment', '@pop'],
      [/[/*]/, 'comment'],
    ],
    javadoc: [
      [/@\w+/, 'comment.doc.tag'],
      [/[^/*@]+/, 'comment.doc'],
      [/\*\//, 'comment.doc', '@pop'],
      [/[/*@]/, 'comment.doc'],
    ],
    string: [
      [/[^\\"]+/, 'string'],
      [/@escapes/, 'string.escape'],
      [/\\./, 'string.escape.invalid'],
      [/"/, 'string', '@pop'],
    ],
    textblock: [
      [/[^\\"]+/, 'string'],
      [/@escapes/, 'string.escape'],
      [/"""/, 'string', '@pop'],
      [/./, 'string'],
    ],
  },
};

/**
 * VS Code Dark Modern's syntax colors (its token colors come from Dark+). The second group names
 * JDT LS semantic token types (with modifiers appended, most specific wins).
 */
export const DARK_MODERN_RULES: editor.ITokenThemeRule[] = [
  { token: 'comment', foreground: '6A9955' },
  { token: 'comment.doc.tag', foreground: '569CD6' },
  { token: 'string', foreground: 'CE9178' },
  { token: 'string.escape', foreground: 'D7BA7D' },
  { token: 'number', foreground: 'B5CEA8' },
  { token: 'keyword', foreground: '569CD6' },
  { token: 'keyword.control', foreground: 'C586C0' },
  { token: 'constant.language', foreground: '569CD6' },
  { token: 'constant', foreground: '4FC1FF' },
  { token: 'type.identifier', foreground: '4EC9B0' },
  { token: 'function', foreground: 'DCDCAA' },
  { token: 'annotation', foreground: 'DCDCAA' },
  { token: 'identifier', foreground: '9CDCFE' },
  { token: 'operator', foreground: 'D4D4D4' },
  { token: 'delimiter', foreground: 'D4D4D4' },
  // Semantic tokens (JDT LS legend).
  { token: 'namespace', foreground: 'D4D4D4' },
  { token: 'class', foreground: '4EC9B0' },
  { token: 'interface', foreground: '4EC9B0' },
  { token: 'enum', foreground: '4EC9B0' },
  { token: 'record', foreground: '4EC9B0' },
  { token: 'type', foreground: '4EC9B0' },
  { token: 'typeParameter', foreground: '4EC9B0' },
  { token: 'annotationMember', foreground: '9CDCFE' },
  { token: 'method', foreground: 'DCDCAA' },
  { token: 'function', foreground: 'DCDCAA' },
  { token: 'property', foreground: '9CDCFE' },
  { token: 'property.static', foreground: '9CDCFE' },
  { token: 'property.static.readonly', foreground: '4FC1FF' },
  { token: 'enumMember', foreground: '4FC1FF' },
  { token: 'variable', foreground: '9CDCFE' },
  { token: 'variable.readonly', foreground: '9CDCFE' },
  { token: 'parameter', foreground: '9CDCFE' },
  { token: 'modifier', foreground: '569CD6' },
];

/**
 * Our own language id for .java models. Monaco's built-in `java` loads its grammar lazily the first
 * time it's used and would replace ours; under a separate id it never loads.
 */
export const JAVA_LANG = 'frc190-java';

let registered = false;
export function registerJavaSyntax(monaco: Monaco): void {
  if (registered) return;
  registered = true;
  monaco.languages.register({ id: JAVA_LANG, aliases: ['Java'], mimetypes: ['text/x-java-source'] });
  monaco.languages.setMonarchTokensProvider(JAVA_LANG, grammar);
  monaco.languages.setLanguageConfiguration(JAVA_LANG, {
    wordPattern: /(-?\d*\.\d\w*)|([^`~!#%^&*()\-=+[{\]}\\|;:'",.<>/?\s]+)/g,
    comments: { lineComment: '//', blockComment: ['/*', '*/'] },
    brackets: [
      ['{', '}'],
      ['[', ']'],
      ['(', ')'],
    ],
    autoClosingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"', notIn: ['string'] },
      { open: "'", close: "'", notIn: ['string', 'comment'] },
      { open: '/**', close: ' */', notIn: ['string'] },
    ],
    surroundingPairs: [
      { open: '{', close: '}' },
      { open: '[', close: ']' },
      { open: '(', close: ')' },
      { open: '"', close: '"' },
      { open: "'", close: "'" },
      { open: '<', close: '>' },
    ],
    folding: { markers: { start: /^\s*\/\/\s*(?:(?:#?region\b)|(?:<editor-fold\b))/, end: /^\s*\/\/\s*(?:(?:#?endregion\b)|(?:<\/editor-fold>))/ } },
    onEnterRules: [
      // Continue Javadoc: " * " on the next line.
      { beforeText: /^\s*\/\*\*(?!\/)([^*]|\*(?!\/))*$/, afterText: /^\s*\*\/$/, action: { indentAction: monaco.languages.IndentAction.IndentOutdent, appendText: ' * ' } },
      { beforeText: /^\s*\/\*\*(?!\/)([^*]|\*(?!\/))*$/, action: { indentAction: monaco.languages.IndentAction.None, appendText: ' * ' } },
      { beforeText: /^(\t|( {2}))* \*( ([^*]|\*(?!\/))*)?$/, action: { indentAction: monaco.languages.IndentAction.None, appendText: '* ' } },
    ],
  });
}
