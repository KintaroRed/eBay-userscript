import js from '@eslint/js';

export default [
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: {
        window: 'readonly', document: 'readonly', location: 'readonly',
        localStorage: 'readonly', MutationObserver: 'readonly', Intl: 'readonly',
        setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly',
        // mirror Tampermonkey's editor: GM_* known as built-in globals via @grant
        GM_getValue: 'readonly', GM_setValue: 'readonly', GM_registerMenuCommand: 'readonly',
      },
    },
    rules: {
      'no-redeclare': ['error', { builtinGlobals: true }],
      'no-unused-vars': 'error',
      'no-multi-spaces': ['error', { ignoreEOLComments: false }],
      'no-trailing-spaces': 'error',
      'no-multiple-empty-lines': ['error', { max: 1 }],
      'key-spacing': ['error', { beforeColon: false, afterColon: true }],
      'comma-spacing': ['error', { before: false, after: true }],
      'space-infix-ops': 'error',
      'keyword-spacing': 'error',
      'space-before-blocks': 'error',
      'space-before-function-paren': ['error', 'never'],
      'arrow-spacing': 'error',
      'object-curly-spacing': ['error', 'always'],
      'array-bracket-spacing': ['error', 'never'],
      'brace-style': ['error', '1tbs', { allowSingleLine: true }],
      'semi': 'error',
      'quotes': ['error', 'single', { allowTemplateLiterals: true }],
      'indent': ['error', 2, { SwitchCase: 1 }],
      'eol-last': 'error',
      'eqeqeq': ['error', 'smart'],
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },
];
