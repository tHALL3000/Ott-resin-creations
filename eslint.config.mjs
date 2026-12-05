import nextConfig from 'eslint-config-next';

const eslintConfig = [
  {
    ignores: [
      '.next/**',
      'resin-business-site/**',
      'node_modules/**',
    ]
  },
  ...nextConfig,
  {
    rules: {
      "react/no-unescaped-entities": "off",
      "@next/next/no-img-element": "off",
      "@next/next/no-page-custom-font": "off"
    }
  }
];

export default eslintConfig;
