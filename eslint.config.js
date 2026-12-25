import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'google-apps-script/**/*'],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
