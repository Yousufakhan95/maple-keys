import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript'
import { importX } from 'eslint-plugin-import-x'
import hooks from 'eslint-plugin-react-hooks'
import sort from 'eslint-plugin-simple-import-sort'
import ts from 'typescript-eslint'

const rejectPlaceholderNames = {
  regex:
    '^(?:[a-zA-Z]|[Ff]oo|[Bb]ar|[Bb]az|[Tt]mp|[Oo]bj|[Vv]al|[Dd]ata|[Hh]elper|[Mm]anager|[Hh]andler|[Uu]tils?)$',
  match: false,
}

const declarationNames = [
  {
    selector: ['class', 'interface', 'typeAlias', 'enum'],
    format: ['PascalCase'],
    custom: rejectPlaceholderNames,
  },
  {
    selector: 'function',
    format: ['camelCase', 'PascalCase'],
    custom: rejectPlaceholderNames,
  },
  {
    selector: 'classMethod',
    format: ['camelCase'],
    custom: rejectPlaceholderNames,
  },
]

const applicationVariableName = {
  regex:
    '^(?!(?:data|obj|val|tmp|foo|bar|baz|helper|manager|handler|utils?)_)[a-z][a-zA-Z0-9]+_(?:from|to|calculate)[A-Z][a-zA-Z0-9]*_(?:component|page|store|api)$',
  match: true,
}

const noComments = {
  meta: { type: 'problem', schema: [] },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          context.report({ loc: comment.loc, message: 'Comments are not allowed.' })
        }
      },
    }
  },
}

export default defineConfig(
  globalIgnores([
    'public/pdfjs/',
    '.expo/',
    '.husky/_/',
    'dist/',
    'coverage/',
    'android/',
    'ios/',
    'expo-env.d.ts',
  ]),
  {
    files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'],
    extends: [js.configs.recommended],
    linterOptions: { noInlineConfig: true },
    plugins: {
      project: { rules: { 'no-comments': noComments } },
      'simple-import-sort': sort,
    },
    rules: {
      'project/no-comments': 'error',
      'simple-import-sort/imports': 'error',
      'simple-import-sort/exports': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Identifier[name="useEffect"], Literal[value="useEffect"]',
          message:
            'useEffect is forbidden. Use derived state, event handlers or store selectors.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.{js,jsx,mjs,cjs}', 'tests/**/*.{js,jsx,mjs,cjs}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'Program', message: 'Use TypeScript.' },
      ],
    },
  },
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    extends: [
      ts.configs.strictTypeChecked,
      hooks.configs.flat.recommended,
      importX.flatConfigs.typescript,
    ],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    settings: { 'import-x/resolver-next': [createTypeScriptImportResolver()] },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        ...declarationNames,
        {
          selector: 'variable',
          format: ['camelCase', 'PascalCase'],
          custom: rejectPlaceholderNames,
        },
        {
          selector: ['parameter', 'parameterProperty'],
          format: ['camelCase'],
          custom: rejectPlaceholderNames,
        },
        {
          selector: ['variable', 'parameter'],
          types: ['boolean'],
          prefix: ['is', 'has', 'can', 'should', 'was', 'will', 'did', 'does'],
          format: ['PascalCase'],
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unsafe-type-assertion': 'error',
      'import-x/no-cycle': ['error', { ignoreExternal: true }],
      'import-x/no-duplicates': 'error',
      'import-x/no-restricted-paths': [
        'error',
        {
          basePath: import.meta.dirname,
          zones: [
            {
              target: 'src/app',
              from: ['src/features', 'src/store'],
              message: 'Keep routes independent of features and the store.',
            },
            {
              target: 'src/features/**/*-slice.ts',
              from: 'src/store',
              message:
                'Pass the required operations to the function as typed parameters.',
            },
            {
              target: 'src/pages',
              from: ['src/app', 'src/store'],
              message: 'Use the feature API from the page.',
            },
            {
              target: 'src/pages',
              from: 'src/features/**/*',
              except: ['src/features/*/index.ts'],
              message: 'Import the feature through its index.ts.',
            },
            {
              target: 'src/features',
              from: ['src/pages', 'src/app'],
              message: 'Compose features in a page.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx,mts,cts}'],
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        ...declarationNames,
        {
          selector: ['variable', 'parameter', 'parameterProperty', 'classProperty'],
          format: null,
          custom: applicationVariableName,
        },
      ],
    },
  },
)
