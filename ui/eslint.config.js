import js from '@eslint/js';
import pluginVue from 'eslint-plugin-vue';
import globals from 'globals';

// Findings that existed when the linter was added (2026-12-25) are listed in eslint-suppressions.json;
// only new findings fail. `npm run lint:prune` removes entries that no longer occur.
export default [
    { ignores: ['dist/**', 'public/**', 'vendor/**'] },

    js.configs.recommended,
    ...pluginVue.configs['flat/essential'],

    {
        languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.browser },
        rules: {
            'no-empty': ['error', { allowEmptyCatch: true }],
            'vue/multi-word-component-names': 'off',
            'vue/no-undef-properties': 'error',
            'vue/no-undef-components': ['error', { ignorePatterns: ['router-link', 'router-view', 'RouterLink', 'RouterView'] }]
        }
    },

    {
        files: ['**/*.test.js', 'src/test/**', 'scripts/**', '*.config.js'],
        languageOptions: { globals: { ...globals.node, ...globals.browser } }
    }
];
