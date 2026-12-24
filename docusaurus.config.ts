import { existsSync } from 'node:fs';
import { themes as prismThemes } from 'prism-react-renderer';
import type { Config } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

const config: Config = {
  title: 'FRC 190 Software Knowledge Base',
  favicon: 'img/team190_hat_FINAL2.svg',

  // Set the production URL of your site here
  url: 'https://frc190code.com',
  baseUrl: '/',

  // GitHub pages deployment config.
  organizationName: 'Team-190', // Usually your GitHub org/user name.
  projectName: '190-Software-Knowledge-Base', // Usually your repo name.

  customFields: {
    // Training platform server (platform/server). Override for local dev:
    //   TRAINING_API_URL=http://localhost:8787 npm start
    trainingApiUrl: process.env.TRAINING_API_URL ?? 'https://api.frc190code.com',
    advantageScopeUrl: process.env.ADVANTAGESCOPE_URL ?? 'https://ascope.frc190code.com',
    // The browser build of Elastic (platform/elastic-web/build.sh, copied to static/elastic by CI).
    elasticUrl: process.env.ELASTIC_URL ?? (existsSync('static/elastic/index.html') ? '/elastic/' : ''),
    // The browser build of PathPlanner (platform/pathplanner-web/build.sh, copied to
    // static/pathplanner by CI). The IDE offers PathPlanner only when that build is there.
    pathPlannerUrl: process.env.PATHPLANNER_URL ?? (existsSync('static/pathplanner/index.html') ? '/pathplanner/' : ''),
  },

  // A page inside the IDE's lesson pane (src/components/training/ide/LessonPane.tsx) or its Related tab
  // (RelatedPane.tsx) shows without the site's navigation. Marked before the first paint, so the navbar never flashes.
  headTags: [
    {
      tagName: 'script',
      attributes: {},
      innerHTML: "if(window.parent!==window){if(window.name.indexOf('frc190-lesson:')===0)document.documentElement.setAttribute('data-lesson-pane','');if(window.name.indexOf('frc190-related:')===0){document.documentElement.setAttribute('data-lesson-pane','');document.documentElement.setAttribute('data-related-pane','')}}",
    },
  ],

  onBrokenLinks: 'throw',
  onBrokenMarkdownLinks: 'warn',

  markdown: {
    mermaid: true,
  },

  // Internationalization
  i18n: {
    defaultLocale: 'en',
    locales: ['en'],
  },

  presets: [
    [
      'classic',
      {
        docs: {
          routeBasePath: '/', // Make docs the root path
          sidebarPath: './sidebars.ts',
          remarkPlugins: [remarkMath], // Add remark-math plugin here
          rehypePlugins: [rehypeKatex], // Add rehype-katex plugin here
        },
        theme: {
          customCss: './src/css/custom.css',
        },
      } satisfies Preset.Options,
    ],
  ],

  themes: [
    '@docusaurus/theme-mermaid',
    [
      '@easyops-cn/docusaurus-search-local',
      {
        docsRouteBasePath: '/',
        hashed: 'filename',
        indexDocs: true,
        indexBlog: false,
        indexPages: false,
        language: ['en'],
        highlightSearchTermsOnTargetPage: true,
        explicitSearchResultPath: true,
        removeDefaultStopWordFilter: true,
      },
    ],
  ],

  themeConfig: {
    image: 'img/docusaurus-social-card.jpg',
    colorMode: {
      defaultMode: 'dark',
      disableSwitch: true,
      respectPrefersColorScheme: false,
    },
    navbar: {
      title: '190 Software Knowledge Base',

      items: [
        {
          to: '/training/TRAINING_OVERVIEW',
          label: 'Training',
          position: 'left',
        },
        {
          to: '/ide',
          label: 'IDE',
          position: 'left',
        },
        {
          type: 'dropdown',
          label: '🧭 Tours',
          position: 'left',
          className: 'navbar-tours',
          items: [
            { to: '/ide?tour=1', label: 'IDE tour' },
            { to: '/api/tour', label: 'API docs tour' },
          ],
        },
        {
          // "Student progress", for mentors only (src/components/training/mentor/MentorButton.tsx).
          type: 'custom-mentor',
          position: 'right',
        },
        {
          // "📖 API docs" button: opens the docs drawer on any page (src/theme/NavbarItem/ComponentTypes.tsx).
          type: 'custom-apiDocs',
          position: 'right',
        },
        {
          href: 'https://www.frc190.com',
          label: 'FRC 190',
          position: 'right',
          className: 'navbar-frc190-link',
        },
        {
          href: 'https://github.com/Team-190/190-Software-Knowledge-Base',
          label: 'GitHub',
          position: 'right',
          className: 'navbar-github-link',
        },
      ],
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['java'],
    },
  } satisfies Preset.ThemeConfig,

stylesheets: [
    {
      href: 'https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css',
      type: 'text/css',
    },
  ],

};

export default config;
